# G071 — Damaged stock acceptance verification

**Status:** Partially implemented. The existing operational damage lifecycle passed its isolated feature test. The sales-return integration and valuation acceptance gates remain open.

- The fixture exercises reporting, quarantine of 10 units from 100 saleable, recovery of 4, supplier return of 3 and write-off of 3 at BDT 60. It verifies quantity changes and posted loss. This covers the standalone damage report lifecycle.
- Sales returns now register received custody separately with the original impairment amount. G071 uses the transfer-restriction model and has no source-linked import of those return conditions. Its existing-restricted flag skips quarantine without establishing the originating balance and disposition later looks up a broad variant/warehouse damage bucket. This cannot demonstrate source-safe disposal or repeat-loss prevention.
- The standalone quarantine path directly changes `StockBalance` and writes an impairment attribute that the transfer model silently discards. The lifecycle test does not establish authoritative movement and valuation reconciliation. Verify approval/reversal and audit trail, batch-specific disposal, and ordinary POS rejection with targeted regression coverage.
- The sales return details endpoint gates the cost-allocation relation but still serializes header/line costs and reconciliation amounts to active members. The modal's client-side cost switch alone cannot enforce disclosure. Track server-side redaction and role-specific browser verification before complete sign-off.
- Next action is a scoped G071 design and correction using posted return condition provenance, exact remaining carrying value and a stable, idempotent disposal reference. Preserve historical postings and reconcile legacy wrong-table rows before any data repair.

## Authenticated browser evidence

Used a separate loopback Laravel process and a disposable SQLite database seeded from the automated fixture. Signed in as the fixture owner. Posted a 10 kg sale and an 8 kg saleable / 2 kg damaged return using browser requests with the authenticated session. Both returned HTTP 201 and the return response reported BDT 120 impaired. Viewed the Sales Returns list and create workspace, Damaged Stock dashboard and valuation page. The 360px dark-mode Sales Returns list had no document overflow. The completed browser pass saw no HTTP errors or uncaught runtime exceptions.

Interactive damage selection and G071 disposition through the UI remain pending. The Damaged Stock dashboard showed no report for the posted damaged return, consistent with the missing source bridge. Browser rendering alone does not verify real-engine locking or complete valuation reconciliation.

Opened SRT-000002 using the list's Details action and selected Inventory. The owner view showed 8.000 kg saleable, 2.000 kg restricted, BDT 60.00/kg, BDT 480 restored and BDT 120 impaired. The authorized cost table matched the fixture. The modal also showed the existing KPI title issue. The original invoice button was present. Its linked dialog and the non-owner disclosure behavior remain open.
