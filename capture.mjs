/**
 * Before/after capture harness for the 24 Nov feedback work.
 * Usage: node capture.mjs <outdir> [baseURL]
 * Captures a fixed set of named views at 1440x900 and 390x844 CSS px.
 */
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';

const OUT = process.argv[2];
const BASE = process.argv[3] || 'http://localhost:4321';
mkdirSync(OUT, { recursive: true });

const log = [];
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });

async function settle(page) {
  await page.addStyleTag({ content: 'astro-dev-toolbar{display:none !important}' }).catch(() => {});
  await page.waitForTimeout(400);
}

/** scroll the whole page once so lazy reveals fire, then back */
async function warm(page) {
  await page.evaluate(async () => {
    const h = document.body.scrollHeight;
    for (let y = 0; y < h; y += 600) { window.scrollTo({ top: y, behavior: 'instant' }); await new Promise(r => setTimeout(r, 40)); }
    window.scrollTo({ top: 0, behavior: 'instant' });
  });
  await page.waitForTimeout(500);
}

const VIEWPORTS = [
  { tag: 'desktop', width: 1440, height: 900 },
  { tag: 'phone', width: 390, height: 844 },
];

/* Each view: id, url, and a prep(page) that returns list of {suffix, fullPage?, clip?} shots */
const VIEWS = [
  {
    id: 'home', url: '/', shots: async (page, tag) => {
      await page.waitForTimeout(tag === 'desktop' ? 3400 : 2400); // hero entrance
      await page.screenshot({ path: `${OUT}/home-hero--${tag}.png` });
      await warm(page);
      await page.screenshot({ path: `${OUT}/home-full--${tag}.png`, fullPage: true });
      // photo strip = about cards track
      await page.evaluate(() => document.querySelector('.about-cards, .cards-track, [data-cards]')?.scrollIntoView({ behavior: 'instant', block: 'center' }));
      await page.waitForTimeout(600);
      await page.screenshot({ path: `${OUT}/home-cards--${tag}.png` });
      // recent work grid
      await page.evaluate(() => { const els = [...document.querySelectorAll('h2')]; els.find(h => /recent work/i.test(h.textContent))?.scrollIntoView({ behavior: 'instant', block: 'start' }); window.scrollBy({ top: -80, behavior: 'instant' }); });
      await page.waitForTimeout(600);
      await page.screenshot({ path: `${OUT}/home-recent-work--${tag}.png` });
    },
  },
  {
    id: 'drawer', url: '/', shots: async (page, tag) => {
      await page.waitForTimeout(1200);
      await page.click('.menu-btn, [data-drawer-open], button:has-text("Menu")').catch(() => {});
      await page.waitForTimeout(700);
      await page.screenshot({ path: `${OUT}/drawer-top--${tag}.png` });
      // expand every group (About, Treatments disclosure)
      const btns = await page.$$('.drawer-group-btn');
      for (const b of btns) { await b.click().catch(() => {}); await page.waitForTimeout(350); }
      await page.screenshot({ path: `${OUT}/drawer-expanded--${tag}.png` });
      await page.evaluate(() => { const d = document.querySelector('.drawer-inner'); if (d) d.scrollTop = d.scrollHeight; });
      await page.waitForTimeout(400);
      await page.screenshot({ path: `${OUT}/drawer-bottom--${tag}.png` });
    },
  },
  { id: 'philosophy', url: '/about/philosophy', shots: std('philosophy') },
  { id: 'hairstylist', url: '/about/hairstylists', shots: async (page, tag) => {
      await warm(page);
      await page.screenshot({ path: `${OUT}/hairstylist-full--${tag}.png`, fullPage: true });
      await page.evaluate(() => { const els = [...document.querySelectorAll('h4,h3,b,strong')]; els.find(h => /specialt/i.test(h.textContent))?.scrollIntoView({ behavior: 'instant', block: 'center' }); });
      await page.waitForTimeout(500);
      await page.screenshot({ path: `${OUT}/hairstylist-specialties--${tag}.png` });
  } },
  { id: 'treatments', url: '/treatments', shots: std('treatments') },
  { id: 'colouring', url: '/treatments/colouring', shots: std('treatment-colouring') },
  { id: 'greyhair', url: '/treatments/grey-hair', shots: std('treatment-grey-hair') },
  {
    id: 'book', url: '/book', shots: async (page, tag) => {
      await warm(page);
      await page.screenshot({ path: `${OUT}/book-full--${tag}.png`, fullPage: true });
      await page.evaluate(() => document.querySelector('#bk-cut')?.scrollIntoView({ behavior: 'instant', block: 'center' }));
      await page.waitForTimeout(400);
      await page.screenshot({ path: `${OUT}/book-form--${tag}.png` });
      // hair-length control + any adjacent help
      await page.evaluate(() => document.querySelector('#bk-length')?.scrollIntoView({ behavior: 'instant', block: 'center' }));
      await page.waitForTimeout(400);
      await page.screenshot({ path: `${OUT}/book-length--${tag}.png` });
      // submission area
      await page.evaluate(() => document.querySelector('[data-wa-form] button[type=submit], form button[type=submit]')?.scrollIntoView({ behavior: 'instant', block: 'center' }));
      await page.waitForTimeout(400);
      await page.screenshot({ path: `${OUT}/book-submit--${tag}.png` });
      // record the full selector contents as a rendered list (native popup can't be screenshotted)
      const options = await page.evaluate(() => {
        return [...document.querySelectorAll('[data-treatment]')].flatMap(sel => [
          '## ' + sel.labels[0].textContent, ...[...sel.options].map(o => '- ' + o.textContent.trim())
        ]);
      });
      writeFileSync(`${OUT}/book-selector-options--${tag}.txt`, options.join('\n'));
    },
  },
  { id: 'contact', url: '/contact', shots: async (page, tag) => {
      await warm(page);
      await page.screenshot({ path: `${OUT}/contact-full--${tag}.png`, fullPage: true });
  } },
  { id: 'gallery', url: '/gallery', shots: std('gallery') },
  { id: 'blog', url: '/blog', shots: std('blog') },
  { id: 'corporate', url: '/for-businesses/corporate-salon', shots: std('for-businesses-corporate') },
  { id: 'carehomes', url: '/for-businesses/care-homes', shots: std('for-businesses-care-homes') },
  { id: 'footer', url: '/', shots: async (page, tag) => {
      await warm(page);
      await page.evaluate(() => document.querySelector('footer')?.scrollIntoView({ behavior: 'instant', block: 'end' }));
      await page.waitForTimeout(500);
      await page.screenshot({ path: `${OUT}/footer--${tag}.png` });
  } },
  { id: 'cutcoach', url: '/treatments/cut-coach', shots: std('cut-coach'), allow404: true },
  { id: 'workshops', url: '/workshops', shots: std('workshops'), allow404: true },
  { id: 'althome', url: '/althome', shots: async (page, tag) => {
      await page.waitForTimeout(1500);
      await page.screenshot({ path: `${OUT}/althome-hero--${tag}.png` });
      await warm(page);
      await page.screenshot({ path: `${OUT}/althome-full--${tag}.png`, fullPage: true });
  }, allow404: true },
];

function std(name) {
  return async (page, tag) => {
    await warm(page);
    await page.screenshot({ path: `${OUT}/${name}--${tag}.png`, fullPage: true });
  };
}

for (const vp of VIEWPORTS) {
  const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 1, isMobile: vp.tag === 'phone', hasTouch: vp.tag === 'phone' });
  const page = await ctx.newPage();
  for (const view of VIEWS) {
    const resp = await page.goto(BASE + view.url, { waitUntil: 'networkidle' }).catch((e) => { log.push(`${view.id} ${vp.tag}: NAV FAIL ${e.message}`); return null; });
    if (!resp) continue;
    const status = resp.status();
    log.push(`${view.id} ${vp.tag}: HTTP ${status}`);
    if (status >= 400 && view.allow404) {
      await settle(page);
      await page.screenshot({ path: `${OUT}/${view.id}-status${status}--${vp.tag}.png` });
      continue;
    }
    await settle(page);
    try { await view.shots(page, vp.tag); } catch (e) { log.push(`${view.id} ${vp.tag}: SHOT FAIL ${e.message}`); }
  }
  await ctx.close();
}
await browser.close();
writeFileSync(`${OUT}/capture-log.txt`, log.join('\n'));
console.log(log.join('\n'));
