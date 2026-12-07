import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useForm } from '@inertiajs/react';
import { Check, ChevronLeft, ChevronRight, KeyRound, Mail, Shield, ShieldAlert, UserPlus } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { PermissionGroup, PlatformRole } from './types';

interface Props {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    roles: PlatformRole[];
    permissionCatalog: PermissionGroup[];
}

const STEPS = [
    { id: 1, title: 'Administrator Identity' },
    { id: 2, title: 'Role & Permissions' },
    { id: 3, title: 'Secure Activation' },
    { id: 4, title: 'Review & Create' },
];

export default function CreateAdministratorWizard({ open, onOpenChange, roles, permissionCatalog }: Props) {
    const [step, setStep] = useState(1);

    const form = useForm({
        name: '',
        email: '',
        phone: '',
        designation: '',
        preferred_language: 'en',
        role: 'platform_admin',
        activation_mode: 'invitation' as 'invitation' | 'temporary_password',
        password: '',
        password_confirmation: '',
    });

    const selectedRole = useMemo(
        () => roles.find((r) => r.slug === form.data.role) ?? roles[0],
        [roles, form.data.role]
    );

    const handleClose = (nextOpen: boolean) => {
        if (!nextOpen) {
            setStep(1);
            form.reset();
            form.clearErrors();
        }
        onOpenChange(nextOpen);
    };

    const canProceedStep1 = form.data.name.trim().length >= 2 && form.data.email.includes('@');
    const canProceedStep3 =
        form.data.activation_mode === 'invitation' ||
        (form.data.password.length >= 8 && form.data.password === form.data.password_confirmation);

    const handleSubmit = () => {
        form.post('/admin/administrators', {
            preserveScroll: true,
            onSuccess: () => {
                handleClose(false);
            },
            onError: () => {
                // Errors are displayed via form.errors
            },
        });
    };

    const initials = form.data.name
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((p) => p[0]?.toUpperCase())
        .join('') || 'AD';

    return (
        <Dialog open={open} onOpenChange={handleClose}>
            <DialogContent className="flex max-h-[92dvh] w-[min(94vw,1100px)] max-w-none flex-col overflow-hidden p-0">
                <DialogHeader className="shrink-0 bg-gradient-to-r from-[#1E1B4B] via-[#3730A3] to-[#6366F1] px-6 py-5 text-white">
                    <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15">
                            <UserPlus className="h-5 w-5" />
                        </div>
                        <div>
                            <DialogTitle className="text-xl font-semibold text-white">
                                Create Platform Administrator
                            </DialogTitle>
                            <p className="text-xs text-indigo-100">
                                Provision an isolated SaaS control-plane identity with least-privilege RBAC.
                            </p>
                        </div>
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                        {STEPS.map((s) => {
                            const active = step === s.id;
                            const done = step > s.id;
                            return (
                                <button
                                    key={s.id}
                                    type="button"
                                    onClick={() => s.id < step && setStep(s.id)}
                                    className={`flex items-center gap-2 rounded-lg px-3 py-2 text-left text-xs transition ${
                                        active
                                            ? 'bg-white text-indigo-950 font-semibold'
                                            : done
                                              ? 'bg-emerald-500/25 text-white'
                                              : 'bg-white/10 text-indigo-100'
                                    }`}
                                >
                                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-current text-[11px]">
                                        {done ? <Check className="h-3 w-3" /> : s.id}
                                    </span>
                                    <span className="truncate">{s.title}</span>
                                </button>
                            );
                        })}
                    </div>
                </DialogHeader>

                <div className="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto lg:grid-cols-12">
                    <div className="space-y-5 p-6 lg:col-span-8">
                        {step === 1 && (
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <div className="space-y-1.5 sm:col-span-2">
                                    <Label>Full Name *</Label>
                                    <Input
                                        autoComplete="off"
                                        placeholder="e.g. Ayesha Rahman"
                                        value={form.data.name}
                                        onChange={(e) => form.setData('name', e.target.value)}
                                        className="h-11"
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <Label>Email Address *</Label>
                                    <Input
                                        type="email"
                                        autoComplete="off"
                                        name="new_platform_admin_email"
                                        placeholder="admin@platform.com"
                                        value={form.data.email}
                                        onChange={(e) => form.setData('email', e.target.value)}
                                        className="h-11"
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <Label>Phone Number</Label>
                                    <Input
                                        autoComplete="off"
                                        placeholder="+8801XXXXXXXXX"
                                        value={form.data.phone}
                                        onChange={(e) => form.setData('phone', e.target.value)}
                                        className="h-11"
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <Label>Designation</Label>
                                    <Input
                                        autoComplete="off"
                                        placeholder="e.g. Platform Security Lead"
                                        value={form.data.designation}
                                        onChange={(e) => form.setData('designation', e.target.value)}
                                        className="h-11"
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <Label>Preferred Language</Label>
                                    <select
                                        value={form.data.preferred_language}
                                        onChange={(e) => form.setData('preferred_language', e.target.value)}
                                        className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm"
                                    >
                                        <option value="en">English (en)</option>
                                        <option value="bn">Bangla (bn)</option>
                                    </select>
                                </div>
                            </div>
                        )}

                        {step === 2 && (
                            <div className="space-y-4">
                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                    {roles.filter((r) => !r.is_archived).map((role) => {
                                        const selected = form.data.role === role.slug;
                                        return (
                                            <button
                                                key={role.slug}
                                                type="button"
                                                onClick={() => form.setData('role', role.slug)}
                                                className={`rounded-xl border p-4 text-left transition ${
                                                    selected
                                                        ? 'border-indigo-500 bg-indigo-500/10 ring-1 ring-indigo-500'
                                                        : 'border-border hover:bg-muted/40'
                                                }`}
                                            >
                                                <div className="flex items-center justify-between gap-2">
                                                    <span className="font-semibold text-sm">{role.name}</span>
                                                    <Badge variant={role.slug === 'super_admin' ? 'destructive' : 'secondary'}>
                                                        {role.permission_count} perms
                                                    </Badge>
                                                </div>
                                                <p className="mt-1.5 text-xs text-muted-foreground">{role.description}</p>
                                            </button>
                                        );
                                    })}
                                </div>

                                {form.data.role === 'super_admin' && (
                                    <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-200">
                                        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                                        <span>
                                            Super Administrator grants unrestricted platform governance and privileged account control.
                                        </span>
                                    </div>
                                )}
                            </div>
                        )}

                        {step === 3 && (
                            <div className="space-y-4">
                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                    <button
                                        type="button"
                                        onClick={() => form.setData('activation_mode', 'invitation')}
                                        className={`rounded-xl border p-4 text-left transition ${
                                            form.data.activation_mode === 'invitation'
                                                ? 'border-indigo-500 bg-indigo-500/10'
                                                : 'border-border hover:bg-muted/40'
                                        }`}
                                    >
                                        <div className="flex items-center gap-2 font-semibold text-sm">
                                            <Mail className="h-4 w-4 text-indigo-400" />
                                            Secure Account Invitation
                                        </div>
                                        <p className="mt-1 text-xs text-muted-foreground">
                                            Generates a 48-hour single-use hashed invitation token. Recommended.
                                        </p>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => form.setData('activation_mode', 'temporary_password')}
                                        className={`rounded-xl border p-4 text-left transition ${
                                            form.data.activation_mode === 'temporary_password'
                                                ? 'border-indigo-500 bg-indigo-500/10'
                                                : 'border-border hover:bg-muted/40'
                                        }`}
                                    >
                                        <div className="flex items-center gap-2 font-semibold text-sm">
                                            <KeyRound className="h-4 w-4 text-amber-400" />
                                            Temporary Password
                                        </div>
                                        <p className="mt-1 text-xs text-muted-foreground">
                                            Sets an initial password and requires password change at first sign-in.
                                        </p>
                                    </button>
                                </div>

                                {form.data.activation_mode === 'temporary_password' && (
                                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                        <div className="space-y-1.5">
                                            <Label>Temporary Password *</Label>
                                            <Input
                                                type="password"
                                                autoComplete="new-password"
                                                name="new_platform_admin_password"
                                                minLength={8}
                                                value={form.data.password}
                                                onChange={(e) => form.setData('password', e.target.value)}
                                                className="h-11"
                                            />
                                        </div>
                                        <div className="space-y-1.5">
                                            <Label>Confirm Password *</Label>
                                            <Input
                                                type="password"
                                                autoComplete="new-password"
                                                name="new_platform_admin_password_confirmation"
                                                minLength={8}
                                                value={form.data.password_confirmation}
                                                onChange={(e) => form.setData('password_confirmation', e.target.value)}
                                                className="h-11"
                                            />
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}

                        {step === 4 && (
                            <div className="space-y-4 rounded-xl border bg-muted/20 p-4 text-sm">
                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                    <div>
                                        <div className="text-xs text-muted-foreground">Full Name</div>
                                        <div className="font-medium">{form.data.name}</div>
                                    </div>
                                    <div>
                                        <div className="text-xs text-muted-foreground">Email</div>
                                        <div className="font-medium">{form.data.email}</div>
                                    </div>
                                    <div>
                                        <div className="text-xs text-muted-foreground">Platform Role</div>
                                        <div className="font-medium">{selectedRole?.name ?? form.data.role}</div>
                                    </div>
                                    <div>
                                        <div className="text-xs text-muted-foreground">Activation Method</div>
                                        <div className="font-medium capitalize">
                                            {form.data.activation_mode.replace('_', ' ')}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>

                    <div className="border-t bg-muted/20 p-6 lg:col-span-4 lg:border-l lg:border-t-0">
                        <div className="flex items-center gap-3">
                            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-600 font-semibold text-white">
                                {initials}
                            </div>
                            <div className="min-w-0">
                                <div className="truncate font-semibold text-sm">{form.data.name || 'New Administrator'}</div>
                                <div className="truncate text-xs text-muted-foreground">{form.data.email || 'email@platform.com'}</div>
                            </div>
                        </div>

                        <div className="mt-5 space-y-3 text-xs">
                            <div className="flex items-center justify-between">
                                <span className="text-muted-foreground">Selected Role</span>
                                <Badge variant="secondary">{selectedRole?.name ?? form.data.role}</Badge>
                            </div>
                            <div className="flex items-center justify-between">
                                <span className="text-muted-foreground">Granted Permissions</span>
                                <span className="font-semibold">{selectedRole?.permission_count ?? 0}</span>
                            </div>
                            <div className="pt-2 border-t space-y-1.5">
                                <div className="font-medium text-muted-foreground">Capability Coverage</div>
                                {permissionCatalog.map((group) => {
                                    const granted = group.permissions.filter((p) =>
                                        selectedRole?.permissions.includes(p.key)
                                    ).length;
                                    return (
                                        <div key={group.group} className="flex items-center justify-between">
                                            <span>{group.label}</span>
                                            <span className={granted > 0 ? 'text-emerald-400 font-medium' : 'text-muted-foreground'}>
                                                {granted}/{group.permissions.length}
                                            </span>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                </div>

                <div className="flex shrink-0 items-center justify-between border-t bg-background px-6 py-4">
                    <Button type="button" variant="outline" onClick={() => handleClose(false)}>
                        Cancel
                    </Button>
                    <div className="flex items-center gap-2">
                        {step > 1 && (
                            <Button type="button" variant="outline" onClick={() => setStep(step - 1)}>
                                <ChevronLeft className="mr-1 h-4 w-4" /> Back
                            </Button>
                        )}
                        {step < 4 ? (
                            <Button
                                type="button"
                                disabled={(step === 1 && !canProceedStep1) || (step === 3 && !canProceedStep3)}
                                onClick={() => setStep(step + 1)}
                            >
                                Next <ChevronRight className="ml-1 h-4 w-4" />
                            </Button>
                        ) : (
                            <Button type="button" disabled={form.processing} onClick={handleSubmit}>
                                <Shield className="mr-1.5 h-4 w-4" />
                                {form.processing ? 'Creating...' : 'Create Administrator'}
                            </Button>
                        )}
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}
