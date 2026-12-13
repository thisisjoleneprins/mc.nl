/**
 * Serves web derivatives of media uploaded through Studio from the database
 * (media_files). Only "<id>-<width>.<ext>" derivatives are reachable; the
 * stored originals are never served. Files never change once written (a new
 * upload gets a new id), so they are cached for a year at the CDN/browser.
 */
import type { APIRoute } from 'astro';
import { q1 } from '../../lib/db';

export const GET: APIRoute = async ({ params }) => {
  const file = String(params.file ?? '');
  if (!/^[a-z0-9-]+-\d+\.(webp|jpg|jpeg|png)$/i.test(file) || file.startsWith('original-')) {
    return new Response('Not found', { status: 404 });
  }
  const row = await q1<{ content_type: string; bytes: Buffer }>(
    'SELECT content_type, bytes FROM media_files WHERE name = $1',
    [file]
  );
  if (!row) return new Response('Not found', { status: 404 });
  return new Response(new Uint8Array(row.bytes), {
    headers: {
      'Content-Type': row.content_type,
      'Content-Length': String(row.bytes.length),
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  });
};
