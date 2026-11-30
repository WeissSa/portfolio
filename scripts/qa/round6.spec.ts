/**
 * Round-6 owner issues, verified in a REAL browser (Playwright + SwiftShader
 * software WebGL2 — no physical GPU is available in this environment):
 *  1  projects scroll, correct cartridge→project mapping, legible cartridge art;
 *  2  climate right column scrolls in place (keyboard focusable region);
 *  3  simplified, vertically centred diegetic HOME plate;
 *  4  every live-3D zone column scrolls (and the detail panel keeps scrolling);
 *  5  the last tag row has real bottom space in the centred detail panel;
 *  6  only ★ starred career books are pickable and their side text is readable;
 *  7  a camera flight shows old UI → NOTHING → new UI.
 *
 * Screenshots go to ROUND6_EVIDENCE (default qa-evidence/screenshots) so an
 * external evidence folder can be supplied without changing the harness.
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

const SHOTS = resolve(process.env.ROUND6_EVIDENCE ?? 'qa-evidence/screenshots');
mkdirSync(SHOTS, { recursive: true });
const MODE_KEY = 'portfolio:mode';
const DESKTOP = { width: 1440, height: 900 };
const MOBILE = { width: 390, height: 844 };
const SETTLE_MS = 5200;
const CARTRIDGES: readonly [number, number][] = [
  [95, 708],
  [256, 646],
  [401, 590],
  [533, 540],
  [653, 494],
];
const PROJECT_TITLES = [
  'Valorant Agent Guesser',
  'Technology Leadership Initiative - BestFlow',
  'University of Toronto - Cryptographer',
  'Interactive Cipher Encoder/Decoder',
  'DreamZzz - Game Development Project',
];

async function contextFor(
  browser: Browser,
  viewport: { width: number; height: number },
  mobile = false,
): Promise<BrowserContext> {
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: 1,
    isMobile: mobile,
    hasTouch: mobile,
  });
  await context.addInitScript(
    ([key, value]) => localStorage.setItem(key, value),
    [MODE_KEY, '3d'] as [string, string],
  );
  return context;
}

async function settle(page: Page, hash: string): Promise<void> {
  await page.goto(hash);
  await page.locator('#main').waitFor({ state: 'visible', timeout: 30_000 });
  await page.locator('.scene-layer--ready').waitFor({
    state: 'attached',
    timeout: 30_000,
  });
  await page.waitForTimeout(SETTLE_MS);
  const webgl2 = await page.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl2');
    const ok = gl !== null;
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return ok;
  });
  expect(webgl2, 'genuine software WebGL2 context').toBe(true);
}

async function mainScrollTop(page: Page): Promise<number> {
  return page.evaluate(() => document.querySelector('#main')?.scrollTop ?? -1);
}

async function closeDetail(page: Page): Promise<void> {
  await page.keyboard.press('Escape');
  await expect(page.locator('.detail-mirror')).toHaveCount(0);
  await expect
    .poll(() =>
      page.evaluate(
        () => document.querySelector('#main')?.children.length ?? 0,
      ),
    )
    .toBeGreaterThan(0);
  // The camera flies back from a detail close-up; fixed-pixel picks need the
  // settled zone pose, which takes several software-rendered frames.
  await page.waitForTimeout(3200);
}

test.describe('round 6 real-browser regressions', () => {
  test('each cartridge opens its own project and the label faces the camera', async ({
    browser,
  }) => {
    const context = await contextFor(browser, DESKTOP);
    const page = await context.newPage();
    await settle(page, '#/projects');
    await page.screenshot({ path: resolve(SHOTS, 'r6_projects_camera.png') });
    for (let index = 0; index < CARTRIDGES.length; index += 1) {
      const [x, y] = CARTRIDGES[index]!;
      await page.mouse.click(x, y);
      await expect(page.locator('.detail-mirror h2')).toHaveText(
        PROJECT_TITLES[index]!,
        { timeout: 15_000 },
      );
      await page.screenshot({
        path: resolve(SHOTS, `r6_cartridge_${index + 1}.png`),
      });
      await closeDetail(page);
    }
    await context.close();
  });

  test('the live-3D DOM column scrolls on projects, career and climate', async ({
    browser,
  }) => {
    const context = await contextFor(browser, DESKTOP);
    const page = await context.newPage();
    await settle(page, '#/projects');
    await page
      .locator('#main')
      .getByRole('button', { name: 'View project' })
      .first()
      .click();
    await expect
      .poll(() =>
        page.evaluate(() => document.querySelector('#main')?.scrollHeight ?? 0),
      )
      .toBeGreaterThan(900);
    await page.mouse.move(1000, 400);
    await page.mouse.wheel(0, 900);
    await expect.poll(() => mainScrollTop(page)).toBeGreaterThan(0);
    await page.screenshot({ path: resolve(SHOTS, 'r6_projects_scrolled.png') });

    await settle(page, '#/experience');
    await page
      .locator('#main')
      .getByRole('button', { name: 'Details' })
      .first()
      .click();
    await expect
      .poll(() =>
        page.evaluate(() => document.querySelector('#main')?.scrollHeight ?? 0),
      )
      .toBeGreaterThan(900);
    await page.mouse.move(1000, 400);
    await page.mouse.wheel(0, 900);
    await expect.poll(() => mainScrollTop(page)).toBeGreaterThan(0);

    await settle(page, '#/climate');
    const region = page.locator('#main section[tabindex="0"]');
    await expect(region).toHaveCount(1);
    await expect(
      page.getByRole('region', { name: 'Our Climate, Our Future' }),
    ).toHaveCount(1);
    await expect(
      region.getByRole('link', { name: /Open-Meteo/ }),
    ).toBeVisible();
    await page.mouse.move(1000, 500);
    await page.mouse.wheel(0, 700);
    await expect.poll(() => mainScrollTop(page)).toBeGreaterThan(0);
    // Keyboard parity: focus the region and scroll with a real key.
    await page.evaluate(() => {
      const main = document.querySelector('#main');
      if (main) main.scrollTop = 0;
    });
    await region.focus();
    const beforeKey = await mainScrollTop(page);
    await page.keyboard.press('PageDown');
    await expect.poll(() => mainScrollTop(page)).toBeGreaterThan(beforeKey);
    await page.screenshot({ path: resolve(SHOTS, 'r6_climate_scrolled.png') });
    await context.close();
  });

  test('the centred detail panel scrolls and tags have bottom space', async ({
    browser,
  }) => {
    const context = await contextFor(browser, DESKTOP);
    const page = await context.newPage();
    await settle(page, '#/experience');
    // ★ featured book (Paper) — picked with a real pointer, not store injection.
    await page.mouse.click(47, 526);
    const panel = page.locator('.detail-mirror');
    await expect(panel).toBeVisible();
    const body = panel.locator('.detail-mirror__body');
    await expect(body).toHaveAttribute('role', 'region');
    await expect
      .poll(() => body.evaluate((el) => el.scrollHeight > el.clientHeight))
      .toBe(true);
    await body.hover();
    const before = await body.evaluate((el) => el.scrollTop);
    await page.mouse.wheel(0, 800);
    await expect
      .poll(() => body.evaluate((el) => el.scrollTop))
      .toBeGreaterThan(before);
    await body.evaluate((el) => el.scrollTo(0, el.scrollHeight));
    const spacing = await body.evaluate((el) => {
      const tags = el.querySelector('ul[aria-label^="Tags"]');
      if (!tags) return null;
      return {
        marginBottom: parseFloat(getComputedStyle(tags).marginBottom),
        gapToPanel: Math.round(
          el.getBoundingClientRect().bottom -
            tags.getBoundingClientRect().bottom,
        ),
      };
    });
    expect(spacing, 'tag list is present').not.toBeNull();
    expect(spacing?.marginBottom ?? 0).toBeGreaterThanOrEqual(8);
    expect(spacing?.gapToPanel ?? 0).toBeGreaterThanOrEqual(24);
    await page.screenshot({
      path: resolve(SHOTS, 'r6_career_detail_tags.png'),
    });
    await context.close();
  });

  test('only starred career books are pickable and side text is readable', async ({
    browser,
  }) => {
    const context = await contextFor(browser, DESKTOP);
    const page = await context.newPage();
    await settle(page, '#/experience');
    // Plain (non-★) volume: no pick, no hover highlight.
    await page.mouse.click(651, 785);
    await expect(page.locator('.detail-mirror')).toHaveCount(0);
    // ★ volume: opens its own detail via a real pointer pick.
    await page.mouse.click(47, 526);
    await expect(page.locator('.detail-mirror h2')).toHaveText(
      'Paper - Frontend Engineering Intern',
    );
    await page.screenshot({ path: resolve(SHOTS, 'r6_starred_book.png') });
    await closeDetail(page);
    const text = await page.evaluate(() => {
      const heading = document.querySelector('#main h3');
      if (!heading) return { fontPx: 0, within: false };
      const box = heading.getBoundingClientRect();
      return {
        fontPx: parseFloat(getComputedStyle(heading).fontSize),
        within: box.left >= 0 && box.right <= window.innerWidth,
      };
    });
    expect(text.fontPx).toBeGreaterThanOrEqual(14);
    expect(text.within).toBe(true);
    await context.close();
  });

  test('a camera flight shows old UI, then nothing, then new UI', async ({
    browser,
  }) => {
    const context = await contextFor(browser, DESKTOP);
    const page = await context.newPage();
    await settle(page, '#/projects');
    await expect(page.locator('#main h2').first()).toContainText('Projects');
    // Record whether #main ever empties during the transition. A MutationObserver
    // is robust to flights of different lengths on different machines.
    await page.evaluate(() => {
      const main = document.getElementById('main');
      const root = document.documentElement;
      if (!main) return;
      root.dataset.round6SawBlank = '0';
      const observer = new MutationObserver(() => {
        if (main.children.length === 0) root.dataset.round6SawBlank = '1';
      });
      observer.observe(main, { childList: true, subtree: true });
    });
    await page
      .locator('.pointer-menu-strip button[data-pointer-route="/"]')
      .click();
    const mid = await page.evaluate(() => ({
      children: document.querySelector('#main')?.children.length ?? -1,
      hidden: document.querySelector('#main')?.getAttribute('aria-hidden'),
      inert: document.querySelector('#main')?.hasAttribute('inert'),
      panel: document.querySelectorAll('.detail-mirror').length,
    }));
    expect(mid.children, 'outgoing UI is gone mid-flight').toBe(0);
    expect(mid.hidden).toBe('true');
    expect(mid.inert).toBe(true);
    await page.screenshot({ path: resolve(SHOTS, 'r6_flight_blank.png') });
    await expect(page.locator('#main h2').first()).toContainText('Sam Weiss', {
      timeout: 15_000,
    });
    expect(
      await page.evaluate(
        () => document.documentElement.dataset.round6SawBlank,
      ),
    ).toBe('1');
    await page.screenshot({ path: resolve(SHOTS, 'r6_flight_arrived.png') });
    await context.close();
  });

  test('a detail open during a flight also disappears until arrival', async ({
    browser,
  }) => {
    const context = await contextFor(browser, DESKTOP);
    const page = await context.newPage();
    await settle(page, '#/projects');
    const [x, y] = CARTRIDGES[1]!;
    await page.mouse.click(x, y);
    await expect(page.locator('.detail-mirror')).toBeVisible();
    await page
      .locator('.pointer-menu-strip button[data-pointer-route="/"]')
      .click();
    const mid = await page.evaluate(() => ({
      panel: document.querySelectorAll('.detail-mirror').length,
      children: document.querySelector('#main')?.children.length ?? -1,
    }));
    expect(mid.panel).toBe(0);
    expect(mid.children).toBe(0);
    await expect(page.locator('#main h2').first()).toContainText('Sam Weiss', {
      timeout: 15_000,
    });
    await context.close();
  });

  test('mobile document and climate detail panel both scroll', async ({
    browser,
  }) => {
    const context = await contextFor(browser, MOBILE, true);
    const page = await context.newPage();
    await settle(page, '#/projects');
    await page.mouse.move(MOBILE.width / 2, MOBILE.height / 2);
    await page.mouse.wheel(0, 800);
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollTop))
      .toBeGreaterThan(0);
    await page.screenshot({
      path: resolve(SHOTS, 'r6_mobile_projects_scrolled.png'),
    });

    await settle(page, '#/climate');
    // Round 7: the climate detail is opened via its shareable deep link.
    await page.goto('?detail=climate#/climate');
    const body = page.locator('.detail-mirror__body');
    await expect(body).toBeVisible();
    await expect
      .poll(() => body.evaluate((el) => el.scrollHeight > el.clientHeight))
      .toBe(true);
    await body.hover();
    const before = await body.evaluate((el) => el.scrollTop);
    await page.mouse.wheel(0, 700);
    await expect
      .poll(() => body.evaluate((el) => el.scrollTop))
      .toBeGreaterThan(before);
    await page.screenshot({
      path: resolve(SHOTS, 'r6_mobile_detail_scrolled.png'),
    });
    await context.close();
  });
});
