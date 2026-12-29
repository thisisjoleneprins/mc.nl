/**
 * Web derivatives generated from original Maison Coiffure photography in the
 * preserved content archive and the client's "MC Website" folder (24 Nov 2026
 * feedback material). Selections favour images without identifiable faces.
 *
 * 30 Nov 2026: crops tightened per the client's feedback (H04/H06) so the
 * hair, not the room, dominates the frame, and the new client-supplied
 * photographs (portrait, philosophy, Cut & Coach, haircuts, workshops,
 * before/after pair) were added from the MC Website folder.
 *
 * IMPORTANT: publication permission for client photographs has not been
 * confirmed in writing by the owner. No before/after pairing is claimed
 * anywhere on the site except where the client herself supplied the pair
 * (Images/Before.jpeg + After.jpeg). See _handoff/HANDOFF.md before launch.
 */

export interface McImage {
  slug: string;
  alt: string;
  w: number;
  h: number;
  widths: number[];
  ext?: 'jpg';
  source: string; // original archive file, for traceability
}

const W = [480, 800, 1200, 1800];

export const images = {
  /** STAND-IN hero: purposeful landscape crop of the home-salon curls photo.
   *  The Navy-led homepage brief requires a real landscape photograph of the
   *  owner or the actual salon interior; no landscape original exists anywhere
   *  in the archive (verified 14 Sep 2026), so this crop completes the layout
   *  while that image is awaited. See _handoff/HANDOFF.md. */
  heroWide: {
    slug: 'hero-wide',
    alt: 'Long, freshly shaped brown curls in the Maison Coiffure home salon.',
    w: 2836, h: 1700, widths: [800, 1200, 1800, 2400],
    source: 'Before-After Images/Maaike/IMG_8432.heic (landscape crop)',
  },
  heroCurls: {
    slug: 'hero-curls',
    alt: 'Long, freshly shaped brown curls seen from behind in the Maison Coiffure home salon.',
    w: 2836, h: 3782, widths: W,
    source: 'Before-After Images/Maaike/IMG_8432.heic',
  },
  curlsLong: {
    slug: 'curls-long',
    alt: 'Long dark curls with natural definition, photographed from behind.',
    w: 2785, h: 4741, widths: W,
    source: 'Before-After Images/Maaike/IMG_8423.HEIC (tightened crop, Nov 2026)',
  },
  curlsBack: {
    slug: 'curls-back',
    alt: 'Shoulder-length curls with soft, natural texture, seen from behind.',
    w: 1531, h: 2282, widths: [480, 800, 1200],
    source: 'Before-After Images/Muriel/IMG_8308.HEIC (tightened crop, Nov 2026)',
  },
  curlsDefined: {
    slug: 'curls-defined',
    alt: 'Defined, bouncy curls, seen from behind.',
    w: 2344, h: 3126, widths: W,
    source: 'Before-After Images/Muriel/IMG_8312.HEIC',
  },
  greyBob: {
    slug: 'grey-bob',
    alt: 'A sleek silver-grey bob, cut to sit neatly above the shoulders.',
    w: 1791, h: 2865, widths: [480, 800, 1200],
    source: 'Before-After Images/Jana/IMG_9977.heic (tightened crop, Nov 2026)',
  },
  greyLong: {
    slug: 'grey-long',
    alt: 'Long natural grey-blonde hair falling smoothly down the back.',
    w: 1904, h: 3893, widths: W,
    source: 'Before-After Images/Connie/IMG_0031.HEIC (tightened crop, Nov 2026)',
  },
  haircutBob: {
    slug: 'haircut-bob',
    alt: 'A rounded blonde bob with a clean, even hemline, seen from behind.',
    w: 1754, h: 2823, widths: [480, 800, 1200],
    source: 'Before-After Images/Corps/IMG_8234.HEIC (tightened crop, Nov 2026)',
  },
  haircutLayers: {
    slug: 'haircut-layers',
    alt: 'Freshly cut hair with soft layers and movement, seen from behind.',
    w: 4284, h: 5712, widths: W,
    source: 'Before-After Images/Sanne/IMG_4337.JPG',
  },
  colourBlondeLong: {
    slug: 'colour-blonde-long',
    alt: 'Long blonde hair with soft, multidimensional colour.',
    w: 4284, h: 5712, widths: W,
    source: 'Before-After Images/Zoe/IMG_3692.JPG',
  },
  highlightsBlonde: {
    slug: 'highlights-blonde',
    alt: 'Long hair with fine blonde highlights and natural depth underneath.',
    w: 4284, h: 5712, widths: W,
    source: 'Before-After Images/Zoe/IMG_3695.JPG',
  },
  colourCopper: {
    slug: 'colour-copper',
    alt: 'Glossy warm copper hair colour with a smooth finish.',
    w: 2998, h: 4570, widths: W,
    source: 'Before-After Images/Patricia/IMG_4915.JPG (tightened crop, Nov 2026)',
  },
  careWaves: {
    slug: 'care-waves',
    alt: 'Soft blonde waves with natural texture, seen from behind.',
    w: 2785, h: 4799, widths: W,
    source: 'Before-After Images/Carine/IMG_0016.HEIC (tightened crop, Nov 2026)',
  },
  haircutShort: {
    slug: 'haircut-short',
    alt: 'A short, precisely shaped haircut, seen from behind.',
    w: 2442, h: 4341, widths: W,
    source: 'Before-After Images/Thijs/IMG_4788.JPG (tightened crop, Nov 2026)',
  },
  haircutClassic: {
    slug: 'haircut-classic',
    alt: 'A tidy classic haircut with a clean neckline.',
    w: 4284, h: 5712, widths: W,
    source: 'Before-After Images/VaderThijs/IMG_3837.jpg',
  },
  /** Replaced 24 Nov 2026 (client feedback H03): the dark-outfit portrait is
   *  superseded by the light-grey-suit portrait below. Kept for history. */
  stylistPortrait: {
    slug: 'stylist-portrait',
    alt: 'The Maison Coiffure hairstylist, smiling with arms crossed by a window.',
    w: 2375, h: 3167, widths: W,
    source: 'Website pages/02. About/Philosophy MC/7 WEB.jpg',
  },

  /* ---- Added 30 Nov 2026 from the client's MC Website folder ---- */
  stylistPortraitLight: {
    slug: 'stylist-portrait-light',
    alt: 'The Maison Coiffure hairstylist laughing, in a light grey suit against a pale background.',
    w: 3963, h: 5504, widths: W,
    source: 'Website pages/02. About/About the hairstylist/DSC_0664.JPG (portrait crop)',
  },
  philosophyLook: {
    slug: 'philosophy-look',
    alt: 'Long, glossy brown layered hair, the client looking back over her shoulder.',
    w: 3864, h: 5135, widths: W,
    source: 'Website pages/02. About/Philosophy MC/NEW/IMG_3239.jpeg',
  },
  // Jolene's 21 Dec 2026 feedback. Separate IDs keep the existing Philosophy
  // page, gallery and workshop photographs intact.
  philosophyClient: {
    slug: 'philosophy-client',
    alt: 'A smiling client with blonde layered hair, reflected in the salon mirror.',
    w: 1074, h: 1432, widths: [480, 800, 1074],
    source: 'Website pages/01. Home/New images/IMG_1201.jpeg',
  },
  cutCoachSalon: {
    slug: 'cut-coach-salon',
    alt: 'The Maison Coiffure home salon, with a lit arched mirror, salon chair and hair care products.',
    w: 4090, h: 5453, widths: [480, 800, 1200, 1800, 2400],
    source: 'Website pages/01. Home/New images/IMG_5244.jpeg',
  },
  cutCoachChair: {
    slug: 'cut-coach-chair',
    alt: 'A client in the Maison Coiffure chair, her freshly styled hair reflected in the salon mirror.',
    w: 2180, h: 3000, widths: [480, 800, 1200, 1800, 2180],
    source: 'IMG_1202_edited.jpeg',
  },
  haircutLobNew: {
    slug: 'haircut-lob-new',
    alt: 'A fresh shoulder-length blonde cut with soft movement, seen from behind.',
    w: 2721, h: 3709, widths: W,
    source: 'Website pages/01. Home/New images/IMG_1198.jpeg',
  },
  gentsTexture: {
    slug: 'gents-texture',
    alt: "A textured gents' haircut with natural movement, seen from behind.",
    w: 3427, h: 4684, widths: W,
    source: 'Website pages/03. Treatments/Haircuts/Haircuts Gents/IMG_3854.JPG',
  },
  gentsShort: {
    slug: 'gents-short',
    alt: "A clean, short gents' haircut with a tidy neckline, seen from behind.",
    w: 2299, h: 3427, widths: W,
    source: 'Website pages/03. Treatments/Haircuts/Haircuts Gents/IMG_5351.JPG',
  },
  ladiesBlowdry: {
    slug: 'ladies-blowdry',
    alt: 'Hair being shaped with a round brush during a blow-dry at Maison Coiffure.',
    w: 3855, h: 5140, widths: W,
    source: 'Website pages/03. Treatments/Haircuts/Haircuts Ladies/IMG_7809.jpeg',
  },
  ladiesLob: {
    slug: 'ladies-lob',
    alt: 'A soft shoulder-length cut with natural colour and movement, seen from behind.',
    w: 3085, h: 5141, widths: W,
    source: 'Website pages/03. Treatments/Haircuts/Haircuts Ladies/IMG_7813.jpeg',
  },
  workshopCurls: {
    slug: 'workshop-curls',
    alt: 'The hairstylist demonstrating curl technique during a Maison Coiffure workshop.',
    w: 1700, h: 1275, widths: [480, 800, 1200],
    source: 'Website pages/09. Workshops/workshop-curls.jpg',
  },
  workshopBlowdry: {
    slug: 'workshop-blowdry',
    alt: 'Blow-drying practice with a round brush during a Maison Coiffure workshop.',
    w: 2160, h: 1620, widths: W,
    source: 'Website pages/09. Workshops/workshop-blowdrying-v2.jpg',
  },
  workshopFringe: {
    slug: 'workshop-fringe',
    alt: 'A freshly trimmed fringe, cut during a Maison Coiffure cutting workshop.',
    w: 2390, h: 1792, widths: W,
    source: 'Website pages/09. Workshops/Ponycut2.jpg',
  },
  workBeforeBrown: {
    slug: 'work-before-brown',
    alt: 'Long brown hair before its appointment, seen from behind.',
    w: 2999, h: 4970, widths: W,
    source: 'Images/Before.jpeg (client-supplied before/after pair)',
  },
  /** Homepage hero (Dec 2026 owner request: show a face, not the back of a
   *  head). Temporary until the owner supplies a better/landscape image. */
  heroPortraitWide: {
    slug: 'hero-portrait-wide',
    alt: 'A client with long, glossy brown layered hair, looking back over her shoulder.',
    w: 2900, h: 1812, widths: [480, 800, 1200, 1800, 2400],
    source: 'Website pages/02. About/Philosophy MC/NEW/IMG_3239.jpeg (landscape crop)',
  },
  heroPortraitTall: {
    slug: 'hero-portrait-tall',
    alt: 'A client with long, glossy brown layered hair, looking back over her shoulder.',
    w: 3200, h: 4948, widths: [480, 800, 1200, 1800, 2400],
    source: 'Website pages/02. About/Philosophy MC/NEW/IMG_3239.jpeg (portrait crop)',
  },
  /** New homepage hero (10 Dec 2026 briefing): the full original portrait
   *  (designs folder images/hero-portrait-original.jpg), shown a little more
   *  zoomed out than the earlier crop: the landscape crop keeps the whole
   *  head and hair in frame; the portrait version is the full photograph. */
  heroOriginalWide: {
    slug: 'hero-original-wide',
    alt: 'A client with long, glossy brown layered hair, looking back over her shoulder.',
    w: 3360, h: 2100, widths: [480, 800, 1200, 1800, 2400],
    source: 'maison-coiffure-designs/images/hero-portrait-original.jpg (landscape crop)',
  },
  heroOriginalTall: {
    slug: 'hero-original-tall',
    alt: 'A client with long, glossy brown layered hair, looking back over her shoulder.',
    w: 3598, h: 4781, widths: [480, 800, 1200, 1800, 2400],
    source: 'maison-coiffure-designs/images/hero-portrait-original.jpg (full portrait)',
  },
  heroJette: {
    slug: 'hero-jette',
    alt: 'A client with long, glossy brown layered hair, looking back over her shoulder.',
    w: 3598, h: 4781, widths: [480, 800, 1200, 1800, 2400, 3200],
    source: 'maison-coiffure-designs/images/hero-portrait-original.jpg (full portrait)',
  },
  heroJetteLandscape: {
    slug: 'hero-jette-landscape',
    alt: 'A client with long, glossy brown layered hair, looking back over her shoulder.',
    w: 4598, h: 2586, widths: [480, 800, 1200, 1800, 2400, 3200, 4598],
    ext: 'jpg',
    source: 'Images/Jette_extended image.jpg',
  },
  // Jolene’s 24 December feedback: original photos, separate media IDs.
  heroJetteHome: {"slug": "hero-jette-home", "alt": "Jette with long brown layered hair looking back over her shoulder.", "w": 4026, "h": 3028, "widths": [480, 800, 1200, 1800, 2400, 3200, 4026], "ext": "jpg", "source": "Website/NEW IMAGES/Jette_HOME.jpg"},
  heroJetteDec29Wide: {
    slug: 'hero-jette-dec29-wide',
    alt: 'Jette with long brown layered hair looking back over her shoulder.',
    w: 3552, h: 2400, widths: [800, 1200, 1800, 2400, 3200],
    source: 'Website/Website pages/01. Home/New images/90724986861.jpg',
  },
  heroJetteDec29Portrait: {
    slug: 'hero-jette-dec29-portrait',
    alt: 'Jette with long brown layered hair looking back over her shoulder.',
    w: 3552, h: 4720, widths: [480, 800, 1200, 1600],
    source: 'Website/Website pages/01. Home/New images/90724986861.jpg',
  },
  stylistNew: {"slug": "stylist-portrait-dec24", "alt": "Jolene, hairstylist and coach at Maison Coiffure.", "w": 1763, "h": 2645, "widths": [480, 800, 1200], "source": "Website/NEW IMAGES/The Hairstylist1.jpeg"},
  salonPartyNew: {"slug": "salon-party-workshops", "alt": "A Maison Coiffure workshop.", "w": 2316, "h": 3088, "widths": [480, 800, 1200, 1800], "source": "Website/NEW IMAGES/Workshops.jpeg"},
  galleryRecentNew: {"slug": "gallery-recent-dec24", "alt": "A recent Maison Coiffure hairstyle.", "w": 3024, "h": 4032, "widths": [480, 800, 1200, 1800], "source": "Website/NEW IMAGES/More Recent Work.jpeg"},
  galleryJette: {"slug": "gallery-jette-dec24", "alt": "Jette’s long brown hair after styling.", "w": 2698, "h": 3392, "widths": [480, 800, 1200, 1800], "source": "Website/NEW IMAGES/Jette.jpeg"},
  galleryFrizzCurls: {"slug": "gallery-frizz-curls-dec24", "alt": "Defined curls after styling at Maison Coiffure.", "w": 2404, "h": 3205, "widths": [480, 800, 1200, 1800], "source": "Website/NEW IMAGES/From frizz to curls.jpg"},
  galleryReplacement: {"slug": "gallery-5401-dec24", "alt": "A recent haircut at Maison Coiffure.", "w": 2174, "h": 2899, "widths": [480, 800, 1200, 1800], "source": "Website/NEW IMAGES/IMG_5401.jpg"},
  workAfterBrown: {
    slug: 'work-after-brown',
    alt: 'The same hair after its cut: soft layers, shape and shine.',
    w: 2999, h: 4970, widths: W,
    source: 'Images/After.jpeg (client-supplied before/after pair)',
  },
} satisfies Record<string, McImage>;

export function srcset(img: McImage): string {
  return img.widths.map((w) => `${src(img, w)} ${w}w`).join(', ');
}
export function src(img: McImage, w = 800): string {
  return `/images/${img.slug}-${w}.${img.ext ?? 'webp'}`;
}

/** Gallery selection: real MC work, no identifiable faces, no pairing claims. */
export const galleryImages: McImage[] = [
  images.heroCurls,
  images.greyBob,
  images.colourCopper,
  images.haircutBob,
  images.highlightsBlonde,
  images.curlsDefined,
  images.haircutLobNew,
  images.curlsLong,
  images.greyLong,
  images.gentsTexture,
  images.haircutShort,
  images.careWaves,
  images.haircutLayers,
  images.ladiesLob,
];
