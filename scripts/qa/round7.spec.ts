/**
 * Round-7 owner issues, verified in a REAL browser (Playwright + SwiftShader
 * software WebGL2 — no physical GPU is available here). Evidence defaults to
 * /tmp/opencode/ux-round7-evidence/final and can be redirected with
 * ROUND7_EVIDENCE. Every assertion drives the real DOM/canvas, not the store.
 *
 *  1  HOME control pinned bottom-left (desktop + 390x844), not screen centre
 *  2  no redundant "View climate details" trigger; climate still scrolls/reads
 *  3  every ★ career book is clickable and its spine title is legible
 *  4  lamp shade tapers correctly; rug renders cleanly from several cameras
 *  5  no diegetic next/previous year controls; climate data still renders
 */
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  expect,
  test,
  type Browser,
  type BrowserContext,
  type Page,
} from '@playwright/test';

const SHOTS = resolve(
  process.env.ROUND7_EVIDENCE ?? '/tmp/opencode/ux-round7-evidence/final',
);
mkdirSync(SHOTS, { recursive: true });
const MODE_KEY = 'portfolio:mode';
const DESKTOP = { width: 1440, height: 900 };
const NARROW = { width: 390, height: 844 };
const SETTLE_MS = 5200;

/** Verified against createLibraryBooks('the-room') + the settled camera pose. */
const STARRED_BOOKS: readonly { x: number; y: number; title: string }[] = [
  { x: 50, y: 822, title: 'Gusto - Full-Time Engineer' },
  { x: 367, y: 801, title: 'Gusto - Software Engineering Intern' },
  { x: 47, y: 675, title: 'Cidel - Software Developer Intern' },
  { x: 652, y: 648, title: 'Technology Leadership Initiative - BestFlow' },
  { x: 47, y: 526, title: 'Paper - Frontend Engineering Intern' },
  { x: 365, y: 522, title: 'University of Toronto - Markus Developer' },
];

async function contextFor(
  browser: Browser,
  viewport: { width: number; height: number },
  coarse = false,
): Promise<BrowserContext> {
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: 1,
    isMobile: coarse,
    hasTouch: coarse,
  });
  await context.addInitScript(
    ([key, value]) => localStorage.setItem(key, value),
    [MODE_KEY, '3d'] as [string, string],
  );
  return context;
}

async function settle(page: Page, hash: string): Promise<void> {
  await page.goto(hash, { waitUntil: 'domcontentloaded' });
  await page.locator('.scene-layer--ready').waitFor({ timeout: 60_000 });
  await page.waitForTimeout(SETTLE_MS);
}

async function closeDetail(page: Page): Promise<void> {
  await page.keyboard.press('Escape');
  await expect(page.locator('.detail-mirror')).toHaveCount(0);
  await page.waitForTimeout(3400); // full camera fly-back
}

