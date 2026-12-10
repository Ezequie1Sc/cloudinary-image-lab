/**
 * Local production Lighthouse runner for Cloudinary Image Lab (V1.4).
 * Serves `dist/cloudinary-image-lab/browser` on 127.0.0.1:4300 with SPA fallback
 * and runs Lighthouse sequentially across `/`, `/lab`, and `/docs` in mobile & desktop
 * profiles (3 repetitions each), reusing installed Google Chrome.
 *
 * Author & Maintainer: Orlando Ezequiel Salazar Cruz (Ezequie1Sc)
 */

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import lighthouse from 'lighthouse';

const DIST_DIR = path.resolve(process.cwd(), 'dist', 'cloudinary-image-lab', 'browser');
const OUT_PHASE = process.env['LH_PHASE'] || 'baseline';
const OUT_DIR = path.resolve(process.cwd(), 'performance', 'lighthouse', OUT_PHASE);
const REPS = Number(process.env['LH_REPS'] || '3');
const PORT = 4300;
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.wasm': 'application/wasm',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
};

function startStaticServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const cleanUrl = (req.url || '/').split('?')[0];
      let filePath = path.join(DIST_DIR, cleanUrl === '/' ? 'index.html' : cleanUrl);
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        filePath = path.join(DIST_DIR, 'index.html');
      }
      const ext = path.extname(filePath);
      res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(PORT, '127.0.0.1', () => resolve(server));
  });
}

function median(values) {
  const sorted = [...values].filter((v) => typeof v === 'number' && Number.isFinite(v)).sort((a, b) => a - b);
  if (!sorted.length) return null;
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

async function launchChrome(debugPort) {
  const userDataDir = path.resolve(process.cwd(), 'performance', '.chrome-profile-' + debugPort);
  fs.mkdirSync(userDataDir, { recursive: true });
  const proc = spawn(
    CHROME_PATH,
    [
      `--remote-debugging-port=${debugPort}`,
      '--headless=new',
      '--no-sandbox',
      '--disable-gpu',
      `--user-data-dir=${userDataDir}`,
      'about:blank',
    ],
    { stdio: 'ignore' }
  );

  // Wait for CDP endpoint to be ready
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${debugPort}/json/version`);
      if (r.ok) return { proc, userDataDir };
    } catch {
      await new Promise((r) => setTimeout(r, 250));
    }
  }
  proc.kill();
  throw new Error('Chrome failed to start CDP endpoint');
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const server = await startStaticServer();
  const routes = [
    { id: 'home', path: '/' },
    { id: 'lab', path: '/lab' },
    { id: 'docs', path: '/docs' },
  ];
  const profiles = ['mobile', 'desktop'];
  const summary = [];

  try {
    for (const route of routes) {
      for (const profile of profiles) {
        const runs = [];
        for (let rep = 1; rep <= REPS; rep++) {
          const debugPort = 9222 + rep;
          const { proc, userDataDir } = await launchChrome(debugPort);
          try {
            const config =
              profile === 'desktop'
                ? {
                    extends: 'lighthouse:default',
                    settings: {
                      formFactor: 'desktop',
                      screenEmulation: { mobile: false, width: 1350, height: 940, deviceScaleFactor: 1, disabled: false },
                      throttlingMethod: 'simulate',
                    },
                  }
                : {
                    extends: 'lighthouse:default',
                    settings: { formFactor: 'mobile', throttlingMethod: 'simulate' },
                  };

            const result = await lighthouse(
              `http://127.0.0.1:${PORT}${route.path}`,
              { port: debugPort, output: ['json', 'html'], logLevel: 'error' },
              config
            );

            const baseName = `${route.id}-${profile}-rep${rep}`;
            fs.writeFileSync(path.join(OUT_DIR, `${baseName}.json`), result.report[0], 'utf8');
            fs.writeFileSync(path.join(OUT_DIR, `${baseName}.html`), result.report[1], 'utf8');

            const lhr = result.lhr;
            const row = {
              rep,
              performance: Math.round((lhr.categories.performance.score ?? 0) * 100),
              accessibility: Math.round((lhr.categories.accessibility.score ?? 0) * 100),
              bestPractices: Math.round((lhr.categories['best-practices'].score ?? 0) * 100),
              seo: Math.round((lhr.categories.seo.score ?? 0) * 100),
              fcpMs: Math.round(lhr.audits['first-contentful-paint'].numericValue ?? 0),
              lcpMs: Math.round(lhr.audits['largest-contentful-paint'].numericValue ?? 0),
              siMs: Math.round(lhr.audits['speed-index'].numericValue ?? 0),
              tbtMs: Math.round(lhr.audits['total-blocking-time'].numericValue ?? 0),
              cls: Number((lhr.audits['cumulative-layout-shift'].numericValue ?? 0).toFixed(4)),
            };
            runs.push(row);
            console.log(`${baseName}: Perf=${row.performance} A11y=${row.accessibility} BP=${row.bestPractices} SEO=${row.seo} LCP=${row.lcpMs}ms TBT=${row.tbtMs}ms CLS=${row.cls}`);
          } finally {
            proc.kill();
            await new Promise((r) => setTimeout(r, 300));
            fs.rmSync(userDataDir, { recursive: true, force: true });
          }
        }

        summary.push({
          route: route.path,
          profile,
          repetitions: runs.length,
          medians: {
            performance: median(runs.map((r) => r.performance)),
            accessibility: median(runs.map((r) => r.accessibility)),
            bestPractices: median(runs.map((r) => r.bestPractices)),
            seo: median(runs.map((r) => r.seo)),
            fcpMs: median(runs.map((r) => r.fcpMs)),
            lcpMs: median(runs.map((r) => r.lcpMs)),
            siMs: median(runs.map((r) => r.siMs)),
            tbtMs: median(runs.map((r) => r.tbtMs)),
            cls: median(runs.map((r) => r.cls)),
          },
          runs,
        });
      }
    }

    fs.writeFileSync(
      path.join(OUT_DIR, 'summary.json'),
      JSON.stringify({ author: 'Orlando Ezequiel Salazar Cruz', phase: OUT_PHASE, generatedAtUtc: new Date().toISOString(), summary }, null, 2),
      'utf8'
    );
  } finally {
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
