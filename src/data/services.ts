/**
 * Maison Coiffure service catalogue: the single source for every price and
 * time on /treatments, the treatment pages, /book, the homepage previews and
 * the assistant export (seeded into the shared service-group records, which
 * the owner edits in Studio → Services & prices).
 *
 * 11 Dec 2026: rebuilt for the developer briefing of 10 Dec 2026 and the PDF
 * "Maison Coiffure treatments and prices": one line per treatment with a
 * column per hair length, a time with every price, haircuts at one price for
 * all lengths (Haircut €35, Student €30, Teen €25, + €12.50 for extra thick
 * or very long hair), curly cuts at the regular haircut price, Superloop
 * discontinued, hair-care treatments as starting prices, new highlight
 * prices, and the new Cut & Coach prices.
 *
 * Price semantics: 'fixed' | 'from' | 'quote' | 'consultation' | 'extra'
 * ('extra' is a surcharge shown as "+ €12.50"). Unknown amounts stay unknown:
 * a blank is never €0. An option either has one price (amount + duration)
 * or a price per hair length (byLength, amountShort/Medium/Long with
 * durationShort/Medium/Long); an empty length amount means "Not available".
 */

export type PriceType = 'fixed' | 'from' | 'quote' | 'consultation' | 'extra';

export interface ServiceOption {
  bookingId?: string; // Stable across Studio price and copy changes
  name: string;
  copy?: string;
  priceType: PriceType;
  amount?: number | null; // EUR, single-price options
  duration?: string; // customer-facing time for a single price (or the shared time of a per-length row)
  byLength?: boolean;
  amountShort?: number | null;
  amountMedium?: number | null;
  amountLong?: number | null;
  durationShort?: string;
  durationMedium?: string;
  durationLong?: string;
  priceText?: string; // display override, e.g. "Colour price + €40"
  bookSuffix?: string; // extra words on the /book treatment line
  notBookable?: boolean; // surcharges: shown with the prices, not booked on their own
}

export interface ServiceGroup {
  id: string;
  title: string;
  sharedCopy?: string;
  headLabel?: string; // first column header above per-length rows
  singleHead?: boolean; // show the "All hair lengths" header above single-price rows
  durationInHead?: boolean; // the time is in the header, not repeated per row
  copyInRows?: boolean; // show sharedCopy as a short paragraph above this group's rows
  options: ServiceOption[];
  notes?: string[];
  showGlobalCondition?: boolean;
}

export const LENGTHS = [
  { key: 'Short', label: 'Short hair' },
  { key: 'Medium', label: 'Medium hair' },
  { key: 'Long', label: 'Long hair' },
] as const;

/** €35, €12.50 */
export function euro(n: number): string {
  return `€${Number.isInteger(n) ? n : n.toFixed(2)}`;
}

function amountLabel(type: PriceType, n: number | null | undefined): string {
  if (n == null || Number.isNaN(n)) return type === 'quote' ? 'Personal quotation' : 'Not available';
  switch (type) {
    case 'fixed':
      return n === 0 ? 'Free' : euro(n);
    case 'from':
      return `From ${euro(n)}`;
    case 'consultation':
      return n === 0 ? 'Free' : `${euro(n)} consultation`;
    case 'extra':
      return `+ ${euro(n)}`;
    case 'quote':
      return 'Personal quotation';
  }
}

/** The price of a single-price option, or the price of one hair length. */
export function priceLabel(o: ServiceOption, length?: 'Short' | 'Medium' | 'Long'): string {
  if (o.priceText && !length) return o.priceText;
  if (o.priceType === 'quote') return 'Personal quotation';
  if (length) return amountLabel(o.priceType, (o as any)[`amount${length}`]);
  return amountLabel(o.priceType, o.amount);
}

export function durationFor(o: ServiceOption, length?: 'Short' | 'Medium' | 'Long'): string {
  if (length) return (o as any)[`duration${length}`] || '';
  return o.duration || '';
}

