import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import mongoose from 'mongoose';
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

const SWAGGER_CDN = 'https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/5.11.0';

let mongoConnectPromise: Promise<typeof mongoose> | null = null;

async function connectMongo() {
  if (mongoose.connection.readyState === 1) return;
  const uri = process.env.MONGO_URI || process.env.MONGODB_URI;
  if (!uri) {
    throw new Error('MONGO_URI or MONGODB_URI environment variable is missing');
  }
  if (!mongoConnectPromise) {
    mongoConnectPromise = mongoose.connect(uri, { bufferCommands: false }).catch((err) => {
      mongoConnectPromise = null;
      throw err;
    });
  }
  await mongoConnectPromise;
}

export function createApp() {
  try {
    ensureUploadDirs();
  } catch (err) {
    console.warn('Upload directory setup skipped:', err);
  }

  const app = express();
  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", "'unsafe-inline'", 'https://cdnjs.cloudflare.com'],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://cdnjs.cloudflare.com'],
          imgSrc: ["'self'", 'data:', 'https:'],
          connectSrc: ["'self'", 'https:'],
        },
      },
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

  app.use(
    '/api/docs',
    swaggerUi.serve,
    swaggerUi.setup(swaggerSpec, {
      customCssUrl: `${SWAGGER_CDN}/swagger-ui.min.css`,
      customJs: [
        `${SWAGGER_CDN}/swagger-ui-bundle.min.js`,
        `${SWAGGER_CDN}/swagger-ui-standalone-preset.min.js`,
      ],
      customSiteTitle: 'SimpleraLMS API Docs',
    })
  );

  // Connect MongoDB lazily on Vercel serverless requests
  app.use('/api', async (req, _res, next) => {
    if (req.path === '/health' || req.path.startsWith('/docs')) return next();
    try {
      await connectMongo();
      next();
    } catch (err) {
      next(err);
    }
  });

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
