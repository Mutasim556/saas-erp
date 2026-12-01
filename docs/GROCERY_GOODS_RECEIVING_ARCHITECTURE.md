# Grocery Goods Receiving & Three-Way Matching Architecture (G045)

## 1. Overview
G045 implements Goods Received Notes (`GRN-000001`), partial receiving, mutually exclusive quantity disposition (`delivered = accepted + rejected + pending_inspection`), atomic `InventoryService::postMovement` integration, and three-way matching (`PO` vs `GRN` vs `PurchaseInvoice`).
