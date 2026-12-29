import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  DailyChallengeResultDto,
  DailyChallengeStatusDto,
  PracticeGameStatusDto,
  PracticeGuessResultDto,
  ShareResultSummary,
  StartPracticeDto,
  SubmitGuessDto,
  SubmitGuestGuessDto,
  SubmitPracticeGuessDto,
  UserStatsDto,
} from '../models/game';

@Injectable({
  providedIn: 'root',
})
export class GameService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/game`;

  readonly latestDailyShare = signal<ShareResultSummary | null>(null);
  readonly nextChallengeUtc = signal<string | null>(null);
  readonly activeGameInProgress = signal<boolean>(false);

  getTodayChallenge(length: number = 5, language: string = 'en'): Observable<DailyChallengeStatusDto> {
    return this.http.get<DailyChallengeStatusDto>(`${this.baseUrl}/today`, {
      params: { length: length.toString(), language },
    });
  }

  submitGuess(
    guess: string,
    length?: number,
    language: string = 'en',
    hardMode: boolean = false
  ): Observable<DailyChallengeResultDto> {
    const body: SubmitGuessDto = { guess, length: length ?? guess.length, language, hardMode };
    return this.http.post<DailyChallengeResultDto>(`${this.baseUrl}/guess`, body);
  }

  submitGuestGuess(dto: SubmitGuestGuessDto): Observable<DailyChallengeResultDto> {
    return this.http.post<DailyChallengeResultDto>(`${this.baseUrl}/guest/guess`, dto);
  }

  startPractice(dto: StartPracticeDto = {}): Observable<PracticeGameStatusDto> {
    return this.http.post<PracticeGameStatusDto>(`${this.baseUrl}/practice/start`, dto);
  }

  getPracticeStatus(sessionId: string): Observable<PracticeGameStatusDto> {
    return this.http.get<PracticeGameStatusDto>(`${this.baseUrl}/practice/${sessionId}`);
  }

  submitPracticeGuess(sessionId: string, dto: SubmitPracticeGuessDto): Observable<PracticeGuessResultDto> {
    return this.http.post<PracticeGuessResultDto>(`${this.baseUrl}/practice/${sessionId}/guess`, dto);
  }

  getStats(length: number = 5, language: string = 'en'): Observable<UserStatsDto> {
    return this.http.get<UserStatsDto>(`${this.baseUrl}/stats`, {
      params: { length: length.toString(), language },
    });
  }

  getAllStats(language: string = 'en'): Observable<UserStatsDto[]> {
    return this.http.get<UserStatsDto[]>(`${this.baseUrl}/stats/all`, {
      params: { language },
    });
  }

  getAvailableLengths(): Observable<number[]> {
    return this.http.get<number[]>(`${this.baseUrl}/lengths`);
  }
}
