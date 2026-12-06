import { useState } from 'react';
import { Head, Link } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { MetricCard, MetricCardGrid } from '@/components/MetricCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { BarChart3, Plus, Download, Search, Star, ArrowUpRight, FileSpreadsheet } from 'lucide-react';

interface ReportItem {
    id: string;
    title: string;
    category: string;
    description: string;
    href: string;
}

export default function ReportCenterIndex({ reports }: { reports: ReportItem[] }) {
    const [search, setSearch] = useState('');
    const [category, setCategory] = useState('All');
    const [favorites, setFavorites] = useState<string[]>([]);

    const categories = ['All', ...Array.from(new Set(reports.map((r) => r.category)))];
    const filtered = reports.filter((r) => {
        const matchCat = category === 'All' || r.category === category;
        const matchSearch =
            !search ||
            r.title.toLowerCase().includes(search.toLowerCase()) ||
            r.description.toLowerCase().includes(search.toLowerCase());
        return matchCat && matchSearch;
    });

    const toggleFav = (id: string) => {
        setFavorites((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    };

    return (
        <AppLayout breadcrumbs={[{ title: 'Grocery', href: '/grocery' }, { title: 'Report Center', href: '/grocery/reports' }]}>
            <Head title="Business Report Center" />
            <div className="space-y-5 p-4 md:p-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-3">
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
                            <BarChart3 className="h-5 w-5" />
                        </div>
                        <div>
                            <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Business Report Center</h1>
                            <p className="text-xs text-muted-foreground sm:text-sm">
                                Access, customize and export your business reports from one workspace.
                            </p>
                        </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        <Link href="/grocery/reports/exports">
                            <Button variant="outline" size="sm">
                                <Download className="mr-1.5 h-3.5 w-3.5" />
                                Export Center
                            </Button>
                        </Link>
                        <Link href="/grocery/reports/builder/create">
                            <Button size="sm" className="bg-emerald-600 text-white hover:bg-emerald-700">
                                <Plus className="mr-1.5 h-3.5 w-3.5" />
                                New Custom Report
                            </Button>
                        </Link>
                    </div>
                </div>

                <MetricCardGrid className="grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
                    <MetricCard title="Available Reports" value={String(reports.length)} subtitle="Standard ERP modules" icon={BarChart3} variant="blue" />
                    <MetricCard title="Favorite Reports" value={String(favorites.length)} subtitle="Pinned in session" icon={Star} variant="amber" />
                    <MetricCard title="Report Categories" value={String(categories.length - 1)} subtitle="Functional domains" icon={FileSpreadsheet} variant="emerald" />
                    <MetricCard title="Custom Builder" value="Ready" subtitle="3 approved datasets" icon={Plus} variant="indigo" />
                </MetricCardGrid>

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                        {categories.map((cat) => (
                            <button
                                key={cat}
                                type="button"
                                onClick={() => setCategory(cat)}
                                className={`shrink-0 rounded-lg border px-3 py-1.5 text-xs font-medium ${
                                    category === cat ? 'border-emerald-600 bg-emerald-600 text-white' : 'bg-card hover:bg-muted'
                                }`}
                            >
                                {cat}
                            </button>
                        ))}
                    </div>
                    <div className="relative w-full sm:w-72">
                        <Search className="absolute top-2.5 left-2.5 h-4 w-4 text-muted-foreground" />
                        <Input
                            placeholder="Search reports..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="h-9 pl-8"
                        />
                    </div>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {filtered.map((r) => (
                        <div key={r.id} className="flex flex-col justify-between rounded-xl border bg-card p-4 shadow-sm">
                            <div>
                                <div className="flex items-start justify-between gap-2">
                                    <Badge variant="outline">{r.category}</Badge>
                                    <button type="button" onClick={() => toggleFav(r.id)} className="text-muted-foreground hover:text-amber-500">
                                        <Star className={`h-4 w-4 ${favorites.includes(r.id) ? 'fill-amber-400 text-amber-500' : ''}`} />
                                    </button>
                                </div>
                                <h3 className="mt-2 text-base font-semibold">{r.title}</h3>
                                <p className="mt-1 text-xs text-muted-foreground">{r.description}</p>
                            </div>
                            <div className="mt-4 flex justify-end">
                                <Link href={r.href}>
                                    <Button size="sm" variant="outline">
                                        Open Report
                                        <ArrowUpRight className="ml-1.5 h-3.5 w-3.5" />
                                    </Button>
                                </Link>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </AppLayout>
    );
}
