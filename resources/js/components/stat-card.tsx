import { type LucideIcon } from 'lucide-react';

export type StatCardColor = 'emerald' | 'indigo' | 'blue' | 'amber' | 'rose' | 'violet';

const COLOR_GRADIENTS: Record<StatCardColor, string> = {
    emerald: 'linear-gradient(135deg, #047857 0%, #059669 55%, #10B981 100%)',
    indigo: 'linear-gradient(135deg, #3730A3 0%, #4338CA 55%, #6366F1 100%)',
    blue: 'linear-gradient(135deg, #075985 0%, #0369A1 55%, #0EA5E9 100%)',
    amber: 'linear-gradient(135deg, #B45309 0%, #D97706 55%, #F59E0B 100%)',
    rose: 'linear-gradient(135deg, #BE123C 0%, #E11D48 55%, #F43F5E 100%)',
    violet: 'linear-gradient(135deg, #5B21B6 0%, #6D28D9 55%, #8B5CF6 100%)',
};

interface StatCardProps {
    title: string;
    value: string | number;
    subtitle?: string;
    icon: LucideIcon;
    color?: StatCardColor;
}

export function StatCard({ title, value, subtitle = 'Overview', icon: Icon, color = 'emerald' }: StatCardProps) {
    return (
        <div
            style={{ background: COLOR_GRADIENTS[color] }}
            className="flex flex-col justify-between rounded-xl p-5 text-white shadow-sm transition-transform duration-200 hover:-translate-y-0.5 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
        >
            <div className="flex items-start justify-between gap-3">
                <span className="text-sm font-medium text-white/95">{title}</span>
                <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-white/15">
                    <Icon className="size-4 text-white" aria-hidden="true" />
                </div>
            </div>
            <div className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">{value}</div>
            <div className="mt-1 text-xs text-white/80">{subtitle}</div>
        </div>
    );
}
