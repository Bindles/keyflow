import { Suspense, useCallback, useEffect, useRef, useState } from 'react'
import {
  IconArrowLeft,
  IconArrowRight,
  IconCheck,
  IconPlay,
  IconSparkles,
  IconTarget,
} from '../components/Icons'
import { trackLessons } from '../data/course'
import type { LessonMeta } from '../data/course'
import { saveBaseline, setProfile, useStore } from '../lib/storage'
import type { BaselineScore, Experience, FingerAnswer } from '../lib/storage'
import { BaselineTestLazy, loadBaseline } from '../components/BaselineTestLazy'
import { rankLabel } from '../lib/progress'
import type { MessageKey } from '../lib/i18n'
import { useLocale } from '../lib/useLocale'
import type { KeyDelta } from '../lib/typing'
import type { TestResult } from '../lib/types'

type BaselineState = 'intro' | 'testing' | 'done'

const STEPS = [
  {
    id: 'start',
    label: 'wizard.step.you',
    title: 'wizard.title.you',
    copy: 'wizard.copy.you',
  },
  {
    id: 'baseline',
    label: 'wizard.step.baseline',
    title: 'wizard.title.baseline',
    copy: 'wizard.copy.baseline',
  },
  {
    id: 'preferences',
    label: 'wizard.step.week',
    title: 'wizard.title.week',
    copy: 'wizard.copy.week',
  },
  {
    id: 'plan',
    label: 'wizard.step.plan',
    title: 'wizard.title.plan',
    copy: 'wizard.copy.plan',
  },
] as const satisfies readonly { id: string; label: MessageKey; title: MessageKey; copy: MessageKey }[]

type Step = (typeof STEPS)[number]['id']

function recommendedTrack(experience: Experience): 'foundations' | 'everyday' {
  return experience === 'fast' ? 'everyday' : 'foundations'
}

function latestBaseline(results: TestResult[]): BaselineScore | null {
  const run = [...results]
    .reverse()
    .find((result) => result.lang === 'baseline')
  return run ? { wpm: run.wpm, accuracy: run.accuracy, at: run.at } : null
}

type ChoiceOption = { id: string; label: string; note: string }

function ChoiceGrid({
  label,
  options,
  value,
  onChange,
  hint,
}: {
  label: string
  options: ChoiceOption[]
  value: string
  onChange: (id: string) => void
  hint?: string
}) {
  return (
    <div className="calib-q wizard-question">
      <span>{label}</span>
      <div className="choices">
        {options.map((option) => (
          <button
            key={option.id}
            type="button"
            className={value === option.id ? 'choice on' : 'choice'}
            aria-pressed={value === option.id}
            onClick={() => onChange(option.id)}
          >
            <b>{option.label}</b>
            <small>{option.note}</small>
          </button>
        ))}
      </div>
      {hint && <p className="calib-hint">{hint}</p>}
    </div>
  )
}

function PlanRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="wizard-plan-row">
      <span>{label}</span>
      <b>{value}</b>
    </div>
  )
}