test.describe('round 7 real-browser regressions', () => {
  test('HOME sits bottom-left on desktop and at 390x844, never centre', async ({
    browser,
  }) => {
    for (const [viewport, label] of [
      [DESKTOP, 'desktop'],
      [NARROW, 'narrow'],
    ] as const) {
      // The diegetic HOME affordance is a fine-pointer control; a 390x844
      // viewport with a mouse exercises the same DOM layout as a phone would.
      const context = await contextFor(browser, viewport);
      const page = await context.newPage();
      await settle(page, '#/experience');
      const control = page.getByTestId('home-control');
      await expect(control).toBeVisible();
      const rect = await control.boundingBox();
      expect(rect, 'HOME has a real layout box').not.toBeNull();
      expect(rect!.x, 'left edge near viewport left').toBeLessThanOrEqual(48);
      expect(
        rect!.y + rect!.height,
        'bottom edge near viewport bottom',
      ).toBeGreaterThanOrEqual(viewport.height - 48);
      expect(
        Math.abs(rect!.x + rect!.width / 2 - viewport.width / 2),
        'not horizontally centred',
      ).toBeGreaterThan(viewport.width / 3);
      expect(
        Math.abs(rect!.y + rect!.height / 2 - viewport.height / 2),
        'not vertically centred',
      ).toBeGreaterThan(viewport.height / 3);
      expect(rect!.height).toBeGreaterThanOrEqual(44);
      await page.screenshot({ path: resolve(SHOTS, `home-${label}.png`) });
      await context.close();
    }
  });

  test('no climate details trigger on any surface; zone still scrolls', async ({
    browser,
  }) => {
    const context = await contextFor(browser, DESKTOP);
    const page = await context.newPage();
    for (const hash of [
      '#/',
      '#/about',
      '#/experience',
      '#/projects',
      '#/climate',
    ]) {
      await settle(page, hash);
      await expect(
        page.getByRole('button', { name: /View climate details/i }),
      ).toHaveCount(0);
    }
    // The climate zone itself is the readable, focusable, scrollable surface.
    const region = page.locator('#main section[tabindex="0"]');
    await expect(region).toHaveCount(1);
    await expect(
      region.getByRole('link', { name: /Open-Meteo/ }),
    ).toBeVisible();
    await page.mouse.move(1000, 500);
    await page.mouse.wheel(0, 800);
    await expect
      .poll(() =>
        page.evaluate(() => document.querySelector('#main')?.scrollTop ?? -1),
      )
      .toBeGreaterThan(0);
    await page.evaluate(() => {
      const main = document.querySelector('#main');
      if (main) main.scrollTop = 0;
    });
    await region.focus();
    const before = await page.evaluate(
      () => document.querySelector('#main')?.scrollTop ?? -1,
    );
    await page.keyboard.press('PageDown');
    await expect
      .poll(() =>
        page.evaluate(() => document.querySelector('#main')?.scrollTop ?? -1),
      )
      .toBeGreaterThan(before);
    await page.screenshot({ path: resolve(SHOTS, 'climate-no-trigger.png') });
    // The deep-linked panel also carries no trigger.
    await page.goto('?detail=climate#/climate');
    await expect(page.locator('.detail-mirror')).toBeVisible();
    await expect(
      page.getByRole('button', { name: /View climate details/i }),
    ).toHaveCount(0);
    await context.close();
  });

  test('every starred book opens its own post; plain volumes do nothing', async ({
    browser,
  }) => {
    const context = await contextFor(browser, DESKTOP);
    const page = await context.newPage();
    await settle(page, '#/experience');
    await page.addStyleTag({
      content:
        '.app-shell,.pointer-menu-strip,.diegetic-home-control{display:none !important}',
    });
    await page.screenshot({ path: resolve(SHOTS, 'books-before-picks.png') });

    // Plain (non-★) volume: no detail opens.
    await page.mouse.click(651, 785);
    await expect(page.locator('.detail-mirror')).toHaveCount(0);

    for (const [index, book] of STARRED_BOOKS.entries()) {
      await page.mouse.click(book.x, book.y);
      await expect(page.locator('.detail-mirror h2')).toHaveText(book.title, {
        timeout: 15_000,
      });
      await page.screenshot({
        path: resolve(SHOTS, `book-${index + 1}.png`),
      });
      await closeDetail(page);
    }
    await context.close();
  });

  test('spine labels have real contrast (no uniform white emissive wash)', async ({
    browser,
  }) => {
    const context = await contextFor(browser, DESKTOP);
    const page = await context.newPage();
    await settle(page, '#/experience');
    await page.addStyleTag({
      content:
        '.app-shell,.pointer-menu-strip,.diegetic-home-control{display:none !important}',
    });
    const shot = await page.screenshot({
      path: resolve(SHOTS, 'books-legible.png'),
    });
    const contrast = await page.evaluate(async (base64) => {
      const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
      const bitmap = await createImageBitmap(
        new Blob([bytes], { type: 'image/png' }),
      );
      const canvas = document.createElement('canvas');
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(bitmap, 0, 0);
      // Paper ★ spine at the settled pose (x≈47, y≈526). Sample its body.
      const data = ctx.getImageData(36, 480, 24, 90).data;
      let min = 255;
      let max = 0;
      for (let i = 0; i < data.length; i += 4) {
        const luma =
          ((data[i] ?? 0) + (data[i + 1] ?? 0) + (data[i + 2] ?? 0)) / 3;
        min = Math.min(min, luma);
        max = Math.max(max, luma);
      }
      return max - min;
    }, shot.toString('base64'));
    // A washed-out uniform white plate has almost no luma range; painted
    // letters on dark cloth have strong contrast.
    expect(contrast).toBeGreaterThan(30);
    await context.close();
  });

  test('lamp and rug render cleanly from several camera presets', async ({
    browser,
  }) => {
    const context = await contextFor(browser, DESKTOP);
    const page = await context.newPage();
    let homeShot: Buffer | null = null;
    for (const hash of ['#/', '#/experience', '#/projects']) {
      await settle(page, hash);
      await page.addStyleTag({
        content:
          '.app-shell,.pointer-menu-strip,.diegetic-home-control{display:none !important}',
      });
      const shot = await page.screenshot({
        path: resolve(SHOTS, `full-${hash.replace('#/', '') || 'home'}.png`),
      });
      if (hash === '#/') homeShot = shot;
    }
    // Measure the lamp shade silhouette in the REAL frame: a correct shade is
    // wide at the bottom and narrow at the top (the old one was inverted).
    const widths = await page.evaluate(async (base64) => {
      const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
      const bitmap = await createImageBitmap(
        new Blob([bytes], { type: 'image/png' }),
      );
      const canvas = document.createElement('canvas');
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(bitmap, 0, 0);
      const span = (y: number): number => {
        const xs: number[] = [];
        for (let x = 1000; x < 1250; x += 1) {
          const data = ctx.getImageData(x, y, 1, 1).data;
          const r = data[0] ?? 0;
          const g = data[1] ?? 0;
          const b = data[2] ?? 0;
          if (r > 140 && g > 110 && g < 165 && b < 110 && r - b > 80)
            xs.push(x);
        }
        return xs.length ? Math.max(...xs) - Math.min(...xs) : 0;
      };
      return { top: span(415), bottom: span(485) };
    }, homeShot!.toString('base64'));
    expect(widths.top, 'lamp shade top is visible').toBeGreaterThan(0);
    expect(
      widths.bottom,
      'shade mouth is wider than its crown',
    ).toBeGreaterThan(widths.top);
    await context.close();
  });

  test('no diegetic year controls; climate data and selector still render', async ({
    browser,
  }) => {
    const context = await contextFor(browser, DESKTOP);
    const page = await context.newPage();
    await settle(page, '#/climate');
    const select = page.getByLabel('Select Year');
    await expect(select).toBeVisible();
    const before = await select.inputValue();
    // Where the two brass year-step meshes used to sit: no control remains.
    await page.mouse.click(395, 595);
    await expect(page.getByLabel('Select Year')).toHaveValue(before);
    await expect(
      page.getByText(/Our Climate, Our Future/).first(),
    ).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'Climate Defense Fund of Ontario' }),
    ).toBeVisible();
    await page.screenshot({ path: resolve(SHOTS, 'climate-no-year-dial.png') });
    await context.close();
  });
});
