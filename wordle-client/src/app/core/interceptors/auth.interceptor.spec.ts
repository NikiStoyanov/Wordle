import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { vi } from 'vitest';
import { authInterceptor } from './auth.interceptor';
import { AuthService } from '../services/auth.service';

describe('authInterceptor', () => {
  let http: HttpClient;
  let httpTesting: HttpTestingController;
  let authService: AuthService;

  beforeEach(() => {
    localStorage.clear();
    const fakePayload = btoa(JSON.stringify({ sub: '1', unique_name: 'alice', exp: 9999999999 }));
    localStorage.setItem('wordle_jwt_token', `header.${fakePayload}.sig`);

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });

    http = TestBed.inject(HttpClient);
    httpTesting = TestBed.inject(HttpTestingController);
    authService = TestBed.inject(AuthService);
  });

  afterEach(() => {
    httpTesting.verify();
    localStorage.clear();
  });

  it('should attach Authorization Bearer header when token is present', () => {
    http.get('/api/game/today').subscribe();
    const req = httpTesting.expectOne('/api/game/today');
    expect(req.request.headers.get('Authorization')).toContain('Bearer ');
    req.flush({});
  });

  it('should logout on 401 from protected game endpoint', () => {
    const logoutSpy = vi.spyOn(authService, 'logout');

    http.get('/api/game/today').subscribe({ error: () => {} });
    const req = httpTesting.expectOne('/api/game/today');
    req.flush({ message: 'Unauthorized' }, { status: 401, statusText: 'Unauthorized' });

    expect(logoutSpy).toHaveBeenCalledTimes(1);
  });

  it('should NOT logout on 401 from /auth/password or /auth/login', () => {
    const logoutSpy = vi.spyOn(authService, 'logout');

    http.put('/api/auth/password', {}).subscribe({ error: () => {} });
    const passReq = httpTesting.expectOne('/api/auth/password');
    passReq.flush({ message: 'Wrong password' }, { status: 401, statusText: 'Unauthorized' });

    http.post('/api/auth/login', {}).subscribe({ error: () => {} });
    const loginReq = httpTesting.expectOne('/api/auth/login');
    loginReq.flush({ message: 'Invalid credentials' }, { status: 401, statusText: 'Unauthorized' });

    expect(logoutSpy).not.toHaveBeenCalled();
  });
});
