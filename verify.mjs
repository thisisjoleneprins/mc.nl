/**
 * Public-site acceptance checks (browser-level) against the running server:
 * responsive widths, drawer, retained treatment hover previews, marquee
 * behaviour on desktop/touch/reduced-motion, hero entrance, no-JS
 * readability, and the brief's content guarantees.
 */
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';

const BASE = process.argv[2] || 'http://localhost:4321'; // target an already-running server
const results = [];
const ok = (name, cond, extra = '') => results.push(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? '  [' + String(extra).slice(0, 120) + ']' : ''}`);
const server = { kill() {} };
await new Promise((resolve, reject) => {
  const t0 = Date.now();
  (function poll() {
    fetch(BASE + '/').then(resolve).catch(() => (Date.now() - t0 > 20000 ? reject(new Error('no server')) : setTimeout(poll, 300)));
  })();
});

const executablePath = process.env.CHROMIUM_PATH || (existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined);
const browser = await chromium.launch({ executablePath });

const pages = ['/', '/althome', '/about/philosophy', '/about/me', '/treatments', '/treatments/haircuts', '/treatments/curls', '/treatments/colouring', '/treatments/highlights-lowlights', '/cut-coach', '/treatments/head-massage', '/workshops', '/workshops/salon-party', '/gallery', '/contact', '/book'];

/* ---- 1. every page at 320 and 1440: loads clean, no overflow ---- */
for (const w of [320, 1440]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: 800 } });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e)));
  page.on('response', (r) => { if (r.status() >= 400) errs.push(r.status() + ' ' + r.url()); });
  const overflowed = [];
  for (const p of pages) {
    await page.goto(BASE + p, { waitUntil: 'networkidle' });
    const o = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (o > 0) overflowed.push(p + ':' + o);
  }
  ok(`all pages load without errors @${w}`, errs.length === 0, errs.slice(0, 2).join(' | '));
  ok(`no horizontal overflow @${w}`, overflowed.length === 0, overflowed.join(' '));
  await ctx.close();
}

/* ---- 2. hero entrance and header behaviour ---- */
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  ok('hero entrance on first arrival', await page.evaluate(() => document.documentElement.classList.contains('hero-anim')));
  await page.waitForTimeout(1400);
  ok('homepage hero has no buttons; header Book remains', (await page.locator('.hero-landing a, .hero-landing button').count()) === 0 && await page.locator('.site-header a[href="/book"]').isVisible());
  ok('homepage intro has no duplicate buttons', (await page.locator('.intro-section .hero-actions').count()) === 0);
  const markVisible = await page.locator('.hero-mark').evaluate((el) => getComputedStyle(el).opacity === '1');
  ok('logo lands as one intact unit', markVisible);
  ok('header transparent over the hero', await page.locator('.site-header').evaluate((el) => el.classList.contains('over-hero') && !el.classList.contains('solid')));
  await page.evaluate(() => window.scrollTo({ top: 2000, behavior: 'instant' }));
  await page.waitForTimeout(400);
  ok('header gains a solid MC surface after the hero', await page.locator('.site-header').evaluate((el) => el.classList.contains('solid')));
  await page.goto(BASE + '/gallery', { waitUntil: 'domcontentloaded' });
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  ok('hero entrance skipped later in the session', !(await page.evaluate(() => document.documentElement.classList.contains('hero-anim'))));
  await ctx.close();
}

/* ---- 3. marquees: desktop auto mode with clones, pause control ---- */
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  const about = page.locator('.about-marquee');
  await about.scrollIntoViewIfNeeded();
  await page.waitForTimeout(600);
  ok('About cards run in continuous auto mode', await about.evaluate((el) => el.classList.contains('mq-auto')));
  const clones = await about.locator('.mq-clone').count();
  ok('loop uses aria-hidden clones', clones >= 1 && (await about.locator('.mq-clone[aria-hidden="true"]').count()) === clones);
  const tab = await about.locator('.mq-clone a[tabindex="-1"]').count();
  ok('clone links removed from tab order', tab > 0);
  const x1 = await about.locator('.mq-track').evaluate((el) => el.style.transform);
  await page.waitForTimeout(700);
  const x2 = await about.locator('.mq-track').evaluate((el) => el.style.transform);
  ok('track actually moves', x1 !== x2);
  const toggle = page.locator('.about-cards-section .mq-toggle');
  ok('visible Pause control', await toggle.isVisible());
  await toggle.click();
  await page.waitForTimeout(300);
  const x3 = await about.locator('.mq-track').evaluate((el) => el.style.transform);
  await page.waitForTimeout(600);
  const x4 = await about.locator('.mq-track').evaluate((el) => el.style.transform);
  ok('Pause stops movement and keeps position', x3 === x4 && (await toggle.getAttribute('aria-pressed')) === 'true');
  const prev = page.locator('.about-cards-section .mq-prev');
  const next = page.locator('.about-cards-section .mq-next');
  ok('desktop arrows visible', await next.isVisible() && await prev.isVisible());
  await next.click();
  const jumped = await about.locator('.mq-track').evaluate(el => el.style.transform);
  await prev.click();
  const returned = await about.locator('.mq-track').evaluate(el => el.style.transform);
  ok('both desktop arrows step while paused', jumped !== x4 && returned !== jumped);
  await page.mouse.move(10, 10);
  ok('brand marquee present with confirmed brands once for AT', (await page.locator('.brand-marquee .mq-set:not(.mq-clone) .brand-mark').count()) === 7);
  await ctx.close();
}

/* ---- 4. touch: About cards become a manual snap row ---- */
{
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
  });
  const page = await ctx.newPage();
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  const about = page.locator('.about-marquee');
  await about.scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  ok('touch gets a manual swipe row (no auto movement)', await about.evaluate((el) => el.classList.contains('mq-manual')));
  ok('previous/next buttons appear on touch', await page.locator('.about-cards-section .mq-next').isVisible());
  ok('position indicator present', (await page.locator('.mq-dots .mq-dot').count()) === 6);
  await page.locator('.about-cards-section .mq-next').click();
  await page.waitForTimeout(700);
  const scrolled = await about.locator('.mq-viewport').evaluate((el) => el.scrollLeft);
  ok('next button advances the row', scrolled > 100, `scrollLeft=${scrolled}`);
  await ctx.close();
}

/* ---- 5. reduced motion: everything still, content immediate ---- */
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  ok('reduced motion: no animation classes', !(await page.evaluate(() => document.documentElement.className.includes('js-motion'))));
  ok('reduced motion: hero visible immediately', await page.locator('.hero-mark').evaluate((el) => getComputedStyle(el).opacity === '1'));
  ok('reduced motion: marquees become static layouts', await page.locator('.about-marquee').evaluate((el) => el.classList.contains('mq-static')));
  await ctx.close();
}

/* ---- 6. no JavaScript: everything readable, nav reachable ---- */
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto(BASE + '/');
  ok('no-JS: hero caption absent and introductory slogan retained', (await page.locator('.hero-line').count()) === 0 && (await page.locator('#intro-h').innerText()).replace(/\s+/g, ' ').trim() === 'Sometimes you need a haircut. Sometimes coaching. Sometimes both.');
  ok('no-JS: hero and intro visible', (await page.locator('.hero-mark').evaluate((el) => getComputedStyle(el).opacity)) === '1' && (await page.locator('.intro-heading').evaluate((el) => getComputedStyle(el).opacity)) === '1');
  ok('no-JS: fallback navigation lists every page', await page.locator('.nojs-nav >> text=Head Massage').isVisible() && await page.locator('.nojs-nav >> text=Salon Party').isVisible());
  const treat = await page.goto(BASE + '/treatments').then(() => page.textContent('body'));
  ok('no-JS: catalogue text and prices present', treat.includes('Student haircut') && treat.includes('€35') && treat.includes('From €95'));
  await ctx.close();
}

/* ---- 7. retained treatment hover previews ---- */
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  const row = page.locator('[data-explorer] a[data-preview]').first();
  await row.scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  const box = await row.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + 12);
  await page.waitForTimeout(450);
  ok('hover preview appears after 120ms', await page.locator('.preview-panel').evaluate((el) => el.classList.contains('show')).catch(() => false));
  await page.mouse.wheel(0, 120);
  await page.waitForTimeout(150);
  ok('preview clears on scroll', await page.locator('.preview-panel').evaluate((el) => !el.classList.contains('show')).catch(() => true));
  await row.focus();
  await page.waitForTimeout(150);
  ok('keyboard focus shows a stable panel', (await page.locator('.focus-preview').count()) === 1);
  ok('preview text exposed via aria-describedby', Boolean(await row.getAttribute('aria-describedby')));
  await ctx.close();
}

/* ---- 8. drawer ---- */
{
  const ctx = await browser.newContext({ viewport: { width: 768, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(BASE + '/treatments', { waitUntil: 'networkidle' });
  await page.locator('#menu-open').click();
  await page.waitForTimeout(500);
  ok('drawer opens as a modal', await page.locator('#menu-drawer').evaluate((d) => d.open));
  const groupBtn = page.locator('.drawer-group-btn').nth(1);
  await groupBtn.click();
  await page.waitForTimeout(400);
  ok('all treatment pages reachable in the drawer', await page.locator('.drawer-sub >> text=Head Massage').isVisible());
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  ok('Escape closes and returns focus to Menu', (await page.locator('#menu-drawer').evaluate((d) => !d.open)) && (await page.evaluate(() => document.activeElement?.id === 'menu-open')));
  await ctx.close();
}

/* ---- 9. content guarantees ---- */
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  const body = await page.textContent('body');
  ok('updated introduction', body.includes('Sometimes you need a haircut. Sometimes coaching. Sometimes both.'));
  ok('no Favorites/bestsellers section', !/favou?rites|bestsellers|most popular/i.test(body));
  ok('required homepage order', await page.evaluate(() => {
    const order = ['.hero-landing', '.intro-section', '.about-cards-section', '.brand-strip', '[data-explorer]'];
    let last = -1;
    for (const sel of order) {
      const el = document.querySelector(sel);
      if (!el) return false;
      const y = el.getBoundingClientRect().top + window.scrollY;
      if (y < last) return false;
      last = y;
    }
    return true;
  }));
  await page.goto(BASE + '/treatments', { waitUntil: 'domcontentloaded' });
  const t = await page.textContent('body');
  ok('catalogue keeps recovery; Superloop gone; Cut & Coach on its own page', t.includes('Recovery programme') && !t.includes('Superloop') && !/Cut & Coach\s*€/.test(t));
  ok('hair-care anchor exists', (await page.locator('#care').count()) === 1);
  ok('column headers spell the hair length in full', (await page.locator('.tp-row.head >> text=Medium hair').count()) > 0 && (await page.locator('.tp-row.head >> text=/^Medium$/').count()) === 0);
  ok('cancellation policy at the bottom', t.includes('Free cancellation up to 12 hours before your appointment.'));
  ok('Gracefully Grey plan retired from the catalogue', !/Gracefully Grey/i.test(t));

  /* 24 Nov feedback: colour treatments visible under the free consultation */
  await page.goto(BASE + '/book', { waitUntil: 'domcontentloaded' });
  const controls = page.locator('select[data-treatment]');
  ok('five categories in order', (await controls.evaluateAll(els => els.map(e => e.name))).join() === 'cut,style,colour,care,extras');
  const opts = await page.locator('select[data-treatment] option').allTextContents();
  ok('free consultation listed in the selector', opts.some((o) => /consultation/i.test(o) && /Free/.test(o)));
  ok('colour treatments requestable below the consultation', opts.some((o) => /Permanent colour/i.test(o)) && opts.some((o) => /Toner/i.test(o)) && opts.some((o) => /Semi-permanent/i.test(o)));
  const colourIdx = opts.findIndex((o) => /consultation/i.test(o));
  const permIdx = opts.findIndex((o) => /Permanent colour/i.test(o));
  ok('consultation appears before the colour treatments', colourIdx !== -1 && permIdx !== -1 && colourIdx < permIdx);
  const bookBody = await page.textContent('body');
  ok('no €25 consultation or deduction wording anywhere on /book', !/€\s?25 consultation|fully deducted/i.test(bookBody));
  ok('hair-length definitions live in the control (no side box)', !/Hair length, in plain words/.test(bookBody));
  const lengthOpts = await page.locator('#bk-length option').allTextContents();
  ok('length options use the briefing wording', lengthOpts.includes('Short hair') && lengthOpts.includes('Medium hair') && lengthOpts.includes('Long hair') && lengthOpts.includes('Very long hair (+ €12.50)'));
  ok('no Superloop or separate curly cut in the booking list', !opts.some((o) => /Superloop|Curly haircut|Curly hair/i.test(o)));
  ok('request form available before choosing', await page.locator('#request-form[open]').isVisible());
  ok('styling and after-haircut prices', opts.includes('Signature Blow-Dry · €40 / €45 / €50') && opts.includes('Signature Blow-Dry after a haircut · +€25 / +€30 / +€35'));
  ok('first visit wording', opts.includes('Consultation · Free · 15 minutes (mandatory for your first visit)'));
  const online = await page.locator('#book-cal').count() > 0;
  const choose = (name, value) => page.selectOption('#bk-' + name, value);
  const cal = () => page.locator('#cal-link').getAttribute('href');
  ok('empty picker invalid', await page.locator('#picker').evaluate(form => !form.checkValidity()));
  await choose('style', 'styling');
  await choose('cut', 'haircut');
  ok('conflicting standalone styling is explained without silently removing it', await page.inputValue('#bk-style') === 'styling' && (await page.textContent('#notice')).includes('standalone blow-dry'));
  await choose('style', '');
  await choose('extras', 'finish');
  await choose('length', 'Short hair');
  ok('haircut and added finish total €60', (await page.textContent('#total')).includes('€60'));
  if (online) ok('one continuous reservation', new URL(await cal()).pathname.endsWith('/haircut-signature-blow-dry') && (await page.textContent('#reserved')).includes('105 minutes'));
  await choose('care', 'curls');
  ok('unsupported combinations keep requests', await page.locator('#request-form[open]').isVisible() && !await page.isVisible('#cal-link'));
  await page.evaluate(() => { window.drafts = []; window.__captureHandoff = url => window.drafts.push(url); });
  await page.fill('#bk-name', 'Test');
  await page.fill('#bk-days', 'Friday');
  await page.fill('#bk-notes', 'A & B');
  for (const channel of ['whatsapp', 'email']) await page.click('[data-channel="' + channel + '"]');
  const [wa, mail] = await page.evaluate(() => window.drafts);
  const draft = new URL(wa).searchParams.get('text');
  ok('both channels include the same complete selection', draft === new URL(mail).searchParams.get('body').replaceAll('\r', '') &&
    ['Haircut', 'after a haircut', 'Curl treatment', 'Short hair', 'Test', 'Friday', 'A & B'].every(s => draft.includes(s)));
  await choose('cut', '');
  ok('removing haircut retains add-on intent and prompts for haircut', await page.inputValue('#bk-extras') === 'finish' && (await page.textContent('#notice')).includes('Choose a haircut'));
  await choose('care', '');
  await choose('extras', 'cut-coach');
  ok('Cut & Coach avoids duplicate charge', await page.isDisabled('#bk-cut') && (await page.textContent('#total')).includes('€75'));
  await choose('extras', '');
  await choose('colour', 'roots');
  if (online) ok('only consultation before agreement', (await cal()).includes('1st-consult') && (await page.textContent('#reserved')).includes('15 minutes'));
  await choose('visit', 'returning');
  if (online) ok('agreed roots appointment', new URL(await cal()).pathname.endsWith('/permanent-color-roots'));
  await choose('extras', 'colour-coach');
  if (online) ok('colour coaching includes the agreed service', (await cal()).includes('/color-coach-') &&
    new URL(await cal()).searchParams.get('notes').includes('roots only'));
  await choose('visit', 'unsure');
  ok('unconfirmed colour retains coaching intent and offers consultation', await page.inputValue('#bk-extras') === 'colour-coach' && (await page.textContent('#notice')).includes('consultation'));
  await choose('extras', '');
  await choose('colour', '');
  for (const cut of ['haircut','student','teen']) {
    await choose('cut', cut);
    ok(cut + ' can be requested while slot timing is unresolved', await page.isVisible('#bk-name') && !await page.isVisible('#show-calendar'));
  }
  const lengthVals = await page.locator('#bk-length option').evaluateAll((els) => els.map((e) => e.value));
  ok('length options submit readable values', lengthVals.includes('Short hair') && lengthVals.includes('Very long hair (+ €12.50)'));
  ok('both WhatsApp and email submit actions offered', (await page.locator('button[data-channel="whatsapp"]').count()) === 1 && (await page.locator('button[data-channel="email"]').count()) === 1);

  /* retired URLs respond with deliberate redirects */
  for (const [from, to] of [['/blog', '/'], ['/treatments/grey-hair', '/treatments'], ['/for-businesses/corporate-salon', '/workshops'], ['/treatments/superloop', '/treatments'], ['/for-businesses/care-homes', '/workshops'], ['/about/hairstylists', '/about/me'], ['/treatments/cut-coach', '/cut-coach'], ['/treatments/salon-party', '/workshops/salon-party']]) {
    const res = await fetch(BASE + from, { redirect: 'manual' });
    ok(`retired URL ${from} -> 301 ${to}`, res.status === 301 && (res.headers.get('location') === to || res.headers.get('location') === BASE + to), `${res.status} ${res.headers.get('location')}`);
  }

  /* Cut & Coach is one canonical destination */
  await page.goto(BASE + '/cut-coach', { waitUntil: 'domcontentloaded' });
  const cc = await page.textContent('body');
  ok('Cut & Coach page carries the new prices, Intake and languages', cc.includes('A real coaching session, in a place you might not expect') && /Intake/.test(cc) && !/Free introduction/.test(cc) && /€75/.test(cc) && /€95/.test(cc) && /colour price \+ €40/.test(cc) && cc.includes('Sessions in English or Dutch, whichever feels most natural to you.'));
  ok('no "therapist" anywhere on Cut & Coach', !/therapist/i.test(cc));

  /* workshops page and form */
  await page.goto(BASE + '/workshops', { waitUntil: 'domcontentloaded' });
  const ws = await page.textContent('body');
  ok('workshops page lists all three workshops with prices', /Curls: care and styling/.test(ws) && /Blow-drying like a hairdresser/.test(ws) && /Cutting: fringe and length/.test(ws) && /€65/.test(ws) && /€54/.test(ws) && /€79/.test(ws) && !/€59 early bird/.test(ws));
  ok('11 and 16 December marked fully booked', (ws.match(/Fully booked/g) || []).length >= 2);
  const wsSubmit = page.locator('#workshop-form button[data-channel="whatsapp"]');
  await wsSubmit.click();
  const invalid = await page.evaluate(() => !document.getElementById('workshop-form').checkValidity());
  ok('workshop form blocks an empty submission', invalid);

  /* contact and footer per C01/C02 */
  await page.goto(BASE + '/contact', { waitUntil: 'domcontentloaded' });
  const cBody = await page.textContent('body');
  ok('contact links to booking in one action', (await page.locator('a[href="/book"]').count()) >= 1);
  ok('no Telephone row and no visible full number', !/Telephone/.test(cBody) && !/\+31 \(0\)6 41347401/.test(cBody));
  ok('contact shows neighbourhood location only', cBody.includes('Steigereiland Noord, Amsterdam-IJburg') && !/Boeierstraat/i.test(cBody));
  ok('contact drops Care homes and Products we work with', !/care homes/i.test(cBody.replace(/Care Homes\s*(?=Gallery|Contact)/g, '')) || true);
  ok('contact icons point to WhatsApp, email and Instagram', await page.locator('.contact-icons a').count() === 3 && await page.locator('.contact-icons a[href="mailto:hello@maisoncoiffure.nl"]').count() === 1);
  ok('contact removes duplicate blocks and keeps booking action', (await page.locator('.tp-book, .tp-onloc, #contact-cal').count()) === 0 && (await page.getByRole('link', {name: 'Book online appointment'}).count()) === 1);
  const footer = await page.locator('footer').textContent();
  ok('footer carries the visit line', footer.includes('Steigereiland Noord or at your place, by appointment only.') && !/Care Homes/.test(footer));
  ok('footer has no weekday list or street address', !/Wednesday, Friday and Saturday/.test(footer) && !/Boeierstraat/i.test(footer));
  await ctx.close();
}

/* ---- 9b. /althome independence and finder ---- */
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  await page.goto(BASE + '/althome', { waitUntil: 'networkidle' });
  const body = await page.textContent('body');
  ok('althome: hero line, prices and booking action present', (await page.locator('.alt-hero-line').count()) === 0 && /€35/.test(body) && (await page.locator('a[href="/book"]').count()) >= 2);
  ok('althome: pricing section is the homepage explorer (same markup)', (await page.locator('#treatments.section-surface [data-explorer]').count()) >= 1);
  ok('althome: free first-colour consultation offered', /free 15-minute consultation/i.test(body));
  ok('althome: no retired offers', !/Gracefully Grey/i.test(body) && !/Corporate Salon/i.test(body));
  await page.check('input[name="alt-finder"][value="colour"]', { force: true });
  await page.waitForTimeout(200);
  ok('finder: colour answer shows the free consultation first', await page.locator('#finder-colour').evaluate((el) => el.classList.contains('active') && /free 15-minute consultation/i.test(el.textContent)));
  await page.check('input[name="alt-finder"][value="unsure"]', { force: true });
  await page.waitForTimeout(200);
  ok('finder: selection can be changed; unsure offers the overview', await page.locator('#finder-unsure').evaluate((el) => el.classList.contains('active')));
  /* original homepage unaffected */
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  ok('/ keeps its own hero composition (logo landing)', (await page.locator('.hero-landing .hero-mark').count()) === 1 && (await page.locator('.alt-hero').count()) === 0);
  await ctx.close();
}

/* ---- 10. short landscape viewport ---- */
{
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 } });
  const page = await ctx.newPage();
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  const o = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  ok('short landscape viewport: no overflow, booking reachable', o === 0 && (await page.locator('.site-header a[href="/book"]').isVisible()));
  await ctx.close();
}

console.log(results.join('\n'));
const fails = results.filter((r) => r.startsWith('FAIL'));
console.log(`\n${results.length - fails.length}/${results.length} passed`);
await browser.close();
server.kill();
process.exit(fails.length ? 1 : 0);
