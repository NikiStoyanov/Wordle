import { Injectable, computed, signal } from '@angular/core';
import { EN_TRANSLATIONS, TranslationDictionary } from '../i18n/en';
import { getKeyboardLayout } from '../i18n/keyboard-layouts';

const DICTIONARIES: Record<string, TranslationDictionary> = {
  en: EN_TRANSLATIONS,
};

@Injectable({
  providedIn: 'root',
})
export class I18nService {
  readonly uiLanguage = signal<string>('en');
  readonly gameLanguage = signal<string>('en');

  readonly translations = computed<TranslationDictionary>(
    () => DICTIONARIES[this.uiLanguage()] ?? EN_TRANSLATIONS
  );

  readonly keyboardLayout = computed(() => getKeyboardLayout(this.gameLanguage()));

  setUiLanguage(lang: string): void {
    const clean = lang.trim().toLowerCase();
    if (DICTIONARIES[clean]) {
      this.uiLanguage.set(clean);
    }
  }

  translateError(err: any, fallback: string): string {
    const serverMessage = err?.error?.message || err?.error?.Message;
    const errorCode = err?.error?.errorCode || err?.error?.ErrorCode;

    if (serverMessage) {
      return serverMessage;
    }

    if (errorCode && errorCode in this.translations().errorCodes) {
      return (this.translations().errorCodes as Record<string, string>)[errorCode];
    }

    return fallback;
  }

  format(template: string, params: Record<string, string | number>): string {
    return Object.entries(params).reduce(
      (acc, [key, value]) => acc.replaceAll(`{{${key}}}`, String(value)),
      template
    );
  }
}
