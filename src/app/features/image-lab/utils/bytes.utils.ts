const KIB = 1024;
const MIB = KIB * 1024;

export function formatBytes(bytes: number | null, locale = 'en-US'): string | null {
  if (bytes === null || !Number.isFinite(bytes) || bytes < 0) {
    return null;
  }

  if (bytes < KIB) {
    return `${new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(bytes)} B`;
  }

  if (bytes < MIB) {
    const value = bytes / KIB;
    return `${new Intl.NumberFormat(locale, {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    }).format(value)} KiB`;
  }

  const value = bytes / MIB;
  return `${new Intl.NumberFormat(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)} MiB`;
}

export function formatSignedBytes(bytes: number | null, locale = 'en-US'): string | null {
  if (bytes === null || !Number.isFinite(bytes)) {
    return null;
  }

  const formattedAbs = formatBytes(Math.abs(bytes), locale);
  if (!formattedAbs) {
    return null;
  }

  if (bytes > 0) {
    return `-${formattedAbs}`;
  }
  if (bytes < 0) {
    return `+${formattedAbs}`;
  }
  return formattedAbs;
}
