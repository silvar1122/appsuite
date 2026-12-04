<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\Role;
use App\Models\User;
use App\Services\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use App\Models\Asset;
use App\Models\AssetAssignment;
use App\Models\AuditLog;
use Throwable;

class EmployeeController extends Controller
{
    //
    public function store(Request $request, AuditLogger $auditLogger): JsonResponse
    {
        $actor = $request->user();

        if (!$actor instanceof User) {
            abort(401);
        }

        $validated = $request->validate([
            'first_name' => ['required', 'string', 'max:100'],
            'last_name' => ['required', 'string', 'max:100'],
            'email' => [
                'required',
                'string',
                'email',
                'max:255',
                Rule::unique('users', 'email'),
            ],
            'department_id' => ['nullable', 'integer', 'exists:departments,id'],
            'location_id' => ['nullable', 'integer', 'exists:locations,id'],
        ]);

        $staffRole = Role::query()
            ->where('slug', 'staff_member')
            ->firstOrFail();

        $employee = DB::transaction(function () use ($validated, $actor, $staffRole, $auditLogger, $request, ) {
            $employee = new User();
            $employee->first_name = $validated['first_name'];
            $employee->last_name = $validated['last_name'];
            $employee->email = Str::lower($validated['email']);
            $employee->department_id = $validated['department_id'] ?? null;
            $employee->location_id = $validated['location_id'] ?? null;
            $employee->password = Str::random(64);
            $employee->account_status = 'pending_activation';
            $employee->save();

            $employee->roles()->attach($staffRole->id);

            $auditLogger->employeeCreated($actor, $employee, $request->ip());

            return $employee;
        });

        // Send after commit so the link cannot arrive before the account exists.
        $setupEmailSent = false;

        try {
            $setupEmailSent = Password::sendResetLink([
                'email' => $employee->email,
            ]) === Password::RESET_LINK_SENT;
        } catch (Throwable $exception) {
            report($exception);
        }

        return response()->json([
            'data' => [
                'id' => $employee->id,
                'first_name' => $employee->first_name,
                'last_name' => $employee->last_name,
                'email' => $employee->email,
                'department_id' => $employee->department_id,
                'location_id' => $employee->location_id,
                'account_status' => $employee->account_status,
            ],
            'password_setup_email_sent' => $setupEmailSent,
        ], 201);
    }

    public function index(Request $request): JsonResponse
    {
        $manager = $request->user();

        if (!$manager instanceof User) {
            abort(401);
        }

        if (!$manager->hasPermission('employees.view_all')) {
            abort(403);
        }

        $paginator = User::query()
            ->with('roles:id,name,slug')
            ->orderBy('last_name')
            ->orderBy('first_name')
            ->orderBy('id')
            ->paginate(25);

        return response()->json([
            'data' => $paginator->getCollection()
                ->map(fn(User $employee) => [
                    'id' => $employee->id,
                    'first_name' => $employee->first_name,
                    'last_name' => $employee->last_name,
                    'email' => $employee->email,
                    'account_status' => $employee->account_status,
                    'department_id' => $employee->department_id,
                    'location_id' => $employee->location_id,
                    'roles' => $employee->roles
                        ->map(fn(Role $role) => [
                            'id' => $role->id,
                            'name' => $role->name,
                            'slug' => $role->slug,
                        ])
                        ->values(),
                ])
                ->values(),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
        ]);
    }

