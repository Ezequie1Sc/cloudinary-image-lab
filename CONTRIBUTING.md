# Contributing to Cloudinary Image Lab

**Author & Maintainer:** Orlando Ezequiel Salazar Cruz ([Ezequie1Sc](https://github.com/Ezequie1Sc))

Thank you for your interest in contributing to **Cloudinary Image Lab**.

## Prerequisites
- **Node.js:** `^22.22.3`, `^24.15.0`, or `^26.0.0`
- **pnpm:** `>= 10.0.0` (verified with `pnpm 12.23.0`)
- **Browsers (for E2E):** Locally installed Google Chrome or Microsoft Edge

## Local Setup
```bash
pnpm install --frozen-lockfile
pnpm start
```

## Development Workflow
1. Create a focused branch from `main` (e.g., `feat/<topic>`, `fix/<topic>`, `docs/<topic>`).
2. Follow **Conventional Commits** in English (`feat:`, `fix:`, `perf:`, `refactor:`, `test:`, `docs:`, `chore:`).
3. Keep Angular 22 standalone components, `ChangeDetectionStrategy.OnPush`, Signals, and strict TypeScript conventions.
4. Preserve all existing visual design tokens and accessibility attributes.

## Verification Checklist (Required Before Opening a PR)
```bash
pnpm run lint
pnpm run typecheck
pnpm test
pnpm run build:prod
pnpm exec playwright test
pnpm audit --prod --audit-level=moderate
```
- Zero lint errors, zero TypeScript errors, zero build budget warnings, and all unit + deterministic Playwright tests passing.
- Do not commit secrets, API keys, or unverified synthetic benchmark data.
