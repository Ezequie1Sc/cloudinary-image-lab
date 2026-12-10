import { Injectable } from '@angular/core';
import type {
  ImageErrorKind,
  MeasureOptions,
  MeasuredImageResource,
  OptimizationResult,
} from '../models/optimization-result.model';
import {
  calculateReductionPercentage,
  normalizeContentTypeToFormat,
} from '../utils/optimization.utils';

interface CachedMeasurement {
  readonly url: string;
  readonly acceptHeader: string;
  readonly blob: Blob;
  readonly bytes: number;
  readonly contentType: string | null;
  readonly formatLabel: string | null;
  readonly width: number | null;
  readonly height: number | null;
}

export interface CacheBudgetOptions {
  readonly maxEntries?: number;
  readonly maxBytes?: number;
}

export interface CacheStats {
  readonly entries: number;
  readonly totalBytes: number;
  readonly maxEntries: number;
  readonly maxBytes: number;
}

export class ImageMeasurementError extends Error {
  constructor(
    public readonly kind: ImageErrorKind,
    message: string,
    public readonly status?: number
  ) {
    super(message);
    this.name = 'ImageMeasurementError';
  }

  get i18nKey(): string {
    switch (this.kind) {
      case 'not-found':
        return 'errors.notFound';
      case 'forbidden':
        return 'errors.forbidden';
      case 'rate-limited':
        return 'errors.rateLimited';
      case 'server-error':
        return 'errors.serverError';
      case 'decode':
        return 'errors.decodeError';
      case 'validation':
        return 'errors.invalidPublicId';
      case 'http':
        return 'errors.httpError';
      case 'network':
      default:
        return 'errors.networkError';
    }
  }
}

export const DEFAULT_MAX_CACHE_ENTRIES = 40;
export const DEFAULT_MAX_CACHE_BYTES = 32 * 1024 * 1024; // 32 MiB

const FALLBACK_ACCEPT_HEADER = 'image/apng,image/*,*/*;q=0.8';

// Minimal valid 1x1 lossless WebP (RIFF/VP8L) and 1x1 AVIF payloads for decode capability probing.
const WEBP_PROBE_BASE64 = 'UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=';
const AVIF_PROBE_BASE64 =
  'AAAAIGZ0eXBhdmlmAAAAAGF2aWZtaWYxbWlhZk1BMUIAAADybWV0YQAAAAAAAAAoaGRscgAAAAAAAAAAcGljdAAAAAAAAAAAAAAAAGxpYmF2aWYAAAAADnBpdG0AAAAAAAEAAAAeaWxvYwAAAABEAAABAAEAAAABAAABGgAAAB0AAAAoaWluZgAAAAAAAQAAABppbmZlAgAAAAABAABhdjAxQ29sb3IAAAAAamlwcnAAAABLaXBjbwAAABRpc3BlAAAAAAAAAAEAAAABAAAAEHBpeGkAAAAAAwgICAAAAAxhdjFDgQ0MAAAAABNjb2xybmNseAABAA0ABoAAAAAXaXBtYQAAAAAAAAABAAEEAQKDBAAAACVtZGF0EgAKCBgANogQEAwgMg8f8D///8WfhwB8+ErK42A=';

@Injectable({ providedIn: 'root' })
export class ImageMetricsService {
  private readonly cache = new Map<string, CachedMeasurement>();
  private cachedBytes = 0;
  private maxCacheEntries = DEFAULT_MAX_CACHE_ENTRIES;
  private maxCacheBytes = DEFAULT_MAX_CACHE_BYTES;
  private acceptHeaderPromise: Promise<string> | null = null;

  configureCache(options: CacheBudgetOptions): void {
    if (options.maxEntries !== undefined && options.maxEntries > 0) {
      this.maxCacheEntries = Math.floor(options.maxEntries);
    }
    if (options.maxBytes !== undefined && options.maxBytes > 0) {
      this.maxCacheBytes = Math.floor(options.maxBytes);
    }
    this.evictUntilWithinBudget(0);
  }

  getCacheStats(): CacheStats {
    return {
      entries: this.cache.size,
      totalBytes: this.cachedBytes,
      maxEntries: this.maxCacheEntries,
      maxBytes: this.maxCacheBytes,
    };
  }

