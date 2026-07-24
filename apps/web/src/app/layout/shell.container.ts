import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { Router } from '@angular/router';
import { AppShellComponent } from '@language-learning-platform/web-ui';
import {
  AuthApiService,
  AuthStore,
} from '@language-learning-platform/web-data-access';
import { ThemeService } from '../core/theme.service';

@Component({
  selector: 'llp-shell-container',
  standalone: true,
  imports: [AppShellComponent],
  template: `
    <llp-app-shell
      [displayName]="displayName()"
      [role]="role()"
      [theme]="themeService.theme()"
      (logout)="onLogout()"
      (themeToggle)="themeService.toggle()"
    ></llp-app-shell>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ShellContainer {
  private readonly authStore = inject(AuthStore);
  private readonly authApi = inject(AuthApiService);
  private readonly router = inject(Router);
  protected readonly themeService = inject(ThemeService);

  protected readonly displayName = computed(
    () =>
      this.authStore.currentUser()?.displayName ??
      this.authStore.currentUser()?.username ??
      null,
  );
  protected readonly role = computed(
    () => this.authStore.currentUser()?.role ?? 'STUDENT',
  );

  async onLogout(): Promise<void> {
    await this.authApi.logout();
    await this.router.navigate(['/login']);
  }
}
