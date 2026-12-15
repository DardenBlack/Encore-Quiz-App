import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { LANGUAGE_KEY, readLanguage, translate } from './translations';

const LanguageContext = createContext(null);

export function LanguageProvider({ children }) {
  const [language, setLanguage] = useState(readLanguage);
  const value = useMemo(() => ({ language, setLanguage: next => setLanguage(next === 'ua' ? 'ua' : 'en'), t: (key, values) => translate(language, key, values) }), [language]);
  useEffect(() => {
    document.documentElement.lang = language === 'ua' ? 'uk' : 'en';
    document.title = translate(language, 'Encore — A little music. A little competition.');
    document.querySelector('meta[name="description"]')?.setAttribute('content', translate(language, 'Meet your next favorite music quiz. Ten songs, ten seconds, and a chance to prove you know your music.'));
    try { localStorage.setItem(LANGUAGE_KEY, language); } catch { /* The selector still works when storage is unavailable. */ }
  }, [language]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() { return useContext(LanguageContext); }

export function LanguageSelector() {
  const { language, setLanguage, t } = useLanguage();
  return <select className="language-selector" aria-label={t('Language')} value={language} onChange={event => setLanguage(event.target.value)}>
    <option value="en" lang="en">EN</option>
    <option value="ua" lang="uk">UA</option>
  </select>;
}
