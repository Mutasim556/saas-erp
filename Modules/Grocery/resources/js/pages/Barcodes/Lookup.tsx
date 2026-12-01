import { Head } from '@inertiajs/react';
import { RotateCcw, ScanLine } from 'lucide-react';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'Barcode Management', href: '/grocery/barcodes' },
    { title: 'Scanner Lookup', href: '/grocery/barcodes/lookup' },
];

export default function BarcodeLookupPage() {
    const [barcode, setBarcode] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [result, setResult] = useState<{
        barcode: string;
        symbology: string;
        source: string;
        product_name: string;
        product_name_bn: string | null;
        variant_name: string;
        sku: string | null;
        transaction_unit: string | null;
        base_unit: string | null;
        conversion_factor: string;
        pricing_status: string;
    } | null>(null);

    const handleLookup = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!barcode.trim()) return;
        setLoading(true);
        setError(null);

        try {
            const token = document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content ?? '';
            const res = await fetch('/grocery/barcodes/lookup', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-CSRF-TOKEN': token },
                body: JSON.stringify({ barcode }),
            });
            const json = await res.json();
            if (!res.ok || !json.ok) {
                setResult(null);
                setError(json.message || 'Barcode lookup failed.');
            } else {
                setResult(json.result);
            }
        } catch {
            setError('Network error during barcode lookup.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Barcode Scanner Lookup" />

            <div className="mx-auto max-w-3xl space-y-6 p-4 sm:p-6">
                <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600">
                        <ScanLine className="h-5 w-5" />
                    </div>
                    <div>
                        <h1 className="text-xl font-semibold sm:text-2xl">Barcode Scanner Lookup</h1>
                        <p className="text-sm text-muted-foreground">
                            Scan with a USB/Bluetooth keyboard-mode scanner or enter a barcode manually.
                        </p>
                    </div>
                </div>

                <Card>
                    <CardHeader>
                        <CardTitle className="text-base">Scan or Enter Barcode</CardTitle>
                        <CardDescription>Press Enter to resolve the variant, SKU, and transaction unit.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <form onSubmit={handleLookup} className="flex gap-2">
                            <Input
                                autoFocus
                                value={barcode}
                                onChange={(e) => setBarcode(e.target.value)}
                                placeholder="Scan or type barcode..."
                                className="font-mono"
                            />
                            <Button type="submit" disabled={loading}>
                                {loading ? 'Searching...' : 'Find'}
                            </Button>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => {
                                    setBarcode('');
                                    setResult(null);
                                    setError(null);
                                }}
                            >
                                <RotateCcw className="h-4 w-4" />
                            </Button>
                        </form>

                        {error && (
                            <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                                {error}
                            </div>
                        )}

                        {result && (
                            <div className="space-y-3 rounded-xl border bg-muted/20 p-4 text-sm">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <div className="text-base font-semibold">{result.variant_name}</div>
                                        {result.product_name_bn && (
                                            <div className="text-xs text-muted-foreground">{result.product_name_bn}</div>
                                        )}
                                    </div>
                                    <Badge variant="secondary" className="font-mono">{result.sku ?? 'No SKU'}</Badge>
                                </div>
                                <div className="grid gap-2 sm:grid-cols-2">
                                    <div>
                                        <span className="text-muted-foreground">Transaction Unit: </span>
                                        <span className="font-medium">{result.transaction_unit}</span>
                                    </div>
                                    <div>
                                        <span className="text-muted-foreground">Base Conversion: </span>
                                        <span className="font-medium">
                                            1 {result.transaction_unit} = {result.conversion_factor} {result.base_unit}
                                        </span>
                                    </div>
                                    <div>
                                        <span className="text-muted-foreground">Source / Symbology: </span>
                                        <span className="font-medium capitalize">{result.source} ({result.symbology})</span>
                                    </div>
                                    <div>
                                        <span className="text-muted-foreground">Pricing: </span>
                                        <Badge variant="outline">{result.pricing_status}</Badge>
                                    </div>
                                </div>
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
}
