import { Router } from 'express';
import {
  forgotPasswordSchema,
  googleAuthSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  verifyEmailSchema,
} from '@localbook/shared';
import { authenticate } from '../../middleware/auth.js';
import { verifyOriginForCookieAuth } from '../../middleware/csrf.js';
import { authLimiter } from '../../middleware/rateLimiter.js';
import { validate } from '../../middleware/validate.js';
import * as authController from './auth.controller.js';

export const authRouter = Router();

/**
 * @openapi
 * /auth/register:
 *   post:
 *     tags: [Auth]
 *     summary: Register a new Customer or Business Owner account
 */
authRouter.post('/register', authLimiter, validate({ body: registerSchema }), authController.register);
authRouter.post('/login', authLimiter, validate({ body: loginSchema }), authController.login);
authRouter.post('/google', authLimiter, validate({ body: googleAuthSchema }), authController.googleAuth);
authRouter.post('/refresh', verifyOriginForCookieAuth, authController.refresh);
authRouter.post('/logout', verifyOriginForCookieAuth, authController.logout);
authRouter.post('/logout-all', authenticate, authController.logoutAll);
authRouter.get('/sessions', authenticate, authController.listSessions);
authRouter.delete('/sessions/:id', authenticate, authController.revokeSession);
authRouter.post('/verify-email', validate({ body: verifyEmailSchema }), authController.verifyEmail);
authRouter.post('/resend-verification', authenticate, authLimiter, authController.resendVerification);
authRouter.post('/forgot-password', authLimiter, validate({ body: forgotPasswordSchema }), authController.forgotPassword);
authRouter.post('/reset-password', authLimiter, validate({ body: resetPasswordSchema }), authController.resetPassword);
authRouter.get('/me', authenticate, authController.me);
