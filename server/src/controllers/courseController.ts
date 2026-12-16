import path from 'path';
import fs from 'fs';
import { Response } from 'express';
import { z } from 'zod';
import { env } from '../config/env';
import { AuthRequest } from '../middleware/auth';
import { safeUnlink } from '../middleware/upload';
import { Assignment } from '../models/Assignment';
import { Certificate } from '../models/Certificate';
import { Course } from '../models/Course';
import { Enrollment } from '../models/Enrollment';
import { Lesson } from '../models/Lesson';
import { Module } from '../models/Module';
import { Quiz } from '../models/Quiz';
import { QuizAttempt } from '../models/QuizAttempt';
import { Submission } from '../models/Submission';
import { getOrderedCourseLessonIds, isLessonUnlocked, syncEnrollmentProgress } from '../services/progressService';
import { AppError, asyncHandler } from '../utils/errors';

const courseCreateSchema = z.object({
  title: z.string().trim().min(3).max(160),
  description: z.string().trim().min(10).max(4000),
  category: z.string().trim().min(2).max(80),
  level: z.enum(['Beginner', 'Intermediate', 'Advanced']).default('Beginner'),
  thumbnail: z.string().trim().max(500).optional(),
  sequentialUnlock: z
    .union([z.boolean(), z.string().transform((v) => v === 'true')])
    .optional(),
});

const courseUpdateSchema = courseCreateSchema.partial().extend({
  status: z.enum(['draft', 'published', 'archived']).optional(),
});

const moduleSchema = z.object({
  title: z.string().trim().min(2).max(160),
});

const lessonSchema = z.object({
  title: z.string().trim().min(2).max(180),
  type: z.enum(['text', 'video', 'file']),
  content: z.string().optional(),
  videoUrl: z.string().trim().optional(),
  durationMinutes: z.coerce.number().min(1).max(600).optional(),
});

async function assertCourseOwnerOrAdmin(courseId: string | string[], req: AuthRequest) {
  const course = await Course.findById(String(courseId));
  if (!course) throw new AppError('Course not found', 404);
  if (!req.user) throw new AppError('Authentication required', 401);

  const isOwner = course.instructor.toString() === req.user._id.toString();
  if (req.user.role !== 'admin' && !isOwner) {
    throw new AppError('Forbidden: you can only manage your own courses', 403);
  }
  return course;
}

export const listCourses = asyncHandler(async (req: AuthRequest, res: Response) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 9));
  const search = String(req.query.search || '').trim();
  const category = String(req.query.category || '').trim();
  const level = String(req.query.level || '').trim();
  const sort = String(req.query.sort || 'newest');
  const mine = req.query.mine === 'true';

  const filter: Record<string, unknown> = {};

  if (mine && req.user) {
    if (req.user.role === 'instructor') {
      filter.instructor = req.user._id;
    } else if (req.user.role !== 'admin') {
      filter.status = 'published';
    }
  } else {
    // Public catalog strictly exposes published courses only
    filter.status = 'published';
  }

  if (category && category !== 'All') filter.category = category;
  if (level && level !== 'All') filter.level = level;
  if (search) {
    filter.$or = [
      { title: { $regex: search, $options: 'i' } },
      { description: { $regex: search, $options: 'i' } },
      { category: { $regex: search, $options: 'i' } },
    ];
  }

  let sortObj: Record<string, 1 | -1> = { createdAt: -1 };
  if (sort === 'popular') sortObj = { enrollmentCount: -1, createdAt: -1 };
  if (sort === 'title') sortObj = { title: 1 };

  const [courses, total, categories] = await Promise.all([
    Course.find(filter)
      .populate('instructor', 'name email avatar')
      .sort(sortObj)
      .skip((page - 1) * limit)
      .limit(limit),
    Course.countDocuments(filter),
    Course.distinct('category', { status: 'published' }),
  ]);

  res.json({
    success: true,
    courses,
    categories,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  });
});

