import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SearchableSelect } from '@/components/ui/searchable-select';
import PlatformLayout from '@/platform/layouts/PlatformLayout';
import { Head, Link, router, useForm } from '@inertiajs/react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
    ArrowLeft,
    ArrowRight,
    Building2,
    Check,
    CheckCircle2,
    ChevronDown,
    ChevronUp,
    Globe2,
    Loader2,
    MapPin,
    Palette,
    Plus,
    ShieldCheck,
    Sparkles,
    Store,
    Trash2,
    UploadCloud,
    UserCheck,
    UserPlus,
    Warehouse,
} from 'lucide-react';
import { ChangeEvent, DragEvent, useMemo, useRef, useState } from 'react';

interface EligibleOwner {
    id: number;
    name: string;
    email: string;
    businesses_count: number;
}

interface BusinessTypeOption {
    value: string;
    label: string;
}

interface RegistrationResult {
    business_id: number;
    reference: string;
    name: string;
    owner_name: string;
    owner_email: string;
    shop_count: number;
    warehouse_count: number;
    status: string;
    invitation_status: string;
}

interface ShopDraft {
    name: string;
    code: string;
    address: string;
    phone: string;
    status: 'active' | 'inactive';
}

interface WarehouseDraft {
    name: string;
    code: string;
    shop_index: number | null;
    address: string;
    status: 'active' | 'inactive';
}

interface Props {
    admin: { id: number; name: string; email: string; role: string } | null;
    eligibleOwners: EligibleOwner[];
    supportedBusinessTypes: BusinessTypeOption[];
    generatedReference: string;
    canActivate: boolean;
    registrationResult?: RegistrationResult | null;
}

const STEPS = [
    { id: 1, title: 'Business Profile', short: 'Profile', icon: Building2 },
    { id: 2, title: 'Owner Account', short: 'Owner', icon: UserPlus },
    { id: 3, title: 'Shops & Warehouses', short: 'Locations', icon: Store },
    { id: 4, title: 'Regional Configuration', short: 'Regional', icon: Globe2 },
    { id: 5, title: 'Review & Registration', short: 'Review', icon: ShieldCheck },
] as const;

const BUSINESS_THEMES = [
    { key: 'emerald', label: 'Emerald', gradient: 'linear-gradient(135deg, #047857, #10B981)' },
    { key: 'indigo', label: 'Indigo', gradient: 'linear-gradient(135deg, #4338CA, #6366F1)' },
    { key: 'ocean', label: 'Ocean', gradient: 'linear-gradient(135deg, #0369A1, #0EA5E9)' },
    { key: 'violet', label: 'Violet', gradient: 'linear-gradient(135deg, #6D28D9, #8B5CF6)' },
    { key: 'teal', label: 'Teal', gradient: 'linear-gradient(135deg, #0F766E, #14B8A6)' },
    { key: 'rose', label: 'Rose', gradient: 'linear-gradient(135deg, #BE123C, #E11D48)' },
    { key: 'midnight', label: 'Midnight', gradient: 'linear-gradient(135deg, #1E293B, #475569)' },
];

