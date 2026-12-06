# Required acceptance matrix — execute on isolated fixtures
Record actual evidence and PASS/FAIL/BLOCKED/N/A, never prefill PASS.
| ID | Action | Expected |
|---|---|---|
| S01 | Owner A reads Business B IDs via direct endpoint | denied; no B data in response |
| S02 | Shop A cashier requests Shop B sale/stock | denied, no side effects |
| S03 | Try authorized shop but unassigned warehouse | denied |
| S04 | Switch tenants with warm report/search cache | no prior tenant results or totals |
| S05 | Request another tenant's export/file URL | denied even if identifier known |
| S06 | Revoke report access after export creation | download denied |
| S07 | Queue jobs for A then B on same worker | explicit correct scope, no context leakage |
| S08 | Revoke permission before queued sensitive operation | reject or follow documented safe authority lifecycle |
| S09 | Two cashiers independent browser contexts | independent login and register attribution |
| S10 | Revoke eligible session | subsequent protected request rejected, unrelated session works |
| S11 | Suspend membership A with B membership active | A denied, B remains eligible |
| S12 | Remove discount permission while POS open | server rejects stale discounted submission |
| S13 | Repeated invalid login and recovery | throttling works; no secrets; legitimate recovery possible |
| S14 | Reuse consumed reset token | rejected |
| S15 | Inspect Inertia props, chart/search payloads and errors | no restricted fields or cross-tenant data |
| A01 | Change authorized product price 80 to 85 | one event; correct actor, old/new values |
| A02 | Different creator/approver/poster | distinct identities preserved |
| A03 | Force posting rollback | no false successful event or partial ledger |
| A04 | Retry same posting | no duplicate money/stock/event |
| A05 | Change role and shop assignments | safe before/after and correct actor |
| A06 | Archive employee | original attribution remains |
| A07 | Attempt audit mutation by ordinary admin | denied |
| A08 | Inspect log and export fields | no secrets; restricted fields omitted |
| A09 | Sales A 1500+2500, B 3000; due collection 1000 | sales 7000; collection separate; no duplicate approval revenue |
| A10 | Filter individual employee, period and shop | counts reconcile to full authorized scope, not page |
| A11 | Open event details then close | correct event, active row and parent state retained |
| A12 | Export filtered data and inspect PDF/XLSX/CSV | actual filters, correct date format, no formula injection |
| A13 | Legacy missing actor/cost | Not Recorded/unknown, not invented or zero |
| V01 | Compare each screen at 1440 and 390 | reference layout, measured CSS, no clipping |
| V02 | All supported themes/EN/BN/zoom | readable, no overflow; date preference effective |
| V03 | Empty, populated, loading, error and denied | truthful states, usable actions |
| V04 | Every enabled action, filter, tab, modal, pagination | intended backend result and reload persistence where applicable |
| V05 | Keyboard dialog/open/close and focus | proper focus trap, restore, Escape, mobile footer |
Additional: enumerate every actual protected route and test allowed/denied; enumerate every enabled control and test action. Run MySQL concurrency for posting/audit atomicity. Report browser console/network, screenshots and actual command results. A screenshot is not security evidence.
