/**
 * Apply the database schema (src/lib/schema.ts) using the DIRECT connection
 * (DATABASE_URL_UNPOOLED, falling back to DATABASE_URL). Idempotent; the site
 * also applies it automatically on start, so this is for deliberate runs.
 *   npm run db:migrate
 */
import pg from 'pg';
import { readFileSync } from 'node:fs';

for (const f of ['.env.local', '.env']) {
  if (!process.env.DATABASE_URL) try { process.loadEnvFile(f); } catch {}
}
const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!url) { console.error('DATABASE_URL not set (run `neon env pull`).'); process.exit(2); }
const src = readFileSync(new URL('../../src/lib/schema.ts', import.meta.url), 'utf8');
const start = src.indexOf('SCHEMA_SQL = `') + 'SCHEMA_SQL = `'.length;
const sql = src.slice(start, src.lastIndexOf('`'));
const client = new pg.Client({ connectionString: url });
await client.connect();
await client.query(sql);
const { rows } = await client.query("SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY 1");
console.log(`Schema applied on ${new URL(url).hostname}: ${rows.map((r) => r.table_name).join(', ')}`);
await client.end();