export const getCourseDetails = asyncHandler(async (req: AuthRequest, res: Response) => {
  const course = await Course.findById(req.params.id).populate(
    'instructor',
    'name email avatar role'
  );
  if (!course) throw new AppError('Course not found', 404);

  const isInstructorOwner =
    req.user && course.instructor._id.toString() === req.user._id.toString();
  const isAdmin = req.user?.role === 'admin';

  if (course.status !== 'published' && !isInstructorOwner && !isAdmin) {
    throw new AppError('Course is not published', 404);
  }

  const [modules, lessons, quizzes, assignments, enrollment] = await Promise.all([
    Module.find({ course: course._id }).sort({ order: 1, createdAt: 1 }),
    Lesson.find({ course: course._id }).sort({ order: 1, createdAt: 1 }),
    Quiz.find({ course: course._id }).select('title description timeLimitMinutes passingScore maxAttempts questions._id'),
    Assignment.find({ course: course._id }).sort({ createdAt: 1 }),
    req.user ? Enrollment.findOne({ student: req.user._id, course: course._id }) : null,
  ]);

  const completedSet = new Set(
    (enrollment?.completedLessons || []).map((id) => id.toString())
  );
  const canViewContent = Boolean(enrollment || isInstructorOwner || isAdmin);

  const syllabus = modules.map((mod) => ({
    _id: mod._id,
    title: mod.title,
    order: mod.order,
    lessons: lessons
      .filter((l) => l.module.toString() === mod._id.toString())
      .map((l) => ({
        _id: l._id,
        title: l.title,
        order: l.order,
        type: l.type,
        durationMinutes: l.durationMinutes,
        completed: completedSet.has(l._id.toString()),
        ...(canViewContent
          ? {
              originalFileName: l.originalFileName,
              hasFile: Boolean(l.storedFileName),
            }
          : {}),
      })),
  }));

  res.json({
    success: true,
    course,
    syllabus,
    quizzes: quizzes.map((q) => ({
      _id: q._id,
      title: q.title,
      description: q.description,
      timeLimitMinutes: q.timeLimitMinutes,
      passingScore: q.passingScore,
      maxAttempts: q.maxAttempts,
      questionCount: q.questions.length,
    })),
    assignments,
    enrollment,
  });
});

export const createCourse = asyncHandler(async (req: AuthRequest, res: Response) => {
  if (!req.user) throw new AppError('Authentication required', 401);

  const parsed = courseCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new AppError('Validation failed', 400, parsed.error.flatten().fieldErrors);
  }

  const thumbnail = req.file
    ? `/api/uploads/public/${req.file.filename}`
    : parsed.data.thumbnail || '';

  const course = await Course.create({
    ...parsed.data,
    thumbnail,
    instructor: req.user._id,
    status: 'draft',
  });

  res.status(201).json({ success: true, course });
});

export const updateCourse = asyncHandler(async (req: AuthRequest, res: Response) => {
  const course = await assertCourseOwnerOrAdmin(req.params.id, req);

  const parsed = courseUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new AppError('Validation failed', 400, parsed.error.flatten().fieldErrors);
  }

  // Enforce admin approval for instructors when attempting to publish
  if (
    parsed.data.status === 'published' &&
    req.user?.role === 'instructor' &&
    !req.user.isApproved
  ) {
    throw new AppError(
      'Your instructor account must be approved by an Admin before publishing courses.',
      403
    );
  }

  Object.assign(course, parsed.data);
  if (req.file) {
    course.thumbnail = `/api/uploads/public/${req.file.filename}`;
  }
  await course.save();

  res.json({ success: true, course });
});

export const deleteCourse = asyncHandler(async (req: AuthRequest, res: Response) => {
  const course = await assertCourseOwnerOrAdmin(req.params.id, req);

  const lessons = await Lesson.find({ course: course._id });
  for (const lesson of lessons) {
    if (lesson.storedFileName) {
      safeUnlink(path.join(env.uploadDir, 'lessons', lesson.storedFileName));
    }
  }

  const submissions = await Submission.find({ course: course._id });
  for (const sub of submissions) {
    safeUnlink(path.join(env.uploadDir, 'assignments', sub.storedFileName));
  }

  await Promise.all([
    Module.deleteMany({ course: course._id }),
    Lesson.deleteMany({ course: course._id }),
    Enrollment.deleteMany({ course: course._id }),
    Quiz.deleteMany({ course: course._id }),
    QuizAttempt.deleteMany({ course: course._id }),
    Assignment.deleteMany({ course: course._id }),
    Submission.deleteMany({ course: course._id }),
    Certificate.deleteMany({ course: course._id }),
    course.deleteOne(),
  ]);

  res.json({ success: true, message: 'Course deleted successfully' });
});

