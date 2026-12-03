# UI012 — Global Searchable Select2-Style Dropdown Standard

- **Date:** 2026-12-03
- **Shared Component:** [searchable-select.tsx](file:///e:/xampp/htdocs/saas-erp/resources/js/components/ui/searchable-select.tsx) (`SearchableSelect`)

## Mandatory Architecture & Behavior
1. **Portal & Collision Detection:** Uses `createPortal(..., document.body)` with `getBoundingClientRect()` flip-above/below positioning so dropdowns never clip inside modals, tables, or scrollable forms.
2. **Outside-Click & Dismissal:** Clicking outside, clicking another input/dropdown, pressing `Escape` (stopping propagation before parent modals), or selecting an item in single-select mode closes the dropdown immediately. Only one `SearchableSelect` can be open at a time.
3. **Value Preservation:** Closing or dismissing a dropdown never clears or overwrites the selected value.
4. **Justified Exceptions:** Small fixed selectors (pagination size, Yes/No, density, theme) and native date/time/file inputs retain compact native/Radix controls.
