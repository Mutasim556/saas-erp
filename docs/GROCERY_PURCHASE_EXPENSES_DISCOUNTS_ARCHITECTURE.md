# Grocery Purchase Expenses, Discounts & Landed Cost Architecture (G041)

## 1. Overview
G041 extends G037–G040 with business-scoped purchase expense categories, purchase invoice expenses, deterministic expense & discount allocation, configurable tax treatment (recoverable vs. nonrecoverable, inclusive vs. exclusive), same-variant bonus quantities, and exact landed acquisition cost calculation.

## 2. Permanent Costing Rules
1. Every acquisition retains its actual transaction-specific gross and landed costs.
2. Supplier invoice obligations and landed inventory values remain separate concepts.
3. Third-party expenses must not automatically increase merchandise supplier payables.
4. Only eligible capitalizable acquisition expenses may increase inventory valuation.
5. Recoverable taxes must remain separate from capitalizable acquisition value.
6. All expense and discount allocations must reconcile exactly (largest-remainder residual distribution).
7. Bonus quantities must preserve billed and physically accepted quantities independently.
8. Posted financial and acquisition history must remain immutable.
9. Draft expenses and discounts must not mutate inventory, supplier balances, or approved selling prices.
10. Mandatory physical and financial posting effects must remain atomic.
11. Unsupported financial effects must block purchase posting.
12. Dynamic pricing must use genuine applicable committed cost information.
