import mongoose from 'mongoose';
import PDFDocument from 'pdfkit';
import QRCode from 'qrcode';
import { env } from '../config/env';
import { Assignment } from '../models/Assignment';
import { Certificate, ICertificate } from '../models/Certificate';
import { Course } from '../models/Course';
import { Enrollment } from '../models/Enrollment';
import { Lesson } from '../models/Lesson';
import { Quiz } from '../models/Quiz';
import { QuizAttempt } from '../models/QuizAttempt';
import { Submission } from '../models/Submission';
import { User } from '../models/User';
import { generateCertificateId } from '../utils/crypto';
import { enqueueEmail } from './emailService';
import { createNotification } from './notificationService';

export interface EligibilityInput {
  totalLessons: number;
  completedLessonsCount: number;
  quizIds: string[];
  passedQuizIds: string[];
  assignments: { id: string; passingMark: number }[];
  gradedAssignmentResults: { assignmentId: string; grade: number }[];
}

export interface EligibilityResult {
  eligible: boolean;
  reasons: string[];
  lessonsCompleted: boolean;
  quizzesPassed: boolean;
  assignmentsSubmitted: boolean;
  assignmentsPassed: boolean;
}

/**
 * Pure certificate eligibility evaluator:
 * 1. All course lessons completed (at least 1 lesson must exist).
 * 2. All course quizzes have at least one passing attempt.
 * 3. All course assignments have been graded at or above their passing mark.
 */
export function evaluateCertificateEligibility(input: EligibilityInput): EligibilityResult {
  const reasons: string[] = [];

  const lessonsCompleted =
    input.totalLessons > 0 && input.completedLessonsCount >= input.totalLessons;
  if (!lessonsCompleted) {
    reasons.push(
      input.totalLessons === 0
        ? 'Course has no lessons yet.'
        : `Completed ${input.completedLessonsCount} of ${input.totalLessons} lessons.`
    );
  }

  const passedQuizSet = new Set(input.passedQuizIds);
  const missingQuizzes = input.quizIds.filter((qId) => !passedQuizSet.has(qId));
  const quizzesPassed = missingQuizzes.length === 0;
  if (!quizzesPassed) {
    reasons.push(`${missingQuizzes.length} quiz(zes) still need a passing score.`);
  }

  const gradeByAssignment = new Map(
    input.gradedAssignmentResults.map((result) => [
      result.assignmentId,
      result.grade,
    ])
  );
  const unmetAssignments = input.assignments.filter((assignment) => {
    const grade = gradeByAssignment.get(assignment.id);
    return grade === undefined || grade < assignment.passingMark;
  });
  const assignmentsPassed = unmetAssignments.length === 0;
  if (!assignmentsPassed) {
    reasons.push(
      `${unmetAssignments.length} assignment(s) still need a passing grade.`
    );
  }

  return {
    eligible: lessonsCompleted && quizzesPassed && assignmentsPassed,
    reasons,
    lessonsCompleted,
    quizzesPassed,
    assignmentsSubmitted: assignmentsPassed,
    assignmentsPassed,
  };
}

export async function getStudentCourseEligibility(
  studentId: string | mongoose.Types.ObjectId,
  courseId: string | mongoose.Types.ObjectId
): Promise<EligibilityResult> {
  const [enrollment, totalLessons, quizzes, passedAttempts, assignments, submissions] =
    await Promise.all([
      Enrollment.findOne({ student: studentId, course: courseId }),
      Lesson.countDocuments({ course: courseId }),
      Quiz.find({ course: courseId }).select('_id'),
      QuizAttempt.find({ student: studentId, course: courseId, passed: true }).select('quiz'),
      Assignment.find({ course: courseId }).select('_id passingMark'),
      Submission.find({
        student: studentId,
        course: courseId,
        status: 'graded',
      }).select('assignment grade'),
    ]);

  return evaluateCertificateEligibility({
    totalLessons,
    completedLessonsCount: enrollment ? enrollment.completedLessons.length : 0,
    quizIds: quizzes.map((q) => q._id.toString()),
    passedQuizIds: passedAttempts.map((a) => a.quiz.toString()),
    assignments: assignments.map((a) => ({
      id: a._id.toString(),
      passingMark: a.passingMark,
    })),
    gradedAssignmentResults: submissions
      .filter((submission) => submission.grade !== undefined)
      .map((submission) => ({
        assignmentId: submission.assignment.toString(),
        grade: submission.grade as number,
      })),
  });
}

