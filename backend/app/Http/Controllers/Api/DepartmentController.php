<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Department;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class DepartmentController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json([
            'data' => Department::query()
                ->orderBy('name')
                ->get(['id', 'name']),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $actor = $request->user();

        if (!$actor instanceof User) {
            abort(401);
        }

        $request->merge([
            'name' => Str::squish((string) $request->input('name', '')),
        ]);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120', Rule::unique('departments', 'name')],
        ]);

        $department = DB::transaction(function () use ($validated, $actor, $request): Department {
            $department = Department::create($validated);

            $log = new AuditLog();
            $log->actor_user_id = $actor->id;
            $log->event_type = 'department.created';
            $log->subject_type = 'department';
            $log->subject_id = $department->id;
            $log->metadata = ['name' => $department->name];
            $log->ip_address = $request->ip();
            $log->created_at = now();
            $log->save();

            return $department;
        });

        return response()->json([
            'data' => ['id' => $department->id, 'name' => $department->name],
        ], 201);
    }
}