# Documentation Index — Cloudinary Image Lab

**Author & Maintainer:** Orlando Ezequiel Salazar Cruz ([Ezequie1Sc](https://github.com/Ezequie1Sc))  
**License:** MIT

## Technical Guides & Audits

- **[Architecture](./architecture.md)** — Feature-based Angular 22 architecture, Signals + RxJS state flow, Cloudinary pipeline, LRU cache, ObjectURL lifecycle, and Mermaid diagrams.
- **[Cloudinary Setup](./cloudinary-setup.md)** — Default `demo` cloud configuration, custom Cloud Name setup, SDK compatibility, and security guidelines.
- **[Engineering Audit](./engineering-audit.md)** — V1.1 baseline audit findings (`AUD-01`–`AUD-10`) and V1.2.1 resolutions.
- **[Reliability Improvements](./reliability-improvements.md)** — Deep dive into `Accept` decode probing, `srcset` width clamping, `ObjectURL` safety, IEC units, and error classification.
- **[Benchmark Methodology](./benchmark-methodology.md)** — Reproducible measurement protocol for live Cloudinary optimization benchmarks.
- **[Optimization Results](./optimization-results.md)** — Verified V1.3 & V1.3.1 experimental datasets (370 observations across Chrome & Edge) and the `vieste_italy` 30 MP AVIF case study.
- **[Performance Engineering](./performance-engineering.md)** — Lighthouse 13 lab audits (42 runs: 18 baseline, 18 optimized, 6 stabilized pilot), CLS elimination, WebGL deferral, and CDP memory stress results.
- **[Accessibility Audit](./accessibility-audit.md)** — WCAG 2.1 AA contrast fixes, keyboard navigation, reduced-motion compliance, and `axe-core` coverage across `/`, `/lab`, and `/docs`.
- **[Security Audit](./security-audit.md)** — Local `vercel.json` security headers vs. live production headers, CSP validation, XSS prevention, and dependency audit.
- **[Testing Strategy](./testing-strategy.md)** — Unit tests (Vitest), deterministic cross-browser E2E (Playwright Chrome & Edge), and isolated live benchmarks.
- **[Benchmarks Guide](../benchmarks/README.md)** — How to run pilot, full, and recovery benchmark suites and verify `SHA256-MANIFEST.json`.
- **[Contributing Guidelines](../CONTRIBUTING.md)** — Local setup, Conventional Commits, coding standards, and pull request checklist.
- **[Changelog](../CHANGELOG.md)** — Structured history of engineering changes (`[Unreleased]`).
