/**
 * One-time content updates for databases that were seeded before a content
 * change (the seed itself only runs on an empty database).
 *
 * "2026-12-11-briefing" applies the developer briefing of 10 Dec 2026 to an
 * existing database (production on Neon was seeded on 10 Dec 2026): it
 * writes the new seed content as a new draft AND published revision of each
 * changed record (the previous version stays in Studio → History and can be
 * restored), deletes the Superloop, curly-haircut and Care Homes records,
 * registers the new hero photographs and adds the URL redirects. Settings
 * records are merged key by key so other business details are untouched.
 *
 * It runs once, in one transaction, under an advisory lock (several cold
 * starting servers cannot apply it twice), and records itself in config as
 * "update:2026-12-11-briefing". A freshly seeded database is marked as
 * already up to date. The 15 Dec homepage update changes only the default
 * hero photos and second intro link, preserving independent Studio edits.
 */
import { getPool, now, type Queryable } from './db';
import { seedSnapshot, BRIEFING_REDIRECTS } from './seed';
import { images } from '../data/images';
import { homeIntroCoachCta, homeSlogan } from '../data/site';
import { feedbackGalleryPairs } from '../data/gallery-pairs';
import { heroCaption, generalEmail, onLocationGroupCopy, coachingLede, previousPatterns, coachingPatterns, updateCoachingBody, addSchoolCity } from '../data/feedback-dec24';

const UPDATE_LOCK = 72_431_002;
const HOMEPAGE_UPDATE = '2026-12-15-homepage';
const CUT_COACH_PHOTO_UPDATE = '2026-12-15-cut-coach-photo';
const LANDSCAPE_HERO_UPDATE = '2026-12-15-landscape-hero';
const BOOKING_UPDATE = '2026-12-21-booking';
const PHOTO_MENU_UPDATE = '2026-12-22-photo-menu';
const SLOGAN_UPDATE = '2026-12-22-slogan';
const HERO_SLOGAN_UPDATE = '2026-12-23-hero-slogan';
const KEYNOTE_DEC24_UPDATE = '2026-12-24-keynote';
const JETTE_HERO_UPDATE = '2026-12-29-jette-hero';
const UPDATES = ['2026-12-11-briefing', HOMEPAGE_UPDATE, CUT_COACH_PHOTO_UPDATE, LANDSCAPE_HERO_UPDATE, BOOKING_UPDATE, PHOTO_MENU_UPDATE, SLOGAN_UPDATE, HERO_SLOGAN_UPDATE, KEYNOTE_DEC24_UPDATE, JETTE_HERO_UPDATE] as const;
const EDITOR = 'content update 11 Dec 2026';

/** Records replaced wholesale by the seed version. */
const REPLACE = [
  'service-group:haircuts',
  'service-group:curl-extra',
  'service-group:signature-blow-dry',
  'service-group:colour-consultation',
  'service-group:permanent-colour',
  'service-group:semi-permanent-colour',
  'service-group:toner',
  'service-group:foil-highlights',
  'service-group:cap-highlights',
  'service-group:nourishing-treatment',
  'service-group:curl-treatment',
  'service-group:wellaplex',
  'service-group:recovery-programme',
  'service-group:head-massage',
  'service-group:coaching',
  'treatment:haircuts',
  'treatment:curls',
  'treatment:colouring',
  'treatment:highlights-lowlights',
  'treatment:head-massage',
  'treatment:cut-coach',
  'treatment:salon-party',
  'stylist:founder',
  'page:home',
  'page:philosophy',
  'page:hairstylists',
  'page:treatments',
  'page:workshops',
  'page:contact',
  'page:book',
];

/** Settings records: only these keys are set; everything else is kept. */
const MERGE: Record<string, string[]> = {
  'settings:site': ['footerVisitLine', 'bookingDays', 'calLink', 'bookingMode'],
  'settings:nav': ['items'],
  'settings:booking': ['hairLengths', 'globalPriceCondition', 'cancellationPolicy'],
};

/** Discontinued (Superloop, separate curly haircut) or removed (Care Homes). */
const DELETE = [
  'treatment:superloop',
  'service-group:superloop',
  'service-group:curly-haircuts',
  'page:care-homes',
];

