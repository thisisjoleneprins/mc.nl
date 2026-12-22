/**
 * First-time visitor walkthroughs (24 Nov feedback §4 + althome brief):
 * scripted end-to-end journeys with logged steps, observed outcomes and
 * handoff payload capture (WhatsApp URL / mailto draft), desktop and phone.
 */
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';

const BASE = process.argv[2] || 'http://localhost:4321';
const OUT = process.argv[3] || '/home/claude/evidence/journeys';
mkdirSync(OUT, { recursive: true });
const log = [];
const say = (s) => { log.push(s); console.log(s); };

const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });

async function fresh(viewport, touch = false) {
  const ctx = await browser.newContext({ viewport, isMobile: touch, hasTouch: touch });
  const page = await ctx.newPage();
  await page.addInitScript(() => {
    window.__handoffs = [];
    window.__captureHandoff = (url) => { window.__handoffs.push(String(url)); };
    window.open = (url) => { window.__handoffs.push(String(url)); return null; };
  });
  return { ctx, page };
}

async function grabHandoff(page) {
  return page.evaluate(() => window.__handoffs.slice(-1)[0] ?? null);
}

/* 1 · "I just want a haircut." Home → treatment → length → book (desktop) */
{
  const { ctx, page } = await fresh({ width: 1440, height: 900 });
  const t0 = Date.now();
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await page.addStyleTag({ content: 'astro-dev-toolbar{display:none !important}' });
  await page.waitForTimeout(2600);
  await page.click('.explorer-link >> text=Haircuts');
  await page.waitForLoadState('networkidle');
  const hasPrice = (await page.textContent('body')).includes('€35');
  await page.evaluate(async () => { const h = document.body.scrollHeight; for (let y = 0; y < h; y += 700) { window.scrollTo({ top: y, behavior: 'instant' }); await new Promise((r) => setTimeout(r, 40)); } });
  await page.waitForTimeout(500);
  await page.locator('header .compact-book').click(); // the ever-present Book action
  await page.waitForLoadState('networkidle');
  await page.selectOption('#bk-cut', 'haircut');
  await page.selectOption('#bk-length', 'Medium hair');
  if (await page.locator('#request-form:not([open])').count()) await page.click('#request-form summary');
  await page.fill('#bk-name', 'Testje de Proef');
  await page.fill('#bk-days', 'Friday afternoon');
  await page.click('button[data-channel="whatsapp"]');
  await page.waitForTimeout(400);
  const handoff = await grabHandoff(page);
  const decoded = handoff ? decodeURIComponent(handoff) : '';
  say(`J1 haircut journey: price visible=${hasPrice}; handoff captured=${Boolean(handoff)}; service+length+name survive=${decoded.includes('Haircut · €35') && decoded.includes('Medium hair') && decoded.includes('Testje de Proef')}; elapsed=${((Date.now() - t0) / 1000).toFixed(1)}s`);
  writeFileSync(`${OUT}/j1-whatsapp-payload.txt`, decoded);
  await page.screenshot({ path: `${OUT}/j1-book-filled--desktop.png` });
  await ctx.close();
}

/* 2 · "First colour appointment." Treatments → colouring → free consultation discoverable before request */
{
  const { ctx, page } = await fresh({ width: 1440, height: 900 });
  await page.goto(BASE + '/treatments/colouring', { waitUntil: 'networkidle' });
  const body = await page.textContent('body');
  const guidance = /free 15-minute colour consultation/i.test(body);
  await page.click('text=Book a free colour consultation >> nth=0');
  await page.waitForTimeout(600);
  const url = page.url();
  say(`J2 first colour: free-consultation guidance on page=${guidance}; CTA leads to=${url}`);
  const opt = await page.locator('#bk-colour option:checked').textContent();
  if (await page.locator('#request-form:not([open])').count()) await page.click('#request-form summary');
  await page.fill('#bk-name', 'Nieuwe Kleurklant');
  await page.click('button[data-channel="whatsapp"]');
  await page.waitForTimeout(300);
  const handoff = decodeURIComponent((await grabHandoff(page)) ?? '');
  say(`J2 request: option="${opt.trim()}"; €0 survives into request=${handoff.includes('Free · 15 minutes')}`);
  writeFileSync(`${OUT}/j2-consultation-payload.txt`, handoff);
  await ctx.close();
}

