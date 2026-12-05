import type { NextFunction, Request, Response } from 'express';
import type { AdminPermission, UserRole } from '@localbook/shared';
import { prisma } from '../config/database.js';
import { ForbiddenError, UnauthorizedError } from '../utils/errors.js';
import { verifyAccessToken } from '../utils/jwt.js';

export interface AuthenticatedUser {
  id: string;
  email: string;
  role: UserRole;
  adminPermissions: AdminPermission[];
  preferredLanguage: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

export async function authenticate(req: Request, _res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      throw new UnauthorizedError('Missing or invalid Authorization header');
    }

    const token = authHeader.slice(7);
    const payload = verifyAccessToken(token);

    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        email: true,
        role: true,
        adminPermissions: true,
        preferredLanguage: true,
        isActive: true,
        isSuspended: true,
      },
    });

    if (!user || !user.isActive) {
      throw new UnauthorizedError('Account not found or inactive');
    }
    if (user.isSuspended) {
      throw new ForbiddenError('Account has been suspended', 'ACCOUNT_SUSPENDED');
    }

    req.user = {
      id: user.id,
      email: user.email,
      role: user.role as UserRole,
      adminPermissions: user.adminPermissions as AdminPermission[],
      preferredLanguage: user.preferredLanguage,
    };

    next();
  } catch (err) {
    if (err instanceof UnauthorizedError || err instanceof ForbiddenError) {
      next(err);
      return;
    }
    next(new UnauthorizedError('Invalid or expired access token'));
  }
}

export async function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      next();
      return;
    }

    const token = authHeader.slice(7);
    const payload = verifyAccessToken(token);
    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        email: true,
        role: true,
        adminPermissions: true,
        preferredLanguage: true,
        isActive: true,
        isSuspended: true,
      },
    });

    if (user && user.isActive && !user.isSuspended) {
      req.user = {
        id: user.id,
        email: user.email,
        role: user.role as UserRole,
        adminPermissions: user.adminPermissions as AdminPermission[],
        preferredLanguage: user.preferredLanguage,
      };
    }
  } catch {
    // Ignore invalid optional token
  }
  next();
}

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      next(new UnauthorizedError());
      return;
    }
    if (!allowedRoles.includes(req.user.role)) {
      next(new ForbiddenError(`Requires one of roles: ${allowedRoles.join(', ')}`));
      return;
    }
    next();
  };
}

export function requireAdminPermission(permission: AdminPermission) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user || req.user.role !== 'ADMIN') {
      next(new ForbiddenError('Administrator access required'));
      return;
    }
    if (
      req.user.adminPermissions.length > 0 &&
      !req.user.adminPermissions.includes(permission)
    ) {
      next(new ForbiddenError(`Missing admin permission: ${permission}`));
      return;
    }
    next();
  };
}
