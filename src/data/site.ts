/**
 * Shared site facts. Sources: preserved MC master brief (10 Sep 2026) and the
 * client's 24 Nov 2026 feedback (Feedback MC.key + implementation brief).
 * Items marked "unconfirmed" are reproduced from the preserved material and
 * listed in _handoff/HANDOFF.md for owner sign-off.
 *
 * 24 Nov feedback applied here:
 * - The private street address is no longer published anywhere. The public
 *   location is the neighbourhood only, exactly as the client wrote it:
 *   footer "Steiger-eiland Noord or at your place, by appointment only." and
 *   Contact "Steigereiland Noord, Amsterdam-IJburg" (both spellings supplied).
 * - No weekday list in public visit information; days remain only as the real
 *   scheduling constraint inside the booking form's date hint.
 * - Two mailboxes, one configuration source each: general enquiries and
 *   appointment requests. NEITHER IS A VERIFIED, PROVISIONED MAILBOX YET —
 *   confirm spelling, domain and delivery before launch (see HANDOFF).
 */

import { appointmentEmail, generalEmail } from './feedback-dec24';

export const site = {
  name: 'Maison Coiffure',
  tagline: 'Personal attention, honest advice and enough time to do things properly.',
  addressLine: 'Steigereiland Noord, Amsterdam-IJburg', // Contact-page wording, as supplied 24 Nov 2026
  footerVisitLine: 'Steigereiland Noord or at your place, by appointment only.', // footer wording; spelling aligned with the rest of the site (10 Dec 2026 briefing)
  locality: 'Amsterdam',
  areaNote: 'IJburg, Amsterdam',
  phoneDisplay: '+31 (0)6 41347401', // used for WhatsApp deep links only; never shown as page text
  phoneIntl: '+31641347401',
  whatsappBase: 'https://wa.me/31641347401',
  email: appointmentEmail, // appointment requests; confirm mailbox delivery
  emailGeneral: generalEmail, // general enquiries; confirm mailbox delivery
  instagram: 'https://www.instagram.com/maisoncoiffure.nl/',
  instagramHandle: '@maisoncoiffure.nl',
  availability: 'By appointment only',
  bookingDays: 'Monday to Saturday', // 10 Dec 2026: exact availability comes from Cal.com
  walkIns: 'Walk-ins cannot be accommodated; every visit is by appointment.',
  onLocationArea: 'Amsterdam, Amstelveen and Diemen',
  url: 'https://maisoncoiffure.nl',
  calLink: 'maisoncoiffure', // Cal.com booking page: https://cal.com/maisoncoiffure
  // Studio → Business details can switch every booking back to requests.
  bookingMode: 'cal' as 'whatsapp' | 'cal',
  brands: ['Kérastase', 'Balmain', "L'Oréal", 'Milkshake', 'Lush', 'Moroccanoil', 'O-Way'],
};

export const homeIntroCoachCta = { label: 'Discover Cut & Coach', href: '/cut-coach' };
export const homeSlogan = 'Sometimes you need a haircut. Sometimes coaching. Sometimes both.';

export function waLink(message: string): string {
  return `${site.whatsappBase}?text=${encodeURIComponent(message)}`;
}

export interface NavChild {
  label: string;
  href: string;
  note?: string;
}
export interface NavItem {
  label: string;
  href?: string; // direct destination (Treatments has both a link and children)
  children?: NavChild[];
}

/**
 * Menu per the 10 and 21 Dec 2026 briefings: the About the hairstylist label,
 * Superloop is gone, Cut & Coach has its own top-level page (no longer under
 * Treatments), and Salon Party sits under Workshops.
 */
export const nav: NavItem[] = [
  { label: 'Home', href: '/' },
  {
    label: 'About',
    children: [
      { label: 'MC Philosophy', href: '/about/philosophy', note: 'What Maison Coiffure believes' },
      { label: 'About the hairstylist', href: '/about/me', note: 'The person behind MC' },
    ],
  },
  { label: 'Cut & Coach', href: '/cut-coach' },
  {
    label: 'Treatments',
    href: '/treatments',
    children: [
      { label: 'Haircuts', href: '/treatments/haircuts' },
      { label: 'Curls', href: '/treatments/curls' },
      { label: 'Colouring', href: '/treatments/colouring' },
      { label: 'Highlights / Lowlights', href: '/treatments/highlights-lowlights' },
      { label: 'Head Massage', href: '/treatments/head-massage' },
    ],
  },
  {
    label: 'Workshops',
    href: '/workshops',
    children: [
      { label: 'Workshops', href: '/workshops' },
      { label: 'Salon Party', href: '/workshops/salon-party' },
    ],
  },
  { label: 'Gallery', href: '/gallery' },
  { label: 'Contact', href: '/contact' },
];

export const globalPriceCondition =
  'Prices and times are set by hair length and an average amount of hair. ' +
  'When your hair needs noticeably more time or product, a surcharge of €12.50 applies: think of exceptionally thick, ' +
  'very long or tangled hair, or curls that benefit from an extra wash and wet cut. We always tell you before the treatment begins.';

/** Confirmed by the owner, 10 Dec 2026; the same rule is set in Cal.com. */
export const cancellationPolicy =
  'Free cancellation up to 12 hours before your appointment. Within 12 hours, the full price is charged.';

/**
 * Hair-length definitions. `label` is the wording in the booking control,
 * `def` the plain-words explanation, `short` the compact panel text.
 */
export const hairLengths = [
  { name: 'Short hair', label: 'Short hair', def: 'Falls above the jawline.', short: 'Falls above the jawline.' },
  {
    name: 'Medium hair',
    label: 'Medium hair',
    def: 'From the jawline to just above the shoulders, including a bob that stays above the shoulders.',
    short: 'From the jawline to just above the shoulders, including a bob.',
  },
  { name: 'Long hair', label: 'Long hair', def: 'Touches or falls below the shoulders.', short: 'Touches or falls below the shoulders.' },
  {
    name: 'Very long hair',
    label: 'Very long hair (+ €12.50)',
    def: 'Reaches the mid-back or below. The long-hair price applies, plus the €12.50 surcharge below.',
    short: 'Mid-back or below: long-hair price plus €12.50.',
  },
];