/* 3 · "Returning client wants toner / demi-type colour." */
{
  const { ctx, page } = await fresh({ width: 1440, height: 900 });
  await page.goto(BASE + '/treatments/colouring', { waitUntil: 'networkidle' });
  const pageText = await page.textContent('body');
  const tonerShown = pageText.includes('Toner') && pageText.includes('From €30');
  await page.goto(BASE + '/book', { waitUntil: 'networkidle' });
  await page.selectOption('#bk-length', 'Short hair');
  for (const id of ['toner', 'semi-ends', 'roots']) {
    await page.selectOption('#bk-colour', id);
    await page.selectOption('#bk-visit', 'returning');
    const summary = await page.textContent('#lines');
    say(`J3 returning colour: ${id} has starting price: ${summary.includes('From €')}`);
  }
  say(`J3 toner price on overview page=${tonerShown}`);
  await ctx.close();
}

/* 4 · "Curious about coaching." Hero, menu and treatments entries all → one canonical page */
{
  const { ctx, page } = await fresh({ width: 1440, height: 900 });
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2600);
  await page.click('.intro-section a[href="/cut-coach"]');
  await page.waitForLoadState('networkidle');
  const fromHero = page.url();
  await page.click('#menu-open');
  await page.waitForTimeout(500);
  await page.click('.drawer-nav > ul > li > a[href="/cut-coach"]');
  await page.waitForLoadState('networkidle');
  const fromMenu = page.url();
  await page.goto(BASE + '/treatments', { waitUntil: 'networkidle' });
  await page.locator('a[href="/cut-coach"]:visible').first().click();
  await page.waitForLoadState('networkidle');
  const fromTreatments = page.url();
  const same = fromHero === fromMenu && fromMenu === fromTreatments && fromHero.endsWith('/cut-coach');
  say(`J4 coaching entries converge on one canonical page=${same} (${fromHero})`);
  const cta = await page.locator('text=Book a Cut & Coach appointment').first().getAttribute('href');
  say(`J4 booking action on page -> ${cta}`);
  await ctx.close();
}

/* 5 · "Book a workshop." invalid then valid request */
{
  const { ctx, page } = await fresh({ width: 1440, height: 900 });
  await page.goto(BASE + '/workshops', { waitUntil: 'networkidle' });
  await page.click('#workshop-form button[data-channel="whatsapp"]');
  const invalid = await page.evaluate(() => !document.getElementById('workshop-form').checkValidity());
  const kept = await page.evaluate(() => document.getElementById('ws-date').value === '');
  await page.selectOption('#ws-which', { index: 1 });
  await page.fill('#ws-date', 'Friday 11 December, morning');
  await page.fill('#ws-name', 'Testje de Proef');
  await page.fill('#ws-reply', 'testje@example.com');
  await page.selectOption('#ws-lang', 'English');
  await page.fill('#ws-notes', 'Côte & crème — multi\nline note');
  await page.click('#workshop-form button[data-channel="whatsapp"]');
  await page.waitForTimeout(300);
  const handoff = decodeURIComponent((await grabHandoff(page)) ?? '');
  say(`J5 workshops: empty submission blocked=${invalid}; valid request carries workshop+date+language=${handoff.includes('Curls: care and styling') && handoff.includes('Friday 11 December') && handoff.includes('English') && handoff.includes('Côte & crème')}`);
  writeFileSync(`${OUT}/j5-workshop-payload.txt`, handoff);
  await page.screenshot({ path: `${OUT}/j5-workshop-filled--desktop.png` });
  await ctx.close();
}

