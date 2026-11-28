//==============================================================================
// lang.tsx - the app's CLIENT language context (the `t(en, fr)` i18n pattern).
//
// One shared object carrying the current language and the `t(en, fr)` inline
// translator. Every label in the app goes through `t(...)`, so switching the
// language re-renders reactively. This is the app's OWN language (persisted in
// its own database, seeded on the server), separate from the assistant's. The
// SERVER counterpart lives in database/context.ts (same t(en, fr) shape).
//==============================================================================

import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import type { ReactNode } from 'react';

export const DEFAULT_LANG = 'en';

/**
 * Coerce anything to a supported language - default English.
 */
export const normalizeLang = (value: any) => (value === 'fr' ? 'fr' : 'en');

/**
 * The shared language context value: the current language, its setter, and the
 * `t(en, fr)` translator.
 */
export interface LangValue {
  lang: string;
  setLang: (value: any) => void;
  /**
   * Inline translation, English first: t('Left panel', 'Panneau de gauche').
   */
  t: (en: any, fr: any) => any;
}

const LangContext = createContext<LangValue | null>(null);

export function LangProvider({
  initialLang = DEFAULT_LANG,
  children,
}: {
  initialLang?: any;
  children: ReactNode;
}) {
  const [lang, setLangState] = useState(() => normalizeLang(initialLang));
  const setLang = useCallback((value: any) => setLangState(normalizeLang(value)), []);
  const value = useMemo(
    () => ({
      lang,
      setLang,
      /**
       * Inline translation, English first: t('Left panel', 'Panneau de
       * gauche').
       */
      t: (en: any, fr: any) => (lang === 'fr' ? fr : en),
    }),
    [lang, setLang],
  );
  return <LangContext.Provider value={value}>{children}</LangContext.Provider>;
}

/**
 * The shared language context: { lang, setLang, t }.
 */
export function useLang() {
  const ctx = useContext(LangContext);
  if (!ctx) throw new Error('useLang must be used within a LangProvider');
  return ctx;
}
