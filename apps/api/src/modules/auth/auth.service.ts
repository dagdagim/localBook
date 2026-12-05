import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { OAuth2Client } from 'google-auth-library';
import type { AdminPermission, UserRole } from '@localbook/shared';
import { prisma } from '../../config/database.js';
import { env } from '../../config/env.js';
import { recordAuditLog } from '../../utils/audit.js';
import { sendEmail } from '../../utils/email.js';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ServiceUnavailableError,
  UnauthorizedError,
} from '../../utils/errors.js';
import {
  generateOpaqueToken,
  hashToken,
  parseDurationMs,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../../utils/jwt.js';

const BCRYPT_ROUNDS = 12;
const googleClient = env.GOOGLE_CLIENT_ID ? new OAuth2Client(env.GOOGLE_CLIENT_ID) : null;

export interface SessionContext {
  userAgent?: string;
  ipAddress?: string;
}

const publicUserSelect = {
  id: true,
  email: true,
  name: true,
  phone: true,
  avatarUrl: true,
  role: true,
  adminPermissions: true,
  preferredLanguage: true,
  emailVerifiedAt: true,
  onboardingCompleted: true,
  interests: true,
  isSuspended: true,
  createdAt: true,
} as const;

async function issueSessionTokens(
  user: {
    id: string;
    email: string;
    role: string;
    adminPermissions: string[];
  },
  ctx: SessionContext,
) {
  const jti = crypto.randomUUID();
  const accessToken = signAccessToken({
    sub: user.id,
    email: user.email,
    role: user.role as UserRole,
    adminPermissions: user.adminPermissions as AdminPermission[],
  });
  const refreshToken = signRefreshToken({ sub: user.id, jti });

  const ttlMs = parseDurationMs(env.JWT_REFRESH_EXPIRES_IN, 7 * 24 * 60 * 60 * 1000);
  await prisma.refreshToken.create({
    data: {
      userId: user.id,
      tokenHash: hashToken(refreshToken),
      userAgent: ctx.userAgent?.slice(0, 255) ?? null,
      ipAddress: ctx.ipAddress ?? null,
      expiresAt: new Date(Date.now() + ttlMs),
    },
  });

  return { accessToken, refreshToken };
}

async function ensureDefaultFreeSubscription(userId: string) {
  const freePlan = await prisma.subscriptionPlan.findUnique({ where: { tier: 'FREE' } });
  if (!freePlan) return;
  const existing = await prisma.subscription.findUnique({ where: { userId } });
  if (existing) return;

  const now = new Date();
  const nextMonth = new Date(now);
  nextMonth.setMonth(nextMonth.getMonth() + 1);

  await prisma.subscription.create({
    data: {
      userId,
      planId: freePlan.id,
      billingInterval: 'MONTHLY',
      status: 'ACTIVE',
      currentPeriodStart: now,
      currentPeriodEnd: nextMonth,
    },
  });
}

async function sendVerificationEmail(user: { id: string; email: string; name: string }) {
  const rawToken = generateOpaqueToken(32);
  await prisma.verificationToken.create({
    data: {
      userId: user.id,
      type: 'EMAIL_VERIFY',
      tokenHash: hashToken(rawToken),
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    },
  });

  const verifyUrl = `${env.APP_URL}/verify-email?token=${rawToken}`;
  await sendEmail({
    to: user.email,
    subject: 'Verify your LocalBook email',
    heading: 'Confirm your email address',
    bodyHtml: `<p>Welcome to LocalBook, ${user.name}.</p><p>Please verify your email address to unlock booking confirmations, reviews, and full account security.</p>`,
    ctaLabel: 'Verify Email Address',
    ctaUrl: verifyUrl,
  });

  return env.NODE_ENV === 'test' ? rawToken : undefined;
}

export async function registerUser(
  input: {
    name: string;
    email: string;
    password: string;
    role: 'CUSTOMER' | 'BUSINESS_OWNER';
    phone?: string;
    preferredLanguage: 'en' | 'am';
  },
  ctx: SessionContext,
) {
  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing) {
    throw new ConflictError('An account with this email already exists.', 'EMAIL_IN_USE');
  }

  const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
  const user = await prisma.user.create({
    data: {
      name: input.name,
      email: input.email,
      passwordHash,
      role: input.role,
      phone: input.phone ?? null,
      preferredLanguage: input.preferredLanguage,
    },
    select: publicUserSelect,
  });

  if (user.role === 'BUSINESS_OWNER') {
    await ensureDefaultFreeSubscription(user.id);
  }

  const verificationTokenForTest = await sendVerificationEmail(user);
  const tokens = await issueSessionTokens(user, ctx);

  await recordAuditLog({
    actorId: user.id,
    actorRole: user.role,
    action: 'USER_REGISTERED',
    entityType: 'User',
    entityId: user.id,
    ipAddress: ctx.ipAddress,
  });

  return { user, ...tokens, ...(verificationTokenForTest ? { verificationTokenForTest } : {}) };
}

