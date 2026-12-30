import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { vi } from 'vitest';
import { NotFound } from './not-found';
import { routes } from '../../app.routes';
import { AuthService } from '../../core/services/auth.service';

describe('NotFound Component & 404 Routing', () => {
  it('should render 404 heading and link back to home', async () => {
    await TestBed.configureTestingModule({
      imports: [NotFound],
      providers: [provideRouter([])],
    }).compileComponents();

    const fixture: ComponentFixture<NotFound> = TestBed.createComponent(NotFound);
    fixture.detectChanges();
    await fixture.whenStable();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Page Not Found');
    expect(el.querySelector('a.home-btn')?.getAttribute('href')).toBe('/');
  });

  it('should render NotFound page for /admin when user is not an admin', async () => {
    await TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideRouter(routes)],
    }).compileComponents();

    const authService = TestBed.inject(AuthService);
    vi.spyOn(authService, 'isAuthenticated').mockReturnValue(true);
    vi.spyOn(authService, 'isAdmin').mockReturnValue(false);

    const harness = await RouterTestingHarness.create();
    const instance = await harness.navigateByUrl('/admin', NotFound);

    expect(instance).toBeInstanceOf(NotFound);
    expect(TestBed.inject(Router).url).toBe('/admin');
  });

  it('should render NotFound page for unknown routes', async () => {
    await TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideRouter(routes)],
    }).compileComponents();

    const harness = await RouterTestingHarness.create();
    const instance = await harness.navigateByUrl('/does-not-exist', NotFound);

    expect(instance).toBeInstanceOf(NotFound);
    expect(TestBed.inject(Router).url).toBe('/does-not-exist');
  });
});
