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
  `const rows = items.filter((item) => item.active)`,
  `const [state, setState] = useState<number>(0)`,
  `const label = value > 0 ? "positive" : "none"`,
  `type Result<T> = { ok: true; value: T } | { ok: false }`,
  `const sorted = [...items].sort((a, b) => a.rank - b.rank)`,
  `return items.map(({ id, name }) => ({ id, name }))`,
  `if (!response.ok) throw new Error("request failed")`,
  `const unique = Array.from(new Set(tags)).join(", ")`,
  `let timer: ReturnType<typeof setTimeout> | null = null`,
  `function clamp(value: number, min = 0, max = 100) {`,
  `useEffect(() => { return () => clearInterval(timer) }, [])`,
  `const query = new URLSearchParams({ page: "2" })`,
  `export async function loadUser(id: string) {`,
  `const total = rows.reduce((sum, row) => sum + row.qty, 0)`,
  `const config = { retries: 3, timeout: 250, debug: false }`,
  `event.preventDefault(); setOpen((open) => !open)`,
  `def score(rows: list[dict]) -> float:`,
  `return sorted(items, key=lambda item: item["rank"])`,
  `counts = {key: value for key, value in pairs}`,
  `with open("notes.txt", encoding="utf-8") as file:`,
  `lines = [line.strip() for line in file if line.strip()]`,
  `print(f"{name}: {total:.2f} ms")`,
  `from dataclasses import dataclass, field`,
  `def wrapper(*args, **kwargs): return fn(*args, **kwargs)`,
  `if not path.exists(): raise FileNotFoundError(path)`,
  `let total: usize = nums.iter().filter(|n| **n > 0).count();`,
  `#[derive(Debug, Clone, PartialEq)]`,
  `fn parse(input: &str) -> Option<u32> {`,
  `match result { Ok(value) => value, Err(_) => 0 }`,
  `self.items.iter().map(|item| item.len()).sum::<usize>()`,
  `let text = String::from("ready"); let n = text.len();`,
  `impl Config { fn retries(&self) -> usize { self.retries } }`,
  `func main() { fmt.Println("ready", len(items)) }`,
  `if err != nil { log.Fatalf("load failed: %v", err) }`,
  `defer file.Close(); rows, err := db.Query(sql)`,
  `for i, value := range values { sum += value * i }`,
  `ch := make(chan result, len(jobs)); go worker(jobs, ch)`,
  `type Server struct { addr string; mux *http.ServeMux }`,
  `ctx, cancel := context.WithTimeout(ctx, 2*time.Second)`,
  `SELECT name, COUNT(*) AS total FROM orders GROUP BY name;`,
  `LEFT JOIN users u ON u.id = o.user_id`,
  `WHERE status = 'paid' AND created_at >= '2026-01-01'`,
  `INSERT INTO events (user_id, kind) VALUES (42, 'click');`,
  `UPDATE accounts SET balance = balance - 100 WHERE id = 7;`,
  `ORDER BY total DESC LIMIT 20 OFFSET 40;`,
  `CREATE TABLE notes (id INTEGER PRIMARY KEY, body TEXT NOT NULL);`,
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
  'Slow, clean repetitions teach your hands the pattern; speed is the side effect you stop chasing.',
  'Keep your wrists light and your shoulders down. Tension is the first thing that breaks a rhythm.',
  'Accuracy is not a cap on speed. It is the road that makes speed possible without corrections.',
  'When a key keeps failing, pause, press it five times slowly, and let the motion settle before you go on.',
  'Your eyes should lead the hands by one or two words, never race ahead to the end of the line.',
  'A steady pace for five minutes teaches more than a frantic burst that ends in twenty backspaces.',
  'Return to the home row after every reach, even when the next letter is close enough to cheat.',
  'The backspace key is a teacher, not a failure. Read the mistake, then repeat the word cleanly twice.',
  'Short breaks keep attention sharp. Stand up, stretch your hands, and come back with a clear rhythm.',
  'Type the shape of a word, not one isolated letter at a time; your fingers already know the path.',
  'A calm breath before a long sentence settles the hands and cuts the urge to rush the finish.',
  'If you cannot say the word aloud while you type it, slow down until the rhythm feels easy again.',
  'Small daily sessions build the habit faster than one long evening that leaves your wrists sore.',
  'Notice the moment your shoulders rise. Drop them, loosen your grip, and let the keys do the work.',
  'Perfection is not the goal of a drill. Clean, even motion is the goal; accuracy follows close behind.',
  'Every correction costs two keystrokes and a little focus. One careful pass is cheaper than a fast mess.',
  'Put the request in the first line, then add the context. Busy readers stop after two or three sentences.',
  'A clear subject line tells the reader what changes and why it matters before they open the message.',
  'When you ask for help, say what you tried, what you expected, and what happened instead.',
  'Write the decision first, then the reasons. The reader can stop early or follow the detail below.',
  'Meeting notes work best with three parts: what changed, who owns the next step, and when it is due.',
  'Feedback lands better when it names the behavior, explains the impact, and offers one concrete change.',
  'If a message takes more than a minute to write, ask whether a short call or a shared note would be faster.',
  'Say no with a reason and an alternative. A clear boundary protects the work you already promised.',
  'Before you send a draft, read it once as if you were tired, distracted, and looking for a reason to reply later.',
  'Dates, amounts, and names deserve a second look. Those are the details people quote back to you.',
  'A short status update should answer two questions: what moved since yesterday, and what is blocked now.',
  'When plans change, say so early and name the new date. Silence costs more trust than a small delay.',
  'One message should carry one decision. If you need three answers, use a short numbered list.',
  'End a request with the exact action you need and the deadline, so the next reply can simply say yes.',
  'Apologize once, briefly, then explain the fix and the date. Long apologies push the repair aside.',
  'Share drafts while they are rough. Early notes cost minutes; late rewrites cost the whole afternoon.',
  'The invoice lists the hours, the rate, and the due date. Save a copy before the month closes.',
  'A budget is a plan you can change, not a verdict. Review the numbers, then adjust one line at a time.',
  'Check the address and the departure time the night before; morning trains do not wait for a second look.',
  'Keep receipts in one folder and label them by month. Future you will thank present you at tax time.',
  'Book the room before the flights, because the cheaper fare is rarely worth a long midnight drive.',
  'Write the grocery list in the order of the store aisles, and you will walk the same route every week.',
  'A travel plan needs a backup: one phone number, one address, and enough cash for a small surprise.',
  'Read the contract once for the price, once for the deadline, and once for the line that lets you leave.',
  'When the bill looks wrong, call before you pay. Ask for the line item and write down the name you spoke to.',
  'Rent, utilities, and subscriptions are easy to forget. One calendar reminder on the first keeps them clear.',
  'Pack light, then remove one more item. You will carry every extra pair of shoes through every station.',
  'Compare the total cost, not the sticker price: delivery, fees, and the return trip all count.',
  'Keep a small emergency fund in a separate account. It turns a surprise repair into a boring afternoon.',
  'Renew the passport and the insurance early. Offices close, queues grow, and holidays arrive without warning.',
  'The best time to plan the week is Friday afternoon, when the next Monday still feels like an idea.',
  'A shared calendar only works when every event has a title, a place, and a clear end time.',
  'Before a long drive, check the tires, the oil, and the route. The map is a backup, not the plan.',
  'Split a shared bill in writing the same day. Memory fades quickly once the dinner plates are cleared.',
  'A quiet morning routine removes small choices: same desk, same water, same first task, less friction.',
  'Write the appointment in two places, then confirm it the day before. One reminder is a hope, two is a plan.',
  'Sort the mail once, act on what needs a reply, and file the rest where you can find it next month.',
  'A good list ends with something you can finish today. Momentum matters more than a perfect order.',
  'Ask the repair shop for the old part and the written estimate. Clear terms keep the job honest.',
  'Keep the important documents in one fireproof folder, and tell one trusted person where it lives.',
  'Cut the first sentence if it only clears your throat. The reader wants the point, not your warm-up.',
  'Read your paragraph aloud. If you run out of breath, the sentence needs a full stop.',
  'Choose a plain word over a fancy one. Clarity is a kindness to the person reading at midnight.',
  'A good paragraph carries one idea. Start a new one the moment the subject turns.',
  'Save the strong word for the moment it matters. If every line shouts, the reader hears nothing.',
  'Edit for the reader who skims: clear headings, short sentences, and the action in the final line.',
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
  'a glad dad had a glass;',
  'all lads ask; all lads add;',
  'dad has a flask; a lad has a flag;',
  'dash; flash; fall;',
  'a lass asks; a lad adds;',
  'sad lads lag; glad lads dash;',
  'a gala; a hall; a glass;',
  'a lad shall add a hash;',
  'a salad; a glass; a flask;',
  'flash a flask; flash a flag;',
  'dad asks; lad adds; lass lags;',
  'all fall; all shall ask;',
  'a sad saga; a glad lad;',
  'dad had a hash; a lad had a salad;',
  'a jag; a lag; a sag;',
  'lash a flask; slash a flag;',
  'ask a lad; add a salad;',
  'a lass had half a glass;',
  'dad adds; dad asks; dad shall dash;',
  'glad lads fall; sad lads lag;',
  'a flask; a flag; a salad;',
  'hash; dash; lash; slash;',
  'a half glass; a glad lass;',
  'all lads had a flask;',
  'a lad had a salad; dad had a glass;',
  'lass asks; lad adds; dad has a flag;',
  'a flask; a gaff; a jag;',
]

