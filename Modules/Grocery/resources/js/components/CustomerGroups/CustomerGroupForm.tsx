import { Link } from '@inertiajs/react';
import {
    Building2,
    Crown,
    Layers,
    Save,
    ShieldCheck,
    Star,
    Store,
    Tag,
    User,
    Users,
    Utensils,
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

export interface CustomerGroupFormData {
    [key: string]: any;
    name: string;
    name_bn: string;
    description: string;
    icon: string;
    color: string;
    pricing_preference: string;
    credit_preference: string;
    is_default: boolean;
    display_order: string;
    status: string;
}

interface Props {
    data: CustomerGroupFormData;
    setData: <K extends keyof CustomerGroupFormData>(key: K, value: CustomerGroupFormData[K]) => void;
    errors: Record<string, string>;
    processing: boolean;
    groupCode: string;
    approvedIcons: string[];
    approvedColors: string[];
    isEdit?: boolean;
    cancelHref: string;
    submitLabel: string;
    onSubmit: (e: React.FormEvent) => void;
}

export const GROUP_ICON_MAP: Record<string, any> = {
    users: Users,
    user: User,
    'building-2': Building2,
    star: Star,
    crown: Crown,
    utensils: Utensils,
    store: Store,
    tag: Tag,
};

export const GROUP_COLOR_CLASSES: Record<string, string> = {
    emerald: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
    indigo: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30',
    blue: 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30',
    amber: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
    rose: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30',
    violet: 'bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-500/30',
    teal: 'bg-teal-500/15 text-teal-700 dark:text-teal-300 border-teal-500/30',
    slate: 'bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/30',
};

export function CustomerGroupForm({
    data,
    setData,
    errors,
    processing,
    groupCode,
    approvedIcons,
    approvedColors,
    isEdit = false,
    cancelHref,
    submitLabel,
    onSubmit,
}: Props) {
    const PreviewIcon = GROUP_ICON_MAP[data.icon] ?? Users;
    const colorClass = GROUP_COLOR_CLASSES[data.color] ?? GROUP_COLOR_CLASSES.emerald;

    return (
        <form onSubmit={onSubmit} className="erp-animate-in flex flex-1 flex-col gap-6 p-4 md:p-6">
            <PageHeader
                title={isEdit ? `Edit ${data.name || groupCode}` : 'New Customer Group'}
                description="Configure a business-scoped customer group with pricing tier preference and visual identity."
                icon={Layers}
                accent="indigo"
                meta={
                    <Badge variant="secondary" className="font-mono text-xs">
                        {groupCode}
                    </Badge>
                }
                actions={
                    <>
                        <Button type="button" variant="outline" size="sm" asChild>
                            <Link href={cancelHref}>Cancel</Link>
                        </Button>
                        <Button type="submit" size="sm" disabled={processing} className="bg-indigo-600 text-white hover:bg-indigo-700">
                            <Save className="mr-2 h-4 w-4" />
                            {processing ? 'Saving...' : submitLabel}
                        </Button>
                    </>
                }
            />

            <div className="grid gap-6 lg:grid-cols-12">
                <div className="space-y-6 lg:col-span-8">
                    <ErpSectionCard title="Group Identity" description="English & Bangla names, description, and display order.">
                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="space-y-2">
                                <Label htmlFor="group_name">Group Name *</Label>
                                <Input
                                    id="group_name"
                                    value={data.name}
                                    onChange={(e) => setData('name', e.target.value)}
                                    placeholder="e.g. Wholesale Customers"
                                />
                                <InputError message={errors.name} />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="group_name_bn">Bangla Name</Label>
                                <Input
                                    id="group_name_bn"
                                    value={data.name_bn}
                                    onChange={(e) => setData('name_bn', e.target.value)}
                                    placeholder="যেমন: পাইকারি ক্রেতা"
                                />
                                <InputError message={errors.name_bn} />
                            </div>
                            <div className="space-y-2 sm:col-span-2">
                                <Label htmlFor="description">Description</Label>
                                <Input
                                    id="description"
                                    value={data.description}
                                    onChange={(e) => setData('description', e.target.value)}
                                    placeholder="Who belongs in this group..."
                                />
                                <InputError message={errors.description} />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="display_order">Display Order</Label>
                                <Input
                                    id="display_order"
                                    type="number"
                                    min="0"
                                    value={data.display_order}
                                    onChange={(e) => setData('display_order', e.target.value)}
                                />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="status">Status</Label>
                                <Select value={data.status} onValueChange={(v) => setData('status', v)}>
                                    <SelectTrigger id="status"><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="active">Active</SelectItem>
                                        <SelectItem value="inactive">Inactive</SelectItem>
                                        <SelectItem value="archived">Archived</SelectItem>
                                    </SelectContent>
                                </Select>
                                <InputError message={errors.status} />
                            </div>
                        </div>
                    </ErpSectionCard>

                    <ErpSectionCard title="Visual Identity" description="Select an approved Lucide icon and theme-compatible color.">
                        <div className="space-y-4">
                            <div>
                                <Label className="mb-2 block">Icon</Label>
                                <div className="flex flex-wrap gap-2">
                                    {approvedIcons.map((iconKey) => {
                                        const IconComp = GROUP_ICON_MAP[iconKey] ?? Users;
                                        const active = data.icon === iconKey;
                                        return (
                                            <button
                                                key={iconKey}
                                                type="button"
                                                onClick={() => setData('icon', iconKey)}
                                                className={`flex h-10 w-10 items-center justify-center rounded-lg border transition-colors ${
                                                    active ? 'border-indigo-600 bg-indigo-500/15 text-indigo-600' : 'hover:bg-muted/50'
                                                }`}
                                            >
                                                <IconComp className="h-4 w-4" />
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                            <div>
                                <Label className="mb-2 block">Color</Label>
                                <div className="flex flex-wrap gap-2">
                                    {approvedColors.map((colorKey) => (
                                        <button
                                            key={colorKey}
                                            type="button"
                                            onClick={() => setData('color', colorKey)}
                                            className={`rounded-md border px-3 py-1.5 text-xs font-medium capitalize ${
                                                GROUP_COLOR_CLASSES[colorKey] ?? ''
                                            } ${data.color === colorKey ? 'ring-2 ring-indigo-500 ring-offset-1' : 'opacity-75 hover:opacity-100'}`}
                                        >
                                            {colorKey}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </ErpSectionCard>

                    <ErpSectionCard title="Commercial & Credit Preferences" description="Pricing tier selection and credit recommendation (G049 enforces limits).">
                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="space-y-2">
                                <Label htmlFor="pricing_preference">Pricing Tier Preference</Label>
                                <Select value={data.pricing_preference} onValueChange={(v) => setData('pricing_preference', v)}>
                                    <SelectTrigger id="pricing_preference"><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="retail">Retail Tier</SelectItem>
                                        <SelectItem value="wholesale">Wholesale Tier</SelectItem>
                                        <SelectItem value="inherit">Inherit Business Default</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="credit_preference">Credit Recommendation</Label>
                                <Select value={data.credit_preference} onValueChange={(v) => setData('credit_preference', v)}>
                                    <SelectTrigger id="credit_preference"><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="none">Cash / No Recommendation</SelectItem>
                                        <SelectItem value="recommended">Credit Considered (G049)</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>
                        <div className="mt-4 flex items-start gap-3 rounded-lg border bg-muted/30 p-3">
                            <Checkbox
                                id="is_default"
                                checked={data.is_default}
                                onCheckedChange={(v) => setData('is_default', Boolean(v))}
                            />
                            <div className="space-y-1">
                                <Label htmlFor="is_default" className="cursor-pointer font-medium">
                                    Set as Business Default Customer Group
                                </Label>
                                <p className="text-xs text-muted-foreground">
                                    New customers may inherit this group. Existing customers are not silently reassigned.
                                </p>
                                <InputError message={errors.is_default} />
                            </div>
                        </div>
                    </ErpSectionCard>
                </div>

                <div className="lg:col-span-4">
                    <div className="sticky top-6">
                        <ErpSectionCard title="Live Group Preview" description="Card appearance" icon={ShieldCheck}>
                            <div className="flex flex-col items-center text-center">
                                <div className={`flex h-14 w-14 items-center justify-center rounded-xl border ${colorClass}`}>
                                    <PreviewIcon className="h-6 w-6" />
                                </div>
                                <h3 className="mt-3 text-base font-semibold">{data.name || 'Unnamed Group'}</h3>
                                {data.name_bn && <p className="text-sm text-muted-foreground">{data.name_bn}</p>}
                                <div className="mt-2 flex flex-wrap justify-center gap-1.5">
                                    <Badge variant="secondary" className="font-mono text-xs">{groupCode}</Badge>
                                    <Badge variant="outline" className="capitalize">{data.pricing_preference}</Badge>
                                    {data.is_default && <Badge>Default</Badge>}
                                </div>
                                {data.description && (
                                    <p className="mt-3 text-xs text-muted-foreground">{data.description}</p>
                                )}
                            </div>
                        </ErpSectionCard>
                    </div>
                </div>
            </div>
        </form>
    );
}
