import { expect, test } from '@playwright/test';
import {
  type BenchmarkObservation,
  calculateBytesSaved,
  calculateExactReductionPercentage,
  calculateWeightedReductionPercentage,
  formatIecBytes,
  observationsToCsv,
  summarizeNumbers,
} from '../benchmarks/utils/stats';

test.describe('Benchmark Statistics & Export — Deterministic Unit Tests', () => {
  test('calculates exact byte savings, negative reductions, and weighted percentages', () => {
    expect(calculateBytesSaved(1000, 250)).toBe(750);
    expect(calculateBytesSaved(400, 900)).toBe(-500);
    expect(calculateBytesSaved(null, 100)).toBeNull();

    expect(calculateExactReductionPercentage(1000, 250)).toBe(75);
    expect(calculateExactReductionPercentage(400, 900)).toBe(-125);
    expect(calculateExactReductionPercentage(0, 100)).toBeNull();

    // Mean of individual percentages = (50% + 0%) / 2 = 25%,
    // Weighted reduction = ((1000 + 100) - (500 + 100)) / 1100 = 45.4545...%
    const weighted = calculateWeightedReductionPercentage([
      { originalBytes: 1000, optimizedBytes: 500 },
      { originalBytes: 100, optimizedBytes: 100 },
    ]);
    expect(weighted).toBeCloseTo(45.4545, 3);
  });

  test('computes min, max, mean, median, stdDev, IEC formatting, and CSV export', () => {
    const summary = summarizeNumbers([10, 20, 30, 40, 50]);
    expect(summary.count).toBe(5);
    expect(summary.min).toBe(10);
    expect(summary.max).toBe(50);
    expect(summary.mean).toBe(30);
    expect(summary.median).toBe(30);
    expect(summary.stdDev).toBeCloseTo(15.8114, 3);

    expect(formatIecBytes(512)).toBe('512 B');
    expect(formatIecBytes(2048)).toBe('2.0 KiB');
    expect(formatIecBytes(1_572_864)).toBe('1.50 MiB');

    const sampleRow: BenchmarkObservation = {
      runId: 'test-run',
      timestampUtc: '2026-12-10T00:00:00.000Z',
      browser: 'chrome',
      browserVersion: '159.0',
      repetition: 1,
      assetId: 'nature-sample',
      assetName: 'Botanical Bloom',
      publicId: 'sample',
      category: 'nature',
      configId: 'f_auto_q_auto',
      parameters: 'q_auto/f_auto',
      requestedFormat: 'auto',
      originalUrl: 'https://res.cloudinary.com/demo/image/upload/sample',
      transformedUrl: 'https://res.cloudinary.com/demo/image/upload/q_auto/f_auto/sample',
      acceptHeaderSent: 'image/avif,image/webp,*/*',
      actualMimeType: 'image/avif',
      httpStatus: 200,
      originalPayloadBytes: 1000,
      optimizedPayloadBytes: 250,
      bytesSaved: 750,
      reductionPercentage: 75,
      originalWidth: 864,
      originalHeight: 576,
      optimizedWidth: 864,
      optimizedHeight: 576,
      decodeSuccess: true,
      requestDurationMs: 42.5,
      transferSize: null,
      encodedBodySize: null,
      decodedBodySize: null,
      cacheCondition: 'app-cache:bypassed',
      error: null,
    };

    const csv = observationsToCsv([sampleRow]);
    expect(csv.split('\n').length).toBe(2);
    expect(csv).toContain('Botanical Bloom');
    expect(csv).toContain('"image/avif,image/webp,*/*"');
  });

  test('supports incremental checkpointing, crash recovery, and duplicate prevention', async () => {
    const fs = await import('node:fs');
    const os = await import('node:os');
    const path = await import('node:path');
    const { IncrementalCheckpointStore, buildObservationId } = await import(
      '../benchmarks/utils/checkpoint'
    );

    const tmpFile = path.join(os.tmpdir(), `cil-checkpoint-${Date.now()}.jsonl`);
    try {
      const obsId1 = buildObservationId('chrome', 1, 'sample', 'f_auto_q_auto');
      const obsId2 = buildObservationId('chrome', 1, 'sample', 'f_webp_q_auto');

      const baseRecord = {
        runId: 'resume-test',
        timestampUtc: '2026-12-10T00:00:00.000Z',
        browser: 'chrome',
        browserVersion: '159.0',
        repetition: 1,
        assetId: 'nature-sample',
        assetName: 'Botanical Bloom',
        publicId: 'sample',
        category: 'nature',
        configId: 'f_auto_q_auto',
        parameters: 'q_auto/f_auto',
        requestedFormat: 'auto',
        originalUrl: 'https://res.cloudinary.com/demo/image/upload/sample',
        transformedUrl: 'https://res.cloudinary.com/demo/image/upload/q_auto/f_auto/sample',
        acceptHeaderSent: 'image/avif,image/webp,*/*',
        actualMimeType: 'image/avif',
        httpStatus: 200,
        originalPayloadBytes: 1000,
        optimizedPayloadBytes: 250,
        bytesSaved: 750,
        reductionPercentage: 75,
        originalWidth: 864,
        originalHeight: 576,
        optimizedWidth: 864,
        optimizedHeight: 576,
        decodeSuccess: true,
        requestDurationMs: 42.5,
        transferSize: null,
        encodedBodySize: null,
        decodedBodySize: null,
        cacheCondition: 'app-cache:bypassed',
        error: null,
      };

      const store1 = new IncrementalCheckpointStore(tmpFile);
      expect(store1.append({ ...baseRecord, observationId: obsId1 })).toBe(true);
      // Duplicate valid observation must be skipped
      expect(store1.append({ ...baseRecord, observationId: obsId1 })).toBe(false);

      // Simulate crash leaving a truncated trailing line
      fs.appendFileSync(tmpFile, '{"broken-json', 'utf8');

      // Resume in a new store instance
      const store2 = new IncrementalCheckpointStore(tmpFile);
      expect(store2.hasCompletedValid(obsId1)).toBe(true);
      expect(store2.hasCompletedValid(obsId2)).toBe(false);
      expect(store2.append({ ...baseRecord, configId: 'f_webp_q_auto', observationId: obsId2 })).toBe(
        true
      );
      expect(store2.getAll().length).toBe(2);
    } finally {
      if (fs.existsSync(tmpFile)) {
        fs.unlinkSync(tmpFile);
      }
    }
  });
});
