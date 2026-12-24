import { randomUUID } from 'node:crypto';
import type { RequestHandler } from 'express';
import { Types } from 'mongoose';
import { firebaseAdminAuth } from '../config/firebase';
import { AuditLogModel } from '../models/AuditLog.model';
import { FamilyMemberModel } from '../models/FamilyMember.model';
import { FamilyModel } from '../models/Family.model';
import { UserModel } from '../models/User.model';
import { DeviceTokenModel } from '../models/DeviceToken.model';
import { NotificationModel } from '../models/Notification.model';
import { NotificationSettingsModel } from '../models/NotificationSettings.model';
import { AppError } from '../utils/AppError';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';
import { runAtomic } from '../utils/mongoTransaction';
import { toUserProfile } from './auth.controller';

export const getMyProfile: RequestHandler = asyncHandler(async (request, response) => {
  const user = requireUser(request.user);
  const membership = await FamilyMemberModel.findOne({ userId: user._id, status: 'active' });
  const family = membership
    ? await FamilyModel.findOne({ _id: membership.familyId, isDeleted: false })
    : null;

  return sendSuccess(response, 'Profile loaded.', {
    user: toUserProfile(user),
    family: family
      ? {
          id: String(family._id),
          name: family.name,
          profileImage: family.profileImage ?? null,
          currency: family.currency,
          role: membership?.role,
        }
      : null,
    role: membership?.role ?? null,
  });
});

export const updateMyProfile: RequestHandler = asyncHandler(async (request, response) => {
  const user = requireUser(request.user);
  const body = request.body as {
    name?: string;
    profileImage?: string | null;
    language?: 'en' | 'hi' | 'gu';
    phone?: string | null;
  };

  if (body.name !== undefined) user.displayName = body.name;
  if (body.profileImage !== undefined) user.profileImage = body.profileImage ?? undefined;
  if (body.language !== undefined) user.language = body.language;
  if (body.phone !== undefined) user.phone = body.phone ?? undefined;
  await user.save();

  return sendSuccess(response, 'Profile updated.', toUserProfile(user));
});

export const deleteMyAccount: RequestHandler = asyncHandler(async (request, response) => {
  const user = requireUser(request.user);
  const membership = await FamilyMemberModel.findOne({ userId: user._id, status: 'active' });
  const family = membership
    ? await FamilyModel.findOne({ _id: membership.familyId, isDeleted: false })
    : null;

  if (membership && family) {
    const activeMembers = await FamilyMemberModel.countDocuments({
      familyId: family._id,
      status: 'active',
    });
    const activeAdmins = await FamilyMemberModel.countDocuments({
      familyId: family._id,
      status: 'active',
      role: 'admin',
    });
    if (membership.role === 'admin' && activeMembers > 1 && activeAdmins === 1) {
      throw new AppError(
        'Transfer admin access to another family member before deleting your account.',
        409,
      );
    }
  }

  const firebaseUid = user.firebaseUid;
  const originalUser = {
    firebaseUid: user.firebaseUid,
    email: user.email,
    displayName: user.displayName,
    phone: user.phone,
    profileImage: user.profileImage,
    language: user.language,
    isActive: user.isActive,
  };
  const shouldDeleteFamily =
    membership && family
      ? (await FamilyMemberModel.countDocuments({
          familyId: family._id,
          status: 'active',
        })) === 1
      : false;
  const auditId = membership && family ? new Types.ObjectId() : null;
  const anonymizedUid = `deleted-${randomUUID()}`;
  let familyWasDeleted = false;
  const [deviceTokens, notifications, notificationSettings] = await Promise.all([
    DeviceTokenModel.find({ userId: user._id }).lean(),
    NotificationModel.find({ userId: user._id }).lean(),
    NotificationSettingsModel.findOne({ userId: user._id }).lean(),
  ]);

  await runAtomic(
    async (session) => {
      const options = session ? { session } : {};
      if (membership) {
        await FamilyMemberModel.updateOne(
          { _id: membership._id },
          { $set: { status: 'removed' } },
          options,
        );
      }
      if (family && shouldDeleteFamily) {
        await FamilyModel.updateOne({ _id: family._id }, { $set: { isDeleted: true } }, options);
        familyWasDeleted = true;
      }
      await UserModel.updateOne(
        { _id: user._id },
        {
          $set: {
            firebaseUid: anonymizedUid,
            email: `${anonymizedUid}@deleted.invalid`,
            displayName: 'Deleted user',
            isActive: false,
          },
          $unset: { phone: 1, profileImage: 1 },
        },
        options,
      );
      await DeviceTokenModel.deleteMany({ userId: user._id }, options);
      await NotificationModel.deleteMany({ userId: user._id }, options);
      await NotificationSettingsModel.deleteOne({ userId: user._id }, options);
      if (membership && family && auditId) {
        await AuditLogModel.create(
          [
            {
              _id: auditId,
              familyId: family._id,
              userId: user._id,
              action: 'member_left',
              entityType: 'FamilyMember',
              entityId: membership._id,
              before: { role: membership.role, status: 'active' },
              after: { status: 'removed', reason: 'account_deleted' },
            },
          ],
          options,
        );
      }
    },
    async () => {
      if (membership) {
        await FamilyMemberModel.updateOne({ _id: membership._id }, { $set: { status: 'active' } });
      }
      if (family && familyWasDeleted) {
        await FamilyModel.updateOne({ _id: family._id }, { $set: { isDeleted: false } });
      }
      await UserModel.updateOne({ _id: user._id }, { $set: originalUser });
      if (auditId) await AuditLogModel.deleteOne({ _id: auditId });
    },
  );

  try {
    await firebaseAdminAuth.deleteUser(firebaseUid);
  } catch (error) {
    if (!isFirebaseUserMissing(error)) {
      await rollbackAccountDeletion({
        userId: user._id,
        membershipId: membership?._id,
        familyId: family?._id,
        familyWasDeleted,
        originalUser,
        auditId,
        deviceTokens,
        notifications,
        notificationSettings,
      });
      throw new AppError('Could not delete the Firebase account. Please try again.', 502);
    }
  }

  return sendSuccess(response, 'Your account has been deleted.', null);
});

