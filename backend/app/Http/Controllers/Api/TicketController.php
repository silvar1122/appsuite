<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;

use App\Models\Asset;
use App\Models\Ticket;
use App\Models\User;
use App\Services\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class TicketController extends Controller
{
    //
    public function store(
        Request $request,
        Asset $asset,
        AuditLogger $auditLogger,
    ): JsonResponse {
        $reporter = $request->user();

        if (!$reporter instanceof User) {
            abort(401);
        }

        $validated = $request->validate([
            'description' => ['required', 'string', 'max:2000'],
        ]);

        $ticket = DB::transaction(function () use ($asset, $reporter, $validated, $auditLogger, $request) {
            $lockedAsset = Asset::query()
                ->lockForUpdate()
                ->findOrFail($asset->id);

            if ($lockedAsset->status !== 'active') {
                throw ValidationException::withMessages([
                    'asset' => 'Tickets can only be raised for active assets.',
                ]);
            }

            $assignment = $lockedAsset->currentAssignment()
                ->where('user_id', $reporter->id)
                ->lockForUpdate()
                ->first();

            if (!$assignment) {
                abort(404);
            }

            if ($lockedAsset->tickets()->whereIn('status', ['open', 'in_progress'])->exists()) {
                throw ValidationException::withMessages([
                    'asset' => 'There is already an unresolved ticket for this asset.',
                ]);
            }

            $ticket = new Ticket();
            $ticket->asset()->associate($lockedAsset);
            $ticket->assignment()->associate($assignment);
            $ticket->reporter()->associate($reporter);
            $ticket->description = $validated['description'];
            $ticket->status = 'open';
            $ticket->save();

            $auditLogger->ticketCreated($reporter, $ticket, $request->ip());

            return $ticket;
        });

        return response()->json([
            'data' => [
                'id' => $ticket->id,
                'asset_id' => $ticket->asset_id,
                'description' => $ticket->description,
                'status' => $ticket->status,
                'created_at' => $ticket->created_at->toISOString(),
            ],
        ], 201);
    }

    public function start(
        Request $request,
        Ticket $ticket,
        AuditLogger $auditLogger,
    ): JsonResponse {
        $actor = $request->user();

        if (!$actor instanceof User) {
            abort(401);
        }

        $progressedTicket = DB::transaction(function () use ($ticket, $actor, $auditLogger, $request, ) {
            // Keep the same lock order as ticket creation and closure.
            Asset::query()
                ->lockForUpdate()
                ->findOrFail($ticket->asset_id);

            $lockedTicket = Ticket::query()
                ->lockForUpdate()
                ->findOrFail($ticket->id);

            if ($lockedTicket->status !== 'open') {
                throw ValidationException::withMessages([
                    'ticket' => 'Only open tickets can be moved to in progress.',
                ]);
            }

            $lockedTicket->status = 'in_progress';
            $lockedTicket->started_at = now();
            $lockedTicket->started_by_user_id = $actor->id;
            $lockedTicket->save();

            $auditLogger->ticketProgressed(
                $actor,
                $lockedTicket,
                $request->ip(),
            );

            return $lockedTicket;
        });

        return response()->json([
            'data' => [
                'id' => $progressedTicket->id,
                'status' => $progressedTicket->status,
                'started_at' => $progressedTicket->started_at->toISOString(),
            ],
        ]);
    }

    public function close(
        Request $request,
        Ticket $ticket,
        AuditLogger $auditLogger,
    ): JsonResponse {
        $actor = $request->user();

        if (!$actor instanceof User) {
            abort(401);
        }

        $validated = $request->validate([
            'resolution_remark' => ['required', 'string', 'max:2000'],
        ]);

        $closedTicket = DB::transaction(function () use ($ticket, $actor, $auditLogger, $request, $validated, ) {
            Asset::query()
                ->lockForUpdate()
                ->findOrFail($ticket->asset_id);

            $lockedTicket = Ticket::query()
                ->lockForUpdate()
                ->findOrFail($ticket->id);

            if ($lockedTicket->status !== 'in_progress') {
                throw ValidationException::withMessages([
                    'ticket' => 'Only in-progress tickets can be closed.',
                ]);
            }

            $lockedTicket->status = 'closed';
            $lockedTicket->closed_at = now();
            $lockedTicket->closed_by_user_id = $actor->id;
            $lockedTicket->resolution_remark = trim($validated['resolution_remark']);
            $lockedTicket->save();

            $auditLogger->ticketClosed(
                $actor,
                $lockedTicket,
                $request->ip(),
            );

            return $lockedTicket;
        });

        return response()->json([
            'data' => [
                'id' => $closedTicket->id,
                'asset_id' => $closedTicket->asset_id,
                'description' => $closedTicket->description,
                'status' => $closedTicket->status,
                'closed_at' => $closedTicket->closed_at->toISOString(),
                'closed_by_user_id' => $closedTicket->closed_by_user_id,
                'resolution_remark' => $closedTicket->resolution_remark,
            ],
        ]);
    }
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();

        if (!$user instanceof User) {
            abort(401);
        }

        $canViewAll = $user->hasPermission('tickets.view_all');
        $canViewOwn = $user->hasPermission('tickets.view_own');

        if (!$canViewAll && !$canViewOwn) {
            abort(403);
        }


        $filters = $request->validate([
            'asset_id' => ['sometimes', 'integer', 'exists:assets,id'],
            'search' => ['nullable', 'string', 'max:100'],
            'status' => ['nullable', 'string', 'in:open,in_progress,closed'],
        ]);

        $tickets = Ticket::query()
            ->with([
                'asset:id,asset_tag,type',
                'reporter:id,first_name,last_name',
                'startedBy:id,first_name,last_name',
                'closedBy:id,first_name,last_name',
            ]);

        if (!$canViewAll) {
            $tickets->where('reporter_user_id', $user->id);
        }
        if (isset($filters['asset_id'])) {
            $tickets->where('asset_id', $filters['asset_id']);
        }

        if (!empty($filters['status'])) {
            $tickets->where('status', $filters['status']);
        }

        if (!empty($filters['search'])) {
            $search = trim($filters['search']);

            $tickets->where(function ($query) use ($search) {
                $query->where('description', 'like', "%{$search}%")
                    ->orWhereHas(
                        'asset',
                        fn($assetQuery) =>
                            $assetQuery->where('asset_tag', 'like', "%{$search}%")
                    );
            });
        }

        $paginator = $tickets
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->paginate(25);

        return response()->json([
            'data' => $paginator->getCollection()
                ->map(fn(Ticket $ticket) => [
                    'id' => $ticket->id,
                    'asset' => [
                        'id' => $ticket->asset->id,
                        'asset_tag' => $ticket->asset->asset_tag,
                        'type' => $ticket->asset->type,
                    ],
                    'reporter' => [
                        'id' => $ticket->reporter->id,
                        'first_name' => $ticket->reporter->first_name,
                        'last_name' => $ticket->reporter->last_name,
                    ],
                    'description' => $ticket->description,
                    'status' => $ticket->status,
                    'created_at' => $ticket->created_at->toISOString(),
                    'started_at' => $ticket->started_at?->toISOString(),
                    'started_by' => $ticket->startedBy ? [
                        'id' => $ticket->startedBy->id,
                        'first_name' => $ticket->startedBy->first_name,
                        'last_name' => $ticket->startedBy->last_name,
                    ] : null,
                    'closed_at' => $ticket->closed_at?->toISOString(),
                    'closed_by' => $ticket->closedBy ? [
                        'id' => $ticket->closedBy->id,
                        'first_name' => $ticket->closedBy->first_name,
                        'last_name' => $ticket->closedBy->last_name,
                    ] : null,
                    'resolution_remark' => $ticket->resolution_remark,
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
