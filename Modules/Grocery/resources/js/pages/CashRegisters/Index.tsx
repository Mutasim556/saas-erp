import { FinancialWorkspaceDialog } from '@/components/FinancialWorkspaceDialog';
import { MetricCard, MetricCardGrid } from '@/components/MetricCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SearchableSelect } from '@/components/ui/searchable-select';
import { Head, Link, router } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowDownLeft,
    ArrowUpRight,
    CheckCircle2,
    Clock,
    History,
    Lock,
    Monitor,
    Plus,
    Settings2,
    Unlock,
    Wallet,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatBdt } from '../../components/pos/PosTypes';
import GroceryLayout from '../../layouts/GroceryLayout';

interface ShiftRow {
    id: number;
    shift_ref: string;
    status: string;
    opening_cash: string | number;
    cash_in_total: string | number;
    cash_out_total: string | number;
    expected_closing_cash: string | number;
    opened_at: string;
    register?: { id: number; name: string; code: string } | null;
    cashier_id: number;
    cashier?: { id: number; name: string } | null;
}

interface RegisterRow {
    id: number;
    name: string;
    code: string;
    status: string;
    shop_id: number | null;
    default_opening_float: string | number;
    is_active: boolean;
    active_shift?: ShiftRow | null;
}

interface Props {
    registers: RegisterRow[];
    activeShopId: number | null;
    canManage: boolean;
    actorId: number;
    openShifts: ShiftRow[];
    kpis: {
        totalRegisters: number;
        openShifts: number;
        expectedDrawerCash: number;
        cashReceived: number;
        cashPaidOut: number;
        unresolvedDifferences: number;
    };
    shops: Array<{ id: number; name: string }>;
    accounts: Array<{ id: number; name: string; account_type: string; current_balance: string | number }>;
}

const BDT_DENOMINATIONS = [1000, 500, 200, 100, 50, 20, 10, 5, 2, 1, 0.5, 0.25, 0.1, 0.05, 0.01];

