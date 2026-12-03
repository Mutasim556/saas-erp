<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>Business Financial Position Statement</title>
    <style>
        body { font-family: DejaVu Sans, sans-serif; font-size: 11px; color: #0f172a; margin: 24px; }
        h1 { font-size: 18px; margin: 0 0 4px; }
        .sub { color: #64748b; font-size: 10px; margin-bottom: 16px; }
        table { width: 100%; border-collapse: collapse; margin-top: 12px; }
        th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; }
        th { background: #f1f5f9; font-weight: bold; }
        .right { text-align: right; }
        .total { background: #f8fafc; font-weight: bold; }
        .footer { margin-top: 24px; font-size: 9px; color: #64748b; }
    </style>
</head>
<body>
    <h1>Business Financial Position Statement</h1>
    <div class="sub">Generated on {{ $generatedAt }} by {{ $generatedBy }} · Operational Financial Position</div>

    <table>
        <thead>
            <tr>
                <th>Financial Classification</th>
                <th class="right">Amount (BDT)</th>
            </tr>
        </thead>
        <tbody>
            <tr><td>Liquid Funds (Cash, Bank &amp; Mobile)</td><td class="right">{{ number_format((float) $summary['kpis']['liquid_funds'], 2) }}</td></tr>
            <tr><td>Customer Receivables</td><td class="right">{{ number_format((float) $summary['kpis']['customer_receivables'], 2) }}</td></tr>
            <tr><td>Inventory Carrying Value</td><td class="right">{{ number_format((float) $summary['kpis']['inventory_value'], 2) }}</td></tr>
            <tr><td>Supplier Advances</td><td class="right">{{ number_format((float) $summary['kpis']['supplier_advances'], 2) }}</td></tr>
            <tr class="total"><td>Total Current Assets</td><td class="right">{{ number_format((float) $summary['kpis']['total_current_assets'], 2) }}</td></tr>
            <tr><td>Supplier Payables</td><td class="right">{{ number_format((float) $summary['kpis']['supplier_payables'], 2) }}</td></tr>
            <tr><td>Expense Obligations</td><td class="right">{{ number_format((float) $summary['kpis']['expense_obligations'], 2) }}</td></tr>
            <tr><td>Customer Advances</td><td class="right">{{ number_format((float) $summary['kpis']['customer_advances'], 2) }}</td></tr>
            <tr class="total"><td>Total Current Liabilities</td><td class="right">{{ number_format((float) $summary['kpis']['total_current_liabilities'], 2) }}</td></tr>
            <tr class="total"><td>Working Capital / Known Net Assets</td><td class="right">{{ number_format((float) $summary['kpis']['working_capital'], 2) }}</td></tr>
        </tbody>
    </table>

    <div class="footer">Calculated from authoritative FinancialAccount, InventoryCostLayer, Customer, Supplier, and Expense records.</div>
</body>
</html>
