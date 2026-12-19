# SimpleraLMS — Test & Verification Report

## Automated Test Suite (`Vitest` + `Supertest` + MongoDB Atlas)

- **Command**: `npx vitest run` (with `TEST_MONGODB_URI` configured)
- **Result**: **2 test files passed, 10/10 tests passed**

### Unit Tests (`server/tests/unit/lmsCore.test.ts`) — 6/6 Passed
1. Quiz grading awards 100% and passes when all single-choice, multiple-choice, and true/false answers match.
2. Quiz grading denies partial credit on multiple-choice if an incorrect option is selected.
3. Progress calculation handles `0` lessons, partial completion, and upper bounds (`0..100`).
4. Sequential unlock enforces lesson ordering when enabled and allows open access when disabled.
5. Certificate eligibility enforces all lessons completed, all quizzes passed, and all assignments graded at/above passing mark.
6. Certificate IDs match `^CERT-[0-9A-F]{20}$` and are cryptographically random (non-sequential).

### Integration Tests (`server/tests/integration/lmsApi.test.ts`) — 3/3 Passed
1. User registration, Admin instructor approval gate (`403` before approval, `200` after), and course publishing.
2. Student enrollment, duplicate enrollment rejection (`409`), answer hiding while attempt is `in_progress`, and server-side timer expiration rejection (`400`).
3. Protected assignment PDF upload with magic-byte validation, cross-student download denial (`403`), instructor grading, automatic certificate issuance, PDF binary download, public verification (`valid` -> `revoked`), and `404` on invalid IDs.

## Build & Static Analysis
- `npm run build` (`server` `tsc` + `client` `tsc -b && vite build`): Passed (`exit code 0`).
- `npm run lint` (`eslint`): Passed with `0` errors.

## Seeded Demo Data (`npm run seed`)
- **Admin**: `admin@simpleralms.com` / `Admin@123`
- **Instructor**: `instructor@simpleralms.com` / `Instructor@123`
- **Student**: `student@simpleralms.com` / `Student@123`
- **Courses**: 2 published courses (`Full-Stack TypeScript & MERN Engineering`, `Cloud & Container Deployment with Docker`)
- **Sample Certificate ID**: `CERT-0AFF811ACA8A78D2C976`
