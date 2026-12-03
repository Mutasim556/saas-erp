# G080 — Cash sessions verification

**Checkpoint:** 2026-12-03, Asia/Dhaka. **Roadmap status:** Partially Implemented. This checkpoint follows original-roadmap G080 Cash Sessions. G081 Cashbook remains outside its scope. Verified roadmap progress remains 65/125 (52.0%).

## Implementation

- Cash register requests resolve the active business through `BusinessContextService`. Register administration requires an active owner, and shop and cash account references are validated against that business. A shop-specific register can be opened only for the active shop. Shift custody mutations require the cashier who opened the shift. Register edits are blocked while a shift is active.
- Opening, interim counting, movement, and closing arithmetic use exact BDT paisa. When a denomination breakdown is supplied, its server-computed total must match the submitted count. Closed counts are immutable through ordinary shift actions. Manual movement retries reuse a request reference and reject changes to the original amount, direction, or reason.
- `SalesPaymentService`, `CustomerCollectionService`, and `SalesReturnSettlementService` attribute confirmed physical-cash account events to an open shift when business, shop, cashier, and configured account match. POS attributes retained cash after change. Electronic methods and customer advance application stay outside drawer custody. The movement stores the authoritative account transaction reference and does not alter the account balance a second time.
- Register history and movements use shared server-side pagination at 10/25/50/100, defaulting to 10. Cashier views restrict shift and movement data to their own sessions. History preserves the selected review row. Opening, cash adjustments, closing and variance review use the shared financial dialog. Approval requires a separate active owner and annotates the closed snapshot without changing its count or variance.
- Added `POST /grocery/cash-registers/shifts/{id}/approve-variance`. The route group now contains 12 routes. No new migrations were required. Module and read-only migration status checks succeeded.

## Verification

- Focused SQLite feature run passed 18 tests and 155 assertions. A checkout tender of BDT 1,000 against a BDT 800 sale credited the drawer by BDT 800. A BDT 80 refund reduced it once on replay. Tests also cover cross-business rejection, duplicate manual submission, rejection of changed retry data, a BDT 0.09 shortage, separate approval, and rejection of post-close counts.
- Full suite: 265 tests passed with 1,720 assertions on isolated SQLite.
- Production build passed. TypeScript reported 264 diagnostics, down from the 272-diagnostic handover baseline. The check produced no diagnostics in the three edited register pages. Read-only ESLint reported 406 errors and 31 warnings, with zero findings in the Cash Registers pages.
- Authenticated Edge used an isolated SQLite copy seeded with two synthetic owners and a register. The cashier opened with BDT 1,000, closed with a zero count, and saw the shortage in history. A separate owner reviewed and approved it. An attempted BDT 1,001 cash-out against BDT 1,000 expected drawer cash was rejected in the browser and retained both form inputs. Captured opening, active, closing, variance review, approved history and a 390px dark-mode register view. No uncaught page exception or HTTP error appeared in the completed browser workflow. No genuine business posting was performed.

## Open acceptance checks

- Register-to-employee assignments remain a G079 prerequisite. G080 currently uses active business/shop access to open and the actual opening cashier to authorize subsequent actions. Full permission and role design must establish a viable separate approver for businesses with a single owner.
- Unmatched source payments leave existing posting behavior intact. Cash expenses, supplier payments, physical transfer custody, and corresponding reversals still require an explicit drawer source and posting/disposition policy. Manual cash movements record physical custody. They do not initiate an account transfer.
- Read-only review and cutover are needed for existing register/account bindings and historical shifts. No legacy variance approvals were rewritten.
- MySQL/MariaDB concurrency and whole-workflow reconciliation remain unverified. Browser evidence covers the shift lifecycle and approval, with further acceptance needed for the other enabled register actions and requested viewport/language combinations.

Next checkpoint: verify G079 register assignments and shop access, then complete G080 drawer attribution, reversal handling and real-engine locking tests before approving G081.

