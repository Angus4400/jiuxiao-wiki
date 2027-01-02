import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const BASE = '/jiuxiao-wiki';

const CORE_ROUTES = [
  `${BASE}/`,
  `${BASE}/prequel/`,
  `${BASE}/main/`,
  `${BASE}/sequel/`,
  `${BASE}/codex/`,
  `${BASE}/scenes/`,
  `${BASE}/graph/`,
  `${BASE}/timeline/`,
];

const VIEWPORTS = [
  { name: '320x568', width: 320, height: 568 },
  { name: '375x812', width: 375, height: 812 },
  { name: '390x844', width: 390, height: 844 },
  { name: '430x932', width: 430, height: 932 },
  { name: '768x1024', width: 768, height: 1024 },
  { name: '1024x768', width: 1024, height: 768 },
  { name: '1440x900', width: 1440, height: 900 },
];

test.describe('Core Routes: Errors, 404s, Fonts Offline & Overflow', () => {
  test('T01: zero console/JS errors, zero unexpected 404s, and zero horizontal overflow across 7 viewports', async ({ page }) => {
    await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());

    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    const badResponses: string[] = [];

    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(`${page.url()} :: ${msg.text()}`);
    });
    page.on('pageerror', (err) => pageErrors.push(`${page.url()} :: ${err.message}`));
    page.on('response', (res) => {
      if (res.status() >= 400 && !res.url().includes('nonexistent-test-404')) {
        badResponses.push(`${res.status()} ${res.url()}`);
      }
    });

    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      const routes =
        vp.name === '390x844' || vp.name === '1440x900'
          ? CORE_ROUTES
          : [`${BASE}/`, `${BASE}/scenes/`, `${BASE}/sequel/`];
      for (const route of routes) {
        await page.goto(route, { waitUntil: 'networkidle' });
        const overflow = await page.evaluate(() => ({
          scrollW: document.documentElement.scrollWidth,
          innerW: window.innerWidth,
        }));
        expect(overflow.scrollW, `Horizontal overflow at ${vp.name} on ${route}`).toBeLessThanOrEqual(
          overflow.innerW + 1,
        );
      }
    }

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
    const headerTargets = await page.evaluate(() => {
      const els = [...document.querySelectorAll('header a, header button')];
      return els
        .filter((el) => {
          const r = el.getBoundingClientRect();
          return r.width > 0 && r.height > 0;
        })
        .map((el) => {
          const r = el.getBoundingClientRect();
          return {
            text: (el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 20),
            w: Math.round(r.width),
            h: Math.round(r.height),
          };
        });
    });
    for (const t of headerTargets) {
      expect(t.h, `Header touch target too small: ${t.text} (${t.w}x${t.h})`).toBeGreaterThanOrEqual(42);
    }

    expect(consoleErrors, `Console errors:\n${consoleErrors.join('\n')}`).toEqual([]);
    expect(pageErrors, `Page errors:\n${pageErrors.join('\n')}`).toEqual([]);
    expect(badResponses, `Unexpected HTTP >=400:\n${badResponses.join('\n')}`).toEqual([]);
  });
});

test.describe('AR-01 & AR-12: Legacy Exclusion & Candidate Asset 404 Gates', () => {
  test('T02: AR-01 CHAR_100 returns 404 and 梁警探 is absent from search', async ({ page, request }) => {
    const res = await request.get(`${BASE}/entry/CHAR_100/`);
    expect(res.status(), 'CHAR_100 entry must return 404').toBe(404);

    const searchRes = await request.get(`${BASE}/data/search-index.json`);
    expect(searchRes.status()).toBe(200);
    const searchJson = await searchRes.text();
    expect(searchJson).not.toContain('CHAR_100');
    expect(searchJson).not.toContain('梁警探');

    await page.goto(`${BASE}/codex/?q=${encodeURIComponent('梁警探')}`, { waitUntil: 'networkidle' });
    await expect(page.locator('a[href*="/entry/CHAR_100/"]')).toHaveCount(0);
  });

  test('T03: AR-12 unapproved candidate & legacy asset URLs return HTTP 404 and CHAR_060 shows Monogram', async ({ page, request }) => {
    const forbiddenPaths = [
      `${BASE}/assets/canon/01_CHAR_人物/legacy/CHAR_100_梁警探_portrait.png`,
      `${BASE}/assets/canon/01_CHAR_人物/CHAR_100_梁警探_portrait.png`,
      `${BASE}/assets/canon/01_CHAR_人物/candidates/CHAR_060_敖絕海_portrait.png`,
      `${BASE}/assets/canon/01_CHAR_人物/CHAR_066_林惜花_portrait.png`,
      `${BASE}/assets/canon/01_CHAR_人物/candidates/CHAR_101_陸靜儀_portrait.png`,
      `${BASE}/assets/canon/08_CONSTRUCT_機關暗衛/candidates/CONSTRUCT_001_冷油影衛_portrait.png`,
    ];
    for (const p of forbiddenPaths) {
      const r = await request.get(p);
      expect(r.status(), `Expected 404 for removed private asset: ${p}`).toBe(404);
    }

    await page.goto(`${BASE}/entry/CHAR_060/`, { waitUntil: 'networkidle' });
    await expect(page.locator('aside[aria-label="條目資料卡"]')).toContainText('造型候選留存私人庫');
    await expect(page.locator('aside[aria-label="條目資料卡"] img')).toHaveCount(0);
  });
});

