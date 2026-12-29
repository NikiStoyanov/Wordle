import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { MultiplayerService } from '../../../core/services/multiplayer.service';
import { AVAILABLE_WORD_LENGTHS, SettingsService, WordLength } from '../../../core/services/settings.service';

@Component({
  selector: 'app-multiplayer-lobby',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './multiplayer-lobby.html',
  styleUrl: './multiplayer-lobby.css',
})
export class MultiplayerLobby {
  private readonly fb = inject(FormBuilder);
  private readonly multiplayerService = inject(MultiplayerService);
  private readonly settingsService = inject(SettingsService);
  private readonly router = inject(Router);

  readonly availableLengths = AVAILABLE_WORD_LENGTHS;
  readonly selectedLength = signal<WordLength>(this.settingsService.wordLength());
  readonly isCreating = signal(false);
  readonly isJoining = signal(false);
  readonly errorMessage = signal<string | null>(null);

  readonly joinForm = this.fb.nonNullable.group({
    roomCode: ['', [Validators.required, Validators.minLength(6), Validators.maxLength(12)]],
  });

  selectLength(length: WordLength): void {
    this.selectedLength.set(length);
  }

  onCreateRoom(): void {
    if (this.isCreating()) return;

    this.isCreating.set(true);
    this.errorMessage.set(null);

    this.multiplayerService
      .createRoom({ length: this.selectedLength(), language: 'en' })
      .subscribe({
        next: (match) => {
          this.isCreating.set(false);
          this.router.navigate(['/multiplayer', match.roomCode]);
        },
        error: (err) => {
          this.isCreating.set(false);
          this.errorMessage.set(err?.error?.message || 'Could not create room.');
        },
      });
  }

  onJoinRoom(): void {
    if (this.joinForm.invalid || this.isJoining()) {
      this.joinForm.markAllAsTouched();
      return;
    }

    this.isJoining.set(true);
    this.errorMessage.set(null);
    const code = this.joinForm.getRawValue().roomCode.trim().toUpperCase();

    this.multiplayerService.joinRoom(code).subscribe({
      next: (match) => {
        this.isJoining.set(false);
        this.router.navigate(['/multiplayer', match.roomCode]);
      },
      error: (err) => {
        this.isJoining.set(false);
        this.errorMessage.set(err?.error?.message || 'Could not join room.');
      },
    });
  }
}
