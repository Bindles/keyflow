import type { Snippet } from '../data/snippets'
import type { Track } from '../data/course'
import type { KeyDelta } from './typing'

const TOKENS = [
  `const value = items.map((item) => item.id)`,
  `if (result !== null) { return result }`,
  `async function load(url: string) {`,
  `await Promise.all(tasks.map(run))`,
  `export default defineConfig({ plugins: [react()] })`,
  `let total = 0; total += item.price;`,
  `for (const key in record) { count[key] = 1 }`,
  `type Mode = "fast" | "slow";`,
  `fn main() { println!("%d", total); }`,
  `let mut count: usize = 0;`,
  `impl Counter { fn ratio(&self) -> f64 { 0.5 } }`,
  `match value { Some(v) => v, None => 0 }`,
  `self.items.push(item.clone());`,
  `struct Config { pub name: String }`,
  `def parse(text: str) -> dict:`,
  `with open(path) as handle:`,
  `return [x for x in items if x > 0]`,
  `SELECT id, name FROM users WHERE active = 1;`,
  `GROUP BY region ORDER BY total DESC;`,
  `fmt.Fprintf(w, "%d", status)`,
  `go func() { done <- sum(nums) }()`,
  `const { data, error } = await fetch(url)`,
  `function handler(event, context) {`,
  `while (queue.length > 0) { shift() }`,
  `catch (err) { console.error(err) }`,
  `export const useStore = () => state`,
  `return new Promise((resolve) => {`,
  `const cache = new Map<string, number>()`,
  `if (!file.exists()) { return [] }`,
  `throw new Error("missing key: " + key)`,
]

const PROSE = [
  'Could you send the updated schedule before the meeting on Thursday?',
  'I have attached the notes from this morning and a short summary.',
  'Thanks for your patience while we worked through the details.',
  'Let me know if the new time works and I will send an invite.',
  'The report is almost ready; I just need the final numbers.',
  'We should review the plan before we commit to a date.',
  'Please add your comments by Friday so we can share the draft.',
  'The first draft is rough, but the structure is in the right place.',
  'She opened the window, made a cup of tea, and started to write.',
  'The train was late, so we walked to the office in the rain.',
  'Good writing is mostly clear thinking with the extra words removed.',
  'Keep the sentence short when the idea is already doing enough work.',
  'The best way to get faster is to slow down long enough to be clean.',
  'Practice in small blocks, then let your hands rest and consolidate.',
  'Accuracy is a habit; speed is what happens when the habit is solid.',
  'A calm rhythm beats a fast burst followed by a long correction.',
  'Before you send it, read the whole message once out loud.',
  'Put the important part first; people stop reading after two lines.',
  'The customer asked for a refund, so I forwarded the request to the team.',
  'Our next release is scheduled for the second week of December.',
  'Please confirm the numbers and I will update the shared document.',
  'If anything changes, call me before the deadline on Wednesday.',
  'The meeting moved to 3pm, but the room is still the same.',
  'Small details matter: names, dates, amounts, and links.',
]

const HOME = [
  'a sad lad had a salad;',
  'dad had a flask;',
  'all lads fall;',
  'a glad lass asks;',
  'half a glass;',
  'add a dash;',
  'a fad; a gaff;',
  'flash a flag;',
  'a lad shall ask;',
  'dad shall add a dash;',
  'a lad had a glass;',
  'all lads add a salad;',
  'a jag; a gaff;',
  'a half glass;',
  'dad asks a lad;',
  'a lass had a flag;',
]

const POOLS: Record<Track, string[]> = {
  foundations: HOME,
  everyday: PROSE,
  code: TOKENS,
}

export interface WeakKey {
  key: string
  attempts: number
  accuracy: number
  latency: number
}

export function weakKeyList(
  keys: Record<string, KeyDelta>,
  minAttempts = 6,
  limit = 40,
): WeakKey[] {
  return Object.entries(keys)
    .map(([key, delta]) => {
      const attempts = delta.hits + delta.misses
      return {
        key,
        attempts,
        accuracy: attempts > 0 ? (delta.hits / attempts) * 100 : 100,
        latency: delta.hits > 0 ? delta.ms / delta.hits : 0,
      }
    })
    .filter((k) => k.attempts >= minAttempts)
    .sort((a, b) => a.accuracy - b.accuracy || b.attempts - a.attempts)
    .slice(0, limit)
}

export function buildDrill(
  keys: Record<string, KeyDelta>,
  target = 230,
  track: Track = 'code',
): Snippet {
  const ranked = weakKeyList(keys, 6, 10).filter((k) => k.accuracy < 97)
  const weak = ranked.map((k) => k.key)
  const chars = weak.filter((k) => k !== 'space' && k !== 'enter')
  const pool = POOLS[track]
  const relevant = chars.length
    ? pool.filter((token) => chars.some((char) => token.includes(char)))
    : pool
  const source = relevant.length >= 4 ? relevant : pool
  const start = Math.floor(Math.random() * source.length)
  const picked: string[] = []
  let length = 0

  for (let i = 0; i < source.length && length < target; i++) {
    const token = source[(start + i) % source.length]
    if (picked.includes(token)) continue
    picked.push(token)
    length += token.length + 1
  }

  return {
    id: `drill-${Date.now().toString(36)}`,
    lang: 'drill',
    title: weak.length ? `drill: ${weak.slice(0, 4).join(' ')}` : 'mixed drill',
    code: picked.join('\n'),
    focus: weak.length ? weak : undefined,
  }
}

/**
 * The daily drill: one timed set from the weak keys, long enough that a normal
 * typist reaches the end at about the limit. The clock ends the run, so the
 * text can overshoot without changing the promise.
 */
export function dailyDrill(
  keys: Record<string, KeyDelta>,
  seconds = 60,
): Snippet {
  const drill = buildDrill(keys, 320)
  return {
    ...drill,
    id: `daily-${Date.now().toString(36)}`,
    title: `${seconds}-second drill`,
    limitMs: seconds * 1000,
  }
}
