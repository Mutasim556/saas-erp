<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>{{ $transfer->transfer_number }} — Stock Transfer Request</title>
<style>
    body { font-family: 'freeserif', 'DejaVu Sans', sans-serif; color: #111827; font-size: 11px; }
    .watermark { position: fixed; top: 38%; left: 10%; font-size: 32px; font-weight: bold; color: rgba(220, 38, 38, 0.14); transform: rotate(-25deg); }
    .header { text-align: center; border-bottom: 1px solid #d1d5db; padding-bottom: 8px; margin-bottom: 12px; }
    .biz { font-size: 17px; font-weight: bold; }
    .title { font-size: 13px; font-weight: bold; margin-top: 4px; }
    .grid { width: 100%; border-collapse: collapse; margin-bottom: 12px; }
    .grid td { padding: 3px 4px; vertical-align: top; }
    .table { width: 100%; border-collapse: collapse; margin-top: 8px; }
    .table th, .table td { border: 1px solid #d1d5db; padding: 5px 7px; }
    .table th { background: #f3f4f6; text-align: left; }
    .right { text-align: right; }
</style>
</head>
<body>
<div class="watermark">STOCK TRANSFER REQUEST — NOT DISPATCHED</div>
<div class="header">
    <div class="biz">{{ $business->name }}</div>
    <div class="title">STOCK TRANSFER REQUEST — {{ $transfer->transfer_number }}</div>
    <div>Status: {{ strtoupper($transfer->document_status) }} | Approval: {{ strtoupper($transfer->approval_status) }}</div>
</div>
<table class="grid">
    <tr>
        <td>
            <strong>Source:</strong> {{ $transfer->sourceShop?->name ?? 'Central' }} — {{ $transfer->sourceWarehouse?->name }}<br>
            <strong>Requested Date:</strong> {{ $transfer->requested_date?->toDateString() }}<br>
            <strong>Requested By:</strong> {{ $transfer->requestedBy?->name ?? 'System' }}
        </td>
        <td class="right">
            <strong>Destination:</strong> {{ $transfer->destinationShop?->name ?? 'Central' }} — {{ $transfer->destinationWarehouse?->name }}<br>
            <strong>Approved By:</strong> {{ $transfer->approvedBy?->name ?? 'Pending' }}<br>
            <strong>Reason:</strong> {{ $transfer->transfer_reason ?? '—' }}
        </td>
    </tr>
</table>
<table class="table">
    <thead>
        <tr>
            <th>#</th>
            <th>Product</th>
            <th>SKU</th>
            <th class="right">Requested Qty</th>
            <th class="right">Base Qty</th>
        </tr>
    </thead>
    <tbody>
        @foreach($transfer->items as $idx => $item)
        <tr>
            <td>{{ $idx + 1 }}</td>
            <td>{{ $item->product?->name }} {{ $item->variant?->variant_name ? '('.$item->variant->variant_name.')' : '' }}</td>
            <td>{{ $item->variant?->sku ?? $item->product?->sku }}</td>
            <td class="right">{{ number_format((float)$item->requested_quantity, 2) }}</td>
            <td class="right">{{ number_format((float)$item->base_quantity, 2) }}</td>
        </tr>
        @endforeach
    </tbody>
</table>
</body>
</html>
