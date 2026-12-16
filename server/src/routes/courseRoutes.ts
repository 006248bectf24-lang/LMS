import { Router } from 'express';
import {
  createCourse,
  createLesson,
  createModule,
  deleteCourse,
  deleteLesson,
  deleteModule,
  downloadLessonFile,
  getCourseDetails,
  getLessonContent,
  listCourses,
  reorderLessons,
  reorderModules,
  updateCourse,
  updateLesson,
  updateModule,
} from '../controllers/courseController';
import { authenticate, authorize, optionalAuth } from '../middleware/auth';
import { uploadLessonFile, uploadPublicImage } from '../middleware/upload';

const router = Router();

router.get('/', optionalAuth, listCourses);
router.get('/:id', optionalAuth, getCourseDetails);

router.post(
  '/',
  authenticate,
  authorize('instructor', 'admin'),
  uploadPublicImage.single('thumbnail'),
  createCourse
);
router.patch(
  '/:id',
  authenticate,
  authorize('instructor', 'admin'),
  uploadPublicImage.single('thumbnail'),
  updateCourse
);
router.delete('/:id', authenticate, authorize('instructor', 'admin'), deleteCourse);

// Module authoring
router.post('/:courseId/modules', authenticate, authorize('instructor', 'admin'), createModule);
router.put(
  '/:courseId/modules/reorder',
  authenticate,
  authorize('instructor', 'admin'),
  reorderModules
);
router.patch(
  '/:courseId/modules/:moduleId',
  authenticate,
  authorize('instructor', 'admin'),
  updateModule
);
router.delete(
  '/:courseId/modules/:moduleId',
  authenticate,
  authorize('instructor', 'admin'),
  deleteModule
);

// Lesson authoring & protected viewing
router.post(
  '/:courseId/modules/:moduleId/lessons',
  authenticate,
  authorize('instructor', 'admin'),
  uploadLessonFile.single('file'),
  createLesson
);
router.put(
  '/:courseId/modules/:moduleId/lessons/reorder',
  authenticate,
  authorize('instructor', 'admin'),
  reorderLessons
);
router.patch(
  '/:courseId/lessons/:lessonId',
  authenticate,
  authorize('instructor', 'admin'),
  uploadLessonFile.single('file'),
  updateLesson
);
router.delete(
  '/:courseId/lessons/:lessonId',
  authenticate,
  authorize('instructor', 'admin'),
  deleteLesson
);

router.get('/:courseId/lessons/:lessonId', authenticate, getLessonContent);
router.get('/:courseId/lessons/:lessonId/download', authenticate, downloadLessonFile);

export default router;
