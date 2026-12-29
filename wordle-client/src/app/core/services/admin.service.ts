import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { UserRole } from '../models/auth';
import {
  AdminDailyChallengeDto,
  AdminDashboardDto,
  AdminMatchDto,
  AdminUserDto,
  AdminWordDto,
  CreateWordDto,
  MatchStatus,
  PagedResultDto,
  SetDailyChallengeDto,
  UpdateWordDto,
} from '../models/admin';

@Injectable({
  providedIn: 'root',
})
export class AdminService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/admin`;

  getDashboard(language = 'en'): Observable<AdminDashboardDto> {
    const params = new HttpParams().set('language', language);
    return this.http.get<AdminDashboardDto>(`${this.baseUrl}/dashboard`, { params });
  }

  getUsers(options: {
    search?: string;
    includeDeleted?: boolean;
    page?: number;
    pageSize?: number;
  } = {}): Observable<PagedResultDto<AdminUserDto>> {
    let params = new HttpParams()
      .set('includeDeleted', String(options.includeDeleted ?? false))
      .set('page', String(options.page ?? 1))
      .set('pageSize', String(options.pageSize ?? 20));

    if (options.search?.trim()) {
      params = params.set('search', options.search.trim());
    }

    return this.http.get<PagedResultDto<AdminUserDto>>(`${this.baseUrl}/users`, { params });
  }

  updateUserRole(userId: number, role: UserRole): Observable<AdminUserDto> {
    return this.http.put<AdminUserDto>(`${this.baseUrl}/users/${userId}/role`, { role });
  }

  softDeleteUser(userId: number): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${this.baseUrl}/users/${userId}`);
  }

  restoreUser(userId: number): Observable<AdminUserDto> {
    return this.http.post<AdminUserDto>(`${this.baseUrl}/users/${userId}/restore`, null);
  }

  getWords(options: {
    search?: string;
    length?: number | null;
    activeOnly?: boolean | null;
    candidatesOnly?: boolean | null;
    language?: string;
    page?: number;
    pageSize?: number;
  } = {}): Observable<PagedResultDto<AdminWordDto>> {
    let params = new HttpParams()
      .set('language', options.language ?? 'en')
      .set('page', String(options.page ?? 1))
      .set('pageSize', String(options.pageSize ?? 25));

    if (options.search?.trim()) {
      params = params.set('search', options.search.trim());
    }
    if (options.length != null) {
      params = params.set('length', String(options.length));
    }
    if (options.activeOnly != null) {
      params = params.set('activeOnly', String(options.activeOnly));
    }
    if (options.candidatesOnly != null) {
      params = params.set('candidatesOnly', String(options.candidatesOnly));
    }

    return this.http.get<PagedResultDto<AdminWordDto>>(`${this.baseUrl}/words`, { params });
  }

  addWord(dto: CreateWordDto): Observable<AdminWordDto> {
    return this.http.post<AdminWordDto>(`${this.baseUrl}/words`, dto);
  }

  updateWord(wordId: number, dto: UpdateWordDto): Observable<AdminWordDto> {
    return this.http.put<AdminWordDto>(`${this.baseUrl}/words/${wordId}`, dto);
  }

  deleteWord(wordId: number): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${this.baseUrl}/words/${wordId}`);
  }

  getDailyChallenges(date?: string, language = 'en'): Observable<AdminDailyChallengeDto[]> {
    let params = new HttpParams().set('language', language);
    if (date) {
      params = params.set('date', date);
    }

    return this.http.get<AdminDailyChallengeDto[]>(`${this.baseUrl}/daily-challenges`, { params });
  }

  setDailyChallenge(dto: SetDailyChallengeDto): Observable<AdminDailyChallengeDto> {
    return this.http.put<AdminDailyChallengeDto>(`${this.baseUrl}/daily-challenges`, dto);
  }

  generateDailyChallenges(date?: string, language = 'en'): Observable<AdminDailyChallengeDto[]> {
    let params = new HttpParams().set('language', language);
    if (date) {
      params = params.set('date', date);
    }

    return this.http.post<AdminDailyChallengeDto[]>(
      `${this.baseUrl}/daily-challenges/generate`,
      null,
      { params }
    );
  }

  getMatches(options: {
    status?: MatchStatus | null;
    page?: number;
    pageSize?: number;
  } = {}): Observable<PagedResultDto<AdminMatchDto>> {
    let params = new HttpParams()
      .set('page', String(options.page ?? 1))
      .set('pageSize', String(options.pageSize ?? 20));

    if (options.status) {
      params = params.set('status', options.status);
    }

    return this.http.get<PagedResultDto<AdminMatchDto>>(`${this.baseUrl}/matches`, { params });
  }

  cancelMatch(roomCode: string): Observable<AdminMatchDto> {
    return this.http.post<AdminMatchDto>(
      `${this.baseUrl}/matches/${encodeURIComponent(roomCode)}/cancel`,
      null
    );
  }
}
