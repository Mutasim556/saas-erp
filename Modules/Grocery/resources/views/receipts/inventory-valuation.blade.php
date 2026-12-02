<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <style>
        body { font-family: sans-serif; font-size: 11px; color: #1e293b; }
        .header { border-bottom: 2px solid #065f46; padding-bottom: 10px; margin-bottom: 14px; }
        .title { font-size: 18px; font-weight: bold; }
        table { width: 100%; border-collapse: collapse; margin-top: 10px; }
        th, td { border: 1px solid #cbd5e1; padding: 6px; text-align: left; }
        th { background: #f8fafc; font-weight: bold; }
        .text-right { text-align: right; }
    </style>
</head>
<body>
    <div class="header">
        <div class="title">INVENTORY VALUATION REPORT / মজুদ মূল্যায়ন প্রতিবেদন</div>
        <div>Method: <strong>{{ strtoupper($costingMethod) }}</strong> | Known Carrying Value: <strong>BDT {{ number_format((float) $knownTotal, 2) }}</strong></div>
    </div>

    <table>
        <thead>
            <tr>
                <th>Product</th>
                <th>SKU</th>
                <th>Warehouse</th>
                <th class="text-right">Valued Qty</th>
                <th class="text-right">Avg Cost (BDT)</th>
                <th class="text-right">Carrying Value (BDT)</th>
                <th>Status</th>
            </tr>
        </thead>
        <tbody>
            @foreach($balances as $b)
                <tr>
                    <td>{{ $b->variant?->product?->name }}</td>
                    <td>{{ $b->variant?->sku }}</td>
                    <td>{{ $b->warehouse?->name }}</td>
                    <td class="text-right">{{ rtrim(rtrim(number_format((float) $b->valued_quantity, 6, '.', ''), '0'), '.') }} {{ $b->variant?->baseUnit?->short_name }}</td>
                    <td class="text-right">{{ number_format((float) $b->weighted_average_cost, 2) }}</td>
                    <td class="text-right">{{ number_format((float) $b->known_inventory_value, 2) }}</td>
                    <td>{{ $b->cost_completeness_status }}</td>
                </tr>
            @endforeach
        </tbody>
    </table>
</body>
</html>
