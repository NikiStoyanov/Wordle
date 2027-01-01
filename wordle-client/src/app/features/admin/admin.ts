import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminService } from '../../core/services/admin.service';
import { AuthService } from '../../core/services/auth.service';
import { I18nService, SupportedLanguage } from '../../core/services/i18n.service';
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

export interface PendingAdminConfirm {
  message: string;
  onConfirm: () => void;
}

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
  readonly i18n = inject(I18nService);
  readonly t = this.i18n.translations;

  readonly currentUser = this.authService.currentUser;
  readonly activeTab = signal<AdminTab>('overview');
  readonly errorMessage = signal('');
  readonly successMessage = signal('');
  readonly pendingConfirm = signal<PendingAdminConfirm | null>(null);

  selectedLanguage: SupportedLanguage = this.i18n.language();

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

  onLanguageFilterChange(): void {
    this.wordsPage = 1;
    this.clearNotices();
    this.refreshActiveTab();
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
    this.adminService.getDashboard(this.selectedLanguage).subscribe({
      next: (data) => {
        this.dashboard.set(data);
        this.dashboardLoading.set(false);
      },
      error: (err) => {
        this.dashboardLoading.set(false);
        this.errorMessage.set(this.i18n.translateError(err, this.t().admin.errLoadDashboard));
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
          this.errorMessage.set(this.i18n.translateError(err, this.t().admin.errLoadUsers));
        },
      });
  }

  toggleUserRole(user: AdminUserDto): void {
    this.clearNotices();
    const targetRole = user.role === 'Admin' ? 'User' : 'Admin';
    this.adminService.updateUserRole(user.id, targetRole).subscribe({
      next: (updated) => {
        this.successMessage.set(
          this.i18n.format(this.t().admin.msgRoleUpdated, {
            username: updated.username,
            role: updated.role,
          })
        );
        this.loadUsers();
      },
      error: (err) => {
        this.errorMessage.set(this.i18n.translateError(err, this.t().admin.errUpdateRole));
      },
    });
  }

  softDeleteUser(user: AdminUserDto): void {
    this.clearNotices();
    this.adminService.softDeleteUser(user.id).subscribe({
      next: () => {
        this.successMessage.set(
          this.i18n.format(this.t().admin.msgUserDeleted, { username: user.username })
        );
        this.loadUsers();
      },
      error: (err) => {
        this.errorMessage.set(this.i18n.translateError(err, this.t().admin.errDeleteUser));
      },
    });
  }

  restoreUser(user: AdminUserDto): void {
    this.clearNotices();
    this.adminService.restoreUser(user.id).subscribe({
      next: (restored) => {
        this.successMessage.set(
          this.i18n.format(this.t().admin.msgUserRestored, { username: restored.username })
        );
        this.loadUsers();
      },
      error: (err) => {
        this.errorMessage.set(this.i18n.translateError(err, this.t().admin.errRestoreUser));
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
        language: this.selectedLanguage,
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
          this.errorMessage.set(this.i18n.translateError(err, this.t().admin.errLoadWords));
        },
      });
  }

  addWord(): void {
    this.clearNotices();
    const cleaned = this.newWordText.trim().toUpperCase();
    if (cleaned.length < 3 || cleaned.length > 8) {
      this.errorMessage.set(this.t().admin.errWordLength);
      return;
    }

    this.adminService
      .addWord({
        text: cleaned,
        language: this.selectedLanguage,
        isActive: this.newWordActive,
        isAnswerCandidate: this.newWordCandidate,
      })
      .subscribe({
        next: (created) => {
          this.newWordText = '';
          this.successMessage.set(
            this.i18n.format(this.t().admin.msgWordAdded, { word: created.text })
          );
          this.loadWords();
        },
        error: (err) => {
          this.errorMessage.set(this.i18n.translateError(err, this.t().admin.errAddWord));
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
            this.i18n.format(this.t().admin.msgWordUpdated, { word: updated.text })
          );
          this.loadWords();
        },
        error: (err) => {
          this.errorMessage.set(this.i18n.translateError(err, this.t().admin.errUpdateWord));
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
            this.i18n.format(this.t().admin.msgWordUpdated, { word: updated.text })
          );
          this.loadWords();
        },
        error: (err) => {
          this.errorMessage.set(this.i18n.translateError(err, this.t().admin.errUpdateWord));
        },
      });
  }

  deleteWord(word: AdminWordDto): void {
    this.clearNotices();
    this.adminService.deleteWord(word.id).subscribe({
      next: () => {
        this.successMessage.set(
          this.i18n.format(this.t().admin.msgWordDeleted, { word: word.text })
        );
        this.loadWords();
      },
      error: (err) => {
        this.errorMessage.set(this.i18n.translateError(err, this.t().admin.errDeleteWord));
      },
    });
  }

  loadDailyChallenges(): void {
    this.challengesLoading.set(true);
    this.adminService.getDailyChallenges(this.challengeDate, this.selectedLanguage).subscribe({
      next: (list) => {
        this.challenges.set(list);
        this.challengesLoading.set(false);
      },
      error: (err) => {
        this.challengesLoading.set(false);
        this.errorMessage.set(this.i18n.translateError(err, this.t().admin.errLoadChallenges));
      },
    });
  }

  generateChallenges(): void {
    this.clearNotices();
    this.challengesLoading.set(true);
    this.adminService.generateDailyChallenges(this.challengeDate, this.selectedLanguage).subscribe({
      next: (list) => {
        this.challenges.set(list);
        this.challengesLoading.set(false);
        this.successMessage.set(
          this.i18n.format(this.t().admin.msgChallengesGenerated, { date: this.challengeDate })
        );
      },
      error: (err) => {
        this.challengesLoading.set(false);
        this.errorMessage.set(this.i18n.translateError(err, this.t().admin.errGenerateChallenges));
      },
    });
  }

  setDailyChallenge(): void {
    this.clearNotices();
    const wordText = this.overrideWordText.trim().toUpperCase();
    if (!wordText || wordText.length !== Number(this.overrideLength)) {
      this.errorMessage.set(
        this.i18n.format(this.t().admin.errOverrideLength, { length: this.overrideLength })
      );
      return;
    }

    this.adminService
      .setDailyChallenge({
        date: this.challengeDate,
        length: Number(this.overrideLength),
        language: this.selectedLanguage,
        wordText,
      })
      .subscribe({
        next: (saved) => {
          this.overrideWordText = '';
          this.successMessage.set(
            this.i18n.format(this.t().admin.msgChallengeSet, {
              length: saved.length,
              date: this.challengeDate,
              word: saved.wordText,
            })
          );
          this.loadDailyChallenges();
        },
        error: (err) => {
          this.errorMessage.set(this.i18n.translateError(err, this.t().admin.errSetChallenge));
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

  formatMatchStatus(status: MatchStatus): string {
    switch (status) {
      case 'Waiting':
        return this.t().admin.statusWaiting;
      case 'InProgress':
        return this.t().admin.statusInProgress;
      case 'Finished':
        return this.t().admin.statusFinished;
      case 'Cancelled':
        return this.t().admin.statusCancelled;
      default:
        return status;
    }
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
          this.errorMessage.set(this.i18n.translateError(err, this.t().admin.errLoadMatches));
        },
      });
  }

  cancelMatch(match: AdminMatchDto): void {
    this.clearNotices();
    this.adminService.cancelMatch(match.roomCode).subscribe({
      next: (updated) => {
        this.successMessage.set(
          this.i18n.format(this.t().admin.msgMatchCancelled, { roomCode: updated.roomCode })
        );
        this.loadMatches();
      },
      error: (err) => {
        this.errorMessage.set(this.i18n.translateError(err, this.t().admin.errCancelMatch));
      },
    });
  }

  requestSoftDeleteUser(user: AdminUserDto): void {
    this.pendingConfirm.set({
      message: this.i18n.format(this.t().admin.confirmDeleteUser, { username: user.username }),
      onConfirm: () => this.softDeleteUser(user),
    });
  }

  requestDeleteWord(word: AdminWordDto): void {
    this.pendingConfirm.set({
      message: this.i18n.format(this.t().admin.confirmDeleteWord, { word: word.text }),
      onConfirm: () => this.deleteWord(word),
    });
  }

  requestCancelMatch(match: AdminMatchDto): void {
    this.pendingConfirm.set({
      message: this.i18n.format(this.t().admin.confirmCancelMatch, { roomCode: match.roomCode }),
      onConfirm: () => this.cancelMatch(match),
    });
  }

  confirmPendingAction(): void {
    const current = this.pendingConfirm();
    this.pendingConfirm.set(null);
    current?.onConfirm();
  }

  dismissPendingAction(): void {
    this.pendingConfirm.set(null);
  }

  private clearNotices(): void {
    this.errorMessage.set('');
    this.successMessage.set('');
  }
}