export const createModule = asyncHandler(async (req: AuthRequest, res: Response) => {
  const course = await assertCourseOwnerOrAdmin(req.params.courseId, req);
  const parsed = moduleSchema.safeParse(req.body);
  if (!parsed.success) throw new AppError('Module title is required', 400);

  const count = await Module.countDocuments({ course: course._id });
  const mod = await Module.create({
    course: course._id,
    title: parsed.data.title,
    order: count,
  });

  res.status(201).json({ success: true, module: mod });
});

export const updateModule = asyncHandler(async (req: AuthRequest, res: Response) => {
  await assertCourseOwnerOrAdmin(req.params.courseId, req);
  const parsed = moduleSchema.safeParse(req.body);
  if (!parsed.success) throw new AppError('Module title is required', 400);

  const mod = await Module.findOneAndUpdate(
    { _id: req.params.moduleId, course: req.params.courseId },
    { title: parsed.data.title },
    { new: true }
  );
  if (!mod) throw new AppError('Module not found', 404);

  res.json({ success: true, module: mod });
});

export const deleteModule = asyncHandler(async (req: AuthRequest, res: Response) => {
  await assertCourseOwnerOrAdmin(req.params.courseId, req);
  const mod = await Module.findOne({ _id: req.params.moduleId, course: req.params.courseId });
  if (!mod) throw new AppError('Module not found', 404);

  const lessons = await Lesson.find({ module: mod._id });
  for (const l of lessons) {
    if (l.storedFileName) safeUnlink(path.join(env.uploadDir, 'lessons', l.storedFileName));
  }
  await Lesson.deleteMany({ module: mod._id });
  await mod.deleteOne();

  // Recalculate progress for enrolled students
  const enrollments = await Enrollment.find({ course: req.params.courseId });
  await Promise.all(enrollments.map((e) => syncEnrollmentProgress(e._id)));

  res.json({ success: true, message: 'Module deleted' });
});

export const reorderModules = asyncHandler(async (req: AuthRequest, res: Response) => {
  await assertCourseOwnerOrAdmin(req.params.courseId, req);
  const moduleIds = z.array(z.string()).parse(req.body.moduleIds);

  await Promise.all(
    moduleIds.map((id, index) =>
      Module.updateOne({ _id: id, course: req.params.courseId }, { $set: { order: index } })
    )
  );

  const modules = await Module.find({ course: req.params.courseId }).sort({ order: 1 });
  res.json({ success: true, modules });
});

export const createLesson = asyncHandler(async (req: AuthRequest, res: Response) => {
  const course = await assertCourseOwnerOrAdmin(req.params.courseId, req);
  const mod = await Module.findOne({ _id: req.params.moduleId, course: course._id });
  if (!mod) throw new AppError('Module not found', 404);

  const parsed = lessonSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new AppError('Validation failed', 400, parsed.error.flatten().fieldErrors);
  }

  const count = await Lesson.countDocuments({ module: mod._id });
  const lesson = await Lesson.create({
    course: course._id,
    module: mod._id,
    title: parsed.data.title,
    type: parsed.data.type,
    content: parsed.data.content || '',
    videoUrl: parsed.data.videoUrl || '',
    durationMinutes: parsed.data.durationMinutes || 10,
    order: count,
    ...(req.file
      ? {
          storedFileName: req.file.filename,
          originalFileName: req.file.originalname,
          mimeType: req.file.mimetype,
          fileSize: req.file.size,
        }
      : {}),
  });

  const enrollments = await Enrollment.find({ course: course._id });
  await Promise.all(enrollments.map((e) => syncEnrollmentProgress(e._id)));

  res.status(201).json({ success: true, lesson });
});

export const updateLesson = asyncHandler(async (req: AuthRequest, res: Response) => {
  await assertCourseOwnerOrAdmin(req.params.courseId, req);
  const lesson = await Lesson.findOne({
    _id: req.params.lessonId,
    course: req.params.courseId,
  });
  if (!lesson) throw new AppError('Lesson not found', 404);

  const parsed = lessonSchema.partial().safeParse(req.body);
  if (!parsed.success) throw new AppError('Validation failed', 400);

  Object.assign(lesson, parsed.data);
  if (req.file) {
    if (lesson.storedFileName) {
      safeUnlink(path.join(env.uploadDir, 'lessons', lesson.storedFileName));
    }
    lesson.storedFileName = req.file.filename;
    lesson.originalFileName = req.file.originalname;
    lesson.mimeType = req.file.mimetype;
    lesson.fileSize = req.file.size;
  }
  await lesson.save();

  res.json({ success: true, lesson });
});

