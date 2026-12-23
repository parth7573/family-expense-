import { Types } from 'mongoose';
import type { RequestHandler } from 'express';
import { AuditLogModel } from '../models/AuditLog.model';
import { FamilyMemberModel } from '../models/FamilyMember.model';
import { FamilyModel } from '../models/Family.model';
import { UserModel } from '../models/User.model';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/apiResponse';
import { generateInviteCode } from '../utils/inviteCode';
import { runAtomic } from '../utils/mongoTransaction';
import {
  createForUsers,
  notifyWithoutAffectingRequest,
} from '../services/notifications.service';

const INVITE_GENERATION_ATTEMPTS = 5;

export const createFamily: RequestHandler = asyncHandler(async (request, response) => {
  const user = requireUser(request.user);
  if (await FamilyMemberModel.exists({ userId: user._id, status: 'active' })) {
    throw new AppError('You already belong to an active family.', 409);
  }

  const { name, profileImage } = request.body as { name: string; profileImage?: string | null };
  for (let attempt = 0; attempt < INVITE_GENERATION_ATTEMPTS; attempt += 1) {
    const familyId = new Types.ObjectId();
    const memberId = new Types.ObjectId();
    const auditId = new Types.ObjectId();
    const inviteCode = generateInviteCode();

    try {
      await runAtomic(
        async (session) => {
          const options = session ? { session } : {};
          await FamilyModel.create(
            [
              {
                _id: familyId,
                name,
                profileImage: profileImage ?? undefined,
                inviteCode,
                createdBy: user._id,
                currency: 'INR',
                isDeleted: false,
              },
            ],
            options,
          );
          await FamilyMemberModel.create(
            [
              {
                _id: memberId,
                userId: user._id,
                familyId,
                role: 'admin',
                status: 'active',
                joinedAt: new Date(),
              },
            ],
            options,
          );
          await AuditLogModel.create(
            [
              {
                _id: auditId,
                familyId,
                userId: user._id,
                action: 'family_created',
                entityType: 'Family',
                entityId: familyId,
                after: { name, createdBy: user._id },
              },
            ],
            options,
          );
        },
        async () => {
          await AuditLogModel.deleteOne({ _id: auditId });
          await FamilyMemberModel.deleteOne({ _id: memberId });
          await FamilyModel.deleteOne({ _id: familyId });
        },
      );

      return sendSuccess(
        response,
        'Family created.',
        {
          family: {
            id: String(familyId),
            name,
            profileImage: profileImage ?? null,
            currency: 'INR',
          },
          role: 'admin',
          inviteCode,
        },
        201,
      );
    } catch (error) {
      if (isInviteCodeConflict(error) && attempt < INVITE_GENERATION_ATTEMPTS - 1) continue;
      if (isInviteCodeConflict(error)) {
        throw new AppError('Could not generate an invite code. Please try again.', 503);
      }
      if (isDuplicateKeyError(error)) {
        throw new AppError('You already belong to an active family.', 409);
      }
      throw error;
    }
  }

  throw new AppError('Could not generate an invite code. Please try again.', 503);
});

export const joinFamily: RequestHandler = asyncHandler(async (request, response) => {
  const user = requireUser(request.user);
  if (await FamilyMemberModel.exists({ userId: user._id, status: 'active' })) {
    throw new AppError('You already belong to an active family.', 409);
  }

  const { inviteCode } = request.body as { inviteCode: string };
  const family = await FamilyModel.findOne({ inviteCode, isDeleted: false });
  if (!family) throw new AppError('That family code was not found. Check it and try again.', 404);

  const previousMembership = await FamilyMemberModel.findOne({
    userId: user._id,
    familyId: family._id,
  });
  if (previousMembership?.status === 'active') {
    throw new AppError('You already belong to this family.', 409);
  }

  const memberId = previousMembership?._id ?? new Types.ObjectId();
  const auditId = new Types.ObjectId();
  const joinedAt = new Date();
  await runAtomic(
    async (session) => {
      const options = session ? { session } : {};
      if (previousMembership) {
        await FamilyMemberModel.updateOne(
          { _id: memberId },
          { $set: { role: 'member', status: 'active', joinedAt } },
          options,
        );
      } else {
        await FamilyMemberModel.create(
          [
            {
              _id: memberId,
              userId: user._id,
              familyId: family._id,
              role: 'member',
              status: 'active',
              joinedAt,
            },
          ],
          options,
        );
      }
      await AuditLogModel.create(
        [
          {
            _id: auditId,
            familyId: family._id,
            userId: user._id,
            action: 'member_joined',
            entityType: 'member',
            entityId: memberId,
            after: { role: 'member', status: 'active' },
          },
        ],
        options,
      );
    },
    async () => {
      await AuditLogModel.deleteOne({ _id: auditId });
      if (previousMembership) {
        await FamilyMemberModel.updateOne(
          { _id: memberId },
          {
            $set: {
              role: previousMembership.role,
              status: previousMembership.status,
              joinedAt: previousMembership.joinedAt,
            },
          },
        );
      } else {
        await FamilyMemberModel.deleteOne({ _id: memberId });
      }
    },
  );

  await notifyWithoutAffectingRequest('member joined', () =>
    createForUsers({
      familyId: family._id,
      actorId: user._id,
      type: 'member_joined',
      category: 'members',
      dedupeKey: `member-joined:${memberId}:${joinedAt.getTime()}`,
      params: { member: user.displayName },
      entityType: 'FamilyMember',
      entityId: memberId,
    }),
  );

  return sendSuccess(response, 'You joined the family.', {
    family: {
      id: String(family._id),
      name: family.name,
      profileImage: family.profileImage ?? null,
      currency: family.currency,
    },
    role: 'member',
  });
});

