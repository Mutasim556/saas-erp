<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>Stock Movement Report Preview</title>
    <style>
        body { font-family: Arial, sans-serif; color: #111827; margin: 24px; font-size: 12px; }
        .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #059669; padding-bottom: 12px; margin-bottom: 16px; }
        .title { font-size: 20px; font-weight: bold; color: #065f46; }
        .meta { text-align: right; color: #4b5563; }
        .kpi-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 20px; }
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
            <div class="title">Stock Movement Reports & Inventory Activity</div>
            <div>Period: {{ $filters['from_date'] }} to {{ $filters['to_date'] }}</div>
        </div>
        <div class="meta">
            <div>Generated: {{ now()->format('d M Y, h:i A') }}</div>
            <button class="no-print" onclick="window.print()" style="margin-top:6px;padding:4px 10px;cursor:pointer;">Print</button>
        </div>
    </div>

    <div class="kpi-grid">
        <div class="kpi">
            <div class="kpi-label">Total Movements</div>
            <div class="kpi-value">{{ $overview['kpis']['movement_count'] ?? 0 }}</div>
        </div>
        <div class="kpi">
            <div class="kpi-label">External Stock In</div>
            <div class="kpi-value">{{ $overview['kpis']['external_in_count'] ?? 0 }}</div>
        </div>
        <div class="kpi">
            <div class="kpi-label">External Stock Out</div>
            <div class="kpi-value">{{ $overview['kpis']['external_out_count'] ?? 0 }}</div>
        </div>
        <div class="kpi">
            <div class="kpi-label">Internal Transfers</div>
            <div class="kpi-value">{{ $overview['kpis']['transfer_count'] ?? 0 }}</div>
        </div>
    </div>

    <table>
        <thead>
            <tr>
                <th>Ref</th>
                <th>Date</th>
                <th>Product</th>
                <th>SKU</th>
                <th>Type</th>
                <th>Direction</th>
                <th>Warehouse</th>
                <th class="num">Base Qty</th>
            </tr>
        </thead>
        <tbody>
            @forelse($rows as $row)
                <tr>
                    <td>{{ $row['movement_ref'] }}</td>
                    <td>{{ $row['created_at'] }}</td>
                    <td>{{ $row['product_name'] }}</td>
                    <td>{{ $row['sku'] }}</td>
                    <td>{{ $row['movement_type'] }}</td>
                    <td>{{ strtoupper($row['direction']) }}</td>
                    <td>{{ $row['warehouse_name'] }}</td>
                    <td class="num">{{ $row['base_quantity'] }} {{ $row['unit_name'] }}</td>
                </tr>
            @empty
                <tr>
                    <td colspan="8" style="text-align:center;color:#6b7280;">No stock movements found for this period.</td>
                </tr>
            @endforelse
        </tbody>
    </table>
</body>
</html>
