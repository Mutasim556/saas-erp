import { useEffect, useState } from 'react';
import {
    Activity,
    Blocks,
    Building2,
    CheckCircle2,
    Clock,
    CreditCard,
    Edit3,
    History,
    Layers,
    MapPin,
    Settings,
    ShieldCheck,
    Store,
    Users,
    Warehouse,
    X,
} from 'lucide-react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

export type DetailsTabKey =
    | 'overview'
    | 'owners'
    | 'locations'
    | 'employees'
    | 'modules'
    | 'onboarding'
    | 'subscription'
    | 'settings'
    | 'lifecycle'
    | 'activity';

interface BusinessDetailsPayload {
    business: {
        id: number;
        name: string;
        name_bn?: string | null;
        slug: string;
        business_type: string;
        status: string;
        phone?: string | null;
        email?: string | null;
        address?: string | null;
        district?: string | null;
        country?: string | null;
        currency?: string | null;
        timezone?: string | null;
        default_language?: string | null;
        theme?: string | null;
        created_at: string;
        updated_at: string;
    };
    counts: {
        shops: number;
        warehouses: number;
        employees: number;
        users: number;
        modules: number;
        onboarding_percent: number;
    };
    owners: Array<{ id: number; name: string; email: string; role: string; status: string; joined_at?: string }>;
    shops: Array<{ id: number; code: string; name: string; address?: string; status: string }>;
    warehouses: Array<{ id: number; code: string; name: string; address?: string; status: string }>;
    employees: Array<{ id: number; name: string; email: string; role: string; status: string }>;
    lifecycle_history: Array<{ id: number; action: string; from_status?: string; to_status?: string; reason?: string; created_at: string }>;
    activity: Array<{ id: number; action: string; details?: string; created_at: string }>;
}

interface Props {
    businessId: number | null;
    initialTab?: DetailsTabKey;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onEditClick: (businessId: number) => void;
}

const TABS: Array<{ key: DetailsTabKey; label: string; icon: typeof Building2 }> = [
    { key: 'overview', label: 'Overview', icon: Building2 },
    { key: 'owners', label: 'Owners', icon: ShieldCheck },
    { key: 'locations', label: 'Locations', icon: MapPin },
    { key: 'employees', label: 'Employees', icon: Users },
    { key: 'modules', label: 'Modules', icon: Blocks },
    { key: 'onboarding', label: 'Onboarding', icon: CheckCircle2 },
    { key: 'subscription', label: 'Subscription', icon: CreditCard },
    { key: 'settings', label: 'Settings', icon: Settings },
    { key: 'lifecycle', label: 'Lifecycle History', icon: History },
    { key: 'activity', label: 'Activity', icon: Activity },
];

