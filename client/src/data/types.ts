export type UserRole = 'student' | 'instructor' | 'admin';

export interface User {
  id: string;
  _id?: string;
  name: string;
  email: string;
  role: UserRole;
  isApproved: boolean;
  avatar?: string;
  createdAt?: string;
}

export interface Course {
  _id: string;
  title: string;
  description: string;
  category: string;
  level: 'Beginner' | 'Intermediate' | 'Advanced';
  thumbnail?: string;
  instructor: {
    _id: string;
    name: string;
    email?: string;
    avatar?: string;
  };
  status: 'draft' | 'published' | 'archived';
  sequentialUnlock: boolean;
  enrollmentCount: number;
  createdAt: string;
}

export interface LessonSummary {
  _id: string;
  title: string;
  order: number;
  type: 'text' | 'video' | 'file';
  durationMinutes?: number;
  completed?: boolean;
  originalFileName?: string;
  hasFile?: boolean;
  content?: string;
  videoUrl?: string;
}

export interface SyllabusModule {
  _id: string;
  title: string;
  order: number;
  lessons: LessonSummary[];
}

export interface Enrollment {
  _id: string;
  student: string;
  course: Course | string;
  completedLessons: string[];
  lastViewedLesson?: string;
  progressPercent: number;
  status: 'active' | 'completed';
  enrolledAt: string;
  completedAt?: string;
}

export interface QuizSummary {
  _id: string;
  title: string;
  description?: string;
  timeLimitMinutes: number;
  passingScore: number;
  maxAttempts: number;
  questionCount: number;
  attemptsUsed?: number;
  bestScore?: number | null;
  passed?: boolean;
  latestAttemptId?: string | null;
  attempts?: {
    _id: string;
    attemptNumber: number;
    status: 'in_progress' | 'submitted' | 'expired';
    score: number;
    passed: boolean;
    startedAt: string;
    submittedAt?: string;
  }[];
  questions?: {
    _id?: string;
    text: string;
    type: 'single-choice' | 'multiple-choice' | 'true-false';
    points: number;
    options: { _id?: string; text: string; isCorrect: boolean }[];
  }[];
}

export interface AssignmentItem {
  _id: string;
  course: string;
  title: string;
  description: string;
  passingMark: number;
  dueDate?: string;
  mySubmission?: SubmissionItem | null;
}

export interface SubmissionItem {
  _id: string;
  assignment: string | { _id: string; title: string; passingMark: number };
  course: string | { _id: string; title: string };
  student: string | { _id: string; name: string; email: string };
  originalFileName: string;
  fileSize: number;
  notes?: string;
  status: 'submitted' | 'graded';
  grade?: number;
  feedback?: string;
  createdAt: string;
  gradedAt?: string;
}

export interface CertificateItem {
  _id: string;
  certificateId: string;
  student: string;
  course: string | { _id: string; title: string; category?: string; level?: string };
  studentName: string;
  courseTitle: string;
  instructorName: string;
  completionDate: string;
  issuedAt: string;
  status: 'valid' | 'revoked';
  revokedAt?: string;
  revokeReason?: string;
}

export interface NotificationItem {
  _id: string;
  title: string;
  message: string;
  type: string;
  link?: string;
  isRead: boolean;
  createdAt: string;
}
