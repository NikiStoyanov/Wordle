import { Component, computed, inject } from '@angular/core';
import { SettingsService } from '../../../../core/services/settings.service';
import { I18nService } from '../../../../core/services/i18n.service';

@Component({
  selector: 'app-how-to-play-modal',
  standalone: true,
  templateUrl: './how-to-play-modal.html',
  styleUrl: './how-to-play-modal.css',
})
export class HowToPlayModal {
  private readonly settingsService = inject(SettingsService);
  readonly i18n = inject(I18nService);
  readonly t = this.i18n.translations;

  readonly example1Tiles = computed(() => this.t().howToPlay.example1Word.split(''));
  readonly example2Tiles = computed(() => this.t().howToPlay.example2Word.split(''));
  readonly example3Tiles = computed(() => this.t().howToPlay.example3Word.split(''));

  close(): void {
    this.settingsService.closeHowToPlay();
  }
}
