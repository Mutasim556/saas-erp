import { MetricCard, MetricCardGrid } from '@/components/MetricCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useLocalization } from '@/hooks/use-localization';
import AppLayout from '@/layouts/app-layout';
import { Head, router } from '@inertiajs/react';
import axios from 'axios';
import {
    AlertTriangle,
    CheckCircle2,
    Eye,
    FileText,
    Globe,
    History,
    Layers,
    Printer,
    Ruler,
    Save,
    Sliders,
} from 'lucide-react';
import { useState } from 'react';
import { DocumentPrintDialog } from '../../../components/printing/DocumentPrintDialog';

interface Props {
    effectiveSettings: any;
    businessSetting: any;
    shopSettings: any[];
    shops: Array<{ id: number; name: string }>;
    profiles: any[];
    auditLogs: any[];
}

const ACCENT_PRESETS = [
    { name: 'Emerald', hex: '#047857' },
    { name: 'Indigo', hex: '#4338CA' },
    { name: 'Ocean', hex: '#0369A1' },
    { name: 'Violet', hex: '#7C3AED' },
    { name: 'Teal', hex: '#0F766E' },
    { name: 'Slate', hex: '#334155' },
    { name: 'Black', hex: '#111827' },
];

const SYSTEM_TEMPLATES = [
    { id: 'prof-a4', name: 'Professional A4', paper: 'A4', desc: 'A4 · Business Invoice', accent: true },
    { id: 'min-a4', name: 'Minimal A4', paper: 'A4', desc: 'A4 · Clean Layout', accent: false },
    { id: 'std-80', name: 'Standard Thermal', paper: '80mm', desc: '80mm · POS Receipt', accent: false },
    { id: 'cmp-58', name: 'Compact Thermal', paper: '58mm', desc: '58mm · POS Receipt', accent: false },
];