export const getMyFamily: RequestHandler = asyncHandler(async (request, response) => {
  const family = await FamilyModel.findOne({ _id: requireFamilyId(request), isDeleted: false });
  if (!family) throw new AppError('This family is no longer available.', 404);

  const memberships = await FamilyMemberModel.find({ familyId: family._id, status: 'active' });
  const users = await UserModel.find({
    _id: { $in: memberships.map((membership) => membership.userId) },
    isActive: true,
  });
  const usersById = new Map(users.map((member) => [String(member._id), member]));
  const members = memberships.flatMap((membership) => {
    const member = usersById.get(String(membership.userId));
    if (!member) return [];
    return [
      {
        memberId: String(membership._id),
        userId: String(member._id),
        name: member.displayName,
        profileImage: member.profileImage ?? null,
        role: membership.role,
        joinedAt: membership.joinedAt,
      },
    ];
  });

  return sendSuccess(response, 'Family loaded.', {
    family: {
      id: String(family._id),
      name: family.name,
      profileImage: family.profileImage ?? null,
      currency: family.currency,
      ...(request.familyRole === 'admin' ? { inviteCode: family.inviteCode } : {}),
    },
    role: request.familyRole,
    members,
  });
});

export const updateMyFamily: RequestHandler = asyncHandler(async (request, response) => {
  const family = await FamilyModel.findOne({ _id: requireFamilyId(request), isDeleted: false });
  if (!family) throw new AppError('This family is no longer available.', 404);
  const body = request.body as { name?: string; profileImage?: string | null };

  if (body.name !== undefined) family.name = body.name;
  if (body.profileImage !== undefined) family.profileImage = body.profileImage ?? undefined;
  await family.save();

  return sendSuccess(response, 'Family updated.', {
    id: String(family._id),
    name: family.name,
    profileImage: family.profileImage ?? null,
    currency: family.currency,
  });
});

export const regenerateInvite: RequestHandler = asyncHandler(async (request, response) => {
  const family = await FamilyModel.findOne({ _id: requireFamilyId(request), isDeleted: false });
  if (!family) throw new AppError('This family is no longer available.', 404);
  const oldInviteCode = family.inviteCode;

  for (let attempt = 0; attempt < INVITE_GENERATION_ATTEMPTS; attempt += 1) {
    const inviteCode = generateInviteCode();
    family.inviteCode = inviteCode;
    try {
      await family.save();
      return sendSuccess(response, 'Family code updated.', { inviteCode });
    } catch (error) {
      if (!isDuplicateKeyError(error) || attempt === INVITE_GENERATION_ATTEMPTS - 1) {
        family.inviteCode = oldInviteCode;
        throw error;
      }
    }
  }

  throw new AppError('Could not generate an invite code. Please try again.', 503);
});

export const updateMemberRole: RequestHandler = asyncHandler(async (request, response) => {
  const familyId = requireFamilyId(request);
  const memberId = (request.params as { memberId: string }).memberId;
  const { role } = request.body as { role: 'admin' | 'member' };
  const member = await FamilyMemberModel.findOne({
    _id: memberId,
    familyId,
    status: 'active',
  });
  if (!member) throw new AppError('Family member not found.', 404);
  if (member.role === role) {
    return sendSuccess(response, 'Member role is unchanged.', { memberId, role });
  }

  if (member.role === 'admin' && role === 'member') {
    const admins = await FamilyMemberModel.countDocuments({
      familyId,
      status: 'active',
      role: 'admin',
    });
    if (admins <= 1) {
      throw new AppError('A family must have at least one admin.', 409);
    }
  }

  const oldRole = member.role;
  const auditId = new Types.ObjectId();
  await runAtomic(
    async (session) => {
      const options = session ? { session } : {};
      await FamilyMemberModel.updateOne({ _id: member._id }, { $set: { role } }, options);
      await AuditLogModel.create(
        [
          {
            _id: auditId,
            familyId,
            userId: requireUser(request.user)._id,
            action: 'member_role_changed',
            entityType: 'FamilyMember',
            entityId: member._id,
            before: { role: oldRole },
            after: { role },
          },
        ],
        options,
      );
    },
    async () => {
      await FamilyMemberModel.updateOne({ _id: member._id }, { $set: { role: oldRole } });
      await AuditLogModel.deleteOne({ _id: auditId });
    },
  );

  return sendSuccess(response, 'Member role updated.', { memberId, role });
});

