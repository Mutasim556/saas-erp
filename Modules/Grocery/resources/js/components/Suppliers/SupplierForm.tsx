import { Link } from '@inertiajs/react';
import {
    Building2,
    CheckCircle2,
    Clock,
    CreditCard,
    FileText,
    Globe,
    MapPin,
    Phone,
    Save,
    Sparkles,
    Star,
    Truck,
} from 'lucide-react';
import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export interface SupplierFormData {
    [key: string]: any;
    name: string;
    name_bn: string;
    supplier_type_id: string;
    legal_business_name: string;
    primary_phone: string;
    alternative_phone: string;
    email: string;
    website: string;
    trade_license_number: string;
    bin_number: string;
    tin_number: string;
    payment_terms_type: string;
    credit_period_days: string;
    credit_limit: string;
    default_lead_time_days: string;
    is_preferred: boolean;
    status: string;
    primary_contact_name: string;
    address_line: string;
    district: string;
    area: string;
    notes: string;
}

export interface SupplierTypeOption {
    id: number;
    name: string;
}

interface SupplierFormProps {
    data: SupplierFormData;
    setData: <K extends keyof SupplierFormData>(key: K, value: SupplierFormData[K]) => void;
    errors: Record<string, string>;
    processing: boolean;
    supplierTypes: SupplierTypeOption[];
    supplierCode: string;
    isEdit?: boolean;
    cancelHref: string;
    submitLabel: string;
    onSubmit: (e: React.FormEvent) => void;
}

const PAYMENT_TERMS = [
    { value: 'cash', label: 'Cash', desc: 'Pay on delivery' },
    { value: 'credit', label: 'Credit', desc: 'Net credit period' },
    { value: 'cash_and_credit', label: 'Cash & Credit', desc: 'Split settlement' },
    { value: 'advance', label: 'Advance', desc: 'Prepaid orders' },
    { value: 'negotiated', label: 'Negotiated', desc: 'Custom terms' },
];

