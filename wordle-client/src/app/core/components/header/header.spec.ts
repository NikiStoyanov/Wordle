import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { Header } from './header';
import { AuthService } from '../../services/auth.service';
import { SettingsService } from '../../services/settings.service';

describe('Header', () => {
  let component: Header;
  let fixture: ComponentFixture<Header>;
  let settingsService: SettingsService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Header],
      providers: [provideHttpClient(), provideRouter([])],
    }).compileComponents();

    settingsService = TestBed.inject(SettingsService);
    fixture = TestBed.createComponent(Header);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should toggle and close settings modal', () => {
    expect(component.isSettingsOpen()).toBe(false);
    component.toggleSettings();
    expect(component.isSettingsOpen()).toBe(true);
    component.closeSettings();
    expect(component.isSettingsOpen()).toBe(false);
  });

  it('should change word length via selectWordLength', () => {
    component.selectWordLength(6);
    expect(settingsService.wordLength()).toBe(6);
    expect(component.currentWordLength()).toBe(6);
  });

  it('should show admin link only when user is Admin', () => {
    const authService = TestBed.inject(AuthService);
    expect(fixture.nativeElement.querySelector('.admin-link')).toBeNull();

    authService.currentUser.set({ id: 1, username: 'admin', role: 'Admin' });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.admin-link')).not.toBeNull();
  });
});