export const removeFamilyMember: RequestHandler = asyncHandler(async (request, response) => {
  const familyId = requireFamilyId(request);
  const memberId = (request.params as { memberId: string }).memberId;
  const member = await FamilyMemberModel.findOne({
    _id: memberId,
    familyId,
    status: 'active',
  });
  if (!member) throw new AppError('Family member not found.', 404);

  const admins = await FamilyMemberModel.countDocuments({
    familyId,
    status: 'active',
    role: 'admin',
  });
  if (member.role === 'admin' && admins <= 1) {
    throw new AppError('Promote another family member before removing the last admin.', 409);
  }

  const auditId = new Types.ObjectId();
  await runAtomic(
    async (session) => {
      const options = session ? { session } : {};
      await FamilyMemberModel.updateOne(
        { _id: member._id },
        { $set: { status: 'removed' } },
        options,
      );
      await AuditLogModel.create(
        [
          {
            _id: auditId,
            familyId,
            userId: requireUser(request.user)._id,
            action: 'member_removed',
            entityType: 'FamilyMember',
            entityId: member._id,
            before: { role: member.role, status: 'active' },
            after: { status: 'removed' },
          },
        ],
        options,
      );
    },
    async () => {
      await FamilyMemberModel.updateOne({ _id: member._id }, { $set: { status: 'active' } });
      await AuditLogModel.deleteOne({ _id: auditId });
    },
  );

  return sendSuccess(response, 'Family member removed.', { memberId });
});

export const leaveFamily: RequestHandler = asyncHandler(async (request, response) => {
  const user = requireUser(request.user);
  const familyId = requireFamilyId(request);
  const membership = await FamilyMemberModel.findOne({
    userId: user._id,
    familyId,
    status: 'active',
  });
  if (!membership) throw new AppError('You are no longer a member of this family.', 404);

  const activeMembers = await FamilyMemberModel.countDocuments({ familyId, status: 'active' });
  const activeAdmins = await FamilyMemberModel.countDocuments({
    familyId,
    status: 'active',
    role: 'admin',
  });
  if (membership.role === 'admin' && activeAdmins <= 1 && activeMembers > 1) {
    throw new AppError('Transfer admin access to another family member before leaving.', 409);
  }

  const auditId = new Types.ObjectId();
  const shouldDeleteFamily = activeMembers === 1;
  await runAtomic(
    async (session) => {
      const options = session ? { session } : {};
      await FamilyMemberModel.updateOne(
        { _id: membership._id },
        { $set: { status: 'removed' } },
        options,
      );
      if (shouldDeleteFamily) {
        await FamilyModel.updateOne({ _id: familyId }, { $set: { isDeleted: true } }, options);
      }
      await AuditLogModel.create(
        [
          {
            _id: auditId,
            familyId,
            userId: user._id,
            action: 'member_left',
            entityType: 'FamilyMember',
            entityId: membership._id,
            before: { role: membership.role, status: 'active' },
            after: { status: 'removed' },
          },
        ],
        options,
      );
    },
    async () => {
      await FamilyMemberModel.updateOne({ _id: membership._id }, { $set: { status: 'active' } });
      if (shouldDeleteFamily) {
        await FamilyModel.updateOne({ _id: familyId }, { $set: { isDeleted: false } });
      }
      await AuditLogModel.deleteOne({ _id: auditId });
    },
  );

  return sendSuccess(response, 'You left the family.', { familyDeleted: shouldDeleteFamily });
});

function requireUser(user: Express.Request['user']) {
  if (!user) throw new AppError('Please log in to continue.', 401);
  return user;
}

function requireFamilyId(request: Express.Request): Types.ObjectId {
  if (!request.familyId) throw new AppError('Join a family to continue.', 403);
  return request.familyId;
}

function isDuplicateKeyError(error: unknown): error is { code: number } {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 11000;
}

function isInviteCodeConflict(error: unknown): boolean {
  if (!isDuplicateKeyError(error)) return false;
  const candidate = error as { keyPattern?: Record<string, number>; message?: string };
  return Boolean(candidate.keyPattern?.inviteCode || candidate.message?.includes('inviteCode'));
}
