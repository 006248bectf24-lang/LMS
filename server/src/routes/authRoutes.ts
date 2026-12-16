import { Router } from 'express';
import {
  forgotPassword,
  getMe,
  login,
  register,
  resetPassword,
  updateProfile,
} from '../controllers/authController';
import { authenticate } from '../middleware/auth';
import { uploadPublicImage } from '../middleware/upload';

const router = Router();

router.post('/register', register);
router.post('/login', login);
router.post('/forgot-password', forgotPassword);
router.post('/reset-password', resetPassword);
router.get('/me', authenticate, getMe);
router.patch('/profile', authenticate, uploadPublicImage.single('avatar'), updateProfile);

export default router;
