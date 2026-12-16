import { Router } from 'express';
import {
  createAssignment,
  deleteAssignment,
  downloadSubmissionFile,
  gradeSubmission,
  listAssignmentSubmissions,
  listCourseAssignments,
  submitAssignment,
} from '../controllers/assignmentController';
import { authenticate, authorize } from '../middleware/auth';
import { uploadAssignmentFile } from '../middleware/upload';

const router = Router();

router.use(authenticate);

router.get('/course/:courseId', listCourseAssignments);
router.post('/course/:courseId', authorize('instructor', 'admin'), createAssignment);
router.delete('/:assignmentId', authorize('instructor', 'admin'), deleteAssignment);

router.post(
  '/:assignmentId/submit',
  uploadAssignmentFile.single('file'),
  submitAssignment
);
router.get(
  '/:assignmentId/submissions',
  authorize('instructor', 'admin'),
  listAssignmentSubmissions
);
router.patch(
  '/submissions/:submissionId/grade',
  authorize('instructor', 'admin'),
  gradeSubmission
);
router.get('/submissions/:submissionId/download', downloadSubmissionFile);

export default router;
