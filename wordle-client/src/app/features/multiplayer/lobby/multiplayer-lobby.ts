import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { I18nService } from '../../../core/services/i18n.service';
import { MultiplayerService } from '../../../core/services/multiplayer.service';
import {
  AVAILABLE_WORD_LENGTHS,
  SettingsService,
  WordLength,
} from '../../../core/services/settings.service';
import { LeaderboardEntryDto, MatchHistoryItemDto } from '../../../core/models/multiplayer';

export type LobbyBoardTab = 'history' | 'leaderboard';

@Component({
  selector: 'app-multiplayer-lobby',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './multiplayer-lobby.html',
  styleUrl: './multiplayer-lobby.css',
})
export class MultiplayerLobby implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly multiplayerService = inject(MultiplayerService);
  private readonly settingsService = inject(SettingsService);
  private readonly router = inject(Router);
  readonly i18n = inject(I18nService);
  readonly t = this.i18n.translations;

  readonly availableLengths = AVAILABLE_WORD_LENGTHS;
  readonly selectedLength = signal<WordLength>(this.settingsService.wordLength());
  readonly hardMode = signal<boolean>(this.settingsService.hardMode());
  readonly isCreating = signal(false);
  readonly isJoining = signal(false);
  readonly errorMessage = signal<string | null>(null);

  readonly activeBoardTab = signal<LobbyBoardTab>('history');
  readonly history = signal<MatchHistoryItemDto[]>([]);
  readonly historyLoading = signal(false);
  readonly leaderboard = signal<LeaderboardEntryDto[]>([]);
  readonly leaderboardLoading = signal(false);

  readonly joinForm = this.fb.nonNullable.group({
    roomCode: ['', [Validators.required, Validators.minLength(6), Validators.maxLength(12)]],
  });

  ngOnInit(): void {
    this.loadHistory();
    this.loadLeaderboard();
  }

  selectLength(length: WordLength): void {
    this.selectedLength.set(length);
  }

  toggleHardMode(): void {
    this.hardMode.update((v) => !v);
  }

  selectBoardTab(tab: LobbyBoardTab): void {
    this.activeBoardTab.set(tab);
  }

  formatResult(result: MatchHistoryItemDto['result']): string {
    switch (result) {
      case 'Won':
        return this.t().multiplayer.resultWon;
      case 'Lost':
        return this.t().multiplayer.resultLost;
      case 'Draw':
        return this.t().multiplayer.resultDraw;
      case 'Cancelled':
        return this.t().multiplayer.resultCancelled;
    }
  }

  onCreateRoom(): void {
    if (this.isCreating()) return;

    this.isCreating.set(true);
    this.errorMessage.set(null);

    this.multiplayerService
      .createRoom({
        length: this.selectedLength(),
        language: this.i18n.gameLanguage(),
        hardMode: this.hardMode(),
      })
      .subscribe({
        next: (match) => {
          this.isCreating.set(false);
          this.router.navigate(['/multiplayer', match.roomCode]);
        },
        error: (err) => {
          this.isCreating.set(false);
          this.errorMessage.set(
            this.i18n.translateError(err, this.t().multiplayer.failedCreateRoom)
          );
        },
      });
  }

  onJoinRoom(): void {
    if (this.joinForm.invalid || this.isJoining()) {
      this.joinForm.markAllAsTouched();
      return;
    }

    this.isJoining.set(true);
    this.errorMessage.set(null);
    const code = this.joinForm.getRawValue().roomCode.trim().toUpperCase();

    this.multiplayerService.joinRoom(code).subscribe({
      next: (match) => {
        this.isJoining.set(false);
        this.router.navigate(['/multiplayer', match.roomCode]);
      },
      error: (err) => {
        this.isJoining.set(false);
        this.errorMessage.set(this.i18n.translateError(err, this.t().multiplayer.failedJoinRoom));
      },
    });
  }

  private loadHistory(): void {
    this.historyLoading.set(true);
    this.multiplayerService.getHistory(15).subscribe({
      next: (items) => {
        this.history.set(items);
        this.historyLoading.set(false);
      },
      error: () => {
        this.historyLoading.set(false);
      },
    });
  }

  private loadLeaderboard(): void {
    this.leaderboardLoading.set(true);
    this.multiplayerService.getLeaderboard(15).subscribe({
      next: (entries) => {
        this.leaderboard.set(entries);
        this.leaderboardLoading.set(false);
      },
      error: () => {
        this.leaderboardLoading.set(false);
      },
    });
  }
}
