# Preliminary Benchmark Methodology — Cloudinary Image Lab (V1.3)

**Author & Maintainer:** Orlando Ezequiel Salazar Cruz ([Ezequie1Sc](https://github.com/Ezequie1Sc))

## 1. Objective
Establish a scientifically reproducible protocol to measure real Cloudinary image optimization savings across the 7 verified demo assets in `DEMO_IMAGE_ASSETS` for V1.3 and future technical publications.

## 2. Controlled Variables
- **Assets:** All 7 verified public IDs (`sample`, `cld-sample-2`, `vieste_italy`, `docs/dup/lounge_q80jpg`, `docs/profile-pic`, `docs/camera-640`, `cld-sample`).
- **Transformations Matrix:**
  - Baseline: Original delivery URL (no transformations).
  - Format-only: `f_auto,q_auto`, `f_webp,q_auto`, `f_avif,q_auto`, `f_jpg,q_auto`.
  - Quality presets: `q_auto:best`, `q_auto:good`, `q_auto:eco`, `q_auto:low`, `q_80`.
  - Responsive resizing: `c_limit,w_800` vs. original dimensions (`maxWidth: null`).
- **Cache Control:** Execute with `MeasureOptions.bypassCache = true` and browser cache disabled.

## 3. Recorded Metrics
Every benchmark row must record:
1. Exact Original and Transformed URLs.
2. Browser name, version, OS, and exact `Accept` header sent.
3. Received `Content-Type` header (actual delivered format vs. requested format).
4. Decoded natural dimensions (`width × height`) for both original and optimized assets.
5. Payload size in exact integer bytes (`Blob.size`) and formatted IEC units (`B`, `KiB`, `MiB`).
6. HTTP wire transfer size (`PerformanceResourceTiming.transferSize` and `encodedBodySize`) when exposed via `Timing-Allow-Origin`.
7. Percentage reduction and absolute byte savings, including negative reductions when a transformation produces a heavier file.
8. Measurement date (ISO 8601).

## 4. Reporting Distinctions
- **Image Payload (`Blob.size`):** Uncompressed-transport image file bytes received by the browser.
- **HTTP Transfer Size:** Over-the-wire bytes including headers and transport compression.
- **Build Bundle Size:** Angular production compilation output (raw vs. estimated transfer size).
