import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import {
  type NextQuestion,
  type RecordReviewResponse,
  type StudyMode,
  StudyApiService,
} from '@language-learning-platform/web-data-access';
import {
  RECALL_LEVELS,
  RECALL_LEVEL_LABELS,
} from '@language-learning-platform/shared-constants';
import { EmptyStateComponent } from '@language-learning-platform/web-ui';

type Phase = 'loading' | 'answering' | 'rating' | 'result' | 'done' | 'error';

@Component({
  selector: 'llp-exercise-player-page',
  standalone: true,
  imports: [
    DatePipe,
    FormsModule,
    RouterLink,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatIconModule,
    MatProgressBarModule,
    EmptyStateComponent,
  ],
  templateUrl: './exercise-player-page.component.html',
  styleUrl: './exercise-player-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExercisePlayerPageComponent implements OnInit {
  private readonly studyApi = inject(StudyApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  protected readonly recallLevels = RECALL_LEVELS;
  protected readonly recallLevelLabels = RECALL_LEVEL_LABELS;

  protected readonly phase = signal<Phase>('loading');
  protected readonly question = signal<NextQuestion | null>(null);
  protected readonly typedAnswer = signal('');
  protected readonly selectedRecallLevel = signal<number | null>(null);
  protected readonly result = signal<RecordReviewResponse | null>(null);
  protected readonly selectedOption = signal<string | null>(null);
  protected readonly submittedAnswer = signal('');

  private languageId!: number;
  private wordIdOverride: number | undefined;
  private goalId: number | undefined;
  private sessionId: number | undefined;
  private studyMode: StudyMode = 'balanced';
  private questionShownAt = 0;

  async ngOnInit(): Promise<void> {
    const params = this.route.snapshot.queryParamMap;
    this.languageId = Number(params.get('languageId'));
    this.wordIdOverride = params.get('wordId')
      ? Number(params.get('wordId'))
      : undefined;
    this.goalId = params.get('goalId')
      ? Number(params.get('goalId'))
      : undefined;
    const mode = params.get('mode');
    this.studyMode =
      mode === 'new' || mode === 'review' ? mode : 'balanced';

    if (!this.languageId) {
      this.phase.set('done');
      return;
    }

    try {
      const session = await this.studyApi.startSession(
        this.languageId,
        this.goalId,
      );
      this.sessionId = session.id;
      await this.loadNextQuestion();
    } catch {
      this.phase.set('error');
    }
  }

  @HostListener('document:keydown', ['$event'])
  handleKeyboardShortcut(event: KeyboardEvent): void {
    if (
      this.phase() !== 'answering' ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey
    )
      return;
    const optionIndex = Number(event.key) - 1;
    const option = this.question()?.options[optionIndex];
    if (option) {
      event.preventDefault();
      this.selectOption(option.text);
      return;
    }
    if (event.key === 'Enter' && this.selectedOption()) {
      event.preventDefault();
      this.confirmSelectedOption();
    }
  }

  selectOption(text: string): void {
    this.selectedOption.set(text);
    this.submittedAnswer.set(text);
  }

  confirmSelectedOption(): void {
    if (!this.selectedOption()) return;
    this.phase.set('rating');
  }

  submitTypedAnswer(): void {
    if (!this.typedAnswer().trim()) return;
    this.submittedAnswer.set(this.typedAnswer().trim());
    this.phase.set('rating');
  }

  async rate(level: number): Promise<void> {
    const question = this.question();
    if (!question) return;

    this.selectedRecallLevel.set(level);
    const responseTimeSeconds = (Date.now() - this.questionShownAt) / 1000;

    try {
      const result = await this.studyApi.recordReview({
        wordId: question.wordId,
        questionId: question.questionId,
        studySessionId: this.sessionId,
        userAnswer: this.submittedAnswer(),
        recallLevel: level,
        responseTimeSeconds,
      });

      this.result.set(result);
      this.phase.set('result');
    } catch {
      this.phase.set('error');
    }
  }

  async nextWord(): Promise<void> {
    this.wordIdOverride = undefined;
    await this.loadNextQuestion();
  }

  async finish(): Promise<void> {
    if (this.sessionId) {
      await this.studyApi.finishSession(this.sessionId);
    }
    await this.router.navigate(['/study']);
  }

  private async loadNextQuestion(): Promise<void> {
    this.phase.set('loading');
    this.typedAnswer.set('');
    this.selectedOption.set(null);
    this.submittedAnswer.set('');
    this.selectedRecallLevel.set(null);
    this.result.set(null);

    try {
      const next = await this.studyApi.nextQuestion(
        this.languageId,
        this.wordIdOverride,
        this.goalId,
        this.sessionId,
        this.studyMode,
      );
      if (!next) {
        this.phase.set('done');
        return;
      }

      this.question.set(next);
      this.questionShownAt = Date.now();
      this.phase.set('answering');
    } catch {
      this.phase.set('error');
    }
  }

  protected partOfSpeechLabel(partOfSpeech: string): string {
    const labels: Record<string, string> = {
      adjective: 'Adjetivo',
      adverb: 'Adverbio',
      conjunction: 'Conjunción',
      determiner: 'Determinante',
      exclamation: 'Interjección',
      noun: 'Sustantivo',
      number: 'Número',
      preposition: 'Preposición',
      pronoun: 'Pronombre',
      verb: 'Verbo',
    };
    return labels[partOfSpeech.toLocaleLowerCase()] ?? partOfSpeech;
  }
}
