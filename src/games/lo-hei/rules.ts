/** The ingredients go onto the plate in this order, each with its blessing. */
export const BLESSINGS = [
  { add: 'Raw fish', hanzi: '年年有余', pinyin: 'nián nián yǒu yú', means: 'Abundance, year after year', color: 0xf47f5e },
  { add: 'Pomelo', hanzi: '大吉大利', pinyin: 'dà jí dà lì', means: 'Good luck and great profit', color: 0xf9c9a8 },
  { add: 'Oil', hanzi: '一本万利', pinyin: 'yī běn wàn lì', means: 'Ten thousandfold returns', color: 0xf2c230 },
  { add: 'Carrot', hanzi: '鸿运当头', pinyin: 'hóng yùn dāng tóu', means: 'Good luck is approaching', color: 0xf0701c },
  { add: 'Green radish', hanzi: '青春常驻', pinyin: 'qīng chūn cháng zhù', means: 'Eternal youth', color: 0x7dbb42 },
  { add: 'White radish', hanzi: '风生水起', pinyin: 'fēng shēng shuǐ qǐ', means: 'Progress at a fast pace', color: 0xfffdf2 },
  { add: 'Peanuts', hanzi: '金银满屋', pinyin: 'jīn yín mǎn wū', means: 'A house full of gold and silver', color: 0xc98f4e },
  { add: 'Crackers', hanzi: '满地黄金', pinyin: 'mǎn dì huáng jīn', means: 'Gold all over the floor', color: 0xe9ab3a },
] as const

export const ROUNDS = BLESSINGS.length

/** The line mostly comes down, so the last tosses need the gentlest hands. */
const LINES = [88, 80, 84, 70, 76, 62, 66, 52]

export function lineFor(round: number, random = Math.random): number {
  return LINES[round] + Math.round((random() - 0.5) * 8)
}

/** Touching the line is allowed. Crossing it is not. */
export function scoreToss(height: number, line: number): { score: number; over: boolean } {
  const over = height > line
  return { score: over ? 0 : height, over }
}

const toHeight = (effort: number, scale: number) =>
  Math.round(100 * (1 - Math.exp(-Math.max(0, effort) / scale)))

/** Peak smoothed acceleration in m/s² to a height from 0 to 100. */
export const shakeHeight = (acceleration: number) =>
  acceleration < 2 ? 0 : toHeight(acceleration - 2, 15)

/** Upward swipe speed in screen heights per second to a height from 0 to 100. */
export const swipeHeight = (speed: number) => toHeight(speed, 3.2)

/** Bots aim a little under the line and sometimes misjudge it. */
export function botToss(line: number, random = Math.random): number {
  const wobble = (random() + random() + random() - 1.5) * 26
  return Math.max(4, Math.min(100, Math.round(line - 14 + wobble)))
}
