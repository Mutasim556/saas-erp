import { Head, Link, useForm } from '@inertiajs/react';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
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
    const { data, setData, post, processing, errors } = useForm({ ...settings });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post('/grocery/expiry/settings');
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Expiry Settings" />

            <form onSubmit={submit} className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">Expiry Warning Settings</h1>
                        <p className="text-sm text-muted-foreground">
                            Configure warning thresholds (Critical &lt; Near Expiry &lt; Early Warning) and FEFO policies.
                        </p>
                    </div>
                    <div className="flex gap-2">
                        <Button variant="outline" type="button" asChild>
                            <Link href="/grocery/expiry">Back</Link>
                        </Button>
                        <Button type="submit" disabled={processing}>
                            Save Changes
                        </Button>
                    </div>
                </div>

                <Card>
                    <CardHeader>
                        <CardTitle className="text-base">Warning Thresholds & Policies</CardTitle>
                        <CardDescription>Business-level defaults (Asia/Dhaka calendar dates)</CardDescription>
                    </CardHeader>
                    <CardContent className="grid gap-4 sm:grid-cols-3">
                        <div>
                            <Label>Early Warning (Days)</Label>
                            <Input
                                type="number"
                                value={data.early_warning_days}
                                onChange={(e) => setData('early_warning_days', Number(e.target.value))}
                            />
                            {errors.early_warning_days && (
                                <p className="mt-1 text-xs text-destructive">{errors.early_warning_days}</p>
                            )}
                        </div>

                        <div>
                            <Label>Near Expiry (Days)</Label>
                            <Input
                                type="number"
                                value={data.near_expiry_days}
                                onChange={(e) => setData('near_expiry_days', Number(e.target.value))}
                            />
                            {errors.near_expiry_days && (
                                <p className="mt-1 text-xs text-destructive">{errors.near_expiry_days}</p>
                            )}
                        </div>

                        <div>
                            <Label>Critical Warning (Days)</Label>
                            <Input
                                type="number"
                                value={data.critical_days}
                                onChange={(e) => setData('critical_days', Number(e.target.value))}
                            />
                            {errors.critical_days && (
                                <p className="mt-1 text-xs text-destructive">{errors.critical_days}</p>
                            )}
                        </div>

                        <div>
                            <Label>Min Remaining Shelf Life (Days)</Label>
                            <Input
                                type="number"
                                value={data.min_remaining_shelf_life_days}
                                onChange={(e) => setData('min_remaining_shelf_life_days', Number(e.target.value))}
                            />
                        </div>

                        <div>
                            <Label>Default Allocation Strategy</Label>
                            <Select
                                value={data.default_allocation_strategy}
                                onValueChange={(v) => setData('default_allocation_strategy', v)}
                            >
                                <SelectTrigger>
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="fefo">FEFO (First Expired, First Out)</SelectItem>
                                    <SelectItem value="fifo">FIFO (First In, First Out)</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        <div>
                            <Label>Daily Check Time</Label>
                            <Input
                                type="time"
                                value={data.daily_check_time}
                                onChange={(e) => setData('daily_check_time', e.target.value)}
                            />
                        </div>
                    </CardContent>
                </Card>
            </form>
        </AppLayout>
    );
}
