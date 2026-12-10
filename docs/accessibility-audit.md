# Accessibility Audit — Cloudinary Image Lab (V1.4)

**Author & Maintainer:** Orlando Ezequiel Salazar Cruz ([Ezequie1Sc](https://github.com/Ezequie1Sc))  
**Scope:** `/`, `/lab`, `/docs` across Google Chrome `159.0.8154.58` and Microsoft Edge `158.0.4370.61`

## 1. Automated Verification (`@axe-core/playwright`)
- **Standard Tested:** WCAG 2.0 / 2.1 Level A & AA (`wcag2a`, `wcag2aa`).
- **Routes Evaluated:** `/` (Home), `/lab` (Image Lab Workbench), `/docs` (Interactive Documentation).
- **Result:** **0 automated violations** across all 3 routes in both Chrome and Edge (`e2e/lab.spec.ts`).

## 2. Semantic & Keyboard Verification
- **Landmarks & Headings:** Verified `<main>`, `<header>`, `<footer>`, skip-to-content link, and at least one `<h1>` per route.
- **Keyboard Navigation:** Verified `Tab` focus progression and keyboard slider control (`ArrowLeft`, `ArrowRight`, `Home`, `End`, `Shift` large step) in `ImageComparatorComponent`.
- **Motion Preferences:** Global `@media (prefers-reduced-motion: reduce)` rule in `src/styles/animations.css` disables non-essential animations and transitions.
- **Responsive Stability:** Verified across 6 viewports (`360×800`, `390×844`, `768×1024`, `1280×720`, `1440×900`, `1920×1080`) with 0 horizontal overflow.

## 3. Limitations
- Zero automated `axe-core` violations do **not** guarantee full WCAG 2.2 AA conformance; manual screen-reader testing (NVDA/VoiceOver) and full contrast verification on all dynamic states remain recommended.