export const deleteLesson = asyncHandler(async (req: AuthRequest, res: Response) => {
  await assertCourseOwnerOrAdmin(req.params.courseId, req);
  const lesson = await Lesson.findOne({
    _id: req.params.lessonId,
    course: req.params.courseId,
  });
  if (!lesson) throw new AppError('Lesson not found', 404);

  if (lesson.storedFileName) {
    safeUnlink(path.join(env.uploadDir, 'lessons', lesson.storedFileName));
  }
  await lesson.deleteOne();

  const enrollments = await Enrollment.find({ course: req.params.courseId });
  await Promise.all(enrollments.map((e) => syncEnrollmentProgress(e._id)));

  res.json({ success: true, message: 'Lesson deleted' });
});

export const reorderLessons = asyncHandler(async (req: AuthRequest, res: Response) => {
  await assertCourseOwnerOrAdmin(req.params.courseId, req);
  const lessonIds = z.array(z.string()).parse(req.body.lessonIds);

  await Promise.all(
    lessonIds.map((id, index) =>
      Lesson.updateOne(
        { _id: id, course: req.params.courseId, module: req.params.moduleId },
        { $set: { order: index } }
      )
    )
  );

  const lessons = await Lesson.find({ module: req.params.moduleId }).sort({ order: 1 });
  res.json({ success: true, lessons });
});

/**
 * Protected lesson player endpoint: enforces enrollment & optional sequential unlock on the server.
 */
export const getLessonContent = asyncHandler(async (req: AuthRequest, res: Response) => {
  if (!req.user) throw new AppError('Authentication required', 401);

  const course = await Course.findById(req.params.courseId);
  if (!course) throw new AppError('Course not found', 404);

  const lesson = await Lesson.findOne({ _id: req.params.lessonId, course: course._id });
  if (!lesson) throw new AppError('Lesson not found', 404);

  const isOwner = course.instructor.toString() === req.user._id.toString();
  const isAdmin = req.user.role === 'admin';

  let enrollment = null;
  if (!isOwner && !isAdmin) {
    enrollment = await Enrollment.findOne({ student: req.user._id, course: course._id });
    if (!enrollment) {
      throw new AppError('You must enroll in this course to access lesson content', 403);
    }

    const orderedIds = await getOrderedCourseLessonIds(course._id);
    const completedIds = enrollment.completedLessons.map((id) => id.toString());
    if (!isLessonUnlocked(orderedIds, completedIds, lesson._id.toString(), course.sequentialUnlock)) {
      throw new AppError(
        'Sequential unlock is enabled: complete previous lessons before accessing this lesson.',
        403
      );
    }

    enrollment.lastViewedLesson = lesson._id;
    await enrollment.save();
  }

  res.json({
    success: true,
    lesson,
    enrollment,
  });
});

export const downloadLessonFile = asyncHandler(async (req: AuthRequest, res: Response) => {
  if (!req.user) throw new AppError('Authentication required', 401);

  const course = await Course.findById(req.params.courseId);
  if (!course) throw new AppError('Course not found', 404);

  const lesson = await Lesson.findOne({ _id: req.params.lessonId, course: course._id });
  if (!lesson || !lesson.storedFileName) {
    throw new AppError('Downloadable file not found for this lesson', 404);
  }

  const isOwner = course.instructor.toString() === req.user._id.toString();
  const isAdmin = req.user.role === 'admin';
  if (!isOwner && !isAdmin) {
    const enrollment = await Enrollment.findOne({ student: req.user._id, course: course._id });
    if (!enrollment) {
      throw new AppError('Forbidden: enroll in this course to download lesson materials', 403);
    }
  }

  const filePath = path.join(env.uploadDir, 'lessons', lesson.storedFileName);
  if (!fs.existsSync(filePath)) {
    throw new AppError('Stored file missing on server', 404);
  }

  res.download(filePath, lesson.originalFileName || lesson.storedFileName);
});
