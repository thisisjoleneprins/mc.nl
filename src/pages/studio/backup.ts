/** Owner backup: full content export as JSON (records, revisions, media
 *  registry, redirects, events, settings). Uploaded photo files are listed
 *  (name, type, size); their bytes stay in the database, which Neon backs up
 *  with point-in-time restore. Assistant token and user passwords are never
 *  included. */
import type { APIRoute } from 'astro';
import { q } from '../../lib/db';

export const GET: APIRoute = async ({ locals }) => {
  const user = (locals as any).user;
  if (!user || user.role !== 'owner') return new Response('Owner only', { status: 403 });
  const [records, revisions, media, mediaFiles, redirects, events, config] = await Promise.all([
    q('SELECT * FROM records ORDER BY id'),
    q('SELECT * FROM revisions ORDER BY rev_id'),
    q('SELECT * FROM media ORDER BY id'),
    q('SELECT name, media_id, content_type, octet_length(bytes) AS bytes, created_at FROM media_files ORDER BY name'),
    q('SELECT * FROM redirects ORDER BY from_path'),
    q('SELECT * FROM events ORDER BY ev_id'),
    q("SELECT key, value FROM config WHERE key NOT IN ('assistant_token') ORDER BY key"),
  ]);
  const dump = { exportedAt: new Date().toISOString(), records, revisions, media, mediaFiles, redirects, events, config };
  return new Response(JSON.stringify(dump, null, 1), {
    headers: {
      'Content-Type': 'application/json',
      'Content-Disposition': `attachment; filename="maison-coiffure-content-${new Date().toISOString().slice(0, 10)}.json"`,
    },
  });
};