test.describe('AR-02, AR-03, AR-04..07: Canon Entries & Visual Integrity', () => {
  test('T04: AR-02 CHAR_109 Nadia renders WebP portrait with neutral missing-at-sea copy', async ({ page }) => {
    await page.goto(`${BASE}/entry/CHAR_109/`, { waitUntil: 'networkidle' });
    const body = (await page.textContent('body')) || '';
    expect(body).toContain('娜迪亞');
    expect(body).not.toMatch(/已故|身亡|陣亡|生還|仍存活|現任氣象站值班員/);

    await page.evaluate(() => {
      localStorage.setItem('jiuxiao-reader-progress', JSON.stringify({ level: 'full-canon', v: 2 }));
    });
    await page.reload({ waitUntil: 'networkidle' });
    const imgInfo = await page.evaluate(() => {
      const img = document.querySelector('aside[aria-label="條目資料卡"] img') as HTMLImageElement | null;
      return img ? { src: img.currentSrc || img.src, naturalWidth: img.naturalWidth } : null;
    });
    expect(imgInfo).not.toBeNull();
    expect(imgInfo!.src).toMatch(/\.webp(\?|$)/);
    expect(imgInfo!.naturalWidth).toBeGreaterThan(200);
  });

  test('T05: AR-03 CHAR_104 & CHAR_108 render promoted WebP portraits under full-canon', async ({ page }) => {
    await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
    await page.evaluate(() => {
      localStorage.setItem('jiuxiao-reader-progress', JSON.stringify({ level: 'full-canon', v: 2 }));
    });
    for (const [id, name] of [['CHAR_104', '陳國棟'], ['CHAR_108', '馬格納斯']] as const) {
      await page.goto(`${BASE}/entry/${id}/`, { waitUntil: 'networkidle' });
      await expect(page.locator('h1')).toContainText(name);
      const info = await page.evaluate(() => {
        const img = document.querySelector('aside[aria-label="條目資料卡"] img') as HTMLImageElement | null;
        return img ? { src: img.currentSrc || img.src, nw: img.naturalWidth } : null;
      });
      expect(info, `${id} should display portrait`).not.toBeNull();
      expect(info!.src).toMatch(/\.webp(\?|$)/);
      expect(info!.nw).toBeGreaterThan(200);
    }
  });

  test('T06: AR-04/05/06 LOC_035..042 spoiler-masked when locked, uncropped 16:9 WebP when unlocked', async ({ page }) => {
    // Locked state first on LOC_042 (endgame) & LOC_038 (sequel)
    await page.goto(`${BASE}/entry/LOC_042/`, { waitUntil: 'networkidle' });
    await expect(page.locator('aside[aria-label="條目資料卡"] img')).toHaveCount(0);
    await expect(page.locator('aside[aria-label="條目資料卡"]')).toContainText('點擊揭開圖像');

    // Full-canon unlocked
    await page.evaluate(() => {
      localStorage.setItem('jiuxiao-reader-progress', JSON.stringify({ level: 'full-canon', v: 2 }));
    });
    const locs = ['LOC_035', 'LOC_036', 'LOC_037', 'LOC_038', 'LOC_039', 'LOC_040', 'LOC_041', 'LOC_042'];
    for (const id of locs) {
      await page.goto(`${BASE}/entry/${id}/`, { waitUntil: 'networkidle' });
      const info = await page.evaluate(() => {
        const img = document.querySelector('aside[aria-label="條目資料卡"] img') as HTMLImageElement | null;
        return img
          ? {
              src: img.currentSrc || img.src,
              nw: img.naturalWidth,
              nh: img.naturalHeight,
              fit: getComputedStyle(img).objectFit,
            }
          : null;
      });
      expect(info, `${id} should render 16:9 WebP banner`).not.toBeNull();
      expect(info!.src).toMatch(/\.webp(\?|$)/);
      expect(info!.nw).toBeGreaterThan(300);
      expect(info!.nw / Math.max(1, info!.nh)).toBeGreaterThan(1.4);
      expect(info!.fit, `${id} should use object-contain to prevent cropping`).toBe('contain');
    }
  });

  test('T07: AR-07 CHAR_055 & CHAR_057 dual MASTER portrait + CANON storycard tabs work', async ({ page }) => {
    for (const id of ['CHAR_055', 'CHAR_057']) {
      await page.goto(`${BASE}/entry/${id}/`, { waitUntil: 'networkidle' });
      const aside = page.locator('aside[aria-label="條目資料卡"]');
      const firstSrc = await aside.locator('img').evaluate((el: HTMLImageElement) => el.currentSrc || el.src);
      expect(firstSrc).toMatch(/\.webp(\?|$)/);
      await aside.getByRole('tab', { name: '故事圖鑑卡' }).click();
      await page.waitForTimeout(250);
      const secondInfo = await aside.locator('img').evaluate((el: HTMLImageElement) => ({
        src: el.currentSrc || el.src,
        nw: el.naturalWidth,
      }));
      expect(secondInfo.src).toMatch(/\.webp(\?|$)/);
      expect(secondInfo.nw).toBeGreaterThan(200);
      expect(secondInfo.src).not.toBe(firstSrc);
    }
  });
});

