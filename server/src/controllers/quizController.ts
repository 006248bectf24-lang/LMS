import { Response } from 'express';
import { z } from 'zod';
import { AuthRequest } from '../middleware/auth';
import { Course } from '../models/Course';
import { Enrollment } from '../models/Enrollment';
import { Quiz } from '../models/Quiz';
import { QuizAttempt } from '../models/QuizAttempt';
import { checkAndIssueCertificate } from '../services/certificateService';
import {
  buildRandomizedAttemptOrders,
  formatAttemptQuestionsForStudent,
  gradeQuizQuestions,
} from '../services/quizService';
import { AppError, asyncHandler } from '../utils/errors';

const questionSchema = z.object({
  text: z.string().trim().min(3),
  type: z.enum(['single-choice', 'multiple-choice', 'true-false']),
  points: z.coerce.number().min(1).max(100).default(1),
  options: z
    .array(
      z.object({
        text: z.string().trim().min(1),
        isCorrect: z.boolean(),
      })
    )
    .min(2),
});

const quizSchema = z.object({
  title: z.string().trim().min(3).max(160),
  description: z.string().trim().max(1000).optional(),
  module: z.string().optional(),
  timeLimitMinutes: z.coerce.number().min(1).max(240).default(15),
  passingScore: z.coerce.number().min(0).max(100).default(60),
  maxAttempts: z.coerce.number().min(1).max(20).default(3),
  questions: z.array(questionSchema).min(1),
});

const submitAttemptSchema = z.object({
  answers: z
    .array(
      z.object({
        questionId: z.string(),
        selectedOptionIds: z.array(z.string()),
      })
    )
    .default([]),
});

async function assertQuizOwnerOrAdmin(courseId: string | string[], req: AuthRequest) {
  const course = await Course.findById(String(courseId));
  if (!course) throw new AppError('Course not found', 404);
  if (!req.user) throw new AppError('Authentication required', 401);
  if (req.user.role !== 'admin' && course.instructor.toString() !== req.user._id.toString()) {
    throw new AppError('Forbidden: you can only manage quizzes in your own courses', 403);
  }
  return course;
}

export const createQuiz = asyncHandler(async (req: AuthRequest, res: Response) => {
  const course = await assertQuizOwnerOrAdmin(req.params.courseId, req);
  const parsed = quizSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new AppError('Validation failed', 400, parsed.error.flatten().fieldErrors);
  }

  for (const q of parsed.data.questions) {
    const correctCount = q.options.filter((o) => o.isCorrect).length;
    if (correctCount === 0) {
      throw new AppError(`Question "${q.text}" must have at least one correct option`, 400);
    }
    if ((q.type === 'single-choice' || q.type === 'true-false') && correctCount !== 1) {
      throw new AppError(
        `Question "${q.text}" (${q.type}) must have exactly one correct option`,
        400
      );
    }
  }

  const quiz = await Quiz.create({
    ...parsed.data,
    module: parsed.data.module || undefined,
    course: course._id,
  });

  res.status(201).json({ success: true, quiz });
});

export const updateQuiz = asyncHandler(async (req: AuthRequest, res: Response) => {
  const quiz = await Quiz.findById(req.params.quizId);
  if (!quiz) throw new AppError('Quiz not found', 404);
  await assertQuizOwnerOrAdmin(quiz.course.toString(), req);

  const parsed = quizSchema.partial().safeParse(req.body);
  if (!parsed.success) throw new AppError('Validation failed', 400);

  Object.assign(quiz, parsed.data);
  await quiz.save();
  res.json({ success: true, quiz });
});

export const deleteQuiz = asyncHandler(async (req: AuthRequest, res: Response) => {
  const quiz = await Quiz.findById(req.params.quizId);
  if (!quiz) throw new AppError('Quiz not found', 404);
  await assertQuizOwnerOrAdmin(quiz.course.toString(), req);

  await QuizAttempt.deleteMany({ quiz: quiz._id });
  await quiz.deleteOne();
  res.json({ success: true, message: 'Quiz deleted' });
});

