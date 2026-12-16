import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import multer from 'multer';
import { env } from '../config/env';
import { AppError } from '../utils/errors';

const MAX_ASSIGNMENT_BYTES = 5 * 1024 * 1024; // 5 MB strict limit
const MAX_IMAGE_BYTES = 3 * 1024 * 1024;
const MAX_LESSON_FILE_BYTES = 10 * 1024 * 1024;

export function ensureUploadDirs(): void {
  for (const sub of ['assignments', 'lessons', 'public']) {
    fs.mkdirSync(path.join(env.uploadDir, sub), { recursive: true });
  }
}

const ASSIGNMENT_EXT_MIME: Record<string, string[]> = {
  '.pdf': ['application/pdf'],
  '.zip': ['application/zip', 'application/x-zip-compressed', 'application/x-zip'],
  '.png': ['image/png'],
  '.jpg': ['image/jpeg'],
  '.jpeg': ['image/jpeg'],
  '.webp': ['image/webp'],
};

const IMAGE_EXT_MIME: Record<string, string[]> = {
  '.png': ['image/png'],
  '.jpg': ['image/jpeg'],
  '.jpeg': ['image/jpeg'],
  '.webp': ['image/webp'],
};

const LESSON_EXT_MIME: Record<string, string[]> = {
  ...ASSIGNMENT_EXT_MIME,
  '.txt': ['text/plain'],
  '.md': ['text/markdown', 'text/plain'],
};

function createStorage(subfolder: 'assignments' | 'lessons' | 'public') {
  return multer.diskStorage({
    destination: (_req, _file, cb) => {
      const dir = path.join(env.uploadDir, subfolder);
      fs.mkdirSync(dir, { recursive: true });
      cb(null, dir);
    },
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      // Rename stored files safely with a random UUID to prevent path traversal and collisions
      cb(null, `${crypto.randomUUID()}${ext}`);
    },
  });
}

function makeFileFilter(allowed: Record<string, string[]>, label: string) {
  return (_req: Express.Request, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const allowedMimes = allowed[ext];
    if (!allowedMimes || !allowedMimes.includes(file.mimetype.toLowerCase())) {
      return cb(new AppError(`Invalid file type. Allowed ${label}.`, 400));
    }
    cb(null, true);
  };
}

export const uploadAssignmentFile = multer({
  storage: createStorage('assignments'),
  limits: { fileSize: MAX_ASSIGNMENT_BYTES },
  fileFilter: makeFileFilter(ASSIGNMENT_EXT_MIME, 'types: PDF, ZIP, PNG, JPG, WEBP (max 5 MB)'),
});

export const uploadPublicImage = multer({
  storage: createStorage('public'),
  limits: { fileSize: MAX_IMAGE_BYTES },
  fileFilter: makeFileFilter(IMAGE_EXT_MIME, 'types: PNG, JPG, WEBP (max 3 MB)'),
});

export const uploadLessonFile = multer({
  storage: createStorage('lessons'),
  limits: { fileSize: MAX_LESSON_FILE_BYTES },
  fileFilter: makeFileFilter(LESSON_EXT_MIME, 'types: PDF, ZIP, PNG, JPG, WEBP, TXT, MD'),
});

/**
 * Validates file magic bytes on disk to catch renamed/spoofed executables.
 */
export function verifyFileMagicBytes(filePath: string, ext: string): boolean {
  const fd = fs.openSync(filePath, 'r');
  try {
    const buf = Buffer.alloc(12);
    const bytesRead = fs.readSync(fd, buf, 0, 12, 0);
    if (bytesRead < 4) return false;

    switch (ext.toLowerCase()) {
      case '.pdf':
        return buf.subarray(0, 4).toString('ascii') === '%PDF';
      case '.zip':
        return buf[0] === 0x50 && buf[1] === 0x4b; // PK
      case '.png':
        return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
      case '.jpg':
      case '.jpeg':
        return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
      case '.webp':
        return (
          buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
          buf.subarray(8, 12).toString('ascii') === 'WEBP'
        );
      default:
        return true;
    }
  } finally {
    fs.closeSync(fd);
  }
}

export function safeUnlink(filePath: string | undefined): void {
  if (!filePath) return;
  try {
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  } catch {
    // Best-effort cleanup
  }
}
