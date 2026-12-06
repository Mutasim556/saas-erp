<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>Cost of Goods Sold Statement</title>
    <style>
        body { font-family: DejaVu Sans, sans-serif; font-size: 11px; color: #1e293b; }
        .header { border-bottom: 2px solid #4338ca; padding-bottom: 10px; margin-bottom: 16px; }
        .title { font-size: 18px; font-weight: bold; color: #312e81; }
        .meta { font-size: 10px; color: #475569; margin-top: 4px; }
        table { width: 100%; border-collapse: collapse; margin-top: 12px; }
        th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; }
        th { background: #f1f5f9; font-weight: bold; }
        .right { text-align: right; }
    </style>
</head>
<body>
    <div class="header">
        <div class="title">{{ $business->name }} — Cost of Goods Sold Statement</div>
        <div class="meta">
            Valuation Method: {{ strtoupper($dashboard['valuation_method'] ?? 'fifo') }} |
            Period: {{ $filters['date_from'] ?: 'All Time' }} to {{ $filters['date_to'] ?: 'Present' }} |
            Generated: {{ now('Asia/Dhaka')->format('d M Y, h:i A') }}
        </div>
    </div>

    <table>
        <thead>
            <tr>
                <th>Metric</th>
                <th class="right">Amount / Value</th>
            </tr>
        </thead>
        <tbody>
            <tr><td>Gross Sales COGS</td><td class="right">BDT {{ number_format((float) $dashboard['kpis']['gross_sales_cogs'], 2) }}</td></tr>
            <tr><td>Return Cost Restorations</td><td class="right">BDT {{ number_format((float) $dashboard['kpis']['return_cost_adjustments'], 2) }}</td></tr>
            <tr><td><strong>Net COGS</strong></td><td class="right"><strong>BDT {{ number_format((float) $dashboard['kpis']['net_cogs'], 2) }}</strong></td></tr>
            <tr><td>Known Inventory Carrying Value</td><td class="right">BDT {{ number_format((float) $dashboard['kpis']['inventory_carrying_value'], 2) }}</td></tr>
            <tr><td>Historical Cost Coverage</td><td class="right">{{ $dashboard['kpis']['cost_coverage_pct'] !== null ? $dashboard['kpis']['cost_coverage_pct'] . '%' : 'Not Applicable' }}</td></tr>
        </tbody>
    </table>
</body>
</html>
