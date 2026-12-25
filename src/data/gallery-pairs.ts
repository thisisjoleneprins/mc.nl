/**
 * Before/after pairs for the Gallery (Dec 2026 owner request: show before and
 * after together). Generated from the client's MC Website folder; each pair is
 * the same client photographed in the same visit (before = earlier frame).
 * Crops are 4:5 web derivatives; originals are untouched. Designer-edited
 * versions can replace these later via Studio → Pages → Gallery.
 */
import type { McImage } from './images';

export interface GalleryPair { id: string; label: string; before: McImage; after: McImage }

const previousGalleryPairs: GalleryPair[] = [
  { id: "long-layers", label: "Long layers",
    before: { slug: "ba-long-layers-before", alt: "Before: long layers, seen from behind.", w: 3213, h: 4016, widths: [480, 800, 1200], source: "Images/Before.jpeg" },
    after: { slug: "ba-long-layers-after", alt: "After: long layers, seen from behind.", w: 3213, h: 4016, widths: [480, 800, 1200], source: "Images/After.jpeg" } },
  { id: "carine", label: "Frizz to soft waves",
    before: { slug: "ba-carine-before", alt: "Before: frizz to soft waves, seen from behind.", w: 3427, h: 4283, widths: [480, 800, 1200], source: "Before-After Images/Carine/IMG_0004.HEIC" },
    after: { slug: "ba-carine-after", alt: "After: frizz to soft waves, seen from behind.", w: 2998, h: 3747, widths: [480, 800, 1200], source: "Before-After Images/Carine/IMG_0016.HEIC" } },
  { id: "connie", label: "Shape and movement",
    before: { slug: "ba-connie-before", alt: "Before: shape and movement, seen from behind.", w: 2539, h: 3173, widths: [480, 800, 1200], source: "Before-After Images/Connie/IMG_0031.HEIC" },
    after: { slug: "ba-connie-after", alt: "After: shape and movement, seen from behind.", w: 2329, h: 2911, widths: [480, 800, 1200], source: "Before-After Images/Connie/IMG_0040.HEIC" } },
  { id: "corps", label: "Layers to a rounded bob",
    before: { slug: "ba-corps-before", alt: "Before: layers to a rounded bob, seen from behind.", w: 1965, h: 2456, widths: [480, 800, 1200], source: "Before-After Images/Corps/IMG_8229.HEIC" },
    after: { slug: "ba-corps-after", alt: "After: layers to a rounded bob, seen from behind.", w: 1965, h: 2456, widths: [480, 800, 1200], source: "Before-After Images/Corps/IMG_8234.HEIC" } },
  { id: "jana", label: "Grey blended into a bob",
    before: { slug: "ba-jana-before", alt: "Before: grey blended into a bob, seen from behind.", w: 2116, h: 2645, widths: [480, 800, 1200], source: "Before-After Images/Jana/IMG_9966.HEIC" },
    after: { slug: "ba-jana-after", alt: "After: grey blended into a bob, seen from behind.", w: 2174, h: 2717, widths: [480, 800, 1200], source: "Before-After Images/Jana/IMG_9977.heic" } },
  { id: "jana-2", label: "Long blonde to shoulder length",
    before: { slug: "ba-jana-2-before", alt: "Before: long blonde to shoulder length, seen from behind.", w: 2998, h: 3747, widths: [480, 800, 1200], source: "Before-After Images/Jana2.0/IMG_4178.JPG" },
    after: { slug: "ba-jana-2-after", alt: "After: long blonde to shoulder length, seen from behind.", w: 3213, h: 4016, widths: [480, 800, 1200], source: "Before-After Images/Jana2.0/IMG_4181.JPG" } },
  { id: "maaike", label: "Curls defined",
    before: { slug: "ba-maaike-before", alt: "Before: curls defined, seen from behind.", w: 3641, h: 4551, widths: [480, 800, 1200], source: "Before-After Images/Maaike/IMG_4433.JPG" },
    after: { slug: "ba-maaike-after", alt: "After: curls defined, seen from behind.", w: 2998, h: 3747, widths: [480, 800, 1200], source: "Before-After Images/Maaike/IMG_8423.HEIC" } },
  { id: "muriel", label: "Curls with bounce",
    before: { slug: "ba-muriel-before", alt: "Before: curls with bounce, seen from behind.", w: 1510, h: 1887, widths: [480, 800, 1200], source: "Before-After Images/Muriel/IMG_8308.HEIC" },
    after: { slug: "ba-muriel-after", alt: "After: curls with bounce, seen from behind.", w: 1875, h: 2343, widths: [480, 800, 1200], source: "Before-After Images/Muriel/IMG_8312.HEIC" } },
  { id: "mylene", label: "Short curly cut",
    before: { slug: "ba-mylene-before", alt: "Before: short curly cut, seen from behind.", w: 3427, h: 4283, widths: [480, 800, 1200], source: "Before-After Images/Mylene/IMG_4761.JPG" },
    after: { slug: "ba-mylene-after", alt: "After: short curly cut, seen from behind.", w: 2784, h: 3480, widths: [480, 800, 1200], source: "Before-After Images/Mylene/IMG_4767.JPG" } },
  { id: "patricia", label: "Warm copper colour",
    before: { slug: "ba-patricia-before", alt: "Before: warm copper colour, seen from behind.", w: 2784, h: 3480, widths: [480, 800, 1200], source: "Before-After Images/Patricia/IMG_4907.JPG" },
    after: { slug: "ba-patricia-after", alt: "After: warm copper colour, seen from behind.", w: 3427, h: 4283, widths: [480, 800, 1200], source: "Before-After Images/Patricia/IMG_4915.JPG" } },
  { id: "rafi", label: "Gents' cut",
    before: { slug: "ba-rafi-before", alt: "Before: gents' cut, seen from behind.", w: 1242, h: 1552, widths: [480, 800, 1200], source: "Before-After Images/Rafi/IMG_1035.heic" },
    after: { slug: "ba-rafi-after", alt: "After: gents' cut, seen from behind.", w: 1400, h: 1750, widths: [480, 800, 1200], source: "Before-After Images/Rafi/IMG_1041.HEIC" } },
  { id: "thijs", label: "Short textured cut",
    before: { slug: "ba-thijs-before", alt: "Before: short textured cut, seen from behind.", w: 2784, h: 3480, widths: [480, 800, 1200], source: "Before-After Images/Thijs/IMG_4785.JPG" },
    after: { slug: "ba-thijs-after", alt: "After: short textured cut, seen from behind.", w: 2998, h: 3747, widths: [480, 800, 1200], source: "Before-After Images/Thijs/IMG_4788.JPG" } },
  { id: "vader-thijs", label: "Long to a tidy cut",
    before: { slug: "ba-vader-thijs-before", alt: "Before: long to a tidy cut, seen from behind.", w: 3427, h: 4283, widths: [480, 800, 1200], source: "Before-After Images/VaderThijs/IMG_3834.jpg" },
    after: { slug: "ba-vader-thijs-after", alt: "After: long to a tidy cut, seen from behind.", w: 3213, h: 4016, widths: [480, 800, 1200], source: "Before-After Images/VaderThijs/IMG_3837.jpg" } },
  { id: "zoe", label: "Long and polished",
    before: { slug: "ba-zoe-before", alt: "Before: long and polished, seen from behind.", w: 3213, h: 4016, widths: [480, 800, 1200], source: "Before-After Images/Zoe/IMG_3692.JPG" },
    after: { slug: "ba-zoe-after", alt: "After: long and polished, seen from behind.", w: 3213, h: 4016, widths: [480, 800, 1200], source: "Before-After Images/Zoe/IMG_3695.JPG" } },
];