/** One-line summary for the booking list: "€25 / €30 / €35", "From €75 / €85". */
export function priceSummary(o: ServiceOption): string {
  if (!o.byLength) return priceLabel(o);
  const amounts = LENGTHS.map((l) => (o as any)[`amount${l.key}`]).filter((a) => a != null) as number[];
  if (!amounts.length) return 'Personal quotation';
  const list = amounts.map(n => (o.priceType === 'extra' ? '+' : '') + euro(n)).join(' / ');
  return o.priceType === 'from' ? `From ${list}` : list;
}

/* ------------------------------------------------------------------ */

const HAIRCUT_TIME = '1 h to 1 h 30';

export const haircuts: ServiceGroup = {
  id: 'haircuts',
  title: 'Haircuts',
  sharedCopy: 'Every haircut includes a personal consultation, hair wash, haircut and quick blow-dry, created to suit you, your hair and your personality.',
  singleHead: true,
  options: [
    { bookingId: 'haircut', name: 'Haircut', copy: 'Consultation, wash, cut and quick blow-dry', priceType: 'fixed', amount: 35, duration: HAIRCUT_TIME },
    { bookingId: 'student', name: 'Student haircut', copy: 'With a valid student card', priceType: 'fixed', amount: 30, duration: HAIRCUT_TIME },
    { bookingId: 'teen', name: 'Teen haircut', copy: 'Ages 12 to 17. Haircuts are for ages 12 and up.', priceType: 'fixed', amount: 25, duration: HAIRCUT_TIME },
    { name: 'Extra thick and/or very long hair', copy: 'When your hair needs noticeably more time. Always discussed before we begin.', priceType: 'extra', amount: 12.5, notBookable: true },
  ],
  notes: [
    'These services apply to every client. Maison Coiffure uses inclusive, hair-based categories rather than separate menus for women and men.',
  ],
};

/** Curls are cut at the regular haircut price; only the optional extra step is listed here. */
export const curlExtra: ServiceGroup = {
  id: 'curl-extra',
  title: 'Curly haircut: extra wash and wet cut',
  sharedCopy: 'A curly cut is a regular haircut: same price, same time. Sometimes curls become even more beautiful with an extra wash and a second refining cut on wet hair.',
  options: [
    { name: 'Extra wash and wet cut', copy: 'Only when your curls need it, for adults and teens alike. I always tell you beforehand.', priceType: 'extra', amount: 12.5, notBookable: true },
  ],
};

export const signatureBlowDry: ServiceGroup = {
  id: 'signature-blow-dry',
  title: 'Signature Blow-Dry',
  sharedCopy:
    'Every appointment already ends with a quick blow-dry. The Signature Blow-Dry is a bit more: a personalised wash and styling with extra attention to shape, movement, shine and lasting style. Curls are welcome too: they are dried and styled with care.',
  headLabel: 'Service',
  options: [
    /* 13 Dec 2026 (Jolene): €25/€30/€35 are the prices when added to a
       haircut; a Signature Blow-Dry on its own is €15 more. */
    { bookingId: 'styling', name: 'Signature Blow-Dry', copy: 'On its own: washed and styled with volume, smoothness or movement', priceType: 'fixed', duration: '45 min', byLength: true, amountShort: 40, amountMedium: 45, amountLong: 50 },
    { bookingId: 'finish', name: 'Signature Blow-Dry after a haircut', copy: 'Added to the haircut price in place of the quick blow-dry', priceType: 'extra', duration: '+ 15 min', byLength: true, amountShort: 25, amountMedium: 30, amountLong: 35 },
  ],
  notes: ['Added to a haircut, a Signature Blow-Dry takes about 15 minutes longer than the quick blow-dry.'],
};

/**
 * 24 Nov 2026 client correction: the first-time colour/highlights
 * consultation is FREE.
 */
