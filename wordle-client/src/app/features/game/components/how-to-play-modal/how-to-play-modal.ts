import { Component, inject } from '@angular/core';
import { SettingsService } from '../../../../core/services/settings.service';

@Component({
  selector: 'app-how-to-play-modal',
  standalone: true,
  templateUrl: './how-to-play-modal.html',
  styleUrl: './how-to-play-modal.css',
})
export class HowToPlayModal {
  private readonly settingsService = inject(SettingsService);

  close(): void {
    this.settingsService.closeHowToPlay();
  }
}
