import { Router } from 'express';
import {
  createQuiz,
  deleteQuiz,
  getQuizAttempt,
  listCourseQuizzes,
  startQuizAttempt,
  submitQuizAttempt,
  updateQuiz,
} from '../controllers/quizController';
import { authenticate, authorize } from '../middleware/auth';

const router = Router();

router.use(authenticate);

router.get('/course/:courseId', listCourseQuizzes);
router.post('/course/:courseId', authorize('instructor', 'admin'), createQuiz);
router.patch('/:quizId', authorize('instructor', 'admin'), updateQuiz);
router.delete('/:quizId', authorize('instructor', 'admin'), deleteQuiz);

router.post('/:quizId/attempts', startQuizAttempt);
router.get('/attempts/:attemptId', getQuizAttempt);
router.post('/attempts/:attemptId/submit', submitQuizAttempt);

export default router;
