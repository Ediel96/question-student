import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import {
  type Language,
  LanguagesApiService,
  SelectedLanguageStore,
  type UserLanguageProfile,
} from '@language-learning-platform/web-data-access';
import { CEFR_LEVELS, TARGET_CEFR_LEVELS } from '@language-learning-platform/shared-constants';
import { EmptyStateComponent } from '@language-learning-platform/web-ui';

@Component({
  selector: 'llp-languages-page',
  standalone: true,
  imports: [
    DecimalPipe,
    FormsModule,
    MatButtonModule,
    MatCardModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
    EmptyStateComponent,
  ],
  templateUrl: './languages-page.component.html',
  styleUrl: './languages-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LanguagesPageComponent implements OnInit {
  private readonly languagesApi = inject(LanguagesApiService);
  protected readonly languageStore = inject(SelectedLanguageStore);

  protected readonly cefrLevels = CEFR_LEVELS;
  protected readonly targetCefrLevels = TARGET_CEFR_LEVELS;
  protected readonly loading = signal(true);
  protected readonly allLanguages = signal<Language[]>([]);
  protected readonly selectedNewLanguageId = signal<number | null>(null);

  protected readonly availableToAdd = computed(() => {
    const studiedIds = new Set(this.languageStore.profiles().map((p) => p.languageId));
    return this.allLanguages().filter((language) => !studiedIds.has(language.id));
  });

  async ngOnInit(): Promise<void> {
    this.loading.set(true);
    try {
      this.allLanguages.set(await this.languagesApi.listAll());
      await this.languageStore.reload();
    } catch {
      this.allLanguages.set([]);
    } finally {
      this.loading.set(false);
    }
  }

  async addLanguage(): Promise<void> {
    const languageId = this.selectedNewLanguageId();
    if (!languageId) return;
    await this.languagesApi.add({ languageId });
    this.selectedNewLanguageId.set(null);
    await this.languageStore.reload();
  }

  async updateProfile(profile: UserLanguageProfile, patch: Partial<UserLanguageProfile>): Promise<void> {
    await this.languagesApi.update(profile.languageId, {
      currentCefrLevel: patch.currentCefrLevel,
      targetCefrLevel: patch.targetCefrLevel ?? undefined,
      dailyNewWordLimit: patch.dailyNewWordLimit,
      dailyReviewLimit: patch.dailyReviewLimit,
    });
    await this.languageStore.reload();
  }

  async removeLanguage(profile: UserLanguageProfile): Promise<void> {
    await this.languagesApi.remove(profile.languageId);
    await this.languageStore.reload();
  }
}
