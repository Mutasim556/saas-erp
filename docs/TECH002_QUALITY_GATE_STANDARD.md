# TECH002 — Quality Gate Standard

Added permanent scripts to `package.json`:
- `npm run typecheck` (`tsc --noEmit`)
- `npm run lint:check` (`eslint .`)
- `npm run quality` (`npm run typecheck && npm run lint:check && npm run build`)
