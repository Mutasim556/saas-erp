<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <style>
        body { font-family: sans-serif; font-size: 11px; color: #1e293b; }
        .header { border-bottom: 2px solid #0f172a; padding-bottom: 10px; margin-bottom: 14px; }
        .title { font-size: 18px; font-weight: bold; }
        table { width: 100%; border-collapse: collapse; margin-top: 12px; }
        th, td { border: 1px solid #cbd5e1; padding: 6px; text-align: left; }
        th { background: #f8fafc; font-weight: bold; }
        .text-right { text-align: right; }
    </style>
</head>
<body>
    <div class="header">
        <div class="title">PHYSICAL STOCK COUNT SHEET / ভৌত মজুদ গণনা</div>
        <div>Ref: <strong>{{ $stockCount->count_number }}</strong> | Title: <strong>{{ $stockCount->title }}</strong></div>
    </div>

    <p>
        <strong>Warehouse:</strong> {{ $stockCount->warehouse?->name }} &nbsp;|&nbsp;
        <strong>Method:</strong> {{ $stockCount->count_method }} &nbsp;|&nbsp;
        <strong>Blind:</strong> {{ $stockCount->is_blind ? 'YES' : 'NO' }}
    </p>

    <table>
        <thead>
            <tr>
                <th>#</th>
                <th>Product</th>
                <th>SKU</th>
                @if(!$stockCount->is_blind)
                    <th class="text-right">Expected</th>
                @endif
                <th class="text-right">Counted</th>
                @if(!$stockCount->is_blind)
                    <th class="text-right">Discrepancy</th>
                @endif
            </tr>
        </thead>
        <tbody>
            @foreach($stockCount->items as $idx => $item)
                <tr>
                    <td>{{ $idx + 1 }}</td>
                    <td>{{ $item->variant?->product?->name }}</td>
                    <td>{{ $item->variant?->sku }}</td>
                    @if(!$stockCount->is_blind)
                        <td class="text-right">{{ number_format((float) $item->expected_quantity_snapshot, 2) }}</td>
                    @endif
                    <td class="text-right">{{ $item->counted_quantity !== null ? number_format((float) $item->counted_quantity, 2) : '____' }}</td>
                    @if(!$stockCount->is_blind)
                        <td class="text-right">{{ $item->discrepancy_quantity !== null ? number_format((float) $item->discrepancy_quantity, 2) : '-' }}</td>
                    @endif
                </tr>
            @endforeach
        </tbody>
    </table>
</body>
</html>
