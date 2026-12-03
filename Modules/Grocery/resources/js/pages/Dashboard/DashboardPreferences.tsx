import { ArrowDown, ArrowUp, CheckSquare, RotateCcw, Save, Settings, Square } from 'lucide-react';
import { useState } from 'react';
import { ErpSectionCard } from '@/components/erp-ui';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

const DEFAULT_WIDGETS = [
    { id: 'executive_kpis', label: 'Executive KPIs', enabled: true },
    { id: 'sales_performance', label: 'Sales Performance', enabled: true },
    { id: 'top_products', label: 'Top Products', enabled: true },
    { id: 'inventory_health', label: 'Inventory Health', enabled: true },
    { id: 'expiry_monitoring', label: 'Expiry Monitoring', enabled: true },
    { id: 'customer_receivables', label: 'Customer Receivables', enabled: true },
    { id: 'supplier_payables', label: 'Supplier Payables', enabled: true },
    { id: 'financial_accounts', label: 'Financial Accounts', enabled: true },
    { id: 'expense_distribution', label: 'Expense Distribution', enabled: true },
    { id: 'purchase_performance', label: 'Purchase Performance', enabled: true },
    { id: 'cashier_performance', label: 'Cashier Performance', enabled: true },
    { id: 'shop_performance', label: 'Shop Performance', enabled: true },
    { id: 'business_alerts', label: 'Business Alerts', enabled: true },
    { id: 'recent_activity', label: 'Recent Activity', enabled: true },
    { id: 'quick_actions', label: 'Quick Actions', enabled: true },
];

