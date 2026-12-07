import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Activity, Clock, Copy, GitCompare, Link2, Shield, Terminal, User } from 'lucide-react';
import { useEffect, useState } from 'react';

export interface ActivityEventRow {
    id: number;
    reference: string;
    action: string;
    label: string;
    label_bn: string;
    category: string;
    category_label: string;
    result: 'successful' | 'failed' | 'denied' | 'pending' | string;
    actor_name: string;
    actor_email: string | null;
    is_authenticated_actor: boolean;
    resource_type: string | null;
    resource_id: string | null;
    details: string | null;
    reason: string | null;
    masked_ip: string;
    correlation_id: string | null;
    created_at: string;
}

interface Props {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    event: ActivityEventRow | null;
}

export default function EventDetailsModal({ open, onOpenChange, event }: Props) {
    const [loading, setLoading] = useState(false);
    const [data, setData] = useState<any>(null);
    const [tab, setTab] = useState<'overview' | 'actor' | 'changes' | 'related' | 'technical'>('overview');

    useEffect(() => {
        if (!open || !event) return;
        setTab('overview');
        setLoading(true);
        fetch(`/admin/activity/${event.id}`, { headers: { Accept: 'application/json' } })
            .then((r) => r.json())
            .then((d) => setData(d))
            .catch(() => setData(null))
            .finally(() => setLoading(false));
    }, [open, event?.id]);

    if (!event) return null;

    const ev: ActivityEventRow = data?.event ?? event;
    const previous = data?.changes?.previous;
    const nextState = data?.changes?.new;
    const related: ActivityEventRow[] = data?.related_events ?? [];
    const technical = data?.technical ?? {};

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="flex max-h-[92dvh] w-[min(94vw,1100px)] max-w-none flex-col overflow-hidden p-0">
                <DialogHeader className="shrink-0 bg-gradient-to-r from-[#1E1B4B] via-[#3730A3] to-[#6366F1] px-6 py-5 text-white">
                    <div className="flex flex-wrap items-center justify-between gap-3 pr-8">
                        <div className="flex items-center gap-3">
                            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/15">
                                <Activity className="h-5 w-5" />
                            </div>
                            <div>
                                <div className="flex items-center gap-2">
                                    <DialogTitle className="text-xl font-semibold text-white">{ev.label}</DialogTitle>
                                    <Badge variant="secondary" className="bg-white/20 text-white border-0 capitalize">
                                        {ev.result}
                                    </Badge>
                                </div>
                                <p className="text-xs text-indigo-100 font-mono">
                                    {ev.reference} · {new Date(ev.created_at).toLocaleString()}
                                </p>
                            </div>
                        </div>
                        <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            onClick={() => navigator.clipboard?.writeText(ev.reference)}
                        >
                            <Copy className="mr-1.5 h-3.5 w-3.5" /> Copy Reference
                        </Button>
                    </div>
                </DialogHeader>

                <div className="min-h-0 flex-1 overflow-y-auto p-6 space-y-4">
                    <div className="flex flex-wrap gap-1 rounded-lg border bg-muted/40 p-1">
                        {[
                            { key: 'overview', label: 'Overview', icon: Shield },
                            { key: 'actor', label: 'Actor & Context', icon: User },
                            { key: 'changes', label: 'Changes', icon: GitCompare },
                            { key: 'related', label: `Related (${related.length})`, icon: Link2 },
                            { key: 'technical', label: 'Technical Details', icon: Terminal },
                        ].map((t) => {
                            const Icon = t.icon;
                            return (
                                <button
                                    key={t.key}
                                    type="button"
                                    onClick={() => setTab(t.key as any)}
                                    className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
                                        tab === t.key ? 'bg-background shadow-sm' : 'text-muted-foreground'
                                    }`}
                                >
                                    <Icon className="h-3.5 w-3.5" /> {t.label}
                                </button>
                            );
                        })}
                    </div>

                    {loading ? (
                        <div className="py-12 text-center text-sm text-muted-foreground">Loading event details...</div>
                    ) : (
                        <>
                            {tab === 'overview' && (
                                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 rounded-xl border p-4 text-xs">
                                    <div>
                                        <div className="text-muted-foreground">Event Reference</div>
                                        <div className="font-mono font-semibold mt-0.5">{ev.reference}</div>
                                    </div>
                                    <div>
                                        <div className="text-muted-foreground">Category</div>
                                        <div className="font-medium mt-0.5">{ev.category_label}</div>
                                    </div>
                                    <div>
                                        <div className="text-muted-foreground">Actor</div>
                                        <div className="font-medium mt-0.5">{ev.actor_name}</div>
                                    </div>
                                    <div>
                                        <div className="text-muted-foreground">Resource</div>
                                        <div className="font-medium mt-0.5">
                                            {ev.resource_type ? `${ev.resource_type} #${ev.resource_id ?? '—'}` : '—'}
                                        </div>
                                    </div>
                                    <div className="sm:col-span-2">
                                        <div className="text-muted-foreground">Recorded Description</div>
                                        <div className="mt-0.5">{ev.details || '—'}</div>
                                    </div>
                                    {ev.reason && (
                                        <div className="sm:col-span-2">
                                            <div className="text-muted-foreground">Recorded Reason</div>
                                            <div className="mt-0.5 text-indigo-300">{ev.reason}</div>
                                        </div>
                                    )}
                                </div>
                            )}

                            {tab === 'actor' && (
                                <div className="rounded-xl border p-4 space-y-2 text-xs">
                                    <div className="flex justify-between">
                                        <span className="text-muted-foreground">Actor Identity</span>
                                        <span className="font-medium">{ev.actor_name}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-muted-foreground">Authenticated Actor</span>
                                        <span>{ev.is_authenticated_actor ? 'Yes' : 'No (Unauthenticated)'}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-muted-foreground">Masked Network IP</span>
                                        <span className="font-mono">{ev.masked_ip}</span>
                                    </div>
                                </div>
                            )}

                            {tab === 'changes' && (
                                !previous && !nextState ? (
                                    <div className="rounded-xl border border-dashed p-6 text-center text-xs text-muted-foreground">
                                        No configuration changes associated with this event.
                                    </div>
                                ) : (
                                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 text-xs">
                                        <div className="rounded-xl border border-rose-500/30 bg-[#4C0519]/40 p-4">
                                            <div className="font-semibold text-rose-200 mb-2">Previous Safe Value</div>
                                            <pre className="overflow-x-auto whitespace-pre-wrap font-mono text-[11px] text-rose-100">
                                                {JSON.stringify(previous, null, 2)}
                                            </pre>
                                        </div>
                                        <div className="rounded-xl border border-emerald-500/30 bg-[#064E3B]/40 p-4">
                                            <div className="font-semibold text-emerald-200 mb-2">New Safe Value</div>
                                            <pre className="overflow-x-auto whitespace-pre-wrap font-mono text-[11px] text-emerald-100">
                                                {JSON.stringify(nextState, null, 2)}
                                            </pre>
                                        </div>
                                    </div>
                                )
                            )}

                            {tab === 'related' && (
                                related.length === 0 ? (
                                    <div className="rounded-xl border border-dashed p-6 text-center text-xs text-muted-foreground">
                                        No correlated events linked to this operation.
                                    </div>
                                ) : (
                                    <div className="space-y-2">
                                        {related.map((r) => (
                                            <div key={r.id} className="flex items-center justify-between rounded-xl border p-3 text-xs">
                                                <div>
                                                    <div className="font-semibold">{r.label}</div>
                                                    <div className="text-muted-foreground">{r.reference}</div>
                                                </div>
                                                <span className="text-muted-foreground flex items-center gap-1">
                                                    <Clock className="h-3 w-3" />
                                                    {new Date(r.created_at).toLocaleString()}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                )
                            )}

                            {tab === 'technical' && (
                                <div className="rounded-xl border p-4 space-y-2 text-xs font-mono">
                                    <div className="flex justify-between">
                                        <span className="text-muted-foreground">Stored Event ID</span>
                                        <span>{technical.stored_id ?? ev.id}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-muted-foreground">Raw Action Key</span>
                                        <span>{technical.raw_action ?? ev.action}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-muted-foreground">Source Module</span>
                                        <span>{technical.source_module ?? 'SaaSAdmin'}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-muted-foreground">Correlation ID</span>
                                        <span>{technical.correlation_id ?? ev.correlation_id ?? '—'}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-muted-foreground">Canonical Timestamp</span>
                                        <span>{technical.canonical_timestamp ?? ev.created_at}</span>
                                    </div>
                                </div>
                            )}
                        </>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
}
