import { Injectable } from '@angular/core';
import { AVAILABLE_WORD_LENGTHS } from './settings.service';
import { PreviousGuessDto, UserStatsDto } from '../models/game';

export interface GuestDailyProgress {
  date: string;
  wordLength: number;
  guesses: PreviousGuessDto[];
  isSolved: boolean;
  isGameOver: boolean;
  correctWord?: string | null;
}

interface StoredGuestStats {
  wordLength: number;
  currentStreak: number;
  maxStreak: number;
  totalGamesPlayed: number;
  totalGamesWon: number;
  lastWonDate: string | null;
  lastCompletedDate: string | null;
  guessDistribution: Record<number, number>;
}

const DAILY_PREFIX = 'wordle_guest_daily_';
const STATS_PREFIX = 'wordle_guest_stats_';
const PRACTICE_PREFIX = 'wordle_practice_session_';

@Injectable({
  providedIn: 'root',
})
export class GuestProgressService {
  getDailyProgress(dateIso: string, length: number, language: string = 'en'): GuestDailyProgress | null {
    const dateKey = this.toDateKey(dateIso);
    const raw = this.readStorage(this.dailyKey(dateKey, length, language));
    if (!raw) return null;
    try {
      return JSON.parse(raw) as GuestDailyProgress;
    } catch {
      return null;
    }
  }

  saveDailyProgress(
    dateIso: string,
    length: number,
    progress: GuestDailyProgress,
    language: string = 'en'
  ): void {
    const dateKey = this.toDateKey(dateIso);
    this.writeStorage(this.dailyKey(dateKey, length, language), JSON.stringify(progress));
  }

  clearDailyProgress(dateIso: string, length: number, language: string = 'en'): void {
    const dateKey = this.toDateKey(dateIso);
    try {
      localStorage.removeItem(this.dailyKey(dateKey, length, language));
    } catch {
      // ignore
    }
  }

  recordGuestDailyCompletion(
    dateIso: string,
    length: number,
    isWon: boolean,
    attemptsUsed: number,
    language: string = 'en'
  ): UserStatsDto {
    const dateKey = this.toDateKey(dateIso);
    const stored = this.loadStoredStats(length, language);

    if (stored.lastCompletedDate === dateKey) {
      return this.toStatsDto(stored, dateKey, language);
    }

    const yesterdayKey = this.getYesterdayKey(dateKey);
    stored.totalGamesPlayed += 1;
    stored.lastCompletedDate = dateKey;

    if (isWon) {
      stored.totalGamesWon += 1;
      stored.currentStreak = stored.lastWonDate === yesterdayKey ? stored.currentStreak + 1 : 1;
      stored.lastWonDate = dateKey;
      if (stored.currentStreak > stored.maxStreak) {
        stored.maxStreak = stored.currentStreak;
      }
      stored.guessDistribution[attemptsUsed] = (stored.guessDistribution[attemptsUsed] ?? 0) + 1;
    } else {
      stored.currentStreak = 0;
    }

    this.writeStorage(this.statsKey(length, language), JSON.stringify(stored));
    return this.toStatsDto(stored, dateKey, language);
  }

  getGuestStats(length: number, todayIso?: string, language: string = 'en'): UserStatsDto {
    const todayKey = todayIso ? this.toDateKey(todayIso) : this.toDateKey(new Date().toISOString());
    const stored = this.loadStoredStats(length, language);
    return this.toStatsDto(stored, todayKey, language);
  }

  getAllGuestStats(todayIso?: string, language: string = 'en'): UserStatsDto[] {
    return AVAILABLE_WORD_LENGTHS.map((len) => this.getGuestStats(len, todayIso, language));
  }

  getPracticeSessionId(length: number, language: string = 'en'): string | null {
    return this.readSessionStorage(this.practiceKey(length, language));
  }

  setPracticeSessionId(length: number, sessionId: string | null, language: string = 'en'): void {
    const key = this.practiceKey(length, language);
    if (!sessionId) {
      try {
        sessionStorage.removeItem(key);
      } catch {
        // ignore
      }
      return;
    }
    try {
      sessionStorage.setItem(key, sessionId);
    } catch {
      // ignore
    }
  }

  private langSuffix(language: string): string {
    const clean = (language || 'en').trim().toLowerCase();
    return clean === 'en' ? '' : `_${clean}`;
  }

  private dailyKey(dateKey: string, length: number, language: string): string {
    return `${DAILY_PREFIX}${dateKey}_${length}${this.langSuffix(language)}`;
  }

  private statsKey(length: number, language: string): string {
    return `${STATS_PREFIX}${length}${this.langSuffix(language)}`;
  }

  private practiceKey(length: number, language: string): string {
    return `${PRACTICE_PREFIX}${length}${this.langSuffix(language)}`;
  }

  private loadStoredStats(length: number, language: string): StoredGuestStats {
    const raw = this.readStorage(this.statsKey(length, language));
    if (raw) {
      try {
        return JSON.parse(raw) as StoredGuestStats;
      } catch {
        // fallback below
      }
    }

    return {
      wordLength: length,
      currentStreak: 0,
      maxStreak: 0,
      totalGamesPlayed: 0,
      totalGamesWon: 0,
      lastWonDate: null,
      lastCompletedDate: null,
      guessDistribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 },
    };
  }

  private toStatsDto(stored: StoredGuestStats, todayKey: string, language: string): UserStatsDto {
    const yesterdayKey = this.getYesterdayKey(todayKey);
    const effectiveStreak =
      stored.lastWonDate === todayKey || stored.lastWonDate === yesterdayKey
        ? stored.currentStreak
        : 0;

    const winPercentage =
      stored.totalGamesPlayed > 0
        ? Math.round((stored.totalGamesWon / stored.totalGamesPlayed) * 1000) / 10
        : 0;

    return {
      wordLength: stored.wordLength,
      language: (language || 'en').trim().toLowerCase(),
      currentStreak: effectiveStreak,
      maxStreak: stored.maxStreak,
      totalGamesPlayed: stored.totalGamesPlayed,
      totalGamesWon: stored.totalGamesWon,
      winPercentage,
      guessDistribution: {
        1: stored.guessDistribution[1] ?? 0,
        2: stored.guessDistribution[2] ?? 0,
        3: stored.guessDistribution[3] ?? 0,
        4: stored.guessDistribution[4] ?? 0,
        5: stored.guessDistribution[5] ?? 0,
        6: stored.guessDistribution[6] ?? 0,
      },
    };
  }

  private toDateKey(dateIso: string): string {
    return dateIso.slice(0, 10);
  }

  private getYesterdayKey(dateKey: string): string {
    const parts = dateKey.split('-').map(Number);
    const d = new Date(Date.UTC(parts[0], (parts[1] ?? 1) - 1, parts[2] ?? 1));
    d.setUTCDate(d.getUTCDate() - 1);
    return d.toISOString().slice(0, 10);
  }

  private readStorage(key: string): string | null {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  private writeStorage(key: string, value: string): void {
    try {
      localStorage.setItem(key, value);
    } catch {
      // ignore
    }
  }

  private readSessionStorage(key: string): string | null {
    try {
      return sessionStorage.getItem(key);
    } catch {
      return null;
    }
  }
}
