import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { GameService } from './game.service';
import { environment } from '../../../environments/environment';

describe('GameService', () => {
  let service: GameService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(GameService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
  });

  it('should fetch today challenge with length and language params', () => {
    service.getTodayChallenge(6, 'en').subscribe();
    const req = httpTesting.expectOne(
      `${environment.apiUrl}/game/today?length=6&language=en`
    );
    expect(req.request.method).toBe('GET');
    req.flush({});
  });

  it('should submit authenticated guess with hardMode flag', () => {
    service.submitGuess('CRANE', 5, 'en', true).subscribe();
    const req = httpTesting.expectOne(`${environment.apiUrl}/game/guess`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      guess: 'CRANE',
      length: 5,
      language: 'en',
      hardMode: true,
    });
    req.flush({});
  });

  it('should start practice and submit practice guess', () => {
    service.startPractice({ length: 7, language: 'en', hardMode: false }).subscribe();
    const startReq = httpTesting.expectOne(`${environment.apiUrl}/game/practice/start`);
    expect(startReq.request.method).toBe('POST');
    startReq.flush({ sessionId: 'abc' });

    service.submitPracticeGuess('abc', { guess: 'EXAMPLE', hardMode: false }).subscribe();
    const guessReq = httpTesting.expectOne(`${environment.apiUrl}/game/practice/abc/guess`);
    expect(guessReq.request.method).toBe('POST');
    guessReq.flush({});
  });

  it('should fetch all per-length stats', () => {
    service.getAllStats('en').subscribe();
    const req = httpTesting.expectOne(`${environment.apiUrl}/game/stats/all?language=en`);
    expect(req.request.method).toBe('GET');
    req.flush([]);
  });
});
