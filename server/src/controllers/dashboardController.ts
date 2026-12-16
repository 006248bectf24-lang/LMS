import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { Certificate } from '../models/Certificate';
import { Course } from '../models/Course';
import { EmailJob } from '../models/EmailJob';
import { Enrollment } from '../models/Enrollment';
import { QuizAttempt } from '../models/QuizAttempt';
import { Submission } from '../models/Submission';
import { User } from '../models/User';
import { createNotification } from '../services/notificationService';
import { AppError, asyncHandler } from '../utils/errors';

export const getInstructorDashboard = asyncHandler(async (req: AuthRequest, res: Response) => {
  if (!req.user) throw new AppError('Authentication required', 401);

  const courses = await Course.find({ instructor: req.user._id }).sort({ createdAt: -1 });
  const courseIds = courses.map((c) => c._id);

  const [enrollments, quizAttempts, pendingSubmissions] = await Promise.all([
    Enrollment.find({ course: { $in: courseIds } }),
    QuizAttempt.find({ course: { $in: courseIds }, status: 'submitted' }),
    Submission.find({ course: { $in: courseIds }, status: 'submitted' })
      .populate('student', 'name email')
      .populate('assignment', 'title passingMark')
      .populate('course', 'title')
      .sort({ createdAt: 1 }),
  ]);

  const totalEnrollments = enrollments.length;
  const completedEnrollments = enrollments.filter((e) => e.status === 'completed').length;
  const completionRate =
    totalEnrollments > 0 ? Math.round((completedEnrollments / totalEnrollments) * 100) : 0;

  const averageQuizScore =
    quizAttempts.length > 0
      ? Math.round(quizAttempts.reduce((acc, a) => acc + a.score, 0) / quizAttempts.length)
      : 0;

  res.json({
    success: true,
    stats: {
      totalCourses: courses.length,
      publishedCourses: courses.filter((c) => c.status === 'published').length,
      enrolledStudents: totalEnrollments,
      completionRate,
      averageQuizScore,
      pendingSubmissionsCount: pendingSubmissions.length,
    },
    pendingSubmissions,
    courses,
  });
});

export const getAdminStats = asyncHandler(async (_req: AuthRequest, res: Response) => {
  const [
    totalUsers,
    studentsCount,
    instructorsCount,
    pendingInstructorsCount,
    totalCourses,
    publishedCourses,
    totalEnrollments,
    completedEnrollments,
    validCertificates,
    revokedCertificates,
    emailStats,
  ] = await Promise.all([
    User.countDocuments(),
    User.countDocuments({ role: 'student' }),
    User.countDocuments({ role: 'instructor' }),
    User.countDocuments({ role: 'instructor', isApproved: false }),
    Course.countDocuments(),
    Course.countDocuments({ status: 'published' }),
    Enrollment.countDocuments(),
    Enrollment.countDocuments({ status: 'completed' }),
    Certificate.countDocuments({ status: 'valid' }),
    Certificate.countDocuments({ status: 'revoked' }),
    EmailJob.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
  ]);

  res.json({
    success: true,
    stats: {
      totalUsers,
      studentsCount,
      instructorsCount,
      pendingInstructorsCount,
      totalCourses,
      publishedCourses,
      totalEnrollments,
      completedEnrollments,
      validCertificates,
      revokedCertificates,
      emailQueue: Object.fromEntries(emailStats.map((e) => [e._id, e.count])),
    },
  });
});

export const listAdminUsers = asyncHandler(async (_req: AuthRequest, res: Response) => {
  const users = await User.find().sort({ createdAt: -1 });
  res.json({ success: true, users });
});

export const approveInstructor = asyncHandler(async (req: AuthRequest, res: Response) => {
  const user = await User.findById(req.params.userId);
  if (!user) throw new AppError('User not found', 404);
  if (user.role !== 'instructor') {
    throw new AppError('Only instructor accounts require approval', 400);
  }

  const approve = req.body?.approved !== undefined ? Boolean(req.body.approved) : true;
  user.isApproved = approve;
  await user.save();

  await createNotification({
    userId: user._id,
    title: approve ? 'Instructor Account Approved' : 'Instructor Approval Revoked',
    message: approve
      ? 'Your instructor account has been approved. You can now publish courses.'
      : 'Your instructor publishing approval has been paused by an administrator.',
    type: 'account',
    link: '/instructor',
  });

  res.json({ success: true, user });
});

export const listAdminCourses = asyncHandler(async (_req: AuthRequest, res: Response) => {
  const courses = await Course.find()
    .populate('instructor', 'name email isApproved')
    .sort({ createdAt: -1 });
  res.json({ success: true, courses });
});

export const listAdminCertificates = asyncHandler(async (_req: AuthRequest, res: Response) => {
  const certificates = await Certificate.find().sort({ issuedAt: -1 });
  res.json({ success: true, certificates });
});
