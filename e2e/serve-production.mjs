import { createServer } from 'node:http';
import { createReadStream, existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve('dist/cloudinary-image-lab/browser');
const deployment = JSON.parse(readFileSync('vercel.json', 'utf8'));
const headers = Object.fromEntries(
  deployment.headers
    .find((rule) => rule.source === '/(.*)')
    .headers.map(({ key, value }) => [key, value])
);
const types = {
  html: 'text/html',
  js: 'text/javascript',
  css: 'text/css',
  json: 'application/json',
  svg: 'image/svg+xml',
  woff2: 'font/woff2',
  webp: 'image/webp',
  png: 'image/png',
  txt: 'text/plain',
  xml: 'application/xml',
  wasm: 'application/wasm',
};

createServer((req, res) => {
  const pathname = new URL(req.url, 'http://localhost').pathname;
  const file = path.resolve(root, '.' + (path.extname(pathname) ? pathname : '/index.html'));
  if (!file.startsWith(root + path.sep) || !existsSync(file)) {
    res.writeHead(404).end();
    return;
  }
  res.writeHead(200, {
    ...headers,
    'Content-Type': types[path.extname(file).slice(1)] || 'application/octet-stream',
  });
  createReadStream(file).pipe(res);
}).listen(4318, '127.0.0.1');