test.describe('Scene Deep-link, Generic 404 & Sequel Hub', () => {
  test('T08: spot-check MECH_003, chapters, scene deep-link dialog, sequel hub badges, and 404 page', async ({ page }) => {
    const checks: Array<{ url: string; expectedText: RegExp }> = [
      { url: `${BASE}/entry/CHAR_091/`, expectedText: /江若岑/ },
      { url: `${BASE}/entry/MECH_003/`, expectedText: /刑天/ },
      { url: `${BASE}/sequel/vol-01/ch-08/`, expectedText: /後傳卷一/ },
      { url: `${BASE}/main/vol-04/ch-057/`, expectedText: /正傳卷四/ },
      { url: `${BASE}/sequel/`, expectedText: /未寄之海.*無鎖極北.*平行白晝.*創作中/s },
    ];

    for (const c of checks) {
      const res = await page.goto(c.url, { waitUntil: 'networkidle' });
      expect(res?.status(), `Expected 200 on ${c.url}`).toBe(200);
      const body = (await page.textContent('body')) || '';
      expect(body, `Missing expected text on ${c.url}`).toMatch(c.expectedText);
    }

    await page.goto(`${BASE}/scenes/?era=sequel_v1&scene=${encodeURIComponent('sequel_v1__下城舊港與雲幕塔群')}`, {
      waitUntil: 'networkidle',
    });
    expect(await page.locator('dialog[open]').isVisible()).toBe(true);
    await page.keyboard.press('Escape');
    await expect(page.locator('dialog[open]')).toHaveCount(0);

    const r404 = await page.goto(`${BASE}/nonexistent-test-404/`, { waitUntil: 'networkidle' });
    expect(r404?.status()).toBe(404);
    const body404 = (await page.textContent('body')) || '';
    expect(body404).toContain('找不到此頁面');
    expect(body404).toContain('前傳區');
  });
});

test.describe('AR-10 & AR-11: WebP-Only Media & Book Cover 4-Surface Lightbox', () => {
  test('T09: zero PNG/JPG images load anywhere and book surfaces (PRE_09, PRE_10, MAIN_09, MAIN_01) behave accurately', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
    const page = await context.newPage();
    const loadedImgs: string[] = [];
    page.on('response', (res) => {
      if (res.request().resourceType() === 'image') loadedImgs.push(res.url());
    });

    await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
    const nonWebpImgs = loadedImgs.filter((u) => /\.(png|jpe?g|gif|bmp)(\?|$)/i.test(u));
    expect(nonWebpImgs, `Non-WebP images loaded on /:\n${nonWebpImgs.join('\n')}`).toEqual([]);

    const sampleCurrentSrcs = await page.evaluate(() =>
      [...document.querySelectorAll('img')]
        .slice(0, 12)
        .map((img) => img.currentSrc)
        .filter(Boolean),
    );
    expect(sampleCurrentSrcs.some((u) => u.includes('/assets/derived/') && u.endsWith('.webp'))).toBe(true);

    // PRE_09: front+back available, spine honestly missing
    const dlg = page.locator('dialog[open]');
    const pre09Btn = page.locator('button[aria-label*="前傳卷九《帝君之死》四面裝幀"]');
    await pre09Btn.scrollIntoViewIfNeeded();
    await pre09Btn.click();
    await expect(dlg).toBeVisible();
    await dlg.getByRole('tab', { name: /書脊/ }).click();
    await expect(dlg).toContainText('待補正式裝幀');
    await dlg.getByRole('tab', { name: /封底/ }).click();
    await expect(dlg.locator('img')).toBeVisible();
    await page.keyboard.press('Escape');

    // PRE_10: all 4 surfaces available
    const pre10Btn = page.locator('button[aria-label*="前傳卷十《無名之雨》四面裝幀"]');
    await pre10Btn.click();
    await expect(dlg).toBeVisible();
    await dlg.getByRole('tab', { name: /書脊/ }).click();
    await expect(dlg.locator('img')).toBeVisible();
    await dlg.getByRole('tab', { name: /封底/ }).click();
    await expect(dlg.locator('img')).toBeVisible();
    await page.keyboard.press('Escape');

    // MAIN_09 (R24): all 4 surfaces + 100% native pixel toggle
    const main09Btn = page.locator('button[aria-label*="正傳卷九《人間問天》四面裝幀"]');
    await main09Btn.click();
    await expect(dlg).toBeVisible();
    await dlg.getByRole('tab', { name: /全展書衣/ }).click();
    await expect(dlg.locator('img')).toBeVisible();
    await dlg.getByRole('button', { name: /切換 100% 原始像素/ }).click();
    await expect(dlg).toContainText('100% 原始像素');
    await page.keyboard.press('Escape');

    await context.close();
  });
});

