import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { Head, Link, router } from '@inertiajs/react';
import { Building2, Plus, Search } from 'lucide-react';
import { useMemo, useState } from 'react';

interface BusinessItem {
    id: number;
    name: string;
    name_bn: string | null;
    slug: string;
    email: string | null;
    phone: string | null;
    logo_url: string | null;
    status: string;
    role: string;
    currency: string;
    timezone: string;
    is_active_context: boolean;
}

const breadcrumbs: BreadcrumbItem[] = [{ title: 'My Businesses', href: '/businesses' }];

export default function BusinessesIndex({ businesses }: { businesses: BusinessItem[] }) {
    const [search, setSearch] = useState('');

    const filtered = useMemo(() => {
        const q = search.trim().toLowerCase();
        if (!q) return businesses;
        return businesses.filter((b) => b.name.toLowerCase().includes(q) || b.slug.toLowerCase().includes(q));
    }, [businesses, search]);

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="My Businesses" />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">My Businesses</h1>
                        <p className="text-sm text-muted-foreground">Manage and switch between your businesses.</p>
                    </div>
                    <Button asChild size="sm" className="gap-1.5 self-start">
                        <Link href={route('business.create')}>
                            <Plus className="size-4" aria-hidden="true" />
                            <span>Create Business</span>
                        </Link>
                    </Button>
                </div>

                <div className="relative max-w-sm">
                    <Search className="absolute top-2.5 left-3 size-4 text-muted-foreground" aria-hidden="true" />
                    <Input
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search businesses..."
                        className="pl-9"
                    />
                </div>

                {filtered.length === 0 ? (
                    <Card>
                        <CardContent className="flex flex-col items-center justify-center py-10 text-center">
                            <Building2 className="mb-3 size-8 text-muted-foreground" aria-hidden="true" />
                            <p className="text-sm font-medium">No businesses found</p>
                            <p className="mt-1 text-xs text-muted-foreground">Create a business to get started.</p>
                        </CardContent>
                    </Card>
                ) : (
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                        {filtered.map((b) => (
                            <Card key={b.id} className="flex flex-col justify-between">
                                <CardHeader className="pb-3">
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="min-w-0">
                                            <CardTitle className="truncate text-base">{b.name}</CardTitle>
                                            {b.name_bn && (
                                                <CardDescription className="truncate">{b.name_bn}</CardDescription>
                                            )}
                                        </div>
                                        <Badge variant={b.status === 'active' ? 'secondary' : 'outline'}>
                                            {b.status}
                                        </Badge>
                                    </div>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                    <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                                        <Badge variant="outline">{b.role}</Badge>
                                        {b.is_active_context && (
                                            <Badge className="bg-[var(--grocery-primary)] text-white">Active</Badge>
                                        )}
                                    </div>
                                    <div className="flex flex-wrap gap-2 pt-1">
                                        {b.status === 'active' && (
                                            <Button
                                                size="sm"
                                                variant={b.is_active_context ? 'secondary' : 'default'}
                                                onClick={() => router.post(route('business.switch', b.id))}
                                            >
                                                {b.is_active_context ? 'Open Workspace' : 'Switch'}
                                            </Button>
                                        )}
                                        <Button size="sm" variant="outline" asChild>
                                            <Link href={route('business.show', b.id)}>Details</Link>
                                        </Button>
                                    </div>
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
