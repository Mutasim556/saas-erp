<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>{{ $receipt['reference_number'] }} — Customer Payment Receipt</title>
<style>
    body { font-family: 'freeserif', 'DejaVu Sans', sans-serif; color: #111827; font-size: {{ $format === '58mm' ? '9px' : ($format === '80mm' ? '10px' : '11px') }}; margin: 0; padding: 0; }
    .copy-block { position: relative; {{ $copy === 'both' ? 'margin-bottom: 18px; padding-bottom: 14px; border-bottom: 1px dashed #9ca3af;' : '' }} }
    .watermark { position: fixed; top: 35%; left: 15%; font-size: 48px; font-weight: bold; color: rgba(220, 38, 38, 0.18); transform: rotate(-25deg); z-index: 0; }
    .header { text-align: center; border-bottom: 1px solid #d1d5db; padding-bottom: 8px; margin-bottom: 10px; }
    .biz-name { font-size: {{ $format === 'a4' ? '18px' : '13px' }}; font-weight: bold; }
    .title { font-size: {{ $format === 'a4' ? '14px' : '11px' }}; font-weight: bold; margin-top: 4px; letter-spacing: 0.4px; }
    .copy-badge { display: inline-block; border: 1px solid #374151; padding: 2px 6px; font-size: 9px; margin-top: 4px; }
    .grid { width: 100%; border-collapse: collapse; margin-bottom: 10px; }
    .grid td { vertical-align: top; padding: 3px 4px; }
    .table { width: 100%; border-collapse: collapse; margin-top: 8px; margin-bottom: 10px; }
    .table th, .table td { border: 1px solid #d1d5db; padding: {{ $format === 'a4' ? '5px 7px' : '3px 4px' }}; }
    .table th { background: #f3f4f6; text-align: left; font-weight: bold; }
    .right { text-align: right; }
    .bold { font-weight: bold; }
    .muted { color: #6b7280; font-size: 9px; }
    .footer { margin-top: 14px; border-top: 1px solid #d1d5db; padding-top: 8px; font-size: 9px; text-align: center; color: #4b5563; }
</style>
</head>
<body>
@php
    $copies = $copy === 'both' ? ['Customer Copy', 'Office Copy'] : [$copy === 'office' ? 'Office Copy' : 'Customer Copy'];
    $titleEn = 'CUSTOMER PAYMENT RECEIPT';
    $titleBn = 'বাকি আদায়ের রসিদ';
    $titleText = $language === 'bn' ? $titleBn : ($language === 'bilingual' ? "$titleEn / $titleBn" : $titleEn);
@endphp

@if($receipt['is_draft'])
    <div class="watermark">DRAFT</div>
@elseif($receipt['is_reversed'])
    <div class="watermark">REVERSED</div>
@elseif($receipt['is_cancelled'])
    <div class="watermark">CANCELLED</div>
@endif

@foreach($copies as $copyLabel)
<div class="copy-block">
    <div class="header">
        <div class="biz-name">{{ $receipt['business']['name'] }}</div>
        @if(!empty($receipt['business']['shop_name']))
            <div class="muted">{{ $receipt['business']['shop_name'] }}</div>
        @endif
        @if(!empty($receipt['business']['address']))
            <div class="muted">{{ $receipt['business']['address'] }}</div>
        @endif
        @if(!empty($receipt['business']['phone']))
            <div class="muted">Tel: {{ $receipt['business']['phone'] }}</div>
        @endif
        <div class="title">{{ $titleText }}</div>
        <div class="copy-badge">{{ $copyLabel }} — {{ strtoupper($receipt['status']) }}</div>
    </div>

    <table class="grid">
        <tr>
            <td>
                <div><span class="bold">Receipt:</span> {{ $receipt['reference_number'] }}</div>
                <div><span class="bold">Date:</span> {{ $receipt['collection_date'] }}</div>
                <div><span class="bold">Collected By:</span> {{ $receipt['collected_by'] }}</div>
            </td>
            <td class="right">
                <div><span class="bold">Customer:</span> {{ $receipt['customer']['name'] }}</div>
                @if(!empty($receipt['customer']['name_bn']) && $language !== 'en')
                    <div>{{ $receipt['customer']['name_bn'] }}</div>
                @endif
                <div class="muted">Code: {{ $receipt['customer']['customer_code'] }}</div>
                @if(!empty($receipt['customer']['group_name']))
                    <div class="muted">Group: {{ $receipt['customer']['group_name'] }}</div>
                @endif
            </td>
        </tr>
    </table>

    @if($receipt['is_advance_application_only'])
        <p class="bold" style="border:1px solid #9ca3af; padding:4px; text-align:center;">
            ADVANCE APPLICATION — NO NEW MONEY RECEIVED
        </p>
    @endif

    @if(!empty($receipt['tenders']))
    <table class="table">
        <thead>
            <tr>
                <th>Payment Method</th>
                @if($format === 'a4')<th>Account / Reference</th>@endif
                <th class="right">Amount (BDT)</th>
            </tr>
        </thead>
        <tbody>
            @foreach($receipt['tenders'] as $t)
            <tr>
                <td>{{ $t['payment_method'] }}</td>
                @if($format === 'a4')<td>{{ $t['financial_account'] }} {{ $t['reference'] ? '('.$t['reference'].')' : '' }}</td>@endif
                <td class="right">{{ number_format((float)$t['amount'], 2) }}</td>
            </tr>
            @endforeach
        </tbody>
    </table>
    @endif

    @if(!empty($receipt['allocations']))
    <table class="table">
        <thead>
            <tr>
                <th>Invoice / Obligation</th>
                @if($format === 'a4')<th class="right">Prev Due</th>@endif
                <th class="right">Allocated</th>
                <th class="right">Remaining</th>
            </tr>
        </thead>
        <tbody>
            @foreach($receipt['allocations'] as $a)
            <tr>
                <td>{{ $a['reference_number'] }}</td>
                @if($format === 'a4')<td class="right">{{ $a['previous_outstanding'] !== null ? number_format((float)$a['previous_outstanding'], 2) : '—' }}</td>@endif
                <td class="right">{{ number_format((float)$a['allocated_amount'], 2) }}</td>
                <td class="right">{{ $a['remaining_outstanding'] !== null ? number_format((float)$a['remaining_outstanding'], 2) : '—' }}</td>
            </tr>
            @endforeach
        </tbody>
    </table>
    @endif

    <table class="table">
        <tbody>
            @if($receipt['summary']['previous_gross_receivables'] !== null)
            <tr>
                <td>Previous Gross Receivables</td>
                <td class="right">BDT {{ number_format((float)$receipt['summary']['previous_gross_receivables'], 2) }}</td>
            </tr>
            @endif
            <tr>
                <td class="bold">Total Received (Actual Money)</td>
                <td class="right bold">BDT {{ number_format((float)$receipt['summary']['total_tender_amount'], 2) }}</td>
            </tr>
            @if((float)$receipt['summary']['applied_advance_amount'] > 0)
            <tr>
                <td>Existing Advance Applied</td>
                <td class="right">BDT {{ number_format((float)$receipt['summary']['applied_advance_amount'], 2) }}</td>
            </tr>
            @endif
            <tr>
                <td>Allocated to Dues</td>
                <td class="right">BDT {{ number_format((float)$receipt['summary']['allocated_due_amount'], 2) }}</td>
            </tr>
            @if((float)$receipt['summary']['excess_to_advance_amount'] > 0)
            <tr>
                <td>New Advance Created</td>
                <td class="right">BDT {{ number_format((float)$receipt['summary']['excess_to_advance_amount'], 2) }}</td>
            </tr>
            @endif
            @if($receipt['summary']['remaining_gross_receivables'] !== null)
            <tr>
                <td class="bold">Remaining Gross Receivables (At Posting)</td>
                <td class="right bold">BDT {{ number_format((float)$receipt['summary']['remaining_gross_receivables'], 2) }}</td>
            </tr>
            @endif
        </tbody>
    </table>

    <div class="muted"><strong>Amount in Words:</strong> {{ $receipt['summary']['amount_in_words'] }}</div>

    <div class="footer">
        Thank you for your payment. Computer-generated receipt — {{ $receipt['business']['name'] }}.
    </div>
</div>
@endforeach
</body>
</html>
