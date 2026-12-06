# G100 + G101 development package — Sumit Mart
Authoritative source: Grocery_First_Roadmap_v2.txt (v2 supersedes v1), lines 167–175. G100 Shop security review; G101 Audit. Prior conversation labels were proposed and do not supersede this source. Phase 10 is Grocery Pilot Readiness. G102 Localization and G103 Settings are later tasks; do not implement them here.

1. Extract into a reference-only directory, e.g. `docs/reference/G100_G101/` in your repository. Do not overwrite application files.
2. Open `UI_PROTOTYPE.html` in Chrome/Edge (keep CSS beside it). All interactions and numbers are fictional, local, and reset on reload; no backend access.
3. Paste `ANTIGRAVITY_PROMPT.md` into Antigravity. Require G100 acceptance before G101, consistent with roadmap one-task-at-a-time rule.
4. Compare screenshots under identical fixture/viewport. Use `ReactReference.tsx` as typed reference building blocks; integrate with actual existing components, not blindly replace them.
5. Require separate visual and backend acceptance using `ACCEPTANCE_TESTS.md`. The package does not certify the existing ERP.