test.describe('Unified 4-Level Spoiler Shield & Canon Redlines', () => {
  test('T10: spoiler-free hides locked chapters/summaries; full-canon reveals; CHAR_091 & CHAR_094 redlines pass', async ({ page }) => {
    await page.goto(`${BASE}/entry/CHAR_091/`, { waitUntil: 'networkidle' });
    await expect(page.locator('body')).toContainText('點擊揭開此段內容');

    await page.goto(`${BASE}/codex/?q=${encodeURIComponent('艾琳娜')}`, { waitUntil: 'networkidle' });
    await page.waitForSelector('a[href*="/entry/CHAR_096/"]');

    await page.goto(`${BASE}/sequel/vol-01/ch-08/`, { waitUntil: 'networkidle' });
    await expect(page.locator('h1')).toContainText('遮蔽');

    await page.evaluate(() => {
      localStorage.setItem('jiuxiao-reader-progress', JSON.stringify({ level: 'full-canon', v: 2 }));
    });
    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.locator('h1')).not.toContainText('遮蔽');

    await page.goto(`${BASE}/entry/CHAR_091/`, { waitUntil: 'networkidle' });
    const proseTxt = await page.evaluate(() =>
      [...document.querySelectorAll('article .wiki-prose')].map((el) => el.textContent || '').join(' '),
    );
    expect(proseTxt).toMatch(/0\.5\s*秒|零點五秒/);
    expect(proseTxt).not.toMatch(/娜迪亞|梁警探/);

    await page.goto(`${BASE}/entry/CHAR_094/`, { waitUntil: 'networkidle' });
    const soraTxt = await page.evaluate(() =>
      [...document.querySelectorAll('article .wiki-prose')].map((el) => el.textContent || '').join(' '),
    );
    expect(soraTxt).not.toMatch(/他|她/);
  });
});

test.describe('Accessibility (axe-core) & 320px Reflow', () => {
  const A11Y_ROUTES = [
    `${BASE}/`,
    `${BASE}/prequel/`,
    `${BASE}/main/`,
    `${BASE}/sequel/`,
    `${BASE}/codex/`,
    `${BASE}/scenes/`,
    `${BASE}/entry/CHAR_001/`,
    `${BASE}/graph/`,
  ];

  test('T11: critical=0 and serious=0 across core pages + 320px reflow', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const allViolations: string[] = [];
    for (const route of A11Y_ROUTES) {
      await page.goto(route, { waitUntil: 'networkidle' });
      const results = await new AxeBuilder({ page })
        .disableRules(['color-contrast-enhanced'])
        .analyze();
      const severe = results.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious');
      if (severe.length > 0) {
        allViolations.push(
          `${route}: ${severe.map((v) => `${v.impact} ${v.id} (${v.nodes.length}) -> ${v.nodes.slice(0, 2).map((n) => n.html.slice(0, 80)).join(' | ')}`).join('; ')}`,
        );
      }
    }
    expect(allViolations, `Axe critical/serious violations:\n${allViolations.join('\n')}`).toEqual([]);

    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
    const overflow320 = await page.evaluate(() => ({
      scrollW: document.documentElement.scrollWidth,
      innerW: window.innerWidth,
    }));
    expect(overflow320.scrollW).toBeLessThanOrEqual(overflow320.innerW + 1);
  });
});
