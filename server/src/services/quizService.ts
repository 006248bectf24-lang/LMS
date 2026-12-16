import { IQuizQuestion } from '../models/Quiz';
import { IQuizAttempt } from '../models/QuizAttempt';
import { shuffleArray } from '../utils/crypto';

export interface SubmittedAnswerInput {
  questionId: string;
  selectedOptionIds: string[];
}

export interface GradedQuestionResult {
  questionId: string;
  isCorrect: boolean;
  earnedPoints: number;
  maxPoints: number;
  selectedOptionIds: string[];
  correctOptionIds: string[];
}

export interface QuizGradeResult {
  earnedPoints: number;
  totalPoints: number;
  score: number;
  passed: boolean;
  breakdown: GradedQuestionResult[];
}

/**
 * Pure grading function for single-choice, multiple-choice, and true/false questions.
 * Multiple-choice requires an exact set match of all correct options.
 */
export function gradeQuizQuestions(
  questions: Pick<IQuizQuestion, '_id' | 'type' | 'points' | 'options'>[],
  submittedAnswers: SubmittedAnswerInput[],
  passingScore: number
): QuizGradeResult {
  const answerMap = new Map<string, string[]>();
  for (const ans of submittedAnswers) {
    answerMap.set(ans.questionId, Array.from(new Set(ans.selectedOptionIds)));
  }

  let earnedPoints = 0;
  let totalPoints = 0;
  const breakdown: GradedQuestionResult[] = [];

  for (const q of questions) {
    const qId = q._id.toString();
    const maxPoints = q.points || 1;
    totalPoints += maxPoints;

    const correctOptionIds = q.options
      .filter((opt) => opt.isCorrect)
      .map((opt) => opt._id.toString())
      .sort();

    const selected = [...(answerMap.get(qId) || [])].sort();

    const isCorrect =
      selected.length === correctOptionIds.length &&
      selected.every((val, idx) => val === correctOptionIds[idx]);

    const awarded = isCorrect ? maxPoints : 0;
    earnedPoints += awarded;

    breakdown.push({
      questionId: qId,
      isCorrect,
      earnedPoints: awarded,
      maxPoints,
      selectedOptionIds: selected,
      correctOptionIds,
    });
  }

  const score = totalPoints > 0 ? Math.round((earnedPoints / totalPoints) * 100) : 0;
  const passed = score >= passingScore;

  return {
    earnedPoints,
    totalPoints,
    score,
    passed,
    breakdown,
  };
}

/**
 * Builds randomized question order and randomized option orders per question for a new attempt.
 */
export function buildRandomizedAttemptOrders(questions: IQuizQuestion[]): {
  questionOrder: string[];
  optionOrders: Record<string, string[]>;
} {
  const shuffledQuestions = shuffleArray(questions);
  const questionOrder = shuffledQuestions.map((q) => q._id.toString());
  const optionOrders: Record<string, string[]> = {};

  for (const q of shuffledQuestions) {
    optionOrders[q._id.toString()] = shuffleArray(q.options).map((opt) => opt._id.toString());
  }

  return { questionOrder, optionOrders };
}

/**
 * Returns attempt questions in the persisted randomized order WITHOUT exposing `isCorrect`.
 */
export function formatAttemptQuestionsForStudent(
  questions: IQuizQuestion[],
  attempt: Pick<IQuizAttempt, 'questionOrder' | 'optionOrders'>
) {
  const questionMap = new Map(questions.map((q) => [q._id.toString(), q]));

  return attempt.questionOrder
    .map((qId) => {
      const q = questionMap.get(qId.toString());
      if (!q) return null;

      const optOrder = attempt.optionOrders?.[q._id.toString()] || [];
      const optMap = new Map(q.options.map((o) => [o._id.toString(), o]));
      const orderedOptions =
        optOrder.length > 0
          ? optOrder.map((oId) => optMap.get(oId)).filter(Boolean)
          : q.options;

      return {
        _id: q._id.toString(),
        text: q.text,
        type: q.type,
        points: q.points,
        // Never include `isCorrect` while attempt is in progress
        options: orderedOptions.map((o) => ({
          _id: o!._id.toString(),
          text: o!.text,
        })),
      };
    })
    .filter(Boolean);
}
