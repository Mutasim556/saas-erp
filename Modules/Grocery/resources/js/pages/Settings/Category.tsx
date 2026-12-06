import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { Head, Link, router } from '@inertiajs/react';
import { ArrowLeft, RotateCcw, Save } from 'lucide-react';
import { FormEvent, useMemo, useState } from 'react';

interface SettingItem {
    key: string;
    label: string;
    description: string;
    type: 'string' | 'integer' | 'float' | 'boolean';
    default: string | number | boolean;
    value: string | number | boolean;
    business_value: string | number | boolean;
    source: string;
    overridable: boolean;
    options: Record<string, string> | null;
    consumer: string;
    version: number;
}

interface CategoryMeta {
    slug: string;
    label: string;
    description: string;
    accent: string;
}

interface Props {
    category: CategoryMeta;
    categories: CategoryMeta[];
    items: SettingItem[];
    scopeType: string;
    scopeId: number | null;
}

export default function SettingsCategory({ category, categories, items, scopeType, scopeId }: Props) {
    const initialValues = useMemo(() => {
        const map: Record<string, string | number | boolean> = {};
        items.forEach((item) => {
            map[item.key] = item.value;
        });
        return map;
    }, [items]);

    const initialVersions = useMemo(() => {
        const map: Record<string, number> = {};
        items.forEach((item) => {
            map[item.key] = item.version;
        });
        return map;
    }, [items]);

    const [values, setValues] = useState<Record<string, string | number | boolean>>(initialValues);
    const [saving, setSaving] = useState(false);

    const hasChanges = useMemo(() => {
        return items.some((item) => String(values[item.key]) !== String(item.value));
    }, [items, values]);

    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Business Settings', href: '/grocery/settings' },
        { title: category.label, href: `/grocery/settings/${category.slug}` },
    ];

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        setSaving(true);
        router.put(
            `/grocery/settings/${category.slug}`,
            {
                values,
                versions: initialVersions,
                scope_type: scopeType,
                scope_id: scopeId,
            },
            {
                preserveScroll: true,
                onFinish: () => setSaving(false),
            },
        );
    };

    const handleRestoreDefaults = () => {
        router.post(
            `/grocery/settings/${category.slug}/restore-defaults`,
            { scope_type: scopeType, scope_id: scopeId },
            { preserveScroll: true },
        );
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`${category.label} — Business Settings`} />
            <div className="mx-auto w-full max-w-[1600px] space-y-6 p-3 sm:p-4 lg:p-6">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                    <div>
                        <div className="flex items-center gap-2">
                            <Button variant="ghost" size="sm" asChild className="-ml-2">
                                <Link href="/grocery/settings">
                                    <ArrowLeft className="mr-1 h-4 w-4" />
                                    All Settings
                                </Link>
                            </Button>
                        </div>
                        <h1 className="mt-1 text-xl font-semibold tracking-tight sm:text-2xl">{category.label}</h1>
                        <p className="text-xs text-muted-foreground sm:text-sm">{category.description}</p>
                    </div>
                    {hasChanges && (
                        <span className="inline-flex items-center rounded-full bg-amber-500/15 px-3 py-1 text-xs font-medium text-amber-700 dark:text-amber-300">
                            Unsaved changes
                        </span>
                    )}
                </div>

                <div className="grid grid-cols-1 gap-6 lg:grid-cols-[248px_minmax(0,1fr)]">
                    <aside className="space-y-1 rounded-[14px] border bg-card p-3">
                        {categories.map((cat) => {
                            const active = cat.slug === category.slug;
                            return (
                                <Link
                                    key={cat.slug}
                                    href={`/grocery/settings/${cat.slug}`}
                                    className={`flex min-h-[40px] items-center rounded-lg px-3 py-2 text-[13px] font-medium transition ${
                                        active
                                            ? 'border-l-[3px] border-primary bg-primary/10 text-primary'
                                            : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                                    }`}
                                >
                                    {cat.label}
                                </Link>
                            );
                        })}
                    </aside>

                    <form onSubmit={handleSubmit} className="space-y-4">
                        <Card className="rounded-[14px]">
                            <CardHeader>
                                <CardTitle className="text-base">{category.label} Configuration</CardTitle>
                                <CardDescription>
                                    Changes are validated, audited, and immediately applied to consuming modules.
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="divide-y">
                                {items.length === 0 ? (
                                    <div className="py-8 text-center text-sm text-muted-foreground">
                                        This category is managed by its dedicated module settings page.
                                    </div>
                                ) : (
                                    items.map((item) => (
                                        <div
                                            key={item.key}
                                            className="flex flex-col justify-between gap-4 py-4 sm:flex-row sm:items-center"
                                        >
                                            <div className="space-y-1">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <span className="text-sm font-medium">{item.label}</span>
                                                    <span className="rounded bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">
                                                        {item.source}
                                                    </span>
                                                </div>
                                                <p className="text-xs text-muted-foreground">{item.description}</p>
                                                <p className="text-[11px] text-muted-foreground">
                                                    Consumer: <span className="font-medium">{item.consumer}</span>
                                                </p>
                                            </div>

                                            <div className="w-full shrink-0 sm:w-64">
                                                {item.type === 'boolean' ? (
                                                    <div className="flex justify-end">
                                                        <button
                                                            type="button"
                                                            role="switch"
                                                            aria-checked={Boolean(values[item.key])}
                                                            onClick={() =>
                                                                setValues((prev) => ({
                                                                    ...prev,
                                                                    [item.key]: !prev[item.key],
                                                                }))
                                                            }
                                                            className={`relative inline-flex h-[22px] w-[40px] shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                                                                values[item.key] ? 'bg-primary' : 'bg-input'
                                                            }`}
                                                        >
                                                            <span
                                                                className={`pointer-events-none inline-block h-[18px] w-[18px] rounded-full bg-background shadow-sm transition-transform ${
                                                                    values[item.key] ? 'translate-x-[18px]' : 'translate-x-0'
                                                                }`}
                                                            />
                                                        </button>
                                                    </div>
                                                ) : item.options ? (
                                                    <select
                                                        value={String(values[item.key] ?? '')}
                                                        onChange={(e) =>
                                                            setValues((prev) => ({ ...prev, [item.key]: e.target.value }))
                                                        }
                                                        className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
                                                    >
                                                        {Object.entries(item.options).map(([optVal, optLabel]) => (
                                                            <option key={optVal} value={optVal}>
                                                                {optLabel}
                                                            </option>
                                                        ))}
                                                    </select>
                                                ) : (
                                                    <Input
                                                        type={item.type === 'integer' || item.type === 'float' ? 'number' : 'text'}
                                                        step={item.type === 'float' ? '0.01' : undefined}
                                                        value={String(values[item.key] ?? '')}
                                                        onChange={(e) =>
                                                            setValues((prev) => ({ ...prev, [item.key]: e.target.value }))
                                                        }
                                                        className="h-10"
                                                    />
                                                )}
                                            </div>
                                        </div>
                                    ))
                                )}
                            </CardContent>
                        </Card>

                        {items.length > 0 && (
                            <div className="sticky bottom-0 flex flex-wrap items-center justify-between gap-3 rounded-[14px] border bg-card p-4 shadow-sm">
                                <Button type="button" variant="outline" size="sm" onClick={handleRestoreDefaults}>
                                    <RotateCcw className="mr-1.5 h-4 w-4" />
                                    Restore Defaults
                                </Button>
                                <div className="flex items-center gap-2">
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        disabled={!hasChanges}
                                        onClick={() => setValues(initialValues)}
                                    >
                                        Reset Changes
                                    </Button>
                                    <Button type="submit" size="sm" disabled={saving || !hasChanges}>
                                        <Save className="mr-1.5 h-4 w-4" />
                                        {saving ? 'Saving...' : 'Save Changes'}
                                    </Button>
                                </div>
                            </div>
                        )}
                    </form>
                </div>
            </div>
        </AppLayout>
    );
}
