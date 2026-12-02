import { MetricCard, type MetricCardColor, type MetricCardProps } from './MetricCard';

export type StatCardColor = MetricCardColor;

export function StatCard(props: MetricCardProps) {
    return <MetricCard {...props} />;
}
