# G063.1 — POS Checkout & Customer Settlement UI Audit

## 1. Root Causes Identified
1. **Excessive Modal Width & Single-Column Stack:** `FinancialWorkspaceDialog.tsx` defaulted to `sm:max-w-[1400px]` and `PosPaymentModal.tsx` rendered all sections in a single column, stretching inputs and pushing settlement totals out of view.
2. **Payment Method Availability (`Cash` & `Bank Transfer` Only):** Database audit of `Sumit Mart` (`business_id = 1`) confirmed only `CASH` and `BANK` existed in `grocery_payment_methods` (both with `default_financial_account_id = null`), and only `Demo Main Cash` and `Demo City Bank` existed in `grocery_financial_accounts`. `PaymentSettingsService::getMethodsForPos()` dynamically loads all active configured methods; no methods were hidden in code.
3. **Silent Disabled `Complete Sale` Button:** `canSubmit` blocked submission on `missingRef`, `missingAccount`, `unconfirmedTender`, or `serverPreview.approved === false` without displaying a clear explanation next to the primary action button.
4. **Technical Variable Exposure & Pale Cards:** Internal labels (`(S)`, `(D)`, `(A)`, `(U)`, `(V)`, `(C)`, `(M)`, `(E)`, `Walk-in (None)`) were exposed, and pale `bg-*-500/10` boxes were used instead of UI011 `MetricCard` gradient cards.

## 2. Corrective Changes Implemented
- **Modal Shell (`FinancialWorkspaceDialog.tsx`):** Added optional `maxWidthClassName`, `headerClassName`, `bodyClassName`, and `footerClassName` props (preserving defaults for all existing ERP modals).
- **Balanced Two-Column Checkout (`PosPaymentModal.tsx`):**
  - `1200px` max desktop width (`lg:grid-cols-12`), left 7 cols (~58%) for Customer Identity + Change Customer + `POSCustomerFinancialModal` history trigger, UI011 `MetricCard` strip, Dynamic Payment Methods + Setup Guidance, Cash Denomination Presets (`৳20–৳2000`, `Exact`, `Clear`), Electronic Reference & Confirmation toggle, Expandable Advance Adjustment, Expandable Previous Due Collection (Oldest-First & Manual Allocation), and Credit Terms; right 5 cols (~42%) for authoritative G057–G059 Invoice Breakdown (with expandable item lines), Complete Settlement Summary, and Payment Notes.
  - Permanent action footer with explicit **Disabled Reason Pill** directly beside `Complete Sale & Preview`.
- **Scanner & State Preservation (`Pos/Index.tsx`):** Suspended global POS `keydown` shortcuts while `paymentModalOpen` is `true`, wired `invoiceBreakdown`, `customers`, `onCustomerChange`, and enhanced checkout success feedback (Invoice #, Change, New Due).

## 3. Verification Status
- **Automated Tests:** `PosCustomerSettlementTest` (`11 passed, 105 assertions`) + full 14-file POS/Sales/Customer suite.
- **Production Build:** `npm.cmd run build` exited `0` (`2301 modules transformed`).
- **Live Browser Verification:** Paused at `http://localhost/saas-erp/public/login` (`BLOCKED / AUTH_REQUIRED`); awaiting user sign-in to complete desktop/mobile/theme screenshot audit.
