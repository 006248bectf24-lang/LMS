import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { QuizAttempt } from '../../src/models/QuizAttempt';

let mongod: MongoMemoryServer | null = null;
const app = createApp();

beforeAll(async () => {
  const externalUri = process.env.TEST_MONGODB_URI;
  if (externalUri) {
    await mongoose.connect(externalUri);
    await mongoose.connection.dropDatabase();
  } else {
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());
  }
});

afterAll(async () => {
  if (process.env.TEST_MONGODB_URI && mongoose.connection.readyState === 1) {
    await mongoose.connection.dropDatabase();
  }
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

describe('Integration Tests: Enrollment, Quiz Timer, Protected Files & Certificate Verification', () => {
  let adminToken = '';
  let instructorToken = '';
  let instructorId = '';
  let studentToken = '';
  let otherStudentToken = '';
  let courseId = '';
  let lesson1Id = '';
  let quizId = '';
  let assignmentId = '';
  let certificateId = '';

  it('redirects the API root to the interactive documentation', async () => {
    const response = await request(app).get('/');
    expect(response.status).toBe(302);
    expect(response.headers.location).toBe('/api/docs/');
  });

  it('registers users, enforces instructor approval, and publishes a course', async () => {
    // Seed an admin user directly for approval/revocation testing
    const bcrypt = await import('bcryptjs');
    const { User } = await import('../../src/models/User');
    await User.create({
      name: 'Admin User',
      email: 'admin@test.local',
      passwordHash: await bcrypt.hash('Password123!', 10),
      role: 'admin',
      isApproved: true,
    });

    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'admin@test.local',
      password: 'Password123!',
    });
    expect(adminLogin.status).toBe(200);
    adminToken = adminLogin.body.token;

    // Register instructor (starts unapproved)
    const instReg = await request(app).post('/api/auth/register').send({
      name: 'Jane Instructor',
      email: 'instructor@test.local',
      password: 'Password123!',
      role: 'instructor',
    });
    expect(instReg.status).toBe(201);
    expect(instReg.body.user.isApproved).toBe(false);
    instructorToken = instReg.body.token;
    instructorId = instReg.body.user.id;

    // Register two students
    const stuReg = await request(app).post('/api/auth/register').send({
      name: 'Ali Student',
      email: 'student@test.local',
      password: 'Password123!',
      role: 'student',
    });
    expect(stuReg.status).toBe(201);
    studentToken = stuReg.body.token;

    const stu2Reg = await request(app).post('/api/auth/register').send({
      name: 'Other Student',
      email: 'other@test.local',
      password: 'Password123!',
      role: 'student',
    });
    otherStudentToken = stu2Reg.body.token;

    // Instructor creates draft course
    const createCourse = await request(app)
      .post('/api/courses')
      .set('Authorization', `Bearer ${instructorToken}`)
      .send({
        title: 'Integration Testing Node APIs',
        description: 'End-to-end testing with Vitest, Supertest, and MongoDB.',
        category: 'Testing',
        level: 'Intermediate',
      });
    expect(createCourse.status).toBe(201);
    courseId = createCourse.body.course._id;

    // Unapproved instructor cannot publish
    const blockedPublish = await request(app)
      .patch(`/api/courses/${courseId}`)
      .set('Authorization', `Bearer ${instructorToken}`)
      .send({ status: 'published' });
    expect(blockedPublish.status).toBe(403);

    // Admin approves instructor
    const approveRes = await request(app)
      .patch(`/api/dashboard/admin/users/${instructorId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ approved: true });
    expect(approveRes.status).toBe(200);

    // Add module + lesson + quiz + assignment
    const modRes = await request(app)
      .post(`/api/courses/${courseId}/modules`)
      .set('Authorization', `Bearer ${instructorToken}`)
      .send({ title: 'Module 1' });
    const moduleId = modRes.body.module._id;

    const lessonRes = await request(app)
      .post(`/api/courses/${courseId}/modules/${moduleId}/lessons`)
      .set('Authorization', `Bearer ${instructorToken}`)
      .send({ title: 'Lesson 1', type: 'text', content: '# Hello' });
    lesson1Id = lessonRes.body.lesson._id;

    const quizRes = await request(app)
      .post(`/api/quizzes/course/${courseId}`)
      .set('Authorization', `Bearer ${instructorToken}`)
      .send({
        title: 'Final Check',
        timeLimitMinutes: 5,
        passingScore: 50,
        maxAttempts: 2,
        questions: [
          {
            text: 'Supertest tests HTTP endpoints.',
            type: 'true-false',
            points: 1,
            options: [
              { text: 'True', isCorrect: true },
              { text: 'False', isCorrect: false },
            ],
          },
        ],
      });
    quizId = quizRes.body.quiz._id;

    const assignRes = await request(app)
      .post(`/api/assignments/course/${courseId}`)
      .set('Authorization', `Bearer ${instructorToken}`)
      .send({
        title: 'API Report',
        description: 'Upload a PDF summary.',
        passingMark: 60,
      });
    assignmentId = assignRes.body.assignment._id;

    // Publish course now that instructor is approved
    const pubRes = await request(app)
      .patch(`/api/courses/${courseId}`)
      .set('Authorization', `Bearer ${instructorToken}`)
      .send({ status: 'published' });
    expect(pubRes.status).toBe(200);
    expect(pubRes.body.course.status).toBe('published');
  });

  it('enrolls student, prevents duplicate enrollment, and enforces quiz timer', async () => {
    const enrollRes = await request(app)
      .post('/api/enrollments')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ courseId });
    expect(enrollRes.status).toBe(201);

    // Duplicate enrollment must be prevented
    const dupRes = await request(app)
      .post('/api/enrollments')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ courseId });
    expect(dupRes.status).toBe(409);

    // Start quiz attempt 1 and verify correct answers are hidden
    const start1 = await request(app)
      .post(`/api/quizzes/${quizId}/attempts`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(start1.status).toBe(201);
    expect(start1.body.attempt.questions[0].options[0].isCorrect).toBeUndefined();

    // Simulate server-side expired attempt
    const attempt1Id = start1.body.attempt._id;
    await QuizAttempt.updateOne(
      { _id: attempt1Id },
      { $set: { expiresAt: new Date(Date.now() - 10000) } }
    );

    const expiredSubmit = await request(app)
      .post(`/api/quizzes/attempts/${attempt1Id}/submit`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ answers: [] });
    expect(expiredSubmit.status).toBe(400);

    // Start attempt 2 and submit valid passing answer
    const start2 = await request(app)
      .post(`/api/quizzes/${quizId}/attempts`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(start2.status).toBe(201);
    const q = start2.body.attempt.questions[0];
    const trueOpt = q.options.find((o: { text: string }) => o.text === 'True');

    const submit2 = await request(app)
      .post(`/api/quizzes/attempts/${start2.body.attempt._id}/submit`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        answers: [{ questionId: q._id, selectedOptionIds: [trueOpt._id] }],
      });
    expect(submit2.status).toBe(200);
    expect(submit2.body.result.passed).toBe(true);
    expect(submit2.body.result.score).toBe(100);
  });

  it('issues a certificate after all course work passes and verifies it publicly', async () => {
    // Complete lesson 1
    const completeLesson = await request(app)
      .post(`/api/enrollments/${courseId}/lessons/${lesson1Id}/complete`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(completeLesson.status).toBe(200);
    expect(completeLesson.body.enrollment.progressPercent).toBe(100);
    // Not eligible until the required assignment is submitted
    expect(completeLesson.body.certificateIssued).toBe(false);

    // Submit valid PDF magic-bytes assignment file
    const pdfPayload = Buffer.from('%PDF-1.4\n%Demo assignment PDF\n', 'utf-8');
    const subRes = await request(app)
      .post(`/api/assignments/${assignmentId}/submit`)
      .set('Authorization', `Bearer ${studentToken}`)
      .attach('file', pdfPayload, { filename: 'report.pdf', contentType: 'application/pdf' });
    expect(subRes.status).toBe(201);
    // Submission alone does not satisfy the assignment completion rule.
    expect(subRes.body.certificateIssued).toBe(false);
    const submissionId = subRes.body.submission._id;

    // Other student cannot download this file
    const forbiddenDownload = await request(app)
      .get(`/api/assignments/submissions/${submissionId}/download`)
      .set('Authorization', `Bearer ${otherStudentToken}`);
    expect(forbiddenDownload.status).toBe(403);

    // A passing grade completes the assignment requirement and issues the certificate.
    const gradeRes = await request(app)
      .patch(`/api/assignments/submissions/${submissionId}/grade`)
      .set('Authorization', `Bearer ${instructorToken}`)
      .send({ grade: 92, feedback: 'Excellent test coverage!' });
    expect(gradeRes.status).toBe(200);
    expect(gradeRes.body.certificateIssued).toBe(true);
    certificateId = gradeRes.body.certificate.certificateId;
    expect(certificateId).toMatch(/^CERT-/);

    // Public verification (no auth header) returns valid
    const verifyValid = await request(app).get(`/api/certificates/verify/${certificateId}`);
    expect(verifyValid.status).toBe(200);
    expect(verifyValid.body.status).toBe('valid');
    expect(verifyValid.body.certificate.studentName).toBe('Ali Student');

    // Download generated PDF certificate
    const pdfDownload = await request(app)
      .get(`/api/certificates/${certificateId}/download`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(pdfDownload.status).toBe(200);
    expect(pdfDownload.headers['content-type']).toContain('application/pdf');

    // Admin revokes certificate -> public verification shows revoked
    const revokeRes = await request(app)
      .patch(`/api/certificates/${certificateId}/revoke`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'Test revocation' });
    expect(revokeRes.status).toBe(200);

    const verifyRevoked = await request(app).get(`/api/certificates/verify/${certificateId}`);
    expect(verifyRevoked.status).toBe(200);
    expect(verifyRevoked.body.status).toBe('revoked');

    // Unknown ID returns invalid (404)
    const verifyInvalid = await request(app).get('/api/certificates/verify/CERT-DOESNOTEXIST');
    expect(verifyInvalid.status).toBe(404);
    expect(verifyInvalid.body.status).toBe('invalid');
  });
});
