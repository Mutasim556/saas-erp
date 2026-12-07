import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Activity, KeyRound, Lock, Mail, ShieldCheck, User } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { AdminRow, PermissionGroup } from './types';

interface Props {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    administrator: AdminRow | null;
    permissionCatalog: PermissionGroup[];
    onEdit: (admin: AdminRow) => void;
}

export default function AdministratorDetailsModal({ open, onOpenChange, administrator, permissionCatalog, onEdit }: Props) {
    const [loading, setLoading] = useState(false);
    const [details, setDetails] = useState<any>(null);
    const [activeTab, setActiveTab] = useState<'overview' | 'profile' | 'permissions' | 'sessions' | 'activity' | 'invitations'>('overview');

    useEffect(() => {
        if (!open || !administrator) {
            return;
        }
        setLoading(true);
        fetch(`/admin/administrators/${administrator.id}`, {
            headers: { Accept: 'application/json' },
        })
            .then((r) => r.json())
            .then((data) => setDetails(data))
            .catch(() => setDetails(null))
            .finally(() => setLoading(false));
    }, [open, administrator?.id]);

    if (!administrator) {
        return null;
    }

    const adminData = details?.administrator ?? administrator;
    const permissions: string[] = details?.administrator?.permissions ?? [];

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="flex max-h-[92dvh] w-[min(94vw,1240px)] max-w-none flex-col overflow-hidden p-0">
                <DialogHeader className="shrink-0 bg-gradient-to-r from-[#1E1B4B] via-[#3730A3] to-[#6366F1] px-6 py-5 text-white">
                    <div className="flex flex-wrap items-center justify-between gap-4 pr-8">
                        <div className="flex items-center gap-3.5">
                            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/15 text-lg font-bold">
                                {adminData.name.slice(0, 2).toUpperCase()}
                            </div>
                            <div>
                                <div className="flex items-center gap-2">
                                    <DialogTitle className="text-xl font-semibold text-white">
                                        {adminData.name}
                                    </DialogTitle>
                                    <Badge variant="secondary" className="bg-white/20 text-white border-0">
                                        {adminData.status}
                                    </Badge>
                                    {adminData.is_protected && (
                                        <Badge className="bg-amber-500/25 text-amber-100 border-amber-400/30">
                                            <Lock className="mr-1 h-3 w-3" /> Protected
                                        </Badge>
                                    )}
                                </div>
                                <p className="text-xs text-indigo-100">
                                    {adminData.reference} · {adminData.role_label} · {adminData.email}
                                </p>
                            </div>
                        </div>
                        <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            onClick={() => {
                                onOpenChange(false);
                                onEdit(administrator);
                            }}
                        >
                            Edit Administrator
                        </Button>
                    </div>
                </DialogHeader>

                <div className="min-h-0 flex-1 overflow-y-auto p-6">
                    {loading ? (
                        <div className="py-12 text-center text-sm text-muted-foreground">Loading administrator workspace...</div>
                    ) : (
                        <div className="space-y-4">
                            <div className="flex flex-wrap gap-1 rounded-lg border bg-muted/40 p-1">
                                {[
                                    { key: 'overview', label: 'Overview' },
                                    { key: 'profile', label: 'Profile' },
                                    { key: 'permissions', label: 'Roles & Permissions' },
                                    { key: 'sessions', label: `Sessions (${details?.sessions?.length ?? 0})` },
                                    { key: 'activity', label: `Activity (${details?.activity?.length ?? 0})` },
                                    { key: 'invitations', label: `Invitations (${details?.invitations?.length ?? 0})` },
                                ].map((t) => (
                                    <button
                                        key={t.key}
                                        type="button"
                                        onClick={() => setActiveTab(t.key as any)}
                                        className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                                            activeTab === t.key ? 'bg-background shadow-sm' : 'text-muted-foreground'
                                        }`}
                                    >
                                        {t.label}
                                    </button>
                                ))}
                            </div>

                            {activeTab === 'overview' && (
                                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                <div className="rounded-xl border p-4 space-y-2 text-sm">
                                    <div className="flex items-center gap-2 font-semibold">
                                        <User className="h-4 w-4 text-indigo-400" /> Identity Summary
                                    </div>
                                    <div className="grid grid-cols-2 gap-2 text-xs pt-2">
                                        <span className="text-muted-foreground">Reference</span>
                                        <span className="font-mono">{adminData.reference}</span>
                                        <span className="text-muted-foreground">Email</span>
                                        <span>{adminData.email}</span>
                                        <span className="text-muted-foreground">Phone</span>
                                        <span>{adminData.phone || '—'}</span>
                                        <span className="text-muted-foreground">Designation</span>
                                        <span>{adminData.designation || '—'}</span>
                                        <span className="text-muted-foreground">Language</span>
                                        <span className="uppercase">{adminData.preferred_language || 'en'}</span>
                                    </div>
                                </div>

                                <div className="rounded-xl border p-4 space-y-2 text-sm">
                                    <div className="flex items-center gap-2 font-semibold">
                                        <ShieldCheck className="h-4 w-4 text-emerald-400" /> Security & Access
                                    </div>
                                    <div className="grid grid-cols-2 gap-2 text-xs pt-2">
                                        <span className="text-muted-foreground">Platform Role</span>
                                        <span>{adminData.role_label}</span>
                                        <span className="text-muted-foreground">Granted Permissions</span>
                                        <span>{permissions.length}</span>
                                        <span className="text-muted-foreground">Invitation Status</span>
                                        <span className="capitalize">{adminData.invitation_status}</span>
                                        <span className="text-muted-foreground">Password Rotation</span>
                                        <span>{adminData.must_change_password ? 'Required on next login' : 'Up to date'}</span>
                                    </div>
                                </div>
                                </div>
                            )}

                            {activeTab === 'profile' && (
                                <div className="rounded-xl border p-4 text-sm space-y-2">
                                    <div className="font-semibold">Account Metadata</div>
                                    <p className="text-xs text-muted-foreground">
                                        Created: {adminData.created_at ? new Date(adminData.created_at).toLocaleString() : '—'} ·
                                        Last Login: {adminData.last_login_at ? new Date(adminData.last_login_at).toLocaleString() : 'Never'}
                                    </p>
                                </div>
                            )}

                            {activeTab === 'permissions' && (
                                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                                {permissionCatalog.map((group) => (
                                    <div key={group.group} className="rounded-xl border p-4">
                                        <div className="font-semibold text-sm mb-2">{group.label}</div>
                                        <div className="space-y-1.5">
                                            {group.permissions.map((perm) => {
                                                const has = permissions.includes(perm.key);
                                                return (
                                                    <div key={perm.key} className="flex items-center justify-between text-xs">
                                                        <span>{perm.label}</span>
                                                        <Badge variant={has ? 'default' : 'outline'}>
                                                            {has ? 'Allowed' : 'Denied'}
                                                        </Badge>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                ))}
                                </div>
                            )}

                            {activeTab === 'sessions' && (
                                <div className="space-y-2">
                                {(details?.sessions ?? []).length === 0 ? (
                                    <div className="rounded-xl border p-6 text-center text-xs text-muted-foreground">
                                        No recorded platform sessions for this administrator.
                                    </div>
                                ) : (
                                    (details?.sessions ?? []).map((s: any) => (
                                        <div key={s.id} className="flex items-center justify-between rounded-xl border p-3 text-xs">
                                            <div>
                                                <div className="font-medium flex items-center gap-2">
                                                    <KeyRound className="h-3.5 w-3.5 text-indigo-400" />
                                                    IP: {s.ip_address || '—'}
                                                </div>
                                                <div className="text-muted-foreground mt-0.5 truncate max-w-lg">
                                                    {s.user_agent || 'Unknown client'}
                                                </div>
                                            </div>
                                            <Badge variant={s.revoked_at ? 'destructive' : 'secondary'}>
                                                {s.revoked_at ? 'Revoked' : 'Recorded'}
                                            </Badge>
                                        </div>
                                    ))
                                )}
                                </div>
                            )}

                            {activeTab === 'activity' && (
                                <div className="space-y-2">
                                {(details?.activity ?? []).length === 0 ? (
                                    <div className="rounded-xl border p-6 text-center text-xs text-muted-foreground">
                                        No administrative audit events recorded.
                                    </div>
                                ) : (
                                    (details?.activity ?? []).map((log: any) => (
                                        <div key={log.id} className="rounded-xl border p-3 text-xs">
                                            <div className="flex items-center justify-between">
                                                <span className="font-semibold flex items-center gap-1.5">
                                                    <Activity className="h-3.5 w-3.5 text-indigo-400" />
                                                    {log.action}
                                                </span>
                                                <span className="text-muted-foreground">
                                                    {new Date(log.created_at).toLocaleString()}
                                                </span>
                                            </div>
                                            <div className="mt-1 text-muted-foreground">{log.details}</div>
                                        </div>
                                    ))
                                )}
                                </div>
                            )}

                            {activeTab === 'invitations' && (
                                <div className="space-y-2">
                                {(details?.invitations ?? []).length === 0 ? (
                                    <div className="rounded-xl border p-6 text-center text-xs text-muted-foreground">
                                        No invitation records for this account.
                                    </div>
                                ) : (
                                    (details?.invitations ?? []).map((inv: any) => (
                                        <div key={inv.id} className="flex items-center justify-between rounded-xl border p-3 text-xs">
                                            <div className="flex items-center gap-2">
                                                <Mail className="h-3.5 w-3.5 text-indigo-400" />
                                                <span>{inv.email}</span>
                                            </div>
                                            <Badge variant="secondary" className="capitalize">{inv.status}</Badge>
                                        </div>
                                    ))
                                )}
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
}
