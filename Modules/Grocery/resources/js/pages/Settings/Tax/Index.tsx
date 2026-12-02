import { Head, router, useForm } from '@inertiajs/react';
import { type ColumnDef } from '@tanstack/react-table';
import { AlertTriangle, CheckCircle2, Edit3, FileText, History, Plus, Receipt, Search, ShieldCheck } from 'lucide-react';
import { useMemo, useState } from 'react';
import { DataTable } from '@/components/data-table/DataTable';
import { FinancialWorkspaceDialog } from '@/components/FinancialWorkspaceDialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { MetricCard, MetricCardGrid } from '@/components/MetricCard';
import AppLayout from '@/layouts/app-layout';
import { groceryShellConfig } from '../../../config/navigation';

interface TaxRateVersion {
    id: number;
    rate: string;
    fixed_amount: string | null;
    effective_from: string;
    effective_until: string | null;
    status: string;
    reason: string | null;
}

interface TaxProfileRow {
    id: number;
    code: string;
    name: string;
    name_bn: string | null;
    classification: string;
    component_name: string;
    calculation_method: string;
    price_inclusion_mode: string;
    official_reference: string | null;
    requires_compliance_review: boolean;
    description: string | null;
    status: string;
    rate_versions: TaxRateVersion[];
}

interface BusinessTaxSettingRow {
    is_vat_registered: boolean;
    bin_number: string | null;
    legal_business_name: string | null;
    default_inclusion_mode: string;
    default_tax_profile_id: number | null;
    display_tax_breakdown: boolean;
    require_tax_configured_for_sale: boolean;
}

interface TaxAuditLogRow {
    id: number;
    action: string;
    reason: string | null;
    effective_date: string | null;
    created_at: string;
    actor?: { id: number; name: string } | null;
}

interface Props {
    profiles: {
        data: TaxProfileRow[];
        current_page: number;
        last_page: number;
        total: number;
    };
    allProfiles: Array<{ id: number; code: string; name: string; classification: string; price_inclusion_mode: string }>;
    settings: BusinessTaxSettingRow;
    auditLogs: TaxAuditLogRow[];
    stats: {
        total_profiles: number;
        active_profiles: number;
        compliance_review_needed: number;
        unconfigured_products: number;
    };
    filters: { search: string; classification: string; status: string };
    canManage: boolean;
}

const CLASSIFICATION_BADGES: Record<string, string> = {
    standard_taxable: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
    reduced_rate: 'border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-300',
    zero_rated: 'border-indigo-500/30 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300',
    exempt: 'border-violet-500/30 bg-violet-500/10 text-violet-700 dark:text-violet-300',
    outside_scope: 'border-slate-500/30 bg-slate-500/10 text-slate-700 dark:text-slate-300',
};