export function DashboardPreferences() {
    const [defaultTab, setDefaultTab] = useState('overview');
    const [defaultPeriod, setDefaultPeriod] = useState('this_month');
    const [defaultScope, setDefaultScope] = useState('all');
    const [refreshPref, setRefreshPref] = useState('manual');
    const [density, setDensity] = useState<'compact' | 'comfortable'>('comfortable');
    const [widgets, setWidgets] = useState(DEFAULT_WIDGETS);
    const [savedMsg, setSavedMsg] = useState(false);

    const toggleWidget = (id: string) => {
        setWidgets((prev) => prev.map((w) => (w.id === id ? { ...w, enabled: !w.enabled } : w)));
        setSavedMsg(false);
    };

    const moveWidget = (index: number, dir: -1 | 1) => {
        const target = index + dir;
        if (target < 0 || target >= widgets.length) return;
        const copy = [...widgets];
        const [item] = copy.splice(index, 1);
        copy.splice(target, 0, item);
        setWidgets(copy);
        setSavedMsg(false);
    };

    const enabledWidgets = widgets.filter((w) => w.enabled);

    return (
        <div className="space-y-6">
            <div className="grid gap-6 lg:grid-cols-12">
                <div className="space-y-6 lg:col-span-8">
                    <ErpSectionCard title="Dashboard Preferences" description="Customize your personal business workspace" icon={Settings} accent="indigo">
                        <div className="space-y-6 text-xs">
                            <div className="grid gap-4 md:grid-cols-2">
                                <div>
                                    <label className="font-medium">Default dashboard tab</label>
                                    <Select value={defaultTab} onValueChange={setDefaultTab}>
                                        <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="overview">Executive Overview</SelectItem>
                                            <SelectItem value="sales">Sales Overview</SelectItem>
                                            <SelectItem value="inventory">Inventory Overview</SelectItem>
                                            <SelectItem value="finance">Financial Overview</SelectItem>
                                            <SelectItem value="alerts">Business Alerts</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div>
                                    <label className="font-medium">Default reporting period</label>
                                    <Select value={defaultPeriod} onValueChange={setDefaultPeriod}>
                                        <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="today">Today</SelectItem>
                                            <SelectItem value="last_7">Last 7 Days</SelectItem>
                                            <SelectItem value="last_30">Last 30 Days</SelectItem>
                                            <SelectItem value="this_month">This Month</SelectItem>
                                            <SelectItem value="this_year">This Year</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div>
                                    <label className="font-medium">Default reporting scope</label>
                                    <Select value={defaultScope} onValueChange={setDefaultScope}>
                                        <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="all">All Authorized Shops</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div>
                                    <label className="font-medium">Refresh preference</label>
                                    <Select value={refreshPref} onValueChange={setRefreshPref}>
                                        <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="manual">Manual Refresh</SelectItem>
                                            <SelectItem value="5m">Every 5 Minutes</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>

                            <div>
                                <label className="font-medium">Dashboard density</label>
                                <div className="mt-1.5 flex gap-2">
                                    <Button type="button" size="sm" variant={density === 'compact' ? 'default' : 'outline'} onClick={() => setDensity('compact')}>Compact</Button>
                                    <Button type="button" size="sm" variant={density === 'comfortable' ? 'default' : 'outline'} onClick={() => setDensity('comfortable')}>Comfortable</Button>
                                </div>
                            </div>

                            <div className="border-t pt-4">
                                <div className="mb-3 flex items-center justify-between">
                                    <span className="font-semibold">Widget Configuration</span>
                                    <span className="text-muted-foreground">{enabledWidgets.length} enabled</span>
                                </div>
                                <div className="space-y-1.5">
                                    {widgets.map((w, idx) => (
                                        <div key={w.id} className="flex items-center justify-between rounded-lg border px-3 py-2">
                                            <button type="button" onClick={() => toggleWidget(w.id)} className="flex items-center gap-2 font-medium">
                                                {w.enabled ? <CheckSquare className="h-4 w-4 text-indigo-600" /> : <Square className="h-4 w-4 text-muted-foreground" />}
                                                <span>{w.label}</span>
                                            </button>
                                            <div className="flex gap-1">
                                                <Button type="button" size="icon" variant="ghost" className="h-7 w-7" disabled={idx === 0} onClick={() => moveWidget(idx, -1)}>
                                                    <ArrowUp className="h-3.5 w-3.5" />
                                                </Button>
                                                <Button type="button" size="icon" variant="ghost" className="h-7 w-7" disabled={idx === widgets.length - 1} onClick={() => moveWidget(idx, 1)}>
                                                    <ArrowDown className="h-3.5 w-3.5" />
                                                </Button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </ErpSectionCard>
                </div>

                <div className="space-y-6 lg:col-span-4">
                    <div className="rounded-xl border bg-card p-4 shadow-xs space-y-4">
                        <h3 className="text-sm font-semibold">Live Layout Preview</h3>
                        <div className="rounded-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white">
                            Business Dashboard ({density})
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-[11px]">
                            {enabledWidgets.map((w) => (
                                <div key={w.id} className="rounded-md border bg-muted/30 p-2 text-center font-medium">
                                    {w.label}
                                </div>
                            ))}
                        </div>
                        <div className="rounded-lg border p-3 text-xs space-y-1">
                            <div className="font-semibold">Business Configuration</div>
                            <div className="text-muted-foreground">Timezone: <strong className="text-foreground">Asia/Dhaka</strong></div>
                            <div className="text-muted-foreground">Currency: <strong className="text-foreground">BDT (৳)</strong></div>
                        </div>
                    </div>
                </div>
            </div>

            <div className="flex items-center justify-between rounded-xl border bg-card p-4">
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                        setDefaultTab('overview');
                        setDefaultPeriod('this_month');
                        setDefaultScope('all');
                        setRefreshPref('manual');
                        setDensity('comfortable');
                        setWidgets(DEFAULT_WIDGETS);
                        setSavedMsg(false);
                    }}
                >
                    <RotateCcw className="mr-1.5 h-3.5 w-3.5" /> Restore Defaults
                </Button>
                <div className="flex items-center gap-3">
                    {savedMsg && <span className="text-xs font-medium text-emerald-600">Preferences saved.</span>}
                    <Button type="button" size="sm" onClick={() => setSavedMsg(true)}>
                        <Save className="mr-1.5 h-3.5 w-3.5" /> Save Preferences
                    </Button>
                </div>
            </div>
        </div>
    );
}