export const feedbackGalleryPairs: GalleryPair[] = [
  {"id": "hair-treatment-dec24", "label": "Hair treatment", "before": {"slug": "ba-hairtreatment-dec24-before", "alt": "Before the hair treatment.", "w": 1852, "h": 2470, "widths": [480, 800, 1200, 1800], "source": "Website/NEW IMAGES/Hairtreatment/Hairtreatment dryhair BEFORE.jpeg"}, "after": {"slug": "ba-hairtreatment-dec24-after", "alt": "After the hair treatment.", "w": 1864, "h": 2486, "widths": [480, 800, 1200, 1800], "source": "Website/NEW IMAGES/Hairtreatment/Hairtreatment AFTER.Jpeg"}},
  {"id": "colouring-dec24", "label": "Colouring", "before": {"slug": "ba-colouring-dec24-before", "alt": "Before colouring.", "w": 4284, "h": 5712, "widths": [480, 800, 1200, 1800], "source": "Website/NEW IMAGES/Coloring/Before.jpeg"}, "after": {"slug": "ba-colouring-dec24-after", "alt": "After colouring.", "w": 3124, "h": 4166, "widths": [480, 800, 1200, 1800], "source": "Website/NEW IMAGES/Coloring/After.jpeg"}},
  {"id": "haircut-treatment-dec24", "label": "Haircut & hair treatment", "before": {"slug": "ba-haircut-treatment-dec24-before", "alt": "Before the haircut and hair treatment.", "w": 3948, "h": 5264, "widths": [480, 800, 1200, 1800], "source": "Website/NEW IMAGES/Haircut + Hairtreatment/1. Before.jpeg"}, "after": {"slug": "ba-haircut-treatment-dec24-after", "alt": "After the haircut and hair treatment.", "w": 3684, "h": 4912, "widths": [480, 800, 1200, 1800], "source": "Website/NEW IMAGES/Haircut + Hairtreatment/1. After.jpeg"}},
];

// Swap complete examples, never flip their before and after photos.
export const galleryPairs = previousGalleryPairs.map(p => p.id === "connie" ? previousGalleryPairs.find(x => x.id === "zoe")! : p.id === "zoe" ? previousGalleryPairs.find(x => x.id === "connie")! : p).concat(feedbackGalleryPairs);
