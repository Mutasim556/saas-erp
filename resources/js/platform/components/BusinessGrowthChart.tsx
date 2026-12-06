import { useReducedMotion } from 'framer-motion';
import { useId, useState } from 'react';
import {
    Bar,
    BarChart,
    CartesianGrid,
    Legend,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from 'recharts';

export interface GrowthPoint {
    label: string;
    registrations: number;
    activations: number;
}

export function BusinessGrowthChart({ data }: { data: GrowthPoint[] }) {
    const uid = useId().replace(/:/g, '');
    const reduceMotion = useReducedMotion();
    const [showReg, setShowReg] = useState(true);
    const [showAct, setShowAct] = useState(true);

    if (!data || data.length === 0) {
        return (
            <div className="flex h-[280px] items-center justify-center text-xs text-muted-foreground">
                No business registrations recorded in this period.
            </div>
        );
    }

    const regId = `reg-${uid}`;
    const actId = `act-${uid}`;

    return (
        <div className="h-[280px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data} barGap={6} barCategoryGap="25%" margin={{ top: 12, right: 8, bottom: 0, left: -12 }}>
                    <defs>
                        <linearGradient id={regId} x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#A78BFA" />
                            <stop offset="100%" stopColor="#4F46E5" />
                        </linearGradient>
                        <linearGradient id={actId} x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#5EDBC8" />
                            <stop offset="100%" stopColor="#0D9488" />
                        </linearGradient>
                    </defs>
                    <CartesianGrid vertical={false} strokeDasharray="4 4" stroke="rgba(148,163,184,0.25)" />
                    <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: '#64748B', fontSize: 12 }} />
                    <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: '#64748B', fontSize: 12 }} />
                    <Tooltip
                        cursor={{ fill: 'rgba(99,91,219,0.08)' }}
                        contentStyle={{
                            borderRadius: 12,
                            border: '1px solid #E8EBF3',
                            fontSize: 12,
                        }}
                    />
                    <Legend
                        onClick={(e) => {
                            if (e.dataKey === 'registrations') setShowReg((v) => !v);
                            if (e.dataKey === 'activations') setShowAct((v) => !v);
                        }}
                        wrapperStyle={{ fontSize: 12, cursor: 'pointer' }}
                    />
                    <Bar
                        hide={!showReg}
                        name="Registrations"
                        dataKey="registrations"
                        fill={`url(#${regId})`}
                        radius={[6, 6, 0, 0]}
                        maxBarSize={30}
                        isAnimationActive={!reduceMotion}
                        animationDuration={800}
                    />
                    <Bar
                        hide={!showAct}
                        name="Activations"
                        dataKey="activations"
                        fill={`url(#${actId})`}
                        radius={[6, 6, 0, 0]}
                        maxBarSize={30}
                        isAnimationActive={!reduceMotion}
                        animationBegin={100}
                        animationDuration={800}
                    />
                </BarChart>
            </ResponsiveContainer>
        </div>
    );
}
