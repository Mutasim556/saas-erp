<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>Gross Profit Statement</title>
    <style>
        body { font-family: DejaVu Sans, sans-serif; font-size: 11px; color: #0f172a; margin: 24px; }
        h1 { font-size: 18px; margin: 0 0 4px; }
        .sub { color: #64748b; font-size: 10px; margin-bottom: 16px; }
        table { width: 100%; border-collapse: collapse; margin-top: 12px; }
        th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; }
        th { background: #f1f5f9; font-weight: bold; }
        .right { text-align: right; }
        .footer { margin-top: 24px; font-size: 9px; color: #64748b; }
    </style>
</head>
<body>
    <h1>Gross Profit &amp; Profitability Statement</h1>
    <div class="sub">Generated on {{ $generatedAt }} by {{ $generatedBy }}</div>

    <table>
        <thead>
            <tr>
                <th>Metric</th>
                <th class="right">Amount / Value</th>
            </tr>
        </thead>
        <tbody>
            <tr><td>Gross Sales</td><td class="right">BDT {{ number_format((float) $dashboard['kpis']['gross_sales'], 2) }}</td></tr>
            <tr><td>Sales Discounts</td><td class="right">BDT {{ number_format((float) $dashboard['kpis']['sales_discounts'], 2) }}</td></tr>
            <tr><td>Return Revenue Impact</td><td class="right">BDT {{ number_format((float) $dashboard['kpis']['return_revenue_impact'], 2) }}</td></tr>
            <tr><td><strong>Net Sales Revenue</strong></td><td class="right"><strong>BDT {{ number_format((float) $dashboard['kpis']['net_sales_revenue'], 2) }}</strong></td></tr>
            <tr><td>Net Cost of Goods Sold</td><td class="right">BDT {{ number_format((float) $dashboard['kpis']['net_cogs'], 2) }}</td></tr>
            <tr><td><strong>Gross Profit</strong></td><td class="right"><strong>BDT {{ number_format((float) $dashboard['kpis']['gross_profit'], 2) }}</strong></td></tr>
            <tr><td>Gross Margin</td><td class="right">{{ $dashboard['kpis']['gross_margin_pct'] !== null ? $dashboard['kpis']['gross_margin_pct'].'%' : 'N/A' }}</td></tr>
            <tr><td>Historical Cost Coverage</td><td class="right">{{ $dashboard['kpis']['cost_coverage_pct'] !== null ? $dashboard['kpis']['cost_coverage_pct'].'%' : 'N/A' }} ({{ $dashboard['kpis']['costed_lines'] }}/{{ $dashboard['kpis']['total_sales_lines'] }} lines)</td></tr>
        </tbody>
    </table>

    <div class="footer">Authoritative historical sales revenue and G032/G081 cost snapshots.</div>
</body>
</html>