export default function BusinessDetailsModal({
    businessId,
    initialTab = 'overview',
    open,
    onOpenChange,
    onEditClick,
}: Props) {
    const [activeTab, setActiveTab] = useState<DetailsTabKey>(initialTab);
    const [loading, setLoading] = useState(false);
    const [data, setData] = useState<BusinessDetailsPayload | null>(null);

    useEffect(() => {
        setActiveTab(initialTab);
    }, [initialTab, businessId]);

    useEffect(() => {
        if (!open || !businessId) return;
        let cancelled = false;
        setLoading(true);
        fetch(`/admin/businesses/${businessId}`, { headers: { Accept: 'application/json' } })
            .then((r) => (r.ok ? r.json() : null))
            .then((json) => {
                if (!cancelled && json) setData(json);
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, [open, businessId]);

    const b = data?.business;
    const c = data?.counts;

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="flex max-h-[92dvh] w-[min(94vw,1320px)] max-w-[1320px] flex-col overflow-hidden rounded-2xl p-0">
                {/* Gradient Header */}
                <div
                    className="shrink-0 p-6 text-white"
                    style={{ background: 'linear-gradient(120deg, #1E1B4B, #3730A3, #6366F1)' }}
                >
                    <div className="flex flex-wrap items-center justify-between gap-4">
                        <div className="flex items-center gap-4">
                            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-white/15 text-xl font-bold backdrop-blur">
                                {b?.name?.slice(0, 2).toUpperCase() || 'BZ'}
                            </div>
                            <div>
                                <div className="flex flex-wrap items-center gap-2">
                                    <DialogTitle className="text-2xl font-semibold text-white">
                                        {b?.name || 'Loading Business...'}
                                    </DialogTitle>
                                    {b?.status && (
                                        <Badge className="bg-white/20 text-white hover:bg-white/30">
                                            {b.status}
                                        </Badge>
                                    )}
                                </div>
                                <p className="mt-1 text-xs text-indigo-100">
                                    {b?.name_bn ? `${b.name_bn} · ` : ''}
                                    Ref: {b?.slug || '—'} · Type: {b?.business_type || '—'} · Registered: {b?.created_at?.slice(0, 10) || '—'}
                                </p>
                            </div>
                        </div>
                        <div className="flex items-center gap-2">
                            {b && (
                                <Button
                                    size="sm"
                                    variant="secondary"
                                    onClick={() => {
                                        onOpenChange(false);
                                        onEditClick(b.id);
                                    }}
                                >
                                    <Edit3 className="mr-1.5 h-4 w-4" />
                                    Edit Business
                                </Button>
                            )}

                        </div>
                    </div>
                </div>

                {/* Scrollable Tabs */}
                <div className="flex shrink-0 gap-1 overflow-x-auto border-b bg-muted/30 px-4 py-2">
                    {TABS.map((tab) => {
                        const Icon = tab.icon;
                        const active = activeTab === tab.key;
                        return (
                            <button
                                key={tab.key}
                                type="button"
                                onClick={() => setActiveTab(tab.key)}
                                className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                                    active
                                        ? 'bg-indigo-600 text-white shadow-sm'
                                        : 'text-muted-foreground hover:bg-muted'
                                }`}
                            >
                                <Icon className="h-3.5 w-3.5" />
                                {tab.label}
                            </button>
                        );
                    })}
                </div>

                {/* Independently Scrolling Body */}
                <div className="min-h-0 flex-1 overflow-y-auto p-6">
                    {loading || !data ? (
                        <div className="py-12 text-center text-sm text-muted-foreground">
                            Loading business workspace...
                        </div>
                    ) : (
                        <>
                            {activeTab === 'overview' && (
                                <div className="space-y-6">
                                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
                                        {[
                                            { label: 'Total Shops', val: c?.shops ?? 0, icon: Store, grad: 'from-emerald-950 to-emerald-700' },
                                            { label: 'Total Warehouses', val: c?.warehouses ?? 0, icon: Warehouse, grad: 'from-sky-950 to-sky-700' },
                                            { label: 'Total Employees', val: c?.employees ?? 0, icon: Users, grad: 'from-indigo-950 to-indigo-700' },
                                            { label: 'Login Users', val: c?.users ?? 0, icon: ShieldCheck, grad: 'from-teal-950 to-teal-700' },
                                            { label: 'Active Modules', val: c?.modules ?? 1, icon: Layers, grad: 'from-violet-950 to-violet-700' },
                                            { label: 'Onboarding', val: `${c?.onboarding_percent ?? 0}%`, icon: CheckCircle2, grad: 'from-amber-950 to-amber-700' },
                                        ].map((card) => {
                                            const Icon = card.icon;
                                            return (
                                                <div
                                                    key={card.label}
                                                    className={`rounded-xl bg-gradient-to-br ${card.grad} p-4 text-white shadow-sm`}
                                                >
                                                    <div className="flex items-center justify-between text-xs opacity-85">
                                                        <span>{card.label}</span>
                                                        <Icon className="h-4 w-4" />
                                                    </div>
                                                    <div className="mt-2 text-2xl font-bold">{card.val}</div>
                                                </div>
                                            );
                                        })}
                                    </div>

                                    <div className="grid gap-6 lg:grid-cols-2">
                                        <div className="space-y-2 rounded-xl border p-4 text-sm">
                                            <h3 className="font-semibold">Business Profile</h3>
                                            <div className="grid grid-cols-2 gap-2 text-xs">
                                                <span className="text-muted-foreground">Business Name</span>
                                                <span className="font-medium">{b?.name}</span>
                                                <span className="text-muted-foreground">Bangla Name</span>
                                                <span className="font-medium">{b?.name_bn || '—'}</span>
                                                <span className="text-muted-foreground">Reference</span>
                                                <span className="font-mono">{b?.slug}</span>
                                                <span className="text-muted-foreground">Phone</span>
                                                <span>{b?.phone || '—'}</span>
                                                <span className="text-muted-foreground">Email</span>
                                                <span>{b?.email || '—'}</span>
                                                <span className="text-muted-foreground">Address</span>
                                                <span>{b?.address || '—'}</span>
                                            </div>
                                        </div>

                                        <div className="space-y-2 rounded-xl border p-4 text-sm">
                                            <h3 className="font-semibold">Operational Configuration</h3>
                                            <div className="grid grid-cols-2 gap-2 text-xs">
                                                <span className="text-muted-foreground">Primary Owner</span>
                                                <span className="font-medium">{data.owners[0]?.name || '—'}</span>
                                                <span className="text-muted-foreground">Currency</span>
                                                <span>{b?.currency || 'BDT'}</span>
                                                <span className="text-muted-foreground">Timezone</span>
                                                <span>{b?.timezone || 'Asia/Dhaka'}</span>
                                                <span className="text-muted-foreground">Default Language</span>
                                                <span>{b?.default_language || 'en'}</span>
                                                <span className="text-muted-foreground">Lifecycle Status</span>
                                                <span className="capitalize">{b?.status}</span>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {activeTab === 'owners' && (
                                <table className="w-full text-sm">
                                    <thead>
                                        <tr className="border-b text-left text-xs text-muted-foreground">
                                            <th className="py-2 pr-4">Name</th>
                                            <th className="py-2 pr-4">Email</th>
                                            <th className="py-2 pr-4">Role</th>
                                            <th className="py-2">Status</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {data.owners.map((o) => (
                                            <tr key={o.id} className="border-b last:border-0">
                                                <td className="py-3 pr-4 font-medium">{o.name}</td>
                                                <td className="py-3 pr-4 text-muted-foreground">{o.email}</td>
                                                <td className="py-3 pr-4 capitalize">{o.role}</td>
                                                <td className="py-3">
                                                    <Badge>{o.status}</Badge>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}

                            {activeTab === 'locations' && (
                                <div className="grid gap-6 lg:grid-cols-2">
                                    <div className="rounded-xl border p-4">
                                        <h3 className="mb-3 font-semibold">Shops ({data.shops.length})</h3>
                                        {data.shops.map((s) => (
                                            <div key={s.id} className="flex justify-between border-b py-2 text-sm last:border-0">
                                                <span>{s.name} ({s.code})</span>
                                                <Badge variant="secondary">{s.status}</Badge>
                                            </div>
                                        ))}
                                    </div>
                                    <div className="rounded-xl border p-4">
                                        <h3 className="mb-3 font-semibold">Warehouses ({data.warehouses.length})</h3>
                                        {data.warehouses.map((w) => (
                                            <div key={w.id} className="flex justify-between border-b py-2 text-sm last:border-0">
                                                <span>{w.name} ({w.code})</span>
                                                <Badge variant="secondary">{w.status}</Badge>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {activeTab === 'employees' && (
                                <p className="text-sm text-muted-foreground">
                                    {data.employees.length} active user/employee association(s) linked to this business.
                                </p>
                            )}

                            {activeTab === 'modules' && (
                                <div className="rounded-xl border p-4">
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <div className="font-semibold">Grocery ERP Module</div>
                                            <div className="text-xs text-muted-foreground">Installed on platform · Enabled for business</div>
                                        </div>
                                        <Badge>Active</Badge>
                                    </div>
                                </div>
                            )}

                            {activeTab === 'onboarding' && (
                                <div className="space-y-4">
                                    <div className="flex items-center justify-between">
                                        <span className="font-semibold">Onboarding Readiness</span>
                                        <span className="font-bold text-indigo-600">{c?.onboarding_percent ?? 0}%</span>
                                    </div>
                                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
                                        <div
                                            className="h-full rounded-full bg-indigo-600"
                                            style={{ width: `${c?.onboarding_percent ?? 0}%` }}
                                        />
                                    </div>
                                </div>
                            )}

                            {activeTab === 'subscription' && (
                                <div className="rounded-xl border p-6 text-center">
                                    <Clock className="mx-auto mb-2 h-8 w-8 text-muted-foreground" />
                                    <h3 className="font-semibold">Subscription Not Configured</h3>
                                    <p className="mt-1 text-xs text-muted-foreground">
                                        Plan assignment and billing will become available after the corresponding roadmap implementation.
                                    </p>
                                </div>
                            )}

                            {activeTab === 'settings' && (
                                <div className="grid gap-3 text-sm sm:grid-cols-2">
                                    <div>Currency: {b?.currency || 'BDT'}</div>
                                    <div>Timezone: {b?.timezone || 'Asia/Dhaka'}</div>
                                    <div>Language: {b?.default_language || 'en'}</div>
                                    <div>Theme: {b?.theme || 'indigo'}</div>
                                </div>
                            )}

                            {activeTab === 'lifecycle' && (
                                <div className="space-y-2">
                                    {data.lifecycle_history.length === 0 ? (
                                        <p className="text-sm text-muted-foreground">No lifecycle events recorded.</p>
                                    ) : (
                                        data.lifecycle_history.map((h) => (
                                            <div key={h.id} className="rounded-lg border p-3 text-xs">
                                                <div className="font-semibold">{h.action}</div>
                                                <div className="text-muted-foreground">{h.reason || '—'} · {h.created_at}</div>
                                            </div>
                                        ))
                                    )}
                                </div>
                            )}

                            {activeTab === 'activity' && (
                                <div className="space-y-2">
                                    {data.activity.length === 0 ? (
                                        <p className="text-sm text-muted-foreground">No administrative activity recorded.</p>
                                    ) : (
                                        data.activity.map((a) => (
                                            <div key={a.id} className="rounded-lg border p-3 text-xs">
                                                <div className="font-semibold">{a.action}</div>
                                                <div className="text-muted-foreground">{a.details || '—'} · {a.created_at}</div>
                                            </div>
                                        ))
                                    )}
                                </div>
                            )}
                        </>
                    )}
                </div>

                {/* Permanent Footer */}
                <div className="flex shrink-0 items-center justify-end gap-2 border-t px-6 py-4">
                    <Button variant="outline" onClick={() => onOpenChange(false)}>
                        Close
                    </Button>
                    {b && (
                        <Button
                            onClick={() => {
                                onOpenChange(false);
                                onEditClick(b.id);
                            }}
                        >
                            Edit Business
                        </Button>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
}
