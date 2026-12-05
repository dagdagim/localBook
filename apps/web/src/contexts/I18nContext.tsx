import React, { createContext, useContext, useEffect, useState } from 'react';
import type { Language } from '@localbook/shared';
import { am } from '../i18n/am';
import { en, type TranslationDict } from '../i18n/en';

interface I18nContextValue {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: TranslationDict;
  pickLocalized: <T extends string | null | undefined>(enText: string, amText?: T) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);
const STORAGE_KEY = 'localbook_lang';

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<Language>(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved === 'am' ? 'am' : 'en';
  });

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, language);
    document.documentElement.lang = language;
  }, [language]);

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
  };

  const t = language === 'am' ? am : en;

  const pickLocalized = <T extends string | null | undefined>(enText: string, amText?: T): string => {
    if (language === 'am' && amText && amText.trim().length > 0) {
      return amText;
    }
    return enText;
  };

  return (
    <I18nContext.Provider value={{ language, setLanguage, t, pickLocalized }}>
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider');
  return ctx;
}
