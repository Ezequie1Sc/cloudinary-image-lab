import { afterEach, describe, expect, it, vi } from 'vitest';
import { ImageMeasurementError, ImageMetricsService } from './image-metrics.service';

function createImageResponse(size: number, contentType: string, status = 200): Response {
  return new Response(new Uint8Array(size), {
    status,
    headers: {
      'content-type': contentType,
    },
  });
}

describe('ImageMetricsService', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('measures real Blob sizes, sends explicit Accept header, and detects positive reduction', async () => {
    const service = new ImageMetricsService();

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);

      return url.includes('f_auto')
        ? createImageResponse(250, 'image/webp')
        : createImageResponse(1000, 'image/jpeg');
    });

    const result = await service.measureComparison(
      'https://res.cloudinary.com/demo/image/upload/sample',
      'https://res.cloudinary.com/demo/image/upload/q_auto/f_auto/sample'
    );

    expect(fetchSpy).toHaveBeenCalledTimes(2);
    const firstInit = fetchSpy.mock.calls[0]?.[1] as RequestInit | undefined;
    expect((firstInit?.headers as Record<string, string>)?.['Accept']).toContain('image/');
    expect(result.original.bytes).toBe(1000);
    expect(result.optimized.bytes).toBe(250);
    expect(result.bytesSaved).toBe(750);
    expect(result.reductionPercentage).toBe(75);
    expect(result.isHeavier).toBe(false);
    expect(result.optimized.formatLabel).toBe('WebP');

    service.revokeResultObjectUrls(result);
  });

  it('flags heavier optimized files accurately', async () => {
    const service = new ImageMetricsService();

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      return String(input).includes('f_png')
        ? createImageResponse(900, 'image/png')
        : createImageResponse(400, 'image/jpeg');
    });

    const result = await service.measureComparison(
      'https://res.cloudinary.com/demo/image/upload/sample',
      'https://res.cloudinary.com/demo/image/upload/f_png/sample'
    );

    expect(result.isHeavier).toBe(true);
    expect(result.reductionPercentage).toBe(-125);

    service.revokeResultObjectUrls(result);
  });

  it('propagates AbortError when cancelled', async () => {
    const service = new ImageMetricsService();
    const controller = new AbortController();

    controller.abort();

    vi.spyOn(globalThis, 'fetch').mockRejectedValue(
      new DOMException('The operation was aborted.', 'AbortError')
    );

    await expect(
      service.measureComparison('https://a.test/1', 'https://a.test/2', controller.signal)
    ).rejects.toThrow();
  });

  it('revokes already-created ObjectURL when one request fails in partial failure', async () => {
    const service = new ImageMetricsService();
    const createdUrls: string[] = [];
    const revokedUrls: string[] = [];

    const originalCreate = URL.createObjectURL;
    const originalRevoke = URL.revokeObjectURL;
    const originalBitmap = globalThis.createImageBitmap;

    URL.createObjectURL = vi.fn(() => {
      const id = `blob:mock-${createdUrls.length + 1}`;
      createdUrls.push(id);
      return id;
    });
    URL.revokeObjectURL = vi.fn((url: string) => {
      revokedUrls.push(url);
    });
    globalThis.createImageBitmap = vi.fn(async () => ({
      width: 800,
      height: 600,
      close: vi.fn(),
    })) as unknown as typeof createImageBitmap;

    try {
      vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
        if (String(input).includes('missing')) {
          return createImageResponse(0, 'text/plain', 404);
        }
        return createImageResponse(500, 'image/jpeg', 200);
      });

      await expect(
        service.measureComparison('https://a.test/ok', 'https://a.test/missing')
      ).rejects.toMatchObject({
        kind: 'not-found',
        i18nKey: 'errors.notFound',
      });

      expect(createdUrls.length).toBe(1);
      expect(revokedUrls).toEqual(createdUrls);
    } finally {
      URL.createObjectURL = originalCreate;
      URL.revokeObjectURL = originalRevoke;
      globalThis.createImageBitmap = originalBitmap;
    }
  });

  it('enforces LRU byte-bounded cache eviction and supports bypassCache', async () => {
    const service = new ImageMetricsService();
    service.configureCache({ maxEntries: 10, maxBytes: 1500 });

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('huge')) {
        return createImageResponse(2000, 'image/jpeg');
      }
      return createImageResponse(600, 'image/webp');
    });

    const r1 = await service.measureComparison('https://a.test/1', 'https://a.test/2');
    expect(service.getCacheStats().entries).toBe(2);
    expect(service.getCacheStats().totalBytes).toBe(1200);
    service.revokeResultObjectUrls(r1);

    // Accessing /1 promotes it in LRU; adding /3 (600B) should evict /2 to stay <= 1500B.
    const r2 = await service.measureComparison('https://a.test/1', 'https://a.test/3');
    expect(service.getCacheStats().totalBytes).toBeLessThanOrEqual(1500);
    expect(service.getCacheStats().entries).toBe(2);
    service.revokeResultObjectUrls(r2);

    // Oversized resource (2000B > 1500B) is not cached.
    const r3 = await service.measureComparison('https://a.test/1', 'https://a.test/huge');
    expect(service.getCacheStats().totalBytes).toBeLessThanOrEqual(1500);
    service.revokeResultObjectUrls(r3);

    // bypassCache forces a fresh fetch even for cached URLs.
    const callsBefore = fetchSpy.mock.calls.length;
    const r4 = await service.measureComparison('https://a.test/1', 'https://a.test/3', {
      bypassCache: true,
    });
    expect(fetchSpy.mock.calls.length).toBe(callsBefore + 2);
    service.revokeResultObjectUrls(r4);
  });

  it('classifies HTTP 403, 429, 500, and network failures accurately', async () => {
    const service = new ImageMetricsService();

    for (const [status, expectedKind, expectedKey] of [
      [403, 'forbidden', 'errors.forbidden'],
      [429, 'rate-limited', 'errors.rateLimited'],
      [503, 'server-error', 'errors.serverError'],
    ] as const) {
      vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(createImageResponse(0, 'text/plain', status));
      vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(createImageResponse(100, 'image/jpeg', 200));

      await expect(
        service.measureComparison(`https://a.test/${status}`, 'https://a.test/ok', {
          bypassCache: true,
        })
      ).rejects.toSatisfy(
        (err: unknown) =>
          err instanceof ImageMeasurementError &&
          err.kind === expectedKind &&
          err.i18nKey === expectedKey
      );
    }

    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'));
    await expect(
      service.measureComparison('https://a.test/net1', 'https://a.test/net2', { bypassCache: true })
    ).rejects.toSatisfy(
      (err: unknown) =>
        err instanceof ImageMeasurementError &&
        err.kind === 'network' &&
        err.i18nKey === 'errors.networkError'
    );
  });
});
