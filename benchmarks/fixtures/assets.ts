/**
 * Verified public assets hosted on Cloudinary's official `demo` cloud.
 * Mirrors `src/app/core/constants/demo-images.constant.ts` for reproducible benchmarks.
 *
 * Author & Maintainer: Orlando Ezequiel Salazar Cruz (Ezequie1Sc)
 */

export interface BenchmarkAsset {
  readonly id: string;
  readonly name: string;
  readonly publicId: string;
  readonly category: 'nature' | 'architecture' | 'portrait' | 'products' | 'urban';
}

export type BenchmarkConfigId = 'original' | 'f_auto_q_auto' | 'f_webp_q_auto' | 'f_avif_q_auto';

export interface BenchmarkTransformation {
  readonly id: BenchmarkConfigId;
  readonly label: string;
  readonly requestedFormat: 'original' | 'auto' | 'webp' | 'avif';
  readonly parameters: string;
}

export const CLOUDINARY_DEMO_BASE = 'https://res.cloudinary.com/demo/image/upload';

export const BENCHMARK_ASSETS: readonly BenchmarkAsset[] = [
  { id: 'nature-sample', name: 'Botanical Bloom', publicId: 'sample', category: 'nature' },
  { id: 'nature-mountain', name: 'Mountain Landscape', publicId: 'cld-sample-2', category: 'nature' },
  { id: 'architecture-vieste', name: 'Vieste Coastal Town', publicId: 'vieste_italy', category: 'architecture' },
  { id: 'architecture-lounge', name: 'Architectural Lounge', publicId: 'docs/dup/lounge_q80jpg', category: 'architecture' },
  { id: 'portrait-profile', name: 'Editorial Portrait', publicId: 'docs/profile-pic', category: 'portrait' },
  { id: 'products-camera', name: 'Studio Camera', publicId: 'docs/camera-640', category: 'products' },
  { id: 'urban-scene', name: 'Urban Street Lifestyle', publicId: 'cld-sample', category: 'urban' },
];

export const BENCHMARK_TRANSFORMATIONS: readonly BenchmarkTransformation[] = [
  { id: 'original', label: 'Original', requestedFormat: 'original', parameters: 'none' },
  { id: 'f_auto_q_auto', label: 'f_auto,q_auto', requestedFormat: 'auto', parameters: 'q_auto/f_auto' },
  { id: 'f_webp_q_auto', label: 'f_webp,q_auto', requestedFormat: 'webp', parameters: 'q_auto/f_webp' },
  { id: 'f_avif_q_auto', label: 'f_avif,q_auto', requestedFormat: 'avif', parameters: 'q_auto/f_avif' },
];

export function buildBenchmarkUrl(publicId: string, transformation: BenchmarkTransformation): string {
  if (transformation.id === 'original') {
    return `${CLOUDINARY_DEMO_BASE}/${publicId}`;
  }
  return `${CLOUDINARY_DEMO_BASE}/${transformation.parameters}/${publicId}`;
}
