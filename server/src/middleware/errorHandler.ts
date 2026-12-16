import { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { AppError } from '../utils/errors';

export function notFoundHandler(_req: Request, _res: Response, next: NextFunction): void {
  next(new AppError('API endpoint not found', 404));
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      success: false,
      message: err.message,
      ...(err.details ? { details: err.details } : {}),
    });
    return;
  }

  if (err instanceof multer.MulterError) {
    const message =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'Uploaded file exceeds the maximum allowed size limit (5 MB).'
        : `File upload error: ${err.message}`;
    res.status(400).json({ success: false, message });
    return;
  }

  const mongooseErr = err as { code?: number; name?: string; message?: string };
  if (mongooseErr?.code === 11000) {
    res.status(409).json({
      success: false,
      message: 'A record with the same unique identifier already exists.',
    });
    return;
  }

  if (mongooseErr?.name === 'CastError') {
    res.status(400).json({ success: false, message: 'Invalid resource ID format.' });
    return;
  }

  console.error('[Unhandled Error]', err);
  res.status(500).json({
    success: false,
    message: 'Internal server error',
  });
}
