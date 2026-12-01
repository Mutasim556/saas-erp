# Grocery Product Import & Export Architecture (G023)

## 1. Supported Formats & Library
- Powered by `phpoffice/phpspreadsheet` (`^5.12`), supporting `.xlsx` and UTF-8 `.csv` (with BOM) and Bangla Unicode.

## 2. Security & Restrictions
- Disallows `purchase_price`, `cost_price`, `opening_stock`, `current_stock`, and `stock_quantity` columns during import.
- Sanitizes leading `=`, `+`, `-`, `@`, `\t`, `\r` characters on export to prevent spreadsheet formula injection.
- Stores uploaded files in private tenant-scoped storage (`grocery/businesses/{id}/imports`) with SHA-256 checksums.
