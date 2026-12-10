# Reliability Improvements — Cloudinary Image Lab (V1.2)

**Author & Maintainer:** Orlando Ezequiel Salazar Cruz ([Ezequie1Sc](https://github.com/Ezequie1Sc))

## 1. Format Negotiation & Network Efficiency (AUD-01)
- **Problem:** `fetch()` defaults to `Accept: */*`, which can cause Cloudinary `f_auto` to negotiate a different format than an `<img>` element. Additionally, `ImageComparatorComponent` fell back to remote URLs during the 180 ms store debounce.
- **Engineering Decision:** `ImageMetricsService.resolveAcceptHeader()` probes actual browser image **decoding** capability for `image/avif` and `image/webp` using minimal 1×1 payloads via `createImageBitmap()` (avoiding reliance on `Canvas.toDataURL()` encoding support), and constructs an explicit `Accept` header without advertising unsupported formats. `ImageComparatorComponent` retains the previously measured `objectUrl` while `status() === 'loading'`.
- **Trade-offs:** Decode probing runs asynchronously once per session and is cached as a shared promise; explicit `acceptHeader` overrides can still be supplied via `MeasureOptions` for controlled V1.3 benchmarks.

## 2. Responsive `srcset` Correctness (AUD-02)
- **Problem:** Declaring `1920w` with `c_limit` on a 640 px source image violates the HTML `srcset` contract because Cloudinary does not upscale.
- **Engineering Decision:** `CloudinaryService.buildResponsiveCandidates()` accepts `intrinsicWidth`, filters standard breakpoints (`[320, 640, 800, 1280, 1920]`) to `<= naturalWidth`, includes `naturalWidth` when smaller than `1920`, and deduplicates/sorts ascending.

## 3. ObjectURL Lifecycle & Memory-Bounded LRU Cache (AUD-03, AUD-05)
- **Problem:** `Promise.all` leaked `ObjectURL`s on partial failure, and the 40-entry `Blob` cache had no byte limit.
- **Engineering Decision:** Replaced `Promise.all` with `Promise.allSettled` so any fulfilled `objectUrl` is revoked if its sibling fails or aborts. Added LRU eviction bounded by `DEFAULT_MAX_CACHE_ENTRIES = 40` and `DEFAULT_MAX_CACHE_BYTES = 32 MiB` (33,554,432 bytes), chosen to hold ~6–12 high-resolution demo comparisons comfortably while preventing unbounded heap growth. Cache keys include `${url}::${acceptHeader}` and support `bypassCache: true` for V1.3 benchmarks.
- **Limitation:** Cumulative `Blob.size` bounds cached payload bytes, not total browser process RAM (which also includes decoded bitmaps and JS heap overhead).

## 4. IEC Units & Granular Error Classification (AUD-04, AUD-08)
- **Problem:** Binary base-1024 values were labeled `KB`/`MB`, and `corsLimited` was unreachable dead code.
- **Engineering Decision:** Standardized display units to `B`, `KiB`, `MiB` while keeping raw integer bytes for all math. Replaced `corsLimited` with `ImageMeasurementError` distinguishing HTTP 404, 403, 429, 5xx, generic HTTP, and network failures (without falsely attributing `TypeError` to CORS).