export function SetupWizard({ onComplete }: { onComplete: (firstLesson?: LessonMeta) => void }) {
  const store = useStore()
  const { t } = useLocale()
  const startingBaseline = latestBaseline(store.results)
  const [step, setStep] = useState<Step>('start')
  const [experience, setExperience] = useState<Experience>('new')
  const [fingers, setFingers] = useState<FingerAnswer>('few')
  const [goal, setGoal] = useState(10)
  const [guide, setGuide] = useState(true)
  const [baseline, setBaseline] = useState<BaselineScore | null>(startingBaseline)
  const [baselineState, setBaselineState] = useState<BaselineState>(
    startingBaseline ? 'done' : 'intro',
  )
  const headingRef = useRef<HTMLHeadingElement | null>(null)

  const stepIndex = STEPS.findIndex((entry) => entry.id === step)
  const track = recommendedTrack(experience)
  const firstLessons = trackLessons(track).slice(0, 3)
  const firstLesson = firstLessons[0]

  const experienceOptions: ChoiceOption[] = [
    { id: 'new', label: t('wizard.opt.new'), note: t('wizard.opt.new.note') },
    { id: 'some', label: t('wizard.opt.some'), note: t('wizard.opt.some.note') },
    { id: 'fast', label: t('wizard.opt.fast'), note: t('wizard.opt.fast.note') },
  ]

  const fingerOptions: ChoiceOption[] = [
    { id: 'few', label: t('wizard.opt.few'), note: t('wizard.opt.few.note') },
    { id: 'some', label: t('wizard.opt.someFingers'), note: t('wizard.opt.someFingers.note') },
    { id: 'ten', label: t('wizard.opt.ten'), note: t('wizard.opt.ten.note') },
  ]

  const goalOptions: ChoiceOption[] = [
    { id: '5', label: t('wizard.opt.goal5'), note: t('wizard.opt.goal5.note') },
    { id: '10', label: t('wizard.opt.goal10'), note: t('wizard.opt.goal10.note') },
    { id: '20', label: t('wizard.opt.goal20'), note: t('wizard.opt.goal20.note') },
  ]

  useEffect(() => {
    window.scrollTo(0, 0)
    if (baselineState === 'testing') return
    const id = window.setTimeout(() => headingRef.current?.focus({ preventScroll: true }), 0)
    return () => window.clearTimeout(id)
  }, [baselineState, step])

  useEffect(() => {
    if (step === 'baseline') void loadBaseline()
  }, [step])

  const chooseExperience = (next: Experience) => {
    setExperience(next)
    setGuide(next === 'new' || fingers !== 'ten')
  }

  const chooseFingers = (next: FingerAnswer) => {
    setFingers(next)
    setGuide(experience === 'new' || next !== 'ten')
  }

  const finishBaseline = useCallback(
    (result: TestResult, keys: Record<string, KeyDelta>) => {
      setBaseline(saveBaseline(result, keys))
      setBaselineState('done')
    },
    [],
  )

  const skipBaseline = () => {
    setBaseline(null)
    setBaselineState('intro')
    setStep('preferences')
  }

  const finish = (startFirst: boolean) => {
    setProfile({
      experience,
      fingers,
      dailyGoal: goal,
      guide,
      ...(baseline ? { baseline } : {}),
    })
    onComplete(startFirst ? firstLesson : undefined)
  }

  const head = STEPS[stepIndex] ?? STEPS[0]

  return (
    <div className="card card-pad calibrate setup-wizard">
      <ol className="wizard-steps" aria-label={t('wizard.kicker', { step: stepIndex + 1, total: STEPS.length })}>
        {STEPS.map((entry, index) => (
          <li
            key={entry.id}
            className={[
              'wizard-step',
              index < stepIndex ? 'done' : '',
              index === stepIndex ? 'on' : '',
            ]
              .filter(Boolean)
              .join(' ')}
            aria-current={index === stepIndex ? 'step' : undefined}
          >
            <b>{index < stepIndex ? <IconCheck size={11} /> : index + 1}</b>
            <span>{t(entry.label)}</span>
          </li>
        ))}
      </ol>

      <div className="wizard-head">
        <span className="kicker">
          {t('wizard.kicker', { step: stepIndex + 1, total: STEPS.length })}
        </span>
        <h2 ref={headingRef} tabIndex={-1}>
          {t(head.title)}
        </h2>
        <p>{t(head.copy)}</p>
      </div>

      {step === 'start' && (
        <>
          <ChoiceGrid
            label={t('wizard.q.experience')}
            options={experienceOptions}
            value={experience}
            onChange={(id) => chooseExperience(id as Experience)}
          />
          <div className="wizard-note">
            <IconSparkles size={15} />
            <span>{t('wizard.note')}</span>
          </div>
          <div className="wizard-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setStep('baseline')
                void loadBaseline()
              }}
            >
              {t('wizard.nextBaseline')} <IconArrowRight size={15} />
            </button>
          </div>
        </>
      )}

      {step === 'baseline' && baselineState === 'intro' && (
        <>
          <div className="wizard-callout">
            <div className="wizard-callout-icon">
              <IconTarget size={19} />
            </div>
            <div>
              <b>{t('wizard.callout.title')}</b>
              <p>{t('wizard.callout.copy')}</p>
            </div>
          </div>
          <ul className="wizard-bullets">
            <li>
              <IconCheck size={13} /> {t('wizard.bullet1')}
            </li>
            <li>
              <IconCheck size={13} /> {t('wizard.bullet2')}
            </li>
            <li>
              <IconCheck size={13} /> {t('wizard.bullet3')}
            </li>
          </ul>
          {baseline && (
            <p className="wizard-previous">
              {t('wizard.previous', {
                wpm: Math.round(baseline.wpm),
                accuracy: baseline.accuracy.toFixed(0),
              })}
            </p>
          )}
          <div className="wizard-actions">
            <button type="button" className="btn btn-primary" onClick={() => setBaselineState('testing')}>
              <IconPlay size={13} /> {t('wizard.startBaseline')}
            </button>
            <button type="button" className="btn btn-ghost" onClick={skipBaseline}>
              {t('wizard.skip')}
            </button>
            <button type="button" className="text-btn wizard-back" onClick={() => setStep('start')}>
              <IconArrowLeft size={13} /> {t('wizard.back')}
            </button>
          </div>
        </>
      )}

      {step === 'baseline' && baselineState === 'testing' && (
        <>
          <Suspense
            fallback={
              <div className="wizard-loading" role="status">
                {t('wizard.loading')}
              </div>
            }
          >
            <BaselineTestLazy onDone={finishBaseline} />
          </Suspense>
          <div className="wizard-actions wizard-test-actions">
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setBaselineState('intro')}
            >
              {t('wizard.backInstructions')}
            </button>
            <button type="button" className="btn btn-ghost" onClick={skipBaseline}>
              {t('wizard.skipThis')}
            </button>
          </div>
        </>
      )}

      {step === 'baseline' && baselineState === 'done' && baseline && (
        <>
          <div className="baseline-summary" role="status">
            <div>
              <span>{t('wizard.speed')}</span>
              <b>
                {Math.round(baseline.wpm)} <small>wpm</small>
              </b>
            </div>
            <div>
              <span>{t('wizard.accuracy')}</span>
              <b>
                {baseline.accuracy.toFixed(0)}
                <small>%</small>
              </b>
            </div>
          </div>
          <p className="wizard-read">
            {t('wizard.read', { rank: rankLabel(baseline.wpm) })}
          </p>
          <div className="wizard-actions">
            <button type="button" className="btn btn-primary" onClick={() => setStep('preferences')}>
              {t('wizard.continue')} <IconArrowRight size={15} />
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setBaselineState('intro')}
            >
              {t('wizard.retake')}
            </button>
            <button type="button" className="text-btn wizard-back" onClick={() => setStep('start')}>
              <IconArrowLeft size={13} /> {t('wizard.back')}
            </button>
          </div>
        </>
      )}

      {step === 'preferences' && (
        <>
          <ChoiceGrid
            label={t('wizard.q.fingers')}
            options={fingerOptions}
            value={fingers}
            onChange={(id) => chooseFingers(id as FingerAnswer)}
            hint={t('wizard.hint.fingers')}
          />

          <ChoiceGrid
            label={t('wizard.q.goal')}
            options={goalOptions}
            value={String(goal)}
            onChange={(id) => setGoal(Number(id))}
          />

          <button
            type="button"
            className={`wizard-toggle ${guide ? 'on' : ''}`}
            aria-pressed={guide}
            onClick={() => setGuide((value) => !value)}
          >
            <span>
              <b>{t('wizard.guide')}</b>
              <small>{t('wizard.guide.note')}</small>
            </span>
            <em>{guide ? t('wizard.plan.on') : t('wizard.plan.off')}</em>
          </button>

          <div className="wizard-actions">
            <button type="button" className="btn btn-primary" onClick={() => setStep('plan')}>
              {t('wizard.review')} <IconArrowRight size={15} />
            </button>
            <button type="button" className="text-btn wizard-back" onClick={() => setStep('baseline')}>
              <IconArrowLeft size={13} /> {t('wizard.back')}
            </button>
          </div>
        </>
      )}

      {step === 'plan' && (
        <>
          <div className="wizard-plan">
            <div className="wizard-plan-score">
              <span>{t('wizard.plan.score')}</span>
              <b>
                {baseline
                  ? t('plan.baseline', {
                      wpm: Math.round(baseline.wpm),
                      accuracy: baseline.accuracy.toFixed(0),
                    })
                  : t('wizard.plan.noBaseline')}
              </b>
              <small>
                {baseline
                  ? `${baseline.accuracy.toFixed(0)}% · ${rankLabel(baseline.wpm)}`
                  : t('wizard.plan.hint')}
              </small>
            </div>
            <PlanRow
              label={t('wizard.plan.track')}
              value={
                track === 'everyday'
                  ? t('wizard.plan.trackEveryday')
                  : t('wizard.plan.trackFoundations')
              }
            />
            <PlanRow
              label={t('wizard.plan.goal')}
              value={t('wizard.plan.goalValue', { minutes: goal })}
            />
            <PlanRow
              label={t('wizard.guide')}
              value={guide ? t('wizard.plan.on') : t('wizard.plan.off')}
            />
          </div>

          <div className="wizard-first">
            <div className="wizard-first-head">
              <span className="kicker">{t('wizard.first')}</span>
              <span>{t('wizard.first.meta', { count: firstLessons.length })}</span>
            </div>
            <ol>
              {firstLessons.map((lesson, index) => (
                <li key={lesson.id}>
                  <span>{index + 1}</span>
                  <div>
                    <b>{lesson.title}</b>
                    <small>{lesson.subtitle}</small>
                  </div>
                  <em>{lesson.targetWpm} wpm</em>
                </li>
              ))}
            </ol>
          </div>

          {!baseline && (
            <button type="button" className="wizard-inline-link" onClick={() => setStep('baseline')}>
              {t('wizard.first.take')} <IconArrowRight size={13} />
            </button>
          )}

          <div className="wizard-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => finish(true)}
              disabled={!firstLesson}
            >
              <IconPlay size={13} /> {t('wizard.startFirst')}
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => finish(false)}>
              {t('wizard.save')}
            </button>
            <button type="button" className="text-btn wizard-back" onClick={() => setStep('preferences')}>
              <IconArrowLeft size={13} /> {t('wizard.back')}
            </button>
          </div>
        </>
      )}
    </div>
  )
}
