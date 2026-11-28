import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { Languages } from 'lucide-react'
import { dateLabel } from './data'
import { hindi } from './translations'

type Language = 'en' | 'hi'
type Values = Record<string, string | number>

const storageKey = 'kaamsaathi-interface-language'
const languages = [{ code: 'en', label: 'English' }, { code: 'hi', label: 'हिंदी' }] as const

const LanguageContext = createContext<{
  language: Language
  setLanguage: (language: Language) => void
} | null>(null)

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>(() => {
    try { return localStorage.getItem(storageKey) === 'hi' ? 'hi' : 'en' }
    catch { return 'en' }
  })
  useEffect(() => {
    document.documentElement.lang = language
    document.title = language === 'hi' ? 'KaamSaathi · काम का बहीखाता' : 'KaamSaathi · Work ledger'
    try { localStorage.setItem(storageKey, language) } catch { /* The selection still works for this visit. */ }
  }, [language])

  return <LanguageContext.Provider value={{ language, setLanguage }}>{children}</LanguageContext.Provider>
}

export function useLanguage() {
  const preferences = useContext(LanguageContext)
  if (!preferences) throw new Error('Missing LanguageProvider.')
  return {
    ...preferences,
    t: (text: string, values?: Values) => {
      const localized = preferences.language === 'hi' && Object.hasOwn(hindi, text) ? hindi[text] : text
      return values ? localized.replace(/\{(\w+)\}/g, (match, key: string) => String(values[key] ?? match)) : localized
    },
    formatDate: (date: string) => dateLabel(date, preferences.language === 'hi' ? 'hi-IN' : 'en-IN'),
  }
}

export function LanguageSwitch() {
  const { language, setLanguage } = useLanguage()
  return <div className="language-switch" role="group" aria-label={language === 'hi' ? 'ऐप की भाषा' : 'App language'}>
    <Languages size={17} aria-hidden="true" />
    {languages.map(option => <button key={option.code} type="button" lang={option.code}
      aria-pressed={language === option.code} onClick={() => setLanguage(option.code)}>
      {option.label}
    </button>)}
  </div>
}
