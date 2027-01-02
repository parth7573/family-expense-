import type { RequestHandler } from 'express';
import { Types } from 'mongoose';
import { FAMILY_ROLES, type FamilyRole } from '@family-expense-manager/shared';
import { firebaseAdminAuth } from '../config/firebase';
import { FamilyMemberModel } from '../models/FamilyMember.model';
import { FamilyModel } from '../models/Family.model';
import { UserModel } from '../models/User.model';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';

const invalidCredentials = (): AppError =>
  new AppError('Your sign-in has expired. Please log in again.', 401);

export const firebaseTokenMiddleware: RequestHandler = asyncHandler(
  async (request, _response, next) => {
    if (request.firebaseIdentity) {
      assertVerifiedPasswordIdentity(request.firebaseIdentity);
      next();
      return;
    }

    const authorization = request.header('Authorization');
    const match = authorization?.match(/^Bearer\s+(\S+)$/i);

    if (!match) {
      throw invalidCredentials();
    }

    let identity;
    try {
      identity = await firebaseAdminAuth.verifyIdToken(match[1]);
    } catch {
      throw invalidCredentials();
    }
    request.firebaseIdentity = identity;
    assertVerifiedPasswordIdentity(identity);

    next();
  },
);

export const identifyFirebaseTokenIfPresent: RequestHandler = asyncHandler(
  async (request, _response, next) => {
    const authorization = request.header('Authorization');
    const match = authorization?.match(/^Bearer\s+(\S+)$/i);
    if (!match) {
      next();
      return;
    }

    try {
      request.firebaseIdentity = await firebaseAdminAuth.verifyIdToken(match[1]);
    } catch {
      // Protected routes verify invalid tokens again and return the normal auth error.
    }
    next();
  },
);

export const authMiddleware: RequestHandler[] = [
  firebaseTokenMiddleware,
  asyncHandler(async (request, _response, next) => {
    const identity = request.firebaseIdentity;
    if (!identity) throw invalidCredentials();

    let user = await UserModel.findOne({ firebaseUid: identity.uid });
    if (!user) {
      const email = identity.email?.trim().toLowerCase();
      if (!email) {
        throw new AppError('A Firebase account with an email address is required.', 401);
      }

      try {
        user = await UserModel.create({
          firebaseUid: identity.uid,
          displayName: identity.name?.trim() || email.split('@')[0] || 'Family member',
          email,
          language: 'en',
          isActive: true,
        });
      } catch (error) {
        if (!isDuplicateKeyError(error)) throw error;

        user = await UserModel.findOne({ firebaseUid: identity.uid });
        if (!user) {
          throw new AppError('An account with this email is already registered.', 409);
        }
      }
    }

    if (!user.isActive) {
      throw new AppError('This account has been deleted.', 410);
    }

    request.user = user;
    next();
  }),
];

export const requireFamilyMember: RequestHandler = asyncHandler(
  async (request, _response, next) => {
    if (!request.user) {
      throw new AppError('Please log in to continue.', 401);
    }

    const membership = await FamilyMemberModel.findOne({
      userId: request.user._id,
      status: 'active',
    });

    if (!membership || !FAMILY_ROLES.includes(membership.role as FamilyRole)) {
      throw new AppError('Join a family to continue.', 403);
    }

    const familyId = membership.familyId as Types.ObjectId;
    const family = await FamilyModel.findOne({ _id: familyId, isDeleted: false });
    if (!family) {
      throw new AppError('This family is no longer available.', 403);
    }

    request.familyId = familyId;
    request.familyRole = membership.role as FamilyRole;
    next();
  },
);

function isDuplicateKeyError(error: unknown): error is { code: number } {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 11000;
}

function assertVerifiedPasswordIdentity(identity: {
  email_verified?: boolean;
  firebase?: { sign_in_provider?: string };
}): void {
  if (
    identity.firebase?.sign_in_provider === 'password' &&
    identity.email_verified !== true
  ) {
    throw new AppError('Verify your email address to continue.', 403, [], 'EMAIL_NOT_VERIFIED');
  }
}

export const requireFamilyAdmin: RequestHandler = (request, _response, next) => {
  if (request.familyRole !== 'admin') {
    return next(new AppError('Only a family admin can do that.', 403));
  }

  next();
};