const NEW_MEDIA = ['hero-original-wide', 'hero-original-tall'];

export async function markUpdatesApplied(c: Queryable, how: string): Promise<void> {
  for (const u of UPDATES) {
    await c.query(
      `INSERT INTO config(key, value) VALUES($1, $2) ON CONFLICT(key) DO NOTHING`,
      [`update:${u}`, `${how} ${now()}`]
    );
  }
}

async function revision(c: Queryable, id: string, version: number, action: string, json: string, editor = EDITOR) {
  await c.query(
    'INSERT INTO revisions(record_id, version, action, json, editor, created_at) VALUES($1,$2,$3,$4,$5,$6)',
    [id, version, action, json, editor, now()]
  );
}

async function event(c: Queryable, kind: string, id: string) {
  await c.query('INSERT INTO events(kind, record_id, at) VALUES($1,$2,$3)', [kind, id, now()]);
}

/** Write `data` as the new draft and published version of record `id`. */
async function putRecord(c: Queryable, id: string, type: string, title: string, data: any, publish: boolean) {
  const json = JSON.stringify(data);
  const cur = (await c.query('SELECT draft_version FROM records WHERE id = $1 FOR UPDATE', [id])).rows[0];
  if (!cur) {
    await c.query(
      `INSERT INTO records(id, type, title, draft, published, draft_version, published_version, ever_published, updated_at, updated_by)
       VALUES($1,$2,$3,$4,$5,1,$6,$7,$8,$9)`,
      [id, type, title, json, publish ? json : null, publish ? 1 : 0, publish ? 1 : 0, now(), EDITOR]
    );
    await revision(c, id, 1, 'create', json);
    if (publish) await event(c, 'publish', id);
    return;
  }
  const v = Number(cur.draft_version) + 1;
  await c.query(
    `UPDATE records SET title = $1, draft = $2, draft_version = $3,
       published = CASE WHEN $5 THEN $2 ELSE published END,
       published_version = CASE WHEN $5 THEN $3 ELSE published_version END,
       ever_published = CASE WHEN $5 THEN 1 ELSE ever_published END,
       updated_at = $4, updated_by = $6
     WHERE id = $7`,
    [title, json, v, now(), publish, EDITOR, id]
  );
  await revision(c, id, v, 'save', json);
  if (publish) {
    await revision(c, id, v, 'publish', json);
    await event(c, 'publish', id);
  }
}

async function apply20261211(c: Queryable): Promise<void> {
  const { records, media } = seedSnapshot();

  // Report owner edits made since the seed, so they can be re-applied from
  // Studio → History if wanted (they are never lost: history keeps them).
  const edited = (
    await c.query(
      `SELECT DISTINCT record_id FROM revisions WHERE editor <> 'seed' AND record_id = ANY($1)`,
      [[...REPLACE, ...Object.keys(MERGE)]]
    )
  ).rows.map((r: any) => r.record_id);
  if (edited.length) {
    console.warn(`[content update 2026-12-11] replacing records that had Studio edits (kept in History): ${edited.join(', ')}`);
  }

  for (const id of REPLACE) {
    const r = records.get(id);
    if (!r) throw new Error(`content update: no seed record ${id}`);
    await putRecord(c, id, r.type, r.title, r.data, r.publish);
  }

  for (const [id, keys] of Object.entries(MERGE)) {
    const r = records.get(id)!;
    const row = (await c.query('SELECT type, title, draft, published FROM records WHERE id = $1', [id])).rows[0];
    if (!row) {
      await putRecord(c, id, r.type, r.title, r.data, true);
      continue;
    }
    const base = JSON.parse(row.published ?? row.draft);
    for (const k of keys) base[k] = r.data[k];
    await putRecord(c, id, row.type, row.title, base, true);
  }

  for (const id of DELETE) {
    const row = (await c.query('SELECT draft, draft_version FROM records WHERE id = $1 FOR UPDATE', [id])).rows[0];
    if (!row) continue;
    await revision(c, id, Number(row.draft_version), 'delete', row.draft);
    await c.query('DELETE FROM records WHERE id = $1', [id]);
    await event(c, 'delete', id);
  }

  await registerMedia(c, media, NEW_MEDIA);

  for (const [from, to] of BRIEFING_REDIRECTS) {
    await c.query(
      `INSERT INTO redirects(from_path, to_path, created_at) VALUES($1,$2,$3)
       ON CONFLICT(from_path) DO UPDATE SET to_path = excluded.to_path`,
      [from, to, now()]
    );
    await c.query('DELETE FROM redirects WHERE from_path = $1', [to]);
  }
}