export const listCourseQuizzes = asyncHandler(async (req: AuthRequest, res: Response) => {
  if (!req.user) throw new AppError('Authentication required', 401);
  const course = await Course.findById(req.params.courseId);
  if (!course) throw new AppError('Course not found', 404);

  const isOwnerOrAdmin =
    req.user.role === 'admin' || course.instructor.toString() === req.user._id.toString();

  if (!isOwnerOrAdmin) {
    const enrollment = await Enrollment.findOne({ student: req.user._id, course: course._id });
    if (!enrollment) throw new AppError('Enroll in this course to view quizzes', 403);
  }

  const quizzes = await Quiz.find({ course: course._id }).sort({ createdAt: 1 });
  const attempts = await QuizAttempt.find({ course: course._id, student: req.user._id }).sort({
    attemptNumber: -1,
  });

  const payload = quizzes.map((q) => {
    const myAttempts = attempts.filter((a) => a.quiz.toString() === q._id.toString());
    return {
      _id: q._id,
      title: q.title,
      description: q.description,
      timeLimitMinutes: q.timeLimitMinutes,
      passingScore: q.passingScore,
      maxAttempts: q.maxAttempts,
      questionCount: q.questions.length,
      attemptsUsed: myAttempts.length,
      bestScore: myAttempts.length > 0 ? Math.max(...myAttempts.map((a) => a.score)) : null,
      passed: myAttempts.some((a) => a.passed),
      latestAttemptId: myAttempts[0]?._id || null,
      attempts: myAttempts.map((a) => ({
        _id: a._id,
        attemptNumber: a.attemptNumber,
        status: a.status,
        score: a.score,
        passed: a.passed,
        startedAt: a.startedAt,
        submittedAt: a.submittedAt,
      })),
      // Only expose full answer keys to course instructor or admin
      ...(isOwnerOrAdmin ? { questions: q.questions } : {}),
    };
  });

  res.json({ success: true, quizzes: payload });
});

export const startQuizAttempt = asyncHandler(async (req: AuthRequest, res: Response) => {
  if (!req.user) throw new AppError('Authentication required', 401);

  const quiz = await Quiz.findById(req.params.quizId);
  if (!quiz) throw new AppError('Quiz not found', 404);

  const enrollment = await Enrollment.findOne({ student: req.user._id, course: quiz.course });
  if (!enrollment) {
    throw new AppError('You must be enrolled in this course to take the quiz', 403);
  }

  // Resume active non-expired attempt if one exists
  const activeAttempt = await QuizAttempt.findOne({
    quiz: quiz._id,
    student: req.user._id,
    status: 'in_progress',
  });

  if (activeAttempt) {
    if (new Date() <= activeAttempt.expiresAt) {
      res.json({
        success: true,
        attempt: {
          _id: activeAttempt._id,
          quizId: quiz._id,
          title: quiz.title,
          attemptNumber: activeAttempt.attemptNumber,
          startedAt: activeAttempt.startedAt,
          expiresAt: activeAttempt.expiresAt,
          timeLimitMinutes: quiz.timeLimitMinutes,
          passingScore: quiz.passingScore,
          status: activeAttempt.status,
          questions: formatAttemptQuestionsForStudent(quiz.questions, activeAttempt),
        },
      });
      return;
    }
    // Auto-mark stale attempt as expired
    activeAttempt.status = 'expired';
    await activeAttempt.save();
  }

  const totalAttempts = await QuizAttempt.countDocuments({
    quiz: quiz._id,
    student: req.user._id,
  });

  if (totalAttempts >= quiz.maxAttempts) {
    throw new AppError(
      `Maximum attempt limit (${quiz.maxAttempts}) reached for this quiz.`,
      400
    );
  }

  const startedAt = new Date();
  const expiresAt = new Date(startedAt.getTime() + quiz.timeLimitMinutes * 60 * 1000);
  const { questionOrder, optionOrders } = buildRandomizedAttemptOrders(quiz.questions);

  const attempt = await QuizAttempt.create({
    quiz: quiz._id,
    course: quiz.course,
    student: req.user._id,
    attemptNumber: totalAttempts + 1,
    startedAt,
    expiresAt,
    status: 'in_progress',
    questionOrder,
    optionOrders,
  });

  res.status(201).json({
    success: true,
    attempt: {
      _id: attempt._id,
      quizId: quiz._id,
      title: quiz.title,
      attemptNumber: attempt.attemptNumber,
      startedAt: attempt.startedAt,
      expiresAt: attempt.expiresAt,
      timeLimitMinutes: quiz.timeLimitMinutes,
      passingScore: quiz.passingScore,
      status: attempt.status,
      questions: formatAttemptQuestionsForStudent(quiz.questions, attempt),
    },
  });
});

