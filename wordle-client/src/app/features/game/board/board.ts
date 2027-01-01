import {
  Component,
  HostListener,
  OnDestroy,
  OnInit,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { concatMap, from, toArray } from 'rxjs';
import {
  LetterEvaluation,
  LetterState,
  PreviousGuessDto,
  Row,
  mapServerStateToLetterState,
} from '../../../core/models/game';
import { GameService } from '../../../core/services/game.service';
import { AuthService } from '../../../core/services/auth.service';
import { GameMode, SettingsService, WordLength } from '../../../core/services/settings.service';
import { GuestProgressService } from '../../../core/services/guest-progress.service';
import { I18nService } from '../../../core/services/i18n.service';

@Component({
  selector: 'app-board',
  standalone: true,
  imports: [RouterLink],
  styleUrl: './board.css',
  templateUrl: './board.html',
})
export class Board implements OnInit, OnDestroy {
  private readonly MAX_ROWS = 6;

  private readonly gameService = inject(GameService);
  readonly authService = inject(AuthService);
  readonly settingsService = inject(SettingsService);
  private readonly guestProgress = inject(GuestProgressService);
  readonly i18n = inject(I18nService);
  readonly t = this.i18n.translations;

  readonly wordLength = computed(() => this.settingsService.wordLength());
  readonly gameMode = computed(() => this.settingsService.gameMode());
  readonly hardMode = computed(() => this.settingsService.hardMode());
  readonly language = computed(() => this.i18n.gameLanguage());
  readonly keyboardLayout = computed(() => this.i18n.keyboardLayout());
  readonly availableLengths = this.settingsService.availableLengths;

  boardState: Row[] = [];
  currentRowIndex = 0;
  currentTileIndex = 0;

  readonly isLoading = signal(false);
  readonly isGameOver = signal(false);
  readonly isWon = signal(false);
  readonly toastMessage = signal<string | null>(null);
  readonly isShakingRow = signal<number | null>(null);
  readonly revealingRow = signal<number | null>(null);
  readonly winningRow = signal<number | null>(null);
  readonly practiceSessionId = signal<string | null>(null);
  readonly revealedAnswer = signal<string | null>(null);

  readonly keyboardStates = new Map<string, LetterState>();

  private currentDailyDateIso: string = new Date().toISOString().slice(0, 10);
  private toastTimeout: ReturnType<typeof setTimeout> | undefined;
  private shakeTimeout: ReturnType<typeof setTimeout> | undefined;
  private revealTimeout: ReturnType<typeof setTimeout> | undefined;
  private statsOpenTimeout: ReturnType<typeof setTimeout> | undefined;
  private activeLoadVersion = 0;
  private previousAuthState: boolean;
  private previousGameMode: GameMode;
  private previousLanguage: string;

  constructor() {
    this.previousAuthState = this.authService.isAuthenticated();
    this.previousGameMode = this.gameMode();
    this.previousLanguage = this.language();
    this.initializeBoard(this.wordLength());

    effect(() => {
      const len = this.wordLength();
      const mode = this.gameMode();
      const isAuth = this.authService.isAuthenticated();
      const lang = this.language();

      const lengthChanged = this.boardState.length > 0 && this.boardState[0].tiles.length !== len;
      const modeChanged = mode !== this.previousGameMode;
      const authChanged = isAuth !== this.previousAuthState;
      const langChanged = lang !== this.previousLanguage;

      this.previousGameMode = mode;
      this.previousAuthState = isAuth;
      this.previousLanguage = lang;

      if (lengthChanged || modeChanged || authChanged || langChanged) {
        this.handleBoardReset(len, mode, isAuth);
      }
    });
  }

  ngOnInit(): void {
    this.loadActiveGame(this.wordLength(), this.gameMode(), this.authService.isAuthenticated());
  }

  ngOnDestroy(): void {
    this.clearTimers();
    this.gameService.activeGameInProgress.set(false);
  }

  setWordLength(length: WordLength): void {
    if (this.wordLength() === length) {
      return;
    }
    this.settingsService.setWordLength(length);
    this.handleBoardReset(length, this.gameMode(), this.authService.isAuthenticated());
  }

  setGameMode(mode: GameMode): void {
    if (this.gameMode() === mode) {
      return;
    }
    this.settingsService.setGameMode(mode);
    this.previousGameMode = mode;
    this.handleBoardReset(this.wordLength(), mode, this.authService.isAuthenticated());
  }

  startNewPracticeGame(): void {
    if (this.isLoading()) return;
    const len = this.wordLength();
    this.guestProgress.setPracticeSessionId(len, null, this.language());
    this.resetBoardUi(len);
    this.beginNewPracticeSession(len, ++this.activeLoadVersion);
  }

  @HostListener('window:keydown', ['$event'])
  handleKeyboardEvent(event: KeyboardEvent): void {
    if (event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }

    if (
      this.settingsService.isSettingsModalOpen() ||
      this.settingsService.isStatsModalOpen() ||
      this.settingsService.isHowToPlayModalOpen()
    ) {
      if (event.key === 'Escape') {
        this.settingsService.closeAllModals();
      }
      return;
    }

    const target = event.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.isContentEditable)
    ) {
      return;
    }

    const key = event.key;

    if (key === 'Enter') {
      event.preventDefault();
      if (this.isGameOver() && this.gameMode() === 'daily') {
        this.settingsService.openStats();
        return;
      }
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
    if (this.isGameOver() || this.isLoading()) {
      return;
    }

    if (key === 'ENTER') {
      this.submitGuess();
    } else if (key === 'DEL') {
      this.deleteLetter();
    } else if (this.keyboardLayout().letterPattern.test(key)) {
      this.addLetter(key.toUpperCase());
    }
  }

  getKeyState(key: string): string {
    return this.keyboardStates.get(key) || '';
  }

  private handleBoardReset(length: number, mode: GameMode, isAuthenticated: boolean): void {
    this.resetBoardUi(length);
    this.loadActiveGame(length, mode, isAuthenticated);
  }

  private resetBoardUi(length: number): void {
    this.activeLoadVersion++;
    this.clearTimers();
    this.keyboardStates.clear();
    this.currentRowIndex = 0;
    this.currentTileIndex = 0;
    this.isLoading.set(false);
    this.isGameOver.set(false);
    this.isWon.set(false);
    this.toastMessage.set(null);
    this.isShakingRow.set(null);
    this.revealingRow.set(null);
    this.winningRow.set(null);
    this.practiceSessionId.set(null);
    this.revealedAnswer.set(null);
    this.gameService.activeGameInProgress.set(false);
    this.initializeBoard(length);
  }

  private initializeBoard(length: number): void {
    this.boardState = Array.from({ length: this.MAX_ROWS }, () => ({
      tiles: Array.from({ length }, () => ({
        letter: '',
        state: 'empty',
      })),
    }));
  }

  private addLetter(letter: string): void {
    const maxLen = this.wordLength();
    if (
      this.currentTileIndex < maxLen &&
      this.currentRowIndex < this.MAX_ROWS
    ) {
      const tile = this.boardState[this.currentRowIndex].tiles[this.currentTileIndex];
      tile.letter = letter;
      this.currentTileIndex++;
    }
  }

  private deleteLetter(): void {
    if (this.currentTileIndex > 0) {
      this.currentTileIndex--;
      const tile = this.boardState[this.currentRowIndex].tiles[this.currentTileIndex];
      tile.letter = '';
    }
  }

  private submitGuess(): void {
    if (this.currentRowIndex >= this.MAX_ROWS) {
      return;
    }

    const targetLength = this.wordLength();

    if (this.currentTileIndex !== targetLength) {
      this.triggerRowShake(this.currentRowIndex);
      this.showToast(this.t().board.notEnoughLetters);
      return;
    }

    const currentWord = this.boardState[this.currentRowIndex].tiles
      .map((t) => t.letter)
      .join('');

    if (this.gameMode() === 'practice') {
      this.submitPracticeGuess(currentWord, targetLength);
      return;
    }

    if (this.authService.isAuthenticated()) {
      this.submitAuthenticatedDailyGuess(currentWord, targetLength);
    } else {
      this.submitGuestDailyGuess(currentWord, targetLength);
    }
  }

  private submitAuthenticatedDailyGuess(word: string, targetLength: number): void {
    this.isLoading.set(true);
    this.gameService.submitGuess(word, targetLength, this.language(), this.hardMode()).subscribe({
      next: (result) => {
        this.handleGuessEvaluated(
          targetLength,
          result.evaluations,
          result.isWon,
          result.isGameOver,
          result.attemptsUsed,
          result.correctWord ?? null,
          true
        );
      },
      error: (err) => this.handleGuessError(err),
    });
  }

  private submitGuestDailyGuess(word: string, targetLength: number): void {
    const previousGuesses = this.boardState
      .slice(0, this.currentRowIndex)
      .map((row) => row.tiles.map((t) => t.letter).join(''))
      .filter((g) => g.length === targetLength);

    this.isLoading.set(true);
    this.gameService
      .submitGuestGuess({
        guess: word,
        length: targetLength,
        language: this.language(),
        hardMode: this.hardMode(),
        previousGuesses,
      })
      .subscribe({
        next: (result) => {
          this.handleGuessEvaluated(
            targetLength,
            result.evaluations,
            result.isWon,
            result.isGameOver,
            result.attemptsUsed,
            result.correctWord ?? null,
            true
          );
          this.persistGuestDailyState(targetLength, result.isWon, result.isGameOver, result.attemptsUsed, result.correctWord ?? null);
        },
        error: (err) => this.handleGuessError(err),
      });
  }

  private submitPracticeGuess(word: string, targetLength: number): void {
    const sessionId = this.practiceSessionId();
    if (!sessionId) {
      this.showToast(this.t().board.startingPractice);
      return;
    }

    this.isLoading.set(true);
    this.gameService
      .submitPracticeGuess(sessionId, { guess: word, hardMode: this.hardMode() })
      .subscribe({
        next: (result) => {
          this.handleGuessEvaluated(
            targetLength,
            result.evaluations,
            result.isWon,
            result.isGameOver,
            result.attemptsUsed,
            result.correctWord ?? null,
            false
          );
        },
        error: (err) => this.handleGuessError(err),
      });
  }

  private handleGuessEvaluated(
    targetLength: number,
    evaluations: LetterEvaluation[],
    isWon: boolean,
    isGameOver: boolean,
    attemptsUsed: number,
    correctWord: string | null,
    isDailyMode: boolean
  ): void {
    this.isLoading.set(false);
    const evaluatedRow = this.currentRowIndex;

    evaluations.forEach((evalItem, index) => {
      if (index < targetLength) {
        const state = mapServerStateToLetterState(evalItem.state);
        this.boardState[evaluatedRow].tiles[index].state = state;
        this.updateKeyboardState(evalItem.letter, state);
      }
    });

    this.triggerRowReveal(evaluatedRow, targetLength, isWon);

    if (isWon) {
      this.isWon.set(true);
      this.isGameOver.set(true);
      this.revealedAnswer.set(correctWord);
      this.showToast(this.getWinPraise(attemptsUsed), 3500);
    } else if (isGameOver) {
      this.isGameOver.set(true);
      this.revealedAnswer.set(correctWord);
      const answer = correctWord
        ? this.i18n.format(this.t().board.gameOverReveal, { word: correctWord })
        : this.t().board.gameOver;
      this.showToast(answer, 4000);
    }

    this.currentRowIndex++;
    this.currentTileIndex = 0;
    this.syncActiveGameFlag();

    if (isDailyMode && isGameOver) {
      this.updateDailyShareSummary(targetLength, isWon, attemptsUsed);
      const delayMs = targetLength * 110 + 450;
      this.statsOpenTimeout = setTimeout(() => {
        if (this.gameMode() === 'daily' && this.isGameOver()) {
          this.settingsService.openStats();
        }
      }, delayMs);
    }
  }

  private handleGuessError(err: any): void {
    this.isLoading.set(false);
    this.triggerRowShake(this.currentRowIndex);
    const errorMsg = this.i18n.translateError(err, this.i18n.translations().board.notInWordList);
    this.showToast(errorMsg);
  }

  private persistGuestDailyState(
    length: number,
    isWon: boolean,
    isGameOver: boolean,
    attemptsUsed: number,
    correctWord: string | null
  ): void {
    const guesses: PreviousGuessDto[] = this.boardState
      .slice(0, this.currentRowIndex)
      .map((row) => ({
        guess: row.tiles.map((t) => t.letter).join(''),
        evaluations: row.tiles.map((t) => ({ letter: t.letter, state: t.state })),
      }));

    const lang = this.language();
    this.guestProgress.saveDailyProgress(
      this.currentDailyDateIso,
      length,
      {
        date: this.currentDailyDateIso,
        wordLength: length,
        guesses,
        isSolved: isWon,
        isGameOver,
        correctWord,
      },
      lang
    );

    if (isGameOver) {
      this.guestProgress.recordGuestDailyCompletion(
        this.currentDailyDateIso,
        length,
        isWon,
        attemptsUsed,
        lang
      );
    }
  }

  private loadActiveGame(length: number, mode: GameMode, isAuthenticated: boolean): void {
    const requestVersion = ++this.activeLoadVersion;

    if (mode === 'practice') {
      this.loadPracticeGame(length, requestVersion);
      return;
    }

    this.loadTodayChallenge(length, isAuthenticated, requestVersion);
  }

  private loadTodayChallenge(length: number, isAuthenticated: boolean, requestVersion: number): void {
    const lang = this.language();
    this.isLoading.set(true);
    this.gameService.getTodayChallenge(length, lang).subscribe({
      next: (status) => {
        if (
          requestVersion !== this.activeLoadVersion ||
          length !== this.wordLength() ||
          lang !== this.language() ||
          this.gameMode() !== 'daily'
        ) {
          return;
        }
        this.isLoading.set(false);

        if (status.date) {
          this.currentDailyDateIso = status.date.slice(0, 10);
        }
        if (status.nextChallengeUtc) {
          this.gameService.nextChallengeUtc.set(status.nextChallengeUtc);
        }

        if (isAuthenticated) {
          const guestSaved = this.guestProgress.getDailyProgress(this.currentDailyDateIso, length, lang);
          if (
            guestSaved &&
            guestSaved.guesses.length > 0 &&
            (status.previousGuesses?.length ?? 0) === 0 &&
            !status.isGameOver
          ) {
            this.syncGuestDailyGuesses(length, lang, guestSaved.guesses, requestVersion);
            return;
          }

          this.applyLoadedBoard(
            length,
            status.previousGuesses ?? [],
            status.isGameOver,
            status.isSolved,
            status.correctWord ?? null,
            true
          );
        } else {
          const guestSaved = this.guestProgress.getDailyProgress(this.currentDailyDateIso, length, lang);
          if (guestSaved) {
            this.applyLoadedBoard(
              length,
              guestSaved.guesses,
              guestSaved.isGameOver,
              guestSaved.isSolved,
              guestSaved.correctWord ?? null,
              true
            );
          }
        }
      },
      error: () => {
        if (requestVersion === this.activeLoadVersion) {
          this.isLoading.set(false);
        }
      },
    });
  }

  private syncGuestDailyGuesses(
    length: number,
    lang: string,
    guestGuesses: PreviousGuessDto[],
    requestVersion: number
  ): void {
    const words = guestGuesses
      .map((g) => g.guess?.trim().toUpperCase())
      .filter((w): w is string => !!w && w.length === length);

    if (words.length === 0) {
      this.isLoading.set(false);
      return;
    }

    this.isLoading.set(true);
    from(words)
      .pipe(
        concatMap((word) => this.gameService.submitGuess(word, length, lang, false)),
        toArray()
      )
      .subscribe({
        next: (results) => {
          this.guestProgress.clearDailyProgress(this.currentDailyDateIso, length, lang);
          if (
            requestVersion !== this.activeLoadVersion ||
            length !== this.wordLength() ||
            lang !== this.language() ||
            this.gameMode() !== 'daily'
          ) {
            return;
          }
          this.isLoading.set(false);
          const syncedGuesses: PreviousGuessDto[] = results.map((res, idx) => ({
            guess: words[idx],
            evaluations: res.evaluations,
          }));
          const last = results[results.length - 1];
          this.applyLoadedBoard(
            length,
            syncedGuesses,
            last?.isGameOver ?? false,
            last?.isWon ?? false,
            last?.correctWord ?? null,
            true
          );
        },
        error: () => {
          if (requestVersion !== this.activeLoadVersion) {
            return;
          }
          this.gameService.getTodayChallenge(length, lang).subscribe({
            next: (freshStatus) => {
              if (requestVersion !== this.activeLoadVersion) return;
              this.isLoading.set(false);
              this.applyLoadedBoard(
                length,
                freshStatus.previousGuesses ?? [],
                freshStatus.isGameOver,
                freshStatus.isSolved,
                freshStatus.correctWord ?? null,
                true
              );
            },
            error: () => {
              if (requestVersion === this.activeLoadVersion) {
                this.isLoading.set(false);
              }
            },
          });
        },
      });
  }

  private loadPracticeGame(length: number, requestVersion: number): void {
    const lang = this.language();
    const existingSessionId = this.guestProgress.getPracticeSessionId(length, lang);
    if (!existingSessionId) {
      this.beginNewPracticeSession(length, requestVersion);
      return;
    }

    this.isLoading.set(true);
    this.gameService.getPracticeStatus(existingSessionId).subscribe({
      next: (status) => {
        if (
          requestVersion !== this.activeLoadVersion ||
          length !== this.wordLength() ||
          lang !== this.language() ||
          this.gameMode() !== 'practice'
        ) {
          return;
        }
        this.isLoading.set(false);
        this.practiceSessionId.set(status.sessionId);
        this.applyLoadedBoard(
          length,
          status.previousGuesses ?? [],
          status.isGameOver,
          status.isSolved,
          status.correctWord ?? null,
          false
        );
      },
      error: () => {
        if (requestVersion !== this.activeLoadVersion) {
          return;
        }
        this.guestProgress.setPracticeSessionId(length, null, lang);
        this.beginNewPracticeSession(length, requestVersion);
      },
    });
  }

  private beginNewPracticeSession(length: number, requestVersion: number): void {
    const lang = this.language();
    this.isLoading.set(true);
    this.gameService
      .startPractice({ length, language: lang, hardMode: this.hardMode() })
      .subscribe({
        next: (status) => {
          if (
            requestVersion !== this.activeLoadVersion ||
            length !== this.wordLength() ||
            lang !== this.language() ||
            this.gameMode() !== 'practice'
          ) {
            return;
          }
          this.isLoading.set(false);
          this.practiceSessionId.set(status.sessionId);
          this.guestProgress.setPracticeSessionId(length, status.sessionId, lang);
          this.syncActiveGameFlag();
        },
        error: () => {
          if (requestVersion === this.activeLoadVersion) {
            this.isLoading.set(false);
            this.showToast(this.t().board.unableToStartPractice);
          }
        },
      });
  }

  private applyLoadedBoard(
    length: number,
    previousGuesses: PreviousGuessDto[],
    isGameOver: boolean,
    isSolved: boolean,
    correctWord: string | null,
    isDailyMode: boolean
  ): void {
    if (previousGuesses.length > 0) {
      previousGuesses.forEach((guessDto, rowIndex) => {
        if (rowIndex < this.MAX_ROWS) {
          guessDto.evaluations.forEach((evalItem, tileIndex) => {
            if (tileIndex < length) {
              const state = mapServerStateToLetterState(evalItem.state);
              this.boardState[rowIndex].tiles[tileIndex] = {
                letter: evalItem.letter.toUpperCase(),
                state,
              };
              this.updateKeyboardState(evalItem.letter, state);
            }
          });
        }
      });

      this.currentRowIndex = previousGuesses.length;
      this.currentTileIndex = 0;
    }

    if (isGameOver) {
      this.isGameOver.set(true);
      this.isWon.set(isSolved);
      this.revealedAnswer.set(correctWord);
      if (isDailyMode) {
        this.updateDailyShareSummary(length, isSolved, previousGuesses.length);
      }
      if (isSolved) {
        this.showToast(
          isDailyMode ? this.t().board.alreadySolvedToday : this.t().board.solvedPractice,
          3000
        );
      } else if (correctWord) {
        this.showToast(this.i18n.format(this.t().board.gameOverReveal, { word: correctWord }), 3000);
      }
    }

    this.syncActiveGameFlag();
  }

  private updateDailyShareSummary(length: number, isWon: boolean, attemptsUsed: number): void {
    const rows = this.boardState
      .slice(0, attemptsUsed)
      .map((row) => row.tiles.map((t) => t.state));

    this.gameService.latestDailyShare.set({
      date: this.currentDailyDateIso,
      wordLength: length,
      isWon,
      attemptsUsed,
      hardMode: this.hardMode(),
      rows,
    });
  }

  private syncActiveGameFlag(): void {
    this.gameService.activeGameInProgress.set(this.currentRowIndex > 0 && !this.isGameOver());
  }

  private updateKeyboardState(letter: string, newState: LetterState): void {
    const key = letter.toUpperCase();
    const currentState = this.keyboardStates.get(key);

    if (currentState === 'correct') {
      return;
    }
    if (currentState === 'present' && newState === 'absent') {
      return;
    }

    this.keyboardStates.set(key, newState);
  }

  private triggerRowShake(rowIndex: number): void {
    if (this.shakeTimeout) {
      clearTimeout(this.shakeTimeout);
    }
    this.isShakingRow.set(rowIndex);
    this.shakeTimeout = setTimeout(() => {
      if (this.isShakingRow() === rowIndex) {
        this.isShakingRow.set(null);
      }
    }, 600);
  }

  private triggerRowReveal(rowIndex: number, length: number, isWon: boolean): void {
    if (this.revealTimeout) {
      clearTimeout(this.revealTimeout);
    }
    this.revealingRow.set(rowIndex);
    const revealDurationMs = length * 110 + 350;
    this.revealTimeout = setTimeout(() => {
      if (this.revealingRow() === rowIndex) {
        this.revealingRow.set(null);
      }
      if (isWon) {
        this.winningRow.set(rowIndex);
      }
    }, revealDurationMs);
  }

  private showToast(message: string, durationMs = 2000): void {
    if (this.toastTimeout) {
      clearTimeout(this.toastTimeout);
    }
    this.toastMessage.set(message);
    this.toastTimeout = setTimeout(() => {
      this.toastMessage.set(null);
    }, durationMs);
  }

  private getWinPraise(attempts: number): string {
    const messages = this.t().board.winMessages;
    return messages[attempts - 1] ?? messages[3];
  }

  private clearTimers(): void {
    if (this.toastTimeout) clearTimeout(this.toastTimeout);
    if (this.shakeTimeout) clearTimeout(this.shakeTimeout);
    if (this.revealTimeout) clearTimeout(this.revealTimeout);
    if (this.statsOpenTimeout) clearTimeout(this.statsOpenTimeout);
  }
}