export async function loginUser(
  input: { email: string; password: string },
  ctx: SessionContext,
) {
  const userWithHash = await prisma.user.findUnique({
    where: { email: input.email },
  });

  if (!userWithHash || !userWithHash.passwordHash) {
    throw new UnauthorizedError('Invalid email or password', 'INVALID_CREDENTIALS');
  }

  if (!userWithHash.isActive) {
    throw new UnauthorizedError('This account is inactive', 'ACCOUNT_INACTIVE');
  }

  if (userWithHash.isSuspended) {
    throw new ForbiddenError('This account has been suspended', 'ACCOUNT_SUSPENDED');
  }

  const matches = await bcrypt.compare(input.password, userWithHash.passwordHash);
  if (!matches) {
    throw new UnauthorizedError('Invalid email or password', 'INVALID_CREDENTIALS');
  }

  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userWithHash.id },
    select: publicUserSelect,
  });

  const tokens = await issueSessionTokens(user, ctx);
  return { user, ...tokens };
}

export async function loginWithGoogle(
  input: { credential: string; role?: 'CUSTOMER' | 'BUSINESS_OWNER' },
  ctx: SessionContext,
) {
  if (!googleClient || !env.GOOGLE_CLIENT_ID) {
    throw new ServiceUnavailableError(
      'Google OAuth is not configured on the server. Set GOOGLE_CLIENT_ID in environment variables.',
      'GOOGLE_OAUTH_NOT_CONFIGURED',
    );
  }

  const ticket = await googleClient.verifyIdToken({
    idToken: input.credential,
    audience: env.GOOGLE_CLIENT_ID,
  });

  const payload = ticket.getPayload();
  if (!payload || !payload.email || !payload.sub) {
    throw new UnauthorizedError('Unable to verify Google identity', 'GOOGLE_INVALID_TOKEN');
  }

  const email = payload.email.toLowerCase();
  let user = await prisma.user.findFirst({
    where: { OR: [{ googleId: payload.sub }, { email }] },
  });

  if (user) {
    if (user.isSuspended) {
      throw new ForbiddenError('This account has been suspended', 'ACCOUNT_SUSPENDED');
    }
    if (!user.googleId || !user.emailVerifiedAt) {
      user = await prisma.user.update({
        where: { id: user.id },
        data: {
          googleId: user.googleId ?? payload.sub,
          emailVerifiedAt: user.emailVerifiedAt ?? new Date(),
          avatarUrl: user.avatarUrl ?? payload.picture ?? null,
        },
      });
    }
  } else {
    const requestedRole = input.role ?? 'CUSTOMER';
    user = await prisma.user.create({
      data: {
        email,
        name: payload.name ?? email.split('@')[0] ?? 'LocalBook Member',
        googleId: payload.sub,
        avatarUrl: payload.picture ?? null,
        role: requestedRole,
        emailVerifiedAt: new Date(),
      },
    });
    if (user.role === 'BUSINESS_OWNER') {
      await ensureDefaultFreeSubscription(user.id);
    }
  }

  const safeUser = await prisma.user.findUniqueOrThrow({
    where: { id: user.id },
    select: publicUserSelect,
  });

  const tokens = await issueSessionTokens(safeUser, ctx);
  return { user: safeUser, ...tokens };
}

