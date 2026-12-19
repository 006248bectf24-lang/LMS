import bcrypt from 'bcryptjs';
import { Response } from 'express';
import { z } from 'zod';
import { env } from '../config/env';
import { AuthRequest, signAuthToken } from '../middleware/auth';
import { User, IUser } from '../models/User';
import { enqueueEmail } from '../services/emailService';
import { createNotification } from '../services/notificationService';
import { generateResetToken, hashToken } from '../utils/crypto';
import { AppError, asyncHandler } from '../utils/errors';

const strongPasswordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password must be 128 characters or fewer')
  .regex(/[A-Z]/, 'Password must include at least one uppercase letter')
  .regex(/[a-z]/, 'Password must include at least one lowercase letter')
  .regex(/\d/, 'Password must include at least one number')
  .regex(
    /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/,
    'Password must include at least one special character'
  );

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: strongPasswordSchema,
  role: z.enum(['student', 'instructor']).default('student'),
});

const loginSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

const forgotPasswordSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
});

const resetPasswordSchema = z.object({
  token: z.string().min(10, 'Invalid reset token'),
  password: strongPasswordSchema,
});

const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  avatar: z.string().trim().max(500).optional(),
});

function sanitizeUser(user: IUser) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    isApproved: user.isApproved,
    avatar: user.avatar || '',
    createdAt: user.createdAt,
  };
}

export const register = asyncHandler(async (req: AuthRequest, res: Response) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    const fieldErrors = parsed.error.flatten().fieldErrors;
    const firstMessage = Object.values(fieldErrors).flat()[0] || 'Validation failed';
    throw new AppError(firstMessage, 400, fieldErrors);
  }

  const { name, email, password, role } = parsed.data;

  const existing = await User.findOne({ email });
  if (existing) {
    throw new AppError('An account with this email already exists', 409);
  }

  const passwordHash = await bcrypt.hash(password, 12);
  // Instructors must be approved by an Admin before they can publish courses
  const isApproved = role === 'student';

  const user = await User.create({
    name,
    email,
    passwordHash,
    role,
    isApproved,
  });

  if (role === 'instructor') {
    const admins = await User.find({ role: 'admin' });
    await Promise.all(
      admins.map((admin) =>
        createNotification({
          userId: admin._id,
          title: 'New Instructor Pending Approval',
          message: `${name} (${email}) registered as an instructor and awaits approval.`,
          type: 'account',
          link: '/admin',
        })
      )
    );
  }

  const token = signAuthToken(user);
  res.status(201).json({
    success: true,
    token,
    user: sanitizeUser(user),
  });
});

export const login = asyncHandler(async (req: AuthRequest, res: Response) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new AppError('Invalid email or password format', 400);
  }

  const { email, password } = parsed.data;
  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user) {
    throw new AppError('Invalid email or password', 401);
  }

  const match = await bcrypt.compare(password, user.passwordHash);
  if (!match) {
    throw new AppError('Invalid email or password', 401);
  }

  const token = signAuthToken(user);
  res.json({
    success: true,
    token,
    user: sanitizeUser(user),
  });
});

export const getMe = asyncHandler(async (req: AuthRequest, res: Response) => {
  if (!req.user) throw new AppError('Authentication required', 401);
  res.json({ success: true, user: sanitizeUser(req.user) });
});

export const updateProfile = asyncHandler(async (req: AuthRequest, res: Response) => {
  if (!req.user) throw new AppError('Authentication required', 401);

  const parsed = updateProfileSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new AppError('Validation failed', 400, parsed.error.flatten().fieldErrors);
  }

  if (parsed.data.name) {
    req.user.name = parsed.data.name;
  }
  if (req.file) {
    req.user.avatar = `/api/uploads/public/${req.file.filename}`;
  } else if (parsed.data.avatar !== undefined) {
    req.user.avatar = parsed.data.avatar;
  }

  await req.user.save();
  res.json({ success: true, user: sanitizeUser(req.user) });
});

export const forgotPassword = asyncHandler(async (req: AuthRequest, res: Response) => {
  const parsed = forgotPasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new AppError('Please provide a valid email address', 400);
  }

  const user = await User.findOne({ email: parsed.data.email });
  // Always return a neutral success response to prevent account enumeration
  if (!user) {
    res.json({
      success: true,
      message: 'If an account with that email exists, a password reset link has been queued.',
    });
    return;
  }

  const { rawToken, hashedToken } = generateResetToken();
  user.resetPasswordToken = hashedToken;
  user.resetPasswordExpires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour
  await user.save();

  const resetUrl = `${env.clientUrl}/reset-password?token=${rawToken}`;
  await enqueueEmail({
    to: user.email,
    subject: 'SimpleraLMS — Password Reset Request',
    text: `Hello ${user.name},\n\nReset your password using this link (valid for 1 hour): ${resetUrl}\n`,
    html: `<p>Hello <strong>${user.name}</strong>,</p><p>You requested a password reset. Click below to set a new password (valid for 1 hour):</p><p><a href="${resetUrl}">${resetUrl}</a></p>`,
  });

  res.json({
    success: true,
    message: 'If an account with that email exists, a password reset link has been queued.',
    ...(env.nodeEnv !== 'production' ? { devResetToken: rawToken } : {}),
  });
});

export const resetPassword = asyncHandler(async (req: AuthRequest, res: Response) => {
  const parsed = resetPasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    const fieldErrors = parsed.error.flatten().fieldErrors;
    const firstMessage = Object.values(fieldErrors).flat()[0] || 'Validation failed';
    throw new AppError(firstMessage, 400, fieldErrors);
  }

  const hashedToken = hashToken(parsed.data.token);
  const user = await User.findOne({
    resetPasswordToken: hashedToken,
    resetPasswordExpires: { $gt: new Date() },
  }).select('+passwordHash +resetPasswordToken +resetPasswordExpires');

  if (!user) {
    throw new AppError('Password reset token is invalid or has expired', 400);
  }

  user.passwordHash = await bcrypt.hash(parsed.data.password, 12);
  user.resetPasswordToken = undefined;
  user.resetPasswordExpires = undefined;
  await user.save();

  res.json({ success: true, message: 'Password has been reset successfully. You may now log in.' });
});
