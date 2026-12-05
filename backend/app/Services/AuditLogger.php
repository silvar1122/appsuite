<?php

namespace App\Services;

use App\Models\Asset;
use App\Models\AssetAssignment;
use App\Models\AuditLog;
use App\Models\User;
use App\Models\Ticket;

class AuditLogger
{
    private const ASSET_FIELDS = [
        'asset_tag',
        'type',
        'manufacturer',
        'model',
        'serial_number',
    ];

    private const EMPLOYEE_FIELDS = [
        'first_name',
        'last_name',
        'email',
        'department_id',
        'location_id',
    ];

    public function assetCreated(
        User $actor,
        Asset $asset,
        ?string $ipAddress,
    ): void {
        $this->write(
            'asset.created',
            $actor,
            'asset',
            $asset->id,
            ['changed_fields' => self::ASSET_FIELDS],
            $ipAddress,
        );
    }

    public function assetUpdated(
        User $actor,
        Asset $asset,
        array $changedFields,
        ?string $ipAddress,
    ): void {
        $this->write(
            'asset.updated',
            $actor,
            'asset',
            $asset->id,
            [
                'changed_fields' => array_values(
                    array_intersect(self::ASSET_FIELDS, $changedFields),
                ),
            ],
            $ipAddress,
        );
    }

    public function assetRetired(
        User $actor,
        Asset $asset,
        string $retirementReason,
        ?string $ipAddress,
    ): void {
        $this->write(
            'asset.retired',
            $actor,
            'asset',
            $asset->id,
            [
                'old_status' => 'active',
                'new_status' => 'retired',
                'retirement_reason' => $retirementReason,
            ],

            $ipAddress,
        );
    }

    public function assetAssigned(
        User $actor,
        AssetAssignment $assignment,
        ?string $ipAddress,
    ): void {
        $this->write(
            'asset.assigned',
            $actor,
            'asset_assignment',
            $assignment->id,
            [
                'asset_id' => $assignment->asset_id,
                'employee_id' => $assignment->user_id,
            ],
            $ipAddress,
        );
    }

    public function assetReturned(
        User $actor,
        AssetAssignment $assignment,
        ?string $ipAddress,
    ): void {
        $this->write(
            'asset.returned',
            $actor,
            'asset_assignment',
            $assignment->id,
            [
                'asset_id' => $assignment->asset_id,
                'employee_id' => $assignment->user_id,
            ],
            $ipAddress,
        );
    }

    public function assetDeleted(
        User $actor,
        Asset $asset,
        ?string $ipAddress,
    ): void {
        $this->write(
            'asset.deleted',
            $actor,
            'asset',
            $asset->id,
            [
                'asset_tag' => $asset->asset_tag,
                'status' => $asset->status,
            ],
            $ipAddress,
        );
    }

    public function ticketCreated(
        User $actor,
        Ticket $ticket,
        ?string $ipAddress,
    ): void {
        $this->write(
            'ticket.created',
            $actor,
            'ticket',
            $ticket->id,
            [
                'asset_id' => $ticket->asset_id,
                'assignment_id' => $ticket->assignment_id,
                'reporter_user_id' => $ticket->reporter_user_id,
            ],
            $ipAddress,
        );
    }

    public function ticketProgressed(
        User $actor,
        Ticket $ticket,
        ?string $ipAddress,
    ): void {
        $this->write(
            'ticket.progressed',
            $actor,
            'ticket',
            $ticket->id,
            [
                'asset_id' => $ticket->asset_id,
                'assignment_id' => $ticket->assignment_id,
                'reporter_user_id' => $ticket->reporter_user_id,
                'old_status' => 'open',
                'new_status' => 'in_progress',
            ],
            $ipAddress,
        );
    }

    public function ticketClosed(
        User $actor,
        Ticket $ticket,
        ?string $ipAddress,
    ): void {
        $this->write(
            'ticket.closed',
            $actor,
            'ticket',
            $ticket->id,
            [
                'asset_id' => $ticket->asset_id,
                'assignment_id' => $ticket->assignment_id,
                'reporter_user_id' => $ticket->reporter_user_id,
                'old_status' => 'in_progress',
                'new_status' => 'closed',
                'resolution_remark' => $ticket->resolution_remark,
            ],
            $ipAddress,
        );
    }

    public function employeeCreated(
        User $actor,
        User $employee,
        ?string $ipAddress,
    ): void {
        $this->write(
            'employee.created',
            $actor,
            'user',
            $employee->id,
            ['role_slug' => 'staff_member'],
            $ipAddress,
        );
    }


    public function employeeUpdated(
        User $actor,
        User $employee,
        array $changedFields,
        ?string $ipAddress,
    ): void {
        $this->write(
            'employee.updated',
            $actor,
            'user',
            $employee->id,
            [
                'changed_fields' => array_values(
                    array_intersect(self::EMPLOYEE_FIELDS, $changedFields),
                ),
            ],
            $ipAddress,
        );
    }

    public function employeeDeactivated(
        User $actor,
        User $employee,
        ?string $ipAddress,
    ): void {
        $this->write(
            'employee.deactivated',
            $actor,
            'user',
            $employee->id,
            [
                'old_status' => 'active',
                'new_status' => 'deactivated',
            ],
            $ipAddress,
        );
    }

    public function employeeInvitationResent(
        User $actor,
        User $employee,
        ?string $ipAddress,
    ): void {
        $this->write(
            'employee.invitation_resent',
            $actor,
            'user',
            $employee->id,
            [],
            $ipAddress,
        );
    }

    public function employeeActivated(
        User $actor,
        User $employee,
        ?string $ipAddress,
    ): void {
        $this->write(
            'employee.activated',
            $actor,
            'user',
            $employee->id,
            [
                'old_status' => 'deactivated',
                'new_status' => 'active',
            ],
            $ipAddress,
        );
    }

    public function loginSucceeded(
        User $user,
        string $guard,
        ?string $ipAddress,
    ): void {
        $this->write(
            'auth.login_succeeded',
            $user,
            'user',
            $user->id,
            ['guard' => $guard],
            $ipAddress,
        );
    }

    public function loginFailed(
        ?User $user,
        string $guard,
        string $identifier,
        ?string $ipAddress,
    ): void {
        $normalizedIdentifier = mb_strtolower(trim($identifier));

        $this->write(
            'auth.login_failed',
            $user,
            'user',
            $user?->id,
            [
                'guard' => $guard,
                'identifier_fingerprint' => $normalizedIdentifier === ''
                    ? null
                    : hash_hmac(
                        'sha256',
                        $normalizedIdentifier,
                        (string) config('app.key'),
                    ),
            ],
            $ipAddress,
        );
    }

    public function loginMfaFailed(User $user, ?string $ipAddress): void
    {
        $this->write(
            'auth.login_failed',
            $user,
            'user',
            $user->id,
            [
                'guard' => 'web',
                'stage' => 'mfa',
            ],
            $ipAddress,
        );
    }

    private function write(
        string $eventType,
        ?User $actor,
        string $subjectType,
        ?int $subjectId,
        array $metadata,
        ?string $ipAddress,
    ): void {
        $log = new AuditLog();
        $log->actor_user_id = $actor?->id;
        $log->event_type = $eventType;
        $log->subject_type = $subjectType;
        $log->subject_id = $subjectId;
        $log->metadata = $metadata;
        $log->ip_address = $ipAddress;
        $log->created_at = now();
        $log->save();
    }
}