export function SupplierForm({
    data,
    setData,
    errors,
    processing,
    supplierTypes,
    supplierCode,
    isEdit = false,
    cancelHref,
    submitLabel,
    onSubmit,
}: SupplierFormProps) {
    const showsCredit = data.payment_terms_type === 'credit' || data.payment_terms_type === 'cash_and_credit';
    const selectedType = supplierTypes.find((t) => String(t.id) === data.supplier_type_id);
    const selectedPaymentTerm = PAYMENT_TERMS.find((t) => t.value === data.payment_terms_type);

    const initials = (data.name || 'SP')
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() ?? '')
        .join('') || 'SP';

    return (
        <form onSubmit={onSubmit} className="erp-animate-in flex flex-1 flex-col gap-6 p-4 sm:p-6">
            {/* Page Header */}
            <div className="flex flex-col gap-4 rounded-2xl border bg-card p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-4">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-indigo-500/12 text-indigo-600 dark:text-indigo-400">
                        <Truck className="h-6 w-6" aria-hidden="true" />
                    </div>
                    <div>
                        <div className="flex flex-wrap items-center gap-2.5">
                            <h1 className="text-[26px] font-semibold leading-tight tracking-tight">
                                {isEdit ? 'Edit Supplier' : 'New Supplier'}
                            </h1>
                            <Badge variant="secondary" className="font-mono text-xs">
                                {supplierCode}
                            </Badge>
                        </div>
                        <p className="mt-1 text-[13px] text-muted-foreground">
                            {isEdit
                                ? 'Update supplier identity, contacts, address, credit terms, and delivery expectations.'
                                : 'Register a business-level supplier with contact details, payment terms, and delivery expectations.'}
                        </p>
                    </div>
                </div>
                <div className="flex items-center gap-2.5">
                    <Button variant="outline" type="button" className="h-[42px] px-4" asChild>
                        <Link href={cancelHref}>Cancel</Link>
                    </Button>
                    <Button type="submit" disabled={processing} className="h-[42px] gap-2 px-5">
                        <Save className="h-4 w-4" aria-hidden="true" />
                        <span>{processing ? 'Saving...' : submitLabel}</span>
                    </Button>
                </div>
            </div>

            {/* 12-Column Responsive Layout */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
                {/* Left 8 Columns: Form Sections */}
                <div className="space-y-6 lg:col-span-8">
                    {/* 1. Business Identity (Indigo) */}
                    <Card className="erp-surface rounded-2xl border shadow-xs">
                        <CardHeader className="flex flex-row items-center gap-3.5 space-y-0 pb-4">
                            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                                <Building2 className="h-5 w-5" aria-hidden="true" />
                            </div>
                            <div>
                                <CardTitle className="text-[18px] font-semibold">Business Identity</CardTitle>
                                <CardDescription className="text-[13px]">
                                    Supplier name (English &amp; Bangla), classification, legal entity, and preferred status.
                                </CardDescription>
                            </div>
                        </CardHeader>
                        <CardContent className="grid gap-4 sm:grid-cols-2">
                            <div className="space-y-1.5">
                                <Label className="text-[13px] font-medium">Supplier Name (English) *</Label>
                                <Input
                                    required
                                    placeholder="e.g. Bengal Rice Traders"
                                    className="h-[42px] rounded-lg text-sm"
                                    value={data.name}
                                    onChange={(e) => setData('name', e.target.value)}
                                />
                                <InputError message={errors.name} />
                            </div>
                            <div className="space-y-1.5">
                                <Label className="text-[13px] font-medium">Supplier Name (Bangla)</Label>
                                <Input
                                    placeholder="যেমন: বেঙ্গল রাইস ট্রেডার্স"
                                    className="h-[42px] rounded-lg text-sm"
                                    value={data.name_bn}
                                    onChange={(e) => setData('name_bn', e.target.value)}
                                />
                                <InputError message={errors.name_bn} />
                            </div>
                            <div className="space-y-1.5">
                                <Label className="text-[13px] font-medium">Supplier Type</Label>
                                <Select
                                    value={data.supplier_type_id || 'none'}
                                    onValueChange={(v) => setData('supplier_type_id', v === 'none' ? '' : v)}
                                >
                                    <SelectTrigger className="h-[42px] rounded-lg text-sm">
                                        <SelectValue placeholder="Select supplier type" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="none">General / Unspecified</SelectItem>
                                        {supplierTypes.map((st) => (
                                            <SelectItem key={st.id} value={String(st.id)}>
                                                {st.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <InputError message={errors.supplier_type_id} />
                            </div>
                            <div className="space-y-1.5">
                                <Label className="text-[13px] font-medium">Legal Business Name</Label>
                                <Input
                                    placeholder="e.g. Bengal Rice Traders Ltd."
                                    className="h-[42px] rounded-lg text-sm"
                                    value={data.legal_business_name}
                                    onChange={(e) => setData('legal_business_name', e.target.value)}
                                />
                                <InputError message={errors.legal_business_name} />
                            </div>
                            <div className="space-y-1.5">
                                <Label className="text-[13px] font-medium">Status</Label>
                                <Select value={data.status} onValueChange={(v) => setData('status', v)}>
                                    <SelectTrigger className="h-[42px] rounded-lg text-sm">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="active">Active</SelectItem>
                                        <SelectItem value="inactive">Inactive</SelectItem>
                                        <SelectItem value="archived">Archived</SelectItem>
                                    </SelectContent>
                                </Select>
                                <InputError message={errors.status} />
                            </div>
                            <div className="flex items-end">
                                <label className="flex h-[42px] w-full cursor-pointer items-center justify-between rounded-lg border bg-muted/30 px-3.5 transition-colors hover:bg-muted/50">
                                    <span className="flex items-center gap-2 text-sm font-medium">
                                        <Star className="h-4 w-4 text-amber-500" />
                                        Preferred Supplier
                                    </span>
                                    <Checkbox
                                        checked={data.is_preferred}
                                        onCheckedChange={(v) => setData('is_preferred', Boolean(v))}
                                    />
                                </label>
                            </div>
                        </CardContent>
                    </Card>

                    {/* 2. Contact Information (Blue) */}
                    <Card className="erp-surface rounded-2xl border shadow-xs">
                        <CardHeader className="flex flex-row items-center gap-3.5 space-y-0 pb-4">
                            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400">
                                <Phone className="h-5 w-5" aria-hidden="true" />
                            </div>
                            <div>
                                <CardTitle className="text-[18px] font-semibold">Contact Information</CardTitle>
                                <CardDescription className="text-[13px]">
                                    Primary representative, phone numbers, email, and website.
                                </CardDescription>
                            </div>
                        </CardHeader>
                        <CardContent className="grid gap-4 sm:grid-cols-2">
                            <div className="space-y-1.5">
                                <Label className="text-[13px] font-medium">Primary Contact Person</Label>
                                <Input
                                    placeholder="e.g. Md. Rafiqul Islam"
                                    className="h-[42px] rounded-lg text-sm"
                                    value={data.primary_contact_name}
                                    onChange={(e) => setData('primary_contact_name', e.target.value)}
                                />
                                <InputError message={errors.primary_contact_name} />
                            </div>
                            <div className="space-y-1.5">
                                <Label className="text-[13px] font-medium">Primary Phone</Label>
                                <Input
                                    placeholder="017XXXXXXXX"
                                    className="h-[42px] rounded-lg text-sm"
                                    value={data.primary_phone}
                                    onChange={(e) => setData('primary_phone', e.target.value)}
                                />
                                <InputError message={errors.primary_phone} />
                            </div>
                            <div className="space-y-1.5">
                                <Label className="text-[13px] font-medium">Alternative Phone</Label>
                                <Input
                                    placeholder="Optional secondary number"
                                    className="h-[42px] rounded-lg text-sm"
                                    value={data.alternative_phone}
                                    onChange={(e) => setData('alternative_phone', e.target.value)}
                                />
                                <InputError message={errors.alternative_phone} />
                            </div>
                            <div className="space-y-1.5">
                                <Label className="text-[13px] font-medium">Email Address</Label>
                                <Input
                                    type="email"
                                    placeholder="orders@supplier.com"
                                    className="h-[42px] rounded-lg text-sm"
                                    value={data.email}
                                    onChange={(e) => setData('email', e.target.value)}
                                />
                                <InputError message={errors.email} />
                            </div>
                            <div className="space-y-1.5 sm:col-span-2">
                                <Label className="text-[13px] font-medium">Website</Label>
                                <div className="relative">
                                    <Globe className="absolute top-3 left-3 h-4 w-4 text-muted-foreground" />
                                    <Input
                                        placeholder="https://supplier.example.com"
                                        className="h-[42px] rounded-lg pl-9 text-sm"
                                        value={data.website}
                                        onChange={(e) => setData('website', e.target.value)}
                                    />
                                </div>
                                <InputError message={errors.website} />
                            </div>
                        </CardContent>
                    </Card>

                    {/* 3. Address Information (Teal) */}
                    <Card className="erp-surface rounded-2xl border shadow-xs">
                        <CardHeader className="flex flex-row items-center gap-3.5 space-y-0 pb-4">
                            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-teal-500/10 text-teal-600 dark:text-teal-400">
                                <MapPin className="h-5 w-5" aria-hidden="true" />
                            </div>
                            <div>
                                <CardTitle className="text-[18px] font-semibold">Address Information</CardTitle>
                                <CardDescription className="text-[13px]">
                                    Registered office or dispatch warehouse location.
                                </CardDescription>
                            </div>
                        </CardHeader>
                        <CardContent className="grid gap-4 sm:grid-cols-2">
                            <div className="space-y-1.5">
                                <Label className="text-[13px] font-medium">District</Label>
                                <Input
                                    placeholder="e.g. Dhaka"
                                    className="h-[42px] rounded-lg text-sm"
                                    value={data.district}
                                    onChange={(e) => setData('district', e.target.value)}
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label className="text-[13px] font-medium">Area / Thana</Label>
                                <Input
                                    placeholder="e.g. Khilkhet / Badamtoli"
                                    className="h-[42px] rounded-lg text-sm"
                                    value={data.area}
                                    onChange={(e) => setData('area', e.target.value)}
                                />
                            </div>
                            <div className="space-y-1.5 sm:col-span-2">
                                <Label className="text-[13px] font-medium">Full Business Address</Label>
                                <textarea
                                    rows={2}
                                    placeholder="Street address, market, road, or industrial plot..."
                                    className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                    value={data.address_line}
                                    onChange={(e) => setData('address_line', e.target.value)}
                                />
                                <InputError message={errors.address_line} />
                            </div>
                        </CardContent>
                    </Card>

                    {/* 4. Payment & Credit (Emerald) */}
                    <Card className="erp-surface rounded-2xl border shadow-xs">
                        <CardHeader className="flex flex-row items-center gap-3.5 space-y-0 pb-4">
                            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                                <CreditCard className="h-5 w-5" aria-hidden="true" />
                            </div>
                            <div>
                                <CardTitle className="text-[18px] font-semibold">Payment &amp; Credit Terms</CardTitle>
                                <CardDescription className="text-[13px]">
                                    Default settlement arrangement and credit exposure limits.
                                </CardDescription>
                            </div>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="grid gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
                                {PAYMENT_TERMS.map((term) => {
                                    const active = data.payment_terms_type === term.value;
                                    return (
                                        <button
                                            key={term.value}
                                            type="button"
                                            onClick={() => setData('payment_terms_type', term.value)}
                                            className={`flex flex-col items-start rounded-xl border p-3 text-left transition-all ${
                                                active
                                                    ? 'border-emerald-500 bg-emerald-500/8 ring-1 ring-emerald-500/30'
                                                    : 'border-border hover:border-emerald-500/40 hover:bg-muted/40'
                                            }`}
                                        >
                                            <span className="text-sm font-semibold">{term.label}</span>
                                            <span className="mt-0.5 text-[11px] text-muted-foreground">{term.desc}</span>
                                        </button>
                                    );
                                })}
                            </div>

                            {showsCredit && (
                                <div className="grid gap-4 rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-4 sm:grid-cols-2">
                                    <div className="space-y-1.5">
                                        <Label className="text-[13px] font-medium">Credit Period (Days)</Label>
                                        <Input
                                            type="number"
                                            min={0}
                                            max={365}
                                            className="h-[42px] rounded-lg bg-background text-sm"
                                            value={data.credit_period_days}
                                            onChange={(e) => setData('credit_period_days', e.target.value)}
                                        />
                                        <InputError message={errors.credit_period_days} />
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label className="text-[13px] font-medium">Agreed Credit Limit (BDT)</Label>
                                        <Input
                                            type="number"
                                            step="0.01"
                                            min={0}
                                            className="h-[42px] rounded-lg bg-background text-sm"
                                            value={data.credit_limit}
                                            onChange={(e) => setData('credit_limit', e.target.value)}
                                        />
                                        <InputError message={errors.credit_limit} />
                                    </div>
                                </div>
                            )}
                        </CardContent>
                    </Card>

                    {/* 5. Delivery, Registration & Notes (Amber) */}
                    <Card className="erp-surface rounded-2xl border shadow-xs">
                        <CardHeader className="flex flex-row items-center gap-3.5 space-y-0 pb-4">
                            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
                                <Clock className="h-5 w-5" aria-hidden="true" />
                            </div>
                            <div>
                                <CardTitle className="text-[18px] font-semibold">Delivery &amp; Registration</CardTitle>
                                <CardDescription className="text-[13px]">
                                    Expected lead time, statutory tax/trade registration, and internal notes.
                                </CardDescription>
                            </div>
                        </CardHeader>
                        <CardContent className="grid gap-4 sm:grid-cols-2">
                            <div className="space-y-1.5">
                                <Label className="text-[13px] font-medium">Delivery Lead Time (Days)</Label>
                                <Input
                                    type="number"
                                    min={0}
                                    max={365}
                                    className="h-[42px] rounded-lg text-sm"
                                    value={data.default_lead_time_days}
                                    onChange={(e) => setData('default_lead_time_days', e.target.value)}
                                />
                                <InputError message={errors.default_lead_time_days} />
                            </div>
                            <div className="space-y-1.5">
                                <Label className="text-[13px] font-medium">Trade License #</Label>
                                <Input
                                    placeholder="Optional"
                                    className="h-[42px] rounded-lg text-sm"
                                    value={data.trade_license_number}
                                    onChange={(e) => setData('trade_license_number', e.target.value)}
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label className="text-[13px] font-medium">BIN / VAT #</Label>
                                <Input
                                    placeholder="Optional"
                                    className="h-[42px] rounded-lg text-sm"
                                    value={data.bin_number}
                                    onChange={(e) => setData('bin_number', e.target.value)}
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label className="text-[13px] font-medium">TIN #</Label>
                                <Input
                                    placeholder="Optional"
                                    className="h-[42px] rounded-lg text-sm"
                                    value={data.tin_number}
                                    onChange={(e) => setData('tin_number', e.target.value)}
                                />
                            </div>
                            <div className="space-y-1.5 sm:col-span-2">
                                <Label className="text-[13px] font-medium">Notes &amp; Agreement Summary</Label>
                                <textarea
                                    rows={3}
                                    placeholder="Delivery windows, minimum order rules, or quality instructions..."
                                    className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                    value={data.notes}
                                    onChange={(e) => setData('notes', e.target.value)}
                                />
                                <InputError message={errors.notes} />
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* Right 4 Columns: Live Supplier Preview */}
                <aside className="space-y-5 lg:col-span-4">
                    <div className="space-y-5 lg:sticky lg:top-6">
                        <Card className="erp-surface rounded-2xl border shadow-xs">
                            <CardHeader className="border-b border-border/50 pb-4">
                                <div className="flex items-center justify-between">
                                    <CardTitle className="flex items-center gap-2 text-base font-semibold">
                                        <Sparkles className="h-4 w-4 text-indigo-500" />
                                        Live Supplier Preview
                                    </CardTitle>
                                    <Badge variant="outline" className="font-mono text-xs">
                                        {supplierCode}
                                    </Badge>
                                </div>
                            </CardHeader>
                            <CardContent className="space-y-4 pt-5 text-sm">
                                <div className="flex items-center gap-3.5">
                                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-emerald-600 text-base font-bold text-white shadow-xs">
                                        {initials}
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <div className="truncate font-semibold text-foreground">
                                            {data.name || 'Unnamed Supplier'}
                                        </div>
                                        <div className="truncate text-xs text-muted-foreground">
                                            {data.name_bn || 'বাংলা নাম যুক্ত করা হয়নি'}
                                        </div>
                                    </div>
                                </div>

                                <div className="flex flex-wrap gap-1.5">
                                    <Badge
                                        className={
                                            data.status === 'active'
                                                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                                                : 'bg-amber-500/15 text-amber-700 dark:text-amber-400'
                                        }
                                    >
                                        {data.status}
                                    </Badge>
                                    {selectedType && <Badge variant="secondary">{selectedType.name}</Badge>}
                                    {data.is_preferred && (
                                        <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-400">
                                            <Star className="mr-1 h-3 w-3 fill-current" />
                                            Preferred
                                        </Badge>
                                    )}
                                </div>

                                <div className="space-y-2.5 rounded-xl border bg-muted/25 p-3.5 text-xs">
                                    <div className="flex items-center justify-between">
                                        <span className="text-muted-foreground">Payment Terms</span>
                                        <span className="font-semibold">{selectedPaymentTerm?.label ?? data.payment_terms_type}</span>
                                    </div>
                                    {showsCredit && (
                                        <>
                                            <div className="flex items-center justify-between">
                                                <span className="text-muted-foreground">Credit Period</span>
                                                <span className="font-semibold">{data.credit_period_days || 0} days</span>
                                            </div>
                                            <div className="flex items-center justify-between">
                                                <span className="text-muted-foreground">Credit Limit</span>
                                                <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                                                    ৳ {Number(data.credit_limit || 0).toLocaleString()}
                                                </span>
                                            </div>
                                        </>
                                    )}
                                    <div className="flex items-center justify-between">
                                        <span className="text-muted-foreground">Delivery Lead Time</span>
                                        <span className="font-semibold">{data.default_lead_time_days || 0} days</span>
                                    </div>
                                    {data.primary_contact_name && (
                                        <div className="flex items-center justify-between border-t border-border/50 pt-2">
                                            <span className="text-muted-foreground">Contact</span>
                                            <span className="font-medium">{data.primary_contact_name}</span>
                                        </div>
                                    )}
                                    {data.primary_phone && (
                                        <div className="flex items-center justify-between">
                                            <span className="text-muted-foreground">Phone</span>
                                            <span className="font-mono">{data.primary_phone}</span>
                                        </div>
                                    )}
                                </div>

                                {data.address_line && (
                                    <div className="flex items-start gap-2 rounded-xl border border-border/60 p-3 text-xs text-muted-foreground">
                                        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-600" />
                                        <span>
                                            {data.address_line}
                                            {data.area ? `, ${data.area}` : ''}
                                            {data.district ? `, ${data.district}` : ''}
                                        </span>
                                    </div>
                                )}

                                <div className="flex items-start gap-2 rounded-xl bg-indigo-500/10 p-3 text-xs text-indigo-700 dark:text-indigo-300">
                                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                                    <span>
                                        Multiple contacts, delivery addresses, product mappings, and return policies are managed in Supplier Details.
                                    </span>
                                </div>
                            </CardContent>
                        </Card>
                    </div>
                </aside>
            </div>
        </form>
    );
}
