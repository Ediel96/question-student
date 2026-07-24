import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatNativeDateModule } from '@angular/material/core';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import {
  type Goal,
  GoalsApiService,
  SelectedLanguageStore,
} from '@language-learning-platform/web-data-access';
import { EmptyStateComponent } from '@language-learning-platform/web-ui';

@Component({
  selector: 'llp-goals-page',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatCardModule,
    MatDatepickerModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatNativeDateModule,
    MatProgressBarModule,
    MatSelectModule,
    EmptyStateComponent,
  ],
  templateUrl: './goals-page.component.html',
  styleUrl: './goals-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GoalsPageComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly goalsApi = inject(GoalsApiService);
  protected readonly languageStore = inject(SelectedLanguageStore);

  protected readonly loading = signal(true);
  protected readonly goals = signal<Goal[]>([]);
  protected readonly showForm = signal(false);
  protected readonly formError = signal<string | null>(null);

  protected readonly form = this.fb.nonNullable.group({
    languageId: [null as number | null, Validators.required],
    goalName: ['', [Validators.required, Validators.maxLength(180)]],
    targetWordCount: [500, [Validators.required, Validators.min(1)]],
    startDate: [new Date(), Validators.required],
    targetDate: [new Date(Date.now() + 90 * 24 * 60 * 60 * 1000), Validators.required],
    dailyNewWordTarget: [10, [Validators.required, Validators.min(1)]],
    dailyReviewTarget: [30, [Validators.required, Validators.min(1)]],
    notes: [''],
  });

  async ngOnInit(): Promise<void> {
    await this.languageStore.ensureLoaded();
    await this.load();
  }

  daysRemaining(goal: Goal): number {
    const diff = new Date(goal.targetDate).getTime() - Date.now();
    return Math.max(0, Math.ceil(diff / (24 * 60 * 60 * 1000)));
  }

  async createGoal(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.formError.set(null);
    const raw = this.form.getRawValue();
    try {
      await this.goalsApi.create({
        languageId: raw.languageId!,
        goalName: raw.goalName,
        targetWordCount: raw.targetWordCount,
        startDate: raw.startDate.toISOString().slice(0, 10),
        targetDate: raw.targetDate.toISOString().slice(0, 10),
        dailyNewWordTarget: raw.dailyNewWordTarget,
        dailyReviewTarget: raw.dailyReviewTarget,
        notes: raw.notes || undefined,
      });
      this.showForm.set(false);
      this.form.reset({
        languageId: null,
        goalName: '',
        targetWordCount: 500,
        startDate: new Date(),
        targetDate: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
        dailyNewWordTarget: 10,
        dailyReviewTarget: 30,
        notes: '',
      });
      await this.load();
    } catch {
      this.formError.set('Could not create the goal. Check the target date is on or after the start date.');
    }
  }

  async setStatus(goal: Goal, status: Goal['status']): Promise<void> {
    await this.goalsApi.update(goal.id, { status });
    await this.load();
  }

  async remove(goal: Goal): Promise<void> {
    await this.goalsApi.remove(goal.id);
    await this.load();
  }

  private async load(): Promise<void> {
    this.loading.set(true);
    try {
      this.goals.set(await this.goalsApi.findMany());
    } catch {
      this.goals.set([]);
    } finally {
      this.loading.set(false);
    }
  }
}
