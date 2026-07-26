import axios from 'axios';

/**
 * End-to-end walkthrough mirroring spec §14's required flow:
 * register -> login -> add English -> study today -> answer "cross" ->
 * check history -> dashboard updated -> logout. Runs against a live API
 * instance (started by the `api-e2e` Nx target) backed by the real,
 * seeded MySQL database.
 */
describe('auth + study end-to-end flow', () => {
  const uniqueSuffix = Date.now();
  const username = `e2euser${uniqueSuffix}`;
  const email = `e2e-${uniqueSuffix}@example.com`;
  const password = 'E2eTest!Passw0rd';

  let accessToken: string;
  let refreshCookie: string;
  let englishLanguageId: number;
  let practicedWordId: number;
  let personalizedGoalId: number;

  it('1. registers a new user', async () => {
    const res = await axios.post('/api/v1/auth/register', {
      username,
      email,
      password,
    });
    expect(res.status).toBe(201);
    expect(res.data.email).toBe(email);
    expect(res.data.role).toBe('STUDENT');
    expect(res.data.passwordHash).toBeUndefined();
  });

  it('2. logs in and receives an access token + refresh cookie', async () => {
    const res = await axios.post('/api/v1/auth/login', { email, password });
    expect(res.status).toBe(200);
    expect(typeof res.data.accessToken).toBe('string');
    accessToken = res.data.accessToken;

    const setCookie = res.headers['set-cookie'];
    expect(setCookie).toBeDefined();
    refreshCookie = (setCookie as string[])[0];
  });

  it('3. lists available languages and adds English to the user profile', async () => {
    const languagesRes = await axios.get('/api/v1/languages');
    expect(languagesRes.status).toBe(200);
    const english = languagesRes.data.find(
      (lang: { languageCode: string }) => lang.languageCode === 'en',
    );
    expect(english).toBeDefined();
    englishLanguageId = english.id;

    const addRes = await axios.post(
      '/api/v1/users/me/languages',
      {
        languageId: englishLanguageId,
        dailyNewWordLimit: 15,
        dailyReviewLimit: 45,
      },
      { headers: { Authorization: `Bearer ${accessToken}` } },
    );
    expect(addRes.status).toBe(201);
    expect(addRes.data.language.languageCode).toBe('en');
    expect(addRes.data.currentCefrLevel).toBe('A1');
  });

  it('prevents a student from using administrator endpoints', async () => {
    await expect(
      axios.get('/api/v1/admin/users', {
        headers: { Authorization: `Bearer ${accessToken}` },
      }),
    ).rejects.toMatchObject({ response: { status: 403 } });
  });

  it('4. fetches study/today for the new language', async () => {
    const res = await axios.get(
      `/api/v1/study/today?languageId=${englishLanguageId}`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      },
    );
    expect(res.status).toBe(200);
    expect(res.data.languageId).toBe(englishLanguageId);
    expect(res.data.languageName).toBe('English');
    expect(res.data.currentCefrLevel).toBe('A1');
    expect(res.data.newWordsGoal).toBe(15);
    expect(res.data.levelProgress).toEqual(
      expect.objectContaining({
        wordsAvailable: expect.any(Number),
        wordsStarted: expect.any(Number),
        wordsInProgress: expect.any(Number),
        wordsMastered: expect.any(Number),
        percentage: expect.any(Number),
      }),
    );
    expect(Array.isArray(res.data.scheduledWords)).toBe(true);
  });

  it('5. answers an A1 exercise and creates a ReviewAttempt', async () => {
    const wordsRes = await axios.get(
      `/api/v1/words?languageId=${englishLanguageId}&search=hello&page=1&pageSize=20`,
      { headers: { Authorization: `Bearer ${accessToken}` } },
    );
    practicedWordId = wordsRes.data.data[0].id;
    const questionRes = await axios.get(
      `/api/v1/study/next-question?languageId=${englishLanguageId}&wordId=${practicedWordId}`,
      { headers: { Authorization: `Bearer ${accessToken}` } },
    );
    expect(questionRes.status).toBe(200);
    expect(questionRes.data.word).toBe('hello');
    const { questionId, wordId } = questionRes.data;

    const reviewRes = await axios.post(
      '/api/v1/reviews',
      {
        wordId,
        questionId,
        userAnswer: 'hello',
        recallLevel: 4,
        responseTimeSeconds: 3.1,
      },
      { headers: { Authorization: `Bearer ${accessToken}` } },
    );
    expect(reviewRes.status).toBe(201);
    expect(reviewRes.data.result).toBe('correct');
    expect(reviewRes.data.statusAfter).not.toBe('new');
  });

  it('returns an A1 translation as multiple choice without exposing the correct flag', async () => {
    const wordsRes = await axios.get(
      `/api/v1/words?languageId=${englishLanguageId}&search=actress&page=1&pageSize=20`,
      { headers: { Authorization: `Bearer ${accessToken}` } },
    );
    const actress = wordsRes.data.data.find(
      (word: { word: string }) => word.word === 'actress',
    );
    expect(actress).toBeDefined();

    const questionRes = await axios.get(
      `/api/v1/study/next-question?languageId=${englishLanguageId}&wordId=${actress.id}`,
      { headers: { Authorization: `Bearer ${accessToken}` } },
    );

    expect(questionRes.data).toMatchObject({
      word: 'actress',
      questionText: 'Traduce al inglés',
      promptText: 'actriz',
      partOfSpeech: 'noun',
      cefrLevel: 'A1',
    });
    expect(questionRes.data.options).toHaveLength(4);
    expect(
      questionRes.data.options.map((option: { text: string }) => option.text),
    ).toEqual(expect.arrayContaining(['actress', 'actor', 'singer', 'teacher']));
    for (const option of questionRes.data.options) {
      expect(option).not.toHaveProperty('isCorrect');
    }
  });

  it('continues new-word and optional review practice after daily goals are reached', async () => {
    const config = {
      headers: { Authorization: `Bearer ${accessToken}` },
    };
    await axios.patch(
      `/api/v1/users/me/languages/${englishLanguageId}`,
      { dailyNewWordLimit: 1, dailyReviewLimit: 1 },
      config,
    );

    const newQuestion = await axios.get(
      `/api/v1/study/next-question?languageId=${englishLanguageId}&mode=new`,
      config,
    );
    expect(newQuestion.status).toBe(200);
    expect(newQuestion.data).toHaveProperty('questionId');

    const balancedQuestion = await axios.get(
      `/api/v1/study/next-question?languageId=${englishLanguageId}&mode=balanced`,
      config,
    );
    expect(balancedQuestion.status).toBe(200);
    expect(balancedQuestion.data).toHaveProperty('questionId');

    const reviewQuestion = await axios.get(
      `/api/v1/study/next-question?languageId=${englishLanguageId}&mode=review`,
      config,
    );
    expect(reviewQuestion.status).toBe(200);
    expect(reviewQuestion.data).toHaveProperty('questionId');
  });

  it('serves multiple different exercises consecutively in one balanced session', async () => {
    const config = {
      headers: { Authorization: `Bearer ${accessToken}` },
    };
    const session = await axios.post(
      '/api/v1/study/sessions',
      { languageId: englishLanguageId },
      config,
    );
    const firstQuestion = await axios.get(
      `/api/v1/study/next-question?languageId=${englishLanguageId}&sessionId=${session.data.id}&mode=balanced`,
      config,
    );
    expect(firstQuestion.data).toHaveProperty('questionId');

    await axios.post(
      '/api/v1/reviews',
      {
        wordId: firstQuestion.data.wordId,
        questionId: firstQuestion.data.questionId,
        studySessionId: session.data.id,
        userAnswer: firstQuestion.data.options[0]?.text ?? '',
        recallLevel: 3,
        responseTimeSeconds: 1,
      },
      config,
    );

    const secondQuestion = await axios.get(
      `/api/v1/study/next-question?languageId=${englishLanguageId}&sessionId=${session.data.id}&mode=balanced`,
      config,
    );
    expect(secondQuestion.data).toHaveProperty('questionId');
    expect(secondQuestion.data.wordId).not.toBe(firstQuestion.data.wordId);
  });

  it('creates a personalized goal and generates its practice list', async () => {
    const config = {
      headers: { Authorization: `Bearer ${accessToken}` },
    };
    const catalog = await axios.get(
      `/api/v1/goals/catalog?languageId=${englishLanguageId}&search=hello&page=1&pageSize=20`,
      config,
    );
    expect(catalog.data.cefrLevel).toBe('A1');
    const selectedWord = catalog.data.words.find(
      (word: { word: string }) => word.word === 'hello',
    );
    expect(selectedWord).toBeDefined();
    const selectedQuestion = selectedWord.questions[0];

    const goal = await axios.post(
      '/api/v1/goals',
      {
        languageId: englishLanguageId,
        goalName: 'E2E personalized A1 goal',
        targetWordCount: 1,
        wordIds: [selectedWord.id],
        exerciseTypeIds: [selectedQuestion.exerciseType.id],
        questionIds: [selectedQuestion.id],
        startDate: '2026-07-25',
        targetDate: '2026-12-31',
        dailyNewWordTarget: 1,
        dailyReviewTarget: 5,
        studyFrequency: 'weekdays',
      },
      config,
    );
    expect(goal.status).toBe(201);
    expect(goal.data.cefrLevel).toBe('A1');
    expect(goal.data.words).toHaveLength(1);
    personalizedGoalId = goal.data.id;

    const session = await axios.post(
      '/api/v1/study/sessions',
      { languageId: englishLanguageId, goalId: personalizedGoalId },
      config,
    );
    const question = await axios.get(
      `/api/v1/study/next-question?languageId=${englishLanguageId}&goalId=${personalizedGoalId}&sessionId=${session.data.id}`,
      config,
    );
    expect(question.data.word).toBe('hello');
    expect(question.data.questionId).toBe(selectedQuestion.id);
  });

  it('rejects every STUDENT vocabulary mutation with 403', async () => {
    const config = {
      headers: { Authorization: `Bearer ${accessToken}` },
    };
    const attempts = [
      axios.post('/api/v1/words', {}, config),
      axios.patch(`/api/v1/words/${practicedWordId}`, {}, config),
      axios.delete(`/api/v1/words/${practicedWordId}`, config),
    ];

    for (const attempt of attempts) {
      await expect(attempt).rejects.toMatchObject({
        response: { status: 403 },
      });
    }
  });

  it('6. shows the answered attempt in the word history', async () => {
    const progress = await axios.get(
      `/api/v1/words/${practicedWordId}/progress`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      },
    );
    expect(progress.status).toBe(200);
    expect(progress.data.wordId).toBe(practicedWordId);
    expect(progress.data.progress.totalReviews).toBeGreaterThanOrEqual(1);

    const res = await axios.get(
      `/api/v1/progress/words/${practicedWordId}/history`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      },
    );
    expect(res.status).toBe(200);
    expect(Array.isArray(res.data)).toBe(true);
    expect(res.data.length).toBeGreaterThanOrEqual(1);
    expect(res.data[res.data.length - 1].userAnswer).toBe('hello');
  });

  it('7. reflects the review in the dashboard', async () => {
    const res = await axios.get(
      `/api/v1/progress/dashboard?languageId=${englishLanguageId}`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      },
    );
    expect(res.status).toBe(200);
    expect(res.data.totalWordsStarted).toBeGreaterThanOrEqual(1);
    expect(res.data.totalReviews).toBeGreaterThanOrEqual(1);
  });

  it('8. logs out and revokes the refresh session', async () => {
    const res = await axios.post(
      '/api/v1/auth/logout',
      {},
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          Cookie: refreshCookie,
        },
      },
    );
    expect(res.status).toBe(204);

    await expect(
      axios.post(
        '/api/v1/auth/refresh',
        {},
        { headers: { Cookie: refreshCookie } },
      ),
    ).rejects.toMatchObject({ response: { status: 401 } });
  });

  it('rejects access to a protected route without a token', async () => {
    await expect(axios.get('/api/v1/users/me')).rejects.toMatchObject({
      response: { status: 401 },
    });
  });

  it('rejects a duplicate registration with the same email', async () => {
    await expect(
      axios.post('/api/v1/auth/register', {
        username: `${username}-2`,
        email,
        password,
      }),
    ).rejects.toMatchObject({ response: { status: 409 } });
  });
});
