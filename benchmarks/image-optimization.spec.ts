import { execSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import {
  BENCHMARK_ASSETS,
  BENCHMARK_TRANSFORMATIONS,
  buildBenchmarkUrl,
} from './fixtures/assets';
import {
  buildObservationId,
  IncrementalCheckpointStore,
} from './utils/checkpoint';
import {
  type BenchmarkObservation,
  calculateBytesSaved,
  calculateExactReductionPercentage,
  calculateWeightedReductionPercentage,
  observationsToCsv,
  summarizeNumbers,
} from './utils/stats';

const RESULTS_DIR = path.resolve(process.cwd(), 'benchmarks', 'results');
const SCREENSHOTS_DIR = path.join(RESULTS_DIR, 'screenshots');

const MODE = (process.env['BENCHMARK_MODE'] || 'pilot').toLowerCase();
const REPETITIONS = MODE === 'full' ? 5 : 1;
const ASSETS_TO_RUN = MODE === 'full' ? BENCHMARK_ASSETS : BENCHMARK_ASSETS.slice(0, 2);
const PACING_DELAY_MS = 120;

const BROWSER_ACCEPT_HEADER = 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8';

function getGitCommit(): string {
  try {
    return execSync('git rev-parse --short HEAD', { encoding: 'utf8' }).trim();
  } catch {
    return 'unknown';
  }
}

test('runs live Cloudinary image optimization benchmark matrix', async ({ page, browser }, testInfo) => {
  fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });

  const browserProject = testInfo.project.name;
  const browserVersion = browser.version();
  const runId = `${MODE}-${browserProject}-${randomUUID().slice(0, 8)}`;
  const commit = getGitCommit();

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/lab');
  await expect(page.locator('cil-image-comparator')).toBeVisible();

  const observations: BenchmarkObservation[] = [];
  const errors: { url: string; status: number | null; message: string }[] = [];
  const checkpointPath = path.join(RESULTS_DIR, `observations-${MODE}-${browserProject}.jsonl`);
  const checkpointStore = new IncrementalCheckpointStore(checkpointPath);

  for (let rep = 1; rep <= REPETITIONS; rep++) {
    for (const asset of ASSETS_TO_RUN) {
      const originalUrl = buildBenchmarkUrl(asset.publicId, BENCHMARK_TRANSFORMATIONS[0]);
      let originalBytes: number | null = null;
      let originalWidth: number | null = null;
      let originalHeight: number | null = null;

      for (const tx of BENCHMARK_TRANSFORMATIONS) {
        const observationId = buildObservationId(browserProject, rep, asset.publicId, tx.id);
        if (checkpointStore.hasCompletedValid(observationId)) {
          const existing = checkpointStore
            .getAll()
            .find((r) => r.observationId === observationId);
          if (existing) {
            if (tx.id === 'original') {
              originalBytes = existing.optimizedPayloadBytes;
              originalWidth = existing.optimizedWidth;
              originalHeight = existing.optimizedHeight;
            }
            observations.push(existing);
            continue;
          }
        }
        const targetUrl = buildBenchmarkUrl(asset.publicId, tx);

        const measurement = await page.evaluate(
          async ({ url, accept }) => {
            performance.clearResourceTimings();
            const start = performance.now();
            try {
              const response = await fetch(url, {
                method: 'GET',
                mode: 'cors',
                cache: 'no-store',
                headers: { Accept: accept },
                signal: AbortSignal.timeout(25_000),
              });
              const durationMs = performance.now() - start;
              const status = response.status;
              const retryAfter = response.headers.get('retry-after');
              const contentType = response.headers.get('content-type');

              if (!response.ok) {
                return {
                  ok: false,
                  status,
                  retryAfter,
                  contentType,
                  bytes: null,
                  width: null,
                  height: null,
                  decodeSuccess: false,
                  durationMs,
                  transferSize: null,
                  encodedBodySize: null,
                  decodedBodySize: null,
                  error: `HTTP ${status}`,
                };
              }

              const blob = await response.blob();
              let width: number | null = null;
              let height: number | null = null;
              let decodeSuccess = false;

              try {
                const bitmap = await createImageBitmap(blob);
                width = bitmap.width;
                height = bitmap.height;
                decodeSuccess = width > 0 && height > 0;
                bitmap.close();
              } catch {
                decodeSuccess = false;
              }

              const entries = performance.getEntriesByName(url) as PerformanceResourceTiming[];
              const timing = entries[entries.length - 1];
              const transferSize = timing && timing.transferSize > 0 ? timing.transferSize : null;
              const encodedBodySize =
                timing && timing.encodedBodySize > 0 ? timing.encodedBodySize : null;
              const decodedBodySize =
                timing && timing.decodedBodySize > 0 ? timing.decodedBodySize : null;

              return {
                ok: true,
                status,
                retryAfter,
                contentType: contentType || blob.type || null,
                bytes: blob.size,
                width,
                height,
                decodeSuccess,
                durationMs,
                transferSize,
                encodedBodySize,
                decodedBodySize,
                error: null,
              };
            } catch (err: unknown) {
              return {
                ok: false,
                status: null,
                retryAfter: null,
                contentType: null,
                bytes: null,
                width: null,
                height: null,
                decodeSuccess: false,
                durationMs: performance.now() - start,
                transferSize: null,
                encodedBodySize: null,
                decodedBodySize: null,
                error: err instanceof Error ? err.message : String(err),
              };
            }
          },
          { url: targetUrl, accept: BROWSER_ACCEPT_HEADER }
        );

        if (measurement.status === 429) {
          errors.push({ url: targetUrl, status: 429, message: 'Rate limited (HTTP 429)' });
          throw new Error(`Aborted benchmark due to HTTP 429 on ${targetUrl}`);
        }

        if (tx.id === 'original') {
          originalBytes = measurement.bytes;
          originalWidth = measurement.width;
          originalHeight = measurement.height;
        }

        if (measurement.error) {
          errors.push({ url: targetUrl, status: measurement.status, message: measurement.error });
        }

        const bytesSaved =
          tx.id === 'original' ? 0 : calculateBytesSaved(originalBytes, measurement.bytes);
        const reductionPercentage =
          tx.id === 'original'
            ? 0
            : calculateExactReductionPercentage(originalBytes, measurement.bytes);

        const record: BenchmarkObservation = {
          runId,
          timestampUtc: new Date().toISOString(),
          browser: browserProject,
          browserVersion,
          repetition: rep,
          assetId: asset.id,
          assetName: asset.name,
          publicId: asset.publicId,
          category: asset.category,
          configId: tx.id,
          parameters: tx.parameters,
          requestedFormat: tx.requestedFormat,
          originalUrl,
          transformedUrl: targetUrl,
          acceptHeaderSent: BROWSER_ACCEPT_HEADER,
          actualMimeType: measurement.contentType,
          httpStatus: measurement.status,
          originalPayloadBytes: originalBytes,
          optimizedPayloadBytes: measurement.bytes,
          bytesSaved,
          reductionPercentage,
          originalWidth,
          originalHeight,
          optimizedWidth: measurement.width,
          optimizedHeight: measurement.height,
          decodeSuccess: measurement.decodeSuccess,
          requestDurationMs:
            measurement.durationMs !== null ? Math.round(measurement.durationMs * 100) / 100 : null,
          transferSize: measurement.transferSize,
          encodedBodySize: measurement.encodedBodySize,
          decodedBodySize: measurement.decodedBodySize,
          cacheCondition: 'app-cache:bypassed; browser-fetch:no-store; cdn:unverified',
          error: measurement.error,
        };
        observations.push(record);
        checkpointStore.append({ ...record, observationId });

        await page.waitForTimeout(PACING_DELAY_MS);
      }
    }
  }

  // Capture representative visual comparison screenshot on Chrome full/pilot run
  if (browserProject === 'chrome') {
    await page.goto('/lab');
    await expect(page.locator('cil-optimization-metrics')).toContainText('KiB', { timeout: 15_000 });
    await page.screenshot({
      path: path.join(SCREENSHOTS_DIR, `lab-comparison-${MODE}-${browserProject}.png`),
      fullPage: false,
    });
  }

  // Build statistical summary per configuration
  const byConfig: Record<string, unknown> = {};
  for (const tx of BENCHMARK_TRANSFORMATIONS) {
    const rows = observations.filter(
      (o) => o.configId === tx.id && o.error === null && o.optimizedPayloadBytes !== null
    );
    const payloads = rows.map((r) => r.optimizedPayloadBytes as number);
    const reductions = rows
      .map((r) => r.reductionPercentage)
      .filter((v): v is number => v !== null);
    const durations = rows.map((r) => r.requestDurationMs).filter((v): v is number => v !== null);
    const pairs = rows
      .filter((r) => r.originalPayloadBytes !== null && r.optimizedPayloadBytes !== null)
      .map((r) => ({
        originalBytes: r.originalPayloadBytes as number,
        optimizedBytes: r.optimizedPayloadBytes as number,
      }));

    byConfig[tx.id] = {
      observations: rows.length,
      payloadBytes: summarizeNumbers(payloads),
      reductionPercentage: summarizeNumbers(reductions),
      weightedReductionPercentage: calculateWeightedReductionPercentage(pairs),
      requestDurationMs: summarizeNumbers(durations),
      mimeTypesDelivered: Array.from(new Set(rows.map((r) => r.actualMimeType).filter(Boolean))),
    };
  }

  const metadata = {
    runId,
    mode: MODE,
    repetitions: REPETITIONS,
    author: 'Orlando Ezequiel Salazar Cruz',
    github: 'Ezequie1Sc',
    timestampUtc: new Date().toISOString(),
    commit,
    os: `${os.type()} ${os.release()} (${os.arch()})`,
    nodeVersion: process.version,
    angularVersion: '22.3.0',
    playwrightVersion: '1.65.2',
    browser: browserProject,
    browserVersion,
    acceptHeaderSent: BROWSER_ACCEPT_HEADER,
    cacheCondition: 'app-cache:bypassed; browser-fetch:no-store; cdn:unverified',
    totalObservations: observations.length,
    errorCount: errors.length,
  };

  fs.writeFileSync(
    path.join(RESULTS_DIR, `observations-${MODE}-${browserProject}.json`),
    JSON.stringify(observations, null, 2),
    'utf8'
  );
  fs.writeFileSync(
    path.join(RESULTS_DIR, `observations-${MODE}-${browserProject}.csv`),
    observationsToCsv(observations),
    'utf8'
  );
  fs.writeFileSync(
    path.join(RESULTS_DIR, `summary-${MODE}-${browserProject}.json`),
    JSON.stringify(byConfig, null, 2),
    'utf8'
  );
  fs.writeFileSync(
    path.join(RESULTS_DIR, `metadata-${MODE}-${browserProject}.json`),
    JSON.stringify({ ...metadata, errors }, null, 2),
    'utf8'
  );

  expect(errors.length).toBe(0);
  expect(observations.length).toBe(ASSETS_TO_RUN.length * BENCHMARK_TRANSFORMATIONS.length * REPETITIONS);
});
