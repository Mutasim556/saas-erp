import { Head, router } from '@inertiajs/react';
import axios from 'axios';
import { CheckCircle2, History, Layers, Printer, Save, Sliders, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { MetricCard, MetricCardGrid } from '@/components/MetricCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import AppLayout from '@/layouts/app-layout';
import { DocumentPrintDialog } from '../../../components/printing/DocumentPrintDialog';

interface Props {
    effectiveSettings: any;
    businessSetting: any;
    shopSettings: any[];
    shops: Array<{ id: number; name: string }>;
    profiles: any[];
    auditLogs: any[];
}

export default function PrintSettingsIndex({ effectiveSettings, businessSetting, shops, profiles, auditLogs }: Props) {
    const [form, setForm] = useState<any>({
        shop_id: '',
        business_name_en: businessSetting?.business_name_en ?? effectiveSettings.business_name_en ?? '',
        business_name_bn: businessSetting?.business_name_bn ?? effectiveSettings.business_name_bn ?? '',
        show_logo: businessSetting?.show_logo ?? effectiveSettings.show_logo ?? true,
        address_en: businessSetting?.address_en ?? effectiveSettings.address_en ?? '',
        phone: businessSetting?.phone ?? effectiveSettings.phone ?? '',
        email: businessSetting?.email ?? effectiveSettings.email ?? '',
        tax_registration_no: businessSetting?.tax_registration_no ?? effectiveSettings.tax_registration_no ?? '',
        accent_color: businessSetting?.accent_color ?? effectiveSettings.accent_color ?? '#4f46e5',
        default_paper_size: businessSetting?.default_paper_size ?? effectiveSettings.paper_size ?? '80mm',
        default_language: businessSetting?.default_language ?? effectiveSettings.language ?? 'bilingual',
        numeral_style: businessSetting?.numeral_style ?? 'en',
        default_copy_mode: businessSetting?.default_copy_mode ?? 'customer',
        default_copy_count: businessSetting?.default_copy_count ?? 1,
        auto_open_print_dialog: businessSetting?.auto_open_print_dialog ?? false,
        thermal_80_width_mm: businessSetting?.thermal_80_width_mm ?? 72,
        thermal_80_margin_mm: businessSetting?.thermal_80_margin_mm ?? 3,
        thermal_58_width_mm: businessSetting?.thermal_58_width_mm ?? 48,
        thermal_58_margin_mm: businessSetting?.thermal_58_margin_mm ?? 2,
        show_product_bangla_name: businessSetting?.show_product_bangla_name ?? true,
        show_sku: businessSetting?.show_sku ?? true,
        show_discount_detail: businessSetting?.show_discount_detail ?? true,
        show_customer_account_summary: businessSetting?.show_customer_account_summary ?? true,
        show_signatures: businessSetting?.show_signatures ?? true,
        show_invoice_barcode: businessSetting?.show_invoice_barcode ?? true,
        show_qr_code: businessSetting?.show_qr_code ?? false,
        thank_you_message: businessSetting?.thank_you_message ?? 'Thank you for shopping with us!',
        thank_you_message_bn: businessSetting?.thank_you_message_bn ?? 'আমাদের সাথে কেনাকাটার জন্য ধন্যবাদ!',
    });

    const [saving, setSaving] = useState(false);
    const [savedMsg, setSavedMsg] = useState<string | null>(null);
    const [testPrintOpen, setTestPrintOpen] = useState(false);

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        setSavedMsg(null);
        try {
            await axios.post('/grocery/settings/printing', {
                ...form,
                shop_id: form.shop_id ? Number(form.shop_id) : null,
            });
            setSavedMsg('Print & invoice settings saved.');
            router.reload({ only: ['effectiveSettings', 'businessSetting', 'shopSettings'] });
        } finally {
            setSaving(false);
        }
    };

    return (
        <AppLayout
            breadcrumbs={[
                { title: 'Grocery ERP', href: '/grocery' },
                { title: 'Print & Invoice Settings', href: '/grocery/settings/printing' },
            ]}
        >
            <Head title="Print & Invoice Settings" />

            <div className="space-y-4 p-4 md:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h1 className="text-xl font-bold tracking-tight">Print & Invoice Settings</h1>
                        <p className="text-xs text-muted-foreground">
                            Configure A4, 80mm & 58mm templates, Bangla & bilingual formatting, business branding, and printer calibration.
                        </p>
                    </div>
                    <div className="flex items-center gap-2">
                        <Button type="button" variant="outline" size="sm" onClick={() => setTestPrintOpen(true)}>
                            <Printer className="mr-1.5 h-3.5 w-3.5 text-indigo-600" />
                            Test Print / Calibration
                        </Button>
                    </div>
                </div>

                <MetricCardGrid className="grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
                    <MetricCard label="Default Paper" value={String(effectiveSettings.paper_size).toUpperCase()} icon={Printer} variant="indigo" />
                    <MetricCard label="Default Language" value={String(effectiveSettings.language).toUpperCase()} icon={Sparkles} variant="blue" />
                    <MetricCard label="Printer Profiles" value={String(profiles.length)} icon={Sliders} variant="emerald" />
                    <MetricCard label="Recent Print Events" value={String(auditLogs.length)} icon={History} variant="violet" />
                </MetricCardGrid>

                {savedMsg && (
                    <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
                        <CheckCircle2 className="h-4 w-4" />
                        {savedMsg}
                    </div>
                )}

                <form onSubmit={handleSave} className="space-y-4 rounded-xl border bg-card p-4 text-xs">
                    <div className="grid gap-3 sm:grid-cols-3">
                        <div>
                            <label className="mb-1 block font-medium">Scope (Business Default or Shop)</label>
                            <select
                                value={form.shop_id}
                                onChange={(e) => setForm({ ...form, shop_id: e.target.value })}
                                className="h-9 w-full rounded-md border bg-background px-2.5 text-xs"
                            >
                                <option value="">Business Default</option>
                                {shops.map((s) => (
                                    <option key={s.id} value={String(s.id)}>{s.name}</option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label className="mb-1 block font-medium">Default Paper Size</label>
                            <select
                                value={form.default_paper_size}
                                onChange={(e) => setForm({ ...form, default_paper_size: e.target.value })}
                                className="h-9 w-full rounded-md border bg-background px-2.5 text-xs"
                            >
                                <option value="a4">A4 (210 × 297mm)</option>
                                <option value="80mm">80mm Thermal</option>
                                <option value="58mm">58mm Thermal</option>
                            </select>
                        </div>
                        <div>
                            <label className="mb-1 block font-medium">Default Language</label>
                            <select
                                value={form.default_language}
                                onChange={(e) => setForm({ ...form, default_language: e.target.value })}
                                className="h-9 w-full rounded-md border bg-background px-2.5 text-xs"
                            >
                                <option value="en">English</option>
                                <option value="bn">Bangla (বাংলা)</option>
                                <option value="bilingual">Bilingual (EN + বাংলা)</option>
                            </select>
                        </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        <div>
                            <label className="mb-1 block font-medium">Business Name (EN)</label>
                            <Input value={form.business_name_en} onChange={(e) => setForm({ ...form, business_name_en: e.target.value })} className="h-9 text-xs" />
                        </div>
                        <div>
                            <label className="mb-1 block font-medium">Business Name (বাংলা)</label>
                            <Input value={form.business_name_bn} onChange={(e) => setForm({ ...form, business_name_bn: e.target.value })} className="h-9 text-xs" />
                        </div>
                        <div>
                            <label className="mb-1 block font-medium">BIN / VAT Registration No.</label>
                            <Input value={form.tax_registration_no} onChange={(e) => setForm({ ...form, tax_registration_no: e.target.value })} className="h-9 text-xs" />
                        </div>
                        <div>
                            <label className="mb-1 block font-medium">80mm Printable Width (mm)</label>
                            <Input type="number" step="0.5" value={form.thermal_80_width_mm} onChange={(e) => setForm({ ...form, thermal_80_width_mm: Number(e.target.value) })} className="h-9 text-xs" />
                        </div>
                        <div>
                            <label className="mb-1 block font-medium">58mm Printable Width (mm)</label>
                            <Input type="number" step="0.5" value={form.thermal_58_width_mm} onChange={(e) => setForm({ ...form, thermal_58_width_mm: Number(e.target.value) })} className="h-9 text-xs" />
                        </div>
                        <div>
                            <label className="mb-1 block font-medium">Accent Color</label>
                            <Input type="color" value={form.accent_color} onChange={(e) => setForm({ ...form, accent_color: e.target.value })} className="h-9 w-24 p-1" />
                        </div>
                    </div>

                    <div className="flex flex-wrap gap-4 border-t pt-3">
                        {[
                            ['show_invoice_barcode', 'Show Invoice Barcode (Code 128)'],
                            ['show_qr_code', 'Show QR Code'],
                            ['show_product_bangla_name', 'Show Product Bangla Name'],
                            ['show_customer_account_summary', 'Show Customer Settlement Snapshot'],
                            ['show_signatures', 'Show Signature Areas (A4)'],
                            ['auto_open_print_dialog', 'Auto-open Print Preview on Checkout'],
                        ].map(([key, label]) => (
                            <label key={key} className="flex items-center gap-2 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={Boolean(form[key])}
                                    onChange={(e) => setForm({ ...form, [key]: e.target.checked })}
                                />
                                <span>{label}</span>
                            </label>
                        ))}
                    </div>

                    <div className="flex justify-end border-t pt-3">
                        <Button type="submit" size="sm" disabled={saving} className="bg-indigo-600 text-white hover:bg-indigo-700">
                            <Save className="mr-1.5 h-3.5 w-3.5" />
                            {saving ? 'Saving...' : 'Save Print Settings'}
                        </Button>
                    </div>
                </form>

                <div className="rounded-xl border bg-card p-4 text-xs">
                    <div className="mb-2 flex items-center gap-1.5 font-semibold text-sm">
                        <Layers className="h-4 w-4 text-indigo-600" />
                        Recent Print & PDF Audit History
                    </div>
                    {auditLogs.length === 0 ? (
                        <div className="text-muted-foreground">No print or PDF events recorded yet.</div>
                    ) : (
                        <div className="space-y-1.5">
                            {auditLogs.map((log: any) => (
                                <div key={log.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2">
                                    <div className="flex items-center gap-2">
                                        <Badge variant="outline" className="capitalize">{String(log.event_type).replace(/_/g, ' ')}</Badge>
                                        <span className="font-mono font-semibold">{log.document_reference}</span>
                                        <span className="text-muted-foreground uppercase">{log.paper_size} · {log.language}</span>
                                    </div>
                                    <span className="text-muted-foreground">
                                        {log.user?.name ?? 'System'} · {String(log.created_at).slice(0, 19).replace('T', ' ')}
                                    </span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            <DocumentPrintDialog
                open={testPrintOpen}
                onOpenChange={setTestPrintOpen}
                documentType="test_print"
                initialPaperSize={form.default_paper_size}
                initialLanguage={form.default_language}
            />
        </AppLayout>
    );
}
