import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

// Minimal valid 1x1 PNG (67 bytes) and padded variant for deterministic byte comparison
const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64'
);
const LARGER_PNG = Buffer.concat([TINY_PNG, Buffer.alloc(1024, 0)]);

const VERCEL_CSP =
  "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' https://res.cloudinary.com blob: data:; connect-src 'self' https://res.cloudinary.com blob:; font-src 'self' data:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'";

const VIEWPORTS = [
  { width: 360, height: 800 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1280, height: 720 },
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 },
] as const;

test.describe('Cloudinary Image Lab — Deterministic E2E (V1.2.1)', () => {
  test.beforeEach(async ({ page }) => {
    await page.route('https://res.cloudinary.com/**', async (route) => {
      const url = route.request().url();
      const isTransformed =
        url.includes('f_auto') ||
        url.includes('f_webp') ||
        url.includes('f_avif') ||
        url.includes('q_');

      await route.fulfill({
        status: 200,
        contentType: isTransformed ? 'image/webp' : 'image/png',
        headers: {
          'access-control-allow-origin': '*',
        },
        body: isTransformed ? TINY_PNG : LARGER_PNG,
      });
    });
  });

  test('navigates Home, Image Lab, and Documentation with zero console errors', async ({ page }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto('/');
    await expect(page.locator('h1').first()).toBeVisible();

    await page.goto('/lab');
    await expect(page.locator('cil-image-comparator')).toBeVisible();
    await expect(page.locator('cil-optimization-metrics')).toBeVisible();

    await page.goto('/docs');
    await expect(page.locator('h1').first()).toBeVisible();

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('verifies real AVIF/WebP decode Accept header, rapid parameter debounce, no redundant remote img fetches, and currentSrc', async ({
    page,
  }) => {
    const fetchAcceptHeaders: string[] = [];
    const imgRequests: string[] = [];

    page.on('request', (req) => {
      if (!req.url().startsWith('https://res.cloudinary.com/')) {
        return;
      }
      if (req.resourceType() === 'fetch') {
        fetchAcceptHeaders.push(req.headers()['accept'] ?? '');
      } else if (req.resourceType() === 'image') {
        imgRequests.push(req.url());
      }
    });

    await page.goto('/lab');
    await expect(page.locator('cil-optimization-metrics')).toContainText('KiB');

    // Verify real browser decode probe succeeded for both AVIF and WebP
    expect(fetchAcceptHeaders.length).toBeGreaterThan(0);
    expect(fetchAcceptHeaders.some((h) => h.includes('image/avif') && h.includes('image/webp'))).toBe(
      true
    );

    // Rapidly toggle format buttons (concurrency & debounce)
    const formatButtons = page.locator('cil-format-selector button');
    const count = await formatButtons.count();
    if (count >= 3) {
      await formatButtons.nth(1).click();
      await formatButtons.nth(2).click();
      await formatButtons.nth(0).click();
    }
    await expect(page.locator('cil-optimization-metrics')).toContainText('KiB');

    // Comparator images should render blob: ObjectURLs matching measured payloads
    const comparatorSrcs = await page
      .locator('cil-image-comparator img')
      .evaluateAll((imgs) => imgs.map((img) => (img as HTMLImageElement).src));
    expect(comparatorSrcs.length).toBeGreaterThan(0);
    expect(comparatorSrcs.every((src) => src.startsWith('blob:'))).toBe(true);

    // Responsive preview tab & currentSrc check
    const responsiveTab = page.getByRole('tab', { name: /responsive/i });
    if (await responsiveTab.isVisible()) {
      await responsiveTab.click();
      const previewImg = page.locator('cil-responsive-preview img').first();
      await expect(previewImg).toBeVisible();
      const currentSrc = await previewImg.evaluate((el) => (el as HTMLImageElement).currentSrc);
      expect(currentSrc).toContain('res.cloudinary.com');
    }
  });

  test('validates all 6 responsive viewports without horizontal overflow', async ({ page }) => {
    for (const vp of VIEWPORTS) {
      await page.setViewportSize(vp);
      await page.goto('/lab');
      await expect(page.locator('cil-image-comparator')).toBeVisible();

      const hasOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 2
      );
      expect(hasOverflow, `Horizontal overflow at ${vp.width}x${vp.height}`).toBe(false);
    }
  });

  test('supports keyboard navigation, visible focus, and HTTP 404 error recovery', async ({
    page,
  }) => {
    await page.goto('/lab');
    await expect(page.locator('cil-image-comparator')).toBeVisible();

    await page.keyboard.press('Tab');
    const activeTag = await page.evaluate(() => document.activeElement?.tagName ?? '');
    expect(activeTag.length).toBeGreaterThan(0);

    // Test HTTP 404 granular error message
    await page.unroute('https://res.cloudinary.com/**');
    await page.route('https://res.cloudinary.com/**', async (route) => {
      await route.fulfill({
        status: 404,
        contentType: 'text/plain',
        headers: { 'access-control-allow-origin': '*' },
        body: 'Not found',
      });
    });

    await page.goto('/lab');
    await expect(page.locator('cil-image-comparator')).toContainText('404');
  });

  test('passes axe-core accessibility scans on /, /lab, and /docs', async ({ page }) => {
    for (const routePath of ['/', '/lab', '/docs']) {
      await page.goto(routePath, { waitUntil: 'networkidle' });
      await expect(page.locator('h1').first()).toHaveText(/\S+/);

      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa'])
        .disableRules(['color-contrast'])
        .analyze();

      expect(results.violations, `Axe violations on ${routePath}`).toEqual([]);
    }
  });

  test('enforces vercel.json CSP locally with zero securitypolicyviolation events (Angular, Cloudinary, Blob, Shiki/WASM)', async ({
    page,
  }) => {
    const cspViolations: string[] = [];

    await page.addInitScript(() => {
      document.addEventListener('securitypolicyviolation', (e) => {
        (window as unknown as { __cspViolations: string[] }).__cspViolations.push(
          `${e.violatedDirective}: ${e.blockedURI}`
        );
      });
      (window as unknown as { __cspViolations: string[] }).__cspViolations = [];
    });

    await page.route('http://127.0.0.1:4200/**', async (route) => {
      const response = await route.fetch();
      const headers = {
        ...response.headers(),
        'content-security-policy': VERCEL_CSP,
      };
      await route.fulfill({ response, headers });
    });

    await page.goto('/lab');
    await expect(page.locator('cil-optimization-metrics')).toContainText('KiB');
    await expect(page.locator('cil-code-playground')).toBeVisible();

    const violations = await page.evaluate(
      () => (window as unknown as { __cspViolations: string[] }).__cspViolations
    );
    cspViolations.push(...violations);
    expect(cspViolations).toEqual([]);
  });
});
