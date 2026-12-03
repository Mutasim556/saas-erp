<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>Executive Business Dashboard Summary</title>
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
    <h1>Executive Business Dashboard Summary</h1>
    <div class="sub">Period: {{ $overview['period']['from'] }} to {{ $overview['period']['to'] }} · Generated on {{ $generatedAt }} by {{ $generatedBy }}</div>

    <table>
        <thead>
            <tr>
                <th>Executive KPI</th>
                <th class="right">Amount / Value</th>
            </tr>
        </thead>
        <tbody>
            <tr><td>Net Sales Revenue</td><td class="right">BDT {{ number_format((float) $overview['kpis']['net_sales_revenue'], 2) }}</td></tr>
            <tr><td>Gross Profit</td><td class="right">BDT {{ number_format((float) $overview['kpis']['gross_profit'], 2) }}</td></tr>
            <tr><td>Operating Expenses</td><td class="right">BDT {{ number_format((float) $overview['kpis']['operating_expenses'], 2) }}</td></tr>
            <tr><td>Net Profit</td><td class="right">BDT {{ number_format((float) $overview['kpis']['net_profit'], 2) }}</td></tr>
            <tr><td>Liquid Funds</td><td class="right">BDT {{ number_format((float) $overview['kpis']['liquid_funds'], 2) }}</td></tr>
            <tr><td>Inventory Carrying Value</td><td class="right">BDT {{ number_format((float) $overview['kpis']['inventory_value'], 2) }}</td></tr>
        </tbody>
    </table>

    <div class="footer">Authoritative G077–G086 business intelligence summary.</div>
</body>
</html>
