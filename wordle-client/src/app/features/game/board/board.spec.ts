import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { Board } from './board';
import { AuthService } from '../../../core/services/auth.service';
import { GameService } from '../../../core/services/game.service';
import { GuestProgressService } from '../../../core/services/guest-progress.service';
import { SettingsService } from '../../../core/services/settings.service';
import {
  DailyChallengeResultDto,
  DailyChallengeStatusDto,
  PracticeGameStatusDto,
  PracticeGuessResultDto,
} from '../../../core/models/game';

describe('Board Component', () => {
  let component: Board;
  let fixture: ComponentFixture<Board>;
  let gameService: GameService;
  let authService: AuthService;
  let settingsService: SettingsService;

  const emptyDailyStatus: DailyChallengeStatusDto = {
    date: '2026-12-18T00:00:00Z',
    wordLength: 5,
    language: 'en',
    hasPlayed: false,
    isSolved: false,
    isGameOver: false,
    attemptsUsed: 0,
    previousGuesses: [],
    correctWord: null,
    stats: {
      wordLength: 5,
      currentStreak: 0,
      maxStreak: 0,
      totalGamesPlayed: 0,
      totalGamesWon: 0,
      winPercentage: 0,
      guessDistribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 },
    },
    nextChallengeUtc: '2026-12-19T00:00:00Z',
  };

  beforeEach(async () => {
    localStorage.clear();
    sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [Board],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    }).compileComponents();

    gameService = TestBed.inject(GameService);
    authService = TestBed.inject(AuthService);
    settingsService = TestBed.inject(SettingsService);
    vi.spyOn(gameService, 'getTodayChallenge').mockReturnValue(of(emptyDailyStatus));

    fixture = TestBed.createComponent(Board);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  afterEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('should create board with 6 rows and 5 empty tiles per row by default', () => {
    expect(component).toBeTruthy();
    expect(component.boardState.length).toBe(6);
    expect(component.boardState[0].tiles.length).toBe(5);
  });

  it('should adapt board tiles count when word length is changed in settings', () => {
    component.setWordLength(6);
    expect(component.wordLength()).toBe(6);
    expect(component.boardState[0].tiles.length).toBe(6);

    component.setWordLength(3);
    expect(component.wordLength()).toBe(3);
    expect(component.boardState[0].tiles.length).toBe(3);

    component.setWordLength(8);
    expect(component.wordLength()).toBe(8);
    expect(component.boardState[0].tiles.length).toBe(8);
  });

  it('should respond to physical keyboard letter inputs and backspace', () => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }));
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'B' }));
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'c' }));

    expect(component.boardState[0].tiles[0].letter).toBe('A');
    expect(component.boardState[0].tiles[1].letter).toBe('B');
    expect(component.boardState[0].tiles[2].letter).toBe('C');
    expect(component.currentTileIndex).toBe(3);

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace' }));
    expect(component.boardState[0].tiles[2].letter).toBe('');
    expect(component.currentTileIndex).toBe(2);
  });

  it('should reject attempt when fewer than expected letters are entered and trigger shake', () => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'w' }));
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'o' }));
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'r' }));

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));

    expect(component.toastMessage()).toBe('Not enough letters');
    expect(component.isShakingRow()).toBe(0);
    expect(component.currentRowIndex).toBe(0);
  });

  it('should allow unauthenticated guest to submit daily guess and persist progress locally', () => {
    ['S', 'P', 'A', 'R', 'K'].forEach((l) =>
      window.dispatchEvent(new KeyboardEvent('keydown', { key: l }))
    );

    vi.spyOn(authService, 'isAuthenticated').mockReturnValue(false);
    const mockResult: DailyChallengeResultDto = {
      isWon: false,
      isGameOver: false,
      attemptsUsed: 1,
      evaluations: [
        { letter: 'S', state: 'Correct' },
        { letter: 'P', state: 'Absent' },
        { letter: 'A', state: 'Present' },
        { letter: 'R', state: 'Absent' },
        { letter: 'K', state: 'Absent' },
      ],
    };
    const spy = vi.spyOn(gameService, 'submitGuestGuess').mockReturnValue(of(mockResult));

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));

    expect(spy).toHaveBeenCalled();
    expect(component.boardState[0].tiles[0].state).toBe('correct');
    expect(component.boardState[0].tiles[2].state).toBe('present');
    expect(component.currentRowIndex).toBe(1);
  });

  it('should submit authenticated guess and apply evaluations on server success', () => {
    ['S', 'P', 'A', 'R', 'K'].forEach((l) =>
      window.dispatchEvent(new KeyboardEvent('keydown', { key: l }))
    );

    vi.spyOn(authService, 'isAuthenticated').mockReturnValue(true);

    const mockResult: DailyChallengeResultDto = {
      isWon: true,
      isGameOver: true,
      attemptsUsed: 1,
      evaluations: [
        { letter: 'S', state: 'Correct' },
        { letter: 'P', state: 'Correct' },
        { letter: 'A', state: 'Correct' },
        { letter: 'R', state: 'Correct' },
        { letter: 'K', state: 'Correct' },
      ],
    };

    vi.spyOn(gameService, 'submitGuess').mockReturnValue(of(mockResult));

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));

    expect(component.boardState[0].tiles[0].state).toBe('correct');
    expect(component.getKeyState('S')).toBe('correct');
    expect(component.isWon()).toBe(true);
    expect(component.isGameOver()).toBe(true);
    expect(component.currentRowIndex).toBe(1);
  });

  it('should shake row and show error toast when word is not in dictionary', () => {
    ['Z', 'Z', 'Z', 'Z', 'Z'].forEach((l) =>
      window.dispatchEvent(new KeyboardEvent('keydown', { key: l }))
    );

    vi.spyOn(authService, 'isAuthenticated').mockReturnValue(true);
    vi.spyOn(gameService, 'submitGuess').mockReturnValue(
      throwError(() => ({
        error: { message: 'Word does not exist in dictionary.' },
      }))
    );

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));

    expect(component.toastMessage()).toBe('Word does not exist in dictionary.');
    expect(component.isShakingRow()).toBe(0);
    expect(component.currentRowIndex).toBe(0);
  });

  it('should switch to practice mode and submit guesses against practice session', () => {
    const startStatus: PracticeGameStatusDto = {
      sessionId: '11111111-1111-1111-1111-111111111111',
      wordLength: 5,
      language: 'en',
      hardMode: false,
      isSolved: false,
      isGameOver: false,
      attemptsUsed: 0,
      previousGuesses: [],
    };
    const guessResult: PracticeGuessResultDto = {
      sessionId: startStatus.sessionId,
      isWon: true,
      isGameOver: true,
      wordLength: 5,
      language: 'en',
      correctWord: 'CRANE',
      attemptsUsed: 1,
      evaluations: [
        { letter: 'C', state: 'Correct' },
        { letter: 'R', state: 'Correct' },
        { letter: 'A', state: 'Correct' },
        { letter: 'N', state: 'Correct' },
        { letter: 'E', state: 'Correct' },
      ],
    };

    vi.spyOn(gameService, 'startPractice').mockReturnValue(of(startStatus));
    vi.spyOn(gameService, 'submitPracticeGuess').mockReturnValue(of(guessResult));

    component.setGameMode('practice');
    expect(component.gameMode()).toBe('practice');
    expect(component.practiceSessionId()).toBe(startStatus.sessionId);

    ['C', 'R', 'A', 'N', 'E'].forEach((l) =>
      window.dispatchEvent(new KeyboardEvent('keydown', { key: l }))
    );
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));

    expect(component.isWon()).toBe(true);
    expect(component.revealedAnswer()).toBe('CRANE');
  });

  it('should sync guest daily guesses from localStorage when logging into an unplayed daily challenge', async () => {
    const guestProgress = TestBed.inject(GuestProgressService);
    guestProgress.saveDailyProgress('2026-12-18', 5, {
      date: '2026-12-18',
      wordLength: 5,
      isSolved: false,
      isGameOver: false,
      guesses: [
        {
          guess: 'CRANE',
          evaluations: [
            { letter: 'C', state: 'absent' },
            { letter: 'R', state: 'present' },
            { letter: 'A', state: 'absent' },
            { letter: 'N', state: 'absent' },
            { letter: 'E', state: 'correct' },
          ],
        },
        {
          guess: 'STORE',
          evaluations: [
            { letter: 'S', state: 'absent' },
            { letter: 'T', state: 'absent' },
            { letter: 'O', state: 'absent' },
            { letter: 'R', state: 'correct' },
            { letter: 'E', state: 'correct' },
          ],
        },
      ],
    });

    vi.spyOn(authService, 'isAuthenticated').mockReturnValue(true);
    const submitSpy = vi.spyOn(gameService, 'submitGuess').mockImplementation((word) =>
      of({
        isWon: false,
        isGameOver: false,
        attemptsUsed: word === 'CRANE' ? 1 : 2,
        evaluations: word.split('').map((letter) => ({ letter, state: 'Absent' })),
      })
    );

    const newFixture = TestBed.createComponent(Board);
    const newBoard = newFixture.componentInstance;
    await newFixture.whenStable();

    expect(submitSpy).toHaveBeenCalledTimes(2);
    expect(submitSpy).toHaveBeenNthCalledWith(1, 'CRANE', 5, 'en', false);
    expect(submitSpy).toHaveBeenNthCalledWith(2, 'STORE', 5, 'en', false);
    expect(newBoard.currentRowIndex).toBe(2);
    expect(newBoard.boardState[0].tiles.map((t) => t.letter).join('')).toBe('CRANE');
    expect(newBoard.boardState[1].tiles.map((t) => t.letter).join('')).toBe('STORE');
    expect(guestProgress.getDailyProgress('2026-12-18', 5)).toBeNull();
  });
});
