import { createI18n } from 'vue-i18n'

import en from '../../locales/en.json'
import es from '../../locales/es.json'

const detectInitialLocale = (): string => {
  try {
    const saved = localStorage.getItem('macrothele-locale')
    if (saved === 'es' || saved === 'en') {
      return saved
    }
    if (navigator.language?.toLowerCase().startsWith('en')) {
      return 'en'
    }
  } catch {
    return 'es'
  }
  return 'es'
}

const i18n = createI18n({
  legacy:         false,
  locale:         detectInitialLocale(),
  fallbackLocale: 'es',
  messages:       { es, en }
})

export default i18n
