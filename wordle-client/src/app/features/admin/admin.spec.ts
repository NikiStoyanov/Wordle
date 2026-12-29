import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { Admin } from './admin';
import { AdminService } from '../../core/services/admin.service';
import { AuthService } from '../../core/services/auth.service';
import { signal } from '@angular/core';

describe('Admin Component', () => {
  let component: Admin;
  let fixture: ComponentFixture<Admin>;
  let adminServiceMock: {
    getDashboard: ReturnType<typeof vi.fn>;
    getUsers: ReturnType<typeof vi.fn>;
    getWords: ReturnType<typeof vi.fn>;
    addWord: ReturnType<typeof vi.fn>;
    getDailyChallenges: ReturnType<typeof vi.fn>;
    getMatches: ReturnType<typeof vi.fn>;
    cancelMatch: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    adminServiceMock = {
      getDashboard: vi.fn().mockReturnValue(
        of({
          totalUsers: 10,
          activeUsers: 9,
          deletedUsers: 1,
          adminUsers: 1,
          totalWords: 500,
          activeWords: 495,
          answerCandidateWords: 200,
          totalDailyAttempts: 30,
          totalPracticeGames: 12,
          activeMultiplayerMatches: 2,
          totalMultiplayerMatches: 8,
          wordsByLength: [
            { length: 5, totalWords: 200, activeWords: 198, answerCandidates: 100 },
          ],
        })
      ),
      getUsers: vi.fn().mockReturnValue(
        of({ items: [], totalCount: 0, page: 1, pageSize: 20, totalPages: 0 })
      ),
      getWords: vi.fn().mockReturnValue(
        of({ items: [], totalCount: 0, page: 1, pageSize: 25, totalPages: 0 })
      ),
      addWord: vi.fn().mockReturnValue(
        of({
          id: 1,
          text: 'CRANE',
          length: 5,
          language: 'en',
          isActive: true,
          isAnswerCandidate: true,
        })
      ),
      getDailyChallenges: vi.fn().mockReturnValue(of([])),
      getMatches: vi.fn().mockReturnValue(
        of({ items: [], totalCount: 0, page: 1, pageSize: 20, totalPages: 0 })
      ),
      cancelMatch: vi.fn().mockReturnValue(
        of({
          roomCode: 'XYZ999',
          wordLength: 5,
          language: 'en',
          status: 'Cancelled',
          hostUsername: 'host',
          guestUsername: 'guest',
          targetWord: 'CRANE',
          winnerId: null,
          createdAtUtc: '2026-12-19T00:00:00Z',
          finishedAtUtc: '2026-12-19T00:05:00Z',
        })
      ),
    };

    await TestBed.configureTestingModule({
      imports: [Admin],
      providers: [
        { provide: AdminService, useValue: adminServiceMock },
        {
          provide: AuthService,
          useValue: {
            currentUser: signal({ id: 1, username: 'admin', role: 'Admin' as const }),
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Admin);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('should load overview dashboard on init', () => {
    expect(adminServiceMock.getDashboard).toHaveBeenCalledTimes(1);
    expect(component.dashboard()?.activeUsers).toBe(9);
  });

  it('should switch to users and dictionary tabs and trigger fetches', () => {
    component.selectTab('users');
    expect(adminServiceMock.getUsers).toHaveBeenCalledTimes(1);

    component.selectTab('dictionary');
    expect(adminServiceMock.getWords).toHaveBeenCalledTimes(1);

    component.selectTab('challenges');
    expect(adminServiceMock.getDailyChallenges).toHaveBeenCalledTimes(1);

    component.selectTab('matches');
    expect(adminServiceMock.getMatches).toHaveBeenCalledTimes(1);
  });

  it('should submit new word and refresh words list', () => {
    component.selectTab('dictionary');
    component.newWordText = 'crane';
    component.addWord();

    expect(adminServiceMock.addWord).toHaveBeenCalledWith({
      text: 'CRANE',
      language: 'en',
      isActive: true,
      isAnswerCandidate: true,
    });
    expect(component.successMessage()).toContain('CRANE');
    expect(adminServiceMock.getWords).toHaveBeenCalledTimes(2);
  });
});
