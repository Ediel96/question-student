import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { BaseChartDirective } from 'ng2-charts';
import type { ChartConfiguration } from 'chart.js';
import {
  AuthStore,
  type DashboardSummary,
  type Goal,
  GoalsApiService,
  ProgressApiService,
  SelectedLanguageStore,
  type TimelinePoint,
} from '@language-learning-platform/web-data-access';
import { StatCardComponent, EmptyStateComponent } from '@language-learning-platform/web-ui';

@Component({
  selector: 'llp-dashboard-page',
  standalone: true,
  imports: [
    DecimalPipe,
    RouterLink,
    MatButtonModule,
    MatFormFieldModule,
    MatSelectModule,
    MatProgressBarModule,
    BaseChartDirective,
    StatCardComponent,
    EmptyStateComponent,
  ],
  templateUrl: './dashboard-page.component.html',
  styleUrl: './dashboard-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardPageComponent implements OnInit {
  private readonly progressApi = inject(ProgressApiService);
  private readonly goalsApi = inject(GoalsApiService);
  protected readonly authStore = inject(AuthStore);
  protected readonly languageStore = inject(SelectedLanguageStore);

  protected readonly loading = signal(true);
  protected readonly dashboard = signal<DashboardSummary | null>(null);
  protected readonly timeline = signal<TimelinePoint[]>([]);
  protected readonly activeGoal = signal<Goal | null>(null);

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
    return Math.min(100, Math.round((summary.masteredWords / goal.targetWordCount) * 1000) / 10);
  });

  protected readonly chartData = computed<ChartConfiguration<'line'>['data']>(() => ({
    labels: this.timeline().map((point) => new Date(point.progressDate).toLocaleDateString()),
    datasets: [
      {
        label: 'Cumulative new words',
        data: this.timeline().map((point) => point.cumulativeNewWords),
        borderColor: '#2563eb',
        backgroundColor: 'rgba(37, 99, 235, 0.15)',
        tension: 0.3,
        fill: true,
      },
      {
        label: 'Cumulative mastered',
        data: this.timeline().map((point) => point.cumulativeMasteredWords),
        borderColor: '#16a34a',
        backgroundColor: 'rgba(22, 163, 74, 0.15)',
        tension: 0.3,
        fill: true,
      },
    ],
  }));

  protected readonly chartOptions: ChartConfiguration<'line'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { position: 'bottom' } },
  };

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
    try {
      const [dashboard, timeline, goals] = await Promise.all([
        this.progressApi.dashboard(languageId),
        this.progressApi.timeline(languageId),
        this.goalsApi.findMany(languageId),
      ]);
      this.dashboard.set(dashboard);
      this.timeline.set(timeline);
      this.activeGoal.set(goals.find((goal) => goal.status === 'active') ?? goals[0] ?? null);
    } catch {
      this.dashboard.set(null);
      this.timeline.set([]);
      this.activeGoal.set(null);
    } finally {
      this.loading.set(false);
    }
  }
}
