<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>Financial Closing Statement - {{ $period->period_ref }}</title>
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
    <h1>Financial Closing Statement ({{ $period->period_ref }})</h1>
    <div class="sub">{{ $period->name }} · {{ $period->start_date->format('Y-m-d') }} to {{ $period->end_date->format('Y-m-d') }} · Version {{ $period->closing_version }} · Status: {{ strtoupper($period->status) }}</div>

    <table>
        <thead>
            <tr>
                <th>Financial Line</th>
                <th class="right">Amount (BDT)</th>
            </tr>
        </thead>
        <tbody>
            <tr><td>Net Sales Revenue</td><td class="right">{{ number_format((float) $period->net_sales_revenue, 2) }}</td></tr>
            <tr><td>Net Cost of Goods Sold</td><td class="right">-{{ number_format((float) $period->net_cogs, 2) }}</td></tr>
            <tr><td><strong>Gross Profit</strong></td><td class="right"><strong>{{ number_format((float) $period->gross_profit, 2) }}</strong></td></tr>
            <tr><td>Operating Expenses</td><td class="right">-{{ number_format((float) $period->operating_expenses, 2) }}</td></tr>
            <tr><td><strong>Net Profit</strong></td><td class="right"><strong>{{ number_format((float) $period->net_profit, 2) }}</strong></td></tr>
        </tbody>
    </table>

    <div class="footer">Generated on {{ $generatedAt }} by {{ $generatedBy }}. Immutable closing snapshot preserved.</div>
</body>
</html>
