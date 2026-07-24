import { evaluateAnswer } from './answer-evaluator';

describe('evaluateAnswer', () => {
  it('matches exact strategy only on identical string (case-sensitive)', () => {
    const question = { correctAnswer: 'cross', acceptedAnswers: null, answerEvaluationStrategy: 'exact' };
    expect(evaluateAnswer(question, 'cross')).toBe('correct');
    expect(evaluateAnswer(question, 'Cross')).toBe('incorrect');
  });

  it('matches case_insensitive strategy regardless of case/whitespace', () => {
    const question = { correctAnswer: 'cross', acceptedAnswers: null, answerEvaluationStrategy: 'case_insensitive' };
    expect(evaluateAnswer(question, 'CROSS')).toBe('correct');
    expect(evaluateAnswer(question, '  cross  ')).toBe('correct');
    expect(evaluateAnswer(question, 'crossx')).toBe('incorrect');
  });

  it('accepts any answer in acceptedAnswers, not just correctAnswer', () => {
    const question = {
      correctAnswer: 'cross',
      acceptedAnswers: ['cross', 'crossed'],
      answerEvaluationStrategy: 'case_insensitive',
    };
    expect(evaluateAnswer(question, 'crossed')).toBe('correct');
  });

  it('contains_lemma matches a substring of the answer', () => {
    const question = { correctAnswer: 'cross', acceptedAnswers: null, answerEvaluationStrategy: 'contains_lemma' };
    expect(evaluateAnswer(question, 'I will cross the street')).toBe('correct');
    expect(evaluateAnswer(question, 'I will run')).toBe('incorrect');
  });

  it('returns partial when the question has no correct/accepted answers at all', () => {
    const question = { correctAnswer: null, acceptedAnswers: null, answerEvaluationStrategy: 'manual' };
    expect(evaluateAnswer(question, 'anything')).toBe('partial');
  });

  it('falls back to case-insensitive matching for manual/semantic strategies', () => {
    const question = { correctAnswer: 'cross', acceptedAnswers: null, answerEvaluationStrategy: 'semantic' };
    expect(evaluateAnswer(question, 'Cross')).toBe('correct');
  });
});
