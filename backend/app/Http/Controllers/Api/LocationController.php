<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Department;
use App\Models\Location;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class LocationController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json([
            'data' => Location::query()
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
            'name' => ['required', 'string', 'max:120', Rule::unique('locations', 'name')],
        ]);

        $location = DB::transaction(function () use ($validated, $actor, $request): Location {
            $location = Location::create($validated);

            $log = new AuditLog();
            $log->actor_user_id = $actor->id;
            $log->event_type = 'location.created';
            $log->subject_type = 'location';
            $log->subject_id = $location->id;
            $log->metadata = ['name' => $location->name];
            $log->ip_address = $request->ip();
            $log->created_at = now();
            $log->save();

            return $location;
        });

        return response()->json([
            'data' => ['id' => $location->id, 'name' => $location->name],
        ], 201);
    }
}