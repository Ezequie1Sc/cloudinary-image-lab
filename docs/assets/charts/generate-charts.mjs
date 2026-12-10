/**
 * Reproducible SVG chart generator for Cloudinary Image Lab (V1.5).
 * Reads verified JSON datasets directly from `benchmarks/results/` and
 * `performance/lighthouse/` with zero external dependencies.
 *
 * Author & Maintainer: Orlando Ezequiel Salazar Cruz (Ezequie1Sc)
 */

import fs from 'node:fs';
import path from 'node:path';

const OUT_DIR = path.resolve(process.cwd(), 'docs', 'assets', 'charts');
fs.mkdirSync(OUT_DIR, { recursive: true });

function writeSvg(filename, width, height, title, desc, body) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="title desc">
  <title id="title">${title}</title>
  <desc id="desc">${desc}</desc>
  <style>
    .bg { fill: #0a0a0a; }
    .card { fill: #111111; stroke: #262626; stroke-width: 1; }
    .title { fill: #fafafa; font: 600 16px system-ui, -apple-system, sans-serif; }
    .sub { fill: #91919b; font: 400 11px ui-monospace, monospace; }
    .label { fill: #d4d4d8; font: 500 12px system-ui, -apple-system, sans-serif; }
    .val { fill: #fafafa; font: 600 11px ui-monospace, monospace; }
    .grid { stroke: #262626; stroke-width: 1; stroke-dasharray: 3 3; }
  </style>
  <rect class="bg" width="${width}" height="${height}" rx="12" />
  ${body}
</svg>\n`;
  fs.writeFileSync(path.join(OUT_DIR, filename), svg, 'utf8');
}

// 1. Reduction by asset (6 standard assets, Chrome full dataset)
const chromeObs = JSON.parse(
  fs.readFileSync(path.resolve('benchmarks/results/observations-full-chrome.json'), 'utf8')
);
const assets = [
  'sample',
  'cld-sample-2',
  'docs/dup/lounge_q80jpg',
  'docs/profile-pic',
  'docs/camera-640',
  'cld-sample',
];

let assetBars = `<text x="28" y="34" class="title">Payload Reduction by Asset — WebP vs. AVIF vs. f_auto (%)</text>
  <text x="28" y="52" class="sub">Dataset: observations-full-chrome.json (6 assets with valid baseline, 5 reps each, Blob.size)</text>
  <rect x="28" y="64" width="10" height="10" fill="#71717a" rx="2"/><text x="44" y="73" class="sub">f_webp,q_auto</text>
  <rect x="150" y="64" width="10" height="10" fill="#a1a1aa" rx="2"/><text x="166" y="73" class="sub">f_avif,q_auto</text>
  <rect x="272" y="64" width="10" height="10" fill="#22c55e" rx="2"/><text x="288" y="73" class="sub">f_auto,q_auto</text>`;

assets.forEach((pubId, idx) => {
  const y = 96 + idx * 48;
  const getRed = (cfg) => {
    const row = chromeObs.find((r) => r.publicId === pubId && r.configId === cfg && !r.error);
    return row?.reductionPercentage ?? 0;
  };
  const webp = getRed('f_webp_q_auto');
  const avif = getRed('f_avif_q_auto');
  const auto = getRed('f_auto_q_auto');
  const scale = 4.6;
  assetBars += `
  <text x="28" y="${y + 18}" class="label">${pubId}</text>
  <rect x="210" y="${y}" width="${(webp * scale).toFixed(1)}" height="10" fill="#71717a" rx="2"/>
  <text x="${(216 + webp * scale).toFixed(1)}" y="${y + 9}" class="val">${webp.toFixed(1)}%</text>
  <rect x="210" y="${y + 13}" width="${(avif * scale).toFixed(1)}" height="10" fill="#a1a1aa" rx="2"/>
  <text x="${(216 + avif * scale).toFixed(1)}" y="${y + 22}" class="val">${avif.toFixed(1)}%</text>
  <rect x="210" y="${y + 26}" width="${(auto * scale).toFixed(1)}" height="10" fill="#22c55e" rx="2"/>
  <text x="${(216 + auto * scale).toFixed(1)}" y="${y + 35}" class="val">${auto.toFixed(1)}%</text>`;
});
writeSvg(
  'payload-reduction-by-asset.svg',
  720,
  400,
  'Payload Reduction by Asset',
  'Verified percentage payload reduction for WebP, AVIF, and f_auto across 6 Cloudinary demo assets.',
  assetBars
);

// 2. vieste_italy resizing chart (1920, 1280, 800)
const viesteRows = JSON.parse(
  fs.readFileSync(path.resolve('benchmarks/results/vieste-resize-edge.json'), 'utf8')
);
const widths = [1920, 1280, 800];
let viesteBody = `<text x="28" y="34" class="title">vieste_italy (7952×5304) — Resized Delivery Payload (KiB)</text>
  <text x="28" y="52" class="sub">Dataset: vieste-resize-edge.json (45/45 valid; raw AVIF &gt;30MP returned HTTP 400)</text>
  <rect x="28" y="64" width="10" height="10" fill="#71717a" rx="2"/><text x="44" y="73" class="sub">f_webp,q_auto (image/webp)</text>
  <rect x="230" y="64" width="10" height="10" fill="#22c55e" rx="2"/><text x="246" y="73" class="sub">f_avif / f_auto (image/avif)</text>`;

widths.forEach((w, idx) => {
  const y = 104 + idx * 62;
  const webpRow = viesteRows.find((r) => r.configId === `c_limit_w_${w}_f_webp_q_auto`);
  const avifRow = viesteRows.find((r) => r.configId === `c_limit_w_${w}_f_avif_q_auto`);
  const webpKib = (webpRow.optimizedPayloadBytes / 1024).toFixed(1);
  const avifKib = (avifRow.optimizedPayloadBytes / 1024).toFixed(1);
  const scale = 0.95;
  viesteBody += `
  <text x="28" y="${y + 20}" class="label">c_limit,w_${w}</text>
  <rect x="160" y="${y}" width="${(Number(webpKib) * scale).toFixed(1)}" height="16" fill="#71717a" rx="3"/>
  <text x="${(168 + Number(webpKib) * scale).toFixed(1)}" y="${y + 12}" class="val">${webpKib} KiB</text>
  <rect x="160" y="${y + 22}" width="${(Number(avifKib) * scale).toFixed(1)}" height="16" fill="#22c55e" rx="3"/>
  <text x="${(168 + Number(avifKib) * scale).toFixed(1)}" y="${y + 34}" class="val">${avifKib} KiB</text>`;
});
writeSvg(
  'vieste-resizing-comparison.svg',
  700,
  300,
  'vieste_italy Resized Delivery Payload',
  'Comparison of WebP vs AVIF/f_auto payloads for vieste_italy at 1920px, 1280px, and 800px widths.',
  viesteBody
);

// 3. Lighthouse CLS & Mobile Performance Before vs After
const lhBase = JSON.parse(
  fs.readFileSync(path.resolve('performance/lighthouse/baseline/summary.json'), 'utf8')
).summary;
const lhOpt = JSON.parse(
  fs.readFileSync(path.resolve('performance/lighthouse/optimized/summary.json'), 'utf8')
).summary;

let lhBody = `<text x="28" y="34" class="title">Lighthouse Mobile Performance &amp; CLS — V1.4 Baseline vs. V1.4.1 Optimized</text>
  <text x="28" y="52" class="sub">Medians of 3 sequential runs per route on local production build (Chrome 159)</text>
  <rect x="28" y="64" width="10" height="10" fill="#71717a" rx="2"/><text x="44" y="73" class="sub">V1.4 Baseline</text>
  <rect x="150" y="64" width="10" height="10" fill="#22c55e" rx="2"/><text x="166" y="73" class="sub">V1.4.1 Optimized</text>`;

['/', '/lab', '/docs'].forEach((route, idx) => {
  const y = 104 + idx * 62;
  const b = lhBase.find((r) => r.route === route && r.profile === 'mobile').medians;
  const o = lhOpt.find((r) => r.route === route && r.profile === 'mobile').medians;
  lhBody += `
  <text x="28" y="${y + 20}" class="label">${route} (mobile)</text>
  <rect x="160" y="${y}" width="${b.performance * 4}" height="15" fill="#71717a" rx="3"/>
  <text x="${168 + b.performance * 4}" y="${y + 12}" class="val">Perf ${b.performance} | CLS ${b.cls}</text>
  <rect x="160" y="${y + 20}" width="${o.performance * 4}" height="15" fill="#22c55e" rx="3"/>
  <text x="${168 + o.performance * 4}" y="${y + 32}" class="val">Perf ${o.performance} | CLS ${o.cls}</text>`;
});
writeSvg(
  'lighthouse-mobile-comparison.svg',
  700,
  300,
  'Lighthouse Mobile Performance and CLS Before vs After',
  'Comparison of Lighthouse mobile performance scores and CLS medians between V1.4 baseline and V1.4.1 optimized.',
  lhBody
);

// 4. Automated Testing Evolution (V1.1 -> V1.4.2)
const stages = [
  { label: 'V1.1 Baseline', unit: 90, e2e: 0 },
  { label: 'V1.2.1 Hardening', unit: 99, e2e: 12 },
  { label: 'V1.3.1 Benchmarks', unit: 99, e2e: 18 },
  { label: 'V1.4.2 Perf & QA', unit: 99, e2e: 22 },
];
let testBody = `<text x="28" y="34" class="title">Automated Regression Suite Evolution (V1.1 → V1.4.2)</text>
  <text x="28" y="52" class="sub">Deterministic unit tests (Vitest) + cross-browser E2E/CDP/axe-core (Playwright Chrome &amp; Edge)</text>
  <rect x="28" y="64" width="10" height="10" fill="#a1a1aa" rx="2"/><text x="44" y="73" class="sub">Unit Tests (Vitest)</text>
  <rect x="180" y="64" width="10" height="10" fill="#22c55e" rx="2"/><text x="196" y="73" class="sub">Playwright E2E (Chrome + Edge)</text>`;

stages.forEach((s, idx) => {
  const y = 102 + idx * 44;
  const total = s.unit + s.e2e;
  const scale = 3.5;
  testBody += `
  <text x="28" y="${y + 15}" class="label">${s.label}</text>
  <rect x="180" y="${y}" width="${s.unit * scale}" height="20" fill="#a1a1aa" rx="2"/>
  ${s.e2e > 0 ? `<rect x="${180 + s.unit * scale}" y="${y}" width="${s.e2e * scale}" height="20" fill="#22c55e" rx="2"/>` : ''}
  <text x="${188 + total * scale}" y="${y + 14}" class="val">${total} (${s.unit}u + ${s.e2e}e2e)</text>`;
});
writeSvg(
  'testing-evolution.svg',
  700,
  290,
  'Automated Regression Suite Evolution',
  'Growth of deterministic automated test coverage from 90 tests in V1.1 to 121 tests in V1.4.2.',
  testBody
);

console.log('Generated 4 SVG charts in docs/assets/charts/');
