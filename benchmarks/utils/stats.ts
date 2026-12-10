/**
 * Statistical analysis, IEC formatting, and CSV/JSON serialization for V1.3 benchmarks.
 *
 * Author & Maintainer: Orlando Ezequiel Salazar Cruz (Ezequie1Sc)
 */

export interface NumericSummary {
  readonly count: number;
  readonly min: number | null;
  readonly max: number | null;
  readonly mean: number | null;
  readonly median: number | null;
  readonly stdDev: number | null;
}

export interface BenchmarkObservation {
  readonly runId: string;
  readonly timestampUtc: string;
  readonly browser: string;
  readonly browserVersion: string;
  readonly repetition: number;
  readonly assetId: string;
  readonly assetName: string;
  readonly publicId: string;
  readonly category: string;
  readonly configId: string;
  readonly parameters: string;
  readonly requestedFormat: string;
  readonly originalUrl: string;
  readonly transformedUrl: string;
  readonly acceptHeaderSent: string;
  readonly actualMimeType: string | null;
  readonly httpStatus: number | null;
  readonly originalPayloadBytes: number | null;
  readonly optimizedPayloadBytes: number | null;
  readonly bytesSaved: number | null;
  readonly reductionPercentage: number | null;
  readonly originalWidth: number | null;
  readonly originalHeight: number | null;
  readonly optimizedWidth: number | null;
  readonly optimizedHeight: number | null;
  readonly decodeSuccess: boolean;
  readonly requestDurationMs: number | null;
  readonly transferSize: number | null;
  readonly encodedBodySize: number | null;
  readonly decodedBodySize: number | null;
  readonly cacheCondition: string;
  readonly error: string | null;
}

export function calculateBytesSaved(
  originalBytes: number | null,
  optimizedBytes: number | null
): number | null {
  if (
    originalBytes === null ||
    optimizedBytes === null ||
    !Number.isFinite(originalBytes) ||
    !Number.isFinite(optimizedBytes) ||
    originalBytes < 0 ||
    optimizedBytes < 0
  ) {
    return null;
  }
  return originalBytes - optimizedBytes;
}

export function calculateExactReductionPercentage(
  originalBytes: number | null,
  optimizedBytes: number | null
): number | null {
  if (
    originalBytes === null ||
    optimizedBytes === null ||
    !Number.isFinite(originalBytes) ||
    !Number.isFinite(optimizedBytes) ||
    originalBytes <= 0 ||
    optimizedBytes < 0
  ) {
    return null;
  }
  return ((originalBytes - optimizedBytes) / originalBytes) * 100;
}

export function calculateWeightedReductionPercentage(
  pairs: readonly { readonly originalBytes: number; readonly optimizedBytes: number }[]
): number | null {
  let totalOriginal = 0;
  let totalOptimized = 0;

  for (const pair of pairs) {
    if (
      Number.isFinite(pair.originalBytes) &&
      Number.isFinite(pair.optimizedBytes) &&
      pair.originalBytes > 0 &&
      pair.optimizedBytes >= 0
    ) {
      totalOriginal += pair.originalBytes;
      totalOptimized += pair.optimizedBytes;
    }
  }

  if (totalOriginal <= 0) {
    return null;
  }

  return ((totalOriginal - totalOptimized) / totalOriginal) * 100;
}

export function summarizeNumbers(values: readonly number[]): NumericSummary {
  const valid = values.filter((v) => Number.isFinite(v)).sort((a, b) => a - b);
  const count = valid.length;
  if (count === 0) {
    return { count: 0, min: null, max: null, mean: null, median: null, stdDev: null };
  }

  const min = valid[0];
  const max = valid[count - 1];
  const sum = valid.reduce((acc, v) => acc + v, 0);
  const mean = sum / count;
  const mid = Math.floor(count / 2);
  const median = count % 2 === 0 ? (valid[mid - 1] + valid[mid]) / 2 : valid[mid];

  const variance =
    count > 1 ? valid.reduce((acc, v) => acc + (v - mean) ** 2, 0) / (count - 1) : 0;
  const stdDev = Math.sqrt(variance);

  return { count, min, max, mean, median, stdDev };
}

export function formatIecBytes(bytes: number | null): string {
  if (bytes === null || !Number.isFinite(bytes)) {
    return 'N/A';
  }
  const abs = Math.abs(bytes);
  const sign = bytes < 0 ? '-' : '';
  if (abs < 1024) {
    return `${sign}${Math.round(abs)} B`;
  }
  if (abs < 1024 * 1024) {
    return `${sign}${(abs / 1024).toFixed(1)} KiB`;
  }
  return `${sign}${(abs / (1024 * 1024)).toFixed(2)} MiB`;
}

export function observationsToCsv(observations: readonly BenchmarkObservation[]): string {
  const headers: (keyof BenchmarkObservation)[] = [
    'runId',
    'timestampUtc',
    'browser',
    'browserVersion',
    'repetition',
    'assetId',
    'assetName',
    'publicId',
    'category',
    'configId',
    'parameters',
    'requestedFormat',
    'originalUrl',
    'transformedUrl',
    'acceptHeaderSent',
    'actualMimeType',
    'httpStatus',
    'originalPayloadBytes',
    'optimizedPayloadBytes',
    'bytesSaved',
    'reductionPercentage',
    'originalWidth',
    'originalHeight',
    'optimizedWidth',
    'optimizedHeight',
    'decodeSuccess',
    'requestDurationMs',
    'transferSize',
    'encodedBodySize',
    'decodedBodySize',
    'cacheCondition',
    'error',
  ];

  const escapeCsv = (value: unknown): string => {
    if (value === null || value === undefined) {
      return '';
    }
    const str = String(value);
    return /[",\n\r]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
  };

  const lines = [headers.join(',')];
  for (const row of observations) {
    lines.push(headers.map((key) => escapeCsv(row[key])).join(','));
  }
  return lines.join('\n');
}
