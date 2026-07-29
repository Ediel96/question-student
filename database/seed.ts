import 'dotenv/config';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import * as argon2 from 'argon2';
import { PrismaClient } from './generated/client/client.ts';

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(
      `Missing required environment variable "${name}". Seeding refuses to run with an insecure default.`,
    );
  }
  return value;
}

const adapter = new PrismaMariaDb({
  host: process.env['DATABASE_HOST'] ?? 'localhost',
  port: Number(process.env['DATABASE_PORT'] ?? 3306),
  user: requireEnv('DATABASE_USER'),
  password: requireEnv('DATABASE_PASSWORD'),
  database: requireEnv('DATABASE_NAME'),
  connectionLimit: 5,
});

const prisma = new PrismaClient({ adapter });

function daysAgo(days: number, hour = 9): Date {
  const date = new Date();
  date.setUTCHours(hour, 0, 0, 0);
  date.setUTCDate(date.getUTCDate() - days);
  return date;
}

function dateOnly(date: Date): Date {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  );
}

/** Mirrors the status/interval rules in ReviewService.recordAttempt() (see docs/architecture.md §5). */
function nextStatusFor(recallLevel: number, totalReviewsSoFar: number): string {
  if (recallLevel <= 1) return 'not_recognized';
  if (recallLevel === 2) return 'recognized';
  if (recallLevel === 3) return 'understood';
  if (recallLevel === 4) return 'recalled';
  if (recallLevel === 5 && totalReviewsSoFar >= 4) return 'mastered';
  return 'used';
}

function intervalDaysFor(
  recallLevel: number,
  totalReviewsSoFar: number,
): number {
  if (recallLevel <= 1) return 1;
  if (recallLevel === 2) return 2;
  if (recallLevel === 3) return 4;
  if (recallLevel === 4) return 7;
  if (recallLevel === 5 && totalReviewsSoFar < 4) return 14;
  return 30;
}