/* 6 · "I prefer email." Same booking via the email channel, accents + Cut & Coach + multiline */
{
  const { ctx, page } = await fresh({ width: 1440, height: 900 });
  await page.goto(BASE + '/book', { waitUntil: 'networkidle' });
  await page.selectOption('#bk-extras', 'cut-coach');
  await page.selectOption('#bk-length', 'Long hair');
  if (await page.locator('#request-form:not([open])').count()) await page.click('#request-form summary');
  await page.fill('#bk-name', 'Renée Dubois-Çelik');
  await page.fill('#bk-days', 'wednesday ánd friday');
  await page.fill('#bk-notes', 'Notes & questions:\nline two with ümlaut');
  await page.click('button[data-channel="email"]');
  await page.waitForTimeout(300);
  const mail = await grabHandoff(page);
  const dec = mail ? decodeURIComponent(mail) : '';
  const good = Boolean(mail && mail.startsWith('mailto:appointment@maisoncoiffure.nl')) &&
    dec.includes('Cut & Coach') && dec.includes('Renée Dubois-Çelik') && dec.includes('ümlaut') && /%0D%0A|\r\n/.test(mail + dec);
  say(`J6 email channel: mailto draft to appointments mailbox with service, accents and multiline notes preserved=${good}`);
  writeFileSync(`${OUT}/j6-mailto-payload.txt`, String(dec));
  await page.screenshot({ path: `${OUT}/j6-book-email--desktop.png` });
  await ctx.close();
}

/* 7 · "Where do I go? Can I walk in?" footer + contact agree; no street address */
{
  const { ctx, page } = await fresh({ width: 390, height: 844 }, true);
  await page.goto(BASE + '/contact', { waitUntil: 'networkidle' });
  const c = await page.textContent('body');
  const noAddr = !/Boeierstraat/i.test(c);
  const compatible = c.includes('Steigereiland Noord, Amsterdam-IJburg') && c.includes('Steigereiland Noord or at your place, by appointment only.');
  await page.click('.tp-main a.btn[href="/book"]');
  await page.waitForLoadState('networkidle');
  say(`J7 location: contact+footer compatible neighbourhood wording=${compatible}; street address absent=${noAddr}; contact->booking in one action=${page.url().endsWith('/book')}`);
  await ctx.close();
}

/* 8 · althome first-minute haircut journey, desktop + phone */
for (const [tag, vp, touch] of [['desktop', { width: 1440, height: 900 }, false], ['phone', { width: 390, height: 844 }, true]]) {
  const { ctx, page } = await fresh(vp, touch);
  const t0 = Date.now();
  await page.goto(BASE + '/althome', { waitUntil: 'networkidle' });
  await page.addStyleTag({ content: 'astro-dev-toolbar{display:none !important}' });
  // find a haircut + price
  await page.locator('#treatments').scrollIntoViewIfNeeded();
  await page.check('input[name="alt-finder"][value="haircut"]', { force: true });
  const priceVisible = await page.locator('#finder-haircut').isVisible() && /€35/.test(await page.locator('#finder-haircut').textContent());
  // see an example
  await page.locator('.alt-pair').scrollIntoViewIfNeeded();
  const exampleVisible = await page.locator('.alt-pair').isVisible();
  // reach the request with the haircut carried over
  await page.locator('#finder-haircut a:has-text("Request this")').first().click();
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(600);
  const preselected = await page.locator('#bk-cut').inputValue();
  const secs = ((Date.now() - t0) / 1000).toFixed(1);
  say(`J8 althome first-minute (${tag}): price visible=${priceVisible}; example visible=${exampleVisible}; reached /book with haircut preselected=${preselected === 'haircut'}; elapsed=${secs}s (implementer walkthrough, not an observed customer test)`);
  if (tag === 'phone') await page.screenshot({ path: `${OUT}/j8-book-preselected--phone.png` });
  await ctx.close();
}

/* 9 · althome route independence */
{
  const { ctx, page } = await fresh({ width: 1440, height: 900 });
  await page.goto(BASE + '/althome', { waitUntil: 'networkidle' });
  await page.reload({ waitUntil: 'networkidle' });
  const altOk = (await page.locator('.alt-hero').count()) === 1;
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await page.reload({ waitUntil: 'networkidle' });
  const homeOk = (await page.locator('.hero-landing').count()) === 1 && (await page.locator('.alt-hero').count()) === 0;
  const logoHref = await page.locator('header .brand').first().getAttribute('href');
  say(`J9 route independence: /althome renders own composition after refresh=${altOk}; / keeps original composition=${homeOk}; logo still points to /=${logoHref === '/'}`);
  await ctx.close();
}

await browser.close();
writeFileSync(`${OUT}/journeys-log.txt`, log.join('\n'));
console.log('\nDONE');
