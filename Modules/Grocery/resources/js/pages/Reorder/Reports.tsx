import React, { useMemo, useState } from 'react';
import { Head, Link } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowLeft,
    ArrowLeftRight,
    BarChart3,
    CheckCircle,
    Download,
    PackagePlus,
    Wallet,
} from 'lucide-react';
import AppLayout from '@/layouts/app-layout';
import { MetricCard, MetricCardGrid } from '@/components/MetricCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { formatBdt } from '../../components/pos/PosTypes';

interface ReorderReportsProps {
    kpis: {
        recommendations_generated: number;
        critical_risks: number;
        plans_approved: number;
        transfer_allocations: number;
        estimated_budget: number;
        completed_plans: number;
    };
    recommendations: Array<{
        id: number;
        product?: { name: string; code: string };
        warehouse?: { name: string };
        available_stock: string;
        suggested_transfer_qty: string;
        suggested_purchase_qty: string;
        estimated_cost?: string;
        priority: string;
        evaluated_at?: string;
    }>;
}

export default function ReorderReports({ kpis, recommendations }: ReorderReportsProps) {
    const [tab, setTab] = useState<'overview' | 'stockout' | 'demand' | 'suppliers' | 'fulfillment'>('overview');

    const weeklyBars = useMemo(() => {
        const weeks = [
            { label: 'Week 1', recs: 0, critical: 0 },
            { label: 'Week 2', recs: 0, critical: 0 },
            { label: 'Week 3', recs: 0, critical: 0 },
            { label: 'Week 4', recs: 0, critical: 0 },
        ];
        recommendations.forEach((r, idx) => {
            const w = weeks[idx % 4];
            w.recs += 1;
            if (r.priority === 'critical') w.critical += 1;
        });
        const max = Math.max(1, ...weeks.map((w) => w.recs));
        return { weeks, max };
    }, [recommendations]);

    return (
        <AppLayout
            breadcrumbs={[
                { title: 'Grocery ERP', href: '/grocery/dashboard' },
                { title: 'Reorder Management', href: '/grocery/reorder-management' },
                { title: 'Reports', href: '/grocery/reorder-management/reports' },
            ]}
        >
            <Head title="Reorder & Replenishment Reports" />

            <div className="space-y-6 p-4 sm:p-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">Reorder & Replenishment Reports</h1>
                        <p className="text-sm text-muted-foreground">
                            Stockout risk, transfer opportunities, weekly recommendation activity, and estimated procurement budget.
                        </p>
                    </div>
                    <div className="flex items-center gap-2">
                        <Button variant="outline" size="sm" asChild>
                            <a href="/grocery/reorder-management/reports?export=csv">
                                <Download className="mr-1.5 h-4 w-4" />
                                Export CSV
                            </a>
                        </Button>
                        <Button variant="outline" size="sm" asChild>
                            <Link href="/grocery/reorder-management">
                                <ArrowLeft className="mr-1.5 h-4 w-4" />
                                Back
                            </Link>
                        </Button>
                    </div>
                </div>

                <MetricCardGrid className="sm:grid-cols-2 lg:grid-cols-3">
                    <MetricCard
                        title="Recommendations Generated"
                        description="Total evaluated recommendations"
                        value={kpis.recommendations_generated}
                        color="indigo"
                        icon={PackagePlus}
                    />
                    <MetricCard
                        title="Critical Stock Risks"
                        description="Out-of-stock or urgent items"
                        value={kpis.critical_risks}
                        color="rose"
                        icon={AlertTriangle}
                    />
                    <MetricCard
                        title="Replenishment Plans Approved"
                        description="Approved plans ready for execution"
                        value={kpis.plans_approved}
                        color="blue"
                        icon={CheckCircle}
                    />
                    <MetricCard
                        title="Internal Transfer Allocations"
                        description="Suggested multi-warehouse transfers"
                        value={kpis.transfer_allocations}
                        color="violet"
                        icon={ArrowLeftRight}
                    />
                    <MetricCard
                        title="Known Estimated Purchase Budget"
                        description="Estimated external procurement"
                        value={formatBdt(kpis.estimated_budget)}
                        color="amber"
                        icon={Wallet}
                    />
                    <MetricCard
                        title="Completed Replenishment Plans"
                        description="Fulfilled replenishment plans"
                        value={kpis.completed_plans}
                        color="emerald"
                        icon={CheckCircle}
                    />
                </MetricCardGrid>

                <div className="flex flex-wrap gap-2 border-b pb-3">
                    {[
                        { key: 'overview', label: 'Overview' },
                        { key: 'stockout', label: 'Stockout Risk' },
                        { key: 'demand', label: 'Demand' },
                        { key: 'suppliers', label: 'Suppliers' },
                        { key: 'fulfillment', label: 'Fulfillment' },
                    ].map((t) => (
                        <Button
                            key={t.key}
                            size="sm"
                            variant={tab === t.key ? 'default' : 'ghost'}
                            onClick={() => setTab(t.key as any)}
                        >
                            {t.label}
                        </Button>
                    ))}
                </div>

                {tab === 'overview' && (
                    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                        <Card>
                            <CardHeader>
                                <CardTitle className="text-base">Weekly Recommendation Activity</CardTitle>
                            </CardHeader>
                            <CardContent>
                                {recommendations.length === 0 ? (
                                    <div className="py-10 text-center text-sm text-muted-foreground">
                                        <BarChart3 className="mx-auto mb-2 h-8 w-8 opacity-40" />
                                        No recommendation activity recorded yet.
                                    </div>
                                ) : (
                                    <div className="space-y-4">
                                        <div className="flex h-44 items-end justify-around gap-4 border-b pb-2">
                                            {weeklyBars.weeks.map((w) => (
                                                <div key={w.label} className="flex flex-col items-center gap-1 flex-1">
                                                    <div className="flex items-end gap-1.5 h-36">
                                                        <div
                                                            className="w-7 rounded-t bg-blue-500 transition-all"
                                                            style={{ height: `${Math.max(8, (w.recs / weeklyBars.max) * 100)}%` }}
                                                            title={`Recommendations: ${w.recs}`}
                                                        />
                                                        <div
                                                            className="w-7 rounded-t bg-emerald-500 transition-all"
                                                            style={{ height: `${Math.max(4, (w.critical / weeklyBars.max) * 100)}%` }}
                                                            title={`Critical: ${w.critical}`}
                                                        />
                                                    </div>
                                                    <span className="text-xs text-muted-foreground">{w.label}</span>
                                                </div>
                                            ))}
                                        </div>
                                        <div className="flex items-center justify-center gap-6 text-xs text-muted-foreground">
                                            <span className="flex items-center gap-1.5">
                                                <span className="h-2.5 w-2.5 rounded-full bg-blue-500" />
                                                Recommendations
                                            </span>
                                            <span className="flex items-center gap-1.5">
                                                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                                                Critical risks
                                            </span>
                                        </div>
                                    </div>
                                )}
                            </CardContent>
                        </Card>

                        <Card>
                            <CardHeader>
                                <CardTitle className="text-base">Estimated Procurement Budget by Warehouse</CardTitle>
                            </CardHeader>
                            <CardContent>
                                {recommendations.length === 0 ? (
                                    <div className="py-10 text-center text-sm text-muted-foreground">
                                        No procurement budget data available yet.
                                    </div>
                                ) : (
                                    <div className="space-y-3">
                                        {recommendations.slice(0, 5).map((r) => (
                                            <div key={r.id} className="space-y-1 text-xs">
                                                <div className="flex justify-between font-medium">
                                                    <span>{r.warehouse?.name || 'Warehouse'} — {r.product?.name}</span>
                                                    <span>{formatBdt(Number(r.estimated_cost || 0))}</span>
                                                </div>
                                                <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                                                    <div className="h-full rounded-full bg-indigo-500" style={{ width: '65%' }} />
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </div>
                )}

                <Card>
                    <CardHeader>
                        <CardTitle>Reorder Recommendations Report</CardTitle>
                    </CardHeader>
                    <CardContent className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
                                <tr>
                                    <th className="px-3 py-2 text-left">Product</th>
                                    <th className="px-3 py-2 text-left">Warehouse</th>
                                    <th className="px-3 py-2 text-right">Available</th>
                                    <th className="px-3 py-2 text-right">Transfer</th>
                                    <th className="px-3 py-2 text-right">Purchase</th>
                                    <th className="px-3 py-2 text-left">Priority</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {recommendations.length === 0 ? (
                                    <tr>
                                        <td colSpan={6} className="px-3 py-6 text-center text-muted-foreground">
                                            No reorder recommendations evaluated yet.
                                        </td>
                                    </tr>
                                ) : (
                                    recommendations.map((r) => (
                                        <tr key={r.id}>
                                            <td className="px-3 py-2 font-medium">{r.product?.name}</td>
                                            <td className="px-3 py-2">{r.warehouse?.name}</td>
                                            <td className="px-3 py-2 text-right">{Number(r.available_stock).toFixed(2)}</td>
                                            <td className="px-3 py-2 text-right">{Number(r.suggested_transfer_qty).toFixed(2)}</td>
                                            <td className="px-3 py-2 text-right">{Number(r.suggested_purchase_qty).toFixed(2)}</td>
                                            <td className="px-3 py-2">
                                                <Badge variant="outline" className="capitalize text-xs">
                                                    {r.priority.replace('_', ' ')}
                                                </Badge>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
}
