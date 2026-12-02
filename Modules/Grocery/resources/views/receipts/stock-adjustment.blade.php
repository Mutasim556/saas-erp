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
        <div class="title">STOCK ADJUSTMENT VOUCHER / মজুদ সমন্বয় ভাউচার</div>
        <div>Ref: <strong>{{ $adjustment->adjustment_number }}</strong> | Status: <strong>{{ strtoupper($adjustment->document_status) }}</strong></div>
    </div>

    <p>
        <strong>Warehouse:</strong> {{ $adjustment->warehouse?->name }} &nbsp;|&nbsp;
        <strong>Date:</strong> {{ $adjustment->adjustment_date?->format('Y-m-d') }} &nbsp;|&nbsp;
        <strong>Mode:</strong> {{ $adjustment->adjustment_mode }}<br>
        <strong>Reason:</strong> {{ $adjustment->reason?->name ?? $adjustment->reason_text ?? '-' }}
    </p>

    <table>
        <thead>
            <tr>
                <th>#</th>
                <th>Product</th>
                <th class="text-right">System</th>
                <th class="text-right">Adjustment</th>
                <th class="text-right">After</th>
                <th class="text-right">Value (BDT)</th>
            </tr>
        </thead>
        <tbody>
            @foreach($adjustment->items as $idx => $item)
                <tr>
                    <td>{{ $idx + 1 }}</td>
                    <td>{{ $item->variant?->product?->name }}</td>
                    <td class="text-right">{{ number_format((float) $item->system_quantity_snapshot, 2) }}</td>
                    <td class="text-right">{{ number_format((float) $item->adjustment_quantity, 2) }}</td>
                    <td class="text-right">{{ number_format((float) $item->system_quantity_snapshot + (float) $item->base_quantity, 2) }}</td>
                    <td class="text-right">{{ number_format((float) $item->total_cost, 2) }}</td>
                </tr>
            @endforeach
        </tbody>
    </table>
</body>
</html>
