import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import {
  AuthStore,
  type DashboardSummary,
  type Goal,
  GoalsApiService,
  ProgressApiService,
  SelectedLanguageStore,
  StudyApiService,
  type StudyToday,
  type TimelinePoint,
} from '@language-learning-platform/web-data-access';
import { EmptyStateComponent } from '@language-learning-platform/web-ui';

@Component({
  selector: 'llp-dashboard-page',
  standalone: true,
  imports: [
    DatePipe,
    RouterLink,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatSelectModule,
    MatProgressBarModule,
    EmptyStateComponent,
  ],
  templateUrl: './dashboard-page.component.html',
  styleUrl: './dashboard-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardPageComponent implements OnInit {
  private readonly progressApi = inject(ProgressApiService);
  private readonly goalsApi = inject(GoalsApiService);
  private readonly studyApi = inject(StudyApiService);
  protected readonly authStore = inject(AuthStore);
  protected readonly languageStore = inject(SelectedLanguageStore);

  protected readonly loading = signal(true);
  protected readonly loadError = signal(false);
  protected readonly dashboard = signal<DashboardSummary | null>(null);
  protected readonly timeline = signal<TimelinePoint[]>([]);
  protected readonly activeGoal = signal<Goal | null>(null);
  protected readonly studyToday = signal<StudyToday | null>(null);

  protected readonly greeting = computed(() => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  });

  protected readonly goalProgressPercent = computed(() => {
    const goal = this.activeGoal();
    const summary = this.dashboard();
    if (!goal || !summary || goal.targetWordCount === 0) return 0;
    return Math.min(
      100,
      Math.round((summary.masteredWords / goal.targetWordCount) * 1000) / 10,
    );
  });

  protected readonly recentTimeline = computed(() =>
    this.timeline().slice(-5).reverse(),
  );

  async ngOnInit(): Promise<void> {
    await this.languageStore.ensureLoaded();
    await this.loadForSelectedLanguage();
  }

  async onLanguageChange(languageId: number): Promise<void> {
    this.languageStore.select(languageId);
    await this.loadForSelectedLanguage();
  }

  private async loadForSelectedLanguage(): Promise<void> {
    const languageId = this.languageStore.selectedLanguageId();
    if (!languageId) {
      this.loading.set(false);
      return;
    }

    this.loading.set(true);
    this.loadError.set(false);
    try {
      const [dashboard, timeline, goals, studyToday] = await Promise.all([
        this.progressApi.dashboard(languageId),
        this.progressApi.timeline(languageId),
        this.goalsApi.findMany(languageId),
        this.studyApi.today(languageId),
      ]);
      this.dashboard.set(dashboard);
      this.timeline.set(timeline);
      this.activeGoal.set(
        goals.find((goal) => goal.status === 'active') ?? goals[0] ?? null,
      );
      this.studyToday.set(studyToday);
    } catch {
      this.loadError.set(true);
      this.dashboard.set(null);
      this.timeline.set([]);
      this.activeGoal.set(null);
      this.studyToday.set(null);
    } finally {
      this.loading.set(false);
    }
  }
}
