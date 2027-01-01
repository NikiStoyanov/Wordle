import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { AuthService } from '../../../../core/services/auth.service';
import { GameService } from '../../../../core/services/game.service';
import { GuestProgressService } from '../../../../core/services/guest-progress.service';
import { SettingsService, WordLength } from '../../../../core/services/settings.service';
import { I18nService } from '../../../../core/services/i18n.service';
import { UserStatsDto } from '../../../../core/models/game';

@Component({
  selector: 'app-stats-modal',
  standalone: true,
  templateUrl: './stats-modal.html',
  styleUrl: './stats-modal.css',
})
export class StatsModal implements OnInit, OnDestroy {
  private readonly authService = inject(AuthService);
  private readonly gameService = inject(GameService);
  private readonly guestProgress = inject(GuestProgressService);
  readonly settingsService = inject(SettingsService);
  readonly i18n = inject(I18nService);
  readonly t = this.i18n.translations;

  readonly availableLengths = this.settingsService.availableLengths;
  readonly selectedLength = signal<WordLength>(this.settingsService.wordLength());
  readonly allStats = signal<UserStatsDto[]>([]);
  readonly isLoading = signal<boolean>(false);
  readonly countdown = signal<string>('');
  readonly copiedToast = signal<boolean>(false);

  private countdownInterval: ReturnType<typeof setInterval> | undefined;
  private copiedTimeout: ReturnType<typeof setTimeout> | undefined;

  readonly activeStats = computed<UserStatsDto>(() => {
    const len = this.selectedLength();
    return (
      this.allStats().find((s) => s.wordLength === len) ?? {
        wordLength: len,
        currentStreak: 0,
        maxStreak: 0,
        totalGamesPlayed: 0,
        totalGamesWon: 0,
        winPercentage: 0,
        guessDistribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 },
      }
    );
  });

  readonly maxDistributionValue = computed(() => {
    const dist = this.activeStats().guessDistribution;
    const values = [1, 2, 3, 4, 5, 6].map((n) => dist[n] ?? 0);
    return Math.max(1, ...values);
  });

  readonly distributionRows = computed(() => {
    const dist = this.activeStats().guessDistribution;
    const maxVal = this.maxDistributionValue();
    const share = this.gameService.latestDailyShare();
    const highlightAttempt =
      share && share.isWon && share.wordLength === this.selectedLength()
        ? share.attemptsUsed
        : null;

    return [1, 2, 3, 4, 5, 6].map((attempt) => {
      const count = dist[attempt] ?? 0;
      const widthPercent = count > 0 ? Math.max(10, Math.round((count / maxVal) * 100)) : 7;
      return {
        attempt,
        count,
        widthPercent,
        isHighlighted: highlightAttempt === attempt,
      };
    });
  });

  readonly canShare = computed(() => {
    const share = this.gameService.latestDailyShare();
    return !!share && share.wordLength === this.selectedLength();
  });

  ngOnInit(): void {
    this.loadStats();
    this.updateCountdown();
    this.countdownInterval = setInterval(() => this.updateCountdown(), 1000);
  }

  ngOnDestroy(): void {
    if (this.countdownInterval) {
      clearInterval(this.countdownInterval);
    }
    if (this.copiedTimeout) {
      clearTimeout(this.copiedTimeout);
    }
  }

  selectLength(len: WordLength): void {
    this.selectedLength.set(len);
  }

  close(): void {
    this.settingsService.closeStats();
  }

  async shareResult(): Promise<void> {
    const share = this.gameService.latestDailyShare();
    if (!share) return;

    const highContrast = this.settingsService.highContrast();
    const correctEmoji = highContrast ? '🟧' : '🟩';
    const presentEmoji = highContrast ? '🟦' : '🟨';
    const absentEmoji = '⬛';

    const scoreText = share.isWon ? `${share.attemptsUsed}/6` : 'X/6';
    const hardMarker = share.hardMode ? '*' : '';
    const dateLabel = share.date.slice(0, 10);

    const grid = share.rows
      .map((row) =>
        row
          .map((state) => {
            if (state === 'correct') return correctEmoji;
            if (state === 'present') return presentEmoji;
            return absentEmoji;
          })
          .join('')
      )
      .join('\n');

    const langTag = this.i18n.language().toUpperCase();
    const text = `Wordle ${langTag} (${share.wordLength}${this.t().app.letterShort}) ${dateLabel} ${scoreText}${hardMarker}\n\n${grid}`;

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        this.fallbackCopy(text);
      }
      this.copiedToast.set(true);
      if (this.copiedTimeout) clearTimeout(this.copiedTimeout);
      this.copiedTimeout = setTimeout(() => this.copiedToast.set(false), 2000);
    } catch {
      this.fallbackCopy(text);
    }
  }

  private fallbackCopy(text: string): void {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    try {
      document.execCommand('copy');
      this.copiedToast.set(true);
    } finally {
      document.body.removeChild(textarea);
    }
  }

  private loadStats(): void {
    const lang = this.i18n.gameLanguage();
    if (this.authService.isAuthenticated()) {
      this.isLoading.set(true);
      this.gameService.getAllStats(lang).subscribe({
        next: (stats) => {
          this.isLoading.set(false);
          this.allStats.set(stats);
        },
        error: () => {
          this.isLoading.set(false);
        },
      });
    } else {
      this.allStats.set(this.guestProgress.getAllGuestStats(undefined, lang));
    }
  }

  private updateCountdown(): void {
    const nextIso = this.gameService.nextChallengeUtc();
    const targetMs = nextIso
      ? Date.parse(nextIso)
      : Date.UTC(
          new Date().getUTCFullYear(),
          new Date().getUTCMonth(),
          new Date().getUTCDate() + 1
        );

    const diffMs = Math.max(0, targetMs - Date.now());
    const totalSeconds = Math.floor(diffMs / 1000);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    this.countdown.set(
      `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
    );
  }
}
