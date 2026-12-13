/**
 * Non-destructive check of a running site against its database. Safe on
 * production: it only reads.
 *
 *   node scripts/db/smoke.mjs <BASE>          (DATABASE_URL from env/.env.local)
 *
 * Proves: the database is reachable and is the one configured, the schema is
 * in place, the site was seeded into it, and pages are rendered from it.
 */
import pg from 'pg';

const BASE = process.argv[2] || 'http://localhost:4321';
for (const f of ['.env.local', '.env']) {
  if (!process.env.DATABASE_URL) try { process.loadEnvFile(f); } catch {}
}
const url = process.env.DATABASE_URL;
if (!url) { console.error('DATABASE_URL not set'); process.exit(2); }

const results = [];
const ok = (name, cond, extra = '') => results.push(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra !== '' ? '  [' + extra + ']' : ''}`);

const client = new pg.Client({ connectionString: url });
await client.connect();
const host = new URL(url).hostname;
const one = async (sql, p = []) => (await client.query(sql, p)).rows[0];

const v = await one('SELECT version() AS v, current_database() AS db');
ok('database reachable', Boolean(v), `${host} / ${v.db} / ${v.v.split(' ').slice(0, 2).join(' ')}`);
ok('database is hosted on Neon', /\.neon\.tech$/.test(host) || process.env.SMOKE_ALLOW_LOCAL === '1', host);

const tables = (await client.query(
  "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY 1"
)).rows.map((r) => r.table_name);
const want = ['config', 'events', 'media', 'media_files', 'records', 'redirects', 'revisions', 'sessions', 'users'];
ok('schema in place (9 tables)', want.every((t) => tables.includes(t)), tables.join(','));

const counts = await one(`SELECT
  (SELECT COUNT(*)::int FROM records) AS records,
  (SELECT COUNT(*)::int FROM records WHERE published IS NOT NULL) AS published,
  (SELECT COUNT(*)::int FROM media) AS media,
  (SELECT COUNT(*)::int FROM redirects) AS redirects,
  (SELECT COUNT(*)::int FROM users) AS users`);
ok('site content seeded into the database', counts.records >= 40 && counts.published >= 40 && counts.media >= 50,
  JSON.stringify(counts));
const rev = await one("SELECT value FROM config WHERE key = 'content_rev'");
const seeded = await one("SELECT value FROM config WHERE key = 'seeded_at'");
ok('content revision + seed time recorded', Boolean(rev && seeded), `content_rev=${rev?.value} seeded_at=${seeded?.value}`);

// Pages rendered from the database: the published homepage heading and a
// published price must appear in the server HTML.
const home = JSON.parse((await one("SELECT published FROM records WHERE id = 'page:home'")).published);
const homeHtml = await (await fetch(BASE + '/')).text();
const heading = home.intro?.heading ?? '';
const esc = (s) => s.replace(/&/g, '&amp;').replace(/'/g, '&#39;').replace(/"/g, '&quot;');
ok('homepage renders the heading stored in the database', heading && (homeHtml.includes(heading) || homeHtml.includes(esc(heading))), heading);

for (const p of ['/treatments', '/gallery', '/contact', '/book', '/workshops', '/sitemap.xml']) {
  const r = await fetch(BASE + p);
  ok(`GET ${p}`, r.status === 200, r.status);
}
const red = (await client.query('SELECT from_path, to_path FROM redirects ORDER BY from_path LIMIT 1')).rows[0];
if (red) {
  const r = await fetch(BASE + red.from_path, { redirect: 'manual' });
  ok('redirect served from the database', r.status === 301 && r.headers.get('location') === red.to_path, `${red.from_path} -> ${r.headers.get('location')}`);
}
const studio = await fetch(BASE + '/studio', { redirect: 'manual' });
ok('Studio is gated', studio.status === 302 && /\/studio\/(setup|login)$/.test(studio.headers.get('location') ?? ''), studio.headers.get('location'));

await client.end();
console.log(results.join('\n'));
const failed = results.filter((r) => r.startsWith('FAIL')).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