export default function CashRegistersIndex({ registers, openShifts, kpis, activeShopId, canManage, actorId }: Props) {
    const [error, setError] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [movementRequestId, setMovementRequestId] = useState('');
    const availableRegisters = registers.filter(
        (register) =>
            register.is_active && register.status === 'available' && (register.shop_id === null ? canManage : register.shop_id === activeShopId),
    );
    // Open Shift Modal
    const [openModal, setOpenModal] = useState(false);
    const [selectedRegisterId, setSelectedRegisterId] = useState<string>(availableRegisters[0] ? String(availableRegisters[0].id) : '');
    const [openingSource, setOpeningSource] = useState('carried_forward');
    const [denomCounts, setDenomCounts] = useState<Record<number, number>>({});
    const [openingNotes, setOpeningNotes] = useState('');

    // Cash In / Out Modal
    const [cashModal, setCashModal] = useState<{ shift: ShiftRow; direction: 'in' | 'out' } | null>(null);
    const [cashAmount, setCashAmount] = useState('');
    const [cashReason, setCashReason] = useState('');

    // Close Shift Modal
    const [closeModalShift, setCloseModalShift] = useState<ShiftRow | null>(null);
    const [closeDenoms, setCloseDenoms] = useState<Record<number, number>>({});
    const [closeDisposition, setCloseDisposition] = useState('retain_float');
    const [closeNotes, setCloseNotes] = useState('');

    const openingTotal = useMemo(
        () => BDT_DENOMINATIONS.reduce((sum, d) => sum + Math.round(d * 100) * (denomCounts[d] || 0), 0) / 100,
        [denomCounts],
    );

    const closingCountedTotal = useMemo(
        () => BDT_DENOMINATIONS.reduce((sum, d) => sum + Math.round(d * 100) * (closeDenoms[d] || 0), 0) / 100,
        [closeDenoms],
    );

    const handleOpenShift = () => {
        if (!selectedRegisterId) return;
        router.post(
            '/grocery/cash-registers/shifts/open',
            {
                cash_register_id: Number(selectedRegisterId),
                opening_cash: openingTotal,
                opening_source: openingSource,
                denominations: denomCounts,
                notes: openingNotes || undefined,
            },
            {
                preserveScroll: true,
                onStart: () => {
                    setError('');
                    setSubmitting(true);
                },
                onError: (errors) => setError(Object.values(errors).join(' ')),
                onFinish: () => setSubmitting(false),
                onSuccess: () => {
                    setOpenModal(false);
                    setDenomCounts({});
                    setOpeningNotes('');
                },
            },
        );
    };

    const handleCashMovement = () => {
        if (!cashModal || !cashAmount || !cashReason) return;
        const url =
            cashModal.direction === 'in'
                ? `/grocery/cash-registers/shifts/${cashModal.shift.id}/cash-in`
                : `/grocery/cash-registers/shifts/${cashModal.shift.id}/cash-out`;

        router.post(
            url,
            { amount: cashAmount, reason: cashReason, request_id: movementRequestId },
            {
                preserveScroll: true,
                onStart: () => {
                    setError('');
                    setSubmitting(true);
                },
                onError: (errors) => setError(Object.values(errors).join(' ')),
                onFinish: () => setSubmitting(false),
                onSuccess: () => {
                    setCashModal(null);
                    setCashAmount('');
                    setCashReason('');
                },
            },
        );
    };

    const handleCloseShift = () => {
        if (!closeModalShift) return;
        router.post(
            `/grocery/cash-registers/shifts/${closeModalShift.id}/close`,
            {
                counted_closing_cash: closingCountedTotal,
                closing_disposition: closeDisposition,
                denominations: closeDenoms,
                notes: closeNotes || undefined,
            },
            {
                preserveScroll: true,
                onStart: () => {
                    setError('');
                    setSubmitting(true);
                },
                onError: (errors) => setError(Object.values(errors).join(' ')),
                onFinish: () => setSubmitting(false),
                onSuccess: () => {
                    setCloseModalShift(null);
                    setCloseDenoms({});
                    setCloseNotes('');
                },
            },
        );
    };

    return (
        <GroceryLayout
            breadcrumbs={[
                { title: 'Grocery ERP', href: '/grocery' },
                { title: 'Cash Registers', href: '/grocery/cash-registers' },
            ]}
        >
            <Head title="Cash Registers & Cashier Shifts" />

            <div className="space-y-6 p-4 md:p-6">
                {/* Header */}
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-100 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400">
                            <Monitor className="h-5 w-5" />
                        </div>
                        <div>
                            <h1 className="text-2xl font-bold tracking-tight">Cash Registers & Cashier Shifts</h1>
                            <p className="text-muted-foreground text-sm">
                                Monitor physical cash custody, active cashier sessions, cash movements, and shift reconciliation.
                            </p>
                        </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        {canManage && (
                            <Button variant="outline" asChild>
                                <Link href="/grocery/cash-registers/registers">
                                    <Settings2 className="mr-2 h-4 w-4" />
                                    Manage Registers
                                </Link>
                            </Button>
                        )}
                        <Button variant="outline" asChild>
                            <Link href="/grocery/cash-registers/movements">
                                <Wallet className="mr-2 h-4 w-4" />
                                Cash Movements
                            </Link>
                        </Button>
                        <Button variant="outline" asChild>
                            <Link href="/grocery/cash-registers/history">
                                <History className="mr-2 h-4 w-4" />
                                Shift History
                            </Link>
                        </Button>
                        <Button
                            disabled={availableRegisters.length === 0}
                            onClick={() => {
                                setSelectedRegisterId(availableRegisters[0] ? String(availableRegisters[0].id) : '');
                                setError('');
                                setOpenModal(true);
                            }}
                        >
                            <Unlock className="mr-2 h-4 w-4" />
                            Open Register
                        </Button>
                    </div>
                </div>

                {/* 6 Colorful KPI Cards (3x2) */}
                <MetricCardGrid columns={3} className="sm:grid-cols-2 lg:grid-cols-3">
                    <MetricCard
                        title="Total Registers"
                        value={String(kpis.totalRegisters)}
                        subtitle="Configured authorized cash registers"
                        icon={Monitor}
                        color="indigo"
                    />
                    <MetricCard
                        title="Open Shifts"
                        value={String(kpis.openShifts)}
                        subtitle="Currently operating cashier shifts"
                        icon={CheckCircle2}
                        color="emerald"
                    />
                    <MetricCard
                        title="Expected Drawer Cash"
                        value={formatBdt(kpis.expectedDrawerCash)}
                        subtitle="Expected physical cash in active drawers"
                        icon={Wallet}
                        color="blue"
                    />
                    <MetricCard
                        title="Cash Received"
                        value={formatBdt(kpis.cashReceived)}
                        subtitle="Confirmed cash inflows in active shifts"
                        icon={ArrowDownLeft}
                        color="violet"
                    />
                    <MetricCard
                        title="Cash Paid Out"
                        value={formatBdt(kpis.cashPaidOut)}
                        subtitle="Confirmed cash outflows in active shifts"
                        icon={ArrowUpRight}
                        color="amber"
                    />
                    <MetricCard
                        title="Unresolved Differences"
                        value={String(kpis.unresolvedDifferences)}
                        subtitle="Closed shifts with shortage or overage"
                        icon={AlertTriangle}
                        color="rose"
                    />
                </MetricCardGrid>

                {/* Empty States or Active Shifts */}
                {registers.length === 0 ? (
                    <Card>
                        <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                            <Monitor className="text-muted-foreground mb-3 h-10 w-10" />
                            <h3 className="text-lg font-semibold">Set Up Your First Cash Register</h3>
                            <p className="text-muted-foreground mt-1 max-w-md text-sm">
                                Create a physical cash register counter to begin tracking cashier shifts and drawer custody.
                            </p>
                            {canManage && (
                                <Button className="mt-4" asChild>
                                    <Link href="/grocery/cash-registers/registers">
                                        <Plus className="mr-2 h-4 w-4" />
                                        Create Register
                                    </Link>
                                </Button>
                            )}
                        </CardContent>
                    </Card>
                ) : openShifts.length === 0 ? (
                    <Card>
                        <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                            <Clock className="text-muted-foreground mb-3 h-10 w-10" />
                            <h3 className="text-lg font-semibold">No Active Cashier Shifts</h3>
                            <p className="text-muted-foreground mt-1 max-w-md text-sm">Open an available cash register to start a cashier shift.</p>
                            <Button
                                className="mt-4"
                                disabled={availableRegisters.length === 0}
                                onClick={() => {
                                    setSelectedRegisterId(availableRegisters[0] ? String(availableRegisters[0].id) : '');
                                    setError('');
                                    setOpenModal(true);
                                }}
                            >
                                <Unlock className="mr-2 h-4 w-4" />
                                Open Register
                            </Button>
                        </CardContent>
                    </Card>
                ) : (
                    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                        {openShifts.map((shift) => (
                            <Card key={shift.id} className="border-emerald-500/30">
                                <CardHeader className="pb-2">
                                    <div className="flex items-center justify-between">
                                        <CardTitle className="text-base">
                                            {shift.register?.name} ({shift.register?.code})
                                        </CardTitle>
                                        <Badge>Open</Badge>
                                    </div>
                                    <p className="text-muted-foreground text-xs">
                                        {shift.shift_ref} · Cashier: {shift.cashier?.name || '—'}
                                    </p>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                    <div className="grid grid-cols-2 gap-2 text-xs">
                                        <div className="bg-muted/40 rounded-lg p-2">
                                            <div className="text-muted-foreground">Opening Cash</div>
                                            <div className="font-semibold">{formatBdt(Number(shift.opening_cash))}</div>
                                        </div>
                                        <div className="bg-muted/40 rounded-lg p-2">
                                            <div className="text-muted-foreground">Expected Drawer</div>
                                            <div className="font-bold text-indigo-600">{formatBdt(Number(shift.expected_closing_cash))}</div>
                                        </div>
                                        <div className="bg-muted/40 rounded-lg p-2">
                                            <div className="text-muted-foreground">Cash In</div>
                                            <div className="font-semibold text-emerald-600">+{formatBdt(Number(shift.cash_in_total))}</div>
                                        </div>
                                        <div className="bg-muted/40 rounded-lg p-2">
                                            <div className="text-muted-foreground">Cash Out</div>
                                            <div className="font-semibold text-rose-600">-{formatBdt(Number(shift.cash_out_total))}</div>
                                        </div>
                                    </div>

                                    {shift.cashier_id === actorId && shift.status === 'open' && (
                                        <div className="flex flex-wrap gap-2">
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                onClick={() => {
                                                    setError('');
                                                    setMovementRequestId(crypto.randomUUID());
                                                    setCashModal({ shift, direction: 'in' });
                                                }}
                                            >
                                                Cash In
                                            </Button>
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                onClick={() => {
                                                    setError('');
                                                    setMovementRequestId(crypto.randomUUID());
                                                    setCashModal({ shift, direction: 'out' });
                                                }}
                                            >
                                                Cash Out
                                            </Button>
                                            <Button
                                                size="sm"
                                                variant="destructive"
                                                onClick={() => {
                                                    setError('');
                                                    setCloseModalShift(shift);
                                                }}
                                            >
                                                <Lock className="mr-1 h-3.5 w-3.5" />
                                                Close Shift
                                            </Button>
                                        </div>
                                    )}
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                )}
            </div>

            {/* Open Shift Modal */}
            <FinancialWorkspaceDialog
                open={openModal}
                onOpenChange={setOpenModal}
                title={'Open cash register shift'}
                isSubmitting={submitting}
                headerClassName="bg-gradient-to-r from-indigo-700 to-blue-700 text-white"
                maxWidthClassName="sm:max-w-3xl"
                footer={
                    <div className="flex justify-end gap-2">
                        <Button disabled={submitting} variant="outline" onClick={() => setOpenModal(false)}>
                            Cancel
                        </Button>
                        <Button disabled={submitting || !selectedRegisterId} onClick={handleOpenShift}>
                            Open Register
                        </Button>
                    </div>
                }
            >
                {error && (
                    <p role="alert" className="bg-destructive/10 text-destructive mb-3 rounded-lg p-3 text-sm">
                        {error}
                    </p>
                )}
                <div className="space-y-4 p-6">
                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-1.5">
                            <Label>Cash Register *</Label>
                            <SearchableSelect
                                value={selectedRegisterId}
                                onValueChange={setSelectedRegisterId}
                                options={availableRegisters.map((r) => ({
                                    value: String(r.id),
                                    label: `${r.name} (${r.code})`,
                                }))}
                                placeholder="Select register"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <Label>Opening Cash Source</Label>
                            <SearchableSelect
                                value={openingSource}
                                onValueChange={setOpeningSource}
                                options={[
                                    { value: 'carried_forward', label: 'Existing Drawer Cash Carried Forward' },
                                    { value: 'account_transfer', label: 'Cash already received from main account' },
                                    { value: 'initial_float', label: 'Authorized Initial Float' },
                                ]}
                            />
                        </div>
                    </div>

                    <div className="space-y-2">
                        <Label>Opening Denomination Count (BDT)</Label>
                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                            {BDT_DENOMINATIONS.map((d) => (
                                <div key={d} className="rounded-lg border p-2">
                                    <div className="text-muted-foreground text-xs font-medium">৳{d}</div>
                                    <Input
                                        type="number"
                                        min="0"
                                        className="mt-1 h-8"
                                        value={denomCounts[d] || ''}
                                        onChange={(e) =>
                                            setDenomCounts((prev) => ({
                                                ...prev,
                                                [d]: Math.max(0, parseInt(e.target.value || '0', 10) || 0),
                                            }))
                                        }
                                    />
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="flex items-center justify-between rounded-xl bg-indigo-50 p-4 dark:bg-indigo-950">
                        <span className="font-medium">Total Counted Opening Cash</span>
                        <span className="text-xl font-bold text-indigo-600 dark:text-indigo-300">{formatBdt(openingTotal)}</span>
                    </div>

                    <div className="space-y-1.5">
                        <Label>Notes (Optional)</Label>
                        <Input value={openingNotes} onChange={(e) => setOpeningNotes(e.target.value)} />
                    </div>
                </div>
            </FinancialWorkspaceDialog>

            {/* Cash In / Out Modal */}
            <FinancialWorkspaceDialog
                open={!!cashModal}
                onOpenChange={(open) => !open && setCashModal(null)}
                title={cashModal?.direction === 'in' ? 'Cash in' : 'Cash out'}
                isSubmitting={submitting}
                headerClassName="bg-gradient-to-r from-indigo-700 to-blue-700 text-white"
                maxWidthClassName="sm:max-w-3xl"
                footer={
                    <div className="flex justify-end gap-2">
                        <Button disabled={submitting} variant="outline" onClick={() => setCashModal(null)}>
                            Cancel
                        </Button>
                        <Button disabled={submitting || !cashAmount || !cashReason} onClick={handleCashMovement}>
                            Confirm
                        </Button>
                    </div>
                }
            >
                {error && (
                    <p role="alert" className="bg-destructive/10 text-destructive mb-3 rounded-lg p-3 text-sm">
                        {error}
                    </p>
                )}
                <div className="space-y-4">
                    <div className="space-y-1.5">
                        <Label>Amount (BDT) *</Label>
                        <Input type="number" min="0.01" step="0.01" value={cashAmount} onChange={(e) => setCashAmount(e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                        <Label>Reason *</Label>
                        <Input
                            placeholder={cashModal?.direction === 'in' ? 'e.g. Additional float from main cash' : 'e.g. Transfer excess cash to safe'}
                            value={cashReason}
                            onChange={(e) => setCashReason(e.target.value)}
                        />
                    </div>
                </div>
            </FinancialWorkspaceDialog>

            {/* Close Shift Modal */}
            <FinancialWorkspaceDialog
                open={!!closeModalShift}
                onOpenChange={(open) => !open && setCloseModalShift(null)}
                title={'Close cash register shift'}
                isSubmitting={submitting}
                headerClassName="bg-gradient-to-r from-indigo-700 to-blue-700 text-white"
                maxWidthClassName="sm:max-w-3xl"
                footer={
                    <div className="flex justify-end gap-2">
                        <Button disabled={submitting} variant="outline" onClick={() => setCloseModalShift(null)}>
                            Cancel
                        </Button>
                        <Button disabled={submitting} variant="destructive" onClick={handleCloseShift}>
                            Confirm & Close Shift
                        </Button>
                    </div>
                }
            >
                {error && (
                    <p role="alert" className="bg-destructive/10 text-destructive mb-3 rounded-lg p-3 text-sm">
                        {error}
                    </p>
                )}
                {closeModalShift && (
                    <div className="space-y-4 p-6">
                        <div className="grid grid-cols-3 gap-3 rounded-xl border p-3 text-sm">
                            <div>
                                <div className="text-muted-foreground text-xs">Expected Cash</div>
                                <div className="font-bold">{formatBdt(Number(closeModalShift.expected_closing_cash))}</div>
                            </div>
                            <div>
                                <div className="text-muted-foreground text-xs">Counted Cash</div>
                                <div className="font-bold text-indigo-600">{formatBdt(closingCountedTotal)}</div>
                            </div>
                            <div>
                                <div className="text-muted-foreground text-xs">Difference</div>
                                {(() => {
                                    const diff = closingCountedTotal - Number(closeModalShift.expected_closing_cash);
                                    return (
                                        <div
                                            className={`font-bold ${diff === 0 ? 'text-emerald-600' : diff < 0 ? 'text-rose-600' : 'text-amber-600'}`}
                                        >
                                            {diff >= 0 ? `+${formatBdt(diff)}` : formatBdt(diff)}
                                        </div>
                                    );
                                })()}
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                            {BDT_DENOMINATIONS.map((d) => (
                                <div key={d} className="rounded-lg border p-2">
                                    <div className="text-muted-foreground text-xs font-medium">৳{d}</div>
                                    <Input
                                        type="number"
                                        min="0"
                                        className="mt-1 h-8"
                                        value={closeDenoms[d] || ''}
                                        onChange={(e) =>
                                            setCloseDenoms((prev) => ({
                                                ...prev,
                                                [d]: Math.max(0, parseInt(e.target.value || '0', 10) || 0),
                                            }))
                                        }
                                    />
                                </div>
                            ))}
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="space-y-1.5">
                                <Label>Closing Disposition</Label>
                                <SearchableSelect
                                    value={closeDisposition}
                                    onValueChange={setCloseDisposition}
                                    options={[
                                        { value: 'retain_float', label: 'Retain Float in Drawer' },
                                        { value: 'transfer_excess', label: 'Recorded external transfer of excess cash' },
                                        { value: 'handover', label: 'Cashier Handover' },
                                    ]}
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label>Closing Notes</Label>
                                <Input value={closeNotes} onChange={(e) => setCloseNotes(e.target.value)} />
                            </div>
                        </div>
                    </div>
                )}
            </FinancialWorkspaceDialog>
        </GroceryLayout>
    );
}
