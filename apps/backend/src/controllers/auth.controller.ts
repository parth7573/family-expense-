import type { RequestHandler } from 'express';
import { UserModel } from '../models/User.model';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/apiResponse';

export const registerProfile: RequestHandler = asyncHandler(async (request, response) => {
  const identity = request.firebaseIdentity;
  if (!identity?.uid || !identity.email) {
    throw new AppError('A Firebase account with an email address is required.', 401);
  }

  const provider = identity.firebase?.sign_in_provider;
  if (provider === 'password' && identity.email_verified !== true) {
    throw new AppError('Verify your email address to continue.', 403, [], 'EMAIL_NOT_VERIFIED');
  }

  const { name, email, phone, language } = request.body as {
    name: string;
    email: string;
    phone?: string;
    language: 'en' | 'hi' | 'gu';
  };

  if (email.toLowerCase() !== identity.email.toLowerCase()) {
    throw new AppError('The email address must match your signed-in account.', 403);
  }

  let user = await UserModel.findOne({ firebaseUid: identity.uid });
  if (user?.isActive) {
    return sendSuccess(response, 'Your profile is ready.', toUserProfile(user));
  }
  if (user) {
    throw new AppError('This account has been deleted.', 410);
  }

  try {
    user = await UserModel.create({
      firebaseUid: identity.uid,
      displayName: name,
      email: identity.email.toLowerCase(),
      phone,
      language,
      isActive: true,
    });
  } catch (error) {
    if (!isDuplicateKeyError(error)) throw error;

    user = await UserModel.findOne({ firebaseUid: identity.uid, isActive: true });
    if (!user) throw new AppError('This email is already registered.', 409);
  }

  return sendSuccess(response, 'Profile created.', toUserProfile(user), 201);
});

export function toUserProfile(user: {
  _id: unknown;
  displayName: string;
  email: string;
  phone?: string;
  profileImage?: string;
  language: 'en' | 'hi' | 'gu';
}) {
  return {
    id: String(user._id),
    name: user.displayName,
    email: user.email,
    phone: user.phone ?? null,
    profileImage: user.profileImage ?? null,
    language: user.language,
  };
}

function isDuplicateKeyError(error: unknown): error is { code: number } {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 11000;
}
