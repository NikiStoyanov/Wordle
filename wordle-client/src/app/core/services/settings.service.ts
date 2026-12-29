import { Injectable, effect, signal } from '@angular/core';

export const AVAILABLE_WORD_LENGTHS = [3, 4, 5, 6, 7, 8] as const;
export type WordLength = (typeof AVAILABLE_WORD_LENGTHS)[number];
export const DEFAULT_WORD_LENGTH: WordLength = 5;
export type ThemeMode = 'dark' | 'light';
export type GameMode = 'daily' | 'practice';

const STORAGE_KEYS = {
  wordLength: 'wordle_word_length',
  hardMode: 'wordle_hard_mode',
  highContrast: 'wordle_high_contrast',
  theme: 'wordle_theme',
  gameMode: 'wordle_game_mode',
} as const;

@Injectable({
  providedIn: 'root',
})
export class SettingsService {
  readonly availableLengths = AVAILABLE_WORD_LENGTHS;
  readonly wordLength = signal<WordLength>(this.loadInitialWordLength());
  readonly hardMode = signal<boolean>(this.loadBoolean(STORAGE_KEYS.hardMode, false));
  readonly highContrast = signal<boolean>(this.loadBoolean(STORAGE_KEYS.highContrast, false));
  readonly theme = signal<ThemeMode>(this.loadTheme());
  readonly gameMode = signal<GameMode>(this.loadGameMode());

  readonly isSettingsModalOpen = signal<boolean>(false);
  readonly isStatsModalOpen = signal<boolean>(false);
  readonly isHowToPlayModalOpen = signal<boolean>(false);

  constructor() {
    effect(() => {
      if (typeof document !== 'undefined') {
        document.documentElement.classList.toggle('light-theme', this.theme() === 'light');
        document.documentElement.classList.toggle('high-contrast', this.highContrast());
      }
    });
  }

  setWordLength(length: number): void {
    if (this.isValidWordLength(length)) {
      this.wordLength.set(length);
      this.saveStorage(STORAGE_KEYS.wordLength, length.toString());
    }
  }

  setHardMode(enabled: boolean): void {
    this.hardMode.set(enabled);
    this.saveStorage(STORAGE_KEYS.hardMode, String(enabled));
  }

  setHighContrast(enabled: boolean): void {
    this.highContrast.set(enabled);
    this.saveStorage(STORAGE_KEYS.highContrast, String(enabled));
  }

  setTheme(theme: ThemeMode): void {
    this.theme.set(theme);
    this.saveStorage(STORAGE_KEYS.theme, theme);
  }

  toggleTheme(): void {
    this.setTheme(this.theme() === 'dark' ? 'light' : 'dark');
  }

  setGameMode(mode: GameMode): void {
    this.gameMode.set(mode);
    this.saveStorage(STORAGE_KEYS.gameMode, mode);
  }

  openSettings(): void {
    this.closeAllModals();
    this.isSettingsModalOpen.set(true);
  }

  closeSettings(): void {
    this.isSettingsModalOpen.set(false);
  }

  toggleSettings(): void {
    const next = !this.isSettingsModalOpen();
    this.closeAllModals();
    this.isSettingsModalOpen.set(next);
  }

  openStats(): void {
    this.closeAllModals();
    this.isStatsModalOpen.set(true);
  }

  closeStats(): void {
    this.isStatsModalOpen.set(false);
  }

  openHowToPlay(): void {
    this.closeAllModals();
    this.isHowToPlayModalOpen.set(true);
  }

  closeHowToPlay(): void {
    this.isHowToPlayModalOpen.set(false);
  }

  closeAllModals(): void {
    this.isSettingsModalOpen.set(false);
    this.isStatsModalOpen.set(false);
    this.isHowToPlayModalOpen.set(false);
  }

  private loadInitialWordLength(): WordLength {
    const stored = this.readStorage(STORAGE_KEYS.wordLength);
    if (stored) {
      const parsed = parseInt(stored, 10);
      if (this.isValidWordLength(parsed)) {
        return parsed;
      }
    }
    return DEFAULT_WORD_LENGTH;
  }

  private loadBoolean(key: string, fallback: boolean): boolean {
    const stored = this.readStorage(key);
    if (stored === 'true') return true;
    if (stored === 'false') return false;
    return fallback;
  }

  private loadTheme(): ThemeMode {
    const stored = this.readStorage(STORAGE_KEYS.theme);
    return stored === 'light' ? 'light' : 'dark';
  }

  private loadGameMode(): GameMode {
    const stored = this.readStorage(STORAGE_KEYS.gameMode);
    return stored === 'practice' ? 'practice' : 'daily';
  }

  private readStorage(key: string): string | null {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  private saveStorage(key: string, value: string): void {
    try {
      localStorage.setItem(key, value);
    } catch {
      // Handle environments where localStorage is restricted
    }
  }

  private isValidWordLength(length: number): length is WordLength {
    return (AVAILABLE_WORD_LENGTHS as readonly number[]).includes(length);
  }
}
