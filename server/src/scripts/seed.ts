import bcrypt from 'bcryptjs';
import fs from 'fs';
import path from 'path';
import { connectDB, disconnectDB } from '../config/db';
import { env } from '../config/env';
import { Assignment } from '../models/Assignment';
import { Certificate } from '../models/Certificate';
import { Course } from '../models/Course';
import { Enrollment } from '../models/Enrollment';
import { Lesson } from '../models/Lesson';
import { Module } from '../models/Module';
import { Notification } from '../models/Notification';
import { Quiz } from '../models/Quiz';
import { QuizAttempt } from '../models/QuizAttempt';
import { Submission } from '../models/Submission';
import { User } from '../models/User';
import { generateCertificateId } from '../utils/crypto';
import { seedMissingCourseResources } from './courseLearningResources';
import { demoCourses } from './demoCourses';

async function seed() {
  await connectDB();

  console.log('[Seed] Clearing existing LMS collections...');
  await Promise.all([
    User.deleteMany({}),
    Course.deleteMany({}),
    Module.deleteMany({}),
    Lesson.deleteMany({}),
    Enrollment.deleteMany({}),
    Quiz.deleteMany({}),
    QuizAttempt.deleteMany({}),
    Assignment.deleteMany({}),
    Submission.deleteMany({}),
    Certificate.deleteMany({}),
    Notification.deleteMany({}),
  ]);

  const [adminHash, instructorHash, studentHash] = await Promise.all([
    bcrypt.hash('Admin@123', 12),
    bcrypt.hash('Instructor@123', 12),
    bcrypt.hash('Student@123', 12),
  ]);

  const admin = await User.create({
    name: 'Nisar Ali (Admin)',
    email: 'admin@simpleralms.com',
    passwordHash: adminHash,
    role: 'admin',
    isApproved: true,
  });

  const instructor = await User.create({
    name: 'Dr. Ayesha Khan',
    email: 'instructor@simpleralms.com',
    passwordHash: instructorHash,
    role: 'instructor',
    isApproved: true,
  });

  const student = await User.create({
    name: 'Azeesha Naveed',
    email: 'student@simpleralms.com',
    passwordHash: studentHash,
    role: 'student',
    isApproved: true,
  });

  // Ensure sample lesson downloadable file exists
  const lessonsDir = path.join(env.uploadDir, 'lessons');
  fs.mkdirSync(lessonsDir, { recursive: true });
  const sampleGuideFile = 'sample-fullstack-cheatsheet.md';
  fs.writeFileSync(
    path.join(lessonsDir, sampleGuideFile),
    '# Full Stack TypeScript & REST API Cheatsheet\n\n- Validate all inputs with Zod\n- Enforce RBAC on every endpoint\n- Store passwords with bcryptjs\n- Sign certificates with unguessable IDs & QR codes\n',
    'utf-8'
  );

  // Course 1: Full-Stack TypeScript & MERN Engineering
  const course1 = await Course.create({
    title: 'Full-Stack TypeScript & MERN Engineering',
    description:
      'Master production-grade React, Node.js, Express, MongoDB, JWT security, file handling, and automated testing in this hands-on bootcamp.',
    category: 'Web Development',
    level: 'Intermediate',
    instructor: instructor._id,
    status: 'published',
    sequentialUnlock: true,
    enrollmentCount: 1,
    thumbnail:
      'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&w=900&q=80',
  });

  const c1Mod1 = await Module.create({
    course: course1._id,
    title: 'Module 1: Architecture & Type-Safe APIs',
    order: 0,
  });
  const c1Mod2 = await Module.create({
    course: course1._id,
    title: 'Module 2: Authentication, Files & Deployment',
    order: 1,
  });

  const c1L1 = await Lesson.create({
    course: course1._id,
    module: c1Mod1._id,
    title: '1.1 Clean Monorepo & Express Architecture',
    order: 0,
    type: 'text',
    durationMinutes: 12,
    content: `# Clean Monorepo Architecture\n\nA maintainable full-stack application separates **presentation** (\`client/\`) from **business logic and persistence** (\`server/\`).\n\n## Key Principles\n1. Validate payloads at the boundary using **Zod**.\n2. Keep domain rules in pure, testable **services**.\n3. Enforce **role-based access control (RBAC)** on the server for every route.\n\n\`\`\`ts\n// Example: Protected route middleware\nrouter.post('/courses', authenticate, authorize('instructor', 'admin'), createCourse);\n\`\`\`\n`,
  });

  const c1L2 = await Lesson.create({
    course: course1._id,
    module: c1Mod1._id,
    title: '1.2 REST API & MongoDB Modeling Walkthrough',
    order: 1,
    type: 'video',
    durationMinutes: 18,
    videoUrl: 'https://www.youtube.com/watch?v=ofme2o29ngU',
  });

  await Lesson.create({
    course: course1._id,
    module: c1Mod2._id,
    title: '2.1 Security & Deployment Cheatsheet (Download)',
    order: 0,
    type: 'file',
    durationMinutes: 8,
    storedFileName: sampleGuideFile,
    originalFileName: 'fullstack-security-cheatsheet.md',
    mimeType: 'text/markdown',
    fileSize: 215,
  });

  await Quiz.create({
    course: course1._id,
    module: c1Mod1._id,
    title: 'Module 1 Security & Architecture Quiz',
    description: 'Assess your grasp of RBAC, hashing, and REST API best practices.',
    timeLimitMinutes: 10,
    passingScore: 60,
    maxAttempts: 3,
    questions: [
      {
        text: 'Where must role-based authorization be enforced?',
        type: 'single-choice',
        points: 1,
        options: [
          { text: 'On the server for every protected endpoint', isCorrect: true },
          { text: 'Only in React Router guards', isCorrect: false },
          { text: 'In localStorage flags', isCorrect: false },
        ],
      },
      {
        text: 'Which practices help secure file uploads on the backend? (Select all that apply)',
        type: 'multiple-choice',
        points: 2,
        options: [
          { text: 'Validate file type and max file size', isCorrect: true },
          { text: 'Rename files with random UUIDs', isCorrect: true },
          { text: 'Execute uploaded files directly in Node', isCorrect: false },
        ],
      },
      {
        text: 'True or False: Quiz timers should be enforced on the server using a stored start/expiry timestamp.',
        type: 'true-false',
        points: 1,
        options: [
          { text: 'True', isCorrect: true },
          { text: 'False', isCorrect: false },
        ],
      },
    ],
  });

  await Assignment.create({
    course: course1._id,
    title: 'REST API Design & ER Diagram Submission',
    description:
      'Upload a PDF or ZIP containing your database ER diagram and REST API endpoint table.',
    passingMark: 60,
  });

  // Enroll student in Course 1 with lesson 1 completed
  await Enrollment.create({
    student: student._id,
    course: course1._id,
    completedLessons: [c1L1._id],
    lastViewedLesson: c1L2._id,
    progressPercent: 33,
    status: 'active',
  });

  // Course 2: Cloud & Container Deployment with Docker
  const course2 = await Course.create({
    title: 'Cloud & Container Deployment with Docker',
    description:
      'Learn how to containerize frontend and backend services using multi-stage Dockerfiles, Docker Compose, Nginx reverse proxies, and environment configuration.',
    category: 'DevOps & Cloud',
    level: 'Beginner',
    instructor: instructor._id,
    status: 'published',
    sequentialUnlock: false,
    enrollmentCount: 1,
    thumbnail:
      'https://images.unsplash.com/photo-1605745341112-85968b19335b?auto=format&fit=crop&w=900&q=80',
  });

  const c2Mod1 = await Module.create({
    course: course2._id,
    title: 'Module 1: Containers & Compose Fundamentals',
    order: 0,
  });

  const c2L1 = await Lesson.create({
    course: course2._id,
    module: c2Mod1._id,
    title: '1.1 Dockerfiles & Multi-Stage Builds',
    order: 0,
    type: 'text',
    durationMinutes: 15,
    content: `# Multi-Stage Docker Builds\n\nMulti-stage builds keep production images small and fast by compiling TypeScript or Vite bundles in a builder stage and copying only \`dist/\` into the runtime image.\n`,
  });

  const c2Quiz = await Quiz.create({
    course: course2._id,
    module: c2Mod1._id,
    title: 'Docker Fundamentals Check',
    description: 'Verify your understanding of containers and Compose.',
    timeLimitMinutes: 10,
    passingScore: 50,
    maxAttempts: 5,
    questions: [
      {
        text: 'Docker Compose allows running multi-container applications with a single command.',
        type: 'true-false',
        points: 1,
        options: [
          { text: 'True', isCorrect: true },
          { text: 'False', isCorrect: false },
        ],
      },
    ],
  });

  // Completed enrollment + Issued Verifiable Certificate for demo verification
  await Enrollment.create({
    student: student._id,
    course: course2._id,
    completedLessons: [c2L1._id],
    lastViewedLesson: c2L1._id,
    progressPercent: 100,
    status: 'completed',
    completedAt: new Date(),
  });

  await QuizAttempt.create({
    quiz: c2Quiz._id,
    course: course2._id,
    student: student._id,
    attemptNumber: 1,
    startedAt: new Date(Date.now() - 60000),
    expiresAt: new Date(Date.now() + 540000),
    submittedAt: new Date(),
    status: 'submitted',
    questionOrder: c2Quiz.questions.map((q) => q._id),
    optionOrders: {
      [c2Quiz.questions[0]._id.toString()]: c2Quiz.questions[0].options.map((o) =>
        o._id.toString()
      ),
    },
    answers: [
      {
        questionId: c2Quiz.questions[0]._id,
        selectedOptionIds: [c2Quiz.questions[0].options[0]._id],
      },
    ],
    score: 100,
    earnedPoints: 1,
    totalPoints: 1,
    passed: true,
  });

  for (const [index, courseData] of demoCourses.entries()) {
    const course = await Course.create({
      title: courseData.title,
      description: courseData.description,
      category: courseData.category,
      level: courseData.level,
      instructor: instructor._id,
      status: 'published',
      sequentialUnlock: courseData.sequentialUnlock,
      enrollmentCount: index + 18,
      thumbnail: courseData.thumbnail,
    });

    const module = await Module.create({
      course: course._id,
      title: `Module 1: ${courseData.moduleTitle}`,
      order: 0,
    });

    await Lesson.create({
      course: course._id,
      module: module._id,
      title: courseData.lessonTitle,
      order: 0,
      type: 'text',
      durationMinutes: 20,
      content: `# ${courseData.lessonTitle}\n\nThis module introduces the essential concepts, practical decisions, and professional workflows used in ${courseData.title}.`,
    });
  }

  const addedResources = await seedMissingCourseResources();
  console.log(
    `[Seed] Added ${addedResources.videos} videos, ${addedResources.quizzes} quizzes, and ${addedResources.assignments} assignments; updated ${addedResources.assignmentInstructionsUpdated} demo assignment briefs.`
  );

  const demoCert = await Certificate.create({
    certificateId: generateCertificateId(),
    student: student._id,
    course: course2._id,
    studentName: student.name,
    courseTitle: course2.title,
    instructorName: instructor.name,
    completionDate: new Date(),
    issuedAt: new Date(),
    status: 'valid',
  });

  await Notification.create({
    user: student._id,
    title: 'Welcome to SimpleraLMS!',
    message: `Your certificate for "${course2.title}" (${demoCert.certificateId}) is ready to verify and download.`,
    type: 'certificate_issued',
    link: `/verify/${demoCert.certificateId}`,
  });

  console.log('[Seed] Successfully seeded demo data:');
  console.log(`  Admin:      ${admin.email} / Admin@123`);
  console.log(`  Instructor: ${instructor.email} / Instructor@123`);
  console.log(`  Student:    ${student.email} / Student@123`);
  console.log(`  Courses:    12 published courses`);
  console.log(`  Demo Cert:  ${demoCert.certificateId}`);

  await disconnectDB();
}

seed().catch((err) => {
  console.error('[Seed Error]', err);
  process.exit(1);
});
