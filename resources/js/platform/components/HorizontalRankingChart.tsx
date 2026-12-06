import { useReducedMotion } from 'framer-motion';
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

export interface RankingItem {
    name: string;
    count: number;
    color: string;
}

export function HorizontalRankingChart({ data }: { data: RankingItem[] }) {
    const reduceMotion = useReducedMotion();

    if (!data || data.length === 0) {
        return (
            <div className="flex h-[220px] items-center justify-center text-xs text-muted-foreground">
                No ranking data available.
            </div>
        );
    }

    return (
        <div className="h-[220px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data} layout="vertical" margin={{ top: 6, right: 16, bottom: 0, left: 10 }}>
                    <CartesianGrid horizontal={false} strokeDasharray="4 4" stroke="rgba(148,163,184,0.25)" />
                    <XAxis type="number" allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: '#64748B', fontSize: 12 }} />
                    <YAxis type="category" dataKey="name" axisLine={false} tickLine={false} width={96} tick={{ fill: '#64748B', fontSize: 12 }} />
                    <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #E8EBF3', fontSize: 12 }} />
                    <Bar dataKey="count" radius={[0, 6, 6, 0]} maxBarSize={24} isAnimationActive={!reduceMotion} animationDuration={750}>
                        {data.map((entry) => (
                            <Cell key={entry.name} fill={entry.color} />
                        ))}
                    </Bar>
                </BarChart>
            </ResponsiveContainer>
        </div>
    );
}
