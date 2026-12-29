import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminService } from '../../core/services/admin.service';
import { AuthService } from '../../core/services/auth.service';
import {
  AdminDailyChallengeDto,
  AdminDashboardDto,
  AdminMatchDto,
  AdminUserDto,
  AdminWordDto,
  MatchStatus,
  PagedResultDto,
} from '../../core/models/admin';

export type AdminTab = 'overview' | 'users' | 'dictionary' | 'challenges' | 'matches';

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [CommonModule, FormsModule],
  styleUrl: './admin.css',
  templateUrl: './admin.html',
})
export class Admin implements OnInit {
  private readonly adminService = inject(AdminService);
  private readonly authService = inject(AuthService);

  readonly currentUser = this.authService.currentUser;
  readonly activeTab = signal<AdminTab>('overview');
  readonly errorMessage = signal('');
  readonly successMessage = signal('');

  readonly dashboard = signal<AdminDashboardDto | null>(null);
  readonly dashboardLoading = signal(false);

  readonly usersResult = signal<PagedResultDto<AdminUserDto> | null>(null);
  readonly usersLoading = signal(false);
  userSearch = '';
  includeDeletedUsers = false;
  usersPage = 1;

  readonly wordsResult = signal<PagedResultDto<AdminWordDto> | null>(null);
  readonly wordsLoading = signal(false);
  wordSearch = '';
  wordLengthFilter: number | null = null;
  wordActiveFilter: 'all' | 'active' | 'inactive' = 'all';
  wordCandidateFilter: 'all' | 'candidates' = 'all';
  wordsPage = 1;
  newWordText = '';
  newWordActive = true;
  newWordCandidate = true;

  readonly challenges = signal<AdminDailyChallengeDto[]>([]);
  readonly challengesLoading = signal(false);
  challengeDate = new Date().toISOString().slice(0, 10);
  overrideLength = 5;
  overrideWordText = '';

  readonly matchesResult = signal<PagedResultDto<AdminMatchDto> | null>(null);
  readonly matchesLoading = signal(false);
  matchStatusFilter: MatchStatus | '' = '';
  matchesPage = 1;

  readonly wordLengths = [3, 4, 5, 6, 7, 8];

  ngOnInit(): void {
    this.loadDashboard();
  }

  selectTab(tab: AdminTab): void {
    this.activeTab.set(tab);
    this.clearNotices();
    this.refreshActiveTab();
  }

  refreshActiveTab(): void {
    switch (this.activeTab()) {
      case 'overview':
        this.loadDashboard();
        break;
      case 'users':
        this.loadUsers();
        break;
      case 'dictionary':
        this.loadWords();
        break;
      case 'challenges':
        this.loadDailyChallenges();
        break;
      case 'matches':
        this.loadMatches();
        break;
    }
  }

  loadDashboard(): void {
    this.dashboardLoading.set(true);
    this.adminService.getDashboard().subscribe({
      next: (data) => {
        this.dashboard.set(data);
        this.dashboardLoading.set(false);
      },
      error: (err) => {
        this.dashboardLoading.set(false);
        this.errorMessage.set(this.extractError(err, 'Failed to load dashboard metrics.'));
      },
    });
  }

  searchUsers(): void {
    this.usersPage = 1;
    this.loadUsers();
  }

  changeUsersPage(page: number): void {
    this.usersPage = page;
    this.loadUsers();
  }

  loadUsers(): void {
    this.usersLoading.set(true);
    this.adminService
      .getUsers({
        search: this.userSearch,
        includeDeleted: this.includeDeletedUsers,
        page: this.usersPage,
        pageSize: 20,
      })
      .subscribe({
        next: (result) => {
          this.usersResult.set(result);
          this.usersLoading.set(false);
        },
        error: (err) => {
          this.usersLoading.set(false);
          this.errorMessage.set(this.extractError(err, 'Failed to load users.'));
        },
      });
  }

