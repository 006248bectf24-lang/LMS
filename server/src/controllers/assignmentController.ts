import fs from 'fs';
import path from 'path';
import { Response } from 'express';
import { z } from 'zod';
import { env } from '../config/env';
import { AuthRequest } from '../middleware/auth';
import { safeUnlink, verifyFileMagicBytes } from '../middleware/upload';
import { Assignment } from '../models/Assignment';
import { Course } from '../models/Course';
import { Enrollment } from '../models/Enrollment';
import { ISubmission, Submission } from '../models/Submission';
import { User } from '../models/User';
import { checkAndIssueCertificate } from '../services/certificateService';
import { enqueueEmail } from '../services/emailService';
import { createNotification } from '../services/notificationService';
import { AppError, asyncHandler } from '../utils/errors';

const assignmentSchema = z.object({
  title: z.string().trim().min(3).max(180),
  description: z.string().trim().min(5).max(4000),
  passingMark: z.coerce.number().min(0).max(100).default(50),
  dueDate: z.string().optional(),
});

const gradeSchema = z.object({
  grade: z.coerce.number().min(0).max(100),
  feedback: z.string().trim().max(2000).default(''),
});

export const createAssignment = asyncHandler(async (req: AuthRequest, res: Response) => {
  if (!req.user) throw new AppError('Authentication required', 401);

  const course = await Course.findById(req.params.courseId);
  if (!course) throw new AppError('Course not found', 404);

  if (req.user.role !== 'admin' && course.instructor.toString() !== req.user._id.toString()) {
    throw new AppError('Forbidden: you can only create assignments in your own courses', 403);
  }

  const parsed = assignmentSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new AppError('Validation failed', 400, parsed.error.flatten().fieldErrors);
  }

  const assignment = await Assignment.create({
    course: course._id,
    title: parsed.data.title,
    description: parsed.data.description,
    passingMark: parsed.data.passingMark,
    dueDate: parsed.data.dueDate ? new Date(parsed.data.dueDate) : undefined,
  });

  res.status(201).json({ success: true, assignment });
});

export const deleteAssignment = asyncHandler(async (req: AuthRequest, res: Response) => {
  if (!req.user) throw new AppError('Authentication required', 401);

  const assignment = await Assignment.findById(req.params.assignmentId);
  if (!assignment) throw new AppError('Assignment not found', 404);

  const course = await Course.findById(assignment.course);
  if (
    course &&
    req.user.role !== 'admin' &&
    course.instructor.toString() !== req.user._id.toString()
  ) {
    throw new AppError('Forbidden', 403);
  }

  const submissions = await Submission.find({ assignment: assignment._id });
  for (const sub of submissions) {
    safeUnlink(path.join(env.uploadDir, 'assignments', sub.storedFileName));
  }
  await Submission.deleteMany({ assignment: assignment._id });
  await assignment.deleteOne();

  res.json({ success: true, message: 'Assignment deleted' });
});

export const listCourseAssignments = asyncHandler(async (req: AuthRequest, res: Response) => {
  if (!req.user) throw new AppError('Authentication required', 401);

  const course = await Course.findById(req.params.courseId);
  if (!course) throw new AppError('Course not found', 404);

  const isOwnerOrAdmin =
    req.user.role === 'admin' || course.instructor.toString() === req.user._id.toString();

  if (!isOwnerOrAdmin) {
    const enrollment = await Enrollment.findOne({ student: req.user._id, course: course._id });
    if (!enrollment) throw new AppError('Enroll in this course to view assignments', 403);
  }

  const assignments = await Assignment.find({ course: course._id }).sort({ createdAt: 1 });
  const mySubmissions = await Submission.find({
    course: course._id,
    student: req.user._id,
  });
  const subByAssignment = new Map(mySubmissions.map((s) => [s.assignment.toString(), s]));

  const payload = assignments.map((a) => ({
    ...a.toObject(),
    mySubmission: subByAssignment.get(a._id.toString()) || null,
  }));

  res.json({ success: true, assignments: payload });
});

