import { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { ArrowLeft, Edit3, Monitor, Plus } from 'lucide-react';
import GroceryLayout from '../../layouts/GroceryLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { SearchableSelect } from '@/components/ui/searchable-select';
import {
    Dialog,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { formatBdt } from '../../components/pos/PosTypes';

interface RegisterRow {
    id: number;
    name: string;
    name_bn?: string | null;
    code: string;
    shop_id?: number | null;
    financial_account_id?: number | null;
    default_opening_float: string | number;
    status: string;
    is_active: boolean;
    shifts_count: number;
}

interface Props {
    registers: RegisterRow[];
    shops: Array<{ id: number; name: string }>;
    accounts: Array<{ id: number; name: string; account_type: string }>;
}

export default function CashRegistersList({ registers, shops, accounts }: Props) {
    const [open, setOpen] = useState(false);
    const [editing, setEditing] = useState<RegisterRow | null>(null);
    const [name, setName] = useState('');
    const [code, setCode] = useState('');
    const [shopId, setShopId] = useState(shops[0] ? String(shops[0].id) : '');
    const [accountId, setAccountId] = useState(accounts[0] ? String(accounts[0].id) : '');
    const [defaultFloat, setDefaultFloat] = useState('0');

    const openCreate = () => {
        setEditing(null);
        setName('');
        setCode('');
        setDefaultFloat('0');
        setOpen(true);
    };

    const openEdit = (r: RegisterRow) => {
        setEditing(r);
        setName(r.name);
        setCode(r.code);
        setShopId(r.shop_id ? String(r.shop_id) : '');
        setAccountId(r.financial_account_id ? String(r.financial_account_id) : '');
        setDefaultFloat(String(r.default_opening_float || 0));
        setOpen(true);
    };

    const handleSave = () => {
        if (!name.trim()) return;
        const payload = {
            name: name.trim(),
            code: code.trim() || undefined,
            shop_id: shopId ? Number(shopId) : null,
            financial_account_id: accountId ? Number(accountId) : null,
            default_opening_float: Number(defaultFloat) || 0,
            is_active: true,
        };
        if (editing) {
            router.put(`/grocery/cash-registers/registers/${editing.id}`, payload, {
                onSuccess: () => setOpen(false),
            });
        } else {
            router.post('/grocery/cash-registers/registers', payload, {
                onSuccess: () => setOpen(false),
            });
        }
    };

    return (
        <GroceryLayout
            breadcrumbs={[
                { title: 'Grocery ERP', href: '/grocery' },
                { title: 'Cash Registers', href: '/grocery/cash-registers' },
                { title: 'Manage Registers', href: '/grocery/cash-registers/registers' },
            ]}
        >
            <Head title="Manage Cash Registers" />

            <div className="space-y-6 p-4 md:p-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">Cash Register Management</h1>
                        <p className="text-sm text-muted-foreground">
                            Configure physical POS counters and linked cash accounts.
                        </p>
                    </div>
                    <div className="flex items-center gap-2">
                        <Button variant="outline" asChild>
                            <Link href="/grocery/cash-registers">
                                <ArrowLeft className="mr-2 h-4 w-4" />
                                Back
                            </Link>
                        </Button>
                        <Button onClick={openCreate}>
                            <Plus className="mr-2 h-4 w-4" />
                            New Register
                        </Button>
                    </div>
                </div>

                <Card>
                    <CardHeader>
                        <CardTitle className="text-base">Configured Registers</CardTitle>
                    </CardHeader>
                    <CardContent>
                        {registers.length === 0 ? (
                            <p className="py-8 text-center text-sm text-muted-foreground">
                                No cash registers configured yet.
                            </p>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-sm">
                                    <thead>
                                        <tr className="border-b text-left text-xs text-muted-foreground">
                                            <th className="py-2 pr-4">Register</th>
                                            <th className="py-2 pr-4">Code</th>
                                            <th className="py-2 pr-4">Default Float</th>
                                            <th className="py-2 pr-4">Shifts</th>
                                            <th className="py-2 pr-4">Status</th>
                                            <th className="py-2 text-right">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {registers.map((r) => (
                                            <tr key={r.id} className="border-b last:border-0">
                                                <td className="py-3 pr-4 font-medium">
                                                    <div className="flex items-center gap-2">
                                                        <Monitor className="h-4 w-4 text-indigo-600" />
                                                        {r.name}
                                                    </div>
                                                </td>
                                                <td className="py-3 pr-4 font-mono text-xs">{r.code}</td>
                                                <td className="py-3 pr-4">{formatBdt(Number(r.default_opening_float))}</td>
                                                <td className="py-3 pr-4">{r.shifts_count}</td>
                                                <td className="py-3 pr-4">
                                                    <Badge variant={r.status === 'open' ? 'default' : 'secondary'}>
                                                        {r.status}
                                                    </Badge>
                                                </td>
                                                <td className="py-3 text-right">
                                                    <Button size="icon" variant="ghost" onClick={() => openEdit(r)}>
                                                        <Edit3 className="h-4 w-4" />
                                                    </Button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>

            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>{editing ? 'Edit Cash Register' : 'Create Cash Register'}</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4">
                        <div className="space-y-1.5">
                            <Label>Register Name *</Label>
                            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Counter 01" />
                        </div>
                        <div className="space-y-1.5">
                            <Label>Register Code</Label>
                            <Input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Auto-generated if blank" />
                        </div>
                        <div className="space-y-1.5">
                            <Label>Shop</Label>
                            <SearchableSelect
                                value={shopId}
                                onValueChange={setShopId}
                                options={shops.map((s) => ({ value: String(s.id), label: s.name }))}
                            />
                        </div>
                        <div className="space-y-1.5">
                            <Label>Linked Cash Account</Label>
                            <SearchableSelect
                                value={accountId}
                                onValueChange={setAccountId}
                                options={accounts.map((a) => ({ value: String(a.id), label: a.name }))}
                            />
                        </div>
                        <div className="space-y-1.5">
                            <Label>Default Opening Float (BDT)</Label>
                            <Input type="number" value={defaultFloat} onChange={(e) => setDefaultFloat(e.target.value)} />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setOpen(false)}>
                            Cancel
                        </Button>
                        <Button onClick={handleSave}>{editing ? 'Save Changes' : 'Create Register'}</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </GroceryLayout>
    );
}