export const colourConsultation: ServiceGroup = {
  id: 'colour-consultation',
  title: 'Colour and Highlight Consultation',
  sharedCopy:
    "New to Maison Coiffure and would like a colour, toner or highlight treatment? A free 15-minute consultation comes first. We discuss your hair history and wishes, analyse your hair's condition and natural tones, and agree the treatment, timing and estimated price before anything touches your hair. In person is preferred for complex colours, highlights, damaged hair, colour corrections and major changes. A remote consultation by video or telephone is sometimes possible, supported by clear photographs taken in natural daylight.",
  options: [
    { bookingId: 'consultation', name: 'Consultation', copy: 'Mandatory for your first colour, toner or highlights visit', bookSuffix: '15 minutes (mandatory for your first visit)', priceType: 'fixed', amount: 0, duration: '15 min' },
  ],
};

export const permanentColour: ServiceGroup = {
  id: 'permanent-colour',
  title: 'Permanent colour',
  sharedCopy:
    'Permanent colour gives lasting change and grey coverage. It may lighten untreated natural hair within technical limits, assessed first during the consultation.',
  headLabel: 'Service',
  options: [
    { bookingId: 'roots', name: 'Permanent colour, roots only', copy: 'Visible regrowth, standard amount', priceType: 'from', amount: 49, duration: '1 h 30, all lengths' },
    { bookingId: 'permanent', name: 'Permanent colour, roots to ends', copy: 'All-over colour and grey coverage', priceType: 'from', byLength: true, amountShort: 59, amountMedium: 69, amountLong: 79, durationShort: '1 h 45', durationMedium: '2 h', durationLong: '2 h 15' },
  ],
};

export const semiPermanentColour: ServiceGroup = {
  id: 'semi-permanent-colour',
  title: 'Semi-permanent colour',
  sharedCopy: 'Semi-permanent colour adds noticeable tone and depth and fades gradually with washing.',
  headLabel: 'Service',
  options: [
    { bookingId: 'semi', name: 'Semi-permanent colour, all-over', copy: 'Tone, depth and an even, glossy finish', priceType: 'from', byLength: true, amountShort: 45, amountMedium: 55, amountLong: 65, durationShort: '1 h 15', durationMedium: '1 h 30', durationLong: '1 h 45' },
    { bookingId: 'semi-ends', name: 'Semi-permanent colour, mid-lengths and ends', copy: 'Refreshes faded lengths, roots untouched', priceType: 'from', byLength: true, amountShort: 39, amountMedium: 49, amountLong: 59, durationShort: '1 h', durationMedium: '1 h 15', durationLong: '1 h 30' },
  ],
};

export const toner: ServiceGroup = {
  id: 'toner',
  title: 'Toner',
  sharedCopy: 'A toner makes the softest adjustment, and is already included with every highlight treatment.',
  headLabel: 'Service',
  options: [
    { bookingId: 'toner', name: 'Toner', copy: 'Adjusts tone, neutralises warmth, refreshes shine', priceType: 'from', byLength: true, amountShort: 30, amountMedium: 40, amountLong: 50, durationShort: '1 h', durationMedium: '1 h 15', durationLong: '1 h 30' },
  ],
};

export const foilHighlights: ServiceGroup = {
  id: 'foil-highlights',
  title: 'Foil highlights',
  sharedCopy: 'Lighter sections, placed by hand, for natural brightness and dimension.',
  headLabel: 'Foil highlights',
  copyInRows: true,
  options: [
    { bookingId: 'foil-half', name: 'Half head', copy: 'Crown, parting and visible upper sections', priceType: 'from', byLength: true, amountShort: 95, amountMedium: 110, amountLong: 125, durationShort: '2 h 05', durationMedium: '2 h 20', durationLong: '2 h 35' },
    { bookingId: 'foil-three-quarter', name: 'Three-quarter head', copy: 'Most of the head including the sides, with natural depth underneath', priceType: 'from', byLength: true, amountShort: 120, amountMedium: 135, amountLong: 150, durationShort: '2 h 35', durationMedium: '2 h 50', durationLong: '3 h 05' },
    { bookingId: 'foil-full', name: 'Full head', copy: 'Throughout the entire head for all-over brightness', priceType: 'from', byLength: true, amountShort: 145, amountMedium: 165, amountLong: 185, durationShort: '2 h 50', durationMedium: '3 h 20', durationLong: '3 h 50' },
  ],
};

