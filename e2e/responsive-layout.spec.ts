import { expect, test } from '@playwright/test';

const sizes = [
  [360, 800],
  [390, 844],
  [768, 1024],
  [1024, 768],
  [1280, 720],
  [1440, 900],
  [1920, 1080],
  [2560, 1440],
];

for (const route of ['/', '/lab', '/docs']) {
  for (const [width, height] of sizes) {
    test(`centered containers and responsive columns on ${route} at ${width}x${height}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height });
      await page.goto(route);
      await expect(page.locator('h1').first()).toBeVisible();
      const boxes = await page.locator('.cil-container:visible').evaluateAll((elements) =>
        elements.map((el) => {
          const rect = el.getBoundingClientRect();
          const style = getComputedStyle(el);
          return {
            left: rect.left,
            right: document.documentElement.clientWidth - rect.right,
            width: rect.width,
            available: document.documentElement.clientWidth,
            padding: [style.paddingLeft, style.paddingRight],
            hero: el.classList.contains('cil-hero-inner'),
          };
        })
      );
      expect(boxes.length).toBeGreaterThanOrEqual(3);
      for (const box of boxes) {
        expect(box.width).toBeCloseTo(Math.min(box.available, box.hero ? 900 : 1200), 0);
        expect(box.left).toBeCloseTo(box.right, 0);
        const gutter = width < 640 ? '16px' : '24px';
        expect(box.padding).toEqual([gutter, gutter]);
      }
      await expect(
        page.locator(width < 768 ? '.cil-mobile-toggle' : '.cil-nav-desktop')
      ).toBeVisible();
      const brandLines = await page.locator('.cil-brand-name').evaluate((el) => {
        const range = document.createRange();
        range.selectNodeContents(el);
        return range.getClientRects().length;
      });
      expect(brandLines).toBe(1);
      if (route === '/lab') {
        const [comparator, gallery, controls] = await Promise.all(
          ['cil-image-comparator', 'cil-image-gallery', '.cil-lab-side-col'].map((selector) =>
            page.locator(selector).evaluate((el) => el.getBoundingClientRect().toJSON())
          )
        );
        expect(gallery.left).toBeCloseTo(comparator.left, 0);
        expect(gallery.width).toBeCloseTo(comparator.width, 0);
        expect(gallery.top).toBeGreaterThan(comparator.bottom);
        if (width >= 1024) {
          expect(controls.left).toBeGreaterThan(comparator.right);
          expect(controls.top).toBeCloseTo(comparator.top, 0);
        } else {
          expect(controls.top).toBeGreaterThan(gallery.bottom);
        }
      }
      const [grid, split] =
        route === '/'
          ? (['.cil-features-grid', 768] as const)
          : route === '/lab'
            ? (['.cil-lab-grid', 1024] as const)
            : (['.cil-docs-layout', 960] as const);
      const columns = await page
        .locator(grid)
        .evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' '));
      expect(columns).toHaveLength(width >= split ? 2 : 1);
    });
  }
}
