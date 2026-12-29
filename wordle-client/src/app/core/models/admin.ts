import { UserRole } from './auth';

export interface PagedResultDto<T> {
  items: T[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface WordLengthBreakdownDto {
  length: number;
  totalWords: number;
  activeWords: number;
  answerCandidates: number;
}

export interface AdminDashboardDto {
  totalUsers: number;
  activeUsers: number;
  deletedUsers: number;
  adminUsers: number;
  totalWords: number;
  activeWords: number;
  answerCandidateWords: number;
  totalDailyAttempts: number;
  totalPracticeGames: number;
  activeMultiplayerMatches: number;
  totalMultiplayerMatches: number;
  wordsByLength: WordLengthBreakdownDto[];
}

export interface AdminUserDto {
  id: number;
  username: string;
  role: UserRole;
  isDeleted: boolean;
  totalGamesPlayed: number;
  totalGamesWon: number;
  maxStreak: number;
}

export interface AdminWordDto {
  id: number;
  text: string;
  length: number;
  language: string;
  isActive: boolean;
  isAnswerCandidate: boolean;
}

export interface CreateWordDto {
  text: string;
  language: string;
  isActive: boolean;
  isAnswerCandidate: boolean;
}

export interface UpdateWordDto {
  isActive: boolean;
  isAnswerCandidate: boolean;
}

export interface AdminDailyChallengeDto {
  id: number;
  date: string;
  length: number;
  language: string;
  wordId: number;
  wordText: string;
  attemptsCount: number;
  solvedCount: number;
}

export interface SetDailyChallengeDto {
  date: string;
  length: number;
  language: string;
  wordText: string;
}

export type MatchStatus = 'Waiting' | 'InProgress' | 'Finished' | 'Cancelled';

export interface AdminMatchDto {
  roomCode: string;
  wordLength: number;
  language: string;
  status: MatchStatus;
  hostUsername: string;
  guestUsername: string | null;
  targetWord: string;
  winnerId: number | null;
  createdAtUtc: string;
  finishedAtUtc: string | null;
}