    public function update(
        Request $request,
        User $employee,
        AuditLogger $auditLogger,
    ): JsonResponse {
        $actor = $request->user();

        if (!$actor instanceof User) {
            abort(401);
        }

        $validated = $request->validate([
            'first_name' => ['sometimes', 'required', 'string', 'max:100'],
            'last_name' => ['sometimes', 'required', 'string', 'max:100'],
            'email' => [
                'sometimes',
                'required',
                'string',
                'email',
                'max:255',
                Rule::unique('users', 'email')->ignore($employee->id),
            ],
            'department_id' => ['sometimes', 'nullable', 'integer', 'exists:departments,id'],
            'location_id' => ['sometimes', 'nullable', 'integer', 'exists:locations,id'],
        ]);

        if ($validated === []) {
            throw ValidationException::withMessages([
                'employee' => 'Provide at least one field to update.',
            ]);
        }

        if (isset($validated['email'])) {
            $validated['email'] = Str::lower($validated['email']);
        }

        $updatedEmployee = DB::transaction(function () use ($employee, $validated, $actor, $auditLogger, $request, ) {
            $lockedEmployee = User::query()
                ->lockForUpdate()
                ->findOrFail($employee->id);

            $emailChanged = isset($validated['email'])
                && $validated['email'] !== $lockedEmployee->email;

            if ($emailChanged) {
                // Invalidate any reset link addressed to the old email.
                Password::broker()->deleteToken($lockedEmployee);
            }

            $lockedEmployee->fill($validated);
            $changedFields = array_keys($lockedEmployee->getDirty());

            if ($changedFields !== []) {
                $lockedEmployee->save();

                $auditLogger->employeeUpdated(
                    $actor,
                    $lockedEmployee,
                    $changedFields,
                    $request->ip(),
                );
            }

            return $lockedEmployee;
        });

        return response()->json([
            'data' => [
                'id' => $updatedEmployee->id,
                'first_name' => $updatedEmployee->first_name,
                'last_name' => $updatedEmployee->last_name,
                'email' => $updatedEmployee->email,
                'account_status' => $updatedEmployee->account_status,
                'department_id' => $updatedEmployee->department_id,
                'location_id' => $updatedEmployee->location_id,
            ],
        ]);
    }

    public function deactivate(
        Request $request,
        User $employee,
        AuditLogger $auditLogger,
    ): JsonResponse {
        $actor = $request->user();

        if (!$actor instanceof User) {
            abort(401);
        }

        if ($actor->is($employee)) {
            throw ValidationException::withMessages([
                'employee' => 'You cannot deactivate your own account.',
            ]);
        }

        $deactivatedEmployee = DB::transaction(function () use ($employee, $actor, $auditLogger, $request, ) {
            // Lock assigned assets first, matching assignment/return lock ordering.
            $assetIds = AssetAssignment::query()
                ->where('user_id', $employee->id)
                ->whereNull('returned_at')
                ->orderBy('asset_id')
                ->pluck('asset_id');

            Asset::query()
                ->whereIn('id', $assetIds)
                ->orderBy('id')
                ->lockForUpdate()
                ->get();

            $lockedEmployee = User::query()
                ->lockForUpdate()
                ->findOrFail($employee->id);

            if ($lockedEmployee->account_status !== 'active') {
                throw ValidationException::withMessages([
                    'employee' => 'This account is already deactivated.',
                ]);
            }

            $hasOpenAssignments = AssetAssignment::query()
                ->where('user_id', $lockedEmployee->id)
                ->whereNull('returned_at')
                ->exists();

            if ($hasOpenAssignments) {
                throw ValidationException::withMessages([
                    'employee' => 'Return all assigned assets and record a return reason before deactivation.',
                ]);
            }

            Password::broker()->deleteToken($lockedEmployee);

            $lockedEmployee->account_status = 'deactivated';
            $lockedEmployee->save();

            if (config('session.driver') === 'database') {
                DB::table(config('session.table', 'sessions'))
                    ->where('user_id', $lockedEmployee->id)
                    ->delete();
            }

            $auditLogger->employeeDeactivated(
                $actor,
                $lockedEmployee,
                $request->ip(),
            );

            return $lockedEmployee;
        });

        return response()->json([
            'data' => [
                'id' => $deactivatedEmployee->id,
                'account_status' => $deactivatedEmployee->account_status,
            ],
        ]);
    }

