import type { NextFunction, Request, Response } from 'express';
import { corsOrigins, env } from '../config/env.js';
import { ForbiddenError } from '../utils/errors.js';

/**
 * Protects cookie-authenticated state-changing endpoints (e.g. /auth/refresh, /auth/logout)
 * by validating Origin/Referer against the explicit CORS allowlist when present.
 */
export function verifyOriginForCookieAuth(req: Request, _res: Response, next: NextFunction) {
  if (env.NODE_ENV === 'test') {
    next();
    return;
  }

  const origin = req.headers.origin;
  const referer = req.headers.referer;

  if (origin) {
    if (!corsOrigins.includes(origin)) {
      next(new ForbiddenError('Untrusted request origin', 'CSRF_ORIGIN_MISMATCH'));
      return;
    }
    next();
    return;
  }

  if (referer) {
    try {
      const refOrigin = new URL(referer).origin;
      if (!corsOrigins.includes(refOrigin)) {
        next(new ForbiddenError('Untrusted request referer', 'CSRF_REFERER_MISMATCH'));
        return;
      }
    } catch {
      next(new ForbiddenError('Invalid referer header', 'CSRF_INVALID_REFERER'));
      return;
    }
  }

  next();
}
