import type { Lang } from '../lib/types'

export interface Snippet {
  id: string
  lang: Lang
  title: string
  code: string
  focus?: string[]
  /** Timed sets stop at this many milliseconds instead of the last character. */
  limitMs?: number
  /** A strict drill holds the cursor on a miss and checks the Shift side. */
  strict?: boolean
  /** Missed keys from a lesson run and the clean hits needed to clear each one. */
  rematch?: Record<string, number>
}

export const LANGS: { id: Exclude<Lang, 'drill' | 'baseline'>; label: string }[] = [
  { id: 'typescript', label: 'TypeScript' },
  { id: 'python', label: 'Python' },
  { id: 'rust', label: 'Rust' },
  { id: 'go', label: 'Go' },
  { id: 'javascript', label: 'JavaScript' },
  { id: 'sql', label: 'SQL' },
]

export const LANG_COLORS: Record<Lang, string> = {
  typescript: '#7dd3fc',
  python: '#fbbf24',
  rust: '#fb923c',
  go: '#67e8f9',
  javascript: '#fde68a',
  sql: '#a78bfa',
  drill: '#c8f65d',
  lesson: '#86efac',
  baseline: '#c8f65d',
}

export function langLabel(lang: Lang): string {
  if (lang === 'drill') return 'Drill'
  if (lang === 'lesson') return 'Lesson'
  if (lang === 'baseline') return 'Baseline'
  return LANGS.find((l) => l.id === lang)?.label ?? lang
}

const lines = (...rows: string[]) => rows.join('\n')

