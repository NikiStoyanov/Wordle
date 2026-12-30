import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter, Router, UrlTree } from '@angular/router';
import { vi } from 'vitest';
import { authGuard, guestGuard, adminGuard } from './auth.guard';
import { AuthService } from '../services/auth.service';

describe('Auth Guards', () => {
  let authService: AuthService;
  let router: Router;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideRouter([])],
    });
    authService = TestBed.inject(AuthService);
    router = TestBed.inject(Router);
  });

  it('authGuard redirects unauthenticated users to /login', () => {
    vi.spyOn(authService, 'isAuthenticated').mockReturnValue(false);
    const result = TestBed.runInInjectionContext(() => authGuard({} as any, {} as any));
    expect(result instanceof UrlTree).toBe(true);
    expect(router.serializeUrl(result as UrlTree)).toBe('/login');
  });

  it('guestGuard redirects authenticated users to /', () => {
    vi.spyOn(authService, 'isAuthenticated').mockReturnValue(true);
    const result = TestBed.runInInjectionContext(() => guestGuard({} as any, {} as any));
    expect(result instanceof UrlTree).toBe(true);
    expect(router.serializeUrl(result as UrlTree)).toBe('/');
  });

  it('adminGuard matches route for authenticated admin users', () => {
    vi.spyOn(authService, 'isAuthenticated').mockReturnValue(true);
    vi.spyOn(authService, 'isAdmin').mockReturnValue(true);
    const result = TestBed.runInInjectionContext(() => adminGuard({} as any, [], {} as any));
    expect(result).toBe(true);
  });

  it('adminGuard returns false for non-admin authenticated users so wildcard 404 handles /admin', () => {
    vi.spyOn(authService, 'isAuthenticated').mockReturnValue(true);
    vi.spyOn(authService, 'isAdmin').mockReturnValue(false);
    const result = TestBed.runInInjectionContext(() => adminGuard({} as any, [], {} as any));
    expect(result).toBe(false);
  });

  it('adminGuard returns false for unauthenticated users so wildcard 404 handles /admin', () => {
    vi.spyOn(authService, 'isAuthenticated').mockReturnValue(false);
    const result = TestBed.runInInjectionContext(() => adminGuard({} as any, [], {} as any));
    expect(result).toBe(false);
  });
});
