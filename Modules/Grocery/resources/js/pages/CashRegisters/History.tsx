import { DataTable } from '@/components/data-table/DataTable';
import { FinancialWorkspaceDialog } from '@/components/FinancialWorkspaceDialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Head, Link, router, useForm } from '@inertiajs/react';
import { type ColumnDef } from '@tanstack/react-table';
import { ArrowLeft } from 'lucide-react';
import { useState } from 'react';
import { formatBdt } from '../../components/pos/PosTypes';
import GroceryLayout from '../../layouts/GroceryLayout';

interface ShiftRow {
    id: number;
    cashier_id: number;
    approved_at: string | null;
    shift_ref: string;
    status: string;
    reconciliation_status: string;
    opening_cash: string | number;
    expected_closing_cash: string | number;
    counted_closing_cash: string | number | null;
    difference_amount: string | number;
    opened_at: string;
    closed_at: string | null;
    register?: { name: string; code: string } | null;
    cashier?: { name: string } | null;
}

interface Props {
    canApprove: boolean;
    actorId: number;
    shifts: { data: ShiftRow[]; current_page: number; last_page: number; per_page: number; total: number; from: number | null; to: number | null };
}

export default function CashRegisterHistory({ shifts, canApprove, actorId }: Props) {
    const [selected, setSelected] = useState<ShiftRow | null>(null);
    const [activeId, setActiveId] = useState<string | null>(null);
    const approval = useForm({});
    const columns: ColumnDef<ShiftRow>[] = [
        { accessorKey: 'shift_ref', header: 'Shift #' },
        {
            id: 'register',
            header: 'Register',
            cell: ({ row }) => row.original.register?.name || '—',
        },
        {
            id: 'cashier',
            header: 'Cashier',
            cell: ({ row }) => row.original.cashier?.name || '—',
        },
        {
            accessorKey: 'expected_closing_cash',
            header: 'Expected',
            cell: ({ row }) => formatBdt(Number(row.original.expected_closing_cash)),
        },
        {
            accessorKey: 'counted_closing_cash',
            header: 'Counted',
            cell: ({ row }) => (row.original.counted_closing_cash !== null ? formatBdt(Number(row.original.counted_closing_cash)) : '—'),
        },
        {
            accessorKey: 'difference_amount',
            header: 'Difference',
            cell: ({ row }) => {
                const diff = Number(row.original.difference_amount || 0);
                return <span className={diff === 0 ? 'text-emerald-600' : 'font-semibold text-rose-600'}>{formatBdt(diff)}</span>;
            },
        },
        {
            accessorKey: 'reconciliation_status',
            header: 'Reconciliation',
            cell: ({ row }) => (
                <Badge variant={row.original.reconciliation_status === 'balanced' ? 'default' : 'secondary'}>
                    {row.original.reconciliation_status}
                    {row.original.approved_at && ' · Approved'}
                </Badge>
            ),
        },
        {
            id: 'actions',
            header: 'Actions',
            cell: ({ row: { original: shift } }) =>
                canApprove &&
                shift.cashier_id !== actorId &&
                shift.status === 'closed' &&
                !shift.approved_at &&
                ['shortage', 'overage'].includes(shift.reconciliation_status) ? (
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                            approval.clearErrors();
                            setActiveId(String(shift.id));
                            setSelected(shift);
                        }}
                    >
                        Review variance
                    </Button>
                ) : null,
        },
    ];

    return (
        <GroceryLayout
            breadcrumbs={[
                { title: 'Grocery ERP', href: '/grocery' },
                { title: 'Cash Registers', href: '/grocery/cash-registers' },
                { title: 'Shift History', href: '/grocery/cash-registers/history' },
            ]}
        >
            <Head title="Shift History" />
            <div className="space-y-6 p-4 md:p-6">
                <div className="flex items-center justify-between">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">Shift History</h1>
                        <p className="text-muted-foreground text-sm">Historical cashier shifts and closing reconciliations.</p>
                    </div>
                    <Button variant="outline" asChild>
                        <Link href="/grocery/cash-registers">
                            <ArrowLeft className="mr-2 h-4 w-4" />
                            Back
                        </Link>
                    </Button>
                </div>
                <DataTable<ShiftRow>
                    tableId="cash-register-history"
                    columns={columns}
                    data={shifts.data}
                    getRowId={(row) => String(row.id)}
                    activeRowId={activeId}
                    manualPagination
                    paginationMeta={shifts}
                    onPageChange={(page) =>
                        router.get(
                            '/grocery/cash-registers/history',
                            { page, per_page: shifts.per_page },
                            { preserveScroll: true, preserveState: true },
                        )
                    }
                    onPerPageChange={(per_page) =>
                        router.get('/grocery/cash-registers/history', { page: 1, per_page }, { preserveScroll: true, preserveState: true })
                    }
                />
            </div>
            <FinancialWorkspaceDialog
                open={selected !== null}
                onOpenChange={(open) => !open && setSelected(null)}
                title="Approve cash variance"
                subtitle={selected?.shift_ref}
                maxWidthClassName="sm:max-w-xl"
                isSubmitting={approval.processing}
                footer={
                    <div className="flex justify-end gap-2">
                        <Button variant="outline" disabled={approval.processing} onClick={() => setSelected(null)}>
                            Cancel
                        </Button>
                        <Button
                            disabled={approval.processing || !selected}
                            onClick={() => {
                                if (!selected) return;
                                approval.post('/grocery/cash-registers/shifts/' + selected.id + '/approve-variance', {
                                    preserveScroll: true,
                                    onSuccess: () => setSelected(null),
                                });
                            }}
                        >
                            Approve variance
                        </Button>
                    </div>
                }
            >
                <p>Expected cash {formatBdt(Number(selected?.expected_closing_cash))}</p>
                <p>Counted cash {formatBdt(Number(selected?.counted_closing_cash))}</p>
                <p>Variance {formatBdt(Number(selected?.difference_amount))}</p>
                {Object.values(approval.errors)
                    .filter((error): error is string => typeof error === 'string')
                    .map((error) => (
                        <p key={error} role="alert" className="text-destructive">
                            {error}
                        </p>
                    ))}
            </FinancialWorkspaceDialog>
        </GroceryLayout>
    );
}
