<div align="center">

  <img src="public/cloudinary-images/webp/hero.webp" alt="Cloudinary Image Lab — Less weight. Same impact." width="100%" />

  <h1>Cloudinary Image Lab</h1>

  <p><strong>Less weight. Same impact.</strong></p>

  <p>
    An open-source Angular 22 workbench for exploring, comparing, and scientifically measuring
    real Cloudinary image optimization transformations.
  </p>

  <p>
    <a href="https://cloudinary-image-lab.vercel.app/">Live Demo</a> ·
    <a href="./README.es.md">Leer en Español</a> ·
    <a href="./docs/README.md">Documentation</a> ·
    <a href="./docs/optimization-results.md">Benchmarks</a> ·
    <a href="./CONTRIBUTING.md">Contributing</a>
  </p>

</div>

---

## Overview

**Cloudinary Image Lab** is an interactive frontend engineering playground built with **Angular 22**, **TypeScript 6**, **Signals**, **Tailwind CSS 4**, and **Cloudinary**. Instead of relying on synthetic estimates, it downloads real Cloudinary payloads in the browser, negotiates formats via capability-verified `Accept` headers, measures exact `Blob.size` bytes, and compares original vs. optimized assets visually and quantitatively.

### Key Capabilities
- **Before & After Comparator:** Interactive slider and side-by-side modes with zoom (up to 400%), pan, keyboard controls, and `blob:` ObjectURL parity with measured payloads.
- **Real Browser Metrics:** Exact `Blob.size` in binary IEC units (`B`, `KiB`, `MiB`), `Content-Type` format verification, intrinsic dimensions, byte savings, negative-reduction detection, and granular HTTP error classification (`404`, `403`, `429`, `5xx`, network).
- **Transformation Workbench:** Live controls for `f_auto`, `f_webp`, `f_avif`, `f_jpg`, `f_png`, `q_auto` presets (`best`, `good`, `eco`, `low`), manual quality (`q_10`–`q_100`), and non-upscaling `c_limit,w_*` resizing.
- **Responsive `srcset` & Code Playground:** Intrinsic-width-clamped `srcset` descriptors, responsive viewport preview, and Shiki-highlighted copyable snippets (`URL`, `HTML`, `Angular`, `TypeScript`).
- **Bilingual UI (EN / ES):** Zero-dependency Signal-native i18n with route-specific `<title>`, `<meta description>`, and `<link rel="canonical">`.

---

## Verified Experimental Findings (V1.3 & V1.3.1)

Across **370 live observations** (**344 valid**, **26 failed**) in **Google Chrome 159** and **Microsoft Edge 158** against 7 verified Cloudinary `demo` assets (preserved in `benchmarks/results/` with a 26-file SHA-256 manifest):

- **`f_auto,q_auto` (common valid set, 6 standard assets):** **61.70%** mean individual reduction | **60.24%** weighted byte reduction (delivered `image/avif`).
- **`f_avif,q_auto`:** **61.47%** mean | **60.17%** weighted reduction.
- **`f_webp,q_auto`:** **42.74%** mean | **35.82%** weighted reduction.
- **42.18 MP Case Study (`vieste_italy`, `7952×5304`):** Hardcoding `f_avif,q_auto` without resizing returned **HTTP 400** (`x-cld-error: Cannot encode AVIF with size > 30000000 pixels (requested: 42177408).`), whereas `f_auto,q_auto` safely fell back to `image/webp` (`3.22 MiB`). Adding `c_limit,w_1920/1280/800` unlocked AVIF at `235.2 KiB`, `122.4 KiB`, and `55.3 KiB`.

<p align="center">
  <img src="docs/assets/charts/payload-reduction-by-asset.svg" alt="Payload Reduction by Asset — WebP vs AVIF vs f_auto" width="100%" />
</p>

<p align="center">
  <img src="docs/assets/charts/vieste-resizing-comparison.svg" alt="vieste_italy Resized Delivery Payload" width="100%" />
</p>

---

## Performance & Quality Engineering (V1.4–V1.4.2)

- **Automated Regression Suite:** **99 Vitest unit tests** + **22 deterministic Playwright E2E/CDP/axe-core executions** (Chrome & Edge) = **121 passing tests**, **0 build warnings** (`441.74 kB` raw / `91.59 kB` estimated transfer; `8.00 kB` CSS budget intact), **0 production vulnerabilities**.
- **Lighthouse Lab Audits (42 runs: 18 baseline, 18 optimized, 6 stabilized pilot):** Eliminated lazy-route footer layout shifts (`CLS` reduced from `0.86–0.94` to **`0.0000–0.0113`**) and achieved **`Accessibility = 100`**, **`Best Practices = 100`**, and **`SEO = 100`** across `/`, `/lab`, and `/docs`.

<p align="center">
  <img src="docs/assets/charts/lighthouse-mobile-comparison.svg" alt="Lighthouse Mobile Performance and CLS Before vs After" width="100%" />
</p>

<p align="center">
  <img src="docs/assets/charts/testing-evolution.svg" alt="Automated Regression Suite Evolution" width="100%" />
</p>

---

## Getting Started

### Prerequisites
- **Node.js:** `^22.22.3`, `^24.15.0`, or `^26.0.0`
- **pnpm:** `>= 10.0.0` (`packageManager: pnpm@12.23.0`)

```bash
pnpm install --frozen-lockfile
pnpm start
```

### Quality & Verification Commands
```bash
pnpm run lint             # ESLint & Angular template accessibility
pnpm run typecheck        # Strict TypeScript (app + spec)
pnpm test                 # 99 Vitest unit tests (non-interactive)
pnpm run build:prod       # Production build with strict budgets
pnpm exec playwright test # 22 deterministic cross-browser E2E/CDP/axe-core tests
pnpm audit --prod --audit-level=moderate
```

### Reproducing Live Benchmarks
```bash
$env:BENCHMARK_MODE="pilot"; pnpm run benchmark:images
$env:BENCHMARK_MODE="full"; pnpm run benchmark:images
```

---

## Documentation

Browse the complete engineering documentation in **[docs/README.md](./docs/README.md)**, including [Architecture](./docs/architecture.md), [Optimization Results](./docs/optimization-results.md), [Performance Engineering](./docs/performance-engineering.md), [Accessibility Audit](./docs/accessibility-audit.md), [Security Audit](./docs/security-audit.md), [Testing Strategy](./docs/testing-strategy.md), and [Changelog](./CHANGELOG.md).

## Known Limitations
- `Blob.size` measures decoded payload bytes, not compressed HTTP/2–3 wire transfer bytes.
- Security headers configured in `vercel.json` are verified locally in Chrome/Edge and pending live production deployment.
- Mobile LCP on `/lab` and `/docs` under simulated 4G reflects client-side SPA hydration without SSR/prerendering; `/` desktop TBT in headless `--disable-gpu` reflects CPU software WebGL rasterization.

## Author & Maintainer

**Orlando Ezequiel Salazar Cruz** — [GitHub (@Ezequie1Sc)](https://github.com/Ezequie1Sc)
Built as part of the **Cloudinary Creators** program. Released under the **[MIT License](./LICENSE)**.
