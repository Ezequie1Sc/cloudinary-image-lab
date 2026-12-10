# Testing Strategy — Cloudinary Image Lab

**Author & Maintainer:** Orlando Ezequiel Salazar Cruz ([Ezequie1Sc](https://github.com/Ezequie1Sc))

## 1. Test Pyramid
1. **Unit & Component Tests (Vitest + jsdom via `@angular/build:unit-test`)**
   - Pure utilities (`bytes.utils`, `optimization.utils`).
   - Core services (`CloudinaryService`, `ImageMetricsService`, `LanguageService`, `ImageDownloadService`).
   - Standalone components (`ImageComparatorComponent`, `CodePlaygroundComponent`, selectors, gallery, controls).
   - Regression coverage for IEC units, `srcset` clamping, `Accept` header negotiation, `ObjectURL` revocation on partial failure, LRU byte-bounded cache eviction, and granular HTTP error classification.
2. **Deterministic End-to-End & Accessibility Tests (Playwright + `@axe-core/playwright`)**
   - Reuses locally installed **Google Chrome** (`channel: 'chrome'`) and **Microsoft Edge** (`channel: 'msedge'`) without downloading redundant browser binaries.
   - Intercepts `https://res.cloudinary.com/**` with deterministic image payloads to verify:
     - Navigation (`/`, `/lab`, `/docs`) with zero console/page errors.
     - Explicit `Accept` header on measurement `fetch()` requests.
     - Transformation controls, rapid parameter changes, and visual comparator rendering.
     - Responsive preview (`srcset`, `sizes`, `currentSrc`).
     - Bilingual EN/ES switching and `localStorage` persistence.
     - Granular error states (HTTP 404, 429, 500, network failure) and retry recovery.
     - Automated WCAG accessibility checks via `AxeBuilder`.
3. **Live Cloudinary Verification (Separated from Deterministic CI)**
   - Live network checks against `res.cloudinary.com/demo` are intentionally isolated from deterministic E2E suites to prevent CDN flakiness and rate limiting.

## 2. Verified V1.2.1 Baseline Results
- **Unit & Component (Vitest):** 99 tests passed across 16 files, 0 failed, 0 skipped.
- **Deterministic E2E (Playwright + axe-core, mocked Cloudinary):** 12 executions passed (6 in Chrome + 6 in Edge), covering 6 responsive viewports (`360×800`–`1920×1080`), 3 routes with `axe-core` (`/`, `/lab`, `/docs`), keyboard navigation, HTTP 404 recovery, and local `vercel.json` CSP enforcement.
- **Live Cloudinary & Production Headers:** Intentionally separated from deterministic suites; scheduled for V1.3 benchmarks and post-deployment verification.

## 3. Running Tests
```bash
pnpm run lint
pnpm run typecheck
pnpm test
pnpm exec playwright test
pnpm run build:prod
```
