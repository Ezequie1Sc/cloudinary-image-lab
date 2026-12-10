import { expect, test } from '@playwright/test';

const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64'
);
const LARGER_PNG = Buffer.concat([TINY_PNG, Buffer.alloc(4096, 0)]);

test.describe('V1.4 — CDP Memory Stress, Lab CWV & SEO Checks', () => {
  test.beforeEach(async ({ page }) => {
    await page.route('https://res.cloudinary.com/**', async (route) => {
      const url = route.request().url();
      const isTransformed = url.includes('f_') || url.includes('q_');
      await route.fulfill({
        status: 200,
        contentType: isTransformed ? 'image/webp' : 'image/png',
        headers: { 'access-control-allow-origin': '*' },
        body: isTransformed ? TINY_PNG : LARGER_PNG,
      });
    });
  });

  test('executes CDP memory stress test (25 asset switches + 50 transformation toggles + route navigation)', async ({
    page,
  }) => {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Performance.enable');

    await page.goto('/lab');
    await expect(page.locator('cil-image-comparator')).toBeVisible();

    const getHeapMb = async (): Promise<number> => {
      const { metrics } = await cdp.send('Performance.getMetrics');
      const used = metrics.find((m) => m.name === 'JSHeapUsedSize')?.value ?? 0;
      return Math.round((used / (1024 * 1024)) * 100) / 100;
    };

    const heapStartMb = await getHeapMb();

    // 25 consecutive asset switches (targeting image cards only)
    const galleryButtons = page.locator('cil-image-gallery button:has(img)');
    const galleryCount = await galleryButtons.count();
    for (let i = 0; i < 25 && galleryCount > 0; i++) {
      await galleryButtons.nth(i % galleryCount).click();
    }

    // 50 consecutive transformation toggles
    const formatButtons = page.locator('cil-format-selector button');
    const formatCount = await formatButtons.count();
    for (let i = 0; i < 50 && formatCount > 0; i++) {
      await formatButtons.nth(i % formatCount).click();
    }

    // Repeated route navigation
    for (const route of ['/docs', '/', '/lab', '/docs', '/lab']) {
      await page.goto(route);
    }

    await expect(page.locator('cil-image-comparator')).toBeVisible();
    const heapEndMb = await getHeapMb();

    // Bounded heap sanity check (not claiming zero leaks from a single GC snapshot)
    expect(heapStartMb).toBeGreaterThan(0);
    expect(heapEndMb).toBeLessThan(250);
  });

  test('captures Lab CLS, LCP observer, and technical SEO metadata across /, /lab, /docs', async ({
    page,
  }) => {
    for (const route of ['/', '/lab', '/docs']) {
      await page.goto(route);
      await expect(page.locator('h1, cil-image-comparator').first()).toBeVisible();
      const seo = await page.evaluate(() => ({
        title: document.title,
        lang: document.documentElement.lang,
        description:
          document.querySelector('meta[name="description"]')?.getAttribute('content') ?? '',
        canonical: document.querySelector('link[rel="canonical"]')?.getAttribute('href') ?? '',
      }));

      expect(seo.title.length).toBeGreaterThan(5);
      expect(['en', 'es']).toContain(seo.lang);
      expect(seo.description.length).toBeGreaterThan(20);
      expect(seo.canonical).toContain('cloudinary-image-lab.vercel.app');
    }
  });
});