function requireUser(user: Express.Request['user']) {
  if (!user) throw new AppError('Please log in to continue.', 401);
  return user;
}

function isFirebaseUserMissing(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === 'auth/user-not-found'
  );
}

async function rollbackAccountDeletion(input: {
  userId: Types.ObjectId | string;
  membershipId?: Types.ObjectId | string;
  familyId?: Types.ObjectId | string;
  familyWasDeleted: boolean;
  originalUser: {
    firebaseUid: string;
    email: string;
    displayName: string;
    phone?: string;
    profileImage?: string;
    language: 'en' | 'hi' | 'gu';
    isActive: boolean;
  };
  auditId: Types.ObjectId | string | null;
  deviceTokens: Array<Record<string, unknown>>;
  notifications: Array<Record<string, unknown>>;
  notificationSettings: Record<string, unknown> | null;
}): Promise<void> {
  try {
    const userId = new Types.ObjectId(input.userId.toString());
    const membershipId = input.membershipId
      ? new Types.ObjectId(input.membershipId.toString())
      : undefined;
    const familyId = input.familyId
      ? new Types.ObjectId(input.familyId.toString())
      : undefined;
    if (input.membershipId) {
      await FamilyMemberModel.updateOne(
        { _id: membershipId },
        { $set: { status: 'active' } },
      );
    }
    if (input.familyId && input.familyWasDeleted) {
      await FamilyModel.updateOne({ _id: familyId }, { $set: { isDeleted: false } });
    }
    await UserModel.updateOne({ _id: userId }, { $set: input.originalUser });
    if (input.auditId) await AuditLogModel.deleteOne({ _id: new Types.ObjectId(input.auditId.toString()) });
    await DeviceTokenModel.deleteMany({ userId });
    await NotificationModel.deleteMany({ userId });
    await NotificationSettingsModel.deleteOne({ userId });
    if (input.deviceTokens.length) await DeviceTokenModel.insertMany(input.deviceTokens);
    if (input.notifications.length) await NotificationModel.insertMany(input.notifications);
    if (input.notificationSettings) {
      await NotificationSettingsModel.insertMany([input.notificationSettings]);
    }
  } catch (error) {
    console.error(JSON.stringify({
      level: 'error',
      event: 'account_deletion_rollback_failed',
      errorName: error instanceof Error ? error.name : 'UnknownError',
    }));
    throw new AppError(
      'Account deletion needs support because cleanup did not complete. Please contact support.',
      500,
    );
  }
}
