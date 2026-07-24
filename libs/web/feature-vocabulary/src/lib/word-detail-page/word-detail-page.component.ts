import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatChipsModule } from '@angular/material/chips';
import { MatIconModule } from '@angular/material/icon';
import {
  type WordDetail,
  type WordHistoryAttempt,
  WordsApiService,
  ProgressApiService,
} from '@language-learning-platform/web-data-access';
import { EmptyStateComponent } from '@language-learning-platform/web-ui';

@Component({
  selector: 'llp-word-detail-page',
  standalone: true,
  imports: [
    DatePipe,
    RouterLink,
    MatButtonModule,
    MatChipsModule,
    MatIconModule,
    EmptyStateComponent,
  ],
  templateUrl: './word-detail-page.component.html',
  styleUrl: './word-detail-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WordDetailPageComponent implements OnInit {
  private readonly wordsApi = inject(WordsApiService);
  private readonly progressApi = inject(ProgressApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  protected readonly loading = signal(true);
  protected readonly loadError = signal(false);
  protected readonly word = signal<WordDetail | null>(null);
  protected readonly history = signal<WordHistoryAttempt[]>([]);
  protected readonly accuracy = computed(() => {
    const progress = this.word()?.progress[0];
    if (!progress || progress.totalReviews === 0) return null;
    return Math.round((progress.correctReviews / progress.totalReviews) * 100);
  });
  protected readonly chronologicalHistory = computed(() =>
    [...this.history()].sort(
      (first, second) =>
        new Date(first.reviewedAt).getTime() -
        new Date(second.reviewedAt).getTime(),
    ),
  );

  async ngOnInit(): Promise<void> {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    this.loading.set(true);
    this.loadError.set(false);
    try {
      const [word, history] = await Promise.all([
        this.wordsApi.findOne(id),
        this.progressApi.wordHistory(id),
      ]);
      this.word.set(word);
      this.history.set(history);
    } catch {
      this.loadError.set(true);
      this.word.set(null);
    } finally {
      this.loading.set(false);
    }
  }

  async retry(): Promise<void> {
    await this.ngOnInit();
  }

  statusLabel(status: string): string {
    return status.replace(/_/g, ' ');
  }

  async practice(): Promise<void> {
    const word = this.word();
    if (!word) return;
    await this.router.navigate(['/study/exercise'], {
      queryParams: { languageId: word.languageId, wordId: word.id },
    });
  }
}