export const submitAssignment = asyncHandler(async (req: AuthRequest, res: Response) => {
  if (!req.user) throw new AppError('Authentication required', 401);

  const assignment = await Assignment.findById(req.params.assignmentId);
  if (!assignment) {
    if (req.file) safeUnlink(req.file.path);
    throw new AppError('Assignment not found', 404);
  }

  const enrollment = await Enrollment.findOne({
    student: req.user._id,
    course: assignment.course,
  });
  if (!enrollment) {
    if (req.file) safeUnlink(req.file.path);
    throw new AppError('You must be enrolled in this course to submit assignments', 403);
  }

  if (!req.file) {
    throw new AppError('Please upload a PDF, ZIP, or image file (max 5 MB)', 400);
  }

  // Verify actual magic bytes to block spoofed file extensions
  const ext = path.extname(req.file.originalname).toLowerCase();
  if (!verifyFileMagicBytes(req.file.path, ext)) {
    safeUnlink(req.file.path);
    throw new AppError('File signature does not match its extension', 400);
  }

  const existing = await Submission.findOne({
    assignment: assignment._id,
    student: req.user._id,
  });

  let submission: ISubmission;
  let statusCode = 201;
  if (existing) {
    safeUnlink(path.join(env.uploadDir, 'assignments', existing.storedFileName));
    existing.storedFileName = req.file.filename;
    existing.originalFileName = req.file.originalname;
    existing.mimeType = req.file.mimetype;
    existing.fileSize = req.file.size;
    existing.notes = String(req.body.notes || '');
    existing.status = 'submitted';
    existing.grade = undefined;
    existing.feedback = '';
    existing.gradedAt = undefined;
    existing.gradedBy = undefined;
    submission = await existing.save();
    statusCode = 200;
  } else {
    submission = await Submission.create({
      assignment: assignment._id,
      course: assignment.course,
      student: req.user._id,
      storedFileName: req.file.filename,
      originalFileName: req.file.originalname,
      mimeType: req.file.mimetype,
      fileSize: req.file.size,
      notes: String(req.body.notes || ''),
      status: 'submitted',
    });
  }

  const certOutcome = await checkAndIssueCertificate(req.user._id, assignment.course);

  res.status(statusCode).json({
    success: true,
    submission,
    certificateIssued: certOutcome.issued,
    certificate: certOutcome.certificate,
    eligibility: certOutcome.eligibility,
  });
});

export const listAssignmentSubmissions = asyncHandler(async (req: AuthRequest, res: Response) => {
  if (!req.user) throw new AppError('Authentication required', 401);

  const assignment = await Assignment.findById(req.params.assignmentId);
  if (!assignment) throw new AppError('Assignment not found', 404);

  const course = await Course.findById(assignment.course);
  if (!course) throw new AppError('Course not found', 404);

  if (req.user.role !== 'admin' && course.instructor.toString() !== req.user._id.toString()) {
    throw new AppError('Forbidden: only the course instructor or admin can view all submissions', 403);
  }

  const submissions = await Submission.find({ assignment: assignment._id })
    .populate('student', 'name email avatar')
    .sort({ createdAt: -1 });

  res.json({ success: true, assignment, submissions });
});

export const gradeSubmission = asyncHandler(async (req: AuthRequest, res: Response) => {
  if (!req.user) throw new AppError('Authentication required', 401);

  const submission = await Submission.findById(req.params.submissionId);
  if (!submission) throw new AppError('Submission not found', 404);

  const [course, assignment] = await Promise.all([
    Course.findById(submission.course),
    Assignment.findById(submission.assignment),
  ]);
  if (!course || !assignment) throw new AppError('Course or assignment not found', 404);

  if (req.user.role !== 'admin' && course.instructor.toString() !== req.user._id.toString()) {
    throw new AppError('Forbidden: only the course instructor or admin can grade submissions', 403);
  }

  const parsed = gradeSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new AppError('Grade must be between 0 and 100', 400);
  }

  submission.grade = parsed.data.grade;
  submission.feedback = parsed.data.feedback;
  submission.status = 'graded';
  submission.gradedBy = req.user._id;
  submission.gradedAt = new Date();
  await submission.save();

  const student = await User.findById(submission.student);
  if (student) {
    await createNotification({
      userId: student._id,
      title: 'Assignment Graded',
      message: `Your submission for "${assignment.title}" received ${submission.grade}/100.`,
      type: 'assignment_graded',
      link: `/learn/${course._id}`,
    });

    await enqueueEmail({
      to: student.email,
      subject: `Assignment Graded: ${assignment.title}`,
      text: `Hi ${student.name},\n\nYour assignment "${assignment.title}" in "${course.title}" has been graded.\nScore: ${submission.grade}/100\nFeedback: ${submission.feedback || 'None'}\n`,
      html: `<p>Hi <strong>${student.name}</strong>,</p><p>Your assignment <strong>${assignment.title}</strong> in <strong>${course.title}</strong> has been graded.</p><p><strong>Score:</strong> ${submission.grade}/100</p><p><strong>Feedback:</strong> ${submission.feedback || 'No additional comments'}</p>`,
    });
  }

  const certOutcome = await checkAndIssueCertificate(submission.student, course._id);

  res.json({
    success: true,
    submission,
    certificateIssued: certOutcome.issued,
    certificate: certOutcome.certificate,
  });
});

/**
 * Protected file download endpoint: prevents users from accessing files belonging to others.
 */
export const downloadSubmissionFile = asyncHandler(async (req: AuthRequest, res: Response) => {
  if (!req.user) throw new AppError('Authentication required', 401);

  const submission = await Submission.findById(req.params.submissionId);
  if (!submission) throw new AppError('Submission not found', 404);

  const course = await Course.findById(submission.course);
  const isStudentOwner = submission.student.toString() === req.user._id.toString();
  const isInstructorOwner =
    course && course.instructor.toString() === req.user._id.toString();
  const isAdmin = req.user.role === 'admin';

  if (!isStudentOwner && !isInstructorOwner && !isAdmin) {
    throw new AppError('Forbidden: you do not have access to this submission file', 403);
  }

  const filePath = path.join(env.uploadDir, 'assignments', submission.storedFileName);
  if (!fs.existsSync(filePath)) {
    throw new AppError('Stored file not found on server', 404);
  }

  res.download(filePath, submission.originalFileName);
});
