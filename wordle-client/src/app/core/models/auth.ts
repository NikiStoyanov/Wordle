import { UserStatsDto } from './game';

export interface LoginDto {
  username: string;
  password: string;
}

export interface RegisterDto {
  username: string;
  password: string;
}

export interface AuthResponse {
  token: string;
  message?: string;
}

export type UserRole = 'User' | 'Admin';

export interface UserSession {
  id: number;
  username: string;
  role?: UserRole;
}

export interface UserProfile {
  id: number;
  username: string;
  role?: UserRole;
  preferredLanguage?: string;
  currentStreak: number;
  maxStreak: number;
  totalGamesPlayed: number;
  totalGamesWon: number;
  statsByLength?: UserStatsDto[];
}

export interface UpdateUsernameDto {
  username: string;
}

export interface ChangePasswordDto {
  currentPassword: string;
  newPassword: string;
}

export interface DeleteAccountDto {
  password: string;
}
