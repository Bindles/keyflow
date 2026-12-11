/**
 * One test call to the Splain API, run by `bun run splain`.
 *
 * Splain turns a question into a narrated explainer video: POST
 * https://splain.it/api/v1/explainers with a bearer key, then read the explainer
 * back until its status is `ready` or `failed`. Docs: https://splain.it/developers
 *
 * The request is fixed on purpose. It carries one synthetic code example written
 * for this check, takes no question argument and uploads no file, so no project
 * source, stored progress, customer data or personal data can reach the payload.
 * The key comes from SPLAIN_API_KEY (see `.env.example`) and is never printed.
 * A fixed Idempotency-Key makes a re-run answer with the first explainer instead
 * of paying for a second video.
 *
 * Usage:
 *   bun scripts/splain.ts             # free estimate, then one create, then poll
 *   bun scripts/splain.ts --estimate  # free estimate only: cost and credits, no video
 *   bun scripts/splain.ts --no-wait   # create and stop; the video plays at its url
 *
 * Not shipped, and outside tsconfig's include set, like every other script here.
 */

const API = 'https://splain.it/api/v1'
const IDEMPOTENCY_KEY = 'keyflow-splain-check-v1'
const LENGTH_MINUTES = 0.5
const WAIT_SECONDS = 120
const POLL_MS = 5000

/** A toy function, written for this check. Nothing here comes from the course. */
const SYNTHETIC_CODE = [
  'function addMinutes(date, minutes) {',
  '  return new Date(date.getTime() + minutes * 60_000)',
  '}',
].join('\n')

const QUESTION = [
  'Explain this short JavaScript function in one slide, for a beginner.',
  'It is a synthetic example written only to test the Splain API, not real project code:',
  '',
  SYNTHETIC_CODE,
].join('\n')

/** `restricted` keeps the test video private to the workspace; `0.5` is one credit. */
const CREATE_BODY = {
  question: QUESTION,
  audience: 'restricted',
  language: 'en',
  length: LENGTH_MINUTES,
}

const ESTIMATE_BODY = { length: LENGTH_MINUTES }

interface Explainer {
  id: string
  url: string
  status: 'generating' | 'ready' | 'failed'
  error?: unknown
  title?: string | null
  length?: number
  cost_credits?: number
  problems?: { slide: number; title: string | null; problem: string }[]
}

interface Estimate {
  length: number
  cost_credits: { min: number; max: number }
  credits_needed: number
  credits_left: number
  can_create: boolean
  refusal: { code: string; message: string } | null
}

interface Answer {
  status: number
  body: unknown
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

function stop(message: string): never {
  console.error(`splain: ${message}`)
  process.exit(1)
}

function describe(answer: Answer): string {
  const body = answer.body as { error?: { code?: string; message?: string } } | null
  if (body?.error?.code) {
    return `HTTP ${answer.status} ${body.error.code}: ${body.error.message ?? 'no message'}`
  }
  const raw = typeof answer.body === 'string' ? answer.body : JSON.stringify(answer.body)
  return `HTTP ${answer.status}: ${raw ? raw.slice(0, 300) : 'empty answer'}`
}

const HINTS: Record<number, string> = {
  401: 'the key is missing, unknown or revoked; make a new key at https://splain.it/developers',
  402: 'the workspace has fewer credits left than this create needs',
  429: 'a rate limit or a generation limit; wait and run again',
}

async function call(path: string, key: string, init: RequestInit): Promise<Answer> {
  const response = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      ...(init.headers as Record<string, string> | undefined),
    },
  })
  const text = await response.text()
  let body: unknown = null
  if (text) {
    try {
      body = JSON.parse(text)
    } catch {
      body = text.slice(0, 300)
    }
  }
  return { status: response.status, body }
}

async function main(): Promise<void> {
  const flags = new Set(process.argv.slice(2))
  for (const flag of flags) {
    if (flag !== '--estimate' && flag !== '--no-wait') {
      stop(`unknown argument ${JSON.stringify(flag)}. This check sends a fixed synthetic example, so it takes no question and no file.`)
    }
  }

  const key = process.env.SPLAIN_API_KEY?.trim()
  if (!key) {
    stop('SPLAIN_API_KEY is empty. Make a key at https://splain.it/developers, then set SPLAIN_API_KEY in .env.local (see .env.example) or in the shell.')
  }

  const estimate = await call('/explainers/estimate', key, {
    method: 'POST',
    body: JSON.stringify(ESTIMATE_BODY),
  })
  if (estimate.status !== 200) {
    const hint = HINTS[estimate.status] ? ` (hint: ${HINTS[estimate.status]})` : ''
    stop(`the free estimate was refused: ${describe(estimate)}${hint}`)
  }
  const cost = estimate.body as Estimate
  console.log(
    `splain: estimate ${cost.length} min, ${cost.cost_credits.min}-${cost.cost_credits.max} credits, ` +
      `${cost.credits_left} left, can create: ${cost.can_create}`,
  )
  if (cost.refusal) console.log(`splain: refusal ${cost.refusal.code}: ${cost.refusal.message}`)
  if (!cost.can_create) stop('the workspace cannot start this create now; nothing was sent')
  if (flags.has('--estimate')) return

  const created = await call('/explainers', key, {
    method: 'POST',
    headers: { 'Idempotency-Key': IDEMPOTENCY_KEY },
    body: JSON.stringify(CREATE_BODY),
  })
  if (created.status !== 201 && created.status !== 200) {
    const hint = HINTS[created.status] ? ` (hint: ${HINTS[created.status]})` : ''
    stop(`the create was refused: ${describe(created)}${hint}`)
  }

  let explainer = created.body as Explainer
  console.log(`splain: create answered ${created.status}, id ${explainer.id}, status ${explainer.status}`)
  console.log(`splain: ${explainer.url}`)
  if (flags.has('--no-wait') || explainer.status !== 'generating') return

  const deadline = Date.now() + WAIT_SECONDS * 1000
  while (explainer.status === 'generating' && Date.now() < deadline) {
    await sleep(POLL_MS)
    const read = await call(`/explainers/${explainer.id}`, key, { method: 'GET' })
    if (read.status !== 200) stop(`the read was refused: ${describe(read)}`)
    explainer = read.body as Explainer
    console.log(`splain: status ${explainer.status}`)
  }

  if (explainer.status === 'failed') {
    const reason = typeof explainer.error === 'string' ? explainer.error : JSON.stringify(explainer.error)
    stop(`the video failed: ${reason ?? 'no reason given'}. The workspace paid nothing for it.`)
  }
  if (explainer.status === 'generating') {
    console.log(`splain: still generating after ${WAIT_SECONDS} s; open ${explainer.url} to watch it when it is ready`)
    return
  }

  const minutes = explainer.length ?? LENGTH_MINUTES
  const credits = explainer.cost_credits ?? 0
  const problems = explainer.problems?.length ?? 0
  console.log(`splain: ready "${explainer.title ?? explainer.id}", ${minutes} min, ${credits} credits, ${problems} slide(s) without a picture`)
  console.log(`splain: ${explainer.url}`)
}

await main()
