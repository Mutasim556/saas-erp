import axios from 'axios';
import { AlertTriangle, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { formatBdt } from './PosTypes';

interface HeldSaleDeleteDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    heldSale: {
        id: number;
        hold_number: string;
        customer_name: string | null;
        items_count?: number;
        estimated_total: string;
        status: string;
        held_by?: { name: string } | null;
    } | null;
    onDeleted: () => void;
}

export function HeldSaleDeleteDialog({ open, onOpenChange, heldSale, onDeleted }: HeldSaleDeleteDialogProps) {
    const [reason, setReason] = useState('');
    const [processing, setProcessing] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleDelete = async () => {
        if (!heldSale || processing) return;
        setProcessing(true);
        setError(null);
        try {
            await axios.delete(`/grocery/pos/held-sales/${heldSale.id}`, {
                data: { reason: reason.trim() || undefined },
            });
            setReason('');
            onOpenChange(false);
            onDeleted();
        } catch (err: any) {
            setError(err?.response?.data?.message || err?.message || 'Unable to delete held sale.');
        } finally {
            setProcessing(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={(v) => !processing && onOpenChange(v)}>
            <DialogContent className="max-w-md">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2 text-destructive">
                        <AlertTriangle className="h-5 w-5" />
                        Delete Held Sale
                    </DialogTitle>
                    <DialogDescription>
                        This will move the held sale to Trash. Completed sales and locked active edits cannot be deleted.
                    </DialogDescription>
                </DialogHeader>

                {heldSale && (
                    <div className="space-y-3 text-sm">
                        <div className="grid grid-cols-2 gap-2 rounded-lg border bg-muted/30 p-3 text-xs">
                            <div>
                                <span className="text-muted-foreground">Reference:</span>
                                <div className="font-mono font-semibold">{heldSale.hold_number}</div>
                            </div>
                            <div>
                                <span className="text-muted-foreground">Status:</span>
                                <div><Badge variant="outline" className="capitalize">{heldSale.status}</Badge></div>
                            </div>
                            <div>
                                <span className="text-muted-foreground">Customer:</span>
                                <div className="font-medium">{heldSale.customer_name || 'Walk-in Customer'}</div>
                            </div>
                            <div>
                                <span className="text-muted-foreground">Estimated Total:</span>
                                <div className="font-mono font-semibold">{formatBdt(heldSale.estimated_total)}</div>
                            </div>
                            {heldSale.items_count !== undefined && (
                                <div>
                                    <span className="text-muted-foreground">Product Lines:</span>
                                    <div>{heldSale.items_count}</div>
                                </div>
                            )}
                            <div>
                                <span className="text-muted-foreground">Cashier:</span>
                                <div>{heldSale.held_by?.name || 'System'}</div>
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="delete-reason" className="text-xs">Deletion Reason (Optional)</Label>
                            <Input
                                id="delete-reason"
                                value={reason}
                                onChange={(e) => setReason(e.target.value)}
                                placeholder="e.g., Duplicate hold, customer abandoned..."
                                disabled={processing}
                            />
                        </div>

                        {error && (
                            <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                                {error}
                            </div>
                        )}
                    </div>
                )}

                <DialogFooter className="gap-2 sm:gap-0">
                    <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={processing}>
                        Cancel
                    </Button>
                    <Button type="button" variant="destructive" onClick={() => void handleDelete()} disabled={processing}>
                        <Trash2 className="mr-1.5 h-4 w-4" />
                        {processing ? 'Deleting...' : 'Delete Sale'}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
