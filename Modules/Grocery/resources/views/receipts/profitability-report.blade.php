<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>Profitability Report Preview</title>
    <style>
        body { font-family: Arial, sans-serif; color: #111827; margin: 24px; font-size: 12px; }
        .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #059669; padding-bottom: 12px; margin-bottom: 16px; }
        .title { font-size: 20px; font-weight: bold; color: #065f46; }
        .meta { text-align: right; color: #4b5563; }
        .kpi-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-bottom: 20px; }
        .kpi { border: 1px solid #e5e7eb; border-radius: 8px; padding: 10px; background: #f9fafb; }
        .kpi-label { font-size: 11px; color: #6b7280; }
        .kpi-value { font-size: 16px; font-weight: bold; margin-top: 4px; }
        table { width: 100%; border-collapse: collapse; margin-top: 12px; }
        th, td { border: 1px solid #e5e7eb; padding: 8px; text-align: left; }
        th { background: #f3f4f6; font-weight: 600; }
        .num { text-align: right; }
        @media print { .no-print { display: none; } }
    </style>
</head>
<body>
    <div class="header">
        <div>
            <div class="title">Profitability Reports & Analytics</div>
            <div>Period: {{ $filters['from_date'] }} to {{ $filters['to_date'] }}</div>
        </div>
        <div class="meta">
            <div>Generated: {{ now()->format('d M Y, h:i A') }}</div>
            <button class="no-print" onclick="window.print()" style="margin-top:6px;padding:4px 10px;cursor:pointer;">Print</button>
        </div>
    </div>

    <div class="kpi-grid">
        <div class="kpi">
            <div class="kpi-label">Net Revenue</div>
            <div class="kpi-value">৳{{ number_format($overview['kpis']['net_revenue'] ?? 0, 2) }}</div>
        </div>
        <div class="kpi">
            <div class="kpi-label">Historical COGS</div>
            <div class="kpi-value">৳{{ number_format($overview['kpis']['historical_cogs'] ?? 0, 2) }}</div>
        </div>
        <div class="kpi">
            <div class="kpi-label">Gross Profit ({{ number_format($overview['kpis']['gross_margin'] ?? 0, 2) }}%)</div>
            <div class="kpi-value">৳{{ number_format($overview['kpis']['gross_profit'] ?? 0, 2) }}</div>
        </div>
    </div>

    <table>
        <thead>
            <tr>
                <th>Product</th>
                <th>SKU</th>
                <th>Category</th>
                <th class="num">Sold Qty</th>
                <th class="num">Net Revenue</th>
                <th class="num">Historical COGS</th>
                <th class="num">Gross Profit</th>
                <th class="num">Margin %</th>
                <th>Status</th>
            </tr>
        </thead>
        <tbody>
            @forelse($rows as $row)
                <tr>
                    <td>{{ $row['product_name'] }}</td>
                    <td>{{ $row['sku'] }}</td>
                    <td>{{ $row['category_name'] }}</td>
                    <td class="num">{{ $row['sold_qty'] }}</td>
                    <td class="num">৳{{ number_format($row['net_revenue'], 2) }}</td>
                    <td class="num">৳{{ number_format($row['historical_cogs'], 2) }}</td>
                    <td class="num">৳{{ number_format($row['gross_profit'], 2) }}</td>
                    <td class="num">{{ number_format($row['gross_margin'], 2) }}%</td>
                    <td>{{ $row['status'] }}</td>
                </tr>
            @empty
                <tr>
                    <td colspan="9" style="text-align:center;color:#6b7280;">No profitability records found for this period.</td>
                </tr>
            @endforelse
        </tbody>
    </table>
</body>
</html>
