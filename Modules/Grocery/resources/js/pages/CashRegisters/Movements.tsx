import { DataTable } from '@/components/data-table/DataTable';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Head, Link, router } from '@inertiajs/react';
import { type ColumnDef } from '@tanstack/react-table';
import { ArrowLeft } from 'lucide-react';
import { formatBdt } from '../../components/pos/PosTypes';
import GroceryLayout from '../../layouts/GroceryLayout';

interface MovementRow {
    id: number;
    movement_ref: string;
    movement_type: string;
    direction: string;
    amount: string | number;
    running_balance: string | number;
    reason?: string | null;
    movement_at: string;
    register?: { name: string } | null;
    shift?: { shift_ref: string } | null;
}

interface Props {
    movements: {
        data: MovementRow[];
        current_page: number;
        last_page: number;
        per_page: number;
        total: number;
        from: number | null;
        to: number | null;
    };
}

export default function CashRegisterMovements({ movements }: Props) {
    const columns: ColumnDef<MovementRow>[] = [
        { accessorKey: 'movement_ref', header: 'Movement #' },
        {
            id: 'register',
            header: 'Register / Shift',
            cell: ({ row }) => (
                <div className="text-xs">
                    <div className="font-medium">{row.original.register?.name || '—'}</div>
                    <div className="text-muted-foreground">{row.original.shift?.shift_ref || '—'}</div>
                </div>
            ),
        },
        {
            accessorKey: 'movement_type',
            header: 'Type',
            cell: ({ row }) => <Badge variant="secondary">{row.original.movement_type.replace('_', ' ')}</Badge>,
        },
        {
            accessorKey: 'amount',
            header: 'Amount',
            cell: ({ row }) => (
                <span className={row.original.direction === 'in' ? 'font-semibold text-emerald-600' : 'font-semibold text-rose-600'}>
                    {row.original.direction === 'in' ? '+' : '-'}
                    {formatBdt(Number(row.original.amount))}
                </span>
            ),
        },
        {
            accessorKey: 'running_balance',
            header: 'Running Balance',
            cell: ({ row }) => formatBdt(Number(row.original.running_balance)),
        },
        { accessorKey: 'reason', header: 'Reason' },
    ];

    return (
        <GroceryLayout
            breadcrumbs={[
                { title: 'Grocery ERP', href: '/grocery' },
                { title: 'Cash Registers', href: '/grocery/cash-registers' },
                { title: 'Cash Movements', href: '/grocery/cash-registers/movements' },
            ]}
        >
            <Head title="Cash Movements" />
            <div className="space-y-6 p-4 md:p-6">
                <div className="flex items-center justify-between">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">Cash Movement Register</h1>
                        <p className="text-muted-foreground text-sm">Audit log of all drawer cash inflows and outflows.</p>
                    </div>
                    <Button variant="outline" asChild>
                        <Link href="/grocery/cash-registers">
                            <ArrowLeft className="mr-2 h-4 w-4" />
                            Back
                        </Link>
                    </Button>
                </div>
                <DataTable<MovementRow>
                    tableId="cash-register-movements"
                    columns={columns}
                    data={movements.data}
                    getRowId={(row) => String(row.id)}
                    manualPagination
                    paginationMeta={movements}
                    onPageChange={(page) =>
                        router.get(
                            '/grocery/cash-registers/movements',
                            { page, per_page: movements.per_page },
                            { preserveScroll: true, preserveState: true },
                        )
                    }
                    onPerPageChange={(per_page) =>
                        router.get('/grocery/cash-registers/movements', { page: 1, per_page }, { preserveScroll: true, preserveState: true })
                    }
                />
            </div>
        </GroceryLayout>
    );
}