  toggleUserRole(user: AdminUserDto): void {
    this.clearNotices();
    const targetRole = user.role === 'Admin' ? 'User' : 'Admin';
    this.adminService.updateUserRole(user.id, targetRole).subscribe({
      next: (updated) => {
        this.successMessage.set(`Updated role for '${updated.username}' to ${updated.role}.`);
        this.loadUsers();
      },
      error: (err) => {
        this.errorMessage.set(this.extractError(err, 'Failed to update user role.'));
      },
    });
  }

  softDeleteUser(user: AdminUserDto): void {
    this.clearNotices();
    this.adminService.softDeleteUser(user.id).subscribe({
      next: () => {
        this.successMessage.set(`Soft-deleted user '${user.username}'.`);
        this.loadUsers();
      },
      error: (err) => {
        this.errorMessage.set(this.extractError(err, 'Failed to delete user.'));
      },
    });
  }

  restoreUser(user: AdminUserDto): void {
    this.clearNotices();
    this.adminService.restoreUser(user.id).subscribe({
      next: (restored) => {
        this.successMessage.set(`Restored user '${restored.username}'.`);
        this.loadUsers();
      },
      error: (err) => {
        this.errorMessage.set(this.extractError(err, 'Failed to restore user.'));
      },
    });
  }

  searchWords(): void {
    this.wordsPage = 1;
    this.loadWords();
  }

  changeWordsPage(page: number): void {
    this.wordsPage = page;
    this.loadWords();
  }

  loadWords(): void {
    this.wordsLoading.set(true);
    const activeOnly =
      this.wordActiveFilter === 'active'
        ? true
        : this.wordActiveFilter === 'inactive'
          ? false
          : null;
    const candidatesOnly = this.wordCandidateFilter === 'candidates' ? true : null;

    this.adminService
      .getWords({
        search: this.wordSearch,
        length: this.wordLengthFilter,
        activeOnly,
        candidatesOnly,
        page: this.wordsPage,
        pageSize: 25,
      })
      .subscribe({
        next: (result) => {
          this.wordsResult.set(result);
          this.wordsLoading.set(false);
        },
        error: (err) => {
          this.wordsLoading.set(false);
          this.errorMessage.set(this.extractError(err, 'Failed to load dictionary words.'));
        },
      });
  }

  addWord(): void {
    this.clearNotices();
    const cleaned = this.newWordText.trim().toUpperCase();
    if (cleaned.length < 3 || cleaned.length > 8) {
      this.errorMessage.set('Word must be between 3 and 8 letters.');
      return;
    }

    this.adminService
      .addWord({
        text: cleaned,
        language: 'en',
        isActive: this.newWordActive,
        isAnswerCandidate: this.newWordCandidate,
      })
      .subscribe({
        next: (created) => {
          this.newWordText = '';
          this.successMessage.set(`Added word '${created.text}' (${created.length} letters).`);
          this.loadWords();
        },
        error: (err) => {
          this.errorMessage.set(this.extractError(err, 'Failed to add word.'));
        },
      });
  }

  toggleWordActive(word: AdminWordDto): void {
    this.clearNotices();
    const nextActive = !word.isActive;
    const nextCandidate = nextActive ? word.isAnswerCandidate : false;
    this.adminService
      .updateWord(word.id, { isActive: nextActive, isAnswerCandidate: nextCandidate })
      .subscribe({
        next: (updated) => {
          this.successMessage.set(
            `Updated '${updated.text}' (${updated.isActive ? 'Active' : 'Inactive'}).`
          );
          this.loadWords();
        },
        error: (err) => {
          this.errorMessage.set(this.extractError(err, 'Failed to update word.'));
        },
      });
  }

  toggleWordCandidate(word: AdminWordDto): void {
    this.clearNotices();
    const nextCandidate = !word.isAnswerCandidate;
    this.adminService
      .updateWord(word.id, { isActive: word.isActive, isAnswerCandidate: nextCandidate })
      .subscribe({
        next: (updated) => {
          this.successMessage.set(
            `Updated '${updated.text}' candidate status to ${updated.isAnswerCandidate ? 'Yes' : 'No'}.`
          );
          this.loadWords();
        },
        error: (err) => {
          this.errorMessage.set(this.extractError(err, 'Failed to update word.'));
        },
      });
  }

