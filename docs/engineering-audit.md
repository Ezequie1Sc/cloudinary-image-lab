# Engineering Audit — Cloudinary Image Lab (V1.1 → V1.2)

**Author & Maintainer:** Orlando Ezequiel Salazar Cruz ([Ezequie1Sc](https://github.com/Ezequie1Sc))  
**Baseline Reference:** V1.1 Technical Audit (`Angular 22.3.0`, `TypeScript 6.0.3`, `Node.js 24.16.0`, `pnpm 12.23.0`, `Vitest 3.2.7`)

## 1. Executive Overview

This document records the findings from the V1.1 technical audit and the engineering hardening applied in V1.2 to ensure measurement accuracy, memory safety, network efficiency, responsive image correctness, and deployment consistency.

## 2. Audit Findings Matrix

| ID | Severity | Area | Root Cause | Resolution in V1.2 |
| :--- | :---: | :--- | :--- | :--- |
| **AUD-01** | P1 | Network & `f_auto` | `fetch()` omitted an explicit image `Accept` header (`*/*`), and `ImageComparatorComponent` fell back to raw remote URLs during debounce. | Added capability-aware `Accept` header in `ImageMetricsService` and preserved active `objectUrl` during `loading` in `ImageComparatorComponent`. |
| **AUD-02** | P1 | Responsive `srcset` | `buildResponsiveCandidates()` emitted fixed widths up to `1920w` with `c_limit`, mismatching natural widths on smaller assets (`docs/camera-640`, `sample`). | Clamped and deduplicated `srcset` width descriptors against verified intrinsic `original.width`. |
| **AUD-03** | P2 | ObjectURL Lifecycle | Partial rejection in `Promise.all` could leak an already-created `ObjectURL`. | Switched to `Promise.allSettled` with guaranteed revocation on partial failure or abort. |
| **AUD-04** | P2 | Measurement Units | Base-1024 division was labeled `KB`/`MB` instead of IEC `KiB`/`MiB`. | Standardized formatting to `B`, `KiB`, `MiB` while preserving raw bytes in all calculations. |
| **AUD-05** | P2 | Memory Cache | `ImageMetricsService` cached up to 40 `Blob` entries without a byte budget. | Implemented LRU eviction bounded by both `maxEntries` (40) and `maxBytes` (32 MiB), plus `bypassCache`. |
| **AUD-06** | P2 | CSS Budget | `delivery-pipeline.css` compiled to `9.44 kB`, exceeding the `8.00 kB` Angular style budget. | Consolidated duplicated selectors and declarations to bring the compiled stylesheet below `8.00 kB`. |
| **AUD-07** | P2 | Deployment | `vercel.json` used `npm run build:prod` while CI and lockfile used `pnpm 12.23.0`. | Added `packageManager: "pnpm@12.23.0"` in `package.json` and aligned `vercel.json` to `pnpm`. |
| **AUD-08** | P3 | Error Handling | `corsLimited` was dead code and all errors collapsed into `errors.networkError`. | Removed dead `corsLimited` and introduced `ImageMeasurementError` classifying HTTP 404, 403, 429, 5xx, network, and decode errors in EN/ES. |
| **AUD-09** | P3 | Documentation | `README.es.md` had a title typo (`c#`) and referenced `npm`. | Fixed typo, aligned `pnpm` instructions, and added dedicated engineering docs. |
| **AUD-10** | P3 | Security Headers | `vercel.json` lacked explicit HTTP security headers. | Added `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`, `Permissions-Policy`, and `Content-Security-Policy`, verified locally in Chrome and Edge with 0 `securitypolicyviolation` events. |

## 3. Final V1.2.1 Verification Summary

- **Engineering findings addressed:** 10 / 10 (`AUD-01`–`AUD-10`).
- **Unit tests (Vitest + jsdom):** 99 passed, 0 failed, 0 skipped (16 test files, 0 jsdom warnings).
- **Cross-browser E2E tests (Playwright, mocked Cloudinary):** 12 executions passed (6 in Google Chrome `v159` + 6 in Microsoft Edge `v158`), 0 failed.
- **Responsive viewports validated:** 6 (`360×800`, `390×844`, `768×1024`, `1280×720`, `1440×900`, `1920×1080`) with 0 horizontal overflow.
- **Accessibility (`axe-core` WCAG 2A/2AA):** 3 routes evaluated (`/`, `/lab`, `/docs`) with 0 violations.
- **Production build:** 0 warnings, initial bundle `441.52 kB` raw / `91.49 kB` estimated transfer, original `8.00 kB` component CSS budget intact in `angular.json`.
- **Pending production verification:** Live HTTP security headers on Vercel and live Cloudinary benchmark payloads are deferred to V1.3 and post-deployment checks.