export const POOLS: Record<Track, string[]> = {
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

function drillFor(weak: string[], target: number, track: Track): Snippet {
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
    length += token.length + (picked.length ? 1 : 0)
    picked.push(token)
  }

  return {
    id: `drill-${Date.now().toString(36)}`,
    lang: 'drill',
    title: weak.length ? `drill: ${weak.slice(0, 4).join(' ')}` : 'mixed drill',
    code: picked.join('\n'),
    focus: weak.length ? weak : undefined,
  }
}

export function buildDrill(
  keys: Record<string, KeyDelta>,
  target = 230,
  track: Track = 'code',
): Snippet {
  const weak = weakKeyList(keys, 6, 10)
    .filter((k) => k.accuracy < 97)
    .map((k) => k.key)
  return drillFor(weak, target, track)
}

/** A short payback drill from the missed keys, in the lesson track's own text. */
export function missedDrill(
  keys: Record<string, KeyDelta>,
  track: Track = 'code',
  target = 120,
): Snippet {
  const missed = Object.entries(keys)
    .filter(([, delta]) => delta.misses > 0)
    .sort((a, b) => b[1].misses - a[1].misses)
  const drill = drillFor(missed.map(([key]) => key), target, track)
  const chars = missed
    .map(([key]) => key)
    .filter((key) => key !== 'space' && key.length === 1)
  const rounds = Math.min(4, Math.max(1, ...missed.map(([, delta]) => delta.misses)))
  const cue = chars.length
    ? Array.from({ length: rounds }, () => chars.join(' ')).join('  ')
    : missed.some(([key]) => key === 'space')
      ? ' '.repeat(rounds)
      : ''
  const code = cue ? `${cue}\n${drill.code}` : drill.code
  const rematch: Record<string, number> = {}
  for (const [key, delta] of missed) {
    const char = key === 'space' ? ' ' : key
    const count = char.length === 1 ? code.split(char).length - 1 : 0
    if (count > 0) rematch[key] = Math.min(delta.misses, count)
  }
  return {
    ...drill,
    title: drill.title.replace('drill', 'rematch'),
    code,
    rematch: Object.keys(rematch).length ? rematch : undefined,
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
