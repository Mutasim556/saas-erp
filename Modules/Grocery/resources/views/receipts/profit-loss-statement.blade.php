<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>Profit &amp; Loss Statement</title>
    <style>
        body { font-family: DejaVu Sans, sans-serif; font-size: 11px; color: #0f172a; margin: 24px; }
        h1 { font-size: 18px; margin: 0 0 4px; }
        .sub { color: #64748b; font-size: 10px; margin-bottom: 16px; }
        table { width: 100%; border-collapse: collapse; margin-top: 12px; }
        th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; }
        th { background: #f1f5f9; font-weight: bold; }
        .right { text-align: right; }
        .total { background: #f8fafc; font-weight: bold; }
        .footer { margin-top: 24px; font-size: 9px; color: #64748b; }
    </style>
</head>
<body>
    <h1>Profit &amp; Loss Statement</h1>
    <div class="sub">Generated on {{ $generatedAt }} by {{ $generatedBy }}</div>

    <table>
        <thead>
            <tr>
                <th>Statement Line</th>
                <th class="right">Amount (BDT)</th>
            </tr>
        </thead>
        <tbody>
            <tr><td>Gross Sales</td><td class="right">{{ number_format((float) $dashboard['kpis']['gross_sales'], 2) }}</td></tr>
            <tr><td>Sales Discounts</td><td class="right">-{{ number_format((float) $dashboard['kpis']['sales_discounts'], 2) }}</td></tr>
            <tr><td>Return Revenue Adjustments</td><td class="right">-{{ number_format((float) $dashboard['kpis']['return_revenue_impact'], 2) }}</td></tr>
            <tr class="total"><td>Net Sales Revenue</td><td class="right">{{ number_format((float) $dashboard['kpis']['net_sales_revenue'], 2) }}</td></tr>
            <tr><td>Net Cost of Goods Sold</td><td class="right">-{{ number_format((float) $dashboard['kpis']['net_cogs'], 2) }}</td></tr>
            <tr class="total"><td>Gross Profit ({{ $dashboard['kpis']['gross_margin_pct'] !== null ? $dashboard['kpis']['gross_margin_pct'].'%' : 'N/A' }})</td><td class="right">{{ number_format((float) $dashboard['kpis']['gross_profit'], 2) }}</td></tr>
            <tr><td>Recognized Operating Expenses</td><td class="right">-{{ number_format((float) $dashboard['kpis']['operating_expenses'], 2) }}</td></tr>
            <tr><td>Separately Recognized Inventory Losses</td><td class="right">-{{ number_format((float) $dashboard['kpis']['inventory_losses'], 2) }}</td></tr>
            <tr class="total"><td>Operating Profit ({{ $dashboard['kpis']['operating_margin_pct'] !== null ? $dashboard['kpis']['operating_margin_pct'].'%' : 'N/A' }})</td><td class="right">{{ number_format((float) $dashboard['kpis']['operating_profit'], 2) }}</td></tr>
            <tr class="total"><td>Net Profit ({{ $dashboard['kpis']['net_margin_pct'] !== null ? $dashboard['kpis']['net_margin_pct'].'%' : 'N/A' }})</td><td class="right">{{ number_format((float) $dashboard['kpis']['net_profit'], 2) }}</td></tr>
        </tbody>
    </table>

    <div class="footer">Authoritative G081/G082 sales &amp; COGS snapshots integrated with G077 recognized operating expenses.</div>
</body>
</html>
