# Changelog

All notable engineering changes to **Cloudinary Image Lab** are documented in this file.

**Author & Maintainer:** Orlando Ezequiel Salazar Cruz ([Ezequie1Sc](https://github.com/Ezequie1Sc))

## [Unreleased]

### Added
- Reproducible cross-browser benchmark suite (`benchmarks/`) evaluating 7 verified Cloudinary demo assets across Google Chrome and Microsoft Edge (370 main-matrix observations + SHA-256 manifest).
- Incremental JSONL checkpointing and resumable execution (`IncrementalCheckpointStore`).
- Deterministic Playwright E2E, CDP memory stress, CSP, and `@axe-core/playwright` accessibility suites (`e2e/`).
- Local production Lighthouse 13 audit runner (`performance/run-lighthouse.mjs`) and independent SHA-256 manifest (`performance/lighthouse/SHA256-MANIFEST.json`).
- Technical SEO discovery files (`public/robots.txt`, `public/sitemap.xml`), Open Graph/Twitter Card metadata, and dynamic per-route `<link rel="canonical">`.
- Comprehensive engineering documentation (`docs/engineering-audit.md`, `docs/reliability-improvements.md`, `docs/benchmark-methodology.md`, `docs/performance-engineering.md`, `docs/accessibility-audit.md`, `docs/security-audit.md`, `docs/testing-strategy.md`, `docs/README.md`, `CONTRIBUTING.md`) and reproducible SVG charts (`docs/assets/charts/`).

### Changed
- Standardized image payload display units to binary IEC (`B`, `KiB`, `MiB`) while preserving exact integer bytes for calculations.
- Standardized package manager configuration to `pnpm@12.23.0` across `package.json`, `vercel.json`, and documentation.
- Optimized `delivery-pipeline.css` by consolidating shared keyframes into `src/styles/animations.css`, bringing the compiled stylesheet under Angular's `8.00 kB` budget with 0 warnings.

### Fixed
- **Format negotiation & network efficiency (`AUD-01`):** Added real AVIF/WebP decode capability probing via `createImageBitmap()` for explicit `Accept` headers and prevented redundant remote `<img>` fetches during store debounce.
- **Responsive `srcset` correctness (`AUD-02`):** Clamped and deduplicated `w` descriptors against verified intrinsic image widths without upscaling.
- **ObjectURL lifecycle & memory (`AUD-03`, `AUD-05`):** Replaced `Promise.all` with `Promise.allSettled` for guaranteed `ObjectURL` revocation on partial failure and bounded the LRU cache to 40 entries / 32 MiB.
- **Error classification (`AUD-08`):** Removed dead `corsLimited` flag and added `ImageMeasurementError` classifying HTTP 404, 403, 429, 5xx, and network errors in EN/ES.
- **Accessibility (`V1.4.1`–`V1.4.2`):** Improved contrast on `--cil-text-muted` and `.cil-doc-line-number` to meet WCAG 2.1 AA (`>= 4.5:1`), achieving Lighthouse `Accessibility = 100` across `/`, `/lab`, and `/docs`.

### Performance
- Eliminated lazy-route footer layout shifts (`CLS` reduced from `0.86–0.94` to `0.0000–0.0113`) via `min-height: 100dvh` on `.cil-main`.
- Deferred `DarkVeilComponent` WebGL initialization via `requestIdleCallback` with explicit callback cancellation on destroy.

### Security
- Added `Content-Security-Policy`, `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`, and `Permissions-Policy` headers in `vercel.json` (verified locally with 0 `securitypolicyviolation` events; pending production deployment).
