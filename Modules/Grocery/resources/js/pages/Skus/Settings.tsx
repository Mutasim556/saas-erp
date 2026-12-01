import { Head, Link, useForm } from '@inertiajs/react';
import { ArrowLeft, Save, Settings } from 'lucide-react';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem } from '@/types';

interface Props {
    settings: {
        auto_generate: boolean;
        allow_manual_override: boolean;
        template: string;
        prefix: string | null;
        separator: string;
        sequence_padding: number;
        next_sequence: number;
    };
    supportedTokens: string[];
    preview: string;
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'SKU Management', href: '/grocery/skus' },
    { title: 'SKU Settings', href: '/grocery/skus/settings' },
];

const PRESETS = [
    'SKU-{SEQ}',
    '{CATEGORY}-{SEQ}',
    '{CATEGORY}-{BRAND}-{SEQ}',
    '{CATEGORY}-{BRAND}-{VARIANT}-{SEQ}',
    '{PRODUCT_CODE}-{VARIANT_CODE}',
];

export default function SkuSettingsPage({ settings, supportedTokens, preview }: Props) {
    const [livePreview, setLivePreview] = useState(preview);
    const { data, setData, put, processing, errors } = useForm({
        auto_generate: settings.auto_generate,
        allow_manual_override: settings.allow_manual_override,
        template: settings.template,
        prefix: settings.prefix ?? '',
        separator: settings.separator,
        sequence_padding: settings.sequence_padding,
    });

    const handlePreview = async () => {
        const token = document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content ?? '';
        const res = await fetch('/grocery/skus/preview', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-CSRF-TOKEN': token },
            body: JSON.stringify(data),
        });
        const json = await res.json();
        if (json.ok) setLivePreview(json.preview);
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        put('/grocery/skus/settings');
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="SKU Settings" />

            <div className="mx-auto max-w-3xl space-y-6 p-4 sm:p-6">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600">
                            <Settings className="h-5 w-5" />
                        </div>
                        <div>
                            <h1 className="text-xl font-semibold sm:text-2xl">SKU Generation Settings</h1>
                            <p className="text-sm text-muted-foreground">
                                Configure how SKUs are generated for future variants. Existing SKUs are never overwritten.
                            </p>
                        </div>
                    </div>
                    <Button variant="outline" size="sm" asChild>
                        <Link href="/grocery/skus">
                            <ArrowLeft className="mr-1.5 h-4 w-4" />
                            Back
                        </Link>
                    </Button>
                </div>

                <form onSubmit={handleSubmit} className="space-y-6">
                    <Card>
                        <CardHeader>
                            <CardTitle>Template & Format</CardTitle>
                            <CardDescription>
                                Supported tokens: {supportedTokens.map((t) => `{${t}}`).join(', ')}
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="flex flex-wrap gap-1.5">
                                {PRESETS.map((preset) => (
                                    <Button
                                        key={preset}
                                        type="button"
                                        size="sm"
                                        variant={data.template === preset ? 'default' : 'outline'}
                                        className="font-mono text-xs"
                                        onClick={() => setData('template', preset)}
                                    >
                                        {preset}
                                    </Button>
                                ))}
                            </div>

                            <div className="grid gap-4 sm:grid-cols-3">
                                <div className="space-y-2 sm:col-span-2">
                                    <Label>Custom Template *</Label>
                                    <Input
                                        value={data.template}
                                        onChange={(e) => setData('template', e.target.value)}
                                        className="font-mono"
                                        required
                                    />
                                    {errors.template && <p className="text-xs text-destructive">{errors.template}</p>}
                                </div>
                                <div className="space-y-2">
                                    <Label>Sequence Padding</Label>
                                    <Input
                                        type="number"
                                        min={1}
                                        max={12}
                                        value={data.sequence_padding}
                                        onChange={(e) => setData('sequence_padding', Number(e.target.value) || 6)}
                                    />
                                </div>
                            </div>

                            <div className="grid gap-4 sm:grid-cols-2">
                                <div className="space-y-2">
                                    <Label>Prefix (Optional)</Label>
                                    <Input
                                        value={data.prefix}
                                        onChange={(e) => setData('prefix', e.target.value)}
                                        placeholder="e.g. SM"
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label>Separator</Label>
                                    <Input
                                        value={data.separator}
                                        onChange={(e) => setData('separator', e.target.value)}
                                        maxLength={5}
                                    />
                                </div>
                            </div>

                            <div className="flex items-center justify-between rounded-xl border bg-muted/30 p-3">
                                <div>
                                    <div className="text-xs text-muted-foreground">Live Preview</div>
                                    <Badge variant="secondary" className="mt-1 font-mono text-sm">
                                        {livePreview}
                                    </Badge>
                                </div>
                                <Button type="button" variant="outline" size="sm" onClick={handlePreview}>
                                    Refresh Preview
                                </Button>
                            </div>
                        </CardContent>
                    </Card>

                    <div className="flex justify-end">
                        <Button type="submit" disabled={processing}>
                            <Save className="mr-1.5 h-4 w-4" />
                            {processing ? 'Saving...' : 'Save Settings'}
                        </Button>
                    </div>
                </form>
            </div>
        </AppLayout>
    );
}
