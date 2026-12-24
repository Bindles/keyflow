/**
 * Interface language for the shell, the course home and setup.
 *
 * English lives in this module because it is the fallback and the source of
 * truth: `MessageKey` comes from `EN`, so a missing or misspelled key fails
 * `tsc`. Spanish and German are lazy chunks (`src/locales/*`) that load only
 * when someone picks them, which keeps the initial payload where it was.
 *
 * Only UI chrome is translated. Lesson text, code snippets, game copy and the
 * long method copy stay English, so a translator never rewrites course content.
 * `bun run check` asserts every locale has the English keys and placeholders.
 */

export type Locale = 'en' | 'es' | 'de'

export const DEFAULT_LOCALE: Locale = 'en'

export const LOCALES: { id: Locale; label: string; short: string }[] = [
  { id: 'en', label: 'English', short: 'EN' },
  { id: 'es', label: 'Español', short: 'ES' },
  { id: 'de', label: 'Deutsch', short: 'DE' },
]

export const EN = {
  'nav.course': 'Course',
  'nav.fun': 'Fun',
  'nav.type': 'Type',
  'nav.progress': 'Progress',
  'nav.impact': 'Time saved',
  'nav.label': 'Main',
  'language.label': 'Interface language',
  'language.note': 'Lessons stay in English',
  'top.local': 'local only',
  'top.readonly': 'update keyflow',
  'top.streak': '{days}-day streak',
  'top.xp': '{xp} xp earned',
  'readonly.kicker': 'Read-only storage',
  'readonly.title': 'Your progress needs a newer Keyflow.',
  'readonly.body':
    'This browser has course data saved by a newer version. This copy will not overwrite it.',
  'readonly.next': 'Update Keyflow to continue.',
  'note.strong': 'Hardware keyboard needed.',
  'note.body': 'Pair a keyboard to type.',
  'foot.data': 'Every run stays in this browser. Export a backup any time. No account, no sync.',
  'view.loading': 'Loading view',
  'hero.kicker.setup': 'Keyflow setup',
  'hero.kicker.course': 'Keyflow course',
  'hero.title.setup': 'Meet your starting point.',
  'hero.title.course': 'Ten minutes a day. Real hands, real words.',
  'hero.copy.setup':
    'A short baseline, a few choices, and a first lesson that starts at your pace. No account, no downloads, no guessing where to begin.',
  'hero.copy.course':
    'Three tracks, {lessons} lessons, one loop: learn the movement, measure it, drill the keys that cost you, repeat. The finger guide shows the right hand position on every key, not just the typo.',
  'plan.tag': 'your plan',
  'plan.scratch': 'starting from scratch',
  'plan.basics': 'cleaning up the basics',
  'plan.polish': 'polishing touch typing',
  'plan.fingers.few': '2–4 fingers',
  'plan.fingers.some': '5–7 fingers',
  'plan.fingers.ten': '8–10 fingers',
  'plan.addBaseline': 'add baseline',
  'plan.baseline': 'start {wpm} wpm · {accuracy}%',
  'plan.baselineLabel': 'Starting baseline {wpm} words per minute. Retake baseline',
  'dash.daily': 'Daily drill',
  'dash.dailyMain': '60 seconds on your weak keys',
  'dash.freezeReady': 'Freeze ready: one missed day is safe.',
  'dash.freezeUsed': 'Freeze used: one missed day was covered.',
  'wizard.step.you': 'You',
  'wizard.step.baseline': 'Baseline',
  'wizard.step.week': 'Week',
  'wizard.step.plan': 'Plan',
  'wizard.title.you': 'Start where you are.',
  'wizard.title.baseline': 'Get your starting score.',
  'wizard.title.week': 'Make it fit your week.',
  'wizard.title.plan': 'Your first week is ready.',
  'wizard.copy.you':
    'Four short steps. You will get a real starting score, a daily target, and a first lesson that fits your hands.',
  'wizard.copy.baseline':
    'One short home-row passage gives the course a before picture. Type at your normal pace; there is no pass mark.',
  'wizard.copy.week':
    'These choices set the finger guide, the daily target, and how much we ask from the first sessions.',
  'wizard.copy.plan':
    'A starting score if you take one, a small daily goal, and a clear first lesson. You can change the daily goal and guide later.',
  'wizard.kicker': 'Setup · {step} of {total}',
  'wizard.q.experience': 'How do you type today?',
  'wizard.q.fingers': 'How many fingers do you actually use?',
  'wizard.q.goal': 'Daily practice goal',
  'wizard.opt.new': 'Brand new',
  'wizard.opt.new.note': 'I still look for keys',
  'wizard.opt.some': 'Some habits',
  'wizard.opt.some.note': 'A few fingers, mixed',
  'wizard.opt.fast': 'Touch typist',
  'wizard.opt.fast.note': 'Ten fingers, no looking',
  'wizard.opt.few': '2–4',
  'wizard.opt.few.note': 'Hunt and peck',
  'wizard.opt.someFingers': '5–7',
  'wizard.opt.someFingers.note': 'Some columns',
  'wizard.opt.ten': '8–10',
  'wizard.opt.ten.note': 'Touch typing',
  'wizard.opt.goal5': '5 min',
  'wizard.opt.goal5.note': 'a coffee break',
  'wizard.opt.goal10': '10 min',
  'wizard.opt.goal10.note': 'before email',
  'wizard.opt.goal20': '20 min',
  'wizard.opt.goal20.note': 'serious pace',
  'wizard.guide': 'Finger guide',
  'wizard.guide.note': 'Show the correct hand and finger while you type.',
  'wizard.hint.fingers':
    'The finger map assigns every key to the finger that should press it; the guide highlights that finger on every rep.',
  'wizard.note': 'No account. Your score, lessons and plan stay in this browser.',
  'wizard.nextBaseline': 'Next: baseline',
  'wizard.startBaseline': 'Start baseline',
  'wizard.skip': 'Skip for now',
  'wizard.skipThis': 'Skip this for now',
  'wizard.back': 'Back',
  'wizard.backInstructions': 'Back to instructions',
  'wizard.continue': 'Continue: preferences',
  'wizard.retake': 'Retake',
  'wizard.review': 'Review my plan',
  'wizard.startFirst': 'Start first lesson',
  'wizard.save': 'Save plan and explore',
  'wizard.callout.title': 'A short, honest starting point',
  'wizard.callout.copy': 'The score becomes your before picture. It is a measurement, not a test.',
  'wizard.bullet1': 'About 30 seconds',
  'wizard.bullet2': 'One short passage',
  'wizard.bullet3': 'Skip it and add a baseline later from your plan',
  'wizard.previous': 'Last baseline: {wpm} wpm · {accuracy}% accuracy',
  'wizard.speed': 'Starting speed',
  'wizard.accuracy': 'Starting accuracy',
  'wizard.read': 'That reads as {rank}. It is saved with your plan as the before picture.',
  'wizard.plan.score': 'Starting score',
  'wizard.plan.noBaseline': 'No baseline yet',
  'wizard.plan.track': 'Track',
  'wizard.plan.goal': 'Daily goal',
  'wizard.plan.goalValue': '{minutes} minutes',
  'wizard.plan.trackFoundations': 'Foundations',
  'wizard.plan.trackEveryday': 'Everyday typing',
  'wizard.plan.on': 'on',
  'wizard.plan.off': 'off',
  'wizard.plan.hint': 'Add it from your course plan whenever you are ready.',
  'wizard.first': 'Your first lessons',
  'wizard.first.meta': '{count} guided steps',
  'wizard.first.take': 'Take your baseline first',
  'wizard.loading': 'Preparing the baseline passage…',
  // Lesson surfaces: the intro, the typing screen and the result screen. Lesson
  // titles, subtitles, snippets and tips-to-read text stay English content.
  'lesson.kicker.review': 'Adaptive review',
  'lesson.kicker.flow': 'Mastery · flow',
  'lesson.step': ' · lesson {index} of {total}',
  'lesson.focusKeys': 'focus keys',
  'lesson.starsAt': 'three stars at',
  'lesson.record': 'your record',
  'lesson.firstAttempt': 'first attempt',
  'lesson.start': 'Start lesson',
  'lesson.firstKey': 'First key: "{key}"',
  'lesson.next': 'Next after this:',
  'lesson.restart': 'restart lesson',
  'lesson.loading': 'Preparing your lesson',
  'run.target': 'target {wpm} wpm · {accuracy}%',
  'run.lessonBadge': 'lesson',
  'run.lessonLabel': 'Lesson: {title}. Type the text shown.',
  'run.hintRestarts': 'restarts',
  'run.hintTabSkips': 'skips indent',
  'run.hintTabJumps': 'jumps indentation',
  'run.hintViews': 'views',
  'run.hintDaily': 'drill',
  'run.restart': 'restart',
  'run.clickCode': 'Click the code to type',
  'run.clickText': 'Click the text to type',
  'run.startTyping': 'Start typing to begin',
  'run.accuracyFirst': 'Accuracy first',
  'run.keystrokes': '{keys} keystrokes · {fixes} corrections',
  'run.accuracy': 'accuracy',
  'run.time': 'time',
  'run.characters': 'characters',
  'result.levelUp': 'Level up',
  'result.lessonComplete': 'Lesson complete',
  'result.newBest': 'new best',
  'result.bestCombo': 'x{combo} best combo',
  'result.announce.lesson':
    'Lesson complete. {wpm} words per minute, {accuracy} accuracy, {stars} of 3 stars, {xp} experience points.',
  'result.threeStars': 'Three stars',
  'result.passed': 'Passed',
  'result.alreadyPassed': 'Already passed',
  'result.notYet': 'Not yet',
  'result.levelLine': 'level {level} · {into} / {span} xp',
  'result.tip.accuracy':
    'Accuracy is the gate. Slow down about 10% and aim for clean words: the speed comes back within a few reps.',
  'result.tip.pace':
    'Clean. Now add pace: hold this error rate while pushing the next rep a little faster.',
  'result.tip.cleared':
    'Target cleared. Move on while it still feels easy; the review queue will bring the keys back if they slip.',
  'result.tip.slipped':
    'This rep slipped below the bar, but the lesson is already passed. Next is open; repeat for the stars whenever you want.',
  'result.fingerCheck': 'Finger check',
  'result.fingerCheckSub': 'accuracy on the keys these fingers own',
  'result.presses': '{count} presses',
  'result.trend': 'Speed across the run',
  'result.trendSub': 'words per minute, sampled every second',
  'result.backToCourse': 'Back to course',
  'result.retryPass': 'Retry for a pass',
  'result.nextLesson': 'Next lesson',
  'result.nextTest': 'Next test',
  'result.pushThree': 'Push for 3 stars',
  'result.oneMore': 'One more rep',
  'result.drillMissed': 'Drill the keys I missed',
  'metric.rawSpeed': 'raw speed',
  'metric.consistency': 'consistency',
  'metric.errors': 'errors',
  'baseline.copy':
    'Type the passage at your normal pace. Your starting score appears as soon as you finish.',
  'baseline.restart': 'restart baseline',
  'baseline.label':
    'Baseline test. Type the passage shown, then your starting score will appear.',
  'panel.close': 'Close',
  'panel.saved': 'Baseline saved.',
  'panel.backToPlan': 'Back to plan',
} as const

export type MessageKey = keyof typeof EN
export type Dictionary = Record<MessageKey, string>
export type Params = Record<string, string | number>

export function isLocale(value: unknown): value is Locale {
  return value === 'en' || value === 'es' || value === 'de'
}

/** Any unknown or missing stored value falls back to English. */
export function resolveLocale(value: unknown): Locale {
  return isLocale(value) ? value : DEFAULT_LOCALE
}

export function translate(
  locale: Locale,
  key: MessageKey,
  params?: Params,
  dictionary?: Dictionary,
): string {
  // A dictionary only applies to its own locale; English always falls through.
  const active = locale === DEFAULT_LOCALE ? undefined : dictionary
  const template = active?.[key] ?? EN[key] ?? key
  if (!params) return template
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match,
  )
}