async function registerMedia(c: Queryable, media: unknown[][], ids: string[]) {
  for (const v of media) {
    if (!ids.includes(String(v[0]))) continue;
    await c.query(
      `INSERT INTO media(id, kind, base, ext, widths, w, h, alt, caption, credit, status, focal_x, focal_y, focal_xm, focal_ym, origin, created_at)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17) ON CONFLICT(id) DO NOTHING`,
      v
    );
  }
}

function updateHomepage(json: string): string {
  const home = JSON.parse(json);
  let changed = false;
  if (home.hero?.mediaDesktop === 'hero-original-wide') {
    home.hero.mediaDesktop = images.heroJette.slug;
    changed = true;
  }
  if (home.hero?.mediaMobile === 'hero-original-tall') {
    home.hero.mediaMobile = images.heroJette.slug;
    changed = true;
  }
  if (home.intro?.secondaryCta?.href === '/about/philosophy') {
    home.intro.secondaryCta = homeIntroCoachCta;
    changed = true;
  }
  return changed ? JSON.stringify(home) : json;
}

function updateLandscapeHero(json: string): string {
  const home = JSON.parse(json);
  const desktop = home.hero?.mediaDesktop;
  if (desktop !== images.heroJette.slug && desktop !== images.heroOriginalWide.slug) return json;
  home.hero.mediaDesktop = images.heroJetteLandscape.slug;
  return JSON.stringify(home);
}

async function applyHomepageUpdate(c: Queryable, mediaId: string, update: (json: string) => string) {
  const { media } = seedSnapshot();
  await registerMedia(c, media, [mediaId]);

  await updateRecord(c, 'page:home', update, 'content update 15 Dec 2026');
}

async function updateRecord(c: Queryable, id: string, update: (json: string) => string, editor: string) {
  const row = (await c.query(
    'SELECT draft, published, draft_version, published_version FROM records WHERE id = $1 FOR UPDATE',
    [id]
  )).rows[0];
  if (!row) return;

  const draft = update(row.draft);
  const published = row.published === null ? null : update(row.published);
  const publishedChanged = published !== null && published !== row.published;
  if (draft === row.draft && !publishedChanged) return;

  const nextVersion = row.draft_version + 1;
  const keepUnpublishedEdits = row.draft_version > row.published_version;
  const publishedVersion = publishedChanged ? nextVersion : row.published_version;
  const draftVersion = publishedChanged && keepUnpublishedEdits ? nextVersion + 1 : nextVersion;

  await c.query(
    `UPDATE records SET draft = $1, published = $2, draft_version = $3, published_version = $4,
       updated_at = $5, updated_by = $6 WHERE id = $7`,
    [draft, published, draftVersion, publishedVersion, now(), editor, id]
  );
  if (publishedChanged) {
    await revision(c, id, publishedVersion, 'publish', published, editor);
    await event(c, 'publish', id);
  }
  if (!publishedChanged || keepUnpublishedEdits) {
    await revision(c, id, draftVersion, 'save', draft, editor);
  }
}

