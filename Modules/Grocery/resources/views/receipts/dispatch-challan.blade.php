<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <style>
        body { font-family: sans-serif; font-size: 11px; color: #1e293b; }
        .header { border-bottom: 2px solid #0f172a; padding-bottom: 10px; margin-bottom: 14px; }
        .title { font-size: 18px; font-weight: bold; }
        .badge { display: inline-block; padding: 3px 8px; background: #e0e7ff; color: #3730a3; font-weight: bold; font-size: 10px; }
        table { width: 100%; border-collapse: collapse; margin-top: 12px; }
        th, td { border: 1px solid #cbd5e1; padding: 6px; text-align: left; }
        th { background: #f8fafc; font-weight: bold; }
        .text-right { text-align: right; }
        .signatures { margin-top: 40px; width: 100%; }
        .signatures td { border: none; width: 50%; padding-top: 30px; }
    </style>
</head>
<body>
    <div class="header">
        <div class="title">STOCK DISPATCH CHALLAN</div>
        <div>Dispatch Ref: <strong>{{ $dispatch->dispatch_number }}</strong> | Transfer Ref: <strong>{{ $dispatch->transfer?->transfer_number }}</strong></div>
        <div>Status: <span class="badge">{{ strtoupper($dispatch->status) }}</span></div>
    </div>

    <p>
        <strong>Source Warehouse:</strong> {{ $dispatch->sourceWarehouse?->name }} &nbsp;|&nbsp;
        <strong>Destination Warehouse:</strong> {{ $dispatch->destinationWarehouse?->name }}<br>
        <strong>Dispatched At:</strong> {{ $dispatch->dispatched_at?->timezone('Asia/Dhaka')->format('Y-m-d H:i') }} &nbsp;|&nbsp;
        <strong>Transport:</strong> {{ $dispatch->transport_method ?? 'N/A' }} ({{ $dispatch->vehicle_reference ?? '-' }})
    </p>

    <table>
        <thead>
            <tr>
                <th>#</th>
                <th>Product</th>
                <th>SKU</th>
                <th class="text-right">Dispatched Qty</th>
                <th class="text-right">Base Qty</th>
            </tr>
        </thead>
        <tbody>
            @foreach($dispatch->items as $idx => $item)
                <tr>
                    <td>{{ $idx + 1 }}</td>
                    <td>{{ $item->variant?->product?->name }} {{ $item->variant?->name ? '(' . $item->variant->name . ')' : '' }}</td>
                    <td>{{ $item->variant?->sku }}</td>
                    <td class="text-right">{{ number_format((float) $item->dispatched_quantity, 2) }}</td>
                    <td class="text-right">{{ number_format((float) $item->base_quantity, 2) }}</td>
                </tr>
            @endforeach
        </tbody>
    </table>

    <p style="margin-top: 10px;"><strong>Notes:</strong> {{ $dispatch->notes ?? '-' }}</p>

    <table class="signatures">
        <tr>
            <td>____________________________<br>Dispatched By ({{ $dispatch->dispatchedBy?->name ?? 'Authorized Staff' }})</td>
            <td class="text-right">____________________________<br>Receiver Signature</td>
        </tr>
    </table>
</body>
</html>
