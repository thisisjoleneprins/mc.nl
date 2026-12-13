/**
 * Shared content records: the single source for the public site, Studio and
 * the assistant export. Every record keeps a private draft and an explicitly
 * published version, a full revision history, and change events that drive
 * freshness reporting. Public rendering reads ONLY published content unless
 * an authorised Studio session asks for a draft preview.
 */
import { tx, q, q1, now, snapRecords, snapRecord, snapMedia, snapMediaById, type RecordRow, type MediaRow, type Queryable } from './db';
export type { MediaRow } from './db';

export interface ContentRecord<T = any> {
  id: string;
  type: string;
  title: string;
  draft: T;
  published: T | null;
  draft_version: number;
  published_version: number;
  ever_published: number;
  updated_at: string;
  updated_by: string;
}

export type Mode = 'published' | 'draft';

function parse<T>(row: RecordRow | undefined | null): ContentRecord<T> | null {
  if (!row) return null;
  return {
    ...row,
    draft: JSON.parse(row.draft),
    published: row.published ? JSON.parse(row.published) : null,
  };
}

/* Reads come from the per-instance snapshot (kept current by the middleware). */

export function getRecord<T = any>(id: string): ContentRecord<T> | null {
  return parse<T>(snapRecord(id));
}

/** Content for public rendering: published, or the draft in preview mode. */
export function getContent<T = any>(id: string, mode: Mode = 'published'): T | null {
  const rec = getRecord<T>(id);
  if (!rec) return null;
  if (mode === 'draft') return rec.draft;
  return rec.published;
}

export function listRecords<T = any>(type: string): ContentRecord<T>[] {
  return snapRecords()
    .filter((r) => r.type === type)
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    .map((r) => parse<T>(r)!);
}

async function addRevision(c: Queryable, id: string, version: number, action: string, data: unknown, editor: string) {
  await c.query(
    'INSERT INTO revisions(record_id, version, action, json, editor, created_at) VALUES($1,$2,$3,$4,$5,$6)',
    [id, version, action, typeof data === 'string' ? data : JSON.stringify(data), editor, now()]
  );
}

async function addEvent(c: Queryable, kind: string, id: string) {
  await c.query('INSERT INTO events(kind, record_id, at) VALUES($1,$2,$3)', [kind, id, now()]);
}

/** Insert a record inside an existing transaction (used by the seed). */
export async function insertRecord(
  c: Queryable, id: string, type: string, title: string, data: any, editor: string, publish: boolean
): Promise<void> {
  const json = JSON.stringify(data);
  await c.query(
    `INSERT INTO records(id, type, title, draft, published, draft_version, published_version, ever_published, updated_at, updated_by)
     VALUES($1,$2,$3,$4,$5,1,$6,$7,$8,$9)`,
    [id, type, title, json, publish ? json : null, publish ? 1 : 0, publish ? 1 : 0, now(), editor]
  );
  await addRevision(c, id, 1, 'create', json, editor);
  if (publish) await addEvent(c, 'publish', id);
}

export async function createRecord(id: string, type: string, title: string, data: any, editor = 'seed'): Promise<void> {
  await tx((c) => insertRecord(c, id, type, title, data, editor, false));
}

export class VersionConflictError extends Error {
  current: ContentRecord;
  constructor(current: ContentRecord) {
    super('This content was changed by someone else while you were editing.');
    this.current = current;
  }
}

/** Save a draft. baseVersion must match the current draft_version, otherwise
 *  the newer work is preserved and a conflict is raised (both drafts survive:
 *  the caller still holds the submitted values). The check and the write are
 *  one atomic UPDATE, so two editors on different servers cannot both win. */
export async function saveDraft(
  id: string, data: any, editor: string, baseVersion: number, title?: string
): Promise<ContentRecord> {
  try {
    await tx(async (c) => {
      const json = JSON.stringify(data);
      const res = await c.query(
        `UPDATE records SET draft = $1, draft_version = draft_version + 1, updated_at = $2, updated_by = $3,
           title = COALESCE($6, title)
         WHERE id = $4 AND draft_version = $5 RETURNING draft_version`,
        [json, now(), editor, id, baseVersion, title ?? null]
      );
      if (res.rowCount === 0) {
        const cur = await c.query('SELECT * FROM records WHERE id = $1', [id]);
        if (!cur.rows[0]) throw new Error(`No such record: ${id}`);
        throw new VersionConflictError(parse(cur.rows[0])!);
      }
      await addRevision(c, id, res.rows[0].draft_version, 'save', json, editor);
    });
  } catch (e) {
    if (e instanceof VersionConflictError) {
      // Make sure this instance shows the newer version that won.
      const { sync } = await import('./db');
      await sync(true);
    }
    throw e;
  }
  return getRecord(id)!;
}

/** Rename the listing title only (no new revision). */
export async function setRecordTitle(id: string, title: string): Promise<void> {
  await tx(async (c) => {
    await c.query('UPDATE records SET title = $1 WHERE id = $2', [title, id]);
  });
}

export async function publishRecord(id: string, editor: string): Promise<ContentRecord> {
  await tx(async (c) => {
    const cur = await c.query('SELECT draft, draft_version FROM records WHERE id = $1 FOR UPDATE', [id]);
    if (!cur.rows[0]) throw new Error(`No such record: ${id}`);
    await c.query(
      'UPDATE records SET published = draft, published_version = draft_version, ever_published = 1, updated_at = $1, updated_by = $2 WHERE id = $3',
      [now(), editor, id]
    );
    await addRevision(c, id, cur.rows[0].draft_version, 'publish', cur.rows[0].draft, editor);
    await addEvent(c, 'publish', id);
  });
  return getRecord(id)!;
}

