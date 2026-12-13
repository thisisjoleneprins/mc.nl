/**
 * Empty a THROWAWAY Neon branch so the acceptance suite starts from a fresh
 * database. Refuses to touch the database configured in .env.local (the
 * production branch) and requires the branch URL to be passed explicitly.
 *   node scripts/db/reset-branch.mjs "<throwaway branch connection string>"
 */
import pg from 'pg';

const target = process.argv[2];
if (!target) { console.error('usage: reset-branch.mjs <connection string>'); process.exit(2); }
const saved = process.env.DATABASE_URL;
delete process.env.DATABASE_URL;
for (const f of ['.env.local', '.env']) try { process.loadEnvFile(f); } catch {}
const prod = [process.env.DATABASE_URL, process.env.DATABASE_URL_UNPOOLED].filter(Boolean).map((u) => new URL(u).hostname.replace('-pooler', ''));
process.env.DATABASE_URL = saved;
const host = new URL(target).hostname.replace('-pooler', '');
if (prod.includes(host)) { console.error(`Refusing: ${host} is the database in .env.local.`); process.exit(3); }
const client = new pg.Client({ connectionString: target });
await client.connect();
await client.query(`DROP TABLE IF EXISTS media_files, sessions, revisions, events, redirects, config, media, records, users CASCADE`);
console.log(`Emptied throwaway branch database on ${host}`);
await client.end();
