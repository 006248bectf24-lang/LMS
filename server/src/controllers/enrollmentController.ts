import { Response } from 'express';
import { z } from 'zod';
import { env } from '../config/env';
import { AuthRequest } from '../middleware/auth';
import { Certificate } from '../models/Certificate';
import { Course } from '../models/Course';
import { Enrollment } from '../models/Enrollment';
import { Lesson } from '../models/Lesson';
import {
  checkAndIssueCertificate,
  getStudentCourseEligibility,
} from '../services/certificateService';
import { enqueueEmail } from '../services/emailService';
import { createNotification } from '../services/notificationService';
import {
  calculateProgressPercent,
  getOrderedCourseLessonIds,
  isLessonUnlocked,
} from '../services/progressService';
import { AppError, asyncHandler } from '../utils/errors';

const enrollSchema = z.object({
  courseId: z.string().min(1, 'courseId is required'),
});

export const enrollInCourse = asyncHandler(async (req: AuthRequest, res: Response) => {
  if (!req.user) throw new AppError('Authentication required', 401);

  const parsed = enrollSchema.safeParse(req.body);
  if (!parsed.success) throw new AppError('courseId is required', 400);

  const course = await Course.findById(parsed.data.courseId);
  if (!course || course.status !== 'published') {
    throw new AppError('Published course not found', 404);
  }

  const existing = await Enrollment.findOne({ student: req.user._id, course: course._id });
  if (existing) {
    throw new AppError('You are already enrolled in this course', 409);
  }

  const orderedLessonIds = await getOrderedCourseLessonIds(course._id);
  const enrollment = await Enrollment.create({
    student: req.user._id,
    course: course._id,
    lastViewedLesson: orderedLessonIds[0] || undefined,
    progressPercent: 0,
  });

  await Course.updateOne({ _id: course._id }, { $inc: { enrollmentCount: 1 } });

  await createNotification({
    userId: req.user._id,
    title: 'Enrollment Confirmed',
    message: `You are now enrolled in "${course.title}".`,
    type: 'enrollment',
    link: `/learn/${course._id}`,
  });

  await enqueueEmail({
    to: req.user.email,
    subject: `Enrolled in ${course.title}`,
    text: `Hi ${req.user.name},\n\nYou have successfully enrolled in "${course.title}". Start learning at ${env.clientUrl}/learn/${course._id}\n`,
    html: `<p>Hi <strong>${req.user.name}</strong>,</p><p>You have successfully enrolled in <strong>${course.title}</strong>.</p><p><a href="${env.clientUrl}/learn/${course._id}">Go to Course Player</a></p>`,
  });

  res.status(201).json({ success: true, enrollment });
});

export const unenrollFromCourse = asyncHandler(async (req: AuthRequest, res: Response) => {
  if (!req.user) throw new AppError('Authentication required', 401);

  const enrollment = await Enrollment.findOneAndDelete({
    student: req.user._id,
    course: req.params.courseId,
  });

  if (!enrollment) {
    throw new AppError('Enrollment not found', 404);
  }

  await Course.updateOne(
    { _id: req.params.courseId, enrollmentCount: { $gt: 0 } },
    { $inc: { enrollmentCount: -1 } }
  );

  res.json({ success: true, message: 'Unenrolled from course successfully' });
});

export const getMyEnrollments = asyncHandler(async (req: AuthRequest, res: Response) => {
  if (!req.user) throw new AppError('Authentication required', 401);

  const enrollments = await Enrollment.find({ student: req.user._id })
    .populate({
      path: 'course',
      populate: { path: 'instructor', select: 'name avatar' },
    })
    .sort({ updatedAt: -1 });

  const certificates = await Certificate.find({ student: req.user._id });
  const certByCourse = new Map(certificates.map((c) => [c.course.toString(), c]));

  const items = await Promise.all(
    enrollments
      .filter((e) => e.course)
      .map(async (e) => {
        const courseObj = e.course as unknown as { _id: { toString(): string } };
        const courseId = courseObj._id.toString();
        const eligibility = await getStudentCourseEligibility(req.user!._id, courseId);
        return {
          enrollment: e,
          certificate: certByCourse.get(courseId) || null,
          eligibility,
        };
      })
  );

  res.json({ success: true, enrollments: items });
});

export const markLessonComplete = asyncHandler(async (req: AuthRequest, res: Response) => {
  if (!req.user) throw new AppError('Authentication required', 401);

  const { courseId, lessonId } = req.params;
  const [course, lesson, enrollment] = await Promise.all([
    Course.findById(courseId),
    Lesson.findOne({ _id: lessonId, course: courseId }),
    Enrollment.findOne({ student: req.user._id, course: courseId }),
  ]);

  if (!course) throw new AppError('Course not found', 404);
  if (!lesson) throw new AppError('Lesson not found', 404);
  if (!enrollment) throw new AppError('You are not enrolled in this course', 403);

  const orderedIds = await getOrderedCourseLessonIds(course._id);
  const completedIds = enrollment.completedLessons.map((id) => id.toString());

  if (!isLessonUnlocked(orderedIds, completedIds, lesson._id.toString(), course.sequentialUnlock)) {
    throw new AppError(
      'Sequential unlock is enabled: complete previous lessons first.',
      403
    );
  }

  if (!completedIds.includes(lesson._id.toString())) {
    enrollment.completedLessons.push(lesson._id);
  }
  enrollment.lastViewedLesson = lesson._id;
  enrollment.progressPercent = calculateProgressPercent(
    enrollment.completedLessons.length,
    orderedIds.length
  );
  await enrollment.save();

  const certOutcome = await checkAndIssueCertificate(req.user._id, course._id);

  res.json({
    success: true,
    enrollment,
    certificateIssued: certOutcome.issued,
    certificate: certOutcome.certificate,
    eligibility: certOutcome.eligibility,
  });
});
