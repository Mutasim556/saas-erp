import { useState } from 'react';
import { Head, Link } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { MetricCard, MetricCardGrid } from '@/components/MetricCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
    Bookmark,
    RefreshCw,
    LayoutTemplate,
    Plus,
    User,
    Share2,
    Star,
    Clock,
    Archive,
    Search,
    ArrowUpRight,
} from 'lucide-react';

interface TemplateItem {
    id: string;
    title: string;
    category: string;
    description: string;
    href: string;
}

const TABS = [
    { id: 'all', label: 'All Saved Reports' },
    { id: 'mine', label: 'My Reports' },
    { id: 'shared', label: 'Shared Reports' },
    { id: 'favorites', label: 'Favorites' },
    { id: 'recent', label: 'Recently Used' },
    { id: 'templates', label: 'Templates' },
    { id: 'archived', label: 'Archived' },
];

export default function SavedReportsIndex({ templates }: { templates: TemplateItem[] }) {
    const [activeTab, setActiveTab] = useState('all');
    const [search, setSearch] = useState('');

    const filteredTemplates = templates.filter(
        (t) =>
            !search ||
            t.title.toLowerCase().includes(search.toLowerCase()) ||
            t.description.toLowerCase().includes(search.toLowerCase())
    );

    return (
        <AppLayout breadcrumbs={[{ title: 'Grocery', href: '/grocery' }, { title: 'Saved Reports', href: '/grocery/reports/saved' }]}>
            <Head title="Saved Reports & Templates" />

            <div className="space-y-5 p-4 md:p-6">
                {/* Header */}
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-3">
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
                            <Bookmark className="h-5 w-5" />
                        </div>
                        <div>
                            <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Saved Reports & Templates</h1>
                            <p className="text-xs text-muted-foreground sm:text-sm">
                                Manage reusable report configurations, favorites and business report templates.
                            </p>
                        </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <Button variant="outline" size="sm" onClick={() => window.location.reload()}>
                            <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
                            Refresh
                        </Button>
                        <Button variant="outline" size="sm" onClick={() => setActiveTab('templates')}>
                            <LayoutTemplate className="mr-1.5 h-3.5 w-3.5" />
                            Browse Templates
                        </Button>
                        <Link href="/grocery/reports/builder/create">
                            <Button size="sm" className="bg-emerald-600 text-white hover:bg-emerald-700">
                                <Plus className="mr-1.5 h-3.5 w-3.5" />
                                Create Custom Report
                            </Button>
                        </Link>
                    </div>
                </div>

                {/* 6 KPI Cards */}
                <MetricCardGrid className="grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
                    <MetricCard title="Total Saved Reports" value="0" subtitle="Active configurations" icon={Bookmark} variant="indigo" />
                    <MetricCard title="My Reports" value="0" subtitle="Personal configurations" icon={User} variant="blue" />
                    <MetricCard title="Shared Reports" value="0" subtitle="Team-accessible" icon={Share2} variant="teal" />
                    <MetricCard title="Favorite Reports" value="0" subtitle="Starred reports" icon={Star} variant="amber" />
                    <MetricCard title="Recently Used" value="0" subtitle="Executed recently" icon={Clock} variant="emerald" />
                    <MetricCard title="Archived Reports" value="0" subtitle="Inactive configurations" icon={Archive} variant="violet" />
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

                {/* Filter Bar */}
                <div className="flex flex-col gap-3 rounded-xl border bg-card p-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="relative w-full sm:w-80">
                        <Search className="absolute top-2.5 left-2.5 h-4 w-4 text-muted-foreground" />
                        <Input
                            placeholder="Search report name..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="h-9 pl-8"
                        />
                    </div>
                    <Button variant="outline" size="sm" onClick={() => setSearch('')}>Reset</Button>
                </div>

                {/* Tab Content */}
                {activeTab === 'templates' ? (
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                        {filteredTemplates.map((t) => (
                            <div key={t.id} className="flex flex-col justify-between rounded-xl border bg-card p-4 shadow-sm">
                                <div>
                                    <Badge variant="outline">{t.category}</Badge>
                                    <h3 className="mt-2 text-base font-semibold">{t.title}</h3>
                                    <p className="mt-1 text-xs text-muted-foreground">{t.description}</p>
                                </div>
                                <div className="mt-4 flex justify-end gap-2">
                                    <Link href={t.href}>
                                        <Button size="sm" variant="outline">
                                            Open <ArrowUpRight className="ml-1 h-3.5 w-3.5" />
                                        </Button>
                                    </Link>
                                    <Link href="/grocery/reports/builder/create">
                                        <Button size="sm" className="bg-emerald-600 text-white hover:bg-emerald-700">
                                            Use Template
                                        </Button>
                                    </Link>
                                </div>
                            </div>
                        ))}
                    </div>
                ) : (
                    <div className="flex flex-col items-center justify-center rounded-xl border bg-card py-14 text-center">
                        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
                            <Bookmark className="h-6 w-6" />
                        </div>
                        <h2 className="mt-3 text-base font-semibold">No Saved Reports Yet</h2>
                        <p className="mt-1 max-w-md text-xs text-muted-foreground">
                            Create a custom report configuration in the Report Builder or start from an approved report template.
                        </p>
                        <div className="mt-4 flex flex-wrap justify-center gap-2">
                            <Button variant="outline" size="sm" onClick={() => setActiveTab('templates')}>
                                Browse Templates
                            </Button>
                            <Link href="/grocery/reports/builder/create">
                                <Button size="sm" className="bg-emerald-600 text-white hover:bg-emerald-700">
                                    <Plus className="mr-1.5 h-3.5 w-3.5" />
                                    Create a Custom Report
                                </Button>
                            </Link>
                        </div>
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
