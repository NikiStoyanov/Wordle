import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { MultiplayerLobby } from './multiplayer-lobby';
import { MultiplayerService } from '../../../core/services/multiplayer.service';
import { MatchStateDto } from '../../../core/models/multiplayer';

describe('MultiplayerLobby', () => {
  let component: MultiplayerLobby;
  let fixture: ComponentFixture<MultiplayerLobby>;
  let multiplayerService: MultiplayerService;
  let router: Router;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MultiplayerLobby],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    multiplayerService = TestBed.inject(MultiplayerService);
    router = TestBed.inject(Router);
    fixture = TestBed.createComponent(MultiplayerLobby);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create room with selected length and navigate to room route', () => {
    const mockState = { roomCode: 'ABC123', wordLength: 6 } as MatchStateDto;
    const createSpy = vi.spyOn(multiplayerService, 'createRoom').mockReturnValue(of(mockState));
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    component.selectLength(6);
    component.onCreateRoom();

    expect(createSpy).toHaveBeenCalledWith({ length: 6, language: 'en', hardMode: false });
    expect(navSpy).toHaveBeenCalledWith(['/multiplayer', 'ABC123']);
  });

  it('should join room by uppercase code', () => {
    const mockState = { roomCode: 'XYZ789', wordLength: 5 } as MatchStateDto;
    const joinSpy = vi.spyOn(multiplayerService, 'joinRoom').mockReturnValue(of(mockState));
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    component.joinForm.controls.roomCode.setValue('xyz789');
    component.onJoinRoom();

    expect(joinSpy).toHaveBeenCalledWith('XYZ789');
    expect(navSpy).toHaveBeenCalledWith(['/multiplayer', 'XYZ789']);
  });
});