export const getQuizAttempt = asyncHandler(async (req: AuthRequest, res: Response) => {
  if (!req.user) throw new AppError('Authentication required', 401);

  const attempt = await QuizAttempt.findById(req.params.attemptId);
  if (!attempt) throw new AppError('Quiz attempt not found', 404);

  if (attempt.student.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
    throw new AppError('Forbidden: you can only view your own quiz attempts', 403);
  }

  const quiz = await Quiz.findById(attempt.quiz);
  if (!quiz) throw new AppError('Quiz not found', 404);

  if (attempt.status === 'in_progress') {
    if (new Date() > attempt.expiresAt) {
      attempt.status = 'expired';
      await attempt.save();
    } else {
      // Hide correct answers until attempt is finished
      res.json({
        success: true,
        attempt: {
          _id: attempt._id,
          quizId: quiz._id,
          courseId: quiz.course,
          title: quiz.title,
          attemptNumber: attempt.attemptNumber,
          startedAt: attempt.startedAt,
          expiresAt: attempt.expiresAt,
          timeLimitMinutes: quiz.timeLimitMinutes,
          passingScore: quiz.passingScore,
          status: attempt.status,
          questions: formatAttemptQuestionsForStudent(quiz.questions, attempt),
        },
      });
      return;
    }
  }

  // Finished or expired: return answer review
  const answerMap = new Map(
    attempt.answers.map((a) => [
      a.questionId.toString(),
      a.selectedOptionIds.map((id) => id.toString()),
    ])
  );

  const qMap = new Map(quiz.questions.map((q) => [q._id.toString(), q]));
  const review = attempt.questionOrder
    .map((qId) => {
      const q = qMap.get(qId.toString());
      if (!q) return null;
      const selected = answerMap.get(q._id.toString()) || [];
      return {
        _id: q._id,
        text: q.text,
        type: q.type,
        points: q.points,
        selectedOptionIds: selected,
        options: q.options.map((o) => ({
          _id: o._id,
          text: o.text,
          isCorrect: o.isCorrect,
        })),
      };
    })
    .filter(Boolean);

  res.json({
    success: true,
    attempt: {
      _id: attempt._id,
      quizId: quiz._id,
      courseId: quiz.course,
      title: quiz.title,
      attemptNumber: attempt.attemptNumber,
      startedAt: attempt.startedAt,
      expiresAt: attempt.expiresAt,
      submittedAt: attempt.submittedAt,
      status: attempt.status,
      score: attempt.score,
      earnedPoints: attempt.earnedPoints,
      totalPoints: attempt.totalPoints,
      passed: attempt.passed,
      passingScore: quiz.passingScore,
      review,
    },
  });
});

export const submitQuizAttempt = asyncHandler(async (req: AuthRequest, res: Response) => {
  if (!req.user) throw new AppError('Authentication required', 401);

  const attempt = await QuizAttempt.findById(req.params.attemptId);
  if (!attempt) throw new AppError('Quiz attempt not found', 404);

  if (attempt.student.toString() !== req.user._id.toString()) {
    throw new AppError('Forbidden: cannot submit another student attempt', 403);
  }

  if (attempt.status !== 'in_progress') {
    throw new AppError('This quiz attempt has already been finalized', 400);
  }

  // Enforce timer strictly on the server
  const now = new Date();
  if (now > attempt.expiresAt) {
    attempt.status = 'expired';
    attempt.submittedAt = now;
    await attempt.save();
    throw new AppError('Time limit exceeded: submission rejected by server', 400);
  }

  const parsed = submitAttemptSchema.safeParse(req.body);
  if (!parsed.success) throw new AppError('Invalid answers payload', 400);

  const quiz = await Quiz.findById(attempt.quiz);
  if (!quiz) throw new AppError('Quiz not found', 404);

  const gradeResult = gradeQuizQuestions(quiz.questions, parsed.data.answers, quiz.passingScore);

  attempt.answers = parsed.data.answers.map((a) => ({
    questionId: a.questionId as unknown as typeof attempt.answers[0]['questionId'],
    selectedOptionIds:
      a.selectedOptionIds as unknown as typeof attempt.answers[0]['selectedOptionIds'],
  }));
  attempt.earnedPoints = gradeResult.earnedPoints;
  attempt.totalPoints = gradeResult.totalPoints;
  attempt.score = gradeResult.score;
  attempt.passed = gradeResult.passed;
  attempt.status = 'submitted';
  attempt.submittedAt = now;
  await attempt.save();

  const certOutcome = await checkAndIssueCertificate(req.user._id, quiz.course);

  res.json({
    success: true,
    result: {
      attemptId: attempt._id,
      score: attempt.score,
      earnedPoints: attempt.earnedPoints,
      totalPoints: attempt.totalPoints,
      passed: attempt.passed,
      passingScore: quiz.passingScore,
      breakdown: gradeResult.breakdown,
      certificateIssued: certOutcome.issued,
      certificate: certOutcome.certificate,
    },
  });
});
