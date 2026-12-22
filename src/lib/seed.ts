/**
 * First-run seed: loads the approved MC content into the shared content
 * records, both as draft and as the published revision, so the public site
 * serves the already-approved material immediately and Studio starts from
 * real content. Runs once; an existing database is never overwritten.
 *
 * 30 Nov 2026: updated throughout for the client's 24 November feedback
 * (Feedback MC.key + the feedback implementation brief): new About pages,
 * Cut & Coach, Workshops replacing For Businesses, Blog and the Gracefully
 * Grey plan retired (kept as unpublished drafts), free first-time colour
 * consultation, visible colour treatments in booking, neighbourhood-only
 * location, and the alternate homepage at /althome.
 *
 * 11 Dec 2026: updated for the developer briefing of 10 Dec 2026 (prices per
 * the PDF "Maison Coiffure treatments and prices", new /treatments and
 * treatment-page design, Superloop and Care Homes removed, About me, Cut &
 * Coach at /cut-coach, Salon Party under Workshops, Cal.com booking, new
 * hero photo). A database seeded before this date receives the same content
 * once through the content update in content-updates.ts.
 */
import { randomBytes } from 'node:crypto';
import { getPool, ensureSchema, sync, now, type Queryable } from './db';
import { insertRecord } from './content';
import { applyContentUpdates, markUpdatesApplied } from './content-updates';
import { site, nav, homeIntroCoachCta, hairLengths, globalPriceCondition, cancellationPolicy } from '../data/site';
import {
  haircuts, curlExtra, signatureBlowDry, colourConsultation, permanentColour,
  semiPermanentColour, toner, foilHighlights, capHighlights, hairCare,
  recoveryProgramme, gracefullyGrey, headMassage, coaching,
} from '../data/services';
import { explorerRows } from '../data/explorer';
import { images, type McImage } from '../data/images';
import { galleryPairs } from '../data/gallery-pairs';

/* The seed is collected first, then written in ONE transaction (all or
   nothing), guarded by an advisory lock so two cold-starting servers can
   never seed twice. */
type SeedOp = (c: Queryable) => Promise<void>;
let ops: SeedOp[] = [];

/** Every seeded record, by id, so the content updates can reuse exactly the
 *  same content for databases that were seeded earlier. */
export interface SeedRecord { id: string; type: string; title: string; data: any; publish: boolean }
let collected = new Map<string, SeedRecord>();
/** Every seeded media row (same column order as the INSERT below). */
let collectedMedia: unknown[][] = [];

function seedRecord(id: string, type: string, title: string, data: any, publish = true) {
  collected.set(id, { id, type, title, data, publish });
  ops.push((c) => insertRecord(c, id, type, title, data, 'seed', publish));
}

/** The complete first-run content, without writing anything. */
export function seedSnapshot(): { records: Map<string, SeedRecord>; media: unknown[][] } {
  ops = [];
  collected = new Map();
  collectedMedia = [];
  collectSeed();
  ops = [];
  return { records: collected, media: collectedMedia };
}

const SEED_LOCK = 72_431_001;

/** URL changes of the 10 Dec 2026 briefing (also applied by the content update). */
export const BRIEFING_REDIRECTS: [string, string][] = [
  ['/treatments/superloop', '/treatments'],
  ['/for-businesses/care-homes', '/workshops'],
  ['/about/hairstylists', '/about/me'],
  ['/treatments/cut-coach', '/cut-coach'],
  ['/treatments/salon-party', '/workshops/salon-party'],
];

/** Schema + first-run content. Runs once per server instance. */
export async function ensureSeeded(): Promise<void> {
  await ensureSchema();
  const client = await getPool().connect();
  let seededNow = false;
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock($1)', [SEED_LOCK]);
    const n = (await client.query('SELECT COUNT(*)::int AS n FROM records')).rows[0].n;
    if (n === 0) {
      ops = [];
      collected = new Map();
      collectedMedia = [];
      collectSeed();
      for (const op of ops) await op(client);
      ops = [];
      // A fresh seed already contains every content update.
      await markUpdatesApplied(client, 'seeded');
      await client.query(
        `INSERT INTO config(key, value) VALUES('content_rev', '1')
         ON CONFLICT(key) DO UPDATE SET value = ((config.value)::bigint + 1)::text`
      );
      seededNow = true;
    }
    await client.query('COMMIT');
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    client.release();
  }
  // Databases seeded before a content update receive it once (11 Dec 2026).
  const updatedNow = await applyContentUpdates();
  await sync(seededNow || updatedNow);
}

