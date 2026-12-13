/**
 * End-to-end persistence check against a running site + its database.
 *
 *   node scripts/db/persist-check.mjs write <BASE>   sign in, publish a marked
 *        change, upload a photo; remembers what it did in a temp file
 *   (restart the server)
 *   node scripts/db/persist-check.mjs read <BASE>    the change, the photo and
 *        the sign-in session must all still be there after the restart
 *
 * Uses the owner account that studio-verify.mjs creates, so run it on a
 * THROWAWAY database branch after studio-verify, never on production.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';

const [phase, BASE = 'http://localhost:4610'] = process.argv.slice(2);
const STATE = join(tmpdir(), 'mc-persist-check.json');
let cookies = {};
const results = [];
const ok = (name, cond, extra = '') => results.push(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? '  [' + extra + ']' : ''}`);

async function req(path, opts = {}) {
  const res = await fetch(BASE + path, {
    redirect: 'manual',
    ...opts,
    headers: {
      cookie: Object.entries(cookies).map(([k, v]) => `${k}=${v}`).join('; '),
      ...(opts.method === 'POST' ? { origin: BASE } : {}),
      ...(opts.headers ?? {}),
    },
  });
  for (const c of res.headers.getSetCookie?.() ?? []) {
    const [k, v] = c.split(';')[0].split('=');
    if (v) cookies[k] = v; else delete cookies[k];
  }
  return res;
}
const post = (path, data) => req(path, { method: 'POST', body: new URLSearchParams(data) });
const version = async (id) => (await (await req(`/studio/edit/${id}`)).text()).match(/name="baseVersion" value="(\d+)"/)[1];

if (phase === 'write') {
  const login = await post('/studio/login', { email: 'owner@example.com', password: 'correct-horse-mc' });
  ok('owner signs in', login.status === 302 && login.headers.get('location') === '/studio');
  const marker = `Persisted ${Date.now().toString(36)}`;
  await post('/studio/edit/page:home', { baseVersion: await version('page:home'), action: 'save', 'f:intro.heading': marker });
  await post('/studio/edit/page:home', { baseVersion: await version('page:home'), action: 'publish' });
  await post('/studio/edit/page:home', { baseVersion: await version('page:home'), action: 'publish-confirm' });
  ok('marked change published', (await (await req('/')).text()).includes(marker));

  const png = await sharp({ create: { width: 900, height: 600, channels: 3, background: '#914827' } }).png().toBuffer();
  const fd = new FormData();
  fd.append('file', new Blob([png], { type: 'image/png' }), 'persist-check.png');
  fd.append('alt', 'Plain terracotta test square');
  const up = await req('/studio/media', { method: 'POST', body: fd });
  const mediaId = (up.headers.get('location') ?? '').match(/\/studio\/media\/([^?]+)/)?.[1];
  ok('photo uploaded', up.status === 302 && Boolean(mediaId), up.headers.get('location') ?? String(up.status));
  writeFileSync(STATE, JSON.stringify({ marker, mediaId, cookies }));
} else if (phase === 'read') {
  const s = JSON.parse(readFileSync(STATE, 'utf8'));
  cookies = s.cookies;
  ok('published change survived the restart', (await (await req('/')).text()).includes(s.marker), s.marker);
  const studio = await req('/studio');
  ok('sign-in session survived the restart', studio.status === 200);
  const img = await req(`/media/${s.mediaId}-480.webp`);
  const bytes = Buffer.from(await img.arrayBuffer());
  ok('uploaded photo served from the database after the restart',
    img.status === 200 && img.headers.get('content-type') === 'image/webp' && bytes.length > 100, `${img.status} ${bytes.length} bytes`);
  const meta = await sharp(bytes).metadata();
  ok('served derivative is the 480px web copy', meta.width === 480, `${meta.width}x${meta.height}`);
  const orig = await req(`/media/original-${s.mediaId}.png`);
  ok('stored original is never served publicly', orig.status === 404);
} else {
  console.error('usage: persist-check.mjs write|read <BASE>');
  process.exit(2);
}

console.log(results.join('\n'));
const failed = results.filter((r) => r.startsWith('FAIL')).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