export const SNIPPETS: Snippet[] = [
  {
    id: 'ts-debounce',
    lang: 'typescript',
    title: 'debounce a callback',
    code: lines(
      'function debounce<T extends unknown[]>(',
      '  fn: (...args: T) => void,',
      '  wait = 120,',
      ') {',
      '  let timer: ReturnType<typeof setTimeout>',
      '  return (...args: T) => {',
      '    clearTimeout(timer)',
      '    timer = setTimeout(() => fn(...args), wait)',
      '  }',
      '}',
    ),
  },
  {
    id: 'ts-memoize',
    lang: 'typescript',
    title: 'memoize with a Map',
    code: lines(
      'export function memoize<A, R>(fn: (arg: A) => R) {',
      '  const cache = new Map<A, R>()',
      '  return (arg: A): R => {',
      '    const hit = cache.get(arg)',
      '    if (hit !== undefined) return hit',
      '    const value = fn(arg)',
      '    cache.set(arg, value)',
      '    return value',
      '  }',
      '}',
    ),
  },
  {
    id: 'py-group',
    lang: 'python',
    title: 'group items into buckets',
    code: lines(
      'from collections import defaultdict',
      '',
      '',
      'def group_by(items, key):',
      '    buckets = defaultdict(list)',
      '    for item in items:',
      '        buckets[key(item)].append(item)',
      '    return dict(buckets)',
    ),
  },
  {
    id: 'py-config',
    lang: 'python',
    title: 'load a JSON config',
    code: lines(
      'import json',
      'from pathlib import Path',
      '',
      '',
      'def load_config(path: str) -> dict:',
      '    file = Path(path)',
      '    if not file.exists():',
      '        return {}',
      '    with file.open() as handle:',
      '        return json.load(handle)',
    ),
  },
  {
    id: 'rs-scores',
    lang: 'rust',
    title: 'top n scores',
    code: lines(
      'fn top_scores(scores: &[u32], n: usize) -> Vec<u32> {',
      '    let mut sorted = scores.to_vec();',
      '    sorted.sort_unstable_by(|a, b| b.cmp(a));',
      '    sorted.into_iter().take(n).collect()',
      '}',
    ),
  },
  {
    id: 'rs-counter',
    lang: 'rust',
    title: 'a ratio on a struct',
    code: lines(
      'struct Counter {',
      '    total: u32,',
      '    hits: u32,',
      '}',
      '',
      'impl Counter {',
      '    fn ratio(&self) -> f64 {',
      '        if self.total == 0 {',
      '            return 0.0;',
      '        }',
      '        self.hits as f64 / self.total as f64',
      '    }',
      '}',
    ),
  },
  {
    id: 'go-sum',
    lang: 'go',
    title: 'sum into a channel',
    code: lines(
      'func sum(nums []int, done chan<- int) {',
      '    total := 0',
      '    for _, n := range nums {',
      '        total += n',
      '    }',
      '    done <- total',
      '}',
    ),
  },
  {
    id: 'go-health',
    lang: 'go',
    title: 'a health handler',
    code: lines(
      'func health(w http.ResponseWriter, r *http.Request) {',
      '    if r.Method != http.MethodGet {',
      '        http.Error(w, "method not allowed", 405)',
      '        return',
      '    }',
      '    w.Header().Set("Content-Type", "text/plain")',
      '    fmt.Fprintln(w, "ok")',
      '}',
    ),
  },
  {
    id: 'js-pool',
    lang: 'javascript',
    title: 'a promise pool',
    code: lines(
      'async function pool(items, limit, task) {',
      '  const queue = items.slice()',
      '  const results = []',
      '  const workers = Array.from({ length: limit }, async () => {',
      '    while (queue.length) {',
      '      const item = queue.shift()',
      '      results.push(await task(item))',
      '    }',
      '  })',
      '  await Promise.all(workers)',
      '  return results',
      '}',
    ),
  },
  {
    id: 'js-totals',
    lang: 'javascript',
    title: 'reduce orders into totals',
    code: lines(
      'const totals = orders.reduce((acc, order) => {',
      '  const region = order.region',
      '  acc[region] = (acc[region] ?? 0) + order.amount',
      '  return acc',
      '}, {})',
      '',
      'console.log(totals)',
    ),
  },
  {
    id: 'sql-rank',
    lang: 'sql',
    title: 'rank events per day',
    code: lines(
      'SELECT',
      '  user_id,',
      '  DATE(created_at) AS day,',
      '  COUNT(*) AS events,',
      '  RANK() OVER (',
      '    PARTITION BY DATE(created_at)',
      '    ORDER BY COUNT(*) DESC',
      '  ) AS rank',
      'FROM events',
      'WHERE created_at >= now() - interval \'7 days\'',
      'GROUP BY user_id, DATE(created_at);',
    ),
  },
  {
    id: 'sql-index',
    lang: 'sql',
    title: 'a partial index',
    code: lines(
      'CREATE INDEX CONCURRENTLY idx_orders_user_created',
      'ON orders (user_id, created_at DESC)',
      'WHERE status = \'paid\';',
      '',
      'SELECT user_id, COUNT(*) AS orders',
      'FROM orders',
      'WHERE created_at > now() - interval \'30 days\'',
      'GROUP BY user_id',
      'HAVING COUNT(*) > 3;',
    ),
  },
]

/**
 * A long, fixed code set for the two-minute bench. It reuses the snippets above
 * so a fast run has enough text and every bench starts from the same code.
 */
export function benchSnippet(): Snippet {
  const ids = [
    'ts-debounce',
    'ts-memoize',
    'rs-counter',
    'go-health',
    'sql-index',
    'py-config',
    'js-pool',
  ]
  return {
    id: 'bench-2min',
    lang: 'typescript',
    title: 'two-minute code bench',
    code: ids
      .map((id) => SNIPPETS.find((snippet) => snippet.id === id)?.code ?? '')
      .join('\n\n'),
    limitMs: 120_000,
  }
}

/**
 * The strict drill. The key and the Shift side must both be right, and a miss
 * holds the cursor. The app cannot check which finger was used.
 */
export const STRICT_DRILL: Snippet = {
  id: 'strict-shift',
  lang: 'drill',
  title: 'strict Shift drill',
  code: 'aAsSdDfFjJkKlL1!9(0)',
  strict: true,
}

export function snippetsFor(lang: Lang): Snippet[] {
  return SNIPPETS.filter((s) => s.lang === lang)
}

export function pickSnippet(lang: Lang, avoid?: string): Snippet {
  const pool = snippetsFor(lang)
  if (pool.length === 0) return SNIPPETS[0]
  const options = pool.length > 1 ? pool.filter((s) => s.id !== avoid) : pool
  return options[Math.floor(Math.random() * options.length)]
}
