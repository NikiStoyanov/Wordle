import { Component, HostListener, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { getKeyboardLayout } from '../../../core/i18n/keyboard-layouts';
import { AuthService } from '../../../core/services/auth.service';
import { I18nService } from '../../../core/services/i18n.service';
import { MultiplayerService } from '../../../core/services/multiplayer.service';
import { LetterState, Row, mapServerStateToLetterState } from '../../../core/models/game';
import { MatchStateDto, MatchStatus } from '../../../core/models/multiplayer';

@Component({
  selector: 'app-multiplayer-room',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './multiplayer-room.html',
  styleUrl: './multiplayer-room.css',
})
export class MultiplayerRoom implements OnInit, OnDestroy {
  private readonly MAX_ROWS = 6;

  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);
  private readonly multiplayerService = inject(MultiplayerService);
  readonly i18n = inject(I18nService);
  readonly t = this.i18n.translations;

  readonly matchState = signal<MatchStateDto | null>(null);
  readonly keyboardLayout = computed(() =>
    getKeyboardLayout(this.matchState()?.language || this.i18n.gameLanguage())
  );
  readonly isLoading = signal(true);
  readonly isSubmitting = signal(false);
  readonly toastMessage = signal<string | null>(null);
  readonly isShakingRow = signal<number | null>(null);
  readonly copiedCode = signal(false);

  boardState: Row[] = [];
  opponentBoard: LetterState[][] = [];
  currentRowIndex = 0;
  currentTileIndex = 0;
  readonly keyboardStates = new Map<string, LetterState>();

  private subs = new Subscription();
  private toastTimeout: ReturnType<typeof setTimeout> | undefined;
  private activeRoomCode = '';

  readonly opponentUsername = computed(() => {
    const m = this.matchState();
    if (!m) return this.t().multiplayer.opponentDefault;
    return m.isCurrentUserHost
      ? m.guestUsername || this.t().admin.statusWaiting
      : m.hostUsername;
  });

  readonly resultHeadline = computed(() => {
    const m = this.matchState();
    const myId = this.authService.currentUser()?.id;
    if (!m || m.status !== 'Finished') return '';
    if (m.isDraw) return this.t().multiplayer.drawResult;
    return m.winnerId === myId
      ? this.t().multiplayer.youWon
      : this.i18n.format(this.t().multiplayer.opponentWon, {
          username: this.opponentUsername(),
        });
  });

  ngOnInit(): void {
    this.subs.add(
      this.route.paramMap.subscribe((params) => {
        const code = (params.get('roomCode') || '').trim().toUpperCase();
        if (!code) {
          this.router.navigate(['/multiplayer']);
          return;
        }
        this.initializeRoom(code);
      })
    );

    this.subs.add(
      this.multiplayerService.playerJoined$.subscribe((evt) => {
        const current = this.matchState();
        if (current && evt.roomCode === current.roomCode) {
          this.matchState.set({
            ...current,
            guestId: evt.guestId,
            guestUsername: evt.guestUsername,
            status: 'InProgress',
            startedAtUtc: evt.startedAtUtc,
          });
          this.showToast(
            this.i18n.format(this.t().multiplayer.opponentJoinedToast, {
              username: evt.guestUsername,
            })
          );
        }
      })
    );

    this.subs.add(
      this.multiplayerService.opponentProgress$.subscribe((evt) => {
        const myId = this.authService.currentUser()?.id;
        if (evt.playerId === myId) return;
        const rowIndex = evt.attemptsUsed - 1;
        if (rowIndex >= 0 && rowIndex < this.MAX_ROWS && this.opponentBoard[rowIndex]) {
          this.opponentBoard[rowIndex] = evt.rowStates.map((s) => mapServerStateToLetterState(s));
        }
      })
    );

    this.subs.add(
      this.multiplayerService.matchFinished$.subscribe((evt) => {
        const current = this.matchState();
        if (current && evt.roomCode === current.roomCode) {
          this.matchState.set({
            ...current,
            status: evt.status as MatchStatus,
            winnerId: evt.winnerId,
            isDraw: evt.isDraw,
            correctWord: evt.correctWord ?? current.correctWord,
          });
        }
      })
    );

    this.subs.add(
      this.multiplayerService.rematchCreated$.subscribe((evt) => {
        if (evt.rematchRoomCode) {
          this.multiplayerService.joinRoom(evt.rematchRoomCode).subscribe({
            next: () => this.router.navigate(['/multiplayer', evt.rematchRoomCode]),
            error: () => this.router.navigate(['/multiplayer', evt.rematchRoomCode]),
          });
        }
      })
    );

    this.subs.add(
      this.multiplayerService.reconnected$.subscribe((reconnectedCode) => {
        if (reconnectedCode && reconnectedCode === this.activeRoomCode) {
          this.multiplayerService.getMatchState(reconnectedCode).subscribe({
            next: (freshState) => {
              this.onMatchLoaded(freshState, false);
              this.showToast(this.t().multiplayer.reconnectedToast);
            },
          });
        }
      })
    );
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
    if (this.toastTimeout) clearTimeout(this.toastTimeout);
    void this.multiplayerService.leaveGroupAndDisconnect(this.activeRoomCode);
  }

  @HostListener('window:keydown', ['$event'])
  handleKeyboardEvent(event: KeyboardEvent): void {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const key = event.key;
    if (key === 'Enter') {
      event.preventDefault();
      this.onKeyPress('ENTER');
    } else if (key === 'Backspace' || key === 'Delete') {
      event.preventDefault();
      this.onKeyPress('DEL');
    } else if (this.keyboardLayout().letterPattern.test(key)) {
      event.preventDefault();
      this.onKeyPress(key.toUpperCase());
    }
  }

  onKeyPress(key: string): void {
    const state = this.matchState();
    if (!state || state.status !== 'InProgress' || state.myFinished || this.isSubmitting()) {
      return;
    }

    if (key === 'ENTER') {
      this.submitGuess();
    } else if (key === 'DEL') {
      if (this.currentTileIndex > 0) {
        this.currentTileIndex--;
        this.boardState[this.currentRowIndex].tiles[this.currentTileIndex].letter = '';
      }
    } else if (this.keyboardLayout().letterPattern.test(key)) {
      if (this.currentTileIndex < state.wordLength && this.currentRowIndex < this.MAX_ROWS) {
        this.boardState[this.currentRowIndex].tiles[this.currentTileIndex].letter =
          key.toUpperCase();
        this.currentTileIndex++;
      }
    }
  }

  getKeyState(key: string): string {
    return this.keyboardStates.get(key) || '';
  }

  async copyInviteLink(): Promise<void> {
    const code = this.matchState()?.roomCode;
    if (!code) return;
    try {
      await navigator.clipboard?.writeText(window.location.href);
      this.copiedCode.set(true);
      setTimeout(() => this.copiedCode.set(false), 2000);
    } catch {
      this.showToast(this.i18n.format(this.t().multiplayer.roomCodeCopiedToast, { code }));
    }
  }

  onForfeit(): void {
    if (!this.activeRoomCode) return;
    this.multiplayerService.forfeitMatch(this.activeRoomCode).subscribe({
      next: (state) => {
        this.matchState.set(state);
        if (state.status === 'Cancelled') {
          this.router.navigate(['/multiplayer']);
        }
      },
      error: (err) =>
        this.showToast(this.i18n.translateError(err, this.t().multiplayer.failedForfeit)),
    });
  }

  onRematch(): void {
    if (!this.activeRoomCode) return;
    this.multiplayerService.createOrJoinRematch(this.activeRoomCode).subscribe({
      next: (rematch) => {
        this.router.navigate(['/multiplayer', rematch.roomCode]);
      },
      error: (err) =>
        this.showToast(this.i18n.translateError(err, this.t().multiplayer.failedRematch)),
    });
  }

  private initializeRoom(roomCode: string): void {
    this.activeRoomCode = roomCode;
    this.isLoading.set(true);
    this.keyboardStates.clear();
    this.currentRowIndex = 0;
    this.currentTileIndex = 0;

    this.multiplayerService.getMatchState(roomCode).subscribe({
      next: (state) => this.onMatchLoaded(state),
      error: () => {
        this.multiplayerService.joinRoom(roomCode).subscribe({
          next: (joinedState) => this.onMatchLoaded(joinedState),
          error: (err) => {
            this.isLoading.set(false);
            this.showToast(this.i18n.translateError(err, this.t().multiplayer.failedLoadRoom));
          },
        });
      },
    });
  }

  private onMatchLoaded(state: MatchStateDto, connectSignalR = true): void {
    this.isLoading.set(false);
    this.matchState.set(state);
    this.keyboardStates.clear();
    this.initBoards(state.wordLength);

    state.myGuesses.forEach((g, rIdx) => {
      if (rIdx < this.MAX_ROWS) {
        g.evaluations.forEach((ev, tIdx) => {
          const st = mapServerStateToLetterState(ev.state);
          this.boardState[rIdx].tiles[tIdx] = { letter: ev.letter.toUpperCase(), state: st };
          this.updateKeyboardState(ev.letter, st);
        });
      }
    });
    this.currentRowIndex = state.myGuesses.length;
    this.currentTileIndex = 0;

    state.opponentProgress.forEach((row, rIdx) => {
      if (rIdx < this.MAX_ROWS) {
        this.opponentBoard[rIdx] = row.map((s) => mapServerStateToLetterState(s));
      }
    });

    if (connectSignalR) {
      void this.multiplayerService.connectAndJoinGroup(state.roomCode);
    }
  }

  private submitGuess(): void {
    const state = this.matchState();
    if (!state) return;

    if (this.currentTileIndex !== state.wordLength) {
      this.triggerShake(this.currentRowIndex);
      this.showToast(this.t().board.notEnoughLetters);
      return;
    }

    const word = this.boardState[this.currentRowIndex].tiles.map((t) => t.letter).join('');
    this.isSubmitting.set(true);

    this.multiplayerService.submitGuess(state.roomCode, word).subscribe({
      next: (res) => {
        this.isSubmitting.set(false);
        res.evaluations.forEach((ev, idx) => {
          const st = mapServerStateToLetterState(ev.state);
          this.boardState[this.currentRowIndex].tiles[idx].state = st;
          this.updateKeyboardState(ev.letter, st);
        });
        this.currentRowIndex++;
        this.currentTileIndex = 0;

        this.matchState.update((prev) =>
          prev
            ? {
                ...prev,
                status: res.status,
                winnerId: res.winnerId,
                isDraw: res.isDraw,
                mySolved: res.isWon,
                myFinished: res.playerFinished,
                correctWord: res.correctWord ?? prev.correctWord,
              }
            : null
        );
      },
      error: (err) => {
        this.isSubmitting.set(false);
        this.triggerShake(this.currentRowIndex);
        this.showToast(this.i18n.translateError(err, this.t().board.notInWordList));
      },
    });
  }

  private initBoards(length: number): void {
    this.boardState = Array.from({ length: this.MAX_ROWS }, () => ({
      tiles: Array.from({ length }, () => ({ letter: '', state: 'empty' as LetterState })),
    }));
    this.opponentBoard = Array.from({ length: this.MAX_ROWS }, () =>
      Array.from({ length }, () => 'empty' as LetterState)
    );
  }

  private updateKeyboardState(letter: string, newState: LetterState): void {
    const key = letter.toUpperCase();
    const cur = this.keyboardStates.get(key);
    if (cur === 'correct') return;
    if (cur === 'present' && newState === 'absent') return;
    this.keyboardStates.set(key, newState);
  }

  private triggerShake(row: number): void {
    this.isShakingRow.set(row);
    setTimeout(() => {
      if (this.isShakingRow() === row) this.isShakingRow.set(null);
    }, 550);
  }

  private showToast(msg: string, ms = 2500): void {
    if (this.toastTimeout) clearTimeout(this.toastTimeout);
    this.toastMessage.set(msg);
    this.toastTimeout = setTimeout(() => this.toastMessage.set(null), ms);
  }
}
