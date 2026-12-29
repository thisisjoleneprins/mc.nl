/**
 * Studio + AI-readiness acceptance checks, run against the real server with a
 * fresh database: real saved data and public results, not just screens.
 */
import { spawn } from 'node:child_process';
import { rmSync, existsSync } from 'node:fs';

const BASE = process.argv[2] || 'http://localhost:4610'; // an already-running server with a FRESH database
const results = [];
const ok = (name, cond, extra = '') => results.push(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? '  [' + String(extra).slice(0, 140) + ']' : ''}`);
const server = { kill() {} };
await new Promise((resolve, reject) => {
  const t0 = Date.now();
  (function poll() {
    fetch(BASE + '/').then(resolve).catch(() => {
      if (Date.now() - t0 > 20000) reject(new Error('server did not start'));
      else setTimeout(poll, 300);
    });
  })();
});

/* Cookie-aware fetch helpers */
let cookies = {};
function cookieHeader() {
  return Object.entries(cookies).map(([k, v]) => `${k}=${v}`).join('; ');
}
async function req(path, opts = {}) {
  const res = await fetch(BASE + path, {
    redirect: 'manual',
    ...opts,
    headers: {
      cookie: cookieHeader(),
      ...(opts.method === 'POST' ? { origin: BASE } : {}), // Astro CSRF origin check
      ...(opts.headers ?? {}),
    },
  });
  const setc = res.headers.getSetCookie?.() ?? [];
  for (const c of setc) {
    const [pair] = c.split(';');
    const [k, v] = pair.split('=');
    if (v === '' || /expires=Thu, 01 Jan 1970/i.test(c)) delete cookies[k];
    else cookies[k] = v;
  }
  return res;
}
async function post(path, data, extra = {}) {
  const body = new URLSearchParams(data);
  return req(path, { method: 'POST', body, ...extra });
}
const text = async (r) => await r.text();

/* ---- 1. public pages served, no-JS readable ---- */
{
  const home = await text(await req('/'));
  ok('home is served with published content', home.includes('Sometimes you need a haircut') && home.includes('hero-landing'));
  ok('home keeps confirmed brand names only', home.includes('Kérastase') && home.includes('Moroccanoil'));
  const slogan = 'Sometimes you need a haircut. Sometimes coaching. Sometimes both.';
  const paragraphText = (html, className) => (html.match(new RegExp('<p class="' + className + '"[^>]*>([\\s\\S]*?)</p>'))?.[1] ?? '')
    .replace(/<br\s*\/?\s*>/gi, ' ').replace(/\s+/g, ' ').trim();
  ok('new homepage introduction slogan', home.includes(slogan));
  ok('hero photograph has no caption', !home.includes('class="hero-line"'));
  ok('alternate homepage does not repeat the slogan', !paragraphText(await text(await req('/althome')), 'alt-hero-line'));
  const cards = [...home.matchAll(/<li class="about-card"[^>]*>([\s\S]*?)<\/li>/g)].map(m => m[1]);
  const card = href => cards.find(html => html.includes('href="' + href + '"')) ?? '';
  ok('Philosophy card uses the new client photo', card('/about/philosophy').includes('/images/philosophy-client-'));
  ok('hairstylist card keeps the portrait and new name', card('/about/me').includes('/images/stylist-portrait-light-') && card('/about/me').includes('About the hairstylist'));
  ok('Cut & Coach card uses the salon photo', card('/cut-coach').includes('/images/cut-coach-salon-'));
  ok('Workshops card uses Jette’s portrait', card('/workshops').includes('/images/philosophy-look-'));
  ok('updated Jette hero has landscape and portrait images',
    home.includes('/images/hero-jette-dec29-wide-') && home.includes('/images/hero-jette-dec29-portrait-'));
  ok('new salon party photograph and groups-only copy', home.includes('/images/salon-party-workshops-') && home.includes('for groups of 4 or more, in Amsterdam or within 5 km of the city.'));
  ok('discreet footer email link', home.includes('href="mailto:hello@maisoncoiffure.nl">Say hello</a>'));
  ok('About menu uses new label at the same URL', /href="\/about\/me"[^>]*>\s*About the hairstylist\s*<\/a>/.test(home));
  const coach = await text(await req('/cut-coach'));
  ok('Cut & Coach page uses the same salon photo and booking link', coach.includes('/images/cut-coach-salon-') && coach.includes('/book?service=cut-coach'));
  ok('coaching text and disclosure revised', coach.includes('What to expect') && coach.includes('A real coaching session while I cut or colour your hair') && coach.includes('The one who feels low') && !coach.includes('Coaching isn&#39;t therapy') && !coach.includes('You don&#39;t need a crisis'));
  const profile = await text(await req('/about/me'));
  ok('hairstylist page heading and SEO updated', /<h1[^>]*>\s*About the hairstylist\s*<\/h1>/.test(profile) && profile.includes('<title>About the hairstylist'));
  ok('standalone Philosophy page keeps its existing photo', (await text(await req('/about/philosophy'))).includes('/images/philosophy-look-'));
  ok('workshop detail keeps its own photograph', (await text(await req('/workshops'))).includes('/images/workshop-curls-'));
  ok('alternate homepage uses the new About link wording', /href="\/about\/me"[^>]*>\s*About the hairstylist/.test(await text(await req('/althome'))));
  ok('biography uses new portrait and Amsterdam school', profile.includes('/images/stylist-portrait-dec24-') && profile.includes('Nederlandse Kappersakademie in Amsterdam'));
  const gallery = await text(await req('/gallery'));
  ok('gallery adds three before/after pairs', ['ba-hairtreatment-dec24-before','ba-hairtreatment-dec24-after','ba-colouring-dec24-before','ba-colouring-dec24-after','ba-haircut-treatment-dec24-before','ba-haircut-treatment-dec24-after'].every(id => gallery.includes('/images/' + id + '-')));
  ok('gallery swaps complete examples, not before/after labels', gallery.indexOf('ba-zoe-before-') < gallery.indexOf('ba-connie-before-'));
  ok('gallery adds 3 photos and replaces annotated tile', ['gallery-recent-dec24','gallery-jette-dec24','gallery-frizz-curls-dec24','gallery-5401-dec24'].every(id => gallery.includes('/images/' + id + '-')) && !gallery.includes('/images/ladies-lob-'));
  const contact = await text(await req('/contact'));
  ok('contact uses only the booking CTA and three accessible icons', contact.includes('Book online appointment') && contact.includes('class="contact-icons"') && contact.includes('mailto:hello@maisoncoiffure.nl') && !contact.includes('class="tp-onloc"') && !contact.includes('class="tp-book"'));
  const noindex = /<meta name="robots" content="noindex"/i;
  ok('home stays indexable', !noindex.test(home));
  const checkBooking = async (path) => {
    const res = await req(path);
    const html = await text(res);
    ok(path + ' excludes indexing in headers and HTML', res.status === 200 &&
      res.headers.get('x-robots-tag') === 'noindex' && noindex.test(html));
    return html;
  };
  await checkBooking('/book');
  await checkBooking('/book/');
  const booking = await checkBooking('/book?service=consultation');
  ok('consultation links to a specific hosted event without JS', booking.includes('href="https://cal.com/maisoncoiffure/color-highlight-1st-consult-mandatory-before-any-color-treatment"'));
  ok('booking includes five selectors and a clear add-on', (booking.match(/data-treatment(?: |>|=)/g) || []).length === 5 && booking.includes('after a haircut · +€25 / +€30 / +€35'));
  // Each choice must reserve one matching event, never just part of a bundle.
  const routes = [
    ['style=styling', 'signature-blow-dry', 45],
    ['cut=haircut&extras=finish', 'haircut-signature-blow-dry', 105],
    ['cut=haircut&extras=massage', 'indian-head-massage-39', 85],
    ['extras=cut-coach', 'cut-coach-30-minutes-coaching-haircut-price-40', 90],
    ['colour=roots', 'permanent-color-roots', 90],
    ['colour=permanent', 'permanent-full-color-existing-clients', 145],
    ['colour=semi', 'semi-permanent-color-existing-clients', 85],
    ['colour=toner', 'toner-refresh-your-blonde-or-highlights-existing-clients', 55],
    ['colour=foil-half', 'foil-highlights-toner-half-head-max-25-foils', 180],
    ['colour=foil-three-quarter', 'foil-highlights-toner-three-quarter-head-max-35-foils', 210],
    ['colour=cap-partial', 'cap-highlights-toner-short-hair', 120],
    ['cut=haircut&colour=roots', 'root-touch-up-haircut-existing-clients', 150],
    ['cut=haircut&colour=semi', 'semi-permanent-color-haircut-existing-clients', 160],
    ['cut=haircut&colour=foil-half', 'foil-highlights-haircut-existing-clients', 255],
    ['colour=roots&extras=colour-coach', 'color-coach-30-minutes-coaching-colour-price-40', 135],
    ['care=nourish', 'nourishing-hair-treatment-short-hair-35', 45],
    ['care=nourish', 'nourishing-hair-treatment-medium-length-45', 60, 'Medium'],
    ['care=nourish', 'nourishing-hair-treatment-long-hair-55', 75, 'Long'],
    ['care=curls', 'curl-treatment-short-hair-39', 45],
    ['care=curls', 'curl-treatment-medium-length-49', 60, 'Medium'],
    ['care=curls', 'curl-treatment-long-hair-59', 75, 'Long'],
    ['care=wellaplex', 'wellaplex-bond-treatment-from-49', 75],
  ];
  for (const [query, slug, minutes, size = 'Short'] of routes) {
    const html = await text(await req('/book?' + query + '&visit=returning&length=' + size + '+hair'));
    const link = html.match(/id="cal-link"[^>]*href="([^"]+)"/)?.[1];
    ok('inline event for ' + slug, link?.split('?')[0] === 'https://cal.com/maisoncoiffure/' + slug &&
      html.includes('Appointment · ' + minutes + ' minutes') && html.includes('id="book-cal"'));
  }
  for (const query of ['cut=haircut', 'cut=student', 'cut=teen', 'extras=massage', 'extras=massage-extended', 'extras=coaching', 'extras=intake',
    'care=recovery', 'care=recovery-three', 'care=recovery-five', 'colour=foil-full', 'colour=semi-ends',
    'cut=student&extras=finish', 'care=curls&cut=haircut']) {
    const html = await text(await req('/book?' + query + '&visit=returning&length=Short+hair'));
    ok('request for ' + query, !/id="cal-link"[^>]*href=/.test(html) && html.includes('Send your selection'));
  }
  const first = await text(await req('/book?colour=permanent&visit=first&cut=haircut&length=Long+hair'));
  ok('first-time colour reserves only the consultation', first.includes('Consultation only · 15 minutes') &&
    first.includes('maisoncoiffure/color-highlight-1st-consult') && !first.includes('maisoncoiffure/permanent-full-color'));
  const coachFirst = await text(await req('/book?extras=colour-coach&visit=first'));
  ok('colour coach intent can book consultation first', coachFirst.includes('Consultation only · 15 minutes') && coachFirst.includes('value="colour-coach" selected') && !coachFirst.includes('maisoncoiffure/color-coach-'));
  const coachReturn = await text(await req('/book?extras=colour-coach&visit=returning'));
  ok('returning colour coach needs an agreed treatment', coachReturn.includes('Choose your agreed colour treatment') && !/id="cal-link"[^>]*href=/.test(coachReturn));
  const finishFirst = await text(await req('/book?extras=finish'));
  ok('after-haircut styling selection prompts for haircut', finishFirst.includes('Choose a haircut to add this finish.') && !/id="cal-link"[^>]*href=/.test(finishFirst));
  ok('coaching choice durations', booking.includes('+30 min coaching') && booking.includes('colour time + 30 min') && booking.includes('1–1.5 hours'));
  ok('separate appointment request mailbox preserved', booking.includes('data-email-to="appointment@maisoncoiffure.nl"'));
  const treat = await text(await req('/treatments'));
  ok('catalogue server-rendered with prices', treat.includes('Student haircut') && treat.includes('€35') && treat.includes('From €95'));
  ok('price semantics survive (from / free consultation / surcharge)', treat.includes('From €95') && /Free\s*<small[^>]*>15 min/.test(treat) && treat.includes('+ €12.50'));
  ok('retired Gracefully Grey plan absent from the catalogue', !/Gracefully Grey/.test(treat));
  const party = await text(await req('/workshops/salon-party'));
  ok('salon party page with both venues', party.includes('At your home.') && party.includes('At Maison Coiffure.'));
  const sm = await text(await req('/sitemap.xml'));
  ok('sitemap lists published canonical pages', sm.includes('/treatments/head-massage') && sm.includes('/cut-coach') && sm.includes('<lastmod>'));
  ok('sitemap omits booking page', !/<loc>[^<]*\/book[/?<]/.test(sm));
  ok('robots blocks studio', (await text(await req('/robots.txt'))).includes('Disallow: /studio'));
}

/* ---- 2. studio access control and setup ---- */
{
  const r = await req('/studio');
  ok('studio redirects to first-run setup', r.status === 302 && r.headers.get('location') === '/studio/setup');
  await post('/studio/setup', { name: 'Jolene', email: 'owner@example.com', password: 'correct-horse-mc', confirm: 'correct-horse-mc' });
  const overview = await req('/studio');
  ok('owner account created and signed in', overview.status === 200 && (await text(overview)).includes('Overview'));
}

{
  const path = '/studio/edit/settings:site';
  const settings = await text(await req(path));
  const baseVersion = settings.match(/name="baseVersion" value="(\d+)"/)[1];
  await post(path, { baseVersion, action: 'save', 'f:bookingMode': 'whatsapp' });
  const preview = await text(await req('/book?preview=draft&service=consultation'));
  const published = await text(await req('/book?service=consultation'));
  ok('WhatsApp draft disables calendar only for Studio preview', !preview.includes('id="book-cal"') && preview.includes('data-booking-request') && published.includes('id="book-cal"'));
}

/* ---- 3. edit → draft → preview → publish (homepage heading) ---- */
{
  const editor = await text(await req('/studio/edit/page:home'));
  const baseVersion = editor.match(/name="baseVersion" value="(\d+)"/)[1];
  // Post a save with ALL form values? Only changed paths are applied; unlisted keep draft values.
  await post('/studio/edit/page:home', { baseVersion, action: 'save', 'f:intro.heading': 'A quieter kind of salon.' });
  const publicHome = await text(await req('/'));
  ok('draft change NOT on the public site', publicHome.includes('Sometimes you need a haircut'));
  const previewAnon = cookies; // save
  const draftPrev = await text(await req('/?preview=draft'));
  ok('signed-in draft preview shows the change', draftPrev.includes('A quieter kind of salon.'));
  // publish (two-step)
  const ed2 = await text(await req('/studio/edit/page:home'));
  const v2 = ed2.match(/name="baseVersion" value="(\d+)"/)[1];
  const conf = await post('/studio/edit/page:home', { baseVersion: v2, action: 'publish' });
  ok('publish shows a confirmation step', (await text(conf)).includes('Publish this?'));
  const ed3 = await text(await req('/studio/edit/page:home'));
  const v3 = ed3.match(/name="baseVersion" value="(\d+)"/)[1];
  await post('/studio/edit/page:home', { baseVersion: v3, action: 'publish-confirm' });
  const homeAfter = await text(await req('/'));
  ok('published change is live', homeAfter.includes('A quieter kind of salon.'));
}

/* ---- 4. draft preview requires authorisation ---- */
{
  const saved = { ...cookies };
  cookies = {};
  await post('/studio/edit/page:home', { baseVersion: '1', action: 'save', 'f:intro.heading': 'HACKED' }).then((r) =>
    ok('unauthenticated studio mutation is rejected', r.status === 302 && r.headers.get('location')?.includes('/studio/login'))
  );
  const anonPreview = await text(await req('/?preview=draft'));
  ok('anonymous ?preview=draft serves only published content', anonPreview.includes('A quieter kind of salon.'));
  cookies = saved;
}

/* ---- 5. shared price edit propagates everywhere on publish ---- */
{
  const ed = await text(await req('/studio/edit/service-group:haircuts'));
  const v = ed.match(/name="baseVersion" value="(\d+)"/)[1];
  await post('/studio/edit/service-group:haircuts', { baseVersion: v, action: 'save', 'n:options.0.amount': '36' });
  const treatBefore = await text(await req('/treatments/haircuts'));
  ok('price change stays draft until published', treatBefore.includes('€35') && !treatBefore.includes('€36'));
  const ed2 = await text(await req('/studio/edit/service-group:haircuts'));
  const v2 = ed2.match(/name="baseVersion" value="(\d+)"/)[1];
  const confirm = await text(await post('/studio/edit/service-group:haircuts', { baseVersion: v2, action: 'publish' }));
  ok('shared-record publish lists affected pages', confirm.includes('Used on') && confirm.includes('Haircuts'));
  const ed3 = await text(await req('/studio/edit/service-group:haircuts'));
  const v3 = ed3.match(/name="baseVersion" value="(\d+)"/)[1];
  await post('/studio/edit/service-group:haircuts', { baseVersion: v3, action: 'publish-confirm' });
  const t = await text(await req('/treatments/haircuts'));
  const idx = await text(await req('/treatments'));
  const book = await text(await req('/book'));
  ok('price updates treatment page, catalogue and booking together', t.includes('€36') && idx.includes('€36') && book.includes('€36'));
}

/* ---- 6. price validation: unknown never becomes €0 ---- */
{
  const ed = await text(await req('/studio/edit/service-group:haircuts'));
  const v = ed.match(/name="baseVersion" value="(\d+)"/)[1];
  const res = await text(await post('/studio/edit/service-group:haircuts', { baseVersion: v, action: 'publish', 'n:options.0.amount': '' }));
  ok('publishing a fixed price without an amount is blocked', res.includes('Not ready to publish'));
  const ed2 = await text(await req('/studio/edit/service-group:haircuts'));
  const v2 = ed2.match(/name="baseVersion" value="(\d+)"/)[1];
  await post('/studio/edit/service-group:haircuts', { baseVersion: v2, action: 'save', 'n:options.0.amount': '36' });
}

/* ---- 7. assistant export: auth, published-only, structured prices ---- */
{
  const noAuth = await req('/api/assistant/content/v1');
  ok('assistant export rejects missing token', noAuth.status === 401);
  const settings = await text(await req('/studio/settings'));
  const token = settings.match(/<code class="token"[^>]*>([a-f0-9]{48})<\/code>/)?.[1];
  ok('assistant token visible to owner in settings', Boolean(token));
  const exp = await (await req('/api/assistant/content/v1', { headers: { authorization: `Bearer ${token}` } })).json();
  const haircut = exp.records.find((r) => r.id === 'treatment:haircuts');
  ok('export contains published treatment with structured prices', haircut && haircut.options.some((o) => o.amountEUR === 36 && o.priceType === 'fixed'));
  ok('export preserves from semantics and free prices', exp.records.some((r) => r.options?.some((o) => o.priceType === 'from')) && exp.records.some((r) => r.options?.some((o) => o.amountEUR === 0 && o.priceType === 'fixed')));
  ok('retired Gracefully Grey plan absent from the export', !exp.records.some((r) => r.id === 'service-group:gracefully-grey' && r.state === 'published') && !JSON.stringify(exp).includes('Gracefully Grey Colour Treatment'));
  const dump = JSON.stringify(exp);
  ok('export never contains drafts or internal notes', !dump.includes('HACKED') && !dump.includes('Before-After Images') && !dump.includes('internal'));
  // draft-only change must not appear
  const ed = await text(await req('/studio/edit/treatment:curls'));
  const v = ed.match(/name="baseVersion" value="(\d+)"/)[1];
  await post('/studio/edit/treatment:curls', { baseVersion: v, action: 'save', 'f:summary': 'DRAFT-ONLY-SENTENCE' });
  const exp2 = await (await req('/api/assistant/content/v1', { headers: { authorization: `Bearer ${token}` } })).json();
  ok('unpublished draft text is absent from the export', !JSON.stringify(exp2).includes('DRAFT-ONLY-SENTENCE'));
}

/* ---- 8. unpublish removes everywhere ---- */
{
  const ed = await text(await req('/studio/edit/treatment:head-massage'));
  const v = ed.match(/name="baseVersion" value="(\d+)"/)[1];
  await post('/studio/edit/treatment:head-massage', { baseVersion: v, action: 'unpublish' });
  const page = await req('/treatments/head-massage');
  ok('unpublished treatment returns 404 on the site', page.status === 404);
  const sm = await text(await req('/sitemap.xml'));
  ok('unpublished treatment leaves the sitemap immediately', !sm.includes('/treatments/head-massage'));
  const settings = await text(await req('/studio/settings'));
  const token = settings.match(/<code class="token"[^>]*>([a-f0-9]{48})<\/code>/)?.[1];
  const exp = await (await req('/api/assistant/content/v1', { headers: { authorization: `Bearer ${token}` } })).json();
  const rec = exp.records.find((r) => r.id === 'treatment:head-massage');
  ok('assistant export marks it withdrawn, not active', rec?.state === 'withdrawn');
  // restore
  const ed2 = await text(await req('/studio/edit/treatment:head-massage'));
  const v2 = ed2.match(/name="baseVersion" value="(\d+)"/)[1];
  await post('/studio/edit/treatment:head-massage', { baseVersion: v2, action: 'publish' });
  const ed3 = await text(await req('/studio/edit/treatment:head-massage'));
  const v3 = ed3.match(/name="baseVersion" value="(\d+)"/)[1];
  await post('/studio/edit/treatment:head-massage', { baseVersion: v3, action: 'publish-confirm' });
  ok('republish restores the page', (await req('/treatments/head-massage')).status === 200);
}

/* ---- 9. concurrent edits conflict instead of overwriting ---- */
{
  const ed = await text(await req('/studio/edit/page:philosophy'));
  const v = ed.match(/name="baseVersion" value="(\d+)"/)[1];
  await post('/studio/edit/page:philosophy', { baseVersion: v, action: 'save', 'f:lede': 'First editor version.' });
  const stale = await text(await post('/studio/edit/page:philosophy', { baseVersion: v, action: 'save', 'f:lede': 'Second editor, stale.' }));
  ok('stale save is stopped with both versions preserved', stale.includes('Someone else saved'));
  const ed2 = await text(await req('/studio/edit/page:philosophy'));
  ok('newer draft survived the conflict', ed2.includes('First editor version.'));
}

/* ---- 10. section operations ---- */
{
  const ed = await text(await req('/studio/edit/page:philosophy'));
  const v = ed.match(/name="baseVersion" value="(\d+)"/)[1];
  await post('/studio/edit/page:philosophy', { baseVersion: v, action: '', listop: 'add|sections|-1', addkind: 'quote', 'f:lede': 'First editor version.' });
  const ed2 = await text(await req('/studio/edit/page:philosophy'));
  ok('section added via the library', (ed2.match(/section-card-head/g) || []).length >= 4);
  const v2 = ed2.match(/name="baseVersion" value="(\d+)"/)[1];
  await post('/studio/edit/page:philosophy', { baseVersion: v2, listop: 'toggle|sections|0' });
  const ed3 = await text(await req('/studio/edit/page:philosophy'));
  ok('section hidden (restorable)', ed3.includes('hidden-section'));
  const v3 = ed3.match(/name="baseVersion" value="(\d+)"/)[1];
  await post('/studio/edit/page:philosophy', { baseVersion: v3, listop: 'toggle|sections|0' });
}

/* ---- 11. slug rename creates a redirect ---- */
{
  const ed = await text(await req('/studio/edit/blogpost:none'));
  // create an article
  await post('/studio/list/blogpost', { action: 'create', title: 'Grey hair, gracefully' });
  const ed2 = await text(await req('/studio/edit/blogpost:grey-hair-gracefully'));
  const v2 = ed2.match(/name="baseVersion" value="(\d+)"/)[1];
  await post('/studio/edit/blogpost:grey-hair-gracefully', {
    baseVersion: v2, action: 'save',
    'f:body': 'A first article body.', 'f:author': 'Maison Coiffure', 'f:summary': 'On going grey.',
  });
  const ed3 = await text(await req('/studio/edit/blogpost:grey-hair-gracefully'));
  const v3 = ed3.match(/name="baseVersion" value="(\d+)"/)[1];
  await post('/studio/edit/blogpost:grey-hair-gracefully', { baseVersion: v3, action: 'publish' });
  const ed4 = await text(await req('/studio/edit/blogpost:grey-hair-gracefully'));
  const v4 = ed4.match(/name="baseVersion" value="(\d+)"/)[1];
  await post('/studio/edit/blogpost:grey-hair-gracefully', { baseVersion: v4, action: 'publish-confirm' });
  ok('public blog listing stays retired (301 home)', (await req('/blog')).status === 301);
  ok('published article itself is served at its own address', (await text(await req('/blog/grey-hair-gracefully'))).includes('Grey hair, gracefully'));
  // rename slug
  const ed5 = await text(await req('/studio/edit/blogpost:grey-hair-gracefully'));
  const v5 = ed5.match(/name="baseVersion" value="(\d+)"/)[1];
  await post('/studio/edit/blogpost:grey-hair-gracefully', { baseVersion: v5, action: 'save', 'f:slug': 'gracefully-grey-story' });
  const redir = await req('/blog/grey-hair-gracefully');
  ok('old article address redirects to the new one', redir.status === 301 && redir.headers.get('location') === '/blog/gracefully-grey-story');
}

/* ---- 12. editor role without publishing rights ---- */
{
  await post('/studio/settings', { action: 'invite', name: 'Assistant Editor', email: 'editor@example.com', password: 'drafts-only-pass' });
  const owner = { ...cookies };
  cookies = {};
  await post('/studio/login', { email: 'editor@example.com', password: 'drafts-only-pass' });
  const ed = await text(await req('/studio/edit/page:gallery'));
  ok('editor can open the editor', ed.includes('Gallery'));
  const v = ed.match(/name="baseVersion" value="(\d+)"/)[1];
  await post('/studio/edit/page:gallery', { baseVersion: v, action: 'save', 'f:lede': 'Editor draft lede.' });
  const ed2 = await text(await req('/studio/edit/page:gallery'));
  const v2 = ed2.match(/name="baseVersion" value="(\d+)"/)[1];
  const conf = await text(await post('/studio/edit/page:gallery', { baseVersion: v2, action: 'publish' }));
  ok('draft-only editor cannot publish', conf.includes('ask the owner to publish'));
  ok('gallery lede unchanged on live site', !(await text(await req('/gallery'))).includes('Editor draft lede.'));
  cookies = owner;
}

/* ---- 13. history restore ---- */
{
  const hist = await text(await req('/studio/history/page:philosophy'));
  const firstRev = [...hist.matchAll(/name="rev" value="(\d+)"/g)].at(-1)[1]; // oldest
  await post('/studio/history/page:philosophy', { rev: firstRev });
  const ed = await text(await req('/studio/edit/page:philosophy'));
  ok('restore puts the original version back into the draft', !ed.includes('First editor version.'));
}

/* ---- 14. media upload with sharp ---- */
{
  const { default: sharp } = await import('sharp');
  const png = await sharp({ create: { width: 640, height: 480, channels: 3, background: { r: 91, g: 23, b: 24 } } })
    .png()
    .toBuffer();
  const fd = new FormData();
  fd.set('file', new File([png], 'salon-test.png', { type: 'image/png' }));
  fd.set('alt', 'A plain test image');
  const up = await req('/studio/media', { method: 'POST', body: fd });
  ok('media upload accepted', up.status === 302 && up.headers.get('location')?.includes('/studio/media/salon-test'));
  const loc = up.headers.get('location') ?? '';
  const id = loc.split('/').pop()?.split('?')[0] ?? '';
  const derivative = await req(`/media/${id}-480.webp`);
  ok('web derivative is served', derivative.status === 200 && derivative.headers.get('content-type') === 'image/webp');
  const traversal = await req('/media/..%2F..%2Fmc.db');
  ok('media route refuses anything outside the library', traversal.status === 404);
}

/* ---- 15. studio never indexed, search works ---- */
{
  const r = await req('/studio');
  ok('studio responses carry noindex and no-store', r.headers.get('x-robots-tag') === 'noindex' && r.headers.get('cache-control') === 'no-store');
  const s = await text(await req('/studio/search?q=Gracefully'));
  ok('content search finds records', s.includes('result') && s.includes('Gracefully'));
}

console.log(results.join('\n'));
const fails = results.filter((r) => r.startsWith('FAIL'));
console.log(`\n${results.length - fails.length}/${results.length} passed`);
server.kill();
process.exit(fails.length ? 1 : 0);
