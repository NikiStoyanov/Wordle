import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';

const NON_SESSION_401_ENDPOINTS = ['/auth/login', '/auth/register', '/auth/password'];

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);
  const token = authService.token();

  let authReq = req;
  if (token) {
    authReq = req.clone({
      setHeaders: {
        Authorization: `Bearer ${token}`,
      },
    });
  }

  return next(authReq).pipe(
    catchError((error: HttpErrorResponse) => {
      const isNonSessionEndpoint = NON_SESSION_401_ENDPOINTS.some((endpoint) =>
        req.url.toLowerCase().includes(endpoint)
      );
      if (error.status === 401 && !isNonSessionEndpoint && authService.isAuthenticated()) {
        authService.logout();
      }
      return throwError(() => error);
    })
  );
};
