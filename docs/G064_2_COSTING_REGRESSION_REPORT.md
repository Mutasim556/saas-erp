# G064.2 — Costing regression report

Testing used a forced SQLite in-memory connection, verified empty before execution, and a PHP process limit of 512 MiB.

| Check | Before | After |
| --- | --- | --- |
| Original damaged-return test | 1 failure, expected BDT 120, actual 0 | 1 passed, 10 assertions |
| Affected suites | Prior audit reproduced the damaged condition failure | 22 passed, 164 assertions |
| Full tests | 261 passed, 1 failed, 1,695 assertions | 262 passed, 1,700 assertions |
| Production build | Passed | Passed, 2,406 modules in 19.16s |
| TypeScript | 272 diagnostics | 272 diagnostics |
| ESLint | 406 errors, 31 warnings | 406 errors, 31 warnings |
| Module and route checks | Business and Grocery enabled, 521 routes | Business and Grocery enabled, 521 routes |
| Migration status | Financial drafts reported applied locally | Read-only status succeeded. No new migration needed. |

Affected suites ran SalesReturn, DamagedStock, ExpiryWriteOff, Wastage, SalesStockPosting and InventoryValuation tests. Existing tests exercise full and repeated partial returns, cumulative quantity limits, settlement, no-physical return, idempotent replay and tenant isolation. They independently exercise sale costing and inventory valuation. The corrected fixture proves that mixed return custody reconciles with historical cost and the dedicated bucket is the single location of its restricted quantity.

Open coverage includes changed acquisition cost after sale, mixed FIFO layer and physical-batch provenance, deterministic rounding residuals across split returns, fractional unit conversion through a return, warehouse isolation and rollback of this exact write. Existing G064 logic prorates historical blended unit cost and uses first-allocation provenance. It does not establish layer-by-layer FIFO or multi-batch acceptance. Partial impairment is unsupported by the current policy. Damaged-return disposal and double-loss prevention remain open at the G071 integration boundary. The suite ran on SQLite. Isolated MariaDB concurrency and production-engine locking remain unverified.
