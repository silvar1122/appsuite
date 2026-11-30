<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AuditLogController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $paginator = AuditLog::query()
            ->with('actor:id,first_name,last_name')
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->paginate(25);

        return response()->json([
            'data' => $paginator->getCollection()
                ->map(fn (AuditLog $log) => [
                    'id' => $log->id,
                    'actor' => $log->actor ? [
                        'id' => $log->actor->id,
                        'first_name' => $log->actor->first_name,
                        'last_name' => $log->actor->last_name,
                    ] : null,
                    'event_type' => $log->event_type,
                    'subject_type' => $log->subject_type,
                    'subject_id' => $log->subject_id,
                    'metadata' => $log->metadata,
                    'created_at' => $log->created_at?->toISOString(),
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
}