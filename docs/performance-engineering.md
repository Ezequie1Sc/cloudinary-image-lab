# Performance Engineering Audit — Cloudinary Image Lab (V1.4)

**Author & Maintainer:** Orlando Ezequiel Salazar Cruz ([Ezequie1Sc](https://github.com/Ezequie1Sc))  
**Tooling:** `lighthouse 13.7.0`, Google Chrome `159.0.8154.58` (local production build `dist/cloudinary-image-lab/browser` served on `127.0.0.1:4300`)

## 1. Methodology
- Audited `/`, `/lab`, and `/docs` in **mobile** and **desktop** profiles with **3 sequential repetitions** per route/profile (18 total runs).
- All individual JSON and HTML reports are preserved in `performance/lighthouse/baseline/` alongside `summary.json`.
- **Lab vs. Field:** Lighthouse scores and TBT are **laboratory simulations**, not field Core Web Vitals (CrUX / real-user INP). TBT is not presented as equivalent to INP.

## 2. Verified Lighthouse Medians (3 Repetitions per Route & Profile)

| Route | Profile | Perf (Med) | A11y (Med) | Best Practices | SEO | LCP (Med) | TBT (Med) | CLS (Med) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `/` | Mobile | **65** | **96** | **100** | **100** | `681 ms` | `441 ms` | `0.9452` |
| `/` | Desktop | **43** | **96** | **100** | **100** | `619 ms` | `5,458 ms` | `0.8625` |
| `/lab` | Mobile | **23** | **96** | **100** | **100** | `8,203 ms` | `2,161 ms` | `0.9452` |
| `/lab` | Desktop | **45** | **96** | **100** | **100** | `620 ms` | `1,058 ms` | `0.8677` |
| `/docs` | Mobile | **26** | **96** | **100** | **100** | `7,278 ms` | `1,469 ms` | `0.9308` |
| `/docs` | Desktop | **47** | **96** | **100** | **100** | `618 ms` | `1,113 ms` | `0.8677` |

### 2.1 Before vs. After Comparison (V1.4 Baseline vs. V1.4.1 Optimized, Medians of 3 Runs)

*Executed under identical conditions (`127.0.0.1:4300`, `dist/cloudinary-image-lab/browser`, `--disable-gpu` headless Chrome `159.0.8154.58`). Reports preserved separately in `performance/lighthouse/baseline/` and `performance/lighthouse/optimized/`.*

| Route | Profile | Perf (Before → After) | A11y (Before → After) | CLS (Before → After) | TBT (Before → After) | LCP (Before → After) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| `/` | Mobile | `65` → **`80`** (`+15`) | `96` → **`100`** | `0.9452` → **`0.0001`** | `441 ms` → **`229 ms`** | `681 ms` → `4,435 ms`* |
| `/` | Desktop | `43` → **`45`** (`+2`) | `96` → **`100`** | `0.8625` → **`0.0000`** | `5,458 ms` → `5,884 ms` | `619 ms` → `4,468 ms`* |
| `/lab` | Mobile | `23` → **`50`** (`+27`) | `96` → **`100`** | `0.9452` → **`0.0001`** | `2,161 ms` → **`1,460 ms`** | `8,203 ms` → **`8,182 ms`** |
| `/lab` | Desktop | `45` → `42` (`-3`) | `96` → **`100`** | `0.8677` → **`0.0113`** | `1,058 ms` → `1,874 ms` | `620 ms` → `7,977 ms`* |
| `/docs` | Mobile | `26` → **`50`** (`+24`) | `96` → `96` | `0.9308` → **`0.0001`** | `1,469 ms` → `1,574 ms` | `7,278 ms` → `7,780 ms` |
| `/docs` | Desktop | `47` → `44` (`-3`) | `96` → `96` | `0.8677` → **`0.0001`** | `1,113 ms` → `1,564 ms` | `618 ms` → `7,799 ms`* |

*\*Note on LCP shift: In the baseline, `<cil-footer>` painted at `y=0` at ~619 ms and was counted as the LCP candidate before shifting down (`CLS ~0.94`). After stabilizing `.cil-main { min-height: 100dvh }`, the footer no longer shifts (`CLS 0.0000–0.0113`), and Lighthouse measures the true lazy-loaded route hero/content as LCP.*

### 2.2 V1.4.2 Stabilized Pilot (1 Repetition per Route & Profile — 6 Pilot Runs)
*Following the `/docs` contrast fix (`.cil-doc-line-number`) and `DarkVeilComponent` callback cleanup, a 6-run pilot (`performance/lighthouse/stabilized/summary.json`, distinct from the 18-run 3-rep matrices) confirmed **Accessibility = 100**, **Best Practices = 100**, and **SEO = 100** across all 3 routes (`/`, `/lab`, `/docs`) in both mobile and desktop profiles, with `/` mobile achieving `Performance = 83`, `TBT = 129 ms`, and `CLS = 0.0001`. All 87 raw Lighthouse artifacts (`61.42 MiB`) are preserved locally and hashed in `performance/lighthouse/SHA256-MANIFEST.json`.*

## 3. Root-Cause Performance Diagnostics

1. **P1 — High Cumulative Layout Shift (`CLS ~0.86–0.94` across all 3 routes):**
   - Caused by lazy-loaded route content mounting inside `<router-outlet>` after initial shell paint, pushing `<cil-footer>` downward by nearly a full viewport height.
   - **Proposed Fix (V1.4.1):** Reserve `min-height: calc(100dvh - 64px)` on `<main>` in `MainLayoutComponent` so the footer starts below the fold prior to route hydration.
2. **P1 — High TBT on `/` Desktop (`5,458 ms` in headless `--disable-gpu`):**
   - Continuous WebGL (`ogl`) shader rendering in `DarkVeilComponent` runs on CPU software rasterization when GPU is disabled in headless Chrome.
   - **Proposed Fix:** Defer WebGL initialization via `requestIdleCallback` / `IntersectionObserver` and throttle frame rate on low-power or reduced-motion devices.
3. **P2 — Mobile LCP on `/lab` (`8,203 ms`) & `/docs` (`7,278 ms`):**
   - Lazy route chunks (`image-lab-page`: `128.25 kB` raw / `27.08 kB` transfer) plus Shiki WASM (`211.97 kB` raw) load after initial bootstrap.

## 4. CDP Memory Stress & Angular 22 Audit
- **Stress test (`e2e/performance-memory.spec.ts`):** 25 consecutive asset switches + 50 consecutive transformation toggles + 5 route navigations executed cleanly in Chrome and Edge via CDP `Performance.getMetrics` with bounded `JSHeapUsedSize` (`< 250 MB`) and 0 console errors.
- **Limitation:** A bounded heap snapshot does not mathematically prove zero memory leaks because V8 garbage collection timing is non-deterministic.
- **Angular 22 Architecture:** Standalone components, `OnPush`, Signals, and lazy-loaded routes are properly configured; `IncrementalCheckpointStore` is now integrated into both `benchmarks/image-optimization.spec.ts` and `benchmarks/vieste-recovery.spec.ts`.
