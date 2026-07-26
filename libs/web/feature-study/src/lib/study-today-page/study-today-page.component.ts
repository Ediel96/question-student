import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import {
  SelectedLanguageStore,
  StudyApiService,
  type StudyMode,
  type StudyToday,
} from '@language-learning-platform/web-data-access';
import { EmptyStateComponent } from '@language-learning-platform/web-ui';

@Component({
  selector: 'llp-study-today-page',
  standalone: true,
  imports: [
    MatButtonModule,
    MatFormFieldModule,
    MatProgressBarModule,
    MatSelectModule,
    EmptyStateComponent,
  ],
  templateUrl: './study-today-page.component.html',
  styleUrl: './study-today-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StudyTodayPageComponent implements OnInit {
  private readonly studyApi = inject(StudyApiService);
  private readonly router = inject(Router);
  protected readonly languageStore = inject(SelectedLanguageStore);

  protected readonly loading = signal(true);
  protected readonly loadError = signal(false);
  protected readonly today = signal<StudyToday | null>(null);

  async ngOnInit(): Promise<void> {
    await this.languageStore.ensureLoaded();
    await this.load();
  }

  async onLanguageChange(languageId: number): Promise<void> {
    this.languageStore.select(languageId);
    await this.load();
  }

  async startStudying(
    wordId?: number,
    mode: StudyMode = 'balanced',
  ): Promise<void> {
    const languageId = this.languageStore.selectedLanguageId();
    if (!languageId) return;
    await this.router.navigate(['/study/exercise'], {
      queryParams: {
        languageId,
        wordId: wordId ?? undefined,
        mode: wordId ? undefined : mode,
      },
    });
  }

  private async load(): Promise<void> {
    const languageId = this.languageStore.selectedLanguageId();
    if (!languageId) {
      this.loading.set(false);
      return;
    }
    this.loading.set(true);
    this.loadError.set(false);
    try {
      this.today.set(await this.studyApi.today(languageId));
    } catch {
      this.loadError.set(true);
      this.today.set(null);
    } finally {
      this.loading.set(false);
    }
  }
}
