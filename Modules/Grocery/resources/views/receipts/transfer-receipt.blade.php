<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <style>
        body { font-family: sans-serif; font-size: 11px; color: #1e293b; }
        .header { border-bottom: 2px solid #065f46; padding-bottom: 10px; margin-bottom: 14px; }
        .title { font-size: 18px; font-weight: bold; }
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
        <div class="title">GOODS RECEIVING ACKNOWLEDGMENT / পণ্য গ্রহণ রসিদ</div>
        <div>Receipt Ref: <strong>{{ $receipt->receipt_number }}</strong> | Dispatch Ref: <strong>{{ $receipt->dispatch?->dispatch_number }}</strong> | Transfer Ref: <strong>{{ $receipt->transfer?->transfer_number }}</strong></div>
    </div>

    <p>
        <strong>Destination Warehouse:</strong> {{ $receipt->destinationWarehouse?->name }}<br>
        <strong>Received At:</strong> {{ $receipt->received_at?->timezone('Asia/Dhaka')->format('Y-m-d H:i') }} &nbsp;|&nbsp;
        <strong>Received By:</strong> {{ $receipt->receivedBy?->name ?? 'Authorized Staff' }}
    </p>

    <table>
        <thead>
            <tr>
                <th>#</th>
                <th>Product</th>
                <th class="text-right">Saleable</th>
                <th class="text-right">Damaged</th>
                <th class="text-right">Expired</th>
                <th class="text-right">Quarantined</th>
                <th class="text-right">Missing</th>
            </tr>
        </thead>
        <tbody>
            @foreach($receipt->items as $idx => $item)
                <tr>
                    <td>{{ $idx + 1 }}</td>
                    <td>{{ $item->variant?->product?->name }}</td>
                    <td class="text-right">{{ number_format((float) $item->saleable_quantity, 2) }}</td>
                    <td class="text-right">{{ number_format((float) $item->damaged_quantity, 2) }}</td>
                    <td class="text-right">{{ number_format((float) $item->expired_quantity, 2) }}</td>
                    <td class="text-right">{{ number_format((float) $item->quarantined_quantity, 2) }}</td>
                    <td class="text-right">{{ number_format((float) $item->missing_quantity, 2) }}</td>
                </tr>
            @endforeach
        </tbody>
    </table>

    <table class="signatures">
        <tr>
            <td>____________________________<br>Receiving Officer</td>
            <td class="text-right">____________________________<br>Warehouse Supervisor</td>
        </tr>
    </table>
</body>
</html>
