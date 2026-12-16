export const swaggerSpec = {
  openapi: '3.0.3',
  info: {
    title: 'SimpleraLMS API',
    version: '1.0.0',
    description:
      'Learning Management System with Verifiable Certificates — REST API (Auth, Courses, Progress, Timed Quizzes, Assignments, Certificates, Notifications, Dashboards)',
  },
  servers: [{ url: '/api', description: 'API Base Path' }],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
  },
  paths: {
    '/health': {
      get: { summary: 'Health check', responses: { '200': { description: 'Service OK' } } },
    },
    '/auth/register': {
      post: { summary: 'Register student or instructor account', responses: { '201': { description: 'Created' } } },
    },
    '/auth/login': {
      post: { summary: 'Authenticate and receive JWT', responses: { '200': { description: 'OK' } } },
    },
    '/auth/forgot-password': {
      post: { summary: 'Queue password reset email', responses: { '200': { description: 'Queued' } } },
    },
    '/auth/reset-password': {
      post: { summary: 'Reset password using token', responses: { '200': { description: 'Password reset' } } },
    },
    '/auth/profile': {
      patch: { summary: 'Update profile name/avatar', security: [{ bearerAuth: [] }], responses: { '200': { description: 'Updated' } } },
    },
    '/courses': {
      get: { summary: 'List published courses with search, filters, pagination', responses: { '200': { description: 'Course list' } } },
      post: { summary: 'Create draft course (Instructor/Admin)', security: [{ bearerAuth: [] }], responses: { '201': { description: 'Created' } } },
    },
    '/courses/{id}': {
      get: { summary: 'Get course details and syllabus', responses: { '200': { description: 'Course details' } } },
      patch: { summary: 'Update or publish course (Owner/Admin)', security: [{ bearerAuth: [] }], responses: { '200': { description: 'Updated' } } },
      delete: { summary: 'Delete course (Owner/Admin)', security: [{ bearerAuth: [] }], responses: { '200': { description: 'Deleted' } } },
    },
    '/enrollments': {
      post: { summary: 'Enroll student in published course', security: [{ bearerAuth: [] }], responses: { '201': { description: 'Enrolled' } } },
    },
    '/enrollments/my': {
      get: { summary: 'List current student enrollments and progress', security: [{ bearerAuth: [] }], responses: { '200': { description: 'My enrollments' } } },
    },
    '/enrollments/{courseId}/lessons/{lessonId}/complete': {
      post: { summary: 'Mark lesson completed and recalculate progress', security: [{ bearerAuth: [] }], responses: { '200': { description: 'Progress updated' } } },
    },
    '/quizzes/{quizId}/attempts': {
      post: { summary: 'Start timed quiz attempt with randomized questions/options', security: [{ bearerAuth: [] }], responses: { '201': { description: 'Attempt started' } } },
    },
    '/quizzes/attempts/{attemptId}/submit': {
      post: { summary: 'Submit quiz attempt with server-side timer & auto-grading', security: [{ bearerAuth: [] }], responses: { '200': { description: 'Graded result' } } },
    },
    '/assignments/{assignmentId}/submit': {
      post: { summary: 'Submit assignment file (PDF/ZIP/image <= 5MB)', security: [{ bearerAuth: [] }], responses: { '201': { description: 'Submitted' } } },
    },
    '/assignments/submissions/{submissionId}/grade': {
      patch: { summary: 'Grade assignment submission and notify student', security: [{ bearerAuth: [] }], responses: { '200': { description: 'Graded' } } },
    },
    '/certificates/verify/{certificateId}': {
      get: { summary: 'Publicly verify certificate status (valid/revoked/invalid)', responses: { '200': { description: 'Certificate details' }, '404': { description: 'Invalid ID' } } },
    },
    '/certificates/{certificateId}/download': {
      get: { summary: 'Download PDF certificate with QR code', security: [{ bearerAuth: [] }], responses: { '200': { description: 'PDF binary' } } },
    },
    '/certificates/{certificateId}/revoke': {
      patch: { summary: 'Revoke certificate (Admin only)', security: [{ bearerAuth: [] }], responses: { '200': { description: 'Revoked' } } },
    },
    '/dashboard/instructor': {
      get: { summary: 'Instructor analytics and pending submissions', security: [{ bearerAuth: [] }], responses: { '200': { description: 'Stats' } } },
    },
    '/dashboard/admin/stats': {
      get: { summary: 'Platform-wide statistics (Admin)', security: [{ bearerAuth: [] }], responses: { '200': { description: 'Platform stats' } } },
    },
  },
};
