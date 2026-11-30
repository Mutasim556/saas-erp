import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { Head, useForm } from '@inertiajs/react';
import { Building2, CheckCircle2, LoaderCircle } from 'lucide-react';
import { FormEventHandler, useState } from 'react';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Business Onboarding', href: '/onboarding/business' },
];

export default function BusinessOnboardingIndex() {
    const [step, setStep] = useState<1 | 2 | 3>(1);

    const { data, setData, post, processing, errors } = useForm({
        name: '',
        name_bn: '',
        phone: '',
        email: '',
        address: '',
        division: '',
        district: '',
        currency: 'BDT',
        timezone: 'Asia/Dhaka',
        locale: 'en',
    });

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        post(route('business.onboarding.store'));
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Business Onboarding" />

            <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 p-4 md:p-6">
                <div className="space-y-2">
                    <div className="flex items-center gap-2">
                        <Building2 className="size-5 text-[var(--grocery-primary)]" aria-hidden="true" />
                        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Set up your business</h1>
                    </div>
                    <p className="text-sm text-muted-foreground">
                        Step {step} of 3 — Create your business profile to enter the Grocery workspace.
                    </p>
                    <div className="grid grid-cols-3 gap-2 pt-1">
                        {[1, 2, 3].map((s) => (
                            <div
                                key={s}
                                className={`h-1.5 rounded-full transition-colors duration-200 ${
                                    s <= step ? 'bg-[var(--grocery-primary)]' : 'bg-muted'
                                }`}
                            />
                        ))}
                    </div>
                </div>

                <form onSubmit={submit}>
                    <Card>
                        {step === 1 && (
                            <>
                                <CardHeader>
                                    <CardTitle>Business Information</CardTitle>
                                    <CardDescription>Basic details for your business profile.</CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                    <div className="grid gap-2">
                                        <Label htmlFor="name">Business Name *</Label>
                                        <Input
                                            id="name"
                                            required
                                            value={data.name}
                                            onChange={(e) => setData('name', e.target.value)}
                                            placeholder="e.g. Dhaka Fresh Mart"
                                        />
                                        <InputError message={errors.name} />
                                    </div>

                                    <div className="grid gap-2">
                                        <Label htmlFor="name_bn">Bangla Name (optional)</Label>
                                        <Input
                                            id="name_bn"
                                            value={data.name_bn}
                                            onChange={(e) => setData('name_bn', e.target.value)}
                                            placeholder="যেমন: ঢাকা ফ্রেশ মার্ট"
                                        />
                                        <InputError message={errors.name_bn} />
                                    </div>

                                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                        <div className="grid gap-2">
                                            <Label htmlFor="phone">Phone (optional)</Label>
                                            <Input
                                                id="phone"
                                                value={data.phone}
                                                onChange={(e) => setData('phone', e.target.value)}
                                                placeholder="01XXXXXXXXX"
                                            />
                                            <InputError message={errors.phone} />
                                        </div>
                                        <div className="grid gap-2">
                                            <Label htmlFor="email">Email (optional)</Label>
                                            <Input
                                                id="email"
                                                type="email"
                                                value={data.email}
                                                onChange={(e) => setData('email', e.target.value)}
                                                placeholder="contact@business.com"
                                            />
                                            <InputError message={errors.email} />
                                        </div>
                                    </div>

                                    <div className="grid gap-2">
                                        <Label htmlFor="address">Address (optional)</Label>
                                        <Input
                                            id="address"
                                            value={data.address}
                                            onChange={(e) => setData('address', e.target.value)}
                                            placeholder="Street, area"
                                        />
                                        <InputError message={errors.address} />
                                    </div>

                                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                        <div className="grid gap-2">
                                            <Label htmlFor="division">Division (optional)</Label>
                                            <Input
                                                id="division"
                                                value={data.division}
                                                onChange={(e) => setData('division', e.target.value)}
                                                placeholder="Dhaka"
                                            />
                                        </div>
                                        <div className="grid gap-2">
                                            <Label htmlFor="district">District (optional)</Label>
                                            <Input
                                                id="district"
                                                value={data.district}
                                                onChange={(e) => setData('district', e.target.value)}
                                                placeholder="Dhaka"
                                            />
                                        </div>
                                    </div>

                                    <div className="flex justify-end pt-2">
                                        <Button type="button" onClick={() => setStep(2)} disabled={!data.name.trim()}>
                                            Continue
                                        </Button>
                                    </div>
                                </CardContent>
                            </>
                        )}

                        {step === 2 && (
                            <>
                                <CardHeader>
                                    <CardTitle>Business Preferences</CardTitle>
                                    <CardDescription>Regional defaults for Bangladesh operations.</CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                                        <div className="grid gap-2">
                                            <Label htmlFor="currency">Currency</Label>
                                            <Input id="currency" value={data.currency} readOnly />
                                        </div>
                                        <div className="grid gap-2">
                                            <Label htmlFor="timezone">Timezone</Label>
                                            <Input id="timezone" value={data.timezone} readOnly />
                                        </div>
                                        <div className="grid gap-2">
                                            <Label htmlFor="locale">Language</Label>
                                            <select
                                                id="locale"
                                                value={data.locale}
                                                onChange={(e) => setData('locale', e.target.value)}
                                                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs"
                                            >
                                                <option value="en">English</option>
                                                <option value="bn">Bangla (বাংলা)</option>
                                            </select>
                                        </div>
                                    </div>

                                    <div className="rounded-lg border border-border/70 bg-muted/40 p-3 text-xs text-muted-foreground">
                                        Available Industry Workspace: <Badge variant="secondary">Grocery</Badge>
                                    </div>

                                    <div className="flex justify-between pt-2">
                                        <Button type="button" variant="outline" onClick={() => setStep(1)}>
                                            Back
                                        </Button>
                                        <Button type="button" onClick={() => setStep(3)}>
                                            Review
                                        </Button>
                                    </div>
                                </CardContent>
                            </>
                        )}

                        {step === 3 && (
                            <>
                                <CardHeader>
                                    <CardTitle>Review &amp; Confirm</CardTitle>
                                    <CardDescription>Confirm your business details before creating.</CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                    <dl className="grid grid-cols-1 gap-3 rounded-lg border border-border/70 p-4 text-sm sm:grid-cols-2">
                                        <div>
                                            <dt className="text-xs text-muted-foreground">Business Name</dt>
                                            <dd className="font-medium">{data.name}</dd>
                                        </div>
                                        <div>
                                            <dt className="text-xs text-muted-foreground">Currency / Timezone</dt>
                                            <dd className="font-medium">
                                                {data.currency} &middot; {data.timezone}
                                            </dd>
                                        </div>
                                        {data.phone && (
                                            <div>
                                                <dt className="text-xs text-muted-foreground">Phone</dt>
                                                <dd className="font-medium">{data.phone}</dd>
                                            </div>
                                        )}
                                        {data.email && (
                                            <div>
                                                <dt className="text-xs text-muted-foreground">Email</dt>
                                                <dd className="font-medium">{data.email}</dd>
                                            </div>
                                        )}
                                    </dl>

                                    <div className="flex justify-between pt-2">
                                        <Button type="button" variant="outline" onClick={() => setStep(2)}>
                                            Back
                                        </Button>
                                        <Button type="submit" disabled={processing} className="gap-2">
                                            {processing ? (
                                                <LoaderCircle className="size-4 animate-spin" />
                                            ) : (
                                                <CheckCircle2 className="size-4" />
                                            )}
                                            Create Business
                                        </Button>
                                    </div>
                                </CardContent>
                            </>
                        )}
                    </Card>
                </form>
            </div>
        </AppLayout>
    );
}