export const capHighlights: ServiceGroup = {
  id: 'cap-highlights',
  title: 'Cap highlights',
  sharedCopy:
    'Fine, evenly spread highlights, made by pulling selected strands through a highlighting cap. The advantage: a soft, even, sun-kissed effect in less time than foils. The trade-off: less control over exactly where each highlight falls. For short hair and medium-length hair that stays above the shoulders.',
  headLabel: 'Cap highlights',
  copyInRows: true,
  options: [
    { bookingId: 'cap-partial', name: 'Partial', copy: 'Part of the cap, for a subtle scattering of highlights', priceType: 'from', byLength: true, amountShort: 75, amountMedium: 85, amountLong: null, durationShort: '1 h 45', durationMedium: '2 h' },
    { bookingId: 'cap-full', name: 'Full', copy: 'The entire cap, for a fuller and brighter effect', priceType: 'from', byLength: true, amountShort: 85, amountMedium: 95, amountLong: null, durationShort: '2 h', durationMedium: '2 h 30' },
  ],
};

export const hairCare: ServiceGroup[] = [
  {
    id: 'nourishing-treatment',
    title: 'Nourishing Hair Treatment',
    sharedCopy: 'Restores moisture, softness and manageability and helps reduce breakage. Existing split ends can only be removed by trimming.',
    headLabel: 'Treatment',
    options: [
      { bookingId: 'nourish', name: 'Nourishing hair treatment', copy: 'Restores moisture, softness and manageability, helps reduce breakage', priceType: 'from', byLength: true, amountShort: 35, amountMedium: 45, amountLong: 55, durationShort: '45 min', durationMedium: '1 h', durationLong: '1 h 15' },
    ],
  },
  {
    id: 'curl-treatment',
    title: 'Curl Treatment',
    sharedCopy: 'Hydrates, reduces frizz and supports your natural curl pattern, without weighing curls down.',
    headLabel: 'Treatment',
    options: [
      { bookingId: 'curls', name: 'Curl treatment', copy: 'Hydrates, reduces frizz and supports your natural curl pattern, without weighing curls down', priceType: 'from', byLength: true, amountShort: 39, amountMedium: 49, amountLong: 59, durationShort: '45 min', durationMedium: '1 h', durationLong: '1 h 15' },
    ],
  },
  {
    id: 'wellaplex',
    title: 'WellaPlex Treatment',
    sharedCopy: 'Bond repair for weakened, coloured, lightened or chemically treated hair.',
    headLabel: 'Treatment',
    options: [
      { bookingId: 'wellaplex', name: 'WellaPlex', copy: 'Bond repair for weakened, coloured, lightened or chemically treated hair', priceType: 'from', byLength: true, amountShort: 49, amountMedium: 59, amountLong: 69, durationShort: '1 h', durationMedium: '1 h', durationLong: '1 h 15' },
    ],
  },
];

export const recoveryProgramme: ServiceGroup = {
  id: 'recovery-programme',
  title: 'Recovery Programme',
  sharedCopy:
    'Each session is tailored to the condition of your hair and may include WellaPlex, a restorative mask or deep hydration, a scalp massage, leave-in care, a light trim and personalised home-care advice. A light trim of damaged ends is included; a full haircut is a separate €35 service.',
  headLabel: 'Recovery programme · 2 h per session',
  durationInHead: true,
  copyInRows: true,
  options: [
    { bookingId: 'recovery', name: 'Single session', copy: "One intensive session for the hair's current condition", priceType: 'fixed', duration: '2 h', byLength: true, amountShort: 109, amountMedium: 119, amountLong: 129 },
    { bookingId: 'recovery-three', name: 'Three sessions', copy: 'Improves condition, strength and manageability over time. Save €28', priceType: 'fixed', duration: '3 × 2 h', byLength: true, amountShort: 299, amountMedium: 329, amountLong: 359 },
    { bookingId: 'recovery-five', name: 'Five sessions', copy: 'Longer-term care, each session building on the last. Save up to €76', priceType: 'fixed', duration: '5 × 2 h', byLength: true, amountShort: 479, amountMedium: 519, amountLong: 569 },
  ],
};

