import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { router } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import type { AdminRow, PlatformRole } from './types';

export type ActionMode = 'role' | 'suspend' | 'reactivate' | null;

interface Props {
    mode: ActionMode;
    administrator: AdminRow | null;
    roles: PlatformRole[];
    onClose: () => void;
}

export default function AdministratorActionDialog({ mode, administrator, roles, onClose }: Props) {
    const [reason, setReason] = useState('');
    const [selectedRole, setSelectedRole] = useState('');
    const [processing, setProcessing] = useState(false);

    const [errorMsg, setErrorMsg] = useState<string | null>(null);

    useEffect(() => {
        if (mode && administrator) {
            setReason('');
            setErrorMsg(null);
            setSelectedRole(administrator.role);
        }
    }, [mode, administrator?.id]);

    if (!mode || !administrator) {
        return null;
    }

    const handleConfirm = () => {
        if ((mode === 'suspend' || mode === 'role') && reason.trim().length < 3) {
            setErrorMsg('Please provide a reason (minimum 3 characters).');
            return;
        }
        setErrorMsg(null);
        setProcessing(true);

        const url =
            mode === 'role'
                ? `/admin/administrators/${administrator.id}/role`
                : mode === 'suspend'
                  ? `/admin/administrators/${administrator.id}/suspend`
                  : `/admin/administrators/${administrator.id}/reactivate`;

        const payload = mode === 'role' ? { role: selectedRole, reason } : { reason };

        router.post(url, payload, {
            preserveScroll: true,
            onSuccess: () => {
                onClose();
            },
            onError: (errors) => {
                const first = Object.values(errors)[0];
                setErrorMsg(typeof first === 'string' ? first : 'Operation failed.');
            },
            onFinish: () => setProcessing(false),
        });
    };

    return (
        <Dialog open={!!mode} onOpenChange={(open: boolean) => !open && onClose()}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>
                        {mode === 'role' && `Change Role — ${administrator.name}`}
                        {mode === 'suspend' && `Suspend Administrator — ${administrator.name}`}
                        {mode === 'reactivate' && `Reactivate Administrator — ${administrator.name}`}
                    </DialogTitle>
                    <DialogDescription>
                        {mode === 'suspend' &&
                            'Suspending this account immediately blocks platform authentication and revokes all active platform sessions.'}
                        {mode === 'reactivate' &&
                            'Reactivating this account restores login eligibility. Previously revoked sessions remain invalidated.'}
                        {mode === 'role' &&
                            `Current role: ${administrator.role_label}. Select a new role and provide an audit reason.`}
                    </DialogDescription>
                </DialogHeader>

                <div className="space-y-3 py-2">
                    {mode === 'role' && (
                        <div className="space-y-1.5">
                            <Label>Target Platform Role</Label>
                            <select
                                value={selectedRole}
                                onChange={(e) => setSelectedRole(e.target.value)}
                                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                            >
                                {roles.filter((r) => !r.is_archived).map((r) => (
                                    <option key={r.slug} value={r.slug}>
                                        {r.name} ({r.permission_count} permissions)
                                    </option>
                                ))}
                            </select>
                        </div>
                    )}

                    <div className="space-y-1.5">
                        <Label>Audit Reason {mode !== 'reactivate' ? '*' : '(Optional)'}</Label>
                        <textarea
                            rows={3}
                            placeholder="Document the administrative reason..."
                            value={reason}
                            onChange={(e) => setReason(e.target.value)}
                            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                        />
                    </div>
                    {errorMsg && <p className="text-xs text-rose-400">{errorMsg}</p>}
                </div>

                <DialogFooter>
                    <Button type="button" variant="outline" disabled={processing} onClick={onClose}>
                        Cancel
                    </Button>
                    <Button type="button" disabled={processing} onClick={handleConfirm}>
                        {processing ? 'Processing...' : 'Confirm'}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
