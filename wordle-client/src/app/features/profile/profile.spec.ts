import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { Profile } from './profile';
import { AuthService } from '../../core/services/auth.service';
import { UserProfile } from '../../core/models/auth';

describe('Profile Component', () => {
  let component: Profile;
  let fixture: ComponentFixture<Profile>;
  let authService: AuthService;

  const mockProfile: UserProfile = {
    id: 1,
    username: 'testplayer',
    currentStreak: 5,
    maxStreak: 12,
    totalGamesPlayed: 25,
    totalGamesWon: 20,
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Profile],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    }).compileComponents();

    authService = TestBed.inject(AuthService);
    vi.spyOn(authService, 'getProfile').mockReturnValue(of(mockProfile));

    fixture = TestBed.createComponent(Profile);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create and load profile data into username form', () => {
    expect(component).toBeTruthy();
    expect(component.profile()?.username).toBe('testplayer');
    expect(component.usernameForm.value.username).toBe('testplayer');
  });

  it('should update username and display success message', () => {
    vi.spyOn(authService, 'updateUsername').mockReturnValue(of({ token: 'new-token' }));

    component.usernameForm.controls.username.setValue('newplayer');
    component.onUpdateUsername();

    expect(component.usernameSuccess()).toBe('Username successfully updated!');
    expect(component.profile()?.username).toBe('newplayer');
  });

  it('should display error if username is already taken', () => {
    vi.spyOn(authService, 'updateUsername').mockReturnValue(
      throwError(() => ({
        error: { message: 'Username is already taken.' },
      }))
    );

    component.usernameForm.controls.username.setValue('takenuser');
    component.onUpdateUsername();

    expect(component.usernameError()).toBe('Username is already taken.');
  });
});
