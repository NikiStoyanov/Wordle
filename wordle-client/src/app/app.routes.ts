import { Routes } from '@angular/router';
import { Board } from './features/game/board/board';
import { adminGuard, authGuard, guestGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  { path: '', component: Board },
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/login/login').then((m) => m.Login),
  },
  {
    path: 'register',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/register/register').then((m) => m.Register),
  },
  {
    path: 'profile',
    canActivate: [authGuard],
    loadComponent: () => import('./features/profile/profile').then((m) => m.Profile),
  },
  {
    path: 'multiplayer',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/multiplayer/lobby/multiplayer-lobby').then((m) => m.MultiplayerLobby),
  },
  {
    path: 'multiplayer/:roomCode',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/multiplayer/room/multiplayer-room').then((m) => m.MultiplayerRoom),
  },
  {
    path: 'admin',
    canMatch: [adminGuard],
    loadComponent: () => import('./features/admin/admin').then((m) => m.Admin),
  },
  {
    path: '**',
    loadComponent: () => import('./features/not-found/not-found').then((m) => m.NotFound),
  },
];