// Studio edits fixed catalogue rows in place. Backfill each row's immutable
// booking ID once, then only match by ID, regardless of display name or price.
async function applyBookingUpdate(c: Queryable) {
  const { records } = seedSnapshot();
  for (const [id, seed] of records) {
    if (!['page:home', 'treatment:haircuts', 'treatment:cut-coach', 'settings:site', 'page:book'].includes(id) && !id.startsWith('service-group:')) continue;
    await updateRecord(c, id, (json) => {
      const data = JSON.parse(json);
      const original = JSON.stringify(data);
      if (id === 'page:home') {
        if (data.intro?.heading === 'Sometimes you need a haircut. Sometimes you need a different perspective. Sometimes you need both.') {
          data.intro.heading = seed.data.intro.heading;
        }
      } else if (id === 'settings:site') {
        // One-time rollout for the original salon profile. Later Studio changes win.
        if (data.calLink === 'maisoncoiffure' && data.bookingMode === 'whatsapp') data.bookingMode = 'cal';
      } else if (id === 'page:book') {
        if (data.seo?.description === 'Book an appointment at Maison Coiffure online, Monday to Saturday, by appointment only. First colour or highlight visit? Start with the free consultation.') {
          data.seo.description = seed.data.seo.description;
        }
      } else if (id === 'treatment:cut-coach') {
        if (data.ctaHref === '/book' && data.ctaLabel === seed.data.ctaLabel) data.ctaHref = seed.data.ctaHref;
      } else if (id === 'treatment:haircuts') {
        data.seoDescription = data.seoDescription?.replace('or from €25 with a haircut.', 'or an extra €25 or more after a haircut.');
      } else {
        data.options?.forEach((row: any, i: number) => {
          const option = seed.data.options[i];
          if (!option?.bookingId) return;
          row.bookingId ??= option.bookingId;
          if (row.bookingId !== option.bookingId) return;
          if (row.bookingId === 'finish') {
            if (row.name === 'Signature Blow-Dry with a haircut') row.name = option.name;
            if (row.copy === 'Instead of the quick blow-dry') row.copy = option.copy;
            if (row.priceType === 'fixed') row.priceType = 'extra';
          }
          if (row.bookingId === 'consultation') {
            if (row.copy === 'For every new colour, toner or highlight client') row.copy = option.copy;
            row.bookSuffix ??= option.bookSuffix;
          }
          if (row.bookingId === 'cut-coach' && row.copy === 'Your haircut or colour, with a coaching session woven through it.') row.copy = option.copy;
        });
      }
      const result = JSON.stringify(data);
      return result === original ? json : result;
    }, 'booking update 21 Dec 2026');
  }
}

// Jolene's Keynote feedback and About menu label. Change only the referenced
// placements; the original media are still used elsewhere. Match old defaults
// so independently edited drafts and custom menu/card content survive.
async function applyPhotoMenuUpdate(c: Queryable) {
  const { media } = seedSnapshot();
  await registerMedia(c, media, [images.philosophyClient.slug, images.cutCoachSalon.slug]);
  const editor = 'photo and menu update 22 Dec 2026';
  const conflicts = new Set<string>();
  const label = 'About the hairstylist';
  const rename = (object: any, field: string, placement: string) => {
    if (!object) return;
    if (object[field] === 'About me') object[field] = label;
    else if (object[field] !== label) conflicts.add(placement);
  };
  const replacePhoto = (object: any, from: string, to: string, placement: string) => {
    if (!object) return;
    if (object.media === from) object.media = to;
    else if (object.media !== to) conflicts.add(placement);
  };
  const rewrite = async (id: string, change: (data: any) => void) => {
    await updateRecord(c, id, (json) => {
      const data = JSON.parse(json);
      const before = JSON.stringify(data);
      change(data);
      const after = JSON.stringify(data);
      return before === after ? json : after;
    }, editor);
  };

  await rewrite('page:home', (home) => {
    for (const card of home.aboutCards?.cards ?? []) {
      if (card.href === '/about/philosophy') {
        replacePhoto(card, images.philosophyLook.slug, images.philosophyClient.slug, 'home Philosophy card');
      } else if (card.href === '/cut-coach') {
        replacePhoto(card, images.cutCoachChair.slug, images.cutCoachSalon.slug, 'home Cut & Coach card');
      } else if (card.href === '/workshops') {
        replacePhoto(card, images.workshopCurls.slug, images.philosophyLook.slug, 'home Workshops card');
      } else if (card.href === '/about/me') {
        rename(card, 'title', 'home hairstylist card title');
      }
    }
  });
  await rewrite('treatment:cut-coach', (t) => {
    replacePhoto(t, images.cutCoachChair.slug, images.cutCoachSalon.slug, 'Cut & Coach page');
  });
  await rewrite('settings:nav', (nav) => {
    const walk = (items: any[]) => {
      for (const item of items) {
        if (item.href === '/about/me') rename(item, 'label', 'hairstylist menu label');
        if (Array.isArray(item.children)) walk(item.children);
      }
    };
    walk(nav.items ?? []);
  });
  await rewrite('page:hairstylists', (page) => {
    rename(page, 'heading', 'hairstylist heading');
    rename(page.seo, 'title', 'hairstylist SEO title');
  });
  // Studio's record titles are separate from the editable public fields.
  await c.query("UPDATE records SET title = $1 WHERE id = ANY($2) AND title = 'About me'",
    [label, ['page:hairstylists', 'stylist:founder']]);
  if (conflicts.size) {
    console.warn(`[content update 2026-12-22] kept custom values for: ${[...conflicts].join(', ')}`);
  }
}

