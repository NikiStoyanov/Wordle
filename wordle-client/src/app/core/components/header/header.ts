import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { GameService } from '../../services/game.service';
import { I18nService, SupportedLanguage } from '../../services/i18n.service';
import { SettingsService, WordLength } from '../../services/settings.service';
import { StatsModal } from '../../../features/game/components/stats-modal/stats-modal';
import { HowToPlayModal } from '../../../features/game/components/how-to-play-modal/how-to-play-modal';

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [RouterLink, StatsModal, HowToPlayModal],
  styleUrl: './header.css',
  templateUrl: './header.html',
})
export class Header {
  private readonly authService = inject(AuthService);
  private readonly gameService = inject(GameService);
  readonly settingsService = inject(SettingsService);
  readonly i18n = inject(I18nService);
  readonly t = this.i18n.translations;

  readonly isAuthenticated = this.authService.isAuthenticated;
  readonly isAdmin = this.authService.isAdmin;
  readonly currentUser = this.authService.currentUser;
  readonly currentWordLength = this.settingsService.wordLength;
  readonly currentLanguage = this.i18n.language;
  readonly hardMode = this.settingsService.hardMode;
  readonly highContrast = this.settingsService.highContrast;
  readonly theme = this.settingsService.theme;
  readonly isSettingsOpen = this.settingsService.isSettingsModalOpen;
  readonly isStatsOpen = this.settingsService.isStatsModalOpen;
  readonly isHowToPlayOpen = this.settingsService.isHowToPlayModalOpen;
  readonly availableLengths = this.settingsService.availableLengths;
  readonly activeGameInProgress = this.gameService.activeGameInProgress;

  logout(): void {
    this.authService.logout();
  }

  toggleLanguage(): void {
    const next = this.i18n.toggleLanguage();
    this.syncLanguagePreference(next);
  }

  selectLanguage(lang: SupportedLanguage): void {
    if (this.currentLanguage() === lang) return;
    this.i18n.setLanguage(lang);
    this.syncLanguagePreference(lang);
  }

  openHowToPlay(): void {
    this.settingsService.openHowToPlay();
  }

  openStats(): void {
    this.settingsService.openStats();
  }

  toggleSettings(): void {
    this.settingsService.toggleSettings();
  }

  closeSettings(): void {
    this.settingsService.closeSettings();
  }

  selectWordLength(length: WordLength): void {
    this.settingsService.setWordLength(length);
  }

  toggleHardMode(): void {
    if (this.activeGameInProgress()) {
      return;
    }
    this.settingsService.setHardMode(!this.hardMode());
  }

  toggleHighContrast(): void {
    this.settingsService.setHighContrast(!this.highContrast());
  }

  toggleTheme(): void {
    this.settingsService.toggleTheme();
  }

  private syncLanguagePreference(lang: SupportedLanguage): void {
    if (this.isAuthenticated()) {
      this.authService.updatePreferredLanguage(lang).subscribe({ error: () => {} });
    }
  }
}