/**
 * Issues a verifiable certificate if the student satisfies all completion rules.
 * Idempotent: returns existing certificate if already issued.
 */
export async function checkAndIssueCertificate(
  studentId: string | mongoose.Types.ObjectId,
  courseId: string | mongoose.Types.ObjectId
): Promise<{ issued: boolean; certificate: ICertificate | null; eligibility: EligibilityResult }> {
  const existing = await Certificate.findOne({ student: studentId, course: courseId });
  const eligibility = await getStudentCourseEligibility(studentId, courseId);

  if (existing) {
    return { issued: false, certificate: existing, eligibility };
  }

  if (!eligibility.eligible) {
    return { issued: false, certificate: null, eligibility };
  }

  const [student, course, enrollment] = await Promise.all([
    User.findById(studentId),
    Course.findById(courseId).populate('instructor', 'name'),
    Enrollment.findOne({ student: studentId, course: courseId }),
  ]);

  if (!student || !course) {
    return { issued: false, certificate: null, eligibility };
  }

  const completionDate = new Date();
  if (enrollment) {
    enrollment.status = 'completed';
    enrollment.completedAt = completionDate;
    enrollment.progressPercent = 100;
    await enrollment.save();
  }

  const instructorDoc = course.instructor as unknown as { name?: string };
  const certificate = await Certificate.create({
    certificateId: generateCertificateId(),
    student: student._id,
    course: course._id,
    studentName: student.name,
    courseTitle: course.title,
    instructorName: instructorDoc?.name || 'Course Instructor',
    completionDate,
    issuedAt: completionDate,
    status: 'valid',
  });

  const verifyUrl = `${env.clientUrl}/verify/${certificate.certificateId}`;

  await createNotification({
    userId: student._id,
    title: 'Certificate Issued!',
    message: `Congratulations! Your certificate for "${course.title}" (${certificate.certificateId}) is ready.`,
    type: 'certificate_issued',
    link: `/verify/${certificate.certificateId}`,
  });

  await enqueueEmail({
    to: student.email,
    subject: `Certificate Issued: ${course.title}`,
    text: `Congratulations ${student.name}!\n\nYou have completed "${course.title}".\nCertificate ID: ${certificate.certificateId}\nVerify online: ${verifyUrl}\n`,
    html: `<h2>Congratulations, ${student.name}!</h2><p>You have successfully completed <strong>${course.title}</strong>.</p><p><strong>Certificate ID:</strong> <code>${certificate.certificateId}</code></p><p><a href="${verifyUrl}">Verify Certificate Online</a></p>`,
  });

  return { issued: true, certificate, eligibility };
}

/**
 * Generates a stylized A4 landscape PDF certificate with an embedded QR code.
 */