export async function refreshSession(rawRefreshToken: string, ctx: SessionContext) {
  let payload;
  try {
    payload = verifyRefreshToken(rawRefreshToken);
  } catch {
    throw new UnauthorizedError('Invalid or expired refresh token', 'INVALID_REFRESH_TOKEN');
  }

  const tokenHash = hashToken(rawRefreshToken);
  const stored = await prisma.refreshToken.findUnique({ where: { tokenHash } });

  if (!stored) {
    throw new UnauthorizedError('Refresh session not found', 'INVALID_REFRESH_TOKEN');
  }

  if (stored.revokedAt) {
    // Reuse detection: revoke all sessions for this user immediately
    await prisma.refreshToken.updateMany({
      where: { userId: stored.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    throw new UnauthorizedError(
      'Refresh token reuse detected. All sessions revoked for security.',
      'REFRESH_TOKEN_REUSED',
    );
  }

  if (stored.expiresAt < new Date()) {
    throw new UnauthorizedError('Refresh session expired', 'REFRESH_TOKEN_EXPIRED');
  }

  const user = await prisma.user.findUnique({
    where: { id: payload.sub },
    select: publicUserSelect,
  });

  if (!user || user.isSuspended) {
    throw new UnauthorizedError('Account unavailable', 'ACCOUNT_UNAVAILABLE');
  }

  // Rotate refresh token atomically
  await prisma.refreshToken.update({
    where: { id: stored.id },
    data: { revokedAt: new Date() },
  });

  const tokens = await issueSessionTokens(user, ctx);
  return { user, ...tokens };
}

export async function logoutSession(rawRefreshToken?: string) {
  if (!rawRefreshToken) return;
  const tokenHash = hashToken(rawRefreshToken);
  await prisma.refreshToken.updateMany({
    where: { tokenHash, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export async function logoutAllSessions(userId: string) {
  await prisma.refreshToken.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export async function listActiveSessions(userId: string) {
  return prisma.refreshToken.findMany({
    where: {
      userId,
      revokedAt: null,
      expiresAt: { gt: new Date() },
    },
    select: {
      id: true,
      userAgent: true,
      ipAddress: true,
      createdAt: true,
      expiresAt: true,
    },
    orderBy: { createdAt: 'desc' },
  });
}

export async function revokeSessionById(userId: string, sessionId: string) {
  const updated = await prisma.refreshToken.updateMany({
    where: { id: sessionId, userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  if (updated.count === 0) {
    throw new NotFoundError('Active session not found');
  }
}

export async function verifyEmailToken(rawToken: string) {
  const tokenHash = hashToken(rawToken);
  const record = await prisma.verificationToken.findUnique({
    where: { tokenHash },
  });

  if (!record || record.type !== 'EMAIL_VERIFY' || record.usedAt || record.expiresAt < new Date()) {
    throw new BadRequestError('Invalid or expired verification token', 'INVALID_VERIFICATION_TOKEN');
  }

  await prisma.$transaction([
    prisma.verificationToken.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    }),
    prisma.user.update({
      where: { id: record.userId },
      data: { emailVerifiedAt: new Date() },
    }),
  ]);
}

export async function resendVerification(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, name: true, emailVerifiedAt: true },
  });
  if (!user) throw new NotFoundError('User not found');
  if (user.emailVerifiedAt) {
    throw new BadRequestError('Email is already verified', 'ALREADY_VERIFIED');
  }
  await sendVerificationEmail(user);
}

export async function requestPasswordReset(email: string) {
  const user = await prisma.user.findUnique({
    where: { email: email.toLowerCase() },
    select: { id: true, email: true, name: true, isActive: true },
  });

  if (!user || !user.isActive) return undefined;

  const rawToken = generateOpaqueToken(32);
  await prisma.verificationToken.create({
    data: {
      userId: user.id,
      type: 'PASSWORD_RESET',
      tokenHash: hashToken(rawToken),
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    },
  });

  const resetUrl = `${env.APP_URL}/reset-password?token=${rawToken}`;
  await sendEmail({
    to: user.email,
    subject: 'Reset your LocalBook password',
    heading: 'Password reset request',
    bodyHtml: `<p>Hi ${user.name},</p><p>We received a request to reset your LocalBook password. This link expires in 60 minutes.</p>`,
    ctaLabel: 'Reset Password',
    ctaUrl: resetUrl,
  });

  return env.NODE_ENV === 'test' ? rawToken : undefined;
}

export async function resetPassword(rawToken: string, newPassword: string) {
  const tokenHash = hashToken(rawToken);
  const record = await prisma.verificationToken.findUnique({ where: { tokenHash } });

  if (
    !record ||
    record.type !== 'PASSWORD_RESET' ||
    record.usedAt ||
    record.expiresAt < new Date()
  ) {
    throw new BadRequestError('Invalid or expired password reset token', 'INVALID_RESET_TOKEN');
  }

  const passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
  await prisma.$transaction([
    prisma.verificationToken.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    }),
    prisma.user.update({
      where: { id: record.userId },
      data: { passwordHash },
    }),
    prisma.refreshToken.updateMany({
      where: { userId: record.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    }),
  ]);
}

export async function getAuthenticatedProfile(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      ...publicUserSelect,
      subscription: {
        include: {
          plan: true,
        },
      },
    },
  });
  if (!user) throw new NotFoundError('User not found');
  return user;
}
