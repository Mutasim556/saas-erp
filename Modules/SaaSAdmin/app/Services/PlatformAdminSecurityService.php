<?php

namespace Modules\SaaSAdmin\Services;

use App\Models\PlatformAdmin;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class PlatformAdminSecurityService
{
    public function __construct(private readonly PlatformRbacService $rbac)
    {
    }

    public function generateReference(): string
    {
        do {
            $ref = 'ADM-' . strtoupper(Str::random(6));
        } while (PlatformAdmin::where('reference', $ref)->exists());

        return $ref;
    }

    public function recordAudit(
        PlatformAdmin $actor,
        string $action,
        ?PlatformAdmin $target,
        string $details,
        ?string $ipAddress = null,
        ?array $previousState = null,
        ?array $newState = null,
        ?string $reason = null,
        string $result = 'success'
    ): void {
        DB::table('platform_audit_logs')->insert([
            'admin_id' => $actor->id,
            'target_admin_id' => $target?->id,
            'action' => $action,
            'resource_type' => 'PlatformAdmin',
            'resource_id' => $target ? (string) $target->id : null,
            'details' => $details,
            'previous_state' => $previousState ? json_encode($previousState) : null,
            'new_state' => $newState ? json_encode($newState) : null,
            'reason' => $reason,
            'result' => $result,
            'correlation_id' => (string) Str::uuid(),
            'ip_address' => $ipAddress,
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }

    public function assertNotLastActiveSuperAdmin(PlatformAdmin $target, string $operation): void
    {
        if (! $target->isSuperAdmin() || ! $target->isActive()) {
            return;
        }

        $activeSuperCount = PlatformAdmin::where('role', 'super_admin')
            ->where('status', 'active')
            ->lockForUpdate()
            ->count();

        if ($activeSuperCount <= 1) {
            throw ValidationException::withMessages([
                'status' => "Cannot {$operation} the final active Super Administrator.",
            ]);
        }
    }

    public function createAdministrator(
        PlatformAdmin $actor,
        array $data,
        ?UploadedFile $avatar = null,
        ?string $ipAddress = null
    ): array {
        if (! $this->rbac->canDelegateRole($actor, $data['role'])) {
            abort(403, 'You are not authorized to assign the selected platform role.');
        }

        return DB::transaction(function () use ($actor, $data, $avatar, $ipAddress) {
            $activationMode = $data['activation_mode'] ?? 'invitation';
            $avatarPath = $avatar ? $avatar->store('platform/avatars', 'public') : null;

            $plainPassword = $activationMode === 'temporary_password'
                ? $data['password']
                : Str::random(32);

            $admin = PlatformAdmin::create([
                'reference' => $this->generateReference(),
                'name' => $data['name'],
                'email' => strtolower(trim($data['email'])),
                'phone' => $data['phone'] ?? null,
                'designation' => $data['designation'] ?? null,
                'preferred_language' => $data['preferred_language'] ?? 'en',
                'avatar_path' => $avatarPath,
                'password' => Hash::make($plainPassword),
                'role' => $data['role'],
                'status' => $activationMode === 'invitation' ? 'pending' : 'active',
                'is_protected' => $data['role'] === 'super_admin',
                'must_change_password' => $activationMode === 'temporary_password',
                'invitation_status' => $activationMode === 'invitation' ? 'pending' : 'accepted',
            ]);

            $invitation = null;
            if ($activationMode === 'invitation') {
                $rawToken = Str::random(64);
                $invitationId = DB::table('platform_admin_invitations')->insertGetId([
                    'platform_admin_id' => $admin->id,
                    'invited_by' => $actor->id,
                    'email' => $admin->email,
                    'role_slug' => $admin->role,
                    'token_hash' => hash('sha256', $rawToken),
                    'status' => 'pending',
                    'expires_at' => now()->addHours(48),
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
                $invitation = ['id' => $invitationId, 'status' => 'pending'];
            }

            $this->recordAudit(
                $actor,
                'platform_admin_created',
                $admin,
                "Created {$admin->role} ({$admin->reference}): {$admin->email}",
                $ipAddress,
                null,
                [
                    'reference' => $admin->reference,
                    'role' => $admin->role,
                    'status' => $admin->status,
                    'activation_mode' => $activationMode,
                ]
            );

            return [
                'administrator' => $admin,
                'invitation' => $invitation,
            ];
        });
    }

    public function changeRole(
        PlatformAdmin $actor,
        PlatformAdmin $target,
        string $newRole,
        string $reason,
        ?string $ipAddress = null
    ): PlatformAdmin {
        if (! $this->rbac->canDelegateRole($actor, $newRole)) {
            abort(403, 'You are not authorized to delegate the target role.');
        }

        return DB::transaction(function () use ($actor, $target, $newRole, $reason, $ipAddress) {
            $locked = PlatformAdmin::where('id', $target->id)->lockForUpdate()->firstOrFail();

            if ($locked->isSuperAdmin() && $newRole !== 'super_admin') {
                $this->assertNotLastActiveSuperAdmin($locked, 'demote');
            }

            $previousRole = $locked->role;
            $locked->role = $newRole;
            $locked->is_protected = $newRole === 'super_admin';
            $locked->save();

            $this->recordAudit(
                $actor,
                'platform_admin_role_changed',
                $locked,
                "Changed role for {$locked->email} from {$previousRole} to {$newRole}",
                $ipAddress,
                ['role' => $previousRole],
                ['role' => $newRole],
                $reason
            );

            return $locked;
        });
    }

    public function suspend(
        PlatformAdmin $actor,
        PlatformAdmin $target,
        string $reason,
        ?string $ipAddress = null
    ): PlatformAdmin {
        if ($actor->id === $target->id) {
            throw ValidationException::withMessages([
                'status' => 'You cannot suspend your own active platform administrator account.',
            ]);
        }

        return DB::transaction(function () use ($actor, $target, $reason, $ipAddress) {
            $locked = PlatformAdmin::where('id', $target->id)->lockForUpdate()->firstOrFail();
            $this->assertNotLastActiveSuperAdmin($locked, 'suspend');

            $previousStatus = $locked->status;
            $locked->status = 'suspended';
            $locked->save();

            DB::table('platform_admin_sessions')
                ->where('platform_admin_id', $locked->id)
                ->whereNull('revoked_at')
                ->update([
                    'revoked_at' => now(),
                    'revoked_by' => $actor->id,
                    'updated_at' => now(),
                ]);

            $this->recordAudit(
                $actor,
                'platform_admin_suspended',
                $locked,
                "Suspended {$locked->email}",
                $ipAddress,
                ['status' => $previousStatus],
                ['status' => 'suspended'],
                $reason
            );

            return $locked;
        });
    }

    public function reactivate(
        PlatformAdmin $actor,
        PlatformAdmin $target,
        string $reason,
        ?string $ipAddress = null
    ): PlatformAdmin {
        return DB::transaction(function () use ($actor, $target, $reason, $ipAddress) {
            $locked = PlatformAdmin::where('id', $target->id)->lockForUpdate()->firstOrFail();
            $previousStatus = $locked->status;
            $locked->status = 'active';
            $locked->save();

            $this->recordAudit(
                $actor,
                'platform_admin_reactivated',
                $locked,
                "Reactivated {$locked->email}",
                $ipAddress,
                ['status' => $previousStatus],
                ['status' => 'active'],
                $reason
            );

            return $locked;
        });
    }

    public function revokeSession(PlatformAdmin $actor, int $sessionId, ?string $ipAddress = null): void
    {
        $session = DB::table('platform_admin_sessions')->where('id', $sessionId)->first();
        if (! $session) {
            abort(404, 'Session not found.');
        }

        DB::table('platform_admin_sessions')
            ->where('id', $sessionId)
            ->update([
                'revoked_at' => now(),
                'revoked_by' => $actor->id,
                'updated_at' => now(),
            ]);

        $target = PlatformAdmin::find($session->platform_admin_id);
        $this->recordAudit(
            $actor,
            'platform_admin_session_revoked',
            $target,
            "Revoked session #{$sessionId} for " . ($target?->email ?? 'unknown'),
            $ipAddress
        );
    }

    public function resendInvitation(PlatformAdmin $actor, int $invitationId, ?string $ipAddress = null): void
    {
        $inv = DB::table('platform_admin_invitations')->where('id', $invitationId)->first();
        if (! $inv) {
            abort(404, 'Invitation not found.');
        }

        $rawToken = Str::random(64);
        DB::table('platform_admin_invitations')
            ->where('id', $invitationId)
            ->update([
                'token_hash' => hash('sha256', $rawToken),
                'status' => 'pending',
                'expires_at' => now()->addHours(48),
                'cancelled_at' => null,
                'updated_at' => now(),
            ]);

        $target = PlatformAdmin::find($inv->platform_admin_id);
        $this->recordAudit(
            $actor,
            'platform_admin_invitation_resent',
            $target,
            "Resent invitation #{$invitationId} to {$inv->email}",
            $ipAddress
        );
    }

    public function cancelInvitation(PlatformAdmin $actor, int $invitationId, ?string $ipAddress = null): void
    {
        $inv = DB::table('platform_admin_invitations')->where('id', $invitationId)->first();
        if (! $inv) {
            abort(404, 'Invitation not found.');
        }

        DB::table('platform_admin_invitations')
            ->where('id', $invitationId)
            ->update([
                'status' => 'cancelled',
                'cancelled_at' => now(),
                'updated_at' => now(),
            ]);

        if ($inv->platform_admin_id) {
            PlatformAdmin::where('id', $inv->platform_admin_id)
                ->where('invitation_status', 'pending')
                ->update(['invitation_status' => 'cancelled']);
        }

        $target = PlatformAdmin::find($inv->platform_admin_id);
        $this->recordAudit(
            $actor,
            'platform_admin_invitation_cancelled',
            $target,
            "Cancelled invitation #{$invitationId} for {$inv->email}",
            $ipAddress
        );
    }
}
