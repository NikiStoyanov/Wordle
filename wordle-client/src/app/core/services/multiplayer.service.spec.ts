import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { MultiplayerService } from './multiplayer.service';
import { environment } from '../../../environments/environment';

describe('MultiplayerService', () => {
  let service: MultiplayerService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(MultiplayerService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
  });

  it('should create room and join room via REST API', () => {
    service.createRoom({ length: 6, language: 'en' }).subscribe();
    const createReq = httpTesting.expectOne(`${environment.apiUrl}/multiplayer/rooms`);
    expect(createReq.request.method).toBe('POST');
    expect(createReq.request.body).toEqual({ length: 6, language: 'en' });
    createReq.flush({ roomCode: 'K7P9QM' });

    service.joinRoom('K7P9QM').subscribe();
    const joinReq = httpTesting.expectOne(`${environment.apiUrl}/multiplayer/rooms/K7P9QM/join`);
    expect(joinReq.request.method).toBe('POST');
    joinReq.flush({ roomCode: 'K7P9QM', status: 'InProgress' });
  });

  it('should submit match guess and request rematch', () => {
    service.submitGuess('K7P9QM', 'PLANET').subscribe();
    const guessReq = httpTesting.expectOne(`${environment.apiUrl}/multiplayer/rooms/K7P9QM/guess`);
    expect(guessReq.request.method).toBe('POST');
    expect(guessReq.request.body).toEqual({ guess: 'PLANET' });
    guessReq.flush({ isWon: true });

    service.createOrJoinRematch('K7P9QM').subscribe();
    const rematchReq = httpTesting.expectOne(`${environment.apiUrl}/multiplayer/rooms/K7P9QM/rematch`);
    expect(rematchReq.request.method).toBe('POST');
    rematchReq.flush({ roomCode: 'NEW123' });
  });
});
