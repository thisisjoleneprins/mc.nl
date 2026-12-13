/**
 * Treatment explorer rows (homepage treatments block): summary always
 * visible, preview sentence on hover. Prices in previews come from the
 * shared catalogue in services.ts.
 *
 * 10 Dec 2026 briefing: Superloop removed; Curls at the regular haircut
 * price; highlight prices from €95 / from €75; Cut & Coach has its own page
 * at /cut-coach and Salon Party lives under Workshops.
 */
import { haircuts, foilHighlights, capHighlights, headMassage, coaching, euro } from './services';

export interface ExplorerRow {
  label: string;
  href: string;
  summary: string;
  preview: string;
}

const cut = haircuts.options.find((o) => o.name === 'Haircut')!;
const student = haircuts.options.find((o) => o.name === 'Student haircut')!;
const teen = haircuts.options.find((o) => o.name === 'Teen haircut')!;
const foilFrom = foilHighlights.options[0].amountShort!;
const capFrom = capHighlights.options[0].amountShort!;
const massage = headMassage.options[0];
const massageExt = headMassage.options[1];
const cutCoach = coaching.options[0];
const session = coaching.options.find((o) => o.name === 'Coaching session')!;

export const explorerRows: ExplorerRow[] = [
  {
    label: 'Haircuts',
    href: '/treatments/haircuts',
    summary: 'Every haircut includes a personal consultation, hair wash, haircut and quick blow-dry.',
    preview: `Haircut ${euro(cut.amount!)} at every length; student haircut ${euro(student.amount!)}; teen haircut ${euro(teen.amount!)}. A Signature Blow-Dry is available for a polished finish.`,
  },
  {
    label: 'Curls',
    href: '/treatments/curls',
    summary: 'Curly hair is cut dry, so its natural movement and individual curl pattern stay visible.',
    preview: 'Curly cuts are a specialist skill here, at the regular haircut price.',
  },
  {
    label: 'Colouring',
    href: '/treatments/colouring',
    summary: 'Permanent colour, semi-permanent colour and toner, agreed together in a personal consultation.',
    preview: 'First colour, toner or highlight visits start with a free 15-minute consultation; returning colour clients book directly.',
  },
  {
    label: 'Highlights / Lowlights',
    href: '/treatments/highlights-lowlights',
    summary: 'Foil and cap highlights with a finishing toner included in every price and appointment.',
    preview: `Foil highlights from ${euro(foilFrom)}; cap highlights from ${euro(capFrom)}. The finishing toner is always included.`,
  },
  {
    label: 'Head Massage',
    href: '/treatments/head-massage',
    summary: 'An Indian head massage for the scalp, temples, neck and upper shoulders.',
    preview: `${euro(massage.amount!)} for ${massage.duration} or ${euro(massageExt.amount!)} for ${massageExt.duration} of deep, unhurried calm.`,
  },
  {
    label: 'Cut & Coach',
    href: '/cut-coach',
    summary: 'A real coaching session, in a place you might not expect: woven through your hair appointment.',
    preview: `Cut & Coach ${euro(cutCoach.amount!)}; Colour & Coach is the colour price + €40; a separate coaching session ${euro(session.amount!)}; the intake is free. In English or Dutch.`,
  },
  {
    label: 'Salon Party',
    href: '/workshops/salon-party',
    summary: 'A relaxed salon experience together, at your home or at Maison Coiffure.',
    preview: 'Haircuts, styling, treatments and head massages for your group. Both work by quote.',
  },
];
