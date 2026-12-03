<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>Operational Cash Flow Statement</title>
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
    <h1>Operational Cash Flow Statement</h1>
    <div class="sub">Generated on {{ $generatedAt }} by {{ $generatedBy }}</div>

    <table>
        <thead>
            <tr>
                <th>Cash Flow Classification</th>
                <th class="right">Amount (BDT)</th>
            </tr>
        </thead>
        <tbody>
            <tr><td>Opening Cash Balance</td><td class="right">{{ number_format((float) $summary['kpis']['opening_cash'], 2) }}</td></tr>
            <tr><td>Total External Cash Inflows</td><td class="right">{{ number_format((float) $summary['kpis']['total_inflows'], 2) }}</td></tr>
            <tr><td>Total External Cash Outflows</td><td class="right">-{{ number_format((float) $summary['kpis']['total_outflows'], 2) }}</td></tr>
            <tr class="total"><td>Net External Cash Flow</td><td class="right">{{ number_format((float) $summary['kpis']['net_cash_flow'], 2) }}</td></tr>
            <tr class="total"><td>Closing Cash Balance</td><td class="right">{{ number_format((float) $summary['kpis']['closing_cash'], 2) }}</td></tr>
        </tbody>
    </table>

    <div class="footer">Authoritative G080 FinancialAccountMovement &amp; FinancialAccount balances. Internal transfers excluded from external totals.</div>
</body>
</html>
