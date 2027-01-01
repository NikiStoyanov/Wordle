import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { HubConnection, HubConnectionBuilder, HubConnectionState, LogLevel } from '@microsoft/signalr';
import { Observable, Subject } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from './auth.service';
import {
  CreateMatchDto,
  LeaderboardEntryDto,
  MatchFinishedEvent,
  MatchGuessResultDto,
  MatchHistoryItemDto,
  MatchStateDto,
  OpponentProgressEvent,
  PlayerJoinedEvent,
  RematchCreatedEvent,
} from '../models/multiplayer';

@Injectable({
  providedIn: 'root',
})
export class MultiplayerService {
  private readonly http = inject(HttpClient);
  private readonly authService = inject(AuthService);

  private readonly baseUrl = `${environment.apiUrl}/multiplayer`;
  private readonly hubUrl = environment.apiUrl.replace(/\/api\/?$/, '') + '/hubs/multiplayer';

  private hubConnection: HubConnection | null = null;
  private activeRoomCode: string | null = null;

  readonly isConnected = signal(false);
  readonly playerJoined$ = new Subject<PlayerJoinedEvent>();
  readonly opponentProgress$ = new Subject<OpponentProgressEvent>();
  readonly matchFinished$ = new Subject<MatchFinishedEvent>();
  readonly rematchCreated$ = new Subject<RematchCreatedEvent>();
  readonly reconnected$ = new Subject<string>();

  createRoom(dto: CreateMatchDto = {}): Observable<MatchStateDto> {
    return this.http.post<MatchStateDto>(`${this.baseUrl}/rooms`, dto);
  }

  joinRoom(roomCode: string): Observable<MatchStateDto> {
    return this.http.post<MatchStateDto>(`${this.baseUrl}/rooms/${encodeURIComponent(roomCode)}/join`, {});
  }

  getMatchState(roomCode: string): Observable<MatchStateDto> {
    return this.http.get<MatchStateDto>(`${this.baseUrl}/rooms/${encodeURIComponent(roomCode)}`);
  }

  submitGuess(roomCode: string, guess: string): Observable<MatchGuessResultDto> {
    return this.http.post<MatchGuessResultDto>(
      `${this.baseUrl}/rooms/${encodeURIComponent(roomCode)}/guess`,
      { guess }
    );
  }

  forfeitMatch(roomCode: string): Observable<MatchStateDto> {
    return this.http.post<MatchStateDto>(`${this.baseUrl}/rooms/${encodeURIComponent(roomCode)}/forfeit`, {});
  }

  createOrJoinRematch(roomCode: string): Observable<MatchStateDto> {
    return this.http.post<MatchStateDto>(`${this.baseUrl}/rooms/${encodeURIComponent(roomCode)}/rematch`, {});
  }

  getHistory(limit = 20): Observable<MatchHistoryItemDto[]> {
    return this.http.get<MatchHistoryItemDto[]>(`${this.baseUrl}/history`, {
      params: { limit: limit.toString() },
    });
  }

  getLeaderboard(limit = 15): Observable<LeaderboardEntryDto[]> {
    return this.http.get<LeaderboardEntryDto[]>(`${this.baseUrl}/leaderboard`, {
      params: { limit: limit.toString() },
    });
  }

  async connectAndJoinGroup(roomCode: string): Promise<void> {
    const cleanCode = roomCode.trim().toUpperCase();

    if (!this.hubConnection) {
      this.hubConnection = new HubConnectionBuilder()
        .withUrl(this.hubUrl, {
          accessTokenFactory: () => this.authService.token() ?? '',
        })
        .withAutomaticReconnect()
        .configureLogging(LogLevel.Warning)
        .build();

      this.hubConnection.on('PlayerJoined', (payload: PlayerJoinedEvent) =>
        this.playerJoined$.next(payload)
      );
      this.hubConnection.on('OpponentProgressUpdated', (payload: OpponentProgressEvent) =>
        this.opponentProgress$.next(payload)
      );
      this.hubConnection.on('MatchFinished', (payload: MatchFinishedEvent) =>
        this.matchFinished$.next(payload)
      );
      this.hubConnection.on('RematchCreated', (payload: RematchCreatedEvent) =>
        this.rematchCreated$.next(payload)
      );
      this.hubConnection.onreconnected(async () => {
        this.isConnected.set(true);
        if (this.activeRoomCode && this.hubConnection) {
          await this.hubConnection.invoke('JoinMatchGroup', this.activeRoomCode);
          this.reconnected$.next(this.activeRoomCode);
        }
      });
      this.hubConnection.onclose(() => this.isConnected.set(false));
    }

    if (this.hubConnection.state === HubConnectionState.Disconnected) {
      await this.hubConnection.start();
    }

    this.isConnected.set(this.hubConnection.state === HubConnectionState.Connected);
    this.activeRoomCode = cleanCode;
    await this.hubConnection.invoke('JoinMatchGroup', cleanCode);
  }

  async leaveGroupAndDisconnect(roomCode?: string): Promise<void> {
    const target = roomCode?.trim().toUpperCase() ?? this.activeRoomCode;
    if (this.hubConnection && this.hubConnection.state === HubConnectionState.Connected && target) {
      try {
        await this.hubConnection.invoke('LeaveMatchGroup', target);
      } catch {
        // Ignore teardown errors
      }
    }
    this.activeRoomCode = null;
    if (this.hubConnection) {
      try {
        await this.hubConnection.stop();
      } catch {
        // Ignore stop errors
      }
      this.hubConnection = null;
    }
    this.isConnected.set(false);
  }
}