/** December 24 Keynote: update just the explicitly requested fields in
 * both draft and published records. Do not overwrite whole Studio records,
 * reset unrelated prices or discard independently edited draft content. */
async function applyKeynoteDec24(c: Queryable) {
  const { media } = seedSnapshot();
  const newPhotos = [images.heroJetteHome, images.stylistNew, images.salonPartyNew,
    images.galleryRecentNew, images.galleryJette, images.galleryFrizzCurls, images.galleryReplacement,
    ...feedbackGalleryPairs.flatMap(p => [p.before, p.after])];
  await registerMedia(c, media, newPhotos.map(p => p.slug));
  const editor = 'Keynote feedback 24 Dec 2026';
  const conflicts = new Set<string>();
  const rewrite = async (id: string, change: (data: any) => void) => {
    await updateRecord(c, id, json => {
      const data = JSON.parse(json);
      // Compare parsed values to avoid revision churn due solely to formatting.
      const before = JSON.stringify(data);
      change(data);
      const after = JSON.stringify(data);
      return before === after ? json : after;
    }, editor);
  };
  const replaceCopy = (data: any, field: string, from: string, to: string, placement: string) => {
    if (!data || typeof data[field] !== 'string') return;
    if (data[field].includes(from)) data[field] = data[field].replace(from, to);
    else if (!data[field].includes(to)) conflicts.add(placement);
  };

  await rewrite('page:home', home => {
    if (home.hero) {
      home.hero.mediaDesktop = images.heroJetteHome.slug;
      home.hero.mediaMobile = images.heroJetteHome.slug;
      home.hero.line = heroCaption;
    }
    if (home.intro) {
      home.intro.heading = homeSlogan;
      if (home.intro.primaryCta) home.intro.primaryCta.label = '';
      if (home.intro.secondaryCta) home.intro.secondaryCta.label = '';
    }
    if (home.salonParty) home.salonParty.media = images.salonPartyNew.slug;
    replaceCopy(home.practical, 'body', 'On location, Maison Coiffure works in Amsterdam, Amstelveen and Diemen, at homes for salon parties and workshops.', onLocationGroupCopy, 'home Practical paragraph');
  });
  await rewrite('page:althome', page => {
    // The review homepage has a distinct hero, but should not duplicate the slogan.
    if (page.hero) page.hero.line = heroCaption;
  });
  await rewrite('settings:nav', nav => {
    const items = nav.items;
    if (!Array.isArray(items)) return;
    const coach = items.findIndex((i: any) => i.href === '/cut-coach');
    const treatments = items.findIndex((i: any) => i.href === '/treatments');
    if (coach >= 0 && treatments >= 0 && coach > treatments) {
      const [item] = items.splice(coach, 1);
      items.splice(treatments, 0, item);
    }
  });
  await rewrite('settings:site', data => {
    data.emailGeneral = generalEmail;
    // The separate appointment mailbox is intentionally unchanged.
  });
  await rewrite('treatment:cut-coach', data => {
    data.lede = coachingLede;
    data.readMoreLabel = 'What to expect';
    if (typeof data.body === 'string') data.body = updateCoachingBody(data.body);
    replaceCopy(data, 'readMore', previousPatterns, coachingPatterns, 'Cut & Coach patterns paragraph');
  });
  await rewrite('service-group:coaching', data => {
    for (const row of data.options ?? []) {
      // Copy/label updates only; preserve any actual prices/durations.
      if (row.bookingId === 'cut-coach' && row.copy === 'Includes your haircut and 30 minutes of coaching.') row.copy = 'Includes your haircut and 30 extra minutes of coaching.';
      if (row.bookingId === 'colour-coach' && row.copy === 'Colour and coaching go well together: there is more time.') row.copy = 'An agreed colour treatment with 30 extra minutes of coaching.';
      if (row.bookingId === 'coaching' && row.name === 'Coaching session') row.name = 'Coaching session (without treatment)';
    }
  });
  await rewrite('stylist:founder', data => {
    data.portrait = images.stylistNew.slug;
    if (typeof data.story === 'string') data.story = addSchoolCity(data.story);
  });
  await rewrite('page:hairstylists', data => {
    if (typeof data.seo?.description === 'string') data.seo.description = addSchoolCity(data.seo.description);
  });
  await rewrite('page:gallery', data => {
    const pairs = data.pairs;
    if (Array.isArray(pairs)) {
      const connie = pairs.findIndex((p: any) => p.before === 'ba-connie-before' && p.after === 'ba-connie-after');
      const zoe = pairs.findIndex((p: any) => p.before === 'ba-zoe-before' && p.after === 'ba-zoe-after');
      // Only reorder the original pair objects; keep their edits and visibility.
      if (connie >= 0 && zoe >= 0 && connie < zoe) [pairs[connie], pairs[zoe]] = [pairs[zoe], pairs[connie]];
      for (const p of feedbackGalleryPairs) {
        if (!pairs.some((x: any) => x.before === p.before.slug || x.after === p.after.slug)) {
          pairs.push({ label: p.label, before: p.before.slug, after: p.after.slug, visible: true });
        }
      }
    }
    if (Array.isArray(data.media)) {
      const index = data.media.indexOf('ladies-lob');
      if (index >= 0) data.media[index] = images.galleryReplacement.slug;
      for (const image of [images.galleryRecentNew, images.galleryJette, images.galleryFrizzCurls]) {
        if (!data.media.includes(image.slug)) data.media.push(image.slug);
      }
    }
  });
  if (conflicts.size) console.warn('[Keynote update 24 Dec] kept customised copy for: ' + [...conflicts].join(', '));
}

