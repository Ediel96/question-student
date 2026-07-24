import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatChipsModule } from '@angular/material/chips';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import {
  type Category,
  SelectedLanguageStore,
  type WordSummary,
  WordsApiService,
} from '@language-learning-platform/web-data-access';
import { LEARNING_STATUSES } from '@language-learning-platform/shared-constants';
import { EmptyStateComponent } from '@language-learning-platform/web-ui';

@Component({
  selector: 'llp-vocabulary-list-page',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    MatButtonModule,
    MatChipsModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatPaginatorModule,
    MatSelectModule,
    MatTableModule,
    EmptyStateComponent,
  ],
  templateUrl: './vocabulary-list-page.component.html',
  styleUrl: './vocabulary-list-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VocabularyListPageComponent implements OnInit {
  private readonly wordsApi = inject(WordsApiService);
  protected readonly languageStore = inject(SelectedLanguageStore);

  protected readonly statuses = LEARNING_STATUSES;
  protected readonly loading = signal(true);
  protected readonly loadError = signal(false);
  protected readonly words = signal<WordSummary[]>([]);
  protected readonly total = signal(0);
  protected readonly categories = signal<Category[]>([]);

  protected readonly search = signal('');
  protected readonly statusFilter = signal<string | null>(null);
  protected readonly categoryFilter = signal<number | null>(null);
  protected readonly dueOnly = signal(false);
  protected readonly page = signal(1);
  protected readonly pageSize = 20;
  protected readonly displayedColumns = [
    'word',
    'translation',
    'level',
    'status',
    'action',
  ];

  async ngOnInit(): Promise<void> {
    await this.languageStore.ensureLoaded();
    try {
      this.categories.set(await this.wordsApi.listCategories());
    } catch {
      this.categories.set([]);
    }
    await this.load();
  }

  async onLanguageChange(languageId: number): Promise<void> {
    this.languageStore.select(languageId);
    await this.load();
  }

  async onSearchChange(value: string): Promise<void> {
    this.search.set(value);
    this.page.set(1);
    await this.load();
  }

  async onFilterChange(): Promise<void> {
    this.page.set(1);
    await this.load();
  }

  async onPage(event: PageEvent): Promise<void> {
    this.page.set(event.pageIndex + 1);
    await this.load();
  }

  statusOf(word: WordSummary): string {
    return word.progress.length > 0 ? word.progress[0].learningStatus : 'new';
  }

  statusLabel(word: WordSummary): string {
    return this.formatStatus(this.statusOf(word));
  }

  formatStatus(status: string): string {
    return status.replace(/_/g, ' ');
  }

  async clearFilters(): Promise<void> {
    this.search.set('');
    this.statusFilter.set(null);
    this.categoryFilter.set(null);
    this.dueOnly.set(false);
    this.page.set(1);
    await this.load();
  }

  async retry(): Promise<void> {
    await this.load();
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
      const result = await this.wordsApi.findMany({
        languageId,
        page: this.page(),
        pageSize: this.pageSize,
        search: this.search() || undefined,
        status: this.statusFilter() ?? undefined,
        categoryId: this.categoryFilter() ?? undefined,
        dueForReview: this.dueOnly() || undefined,
      });
      this.words.set(result.data);
      this.total.set(result.meta.total);
    } catch {
      this.loadError.set(true);
      this.words.set([]);
      this.total.set(0);
    } finally {
      this.loading.set(false);
    }
  }
}
