import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AdminService } from './admin.service';
import { environment } from '../../../environments/environment';

describe('AdminService', () => {
  let service: AdminService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(AdminService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
  });

  it('should request dashboard metrics', () => {
    service.getDashboard('en').subscribe((res) => {
      expect(res.activeUsers).toBe(5);
    });

    const req = httpTesting.expectOne(
      `${environment.apiUrl}/admin/dashboard?language=en`
    );
    expect(req.request.method).toBe('GET');
    req.flush({
      totalUsers: 5,
      activeUsers: 5,
      deletedUsers: 0,
      adminUsers: 1,
      totalWords: 100,
      activeWords: 100,
      answerCandidateWords: 80,
      totalDailyAttempts: 12,
      totalPracticeGames: 7,
      activeMultiplayerMatches: 1,
      totalMultiplayerMatches: 4,
      wordsByLength: [],
    });
  });

  it('should send role update PUT request', () => {
    service.updateUserRole(3, 'Admin').subscribe((user) => {
      expect(user.role).toBe('Admin');
    });

    const req = httpTesting.expectOne(`${environment.apiUrl}/admin/users/3/role`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ role: 'Admin' });
    req.flush({
      id: 3,
      username: 'bob',
      role: 'Admin',
      isDeleted: false,
      totalGamesPlayed: 0,
      totalGamesWon: 0,
      maxStreak: 0,
    });
  });

  it('should send cancel match POST request', () => {
    service.cancelMatch('ROOM01').subscribe((match) => {
      expect(match.status).toBe('Cancelled');
    });

    const req = httpTesting.expectOne(`${environment.apiUrl}/admin/matches/ROOM01/cancel`);
    expect(req.request.method).toBe('POST');
    req.flush({
      roomCode: 'ROOM01',
      wordLength: 5,
      language: 'en',
      status: 'Cancelled',
      hostUsername: 'alice',
      guestUsername: null,
      targetWord: 'CRANE',
      winnerId: null,
      createdAtUtc: '2026-12-19T00:00:00Z',
      finishedAtUtc: '2026-12-19T01:00:00Z',
    });
  });
});
