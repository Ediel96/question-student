import { provideZonelessChangeDetection } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { AuthApiService } from '@language-learning-platform/web-data-access';
import { LoginPageComponent } from './login-page.component';

describe('LoginPageComponent', () => {
  let fixture: ComponentFixture<LoginPageComponent>;
  let component: LoginPageComponent;
  let authApi: { login: jest.Mock };
  let router: Router;

  beforeEach(async () => {
    authApi = { login: jest.fn() };

    await TestBed.configureTestingModule({
      imports: [LoginPageComponent],
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([]),
        { provide: AuthApiService, useValue: authApi },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(LoginPageComponent);
    component = fixture.componentInstance;
    router = TestBed.inject(Router);
    jest.spyOn(router, 'navigate').mockResolvedValue(true);
    fixture.detectChanges();
  });

  it('does not submit an invalid form', async () => {
    await component.submit();
    expect(authApi.login).not.toHaveBeenCalled();
    expect(component['form'].touched).toBe(true);
  });

  it.each([
    ['STUDENT', '/dashboard'],
    ['TEACHER', '/workspace'],
    ['ADMIN', '/workspace'],
  ] as const)('navigates %s to %s after login', async (role, destination) => {
    authApi.login.mockResolvedValue({ accessToken: 'x', user: { role } });
    component['form'].setValue({
      email: 'student01@example.com',
      password: 'Sm0keTest!',
      rememberMe: false,
    });

    await component.submit();

    expect(authApi.login).toHaveBeenCalledWith({
      email: 'student01@example.com',
      password: 'Sm0keTest!',
      rememberMe: false,
    });
    expect(router.navigate).toHaveBeenCalledWith([destination]);
  });

  it('shows a friendly message when login fails', async () => {
    const { HttpErrorResponse } = await import('@angular/common/http');
    authApi.login.mockRejectedValue(
      new HttpErrorResponse({
        error: { message: 'Invalid email or password.' },
        status: 401,
      }),
    );

    component['form'].setValue({
      email: 'student01@example.com',
      password: 'wrong',
      rememberMe: false,
    });
    await component.submit();

    expect(component['errorMessage']()).toBe('Invalid email or password.');
  });
});