export async function unpublishRecord(id: string, editor: string): Promise<void> {
  await tx(async (c) => {
    const cur = await c.query('SELECT draft, draft_version FROM records WHERE id = $1 FOR UPDATE', [id]);
    if (!cur.rows[0]) return;
    await c.query(
      'UPDATE records SET published = NULL, published_version = 0, updated_at = $1, updated_by = $2 WHERE id = $3',
      [now(), editor, id]
    );
    await addRevision(c, id, cur.rows[0].draft_version, 'unpublish', cur.rows[0].draft, editor);
    await addEvent(c, 'unpublish', id);
  });
}

export async function deleteRecord(id: string, editor: string): Promise<void> {
  await tx(async (c) => {
    const cur = await c.query('SELECT draft, draft_version FROM records WHERE id = $1 FOR UPDATE', [id]);
    if (!cur.rows[0]) return;
    await addRevision(c, id, cur.rows[0].draft_version, 'delete', cur.rows[0].draft, editor);
    await c.query('DELETE FROM records WHERE id = $1', [id]);
    await addEvent(c, 'delete', id);
  });
}

/** Restore a past revision INTO THE DRAFT (publication is a separate step). */
export async function restoreRevision(id: string, revId: number, editor: string): Promise<ContentRecord> {
  const rev = await q1('SELECT json FROM revisions WHERE rev_id = $1 AND record_id = $2', [revId, id]);
  if (!rev) throw new Error('Revision not found');
  const rec = getRecord(id)!;
  return saveDraft(id, JSON.parse(rev.json), editor, rec.draft_version);
}

export function recordStatus(rec: ContentRecord): 'Draft' | 'Published' | 'Unpublished changes' {
  if (!rec.published) return 'Draft';
  if (rec.draft_version > rec.published_version) return 'Unpublished changes';
  return 'Published';
}

export async function listRevisions(id: string) {
  return q(
    'SELECT rev_id, version, action, editor, created_at FROM revisions WHERE record_id = $1 ORDER BY rev_id DESC LIMIT 60',
    [id]
  );
}

export function recentEdits(limit = 8) {
  return snapRecords()
    .sort((a, b) => (a.updated_at < b.updated_at ? 1 : a.updated_at > b.updated_at ? -1 : 0))
    .slice(0, limit)
    .map((r) => parse(r)!);
}

export function unpublishedChanges() {
  return snapRecords()
    .filter((r) => r.published == null || r.draft_version > r.published_version)
    .sort((a, b) => (a.updated_at < b.updated_at ? 1 : a.updated_at > b.updated_at ? -1 : 0))
    .map((r) => parse(r)!);
}

export function searchDrafts(qs: string) {
  const needle = qs.replaceAll('%', '').replaceAll('_', '').toLowerCase();
  return snapRecords()
    .filter((r) => r.draft.toLowerCase().includes(needle) || r.title.toLowerCase().includes(needle))
    .sort((a, b) => (a.updated_at < b.updated_at ? 1 : a.updated_at > b.updated_at ? -1 : 0))
    .slice(0, 40)
    .map((r) => parse(r)!);
}

export async function lastEvent(): Promise<{ kind: string; record_id: string; at: string } | null> {
  return (await q1('SELECT kind, record_id, at FROM events ORDER BY ev_id DESC LIMIT 1')) ?? null;
}

export async function withdrawnRecordIds(): Promise<{ id: string; at: string }[]> {
  // Records whose published content was withdrawn or deleted after having been live.
  const [rows, deleted] = await Promise.all([
    q(
      `SELECT r.id AS id, MAX(e.at) AS at FROM records r JOIN events e ON e.record_id = r.id
       WHERE r.ever_published = 1 AND r.published IS NULL AND e.kind IN ('unpublish') GROUP BY r.id`
    ),
    q(
      `SELECT e.record_id AS id, MAX(e.at) AS at FROM events e
       WHERE e.kind = 'delete' AND e.record_id NOT IN (SELECT id FROM records) GROUP BY e.record_id`
    ),
  ]);
  return [...rows, ...deleted];
}

/* ------------------------------------------------------------------ */
/* Media                                                               */
/* ------------------------------------------------------------------ */

export function getMedia(id: string): MediaRow | null {
  const m = snapMediaById(id);
  return m ? { ...m } : null;
}
export function listMedia(): MediaRow[] {
  return snapMedia().map((m) => ({ ...m }));
}
export function mediaUrl(m: MediaRow, w: number): string {
  const widths = JSON.parse(m.widths) as number[];
  const pick = widths.find((x) => x >= w) ?? widths[widths.length - 1];
  return m.kind === 'static' ? `${m.base}-${pick}.${m.ext}` : `/media/${m.id}-${pick}.${m.ext}`;
}
export function mediaSrcset(m: MediaRow): string {
  const widths = JSON.parse(m.widths) as number[];
  return widths
    .map((w) => (m.kind === 'static' ? `${m.base}-${w}.${m.ext} ${w}w` : `/media/${m.id}-${w}.${m.ext} ${w}w`))
    .join(', ');
}

/** Where a media item is used, by scanning drafts and published content. */
export function mediaUsages(mediaId: string): { id: string; title: string; where: string }[] {
  const rows = snapRecords();
  const out: { id: string; title: string; where: string }[] = [];
  for (const r of rows) {
    const inDraft = r.draft.includes(`"${mediaId}"`);
    const inPub = r.published ? r.published.includes(`"${mediaId}"`) : false;
    if (inDraft || inPub) out.push({ id: r.id, title: r.title, where: inPub ? 'published' : 'draft' });
  }
  return out;
}
