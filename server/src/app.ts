import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import morgan from 'morgan';
import path from 'path';
import swaggerUi from 'swagger-ui-express';
import { env } from './config/env';
import { swaggerSpec } from './config/swagger';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { ensureUploadDirs } from './middleware/upload';
import assignmentRoutes from './routes/assignmentRoutes';
import authRoutes from './routes/authRoutes';
import certificateRoutes from './routes/certificateRoutes';
import courseRoutes from './routes/courseRoutes';
import dashboardRoutes from './routes/dashboardRoutes';
import enrollmentRoutes from './routes/enrollmentRoutes';
import notificationRoutes from './routes/notificationRoutes';
import quizRoutes from './routes/quizRoutes';

export function createApp() {
  try {
    ensureUploadDirs();
  } catch (err) {
    console.warn('Upload directory setup skipped:', err);
  }

  const app = express();

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );
  app.use(
    cors({
      origin: (origin, callback) => {
        if (
          !origin ||
          env.clientUrl === '*' ||
          origin === env.clientUrl ||
          origin === 'http://localhost:5173' ||
          origin === 'http://localhost:3000' ||
          /^https:\/\/lms-client.*\.vercel\.app$/.test(origin)
        ) {
          return callback(null, true);
        }
        return callback(new Error('Not allowed by CORS'));
      },
      credentials: true,
    })
  );

  if (env.nodeEnv !== 'test') {
    app.use(morgan('dev'));
  }

  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));

  // Rate-limit auth endpoints to mitigate brute-force attacks
  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: env.nodeEnv === 'test' ? 1000 : 100,
    standardHeaders: true,
    legacyHeaders: false,
  });

  app.get('/', (_req, res) => {
    res.redirect(302, '/api/docs/');
  });

  // Publicly accessible images (course thumbnails & user avatars only; submissions stay private)
  app.use('/api/uploads/public', express.static(path.join(env.uploadDir, 'public')));

  app.get('/api/health', (_req, res) => {
    res.json({ success: true, status: 'ok', service: 'SimpleraLMS API' });
  });

  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

  app.use('/api/auth', authLimiter, authRoutes);
  app.use('/api/courses', courseRoutes);
  app.use('/api/enrollments', enrollmentRoutes);
  app.use('/api/quizzes', quizRoutes);
  app.use('/api/assignments', assignmentRoutes);
  app.use('/api/certificates', certificateRoutes);
  app.use('/api/notifications', notificationRoutes);
  app.use('/api/dashboard', dashboardRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

const app = createApp();
export default app;
