export interface Quote {
  text: string
  author: string
}

/**
 * Citati autora čija su dela odavno javno dobro, u slobodnom prevodu.
 * Dodaj svoje — aplikacija svaki dan bira sledeći.
 */
export const QUOTES: Quote[] = [
  { text: 'Sadašnjost je njihova; budućnost, za koju sam zaista radio, je moja.', author: 'Nikola Tesla' },
  { text: 'Nije da imamo malo vremena, nego ga mnogo traćimo.', author: 'Seneka' },
  { text: 'Genijalnost je jedan odsto inspiracije i devedeset devet odsto znoja.', author: 'Tomas Edison' },
  { text: 'Ne odlaži za sutra ono što možeš da uradiš danas.', author: 'Bendžamin Frenklin' },
  { text: 'Imaš moć nad svojim umom, ne nad spoljnim događajima. Shvati to i naći ćeš snagu.', author: 'Marko Aurelije' },
  { text: 'Nije važno koliko sporo ideš, sve dok ne staješ.', author: 'Konfučije' },
  { text: 'Putovanje od hiljadu milja počinje jednim korakom.', author: 'Lao Ce' },
  { text: 'Nije dovoljno znati, mora se i primeniti; nije dovoljno hteti, mora se i učiniti.', author: 'Johan Volfgang fon Gete' },
  { text: 'Sreća prati one koji su spremni.', author: 'Luj Paster' },
  { text: 'Nisam doživeo neuspeh. Samo sam pronašao deset hiljada načina koji ne rade.', author: 'Tomas Edison' },
  { text: 'Dok odlažemo, život prolazi.', author: 'Seneka' },
  { text: 'Prvo reci sebi šta želiš da budeš, a onda uradi ono što moraš.', author: 'Epiktet' },
  { text: 'Gvožđe rđa kad se ne koristi; tako i um propada bez vežbe.', author: 'Leonardo da Vinči' },
  { text: 'Izgubljeno vreme se nikad više ne nalazi.', author: 'Bendžamin Frenklin' },
  { text: 'Ne traći vreme na raspravu o tome kakav treba da bude dobar čovek. Budi takav.', author: 'Marko Aurelije' },
  { text: 'Kad bi Edison morao da nađe iglu u plastu sena, prevrtao bi slamku po slamku. Malo teorije bi mu uštedelo devedeset odsto truda.', author: 'Nikola Tesla' },
  { text: 'Teškoće jačaju um, kao što rad jača telo.', author: 'Seneka' },
  { text: 'Ko hoće, nađe način; ko neće, nađe izgovor.', author: 'Narodna izreka' },
  { text: 'Ponavljanje je majka znanja.', author: 'Latinska izreka' },
  { text: 'Koncentrišite sve svoje misli na posao koji radite. Sunčevi zraci ne pale dok se ne skupe u žižu.', author: 'Aleksandar Grejam Bel' },
]

/** Isti citat ceo dan, novi svakog dana */
export function quoteOfDay(date: Date): Quote {
  const start = new Date(date.getFullYear(), 0, 0)
  const dayOfYear = Math.floor((date.getTime() - start.getTime()) / 86_400_000)
  return QUOTES[(dayOfYear + date.getFullYear()) % QUOTES.length]
}