  deleteWord(word: AdminWordDto): void {
    this.clearNotices();
    this.adminService.deleteWord(word.id).subscribe({
      next: () => {
        this.successMessage.set(`Deleted word '${word.text}'.`);
        this.loadWords();
      },
      error: (err) => {
        this.errorMessage.set(this.extractError(err, 'Failed to delete word.'));
      },
    });
  }

  loadDailyChallenges(): void {
    this.challengesLoading.set(true);
    this.adminService.getDailyChallenges(this.challengeDate).subscribe({
      next: (list) => {
        this.challenges.set(list);
        this.challengesLoading.set(false);
      },
      error: (err) => {
        this.challengesLoading.set(false);
        this.errorMessage.set(this.extractError(err, 'Failed to load daily challenges.'));
      },
    });
  }

  generateChallenges(): void {
    this.clearNotices();
    this.challengesLoading.set(true);
    this.adminService.generateDailyChallenges(this.challengeDate).subscribe({
      next: (list) => {
        this.challenges.set(list);
        this.challengesLoading.set(false);
        this.successMessage.set(`Daily challenges ensured for ${this.challengeDate}.`);
      },
      error: (err) => {
        this.challengesLoading.set(false);
        this.errorMessage.set(this.extractError(err, 'Failed to generate daily challenges.'));
      },
    });
  }

  setDailyChallenge(): void {
    this.clearNotices();
    const wordText = this.overrideWordText.trim().toUpperCase();
    if (!wordText) {
      this.errorMessage.set('Please enter a word.');
      return;
    }

    this.adminService
      .setDailyChallenge({
        date: this.challengeDate,
        length: Number(this.overrideLength),
        language: 'en',
        wordText,
      })
      .subscribe({
        next: (saved) => {
          this.overrideWordText = '';
          this.successMessage.set(
            `Set ${saved.length}-letter challenge for ${this.challengeDate} to '${saved.wordText}'.`
          );
          this.loadDailyChallenges();
        },
        error: (err) => {
          this.errorMessage.set(this.extractError(err, 'Failed to set daily challenge.'));
        },
      });
  }

  prefillChallenge(challenge: AdminDailyChallengeDto): void {
    this.overrideLength = challenge.length;
    this.overrideWordText = challenge.wordText;
  }

  formatSolveRate(attempts: number, solved: number): string {
    if (attempts <= 0) return '—';
    return `${Math.round((solved / attempts) * 100)}%`;
  }

  filterMatches(): void {
    this.matchesPage = 1;
    this.loadMatches();
  }

  changeMatchesPage(page: number): void {
    this.matchesPage = page;
    this.loadMatches();
  }

  loadMatches(): void {
    this.matchesLoading.set(true);
    const status = this.matchStatusFilter ? this.matchStatusFilter : null;
    this.adminService
      .getMatches({
        status,
        page: this.matchesPage,
        pageSize: 20,
      })
      .subscribe({
        next: (result) => {
          this.matchesResult.set(result);
          this.matchesLoading.set(false);
        },
        error: (err) => {
          this.matchesLoading.set(false);
          this.errorMessage.set(this.extractError(err, 'Failed to load matches.'));
        },
      });
  }

  cancelMatch(match: AdminMatchDto): void {
    this.clearNotices();
    this.adminService.cancelMatch(match.roomCode).subscribe({
      next: (updated) => {
        this.successMessage.set(`Cancelled match room '${updated.roomCode}'.`);
        this.loadMatches();
      },
      error: (err) => {
        this.errorMessage.set(this.extractError(err, 'Failed to cancel match.'));
      },
    });
  }

  private clearNotices(): void {
    this.errorMessage.set('');
    this.successMessage.set('');
  }

  private extractError(err: any, fallback: string): string {
    return err?.error?.message || err?.error?.Message || fallback;
  }
}
