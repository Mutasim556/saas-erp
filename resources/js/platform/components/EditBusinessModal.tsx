import { useEffect, useState } from 'react';
import { router } from '@inertiajs/react';
import { Building2, Globe, MapPin, Palette, Save, X } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';

interface Props {
    businessId: number | null;
    open: boolean;
    onOpenChange: (open: boolean) => void;
}

type EditTab = 'profile' | 'contact' | 'regional' | 'branding';

export default function EditBusinessModal({ businessId, open, onOpenChange }: Props) {
    const [tab, setTab] = useState<EditTab>('profile');
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);

    const [name, setName] = useState('');
    const [nameBn, setNameBn] = useState('');
    const [slug, setSlug] = useState('');
    const [status, setStatus] = useState('');
    const [phone, setPhone] = useState('');
    const [email, setEmail] = useState('');
    const [address, setAddress] = useState('');
    const [district, setDistrict] = useState('');
    const [currency, setCurrency] = useState('BDT');
    const [timezone, setTimezone] = useState('Asia/Dhaka');
    const [language, setLanguage] = useState('en');
    const [theme, setTheme] = useState('indigo');

    useEffect(() => {
        if (!open || !businessId) return;
        let cancelled = false;
        setLoading(true);
        fetch(`/admin/businesses/${businessId}`, { headers: { Accept: 'application/json' } })
            .then((r) => (r.ok ? r.json() : null))
            .then((json) => {
                if (!cancelled && json?.business) {
                    const b = json.business;
                    setName(b.name || '');
                    setNameBn(b.name_bn || '');
                    setSlug(b.slug || '');
                    setStatus(b.status || '');
                    setPhone(b.phone || '');
                    setEmail(b.email || '');
                    setAddress(b.address || '');
                    setDistrict(b.district || '');
                    setCurrency(b.currency || 'BDT');
                    setTimezone(b.timezone || 'Asia/Dhaka');
                    setLanguage(b.default_language || 'en');
                    setTheme(b.theme || 'indigo');
                }
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, [open, businessId]);

    const handleSave = () => {
        if (!businessId || !name.trim()) return;
        setSaving(true);
        router.put(
            `/admin/businesses/${businessId}`,
            {
                name: name.trim(),
                name_bn: nameBn.trim() || null,
                phone: phone.trim() || null,
                email: email.trim() || null,
                address: address.trim() || null,
                district: district.trim() || null,
                currency,
                timezone,
                default_language: language,
                theme,
            },
            {
                onSuccess: () => onOpenChange(false),
                onFinish: () => setSaving(false),
            }
        );
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="flex max-h-[90dvh] w-[min(92vw,1100px)] max-w-[1100px] flex-col overflow-hidden rounded-2xl p-0">
                <div
                    className="flex shrink-0 items-center justify-between px-6 py-4 text-white"
                    style={{ background: 'linear-gradient(120deg, #1E1B4B, #3730A3, #6366F1)' }}
                >
                    <div>
                        <DialogTitle className="text-xl font-semibold text-white">
                            Edit Business — {name || 'Loading...'}
                        </DialogTitle>
                        <p className="text-xs text-indigo-100">Update business metadata, contact, regional preferences, and branding</p>
                    </div>

                </div>

                <div className="flex shrink-0 gap-1 border-b bg-muted/30 px-6 py-2">
                    {[
                        { key: 'profile', label: 'Business Profile', icon: Building2 },
                        { key: 'contact', label: 'Contact & Address', icon: MapPin },
                        { key: 'regional', label: 'Regional Preferences', icon: Globe },
                        { key: 'branding', label: 'Branding & Appearance', icon: Palette },
                    ].map((t) => {
                        const Icon = t.icon;
                        return (
                            <button
                                key={t.key}
                                type="button"
                                onClick={() => setTab(t.key as EditTab)}
                                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                                    tab === t.key ? 'bg-indigo-600 text-white' : 'text-muted-foreground hover:bg-muted'
                                }`}
                            >
                                <Icon className="h-3.5 w-3.5" />
                                {t.label}
                            </button>
                        );
                    })}
                </div>

                <div className="min-h-0 flex-1 overflow-y-auto p-6">
                    {loading ? (
                        <div className="py-12 text-center text-sm text-muted-foreground">Loading business data...</div>
                    ) : (
                        <div className="grid gap-6 lg:grid-cols-12">
                            <div className="space-y-4 lg:col-span-8">
                                {tab === 'profile' && (
                                    <div className="grid gap-4 sm:grid-cols-2">
                                        <div className="space-y-1.5">
                                            <Label>Business Name (English) *</Label>
                                            <Input value={name} onChange={(e) => setName(e.target.value)} />
                                        </div>
                                        <div className="space-y-1.5">
                                            <Label>Business Name (Bangla)</Label>
                                            <Input value={nameBn} onChange={(e) => setNameBn(e.target.value)} />
                                        </div>
                                        <div className="space-y-1.5">
                                            <Label>Business Reference (Read-only)</Label>
                                            <Input value={slug} disabled />
                                        </div>
                                        <div className="space-y-1.5">
                                            <Label>Lifecycle Status</Label>
                                            <Input value={status} disabled />
                                        </div>
                                    </div>
                                )}

                                {tab === 'contact' && (
                                    <div className="grid gap-4 sm:grid-cols-2">
                                        <div className="space-y-1.5">
                                            <Label>Phone</Label>
                                            <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
                                        </div>
                                        <div className="space-y-1.5">
                                            <Label>Email</Label>
                                            <Input value={email} onChange={(e) => setEmail(e.target.value)} />
                                        </div>
                                        <div className="space-y-1.5 sm:col-span-2">
                                            <Label>Address</Label>
                                            <Input value={address} onChange={(e) => setAddress(e.target.value)} />
                                        </div>
                                        <div className="space-y-1.5">
                                            <Label>District</Label>
                                            <Input value={district} onChange={(e) => setDistrict(e.target.value)} />
                                        </div>
                                    </div>
                                )}

                                {tab === 'regional' && (
                                    <div className="grid gap-4 sm:grid-cols-2">
                                        <div className="space-y-1.5">
                                            <Label>Currency</Label>
                                            <Input value={currency} onChange={(e) => setCurrency(e.target.value)} />
                                        </div>
                                        <div className="space-y-1.5">
                                            <Label>Timezone</Label>
                                            <Input value={timezone} onChange={(e) => setTimezone(e.target.value)} />
                                        </div>
                                        <div className="space-y-1.5">
                                            <Label>Default Language</Label>
                                            <Input value={language} onChange={(e) => setLanguage(e.target.value)} />
                                        </div>
                                    </div>
                                )}

                                {tab === 'branding' && (
                                    <div className="space-y-3">
                                        <Label>Business Theme</Label>
                                        <div className="flex flex-wrap gap-2">
                                            {['indigo', 'emerald', 'ocean', 'violet', 'teal'].map((t) => (
                                                <button
                                                    key={t}
                                                    type="button"
                                                    onClick={() => setTheme(t)}
                                                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium capitalize ${
                                                        theme === t ? 'border-indigo-600 bg-indigo-50 text-indigo-700' : ''
                                                    }`}
                                                >
                                                    {t}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* 30% Live Summary */}
                            <div className="lg:col-span-4">
                                <div
                                    className="rounded-xl p-5 text-white"
                                    style={{ background: 'linear-gradient(145deg, #121B30, #19243A)' }}
                                >
                                    <div className="flex items-center gap-3">
                                        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/15 font-bold">
                                            {name?.slice(0, 2).toUpperCase() || 'BZ'}
                                        </div>
                                        <div>
                                            <div className="font-semibold">{name || 'Business'}</div>
                                            <div className="text-xs text-slate-300">{slug}</div>
                                        </div>
                                    </div>
                                    <div className="mt-4 space-y-2 border-t border-white/10 pt-4 text-xs">
                                        <div className="flex justify-between">
                                            <span className="text-slate-400">Status</span>
                                            <Badge variant="secondary">{status}</Badge>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="text-slate-400">Currency</span>
                                            <span>{currency}</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="text-slate-400">Theme</span>
                                            <span className="capitalize">{theme}</span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                <div className="flex shrink-0 items-center justify-between border-t px-6 py-4">
                    <Button variant="outline" onClick={() => onOpenChange(false)}>
                        Cancel
                    </Button>
                    <Button disabled={saving || !name.trim()} onClick={handleSave}>
                        <Save className="mr-2 h-4 w-4" />
                        Save Changes
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    );
}
