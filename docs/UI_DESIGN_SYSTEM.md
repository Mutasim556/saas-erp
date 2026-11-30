# UI Design System

## 1. Design Philosophy
- Modern, professional, minimalistic, and spacious.
- Colorful yet balanced, with clear visual hierarchy and zero decorative clutter.
- Mobile-first, touch-friendly, and accessible across all viewports.

## 2. Color Tokens
Use semantic CSS variables in `resources/css/app.css` rather than hardcoding hex values in components.

### Grocery Module Tokens
- `--grocery-primary`: `#059669` (light) / `#10b981` (dark)
- `--grocery-secondary`: `#6366f1` (light) / `#818cf8` (dark)
- `--grocery-accent`: `#f59e0b` (light) / `#fbbf24` (dark)
- `--grocery-info`: `#0ea5e9` (light) / `#38bdf8` (dark)
- `--grocery-success`: `#22c55e` (light) / `#4ade80` (dark)
- `--grocery-danger`: `#ef4444` (light) / `#f87171` (dark)

Future modules should define their own `--<module>-*` tokens without overriding shared platform tokens.

## 3. Typography
- **English:** `Inter` / `Instrument Sans` (via `--font-sans`).
- **Bangla:** `Hind Siliguri` (configured when Bangla localization is added).
- Maintain readable body sizes (`14px`–`16px`) and restrained heading scales (`text-xl` / `text-2xl`).

## 4. Responsive Breakpoints
- Mobile: `360px`, `390px` (1-column)
- Tablet: `768px` (`md:` 2-column)
- Laptop: `1024px` (`lg:` 3-column)
- Desktop: `1440px`, `1920px`

## 5. Component, Spacing & Dark Mode Rules
- Reuse `resources/js/components/ui/*` (shadcn/ui) and `lucide-react` icons.
- Use consistent `gap-4` / `gap-6` and `p-4 md:p-6` spacing.
- Support both light and dark modes via the existing `useAppearance` theme provider.

## 6. Animation & Accessibility
- Use subtle CSS transitions (`duration-200`) for hover/theme states.
- Always include `motion-reduce:transition-none` (respect `prefers-reduced-motion`).
- Use semantic HTML (`<section>`, `<h1>`, `<h2>`, `aria-labelledby`, `aria-hidden="true"` on decorative icons).

## 7. States & Future Guidelines
- **Loading:** Use `Skeleton` components matching the target layout.
- **Empty:** Provide clear icon, concise explanation, and primary action.
- **Error:** Display accessible inline feedback without exposing stack traces.
- **Forms:** Server-validated Form Requests with inline field-level errors.
- **Tables & Dashboards:** Display only authorized real data; never invent placeholder metrics.
