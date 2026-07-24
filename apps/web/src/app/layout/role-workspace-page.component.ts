import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { AuthStore } from '@language-learning-platform/web-data-access';

@Component({
  selector: 'llp-role-workspace-page',
  standalone: true,
  imports: [MatCardModule, MatIconModule],
  template: `
    <section aria-labelledby="workspace-title">
      <mat-card appearance="outlined">
        <mat-card-header>
          <mat-icon mat-card-avatar aria-hidden="true">{{
            role() === 'ADMIN' ? 'admin_panel_settings' : 'school'
          }}</mat-icon>
          <mat-card-title id="workspace-title">{{ title() }}</mat-card-title>
          <mat-card-subtitle>{{ role() }}</mat-card-subtitle>
        </mat-card-header>
        <mat-card-content>
          <p>{{ description() }}</p>
        </mat-card-content>
      </mat-card>
    </section>
  `,
  styles: `
    section {
      max-width: 48rem;
      margin: 0 auto;
    }

    mat-card {
      border-radius: var(--llp-radius-lg);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RoleWorkspacePageComponent {
  private readonly authStore = inject(AuthStore);
  protected readonly role = computed(
    () => this.authStore.currentUser()?.role ?? 'TEACHER',
  );
  protected readonly title = computed(() =>
    this.role() === 'ADMIN' ? 'Administration workspace' : 'Teacher workspace',
  );
  protected readonly description = computed(() =>
    this.role() === 'ADMIN'
      ? 'Manage users, roles, learning content, and global system settings.'
      : 'Review assigned students, learning progress, classes, and activities.',
  );
}
