<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <style>
        body { font-family: sans-serif; font-size: 11px; color: #1e293b; }
        .header { border-bottom: 2px solid #0f172a; padding-bottom: 10px; margin-bottom: 14px; }
        .title { font-size: 18px; font-weight: bold; }
        .summary { width: 100%; margin-bottom: 12px; border-collapse: collapse; }
        .summary td { border: 1px solid #cbd5e1; padding: 6px; width: 25%; background: #f8fafc; }
        table.ledger { width: 100%; border-collapse: collapse; }
        table.ledger th, table.ledger td { border: 1px solid #cbd5e1; padding: 6px; text-align: left; }
        table.ledger th { background: #f1f5f9; font-weight: bold; }
        .text-right { text-align: right; }
    </style>
</head>
<body>
    <div class="header">
        <div class="title">STOCK LEDGER STATEMENT / মজুদ খতিয়ান বিবরণী</div>
        <div>
            <strong>Product:</strong> {{ $variant?->product?->name }} ({{ $variant?->sku }}) &nbsp;|&nbsp;
            <strong>Period:</strong> {{ $ledger['date_from'] }} to {{ $ledger['date_to'] }}
        </div>
    </div>

    <table class="summary">
        <tr>
            <td><strong>Opening Balance</strong><br>{{ rtrim(rtrim(number_format((float) $ledger['opening_balance'], 6, '.', ''), '0'), '.') }} {{ $unit }}</td>
            <td><strong>Total Stock In</strong><br>+{{ rtrim(rtrim(number_format((float) $ledger['total_in'], 6, '.', ''), '0'), '.') }} {{ $unit }}</td>
            <td><strong>Total Stock Out</strong><br>-{{ rtrim(rtrim(number_format((float) $ledger['total_out'], 6, '.', ''), '0'), '.') }} {{ $unit }}</td>
            <td><strong>Closing Balance</strong><br>{{ rtrim(rtrim(number_format((float) $ledger['closing_balance'], 6, '.', ''), '0'), '.') }} {{ $unit }}</td>
        </tr>
    </table>

    <table class="ledger">
        <thead>
            <tr>
                <th>Date</th>
                <th>Movement Type</th>
                <th>Warehouse</th>
                <th>Source</th>
                <th class="text-right">In</th>
                <th class="text-right">Out</th>
                <th class="text-right">Balance</th>
            </tr>
        </thead>
        <tbody>
            @foreach($ledger['rows'] as $row)
                <tr>
                    <td>{{ $row['occurred_at'] ?? $row['created_at'] }}</td>
                    <td>{{ $row['movement_type_label'] }}</td>
                    <td>{{ $row['warehouse_name'] }}</td>
                    <td>{{ $row['source_type'] ?? '-' }} {{ $row['source_id'] ? '#' . $row['source_id'] : '' }}</td>
                    <td class="text-right">{{ (float) $row['stock_in'] > 0 ? '+' . rtrim(rtrim(number_format((float) $row['stock_in'], 6, '.', ''), '0'), '.') . ' ' . $unit : '-' }}</td>
                    <td class="text-right">{{ (float) $row['stock_out'] > 0 ? '-' . rtrim(rtrim(number_format((float) $row['stock_out'], 6, '.', ''), '0'), '.') . ' ' . $unit : '-' }}</td>
                    <td class="text-right">{{ rtrim(rtrim(number_format((float) $row['running_balance'], 6, '.', ''), '0'), '.') }} {{ $unit }}</td>
                </tr>
            @endforeach
        </tbody>
    </table>
</body>
</html>