/**
 * RETIRED 24 Nov 2026 (client feedback): the Gracefully Grey plan is no
 * longer offered anywhere on the public site. The definition is kept only so
 * the content can be preserved privately as an unpublished draft in Studio.
 */
export const gracefullyGrey: ServiceGroup = {
  id: 'gracefully-grey',
  title: 'Gracefully Grey',
  sharedCopy:
    'A personal consultation for clients who want to embrace their natural grey or gradually transition from coloured hair. We assess the regrowth, existing colour, condition and desired result before determining the treatment plan, required time and estimated price.',
  options: [
    { name: 'Gracefully Grey Consultation', priceType: 'fixed', amount: 25, duration: '30 min' },
    {
      name: 'Gracefully Grey Colour Treatment',
      copy: 'Can only be booked after completing a Gracefully Grey consultation. The personalised treatment may include highlights, lowlights, colour blending, colour removal or toning.',
      priceType: 'quote',
    },
  ],
  notes: [
    'The €25 consultation fee will be fully deducted from your first Gracefully Grey colour treatment.',
  ],
};

export const headMassage: ServiceGroup = {
  id: 'head-massage',
  title: 'Indian Head Massage',
  sharedCopy: 'A relaxing massage for the scalp, temples, neck and upper shoulders that releases tension and creates a deep sense of calm.',
  options: [
    { bookingId: 'massage', name: 'Indian Head Massage', priceType: 'fixed', amount: 39, duration: '30 min' },
    { bookingId: 'massage-extended', name: 'Extended Indian Head Massage', copy: 'More time for the scalp, temples, neck and shoulders', priceType: 'fixed', amount: 55, duration: '45 min' },
  ],
};

/**
 * Cut & Coach, repriced per the 10 Dec 2026 briefing: Cut & Coach €75
 * (haircut €35 + coaching €40, 30 minutes longer than a haircut), Colour &
 * Coach (colour price + €40, colour time + 30 min), a separate coaching
 * session €95 and a free intake. Sessions in English or Dutch.
 */
export const coaching: ServiceGroup = {
  id: 'coaching',
  title: 'Cut & Coach',
  sharedCopy:
    'A real coaching session, in a place you might not expect. Your haircut or colour, with a coaching session woven through it — or a separate session without the scissors, if you prefer. Normal empathy, listening and personal attention remain part of every hair appointment and are never charged as coaching unless you have explicitly booked a coaching service.',
  options: [
    {
      bookingId: 'cut-coach', name: 'Cut & Coach',
      copy: 'Includes your haircut and 30 extra minutes of coaching.',
      priceType: 'fixed',
      amount: 75,
      duration: '1 h 30 to 2 h',
      bookSuffix: 'English or Dutch',
    },
    {
      bookingId: 'colour-coach', name: 'Colour & Coach',
      copy: 'An agreed colour treatment with 30 extra minutes of coaching.',
      priceType: 'extra',
      amount: 40,
      priceText: 'colour price + €40',
      duration: 'colour time + 30 min',
      bookSuffix: 'English or Dutch',
    },
    {
      bookingId: 'coaching', name: 'Coaching session (without treatment)',
      copy: 'A separate session at the home salon, at your place or online, without the scissors: no haircut or treatment, just full attention. A separate session costs more because it is more intensive: an hour or more of undivided attention, without the scissors.',
      priceType: 'fixed',
      amount: 95,
      duration: '1 h to 1 h 30',
      bookSuffix: 'English or Dutch',
    },
    {
      bookingId: 'intake', name: 'Intake',
      copy: 'A free first conversation to see whether coaching suits you. During your haircut, online or in person: no scissors needed.',
      priceType: 'fixed',
      amount: 0,
      bookSuffix: 'English or Dutch',
    },
  ],
  notes: [
    'Just hair is always possible. You decide what you come for.',
    'Coaching is not therapy and does not replace it. If a different kind of help is needed, Maison Coiffure will say so honestly and help you find it. What you share in the chair stays in the chair.',
  ],
};
