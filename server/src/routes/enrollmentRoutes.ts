import { Router } from 'express';
import {
  enrollInCourse,
  getMyEnrollments,
  markLessonComplete,
  unenrollFromCourse,
} from '../controllers/enrollmentController';
import { authenticate } from '../middleware/auth';

const router = Router();

router.use(authenticate);

router.get('/my', getMyEnrollments);
router.post('/', enrollInCourse);
router.delete('/:courseId', unenrollFromCourse);
router.post('/:courseId/lessons/:lessonId/complete', markLessonComplete);

export default router;
