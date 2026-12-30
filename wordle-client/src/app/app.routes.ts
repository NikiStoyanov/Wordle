import { Routes } from '@angular/router';
import { Board } from './features/game/board/board';
import { Login } from './features/auth/login/login';
import { Register } from './features/auth/register/register';
import { Profile } from './features/profile/profile';
import { MultiplayerLobby } from './features/multiplayer/lobby/multiplayer-lobby';
import { MultiplayerRoom } from './features/multiplayer/room/multiplayer-room';
import { NotFound } from './features/not-found/not-found';
import { adminGuard, authGuard, guestGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  { path: '', component: Board },
  { path: 'login', component: Login, canActivate: [guestGuard] },
  { path: 'register', component: Register, canActivate: [guestGuard] },
  { path: 'profile', component: Profile, canActivate: [authGuard] },
  { path: 'multiplayer', component: MultiplayerLobby, canActivate: [authGuard] },
  { path: 'multiplayer/:roomCode', component: MultiplayerRoom, canActivate: [authGuard] },
  {
    path: 'admin',
    canMatch: [adminGuard],
    loadComponent: () => import('./features/admin/admin').then((m) => m.Admin),
  },
  { path: '**', component: NotFound },
];
