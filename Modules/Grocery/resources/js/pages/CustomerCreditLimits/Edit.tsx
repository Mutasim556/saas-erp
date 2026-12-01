import { Head, Link, router, useForm } from '@inertiajs/react';
import { Calculator, CreditCard, History, Save, ShieldAlert } from 'lucide-react';
import { useState } from 'react';
import { ErpSectionCard } from '@/components/erp-ui';
import { PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';

interface Props {
    customer: any;
    policy: any;
    resolved: any;
    validation: any;
    history: any[];
}

export default function CustomerCreditLimitsEdit({ customer, policy, resolved, validation, history }: Props) {
    const [suspendReason, setSuspendReason] = useState('');
    const [saleAmount, setSaleAmount] = useState('5000');
    const [paidAmount, setPaidAmount] = useState('0');
    const [checkResult, setCheckResult] = useState<any>(null);

    const { data, setData, put, processing } = useForm({
        authorization_status: policy?.authorization_status ?? resolved.authorization_status ?? 'approved',
        credit_limit: policy?.credit_limit != null ? String(policy.credit_limit) : '',
        credit_period_days: policy?.credit_period_days != null ? String(policy.credit_period_days) : '15',
        warning_threshold_percent: policy?.warning_threshold_percent != null ? String(policy.warning_threshold_percent) : '80',
        overdue_policy: policy?.overdue_policy ?? 'block',
        grace_period_days: policy?.grace_period_days != null ? String(policy.grace_period_days) : '0',
        reason: '',
        notes: policy?.notes ?? '',
    });

    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Grocery', href: '/grocery' },
        { title: 'Customer Credit Limits', href: '/grocery/customer-credit-limits' },
        { title: customer.customer_code, href: `/grocery/customer-credit-limits/${customer.id}/edit` },
    ];

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        put(`/grocery/customer-credit-limits/${customer.id}`);
    };

    const runCreditCheck = async () => {
        const csrf = document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content ?? '';
        const res = await fetch('/grocery/customer-credit-limits/credit-check', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-CSRF-TOKEN': csrf, Accept: 'application/json' },
            body: JSON.stringify({
                customer_id: customer.id,
                proposed_sale_amount: Number(saleAmount || 0),
                immediate_payment: Number(paidAmount || 0),
            }),
        });
        setCheckResult(await res.json());
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`Credit Policy — ${customer.name}`} />

            <div className="erp-animate-in flex flex-1 flex-col gap-6 p-4 md:p-6">
                <PageHeader
                    title={`Credit Policy: ${customer.name}`}
                    description={`Customer ${customer.customer_code} · Current Exposure: BDT ${Number(validation.current_exposure).toLocaleString()}`}
                    icon={CreditCard}
                    accent="indigo"
                    actions={
                        <Button variant="outline" size="sm" asChild>
                            <Link href="/grocery/customer-credit-limits">Back</Link>
                        </Button>
                    }
                />

                <div className="grid gap-6 lg:grid-cols-12">
                    <form onSubmit={submit} className="space-y-6 lg:col-span-8">
                        <ErpSectionCard title="Individual Credit Policy" description="Approve, adjust limits, and configure overdue rules.">
                            <div className="grid gap-4 sm:grid-cols-2">
                                <div className="space-y-2">
                                    <Label>Authorization Status</Label>
                                    <Select value={data.authorization_status} onValueChange={(v) => setData('authorization_status', v)}>
                                        <SelectTrigger><SelectValue /></SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="approved">Approved</SelectItem>
                                            <SelectItem value="requested">Requested</SelectItem>
                                            <SelectItem value="pending_approval">Pending Approval</SelectItem>
                                            <SelectItem value="rejected">Rejected</SelectItem>
                                            <SelectItem value="suspended">Suspended</SelectItem>
                                            <SelectItem value="revoked">Revoked</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="space-y-2">
                                    <Label>Credit Limit (BDT)</Label>
                                    <Input type="number" min="0" step="0.01" value={data.credit_limit} onChange={(e) => setData('credit_limit', e.target.value)} />
                                </div>
                                <div className="space-y-2">
                                    <Label>Credit Period (Days)</Label>
                                    <Input type="number" min="0" max="365" value={data.credit_period_days} onChange={(e) => setData('credit_period_days', e.target.value)} />
                                </div>
                                <div className="space-y-2">
                                    <Label>Warning Threshold (%)</Label>
                                    <Input type="number" min="1" max="100" value={data.warning_threshold_percent} onChange={(e) => setData('warning_threshold_percent', e.target.value)} />
                                </div>
                                <div className="space-y-2">
                                    <Label>Overdue Restriction</Label>
                                    <Select value={data.overdue_policy} onValueChange={(v) => setData('overdue_policy', v)}>
                                        <SelectTrigger><SelectValue /></SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="block">Block When Overdue</SelectItem>
                                            <SelectItem value="block_after_grace">Block After Grace Period</SelectItem>
                                            <SelectItem value="warn_only">Warn Only</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="space-y-2">
                                    <Label>Grace Period (Days)</Label>
                                    <Input type="number" min="0" max="90" value={data.grace_period_days} onChange={(e) => setData('grace_period_days', e.target.value)} />
                                </div>
                                <div className="space-y-2 sm:col-span-2">
                                    <Label>Reason for Change</Label>
                                    <Input value={data.reason} onChange={(e) => setData('reason', e.target.value)} placeholder="Audit reason..." />
                                </div>
                            </div>
                            <Button type="submit" size="sm" disabled={processing} className="mt-4 bg-indigo-600 text-white hover:bg-indigo-700">
                                <Save className="mr-2 h-4 w-4" /> Save Policy
                            </Button>
                        </ErpSectionCard>

                        <ErpSectionCard title="Read-Only Credit Check Tool" description="Advisory simulation without posting" icon={Calculator}>
                            <div className="grid gap-3 sm:grid-cols-3">
                                <Input type="number" placeholder="Sale Amount" value={saleAmount} onChange={(e) => setSaleAmount(e.target.value)} />
                                <Input type="number" placeholder="Immediate Payment" value={paidAmount} onChange={(e) => setPaidAmount(e.target.value)} />
                                <Button type="button" onClick={runCreditCheck}>Validate Credit</Button>
                            </div>
                            {checkResult && (
                                <div className="mt-4 rounded-lg border bg-muted/30 p-3 text-sm">
                                    <div>
                                        Result: <Badge variant={checkResult.approved ? 'default' : 'destructive'}>{checkResult.approved ? 'APPROVED' : 'REJECTED'}</Badge>
                                        {checkResult.effective_due_date && <span className="ml-2 text-xs">Due: {checkResult.effective_due_date}</span>}
                                    </div>
                                    {checkResult.rejection_reasons?.length > 0 && (
                                        <ul className="mt-2 list-disc pl-5 text-xs text-destructive">
                                            {checkResult.rejection_reasons.map((r: string, i: number) => <li key={i}>{r}</li>)}
                                        </ul>
                                    )}
                                </div>
                            )}
                        </ErpSectionCard>
                    </form>

                    <div className="space-y-6 lg:col-span-4">
                        <ErpSectionCard title="Suspension Control" icon={ShieldAlert}>
                            <div className="space-y-3">
                                <Input placeholder="Suspension reason..." value={suspendReason} onChange={(e) => setSuspendReason(e.target.value)} />
                                <Button
                                    type="button"
                                    variant="destructive"
                                    size="sm"
                                    disabled={!suspendReason.trim()}
                                    onClick={() => router.post(`/grocery/customer-credit-limits/${customer.id}/suspend`, { reason: suspendReason })}
                                >
                                    Suspend Credit
                                </Button>
                            </div>
                        </ErpSectionCard>

                        <ErpSectionCard title="Policy History" icon={History}>
                            <div className="space-y-2 text-xs">
                                {history.map((h) => (
                                    <div key={h.id} className="rounded border p-2">
                                        <div className="font-medium capitalize">{h.action.replace('_', ' ')}</div>
                                        <div className="text-muted-foreground">{h.reason || '—'}</div>
                                    </div>
                                ))}
                            </div>
                        </ErpSectionCard>
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}
