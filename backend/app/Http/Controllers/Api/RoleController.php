<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Permission;
use App\Models\Role;
use Illuminate\Http\JsonResponse;
use App\Models\AuditLog;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class RoleController extends Controller
{
    public function index(): JsonResponse
    {
        $roles = Role::query()
            ->with('permissions:id,code,description')
            ->withCount('users')
            ->orderBy('name')
            ->get()
            ->map(fn(Role $role) => [
                'id' => $role->id,
                'name' => $role->name,
                'slug' => $role->slug,
                'description' => $role->description,
                'is_system' => $role->is_system,
                'mfa_required' => $role->mfa_required,
                'users_count' => $role->users_count,
                'permissions' => $role->permissions
                    ->map(fn(Permission $permission) => [
                        'id' => $permission->id,
                        'code' => $permission->code,
                        'description' => $permission->description,
                    ])
                    ->values(),
            ]);

        $permissions = Permission::query()
            ->orderBy('code')
            ->get(['id', 'code', 'description']);

        return response()->json([
            'data' => [
                'roles' => $roles,
                'permissions' => $permissions,
            ],
        ]);
    }


    public function store(Request $request): JsonResponse
    {
        $actor = $request->user();

        if (!$actor instanceof User) {
            abort(401);
        }

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120', Rule::unique('roles', 'name')],
            'description' => ['nullable', 'string', 'max:1000'],
            'mfa_required' => ['required', 'boolean'],
            'permission_ids' => ['present', 'array'],
            'permission_ids.*' => ['integer', 'distinct', 'exists:permissions,id'],
        ]);

        $slug = Str::slug($validated['name']);

        if ($slug === '' || Role::query()->where('slug', $slug)->exists()) {
            throw ValidationException::withMessages([
                'name' => 'This role name cannot be used because its generated identifier is already taken.',
            ]);
        }

        $role = DB::transaction(function () use ($validated, $slug, $actor, $request): Role {
            $role = new Role();
            $role->name = $validated['name'];
            $role->slug = $slug;
            $role->description = $validated['description'] ?? null;
            $role->mfa_required = $validated['mfa_required'];
            $role->is_system = false;
            $role->save();

            $role->permissions()->sync($validated['permission_ids']);

            $log = new AuditLog();
            $log->actor_user_id = $actor->id;
            $log->event_type = 'role.created';
            $log->subject_type = 'role';
            $log->subject_id = $role->id;
            $log->metadata = [
                'role_slug' => $role->slug,
                'permission_ids' => $validated['permission_ids'],
            ];
            $log->ip_address = $request->ip();
            $log->created_at = now();
            $log->save();

            return $role;
        });

        $role->load('permissions:id,code,description');

        return response()->json([
            'data' => [
                'id' => $role->id,
                'name' => $role->name,
                'slug' => $role->slug,
                'description' => $role->description,
                'is_system' => $role->is_system,
                'mfa_required' => $role->mfa_required,
                'permissions' => $role->permissions,
            ],
        ], 201);
    }

    public function update(Request $request, Role $role): JsonResponse
    {
        $actor = $request->user();

        if (!$actor instanceof User) {
            abort(401);
        }

        if ($role->is_system) {
            abort(403, 'Built-in roles cannot be edited.');
        }

        $validated = $request->validate([
            'name' => [
                'required',
                'string',
                'max:120',
                Rule::unique('roles', 'name')->ignore($role->id),
            ],
            'description' => ['nullable', 'string', 'max:1000'],
            'mfa_required' => ['required', 'boolean'],
            'permission_ids' => ['present', 'array'],
            'permission_ids.*' => ['integer', 'distinct', 'exists:permissions,id'],
        ]);

        $updatedRole = DB::transaction(function () use ($role, $validated, $actor, $request): Role {
            $lockedRole = Role::query()
                ->lockForUpdate()
                ->findOrFail($role->id);

            if ($lockedRole->is_system) {
                abort(403, 'Built-in roles cannot be edited.');
            }

            $previousPermissionIds = $lockedRole->permissions()
                ->pluck('permissions.id')
                ->all();

            $lockedRole->name = $validated['name'];
            $lockedRole->description = $validated['description'] ?? null;
            $lockedRole->mfa_required = $validated['mfa_required'];
            $lockedRole->save();
            $lockedRole->permissions()->sync($validated['permission_ids']);

            $log = new AuditLog();
            $log->actor_user_id = $actor->id;
            $log->event_type = 'role.updated';
            $log->subject_type = 'role';
            $log->subject_id = $lockedRole->id;
            $log->metadata = [
                'role_slug' => $lockedRole->slug,
                'previous_permission_ids' => $previousPermissionIds,
                'new_permission_ids' => $validated['permission_ids'],
            ];
            $log->ip_address = $request->ip();
            $log->created_at = now();
            $log->save();

            return $lockedRole;
        });

        $updatedRole->load('permissions:id,code,description');

        return response()->json([
            'data' => [
                'id' => $updatedRole->id,
                'name' => $updatedRole->name,
                'slug' => $updatedRole->slug,
                'description' => $updatedRole->description,
                'is_system' => $updatedRole->is_system,
                'mfa_required' => $updatedRole->mfa_required,
                'permissions' => $updatedRole->permissions,
            ],
        ]);
    }

    public function destroy(Request $request, Role $role): JsonResponse
    {
        $actor = $request->user();

        if (!$actor instanceof User) {
            abort(401);
        }

        if ($role->is_system) {
            abort(403, 'Built-in roles cannot be deleted.');
        }

        DB::transaction(function () use ($role, $actor, $request): void {
            $lockedRole = Role::query()
                ->lockForUpdate()
                ->findOrFail($role->id);

            if ($lockedRole->is_system) {
                abort(403, 'Built-in roles cannot be deleted.');
            }

            if ($lockedRole->users()->exists()) {
                throw ValidationException::withMessages([
                    'role' => 'Remove this role from all employees before deleting it.',
                ]);
            }

            $log = new AuditLog();
            $log->actor_user_id = $actor->id;
            $log->event_type = 'role.deleted';
            $log->subject_type = 'role';
            $log->subject_id = $lockedRole->id;
            $log->metadata = [
                'role_slug' => $lockedRole->slug,
                'role_name' => $lockedRole->name,
            ];
            $log->ip_address = $request->ip();
            $log->created_at = now();
            $log->save();

            $lockedRole->delete();
        });

        return response()->json([
            'message' => 'Custom role deleted.',
        ]);
    }
}