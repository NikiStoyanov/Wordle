import { Component, OnInit, computed, inject, signal } from '@angular/core';
import {
  FormBuilder,
  ReactiveFormsModule,
  Validators,
  AbstractControl,
  ValidationErrors,
  ValidatorFn,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { AVAILABLE_WORD_LENGTHS, WordLength } from '../../core/services/settings.service';
import { UserProfile } from '../../core/models/auth';
import { UserStatsDto } from '../../core/models/game';

export const newPasswordsMatchValidator: ValidatorFn = (
  control: AbstractControl
): ValidationErrors | null => {
  const newPassword = control.get('newPassword')?.value;
  const confirmPassword = control.get('confirmPassword')?.value;
  return newPassword && confirmPassword && newPassword !== confirmPassword
    ? { passwordsMismatch: true }
    : null;
};

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './profile.html',
  styleUrl: './profile.css',
})
export class Profile implements OnInit {
  private readonly fb = inject(FormBuilder);
  readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  readonly profile = signal<UserProfile | null>(null);
  readonly isLoading = signal(false);
  readonly availableLengths = AVAILABLE_WORD_LENGTHS;
  readonly selectedStatsLength = signal<WordLength>(5);

  readonly selectedLengthStats = computed<UserStatsDto | null>(() => {
    const stats = this.profile()?.statsByLength;
    if (!stats || stats.length === 0) {
      return null;
    }
    return stats.find((s) => s.wordLength === this.selectedStatsLength()) ?? null;
  });

  readonly usernameSuccess = signal<string | null>(null);
  readonly usernameError = signal<string | null>(null);
  readonly isUpdatingUsername = signal(false);

  readonly passwordSuccess = signal<string | null>(null);
  readonly passwordError = signal<string | null>(null);
  readonly isChangingPassword = signal(false);

  readonly isDeletingAccount = signal(false);
  readonly deleteAccountError = signal<string | null>(null);

  readonly usernameForm = this.fb.nonNullable.group({
    username: [
      '',
      [
        Validators.required,
        Validators.minLength(3),
        Validators.maxLength(30),
        Validators.pattern(/^[a-zA-Z0-9_\-\.]+$/),
      ],
    ],
  });

  readonly passwordForm = this.fb.nonNullable.group(
    {
      currentPassword: ['', [Validators.required]],
      newPassword: ['', [Validators.required, Validators.minLength(6)]],
      confirmPassword: ['', [Validators.required]],
    },
    { validators: [newPasswordsMatchValidator] }
  );

  readonly deleteAccountForm = this.fb.nonNullable.group({
    password: ['', [Validators.required]],
  });

  ngOnInit(): void {
    this.loadProfile();
  }

  loadProfile(): void {
    this.isLoading.set(true);
    this.authService.getProfile().subscribe({
      next: (data: UserProfile) => {
        this.isLoading.set(false);
        this.profile.set(data);
        this.usernameForm.patchValue({ username: data.username });
      },
      error: () => {
        this.isLoading.set(false);
      },
    });
  }

  onUpdateUsername(): void {
    if (this.usernameForm.invalid) {
      this.usernameForm.markAllAsTouched();
      return;
    }

    this.isUpdatingUsername.set(true);
    this.usernameSuccess.set(null);
    this.usernameError.set(null);

    const { username } = this.usernameForm.getRawValue();

    this.authService.updateUsername({ username: username.trim() }).subscribe({
      next: () => {
        this.isUpdatingUsername.set(false);
        this.usernameSuccess.set('Username successfully updated!');
        if (this.profile()) {
          this.profile.update((p) => (p ? { ...p, username: username.trim() } : null));
        }
      },
      error: (err: any) => {
        this.isUpdatingUsername.set(false);
        const msg =
          err?.error?.message || err?.error?.Message || 'Failed to update username.';
        this.usernameError.set(msg);
      },
    });
  }

  onChangePassword(): void {
    if (this.passwordForm.invalid) {
      this.passwordForm.markAllAsTouched();
      return;
    }

    this.isChangingPassword.set(true);
    this.passwordSuccess.set(null);
    this.passwordError.set(null);

    const { currentPassword, newPassword } = this.passwordForm.getRawValue();

    this.authService.changePassword({ currentPassword, newPassword }).subscribe({
      next: () => {
        this.isChangingPassword.set(false);
        this.passwordSuccess.set('Password changed successfully!');
        this.passwordForm.reset();
      },
      error: (err: any) => {
        this.isChangingPassword.set(false);
        const msg =
          err?.error?.message || err?.error?.Message || 'Failed to change password.';
        this.passwordError.set(msg);
      },
    });
  }

  onDeleteAccount(): void {
    if (this.deleteAccountForm.invalid) {
      this.deleteAccountForm.markAllAsTouched();
      return;
    }

    this.isDeletingAccount.set(true);
    this.deleteAccountError.set(null);
    const { password } = this.deleteAccountForm.getRawValue();

    this.authService.deleteAccount({ password }).subscribe({
      next: () => {
        this.isDeletingAccount.set(false);
        this.router.navigate(['/']);
      },
      error: (err: any) => {
        this.isDeletingAccount.set(false);
        this.deleteAccountError.set(err?.error?.message || 'Failed to delete account.');
      },
    });
  }

  onLogout(): void {
    this.authService.logout();
    this.router.navigate(['/']);
  }

  selectStatsLength(len: WordLength): void {
    this.selectedStatsLength.set(len);
  }
}