    public function activate(
        Request $request,
        User $employee,
        AuditLogger $auditLogger,
    ): JsonResponse {
        $actor = $request->user();

        if (!$actor instanceof User) {
            abort(401);
        }

        $activatedEmployee = DB::transaction(function () use ($employee, $actor, $auditLogger, $request, ) {
            $lockedEmployee = User::query()
                ->lockForUpdate()
                ->findOrFail($employee->id);

            if ($lockedEmployee->account_status !== 'deactivated') {
                throw ValidationException::withMessages([
                    'employee' => 'This account is already active.',
                ]);
            }

            $lockedEmployee->account_status = 'active';
            $lockedEmployee->save();

            $auditLogger->employeeActivated(
                $actor,
                $lockedEmployee,
                $request->ip(),
            );

            return $lockedEmployee;
        });

        return response()->json([
            'data' => [
                'id' => $activatedEmployee->id,
                'account_status' => $activatedEmployee->account_status,
            ],
        ]);
    }

    public function updateRoles(Request $request, User $employee): JsonResponse
    {
        $actor = $request->user();

        if (!$actor instanceof User) {
            abort(401);
        }

        if ($employee->roles()->where('slug', 'asset_manager')->exists()) {
            abort(403, 'The built-in Asset Manager role assignment cannot be changed here.');
        }

        $validated = $request->validate([
            'role_ids' => ['required', 'array'],
            'role_ids.*' => ['integer', 'distinct', 'exists:roles,id'],
        ]);

        $roles = Role::query()
            ->whereIn('id', $validated['role_ids'])
            ->get();

        if ($roles->contains('slug', 'asset_manager')) {
            throw ValidationException::withMessages([
                'role_ids' => 'The built-in Asset Manager role cannot be assigned here.',
            ]);
        }

        $updatedRoles = DB::transaction(function () use ($employee, $validated, $actor, $request): array {
            $lockedEmployee = User::query()
                ->lockForUpdate()
                ->findOrFail($employee->id);

            if ($lockedEmployee->roles()->where('slug', 'asset_manager')->exists()) {
                abort(403, 'The built-in Asset Manager role assignment cannot be changed here.');
            }

            $previousRoleSlugs = $lockedEmployee->roles()
                ->orderBy('slug')
                ->pluck('slug')
                ->all();

            $lockedEmployee->roles()->sync($validated['role_ids']);

            $newRoleSlugs = $lockedEmployee->roles()
                ->orderBy('slug')
                ->pluck('slug')
                ->all();

            $log = new AuditLog();
            $log->actor_user_id = $actor->id;
            $log->event_type = 'employee.roles_updated';
            $log->subject_type = 'user';
            $log->subject_id = $lockedEmployee->id;
            $log->metadata = [
                'previous_role_slugs' => $previousRoleSlugs,
                'new_role_slugs' => $newRoleSlugs,
            ];
            $log->ip_address = $request->ip();
            $log->created_at = now();
            $log->save();

            return $lockedEmployee->roles()
                ->orderBy('name')
                ->get(['roles.id', 'roles.name', 'roles.slug'])
                ->toArray();
        });

        return response()->json([
            'data' => [
                'employee_id' => $employee->id,
                'roles' => $updatedRoles,
            ],
        ]);
    }

    public function resendInvitation(
        Request $request,
        User $employee,
        AuditLogger $auditLogger,
    ): JsonResponse {
        $actor = $request->user();

        if (!$actor instanceof User) {
            abort(401);
        }

        if ($employee->account_status !== 'pending_activation') {
            throw ValidationException::withMessages([
                'employee' => 'An invitation can only be resent for a pending account.',
            ]);
        }

        try {
            $status = Password::sendResetLink(['email' => $employee->email]);
        } catch (Throwable $exception) {
            report($exception);

            return response()->json([
                'message' => 'Could not send the activation invitation.',
            ], 500);
        }

        if ($status === Password::RESET_THROTTLED) {
            return response()->json([
                'message' => 'Please wait before resending this invitation.',
            ], 429);
        }

        if ($status !== Password::RESET_LINK_SENT) {
            return response()->json([
                'message' => 'Could not send the activation invitation.',
            ], 500);
        }

        $auditLogger->employeeInvitationResent($actor, $employee, $request->ip());

        return response()->json([
            'message' => 'Activation invitation sent.',
        ]);
    }
}
