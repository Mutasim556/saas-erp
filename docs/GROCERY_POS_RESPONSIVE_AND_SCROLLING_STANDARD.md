# Grocery POS Responsive & Independent Scrolling Standard (G060.1)

## Independent Scrolling Rules
1. **No Document-Level Desktop Scrolling:** `PosRoot` uses `h-dvh overflow-hidden`; `html` and `body` stay locked to `window.innerWidth × window.innerHeight` across `0` to `100+` cart lines.
2. **Grid/Flex Containment:** Every flex/grid parent along the vertical chain (`POSWorkspace`, `ProductCatalogPanel`, `ShoppingCartPanel`) MUST carry `min-h-0 min-w-0 overflow-hidden` so child `flex-1 overflow-y-auto` containers scroll internally instead of stretching the parent.
3. **Cart Scroll Behavior:**
   - Only `.erp-scroll-region` inside `ShoppingCartPanel` scrolls when cart lines grow.
   - Adding a new cart line smoothly scrolls that newly added/active row into view (`scrollIntoView({ block: 'nearest' })`) inside `cartScrollRef`.
   - Quantity edits, discount edits, customer switching, price review, tax recalculation, and modal interactions preserve the cashier's existing scroll position.

## Permanent Checkout Footer Standard
- The footer (`[data-pos-cart-footer="true"]`) MUST remain `shrink-0` outside the scrollable cart list—never `position: fixed` over cart rows and never pushed below `window.innerHeight`.
- Collapsible **Add Note** and **Inv. Discount** toggles keep optional editors collapsed by default and expand cleanly without clipping footer action buttons.
- Action buttons use a 4-column grid (`Save Draft`/`Update`, `Preview`, `Clear`, `Hold`) above the full-width `Checkout` button so labels do not truncate even at `1024×768` or `390×844`.

## Responsive Breakpoints
- **Desktop (`lg:` `1024px+`):** 60/40 split (`lg:col-span-7` catalog / `lg:col-span-5` cart) with independent vertical scrollbars in both panels.
- **Mobile / Tablet (`<1024px`):** Full-width catalog with sticky `View Cart (N) · ৳XX.XX` bar opening a full-viewport (`fixed inset-0 z-50 flex`) cart drawer with independent scrolling and permanent footer.
