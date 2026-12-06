import { useReducedMotion } from 'framer-motion';
import { useId } from 'react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

export interface UserGrowthPoint {
    label: string;
    users: number;
}

export function UserGrowthAreaChart({ data }: { data: UserGrowthPoint[] }) {
    const uid = useId().replace(/:/g, '');
    const reduceMotion = useReducedMotion();

    if (!data || data.length === 0) {
        return (
            <div className="flex h-[220px] items-center justify-center text-xs text-muted-foreground">
                No user registrations recorded in this period.
            </div>
        );
    }

    const gradId = `user-area-${uid}`;

    return (
        <div className="h-[220px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data} margin={{ top: 10, right: 8, bottom: 0, left: -12 }}>
                    <defs>
                        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#38BDF8" stopOpacity={0.35} />
                            <stop offset="100%" stopColor="#38BDF8" stopOpacity={0} />
                        </linearGradient>
                    </defs>
                    <CartesianGrid vertical={false} strokeDasharray="4 4" stroke="rgba(148,163,184,0.25)" />
                    <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: '#64748B', fontSize: 12 }} />
                    <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: '#64748B', fontSize: 12 }} />
                    <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #E8EBF3', fontSize: 12 }} />
                    <Area
                        type="monotone"
                        dataKey="users"
                        name="Registered Users"
                        stroke="#0EA5E9"
                        strokeWidth={2.5}
                        fill={`url(#${gradId})`}
                        isAnimationActive={!reduceMotion}
                        animationDuration={850}
                    />
                </AreaChart>
            </ResponsiveContainer>
        </div>
    );
}
