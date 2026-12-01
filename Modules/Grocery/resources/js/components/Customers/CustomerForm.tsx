import { Link } from '@inertiajs/react';
import {
    Building2,
    CreditCard,
    FileText,
    Globe,
    MapPin,
    Phone,
    Save,
    ShieldCheck,
    Store,
    User,
    UserCheck,
    Users,
} from 'lucide-react';
import { ErpSectionCard } from '@/components/erp-ui';
import InputError from '@/components/input-error';
import { PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export interface ShopOption {
    id: number;
    name: string;
    code?: string;
}

export interface CustomerGroupOption {
    id: number;
    group_code: string;
    name: string;
    pricing_preference: string;
}

export interface CustomerFormData {
    [key: string]: any;
    identity_type: string;
    customer_type: string;
    customer_group_id: string;
    is_walk_in: boolean;
    name: string;
    name_bn: string;
    legal_organization_name: string;
    primary_phone: string;
    alternative_phone: string;
    email: string;
    website: string;
    primary_contact_person: string;
    registration_shop_id: string;
    preferred_shop_id: string;
    preferred_language: string;
    pricing_preference: string;
    national_id: string;
    date_of_birth: string;
    gender: string;
    address_line: string;
    district: string;
    area: string;
    postal_code: string;
    tax_id: string;
    allow_credit: boolean;
    credit_eligibility_requested: boolean;
    credit_limit: string;
    credit_period_days: string;
    status: string;
    notes: string;
    image: File | null;
}

interface CustomerFormProps {
    data: CustomerFormData;
    setData: <K extends keyof CustomerFormData>(key: K, value: CustomerFormData[K]) => void;
    errors: Record<string, string>;
    processing: boolean;
    customerCode: string;
    shops: ShopOption[];
    customerGroups?: CustomerGroupOption[];
    existingImageUrl?: string | null;
    hasOtherWalkIn?: boolean;
    isEdit?: boolean;
    cancelHref: string;
    submitLabel: string;
    onSubmit: (e: React.FormEvent) => void;
}

const CUSTOMER_TYPES = [
    { value: 'retail', label: 'Retail', desc: 'Everyday shopper' },
    { value: 'wholesale', label: 'Wholesale', desc: 'Bulk / reseller' },
    { value: 'corporate', label: 'Corporate', desc: 'Office / institution' },
    { value: 'vip', label: 'VIP', desc: 'Priority loyalty' },
];

export function CustomerForm({
    data,
    setData,
    errors,
    processing,
    customerCode,
    shops = [],
    customerGroups = [],
    existingImageUrl = null,
    hasOtherWalkIn = false,
    isEdit = false,
    cancelHref,
    submitLabel,
    onSubmit,
}: CustomerFormProps) {
    const isOrganization = data.identity_type === 'organization';
    const preferredShop = shops.find((s) => String(s.id) === String(data.preferred_shop_id));

    const initials = (data.name || 'CU')
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((w) => w[0]?.toUpperCase())
        .join('');

    const handleWalkInToggle = (checked: boolean) => {
        setData('is_walk_in', checked);
        if (checked) {
            setData('allow_credit', false);
            setData('credit_eligibility_requested', false);
            setData('credit_limit', '');
            setData('credit_period_days', '');
        }
    };

    return (
        <form onSubmit={onSubmit} className="erp-animate-in flex flex-1 flex-col gap-6 p-4 md:p-6">
            <PageHeader
                title={isEdit ? `Edit ${data.name || customerCode}` : 'New Customer'}
                description="Business-level customer profile supporting individuals, organizations, shop attribution, and commercial preferences."
                icon={Users}
                accent="emerald"
                meta={
                    <Badge variant="secondary" className="font-mono text-xs">
                        {customerCode}
                    </Badge>
                }
                actions={
                    <>
                        <Button type="button" variant="outline" size="sm" asChild>
                            <Link href={cancelHref}>Cancel</Link>
                        </Button>
                        <Button type="submit" size="sm" disabled={processing} className="bg-emerald-600 text-white hover:bg-emerald-700">
                            <Save className="mr-2 h-4 w-4" />
                            {processing ? 'Saving...' : submitLabel}
                        </Button>
                    </>
                }
            />

            <div className="grid gap-6 lg:grid-cols-12">
                <div className="space-y-6 lg:col-span-8">
                    <ErpSectionCard
                        title="Customer Identity"
                        description="Individual or organization classification, English/Bangla names, and optional walk-in designation."
                        icon={UserCheck}
                    >
                        <div className="mb-4 grid gap-3 sm:grid-cols-2">
                            <button
                                type="button"
                                onClick={() => setData('identity_type', 'individual')}
                                className={`flex items-center gap-3 rounded-lg border p-3 text-left transition-colors motion-reduce:transition-none ${
                                    !isOrganization
                                        ? 'border-emerald-600 bg-emerald-500/10 text-emerald-900 dark:text-emerald-100'
                                        : 'border-border hover:bg-muted/50'
                                }`}
                            >
                                <User className="h-5 w-5 shrink-0 text-emerald-600" />
                                <div>
                                    <div className="text-sm font-medium">Individual Customer</div>
                                    <div className="text-xs text-muted-foreground">Personal or household buyer</div>
                                </div>
                            </button>
                            <button
                                type="button"
                                onClick={() => setData('identity_type', 'organization')}
                                className={`flex items-center gap-3 rounded-lg border p-3 text-left transition-colors motion-reduce:transition-none ${
                                    isOrganization
                                        ? 'border-emerald-600 bg-emerald-500/10 text-emerald-900 dark:text-emerald-100'
                                        : 'border-border hover:bg-muted/50'
                                }`}
                            >
                                <Building2 className="h-5 w-5 shrink-0 text-emerald-600" />
                                <div>
                                    <div className="text-sm font-medium">Organization / Business</div>
                                    <div className="text-xs text-muted-foreground">Restaurant, retailer, or corporate</div>
                                </div>
                            </button>
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="space-y-2">
                                <Label htmlFor="customer_name">{isOrganization ? 'Display / Trade Name *' : 'Customer Name *'}</Label>
                                <Input
                                    id="customer_name"
                                    value={data.name}
                                    onChange={(e) => setData('name', e.target.value)}
                                    placeholder={isOrganization ? 'e.g. Dhaka Biryani House' : 'e.g. Md. Rafiqul Islam'}
                                />
                                <InputError message={errors.name} />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="customer_name_bn">Bangla Name</Label>
                                <Input
                                    id="customer_name_bn"
                                    value={data.name_bn}
                                    onChange={(e) => setData('name_bn', e.target.value)}
                                    placeholder="বাংলা নাম"
                                />
                                <InputError message={errors.name_bn} />
                            </div>

                            {isOrganization && (
                                <>
                                    <div className="space-y-2">
                                        <Label htmlFor="legal_organization_name">Legal Organization Name</Label>
                                        <Input
                                            id="legal_organization_name"
                                            value={data.legal_organization_name}
                                            onChange={(e) => setData('legal_organization_name', e.target.value)}
                                            placeholder="Registered company name"
                                        />
                                        <InputError message={errors.legal_organization_name} />
                                    </div>
                                    <div className="space-y-2">
                                        <Label htmlFor="primary_contact_person">Primary Contact Person</Label>
                                        <Input
                                            id="primary_contact_person"
                                            value={data.primary_contact_person}
                                            onChange={(e) => setData('primary_contact_person', e.target.value)}
                                            placeholder="Manager or procurement contact"
                                        />
                                        <InputError message={errors.primary_contact_person} />
                                    </div>
                                </>
                            )}
                        </div>

                        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                            {CUSTOMER_TYPES.map((type) => {
                                const selected = data.customer_type === type.value;
                                return (
                                    <button
                                        key={type.value}
                                        type="button"
                                        onClick={() => setData('customer_type', type.value)}
                                        className={`rounded-lg border p-2.5 text-left transition-colors motion-reduce:transition-none ${
                                            selected
                                                ? 'border-emerald-600 bg-emerald-500/10 text-emerald-900 dark:text-emerald-100'
                                                : 'border-border hover:bg-muted/50'
                                        }`}
                                    >
                                        <div className="text-sm font-medium">{type.label}</div>
                                        <div className="text-xs text-muted-foreground">{type.desc}</div>
                                    </button>
                                );
                            })}
                        </div>
                        <InputError message={errors.customer_type} />

                        <div className="mt-4 grid gap-4 sm:grid-cols-2">
                            <div className="space-y-2">
                                <Label htmlFor="customer_image">{isOrganization ? 'Organization Logo' : 'Customer Photo'} (Optional)</Label>
                                <Input
                                    id="customer_image"
                                    type="file"
                                    accept="image/*"
                                    onChange={(e) => setData('image', e.target.files?.[0] ?? null)}
                                />
                                <InputError message={errors.image} />
                            </div>
                            <div className="flex items-start gap-3 rounded-lg border bg-muted/30 p-3">
                                <Checkbox
                                    id="is_walk_in"
                                    checked={data.is_walk_in}
                                    disabled={hasOtherWalkIn}
                                    onCheckedChange={(checked) => handleWalkInToggle(Boolean(checked))}
                                />
                                <div className="space-y-1">
                                    <Label htmlFor="is_walk_in" className="cursor-pointer font-medium">
                                        Designate as Walk-in Customer
                                    </Label>
                                    <p className="text-xs text-muted-foreground">
                                        {hasOtherWalkIn
                                            ? 'Another walk-in customer is already active.'
                                            : 'Counter POS cash customer (no credit).'}
                                    </p>
                                    <InputError message={errors.is_walk_in} />
                                </div>
                            </div>
                        </div>
                    </ErpSectionCard>

                    <ErpSectionCard
                        title="Contact Information"
                        description="Bangladesh mobile normalization. Shared household/organization numbers trigger a notice without blocking."
                        icon={Phone}
                    >
                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="space-y-2">
                                <Label htmlFor="primary_phone">Primary Mobile</Label>
                                <Input
                                    id="primary_phone"
                                    value={data.primary_phone}
                                    onChange={(e) => setData('primary_phone', e.target.value)}
                                    placeholder="01711-000000"
                                />
                                <InputError message={errors.primary_phone} />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="alternative_phone">Alternative Phone</Label>
                                <Input
                                    id="alternative_phone"
                                    value={data.alternative_phone}
                                    onChange={(e) => setData('alternative_phone', e.target.value)}
                                    placeholder="Optional secondary number"
                                />
                                <InputError message={errors.alternative_phone} />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="email">Email Address</Label>
                                <Input
                                    id="email"
                                    type="email"
                                    value={data.email}
                                    onChange={(e) => setData('email', e.target.value)}
                                    placeholder="customer@example.com"
                                />
                                <InputError message={errors.email} />
                            </div>
                            {isOrganization ? (
                                <div className="space-y-2">
                                    <Label htmlFor="website">Website</Label>
                                    <Input
                                        id="website"
                                        value={data.website}
                                        onChange={(e) => setData('website', e.target.value)}
                                        placeholder="https://example.com"
                                    />
                                    <InputError message={errors.website} />
                                </div>
                            ) : (
                                <div className="space-y-2">
                                    <Label htmlFor="gender">Gender (Optional)</Label>
                                    <Select
                                        value={data.gender || 'unspecified'}
                                        onValueChange={(value) => setData('gender', value === 'unspecified' ? '' : value)}
                                    >
                                        <SelectTrigger id="gender">
                                            <SelectValue placeholder="Select gender" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="unspecified">Prefer not to say</SelectItem>
                                            <SelectItem value="male">Male</SelectItem>
                                            <SelectItem value="female">Female</SelectItem>
                                            <SelectItem value="other">Other</SelectItem>
                                        </SelectContent>
                                    </Select>
                                    <InputError message={errors.gender} />
                                </div>
                            )}
                        </div>
                    </ErpSectionCard>

                    <ErpSectionCard title="Address & Registration" description="Primary address and optional tax/registration details." icon={MapPin}>
                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="space-y-2 sm:col-span-2">
                                <Label htmlFor="address_line">Street / House Address</Label>
                                <Input
                                    id="address_line"
                                    value={data.address_line}
                                    onChange={(e) => setData('address_line', e.target.value)}
                                    placeholder="House, Road, Block / Village"
                                />
                                <InputError message={errors.address_line} />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="district">District</Label>
                                <Input
                                    id="district"
                                    value={data.district}
                                    onChange={(e) => setData('district', e.target.value)}
                                    placeholder="e.g. Dhaka"
                                />
                                <InputError message={errors.district} />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="area">Area / Thana</Label>
                                <Input
                                    id="area"
                                    value={data.area}
                                    onChange={(e) => setData('area', e.target.value)}
                                    placeholder="e.g. Dhanmondi"
                                />
                                <InputError message={errors.area} />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="postal_code">Postal Code</Label>
                                <Input
                                    id="postal_code"
                                    value={data.postal_code}
                                    onChange={(e) => setData('postal_code', e.target.value)}
                                    placeholder="e.g. 1209"
                                />
                                <InputError message={errors.postal_code} />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="tax_id">{isOrganization ? 'BIN / TIN / Trade License' : 'Optional Reference ID'}</Label>
                                <Input
                                    id="tax_id"
                                    value={data.tax_id}
                                    onChange={(e) => setData('tax_id', e.target.value)}
                                    placeholder="Optional"
                                />
                                <InputError message={errors.tax_id} />
                            </div>
                        </div>
                    </ErpSectionCard>

                    <ErpSectionCard title="Commercial Preferences & Shops" description="Customer group, pricing tier, preferred shop, language, and credit request." icon={Store}>
                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="space-y-2 sm:col-span-2">
                                <Label htmlFor="customer_group_id">Customer Group (Dynamic)</Label>
                                <Select
                                    value={data.customer_group_id || 'none'}
                                    onValueChange={(v) => setData('customer_group_id', v === 'none' ? '' : v)}
                                >
                                    <SelectTrigger id="customer_group_id">
                                        <SelectValue placeholder="No group assigned" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="none">No group assigned</SelectItem>
                                        {customerGroups.map((g) => (
                                            <SelectItem key={g.id} value={String(g.id)}>
                                                {g.name} ({g.group_code}) — {g.pricing_preference}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <InputError message={errors.customer_group_id} />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="pricing_preference">Pricing Preference</Label>
                                <Select value={data.pricing_preference} onValueChange={(v) => setData('pricing_preference', v)}>
                                    <SelectTrigger id="pricing_preference">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="retail">Retail Pricing</SelectItem>
                                        <SelectItem value="wholesale">Wholesale Pricing</SelectItem>
                                    </SelectContent>
                                </Select>
                                <InputError message={errors.pricing_preference} />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="preferred_language">Preferred Language</Label>
                                <Select value={data.preferred_language} onValueChange={(v) => setData('preferred_language', v)}>
                                    <SelectTrigger id="preferred_language">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="en">English</SelectItem>
                                        <SelectItem value="bn">Bangla (বাংলা)</SelectItem>
                                    </SelectContent>
                                </Select>
                                <InputError message={errors.preferred_language} />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="registration_shop_id">Registration Shop (Optional)</Label>
                                <Select
                                    value={data.registration_shop_id || 'none'}
                                    onValueChange={(v) => setData('registration_shop_id', v === 'none' ? '' : v)}
                                >
                                    <SelectTrigger id="registration_shop_id">
                                        <SelectValue placeholder="Business-wide" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="none">Business-wide</SelectItem>
                                        {shops.map((s) => (
                                            <SelectItem key={s.id} value={String(s.id)}>
                                                {s.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="preferred_shop_id">Preferred Shop (Optional)</Label>
                                <Select
                                    value={data.preferred_shop_id || 'none'}
                                    onValueChange={(v) => setData('preferred_shop_id', v === 'none' ? '' : v)}
                                >
                                    <SelectTrigger id="preferred_shop_id">
                                        <SelectValue placeholder="Any shop" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="none">Any shop</SelectItem>
                                        {shops.map((s) => (
                                            <SelectItem key={s.id} value={String(s.id)}>
                                                {s.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        <div className="mt-4 space-y-3 rounded-lg border p-3">
                            <div className="flex items-start gap-3">
                                <Checkbox
                                    id="credit_eligibility_requested"
                                    checked={data.credit_eligibility_requested}
                                    disabled={data.is_walk_in}
                                    onCheckedChange={(checked) => setData('credit_eligibility_requested', Boolean(checked))}
                                />
                                <div className="space-y-1">
                                    <Label htmlFor="credit_eligibility_requested" className="cursor-pointer font-medium">
                                        Request Credit Authorization
                                    </Label>
                                    <p className="text-xs text-muted-foreground">
                                        Submits a credit request for review in Customer Credit Limits. Registration does not auto-approve credit.
                                    </p>
                                </div>
                            </div>
                        </div>
                    </ErpSectionCard>

                    <ErpSectionCard title="Additional Notes & Status" description="Lifecycle status and internal remarks." icon={FileText}>
                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="space-y-2">
                                <Label htmlFor="status">Status</Label>
                                <Select value={data.status} onValueChange={(v) => setData('status', v)}>
                                    <SelectTrigger id="status">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="active">Active</SelectItem>
                                        <SelectItem value="inactive">Inactive</SelectItem>
                                        <SelectItem value="archived" disabled={data.is_walk_in}>
                                            Archived
                                        </SelectItem>
                                    </SelectContent>
                                </Select>
                                <InputError message={errors.status} />
                            </div>
                        </div>
                        <div className="mt-4 space-y-2">
                            <Label htmlFor="notes">Notes</Label>
                            <textarea
                                id="notes"
                                rows={3}
                                value={data.notes}
                                onChange={(e) => setData('notes', e.target.value)}
                                placeholder="Delivery preferences, reference notes..."
                                className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs placeholder:text-muted-foreground focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none"
                            />
                            <InputError message={errors.notes} />
                        </div>
                    </ErpSectionCard>
                </div>

                {/* 4-column Live Customer Preview */}
                <div className="space-y-6 lg:col-span-4">
                    <div className="sticky top-6 space-y-6">
                        <ErpSectionCard title="Live Customer Preview" description="Updates as you type" icon={ShieldCheck}>
                            <div className="flex flex-col items-center text-center">
                                {existingImageUrl ? (
                                    <img
                                        src={existingImageUrl}
                                        alt={data.name || 'Customer'}
                                        className="h-16 w-16 rounded-full border object-cover"
                                    />
                                ) : (
                                    <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/15 text-lg font-bold text-emerald-700 dark:text-emerald-300">
                                        {initials}
                                    </div>
                                )}
                                <h3 className="mt-3 text-base font-semibold">{data.name || 'Unnamed Customer'}</h3>
                                {data.name_bn && <p className="text-sm text-muted-foreground">{data.name_bn}</p>}
                                <div className="mt-2 flex flex-wrap justify-center gap-1.5">
                                    <Badge variant="secondary" className="font-mono text-xs">
                                        {customerCode}
                                    </Badge>
                                    <Badge variant="outline" className="capitalize">
                                        {data.identity_type}
                                    </Badge>
                                    <Badge variant="outline" className="capitalize">
                                        {data.status}
                                    </Badge>
                                    {data.is_walk_in && (
                                        <Badge className="bg-sky-500/15 text-sky-700 dark:text-sky-300">Walk-in</Badge>
                                    )}
                                </div>
                            </div>

                            <dl className="mt-5 space-y-2.5 border-t pt-4 text-xs">
                                <div className="flex justify-between gap-2">
                                    <dt className="text-muted-foreground">Pricing Tier</dt>
                                    <dd className="font-medium capitalize">{data.pricing_preference}</dd>
                                </div>
                                <div className="flex justify-between gap-2">
                                    <dt className="text-muted-foreground">Language</dt>
                                    <dd className="flex items-center gap-1 font-medium">
                                        <Globe className="h-3 w-3" />
                                        {data.preferred_language === 'bn' ? 'Bangla' : 'English'}
                                    </dd>
                                </div>
                                <div className="flex justify-between gap-2">
                                    <dt className="text-muted-foreground">Preferred Shop</dt>
                                    <dd className="font-medium">{preferredShop?.name || 'Any shop'}</dd>
                                </div>
                                <div className="flex justify-between gap-2">
                                    <dt className="text-muted-foreground">Credit Request</dt>
                                    <dd className="flex items-center gap-1 font-medium">
                                        <CreditCard className="h-3 w-3" />
                                        {data.is_walk_in ? 'Disabled (Walk-in)' : data.credit_eligibility_requested ? 'Requested' : 'Cash Only'}
                                    </dd>
                                </div>
                            </dl>
                        </ErpSectionCard>
                    </div>
                </div>
            </div>
        </form>
    );
}
