// ============================================================
// SHARED MODELS - Language
// ============================================================

export interface Language {
  id: number;
  languageCode: string;
  languageName: string;
  nativeName: string;
  writingSystem: string | null;
  textDirection: 'ltr' | 'rtl';
  isActive: boolean;
}

export interface UserLanguageProfile {
  id: number;
  userId: number;
  languageId: number;
  currentCefrLevel: string;
  targetCefrLevel: string | null;
  dailyNewWordLimit: number;
  dailyReviewLimit: number;
  startedAt: string;
  lastActivityAt: string | null;
  totalStudyMinutes: number;
  currentStudyStreak: number;
  longestStudyStreak: number;
  isActive: boolean;
  language: Language;
}
