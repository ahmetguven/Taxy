import { Router } from 'express';
import {
  register,
  login,
  getMe,
  updateProfile,
  changePassword,
  forgotPassword,
  resetPassword,
  refreshToken,
  logout
} from '@/controllers/authController';
import {
  authenticate,
  authLimiter,
  passwordResetLimiter,
  validateUserRegistration,
  validateUserLogin,
  validateUserUpdate,
  handleValidationErrors
} from '@/middleware';

const router = Router();

// Public routes
router.post('/register', authLimiter, validateUserRegistration, handleValidationErrors, register);
router.post('/login', authLimiter, validateUserLogin, handleValidationErrors, login);
router.post('/forgot-password', passwordResetLimiter, forgotPassword);
router.post('/reset-password', resetPassword);
router.post('/refresh-token', refreshToken);

// Protected routes
router.use(authenticate); // All routes below require authentication

router.get('/me', getMe);
router.put('/profile', validateUserUpdate, handleValidationErrors, updateProfile);
router.put('/change-password', changePassword);
router.post('/logout', logout);

export default router;