/** Apply pending updates. Returns true when content changed. */
export async function applyContentUpdates(): Promise<boolean> {
  const pool = getPool();
  const pending = await pool.query(
    `SELECT key FROM config WHERE key = ANY($1)`,
    [UPDATES.map((u) => `update:${u}`)]
  );
  if (pending.rows.length === UPDATES.length) return false;

  const client = await pool.connect();
  let changed = false;
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock($1)', [UPDATE_LOCK]);
    const done = new Set(
      (await client.query(`SELECT key FROM config WHERE key LIKE 'update:%'`)).rows.map((r: any) => r.key)
    );
    if (!done.has('update:2026-12-11-briefing')) {
      await apply20261211(client);
      await client.query(`INSERT INTO config(key, value) VALUES($1, $2)`, ['update:2026-12-11-briefing', `applied ${now()}`]);
      changed = true;
    }
    if (!done.has(`update:${HOMEPAGE_UPDATE}`)) {
      await applyHomepageUpdate(client, images.heroJette.slug, updateHomepage);
      await client.query('INSERT INTO config(key, value) VALUES($1, $2)', [`update:${HOMEPAGE_UPDATE}`, `applied ${now()}`]);
      changed = true;
    }
    if (!done.has(`update:${CUT_COACH_PHOTO_UPDATE}`)) {
      const { slug, w, h, widths, source } = images.cutCoachChair;
      await client.query(
        "UPDATE media SET w = $1, h = $2, widths = $3, origin = $4 WHERE id = $5 AND kind = 'static'",
        [w, h, JSON.stringify(widths), source, slug]
      );
      await client.query('INSERT INTO config(key, value) VALUES($1, $2)', [`update:${CUT_COACH_PHOTO_UPDATE}`, `applied ${now()}`]);
      changed = true;
    }
    if (!done.has(`update:${LANDSCAPE_HERO_UPDATE}`)) {
      await applyHomepageUpdate(client, images.heroJetteLandscape.slug, updateLandscapeHero);
      await client.query('INSERT INTO config(key, value) VALUES($1, $2)', [`update:${LANDSCAPE_HERO_UPDATE}`, `applied ${now()}`]);
      changed = true;
    }
    if (!done.has(`update:${BOOKING_UPDATE}`)) {
      await applyBookingUpdate(client);
      await client.query('INSERT INTO config(key, value) VALUES($1, $2)', [`update:${BOOKING_UPDATE}`, `applied ${now()}`]);
      changed = true;
    }
    if (!done.has(`update:${PHOTO_MENU_UPDATE}`)) {
      await applyPhotoMenuUpdate(client);
      await client.query('INSERT INTO config(key, value) VALUES($1, $2)', [`update:${PHOTO_MENU_UPDATE}`, `applied ${now()}`]);
      changed = true;
    }
    if (!done.has(`update:${SLOGAN_UPDATE}`)) {
      await updateRecord(client, 'page:home', (json) => {
        const home = JSON.parse(json);
        if (!home.intro || home.intro.heading === homeSlogan) return json;
        home.intro.heading = homeSlogan;
        return JSON.stringify(home);
      }, 'homepage slogan update 22 Dec 2026');
      await client.query('INSERT INTO config(key, value) VALUES($1, $2)', [`update:${SLOGAN_UPDATE}`, `applied ${now()}`]);
      changed = true;
    }
    // The hero is a separate CMS field. Apply this even when the earlier
    // introduction slogan update has already run.
    if (!done.has(`update:${HERO_SLOGAN_UPDATE}`)) {
      for (const id of ['page:home', 'page:althome']) {
        await updateRecord(client, id, (json) => {
          const page = JSON.parse(json);
          if (!page.hero || page.hero.line === homeSlogan) return json;
          page.hero.line = homeSlogan;
          return JSON.stringify(page);
        }, 'hero slogan update 23 Dec 2026');
      }
      await client.query('INSERT INTO config(key, value) VALUES($1, $2)', [`update:${HERO_SLOGAN_UPDATE}`, `applied ${now()}`]);
      changed = true;
    }
    if (!done.has(`update:${KEYNOTE_DEC24_UPDATE}`)) {
      await applyKeynoteDec24(client);
      await client.query('INSERT INTO config(key, value) VALUES($1, $2)', [`update:${KEYNOTE_DEC24_UPDATE}`, `applied ${now()}`]);
      changed = true;
    }
    if (!done.has(`update:${JETTE_HERO_UPDATE}`)) {
      const { media } = seedSnapshot();
      const desktop = images.heroJetteDec29Wide.slug;
      const mobile = images.heroJetteDec29Portrait.slug;
      await registerMedia(client, media, [desktop, mobile]);
      await updateRecord(client, 'page:home', (json) => {
        const home = JSON.parse(json);
        const { hero } = home;
        if (!hero) return json;
        const replaceDesktop = hero.mediaDesktop === images.heroJetteHome.slug;
        const replaceMobile = hero.mediaMobile === images.heroJetteHome.slug;
        if (!replaceDesktop && !replaceMobile) return json;
        if (replaceDesktop) hero.mediaDesktop = desktop;
        if (replaceMobile) hero.mediaMobile = mobile;
        return JSON.stringify(home);
      }, 'homepage hero update 29 Dec 2026');
      await client.query('INSERT INTO config(key, value) VALUES($1, $2)', [`update:${JETTE_HERO_UPDATE}`, `applied ${now()}`]);
      changed = true;
    }
    if (changed) {
      await client.query(
        `INSERT INTO config(key, value) VALUES('content_rev', '1')
         ON CONFLICT(key) DO UPDATE SET value = ((config.value)::bigint + 1)::text`
      );
    }
    await client.query('COMMIT');
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    client.release();
  }
  return changed;
}
