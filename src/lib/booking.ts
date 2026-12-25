import {
  haircuts, signatureBlowDry, colourConsultation, permanentColour, semiPermanentColour,
  toner, foilHighlights, capHighlights, hairCare, headMassage, coaching,
  euro, priceLabel, priceSummary, type ServiceGroup, type ServiceOption,
} from '../data/services';

export function bookingProfile(site: { bookingMode?: string; calLink?: string }) {
  const profile = site.calLink?.trim().replace(/^https?:\/\/(app\.)?cal\.com\//, '').replace(/^\/+|\/+$/g, '');
  return site.bookingMode === 'cal' && profile === 'maisoncoiffure' ? profile : undefined;
}

export const groups = [
  ['cut', 'Haircuts'], ['style', 'Styling'], ['colour', 'Colour & highlights'],
  ['care', 'Hair care'], ['extras', 'Add-ons & coaching'],
] as const;
type Category = typeof groups[number][0];
export type Choice = ServiceOption & { id: string; category: Category; title: string; line: string; legacy: string };
export type Length = { label: string; key?: 'Short' | 'Medium' | 'Long'; veryLong: boolean };
export const visits = {
  first: 'My first visit for colour, toner or highlights',
  returning: 'Returning with an agreed treatment',
  unsure: 'I’m not sure',
};

export function catalogue(records: (ServiceGroup & { category: string })[]) {
  const options: Choice[] = [];
  for (const g of records) {
    for (const [index, o] of g.options.entries()) {
      if (o.notBookable) continue;
      const id = o.bookingId ?? g.id + '-' + index;
      const category = g.category === 'Haircuts' ? 'cut' : id === 'styling' ? 'style'
        : ['Colour', 'Highlights'].includes(g.category) ? 'colour'
        : g.category === 'Hair Care' ? 'care' : 'extras';
      const title = g.headLabel && !['Service', 'Treatment'].includes(g.headLabel)
        ? g.title + ', ' + o.name.charAt(0).toLowerCase() + o.name.slice(1)
        : id === 'intake' && o.name === 'Intake' ? 'Coaching intake' : o.name;
      const suffix = id === 'consultation' && o.duration !== '15 min' ? o.duration : o.bookSuffix;
      const coachingTime = id === 'cut-coach' ? '+30 min coaching' : id === 'colour-coach' ? (o.duration || '+30 min coaching') :
        id === 'coaching' ? (o.duration === '1 h to 1 h 30' ? '1–1.5 hours' : o.duration) : '';
      const line = [title, priceSummary(o), coachingTime, suffix].filter(Boolean).join(' · ');
      options.push({ ...o, id, category, title, line, legacy: g.title + ': ' + line });
    }
  }
  return options.sort((a, b) => Number(b.id === 'consultation') - Number(a.id === 'consultation'));
}

export function preselect(options: Choice[], service: string) {
  const search = service.trim().toLowerCase().replace('with a haircut', 'after a haircut').split(' · ')[0];
  if (!search) return;
  return options.find(o => [o.id, o.title, o.legacy.split(' · ')[0]].some(v => v.toLowerCase() === search))
    ?? options.find(o => o.legacy.toLowerCase().startsWith(search));
}

// Each link must cover the whole selection. Cal.com controls the time reserved,
// which can differ from the treatment estimate in the Studio catalogue.
type Slot = [slug: string, minutes: number];
const foilCut: Slot = ['foil-highlights-haircut-existing-clients', 255];
const colourCoach: Slot = ['color-coach-30-minutes-coaching-colour-price-40', 135];
const slots: Record<string, Slot> = {
  // Standalone cuts are request-only until 45/55-minute Cal slots are reconciled
  // with the website’s 60–90-minute duration. Previously mapped bundles are unchanged.
  consultation: ['color-highlight-1st-consult-mandatory-before-any-color-treatment', 15],
  styling: ['signature-blow-dry', 45],
  'haircut+finish': ['haircut-signature-blow-dry', 105],
  'haircut+massage': ['indian-head-massage-39', 85],
  'cut-coach': ['cut-coach-30-minutes-coaching-haircut-price-40', 90],
  roots: ['permanent-color-roots', 90],
  permanent: ['permanent-full-color-existing-clients', 145],
  semi: ['semi-permanent-color-existing-clients', 85],
  toner: ['toner-refresh-your-blonde-or-highlights-existing-clients', 55],
  'foil-half': ['foil-highlights-toner-half-head-max-25-foils', 180],
  'foil-three-quarter': ['foil-highlights-toner-three-quarter-head-max-35-foils', 210],
  'cap-partial:Short': ['cap-highlights-toner-short-hair', 120],
  'cap-full:Short': ['cap-highlights-toner-short-hair', 120],
  'haircut+roots': ['root-touch-up-haircut-existing-clients', 150],
  'haircut+semi': ['semi-permanent-color-haircut-existing-clients', 160],
  'haircut+foil-half': foilCut,
  'haircut+foil-three-quarter': foilCut,
  'roots+colour-coach': colourCoach,
  'semi+colour-coach': colourCoach,
  'permanent+colour-coach:Short': colourCoach,
  'nourish:Short': ['nourishing-hair-treatment-short-hair-35', 45],
  'nourish:Medium': ['nourishing-hair-treatment-medium-length-45', 60],
  'nourish:Long': ['nourishing-hair-treatment-long-hair-55', 75],
  'curls:Short': ['curl-treatment-short-hair-39', 45],
  'curls:Medium': ['curl-treatment-medium-length-49', 60],
  'curls:Long': ['curl-treatment-long-hair-59', 75],
  wellaplex: ['wellaplex-bond-treatment-from-49', 75],
};

// A Studio price or duration change needs a new check against the event.
// Compare only the chosen length, so edits to other lengths don't disable it.
const defaults = new Map([
  haircuts, signatureBlowDry, colourConsultation, permanentColour, semiPermanentColour,
  toner, foilHighlights, capHighlights, ...hairCare, headMassage, coaching,
].flatMap(group => group.options.map(o => [o.bookingId, o] as const)));
function slotFor(items: Choice[], length?: Length) {
  if (!items.length || length?.veryLong) return;
  const key = items.map(o => o.id).join('+');
  const slot = slots[key + ':' + length?.key] ?? slots[key];
  if (!slot) return;
  for (const o of items) {
    const expected = defaults.get(o.id);
    if (!expected || o.priceType !== expected.priceType || o.priceText !== expected.priceText ||
        !!o.byLength !== !!expected.byLength) return;
    if (o.byLength) {
      const size = length?.key;
      if (!size || o[`amount${size}`] == null || o[`amount${size}`] !== expected[`amount${size}`] ||
          (o[`duration${size}`] || o.duration) !== (expected[`duration${size}`] || expected.duration)) return;
    } else if (o.amount !== expected.amount || o.duration !== expected.duration) return;
  }
  return { slug: slot[0], minutes: slot[1] };
}

export function eventUrl(profile: string | undefined, event?: { slug: string }, notes?: string) {
  if (!profile || !event) return;
  const url = new URL('https://cal.com/' + profile + '/' + event.slug);
  if (notes) url.searchParams.set('notes', notes);
  return url.href;
}

export function selection(options: Choice[], lengths: Length[], params: URLSearchParams, online: boolean) {
  const items = groups.flatMap(([group]) => options.filter(o => o.category === group && o.id === params.get(group)));
  const has = (id: string) => items.some(o => o.id === id);
  const cut = items.find(o => o.category === 'cut');
  const colour = items.find(o => o.category === 'colour');
  const wantsColourCoach = has('colour-coach');
  const gated = colour?.id !== 'consultation' && (!!colour || wantsColourCoach);
  const visit = gated ? (params.get('visit') ?? 'first') : null;
  const agreed = visit === 'returning' && !!colour && colour.id !== 'consultation';
  // A first colour/coach enquiry may book only the consultation, even when no
  // particular colour treatment has yet been agreed.
  const consult = colour?.id === 'consultation' || (gated && visit !== 'returning');
  const length = lengths.find(l => l.label === params.get('length'));
  const errors: Partial<Record<Category | 'length', string>> = {};
  if (!items.length) errors.cut = 'Choose at least one treatment.';
  if (has('finish') && !cut) errors.extras = 'Choose a haircut to add this finish.';
  if (has('styling') && (cut || has('finish') || has('cut-coach'))) {
    errors.style = 'Styling is for a standalone blow-dry. For a haircut, choose the finish under Add-ons & coaching.';
  }
  if (has('cut-coach') && cut) errors.cut = 'Cut & Coach includes your haircut. Choose just one.';
  if (wantsColourCoach && visit === 'returning' && !agreed) errors.colour = 'Choose your agreed colour treatment to combine with coaching.';
  let total = 0;
  let exact = !consult || items.length === 1 && has('consultation');
  const lines = items.map(o => {
    const key = o.byLength ? length?.key : undefined;
    const amount = key ? o[`amount${key}`] : o.amount;
    if (key && amount == null && o.priceType !== 'quote') {
      errors.length = o.title + ' is unavailable at this length. Change the treatment or hair length.';
    }
    if (amount == null || !['fixed', 'extra'].includes(o.priceType) || o.priceText || (o.byLength && !key)) exact = false;
    else total += amount;
    return key ? o.title + ' · ' + priceLabel(o, key) : o.line;
  });
  const preferences: string[] = [];
  if (length && items.length && (!has('consultation') || items.length > 1)) {
    lines.push(length.label);
    preferences.push('Hair length: ' + length.label);
  }
  const language = params.get('language');
  if (items.some(o => ['cut-coach', 'colour-coach', 'coaching', 'intake'].includes(o.id)) && (language === 'English' || language === 'Dutch')) {
    lines.push('Coaching in ' + language);
    preferences.push('Coaching in ' + language);
  }
  if (length?.veryLong && !consult) exact = false;
  if (gated) lines.push(agreed ? visits.returning : visit === 'first' ? visits.first : visits.unsure);
  const valid = !Object.keys(errors).length;
  const consultation = options.filter(o => o.id === 'consultation');
  const event = valid && online ? (consult ? slotFor(consultation) : slotFor(items, length)) : undefined;
  const price = valid && items.length && exact ? 'Total · ' + (total ? euro(total) : 'Free') : '';
  const notice = !valid ? Object.values(errors)[0] : consult
    ? (event ? 'Book the free 15-minute consultation only.' : 'Request the free 15-minute consultation first.')
      + ' We’ll agree the treatment, time and price before booking any other services.'
    : event ? 'Book online: choose a time for your selection. Cal.com will confirm your appointment.'
    : online && items.some(o => o.byLength) && !length
    ? 'Choose your hair length to check online availability, or send a request.'
    : 'Send your selection to Maison Coiffure. We’ll confirm the price and time with you before booking.';
  const summary = [...lines, price, consult ? 'Please arrange the consultation first.' : ''].filter(Boolean).join('\n');
  // Never send free-text request fields or unreserved treatments to Cal.com.
  if (colour && agreed && event) preferences.unshift('Agreed treatment: ' + colour.title);
  const notes = consult ? '' : preferences.join('\n');
  return { consult, lines, errors, event, valid, price, notice, summary, notes };
}
