# G060.1 — POS Layout Correction Audit

## 1. Root Cause Summary
- **Defect:** `<aside>` in `PosCartPanel.tsx` omitted `min-h-0` and `overflow-hidden` inside the `lg:grid-cols-12` grid in `Pos/Index.tsx`, allowing `<aside>` to expand past `100dvh` as cart rows were added and causing the bottom financial summary and action buttons to be clipped below the viewport.
- **Secondary Cause:** Permanently expanded Notes, permanently expanded Invoice Discount editor, and stacked Customer search + `<Select>` + oversized pricing cards consumed excessive vertical height.

## 2. Browser Stress-Test Results (Verified at `http://127.0.0.1:8011/grocery/pos`)
| Cart Lines | Viewport | `html` Size | Scroll Container (`clientH` / `scrollH`) | Footer `bottom <= innerHeight` | All Buttons Visible | Console / HTTP >=400 Errors |
| --- | --- | --- | --- | --- | --- | --- |
| `0` | `1366×768` | `1366×768` | Empty state | `768 <= 768` | Yes (`Save Draft`, `Preview`, `Clear`, `Hold`, `Checkout`) | `0` / `0` |
| `5` | `1366×768` | `1366×768` | `339.5` / `259` | `768 <= 768` | Yes | `0` / `0` |
| `16` | `1366×768` | `1366×768` | `340` / `898` | `768 <= 768` | Yes | `0` / `0` |
| `25` | `1366×768` | `1366×768` | `339.5` / `1699` | `768 <= 768` | Yes (`Update`, `Preview`, `Clear`, `Hold`, `Checkout`) | `0` / `0` |
| `50` | `1366×768` | `1366×768` | `339.5` / `3404` | `768 <= 768` | Yes | `0` / `0` |
| `100` | `1366×768` | `1366×768` | `339.5` / `6846.5` | `768 <= 768` | Yes | `0` / `0` |
| `25` | `1024×768` | `1024×768` | `339.5` / `2549` | `768 <= 768` | Yes (no truncation) | `0` / `0` |
| `25` | `390×844` (mobile drawer) | `390×844` | `440.17` / `2549` | `844 <= 844` | Yes (no truncation, clean 2-line row wrap) | `0` / `0` |
| `16` | `1920×1080` | `1920×1080` | `652` / `880` | `1080 <= 1080` | Yes | `0` / `0` |
| `16` | `1280×720` | `1280×720` | `292` / `880` | `720 <= 720` | Yes | `0` / `0` |

- Also verified `Add Note` and `Inv. Discount` expanded simultaneously at `1366×768`: footer height adjusted to `389px` (`y=379, bottom=768 <= 768`) with all buttons visible and zero page overflow.
- **Note on Zoom:** Browser `webview_browser` sandbox does not support `page.evaluate()` CSS zoom injection; `100%` native viewport scaling was verified across `1920×1080`, `1366×768`, `1280×720`, `1024×768`, and `390×844`.