export default function BusinessCreate({
    admin,
    eligibleOwners = [],
    supportedBusinessTypes = [
        { value: 'grocery', label: 'Grocery & Supermarket' },
        { value: 'retail', label: 'General Retail' },
    ],
    generatedReference = 'BIZ-NEW001',
    canActivate = false,
    registrationResult = null,
}: Props) {
    const prefersReducedMotion = useReducedMotion();
    const [step, setStep] = useState<number>(1);
    const [maxVisitedStep, setMaxVisitedStep] = useState<number>(1);
    const [stepError, setStepError] = useState<string | null>(null);
    const [logoPreview, setLogoPreview] = useState<string | null>(null);
    const [dragActive, setDragActive] = useState(false);
    const [mobileSummaryOpen, setMobileSummaryOpen] = useState(false);
    const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
    const fileInputRef = useRef<HTMLInputElement | null>(null);

    const form = useForm({
        logo: null as File | null,
        name: '',
        name_bn: '',
        code: generatedReference,
        business_type: 'grocery',
        phone: '',
        email: '',
        address: '',
        district: 'Dhaka',
        country: 'Bangladesh',
        description: '',
        owner_mode: 'new' as 'new' | 'existing',
        owner_id: '' as string | number,
        owner_name: '',
        owner_email: '',
        owner_phone: '',
        owner_language: 'en' as 'en' | 'bn',
        shops: [
            { name: 'Main Shop', code: 'SHP-001', address: '', phone: '', status: 'active' },
        ] as ShopDraft[],
        warehouses: [
            { name: 'Main Warehouse', code: 'WH-001', shop_index: 0, address: '', status: 'active' },
        ] as WarehouseDraft[],
        currency: 'BDT',
        timezone: 'Asia/Dhaka',
        language: 'en' as 'en' | 'bn',
        date_display: 'date' as 'date' | 'datetime',
        date_format: 'd M Y',
        initial_theme: 'emerald',
        activate_immediately: false as boolean,
        idempotency_key: `reg-${Date.now()}`,
    });

    const selectedOwner = useMemo(
        () => eligibleOwners.find((o) => String(o.id) === String(form.data.owner_id)) ?? null,
        [eligibleOwners, form.data.owner_id],
    );

    const handleLogoFile = (file: File | null) => {
        if (!file) return;
        if (!['image/jpeg', 'image/png', 'image/webp', 'image/jpg'].includes(file.type)) {
            setStepError('Logo must be a PNG, JPG, or WebP image.');
            return;
        }
        if (file.size > 2 * 1024 * 1024) {
            setStepError('Logo file size must not exceed 2 MB.');
            return;
        }
        setStepError(null);
        form.setData('logo', file);
        const reader = new FileReader();
        reader.onload = (e) => setLogoPreview((e.target?.result as string) ?? null);
        reader.readAsDataURL(file);
    };

    const onFileChange = (e: ChangeEvent<HTMLInputElement>) => {
        handleLogoFile(e.target.files?.[0] ?? null);
    };

    const onDrop = (e: DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        setDragActive(false);
        handleLogoFile(e.dataTransfer.files?.[0] ?? null);
    };

    const validateCurrentStep = (): boolean => {
        setStepError(null);
        if (step === 1) {
            if (!form.data.name.trim()) {
                setStepError('Business Name (English) is required.');
                return false;
            }
            if (!form.data.business_type) {
                setStepError('Please select a Business Type.');
                return false;
            }
            if (!form.data.address.trim()) {
                setStepError('Business Address is required.');
                return false;
            }
        }
        if (step === 2) {
            if (form.data.owner_mode === 'new') {
                if (!form.data.owner_name.trim()) {
                    setStepError('Owner Full Name is required.');
                    return false;
                }
                if (!form.data.owner_email.trim() || !form.data.owner_email.includes('@')) {
                    setStepError('A valid Owner Email is required.');
                    return false;
                }
            } else if (!form.data.owner_id) {
                setStepError('Please select an existing owner account.');
                return false;
            }
        }
        if (step === 3) {
            if (form.data.shops.length === 0 || form.data.shops.some((s) => !s.name.trim())) {
                setStepError('At least one shop with a valid name is required.');
                return false;
            }
            if (form.data.warehouses.some((w) => !w.name.trim())) {
                setStepError('Every warehouse row must have a valid name.');
                return false;
            }
        }
        return true;
    };

    const goToStep = (target: number) => {
        if (target < 1 || target > 5) return;
        if (target > step && !validateCurrentStep()) return;
        setStep(target);
        setMaxVisitedStep((prev) => Math.max(prev, target));
        setStepError(null);
    };

    const handleSubmit = () => {
        if (!validateCurrentStep() || form.processing) return;
        form.post('/admin/businesses', {
            forceFormData: true,
            preserveScroll: true,
        });
    };

    const addShop = () => {
        const nextNum = form.data.shops.length + 1;
        form.setData('shops', [
            ...form.data.shops,
            {
                name: `Branch Shop ${nextNum}`,
                code: `SHP-00${nextNum}`,
                address: '',
                phone: '',
                status: 'active',
            },
        ]);
    };

    const removeShop = (index: number) => {
        if (form.data.shops.length <= 1) return;
        form.setData(
            'shops',
            form.data.shops.filter((_, i) => i !== index),
        );
    };

    const addWarehouse = () => {
        const nextNum = form.data.warehouses.length + 1;
        form.setData('warehouses', [
            ...form.data.warehouses,
            {
                name: `Warehouse ${nextNum}`,
                code: `WH-00${nextNum}`,
                shop_index: 0,
                address: '',
                status: 'active',
            },
        ]);
    };

    const removeWarehouse = (index: number) => {
        form.setData(
            'warehouses',
            form.data.warehouses.filter((_, i) => i !== index),
        );
    };

    const initials = (form.data.name.trim() || 'NB')
        .split(' ')
        .slice(0, 2)
        .map((w) => w[0]?.toUpperCase() ?? '')
        .join('');

    if (registrationResult) {
        return (
            <PlatformLayout admin={admin} title="Business Registered">
                <Head title="Business Registered" />
                <div className="mx-auto max-w-3xl p-6">
                    <div className="overflow-hidden rounded-2xl border bg-card shadow-sm">
                        <div
                            className="p-6 text-white"
                            style={{ background: 'var(--platform-gradient, linear-gradient(120deg, #312E81, #4338CA, #6366F1))' }}
                        >
                            <div className="flex items-center gap-3">
                                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/15">
                                    <CheckCircle2 className="h-7 w-7 text-emerald-300" />
                                </div>
                                <div>
                                    <div className="text-xs font-semibold tracking-wider uppercase text-white/80">
                                        Registration Confirmed
                                    </div>
                                    <h1 className="text-2xl font-bold">{registrationResult.name}</h1>
                                </div>
                            </div>
                        </div>
                        <div className="space-y-6 p-6">
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <div className="rounded-xl border bg-muted/30 p-4">
                                    <div className="text-xs text-muted-foreground">Business Reference</div>
                                    <div className="mt-1 font-mono text-sm font-semibold">{registrationResult.reference}</div>
                                </div>
                                <div className="rounded-xl border bg-muted/30 p-4">
                                    <div className="text-xs text-muted-foreground">Lifecycle Status</div>
                                    <div className="mt-1 text-sm font-semibold capitalize">{registrationResult.status}</div>
                                </div>
                                <div className="rounded-xl border bg-muted/30 p-4">
                                    <div className="text-xs text-muted-foreground">Owner</div>
                                    <div className="mt-1 text-sm font-semibold">{registrationResult.owner_name}</div>
                                    <div className="text-xs text-muted-foreground">{registrationResult.owner_email}</div>
                                </div>
                                <div className="rounded-xl border bg-muted/30 p-4">
                                    <div className="text-xs text-muted-foreground">Locations Created</div>
                                    <div className="mt-1 text-sm font-semibold">
                                        {registrationResult.shop_count} Shop(s) · {registrationResult.warehouse_count} Warehouse(s)
                                    </div>
                                    <div className="text-xs text-muted-foreground">{registrationResult.invitation_status}</div>
                                </div>
                            </div>
                            <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
                                <Button variant="outline" asChild>
                                    <Link href="/admin/businesses">Return to All Businesses</Link>
                                </Button>
                                <div className="flex flex-wrap gap-2">
                                    <Button variant="outline" onClick={() => router.visit('/admin/businesses/create')}>
                                        Register Another Business
                                    </Button>
                                    <Button asChild className="text-white" style={{ background: 'var(--platform-gradient)' }}>
                                        <Link href="/admin/businesses">View Business</Link>
                                    </Button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </PlatformLayout>
        );
    }

    return (
        <PlatformLayout admin={admin} title="Register Business">
            <Head title="Register New Business" />

            <div className="mx-auto w-full max-w-[1440px] space-y-5 p-4 sm:p-6">
                {/* Compact Premium Gradient Banner */}
                <div
                    className="relative overflow-hidden rounded-2xl p-6 text-white shadow-sm"
                    style={{
                        background:
                            'var(--platform-gradient, linear-gradient(120deg, #312E81, #4338CA, #6366F1))',
                    }}
                >
                    <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/10 blur-xl" />
                    <div className="pointer-events-none absolute right-16 -bottom-12 h-32 w-32 rounded-full border border-white/15 bg-white/5" />
                    <div className="relative z-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                        <div className="flex items-center gap-4">
                            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/15 backdrop-blur-sm">
                                <Building2 className="h-6 w-6 text-white" />
                            </div>
                            <div>
                                <div className="text-[11px] font-semibold tracking-widest uppercase text-white/80">
                                    BUSINESS ONBOARDING
                                </div>
                                <h1 className="text-2xl font-bold tracking-tight sm:text-[28px]">
                                    Register New Business
                                </h1>
                                <p className="mt-0.5 text-sm text-white/85">
                                    Create and configure an independent business workspace.
                                </p>
                            </div>
                        </div>
                        <div className="w-full sm:w-48">
                            <div className="mb-1.5 flex items-center justify-between text-xs text-white/85">
                                <span>Wizard Progress</span>
                                <span className="font-semibold">Step {step} / 5</span>
                            </div>
                            <div className="h-2 w-full overflow-hidden rounded-full bg-white/20">
                                <div
                                    className="h-full rounded-full bg-white transition-all duration-300"
                                    style={{ width: `${(step / 5) * 100}%` }}
                                />
                            </div>
                        </div>
                    </div>
                </div>

                {/* Five-Step Horizontal Stepper */}
                <div className="rounded-2xl border bg-card p-4 shadow-xs">
                    <div className="grid grid-cols-5 gap-2">
                        {STEPS.map((s) => {
                            const Icon = s.icon;
                            const isCompleted = s.id < step;
                            const isCurrent = s.id === step;
                            const isClickable = s.id <= maxVisitedStep;
                            return (
                                <button
                                    key={s.id}
                                    type="button"
                                    disabled={!isClickable}
                                    onClick={() => isClickable && goToStep(s.id)}
                                    className={`group flex flex-col items-center gap-1.5 rounded-xl px-2 py-2.5 text-center transition-all ${
                                        isCurrent
                                            ? 'text-white shadow-sm'
                                            : isCompleted
                                              ? 'bg-emerald-500/10 text-emerald-600 hover:bg-emerald-500/15 dark:text-emerald-400'
                                              : 'bg-muted/40 text-muted-foreground'
                                    } ${!isClickable ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'}`}
                                    style={
                                        isCurrent
                                            ? {
                                                  background:
                                                      'var(--platform-gradient, linear-gradient(120deg, #312E81, #4338CA, #6366F1))',
                                              }
                                            : undefined
                                    }
                                >
                                    <div className="flex h-7 w-7 items-center justify-center rounded-full bg-white/15 text-xs font-bold">
                                        {isCompleted ? <Check className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
                                    </div>
                                    <span className="hidden text-xs font-semibold md:block">{s.title}</span>
                                    <span className="text-[11px] font-semibold md:hidden">{s.short}</span>
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* Mobile Collapsible Summary */}
                <div className="lg:hidden">
                    <button
                        type="button"
                        onClick={() => setMobileSummaryOpen((v) => !v)}
                        className="flex w-full items-center justify-between rounded-xl border bg-card px-4 py-3 text-sm font-semibold"
                    >
                        <span>Live Registration Summary ({form.data.name || 'New Business'})</span>
                        {mobileSummaryOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                    </button>
                </div>

                {/* Main 68% / 32% Workspace */}
                <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,2.125fr)_minmax(0,1fr)]">
                    {/* Left Form Panel */}
                    <div className="min-w-0 rounded-2xl border bg-card p-5 shadow-xs sm:p-6">
                        {(stepError || Object.keys(form.errors).length > 0) && (
                            <div className="mb-5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs font-medium text-rose-600 dark:text-rose-300">
                                {stepError || Object.values(form.errors)[0]}
                            </div>
                        )}

                        <AnimatePresence mode="wait">
                            <motion.div
                                key={step}
                                initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6 }}
                                transition={{ duration: prefersReducedMotion ? 0 : 0.2 }}
                                className="space-y-6"
                            >
                                {/* STEP 1: BUSINESS PROFILE */}
                                {step === 1 && (
                                    <>
                                        <div>
                                            <h2 className="text-xl font-semibold">Business Profile</h2>
                                            <p className="text-sm text-muted-foreground">
                                                Configure branding, identity, contact details, and primary address.
                                            </p>
                                        </div>

                                        {/* Drag & Drop Logo */}
                                        <div
                                            onDragOver={(e) => {
                                                e.preventDefault();
                                                setDragActive(true);
                                            }}
                                            onDragLeave={() => setDragActive(false)}
                                            onDrop={onDrop}
                                            className={`flex flex-col items-center justify-between gap-4 rounded-xl border-2 border-dashed p-4 transition-colors sm:flex-row ${
                                                dragActive
                                                    ? 'border-indigo-500 bg-indigo-500/10'
                                                    : 'border-border bg-muted/20'
                                            }`}
                                        >
                                            <div className="flex items-center gap-4">
                                                {logoPreview ? (
                                                    <img
                                                        src={logoPreview}
                                                        alt="Business logo preview"
                                                        className="h-14 w-14 rounded-xl object-cover border"
                                                    />
                                                ) : (
                                                    <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                                                        <UploadCloud className="h-6 w-6" />
                                                    </div>
                                                )}
                                                <div>
                                                    <div className="text-sm font-semibold">Business Logo</div>
                                                    <div className="text-xs text-muted-foreground">
                                                        Drag & drop PNG, JPG, or WebP (max 2MB)
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <input
                                                    ref={fileInputRef}
                                                    type="file"
                                                    accept="image/png,image/jpeg,image/webp"
                                                    onChange={onFileChange}
                                                    className="hidden"
                                                />
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    size="sm"
                                                    onClick={() => fileInputRef.current?.click()}
                                                >
                                                    {logoPreview ? 'Replace' : 'Choose File'}
                                                </Button>
                                                {logoPreview && (
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="sm"
                                                        onClick={() => {
                                                            setLogoPreview(null);
                                                            form.setData('logo', null);
                                                        }}
                                                    >
                                                        Remove
                                                    </Button>
                                                )}
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                            <div className="space-y-1.5">
                                                <Label>Business Name (English) *</Label>
                                                <Input
                                                    className="h-[46px] rounded-[9px]"
                                                    value={form.data.name}
                                                    onChange={(e) => form.setData('name', e.target.value)}
                                                    placeholder="e.g. Dhaka Fresh Mart"
                                                />
                                            </div>
                                            <div className="space-y-1.5">
                                                <Label>Business Name (Bangla)</Label>
                                                <Input
                                                    className="h-[46px] rounded-[9px]"
                                                    value={form.data.name_bn}
                                                    onChange={(e) => form.setData('name_bn', e.target.value)}
                                                    placeholder="e.g. ঢাকা ফ্রেশ মার্ট"
                                                />
                                            </div>
                                            <div className="space-y-1.5">
                                                <Label>Business Reference / Code</Label>
                                                <Input
                                                    className="h-[46px] rounded-[9px] font-mono"
                                                    value={form.data.code}
                                                    onChange={(e) => form.setData('code', e.target.value)}
                                                />
                                            </div>
                                            <div className="space-y-1.5">
                                                <Label>Business Type *</Label>
                                                <SearchableSelect
                                                    value={form.data.business_type}
                                                    onValueChange={(val) => form.setData('business_type', val)}
                                                    options={supportedBusinessTypes.map((t) => ({
                                                        value: t.value,
                                                        label: t.label,
                                                    }))}
                                                    placeholder="Select business type"
                                                />
                                            </div>
                                            <div className="space-y-1.5">
                                                <Label>Business Phone</Label>
                                                <Input
                                                    className="h-[46px] rounded-[9px]"
                                                    value={form.data.phone}
                                                    onChange={(e) => form.setData('phone', e.target.value)}
                                                    placeholder="+8801XXXXXXXXX"
                                                />
                                            </div>
                                            <div className="space-y-1.5">
                                                <Label>Business Email</Label>
                                                <Input
                                                    type="email"
                                                    className="h-[46px] rounded-[9px]"
                                                    value={form.data.email}
                                                    onChange={(e) => form.setData('email', e.target.value)}
                                                    placeholder="contact@business.com"
                                                />
                                            </div>
                                            <div className="space-y-1.5">
                                                <Label>District / Region</Label>
                                                <Input
                                                    className="h-[46px] rounded-[9px]"
                                                    value={form.data.district}
                                                    onChange={(e) => form.setData('district', e.target.value)}
                                                />
                                            </div>
                                            <div className="space-y-1.5">
                                                <Label>Country</Label>
                                                <Input
                                                    className="h-[46px] rounded-[9px]"
                                                    value={form.data.country}
                                                    onChange={(e) => form.setData('country', e.target.value)}
                                                />
                                            </div>
                                            <div className="space-y-1.5 sm:col-span-2">
                                                <Label>Business Address *</Label>
                                                <Input
                                                    className="h-[46px] rounded-[9px]"
                                                    value={form.data.address}
                                                    onChange={(e) => form.setData('address', e.target.value)}
                                                    placeholder="Enter complete business address"
                                                />
                                            </div>
                                            <div className="space-y-1.5 sm:col-span-2">
                                                <Label>Description (Optional)</Label>
                                                <Input
                                                    className="h-[46px] rounded-[9px]"
                                                    value={form.data.description}
                                                    onChange={(e) => form.setData('description', e.target.value)}
                                                    placeholder="Short business overview"
                                                />
                                            </div>
                                        </div>
                                    </>
                                )}

                                {/* STEP 2: OWNER ACCOUNT */}
                                {step === 2 && (
                                    <>
                                        <div>
                                            <h2 className="text-xl font-semibold">Business Owner Account</h2>
                                            <p className="text-sm text-muted-foreground">
                                                Provision a new owner account or link an existing authorized user.
                                            </p>
                                        </div>

                                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                            <button
                                                type="button"
                                                onClick={() => form.setData('owner_mode', 'new')}
                                                className={`flex items-start gap-3 rounded-xl border p-4 text-left transition-all ${
                                                    form.data.owner_mode === 'new'
                                                        ? 'border-indigo-500 bg-indigo-500/10 ring-1 ring-indigo-500'
                                                        : 'hover:bg-muted/40'
                                                }`}
                                            >
                                                <UserPlus className="mt-0.5 h-5 w-5 text-indigo-500" />
                                                <div>
                                                    <div className="text-sm font-semibold">Invite New Owner</div>
                                                    <div className="text-xs text-muted-foreground">
                                                        Create a new owner user with secure password setup.
                                                    </div>
                                                </div>
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => form.setData('owner_mode', 'existing')}
                                                className={`flex items-start gap-3 rounded-xl border p-4 text-left transition-all ${
                                                    form.data.owner_mode === 'existing'
                                                        ? 'border-indigo-500 bg-indigo-500/10 ring-1 ring-indigo-500'
                                                        : 'hover:bg-muted/40'
                                                }`}
                                            >
                                                <UserCheck className="mt-0.5 h-5 w-5 text-emerald-500" />
                                                <div>
                                                    <div className="text-sm font-semibold">Assign Existing Owner</div>
                                                    <div className="text-xs text-muted-foreground">
                                                        Link an existing user via business_user ownership.
                                                    </div>
                                                </div>
                                            </button>
                                        </div>

                                        {form.data.owner_mode === 'new' ? (
                                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                                <div className="space-y-1.5">
                                                    <Label>Full Name *</Label>
                                                    <Input
                                                        className="h-[46px] rounded-[9px]"
                                                        value={form.data.owner_name}
                                                        onChange={(e) => form.setData('owner_name', e.target.value)}
                                                        placeholder="Owner full name"
                                                    />
                                                </div>
                                                <div className="space-y-1.5">
                                                    <Label>Email Address *</Label>
                                                    <Input
                                                        type="email"
                                                        className="h-[46px] rounded-[9px]"
                                                        value={form.data.owner_email}
                                                        onChange={(e) => form.setData('owner_email', e.target.value)}
                                                        placeholder="owner@business.com"
                                                    />
                                                </div>
                                                <div className="space-y-1.5">
                                                    <Label>Phone</Label>
                                                    <Input
                                                        className="h-[46px] rounded-[9px]"
                                                        value={form.data.owner_phone}
                                                        onChange={(e) => form.setData('owner_phone', e.target.value)}
                                                        placeholder="+8801XXXXXXXXX"
                                                    />
                                                </div>
                                                <div className="space-y-1.5">
                                                    <Label>Preferred Language</Label>
                                                    <div className="grid grid-cols-2 gap-2">
                                                        {(['en', 'bn'] as const).map((lang) => (
                                                            <button
                                                                key={lang}
                                                                type="button"
                                                                onClick={() => form.setData('owner_language', lang)}
                                                                className={`h-[46px] rounded-[9px] border text-xs font-semibold transition-all ${
                                                                    form.data.owner_language === lang
                                                                        ? 'border-indigo-500 bg-indigo-500/10 text-indigo-600 dark:text-indigo-300'
                                                                        : 'hover:bg-muted/40'
                                                                }`}
                                                            >
                                                                {lang === 'en' ? 'English' : 'বাংলা (Bangla)'}
                                                            </button>
                                                        ))}
                                                    </div>
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="space-y-3">
                                                <Label>Select Existing User *</Label>
                                                <SearchableSelect
                                                    value={String(form.data.owner_id)}
                                                    onValueChange={(val) => form.setData('owner_id', val)}
                                                    options={eligibleOwners.map((u) => ({
                                                        value: String(u.id),
                                                        label: `${u.name} (${u.email}) — ${u.businesses_count} business(es)`,
                                                    }))}
                                                    placeholder="Search existing users..."
                                                />
                                                {selectedOwner && (
                                                    <div className="rounded-xl border bg-muted/30 p-3.5 text-xs">
                                                        <div className="font-semibold">{selectedOwner.name}</div>
                                                        <div className="text-muted-foreground">{selectedOwner.email}</div>
                                                        <div className="mt-1 text-emerald-600 dark:text-emerald-400">
                                                            Eligible · Currently owns {selectedOwner.businesses_count} business(es)
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </>
                                )}

                                {/* STEP 3: SHOPS & WAREHOUSES */}
                                {step === 3 && (
                                    <>
                                        <div>
                                            <h2 className="text-xl font-semibold">Shops & Warehouses</h2>
                                            <p className="text-sm text-muted-foreground">
                                                Configure initial retail shops and storage warehouses.
                                            </p>
                                        </div>

                                        {/* Shops */}
                                        <div className="space-y-3">
                                            <div className="flex items-center justify-between">
                                                <h3 className="flex items-center gap-2 text-base font-semibold">
                                                    <Store className="h-4 w-4 text-emerald-500" />
                                                    Shops ({form.data.shops.length})
                                                </h3>
                                                <Button type="button" variant="outline" size="sm" onClick={addShop}>
                                                    <Plus className="mr-1 h-3.5 w-3.5" />
                                                    Add Shop
                                                </Button>
                                            </div>
                                            {form.data.shops.map((shop, idx) => (
                                                <div key={idx} className="space-y-3 rounded-xl border bg-muted/20 p-4">
                                                    <div className="flex items-center justify-between">
                                                        <span className="text-xs font-semibold uppercase text-muted-foreground">
                                                            Shop #{idx + 1} {idx === 0 && '· Primary'}
                                                        </span>
                                                        {form.data.shops.length > 1 && (
                                                            <Button
                                                                type="button"
                                                                variant="ghost"
                                                                size="sm"
                                                                onClick={() => removeShop(idx)}
                                                                className="h-7 text-rose-500 hover:text-rose-600"
                                                            >
                                                                <Trash2 className="h-3.5 w-3.5" />
                                                            </Button>
                                                        )}
                                                    </div>
                                                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                                        <Input
                                                            className="h-[42px]"
                                                            placeholder="Shop Name *"
                                                            value={shop.name}
                                                            onChange={(e) => {
                                                                const next = [...form.data.shops];
                                                                next[idx] = { ...next[idx], name: e.target.value };
                                                                form.setData('shops', next);
                                                            }}
                                                        />
                                                        <Input
                                                            className="h-[42px] font-mono"
                                                            placeholder="Shop Code"
                                                            value={shop.code}
                                                            onChange={(e) => {
                                                                const next = [...form.data.shops];
                                                                next[idx] = { ...next[idx], code: e.target.value };
                                                                form.setData('shops', next);
                                                            }}
                                                        />
                                                        <Input
                                                            className="h-[42px]"
                                                            placeholder="Address"
                                                            value={shop.address}
                                                            onChange={(e) => {
                                                                const next = [...form.data.shops];
                                                                next[idx] = { ...next[idx], address: e.target.value };
                                                                form.setData('shops', next);
                                                            }}
                                                        />
                                                        <Input
                                                            className="h-[42px]"
                                                            placeholder="Contact Phone"
                                                            value={shop.phone}
                                                            onChange={(e) => {
                                                                const next = [...form.data.shops];
                                                                next[idx] = { ...next[idx], phone: e.target.value };
                                                                form.setData('shops', next);
                                                            }}
                                                        />
                                                    </div>
                                                </div>
                                            ))}
                                        </div>

                                        {/* Warehouses */}
                                        <div className="space-y-3 border-t pt-5">
                                            <div className="flex items-center justify-between">
                                                <h3 className="flex items-center gap-2 text-base font-semibold">
                                                    <Warehouse className="h-4 w-4 text-sky-500" />
                                                    Warehouses ({form.data.warehouses.length})
                                                </h3>
                                                <Button type="button" variant="outline" size="sm" onClick={addWarehouse}>
                                                    <Plus className="mr-1 h-3.5 w-3.5" />
                                                    Add Warehouse
                                                </Button>
                                            </div>
                                            {form.data.warehouses.map((wh, idx) => (
                                                <div key={idx} className="space-y-3 rounded-xl border bg-muted/20 p-4">
                                                    <div className="flex items-center justify-between">
                                                        <span className="text-xs font-semibold uppercase text-muted-foreground">
                                                            Warehouse #{idx + 1}
                                                        </span>
                                                        <Button
                                                            type="button"
                                                            variant="ghost"
                                                            size="sm"
                                                            onClick={() => removeWarehouse(idx)}
                                                            className="h-7 text-rose-500 hover:text-rose-600"
                                                        >
                                                            <Trash2 className="h-3.5 w-3.5" />
                                                        </Button>
                                                    </div>
                                                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                                                        <Input
                                                            className="h-[42px]"
                                                            placeholder="Warehouse Name *"
                                                            value={wh.name}
                                                            onChange={(e) => {
                                                                const next = [...form.data.warehouses];
                                                                next[idx] = { ...next[idx], name: e.target.value };
                                                                form.setData('warehouses', next);
                                                            }}
                                                        />
                                                        <Input
                                                            className="h-[42px] font-mono"
                                                            placeholder="Warehouse Code"
                                                            value={wh.code}
                                                            onChange={(e) => {
                                                                const next = [...form.data.warehouses];
                                                                next[idx] = { ...next[idx], code: e.target.value };
                                                                form.setData('warehouses', next);
                                                            }}
                                                        />
                                                        <SearchableSelect
                                                            value={wh.shop_index !== null ? String(wh.shop_index) : ''}
                                                            onValueChange={(val) => {
                                                                const next = [...form.data.warehouses];
                                                                next[idx] = {
                                                                    ...next[idx],
                                                                    shop_index: val === '' ? null : Number(val),
                                                                };
                                                                form.setData('warehouses', next);
                                                            }}
                                                            options={form.data.shops.map((s, sIdx) => ({
                                                                value: String(sIdx),
                                                                label: s.name || `Shop #${sIdx + 1}`,
                                                            }))}
                                                            placeholder="Assign to shop"
                                                        />
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </>
                                )}

                                {/* STEP 4: REGIONAL CONFIGURATION */}
                                {step === 4 && (
                                    <>
                                        <div>
                                            <h2 className="text-xl font-semibold">Regional & Appearance Configuration</h2>
                                            <p className="text-sm text-muted-foreground">
                                                Set tenant locale defaults and independent initial workspace theme.
                                            </p>
                                        </div>

                                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                            <div className="space-y-1.5">
                                                <Label>Currency</Label>
                                                <Input
                                                    className="h-[46px] rounded-[9px]"
                                                    value={form.data.currency}
                                                    onChange={(e) => form.setData('currency', e.target.value)}
                                                />
                                            </div>
                                            <div className="space-y-1.5">
                                                <Label>Timezone</Label>
                                                <Input
                                                    className="h-[46px] rounded-[9px]"
                                                    value={form.data.timezone}
                                                    onChange={(e) => form.setData('timezone', e.target.value)}
                                                />
                                            </div>
                                            <div className="space-y-1.5">
                                                <Label>Default Language</Label>
                                                <div className="grid grid-cols-2 gap-2">
                                                    {(['en', 'bn'] as const).map((lang) => (
                                                        <button
                                                            key={lang}
                                                            type="button"
                                                            onClick={() => form.setData('language', lang)}
                                                            className={`h-[46px] rounded-[9px] border text-xs font-semibold transition-all ${
                                                                form.data.language === lang
                                                                    ? 'border-indigo-500 bg-indigo-500/10 text-indigo-600 dark:text-indigo-300'
                                                                    : 'hover:bg-muted/40'
                                                            }`}
                                                        >
                                                            {lang === 'en' ? 'English' : 'বাংলা (Bangla)'}
                                                        </button>
                                                    ))}
                                                </div>
                                            </div>
                                            <div className="space-y-1.5">
                                                <Label>Date Display</Label>
                                                <div className="grid grid-cols-2 gap-2">
                                                    {([
                                                        { v: 'date', l: 'Date Only' },
                                                        { v: 'datetime', l: 'Date with Time' },
                                                    ] as const).map((opt) => (
                                                        <button
                                                            key={opt.v}
                                                            type="button"
                                                            onClick={() => form.setData('date_display', opt.v)}
                                                            className={`h-[46px] rounded-[9px] border text-xs font-semibold transition-all ${
                                                                form.data.date_display === opt.v
                                                                    ? 'border-indigo-500 bg-indigo-500/10 text-indigo-600 dark:text-indigo-300'
                                                                    : 'hover:bg-muted/40'
                                                            }`}
                                                        >
                                                            {opt.l}
                                                        </button>
                                                    ))}
                                                </div>
                                            </div>
                                        </div>

                                        <div className="space-y-3 border-t pt-4">
                                            <Label className="flex items-center gap-2">
                                                <Palette className="h-4 w-4 text-indigo-500" />
                                                Initial Business Theme (Independent of Platform Admin)
                                            </Label>
                                            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                                                {BUSINESS_THEMES.map((t) => (
                                                    <button
                                                        key={t.key}
                                                        type="button"
                                                        onClick={() => form.setData('initial_theme', t.key)}
                                                        className={`flex items-center gap-2.5 rounded-xl border p-2.5 text-xs font-semibold transition-all ${
                                                            form.data.initial_theme === t.key
                                                                ? 'border-indigo-500 bg-indigo-500/10 ring-1 ring-indigo-500'
                                                                : 'hover:bg-muted/40'
                                                        }`}
                                                    >
                                                        <span
                                                            className="h-5 w-5 shrink-0 rounded-full"
                                                            style={{ background: t.gradient }}
                                                        />
                                                        <span>{t.label}</span>
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                    </>
                                )}

                                {/* STEP 5: REVIEW & REGISTRATION */}
                                {step === 5 && (
                                    <>
                                        <div>
                                            <h2 className="text-xl font-semibold">Review & Registration</h2>
                                            <p className="text-sm text-muted-foreground">
                                                Verify all details before creating the business workspace.
                                            </p>
                                        </div>

                                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                            {[
                                                {
                                                    title: 'Business Profile',
                                                    step: 1,
                                                    lines: [
                                                        form.data.name || '—',
                                                        `${form.data.code} · ${form.data.business_type}`,
                                                        form.data.address || '—',
                                                    ],
                                                },
                                                {
                                                    title: 'Owner Account',
                                                    step: 2,
                                                    lines:
                                                        form.data.owner_mode === 'new'
                                                            ? ['New Owner', form.data.owner_name, form.data.owner_email]
                                                            : [
                                                                  'Existing Owner',
                                                                  selectedOwner?.name ?? '—',
                                                                  selectedOwner?.email ?? '—',
                                                              ],
                                                },
                                                {
                                                    title: 'Shops & Warehouses',
                                                    step: 3,
                                                    lines: [
                                                        `${form.data.shops.length} Shop(s)`,
                                                        `${form.data.warehouses.length} Warehouse(s)`,
                                                    ],
                                                },
                                                {
                                                    title: 'Regional & Theme',
                                                    step: 4,
                                                    lines: [
                                                        `${form.data.currency} · ${form.data.timezone}`,
                                                        `Language: ${form.data.language.toUpperCase()} · Theme: ${form.data.initial_theme}`,
                                                    ],
                                                },
                                            ].map((sec) => (
                                                <div key={sec.title} className="rounded-xl border bg-muted/20 p-4">
                                                    <div className="mb-2 flex items-center justify-between">
                                                        <span className="text-xs font-semibold uppercase text-muted-foreground">
                                                            {sec.title}
                                                        </span>
                                                        <Button
                                                            type="button"
                                                            variant="ghost"
                                                            size="sm"
                                                            className="h-6 px-2 text-xs"
                                                            onClick={() => goToStep(sec.step)}
                                                        >
                                                            Edit
                                                        </Button>
                                                    </div>
                                                    {sec.lines.map((l, i) => (
                                                        <div key={i} className="truncate text-sm">
                                                            {l}
                                                        </div>
                                                    ))}
                                                </div>
                                            ))}
                                        </div>

                                        {canActivate && (
                                            <label className="flex cursor-pointer items-center justify-between rounded-xl border bg-muted/20 p-4">
                                                <div>
                                                    <div className="text-sm font-semibold">
                                                        Activate business immediately
                                                    </div>
                                                    <div className="text-xs text-muted-foreground">
                                                        Default is Pending Activation. Enable only if onboarding is verified.
                                                    </div>
                                                </div>
                                                <input
                                                    type="checkbox"
                                                    checked={form.data.activate_immediately}
                                                    onChange={(e) =>
                                                        form.setData('activate_immediately', e.target.checked)
                                                    }
                                                    className="h-4 w-4 rounded border-border"
                                                />
                                            </label>
                                        )}
                                    </>
                                )}
                            </motion.div>
                        </AnimatePresence>
                    </div>

                    {/* Right Sticky Live Registration Summary (32%) */}
                    <aside
                        className={`lg:sticky lg:top-4 ${
                            mobileSummaryOpen ? 'block' : 'hidden lg:block'
                        } overflow-hidden rounded-2xl border bg-card shadow-xs`}
                    >
                        <div
                            className="p-5 text-white"
                            style={{
                                background:
                                    'var(--platform-gradient, linear-gradient(120deg, #312E81, #4338CA, #6366F1))',
                            }}
                        >
                            <div className="flex items-center justify-between">
                                <span className="text-sm font-semibold">Live Registration Summary</span>
                                <Sparkles className="h-4 w-4 text-white/80" />
                            </div>
                        </div>

                        <div className="space-y-4 p-5">
                            <div className="flex items-center gap-3">
                                {logoPreview ? (
                                    <img
                                        src={logoPreview}
                                        alt="Logo"
                                        className="h-11 w-11 rounded-xl border object-cover"
                                    />
                                ) : (
                                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-500/15 text-sm font-bold text-indigo-500">
                                        {initials}
                                    </div>
                                )}
                                <div className="min-w-0">
                                    <div className="truncate text-sm font-semibold">
                                        {form.data.name || 'New Business'}
                                    </div>
                                    <div className="truncate text-xs text-muted-foreground capitalize">
                                        {form.data.business_type} · {form.data.country}
                                    </div>
                                </div>
                            </div>

                            {/* Two Compact Gradient Metric Cards */}
                            <div className="grid grid-cols-2 gap-3">
                                <div
                                    className="rounded-xl p-3 text-white"
                                    style={{ background: 'linear-gradient(135deg, #059669, #10b981)' }}
                                >
                                    <div className="text-[11px] font-medium text-white/85">Shops</div>
                                    <div className="mt-0.5 text-2xl font-bold">{form.data.shops.length}</div>
                                </div>
                                <div
                                    className="rounded-xl p-3 text-white"
                                    style={{ background: 'linear-gradient(135deg, #0284c7, #0ea5e9)' }}
                                >
                                    <div className="text-[11px] font-medium text-white/85">Warehouses</div>
                                    <div className="mt-0.5 text-2xl font-bold">{form.data.warehouses.length}</div>
                                </div>
                            </div>

                            {/* Step Progress List */}
                            <div className="space-y-2 border-t pt-3 text-xs">
                                {STEPS.map((s) => {
                                    const state =
                                        s.id < step ? 'Completed' : s.id === step ? 'In progress' : 'Pending';
                                    return (
                                        <div key={s.id} className="flex items-center justify-between">
                                            <span className="flex items-center gap-2">
                                                <span
                                                    className={`h-2 w-2 rounded-full ${
                                                        s.id < step
                                                            ? 'bg-emerald-500'
                                                            : s.id === step
                                                              ? 'bg-indigo-500'
                                                              : 'bg-muted-foreground/40'
                                                    }`}
                                                />
                                                <span className={s.id === step ? 'font-semibold' : 'text-muted-foreground'}>
                                                    {s.title}
                                                </span>
                                            </span>
                                            <span
                                                className={
                                                    s.id < step
                                                        ? 'text-emerald-500'
                                                        : s.id === step
                                                          ? 'text-indigo-500 font-medium'
                                                          : 'text-muted-foreground'
                                                }
                                            >
                                                {state}
                                            </span>
                                        </div>
                                    );
                                })}
                            </div>

                            <div className="space-y-1.5 border-t pt-3 text-xs">
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">Owner</span>
                                    <span className="font-medium truncate max-w-[140px]">
                                        {form.data.owner_mode === 'new'
                                            ? form.data.owner_name || 'Not set'
                                            : selectedOwner?.name || 'Not selected'}
                                    </span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">Lifecycle Status</span>
                                    <span className="font-medium">
                                        {form.data.activate_immediately && canActivate ? 'Active' : 'Pending Activation'}
                                    </span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">Subscription</span>
                                    <span className="font-medium text-muted-foreground">Not configured</span>
                                </div>
                            </div>
                        </div>
                    </aside>
                </div>

                {/* Permanent Sticky Action Footer */}
                <div className="sticky bottom-0 z-20 flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card/95 px-5 py-3.5 shadow-sm backdrop-blur-md">
                    <div className="flex items-center gap-2">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setCancelDialogOpen(true)}
                            className="h-[42px]"
                        >
                            Cancel
                        </Button>
                        {step > 1 && (
                            <Button
                                type="button"
                                variant="ghost"
                                onClick={() => goToStep(step - 1)}
                                className="h-[42px]"
                            >
                                <ArrowLeft className="mr-1.5 h-4 w-4" />
                                Previous
                            </Button>
                        )}
                    </div>

                    <span className="text-xs font-medium text-muted-foreground">Step {step} of 5</span>

                    <div>
                        {step < 5 ? (
                            <Button
                                type="button"
                                onClick={() => goToStep(step + 1)}
                                className="h-[42px] text-white"
                                style={{
                                    background:
                                        'var(--platform-gradient, linear-gradient(120deg, #312E81, #4338CA, #6366F1))',
                                }}
                            >
                                Save & Continue
                                <ArrowRight className="ml-1.5 h-4 w-4" />
                            </Button>
                        ) : (
                            <Button
                                type="button"
                                disabled={form.processing}
                                onClick={handleSubmit}
                                className="h-[42px] text-white"
                                style={{
                                    background:
                                        'var(--platform-gradient, linear-gradient(120deg, #312E81, #4338CA, #6366F1))',
                                }}
                            >
                                {form.processing ? (
                                    <>
                                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                        Registering...
                                    </>
                                ) : form.data.activate_immediately && canActivate ? (
                                    'Register & Activate'
                                ) : (
                                    'Register Business'
                                )}
                            </Button>
                        )}
                    </div>
                </div>
            </div>

            {/* Unsaved Changes Confirmation Dialog */}
            <Dialog open={cancelDialogOpen} onOpenChange={setCancelDialogOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Discard Registration?</DialogTitle>
                        <DialogDescription>
                            Any unsaved business registration details will be lost if you leave this page.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setCancelDialogOpen(false)}>
                            Stay
                        </Button>
                        <Button variant="destructive" asChild>
                            <Link href="/admin/businesses">Leave Workspace</Link>
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </PlatformLayout>
    );
}
