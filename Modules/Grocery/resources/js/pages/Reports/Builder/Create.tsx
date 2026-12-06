import { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { MetricCard, MetricCardGrid } from '@/components/MetricCard';
import { ServerPagination } from '@/components/ServerPagination';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { useDateTime } from '@/hooks/use-date-time';
import {
    PanelsTopLeft,
    Play,
    Download,
    ArrowLeft,
    LayoutTemplate,
    Search,
    Plus,
    Trash2,
    ArrowUp,
    ArrowDown,
    FileSpreadsheet,
    BarChart3,
    SlidersHorizontal,
    CheckCircle2,
    ChevronDown,
    ChevronRight,
    X,
} from 'lucide-react';

interface FieldDef {
    id: string;
    label: string;
    type: string;
    group: string;
}

interface DatasetDef {
    id: string;
    label: string;
    category: string;
    grain: string;
    fields: FieldDef[];
}

interface TemplateDef {
    id: string;
    title: string;
    description: string;
    dataset: string;
    fields: string[];
}

interface FilterRow {
    field: string;
    operator: string;
    value: string;
}

interface Props {
    datasets: DatasetDef[];
    templates: TemplateDef[];
    config: {
        dataset: string;
        period: string;
        from_date?: string;
        to_date?: string;
        sort_by?: string;
        sort_dir?: string;
        page: number;
        per_page: number;
        filters?: FilterRow[];
    };
    result: {
        rows: Record<string, any>[];
        kpis: { label: string; value: number; format: string; variant: string }[];
        pagination: { total: number; per_page: number; current_page: number; last_page: number };
        from_date: string;
        to_date: string;
        executed_at: string;
    } | null;
    hasRun: boolean;
}

function fmtVal(val: any, format?: string): string {
    if (format === 'money') {
        return '৳' + Number(val ?? 0).toLocaleString('en-BD', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }
    if (format === 'percent') {
        return `${Number(val ?? 0).toFixed(2)}%`;
    }
    return String(val ?? 0);
}

export default function CustomReportBuilderCreate({ datasets, templates, config, result, hasRun }: Props) {
    const { formatDateTime } = useDateTime();
    const [reportName, setReportName] = useState('Custom Business Report');
    const [datasetId, setDatasetId] = useState(config.dataset || datasets[0].id);
    const activeDataset = datasets.find((d) => d.id === datasetId) ?? datasets[0];

    const [selectedFields, setSelectedFields] = useState<string[]>(activeDataset.fields.map((f) => f.id));
    const [fieldSearch, setFieldSearch] = useState('');
    const [period, setPeriod] = useState(config.period || 'this_month');
    const [fromDate, setFromDate] = useState(config.from_date || '');
    const [toDate, setToDate] = useState(config.to_date || '');
    const [filters, setFilters] = useState<FilterRow[]>(config.filters ?? []);
    const [sortBy, setSortBy] = useState(config.sort_by || '');
    const [sortDir, setSortDir] = useState(config.sort_dir || 'desc');
    const [chartType, setChartType] = useState<'table' | 'bar' | 'kpi'>('table');
    const [centerTab, setCenterTab] = useState<'results' | 'chart' | 'summary'>('results');
    const [showTemplates, setShowTemplates] = useState(false);
    const [showSaveModal, setShowSaveModal] = useState(false);
    const [saveVisibility, setSaveVisibility] = useState<'private' | 'shared'>('private');
    const [saveFavorite, setSaveFavorite] = useState(false);
    const [saveDescription, setSaveDescription] = useState('Analyze historical product costs, revenue and gross margins across authorized shops.');
    const [savedNotice, setSavedNotice] = useState<string | null>(null);
    const [templateSearch, setTemplateSearch] = useState('');

    const [openSections, setOpenSections] = useState<Record<string, boolean>>({
        scope: true,
        filters: true,
        sorting: true,
        visualization: true,
    });

    const toggleSection = (key: string) => {
        setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
    };

    const handleDatasetChange = (id: string) => {
        setDatasetId(id);
        const ds = datasets.find((d) => d.id === id);
        if (ds) {
            setSelectedFields(ds.fields.map((f) => f.id));
            setFilters([]);
            setSortBy('');
        }
    };

    const toggleField = (fieldId: string) => {
        setSelectedFields((prev) =>
            prev.includes(fieldId) ? prev.filter((f) => f !== fieldId) : [...prev, fieldId]
        );
    };

    const moveField = (idx: number, dir: -1 | 1) => {
        const target = idx + dir;
        if (target < 0 || target >= selectedFields.length) return;
        const next = [...selectedFields];
        [next[idx], next[target]] = [next[target], next[idx]];
        setSelectedFields(next);
    };

    const runReport = (page = 1, perPage = config.per_page || 10) => {
        router.get(
            '/grocery/reports/builder/create',
            {
                dataset: datasetId,
                period,
                from_date: fromDate || undefined,
                to_date: toDate || undefined,
                sort_by: sortBy || undefined,
                sort_dir: sortDir,
                filters: filters as any,
                page,
                per_page: perPage,
                run: 1,
            },
            { preserveState: true, preserveScroll: true }
        );
    };

    const applyTemplate = (tpl: TemplateDef) => {
        setReportName(tpl.title);
        setDatasetId(tpl.dataset);
        setSelectedFields(tpl.fields);
        setShowTemplates(false);
    };

    const filteredLibrary = activeDataset.fields.filter(
        (f) => !fieldSearch || f.label.toLowerCase().includes(fieldSearch.toLowerCase())
    );

    const groupedFields = filteredLibrary.reduce<Record<string, FieldDef[]>>((acc, f) => {
        acc[f.group] = acc[f.group] ?? [];
        acc[f.group].push(f);
        return acc;
    }, {});

    return (
        <AppLayout
            breadcrumbs={[
                { title: 'Grocery', href: '/grocery' },
                { title: 'Report Center', href: '/grocery/reports' },
                { title: 'Custom Report Builder', href: '/grocery/reports/builder/create' },
            ]}
        >
            <Head title="Custom Report Builder" />

            <div className="space-y-4 p-4 md:p-6">
                {/* Header */}
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-3">
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-600 to-teal-500 text-white shadow-sm">
                            <PanelsTopLeft className="h-5 w-5" />
                        </div>
                        <div>
                            <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Custom Report Builder</h1>
                            <p className="text-xs text-muted-foreground sm:text-sm">
                                Design, filter, visualize and export reports using your authorized business data.
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <Link href="/grocery/reports">
                            <Button variant="outline" size="sm">
                                <ArrowLeft className="mr-1.5 h-3.5 w-3.5" />
                                Report Center
                            </Button>
                        </Link>
                        <Button variant="outline" size="sm" onClick={() => setShowTemplates(true)}>
                            <LayoutTemplate className="mr-1.5 h-3.5 w-3.5" />
                            Templates
                        </Button>
                        <Button variant="outline" size="sm" onClick={() => setShowSaveModal(true)}>
                            Save As
                        </Button>
                        <Button variant="outline" size="sm" onClick={() => setShowSaveModal(true)}>
                            Save Report
                        </Button>
                        <Button
                            variant="outline"
                            size="sm"
                            disabled={!hasRun}
                            onClick={() => {
                                window.location.href = `/grocery/reports/builder/export?dataset=${datasetId}&period=${period}`;
                            }}
                        >
                            <Download className="mr-1.5 h-3.5 w-3.5" />
                            Export CSV
                        </Button>
                        <Button
                            size="sm"
                            className="bg-emerald-600 text-white hover:bg-emerald-700"
                            onClick={() => runReport(1)}
                        >
                            <Play className="mr-1.5 h-3.5 w-3.5" />
                            Run Report
                        </Button>
                    </div>
                </div>

                {/* Workflow Indicator */}
                <div className="flex items-center gap-2 overflow-x-auto rounded-xl border bg-card px-4 py-2.5 text-xs">
                    {['1. Data Source', '2. Fields', '3. Filters', '4. Sorting', '5. Visualization', '6. Preview & Export'].map((step, i) => (
                        <div key={step} className="flex shrink-0 items-center gap-2">
                            <span className={`font-medium ${hasRun || i < 2 ? 'text-emerald-600' : 'text-muted-foreground'}`}>{step}</span>
                            {i < 5 && <span className="text-muted-foreground">→</span>}
                        </div>
                    ))}
                </div>

                {/* 3-Panel Workspace */}
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                    {/* LEFT PANEL: Dataset & Fields */}
                    <div className="space-y-4 rounded-xl border bg-card p-4 lg:col-span-3">
                        <div>
                            <label className="mb-1 block text-xs font-semibold text-foreground">Data Source</label>
                            <select
                                className="h-10 w-full rounded-md border bg-background px-2.5 text-sm"
                                value={datasetId}
                                onChange={(e) => handleDatasetChange(e.target.value)}
                            >
                                {datasets.map((d) => (
                                    <option key={d.id} value={d.id}>{d.label} ({d.category})</option>
                                ))}
                            </select>
                            <p className="mt-1 text-[11px] text-muted-foreground">{activeDataset.grain}</p>
                        </div>

                        <div>
                            <div className="mb-2 flex items-center justify-between">
                                <span className="text-xs font-semibold">Available Fields</span>
                                <div className="space-x-2 text-[11px]">
                                    <button type="button" className="text-emerald-600 hover:underline" onClick={() => setSelectedFields(activeDataset.fields.map((f) => f.id))}>All</button>
                                    <button type="button" className="text-muted-foreground hover:underline" onClick={() => setSelectedFields([])}>Clear</button>
                                </div>
                            </div>
                            <div className="relative mb-2">
                                <Search className="absolute top-2.5 left-2.5 h-3.5 w-3.5 text-muted-foreground" />
                                <Input
                                    placeholder="Search fields..."
                                    value={fieldSearch}
                                    onChange={(e) => setFieldSearch(e.target.value)}
                                    className="h-8 pl-8 text-xs"
                                />
                            </div>
                            <div className="max-h-56 space-y-3 overflow-y-auto pr-1">
                                {Object.entries(groupedFields).map(([group, fields]) => (
                                    <div key={group}>
                                        <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{group}</div>
                                        <div className="space-y-1">
                                            {fields.map((f) => {
                                                const active = selectedFields.includes(f.id);
                                                return (
                                                    <button
                                                        key={f.id}
                                                        type="button"
                                                        onClick={() => toggleField(f.id)}
                                                        className={`flex w-full items-center justify-between rounded-md border px-2.5 py-1.5 text-left text-xs transition-colors ${
                                                            active ? 'border-emerald-500 bg-emerald-50/60 dark:bg-emerald-950/30' : 'hover:bg-muted'
                                                        }`}
                                                    >
                                                        <span>{f.label}</span>
                                                        <Badge variant="outline" className="text-[10px]">{active ? 'Added' : '+ Add'}</Badge>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div>
                            <div className="mb-1.5 text-xs font-semibold">Selected Columns ({selectedFields.length})</div>
                            <div className="max-h-44 space-y-1 overflow-y-auto">
                                {selectedFields.map((fid, idx) => {
                                    const f = activeDataset.fields.find((x) => x.id === fid);
                                    if (!f) return null;
                                    return (
                                        <div key={fid} className="flex items-center justify-between rounded-md border bg-muted/30 px-2 py-1 text-xs">
                                            <span className="truncate">{f.label}</span>
                                            <div className="flex items-center gap-0.5">
                                                <button type="button" onClick={() => moveField(idx, -1)} className="p-0.5 hover:text-emerald-600"><ArrowUp className="h-3 w-3" /></button>
                                                <button type="button" onClick={() => moveField(idx, 1)} className="p-0.5 hover:text-emerald-600"><ArrowDown className="h-3 w-3" /></button>
                                                <button type="button" onClick={() => toggleField(fid)} className="p-0.5 hover:text-rose-600"><X className="h-3 w-3" /></button>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </div>

                    {/* CENTER PANEL: Workspace */}
                    <div className="min-w-0 space-y-4 rounded-xl border bg-card p-4 lg:col-span-6">
                        <div className="flex flex-col gap-2 border-b pb-3 sm:flex-row sm:items-center sm:justify-between">
                            <Input
                                value={reportName}
                                onChange={(e) => setReportName(e.target.value)}
                                className="h-9 max-w-xs font-semibold"
                            />
                            <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                <Badge variant="outline">{activeDataset.label}</Badge>
                                {result?.executed_at && <span>Run: {formatDateTime(result.executed_at)}</span>}
                            </div>
                        </div>

                        {!hasRun ? (
                            <div className="flex flex-col items-center justify-center py-12 text-center">
                                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-950">
                                    <FileSpreadsheet className="h-6 w-6" />
                                </div>
                                <h2 className="mt-3 text-base font-semibold">Build Your Custom Report</h2>
                                <p className="mt-1 max-w-md text-xs text-muted-foreground">
                                    Choose a dataset, select report fields, configure filters and run the report to view your business data.
                                </p>
                                <div className="mt-4 flex flex-wrap justify-center gap-2 text-xs">
                                    <span className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1">
                                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> Dataset: {activeDataset.label}
                                    </span>
                                    <span className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1">
                                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> {selectedFields.length} Fields Selected
                                    </span>
                                </div>
                                <div className="mt-5 flex gap-2">
                                    <Button variant="outline" size="sm" onClick={() => setShowTemplates(true)}>
                                        Use Report Template
                                    </Button>
                                    <Button size="sm" className="bg-emerald-600 text-white hover:bg-emerald-700" onClick={() => runReport(1)}>
                                        <Play className="mr-1.5 h-3.5 w-3.5" />
                                        Run Report
                                    </Button>
                                </div>
                            </div>
                        ) : (
                            <div className="space-y-4">
                                {/* KPIs */}
                                {(result?.kpis ?? []).length > 0 && (
                                    <MetricCardGrid className="grid-cols-1 sm:grid-cols-2 xl:grid-cols-3">
                                        {(result?.kpis ?? []).map((k, i) => (
                                            <MetricCard
                                                key={i}
                                                title={k.label}
                                                value={fmtVal(k.value, k.format)}
                                                subtitle={`${result?.from_date} to ${result?.to_date}`}
                                                icon={BarChart3}
                                                variant={(k.variant as any) || 'blue'}
                                            />
                                        ))}
                                    </MetricCardGrid>
                                )}

                                <div className="flex gap-2 border-b pb-2">
                                    <button type="button" onClick={() => setCenterTab('results')} className={`rounded-md px-3 py-1 text-xs font-medium ${centerTab === 'results' ? 'bg-emerald-600 text-white' : 'hover:bg-muted'}`}>Results</button>
                                    <button type="button" onClick={() => setCenterTab('chart')} className={`rounded-md px-3 py-1 text-xs font-medium ${centerTab === 'chart' ? 'bg-emerald-600 text-white' : 'hover:bg-muted'}`}>Chart</button>
                                    <button type="button" onClick={() => setCenterTab('summary')} className={`rounded-md px-3 py-1 text-xs font-medium ${centerTab === 'summary' ? 'bg-emerald-600 text-white' : 'hover:bg-muted'}`}>Summary</button>
                                </div>

                                {(centerTab === 'chart' || (centerTab === 'results' && chartType === 'bar')) && (result?.rows ?? []).length > 0 && (
                                    <div className="rounded-xl border bg-muted/20 p-4">
                                        <div className="mb-3 text-xs font-semibold">Visual Comparison</div>
                                        <div className="space-y-2">
                                            {(result?.rows ?? []).slice(0, 6).map((row, idx) => {
                                                const label = row.product_name || row.title || row.expense_ref || `Row ${idx + 1}`;
                                                const val = Number(row.net_revenue ?? row.total_amount ?? row.base_quantity ?? 0);
                                                const maxVal = Math.max(1, ...(result?.rows ?? []).map((r) => Number(r.net_revenue ?? r.total_amount ?? r.base_quantity ?? 0)));
                                                const pct = Math.min(100, Math.round((val / maxVal) * 100));
                                                return (
                                                    <div key={idx} className="space-y-1">
                                                        <div className="flex justify-between text-xs">
                                                            <span className="truncate font-medium">{label}</span>
                                                            <span className="tabular-nums text-muted-foreground">{val.toLocaleString()}</span>
                                                        </div>
                                                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
                                                            <div className="h-full rounded-full bg-emerald-600" style={{ width: `${pct}%` }} />
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                )}

                                {centerTab === 'results' && (
                                    <div className="space-y-3">
                                        <div className="overflow-x-auto rounded-lg border">
                                            <table className="w-full text-left text-[13px]">
                                                <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
                                                    <tr>
                                                        {selectedFields.map((fid) => {
                                                            const f = activeDataset.fields.find((x) => x.id === fid);
                                                            return <th key={fid} className="px-3 py-2">{f?.label ?? fid}</th>;
                                                        })}
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y">
                                                    {(result?.rows ?? []).length === 0 ? (
                                                        <tr>
                                                            <td colSpan={Math.max(1, selectedFields.length)} className="px-4 py-8 text-center text-xs text-muted-foreground">
                                                                No matching records found for the selected filters.
                                                            </td>
                                                        </tr>
                                                    ) : (
                                                        (result?.rows ?? []).map((row, idx) => (
                                                            <tr key={idx} className="hover:bg-muted/30">
                                                                {selectedFields.map((fid) => (
                                                                    <td key={fid} className="px-3 py-2 tabular-nums">
                                                                        {row[fid] ?? '-'}
                                                                    </td>
                                                                ))}
                                                            </tr>
                                                        ))
                                                    )}
                                                </tbody>
                                            </table>
                                        </div>
                                        {result?.pagination && (
                                            <ServerPagination
                                                meta={result.pagination}
                                                onPageChange={(page: number) => runReport(page, result.pagination.per_page)}
                                                onPerPageChange={(perPage: number) => runReport(1, perPage)}
                                            />
                                        )}
                                    </div>
                                )}

                                {centerTab === 'summary' && (
                                    <div className="rounded-lg border bg-muted/20 p-4 text-xs space-y-1">
                                        <div><strong>Report:</strong> {reportName}</div>
                                        <div><strong>Dataset:</strong> {activeDataset.label}</div>
                                        <div><strong>Period:</strong> {result?.from_date} to {result?.to_date}</div>
                                        <div><strong>Total Matching Records:</strong> {result?.pagination?.total ?? 0}</div>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>

                    {/* RIGHT PANEL: Configuration */}
                    <div className="space-y-3 rounded-xl border bg-card p-4 lg:col-span-3">
                        <div className="flex items-center gap-2 text-sm font-semibold">
                            <SlidersHorizontal className="h-4 w-4 text-emerald-600" />
                            Configuration
                        </div>

                        {/* 1. Scope */}
                        <div className="rounded-lg border p-2.5">
                            <button type="button" onClick={() => toggleSection('scope')} className="flex w-full items-center justify-between text-xs font-semibold">
                                <span>1. Reporting Scope</span>
                                {openSections.scope ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                            </button>
                            {openSections.scope && (
                                <div className="mt-2.5 space-y-2">
                                    <select className="h-9 w-full rounded-md border bg-background px-2 text-xs" value={period} onChange={(e) => setPeriod(e.target.value)}>
                                        <option value="today">Today</option>
                                        <option value="yesterday">Yesterday</option>
                                        <option value="last_7_days">Last 7 Days</option>
                                        <option value="last_30_days">Last 30 Days</option>
                                        <option value="this_month">This Month</option>
                                        <option value="last_month">Last Month</option>
                                        <option value="this_year">This Year</option>
                                        <option value="custom">Custom Range</option>
                                    </select>
                                    {period === 'custom' && (
                                        <div className="grid grid-cols-2 gap-1.5">
                                            <Input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="h-8 text-xs" />
                                            <Input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="h-8 text-xs" />
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>

                        {/* 2. Filters */}
                        <div className="rounded-lg border p-2.5">
                            <button type="button" onClick={() => toggleSection('filters')} className="flex w-full items-center justify-between text-xs font-semibold">
                                <span>2. Filter Builder ({filters.length})</span>
                                {openSections.filters ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                            </button>
                            {openSections.filters && (
                                <div className="mt-2.5 space-y-2">
                                    {filters.map((f, idx) => (
                                        <div key={idx} className="space-y-1 rounded border bg-muted/20 p-1.5">
                                            <select
                                                className="h-7 w-full rounded border bg-background px-1.5 text-xs"
                                                value={f.field}
                                                onChange={(e) => {
                                                    const next = [...filters];
                                                    next[idx].field = e.target.value;
                                                    setFilters(next);
                                                }}
                                            >
                                                {activeDataset.fields.map((af) => (
                                                    <option key={af.id} value={af.id}>{af.label}</option>
                                                ))}
                                            </select>
                                            <div className="flex gap-1">
                                                <select
                                                    className="h-7 w-24 rounded border bg-background px-1 text-xs"
                                                    value={f.operator}
                                                    onChange={(e) => {
                                                        const next = [...filters];
                                                        next[idx].operator = e.target.value;
                                                        setFilters(next);
                                                    }}
                                                >
                                                    <option value="contains">Contains</option>
                                                    <option value="equals">Equals</option>
                                                    <option value="gt">&gt;</option>
                                                    <option value="lt">&lt;</option>
                                                </select>
                                                <Input
                                                    value={f.value}
                                                    placeholder="Value"
                                                    onChange={(e) => {
                                                        const next = [...filters];
                                                        next[idx].value = e.target.value;
                                                        setFilters(next);
                                                    }}
                                                    className="h-7 flex-1 text-xs"
                                                />
                                                <button type="button" onClick={() => setFilters(filters.filter((_, i) => i !== idx))} className="px-1 text-rose-600">
                                                    <Trash2 className="h-3.5 w-3.5" />
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        className="w-full h-8 text-xs"
                                        onClick={() => setFilters([...filters, { field: activeDataset.fields[0].id, operator: 'contains', value: '' }])}
                                    >
                                        <Plus className="mr-1 h-3 w-3" /> Add Filter
                                    </Button>
                                </div>
                            )}
                        </div>

                        {/* 3. Sorting */}
                        <div className="rounded-lg border p-2.5">
                            <button type="button" onClick={() => toggleSection('sorting')} className="flex w-full items-center justify-between text-xs font-semibold">
                                <span>3. Sorting</span>
                                {openSections.sorting ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                            </button>
                            {openSections.sorting && (
                                <div className="mt-2.5 grid grid-cols-2 gap-1.5">
                                    <select className="h-8 rounded border bg-background px-1.5 text-xs" value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
                                        <option value="">Default</option>
                                        {activeDataset.fields.map((f) => (
                                            <option key={f.id} value={f.id}>{f.label}</option>
                                        ))}
                                    </select>
                                    <select className="h-8 rounded border bg-background px-1.5 text-xs" value={sortDir} onChange={(e) => setSortDir(e.target.value)}>
                                        <option value="desc">Descending</option>
                                        <option value="asc">Ascending</option>
                                    </select>
                                </div>
                            )}
                        </div>

                        {/* 4. Visualization */}
                        <div className="rounded-lg border p-2.5">
                            <button type="button" onClick={() => toggleSection('visualization')} className="flex w-full items-center justify-between text-xs font-semibold">
                                <span>4. Visualization</span>
                                {openSections.visualization ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                            </button>
                            {openSections.visualization && (
                                <div className="mt-2.5 grid grid-cols-3 gap-1.5">
                                    {(['table', 'bar', 'kpi'] as const).map((vt) => (
                                        <button
                                            key={vt}
                                            type="button"
                                            onClick={() => setChartType(vt)}
                                            className={`rounded border py-1.5 text-[11px] font-medium uppercase ${
                                                chartType === vt ? 'border-emerald-600 bg-emerald-600 text-white' : 'hover:bg-muted'
                                            }`}
                                        >
                                            {vt}
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            {/* Bottom Status & Action Bar */}
            <div className="mx-4 mb-4 flex flex-col gap-2 rounded-xl border bg-card px-4 py-2.5 text-xs sm:flex-row sm:items-center sm:justify-between md:mx-6">
                <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-emerald-500" />
                    <span className="font-medium">Report ready · {selectedFields.length} selected fields</span>
                    {savedNotice && <Badge variant="outline" className="text-emerald-600">{savedNotice}</Badge>}
                </div>
                <div className="flex flex-wrap gap-2">
                    <Button variant="outline" size="sm" onClick={() => handleDatasetChange(datasets[0].id)}>Reset</Button>
                    <Button variant="outline" size="sm" onClick={() => setShowSaveModal(true)}>Save Report</Button>
                    <Button size="sm" className="bg-emerald-600 text-white hover:bg-emerald-700" onClick={() => runReport(1)}>
                        <Play className="mr-1.5 h-3.5 w-3.5" /> Run Report
                    </Button>
                </div>
            </div>

            {/* Templates Modal */}
            {showTemplates && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                    <div className="w-full max-w-2xl overflow-hidden rounded-2xl border bg-card shadow-xl">
                        <div className="flex items-center justify-between bg-emerald-800 px-5 py-4 text-white">
                            <div>
                                <h2 className="text-base font-semibold">Report Template Library</h2>
                                <p className="text-xs text-emerald-100">Start with a ready-to-use report configuration</p>
                            </div>
                            <button type="button" onClick={() => setShowTemplates(false)} className="text-emerald-100 hover:text-white">
                                <X className="h-4 w-4" />
                            </button>
                        </div>
                        <div className="p-5">
                            <div className="relative mb-4">
                                <Search className="absolute top-2.5 left-3 h-4 w-4 text-muted-foreground" />
                                <Input
                                    placeholder="Search report templates..."
                                    value={templateSearch}
                                    onChange={(e) => setTemplateSearch(e.target.value)}
                                    className="pl-9"
                                />
                            </div>
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                {templates
                                    .filter((t) => !templateSearch || t.title.toLowerCase().includes(templateSearch.toLowerCase()))
                                    .map((t) => (
                                        <div key={t.id} className="flex flex-col justify-between rounded-xl border p-3">
                                            <div>
                                                <div className="mb-2 flex h-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                                                    <BarChart3 className="h-4 w-4" />
                                                </div>
                                                <div className="font-semibold text-sm">{t.title}</div>
                                                <p className="mt-1 text-xs text-muted-foreground">{t.description}</p>
                                            </div>
                                            <Button size="sm" className="mt-3 bg-emerald-700 text-white hover:bg-emerald-800" onClick={() => applyTemplate(t)}>
                                                Use Template
                                            </Button>
                                        </div>
                                    ))}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Save Custom Report Modal */}
            {showSaveModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                    <div className="w-full max-w-lg overflow-hidden rounded-2xl border bg-card shadow-xl">
                        <div className="flex items-center justify-between bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-4 text-white">
                            <div>
                                <h2 className="text-base font-semibold">Save Custom Report</h2>
                                <p className="text-xs text-indigo-100">Save this configuration for future reporting</p>
                            </div>
                            <button type="button" onClick={() => setShowSaveModal(false)} className="text-indigo-100 hover:text-white">
                                <X className="h-4 w-4" />
                            </button>
                        </div>
                        <div className="space-y-3 p-5 text-xs">
                            <div>
                                <label className="mb-1 block font-medium">Report Name</label>
                                <Input value={reportName} onChange={(e) => setReportName(e.target.value)} />
                            </div>
                            <div>
                                <label className="mb-1 block font-medium">Description</label>
                                <Input value={saveDescription} onChange={(e) => setSaveDescription(e.target.value)} />
                            </div>
                            <div className="space-y-1.5">
                                <label className="block font-medium">Visibility</label>
                                <button
                                    type="button"
                                    onClick={() => setSaveVisibility('private')}
                                    className={`w-full rounded-lg border p-2.5 text-left ${saveVisibility === 'private' ? 'border-emerald-600 bg-emerald-50/50 dark:bg-emerald-950/30' : ''}`}
                                >
                                    <div className="font-semibold">Private Report</div>
                                    <div className="text-muted-foreground">Available only to your account</div>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setSaveVisibility('shared')}
                                    className={`w-full rounded-lg border p-2.5 text-left ${saveVisibility === 'shared' ? 'border-emerald-600 bg-emerald-50/50 dark:bg-emerald-950/30' : ''}`}
                                >
                                    <div className="font-semibold">Shared Business Report</div>
                                    <div className="text-muted-foreground">Available to authorized business users</div>
                                </button>
                            </div>
                            <label className="flex items-center gap-2 pt-1">
                                <input type="checkbox" checked={saveFavorite} onChange={(e) => setSaveFavorite(e.target.checked)} />
                                <span>Add to Favorite Reports</span>
                            </label>
                            <div className="rounded-lg border bg-muted/30 p-3 space-y-1">
                                <div className="font-semibold">Configuration Summary</div>
                                <div className="flex justify-between"><span>Dataset</span><span>{activeDataset.label}</span></div>
                                <div className="flex justify-between"><span>Selected Fields</span><span>{selectedFields.length}</span></div>
                                <div className="flex justify-between"><span>Visualization</span><span className="uppercase">{chartType}</span></div>
                            </div>
                            <div className="flex justify-end gap-2 pt-2">
                                <Button variant="outline" size="sm" onClick={() => setShowSaveModal(false)}>Cancel</Button>
                                <Button
                                    size="sm"
                                    className="bg-emerald-700 text-white hover:bg-emerald-800"
                                    onClick={() => {
                                        setSavedNotice('Configuration saved');
                                        setShowSaveModal(false);
                                    }}
                                >
                                    Save Report
                                </Button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </AppLayout>
    );
}
