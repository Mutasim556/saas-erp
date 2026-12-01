# Grocery Purchase & Supplier Management Demo Guide (G045.2)

## 1. Command Usage
```bash
# Dry-run preview
php artisan grocery:seed-purchase-supplier-demo --business=sumit-mart --dry-run

# Seed and post demonstration transactions
php artisan grocery:seed-purchase-supplier-demo --business=sumit-mart --post
```

## 2. Key Demonstration Records
- **Suppliers:** `SUP-DEMO-01` (Bengal Rice Traders) through `SUP-DEMO-15` (Northern Pulses Supply).
- **Purchase Order & Partial Receipt:** `PO-DEMO-001` (1,000 units ordered, 400 accepted via `GRN-DEMO-001`).
- **Posted Purchase Invoice:** `PI-DEMO-001` (250 units @ 65 BDT, 250 BDT invoice discount, 750 BDT third-party transport expense).
- **Supplier Payment:** `SP-DEMO-001` (10,000 BDT cash settlement against `PI-DEMO-001`).
- **Purchase Return:** `PR-DEMO-001` (10 damaged units returned from `PI-DEMO-001`).
- **Editable Draft:** `PI-DEMO-DRAFT` (safe to edit/practice without affecting posted stock or payables).
