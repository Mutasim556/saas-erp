# Theme Architecture

## 1. Predefined Theme Registry
`resources/js/config/themes.ts` defines 5 validated themes:
- `emerald` (Default): `#059669` / `#064E3B` — Fresh and natural.
- `indigo`: `#6366F1` / `#312E81` — Professional and elegant.
- `ocean`: `#0284C7` / `#0C4A6E` — Clean and modern.
- `violet`: `#7C3AED` / `#4C1D95` — Premium and creative.
- `teal`: `#0D9488` / `#134E4A` — Calm and sophisticated.

## 2. CSS Variables & Dark Mode
- Applied via `data-theme="<id>"` on `<html>` (`resources/css/app.css`).
- Controls `--theme-sidebar-gradient`, `--theme-workspace-gradient`, and `.dark` workspace gradient.
- Respects `prefers-reduced-motion`.

## 3. Persistence
- Client cache: `localStorage` (`appearance`, `themeColor`) via `useAppearance`.
- Server-side: `users.color_theme` and `users.appearance_mode` updated via `PATCH /settings/appearance` (`AppearanceController@update`), validated against allowed enums.
