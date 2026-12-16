import { Router } from 'express';
import {
  approveInstructor,
  getAdminStats,
  getInstructorDashboard,
  listAdminCertificates,
  listAdminCourses,
  listAdminUsers,
} from '../controllers/dashboardController';
import { authenticate, authorize } from '../middleware/auth';

const router = Router();

router.use(authenticate);

router.get('/instructor', authorize('instructor', 'admin'), getInstructorDashboard);

router.get('/admin/stats', authorize('admin'), getAdminStats);
router.get('/admin/users', authorize('admin'), listAdminUsers);
router.patch('/admin/users/:userId/approve', authorize('admin'), approveInstructor);
router.get('/admin/courses', authorize('admin'), listAdminCourses);
router.get('/admin/certificates', authorize('admin'), listAdminCertificates);

export default router;
