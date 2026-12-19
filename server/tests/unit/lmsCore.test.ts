import mongoose from 'mongoose';
import { describe, expect, it } from 'vitest';
import { evaluateCertificateEligibility } from '../../src/services/certificateService';
import { calculateProgressPercent, isLessonUnlocked } from '../../src/services/progressService';
import { gradeQuizQuestions } from '../../src/services/quizService';
import { generateCertificateId } from '../../src/utils/crypto';

describe('Unit Tests: Quiz Grading, Progress Calculation & Certificate Eligibility', () => {
  describe('Quiz Grading', () => {
    const q1Id = new mongoose.Types.ObjectId();
    const q1OptA = new mongoose.Types.ObjectId();
    const q1OptB = new mongoose.Types.ObjectId();

    const q2Id = new mongoose.Types.ObjectId();
    const q2OptA = new mongoose.Types.ObjectId();
    const q2OptB = new mongoose.Types.ObjectId();
    const q2OptC = new mongoose.Types.ObjectId();

    const q3Id = new mongoose.Types.ObjectId();
    const q3True = new mongoose.Types.ObjectId();
    const q3False = new mongoose.Types.ObjectId();

    const questions = [
      {
        _id: q1Id,
        type: 'single-choice' as const,
        points: 1,
        options: [
          { _id: q1OptA, text: 'Server', isCorrect: true },
          { _id: q1OptB, text: 'Client only', isCorrect: false },
        ],
      },
      {
        _id: q2Id,
        type: 'multiple-choice' as const,
        points: 2,
        options: [
          { _id: q2OptA, text: 'Validate MIME', isCorrect: true },
          { _id: q2OptB, text: 'Enforce 5MB limit', isCorrect: true },
          { _id: q2OptC, text: 'Run uploaded script', isCorrect: false },
        ],
      },
      {
        _id: q3Id,
        type: 'true-false' as const,
        points: 1,
        options: [
          { _id: q3True, text: 'True', isCorrect: true },
          { _id: q3False, text: 'False', isCorrect: false },
        ],
      },
    ];

    it('awards 100% and passes when all answers match exactly', () => {
      const result = gradeQuizQuestions(
        questions,
        [
          { questionId: q1Id.toString(), selectedOptionIds: [q1OptA.toString()] },
          {
            questionId: q2Id.toString(),
            selectedOptionIds: [q2OptB.toString(), q2OptA.toString()],
          },
          { questionId: q3Id.toString(), selectedOptionIds: [q3True.toString()] },
        ],
        60
      );

      expect(result.earnedPoints).toBe(4);
      expect(result.totalPoints).toBe(4);
      expect(result.score).toBe(100);
      expect(result.passed).toBe(true);
    });

    it('does not award partial points on multiple-choice if an incorrect option is included', () => {
      const result = gradeQuizQuestions(
        questions,
        [
          { questionId: q1Id.toString(), selectedOptionIds: [q1OptA.toString()] },
          {
            questionId: q2Id.toString(),
            selectedOptionIds: [q2OptA.toString(), q2OptB.toString(), q2OptC.toString()],
          },
          { questionId: q3Id.toString(), selectedOptionIds: [q3True.toString()] },
        ],
        60
      );

      expect(result.earnedPoints).toBe(2);
      expect(result.score).toBe(50);
      expect(result.passed).toBe(false);
    });
  });

  describe('Progress Calculation & Sequential Unlock', () => {
    it('calculates bounded progress percentages accurately', () => {
      expect(calculateProgressPercent(0, 0)).toBe(0);
      expect(calculateProgressPercent(1, 3)).toBe(33);
      expect(calculateProgressPercent(2, 3)).toBe(67);
      expect(calculateProgressPercent(5, 3)).toBe(100);
    });

    it('enforces sequential lesson unlock when enabled', () => {
      const ordered = ['l1', 'l2', 'l3'];
      expect(isLessonUnlocked(ordered, [], 'l1', true)).toBe(true);
      expect(isLessonUnlocked(ordered, [], 'l2', true)).toBe(false);
      expect(isLessonUnlocked(ordered, ['l1'], 'l2', true)).toBe(true);
      expect(isLessonUnlocked(ordered, ['l1'], 'l3', true)).toBe(false);
      expect(isLessonUnlocked(ordered, [], 'l3', false)).toBe(true);
    });
  });

  describe('Certificate Eligibility & Unguessable IDs', () => {
    it('requires all lessons, passed quizzes, and assignments graded at or above their passing mark', () => {
      const ok = evaluateCertificateEligibility({
        totalLessons: 4,
        completedLessonsCount: 4,
        quizIds: ['q1', 'q2'],
        passedQuizIds: ['q1', 'q2'],
        assignments: [{ id: 'a1', passingMark: 60 }],
        gradedAssignmentResults: [{ assignmentId: 'a1', grade: 60 }],
      });
      expect(ok.eligible).toBe(true);
      expect(ok.reasons).toHaveLength(0);

      const ungradedAssignment = evaluateCertificateEligibility({
        totalLessons: 4,
        completedLessonsCount: 4,
        quizIds: ['q1'],
        passedQuizIds: ['q1'],
        assignments: [{ id: 'a1', passingMark: 60 }],
        gradedAssignmentResults: [],
      });
      expect(ungradedAssignment.eligible).toBe(false);
      expect(ungradedAssignment.assignmentsPassed).toBe(false);

      const failingAssignment = evaluateCertificateEligibility({
        totalLessons: 4,
        completedLessonsCount: 4,
        quizIds: ['q1'],
        passedQuizIds: ['q1'],
        assignments: [{ id: 'a1', passingMark: 60 }],
        gradedAssignmentResults: [{ assignmentId: 'a1', grade: 59 }],
      });
      expect(failingAssignment.eligible).toBe(false);
      expect(failingAssignment.reasons).toContain(
        '1 assignment(s) still need a passing grade.'
      );

      const unpassedQuiz = evaluateCertificateEligibility({
        totalLessons: 4,
        completedLessonsCount: 4,
        quizIds: ['q1'],
        passedQuizIds: [],
        assignments: [{ id: 'a1', passingMark: 60 }],
        gradedAssignmentResults: [{ assignmentId: 'a1', grade: 60 }],
      });
      expect(unpassedQuiz.eligible).toBe(false);
      expect(unpassedQuiz.quizzesPassed).toBe(false);
    });

    it('generates random, non-sequential certificate IDs', () => {
      const id1 = generateCertificateId();
      const id2 = generateCertificateId();
      expect(id1).toMatch(/^CERT-[0-9A-F]{20}$/);
      expect(id1).not.toBe(id2);
    });
  });
});
