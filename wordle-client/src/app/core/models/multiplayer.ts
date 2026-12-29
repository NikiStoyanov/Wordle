import { LetterEvaluation, LetterState, PreviousGuessDto } from './game';

export type MatchStatus = 'Waiting' | 'InProgress' | 'Finished' | 'Cancelled';

export interface CreateMatchDto {
  length?: number;
  language?: string;
}

export interface SubmitMatchGuessDto {
  guess: string;
}

export interface MatchStateDto {
  roomCode: string;
  wordLength: number;
  language: string;
  status: MatchStatus;
  hostId: number;
  hostUsername: string;
  guestId?: number | null;
  guestUsername?: string | null;
  winnerId?: number | null;
  isDraw: boolean;
  isCurrentUserHost: boolean;
  mySolved: boolean;
  myFinished: boolean;
  myGuesses: PreviousGuessDto[];
  opponentProgress: (LetterState | number | string)[][];
  opponentSolved: boolean;
  opponentFinished: boolean;
  correctWord?: string | null;
  createdAtUtc: string;
  startedAtUtc?: string | null;
  finishedAtUtc?: string | null;
  rematchRoomCode?: string | null;
}

export interface MatchGuessResultDto {
  roomCode: string;
  isWon: boolean;
  playerFinished: boolean;
  status: MatchStatus;
  winnerId?: number | null;
  isDraw: boolean;
  evaluations: LetterEvaluation[];
  opponentRowStates: (LetterState | number | string)[];
  attemptsUsed: number;
  correctWord?: string | null;
}

export interface PlayerJoinedEvent {
  roomCode: string;
  guestId: number;
  guestUsername: string;
  status: MatchStatus;
  startedAtUtc?: string | null;
}

export interface OpponentProgressEvent {
  roomCode: string;
  playerId: number;
  rowStates: (LetterState | number | string)[];
  attemptsUsed: number;
  playerFinished: boolean;
  isWon: boolean;
}

export interface MatchFinishedEvent {
  roomCode: string;
  status: MatchStatus;
  winnerId?: number | null;
  isDraw: boolean;
  correctWord?: string | null;
}

export interface RematchCreatedEvent {
  rematchRoomCode: string;
  initiatedByUserId: number;
}
