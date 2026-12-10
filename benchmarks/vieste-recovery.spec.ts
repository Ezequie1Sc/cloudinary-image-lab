import { execSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import {
  buildObservationId,
  IncrementalCheckpointStore,
} from './utils/checkpoint';
import {
  calculateBytesSaved,
  calculateExactReductionPercentage,
  observationsToCsv,
} from './utils/stats';

const RESULTS_DIR = path.resolve(process.cwd(), 'benchmarks', 'results');
const CLOUDINARY_BASE = 'https://res.cloudinary.com/demo/image/upload';
const PUBLIC_ID = 'vieste_italy';
const ACCEPT_HEADER = 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8';

const RESIZE_WIDTHS = [1920, 1280, 800] as const;
const FORMATS = [
  { id: 'f_auto_q_auto', requestedFormat: 'auto', params: 'q_auto/f_auto' },
  { id: 'f_webp_q_auto', requestedFormat: 'webp', params: 'q_auto/f_webp' },
  { id: 'f_avif_q_auto', requestedFormat: 'avif', params: 'q_auto/f_avif' },
] as const;

const REPS = Number(process.env['VIESTE_REPS'] || '5');

function getCommit(): string {
  try {
    return execSync('git rev-parse --short HEAD', { encoding: 'utf8' }).trim();
  } catch {
    return 'unknown';
  }
}

test('runs vieste_italy controlled resizing matrix with incremental checkpointing', async ({
  page,
  browser,
}, testInfo) => {
  fs.mkdirSync(RESULTS_DIR, { recursive: true });
  const browserName = testInfo.project.name;
  const browserVersion = browser.version();
  const runId = `vieste-resize-${browserName}-${randomUUID().slice(0, 8)}`;
  const checkpointPath = path.join(RESULTS_DIR, `vieste-resize-${browserName}.jsonl`);
  const store = new IncrementalCheckpointStore(checkpointPath);

  await page.goto('/lab');
  await expect(page.locator('cil-image-comparator')).toBeVisible();

  for (let rep = 1; rep <= REPS; rep++) {
    for (const width of RESIZE_WIDTHS) {
      for (const fmt of FORMATS) {
        const configId = `c_limit_w_${width}_${fmt.id}`;
        const observationId = buildObservationId(browserName, rep, PUBLIC_ID, configId);
        if (store.hasCompletedValid(observationId)) {
          continue;
        }

        const params = `c_limit,w_${width}/${fmt.params}`;
        const url = `${CLOUDINARY_BASE}/${params}/${PUBLIC_ID}`;
        const origUrl = `${CLOUDINARY_BASE}/${PUBLIC_ID}`;

        const m = await page.evaluate(
          async ({ targetUrl, accept }) => {
            const start = performance.now();
            try {
              const res = await fetch(targetUrl, {
                method: 'GET',
                mode: 'cors',
                cache: 'no-store',
                headers: { Accept: accept },
                signal: AbortSignal.timeout(45_000),
              });
              const durationMs = performance.now() - start;
              const contentType = res.headers.get('content-type');
              const cldError = res.headers.get('x-cld-error');
              if (!res.ok) {
                return {
                  status: res.status,
                  contentType,
                  bytes: null,
                  w: null,
                  h: null,
                  decodeSuccess: false,
                  durationMs,
                  error: cldError ? `HTTP ${res.status}: ${cldError}` : `HTTP ${res.status}`,
                };
              }
              const blob = await res.blob();
              let w: number | null = null;
              let h: number | null = null;
              let decodeSuccess = false;
              try {
                const bmp = await createImageBitmap(blob);
                w = bmp.width;
                h = bmp.height;
                decodeSuccess = w > 0 && h > 0;
                bmp.close();
              } catch {
                decodeSuccess = false;
              }
              return {
                status: res.status,
                contentType: contentType || blob.type || null,
                bytes: blob.size,
                w,
                h,
                decodeSuccess,
                durationMs,
                error: null,
              };
            } catch (err: unknown) {
              return {
                status: null,
                contentType: null,
                bytes: null,
                w: null,
                h: null,
                decodeSuccess: false,
                durationMs: performance.now() - start,
                error: err instanceof Error ? err.message : String(err),
              };
            }
          },
          { targetUrl: url, accept: ACCEPT_HEADER }
        );

        store.append({
          observationId,
          runId,
          timestampUtc: new Date().toISOString(),
          browser: browserName,
          browserVersion,
          repetition: rep,
          assetId: 'architecture-vieste',
          assetName: 'Vieste Coastal Town',
          publicId: PUBLIC_ID,
          category: 'architecture',
          configId,
          parameters: params,
          requestedFormat: fmt.requestedFormat,
          originalUrl: origUrl,
          transformedUrl: url,
          acceptHeaderSent: ACCEPT_HEADER,
          actualMimeType: m.contentType,
          httpStatus: m.status,
          originalPayloadBytes: null,
          optimizedPayloadBytes: m.bytes,
          bytesSaved: calculateBytesSaved(null, m.bytes),
          reductionPercentage: calculateExactReductionPercentage(null, m.bytes),
          originalWidth: 7952,
          originalHeight: 5304,
          optimizedWidth: m.w,
          optimizedHeight: m.h,
          decodeSuccess: m.decodeSuccess,
          requestDurationMs: Math.round(m.durationMs * 100) / 100,
          transferSize: null,
          encodedBodySize: null,
          decodedBodySize: null,
          cacheCondition: 'app-cache:bypassed; browser-fetch:no-store; cdn:unverified',
          error: m.error,
        });

        await page.waitForTimeout(100);
      }
    }
  }

  const all = store.getAll();
  fs.writeFileSync(
    path.join(RESULTS_DIR, `vieste-resize-${browserName}.json`),
    JSON.stringify(all, null, 2),
    'utf8'
  );
  fs.writeFileSync(
    path.join(RESULTS_DIR, `vieste-resize-${browserName}.csv`),
    observationsToCsv(all),
    'utf8'
  );
  fs.writeFileSync(
    path.join(RESULTS_DIR, `vieste-resize-metadata-${browserName}.json`),
    JSON.stringify(
      {
        runId,
        author: 'Orlando Ezequiel Salazar Cruz',
        commit: getCommit(),
        os: `${os.type()} ${os.release()} (${os.arch()})`,
        browser: browserName,
        browserVersion,
        repetitions: REPS,
        totalObservations: all.length,
        errorCount: all.filter((r) => r.error !== null).length,
      },
      null,
      2
    ),
    'utf8'
  );

  expect(all.filter((r) => r.error !== null).length).toBe(0);
});
