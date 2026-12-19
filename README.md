# SimpleraLMS — Learning Management System with Verifiable Certificates

A full-stack **Learning Management System (LMS)** built with **React, TypeScript, Tailwind CSS, Node.js, Express, and MongoDB (Mongoose)** for **IT-Simplera Solutions (Project 05)**.

- **Live Demo:** [https://lms-client-alpha-one.vercel.app](https://lms-client-alpha-one.vercel.app)
- **GitHub Repository:** [https://github.com/006248bectf24-lang/LMS](https://github.com/006248bectf24-lang/LMS)

## Key Features

- **3 Role-Based Accounts**: Student, Instructor (Admin-approved before publishing), and Admin with strict server-side authorization (`JWT` + `bcryptjs`). Public signup allows only Student and Instructor roles; Admin is seeded securely.
- **Hardened Auth UX**: Live strong-password validation (8+ characters, uppercase, lowercase, number, and special character) enforced on both frontend and backend (Zod), confirm-password matching, show/hide password toggles across Register, Login, and Reset Password, and email-only password reset links via Gmail SMTP.
- **Course Authoring**: Create, edit, archive, and delete courses; organize modules & lessons with drag-and-drop and arrow reordering; support Markdown text, YouTube/Google Drive video embeds, and downloadable files.
- **Learning & Progress**: Course catalog with search, category/level filters, sorting, and pagination; resume from last viewed lesson; optional server-enforced sequential lesson unlock.
- **Timed Quiz Engine**: Single-choice, multiple-choice, and true/false questions; randomized question & option order per attempt; server-side start/expiry timer enforcement; automatic grading and answer review.
- **Secure Assignment Uploads**: PDF/ZIP/image uploads up to 5 MB with extension, MIME, and magic-byte validation, UUID renaming, and owner/instructor/admin download protection.
- **Verifiable PDF Certificates**: Auto-issued only after completing all lessons, passing all quizzes, and receiving a grade at or above the passing mark for every assignment. Certificates use random unguessable IDs (`CERT-...`), include a verification QR code, support public verification (`valid` / `revoked` / `invalid`), and can be revoked by an admin.
- **Async Notifications & Dashboards**: Background MongoDB-backed email queue worker + in-app notification bell with unread counter + Instructor & Admin analytics dashboards.
- **API Docs & Containerization**: Interactive Swagger UI at `/api/docs` (linked dynamically from the app footer via `VITE_API_URL`) + `Dockerfile`s & `docker-compose.yml`.

---

## Project Structure

```text
LMS/
├── client/                  # React + Vite + TypeScript + Tailwind frontend
│   └── src/
│       ├── assets/
│       ├── components/
│       ├── context/
│       ├── data/
│       ├── pages/
│       └── services/
├── server/                  # Express + TypeScript + Mongoose backend
│   ├── src/
│   │   ├── config/          # env, MongoDB connection, Swagger spec
│   │   ├── controllers/
│   │   ├── middleware/      # JWT auth, RBAC, Multer & magic-byte validation
│   │   ├── models/          # 12 Mongoose schemas
│   │   ├── routes/
│   │   ├── scripts/         # Demo seed script
│   │   ├── services/        # Progress, quiz grading, PDF+QR certificates, email queue
│   │   ├── utils/
│   │   └── workers/         # Async email queue worker
│   └── tests/
│       ├── unit/
│       └── integration/
├── docs/                    # Sample certificate PDF & test artifacts
├── docker-compose.yml
└── package.json
```

---

## Database ER Diagram

```mermaid
erDiagram
    USER ||--o{ COURSE : "instructs"
    USER ||--o{ ENROLLMENT : "enrolls"
    USER ||--o{ QUIZ_ATTEMPT : "takes"
    USER ||--o{ SUBMISSION : "submits"
    USER ||--o{ CERTIFICATE : "earns"
    USER ||--o{ NOTIFICATION : "receives"

    COURSE ||--o{ MODULE : "contains"
    COURSE ||--o{ ENROLLMENT : "has"
    COURSE ||--o{ QUIZ : "includes"
    COURSE ||--o{ ASSIGNMENT : "has"
    COURSE ||--o{ CERTIFICATE : "grants"

    MODULE ||--o{ LESSON : "orders"
    QUIZ ||--o{ QUIZ_ATTEMPT : "tracks"
    ASSIGNMENT ||--o{ SUBMISSION : "collects"
```

---

## API Documentation

Interactive Swagger UI is served at **`/api/docs`**:

- **Local:** `http://localhost:5000/api/docs`
- **Production:** `<YOUR_BACKEND_URL>/api/docs` (automatically linked in the website footer from `VITE_API_URL`)

| Group           | Method & Path                                                | Access           | Description                                                    |
| :-------------- | :----------------------------------------------------------- | :--------------- | :------------------------------------------------------------- |
| Health          | `GET /api/health`                                            | Public           | Server health check                                            |
| Auth            | `POST /api/auth/register`                                    | Public           | Register Student or Instructor (enforces strong password)      |
| Auth            | `POST /api/auth/login`                                       | Public           | Login and issue JWT                                            |
| Auth            | `POST /api/auth/forgot-password`                             | Public           | Queue password reset email                                     |
| Auth            | `POST /api/auth/reset-password`                              | Public           | Reset password with token (enforces strong password)           |
| Auth            | `PATCH /api/auth/profile`                                    | Auth             | Update name & avatar                                           |
| Courses         | `GET /api/courses`                                           | Public           | Search, filter, sort, paginate published courses               |
| Courses         | `GET /api/courses/:id`                                       | Public/Auth      | Course details & syllabus                                      |
| Courses         | `POST /api/courses`                                          | Instructor/Admin | Create draft course                                            |
| Courses         | `PATCH /api/courses/:id`                                     | Owner/Admin      | Update / publish course (requires Admin approval)              |
| Modules/Lessons | `POST /api/courses/:courseId/modules`                        | Owner/Admin      | Create module                                                  |
| Modules/Lessons | `PUT /api/courses/:courseId/modules/reorder`                 | Owner/Admin      | Reorder modules                                                |
| Modules/Lessons | `GET /api/courses/:courseId/lessons/:lessonId`               | Enrolled/Owner   | Protected lesson player + sequential unlock check              |
| Enrollments     | `POST /api/enrollments`                                      | Auth             | Enroll in course (prevents duplicates)                         |
| Enrollments     | `GET /api/enrollments/my`                                    | Auth             | Student "My Courses" with progress & eligibility               |
| Enrollments     | `POST /api/enrollments/:courseId/lessons/:lessonId/complete` | Enrolled         | Mark lesson complete & check certificate                       |
| Quizzes         | `POST /api/courses/:courseId/quizzes`                        | Owner/Admin      | Create timed quiz                                              |
| Quizzes         | `POST /api/quizzes/:quizId/attempts`                         | Enrolled         | Start attempt with randomized questions/options                |
| Quizzes         | `POST /api/quizzes/attempts/:attemptId/submit`               | Attempt Owner    | Enforce server timer & auto-grade                              |
| Assignments     | `POST /api/assignments/:assignmentId/submit`                 | Enrolled         | Upload PDF/ZIP/image (<= 5 MB) & check certificate eligibility |
| Assignments     | `PATCH /api/assignments/submissions/:id/grade`               | Owner/Admin      | Grade (0–100), write feedback, notify                          |
| Assignments     | `GET /api/assignments/submissions/:id/download`              | Owner/Inst/Admin | Protected submission file download                             |
| Certificates    | `GET /api/certificates/verify/:certificateId`                | Public           | Verify `valid`, `revoked`, or `invalid`                        |
| Certificates    | `GET /api/certificates/:certificateId/download`              | Owner/Inst/Admin | Download PDF certificate with QR code                          |
| Certificates    | `PATCH /api/certificates/:certificateId/revoke`              | Admin            | Revoke certificate                                             |
| Dashboards      | `GET /api/dashboard/instructor`                              | Instructor/Admin | Instructor analytics & pending submissions                     |
| Dashboards      | `GET /api/dashboard/admin/stats`                             | Admin            | Platform statistics & management                               |

---

## Getting Started in VS Code

1. **Configure Environment Variables**:
   - Copy `server/.env.example` to `server/.env`.
   - Set `NODE_ENV=production` in production deployments so reset tokens are never returned in API responses.
   - Set `CLIENT_URL` to your frontend URL (e.g. `http://localhost:5173` locally, or `https://lms-client-alpha-one.vercel.app` in production).
   - Set `MONGODB_URI` to your **MongoDB Atlas** connection string (e.g. `mongodb+srv://<db_user>:<db_pass>@cluster0.xxxxx.mongodb.net/lms?retryWrites=true&w=majority`).
   - Optionally set `USE_IN_MEMORY_DB=true` for zero-config local testing without an external MongoDB server. _(Keep `USE_IN_MEMORY_DB=false` in production.)_
   - Set a strong `JWT_SECRET`.
   - For real email delivery (password resets, enrollments, graded assignments, certificates), configure SMTP:
     ```env
     SMTP_HOST=smtp.gmail.com
     SMTP_PORT=587
     SMTP_SECURE=false
     SMTP_USER=your-sender-email@gmail.com
     SMTP_PASS=your-16-char-app-password
     SMTP_FROM=SimpleraLMS <your-sender-email@gmail.com>
     ```
   - In `client/.env` (and frontend hosting env), set `VITE_API_URL` to your backend API base URL (e.g. `http://localhost:5000/api` locally, or `https://<your-backend>.vercel.app/api` in production).

2. **Install Dependencies**:

   ```bash
   npm install
   npm run install:all
   ```

3. **Seed Demo Data** (1 Admin, 1 Instructor, 1 Student, 12 Published Courses):

   ```bash
   npm run seed
   ```

   `npm run seed` clears existing LMS collections first. To safely add only missing demo courses to an existing database, run:

   ```bash
   npm --prefix server run seed:courses
   ```

   Seeded Credentials:
   - **Admin**: `admin@simpleralms.com` / `Admin@123`
   - **Instructor**: `instructor@simpleralms.com` / `Instructor@123`
   - **Student**: `student@simpleralms.com` / `Student@123`

4. **Run Development Servers** (Frontend `http://localhost:5173`, Backend `http://localhost:5000`):

   ```bash
   npm run dev
   ```

5. **Run Unit & Integration Tests**:

   ```bash
   npm test
   ```

6. **Run with Docker Compose**:
   ```bash
   docker compose up --build -d
   ```
   - Frontend: `http://localhost:3000`
   - Backend API & Swagger: `http://localhost:5000/api/docs`