async function main(): Promise<void> {
  console.log('Seeding languages...');
  const languageSeeds = [
    {
      languageCode: 'es',
      languageName: 'Spanish',
      nativeName: 'Español',
      writingSystem: 'Latin',
      textDirection: 'ltr' as const,
    },
    {
      languageCode: 'en',
      languageName: 'English',
      nativeName: 'English',
      writingSystem: 'Latin',
      textDirection: 'ltr' as const,
    },
    {
      languageCode: 'fr',
      languageName: 'French',
      nativeName: 'Français',
      writingSystem: 'Latin',
      textDirection: 'ltr' as const,
    },
    {
      languageCode: 'de',
      languageName: 'German',
      nativeName: 'Deutsch',
      writingSystem: 'Latin',
      textDirection: 'ltr' as const,
    },
    {
      languageCode: 'it',
      languageName: 'Italian',
      nativeName: 'Italiano',
      writingSystem: 'Latin',
      textDirection: 'ltr' as const,
    },
    {
      languageCode: 'pt',
      languageName: 'Portuguese',
      nativeName: 'Português',
      writingSystem: 'Latin',
      textDirection: 'ltr' as const,
    },
    {
      languageCode: 'zh',
      languageName: 'Chinese',
      nativeName: '中文',
      writingSystem: 'Chinese characters',
      textDirection: 'ltr' as const,
    },
    {
      languageCode: 'ja',
      languageName: 'Japanese',
      nativeName: '日本語',
      writingSystem: 'Kanji, Hiragana and Katakana',
      textDirection: 'ltr' as const,
    },
    {
      languageCode: 'ar',
      languageName: 'Arabic',
      nativeName: 'العربية',
      writingSystem: 'Arabic',
      textDirection: 'rtl' as const,
    },
  ];
  for (const language of languageSeeds) {
    await prisma.language.upsert({
      where: { languageCode: language.languageCode },
      update: {},
      create: language,
    });
  }
  const es = await prisma.language.findUniqueOrThrow({
    where: { languageCode: 'es' },
  });
  const en = await prisma.language.findUniqueOrThrow({
    where: { languageCode: 'en' },
  });
  const fr = await prisma.language.findUniqueOrThrow({
    where: { languageCode: 'fr' },
  });
  const ja = await prisma.language.findUniqueOrThrow({
    where: { languageCode: 'ja' },
  });

  console.log('Seeding level definitions...');
  const cefrLevelSeeds = ['A0', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'].map(
    (code, index) => ({ code, sortOrder: index }),
  );
  const jlptLevelSeeds = ['N5', 'N4', 'N3', 'N2', 'N1'].map(
    (code, index) => ({ code, sortOrder: index }),
  );
  const levelDefinitionSeeds = [
    ...cefrLevelSeeds.map((level) => ({ ...level, languageId: en.id })),
    ...cefrLevelSeeds.map((level) => ({ ...level, languageId: fr.id })),
    ...jlptLevelSeeds.map((level) => ({ ...level, languageId: ja.id })),
  ];
  for (const level of levelDefinitionSeeds) {
    await prisma.levelDefinition.upsert({
      where: {
        languageId_code: { languageId: level.languageId, code: level.code },
      },
      update: { sortOrder: level.sortOrder },
      create: level,
    });
  }

  console.log('Seeding exercise types...');
  const exerciseTypeSeeds = [
    {
      exerciseCode: 'target_to_native',
      exerciseName: 'Target language to native language',
      description: 'Translate into the user native language.',
    },
    {
      exerciseCode: 'native_to_target',
      exerciseName: 'Native language to target language',
      description: 'Translate into the language being studied.',
    },
    {
      exerciseCode: 'fill_in_the_blank',
      exerciseName: 'Fill in the blank',
      description: 'Complete a sentence using the correct word.',
    },
    {
      exerciseCode: 'multiple_choice',
      exerciseName: 'Multiple choice',
      description: 'Choose the correct answer.',
    },
    {
      exerciseCode: 'context_meaning',
      exerciseName: 'Meaning in context',
      description: 'Identify meaning from context.',
    },
    {
      exerciseCode: 'conjugation',
      exerciseName: 'Conjugation',
      description: 'Use the correct grammatical form.',
    },
    {
      exerciseCode: 'sentence_ordering',
      exerciseName: 'Sentence ordering',
      description: 'Put fragments in the correct order.',
    },
    {
      exerciseCode: 'matching',
      exerciseName: 'Matching',
      description: 'Match words with meanings or related forms.',
    },
    {
      exerciseCode: 'spelling',
      exerciseName: 'Spelling',
      description: 'Write the correct spelling.',
      requiresAudio: true,
    },
    {
      exerciseCode: 'listening',
      exerciseName: 'Listening',
      description: 'Listen and identify or write the answer.',
      requiresAudio: true,
    },
    {
      exerciseCode: 'pronunciation',
      exerciseName: 'Pronunciation',
      description: 'Record and evaluate pronunciation.',
      requiresAudio: true,
      requiresManualReview: true,
    },
    {
      exerciseCode: 'sentence_writing',
      exerciseName: 'Sentence writing',
      description: 'Write an original sentence using the target word.',
      requiresManualReview: true,
    },
  ];
  for (const exerciseType of exerciseTypeSeeds) {
    await prisma.exerciseType.upsert({
      where: { exerciseCode: exerciseType.exerciseCode },
      update: {},
      create: exerciseType,
    });
  }
  const fillInTheBlank = await prisma.exerciseType.findUniqueOrThrow({
    where: { exerciseCode: 'fill_in_the_blank' },
  });
  const nativeToTarget = await prisma.exerciseType.findUniqueOrThrow({
    where: { exerciseCode: 'native_to_target' },
  });

  console.log('Seeding categories...');
  const categorySeeds = [
    {
      name: 'daily_life',
      description: 'Vocabulary used in everyday situations',
      color: '#9B59B6',
    },
    {
      name: 'work',
      description: 'Vocabulary related to jobs and professional life',
      color: '#3498DB',
    },
    {
      name: 'education',
      description: 'Vocabulary related to study and learning',
      color: '#2ECC71',
    },
    {
      name: 'travel',
      description: 'Vocabulary related to travel and transport',
      color: '#F39C12',
    },
    {
      name: 'technology',
      description: 'Vocabulary related to computers and technology',
      color: '#1ABC9C',
    },
  ];
  for (const category of categorySeeds) {
    await prisma.category.upsert({
      where: { name: category.name },
      update: {},
      create: category,
    });
  }
  const dailyLife = await prisma.category.findUniqueOrThrow({
    where: { name: 'daily_life' },
  });
  const travel = await prisma.category.findUniqueOrThrow({
    where: { name: 'travel' },
  });

  console.log('Seeding development user...');
  const seedEmail = requireEnv('SEED_USER_EMAIL').toLowerCase();
  const seedPassword = requireEnv('SEED_USER_PASSWORD');
  const passwordHash = await argon2.hash(seedPassword, {
    type: argon2.argon2id,
    memoryCost: Number(process.env['ARGON2_MEMORY_COST'] ?? 19456),
    timeCost: Number(process.env['ARGON2_TIME_COST'] ?? 2),
    parallelism: Number(process.env['ARGON2_PARALLELISM'] ?? 1),
  });

  const user = await prisma.user.upsert({
    where: { email: seedEmail },
    update: {},
    create: {
      username: 'student01',
      email: seedEmail,
      passwordHash,
      displayName: 'Student 01',
      nativeLanguageId: es.id,
      emailVerifiedAt: new Date(),
    },
  });

  await prisma.userRoleMembership.upsert({
    where: { userId_role: { userId: user.id, role: user.role } },
    update: { isPrimary: true },
    create: { userId: user.id, role: user.role, isPrimary: true },
  });

  await prisma.userLanguageProfile.upsert({
    where: { userId_languageId: { userId: user.id, languageId: en.id } },
    update: {},
    create: {
      userId: user.id,
      languageId: en.id,
      currentCefrLevel: 'A1',
      targetCefrLevel: 'B2',
      dailyNewWordLimit: 15,
      dailyReviewLimit: 45,
      lastActivityAt: daysAgo(0),
      totalStudyMinutes: 240,
      currentStudyStreak: 4,
      longestStudyStreak: 12,
    },
  });

  const existingGoal = await prisma.learningGoal.findFirst({
    where: {
      userId: user.id,
      languageId: en.id,
      goalName: 'Learn 3,000 core English words',
    },
  });
  const learningGoal = existingGoal
    ? await prisma.learningGoal.update({
        where: { id: existingGoal.id },
        data: {
          cefrLevel: 'A1',
          studyFrequency: 'daily',
          targetWordCount: 1,
        },
      })
    : await prisma.learningGoal.create({
        data: {
          userId: user.id,
          languageId: en.id,
          goalName: 'Learn 3,000 core English words',
          targetWordCount: 1,
          startDate: dateOnly(daysAgo(19)),
          targetDate: dateOnly(daysAgo(-181)),
          dailyNewWordTarget: 15,
          dailyReviewTarget: 45,
          cefrLevel: 'A1',
          studyFrequency: 'daily',
          targetCefrLevel: 'B2',
          status: 'active',
          notes: 'Study 15 new words and review 45 words every day.',
        },
      });

  const hello = await prisma.word.upsert({
    where: {
      languageId_word_partOfSpeech_senseLabel: {
        languageId: en.id,
        word: 'hello',
        partOfSpeech: 'exclamation',
        senseLabel: '',
      },
    },
    update: {},
    create: {
      languageId: en.id,
      word: 'hello',
      lemma: 'hello',
      partOfSpeech: 'exclamation',
      cefrLevel: 'A1',
      sourceName: 'Core vocabulary',
    },
  });
  const existingHelloQuestion = await prisma.question.findFirst({
    where: {
      wordId: hello.id,
      exerciseTypeId: fillInTheBlank.id,
      questionText: 'Type the English greeting “hello”.',
    },
  });
  const helloQuestion =
    existingHelloQuestion ??
    (await prisma.question.create({
      data: {
        wordId: hello.id,
        exerciseTypeId: fillInTheBlank.id,
        questionLanguageId: en.id,
        questionText: 'Type the English greeting “hello”.',
        correctAnswer: 'hello',
        acceptedAnswers: ['hello'],
        explanation: '“Hello” is a common greeting.',
        answerEvaluationStrategy: 'case_insensitive',
        difficulty: 1,
      },
    }));
  await prisma.learningGoalWord.upsert({
    where: {
      goalId_wordId: { goalId: learningGoal.id, wordId: hello.id },
    },
    update: {},
    create: { goalId: learningGoal.id, wordId: hello.id },
  });
  await prisma.learningGoalExerciseType.upsert({
    where: {
      goalId_exerciseTypeId: {
        goalId: learningGoal.id,
        exerciseTypeId: fillInTheBlank.id,
      },
    },
    update: {},
    create: {
      goalId: learningGoal.id,
      exerciseTypeId: fillInTheBlank.id,
    },
  });
  await prisma.learningGoalQuestion.upsert({
    where: {
      goalId_questionId: {
        goalId: learningGoal.id,
        questionId: helloQuestion.id,
      },
    },
    update: {},
    create: { goalId: learningGoal.id, questionId: helloQuestion.id },
  });

  const beginnerTranslationWords = [
    { word: 'actress', meaning: 'actriz' },
    { word: 'actor', meaning: 'actor' },
    { word: 'singer', meaning: 'cantante' },
    { word: 'teacher', meaning: 'profesor' },
  ];
  const seededTranslationWords: Array<{ id: number }> = [];
  for (const entry of beginnerTranslationWords) {
    const word = await prisma.word.upsert({
      where: {
        languageId_word_partOfSpeech_senseLabel: {
          languageId: en.id,
          word: entry.word,
          partOfSpeech: 'noun',
          senseLabel: '',
        },
      },
      update: { cefrLevel: 'A1' },
      create: {
        languageId: en.id,
        word: entry.word,
        lemma: entry.word,
        partOfSpeech: 'noun',
        cefrLevel: 'A1',
        sourceName: 'Core vocabulary',
      },
    });
    const translation = await prisma.wordTranslation.findFirst({
      where: {
        wordId: word.id,
        translationLanguageId: es.id,
        isPrimary: true,
      },
    });
    if (translation) {
      await prisma.wordTranslation.update({
        where: { id: translation.id },
        data: { meaning: entry.meaning },
      });
    } else {
      await prisma.wordTranslation.create({
        data: {
          wordId: word.id,
          translationLanguageId: es.id,
          meaning: entry.meaning,
          isPrimary: true,
        },
      });
    }
    seededTranslationWords.push(word);
  }

  const actress = seededTranslationWords[0];
  if (!actress) {
    throw new Error('The beginner translation seed requires actress.');
  }
  const existingActressQuestion = await prisma.question.findFirst({
    where: {
      wordId: actress.id,
      exerciseType: {
        exerciseCode: { in: ['translation', 'native_to_target'] },
      },
    },
  });
  const actressQuestion = existingActressQuestion
    ? await prisma.question.update({
        where: { id: existingActressQuestion.id },
        data: {
          questionText: 'Traduce al inglés',
          correctAnswer: 'actress',
          acceptedAnswers: ['actress'],
        },
      })
    : await prisma.question.create({
        data: {
          wordId: actress.id,
          exerciseTypeId: nativeToTarget.id,
          questionLanguageId: es.id,
          questionText: 'Traduce al inglés',
          correctAnswer: 'actress',
          acceptedAnswers: ['actress'],
          explanation: '“Actress” significa “actriz”.',
          answerEvaluationStrategy: 'case_insensitive',
          difficulty: 1,
        },
      });
  const actressOptionCount = await prisma.questionOption.count({
    where: { questionId: actressQuestion.id },
  });
  if (actressOptionCount === 0) {
    await prisma.questionOption.createMany({
      data: ['actress', 'actor', 'singer', 'teacher'].map(
        (optionText, index) => ({
          questionId: actressQuestion.id,
          optionText,
          isCorrect: optionText === 'actress',
          displayOrder: index + 1,
        }),
      ),
    });
  }

  const alreadySeededVocabulary = await prisma.word.findFirst({
    where: { languageId: en.id, word: 'cross', partOfSpeech: 'verb' },
  });
  if (alreadySeededVocabulary) {
    console.log(
      'Vocabulary already seeded, skipping word/progress/history block.',
    );
    await prisma.$disconnect();
    return;
  }

  console.log('Seeding "cross" and supporting vocabulary...');
  const cross = await prisma.word.create({
    data: {
      languageId: en.id,
      word: 'cross',
      lemma: 'cross',
      partOfSpeech: 'verb',
      pronunciation: '/krɒs/',
      definitionInTargetLanguage:
        'to go from one side of something to the other',
      cefrLevel: 'A2',
      sourceName: 'Core vocabulary',
      translations: {
        create: {
          translationLanguageId: es.id,
          meaning: 'cruzar; atravesar',
          usageNote:
            'Common combinations: cross the street, cross the road, cross a bridge.',
          isPrimary: true,
        },
      },
      categories: { create: { categoryId: dailyLife.id } },
      examples: {
        create: {
          sentence: 'Look both ways before you cross the road.',
          translationLanguageId: es.id,
          translatedSentence:
            'Mira hacia ambos lados antes de cruzar la carretera.',
          context: 'daily_life',
          exampleType: 'daily',
        },
      },
    },
  });

  const crossQuestion = await prisma.question.create({
    data: {
      wordId: cross.id,
      exerciseTypeId: fillInTheBlank.id,
      questionLanguageId: en.id,
      questionText: 'Look both ways before you ___ the road.',
      correctAnswer: 'cross',
      acceptedAnswers: ['cross'],
      explanation: '"Cross the road" means to move from one side to the other.',
      answerEvaluationStrategy: 'case_insensitive',
      difficulty: 2,
      options: {
        create: [
          { optionText: 'cross', isCorrect: true, displayOrder: 1 },
          { optionText: 'arrive', isCorrect: false, displayOrder: 2 },
          { optionText: 'travel', isCorrect: false, displayOrder: 3 },
          { optionText: 'stop', isCorrect: false, displayOrder: 4 },
        ],
      },
    },
  });

  const arrive = await prisma.word.create({
    data: {
      languageId: en.id,
      word: 'arrive',
      lemma: 'arrive',
      partOfSpeech: 'verb',
      pronunciation: '/əˈraɪv/',
      definitionInTargetLanguage:
        'to reach a place, especially at the end of a journey',
      cefrLevel: 'A1',
      sourceName: 'Core vocabulary',
      translations: {
        create: {
          translationLanguageId: es.id,
          meaning: 'llegar',
          isPrimary: true,
        },
      },
      categories: { create: { categoryId: travel.id } },
    },
  });

  const journey = await prisma.word.create({
    data: {
      languageId: en.id,
      word: 'journey',
      lemma: 'journey',
      partOfSpeech: 'noun',
      pronunciation: '/ˈdʒɜːni/',
      definitionInTargetLanguage:
        'an act of travelling from one place to another',
      cefrLevel: 'A2',
      sourceName: 'Core vocabulary',
      translations: {
        create: {
          translationLanguageId: es.id,
          meaning: 'viaje',
          isPrimary: true,
        },
      },
      categories: { create: { categoryId: travel.id } },
    },
  });

  const passport = await prisma.word.create({
    data: {
      languageId: en.id,
      word: 'passport',
      lemma: 'passport',
      partOfSpeech: 'noun',
      pronunciation: '/ˈpɑːspɔːt/',
      definitionInTargetLanguage:
        'an official document proving your identity and nationality, needed to travel abroad',
      cefrLevel: 'A1',
      sourceName: 'Core vocabulary',
      translations: {
        create: {
          translationLanguageId: es.id,
          meaning: 'pasaporte',
          isPrimary: true,
        },
      },
      categories: { create: { categoryId: travel.id } },
    },
  });

  console.log('Seeding review history for "cross"...');
  // Realistic multi-date progression: new -> recognized -> understood -> recalled -> used -> mastered.
  const crossReviewPlan: Array<{ daysAgoValue: number; recallLevel: number }> =
    [
      { daysAgoValue: 19, recallLevel: 2 },
      { daysAgoValue: 17, recallLevel: 3 },
      { daysAgoValue: 13, recallLevel: 4 },
      { daysAgoValue: 6, recallLevel: 5 },
      { daysAgoValue: 0, recallLevel: 5 },
    ];

  const dailyStats = new Map<
    string,
    {
      progressDate: Date;
      newWordsStudied: number;
      wordsRecognized: number;
      wordsUnderstood: number;
      wordsMastered: number;
      wordsReviewed: number;
      correctAnswers: number;
      incorrectAnswers: number;
      studyMinutes: number;
    }
  >();

  function statBucket(date: Date) {
    const key = dateOnly(date).toISOString();
    let bucket = dailyStats.get(key);
    if (!bucket) {
      bucket = {
        progressDate: dateOnly(date),
        newWordsStudied: 0,
        wordsRecognized: 0,
        wordsUnderstood: 0,
        wordsMastered: 0,
        wordsReviewed: 0,
        correctAnswers: 0,
        incorrectAnswers: 0,
        studyMinutes: 0,
      };
      dailyStats.set(key, bucket);
    }
    return bucket;
  }

  let status = 'new';
  let totalReviews = 0;
  let correctReviews = 0;
  let currentStreak = 0;
  let longestStreak = 0;
  let masteredAt: Date | null = null;
  let firstSeenAt: Date | null = null;
  let firstStudiedAt: Date | null = null;
  let lastReviewAt: Date | null = null;
  let nextReviewAt: Date | null = null;
  let intervalDays = 0;

  for (const step of crossReviewPlan) {
    const reviewedAt = daysAgo(step.daysAgoValue);
    if (!firstSeenAt) firstSeenAt = reviewedAt;
    if (!firstStudiedAt) firstStudiedAt = reviewedAt;

    const previousStatus = status;
    const newStatus = nextStatusFor(step.recallLevel, totalReviews);
    intervalDays = intervalDaysFor(step.recallLevel, totalReviews);
    const attemptNextReviewAt = new Date(reviewedAt);
    attemptNextReviewAt.setUTCDate(
      attemptNextReviewAt.getUTCDate() + intervalDays,
    );

    await prisma.reviewAttempt.create({
      data: {
        userId: user.id,
        wordId: cross.id,
        questionId: crossQuestion.id,
        reviewedAt,
        userAnswer: 'cross',
        correctAnswer: 'cross',
        result: 'correct',
        responseTimeSeconds: 3.2 + step.recallLevel * 0.4,
        recallLevel: step.recallLevel,
        statusBefore: previousStatus,
        statusAfter: newStatus,
        nextReviewAt: attemptNextReviewAt,
      },
    });

    if (previousStatus !== newStatus) {
      await prisma.wordStatusHistory.create({
        data: {
          userId: user.id,
          wordId: cross.id,
          oldStatus: previousStatus === 'new' ? null : previousStatus,
          newStatus,
          reason: `Recall level: ${step.recallLevel}; result: correct`,
          changedAt: reviewedAt,
        },
      });
    }

    totalReviews += 1;
    correctReviews += 1;
    currentStreak += 1;
    longestStreak = Math.max(longestStreak, currentStreak);
    lastReviewAt = reviewedAt;
    nextReviewAt = attemptNextReviewAt;
    if (previousStatus !== 'mastered' && newStatus === 'mastered') {
      masteredAt = reviewedAt;
    }
    status = newStatus;

    const bucket = statBucket(reviewedAt);
    bucket.wordsReviewed += 1;
    bucket.correctAnswers += 1;
    bucket.studyMinutes += 3;
    if (step === crossReviewPlan[0]) bucket.newWordsStudied += 1;
    if (newStatus === 'recognized') bucket.wordsRecognized += 1;
    if (newStatus === 'understood') bucket.wordsUnderstood += 1;
    if (newStatus === 'mastered') bucket.wordsMastered += 1;
  }

  await prisma.userWordProgress.create({
    data: {
      userId: user.id,
      wordId: cross.id,
      learningStatus: status as never,
      difficulty: 2,
      firstSeenAt: firstSeenAt ?? undefined,
      firstStudiedAt: firstStudiedAt ?? undefined,
      lastReviewAt: lastReviewAt ?? undefined,
      nextReviewAt: nextReviewAt ?? undefined,
      masteredAt: masteredAt ?? undefined,
      totalReviews,
      correctReviews,
      incorrectReviews: 0,
      currentCorrectStreak: currentStreak,
      longestCorrectStreak: longestStreak,
      reviewIntervalDays: intervalDays,
    },
  });

  // Lighter progress for the supporting words, plus their own daily-stat entries.
  const arriveSeenAt = daysAgo(10);
  await prisma.userWordProgress.create({
    data: {
      userId: user.id,
      wordId: arrive.id,
      learningStatus: 'recognized',
      firstSeenAt: arriveSeenAt,
      firstStudiedAt: arriveSeenAt,
      lastReviewAt: arriveSeenAt,
      nextReviewAt: (() => {
        const d = new Date(arriveSeenAt);
        d.setUTCDate(d.getUTCDate() + 2);
        return d;
      })(),
      totalReviews: 1,
      correctReviews: 1,
      currentCorrectStreak: 1,
      longestCorrectStreak: 1,
      reviewIntervalDays: 2,
    },
  });
  {
    const bucket = statBucket(arriveSeenAt);
    bucket.newWordsStudied += 1;
    bucket.wordsReviewed += 1;
    bucket.correctAnswers += 1;
    bucket.wordsRecognized += 1;
    bucket.studyMinutes += 2;
  }

  const journeySeenAt = daysAgo(4);
  await prisma.userWordProgress.create({
    data: {
      userId: user.id,
      wordId: journey.id,
      learningStatus: 'new',
      firstSeenAt: journeySeenAt,
    },
  });
  {
    const bucket = statBucket(journeySeenAt);
    bucket.newWordsStudied += 1;
    bucket.studyMinutes += 1;
  }

  const passportSeenAt = daysAgo(2);
  await prisma.userWordProgress.create({
    data: {
      userId: user.id,
      wordId: passport.id,
      learningStatus: 'understood',
      firstSeenAt: passportSeenAt,
      firstStudiedAt: passportSeenAt,
      lastReviewAt: passportSeenAt,
      nextReviewAt: (() => {
        const d = new Date(passportSeenAt);
        d.setUTCDate(d.getUTCDate() + 4);
        return d;
      })(),
      totalReviews: 1,
      correctReviews: 1,
      currentCorrectStreak: 1,
      longestCorrectStreak: 1,
      reviewIntervalDays: 4,
    },
  });
  {
    const bucket = statBucket(passportSeenAt);
    bucket.newWordsStudied += 1;
    bucket.wordsReviewed += 1;
    bucket.correctAnswers += 1;
    bucket.wordsUnderstood += 1;
    bucket.studyMinutes += 2;
  }

  console.log('Seeding daily learning stats...');
  for (const bucket of dailyStats.values()) {
    await prisma.dailyLearningStat.upsert({
      where: {
        userId_languageId_progressDate: {
          userId: user.id,
          languageId: en.id,
          progressDate: bucket.progressDate,
        },
      },
      update: {},
      create: {
        userId: user.id,
        languageId: en.id,
        progressDate: bucket.progressDate,
        newWordsStudied: bucket.newWordsStudied,
        wordsRecognized: bucket.wordsRecognized,
        wordsUnderstood: bucket.wordsUnderstood,
        wordsMastered: bucket.wordsMastered,
        wordsReviewed: bucket.wordsReviewed,
        correctAnswers: bucket.correctAnswers,
        incorrectAnswers: bucket.incorrectAnswers,
        studyMinutes: bucket.studyMinutes,
      },
    });
  }

  console.log('Seed complete.');
  await prisma.$disconnect();
}

main().catch(async (error: unknown) => {
  console.error(error);
  await prisma.$disconnect();
  process.exit(1);
});