  async measureComparison(
    originalUrl: string,
    optimizedUrl: string,
    signalOrOptions?: AbortSignal | MeasureOptions
  ): Promise<OptimizationResult> {
    const options: MeasureOptions =
      signalOrOptions instanceof AbortSignal
        ? { signal: signalOrOptions }
        : (signalOrOptions ?? {});

    const acceptHeader = options.acceptHeader ?? (await this.resolveAcceptHeader());

    const [originalOutcome, optimizedOutcome] = await Promise.allSettled([
      this.measureResource(originalUrl, acceptHeader, options),
      this.measureResource(optimizedUrl, acceptHeader, options),
    ]);

    if (originalOutcome.status === 'rejected' || optimizedOutcome.status === 'rejected') {
      if (originalOutcome.status === 'fulfilled') {
        this.revokeObjectUrl(originalOutcome.value.objectUrl);
      }
      if (optimizedOutcome.status === 'fulfilled') {
        this.revokeObjectUrl(optimizedOutcome.value.objectUrl);
      }

      const reason =
        originalOutcome.status === 'rejected'
          ? originalOutcome.reason
          : (optimizedOutcome as PromiseRejectedResult).reason;
      throw reason;
    }

    const original = originalOutcome.value;
    const optimized = optimizedOutcome.value;

    if (options.signal?.aborted) {
      this.revokeObjectUrl(original.objectUrl);
      this.revokeObjectUrl(optimized.objectUrl);
      throw new DOMException('The operation was aborted.', 'AbortError');
    }

    const bytesSaved =
      original.bytes !== null && optimized.bytes !== null
        ? original.bytes - optimized.bytes
        : null;
    const reductionPercentage = calculateReductionPercentage(original.bytes, optimized.bytes);
    const isHeavier = bytesSaved !== null && bytesSaved < 0;
    const includesResizing =
      original.width !== null &&
      optimized.width !== null &&
      (optimized.width !== original.width || optimized.height !== original.height);

    return {
      original,
      optimized,
      bytesSaved,
      reductionPercentage,
      isHeavier,
      includesResizing,
    };
  }

  revokeResultObjectUrls(result: OptimizationResult | null): void {
    if (!result) {
      return;
    }
    this.revokeObjectUrl(result.original.objectUrl);
    this.revokeObjectUrl(result.optimized.objectUrl);
  }

  clearCache(): void {
    this.cache.clear();
    this.cachedBytes = 0;
  }

  resolveAcceptHeader(): Promise<string> {
    if (!this.acceptHeaderPromise) {
      this.acceptHeaderPromise = this.detectSupportedAcceptHeader();
    }
    return this.acceptHeaderPromise;
  }

  private async detectSupportedAcceptHeader(): Promise<string> {
    const [supportsAvif, supportsWebp] = await Promise.all([
      this.canDecodeImage(AVIF_PROBE_BASE64, 'image/avif'),
      this.canDecodeImage(WEBP_PROBE_BASE64, 'image/webp'),
    ]);

    const supported: string[] = [];
    if (supportsAvif) {
      supported.push('image/avif');
    }
    if (supportsWebp) {
      supported.push('image/webp');
    }

    return supported.length > 0
      ? `${supported.join(',')},${FALLBACK_ACCEPT_HEADER}`
      : FALLBACK_ACCEPT_HEADER;
  }

  private async canDecodeImage(base64Payload: string, mimeType: string): Promise<boolean> {
    if (typeof createImageBitmap !== 'function' || typeof atob !== 'function') {
      return false;
    }

    try {
      const binary = atob(base64Payload);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      const bitmap = await createImageBitmap(new Blob([bytes], { type: mimeType }));
      const ok = bitmap.width > 0 && bitmap.height > 0;
      bitmap.close();
      return ok;
    } catch {
      return false;
    }
  }

