import { Head, Link, router, useForm } from '@inertiajs/react';
import {
    CreditCard,
    Edit,
    FileText,
    History,
    Lock,
    MapPin,
    Phone,
    Plus,
    ShieldCheck,
    Trash2,
    Upload,
    Users,
} from 'lucide-react';
import { useState } from 'react';
import { ErpSectionCard } from '@/components/erp-ui';
import { PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';

interface Props {
    customer: any;
    contacts: any[];
    addresses: any[];
    documents: any[];
    auditLogs: any[];
    canManage: boolean;
    canViewPersonalData: boolean;
}

type TabKey = 'overview' | 'contacts' | 'addresses' | 'documents' | 'audit' | 'future';

export default function CustomerShow({
    customer,
    contacts = [],
    addresses = [],
    documents = [],
    auditLogs = [],
    canManage,
    canViewPersonalData,
}: Props) {
    const [tab, setTab] = useState<TabKey>('overview');

    const contactForm = useForm({
        name: '',
        designation: '',
        mobile: '',
        email: '',
        is_primary: false as boolean,
    });

    const addressForm = useForm({
        address_type: 'delivery',
        division: '',
        district: '',
        upazila: '',
        area: '',
        postal_code: '',
        address_line: '',
        is_primary: false as boolean,
    });

    const docForm = useForm<{ title: string; document_type: string; file: File | null }>({
        title: '',
        document_type: 'other',
        file: null,
    });

    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Grocery', href: '/grocery' },
        { title: 'Customers', href: '/grocery/customers' },
        { title: customer.customer_code, href: `/grocery/customers/${customer.id}` },
    ];

    const submitContact = (e: React.FormEvent) => {
        e.preventDefault();
        contactForm.post(`/grocery/customers/${customer.id}/contacts`, {
            onSuccess: () => contactForm.reset(),
        });
    };

    const submitAddress = (e: React.FormEvent) => {
        e.preventDefault();
        addressForm.post(`/grocery/customers/${customer.id}/addresses`, {
            onSuccess: () => addressForm.reset(),
        });
    };

    const submitDocument = (e: React.FormEvent) => {
        e.preventDefault();
        docForm.post(`/grocery/customers/${customer.id}/documents`, {
            forceFormData: true,
            onSuccess: () => docForm.reset(),
        });
    };

    const tabs: { key: TabKey; label: string }[] = [
        { key: 'overview', label: 'Overview' },
        { key: 'contacts', label: `Contacts (${contacts.length})` },
        { key: 'addresses', label: `Addresses (${addresses.length})` },
        { key: 'documents', label: `Documents (${documents.length})` },
        { key: 'audit', label: `Audit (${auditLogs.length})` },
        { key: 'future', label: 'Financial & Sales (Upcoming)' },
    ];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={customer.name} />

            <div className="erp-animate-in flex flex-1 flex-col gap-6 p-4 md:p-6">
                <PageHeader
                    title={customer.name}
                    description={customer.name_bn ? `${customer.name_bn} · ${customer.identity_type}` : `${customer.identity_type} · ${customer.customer_type}`}
                    icon={Users}
                    accent="emerald"
                    meta={
                        <div className="flex flex-wrap items-center gap-2">
                            <Badge variant="secondary" className="font-mono text-xs">
                                {customer.customer_code}
                            </Badge>
                            <Badge variant="outline" className="capitalize">
                                {customer.status}
                            </Badge>
                            {customer.is_walk_in && (
                                <Badge className="bg-sky-500/15 text-sky-700 dark:text-sky-300">Walk-in Default</Badge>
                            )}
                            {customer.pii_masked && (
                                <Badge variant="outline" className="gap-1 border-amber-500/30 text-amber-700 dark:text-amber-300">
                                    <Lock className="h-3 w-3" />
                                    Personal Data Masked
                                </Badge>
                            )}
                        </div>
                    }
                    actions={
                        <>
                            <Button variant="outline" size="sm" asChild>
                                <Link href="/grocery/customers">Back to Directory</Link>
                            </Button>
                            {canManage && (
                                <Button size="sm" variant="outline" asChild>
                                    <Link href={`/grocery/customers/${customer.id}/edit`}>
                                        <Edit className="mr-2 h-4 w-4" />
                                        Edit Customer
                                    </Link>
                                </Button>
                            )}
                            {!customer.is_walk_in && (
                                <>
                                    <Button size="sm" variant="outline" asChild>
                                        <Link href={`/grocery/customer-credit-limits/${customer.id}/edit`}>Configure Credit</Link>
                                    </Button>
                                    <Button size="sm" variant="outline" asChild>
                                        <Link href={`/grocery/customers/ledger?customer_id=${customer.id}`}>View Ledger</Link>
                                    </Button>
                                    <Button size="sm" variant="outline" asChild>
                                        <Link href={`/grocery/customers/statements?customer_id=${customer.id}`}>Generate Statement</Link>
                                    </Button>
                                </>
                            )}
                        </>
                    }
                />

                {!canViewPersonalData && (
                    <div className="flex items-center gap-3 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-900 dark:text-amber-200">
                        <ShieldCheck className="h-4 w-4 shrink-0" />
                        <span>Personal contact, address, document, and audit details are protected for your role.</span>
                    </div>
                )}

                <div className="flex flex-wrap gap-2 border-b pb-2">
                    {tabs.map((t) => (
                        <Button
                            key={t.key}
                            type="button"
                            size="sm"
                            variant={tab === t.key ? 'default' : 'ghost'}
                            onClick={() => setTab(t.key)}
                        >
                            {t.label}
                        </Button>
                    ))}
                </div>

                {tab === 'overview' && (
                    <div className="grid gap-6 lg:grid-cols-3">
                        <ErpSectionCard title="Contact & Identity" description="Primary communication details" icon={Phone}>
                            <dl className="space-y-3 text-sm">
                                <div className="flex justify-between gap-4">
                                    <dt className="text-muted-foreground">Primary Phone</dt>
                                    <dd className="font-mono font-medium">{customer.primary_phone || '—'}</dd>
                                </div>
                                <div className="flex justify-between gap-4">
                                    <dt className="text-muted-foreground">Alt Phone</dt>
                                    <dd className="font-mono">{customer.alternative_phone || '—'}</dd>
                                </div>
                                <div className="flex justify-between gap-4">
                                    <dt className="text-muted-foreground">Email</dt>
                                    <dd>{customer.email || '—'}</dd>
                                </div>
                                {customer.identity_type === 'organization' && (
                                    <>
                                        <div className="flex justify-between gap-4">
                                            <dt className="text-muted-foreground">Legal Name</dt>
                                            <dd>{customer.legal_organization_name || '—'}</dd>
                                        </div>
                                        <div className="flex justify-between gap-4">
                                            <dt className="text-muted-foreground">Contact Person</dt>
                                            <dd>{customer.primary_contact_person || '—'}</dd>
                                        </div>
                                    </>
                                )}
                            </dl>
                        </ErpSectionCard>

                        <ErpSectionCard title="Address & Shops" description="Primary address & shop attribution" icon={MapPin}>
                            <dl className="space-y-3 text-sm">
                                <div>
                                    <dt className="text-muted-foreground">Street Address</dt>
                                    <dd className="mt-1 font-medium">{customer.address_line || '—'}</dd>
                                </div>
                                <div className="flex justify-between gap-4">
                                    <dt className="text-muted-foreground">Area / District</dt>
                                    <dd>{[customer.area, customer.district].filter(Boolean).join(', ') || '—'}</dd>
                                </div>
                                <div className="flex justify-between gap-4">
                                    <dt className="text-muted-foreground">Registration Shop</dt>
                                    <dd>{customer.registration_shop?.name || 'Business-wide'}</dd>
                                </div>
                                <div className="flex justify-between gap-4">
                                    <dt className="text-muted-foreground">Preferred Shop</dt>
                                    <dd>{customer.preferred_shop?.name || 'Any shop'}</dd>
                                </div>
                            </dl>
                        </ErpSectionCard>

                        <ErpSectionCard title="Commercial Preferences" description="Pricing, language & credit request" icon={CreditCard}>
                            <dl className="space-y-3 text-sm">
                                <div className="flex justify-between gap-4">
                                    <dt className="text-muted-foreground">Pricing Tier</dt>
                                    <dd className="capitalize">{customer.pricing_preference}</dd>
                                </div>
                                <div className="flex justify-between gap-4">
                                    <dt className="text-muted-foreground">Language</dt>
                                    <dd>{customer.preferred_language === 'bn' ? 'Bangla' : 'English'}</dd>
                                </div>
                                <div className="flex justify-between gap-4">
                                    <dt className="text-muted-foreground">Credit Request</dt>
                                    <dd>
                                        <Badge variant={customer.credit_eligibility_requested ? 'default' : 'secondary'}>
                                            {customer.credit_eligibility_requested ? 'Requested (G049)' : 'Cash Only'}
                                        </Badge>
                                    </dd>
                                </div>
                            </dl>
                        </ErpSectionCard>
                    </div>
                )}

                {tab === 'contacts' && (
                    <ErpSectionCard title="Customer Contacts" description="Additional contact persons" icon={Phone}>
                        {canManage && (
                            <form onSubmit={submitContact} className="mb-6 grid gap-3 rounded-lg border p-4 sm:grid-cols-5">
                                <Input
                                    placeholder="Contact Name *"
                                    value={contactForm.data.name}
                                    onChange={(e) => contactForm.setData('name', e.target.value)}
                                />
                                <Input
                                    placeholder="Designation"
                                    value={contactForm.data.designation}
                                    onChange={(e) => contactForm.setData('designation', e.target.value)}
                                />
                                <Input
                                    placeholder="Mobile *"
                                    value={contactForm.data.mobile}
                                    onChange={(e) => contactForm.setData('mobile', e.target.value)}
                                />
                                <Input
                                    placeholder="Email"
                                    value={contactForm.data.email}
                                    onChange={(e) => contactForm.setData('email', e.target.value)}
                                />
                                <div className="flex items-center gap-2">
                                    <Checkbox
                                        id="c_primary"
                                        checked={contactForm.data.is_primary}
                                        onCheckedChange={(v) => contactForm.setData('is_primary', Boolean(v))}
                                    />
                                    <Label htmlFor="c_primary" className="text-xs">Primary</Label>
                                    <Button type="submit" size="sm" disabled={contactForm.processing} className="ml-auto">
                                        <Plus className="mr-1 h-3.5 w-3.5" /> Add
                                    </Button>
                                </div>
                            </form>
                        )}
                        <div className="space-y-2">
                            {contacts.length === 0 ? (
                                <p className="text-sm text-muted-foreground">No additional contacts recorded.</p>
                            ) : (
                                contacts.map((c) => (
                                    <div key={c.id} className="flex items-center justify-between rounded-lg border p-3 text-sm">
                                        <div>
                                            <div className="font-medium">
                                                {c.name} {c.is_primary && <Badge className="ml-2">Primary</Badge>}
                                            </div>
                                            <div className="text-xs text-muted-foreground">
                                                {[c.designation, c.mobile, c.email].filter(Boolean).join(' · ')}
                                            </div>
                                        </div>
                                        {canManage && (
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                onClick={() => router.delete(`/grocery/customers/${customer.id}/contacts/${c.id}`)}
                                            >
                                                <Trash2 className="h-4 w-4 text-destructive" />
                                            </Button>
                                        )}
                                    </div>
                                ))
                            )}
                        </div>
                    </ErpSectionCard>
                )}

                {tab === 'addresses' && (
                    <ErpSectionCard title="Customer Addresses" description="Residential, business, billing, and delivery addresses" icon={MapPin}>
                        {canManage && (
                            <form onSubmit={submitAddress} className="mb-6 grid gap-3 rounded-lg border p-4 sm:grid-cols-3">
                                <Select value={addressForm.data.address_type} onValueChange={(v) => addressForm.setData('address_type', v)}>
                                    <SelectTrigger><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="residential">Residential</SelectItem>
                                        <SelectItem value="business">Business</SelectItem>
                                        <SelectItem value="billing">Billing</SelectItem>
                                        <SelectItem value="delivery">Delivery</SelectItem>
                                        <SelectItem value="other">Other</SelectItem>
                                    </SelectContent>
                                </Select>
                                <Input
                                    placeholder="District"
                                    value={addressForm.data.district}
                                    onChange={(e) => addressForm.setData('district', e.target.value)}
                                />
                                <Input
                                    placeholder="Area / Thana"
                                    value={addressForm.data.area}
                                    onChange={(e) => addressForm.setData('area', e.target.value)}
                                />
                                <Input
                                    className="sm:col-span-2"
                                    placeholder="Full Address Line *"
                                    value={addressForm.data.address_line}
                                    onChange={(e) => addressForm.setData('address_line', e.target.value)}
                                />
                                <div className="flex items-center gap-2">
                                    <Checkbox
                                        id="a_primary"
                                        checked={addressForm.data.is_primary}
                                        onCheckedChange={(v) => addressForm.setData('is_primary', Boolean(v))}
                                    />
                                    <Label htmlFor="a_primary" className="text-xs">Primary</Label>
                                    <Button type="submit" size="sm" disabled={addressForm.processing} className="ml-auto">
                                        <Plus className="mr-1 h-3.5 w-3.5" /> Add
                                    </Button>
                                </div>
                            </form>
                        )}
                        <div className="space-y-2">
                            {addresses.length === 0 ? (
                                <p className="text-sm text-muted-foreground">No addresses recorded.</p>
                            ) : (
                                addresses.map((a) => (
                                    <div key={a.id} className="flex items-center justify-between rounded-lg border p-3 text-sm">
                                        <div>
                                            <div className="font-medium capitalize">
                                                {a.address_type} {a.is_primary && <Badge className="ml-2">Primary</Badge>}
                                            </div>
                                            <div className="text-xs text-muted-foreground">
                                                {[a.address_line, a.area, a.district].filter(Boolean).join(', ')}
                                            </div>
                                        </div>
                                        {canManage && (
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                onClick={() => router.delete(`/grocery/customers/${customer.id}/addresses/${a.id}`)}
                                            >
                                                <Trash2 className="h-4 w-4 text-destructive" />
                                            </Button>
                                        )}
                                    </div>
                                ))
                            )}
                        </div>
                    </ErpSectionCard>
                )}

                {tab === 'documents' && (
                    <ErpSectionCard title="Supporting Documents" description="Private authorized storage" icon={FileText}>
                        {canManage && (
                            <form onSubmit={submitDocument} className="mb-6 grid gap-3 rounded-lg border p-4 sm:grid-cols-4">
                                <Input
                                    placeholder="Document Title *"
                                    value={docForm.data.title}
                                    onChange={(e) => docForm.setData('title', e.target.value)}
                                />
                                <Select value={docForm.data.document_type} onValueChange={(v) => docForm.setData('document_type', v)}>
                                    <SelectTrigger><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="trade_license">Trade License</SelectItem>
                                        <SelectItem value="tin">TIN</SelectItem>
                                        <SelectItem value="bin">BIN</SelectItem>
                                        <SelectItem value="agreement">Agreement</SelectItem>
                                        <SelectItem value="other">Other</SelectItem>
                                    </SelectContent>
                                </Select>
                                <Input type="file" onChange={(e) => docForm.setData('file', e.target.files?.[0] ?? null)} />
                                <Button type="submit" size="sm" disabled={docForm.processing}>
                                    <Upload className="mr-1 h-3.5 w-3.5" /> Upload
                                </Button>
                            </form>
                        )}
                        <div className="space-y-2">
                            {documents.length === 0 ? (
                                <p className="text-sm text-muted-foreground">No documents uploaded.</p>
                            ) : (
                                documents.map((d) => (
                                    <div key={d.id} className="flex items-center justify-between rounded-lg border p-3 text-sm">
                                        <div>
                                            <div className="font-medium">{d.title}</div>
                                            <div className="text-xs text-muted-foreground">{d.original_name}</div>
                                        </div>
                                        <div className="flex gap-2">
                                            {canViewPersonalData && (
                                                <Button variant="outline" size="sm" asChild>
                                                    <a href={`/grocery/customers/${customer.id}/documents/${d.id}`} target="_blank" rel="noreferrer">
                                                        View
                                                    </a>
                                                </Button>
                                            )}
                                            {canManage && (
                                                <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    onClick={() => router.delete(`/grocery/customers/${customer.id}/documents/${d.id}`)}
                                                >
                                                    <Trash2 className="h-4 w-4 text-destructive" />
                                                </Button>
                                            )}
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </ErpSectionCard>
                )}

                {tab === 'audit' && (
                    <ErpSectionCard title="Audit History" description="Recorded lifecycle and profile changes" icon={History}>
                        <div className="space-y-2 text-sm">
                            {auditLogs.length === 0 ? (
                                <p className="text-muted-foreground">No audit events recorded.</p>
                            ) : (
                                auditLogs.map((log) => (
                                    <div key={log.id} className="flex items-center justify-between rounded-lg border p-3">
                                        <div>
                                            <span className="font-medium capitalize">{log.action.replaceAll('_', ' ')}</span>
                                            <span className="ml-2 text-xs text-muted-foreground">by {log.actor?.name || 'System'}</span>
                                        </div>
                                        <span className="font-mono text-xs text-muted-foreground">{log.created_at}</span>
                                    </div>
                                ))
                            )}
                        </div>
                    </ErpSectionCard>
                )}

                {tab === 'future' && (
                    <ErpSectionCard
                        title="Upcoming Financial & POS Integrations"
                        description="Financial balances and sales history are not initialized in G046."
                        icon={CreditCard}
                    >
                        <div className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
                            {[
                                ['Customer Groups', 'G047 — Pending'],
                                ['Opening Receivable', 'G048 — Not Initialized'],
                                ['Credit Limits & Enforcement', 'G049 — Not Initialized'],
                                ['Customer Ledger', 'G050 — Not Initialized'],
                                ['Due Collection', 'G051 — Not Initialized'],
                                ['Customer Statements & POS Sales', 'G052 / Phase 06 — Pending'],
                            ].map(([title, status]) => (
                                <div key={title} className="rounded-lg border border-dashed p-3">
                                    <div className="font-medium">{title}</div>
                                    <div className="text-xs text-muted-foreground">{status}</div>
                                </div>
                            ))}
                        </div>
                    </ErpSectionCard>
                )}
            </div>
        </AppLayout>
    );
}
