import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatListModule } from '@angular/material/list';
import { MatSelectModule } from '@angular/material/select';
import {
  AuthApiService,
  AuthStore,
  type Language,
  LanguagesApiService,
} from '@language-learning-platform/web-data-access';
import type { SessionSummary } from '@language-learning-platform/shared-api-contracts';
import {
  PASSWORD_MIN_LENGTH,
  PASSWORD_STRENGTH_PATTERN,
} from '@language-learning-platform/shared-validation';

@Component({
  selector: 'llp-profile-page',
  standalone: true,
  imports: [
    DatePipe,
    ReactiveFormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatListModule,
    MatSelectModule,
  ],
  templateUrl: './profile-page.component.html',
  styleUrl: './profile-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProfilePageComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly authApi = inject(AuthApiService);
  private readonly languagesApi = inject(LanguagesApiService);
  private readonly router = inject(Router);
  protected readonly authStore = inject(AuthStore);

  protected readonly languages = signal<Language[]>([]);
  protected readonly sessions = signal<SessionSummary[]>([]);
  protected readonly profileSaved = signal(false);
  protected readonly passwordSaved = signal(false);
  protected readonly passwordError = signal<string | null>(null);

  protected readonly profileForm = this.fb.nonNullable.group({
    displayName: [''],
    nativeLanguageId: [null as number | null],
  });

  protected readonly passwordForm = this.fb.nonNullable.group({
    currentPassword: ['', Validators.required],
    newPassword: [
      '',
      [Validators.required, Validators.minLength(PASSWORD_MIN_LENGTH), Validators.pattern(PASSWORD_STRENGTH_PATTERN)],
    ],
  });

  async ngOnInit(): Promise<void> {
    const user = this.authStore.currentUser();
    if (user) {
      this.profileForm.patchValue({
        displayName: user.displayName ?? '',
        nativeLanguageId: user.nativeLanguageId,
      });
    }
    this.languages.set(await this.languagesApi.listAll());
    await this.loadSessions();
  }

  async saveProfile(): Promise<void> {
    if (this.profileForm.invalid) return;
    const raw = this.profileForm.getRawValue();
    await this.authApi.updateProfile({
      displayName: raw.displayName || undefined,
      nativeLanguageId: raw.nativeLanguageId ?? undefined,
    });
    this.profileSaved.set(true);
    setTimeout(() => this.profileSaved.set(false), 2000);
  }

  async changePassword(): Promise<void> {
    if (this.passwordForm.invalid) {
      this.passwordForm.markAllAsTouched();
      return;
    }
    this.passwordError.set(null);
    try {
      await this.authApi.changePassword(this.passwordForm.getRawValue());
      this.passwordForm.reset();
      this.passwordSaved.set(true);
      setTimeout(() => this.passwordSaved.set(false), 2000);
    } catch (error) {
      const message =
        error instanceof HttpErrorResponse
          ? ((error.error as { message?: string } | null)?.message ?? 'Could not change password.')
          : 'Could not change password.';
      this.passwordError.set(message);
    }
  }

  async revokeSession(session: SessionSummary): Promise<void> {
    await this.authApi.revokeSession(session.id);
    await this.loadSessions();
  }

  async logoutAllDevices(): Promise<void> {
    await this.authApi.logoutAll();
    await this.router.navigate(['/login']);
  }

  private async loadSessions(): Promise<void> {
    this.sessions.set(await this.authApi.listSessions());
  }
}
