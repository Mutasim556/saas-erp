import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import PlatformLayout from '@/platform/layouts/PlatformLayout';
import { Head, Link, useForm } from '@inertiajs/react';
import { Check, ChevronLeft, ChevronRight, Package, Send } from 'lucide-react';
import { useState } from 'react';
import type { PackageRow } from './Index';

interface Props {
    admin: any;
    package: PackageRow | null;
    availableModules: Array<{ name: string; available: boolean; description: string; feature_count: number }>;
    featureCatalog: Array<{
        group: string;
        label: string;
        features: Array<{ key: string; label: string; module: string; requires: string[] }>;
    }>;
}

const STEPS = [
    '01 — Package Identity',
    '02 — Pricing & Billing',
    '03 — Modules & Features',
    '04 — Resource Limits',
    '05 — Trial & Availability',
    '06 — Review & Publish',
];

export default function PackageWizard({ admin, package: existing, availableModules, featureCatalog }: Props) {
    const [step, setStep] = useState(1);

    const form = useForm({
        name: existing?.name ?? '',
        name_bn: existing?.name_bn ?? '',
        code: existing?.code ?? '',
        short_description: existing?.short_description ?? '',
        description: existing?.description ?? '',
        icon: existing?.icon ?? 'Package',
        accent_color: existing?.accent_color ?? '#6366F1',
        badge_text: existing?.badge_text ?? '',
        display_order: existing?.display_order ?? 0,
        visibility: existing?.visibility ?? 'public',
        is_featured: existing?.is_featured ?? false,
        currency: existing?.currency ?? 'BDT',
        is_free: existing?.is_free ?? false,
        prices: existing?.prices ?? {
            monthly: { price: 1500, enabled: true },
            yearly: { price: 15000, enabled: true },
        },
        modules: existing?.modules ?? ['Grocery'],
        features: existing?.features ?? ['pos.basic', 'inventory.products', 'reports.standard'],
        resource_limits: existing?.resource_limits ?? {
            employees: { mode: 'limited', value: 10 },
            shops: { mode: 'limited', value: 2 },
            warehouses: { mode: 'limited', value: 1 },
            products: { mode: 'limited', value: 1000 },
            monthly_invoices: { mode: 'unlimited', value: null },
        },
        trial_enabled: existing?.trial_enabled ?? true,
        trial_days: existing?.trial_days ?? 14,
        publish_now: false,
    });

    const monthly = Number(form.data.prices?.monthly?.price ?? 0);
    const yearly = Number(form.data.prices?.yearly?.price ?? 0);
    const annualSavings = monthly > 0 && yearly > 0 ? Math.max(0, monthly * 12 - yearly) : 0;
    const savingsPercent = monthly > 0 && yearly > 0 ? ((annualSavings / (monthly * 12)) * 100).toFixed(2) : '0.00';

    const toggleFeature = (key: string) => {
        const current = form.data.features ?? [];
        if (current.includes(key)) {
            form.setData('features', current.filter((k) => k !== key));
        } else {
            form.setData('features', [...current, key]);
        }
    };

    const submitForm = (publishNow: boolean) => {
        form.transform((data) => ({ ...data, publish_now: publishNow }));
        if (existing) {
            form.put(`/admin/packages/${existing.id}`);
        } else {
            form.post('/admin/packages');
        }
    };

    return (
        <PlatformLayout admin={admin} title={existing ? `Edit ${existing.name}` : 'Create Subscription Package'}>
            <Head title={existing ? `Edit ${existing.name}` : 'Create Subscription Package'} />

            <div className="mx-auto max-w-[1500px] space-y-6">
                <div className="rounded-2xl bg-gradient-to-r from-[#1E1B4B] via-[#3730A3] to-[#6366F1] p-6 text-white">
                    <div className="flex items-center justify-between gap-4">
                        <div className="flex items-center gap-3">
                            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/15">
                                <Package className="h-5 w-5" />
                            </div>
                            <div>
                                <h1 className="text-2xl font-bold">
                                    {existing ? `Edit Package — ${existing.name}` : 'Create Subscription Package'}
                                </h1>
                                <p className="text-xs text-indigo-100">
                                    6-step dynamic package & entitlement configuration wizard.
                                </p>
                            </div>
                        </div>
                        <Button variant="secondary" size="sm" asChild>
                            <Link href="/admin/packages">Back to Packages</Link>
                        </Button>
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
                        {STEPS.map((label, idx) => {
                            const num = idx + 1;
                            const active = step === num;
                            const done = step > num;
                            return (
                                <button
                                    key={label}
                                    type="button"
                                    onClick={() => setStep(num)}
                                    className={`flex items-center gap-2 rounded-lg px-3 py-2 text-left text-xs transition ${
                                        active
                                            ? 'bg-white text-indigo-950 font-semibold'
                                            : done
                                              ? 'bg-emerald-500/25 text-white'
                                              : 'bg-white/10 text-indigo-100'
                                    }`}
                                >
                                    {done && <Check className="h-3.5 w-3.5 shrink-0" />}
                                    <span className="truncate">{label}</span>
                                </button>
                            );
                        })}
                    </div>
                </div>

                <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                    <div className="rounded-2xl border bg-card p-6 lg:col-span-8 space-y-5">
                        {step === 1 && (
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <div className="space-y-1.5">
                                    <Label>Package Name (English) *</Label>
                                    <Input
                                        placeholder="e.g. Starter"
                                        value={form.data.name}
                                        onChange={(e) => form.setData('name', e.target.value)}
                                        className="h-11"
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <Label>Package Name (Bangla)</Label>
                                    <Input
                                        placeholder="e.g. স্টার্টার"
                                        value={form.data.name_bn}
                                        onChange={(e) => form.setData('name_bn', e.target.value)}
                                        className="h-11"
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <Label>Package Code</Label>
                                    <Input
                                        placeholder="Auto-generated if empty"
                                        value={form.data.code}
                                        onChange={(e) => form.setData('code', e.target.value)}
                                        className="h-11 font-mono"
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <Label>Badge Text (Optional)</Label>
                                    <Input
                                        placeholder="e.g. Most Popular"
                                        value={form.data.badge_text}
                                        onChange={(e) => form.setData('badge_text', e.target.value)}
                                        className="h-11"
                                    />
                                </div>
                                <div className="space-y-1.5 sm:col-span-2">
                                    <Label>Short Description</Label>
                                    <Input
                                        placeholder="Brief summary for pricing cards"
                                        value={form.data.short_description}
                                        onChange={(e) => form.setData('short_description', e.target.value)}
                                        className="h-11"
                                    />
                                </div>
                            </div>
                        )}

                        {step === 2 && (
                            <div className="space-y-4">
                                <label className="flex items-center gap-2 text-sm font-medium">
                                    <input
                                        type="checkbox"
                                        checked={form.data.is_free}
                                        onChange={(e) => form.setData('is_free', e.target.checked)}
                                    />
                                    Free Package (Zero-priced tier)
                                </label>
                                {!form.data.is_free && (
                                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                        <div className="space-y-1.5">
                                            <Label>Monthly Price ({form.data.currency})</Label>
                                            <Input
                                                type="number"
                                                min={0}
                                                value={monthly}
                                                onChange={(e) =>
                                                    form.setData('prices', {
                                                        ...form.data.prices,
                                                        monthly: { price: Number(e.target.value), enabled: true },
                                                    })
                                                }
                                                className="h-11"
                                            />
                                        </div>
                                        <div className="space-y-1.5">
                                            <Label>Annual Price ({form.data.currency})</Label>
                                            <Input
                                                type="number"
                                                min={0}
                                                value={yearly}
                                                onChange={(e) =>
                                                    form.setData('prices', {
                                                        ...form.data.prices,
                                                        yearly: { price: Number(e.target.value), enabled: true },
                                                    })
                                                }
                                                className="h-11"
                                            />
                                        </div>
                                    </div>
                                )}
                                {!form.data.is_free && annualSavings > 0 && (
                                    <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-300">
                                        Annual Savings: {form.data.currency} {annualSavings.toLocaleString()} ({savingsPercent}%)
                                    </div>
                                )}
                            </div>
                        )}

                        {step === 3 && (
                            <div className="space-y-5">
                                <div className="space-y-2">
                                    <Label>Business Modules</Label>
                                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                        {availableModules.map((m) => (
                                            <div
                                                key={m.name}
                                                className={`rounded-xl border p-3.5 text-xs ${!m.available ? 'opacity-50' : ''}`}
                                            >
                                                <div className="flex items-center justify-between font-semibold">
                                                    <span>{m.name}</span>
                                                    <Badge variant={m.available ? 'default' : 'secondary'}>
                                                        {m.available ? 'Available' : 'Future'}
                                                    </Badge>
                                                </div>
                                                <p className="mt-1 text-muted-foreground">{m.description}</p>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                <div className="space-y-3">
                                    <Label>Feature Entitlements ({form.data.features.length} selected)</Label>
                                    {featureCatalog.map((group) => (
                                        <div key={group.group} className="rounded-xl border p-4 space-y-2">
                                            <div className="font-semibold text-xs">{group.label}</div>
                                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                                {group.features.map((f) => (
                                                    <label key={f.key} className="flex items-center gap-2 text-xs cursor-pointer">
                                                        <input
                                                            type="checkbox"
                                                            checked={form.data.features.includes(f.key)}
                                                            onChange={() => toggleFeature(f.key)}
                                                        />
                                                        <span>{f.label}</span>
                                                    </label>
                                                ))}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {step === 4 && (
                            <div className="space-y-4">
                                {Object.entries(form.data.resource_limits).map(([key, limit]: [string, any]) => (
                                    <div key={key} className="rounded-xl border p-4 space-y-2">
                                        <div className="flex items-center justify-between">
                                            <Label className="capitalize">{key.replace('_', ' ')}</Label>
                                            <select
                                                value={limit.mode}
                                                onChange={(e) =>
                                                    form.setData('resource_limits', {
                                                        ...form.data.resource_limits,
                                                        [key]: {
                                                            mode: e.target.value,
                                                            value: e.target.value === 'unlimited' ? null : limit.value ?? 10,
                                                        },
                                                    })
                                                }
                                                className="h-8 rounded-md border bg-background px-2 text-xs"
                                            >
                                                <option value="limited">Limited</option>
                                                <option value="unlimited">Unlimited</option>
                                            </select>
                                        </div>
                                        {limit.mode === 'limited' && (
                                            <Input
                                                type="number"
                                                min={0}
                                                value={limit.value ?? 0}
                                                onChange={(e) =>
                                                    form.setData('resource_limits', {
                                                        ...form.data.resource_limits,
                                                        [key]: { mode: 'limited', value: Number(e.target.value) },
                                                    })
                                                }
                                                className="h-10"
                                            />
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}

                        {step === 5 && (
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <label className="flex items-center gap-2 text-sm font-medium sm:col-span-2">
                                    <input
                                        type="checkbox"
                                        checked={form.data.trial_enabled}
                                        onChange={(e) => form.setData('trial_enabled', e.target.checked)}
                                    />
                                    Enable Free Trial Period
                                </label>
                                {form.data.trial_enabled && (
                                    <div className="space-y-1.5">
                                        <Label>Trial Duration (Days)</Label>
                                        <Input
                                            type="number"
                                            min={1}
                                            max={365}
                                            value={form.data.trial_days}
                                            onChange={(e) => form.setData('trial_days', Number(e.target.value))}
                                            className="h-11"
                                        />
                                    </div>
                                )}
                                <div className="space-y-1.5">
                                    <Label>Visibility</Label>
                                    <select
                                        value={form.data.visibility}
                                        onChange={(e) => form.setData('visibility', e.target.value as any)}
                                        className="h-11 w-full rounded-md border bg-background px-3 text-sm"
                                    >
                                        <option value="public">Public</option>
                                        <option value="internal">Internal Only</option>
                                    </select>
                                </div>
                            </div>
                        )}

                        {step === 6 && (
                            <div className="space-y-3 text-sm">
                                <div className="font-semibold">Ready to Save or Publish</div>
                                <p className="text-xs text-muted-foreground">
                                    Publishing snapshots an immutable commercial version. Existing subscribers are never modified automatically.
                                </p>
                            </div>
                        )}

                        <div className="flex items-center justify-between border-t pt-4">
                            <Button type="button" variant="outline" disabled={step === 1} onClick={() => setStep(step - 1)}>
                                <ChevronLeft className="mr-1 h-4 w-4" /> Previous
                            </Button>
                            <div className="flex items-center gap-2">
                                <Button type="button" variant="secondary" disabled={form.processing} onClick={() => submitForm(false)}>
                                    Save Draft
                                </Button>
                                {step < 6 ? (
                                    <Button type="button" onClick={() => setStep(step + 1)}>
                                        Continue <ChevronRight className="ml-1 h-4 w-4" />
                                    </Button>
                                ) : (
                                    <Button type="button" disabled={form.processing} onClick={() => submitForm(true)}>
                                        <Send className="mr-1.5 h-4 w-4" /> Publish Package
                                    </Button>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Sticky Live Package Preview */}
                    <div className="rounded-2xl border bg-card p-5 lg:col-span-4 lg:sticky lg:top-4 space-y-4">
                        <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                            Configuration Preview
                        </div>
                        <div className="rounded-xl border p-4 space-y-3 bg-background">
                            <div className="flex items-center justify-between">
                                <span className="font-bold text-lg">{form.data.name || 'Package Name'}</span>
                                {form.data.badge_text && <Badge>{form.data.badge_text}</Badge>}
                            </div>
                            <div className="text-2xl font-bold">
                                {form.data.is_free ? 'Free' : `${form.data.currency} ${monthly.toLocaleString()}/mo`}
                            </div>
                            <div className="text-xs text-muted-foreground">
                                {form.data.features.length} features · {form.data.trial_enabled ? `${form.data.trial_days}-day trial` : 'No trial'}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </PlatformLayout>
    );
}
