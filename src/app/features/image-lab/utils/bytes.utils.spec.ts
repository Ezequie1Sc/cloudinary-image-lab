import { describe, expect, it } from 'vitest';
import { formatBytes, formatSignedBytes } from './bytes.utils';

describe('bytes.utils', () => {
  it('formats bytes, kibibytes, and mebibytes using binary IEC units', () => {
    expect(formatBytes(0, 'en-US')).toBe('0 B');
    expect(formatBytes(512, 'en-US')).toBe('512 B');
    expect(formatBytes(1024, 'en-US')).toBe('1.0 KiB');
    expect(formatBytes(2048, 'en-US')).toBe('2.0 KiB');
    expect(formatBytes(1_572_864, 'en-US')).toBe('1.50 MiB');
  });

  it('returns null for invalid, negative, or non-finite inputs', () => {
    expect(formatBytes(null)).toBeNull();
    expect(formatBytes(-10)).toBeNull();
    expect(formatBytes(Number.NaN)).toBeNull();
    expect(formatBytes(Number.POSITIVE_INFINITY)).toBeNull();
    expect(formatBytes(Number.NEGATIVE_INFINITY)).toBeNull();
  });

  it('formats signed byte differences clearly including heavier outputs', () => {
    expect(formatSignedBytes(1024, 'en-US')).toBe('-1.0 KiB');
    expect(formatSignedBytes(-1024, 'en-US')).toBe('+1.0 KiB');
    expect(formatSignedBytes(0, 'en-US')).toBe('0 B');
    expect(formatSignedBytes(null)).toBeNull();
    expect(formatSignedBytes(Number.POSITIVE_INFINITY)).toBeNull();
  });

  it('supports locale-aware number formatting', () => {
    expect(formatBytes(1_572_864, 'es-MX')).toBe('1.50 MiB');
    expect(formatBytes(1_572_864, 'de-DE')).toBe('1,50 MiB');
  });
});
