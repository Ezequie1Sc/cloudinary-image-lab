export type ImageErrorKind =
  | 'not-found'
  | 'forbidden'
  | 'rate-limited'
  | 'server-error'
  | 'network'
  | 'decode'
  | 'validation'
  | 'http';

export interface MeasureOptions {
  readonly signal?: AbortSignal;
  readonly acceptHeader?: string;
  readonly bypassCache?: boolean;
}

export interface MeasuredImageResource {
  readonly url: string;
  readonly objectUrl: string | null;
  readonly bytes: number | null;
  readonly contentType: string | null;
  readonly formatLabel: string | null;
  readonly width: number | null;
  readonly height: number | null;
  readonly acceptHeader?: string;
}

export interface OptimizationResult {
  readonly original: MeasuredImageResource;
  readonly optimized: MeasuredImageResource;
  readonly bytesSaved: number | null;
  readonly reductionPercentage: number | null;
  readonly isHeavier: boolean;
  readonly includesResizing: boolean;
}

export type LabLoadStatus = 'idle' | 'loading' | 'ready' | 'error';
