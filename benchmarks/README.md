# Cloudinary Image Lab — Experimental Benchmark Suite (V1.3)

**Author & Maintainer:** Orlando Ezequiel Salazar Cruz ([Ezequie1Sc](https://github.com/Ezequie1Sc))

## Overview

This directory contains an isolated, reproducible Playwright benchmark suite that evaluates live Cloudinary image optimization across the 7 verified demo assets in `DEMO_IMAGE_ASSETS` using locally installed **Google Chrome** and **Microsoft Edge**.

- Live benchmarks are **decoupled** from `pnpm test` and deterministic E2E (`e2e/`).
- No remote Cloudinary assets are modified or uploaded.
- All payload calculations use exact integer bytes (`Blob.size`) prior to rounding or IEC formatting (`B`, `KiB`, `MiB`).

## Running Benchmarks

```bash
# Pilot run (2 assets, 1 repetition per browser)
$env:BENCHMARK_MODE="pilot"; pnpm run benchmark:images

# Full matrix (7 assets x 4 configs x 5 repetitions per browser)
$env:BENCHMARK_MODE="full"; pnpm run benchmark:images
```

## Outputs

Results are written to `benchmarks/results/`:
- `observations-<browser>.json` — Raw per-request observations.
- `observations-<browser>.csv` — Flat CSV export for spreadsheet/statistical tools.
- `summary-<browser>.json` — Aggregated statistics (min, max, mean, median, stdDev, mean of percentages vs. weighted byte reduction).
- `metadata-<browser>.json` — Environment metadata (OS, Node, Angular, Playwright, browser version, commit SHA, UTC timestamp).
- `vieste-resize-<browser>.{json,csv,jsonl}` — Complementary `vieste_italy` controlled resizing matrix with incremental JSONL checkpointing (`IncrementalCheckpointStore`).
- `SHA256-MANIFEST.json` — SHA-256 integrity manifest covering all 26 experimental result files (`960,659 B` / `938.1 KiB`).
- `screenshots/` — Visual comparison captures at equal viewport dimensions.

## Incremental Checkpointing Note
`IncrementalCheckpointStore` (`benchmarks/utils/checkpoint.ts`) is currently integrated into `benchmarks/vieste-recovery.spec.ts` (unique `observationId`, crash-tolerant JSONL append, duplicate prevention). Integrating it into the main matrix (`benchmarks/image-optimization.spec.ts`) is planned for V1.4.