function collectSeed(): void {

  /* ---- media registry (web derivatives already in /public/images) ---- */
  const insertMedia = {
    run: (...v: unknown[]) => {
      collectedMedia.push(v);
      return ops.push(async (c) => {
        await c.query(
          `INSERT INTO media(id, kind, base, ext, widths, w, h, alt, caption, credit, status, focal_x, focal_y, focal_xm, focal_ym, origin, created_at)
           VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)`,
          v
        );
      });
    },
  };
  const pairImages = galleryPairs.flatMap((p) => [p.before, p.after]);
  const seedImages: McImage[] = [...Object.values(images), ...pairImages];
  for (const img of seedImages) {
    const clientPhoto = img.source.startsWith('Before-After') || img.source.startsWith('Images/')
      || img.slug === 'cut-coach-chair' || img.slug.startsWith('gents-') || img.slug.startsWith('ladies-')
      || img.slug === 'haircut-lob-new' || img.slug.startsWith('workshop-') || img.slug.startsWith('ba-');
    const focalY = img.slug === images.heroJetteLandscape.slug ? 10 : img.slug === 'hero-wide' ? 45 : 50;
    insertMedia.run(
      img.slug, 'static', `/images/${img.slug}`, img.ext ?? 'webp', JSON.stringify(img.widths),
      img.w, img.h, img.alt, '', '',
      clientPhoto ? 'needs-permission' : 'ready',
      50, focalY, 50, 45,
      img.source, now()
    );
  }

  /* ---- shared settings ---- */
  seedRecord('settings:site', 'settings', 'Business details', {
    name: site.name, tagline: site.tagline,
    addressLine: site.addressLine, footerVisitLine: site.footerVisitLine, locality: site.locality,
    phoneDisplay: site.phoneDisplay, phoneIntl: site.phoneIntl, whatsappBase: site.whatsappBase,
    email: site.email, emailGeneral: site.emailGeneral,
    instagram: site.instagram, instagramHandle: site.instagramHandle,
    availability: site.availability, bookingDays: site.bookingDays,
    walkIns: site.walkIns, onLocationArea: site.onLocationArea,
    url: site.url, calLink: site.calLink, bookingMode: site.bookingMode,
  });
  seedRecord('settings:nav', 'settings', 'Menus & footer', {
    items: nav,
    footerAbout: `A small, personal hair salon in ${site.areaNote}, and on location.`,
    footerNote: 'By appointment only',
  });

  /* ---- brands (owner-confirmed list; logo artwork still to be supplied) ---- */
  site.brands.forEach((b, i) =>
    seedRecord(`brand:${b.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`, 'brand', b, {
      name: b, order: i, visible: true, confirmed: true, url: '', note: 'From the owner homepage feedback: "I work with the following couture brands".',
    })
  );

  /* ---- service catalogue ---- */
  const groups: [any, string, boolean, boolean?][] = [
    [haircuts, 'Haircuts', false],
    [curlExtra, 'Haircuts', false],
    [signatureBlowDry, 'Styling', false],
    [colourConsultation, 'Colour', false],
    [permanentColour, 'Colour', true],
    [semiPermanentColour, 'Colour', true],
    [toner, 'Colour', true],
    [foilHighlights, 'Highlights', true],
    [capHighlights, 'Highlights', true],
    ...hairCare.map((g) => [g, 'Hair Care', false] as [any, string, boolean]),
    [recoveryProgramme, 'Hair Care', false],
    // Superloop discontinued 10 Dec 2026 (removed everywhere).
    // Gracefully Grey plan RETIRED 24 Nov 2026: preserved as unpublished draft only.
    [gracefullyGrey, 'Gracefully Grey', false, false],
    [headMassage, 'Massage', false],
    [coaching, 'Cut & Coach', false],
  ];
  groups.forEach(([g, category, gated, publish], i) =>
    seedRecord(`service-group:${g.id}`, 'service-group', g.title, {
      ...g, category, consultationGated: gated, order: i,
      globalCondition: g.showGlobalCondition ?? false,
    }, publish !== false)
  );

  /* ---- treatment pages ---- */
  const t = (slug: string, extra: any, publish = true) => {
    const href = extra.path ?? `/treatments/${slug}`;
    const row = explorerRows.find((r) => r.href === href);
    seedRecord(`treatment:${slug}`, 'treatment', extra.title ?? row?.label ?? slug, {
      slug,
      menuLabel: row?.label ?? extra.title,
      summary: row?.summary ?? extra.summary ?? '',
      preview: row?.preview ?? extra.preview ?? '',
      order: row ? explorerRows.findIndex((r) => r.href === href) : 99,
      ...extra,
    }, publish);
  };

  /* Shared blocks of the 10 Dec 2026 design (same wording on /treatments
     and the treatment pages). */
  /* Wording from the briefing's "complete new text" for /treatments, used
     on the treatment pages too ("same texts and prices"). */
  const curlBlock = (...extra: string[]) => ({
    eyebrow: 'Curl specialist',
    heading: "Curly hair? You're in good hands.",
    intro: "Cutting curls is a specialist skill, and one I have trained in and love. Every curl pattern, from loose waves to tight coils, asks for its own approach. That's why curls are usually cut dry, curl by curl, so I can see exactly how each one falls and springs back.",
    points: [
      '**Same price, same time.** A curly cut is simply a regular haircut, at the same price and in the same time.',
      '**Sometimes one step more.** Some curls become even more beautiful with an extra step: a wash after the dry cut, then a second refining cut on wet hair. When your curls need that extra time, €12.50 is added, for adults and teens alike. I always tell you beforehand.',
      '**Please come** with your hair loose, styled the way you normally would.',
      ...extra,
    ],
  });
  const haircutsIntro = 'Great hair is about the right shape, movement and attention to detail. Every haircut includes a personal consultation, hair wash, haircut and quick blow-dry, and is created to suit you, your hair and your personality.';
  const blowDryIntro = 'Every appointment already ends with a quick blow-dry. The Signature Blow-Dry is a bit more: a personalised wash and styling with extra attention to shape, movement, shine and lasting style. Curls are welcome too: they are dried and styled with care.';
  const blowDryNote = 'Added to a haircut, a Signature Blow-Dry takes about 15 minutes longer than the quick blow-dry.';
  const colourIntro = 'Permanent colour gives lasting change and grey coverage. Semi-permanent colour adds noticeable tone and depth, and a toner makes the softest adjustment. Every colour treatment includes a quick blow-dry; a haircut is a separate service.';
  const colourConsultationText = "**Colour and highlight consultation.** New to Maison Coiffure and would like a colour, toner or highlight treatment? A free 15-minute consultation comes first. We discuss your hair history and wishes, analyse your hair's condition and natural tones, and agree the treatment, timing and estimated price before anything touches your hair. In person is preferred for complex colours, highlights, damaged hair, colour corrections and major changes. A remote consultation by video or telephone is sometimes possible, supported by clear photographs taken in natural daylight.";
  const colourNote = 'Permanent colour may lighten untreated natural hair within technical limits, assessed first during the consultation. For the lengths and ends a gentler semi-permanent colour or toner may be recommended to protect the hair. Semi-permanent colour fades gradually with washing. A toner is softer still and is already included with every highlight treatment.';
  const highlightsIntro = 'Lighter sections and dimension, with a finishing toner and a quick blow-dry included in every price and every reserved appointment. Times are a guide: some hair lifts more slowly and needs a little longer.';
  const careIntro = 'For dry, brittle, stressed or damaged hair, with a plan suited to its condition and adjusted over successive appointments as the hair responds. Existing split ends can only be removed by trimming. Treatment prices are starting prices: the final price depends on the length, thickness and condition of your hair.';
  const massageIntro = 'A relaxing massage for the scalp, temples, neck and upper shoulders that releases tension and creates a deep sense of calm.';

  /* Treatment pages, new design (10 Dec 2026 briefing + design canvas). */
  t('haircuts', {
    title: 'Haircuts', metaTitle: 'Haircuts and Signature Blow-Dry',
    seoDescription: 'Haircuts at Maison Coiffure: €35 at every length, student haircut €30, teen haircut €25, including consultation, wash and quick blow-dry. Curly cuts at the same price. Signature Blow-Dry from €40, or an extra €25 or more after a haircut.',
    eyebrow: 'Treatments',
    lede: 'Great hair is about the right shape, movement and attention to detail.',
    media: 'ladies-blowdry',
    mediaExtra: ['gents-texture', 'ladies-lob'],
    body: `Whether you love long layers, natural curls or a fresh new cut, every hairstyle is created to suit you, your hair and your personality. Every haircut includes a personal consultation, hair wash, haircut and quick blow-dry, and there is always enough time to do things properly.`,
    lengthPanel: 'top',
    priceSections: [
      { id: 'haircuts', heading: 'Haircuts', intro: haircutsIntro, groups: ['haircuts'],
        feature: curlBlock('**More about curls** on the [Curls page](/treatments/curls).') },
      { id: 'styling', heading: 'Signature Blow-Dry', intro: blowDryIntro, groups: ['signature-blow-dry'], notes: [blowDryNote] },
    ],
    groups: ['haircuts', 'signature-blow-dry'],
    ctaLabel: 'Book an appointment',
    waMessage: 'Hello Maison Coiffure, I would like to book a haircut.',
  });

  t('curls', {
    title: 'Curls', metaTitle: 'Curly haircuts and curl care',
    seoDescription: 'Curly haircuts at Maison Coiffure: cut dry, curl by curl, by a curl specialist, at the regular haircut price of €35. Curl treatments from €39.',
    eyebrow: 'Curl specialist',
    lede: 'Curly hair needs a different approach from straight hair. And it is what I love doing most.',
    media: 'curls-long',
    body: `I have trained specifically in cutting curls. Every curl pattern, from loose waves to tight coils, asks for its own approach: understanding how your hair naturally moves, falls and springs back, and enhancing that rather than flattening it. The aim is a shape that suits your face, your style and your life.

Expect a calm, personal appointment, advice on caring for and styling your curls at home, and a cut that lets your natural texture shine.`,
    feature: {
      eyebrow: 'Step by step',
      heading: 'How a curl cut works',
      points: [
        '**Come as you are:** with your hair loose, styled the way you normally would.',
        '**We look first:** your curl pattern, how it falls, and what you would like.',
        '**Cut dry, curl by curl,** so I can see exactly how each curl falls and springs back.',
        '**Sometimes one step more:** a wash, then a second refining cut on wet hair. Then €12.50 is added, and I always tell you beforehand.',
      ],
    },
    lengthPanel: 'bottom',
    priceSections: [
      { id: 'curly-haircut', heading: 'Curly haircut',
        intro: 'A curly cut is a regular haircut: same price, same time. Includes a consultation, dry cut, wash and quick blow-dry.',
        groups: ['haircuts', 'curl-extra'],
        rowOrder: ['Haircut', 'Student haircut', 'Teen haircut', 'Extra wash and wet cut', 'Extra thick and/or very long hair'],
        copyOverrides: { 'Haircut': 'Curly, wavy or coily, cut dry curl by curl', 'Teen haircut': 'Ages 12 to 17' } },
      { id: 'curl-treatment', heading: 'Curl treatment',
        intro: 'A curl-conscious nourishing treatment that hydrates, reduces frizz and supports your natural curl pattern, without weighing curls down. Book it on its own or together with your cut. Starting prices: the final price depends on length, thickness and condition.',
        groups: ['curl-treatment'] },
    ],
    groups: ['haircuts', 'curl-extra', 'curl-treatment'],
    ctaLabel: 'Book an appointment',
    waMessage: 'Hello Maison Coiffure, I would like to book a curly haircut.',
  });

  t('colouring', {
    title: 'Colouring', metaTitle: 'Colouring: permanent, semi-permanent and toner',
    seoDescription: 'Colouring at Maison Coiffure: permanent colour from €49, semi-permanent colour from €39 and toners from €30. First colour visits start with a free 15-minute consultation.',
    eyebrow: 'Treatments',
    lede: 'Colour that suits your hair, agreed together before anything touches it.',
    media: 'colour-copper',
    /* Jolene's text, word for word, without the "neither makes hair lighter" sentence (briefing). */
    body: `Permanent colour provides lasting colour change and grey coverage. Semi-permanent colour adds tone, depth and richness and fades gradually. A toner makes a softer, translucent tonal adjustment, neutralises unwanted warmth or refreshes shine.`,
    feature: {
      eyebrow: 'Colour consultation',
      heading: 'First, a free consultation',
      points: [
        '**New to Maison Coiffure?** Every colour, toner or highlight visit starts with a free 15-minute consultation. After that we plan an appointment to make your hair beautiful.',
        "**What we do:** discuss your hair history and wishes, look at your hair's condition and natural tones, and agree the treatment, timing and estimated price.",
        '**In person is preferred,** especially for complex colours, damaged hair, colour corrections and big changes. Video or phone with clear daylight photos is sometimes possible.',
        '**Returning colour clients** book their agreed treatment directly.',
      ],
    },
    lengthPanel: 'top',
    priceSections: [
      { id: 'colour', heading: 'Colour', intro: colourIntro, groups: ['permanent-colour', 'semi-permanent-colour', 'toner'] },
    ],
    after: [
      '**Permanent colour** may lighten untreated natural hair within technical limits, assessed first during the consultation. For the lengths and ends a gentler semi-permanent colour or toner may be recommended to protect the hair.',
      '**Semi-permanent colour** fades gradually with washing.',
      '**A toner** is softer still and is already included with every highlight treatment.',
    ],
    groups: ['colour-consultation', 'permanent-colour', 'semi-permanent-colour', 'toner'],
    ctaLabel: 'Book a free colour consultation',
    waMessage: 'Hello Maison Coiffure, I would like to book a free Colour and Highlight Consultation.',
  });

  t('highlights-lowlights', {
    title: 'Highlights / Lowlights', metaTitle: 'Highlights and lowlights, toner included',
    seoDescription: 'Foil highlights from €95 and cap highlights from €75 at Maison Coiffure, always including a finishing toner and a quick blow-dry. Lowlights are planned personally in consultation.',
    eyebrow: 'Treatments',
    lede: 'Light, dimension and depth, with the finishing toner included in every price.',
    media: 'highlights-blonde',
    body: `Foil highlights create carefully placed lighter sections and dimension throughout the hair. Cap highlights create evenly spread, fine highlights: a soft, sun-kissed effect in less time than foils, for short hair and medium-length hair that stays above the shoulders.

In both cases a finishing toner is part of the treatment, included in the price and in the reserved time, so the result is refined rather than unfinished. A quick blow-dry is included too.`,
    feature: {
      eyebrow: 'Good to know',
      heading: 'Highlights/Lowlights and your first visit',
      points: [
        '**Free consultation first.** Before your first lowlight and/or highlight treatment we take 15 minutes to look at your hair and agree the technique, timing and estimated price.',
        '**Lowlights** add depth instead of light. They are planned personally in the consultation, based on your current colour, condition and the result you want.',
        '**Times are a guide:** some hair lifts more slowly and needs a little longer.',
      ],
    },
    lengthPanel: 'top',
    priceSections: [
      { id: 'highlights', heading: 'Prices', intro: highlightsIntro, groups: ['foil-highlights', 'cap-highlights'] },
    ],
    groups: ['foil-highlights', 'cap-highlights'],
    ctaLabel: 'Book a free colour consultation',
    waMessage: 'Hello Maison Coiffure, I would like to book a free Colour and Highlight Consultation for highlights.',
  });

  /* Superloop discontinued 10 Dec 2026: page deleted, /treatments/superloop
     redirects to /treatments. */

  /* Gracefully Grey plan RETIRED 24 Nov 2026: kept as an unpublished draft so
     the copy survives privately in Studio; /treatments/grey-hair redirects. */
  t('grey-hair', {
    title: 'Grey Hair', metaTitle: 'Gracefully Grey: grey-hair transition and care',
    summary: 'RETIRED: the Gracefully Grey plan is no longer offered.',
    preview: '',
    seoDescription: 'Retired page.',
    lede: 'Embrace your natural grey, or grow it out gradually, at your own pace.',
    media: 'grey-bob',
    body: `The Gracefully Grey plan supports clients who want to embrace their natural grey or gradually move away from coloured hair. The objective is a considered transition that suits your current colour, condition, preferences and pace.

Tonal work can soften the contrast between regrowth and coloured lengths, refine cool, grey and ash tones, and neutralise unwanted warmth, without losing what makes your hair yours.

Everything starts with a personal consultation. We assess the regrowth, existing colour and condition, and agree a treatment plan that may include highlights, lowlights, colour blending, colour removal or toning. You then receive a personal quotation for the agreed plan; there is no generic price for work this personal.`,
    groups: ['gracefully-grey'],
    ctaLabel: 'Book a Gracefully Grey consultation',
    waMessage: 'Hello Maison Coiffure, I would like to book a Gracefully Grey consultation.',
  }, false);

  /* Head Massage: text stays (briefing), new layout only. */
  t('head-massage', {
    title: 'Head Massage', metaTitle: 'Indian Head Massage',
    seoDescription: 'Indian Head Massage at Maison Coiffure: €39 for 30 minutes or €55 for 45 minutes of unhurried attention for the scalp, temples, neck and shoulders.',
    eyebrow: 'Treatments',
    lede: 'A relaxing massage for the scalp, temples, neck and upper shoulders.',
    media: '',
    body: `An Indian Head Massage helps release tension and create a deep sense of calm. In the quiet of a small home salon, without rows of chairs or background bustle, half an hour of focused attention can do a remarkable amount.

The extended massage allows more time for the neck and shoulders, where most of us hold the day's tension. Both versions combine beautifully with a haircut or treatment in the same visit.`,
    lengthPanel: 'none',
    priceSections: [
      { id: 'massage', heading: 'Prices', intro: 'Scalp, temples, neck and upper shoulders: released tension and a deep sense of calm.', groups: ['head-massage'], small: true },
    ],
    groups: ['head-massage'],
    ctaLabel: 'Book an appointment',
    waMessage: 'Hello Maison Coiffure, I would like to book an Indian Head Massage.',
  });

  /* Cut & Coach: new canonical page per the 24 Nov 2026 feedback and the
     client's "Cut & Coaching.pages" copy. Body text is hers, verbatim. */
  t('cut-coach', {
    title: 'Cut & Coach', metaTitle: 'Cut & Coach: hair, and if you want, coaching',
    seoDescription: 'Cut & Coach at Maison Coiffure: a real coaching session woven through your haircut or colour, or a separate session without the scissors. The intake is free. In English or Dutch.',
    path: '/cut-coach',
    eyebrow: 'Cut & Coach',
    lede: 'A real coaching session, in a place you might not expect.',
    languageLine: 'Sessions in English or Dutch, whichever feels most natural to you.',
    media: 'cut-coach-chair',
    body: `Most people know what it's like to tell their hairdresser more than they meant to. The chair, the mirror, an hour that is just for you: it lowers your guard. At Maison Coiffure I use that space on purpose. Not for small talk, but for a proper coaching conversation about whatever is on your mind, while I work on your hair. Or without the scissors, if you prefer.

And yes, I know: a hairdresser who has also run companies, worked between Europe and India for fourteen years, who has been coaching for years and is training in Professional Communication and Systemic Work at Phoenix Opleidingen. It's an unusual combination. My CV doesn't fit on one page, and my career doesn't fit in one box either. I stopped apologising for that a while ago. It turns out that everything I've done comes together quite naturally in one chair.

**When it comes up on its own.** Sometimes you book a normal hair appointment and, somewhere between the shampoo and the scissors, we stumble upon something bigger. I won't turn that into a coaching session you didn't ask for. If I think I can help, I may say so. You can then decide whether you'd like to book a session another time or not at all. Coaching isn't therapy and doesn't replace it. If I notice you need a different kind of help, I'll tell you honestly and help you find it. What you share in the chair stays in the chair.

_"You don't need a crisis. You do need a question, or to be willing to find one."_`,
    readMoreLabel: 'Read more about how a session works',
    readMore: `**We start with what you actually want.** Most people come in with a complaint: what bothers them, what other people do. Underneath it there is almost always a wish. The first part of a session is finding that wish and turning it into a question we can work with. That question stays at the centre. It's your session, not my agenda. And we can always make another appointment if you need more time.

**I look at patterns, not just situations.** The manager who never listens, the partner who leaves every decision to you, the job you keep outgrowing. Often the situation changes and the pattern stays the same. Together we look at what keeps repeating, where you learned it and what it once did for you. Most patterns started out as a clever solution. They've just outlived their use.

**I take the part of you that resists seriously.** When part of you wants something and another part keeps stopping you, that second part usually has a good reason. Instead of fighting it, we find out what it's trying to protect. That's often where things start to move.

**Who are you in relation to others?** How you give and take. Where you look after others at your own expense, step in as the rescuer, or wait to be rescued. What you carry with you from the family you grew up in. These dynamics show up at work as much as at home.`,
    priceHeading: 'Ways to book',
    groups: ['coaching'],
    priceBook: { label: 'Book', href: '/book', note: 'In English or Dutch' },
    showCancellation: true,
    ctaLabel: 'Book a Cut & Coach appointment',
    ctaHref: '/book?service=cut-coach',
    waMessage: 'Hello Maison Coiffure, I would like to book a Cut & Coach appointment.',
  });

  t('salon-party', {
    title: 'Salon Party', metaTitle: 'Salon Party',
    path: '/workshops/salon-party',
    eyebrow: 'Workshops',
    seoDescription: 'A Salon Party with Maison Coiffure: a relaxed salon experience with friends or family, at your home or at the salon. Haircuts, styling, treatments and head massages, arranged by personal quote.',
    lede: 'A relaxed salon experience with the people you like most, at your home or at Maison Coiffure.',
    media: 'care-waves',
    body: `Invite Maison Coiffure into your home for a relaxed salon experience with friends or family. A gathering can include haircuts, styling, nourishing hair treatments, WellaPlex and Indian Head Massage, with hair analysis, home-care advice and styling tips tailored to the group. It suits birthdays, life transitions, bridal showers or simply a shared evening of care.

As the host you provide the setting, drinks and snacks; Maison Coiffure brings a washbasin, towels and products, and the group chooses a focus beforehand. Colour work on location requires a prior consultation, so the appropriate products can be prepared.`,
    venues: {
      heading: 'Two ways to gather',
      home: '**At your home.** The salon comes to you, and the evening stays entirely yours.',
      salon: '**At Maison Coiffure.** Come to the salon as a group and let the home-salon calm do its work.',
      note: 'Tell us your preferred location, date, group size and treatments, and we will send you a personal quote.',
    },
    enquiry: 'Salon Party',
    groups: [],
    ctaLabel: 'Request a quote',
    waMessage: 'Hello Maison Coiffure, I would like to request a quote for a salon party.',
  });

  /* ---- stylist (new biography supplied 24 Nov 2026, her wording) ---- */
  seedRecord('stylist:founder', 'stylist', 'About me', {
    slug: 'founder',
    displayName: '',            // open item: owner display name not yet supplied
    role: 'Hairstylist & coach, founder of Maison Coiffure',
    portrait: 'stylist-portrait-light',
    intro: 'Hairstylist, curl specialist and coach. One client at a time, in my salon at home at IJburg.',
    specialties: ['Haircuts, with a specialism in curls', 'Hair care and recovery', 'Coaching alongside hairdressing', 'Salon parties and workshops'],
    active: true,
    order: 0,
    bookingHref: '/book',
    story: `I'm Jolene. I trained at the Nederlandse Kappersakademie and qualified as a hairdresser and colour specialist in 2025 and was named the best of my class at the diploma ceremony. I specialise in curls and long hair, and I cut men's hair too. I did my curl training at The Color, during my three-month internship there. After graduating, I spent time in India cutting hair as a volunteer in orphanages.

## Before the scissors

I'm an entrepreneur at heart. Over the years I've run an events business, a fashion vocational school in Amsterdam and a small factory with tailors. In 2015 I co-founded THEY VISUALIZE VALUE in India, a brand consulting and marketing agency, and for more than ten years I led its operations, finances and people.

I lived in India for six years and have worked there for more than fourteen. I often found myself between European and Indian teams who struggled to understand each other: listening, translating expectations, helping them find a way to work together. That's how I grew into intercultural consultancy, supporting expats and international teams.

That work led me to coaching, which I have been doing for years within THEY VISUALIZE VALUE. To deepen it, I'm training in Professional Communication and Systemic Work at Phoenix Opleidingen in Utrecht, which I will complete in June 2028.

## Why it fits together

Whether in a boardroom, between cultures or in my chair, I keep ending up in the same place: next to people in the middle of a change. At Maison Coiffure I bring all of that together. Sometimes that means a great haircut. Sometimes it's a conversation that moves something. Sometimes both.`,
  });

  /* ---- pages ---- */
  const quote = 'Sometimes you need a haircut. Sometimes you need a coach. Sometimes you need both.';

  seedRecord('page:home', 'page', 'Home', {
    slug: '', template: 'home',
    seo: {
      title: 'Maison Coiffure · Personal hair salon in IJburg, Amsterdam',
      description: 'A small, personal hair salon in IJburg, Amsterdam. Haircuts, curls, colouring, hair care, head massage and, if you want, coaching in the same chair. By appointment only.',
    },
    hero: {
      visible: true,
      mediaDesktop: images.heroJetteLandscape.slug, mediaMobile: images.heroJette.slug,
      line: 'Hair, and if you want, coaching. In the same chair.',
    },
    intro: {
      visible: true, watermark: true,
      heading: quote,
      body: "Maison Coiffure is a small, personal hair salon at my home at IJburg, Amsterdam, and on location. Hairdressing and coaching come together here: you can simply book a haircut, colour or treatment and nothing more, or combine your appointment with an explicitly booked coaching session. You decide what you come for.",
      tagline: 'Personal attention, honest advice and enough time to do things properly.',
      primaryCta: { label: 'Explore treatments and prices', href: '/treatments' },
      secondaryCta: homeIntroCoachCta,
    },
    aboutCards: {
      visible: true, autoMove: true, speed: 'standard',
      heading: 'Get to know Maison Coiffure',
      cards: [
        { media: 'philosophy-look', label: 'Philosophy', title: 'MC Philosophy', summary: 'What Maison Coiffure believes, and how hairdressing and optional coaching belong together.', href: '/about/philosophy', cta: 'Read the philosophy', visible: true },
        { media: 'stylist-portrait-light', label: 'The person', title: 'About me', summary: 'From entrepreneur to hairstylist and coach: the story behind the chair.', href: '/about/me', cta: 'Meet the hairstylist', visible: true },
        { media: 'cut-coach-chair', label: 'Cut & Coach', title: 'Hair, and if you want, coaching', summary: 'A real coaching session woven through your appointment. The intake is free.', href: '/cut-coach', cta: 'Discover Cut & Coach', visible: true },
        { media: 'workshop-curls', label: 'Workshops', title: 'Learn it from a hairdresser', summary: 'Curls, blow-drying and cutting workshops in small groups, at the kitchen table.', href: '/workshops', cta: 'See the workshops', visible: true },
        { media: 'haircut-lob-new', label: 'Treatments', title: 'Treatments & prices', summary: 'Every service with a clear explanation, a transparent price and the time it deserves.', href: '/treatments', cta: 'Explore the catalogue', visible: true },
        { media: 'grey-bob', label: 'Practical', title: 'Visit Maison Coiffure', summary: 'A home salon in Steigereiland Noord, Amsterdam-IJburg, by appointment only.', href: '/contact', cta: 'Plan your visit', visible: true },
      ],
    },
    brands: { visible: true, autoMove: true, speed: 'standard', heading: 'Brands we work with' },
    explorer: {
      visible: true, heading: 'Treatments and prices',
      lede: 'Every service has a clear explanation, a transparent price and enough time reserved to do it properly. First colour visits start with a free consultation.',
      footerLink: 'See all treatments and prices, including styling, hair care and recovery',
    },
    salonParty: {
      visible: true, media: 'care-waves', heading: 'Together, in either location',
      body: `Invite Maison Coiffure into your home for a relaxed salon experience with friends or family, or come to the salon as a group. The programme can include haircuts, styling, hair treatments and Indian head massages, tailored to your gathering.

Tell us your preferred location, date, group size and the treatments you are interested in, and we will prepare a personal quote.`,
      cta: 'Enquire about a salon party', href: '/workshops/salon-party',
    },
    recentWork: { visible: true, heading: 'Recent work', media: ['haircut-bob', 'colour-copper', 'curls-defined'] },
    practical: {
      visible: true, heading: 'Practical, from the start',
      body: `Steigereiland Noord, Amsterdam-IJburg, by appointment only. Walk-ins cannot be accommodated; every visit is by appointment.

On location, Maison Coiffure works in Amsterdam, Amstelveen and Diemen, at homes for salon parties and workshops.`,
      asideHeading: 'Also at Maison Coiffure',
      asideLinks: [
        { label: 'Workshops', href: '/workshops', note: 'Curls, blow-drying and cutting, in small groups.' },
        { label: 'Salon Party', href: '/workshops/salon-party', note: 'A relaxed salon experience together, at your home or at Maison Coiffure.' },
      ],
    },
  });

  /* MC Philosophy: full text replaced with the client's "MC Philosophy NEW"
     copy (NEW/Philosophy.pages, her latest 24 Nov revision, verbatim) and
     her chosen photograph IMG_3239. */
  seedRecord('page:philosophy', 'page', 'MC Philosophy', {
    slug: 'about/philosophy', template: 'standard', eyebrow: 'About',
    seo: { title: 'MC Philosophy', description: "The idea Maison Coiffure is built on: you don't have to choose between taking care of how you look and taking care of what's going on inside. Hair, coaching, or both — you decide what you come for." },
    heading: 'MC Philosophy',
    lede: "You don't have to choose between taking care of how you look and taking care of what's going on inside.",
    sections: [
      { id: 's1', type: 'richtext', visible: true, text: `That is the idea Maison Coiffure is built on. It isn't a slogan. It's something I see in my chair again and again.

People rarely change their hair for no reason. A new job, the end of a relationship, going grey, coming out of a difficult period, finally feeling at home in yourself. A haircut can mark a change, celebrate one, or give you the push to start one. I take that seriously, without making it heavier than it is.

And a good cut is worth it on its own. Not every appointment needs a deeper meaning. The craft comes first: a cut that suits you, colour that works, curls that finally do what they're supposed to. If that's all you came for, that's all you get.

You decide what you come for. Hair, coaching, or both. I don't bring up deeper topics unless you want me to. You set the depth, not me.

Time and attention are important. Maison Coiffure has one client at a time, in a small salon at my home at IJburg. No rows of chairs and no one waiting for your seat. A place where you can actually think, or not think at all.` },
      { id: 's2', type: 'cta', visible: true, label: 'Curious who is behind the chair? Meet the hairstylist', href: '/about/me' },
      { id: 's3', type: 'cta', visible: true, label: 'Discover Cut & Coach', href: '/cut-coach' },
    ],
    aside: {
      media: 'philosophy-look',
      noteTitle: 'Coaching is always your choice',
      noteText: 'Ordinary listening and personal attention are part of every appointment and are never charged as coaching. A coaching session is something you explicitly book, at a clear price, on the [Cut & Coach page](/cut-coach).\n\nCurious first? The intake is free, during your haircut, online or in person. [Discover Cut & Coach](/cut-coach)',
    },
  });

  seedRecord('page:hairstylists', 'page', 'About me', {
    slug: 'about/me', template: 'stylists', eyebrow: 'About',
    seo: { title: 'About me', description: 'Meet Jolene, hairstylist, curl specialist and coach, and founder of Maison Coiffure: trained at the Nederlandse Kappersakademie, entrepreneur at heart, one client at a time at IJburg.' },
    heading: 'About me',
    lede: 'Hairstylist, curl specialist and coach. One client at a time, in my salon at home at IJburg.',
  });

  seedRecord('page:treatments', 'page', 'Treatments', {
    slug: 'treatments', template: 'treatments-index', eyebrow: 'Treatments',
    seo: { title: 'Treatments and prices', description: 'Every Maison Coiffure treatment with its price and time per hair length: haircuts, Signature Blow-Dry, colour, highlights with toner included, hair care and recovery, and Indian head massage.' },
    heading: 'Treatments and prices',
    lede: 'Colour, highlight and/or toner visits always start with a free consultation. After that we plan an appointment to make your hair beautiful.',
    /* 10 Dec 2026 design. Cut & Coach and Salon Party have their own pages. */
    priceSections: [
      { id: 'haircuts', heading: 'Haircuts', intro: haircutsIntro, groups: ['haircuts'],
        feature: curlBlock() },
      { id: 'styling', heading: 'Signature Blow-Dry', intro: blowDryIntro, groups: ['signature-blow-dry'], notes: [blowDryNote] },
      { id: 'colour', heading: 'Colour', intro: [colourIntro, colourConsultationText], groups: ['colour-consultation', 'permanent-colour', 'semi-permanent-colour', 'toner'],
        notes: [colourNote] },
      { id: 'highlights', heading: 'Highlights', intro: highlightsIntro, groups: ['foil-highlights', 'cap-highlights'] },
      { id: 'care', heading: 'Hair Care & Recovery', intro: careIntro, groups: ['nourishing-treatment', 'curl-treatment', 'wellaplex', 'recovery-programme'] },
      { id: 'massage', heading: 'Head Massage', intro: massageIntro, groups: ['head-massage'], small: true },
    ],
    onLocation: '**Salon Party and workshops on location.** [Salon parties](/workshops/salon-party) at your home or at Maison Coiffure, and [workshops](/workshops) at your place with 4 to 6 guests, work by quote. Tell us about your group and location, and we will prepare a personal proposal.',
  });

  /* Corporate Salon RETIRED as a public destination 24 Nov 2026 (replaced by
     Workshops). Preserved as an unpublished draft; URL redirects. */
  seedRecord('page:corporate-salon', 'page', 'Corporate Salon', {
    slug: 'for-businesses/corporate-salon', template: 'business', eyebrow: 'For Businesses',
    seo: { title: 'Corporate Salon', description: 'Retired page.' },
    heading: 'Corporate Salon',
    lede: 'Bring Maison Coiffure to your workplace or organisation for a tailored day of haircuts, treatments and personal care.',
    media: 'haircut-short',
    enquiryType: 'Organisation',
    enquiryHeading: 'Request a corporate salon quote',
    body: `We create the programme around your location, group size and available time. A coworking space can offer its members a salon day; a larger company can book the salon as a workplace treat, a wellbeing day or part of an event.

The programme can draw on the full [Maison Coiffure catalogue](/treatments): haircuts, styling, nourishing treatments and Indian head massages, delivered with the same calm and personal attention as in the salon. Half-day visits and recurring arrangements can be discussed.

Every corporate enquiry is quoted personally. Tell us about your organisation, location and group, and we will design a day that fits.`,
  }, false);

  /* Care Homes removed 10 Dec 2026: salon parties and workshops take its
     place; /for-businesses/care-homes redirects to /workshops. */

  /* Blog RETIRED from the public site 24 Nov 2026; preserved as a draft. */
  seedRecord('page:blog', 'page', 'Blog', {
    slug: 'blog', template: 'blog-index', eyebrow: 'Blog',
    seo: { title: 'Blog', description: 'Retired page.' },
    heading: 'Notes from the salon',
    lede: 'Articles will appear here as they are written: honest, practical pieces at the same unhurried pace as the salon itself.',
    topics: ['Grey hair', 'Hair recovery', 'Self-care', 'Care homes'],
  }, false);

  /* Workshops: new public destination per the 24 Nov 2026 feedback, using
     the client's "MC Workshops.pages" copy (verbatim; two obvious typos
     normalised: "LENGHT"→"length", "Januari"→"January"; the January and
     March dates are listed under 2026 in the source but follow December
     2026, so they are presented as 2027 — flagged in the handoff). */
  seedRecord('page:workshops', 'page', 'Workshops', {
    slug: 'workshops', template: 'workshops', eyebrow: 'Workshops',
    seo: { title: 'Workshops at Maison Coiffure', description: 'Curls, blow-drying and cutting workshops at Maison Coiffure: small groups of up to 6 at the kitchen table at IJburg, Amsterdam, or at your place with 4 to 6 guests. Prices and dates.' },
    heading: 'Workshops at Maison Coiffure',
    lede: 'Learn it from a hairdresser, at the kitchen table.',
    intro: `Your hair looks its best when you know what it needs. In my workshops I show you what I do in the chair so you can do it yourself at home. We work in small groups at my home at IJburg, or at yours if you are with 4 to 6 guests, with coffee and none of the salon rush. You can ask anything and you'll leave with a technique you can use straight away.`,
    workshops: [
      {
        id: 'curls',
        title: 'Curls: care and styling',
        facts: '2.5 hours · max. 6 participants · €65',
        media: 'workshop-curls',
        body: `Curls need their own approach. You'll learn what curls you have, how to wash, nourish and style them so they keep their shape. You'll also find out why a product suddenly seems to stop working after a few weeks, and what to do about it. You also get the best recipe to make your own mask! You practise on each other and on yourself and go home with your own curl brush and a set of reference cards with a lot of valuable information.`,
      },
      {
        id: 'blow-drying',
        title: 'Blow-drying like a hairdresser',
        facts: '2.5 hours · max. 6 participants · €54',
        media: 'workshop-blowdry',
        body: `You can get that glossy, full salon finish at home. You'll learn which brush to use when, how to build volume and how to get hair smooth and soft without damaging it. You learn about products and you go home with a set of reference cards with a lot of valuable information. You wash and blow-dry each other's hair and your own hair, so you learn it with your own hands.`,
      },
      {
        id: 'cutting',
        title: 'Cutting: fringe and length',
        facts: '4 hours · max. 6 participants · €79 early bird (until 31 January 2027), then €89',
        media: 'workshop-fringe',
        body: `Learn to trim a fringe, take a little length off and give your kids a simple haircut. Everyone works on their own practice head, and on themselves, so you can practise calmly without anyone sitting under the scissors. I'll teach you my own method for length, which leaves the hair falling nicely rounded once it's cut. For your proper haircut, you can always still come to me. You go home with a pair of scissors and a set of reference cards with a lot of valuable information.`,
      },
    ],
    schedule: [
      { month: 'December 2026', rows: ['Friday 11 December — Curls 10:00-12:30 · Blow-drying 15:00-17:30 (Fully booked)', 'Wednesday 16 December — Blow-drying 10:00-12:30 · Curls 15:00-17:30 (Fully booked)'] },
      { month: 'January 2027', rows: ['Wednesday 13 January — Curls 10:00-12:30 · Blow-drying 15:00-17:30', 'Wednesday 27 January — Cutting 14:00-18:00', 'Saturday 30 January — Curls 10:00-12:30 · Blow-drying 15:00-17:30'] },
      { month: 'March 2027', rows: ['Saturday 20 March — Curls 10:00-12:30 · Blow-drying 15:00-17:30', 'Saturday 27 March — Cutting 10:00-14:00'] },
    ],
    closing: "Groups are small, so once a workshop is full, it's full. Book your spot with the form below or send a DM on Instagram, and let me know if you'd prefer the workshop in English or Dutch.",
  });

  seedRecord('page:gallery', 'page', 'Gallery', {
    slug: 'gallery', template: 'gallery', eyebrow: 'Gallery',
    seo: { title: 'Gallery', description: 'Before and after: haircuts, curls and colour from Maison Coiffure, with each transformation shown side by side.' },
    heading: 'Before & after',
    lede: 'Real hair, real clients, no filters: each transformation shown side by side, straight from the Maison Coiffure chair.',
    pairs: galleryPairs.map((p) => ({ label: p.label, before: p.before.slug, after: p.after.slug, visible: true })),
    media: ['haircut-lob-new', 'ladies-lob', 'gents-texture', 'haircut-layers', 'gents-short', 'philosophy-look'],
    note: 'More of the day-to-day lives on [Instagram](https://www.instagram.com/maisoncoiffure.nl/). If your hair appears here and you would like it taken down, [let us know](/contact) and it will be.',
  });

  seedRecord('page:contact', 'page', 'Contact', {
    slug: 'contact', template: 'contact', eyebrow: 'Contact',
    seo: { title: 'Contact', description: 'Contact Maison Coiffure in Steigereiland Noord, Amsterdam-IJburg: book online, or WhatsApp, email or Instagram for general questions. By appointment only, Monday to Saturday.' },
    heading: 'Say hello',
    lede: 'Contact is for general questions; you will always get a personal reply.',
    visitLine: 'By appointment only, Monday to Saturday. You receive the exact address when your appointment is confirmed.',
  });

  seedRecord('page:book', 'page', 'Book an appointment', {
    slug: 'book', template: 'book', eyebrow: 'Book',
    seo: { title: 'Book an appointment', description: 'Choose your treatments and book an appointment at Maison Coiffure. For your first colour, toner or highlights visit, start with a free 15-minute consultation.' },
    heading: 'Book an appointment',
    lede: '',
    afterEmbed: 'First colour or highlight visit, or a question?',
  });

  /* Alternate homepage (A1-A7): its own record so the composition of / is
     untouched. */
  seedRecord('page:althome', 'page', 'Alternate homepage', {
    slug: 'althome', template: 'althome',
    seo: {
      title: 'Maison Coiffure · Hair, and if you want, coaching',
      description: 'Maison Coiffure, a personal home salon in Steigereiland Noord, Amsterdam-IJburg. See treatments and prices, examples of recent work, and request an appointment — by appointment only.',
    },
    hero: {
      media: 'hero-wide', mediaMobile: 'hero-curls',
      heading: 'A personal hair salon in Steigereiland Noord, Amsterdam-IJburg',
      line: 'Hair, and if you want, coaching. In the same chair.',
      sub: 'One client at a time, at the salon or at your place — by appointment only.',
      bookingLabel: 'Request an appointment', bookingHref: '/book',
      secondaryLabel: 'Explore treatments and prices', secondaryHref: '#treatments',
    },
    nextStep: 'Send your request via WhatsApp or email; Maison Coiffure replies personally to confirm the appointment.',
  });

  /* ---- reference data ---- */
  seedRecord('settings:booking', 'settings', 'Booking rules', {
    hairLengths, globalPriceCondition, cancellationPolicy,
    consultationNote: "If you're new to Maison Coiffure and would like a colour, toner or highlight treatment, a free 15-minute colour consultation is required first. We discuss your hair history and wishes, analyse your hair's condition and natural tones, and create a personalised colour plan just for you. Returning colour clients book their agreed treatment directly.",
    allergyNote: 'Please tell us before your appointment about allergies, scalp conditions, sensitivities, medication or previous reactions to colouring products.',
  });

  /* ---- retired URLs (24 Nov 2026): deliberate successors ---- */
  const redirects: [string, string][] = [
    ['/blog', '/'],
    ['/treatments/grey-hair', '/treatments'],
    ['/for-businesses/corporate-salon', '/workshops'],
    ...BRIEFING_REDIRECTS,
  ];
  ops.push(async (c) => {
    for (const [from, to] of redirects) {
      await c.query(
        `INSERT INTO redirects(from_path, to_path, created_at) VALUES($1,$2,$3)
         ON CONFLICT(from_path) DO UPDATE SET to_path = excluded.to_path`,
        [from, to, now()]
      );
    }
    await c.query(
      `INSERT INTO config(key, value) VALUES('assistant_token', $1) ON CONFLICT(key) DO NOTHING`,
      [randomBytes(24).toString('hex')]
    );
    await c.query(
      `INSERT INTO config(key, value) VALUES('seeded_at', $1) ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
      [now()]
    );
  });
}
