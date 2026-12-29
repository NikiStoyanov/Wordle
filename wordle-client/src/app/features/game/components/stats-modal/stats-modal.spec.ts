import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { vi } from 'vitest';
import { StatsModal } from './stats-modal';
import { GuestProgressService } from '../../../../core/services/guest-progress.service';
import { GameService } from '../../../../core/services/game.service';
import { SettingsService } from '../../../../core/services/settings.service';

describe('StatsModal', () => {
  let component: StatsModal;
  let fixture: ComponentFixture<StatsModal>;
  let guestProgress: GuestProgressService;
  let gameService: GameService;
  let settingsService: SettingsService;

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [StatsModal],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    guestProgress = TestBed.inject(GuestProgressService);
    gameService = TestBed.inject(GameService);
    settingsService = TestBed.inject(SettingsService);

    const today = new Date().toISOString().slice(0, 10);
    guestProgress.recordGuestDailyCompletion(today, 5, true, 3);

    fixture = TestBed.createComponent(StatsModal);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('should display guest stats and switch length tabs', () => {
    expect(component.activeStats().totalGamesPlayed).toBe(1);
    expect(component.activeStats().currentStreak).toBe(1);
    expect(component.activeStats().guessDistribution[3]).toBe(1);

    component.selectLength(6);
    expect(component.activeStats().wordLength).toBe(6);
    expect(component.activeStats().totalGamesPlayed).toBe(0);
  });

  it('should copy formatted share grid when shareResult is called', async () => {
    const writeTextSpy = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: writeTextSpy },
      configurable: true,
    });

    settingsService.setHighContrast(false);
    gameService.latestDailyShare.set({
      date: '2026-12-18',
      wordLength: 5,
      isWon: true,
      attemptsUsed: 2,
      hardMode: true,
      rows: [
        ['absent', 'present', 'absent', 'absent', 'correct'],
        ['correct', 'correct', 'correct', 'correct', 'correct'],
      ],
    });

    await component.shareResult();

    expect(writeTextSpy).toHaveBeenCalledWith(
      'Wordle (5 Letters) 2026-12-18 2/6*\n\n⬛🟨⬛⬛🟩\n🟩🟩🟩🟩🟩'
    );
  });
});
