import { type LucideIcon } from 'lucide-react';
import { type ReactNode } from 'react';
import { type ErpAccent } from '@/components/page-header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';

const SECTION_ACCENTS: Record<ErpAccent, string> = {
    emerald: 'bg-emerald-500/12 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400',
    indigo: 'bg-indigo-500/12 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400',
    blue: 'bg-sky-500/12 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400',
    teal: 'bg-teal-500/12 text-teal-600 dark:bg-teal-500/15 dark:text-teal-400',
    amber: 'bg-amber-500/12 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400',
    rose: 'bg-rose-500/12 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400',
    violet: 'bg-violet-500/12 text-violet-600 dark:bg-violet-500/15 dark:text-violet-400',
};

interface ErpSectionCardProps {
    title: string;
    description?: string;
    icon?: LucideIcon;
    accent?: ErpAccent;
    actions?: ReactNode;
    children: ReactNode;
    className?: string;
    contentClassName?: string;
}

export function ErpSectionCard({
    title,
    description,
    icon: Icon,
    accent = 'indigo',
    actions,
    children,
    className,
    contentClassName,
}: ErpSectionCardProps) {
    return (
        <Card className={cn('erp-surface overflow-hidden rounded-2xl border-border/80', className)}>
            <CardHeader className="flex flex-row items-start justify-between gap-3 border-b border-border/50 bg-muted/20 px-5 py-4 sm:px-6">
                <div className="flex items-start gap-3">
                    {Icon && (
                        <div
                            className={cn(
                                'flex size-10 shrink-0 items-center justify-center rounded-xl',
                                SECTION_ACCENTS[accent],
                            )}
                        >
                            <Icon className="size-5" aria-hidden="true" />
                        </div>
                    )}
                    <div className="space-y-0.5">
                        <CardTitle className="text-base font-semibold tracking-tight sm:text-[17px]">{title}</CardTitle>
                        {description && <CardDescription className="text-[13px]">{description}</CardDescription>}
                    </div>
                </div>
                {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
            </CardHeader>
            <CardContent className={cn('p-5 sm:p-6', contentClassName)}>{children}</CardContent>
        </Card>
    );
}

interface ErpFilterBarProps {
    children: ReactNode;
    className?: string;
}

export function ErpFilterBar({ children, className }: ErpFilterBarProps) {
    return (
        <div
            className={cn(
                'flex flex-col gap-3 rounded-2xl border border-border/80 bg-card p-4 shadow-xs lg:flex-row lg:items-center lg:justify-between',
                className,
            )}
        >
            {children}
        </div>
    );
}
