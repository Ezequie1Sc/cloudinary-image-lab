# Architecture — Cloudinary Image Lab

**Author & Maintainer:** Orlando Ezequiel Salazar Cruz ([Ezequie1Sc](https://github.com/Ezequie1Sc))
**Stack:** Angular 22.3.0, TypeScript 6.0.3, Tailwind CSS 4, Signals, RxJS, `@cloudinary/url-gen`, Shiki, Playwright

## 1. High-Level System Architecture

```mermaid
flowchart LR
  User["Browser (Chrome / Edge / Firefox)"] --> SPA["Angular 22 SPA (Standalone + Signals)"]
  SPA --> Store["ImageLabStore (Feature-Scoped)"]
  Store --> CldSvc["CloudinaryService (@cloudinary/url-gen)"]
  Store --> MetricsSvc["ImageMetricsService (fetch + Accept + LRU 32 MiB)"]
  MetricsSvc --> CDN["Cloudinary CDN (res.cloudinary.com/demo)"]
  CDN --> MetricsSvc
  MetricsSvc --> Comparator["ImageComparatorComponent (blob: ObjectURL)"]
```

## 2. Feature-Based Angular Architecture

```mermaid
flowchart TD
  App["src/app/"] --> Core["core/ (CLOUDINARY_CONFIG, DEMO_IMAGE_ASSETS, LanguageService, ToastService)"]
  App --> Layouts["layouts/ (MainLayoutComponent — min-height: 100dvh)"]
  App --> Shared["shared/ (button, header, footer, skeleton, toast, tooltip, TranslatePipe)"]
  App --> Features["features/"]
  Features --> Home["home/ (Hero, DarkVeil OGL, Capabilities, Educational)"]
  Features --> Lab["image-lab/ (ImageLabStore, CloudinaryService, ImageMetricsService, 10 components)"]
  Features --> Docs["documentation/ (DeliveryPipeline, DocCodeBlock, DocSidebar)"]
```

## 3. Reactive State, Request Lifecycle & ObjectURL Ownership

```mermaid
sequenceDiagram
  participant UI as TransformationControls
  participant Store as ImageLabStore
  participant Metrics as ImageMetricsService
  participant CDN as Cloudinary CDN
  participant Comp as ImageComparator

  UI->>Store: setFormat / setQualityMode / setMaxWidth
  Store->>Store: debounceTime(180ms) + switchMap + AbortController
  Store->>Metrics: measureComparison(originalUrl, optimizedUrl, signal)
  Metrics->>Metrics: resolveAcceptHeader() via createImageBitmap()
  Metrics->>CDN: Promise.allSettled([fetch(orig), fetch(opt)])
  alt Partial failure or abort
    Metrics->>Metrics: URL.revokeObjectURL() on any fulfilled sibling
    Metrics-->>Store: throw ImageMeasurementError (404/403/429/5xx/network)
  else Both fulfilled
    Metrics->>Metrics: Store in LRU cache (<=40 entries, <=32 MiB)
    Metrics-->>Store: OptimizationResult (exact bytes + blob: ObjectURLs)
    Store->>Comp: Update result signal (revoke previous ObjectURLs)
  end
```

## 4. Experimental Benchmark & Incremental Checkpoint Workflow

```mermaid
flowchart LR
  Runner["Playwright Benchmark (Chrome & Edge)"] --> Check{"observationId in JSONL?"}
  Check -- "Yes (valid)" --> Skip["Reuse checkpointed observation"]
  Check -- "No" --> Fetch["fetch(url, cache: 'no-store', Accept)"]
  Fetch --> Decode["createImageBitmap() + bitmap.close()"]
  Decode --> Persist["Append to JSONL + export JSON / CSV / SHA-256"]
```

## 5. Key Engineering Boundaries
- **Security:** Only the public `cloudName` (`demo`) is configured in `src/environments/`. Strict `isValidCloudinaryPublicId` regex blocks path traversal. Zero `innerHTML` or `DomSanitizer` bypasses. Security headers (`CSP`, `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`, `Permissions-Policy`) are configured in `vercel.json`.
- **Internationalization:** Signal-native `LanguageService` dynamically loads `/i18n/{en,es}.json`, persists preference in `localStorage`, updates `<title>`, `<meta name="description">`, and `<link rel="canonical">` per route, and is verified by automated key-parity tests.
- **Lazy Loading & Styling:** Routes (`/`, `/lab`, `/docs`) and Shiki syntax highlighting WASM/grammars load lazily. All component stylesheets remain within Angular's `8.00 kB` budget.
