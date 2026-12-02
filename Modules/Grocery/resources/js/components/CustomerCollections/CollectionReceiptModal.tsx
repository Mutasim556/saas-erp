import React, { useCallback, useEffect, useState } from 'react';
import { FinancialWorkspaceDialog } from '@/components/FinancialWorkspaceDialog';
import { Button } from '@/components/ui/button';
import { FileText } from 'lucide-react';
import { CollectionReceiptPreview, ReceiptData } from './CollectionReceiptPreview';

interface CollectionReceiptModalProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    collectionId: number | null;
    referenceNumber?: string;
}

export function CollectionReceiptModal({ open, onOpenChange, collectionId, referenceNumber }: CollectionReceiptModalProps) {
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [receipt, setReceipt] = useState<ReceiptData | null>(null);

    const fetchReceipt = useCallback(async () => {
        if (!open || !collectionId) return;
        setLoading(true);
        setError(null);
        try {
            const res = await fetch(`/grocery/customer-collections/${collectionId}/receipt`, {
                headers: { Accept: 'application/json' },
            });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const json = await res.json();
            setReceipt(json.receipt);
        } catch (err: any) {
            setError(err.message || 'Unable to load collection receipt.');
        } finally {
            setLoading(false);
        }
    }, [open, collectionId]);

    useEffect(() => {
        if (open && collectionId) {
            setReceipt(null);
            fetchReceipt();
        }
    }, [open, collectionId, fetchReceipt]);

    return (
        <FinancialWorkspaceDialog
            open={open}
            onOpenChange={onOpenChange}
            title={`Receipt Preview — ${receipt?.reference_number || referenceNumber || 'Collection'}`}
            subtitle={receipt ? `${receipt.customer.name} (${receipt.customer.customer_code}) • ${receipt.collection_date}` : 'Loading receipt...'}
            icon={<FileText className="h-5 w-5" />}
            isLoading={loading && !receipt}
            error={error}
            onRetry={fetchReceipt}
            footer={
                <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                    Close
                </Button>
            }
        >
            {receipt && <CollectionReceiptPreview receipt={receipt} />}
        </FinancialWorkspaceDialog>
    );
}
