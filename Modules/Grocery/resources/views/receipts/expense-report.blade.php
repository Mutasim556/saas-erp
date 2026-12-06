<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>Expense Report Preview</title>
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
            <div class="title">Expense Reports & Operating Cost Analytics</div>
            <div>Period: {{ $filters['from_date'] }} to {{ $filters['to_date'] }}</div>
        </div>
        <div class="meta">
            <div>Generated: {{ now()->format('d M Y, h:i A') }}</div>
            <button class="no-print" onclick="window.print()" style="margin-top:6px;padding:4px 10px;cursor:pointer;">Print</button>
        </div>
    </div>

    <div class="kpi-grid">
        <div class="kpi">
            <div class="kpi-label">Total Expenses</div>
            <div class="kpi-value">৳{{ number_format($overview['kpis']['total_expenses'] ?? 0, 2) }}</div>
        </div>
        <div class="kpi">
            <div class="kpi-label">Total Paid</div>
            <div class="kpi-value">৳{{ number_format($overview['kpis']['total_paid'] ?? 0, 2) }}</div>
        </div>
        <div class="kpi">
            <div class="kpi-label">Total Outstanding</div>
            <div class="kpi-value">৳{{ number_format($overview['kpis']['total_outstanding'] ?? 0, 2) }}</div>
        </div>
        <div class="kpi">
            <div class="kpi-label">Expense / Sales Ratio</div>
            <div class="kpi-value">{{ number_format($overview['kpis']['expense_to_sales_ratio'] ?? 0, 2) }}%</div>
        </div>
    </div>

    <table>
        <thead>
            <tr>
                <th>Ref</th>
                <th>Title</th>
                <th>Date</th>
                <th>Payee</th>
                <th>Shop</th>
                <th>Status</th>
                <th class="num">Total</th>
                <th class="num">Paid</th>
                <th class="num">Outstanding</th>
            </tr>
        </thead>
        <tbody>
            @forelse($rows as $row)
                <tr>
                    <td>{{ $row['expense_ref'] }}</td>
                    <td>{{ $row['title'] }}</td>
                    <td>{{ $row['expense_date'] }}</td>
                    <td>{{ $row['payee_name'] ?? '-' }}</td>
                    <td>{{ $row['shop_name'] ?? 'Head Office' }}</td>
                    <td>{{ ucfirst($row['status']) }}</td>
                    <td class="num">৳{{ number_format($row['total_amount'], 2) }}</td>
                    <td class="num">৳{{ number_format($row['paid_amount'], 2) }}</td>
                    <td class="num">৳{{ number_format($row['outstanding_amount'], 2) }}</td>
                </tr>
            @empty
                <tr>
                    <td colspan="9" style="text-align:center;color:#6b7280;">No expense records found for this period.</td>
                </tr>
            @endforelse
        </tbody>
    </table>
</body>
</html>