export default function PrintSettingsIndex({
    effectiveSettings,
    businessSetting,
    shopSettings = [],
    shops = [],
    profiles = [],
    auditLogs = [],
}: Props) {
    const { t } = useLocalization();
    const [tab, setTab] = useState<'general' | 'branding' | 'templates' | 'printers' | 'calibration' | 'history'>('general');

    const [form, setForm] = useState<any>({
        shop_id: '',
        business_name_en: businessSetting?.business_name_en ?? effectiveSettings?.business_name_en ?? 'SUMIT MART',
        business_name_bn: businessSetting?.business_name_bn ?? effectiveSettings?.business_name_bn ?? 'সুমিত মার্ট',
        show_logo: businessSetting?.show_logo ?? effectiveSettings?.show_logo ?? true,
        address_en: businessSetting?.address_en ?? effectiveSettings?.address_en ?? '',
        phone: businessSetting?.phone ?? effectiveSettings?.phone ?? '',
        email: businessSetting?.email ?? effectiveSettings?.email ?? '',
        tax_registration_no: businessSetting?.tax_registration_no ?? effectiveSettings?.tax_registration_no ?? '',
        accent_color: businessSetting?.accent_color ?? effectiveSettings?.accent_color ?? '#047857',
        default_paper_size: businessSetting?.default_paper_size ?? effectiveSettings?.paper_size ?? '80mm',
        default_language: businessSetting?.default_language ?? effectiveSettings?.language ?? 'bilingual',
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
    const [expectedMm, setExpectedMm] = useState(50);
    const [measuredMm, setMeasuredMm] = useState(50);

    const handleSave = async (e?: React.FormEvent) => {
        if (e) e.preventDefault();
        setSaving(true);
        setSavedMsg(null);
        try {
            await axios.post('/grocery/settings/printing', form);
            setSavedMsg('Print & invoice settings saved.');
            router.reload({ only: ['effectiveSettings', 'businessSetting', 'auditLogs'] });
        } finally {
            setSaving(false);
        }
    };

    const previewWidthClass =
        form.default_paper_size === 'a4'
            ? 'w-full max-w-[420px]'
            : form.default_paper_size === '58mm'
              ? 'w-[220px]'
              : 'w-[290px]';

    const scalePercent = expectedMm > 0 ? ((measuredMm / expectedMm) * 100).toFixed(2) : '100.00';
    const diffMm = (measuredMm - expectedMm).toFixed(2);

    return (
        <AppLayout
            breadcrumbs={[
                { title: 'Grocery', href: '/grocery' },
                { title: t('printing.title'), href: '/grocery/settings/printing' },
            ]}
        >
            <Head title={t('printing.title')} />
            <div className="mx-auto w-full max-w-[1600px] space-y-6 p-3 sm:p-4 lg:p-6">
                {/* Header */}
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div className="flex items-center gap-3">
                        <div
                            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white shadow-sm"
                            style={{ background: 'linear-gradient(135deg, #4338CA 0%, #6366F1 100%)' }}
                        >
                            <Printer className="h-5 w-5" />
                        </div>
                        <div>
                            <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{t('printing.title')}</h1>
                            <p className="text-xs text-muted-foreground sm:text-sm">{t('printing.subtitle')}</p>
                        </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <Button type="button" variant="outline" size="sm" onClick={() => setTestPrintOpen(true)}>
                            <Eye className="mr-1.5 h-4 w-4" />
                            Print Preview
                        </Button>
                        <Button type="button" variant="outline" size="sm" onClick={() => setTab('calibration')}>
                            <Ruler className="mr-1.5 h-4 w-4" />
                            {t('printing.test_print')}
                        </Button>
                        <Button type="button" size="sm" disabled={saving} onClick={() => handleSave()}>
                            <Save className="mr-1.5 h-4 w-4" />
                            {saving ? 'Saving...' : 'Save Changes'}
                        </Button>
                    </div>
                </div>

                {savedMsg && (
                    <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
                        <CheckCircle2 className="h-4 w-4" />
                        {savedMsg}
                    </div>
                )}

                {/* 6 KPI Cards */}
                <MetricCardGrid columns={3}>
                    <MetricCard title="Default Paper Size" value={String(form.default_paper_size).toUpperCase()} icon={FileText} variant="indigo" subtitle="Effective document paper" />
                    <MetricCard title="Default Language" value={form.default_language === 'bn' ? 'বাংলা' : form.default_language === 'en' ? 'English' : 'Bilingual'} icon={Globe} variant="blue" subtitle="Eligible documents" />
                    <MetricCard title="Available Templates" value={7} icon={Layers} variant="emerald" subtitle="System & custom layouts" />
                    <MetricCard title="Active Printer Profiles" value={profiles.length} icon={Printer} variant="teal" subtitle="Configured profiles" />
                    <MetricCard title="Shop Overrides" value={shopSettings.length} icon={Sliders} variant="amber" subtitle="Custom shop settings" />
                    <MetricCard title="Recent Print Events" value={auditLogs.length} icon={History} variant="violet" subtitle="Recorded audit events" />
                </MetricCardGrid>

                {/* Navigation Tabs */}
                <div className="flex flex-wrap gap-2 border-b pb-2">
                    {[
                        { id: 'general', label: 'General Settings' },
                        { id: 'branding', label: 'Business Branding' },
                        { id: 'templates', label: t('printing.templates') },
                        { id: 'printers', label: t('printing.printer_profiles') },
                        { id: 'calibration', label: 'Test Print & Calibration' },
                        { id: 'history', label: 'Print History' },
                    ].map((item) => (
                        <Button
                            key={item.id}
                            type="button"
                            size="sm"
                            variant={tab === item.id ? 'default' : 'outline'}
                            onClick={() => setTab(item.id as any)}
                        >
                            {item.label}
                        </Button>
                    ))}
                </div>

                {/* General Settings (58% / 42% Split with Sticky Live Preview) */}
                {tab === 'general' && (
                    <form onSubmit={handleSave} className="grid grid-cols-1 gap-5 lg:grid-cols-[1.38fr_1fr]">
                        <div className="space-y-5">
                            <div className="space-y-4 rounded-[14px] border bg-card p-5">
                                <h2 className="text-base font-semibold">Document Preferences</h2>
                                <div className="space-y-1.5">
                                    <label className="text-xs font-medium text-muted-foreground">Configuration Scope</label>
                                    <select
                                        value={form.shop_id}
                                        onChange={(e) => setForm({ ...form, shop_id: e.target.value })}
                                        className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
                                    >
                                        <option value="">Business Default (All Shops Inherit)</option>
                                        {shops.map((s) => (
                                            <option key={s.id} value={s.id}>
                                                Shop Override: {s.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label className="mb-2 block text-xs font-medium text-muted-foreground">{t('printing.paper_size')}</label>
                                    <div className="grid grid-cols-3 gap-3">
                                        {[
                                            { id: 'a4', label: 'A4', sub: '210 × 297mm' },
                                            { id: '80mm', label: '80mm', sub: 'Thermal' },
                                            { id: '58mm', label: '58mm', sub: 'Compact' },
                                        ].map((p) => (
                                            <button
                                                key={p.id}
                                                type="button"
                                                onClick={() => setForm({ ...form, default_paper_size: p.id })}
                                                className={`rounded-xl border p-3 text-center transition ${
                                                    form.default_paper_size === p.id
                                                        ? 'border-primary bg-primary/5 ring-1 ring-primary'
                                                        : 'border-border hover:bg-muted/50'
                                                }`}
                                            >
                                                <div className="text-sm font-semibold">{p.label}</div>
                                                <div className="text-[11px] text-muted-foreground">{p.sub}</div>
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                <div className="space-y-1.5">
                                    <label className="text-xs font-medium text-muted-foreground">Document Language</label>
                                    <div className="flex flex-wrap gap-4 pt-1 text-sm">
                                        {[
                                            { id: 'en', label: 'English' },
                                            { id: 'bn', label: 'বাংলা' },
                                            { id: 'bilingual', label: 'Bilingual' },
                                        ].map((lang) => (
                                            <label key={lang.id} className="flex cursor-pointer items-center gap-2">
                                                <input
                                                    type="radio"
                                                    name="doc_lang"
                                                    checked={form.default_language === lang.id}
                                                    onChange={() => setForm({ ...form, default_language: lang.id })}
                                                />
                                                <span>{lang.label}</span>
                                            </label>
                                        ))}
                                    </div>
                                </div>
                            </div>

                            <div className="space-y-3 rounded-[14px] border bg-card p-5 text-sm">
                                <h2 className="text-base font-semibold">Document Content &amp; Checkout Behavior</h2>
                                {[
                                    ['show_logo', 'Show business logo'],
                                    ['show_product_bangla_name', 'Include Bangla product names'],
                                    ['show_invoice_barcode', 'Show invoice barcode (Code128)'],
                                    ['show_qr_code', 'Show verification QR code'],
                                    ['show_customer_account_summary', 'Show customer settlement snapshot'],
                                    ['show_signatures', 'Show signature areas on A4'],
                                    ['auto_open_print_dialog', 'Auto-open print preview after POS checkout'],
                                ].map(([key, label]) => (
                                    <label key={key} className="flex cursor-pointer items-center justify-between border-b py-2 last:border-b-0">
                                        <span>{label}</span>
                                        <input
                                            type="checkbox"
                                            checked={Boolean(form[key])}
                                            onChange={(e) => setForm({ ...form, [key]: e.target.checked })}
                                            className="h-4 w-4"
                                        />
                                    </label>
                                ))}
                            </div>
                        </div>

                        {/* Sticky Live Document Preview */}
                        <div className="sticky top-4 overflow-hidden rounded-[14px] border bg-card">
                            <div className="flex items-center justify-between border-b px-4 py-3">
                                <div className="text-sm font-semibold">{t('printing.live_preview')}</div>
                                <Badge variant="secondary" className="uppercase">{form.default_paper_size}</Badge>
                            </div>
                            <div className="flex justify-center bg-slate-200 p-6 dark:bg-slate-900">
                                <div className={`${previewWidthClass} rounded-lg bg-white p-5 text-slate-900 shadow-md`}>
                                    <div className="border-b pb-3 text-center" style={{ borderColor: form.accent_color }}>
                                        {form.show_logo && (
                                            <div className="mx-auto mb-1.5 flex h-8 w-8 items-center justify-center rounded-lg text-white" style={{ backgroundColor: form.accent_color }}>
                                                <Printer className="h-4 w-4" />
                                            </div>
                                        )}
                                        <div className="text-sm font-bold">{form.business_name_en || 'SUMIT MART'}</div>
                                        {form.default_language !== 'en' && (
                                            <div className="text-xs text-slate-600">{form.business_name_bn || 'সুমিত মার্ট'}</div>
                                        )}
                                        <div className="mt-1 inline-block rounded px-2 py-0.5 text-[10px] font-semibold uppercase text-white" style={{ backgroundColor: form.accent_color }}>
                                            {form.default_language === 'bn' ? 'বিক্রয় চালান' : form.default_language === 'bilingual' ? 'SALES INVOICE / বিক্রয় চালান' : 'SALES INVOICE'}
                                        </div>
                                        <div className="mt-1 text-[10px] font-medium text-amber-700">SAMPLE — NOT A REAL TRANSACTION</div>
                                    </div>

                                    <div className="mt-3 space-y-1.5 border-b pb-3 text-xs">
                                        <div className="flex justify-between">
                                            <div>
                                                <div className="font-medium">Miniket Rice</div>
                                                {form.show_product_bangla_name && <div className="text-[10px] text-slate-500">মিনিকেট চাল</div>}
                                            </div>
                                            <span className="font-mono">৳ 400.00</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <div>
                                                <div className="font-medium">Soybean Oil</div>
                                                {form.show_product_bangla_name && <div className="text-[10px] text-slate-500">সয়াবিন তেল</div>}
                                            </div>
                                            <span className="font-mono">৳ 380.00</span>
                                        </div>
                                    </div>

                                    <div className="mt-3 flex justify-between text-sm font-bold">
                                        <span>TOTAL</span>
                                        <span className="font-mono">৳ 780.00</span>
                                    </div>

                                    <div className="mt-3 border-t pt-2 text-center text-[10px] text-slate-500">
                                        {form.thank_you_message}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </form>
                )}

                {/* Business Branding */}
                {tab === 'branding' && (
                    <div className="max-w-3xl space-y-4 rounded-[14px] border bg-card p-5">
                        <h2 className="text-base font-semibold">Business Branding &amp; Accent Color</h2>
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <div className="space-y-1">
                                <label className="text-xs font-medium">Business Name (English)</label>
                                <Input value={form.business_name_en} onChange={(e) => setForm({ ...form, business_name_en: e.target.value })} />
                            </div>
                            <div className="space-y-1">
                                <label className="text-xs font-medium">Business Name (Bangla)</label>
                                <Input value={form.business_name_bn} onChange={(e) => setForm({ ...form, business_name_bn: e.target.value })} />
                            </div>
                            <div className="space-y-1">
                                <label className="text-xs font-medium">Address</label>
                                <Input value={form.address_en} onChange={(e) => setForm({ ...form, address_en: e.target.value })} />
                            </div>
                            <div className="space-y-1">
                                <label className="text-xs font-medium">BIN / VAT Registration</label>
                                <Input value={form.tax_registration_no} onChange={(e) => setForm({ ...form, tax_registration_no: e.target.value })} />
                            </div>
                        </div>
                        <div className="space-y-2">
                            <label className="text-xs font-medium">Invoice Accent Color</label>
                            <div className="flex flex-wrap items-center gap-2">
                                {ACCENT_PRESETS.map((c) => (
                                    <button
                                        key={c.hex}
                                        type="button"
                                        onClick={() => setForm({ ...form, accent_color: c.hex })}
                                        className={`h-8 w-8 rounded-full border-2 transition ${form.accent_color === c.hex ? 'scale-110 border-foreground' : 'border-transparent'}`}
                                        style={{ backgroundColor: c.hex }}
                                        title={c.name}
                                    />
                                ))}
                                <Input
                                    value={form.accent_color}
                                    onChange={(e) => setForm({ ...form, accent_color: e.target.value })}
                                    className="w-28 font-mono text-xs"
                                />
                            </div>
                        </div>
                        <div className="space-y-1">
                            <label className="text-xs font-medium">Footer Thank-You Message</label>
                            <Input value={form.thank_you_message} onChange={(e) => setForm({ ...form, thank_you_message: e.target.value })} />
                        </div>
                    </div>
                )}

                {/* Templates */}
                {tab === 'templates' && (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        {SYSTEM_TEMPLATES.map((tpl) => (
                            <div key={tpl.id} className="flex flex-col justify-between rounded-[14px] border bg-card p-5">
                                <div>
                                    <div className="text-base font-semibold">{tpl.name}</div>
                                    <div className="text-xs text-muted-foreground">{tpl.desc}</div>
                                </div>
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    className="mt-4"
                                    onClick={() => {
                                        setForm({ ...form, default_paper_size: tpl.paper.toLowerCase() });
                                        setTab('general');
                                    }}
                                >
                                    Use Layout
                                </Button>
                            </div>
                        ))}
                    </div>
                )}

                {/* Printer Profiles */}
                {tab === 'printers' && (
                    <div className="rounded-[14px] border bg-card p-5">
                        <h2 className="text-base font-semibold">{t('printing.printer_profiles')}</h2>
                        {profiles.length === 0 ? (
                            <p className="py-8 text-center text-sm text-muted-foreground">No printer profiles configured yet.</p>
                        ) : (
                            <div className="mt-3 divide-y">
                                {profiles.map((p: any) => (
                                    <div key={p.id} className="flex items-center justify-between py-3 text-sm">
                                        <div>
                                            <div className="font-medium">{p.name}</div>
                                            <div className="text-xs text-muted-foreground">{p.paper_size} · {p.status}</div>
                                        </div>
                                        <Badge variant="outline">{p.paper_size}</Badge>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {/* Calibration */}
                {tab === 'calibration' && (
                    <div className="space-y-4 rounded-[14px] border bg-card p-5">
                        <h2 className="text-base font-semibold">Printer Calibration</h2>
                        <div className="rounded-xl border border-dashed bg-white p-6 text-center text-slate-900">
                            <div className="text-sm font-bold">PRINTER CALIBRATION TEST — SUMIT MART ERP</div>
                            <div className="mt-2 text-xs text-slate-600">50mm reference ruler — schematic</div>
                            <div className="mx-auto mt-3 h-3 w-[189px] border-x-2 border-b-2 border-slate-800" />
                            <div className="mt-3 text-xs">English Print Test · বাংলা প্রিন্ট পরীক্ষা · 0123456789 · ৳1,250.00</div>
                        </div>
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
                            <div>
                                <label className="text-xs text-muted-foreground">Expected Length (mm)</label>
                                <Input type="number" value={expectedMm} onChange={(e) => setExpectedMm(Number(e.target.value))} />
                            </div>
                            <div>
                                <label className="text-xs text-muted-foreground">Measured Length (mm)</label>
                                <Input type="number" value={measuredMm} onChange={(e) => setMeasuredMm(Number(e.target.value))} />
                            </div>
                            <div className="rounded-lg border p-3">
                                <div className="text-xs text-muted-foreground">Measured Scale</div>
                                <div className="text-lg font-bold">{scalePercent}%</div>
                            </div>
                            <div className="rounded-lg border p-3">
                                <div className="text-xs text-muted-foreground">Size Difference</div>
                                <div className="text-lg font-bold">{diffMm}mm</div>
                            </div>
                        </div>
                        {Number(diffMm) !== 0 && (
                            <div className="flex items-center gap-2 text-xs text-amber-700 dark:text-amber-400">
                                <AlertTriangle className="h-4 w-4" />
                                Scaling requires investigation — verify 100% actual-size printing in your browser/driver.
                            </div>
                        )}
                    </div>
                )}

                {/* Print History */}
                {tab === 'history' && (
                    <div className="rounded-[14px] border bg-card p-5">
                        <h2 className="text-base font-semibold">Print &amp; PDF History</h2>
                        {auditLogs.length === 0 ? (
                            <p className="py-8 text-center text-sm text-muted-foreground">No print events recorded yet.</p>
                        ) : (
                            <div className="mt-3 divide-y">
                                {auditLogs.map((log: any) => (
                                    <div key={log.id} className="flex items-center justify-between py-3 text-xs">
                                        <div>
                                            <div className="font-semibold">{log.event_type ?? log.action}</div>
                                            <div className="text-muted-foreground">{log.document_type} · {log.paper_size}</div>
                                        </div>
                                        <span className="text-muted-foreground">{log.created_at}</span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}
            </div>

            <DocumentPrintDialog open={testPrintOpen} onOpenChange={setTestPrintOpen} documentType="test_print" />
        </AppLayout>
    );
}
