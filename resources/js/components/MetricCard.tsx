import { type LucideIcon } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

export type MetricCardColor = 'emerald' | 'indigo' | 'blue' | 'amber' | 'rose' | 'violet' | 'teal' | 'slate';
export type MetricCardVariant = 'premium' | 'vibrant' | 'deep' | 'compact';

const GRADIENTS: Record<MetricCardColor, string> = {
    emerald: 'linear-gradient(135deg, #047857 0%, #059669 52%, #10B981 100%)',
    blue: 'linear-gradient(135deg, #0369A1 0%, #0284C7 52%, #0EA5E9 100%)',
    indigo: 'linear-gradient(135deg, #3730A3 0%, #4338CA 52%, #6366F1 100%)',
    violet: 'linear-gradient(135deg, #5B21B6 0%, #6D28D9 52%, #8B5CF6 100%)',
    amber: 'linear-gradient(135deg, #B45309 0%, #D97706 52%, #F59E0B 100%)',
    rose: 'linear-gradient(135deg, #BE123C 0%, #E11D48 52%, #F43F5E 100%)',
    teal: 'linear-gradient(135deg, #0F766E 0%, #0D9488 52%, #14B8A6 100%)',
    slate: 'linear-gradient(135deg, #1E293B 0%, #334155 52%, #475569 100%)',
};

function useCountUpValue(rawValue: string | number, duration = 500): string {
    const strVal = String(rawValue);
    const match = strVal.match(/^([^0-9.-]*)(-?[\d,]+(?:\.\d+)?)(.*)$/);
    const [display, setDisplay] = useState(strVal);
    const prevTargetRef = useRef<number | null>(null);

    useEffect(() => {
        if (!match) {
            setDisplay(strVal);
            return;
        }
        const [, prefix, numStr, suffix] = match;
        const target = Number(numStr.replace(/,/g, ''));
        if (!Number.isFinite(target)) {
            setDisplay(strVal);
            return;
        }

        const prefersReduced =
            typeof window !== 'undefined' &&
            window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

        if (prefersReduced) {
            setDisplay(strVal);
            prevTargetRef.current = target;
            return;
        }

        const decimals = numStr.includes('.') ? numStr.split('.')[1].length : 0;
        const startVal = prevTargetRef.current ?? 0;
        prevTargetRef.current = target;

        let raf = 0;
        const startTime = performance.now();

        const tick = (now: number) => {
            const elapsed = now - startTime;
            const progress = Math.min(1, elapsed / duration);
            const eased = 1 - Math.pow(1 - progress, 3);
            const current = startVal + (target - startVal) * eased;

            if (progress >= 1) {
                setDisplay(strVal);
                return;
            }
            const formatted = current.toLocaleString('en-US', {
                minimumFractionDigits: decimals,
                maximumFractionDigits: decimals,
            });
            setDisplay(`${prefix}${formatted}${suffix}`);
            raf = requestAnimationFrame(tick);
        };

        raf = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(raf);
    }, [strVal, duration]);

    return display;
}

export interface MetricCardProps {
    title?: string;
    label?: string;
    value: string | number;
    subtitle?: string;
    description?: string;
    sublabel?: string;
    icon: LucideIcon;
    color?: MetricCardColor;
    variant?: MetricCardVariant | MetricCardColor;
    index?: number;
    onClick?: () => void;
    active?: boolean;
    className?: string;
}

export function MetricCard({
    title,
    label,
    value,
    subtitle,
    description,
    sublabel,
    icon: Icon,
    color,
    variant = 'premium',
    index = 0,
    onClick,
    active = false,
    className,
}: MetricCardProps) {
    const resolvedTitle = title ?? label ?? '';
    const resolvedSubtitle = subtitle ?? description ?? sublabel ?? 'Overview';
    const isVariantColor = variant in GRADIENTS;
    const resolvedColor: MetricCardColor = color ?? (isVariantColor ? (variant as MetricCardColor) : 'emerald');
    const animatedValue = useCountUpValue(value, 500);
    const hasMountedRef = useRef(false);
    const [shouldAnimateEntrance] = useState(() => {
        if (hasMountedRef.current) return false;
        hasMountedRef.current = true;
        return true;
    });

    const isClickable = typeof onClick === 'function';
    const Comp = isClickable ? 'button' : 'div';

    return (
        <Comp
            {...(isClickable ? { type: 'button' as const, onClick } : {})}
            style={{
                background: GRADIENTS[resolvedColor],
                ...(shouldAnimateEntrance ? { animationDelay: `${Math.min(index, 8) * 50}ms` } : {}),
            }}
            className={cn(
                'group relative flex min-h-[108px] w-full flex-col justify-between overflow-hidden rounded-[14px] text-left text-white shadow-sm transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md motion-reduce:transition-none motion-reduce:hover:translate-y-0',
                variant === 'compact' ? 'p-3' : 'p-3.5 sm:p-4',
                shouldAnimateEntrance && 'erp-animate-in',
                isClickable && 'cursor-pointer focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none',
                active && 'ring-2 ring-white ring-offset-2 ring-offset-background',
                className,
            )}
        >
            {/* Subtle decorative circles */}
            {variant !== 'vibrant' && (
                <>
                    <span
                        aria-hidden="true"
                        className="pointer-events-none absolute -right-4 -bottom-5 size-20 rounded-full bg-white/10"
                    />
                    <span
                        aria-hidden="true"
                        className="pointer-events-none absolute -top-5 -right-2 size-14 rounded-full bg-white/5"
                    />
                </>
            )}

            <div className="relative z-10 flex items-start justify-between gap-2.5">
                <span className="text-[13px] font-medium leading-snug text-white/95">{resolvedTitle}</span>
                <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-white/18 transition-transform duration-150 group-hover:scale-110 motion-reduce:transition-none motion-reduce:group-hover:scale-100">
                    <Icon className="size-4 text-white" aria-hidden="true" />
                </div>
            </div>

            <div className="relative z-10 mt-2 text-2xl font-bold leading-tight tracking-tight sm:text-[26px]">
                {animatedValue}
            </div>

            <div className="relative z-10 mt-1 flex items-center justify-between gap-2 text-[11.5px] text-white/85">
                <span className="truncate">{resolvedSubtitle}</span>
                {active && (
                    <span className="rounded bg-white/25 px-1.5 py-0.5 text-[10px] font-semibold uppercase">
                        Active
                    </span>
                )}
            </div>
        </Comp>
    );
}

interface MetricCardGridProps {
    children: React.ReactNode;
    columns?: 2 | 3 | 4 | 5 | 6;
    className?: string;
}

const GRID_COLS: Record<NonNullable<MetricCardGridProps['columns']>, string> = {
    2: 'grid-cols-1 sm:grid-cols-2',
    3: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3',
    4: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4',
    5: 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5',
    6: 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-6',
};

export function MetricCardGrid({ children, columns = 5, className }: MetricCardGridProps) {
    return <div className={cn('grid gap-3 sm:gap-4', GRID_COLS[columns], className)}>{children}</div>;
}
