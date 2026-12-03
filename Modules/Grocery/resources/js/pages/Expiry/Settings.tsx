import { Head, Link, useForm } from '@inertiajs/react';
import { ArrowLeft, CalendarClock, Clock, Save, ShieldCheck } from 'lucide-react';
import { ErpSectionCard } from '@/components/erp-ui';
import InputError from '@/components/input-error';
import { PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';

interface Props {
    settings: {
        early_warning_days: number;
        near_expiry_days: number;
        critical_days: number;
        block_expiry_day_sales: boolean;
        min_remaining_shelf_life_days: number;
        default_allocation_strategy: string;
        notifications_enabled: boolean;
        daily_check_time: string;
    };
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Grocery', href: '/grocery' },
    { title: 'Expiry Management', href: '/grocery/expiry' },
    { title: 'Settings', href: '/grocery/expiry/settings' },
];

export default function ExpirySettings({ settings }: Props) {
    const { data, setData, post, processing, errors, isDirty } = useForm({ ...settings });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post('/grocery/expiry/settings');
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Expiry Warning Settings" />
            <form onSubmit={submit} className="erp-animate-in flex flex-1 flex-col gap-5 p-4 pb-0 md:p-6 md:pb-0">
                <PageHeader
                    title="Expiry Warning Settings"
                    description="Configure ordered shelf-life thresholds (Critical < Near Expiry < Early Warning), FEFO allocation, and daily monitoring."
                    icon={CalendarClock}
                    accent="amber"
                    meta={isDirty ? <Badge variant="secondary">Unsaved Changes</Badge> : undefined}
                />

                <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                    <div className="space-y-6 lg:col-span-8">
                        <ErpSectionCard title="1. Warning Thresholds (Days Remaining)" description="Thresholds must follow Critical < Near Expiry < Early Warning." icon={CalendarClock} accent="amber">
                            <div className="grid gap-4 sm:grid-cols-3">
                                <div className="rounded-xl border border-blue-500/30 bg-blue-500/5 p-3.5 space-y-2">
                                    <Label className="text-xs font-semibold text-blue-700 dark:text-blue-300">Early Warning (Days)</Label>
                                    <Input
                                        type="number"
                                        value={data.early_warning_days}
                                        onChange={(e) => setData('early_warning_days', Number(e.target.value))}
                                        className="bg-background"
                                    />
                                    <p className="text-[11px] text-muted-foreground">Items within this window enter Early Warning.</p>
                                    <InputError message={errors.early_warning_days} />
                                </div>

                                <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-3.5 space-y-2">
                                    <Label className="text-xs font-semibold text-amber-700 dark:text-amber-300">Near Expiry (Days)</Label>
                                    <Input
                                        type="number"
                                        value={data.near_expiry_days}
                                        onChange={(e) => setData('near_expiry_days', Number(e.target.value))}
                                        className="bg-background"
                                    />
                                    <p className="text-[11px] text-muted-foreground">Recommended window for clearance pricing.</p>
                                    <InputError message={errors.near_expiry_days} />
                                </div>

                                <div className="rounded-xl border border-orange-500/30 bg-orange-500/5 p-3.5 space-y-2">
                                    <Label className="text-xs font-semibold text-orange-700 dark:text-orange-300">Critical Warning (Days)</Label>
                                    <Input
                                        type="number"
                                        value={data.critical_days}
                                        onChange={(e) => setData('critical_days', Number(e.target.value))}
                                        className="bg-background"
                                    />
                                    <p className="text-[11px] text-muted-foreground">Urgent priority before expiry date.</p>
                                    <InputError message={errors.critical_days} />
                                </div>
                            </div>
                        </ErpSectionCard>

                        <ErpSectionCard title="2. Minimum Shelf Life & Physical Allocation" description="Control sale eligibility and batch selection strategy." icon={ShieldCheck} accent="emerald">
                            <div className="grid gap-4 sm:grid-cols-2">
                                <div className="space-y-1.5">
                                    <Label className="text-xs">Minimum Remaining Shelf Life for Sale (Days)</Label>
                                    <Input
                                        type="number"
                                        min={0}
                                        value={data.min_remaining_shelf_life_days}
                                        onChange={(e) => setData('min_remaining_shelf_life_days', Number(e.target.value))}
                                    />
                                    <p className="text-[11px] text-muted-foreground">
                                        0 days still blocks already expired stock automatically.
                                    </p>
                                    <InputError message={errors.min_remaining_shelf_life_days} />
                                </div>

                                <div className="space-y-1.5">
                                    <Label className="text-xs">Physical Allocation Strategy</Label>
                                    <Select
                                        value={data.default_allocation_strategy}
                                        onValueChange={(v) => setData('default_allocation_strategy', v)}
                                    >
                                        <SelectTrigger><SelectValue /></SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="fefo">FEFO — First Expired, First Out (Earliest Expiry)</SelectItem>
                                            <SelectItem value="fifo">FIFO — First In, First Out</SelectItem>
                                        </SelectContent>
                                    </Select>
                                    <p className="text-[11px] text-muted-foreground">
                                        Physical batch selection is independent of accounting cost valuation.
                                    </p>
                                </div>
                            </div>

                            <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-lg border bg-muted/20 p-3">
                                <Checkbox
                                    checked={data.block_expiry_day_sales}
                                    onCheckedChange={(v) => setData('block_expiry_day_sales', Boolean(v))}
                                    className="mt-0.5"
                                />
                                <div className="text-xs">
                                    <div className="font-semibold">Block Sales on Expiry Day</div>
                                    <div className="text-muted-foreground">Prevent POS and sales invoices from selling stock whose expiry date is today.</div>
                                </div>
                            </label>
                        </ErpSectionCard>

                        <ErpSectionCard title="3. Daily Monitoring Schedule" description="Scheduled evaluation window (Asia/Dhaka)." icon={Clock} accent="indigo">
                            <div className="grid gap-4 sm:grid-cols-2">
                                <div className="space-y-1.5">
                                    <Label className="text-xs">Daily Check Time</Label>
                                    <Input
                                        type="time"
                                        value={data.daily_check_time}
                                        onChange={(e) => setData('daily_check_time', e.target.value)}
                                    />
                                </div>
                                <label className="flex cursor-pointer items-center gap-3 rounded-lg border bg-muted/20 p-3 text-xs">
                                    <Checkbox
                                        checked={data.notifications_enabled}
                                        onCheckedChange={(v) => setData('notifications_enabled', Boolean(v))}
                                    />
                                    <div>
                                        <div className="font-semibold">Enable Expiry Notifications</div>
                                        <div className="text-muted-foreground">Generate business alerts for expiring batches.</div>
                                    </div>
                                </label>
                            </div>
                        </ErpSectionCard>
                    </div>

                    <aside className="lg:col-span-4">
                        <div className="lg:sticky lg:top-6">
                            <ErpSectionCard title="Policy Timeline Preview" description="Classification mapping" icon={CalendarClock} accent="blue">
                                <div className="space-y-2.5 text-xs">
                                    <div className="flex items-center justify-between rounded border border-emerald-500/30 bg-emerald-500/10 p-2">
                                        <span className="font-semibold text-emerald-700 dark:text-emerald-300">Safe</span>
                                        <span className="font-mono">&gt; {data.early_warning_days} days</span>
                                    </div>
                                    <div className="flex items-center justify-between rounded border border-blue-500/30 bg-blue-500/10 p-2">
                                        <span className="font-semibold text-blue-700 dark:text-blue-300">Early Warning</span>
                                        <span className="font-mono">{data.near_expiry_days + 1} – {data.early_warning_days} days</span>
                                    </div>
                                    <div className="flex items-center justify-between rounded border border-amber-500/30 bg-amber-500/10 p-2">
                                        <span className="font-semibold text-amber-700 dark:text-amber-300">Near Expiry</span>
                                        <span className="font-mono">{data.critical_days + 1} – {data.near_expiry_days} days</span>
                                    </div>
                                    <div className="flex items-center justify-between rounded border border-orange-500/30 bg-orange-500/10 p-2">
                                        <span className="font-semibold text-orange-700 dark:text-orange-300">Critical</span>
                                        <span className="font-mono">1 – {data.critical_days} days</span>
                                    </div>
                                    <div className="flex items-center justify-between rounded border border-rose-500/30 bg-rose-500/10 p-2">
                                        <span className="font-semibold text-rose-700 dark:text-rose-300">Expired</span>
                                        <span className="font-mono">&lt; 0 days (Blocked)</span>
                                    </div>
                                </div>
                            </ErpSectionCard>
                        </div>
                    </aside>
                </div>

                <div className="sticky bottom-0 z-30 -mx-4 mt-auto border-t bg-background/95 px-4 py-3 backdrop-blur md:-mx-6 md:px-6">
                    <div className="flex items-center justify-between gap-3">
                        <span className="text-xs text-muted-foreground">Timezone: Asia/Dhaka • Threshold changes apply to monitoring classifications only.</span>
                        <div className="flex items-center gap-2">
                            <Button variant="outline" size="sm" type="button" asChild>
                                <Link href="/grocery/expiry">
                                    <ArrowLeft className="mr-1.5 h-4 w-4" /> Back
                                </Link>
                            </Button>
                            <Button type="submit" size="sm" disabled={processing}>
                                <Save className="mr-1.5 h-4 w-4" /> {processing ? 'Saving...' : 'Save Changes'}
                            </Button>
                        </div>
                    </div>
                </div>
            </form>
        </AppLayout>
    );
}
