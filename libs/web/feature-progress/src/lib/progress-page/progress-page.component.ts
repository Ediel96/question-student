import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { BaseChartDirective } from 'ng2-charts';
import type { ChartConfiguration } from 'chart.js';
import {
  type ExerciseAccuracyEntry,
  ProgressApiService,
  SelectedLanguageStore,
  type StatusDistributionEntry,
  type TimelinePoint,
} from '@language-learning-platform/web-data-access';
import { LEARNING_STATUS_LABELS } from '@language-learning-platform/shared-constants';
import { EmptyStateComponent } from '@language-learning-platform/web-ui';

const STATUS_COLORS: Record<string, string> = {
  new: '#94a3b8',
  not_recognized: '#dc2626',
  recognized: '#f59e0b',
  understood: '#eab308',
  recalled: '#3b82f6',
  used: '#7c3aed',
  mastered: '#16a34a',
};

@Component({
  selector: 'llp-progress-page',
  standalone: true,
  imports: [MatFormFieldModule, MatSelectModule, BaseChartDirective, EmptyStateComponent],
  templateUrl: './progress-page.component.html',
  styleUrl: './progress-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProgressPageComponent implements OnInit {
  private readonly progressApi = inject(ProgressApiService);
  protected readonly languageStore = inject(SelectedLanguageStore);

  protected readonly loading = signal(true);
  protected readonly timeline = signal<TimelinePoint[]>([]);
  protected readonly statusDistribution = signal<StatusDistributionEntry[]>([]);
  protected readonly exerciseAccuracy = signal<ExerciseAccuracyEntry[]>([]);

  protected readonly statusChartData = computed<ChartConfiguration<'doughnut'>['data']>(() => ({
    labels: this.statusDistribution().map((entry) => LEARNING_STATUS_LABELS[entry.status as keyof typeof LEARNING_STATUS_LABELS] ?? entry.status),
    datasets: [
      {
        data: this.statusDistribution().map((entry) => entry.count),
        backgroundColor: this.statusDistribution().map((entry) => STATUS_COLORS[entry.status] ?? '#94a3b8'),
      },
    ],
  }));

  protected readonly accuracyChartData = computed<ChartConfiguration<'bar'>['data']>(() => ({
    labels: this.exerciseAccuracy().map((entry) => entry.exerciseName),
    datasets: [
      {
        label: 'Accuracy %',
        data: this.exerciseAccuracy().map((entry) => entry.accuracyPercentage),
        backgroundColor: '#2563eb',
      },
    ],
  }));

  protected readonly minutesChartData = computed<ChartConfiguration<'bar'>['data']>(() => ({
    labels: this.timeline().map((point) => new Date(point.progressDate).toLocaleDateString()),
    datasets: [
      {
        label: 'Study minutes',
        data: this.timeline().map((point) => point.studyMinutes),
        backgroundColor: '#7c3aed',
      },
    ],
  }));

  protected readonly chartOptions: ChartConfiguration['options'] = {
    responsive: true,
    maintainAspectRatio: false,
  };

  async ngOnInit(): Promise<void> {
    await this.languageStore.ensureLoaded();
    await this.load();
  }

  async onLanguageChange(languageId: number): Promise<void> {
    this.languageStore.select(languageId);
    await this.load();
  }

  private async load(): Promise<void> {
    const languageId = this.languageStore.selectedLanguageId();
    if (!languageId) {
      this.loading.set(false);
      return;
    }
    this.loading.set(true);
    try {
      const [timeline, statusDistribution, exerciseAccuracy] = await Promise.all([
        this.progressApi.timeline(languageId),
        this.progressApi.statusDistribution(languageId),
        this.progressApi.exerciseAccuracy(languageId),
      ]);
      this.timeline.set(timeline);
      this.statusDistribution.set(statusDistribution.filter((entry) => entry.count > 0));
      this.exerciseAccuracy.set(exerciseAccuracy);
    } catch {
      this.timeline.set([]);
      this.statusDistribution.set([]);
      this.exerciseAccuracy.set([]);
    } finally {
      this.loading.set(false);
    }
  }
}
