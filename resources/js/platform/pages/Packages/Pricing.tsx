import { Badge } from '@/components/ui/badge';
import PlatformLayout from '@/platform/layouts/PlatformLayout';
import { Head } from '@inertiajs/react';
import { DollarSign } from 'lucide-react';
import type { PackageRow } from './Index';

export default function PricingManagement({ admin, packages }: { admin: any; packages: PackageRow[] }) {
    return (
        <PlatformLayout admin={admin} title="Pricing Management">
            <Head title="Pricing Management" />
            <div className="space-y-6">
                <div className="flex items-center gap-3">
                    <DollarSign className="h-6 w-6 text-indigo-400" />
                    <div>
                        <h1 className="text-2xl font-bold">Pricing Management</h1>
                        <p className="text-xs text-muted-foreground">Version-aware commercial pricing overview.</p>
                    </div>
                </div>

                <div className="overflow-x-auto rounded-2xl border bg-card">
                    <table className="w-full text-left text-xs">
                        <thead className="border-b bg-muted/40">
                            <tr>
                                <th className="px-4 py-3">Package</th>
                                <th className="px-4 py-3">Version</th>
                                <th className="px-4 py-3">Monthly</th>
                                <th className="px-4 py-3">Annual</th>
                                <th className="px-4 py-3">Annual Savings</th>
                                <th className="px-4 py-3">Status</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {packages.length === 0 ? (
                                <tr>
                                    <td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">
                                        No packages configured.
                                    </td>
                                </tr>
                            ) : (
                                packages.map((p) => (
                                    <tr key={p.id}>
                                        <td className="px-4 py-3 font-semibold">{p.name}</td>
                                        <td className="px-4 py-3 font-mono">v{p.version_number}</td>
                                        <td className="px-4 py-3">{p.is_free ? 'Free' : `${p.currency} ${p.monthly_price.toLocaleString()}`}</td>
                                        <td className="px-4 py-3">{p.is_free ? 'Free' : `${p.currency} ${p.yearly_price.toLocaleString()}`}</td>
                                        <td className="px-4 py-3 text-emerald-400">{p.annual_savings.savings_percent}%</td>
                                        <td className="px-4 py-3"><Badge variant="secondary" className="capitalize">{p.status}</Badge></td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </PlatformLayout>
    );
}
