import { Injectable, computed, effect, signal } from '@angular/core';
import { EN_TRANSLATIONS, TranslationDictionary } from '../i18n/en';
import { BG_TRANSLATIONS } from '../i18n/bg';
import { getKeyboardLayout } from '../i18n/keyboard-layouts';

export type SupportedLanguage = 'en' | 'bg';
export const SUPPORTED_LANGUAGES: readonly SupportedLanguage[] = ['en', 'bg'] as const;

const LANGUAGE_STORAGE_KEY = 'wordle_language';

const DICTIONARIES: Record<SupportedLanguage, TranslationDictionary> = {
  en: EN_TRANSLATIONS,
  bg: BG_TRANSLATIONS,
};

@Injectable({
  providedIn: 'root',
})
export class I18nService {
  readonly supportedLanguages = SUPPORTED_LANGUAGES;
  readonly language = signal<SupportedLanguage>(this.loadInitialLanguage());
  readonly uiLanguage = computed<SupportedLanguage>(() => this.language());
  readonly gameLanguage = computed<SupportedLanguage>(() => this.language());

  readonly translations = computed<TranslationDictionary>(
    () => DICTIONARIES[this.language()] ?? EN_TRANSLATIONS
  );

  readonly keyboardLayout = computed(() => getKeyboardLayout(this.gameLanguage()));

  constructor() {
    effect(() => {
      if (typeof document !== 'undefined') {
        document.documentElement.lang = this.language();
      }
    });
  }

  setLanguage(lang: string): void {
    const clean = lang.trim().toLowerCase() as SupportedLanguage;
    if (clean === 'en' || clean === 'bg') {
      this.language.set(clean);
      this.saveLanguage(clean);
    }
  }

  toggleLanguage(): SupportedLanguage {
    const next: SupportedLanguage = this.language() === 'en' ? 'bg' : 'en';
    this.setLanguage(next);
    return next;
  }

  setUiLanguage(lang: string): void {
    this.setLanguage(lang);
  }

  translateError(err: any, fallback: string): string {
    const errorCode = err?.error?.errorCode || err?.error?.ErrorCode;
    const serverMessage = err?.error?.message || err?.error?.Message;

    if (errorCode && errorCode in this.translations().errorCodes) {
      return this.translations().errorCodes[errorCode];
    }

    if (serverMessage) {
      return serverMessage;
    }

    return fallback;
  }

  format(template: string, params: Record<string, string | number>): string {
    return Object.entries(params).reduce(
      (acc, [key, value]) => acc.replaceAll(`{{${key}}}`, String(value)),
      template
    );
  }

  private loadInitialLanguage(): SupportedLanguage {
    try {
      const stored = localStorage.getItem(LANGUAGE_STORAGE_KEY)?.trim().toLowerCase();
      if (stored === 'bg' || stored === 'en') {
        return stored;
      }
    } catch {
      // ignore storage errors
    }
    return 'en';
  }

  private saveLanguage(lang: SupportedLanguage): void {
    try {
      localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
    } catch {
      // ignore storage errors
    }
  }
}
