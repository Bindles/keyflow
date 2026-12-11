import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import { getLocale, setLocale, subscribeLocale } from './storage'
import {
  LOCALES,
  translate,
  type Dictionary,
  type Locale,
  type MessageKey,
  type Params,
} from './i18n'

export type Translate = (key: MessageKey, params?: Params) => string

const loaders: Record<Exclude<Locale, 'en'>, () => Promise<{ dictionary: Dictionary }>> = {
  es: () => import('../locales/es'),
  de: () => import('../locales/de'),
}

// One cache for the tab: flipping back to a language is instant and costs no
// second network request.
const cache = new Map<Locale, Dictionary>()

/**
 * The one locale owner. The stored preference is read in `storage.ts`; this hook
 * subscribes, loads a translated dictionary on demand, and keeps the document's
 * `lang` in step so assistive tech and hyphenation use the right language.
 * English is always available, so the first paint never waits on a chunk.
 */
export function useLocale(): {
  locale: Locale
  t: Translate
  setLocale: (next: Locale) => void
  options: typeof LOCALES
} {
  const locale = useSyncExternalStore(subscribeLocale, getLocale, getLocale)
  const [dictionary, setDictionary] = useState<Dictionary | null>(() => cache.get(locale) ?? null)

  useEffect(() => {
    document.documentElement.lang = locale
    if (locale === 'en') {
      setDictionary(null)
      return
    }
    const ready = cache.get(locale)
    if (ready) {
      setDictionary(ready)
      return
    }
    let alive = true
    void loaders[locale]()
      .then((module) => {
        cache.set(locale, module.dictionary)
        if (alive) setDictionary(module.dictionary)
      })
      .catch(() => {
        /* a failed chunk keeps the English strings */
      })
    return () => {
      alive = false
    }
  }, [locale])

  const t = useCallback<Translate>(
    (key, params) => translate(locale, key, params, dictionary ?? undefined),
    [locale, dictionary],
  )

  return { locale, t, setLocale, options: LOCALES }
}
