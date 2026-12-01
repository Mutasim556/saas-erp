import { type LucideIcon } from 'lucide-react';
import { type ReactNode } from 'react';
import { cn } from '@/lib/utils';

export type ErpAccent = 'emerald' | 'indigo' | 'blue' | 'teal' | 'amber' | 'rose' | 'violet';

const ACCENT_ICON_CLASSES: Record<ErpAccent, string> = {
    emerald: 'bg-emerald-500/12 text-emerald-600 ring-emerald-500/20 dark:bg-emerald-500/15 dark:text-emerald-400',
    indigo: 'bg-indigo-500/12 text-indigo-600 ring-indigo-500/20 dark:bg-indigo-500/15 dark:text-indigo-400',
    blue: 'bg-sky-500/12 text-sky-600 ring-sky-500/20 dark:bg-sky-500/15 dark:text-sky-400',
    teal: 'bg-teal-500/12 text-teal-600 ring-teal-500/20 dark:bg-teal-500/15 dark:text-teal-400',
    amber: 'bg-amber-500/12 text-amber-600 ring-amber-500/20 dark:bg-amber-500/15 dark:text-amber-400',
    rose: 'bg-rose-500/12 text-rose-600 ring-rose-500/20 dark:bg-rose-500/15 dark:text-rose-400',
    violet: 'bg-violet-500/12 text-violet-600 ring-violet-500/20 dark:bg-violet-500/15 dark:text-violet-400',
};

interface PageHeaderProps {
    title: string;
    description?: string;
    actions?: ReactNode;
    icon?: LucideIcon;
    accent?: ErpAccent;
    meta?: ReactNode;
    className?: string;
}

export function PageHeader({
    title,
    description,
    actions,
    icon: Icon,
    accent = 'emerald',
    meta,
    className,
}: PageHeaderProps) {
    return (
        <div
            className={cn(
                'flex flex-col gap-4 border-b border-border/60 pb-5 sm:flex-row sm:items-center sm:justify-between',
                className,
            )}
        >
            <div className="flex items-start gap-3.5">
                {Icon && (
                    <div
                        className={cn(
                            'flex size-11 shrink-0 items-center justify-center rounded-xl ring-1',
                            ACCENT_ICON_CLASSES[accent],
                        )}
                    >
                        <Icon className="size-5" aria-hidden="true" />
                    </div>
                )}
                <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                        <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-[26px] sm:leading-tight">
                            {title}
                        </h1>
                        {meta}
                    </div>
                    {description && <p className="text-[13px] text-muted-foreground sm:text-sm">{description}</p>}
                </div>
            </div>
            {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
        </div>
    );
}
