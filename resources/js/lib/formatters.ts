export function formatQuantity(value: string | number | null | undefined, unit?: string | null): string {
    if (value === null || value === undefined || value === '') return '—';
    const num = Number(value);
    if (!Number.isFinite(num)) return String(value);
    const formatted = Number.isInteger(num) ? String(num) : String(parseFloat(num.toFixed(6)));
    return unit ? `${formatted} ${unit}` : formatted;
}

export function formatBdt(value: string | number | null | undefined): string {
    if (value === null || value === undefined || value === '') return '—';
    const num = Number(value);
    if (!Number.isFinite(num)) return String(value);
    return `৳${num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
