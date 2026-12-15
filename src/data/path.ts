import { lessonPassed } from '../lib/progress'
import type { Store } from '../lib/storage'
import type { TestResult } from '../lib/types'

export type PathDrill = 'strict' | 'bench' | 'daily'

/** The run titles that clear a drill card; check.ts proves they match the app. */
export const STRICT_RUN = 'strict Shift drill'
export const BENCH_RUN = 'two-minute code bench'

export interface PathStep {
  id: string
  title: string
  note: string
  /** Every lesson must reach the course pass: two stars. */
  lessonIds?: string[]
  drill?: PathDrill
}

/**
 * The owner's reset path: fast hands that borrow fingers, rebuilt on four
 * fingers per hand (eight typing fingers, thumbs on space). Every card is an
 * existing lesson or drill, so the path adds no new practice data.
 */
export const RESET_PATH: PathStep[] = [
  {
    id: 'anchor',
    title: 'The anchor',
    note: 'Find F and J without looking. Everything else starts from here.',
    lessonIds: ['home-base'],
  },
  {
    id: 'home-row',
    title: 'Four fingers, one row',
    note: 'Each finger gets its own column. Stop borrowing the index finger.',
    lessonIds: ['home-row'],
  },
  {
    id: 'home-words',
    title: 'Words from home',
    note: 'The ring fingers earn their keep. Type the word, not the letters.',
    lessonIds: ['home-words'],
  },
  {
    id: 'shift',
    title: 'Shift, other hand',
    note: 'The pinky on the other hand presses Shift. The typing hand stays put.',
    lessonIds: ['capitals'],
  },
  {
    id: 'strict',
    title: 'Prove the Shift',
    note: 'A strict drill: the right key and the right Shift key, or the cursor holds.',
    drill: 'strict',
  },
  {
    id: 'rows',
    title: 'Cross the rows',
    note: 'Reach up and down, then return to the anchor. The return is the skill.',
    lessonIds: ['top-row', 'bottom-row'],
  },
  {
    id: 'bench',
    title: 'Keep the speed',
    note: 'Two minutes of real code. You already have speed; prove you kept it.',
    drill: 'bench',
  },
  {
    id: 'daily',
    title: 'Make it a habit',
    note: 'One minute on your weak keys, every day. This is the card that lasts.',
    drill: 'daily',
  },
]

/** The runs that count for a drill card; one matcher for status and stats. */
export function runsFor(step: PathStep, results: TestResult[]): TestResult[] {
  if (step.drill === 'strict') return results.filter((run) => run.snippet === STRICT_RUN)
  if (step.drill === 'bench') return results.filter((run) => run.snippet === BENCH_RUN)
  return results.filter((run) => run.snippet.endsWith('-second drill'))
}

/** Finish a card with the course's two-star pass, one strict run, one bench or one daily drill. */
export function stepDone(step: PathStep, store: Store): boolean {
  if (step.lessonIds) {
    // The same pass the course and the lesson result use; one star is not done.
    return step.lessonIds.every((id) => lessonPassed(store, id))
  }
  return runsFor(step, store.results).length > 0
}

export function pathProgress(store: Store) {
  const done = RESET_PATH.filter((step) => stepDone(step, store)).length
  return {
    done,
    total: RESET_PATH.length,
    next: RESET_PATH.find((step) => !stepDone(step, store)) ?? null,
  }
}
