# Optimization Results & Reproducible Benchmarks (V1.3)

**Author & Maintainer:** Orlando Ezequiel Salazar Cruz ([Ezequie1Sc](https://github.com/Ezequie1Sc))
**Repository:** [Ezequie1Sc/cloudinary-image-lab](https://github.com/Ezequie1Sc/cloudinary-image-lab)
**Commit Base:** `ff470f7` (`feat/v1.3-experimental-benchmark-suite`)

---

## 1. Experimental Setup

- **Date (UTC):** `2026-12-10`
- **OS:** `Windows_NT 10.0.26300 (x64)`
- **Runtime & Tooling:** `Node.js v24.16.0`, `Angular 22.3.0`, `Playwright 1.65.2`, `pnpm 12.23.0`
- **Browsers Evaluated:** Google Chrome `159.0.8154.58` and Microsoft Edge `158.0.4370.61` (reused system installations, sequential execution `workers: 1`)
- **Accept Header Sent:** `image/avif,image/webp,image/apng,image/*,*/*;q=0.8`
- **Cache Control:** `app-cache:bypassed; browser-fetch:no-store; cdn:unverified`
- **Matrix:** 7 verified Cloudinary `demo` assets × 4 configurations (`original`, `f_auto,q_auto`, `f_webp,q_auto`, `f_avif,q_auto`) × 5 repetitions × 2 browsers = **280 total observations** (255 valid, 25 recorded errors/timeouts).
- **Resizing / Cropping:** None applied in V1.3 (dimensions kept constant to isolate format and perceptual quality compression).
- **Raw Datasets:** `benchmarks/results/observations-full-{chrome,edge}.{json,csv}`, `summary-full-{chrome,edge}.json`, `metadata-full-{chrome,edge}.json`.

---

## 2. Per-Asset Verified Measurements (Chrome `159.0.8154.58`, 5 Repetitions)

*All payload sizes represent exact `Blob.size` bytes (not HTTP wire transfer bytes). IEC units (`B`, `KiB`, `MiB`) are formatted after exact byte calculations.*

| Asset (`publicId`) | Dimensions | Original (`image/jpeg`) | `f_webp,q_auto` (`image/webp`) | WebP Reduction | `f_avif,q_auto` (`image/avif`) | AVIF Reduction | `f_auto,q_auto` (Delivered MIME) | `f_auto` Reduction |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `sample` | `864×576` | `120,253 B` (`117.4 KiB`) | `49,366 B` (`48.2 KiB`) | **58.95%** | `43,138 B` (`42.1 KiB`) | **64.13%** | `41,448 B` (`40.5 KiB`, `image/avif`) | **65.53%** |
| `cld-sample-2` | `1870×1250` | `592,235 B` (`578.4 KiB`) | `194,808 B` (`190.2 KiB`) | **67.11%** | `125,537 B` (`122.6 KiB`) | **78.80%** | `125,537 B` (`122.6 KiB`, `image/avif`) | **78.80%** |
| `docs/dup/lounge_q80jpg` | `3500×2304` | `871,203 B` (`850.8 KiB`) | `834,906 B` (`815.3 KiB`) | **4.17%** | `465,342 B` (`454.4 KiB`) | **46.59%** | `465,342 B` (`454.4 KiB`, `image/avif`) | **46.59%** |
| `docs/profile-pic` | `1280×853` | `151,447 B` (`147.9 KiB`) | `101,666 B` (`99.3 KiB`) | **32.87%** | `65,773 B` (`64.2 KiB`) | **56.57%** | `65,773 B` (`64.2 KiB`, `image/avif`) | **56.57%** |
| `docs/camera-640` | `640×427` | `66,490 B` (`64.9 KiB`) | `36,794 B` (`35.9 KiB`) | **44.66%** | `26,051 B` (`25.4 KiB`) | **60.82%** | `26,051 B` (`25.4 KiB`, `image/avif`) | **60.82%** |
| `cld-sample` | `1870×1250` | `476,846 B` (`465.7 KiB`) | `244,682 B` (`238.9 KiB`) | **48.69%** | `181,703 B` (`177.4 KiB`) | **61.89%** | `181,703 B` (`177.4 KiB`, `image/avif`) | **61.89%** |
| `vieste_italy` | `7952×5304` | _Timeout (25 s, 5/5)_ | `3,380,290 B` (`3.22 MiB`, 4/5) | _N/A_ | _HTTP 400 (5/5)_ | _N/A_ | `3,380,290 B` (`3.22 MiB`, `image/webp`, 4/5) | _N/A_ |

---

## 3. Global Statistical Summary (Chrome vs. Edge)

| Browser | Config | Valid Obs. | Mean of Individual % | Weighted Byte Reduction % | Delivered MIME Types |
| :--- | :--- | :---: | :---: | :---: | :--- |
| **Chrome 159** | `f_auto,q_auto` | 34 | **61.70%** | **60.24%** | `image/avif`, `image/webp` |
| **Chrome 159** | `f_avif,q_auto` | 30 | **61.47%** | **60.17%** | `image/avif` |
| **Chrome 159** | `f_webp,q_auto` | 34 | **42.74%** | **35.82%** | `image/webp` |
| **Edge 158** | `f_auto,q_auto` | 35 | **62.22%** | **61.37%** | `image/avif`, `image/webp` |
| **Edge 158** | `f_avif,q_auto` | 30 | **61.98%** | **61.29%** | `image/avif` |
| **Edge 158** | `f_webp,q_auto` | 33 | **44.07%** | **38.45%** | `image/webp` |

---

## 4. Unexpected Results & Key Engineering Findings

1. **Ultra-high-resolution AVIF limit (`vieste_italy`, `7952×5304` = 42.18 MP):**
   - Explicitly forcing `f_avif,q_auto` without `c_limit` returned **HTTP 400** in 10/10 attempts across Chrome and Edge.
   - Using `f_auto,q_auto` gracefully fell back to `image/webp` (`3.22 MiB`), demonstrating why `f_auto` is safer in production than hardcoding `f_avif`.
2. **Pre-compressed JPEG diminishing returns (`docs/dup/lounge_q80jpg`):**
   - `f_webp,q_auto` achieved only **4.17%** reduction on an already `q=80` JPEG, whereas `f_avif,q_auto` / `f_auto,q_auto` achieved **46.59%**.
3. **Subtle `f_auto` vs. explicit `f_avif` delta on `sample`:**
   - On `sample`, `f_auto,q_auto` delivered `41,448 B` (`65.53%`) vs. `43,138 B` (`64.13%`) for `f_avif,q_auto`, both `image/avif`.

---

## 5. Visual Quality Observations, Threats to Validity & Limitations

- **Visual Evidence:** Captured at `1280×800` in `benchmarks/results/screenshots/lab-comparison-full-chrome.png`. Matching dimensions (`width × height`) do not imply identical perceptual quality; objective perceptual metrics (SSIM/DSSIM/VMAF) were not installed in V1.3.
- **Threats to Validity:**
  - `Blob.size` measures decoded payload bytes, not HTTP/2–3 wire transfer bytes (`PerformanceResourceTiming.transferSize` is `null` when `Timing-Allow-Origin` is absent).
  - Cloudinary CDN edge cache state is external and unverified (`cdn:unverified`), so request latency cannot be used as causal proof of network speedup.
  - `vieste_italy` original exceeded the 25 s per-request timeout without resizing; V1.4 can evaluate `c_limit` responsive matrices.

---

## 6. Reproducibility Instructions

```bash
# Pilot (2 assets, 1 repetition per browser)
$env:BENCHMARK_MODE="pilot"; pnpm run benchmark:images

# Full matrix (7 assets x 4 configs x 5 repetitions per browser)
$env:BENCHMARK_MODE="full"; pnpm run benchmark:images

# Complementary vieste_italy controlled resizing matrix (incremental checkpointing)
$env:VIESTE_REPS="5"; pnpm exec playwright test benchmarks/vieste-recovery.spec.ts --config=benchmarks/playwright.benchmark.config.ts
```

---

## 7. V1.3.1 Statistical Audit, HTTP 400 Evidence & `vieste_italy` Resizing Matrix

### 7.1 Cross-Browser Discrepancy Audit (280 Original Observations)
- **Original files preserved intact:** 140 rows in Chrome (`128` valid, `12` errors) and 140 rows in Edge (`127` valid, `13` errors); 100% JSON↔CSV row parity, 0 duplicate keys.
- **Exact cause of Chrome vs. Edge aggregate delta:** In Edge, 1 of 5 repetitions of `docs/dup/lounge_q80jpg|original` timed out (`signal timed out`). Because `lounge_q80jpg` has the largest baseline weight (`871,203 B`) and lowest WebP reduction (`4.17%`), excluding 1 repetition shifted Edge's aggregate upward (`38.45%` vs. `35.82%` weighted WebP). On the **common valid paired set**, Chrome and Edge delivered **100.00% identical payloads and percentages**.

### 7.2 Verifiable Evidence for `vieste_italy` HTTP 400 & Original Timeout
- **URL:** `https://res.cloudinary.com/demo/image/upload/q_auto/f_avif/vieste_italy`
- **HTTP Status:** `400 Bad Request`
- **Cloudinary Error Header:** `x-cld-error: Cannot encode AVIF with size > 30000000 pixels (requested: 42177408).`
- **Original Recovery Pilot (120 s timeout):** `https://res.cloudinary.com/demo/image/upload/vieste_italy` timed out after 120 s (`DOMException [TimeoutError]`). Per protocol, retries were stopped and the limitation is documented transparently.

### 7.3 `vieste_italy` Controlled Resizing Matrix (Separated from V1.3 Baseline)
*Executed with incremental JSONL checkpointing (`benchmarks/results/vieste-resize-{chrome,edge}.{json,csv,jsonl}`). Edge: 45/45 valid (0 errors); Chrome: 44/45 valid (1 transient timeout). Savings here combine resizing + format compression and are kept separate from format-only metrics.*

| Transformation | Resulting Dimensions | `f_webp,q_auto` (`image/webp`) | `f_avif,q_auto` (`image/avif`) | `f_auto,q_auto` (Delivered MIME) | Decode |
| :--- | :---: | :---: | :---: | :---: | :---: |
| `c_limit,w_1920` | `1920×1281` | `461,504 B` (`450.7 KiB`) | `240,871 B` (`235.2 KiB`) | `240,871 B` (`235.2 KiB`, `image/avif`) | `true` |
| `c_limit,w_1280` | `1280×854` | `231,808 B` (`226.4 KiB`) | `125,336 B` (`122.4 KiB`) | `125,336 B` (`122.4 KiB`, `image/avif`) | `true` |
| `c_limit,w_800` | `800×534` | `84,656 B` (`82.7 KiB`) | `56,678 B` (`55.3 KiB`) | `56,678 B` (`55.3 KiB`, `image/avif`) | `true` |