export async function generateCertificatePdfBuffer(
  certificate: Pick<
    ICertificate,
    | 'certificateId'
    | 'studentName'
    | 'courseTitle'
    | 'instructorName'
    | 'completionDate'
    | 'status'
  >,
  verifyUrl: string
): Promise<Buffer> {
  const qrDataUrl = await QRCode.toDataURL(verifyUrl, {
    width: 140,
    margin: 1,
    color: { dark: '#1e1b4b', light: '#ffffff' },
  });

  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      layout: 'landscape',
      margin: 40,
    });

    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const width = doc.page.width;
    const height = doc.page.height;

    // Background & decorative borders
    doc.rect(0, 0, width, height).fill('#f8fafc');
    doc.rect(22, 22, width - 44, height - 44).lineWidth(3).stroke('#1e1b4b');
    doc.rect(32, 32, width - 64, height - 64).lineWidth(1).stroke('#c7a008');

    // Header badge
    doc
      .fillColor('#1e1b4b')
      .font('Helvetica-Bold')
      .fontSize(14)
      .text('IT-SIMPLERA SOLUTIONS  |  SIMPLERALMS', 0, 62, { align: 'center' });

    doc
      .fillColor('#4338ca')
      .font('Helvetica-Bold')
      .fontSize(34)
      .text('CERTIFICATE OF COMPLETION', 0, 96, { align: 'center' });

    doc
      .fillColor('#475569')
      .font('Helvetica')
      .fontSize(14)
      .text('This is proudly presented to', 0, 155, { align: 'center' });

    // Student name
    doc
      .fillColor('#0f172a')
      .font('Helvetica-Bold')
      .fontSize(32)
      .text(certificate.studentName, 60, 188, { align: 'center', width: width - 120 });

    doc
      .moveTo(width / 2 - 160, 232)
      .lineTo(width / 2 + 160, 232)
      .lineWidth(1.5)
      .stroke('#c7a008');

    doc
      .fillColor('#475569')
      .font('Helvetica')
      .fontSize(14)
      .text('for successfully completing all lessons, quizzes, and assignments of', 60, 250, {
        align: 'center',
        width: width - 120,
      });

    // Course title
    doc
      .fillColor('#1e1b4b')
      .font('Helvetica-Bold')
      .fontSize(22)
      .text(certificate.courseTitle, 70, 282, { align: 'center', width: width - 140 });

    if (certificate.status === 'revoked') {
      doc
        .fillColor('#dc2626')
        .font('Helvetica-Bold')
        .fontSize(24)
        .text('REVOKED', 0, 330, { align: 'center' });
    }

    // Footer metadata + signature + QR code
    const formattedDate = new Date(certificate.completionDate).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });

    const footerY = height - 165;

    // Left block: Completion date & ID
    doc
      .fillColor('#334155')
      .font('Helvetica-Bold')
      .fontSize(11)
      .text('Completion Date', 70, footerY);
    doc.font('Helvetica').fontSize(12).text(formattedDate, 70, footerY + 18);

    doc
      .font('Helvetica-Bold')
      .fontSize(11)
      .text('Certificate ID', 70, footerY + 48);
    doc
      .fillColor('#4338ca')
      .font('Courier-Bold')
      .fontSize(11)
      .text(certificate.certificateId, 70, footerY + 66);

    // Center block: Instructor signature
    doc
      .fillColor('#0f172a')
      .font('Helvetica-Bold')
      .fontSize(13)
      .text(certificate.instructorName, width / 2 - 110, footerY + 34, {
        width: 220,
        align: 'center',
      });
    doc
      .moveTo(width / 2 - 95, footerY + 55)
      .lineTo(width / 2 + 95, footerY + 55)
      .lineWidth(1)
      .stroke('#64748b');
    doc
      .fillColor('#475569')
      .font('Helvetica')
      .fontSize(10)
      .text('Lead Course Instructor', width / 2 - 110, footerY + 62, {
        width: 220,
        align: 'center',
      });

    // Right block: QR code
    const qrBase64 = qrDataUrl.replace(/^data:image\/png;base64,/, '');
    const qrBuffer = Buffer.from(qrBase64, 'base64');
    doc.image(qrBuffer, width - 175, footerY - 12, { width: 96, height: 96 });
    doc
      .fillColor('#475569')
      .font('Helvetica')
      .fontSize(8.5)
      .text('Scan to verify', width - 185, footerY + 88, { width: 116, align: 'center' });

    doc.end();
  });
}
