import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatNativeDateModule } from '@angular/material/core';
import { MatSelectModule } from '@angular/material/select';
import { MatStepperModule } from '@angular/material/stepper';
import {
  type Goal,
  type GoalCatalog,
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
    MatCheckboxModule,
    MatDatepickerModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatNativeDateModule,
    MatSelectModule,
    MatStepperModule,
    EmptyStateComponent,
  ],
  templateUrl: './goals-page.component.html',
  styleUrl: './goals-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GoalsPageComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly goalsApi = inject(GoalsApiService);
  private readonly router = inject(Router);
  protected readonly languageStore = inject(SelectedLanguageStore);

  protected readonly loading = signal(true);
  protected readonly catalogLoading = signal(false);
  protected readonly goals = signal<Goal[]>([]);
  protected readonly catalog = signal<GoalCatalog | null>(null);
  protected readonly showForm = signal(false);
  protected readonly formError = signal<string | null>(null);
  protected readonly search = signal('');
  protected readonly selectedWordIds = signal<Set<number>>(new Set());
  protected readonly selectedExerciseTypeIds = signal<Set<number>>(new Set());
  protected readonly selectedQuestionIds = signal<Set<number>>(new Set());

  protected readonly selectedQuestions = computed(() =>
    (this.catalog()?.words ?? [])
      .filter((word) => this.selectedWordIds().has(word.id))
      .flatMap((word) =>
        word.questions.map((question) => ({ ...question, word })),
      ),
  );

  protected readonly form = this.fb.nonNullable.group({
    languageId: [null as number | null, Validators.required],
    goalName: ['', [Validators.required, Validators.maxLength(180)]],
    targetWordCount: [10, [Validators.required, Validators.min(1)]],
    startDate: [new Date(), Validators.required],
    targetDate: [
      new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
      Validators.required,
    ],
    dailyNewWordTarget: [5, [Validators.required, Validators.min(1)]],
    dailyReviewTarget: [20, [Validators.required, Validators.min(1)]],
    studyFrequency: ['daily' as Goal['studyFrequency'], Validators.required],
    studyDays: [[] as number[]],
    notes: [''],
  });

  async ngOnInit(): Promise<void> {
    await this.languageStore.ensureLoaded();
    const languageId = this.languageStore.selectedLanguageId();
    if (languageId) {
      this.form.controls.languageId.setValue(languageId);
      await this.loadCatalog(languageId);
    }
    await this.load();
  }

  daysRemaining(goal: Goal): number {
    const diff = new Date(goal.targetDate).getTime() - Date.now();
    return Math.max(0, Math.ceil(diff / (24 * 60 * 60 * 1000)));
  }

  async openWizard(): Promise<void> {
    this.showForm.set(true);
    const languageId = this.form.controls.languageId.value;
    if (languageId && this.catalog()?.languageId !== languageId) {
      await this.loadCatalog(languageId);
    }
  }

  async onLanguageChange(languageId: number): Promise<void> {
    this.languageStore.select(languageId);
    this.clearSelections();
    await this.loadCatalog(languageId);
  }

  async applySearch(): Promise<void> {
    const languageId = this.form.controls.languageId.value;
    if (languageId) await this.loadCatalog(languageId, this.search());
  }

  toggleWord(wordId: number, checked: boolean): void {
    this.updateSet(this.selectedWordIds, wordId, checked);
    if (!checked) {
      const word = this.catalog()?.words.find((entry) => entry.id === wordId);
      for (const question of word?.questions ?? []) {
        this.updateSet(this.selectedQuestionIds, question.id, false);
      }
    }
  }

  toggleExerciseType(exerciseTypeId: number, checked: boolean): void {
    this.updateSet(this.selectedExerciseTypeIds, exerciseTypeId, checked);
  }

  toggleQuestion(questionId: number, checked: boolean): void {
    this.updateSet(this.selectedQuestionIds, questionId, checked);
  }

  toggleStudyDay(day: number, checked: boolean): void {
    const days = new Set(this.form.controls.studyDays.value);
    if (checked) days.add(day);
    else days.delete(day);
    this.form.controls.studyDays.setValue([...days].sort());
  }

  async createGoal(): Promise<void> {
    if (this.form.invalid || this.selectedWordIds().size === 0) {
      this.form.markAllAsTouched();
      this.formError.set('Select at least one word and complete the fields.');
      return;
    }
    if (
      this.selectedExerciseTypeIds().size === 0 &&
      this.selectedQuestionIds().size === 0
    ) {
      this.formError.set(
        'Select at least one exercise type or a specific question.',
      );
      return;
    }
    const raw = this.form.getRawValue();
    if (!raw.languageId) return;
    if (raw.targetWordCount > this.selectedWordIds().size) {
      this.formError.set(
        'The target word count cannot exceed the selected words.',
      );
      return;
    }

    this.formError.set(null);
    try {
      await this.goalsApi.create({
        languageId: raw.languageId,
        goalName: raw.goalName,
        targetWordCount: raw.targetWordCount,
        wordIds: [...this.selectedWordIds()],
        exerciseTypeIds: [...this.selectedExerciseTypeIds()],
        questionIds: [...this.selectedQuestionIds()],
        startDate: raw.startDate.toISOString().slice(0, 10),
        targetDate: raw.targetDate.toISOString().slice(0, 10),
        dailyNewWordTarget: raw.dailyNewWordTarget,
        dailyReviewTarget: raw.dailyReviewTarget,
        studyFrequency: raw.studyFrequency,
        studyDays: raw.studyFrequency === 'custom' ? raw.studyDays : undefined,
        notes: raw.notes || undefined,
      });
      this.showForm.set(false);
      this.clearSelections();
      await this.load();
    } catch {
      this.formError.set(
        'Could not create the goal. Review the selected level, words and dates.',
      );
    }
  }

  async practise(goal: Goal): Promise<void> {
    await this.router.navigate(['/study/exercise'], {
      queryParams: { languageId: goal.languageId, goalId: goal.id },
    });
  }

  async setStatus(goal: Goal, status: Goal['status']): Promise<void> {
    await this.goalsApi.update(goal.id, { status });
    await this.load();
  }

  async remove(goal: Goal): Promise<void> {
    await this.goalsApi.remove(goal.id);
    await this.load();
  }

  private async loadCatalog(
    languageId: number,
    search?: string,
  ): Promise<void> {
    this.catalogLoading.set(true);
    try {
      this.catalog.set(await this.goalsApi.catalog(languageId, search, 1, 100));
    } catch {
      this.catalog.set(null);
      this.formError.set('Could not load words and exercises.');
    } finally {
      this.catalogLoading.set(false);
    }
  }

  private updateSet(
    target: { set(value: Set<number>): void; (): Set<number> },
    id: number,
    checked: boolean,
  ): void {
    const next = new Set(target());
    if (checked) next.add(id);
    else next.delete(id);
    target.set(next);
  }

  private clearSelections(): void {
    this.selectedWordIds.set(new Set());
    this.selectedExerciseTypeIds.set(new Set());
    this.selectedQuestionIds.set(new Set());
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
