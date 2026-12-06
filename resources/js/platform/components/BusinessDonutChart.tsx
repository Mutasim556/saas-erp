import { useReducedMotion } from 'framer-motion';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';

export interface StatusSlice {
    name: string;
    value: number;
    color: string;
}

export function BusinessDonutChart({ data, total }: { data: StatusSlice[]; total: number }) {
    const reduceMotion = useReducedMotion();
    const nonZero = data.filter((d) => d.value > 0);

    if (total === 0 || nonZero.length === 0) {
        return (
            <div className="flex h-[240px] items-center justify-center text-xs text-muted-foreground">
                No businesses registered yet.
            </div>
        );
    }

    return (
        <div className="space-y-4">
            <div className="relative h-[200px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                        <Pie
                            data={nonZero}
                            dataKey="value"
                            nameKey="name"
                            innerRadius="66%"
                            outerRadius="90%"
                            paddingAngle={4}
                            cornerRadius={4}
                            isAnimationActive={!reduceMotion}
                            animationDuration={750}
                        >
                            {nonZero.map((entry) => (
                                <Cell key={entry.name} fill={entry.color} />
                            ))}
                        </Pie>
                        <Tooltip />
                    </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                    <div className="text-2xl font-bold tabular-nums">{total}</div>
                    <div className="text-[11px] text-muted-foreground">Businesses</div>
                </div>
            </div>

            <div className="space-y-1.5 text-xs">
                {data.map((d) => {
                    const pct = total > 0 ? Math.round((d.value / total) * 100) : 0;
                    return (
                        <div key={d.name} className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: d.color }} />
                                <span>{d.name}</span>
                            </div>
                            <span className="font-mono font-medium tabular-nums">
                                {d.value} ({pct}%)
                            </span>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