export default function TaxSettingsIndex({
    profiles,
    allProfiles,
    settings,
    auditLogs,
    stats,
    filters,
    canManage,
}: Props) {
    const [activeTab, setActiveTab] = useState<'profiles' | 'general' | 'audit'>('profiles');
    const [search, setSearch] = useState(filters.search);
    const [classification, setClassification] = useState(filters.classification);
    const [dialogOpen, setDialogOpen] = useState(false);
    const [editingProfile, setEditingProfile] = useState<TaxProfileRow | null>(null);

    const profileForm = useForm({
        code: '',
        name: '',
        name_bn: '',
        classification: 'standard_taxable',
        component_name: 'VAT',
        calculation_method: 'percentage',
        price_inclusion_mode: 'exclusive',
        rate: '5',
        effective_from: '',
        official_reference: '',
        requires_compliance_review: false,
        description: '',
        status: 'active',
        reason: '',
    });

    const settingsForm = useForm({
        is_vat_registered: Boolean(settings.is_vat_registered),
        bin_number: settings.bin_number ?? '',
        legal_business_name: settings.legal_business_name ?? '',
        default_inclusion_mode: settings.default_inclusion_mode ?? 'exclusive',
        default_tax_profile_id: settings.default_tax_profile_id ? String(settings.default_tax_profile_id) : '',
        display_tax_breakdown: Boolean(settings.display_tax_breakdown ?? true),
        require_tax_configured_for_sale: Boolean(settings.require_tax_configured_for_sale ?? false),
        reason: '',
    });

    const applyFilter = (nextSearch: string, nextClass: string) => {
        router.get(
            '/grocery/settings/tax',
            {
                search: nextSearch || undefined,
                classification: nextClass !== 'all' ? nextClass : undefined,
            },
            { preserveState: true, replace: true },
        );
    };

    const openCreate = () => {
        setEditingProfile(null);
        profileForm.reset();
        setDialogOpen(true);
    };

    const openEdit = (row: TaxProfileRow) => {
        setEditingProfile(row);
        profileForm.setData({
            code: row.code,
            name: row.name,
            name_bn: row.name_bn ?? '',
            classification: row.classification,
            component_name: row.component_name,
            calculation_method: row.calculation_method,
            price_inclusion_mode: row.price_inclusion_mode,
            rate: row.rate_versions?.[0]?.rate ?? '0',
            effective_from: '',
            official_reference: row.official_reference ?? '',
            requires_compliance_review: row.requires_compliance_review,
            description: row.description ?? '',
            status: row.status,
            reason: '',
        });
        setDialogOpen(true);
    };

    const handleSaveProfile = (e: React.FormEvent) => {
        e.preventDefault();
        if (editingProfile) {
            profileForm.put(`/grocery/settings/tax/profiles/${editingProfile.id}`, {
                onSuccess: () => setDialogOpen(false),
            });
        } else {
            profileForm.post('/grocery/settings/tax/profiles', {
                onSuccess: () => setDialogOpen(false),
            });
        }
    };

    const handleSaveSettings = (e: React.FormEvent) => {
        e.preventDefault();
        settingsForm.post('/grocery/settings/tax/general');
    };

    const columns = useMemo<ColumnDef<TaxProfileRow>[]>(
        () => [
            {
                id: 'profile',
                header: 'Tax Profile',
                cell: ({ row }) => {
                    const p = row.original;
                    return (
                        <div>
                            <div className="flex items-center gap-2">
                                <span className="font-mono text-xs font-semibold text-muted-foreground">{p.code}</span>
                                <span className="font-semibold text-foreground">{p.name}</span>
                            </div>
                            {p.name_bn && <div className="text-xs text-muted-foreground">{p.name_bn}</div>}
                        </div>
                    );
                },
            },
            {
                id: 'classification',
                header: 'Classification',
                cell: ({ row }) => {
                    const cls = row.original.classification;
                    return (
                        <Badge variant="outline" className={CLASSIFICATION_BADGES[cls] ?? ''}>
                            {cls.replace('_', ' ')}
                        </Badge>
                    );
                },
            },
            {
                id: 'rate',
                header: 'Current Rate & Mode',
                cell: ({ row }) => {
                    const latest = row.original.rate_versions?.[0];
                    return (
                        <div className="text-xs">
                            <span className="font-mono font-bold">
                                {latest ? `${Number(latest.rate)}%` : '0%'}
                            </span>
                            <span className="ml-1.5 text-muted-foreground">
                                ({row.original.price_inclusion_mode})
                            </span>
                        </div>
                    );
                },
            },
            {
                id: 'status',
                header: 'Status',
                cell: ({ row }) => (
                    <Badge variant={row.original.status === 'active' ? 'default' : 'secondary'}>
                        {row.original.status}
                    </Badge>
                ),
            },
            {
                id: 'actions',
                header: () => <div className="text-right">Actions</div>,
                cell: ({ row }) =>
                    canManage ? (
                        <div className="flex justify-end">
                            <Button type="button" size="sm" variant="outline" onClick={() => openEdit(row.original)} className="h-8 gap-1">
                                <Edit3 className="h-3.5 w-3.5" /> Edit
                            </Button>
                        </div>
                    ) : null,
            },
        ],
        [canManage],
    );

    return (
        <AppLayout
            shellConfig={groceryShellConfig}
            breadcrumbs={[
                { title: 'Grocery', href: '/grocery' },
                { title: 'Tax & VAT Settings', href: '/grocery/settings/tax' },
            ]}
        >
            <Head title="Tax & VAT Settings" />

            <div className="space-y-6 p-4 md:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">Tax &amp; VAT Settings</h1>
                        <p className="text-sm text-muted-foreground">
                            Configure dynamic tax profiles, effective-dated rate versions, BIN registration, and audit history.
                        </p>
                    </div>
                    {canManage && (
                        <Button type="button" onClick={openCreate} className="gap-1.5">
                            <Plus className="h-4 w-4" /> New Tax Profile
                        </Button>
                    )}
                </div>

                <MetricCardGrid columns={4}>
                    <MetricCard title="Tax Profiles" value={stats.total_profiles} icon={Receipt} variant="blue" />
                    <MetricCard title="Active Profiles" value={stats.active_profiles} icon={CheckCircle2} variant="emerald" />
                    <MetricCard title="Unconfigured Products" value={stats.unconfigured_products} icon={AlertTriangle} variant="amber" />
                    <MetricCard title="Compliance Reviews" value={stats.compliance_review_needed} icon={ShieldCheck} variant="violet" />
                </MetricCardGrid>

                <div className="flex flex-wrap gap-2 border-b pb-3">
                    <Button type="button" size="sm" variant={activeTab === 'profiles' ? 'default' : 'outline'} onClick={() => setActiveTab('profiles')}>
                        <FileText className="mr-1.5 h-3.5 w-3.5" /> Tax Profiles &amp; Rates
                    </Button>
                    <Button type="button" size="sm" variant={activeTab === 'general' ? 'default' : 'outline'} onClick={() => setActiveTab('general')}>
                        <ShieldCheck className="mr-1.5 h-3.5 w-3.5" /> Business Registration &amp; Defaults
                    </Button>
                    <Button type="button" size="sm" variant={activeTab === 'audit' ? 'default' : 'outline'} onClick={() => setActiveTab('audit')}>
                        <History className="mr-1.5 h-3.5 w-3.5" /> Configuration History
                    </Button>
                </div>

                {activeTab === 'profiles' && (
                    <div className="space-y-4">
                        <div className="flex flex-wrap items-center gap-3">
                            <div className="relative flex-1 min-w-[220px]">
                                <Search className="absolute top-2.5 left-3 h-4 w-4 text-muted-foreground" />
                                <Input
                                    value={search}
                                    onChange={(e) => {
                                        setSearch(e.target.value);
                                        applyFilter(e.target.value, classification);
                                    }}
                                    placeholder="Search tax profile code or name..."
                                    className="pl-9"
                                />
                            </div>
                            <select
                                value={classification}
                                onChange={(e) => {
                                    setClassification(e.target.value);
                                    applyFilter(search, e.target.value);
                                }}
                                className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                            >
                                <option value="all">All Classifications</option>
                                <option value="standard_taxable">Standard Taxable</option>
                                <option value="reduced_rate">Reduced Rate</option>
                                <option value="zero_rated">Zero-Rated</option>
                                <option value="exempt">Exempt</option>
                                <option value="outside_scope">Outside Scope</option>
                            </select>
                        </div>

                        <DataTable
                            tableId="grocery-tax-profiles"
                            columns={columns}
                            data={profiles.data}
                            getRowId={(r) => String(r.id)}
                        />
                    </div>
                )}

                {activeTab === 'general' && (
                    <form onSubmit={handleSaveSettings} className="max-w-2xl space-y-4 rounded-2xl border bg-card p-5">
                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="space-y-1.5">
                                <Label>Legal Business Name</Label>
                                <Input
                                    value={settingsForm.data.legal_business_name}
                                    onChange={(e) => settingsForm.setData('legal_business_name', e.target.value)}
                                    disabled={!canManage}
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label>BIN / VAT Registration Number</Label>
                                <Input
                                    value={settingsForm.data.bin_number}
                                    onChange={(e) => settingsForm.setData('bin_number', e.target.value)}
                                    disabled={!canManage}
                                    placeholder="e.g. 000000000-0000"
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label>Default Inclusion Mode</Label>
                                <select
                                    value={settingsForm.data.default_inclusion_mode}
                                    onChange={(e) => settingsForm.setData('default_inclusion_mode', e.target.value)}
                                    disabled={!canManage}
                                    className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                                >
                                    <option value="exclusive">Tax Exclusive</option>
                                    <option value="inclusive">Tax Inclusive</option>
                                </select>
                            </div>
                            <div className="space-y-1.5">
                                <Label>Default Business Tax Profile</Label>
                                <select
                                    value={settingsForm.data.default_tax_profile_id}
                                    onChange={(e) => settingsForm.setData('default_tax_profile_id', e.target.value)}
                                    disabled={!canManage}
                                    className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                                >
                                    <option value="">None (Require explicit configuration)</option>
                                    {allProfiles.map((p) => (
                                        <option key={p.id} value={p.id}>
                                            {p.code} — {p.name}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        <div className="flex flex-wrap gap-6 pt-2 text-sm">
                            <label className="flex items-center gap-2">
                                <input
                                    type="checkbox"
                                    checked={settingsForm.data.is_vat_registered}
                                    onChange={(e) => settingsForm.setData('is_vat_registered', e.target.checked)}
                                    disabled={!canManage}
                                />
                                VAT Registered Business
                            </label>
                            <label className="flex items-center gap-2">
                                <input
                                    type="checkbox"
                                    checked={settingsForm.data.require_tax_configured_for_sale}
                                    onChange={(e) => settingsForm.setData('require_tax_configured_for_sale', e.target.checked)}
                                    disabled={!canManage}
                                />
                                Require Tax Profile Configured Before Checkout
                            </label>
                        </div>

                        {canManage && (
                            <Button type="submit" disabled={settingsForm.processing}>
                                {settingsForm.processing ? 'Saving...' : 'Save Tax Settings'}
                            </Button>
                        )}
                    </form>
                )}

                {activeTab === 'audit' && (
                    <div className="rounded-2xl border bg-card overflow-hidden">
                        <table className="w-full text-left text-xs">
                            <thead className="border-b bg-muted/40">
                                <tr>
                                    <th className="px-4 py-2.5">Date</th>
                                    <th className="px-4 py-2.5">Action</th>
                                    <th className="px-4 py-2.5">Actor</th>
                                    <th className="px-4 py-2.5">Reason</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {auditLogs.map((log) => (
                                    <tr key={log.id}>
                                        <td className="px-4 py-2.5 font-mono">{new Date(log.created_at).toLocaleString()}</td>
                                        <td className="px-4 py-2.5 font-semibold">{log.action}</td>
                                        <td className="px-4 py-2.5">{log.actor?.name ?? 'System'}</td>
                                        <td className="px-4 py-2.5 text-muted-foreground">{log.reason ?? '—'}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            <FinancialWorkspaceDialog
                open={dialogOpen}
                onOpenChange={setDialogOpen}
                title={editingProfile ? `Edit Tax Profile — ${editingProfile.code}` : 'New Tax Profile'}
                description="Configure tax classification, inclusion mode, and effective-dated rate version."
                maxWidth="max-w-lg"
                footer={
                    <div className="flex w-full justify-end gap-2">
                        <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                            Cancel
                        </Button>
                        <Button type="submit" form="tax-profile-form" disabled={profileForm.processing}>
                            {profileForm.processing ? 'Saving...' : 'Save Profile'}
                        </Button>
                    </div>
                }
            >
                <form id="tax-profile-form" onSubmit={handleSaveProfile} className="space-y-3">
                    <div className="grid gap-3 sm:grid-cols-2">
                        <div className="space-y-1">
                            <Label>Profile Code *</Label>
                            <Input
                                required
                                disabled={Boolean(editingProfile)}
                                value={profileForm.data.code}
                                onChange={(e) => profileForm.setData('code', e.target.value)}
                                placeholder="e.g. VAT-STD-5"
                            />
                        </div>
                        <div className="space-y-1">
                            <Label>Component Name *</Label>
                            <Input
                                required
                                value={profileForm.data.component_name}
                                onChange={(e) => profileForm.setData('component_name', e.target.value)}
                            />
                        </div>
                        <div className="space-y-1">
                            <Label>English Name *</Label>
                            <Input
                                required
                                value={profileForm.data.name}
                                onChange={(e) => profileForm.setData('name', e.target.value)}
                            />
                        </div>
                        <div className="space-y-1">
                            <Label>Bangla Name</Label>
                            <Input
                                value={profileForm.data.name_bn}
                                onChange={(e) => profileForm.setData('name_bn', e.target.value)}
                            />
                        </div>
                        <div className="space-y-1">
                            <Label>Classification *</Label>
                            <select
                                value={profileForm.data.classification}
                                onChange={(e) => profileForm.setData('classification', e.target.value)}
                                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                            >
                                <option value="standard_taxable">Standard Taxable</option>
                                <option value="reduced_rate">Reduced Rate</option>
                                <option value="zero_rated">Zero-Rated</option>
                                <option value="exempt">Exempt</option>
                                <option value="outside_scope">Outside Scope</option>
                            </select>
                        </div>
                        <div className="space-y-1">
                            <Label>Inclusion Mode *</Label>
                            <select
                                value={profileForm.data.price_inclusion_mode}
                                onChange={(e) => profileForm.setData('price_inclusion_mode', e.target.value)}
                                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                            >
                                <option value="exclusive">Tax Exclusive</option>
                                <option value="inclusive">Tax Inclusive</option>
                            </select>
                        </div>
                        <div className="space-y-1">
                            <Label>Rate (%) *</Label>
                            <Input
                                type="number"
                                step="0.01"
                                min="0"
                                max="100"
                                value={profileForm.data.rate}
                                onChange={(e) => profileForm.setData('rate', e.target.value)}
                            />
                        </div>
                        <div className="space-y-1">
                            <Label>Effective From</Label>
                            <Input
                                type="date"
                                value={profileForm.data.effective_from}
                                onChange={(e) => profileForm.setData('effective_from', e.target.value)}
                            />
                        </div>
                    </div>
                    <div className="space-y-1">
                        <Label>Official Reference (NBR SRO / Act)</Label>
                        <Input
                            value={profileForm.data.official_reference}
                            onChange={(e) => profileForm.setData('official_reference', e.target.value)}
                            placeholder="Optional statutory reference"
                        />
                    </div>
                    <div className="space-y-1">
                        <Label>Change Reason</Label>
                        <Input
                            value={profileForm.data.reason}
                            onChange={(e) => profileForm.setData('reason', e.target.value)}
                            placeholder="Reason for configuration or rate change"
                        />
                    </div>
                </form>
            </FinancialWorkspaceDialog>
        </AppLayout>
    );
}