  private async measureResource(
    url: string,
    acceptHeader: string,
    options: MeasureOptions
  ): Promise<MeasuredImageResource> {
    const cacheKey = `${url}::${acceptHeader}`;

    if (!options.bypassCache) {
      const cached = this.getFromCache(cacheKey);
      if (cached) {
        return {
          url: cached.url,
          objectUrl: this.safeCreateObjectUrl(cached.blob),
          bytes: cached.bytes,
          contentType: cached.contentType,
          formatLabel: cached.formatLabel,
          width: cached.width,
          height: cached.height,
          acceptHeader: cached.acceptHeader,
        };
      }
    }

    let response: Response;
    try {
      response = await fetch(url, {
        method: 'GET',
        mode: 'cors',
        headers: {
          Accept: acceptHeader,
        },
        signal: options.signal,
      });
    } catch (error: unknown) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        throw error;
      }
      throw new ImageMeasurementError(
        'network',
        `Network failure while fetching ${url}`
      );
    }

    if (!response.ok) {
      throw this.classifyHttpError(response.status, url);
    }

    const blob = await response.blob();
    if (options.signal?.aborted) {
      throw new DOMException('The operation was aborted.', 'AbortError');
    }

    const contentType = response.headers.get('content-type') || blob.type || null;
    const formatLabel = normalizeContentTypeToFormat(contentType);
    const objectUrl = this.safeCreateObjectUrl(blob);

    const dimensions = await this.readBlobDimensions(blob, objectUrl);

    if (options.signal?.aborted) {
      this.revokeObjectUrl(objectUrl);
      throw new DOMException('The operation was aborted.', 'AbortError');
    }

    if (!options.bypassCache) {
      const entry: CachedMeasurement = {
        url,
        acceptHeader,
        blob,
        bytes: blob.size,
        contentType,
        formatLabel,
        width: dimensions.width,
        height: dimensions.height,
      };
      this.storeInCache(cacheKey, entry);
    }

    return {
      url,
      objectUrl,
      bytes: blob.size,
      contentType,
      formatLabel,
      width: dimensions.width,
      height: dimensions.height,
      acceptHeader,
    };
  }

  private classifyHttpError(status: number, url: string): ImageMeasurementError {
    if (status === 404) {
      return new ImageMeasurementError('not-found', `HTTP 404 while fetching ${url}`, status);
    }
    if (status === 403) {
      return new ImageMeasurementError('forbidden', `HTTP 403 while fetching ${url}`, status);
    }
    if (status === 429) {
      return new ImageMeasurementError('rate-limited', `HTTP 429 while fetching ${url}`, status);
    }
    if (status >= 500 && status <= 599) {
      return new ImageMeasurementError('server-error', `HTTP ${status} while fetching ${url}`, status);
    }
    return new ImageMeasurementError('http', `HTTP ${status} while fetching ${url}`, status);
  }

  private getFromCache(key: string): CachedMeasurement | undefined {
    const entry = this.cache.get(key);
    if (!entry) {
      return undefined;
    }
    // Promote to most-recently-used (LRU order).
    this.cache.delete(key);
    this.cache.set(key, entry);
    return entry;
  }

  private storeInCache(key: string, value: CachedMeasurement): void {
    if (value.bytes > this.maxCacheBytes) {
      return;
    }

    const existing = this.cache.get(key);
    if (existing) {
      this.cachedBytes -= existing.bytes;
      this.cache.delete(key);
    }

    this.evictUntilWithinBudget(value.bytes);

    this.cache.set(key, value);
    this.cachedBytes += value.bytes;
  }

  private evictUntilWithinBudget(incomingBytes: number): void {
    while (
      this.cache.size > 0 &&
      (this.cache.size >= this.maxCacheEntries ||
        this.cachedBytes + incomingBytes > this.maxCacheBytes)
    ) {
      const oldestKey = this.cache.keys().next().value;
      if (!oldestKey) {
        break;
      }
      const oldest = this.cache.get(oldestKey);
      this.cache.delete(oldestKey);
      if (oldest) {
        this.cachedBytes = Math.max(0, this.cachedBytes - oldest.bytes);
      }
    }
  }

  private safeCreateObjectUrl(blob: Blob): string | null {
    if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
      return null;
    }
    return URL.createObjectURL(blob);
  }

  private revokeObjectUrl(objectUrl: string | null): void {
    if (objectUrl && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
      URL.revokeObjectURL(objectUrl);
    }
  }

  private async readBlobDimensions(
    blob: Blob,
    objectUrl: string | null
  ): Promise<{ width: number | null; height: number | null }> {
    if (typeof createImageBitmap === 'function') {
      try {
        const bitmap = await createImageBitmap(blob);
        const dimensions = { width: bitmap.width, height: bitmap.height };
        bitmap.close();
        return dimensions;
      } catch {
        // Fallback to HTMLImageElement below.
      }
    }

    if (!objectUrl || typeof Image === 'undefined') {
      return { width: null, height: null };
    }

    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
      img.onerror = () => resolve({ width: null, height: null });
      img.src = objectUrl;
    });
  }
}
