export type ReviewResult = 'correct' | 'incorrect' | 'partial';

export interface EvaluableQuestion {
  correctAnswer: string | null;
  acceptedAnswers: unknown;
  answerEvaluationStrategy: string;
}

function normalize(value: string): string {
  return value.trim().toLowerCase();
}

function acceptedAnswerList(question: EvaluableQuestion): string[] {
  const answers: string[] = [];
  if (question.correctAnswer) answers.push(question.correctAnswer);
  if (Array.isArray(question.acceptedAnswers)) {
    for (const candidate of question.acceptedAnswers) {
      if (typeof candidate === 'string') answers.push(candidate);
    }
  }
  return answers;
}

/**
 * Evaluates a submitted answer against a question's correct/accepted
 * answers using its configured strategy. `manual`/`semantic` strategies
 * have no automated grader in this MVP (see docs/architecture.md §8); they
 * fall back to exact/case-insensitive matching, which is a documented
 * simplification, not a silent gap.
 */
export function evaluateAnswer(question: EvaluableQuestion, userAnswer: string): ReviewResult {
  const candidates = acceptedAnswerList(question);
  if (candidates.length === 0) {
    return 'partial';
  }

  const trimmedAnswer = userAnswer.trim();

  switch (question.answerEvaluationStrategy) {
    case 'exact':
      return candidates.includes(trimmedAnswer) ? 'correct' : 'incorrect';
    case 'contains_lemma':
      return candidates.some((candidate) => normalize(trimmedAnswer).includes(normalize(candidate)))
        ? 'correct'
        : 'incorrect';
    case 'manual':
    case 'semantic':
    case 'case_insensitive':
    default:
      return candidates.some((candidate) => normalize(candidate) === normalize(trimmedAnswer))
        ? 'correct'
        : 'incorrect';
  }
}
