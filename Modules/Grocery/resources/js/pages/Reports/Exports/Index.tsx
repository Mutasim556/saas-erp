import { useState } from 'react';
import { Head } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { MetricCard, MetricCardGrid } from '@/components/MetricCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
    Download,
    RefreshCw,
    Settings,
    Plus,
    FileCheck2,
    Clock,
    AlertCircle,
    FileX,
    FolderDown,
    Search,
    X,
    FileSpreadsheet,
    FileText,
    Printer,
} from 'lucide-react';

interface ReportItem {
    id: string;
    title: string;
    category: string;
    description: string;
    href: string;
}

const TABS = [
    { id: 'history', label: 'Export History' },
    { id: 'available', label: 'Available Reports' },
    { id: 'custom', label: 'Custom Reports' },
    { id: 'scheduled', label: 'Scheduled Exports' },
    { id: 'settings', label: 'Settings' },
];

export default function ExportCenterIndex({ reports }: { reports: ReportItem[] }) {
    const [activeTab, setActiveTab] = useState('history');
    const [search, setSearch] = useState('');
    const [showNewExport, setShowNewExport] = useState(false);
    const [selectedReport, setSelectedReport] = useState(reports[0]?.id ?? 'sales');
    const [outputFormat, setOutputFormat] = useState<'csv' | 'pdf' | 'xlsx' | 'preview'>('csv');
    const [period, setPeriod] = useState('this_month');

    const activeReportObj = reports.find((r) => r.id === selectedReport) ?? reports[0];

    const handleGenerateExport = () => {
        if (!activeReportObj) return;
        if (outputFormat === 'preview' || outputFormat === 'pdf') {
            window.open(`${activeReportObj.href}/preview?period=${period}`, '_blank');
        } else {
            window.location.href = `${activeReportObj.href}/export?period=${period}`;
        }
        setShowNewExport(false);
    };

    return (
        <AppLayout breadcrumbs={[{ title: 'Grocery', href: '/grocery' }, { title: 'Export Center', href: '/grocery/reports/exports' }]}>
            <Head title="Export Center" />

            <div className="space-y-5 p-4 md:p-6">
                {/* Header */}
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-3">
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
                            <Download className="h-5 w-5" />
                        </div>
                        <div>
                            <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Export Center</h1>
                            <p className="text-xs text-muted-foreground sm:text-sm">
                                Generate, manage and download your authorized business reports.
                            </p>
                        </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <Button variant="outline" size="sm" onClick={() => window.location.reload()}>
                            <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
                            Refresh
                        </Button>
                        <Button variant="outline" size="sm" onClick={() => setActiveTab('settings')}>
                            <Settings className="mr-1.5 h-3.5 w-3.5" />
                            Export Settings
                        </Button>
                        <Button size="sm" className="bg-emerald-600 text-white hover:bg-emerald-700" onClick={() => setShowNewExport(true)}>
                            <Plus className="mr-1.5 h-3.5 w-3.5" />
                            New Export
                        </Button>
                    </div>
                </div>

                {/* 6 KPI Cards */}
                <MetricCardGrid className="grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
                    <MetricCard title="Total Export Requests" value="0" subtitle="All export jobs" icon={Download} variant="indigo" />
                    <MetricCard title="Completed Exports" value="0" subtitle="Ready for download" icon={FileCheck2} variant="emerald" />
                    <MetricCard title="Processing Exports" value="0" subtitle="Currently running" icon={Clock} variant="blue" />
                    <MetricCard title="Failed Exports" value="0" subtitle="Require attention" icon={AlertCircle} variant="rose" />
                    <MetricCard title="Expired Files" value="0" subtitle="Past retention window" icon={FileX} variant="amber" />
                    <MetricCard title="Available Downloads" value="0" subtitle="Active private files" icon={FolderDown} variant="violet" />
                </MetricCardGrid>

                {/* Tabs */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                    {TABS.map((t) => (
                        <button
                            key={t.id}
                            type="button"
                            onClick={() => setActiveTab(t.id)}
                            className={`h-[38px] shrink-0 rounded-lg border px-3 text-xs font-medium transition-colors ${
                                activeTab === t.id
                                    ? 'border-emerald-600 bg-emerald-600 text-white shadow-sm'
                                    : 'border-border bg-card hover:bg-muted'
                            }`}
                        >
                            {t.label}
                        </button>
                    ))}
                </div>

                {/* Tab: Export History */}
                {activeTab === 'history' && (
                    <div className="space-y-4">
                        <div className="flex flex-col gap-3 rounded-xl border bg-card p-3 sm:flex-row sm:items-center sm:justify-between">
                            <div className="relative w-full sm:w-80">
                                <Search className="absolute top-2.5 left-2.5 h-4 w-4 text-muted-foreground" />
                                <Input
                                    placeholder="Search export reference or report name..."
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    className="h-9 pl-8"
                                />
                            </div>
                            <Button variant="outline" size="sm" onClick={() => setSearch('')}>Reset</Button>
                        </div>

                        <div className="flex flex-col items-center justify-center rounded-xl border bg-card py-14 text-center">
                            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
                                <FolderDown className="h-6 w-6" />
                            </div>
                            <h2 className="mt-3 text-base font-semibold">No Export History Yet</h2>
                            <p className="mt-1 max-w-md text-xs text-muted-foreground">
                                Generate a report export to track file generation status, record counts, and private downloads.
                            </p>
                            <Button size="sm" className="mt-4 bg-emerald-600 text-white hover:bg-emerald-700" onClick={() => setShowNewExport(true)}>
                                <Plus className="mr-1.5 h-3.5 w-3.5" />
                                Generate Your First Report
                            </Button>
                        </div>
                    </div>
                )}

                {/* Tab: Available Reports */}
                {activeTab === 'available' && (
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                        {reports.map((r) => (
                            <div key={r.id} className="flex flex-col justify-between rounded-xl border bg-card p-4 shadow-sm">
                                <div>
                                    <Badge variant="outline">{r.category}</Badge>
                                    <h3 className="mt-2 text-base font-semibold">{r.title}</h3>
                                    <p className="mt-1 text-xs text-muted-foreground">{r.description}</p>
                                </div>
                                <div className="mt-4 flex flex-wrap gap-2">
                                    <Button size="sm" variant="outline" onClick={() => window.open(`${r.href}/preview`, '_blank')}>
                                        Preview
                                    </Button>
                                    <Button
                                        size="sm"
                                        className="bg-emerald-600 text-white hover:bg-emerald-700"
                                        onClick={() => {
                                            setSelectedReport(r.id);
                                            setShowNewExport(true);
                                        }}
                                    >
                                        Configure Export
                                    </Button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {/* Tab: Custom Reports / Scheduled / Settings */}
                {(activeTab === 'custom' || activeTab === 'scheduled') && (
                    <div className="rounded-xl border bg-card p-10 text-center text-xs text-muted-foreground">
                        {activeTab === 'custom' ? 'No custom report exports queued yet.' : 'No scheduled exports configured yet.'}
                    </div>
                )}

                {activeTab === 'settings' && (
                    <div className="rounded-xl border bg-card p-5 space-y-4 max-w-2xl">
                        <h2 className="text-base font-semibold">Default Export Preferences</h2>
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-xs">
                            <div>
                                <label className="mb-1 block font-medium">Default File Format</label>
                                <select className="h-9 w-full rounded-md border bg-background px-2.5">
                                    <option value="csv">CSV (.csv)</option>
                                    <option value="pdf">PDF (.pdf)</option>
                                </select>
                            </div>
                            <div>
                                <label className="mb-1 block font-medium">Default Orientation</label>
                                <select className="h-9 w-full rounded-md border bg-background px-2.5">
                                    <option value="portrait">A4 Portrait</option>
                                    <option value="landscape">A4 Landscape</option>
                                </select>
                            </div>
                        </div>
                        <Button size="sm" className="bg-emerald-600 text-white hover:bg-emerald-700">Save Settings</Button>
                    </div>
                )}
            </div>

            {/* New Export Modal */}
            {showNewExport && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                    <div className="w-full max-w-3xl overflow-hidden rounded-2xl border bg-card shadow-xl">
                        <div className="flex items-center justify-between bg-gradient-to-r from-emerald-700 to-teal-600 px-5 py-4 text-white">
                            <div>
                                <h2 className="text-base font-semibold">Generate Business Report</h2>
                                <p className="text-xs text-emerald-100">Select your report, reporting scope and preferred output format.</p>
                            </div>
                            <button type="button" onClick={() => setShowNewExport(false)} className="text-emerald-100 hover:text-white">
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <div className="grid grid-cols-1 gap-5 p-5 md:grid-cols-12">
                            <div className="space-y-4 md:col-span-7">
                                <div>
                                    <label className="mb-1 block text-xs font-medium">Report Name</label>
                                    <select
                                        className="h-10 w-full rounded-md border bg-background px-2.5 text-sm"
                                        value={selectedReport}
                                        onChange={(e) => setSelectedReport(e.target.value)}
                                    >
                                        {reports.map((r) => (
                                            <option key={r.id} value={r.id}>{r.title} ({r.category})</option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label className="mb-1 block text-xs font-medium">Reporting Period</label>
                                    <select
                                        className="h-10 w-full rounded-md border bg-background px-2.5 text-sm"
                                        value={period}
                                        onChange={(e) => setPeriod(e.target.value)}
                                    >
                                        <option value="today">Today</option>
                                        <option value="this_month">This Month</option>
                                        <option value="last_30_days">Last 30 Days</option>
                                        <option value="this_year">This Year</option>
                                    </select>
                                </div>

                                <div>
                                    <label className="mb-1.5 block text-xs font-medium">Output Format</label>
                                    <div className="grid grid-cols-2 gap-2">
                                        {[
                                            { id: 'csv', label: 'CSV (.csv)', desc: 'Portable tabular data', icon: FileSpreadsheet },
                                            { id: 'pdf', label: 'PDF Document', desc: 'Professional A4 report', icon: FileText },
                                            { id: 'preview', label: 'Print Preview', desc: 'Browser print view', icon: Printer },
                                        ].map((fmt) => {
                                            const Icon = fmt.icon;
                                            const active = outputFormat === fmt.id;
                                            return (
                                                <button
                                                    key={fmt.id}
                                                    type="button"
                                                    onClick={() => setOutputFormat(fmt.id as any)}
                                                    className={`flex items-start gap-2 rounded-lg border p-2.5 text-left text-xs ${
                                                        active ? 'border-emerald-600 bg-emerald-50/50 dark:bg-emerald-950/30' : 'hover:bg-muted'
                                                    }`}
                                                >
                                                    <Icon className="mt-0.5 h-4 w-4 text-emerald-600" />
                                                    <div>
                                                        <div className="font-semibold">{fmt.label}</div>
                                                        <div className="text-[11px] text-muted-foreground">{fmt.desc}</div>
                                                    </div>
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            </div>

                            <div className="rounded-xl border bg-muted/30 p-4 text-xs space-y-2 md:col-span-5">
                                <div className="font-semibold text-sm">Export Summary</div>
                                <div className="flex justify-between"><span>Selected Report</span><span className="font-medium">{activeReportObj?.title}</span></div>
                                <div className="flex justify-between"><span>Category</span><span>{activeReportObj?.category}</span></div>
                                <div className="flex justify-between"><span>Period</span><span>{period}</span></div>
                                <div className="flex justify-between"><span>Format</span><span className="uppercase">{outputFormat}</span></div>
                                <div className="flex justify-between"><span>Scope</span><span>All Authorized Records</span></div>
                            </div>
                        </div>

                        <div className="flex justify-end gap-2 border-t px-5 py-3">
                            <Button variant="outline" size="sm" onClick={() => setShowNewExport(false)}>Cancel</Button>
                            <Button size="sm" className="bg-emerald-600 text-white hover:bg-emerald-700" onClick={handleGenerateExport}>
                                Generate Export
                            </Button>
                        </div>
                    </div>
                </div>
            )}
        </AppLayout>
    );
}
