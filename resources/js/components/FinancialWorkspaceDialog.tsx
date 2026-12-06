import React, { useState } from 'react';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { AlertTriangle, Loader2, RefreshCw, X } from 'lucide-react';

export interface FinancialWorkspaceDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    title: string;
    subtitle?: string;
    description?: string;
    icon?: React.ReactNode;
    headerActions?: React.ReactNode;
    footer?: React.ReactNode;
    isLoading?: boolean;
    error?: string | null;
    onRetry?: () => void;
    isDirty?: boolean;
    isSubmitting?: boolean;
    maxWidthClassName?: string;
    maxWidth?: string;
    headerClassName?: string;
    bodyClassName?: string;
    footerClassName?: string;
    children: React.ReactNode;
}

export function FinancialWorkspaceDialog({
    open,
    onOpenChange,
    title,
    subtitle,
    description,
    icon,
    headerActions,
    footer,
    isLoading = false,
    error = null,
    onRetry,
    isDirty = false,
    isSubmitting = false,
    maxWidthClassName,
    maxWidth,
    headerClassName = 'border-b bg-background/95',
    bodyClassName = 'min-h-0 flex-1 overflow-y-auto px-5 py-4 sm:px-6 sm:py-5',
    footerClassName = 'shrink-0 border-t bg-background/95 px-5 py-3.5 backdrop-blur sm:px-6',
    children,
}: FinancialWorkspaceDialogProps) {
    const resolvedSubtitle = subtitle ?? description;
    const resolvedMaxWidth = maxWidthClassName ?? maxWidth ?? 'sm:w-[92vw] sm:max-w-[1400px]';
    const [confirmDiscardOpen, setConfirmDiscardOpen] = useState(false);

    const handleAttemptClose = (nextOpen: boolean) => {
        if (nextOpen) {
            onOpenChange(true);
            return;
        }
        if (isSubmitting) {
            return;
        }
        if (isDirty) {
            setConfirmDiscardOpen(true);
            return;
        }
        onOpenChange(false);
    };

    const handleConfirmDiscard = () => {
        setConfirmDiscardOpen(false);
        onOpenChange(false);
    };

    return (
        <>
            <Dialog open={open} onOpenChange={handleAttemptClose}>
                <DialogContent
                    className={`flex h-[100dvh] w-full max-w-full flex-col gap-0 overflow-hidden rounded-none p-0 transition-all duration-150 motion-reduce:transition-none sm:h-auto sm:max-h-[92dvh] sm:rounded-2xl ${resolvedMaxWidth}`}
                    onInteractOutside={(e) => {
                        if (isDirty || isSubmitting) {
                            e.preventDefault();
                        }
                    }}
                >
                    <DialogHeader className={`shrink-0 flex flex-row items-center justify-between gap-4 px-5 py-3.5 backdrop-blur sm:px-6 ${headerClassName}`}>
                        <div className="flex min-w-0 items-center gap-3">
                            {icon && (
                                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                                    {icon}
                                </div>
                            )}
                            <div className="min-w-0">
                                <DialogTitle className="truncate text-base font-semibold sm:text-lg">
                                    {title}
                                </DialogTitle>
                                {resolvedSubtitle && (
                                    <DialogDescription className="truncate text-xs text-muted-foreground sm:text-sm">
                                        {resolvedSubtitle}
                                    </DialogDescription>
                                )}
                            </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-2 pr-8">
                            {headerActions}
                        </div>
                    </DialogHeader>

                    <div className={bodyClassName}>
                        {isLoading ? (
                            <div className="flex min-h-[320px] flex-col items-center justify-center gap-3 text-muted-foreground">
                                <Loader2 className="h-8 w-8 animate-spin text-primary" />
                                <p className="text-sm font-medium">Loading financial workspace...</p>
                            </div>
                        ) : error ? (
                            <div className="flex min-h-[280px] flex-col items-center justify-center gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-6 text-center">
                                <AlertTriangle className="h-8 w-8 text-destructive" />
                                <div className="space-y-1">
                                    <p className="text-sm font-semibold text-destructive">Failed to load data</p>
                                    <p className="text-xs text-muted-foreground">{error}</p>
                                </div>
                                {onRetry && (
                                    <Button type="button" variant="outline" size="sm" onClick={onRetry}>
                                        <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
                                        Retry
                                    </Button>
                                )}
                            </div>
                        ) : (
                            children
                        )}
                    </div>

                    {footer && (
                        <DialogFooter className={footerClassName}>
                            {footer}
                        </DialogFooter>
                    )}
                </DialogContent>
            </Dialog>

            <Dialog open={confirmDiscardOpen} onOpenChange={setConfirmDiscardOpen}>
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle>Discard unsaved changes?</DialogTitle>
                        <DialogDescription>
                            You have unsaved financial entries in this form. Closing now will discard your changes.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter className="gap-2 sm:gap-0">
                        <Button type="button" variant="outline" onClick={() => setConfirmDiscardOpen(false)}>
                            Continue Editing
                        </Button>
                        <Button type="button" variant="destructive" onClick={handleConfirmDiscard}>
                            Discard Changes
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}
