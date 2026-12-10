# Editorial Plan — DEV Community Technical Article

**Author & Maintainer:** Orlando Ezequiel Salazar Cruz ([Ezequie1Sc](https://github.com/Ezequie1Sc))  
**Provisional Title:** *Engineering Cloudinary Image Lab: A Deep Dive into Image Optimization with Angular 22*  
**Status:** Planning document only (article not yet drafted or published).

## 1. Narrative Structure
1. **The Problem:** Why measuring real image optimization in the browser is harder than it looks (`Accept` headers, `Blob.size` vs. wire transfer, `srcset` descriptor mismatches, and `ObjectURL` leaks).
2. **Angular 22 Architecture:** Standalone components, Signals + targeted RxJS (`debounceTime`, `switchMap`, `AbortController`), feature-scoped `ImageLabStore`, and zero-dependency i18n.
3. **Engineering Hardening (V1.2.1):** Real AVIF/WebP decode probing (`createImageBitmap`), LRU 32 MiB cache, IEC units (`B`/`KiB`/`MiB`), and `delivery-pipeline.css` budget optimization.
4. **Live Experimental Benchmarks (V1.3 & V1.3.1):** 370 live observations across Chrome 159 and Edge 158 (61.70% mean / 60.24% weighted reduction for `f_auto,q_auto` on the common valid set).
5. **Case Study — `vieste_italy` (42.18 MP):** Why hardcoding `f_avif` failed with HTTP 400 (`x-cld-error: Cannot encode AVIF with size > 30000000 pixels`), why `f_auto` safely fell back to WebP, and how `c_limit,w_1920/1280/800` unlocked AVIF (`235.2 KiB` / `122.4 KiB` / `55.3 KiB`).
6. **Web Performance Engineering (V1.4–V1.4.2):** Diagnosing and fixing `CLS 0.94 → 0.0001`, reaching `Accessibility = 100` across all 3 routes, and honest discussion of headless WebGL TBT and SPA mobile LCP limitations.

## 2. Verified Claims & Source References
- **Automated Regression:** 99 Vitest unit tests + 22 deterministic Playwright E2E/CDP/axe-core executions = 121 passing tests, 0 build warnings, 0 production vulnerabilities.
- **Datasets:** `benchmarks/results/observations-full-{chrome,edge}.{json,csv}`, `vieste-resize-{chrome,edge}.{json,csv}`, `benchmarks/results/SHA256-MANIFEST.json` (26 files), `performance/lighthouse/SHA256-MANIFEST.json` (87 local files, 3 tracked summaries).
- **Recommended Charts:** `docs/assets/charts/payload-reduction-by-asset.svg`, `vieste-resizing-comparison.svg`, `lighthouse-mobile-comparison.svg`, `testing-evolution.svg`.
- **Key Source Files:** `src/app/features/image-lab/services/image-metrics.service.ts`, `cloudinary.service.ts`, `state/image-lab.store.ts`, `benchmarks/utils/checkpoint.ts`.
