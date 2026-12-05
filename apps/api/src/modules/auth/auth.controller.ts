import type { NextFunction, Request, Response } from 'express';
import { env } from '../../config/env.js';
import { UnauthorizedError } from '../../utils/errors.js';
import { parseDurationMs } from '../../utils/jwt.js';
import * as authService from './auth.service.js';

const REFRESH_COOKIE_NAME = 'lb_refresh_token';

function setRefreshCookie(res: Response, refreshToken: string) {
  const maxAge = parseDurationMs(env.JWT_REFRESH_EXPIRES_IN, 7 * 24 * 60 * 60 * 1000);
  res.cookie(REFRESH_COOKIE_NAME, refreshToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
    path: '/api/v1/auth',
    maxAge,
  });
}

function clearRefreshCookie(res: Response) {
  res.clearCookie(REFRESH_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
    path: '/api/v1/auth',
  });
}

function getContext(req: Request) {
  return {
    userAgent: req.headers['user-agent'],
    ipAddress: req.ip,
  };
}

export async function register(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await authService.registerUser(req.body, getContext(req));
    setRefreshCookie(res, result.refreshToken);
    res.status(201).json({
      success: true,
      data: {
        user: result.user,
        accessToken: result.accessToken,
        ...(result.verificationTokenForTest
          ? { verificationTokenForTest: result.verificationTokenForTest }
          : {}),
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function login(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await authService.loginUser(req.body, getContext(req));
    setRefreshCookie(res, result.refreshToken);
    res.json({
      success: true,
      data: {
        user: result.user,
        accessToken: result.accessToken,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function googleAuth(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await authService.loginWithGoogle(req.body, getContext(req));
    setRefreshCookie(res, result.refreshToken);
    res.json({
      success: true,
      data: {
        user: result.user,
        accessToken: result.accessToken,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function refresh(req: Request, res: Response, next: NextFunction) {
  try {
    const rawToken =
      (req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined) ||
      (typeof req.body?.refreshToken === 'string' ? req.body.refreshToken : undefined);
    if (!rawToken) {
      throw new UnauthorizedError('Refresh token missing', 'MISSING_REFRESH_TOKEN');
    }
    const result = await authService.refreshSession(rawToken, getContext(req));
    setRefreshCookie(res, result.refreshToken);
    res.json({
      success: true,
      data: {
        user: result.user,
        accessToken: result.accessToken,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function logout(req: Request, res: Response, next: NextFunction) {
  try {
    const rawToken =
      (req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined) ||
      (typeof req.body?.refreshToken === 'string' ? req.body.refreshToken : undefined);
    await authService.logoutSession(rawToken);
    clearRefreshCookie(res);
    res.json({ success: true, data: { message: 'Logged out successfully' } });
  } catch (err) {
    next(err);
  }
}

export async function logoutAll(req: Request, res: Response, next: NextFunction) {
  try {
    await authService.logoutAllSessions(req.user!.id);
    clearRefreshCookie(res);
    res.json({ success: true, data: { message: 'All sessions terminated' } });
  } catch (err) {
    next(err);
  }
}

export async function listSessions(req: Request, res: Response, next: NextFunction) {
  try {
    const sessions = await authService.listActiveSessions(req.user!.id);
    res.json({ success: true, data: sessions });
  } catch (err) {
    next(err);
  }
}

export async function revokeSession(req: Request, res: Response, next: NextFunction) {
  try {
    await authService.revokeSessionById(req.user!.id, req.params.id!);
    res.json({ success: true, data: { message: 'Session revoked' } });
  } catch (err) {
    next(err);
  }
}

export async function verifyEmail(req: Request, res: Response, next: NextFunction) {
  try {
    await authService.verifyEmailToken(req.body.token);
    res.json({ success: true, data: { message: 'Email verified successfully' } });
  } catch (err) {
    next(err);
  }
}

export async function resendVerification(req: Request, res: Response, next: NextFunction) {
  try {
    await authService.resendVerification(req.user!.id);
    res.json({ success: true, data: { message: 'Verification email sent' } });
  } catch (err) {
    next(err);
  }
}

export async function forgotPassword(req: Request, res: Response, next: NextFunction) {
  try {
    const resetTokenForTest = await authService.requestPasswordReset(req.body.email);
    res.json({
      success: true,
      data: {
        message: 'If an account matches that email, password reset instructions have been sent.',
        ...(resetTokenForTest ? { resetTokenForTest } : {}),
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function resetPassword(req: Request, res: Response, next: NextFunction) {
  try {
    await authService.resetPassword(req.body.token, req.body.password);
    clearRefreshCookie(res);
    res.json({ success: true, data: { message: 'Password reset successful. Please sign in.' } });
  } catch (err) {
    next(err);
  }
}

export async function me(req: Request, res: Response, next: NextFunction) {
  try {
    const user = await authService.getAuthenticatedProfile(req.user!.id);
    res.json({ success: true, data: user });
  } catch (err) {
    next(err);
  }
}
