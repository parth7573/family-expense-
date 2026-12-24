import { Types } from 'mongoose';
import { FamilyMemberModel } from '../models/FamilyMember.model';
import { BudgetModel } from '../models/Budget.model';
import { UserModel } from '../models/User.model';
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  NotificationSettingsModel,
  type NotificationPreferences,
} from '../models/NotificationSettings.model';
import { NotificationModel } from '../models/Notification.model';
import { DeviceTokenModel } from '../models/DeviceToken.model';
import { firebaseAdminMessaging } from '../config/firebase';
import { env } from '../config/env';
import { getMonthlyAnalytics } from './financialAnalytics.service';
import { getIstDateParts } from '../utils/istDateRange';

export type NotificationCategory = keyof NotificationPreferences;
export type NotificationType =
  | 'expense_added'
  | 'member_joined'
  | 'budget_warning'
  | 'budget_exceeded'
  | 'member_budget_warning'
  | 'member_budget_exceeded'
  | 'budget_updated'
  | 'document_expiring'
  | 'document_expired'
  | 'report_ready';

export interface NotificationEvent {
  familyId: Types.ObjectId;
  type: NotificationType;
  category: NotificationCategory;
  dedupeKey: string;
  actorId?: Types.ObjectId | string;
  recipientIds?: Array<Types.ObjectId | string>;
  params?: Record<string, string | number>;
  entityType?: string;
  entityId?: Types.ObjectId | string;
}

const translationKeyTypes: Record<NotificationType, string> = {
  expense_added: 'expense_added',
  member_joined: 'member_joined',
  budget_warning: 'budget_warning',
  budget_exceeded: 'budget_exceeded',
  member_budget_warning: 'member_budget_warning',
  member_budget_exceeded: 'member_budget_exceeded',
  budget_updated: 'budget_updated',
  document_expiring: 'document_expiring',
  document_expired: 'document_expired',
  report_ready: 'report_ready',
};

export async function createForUsers(event: NotificationEvent): Promise<void> {
  const memberFilter: Record<string, unknown> = {
    familyId: event.familyId,
    status: 'active',
  };
  if (event.recipientIds) {
    memberFilter.userId = { $in: event.recipientIds.map((id) => new Types.ObjectId(id)) };
  }
  const memberships = await FamilyMemberModel.find(memberFilter).select('userId').lean();
  const actorId = event.actorId ? String(event.actorId) : null;
  const userIds = [...new Set(memberships
    .map((membership) => String(membership.userId))
    .filter((userId) => userId !== actorId))];
  if (!userIds.length) return;

  const existingSettings = await NotificationSettingsModel.find({
    userId: { $in: userIds },
  }).lean();
  const settingsByUser = new Map(existingSettings.map((setting) => [
    String(setting.userId),
    setting.preferences as NotificationPreferences | undefined,
  ]));
  const typeKey = translationKeyTypes[event.type];
  const documents = userIds
    .filter((userId) => {
      const preferences = settingsByUser.get(userId) ?? DEFAULT_NOTIFICATION_PREFERENCES;
      return preferences[event.category] !== false;
    })
    .map((userId) => ({
      userId: new Types.ObjectId(userId),
      familyId: event.familyId,
      type: event.type,
      titleKey: `notifications.items.${typeKey}.title`,
      bodyKey: `notifications.items.${typeKey}.body`,
      params: event.params ?? {},
      entityType: event.entityType ?? null,
      entityId: event.entityId ? new Types.ObjectId(event.entityId) : null,
      dedupeKey: event.dedupeKey,
    }));
  if (!documents.length) return;

  let insertedUserIds: string[];
  try {
    const inserted = await NotificationModel.insertMany(documents, { ordered: false });
    insertedUserIds = inserted.map(({ userId }) => userId.toString());
  } catch (error) {
    if (!isOnlyDuplicateKeyError(error)) throw error;
    insertedUserIds = getInsertedUserIds(error);
  }
  if (insertedUserIds.length) {
    await sendPush(insertedUserIds, {
      type: event.type,
      titleKey: `notifications.items.${typeKey}.title`,
      bodyKey: `notifications.items.${typeKey}.body`,
      params: event.params ?? {},
      entityType: event.entityType ?? '',
      entityId: event.entityId ? String(event.entityId) : '',
    });
  }
}

export async function notifyWithoutAffectingRequest(
  label: string,
  operation: () => Promise<void>,
): Promise<void> {
  try {
    await operation();
  } catch (error) {
    console.error(JSON.stringify({
      level: 'error',
      event: 'notification_delivery_failed',
      notification: label,
      errorName: error instanceof Error ? error.name : 'UnknownError',
    }));
  }
}

export async function sendPush(
  userIds: string[],
  payload: Record<string, unknown>,
): Promise<void> {
  if (!env.PUSH_ENABLED || userIds.length === 0) return;

  const registrations = await DeviceTokenModel.find({
    userId: { $in: userIds.map((id) => new Types.ObjectId(id)) },
  }).select('token').lean();
  for (let offset = 0; offset < registrations.length; offset += 500) {
    const tokens = registrations.slice(offset, offset + 500).map(({ token }) => token);
    if (!tokens.length) continue;

    const result = await firebaseAdminMessaging.sendEachForMulticast({
      tokens,
      notification: {
        title: 'GharKhata',
        body: 'You have a new family update.',
      },
      data: Object.fromEntries(
        Object.entries(payload).map(([key, value]) => [
          key,
          typeof value === 'string' ? value : JSON.stringify(value),
        ]),
      ),
    });
    const invalidTokens = result.responses.flatMap((response, index) =>
      response.error?.code === 'messaging/registration-token-not-registered' ||
      response.error?.code === 'messaging/invalid-registration-token'
        ? [tokens[index]]
        : [],
    );
    if (invalidTokens.length) {
      await DeviceTokenModel.deleteMany({ token: { $in: invalidTokens } });
    }
  }
}

export async function notifyBudgetThresholds(
  familyId: Types.ObjectId,
  actorId: Types.ObjectId | string,
  date: Date,
): Promise<void> {
  const { month, year } = getIstDateParts(date);
  const [budget, analytics, memberships] = await Promise.all([
    BudgetModel.findOne({ familyId, month, year }).lean(),
    getMonthlyAnalytics(familyId, year, month),
    FamilyMemberModel.find({ familyId, status: 'active' }).select('userId role').lean(),
  ]);
  if (!budget) return;
  const periodKey = `${year}-${month.toString().padStart(2, '0')}`;
  const allMemberIds = memberships.map(({ userId }) => userId);
  const adminIds = memberships
    .filter(({ role }) => role === 'admin')
    .map(({ userId }) => userId);

  for (const [threshold, type] of [
    [80, 'budget_warning'],
    [100, 'budget_exceeded'],
  ] as const) {
    if (!crossedBudgetThreshold(analytics.totalPaise, budget.totalBudgetPaise, threshold)) continue;
    await createForUsers({
      familyId,
      actorId,
      type,
      category: 'budget',
      recipientIds: allMemberIds,
      dedupeKey: `budget:${budget._id}:total:${periodKey}:${threshold}`,
      params: { amountPaise: analytics.totalPaise, month, year, threshold },
      entityType: 'budget',
      entityId: budget._id,
    });
  }

  const totalsByMember = new Map(analytics.byMember.map((member) => [member.userId, member]));
  const userIds = (budget.memberLimits ?? [])
    .filter((limit: { limitPaise: number }) => limit.limitPaise > 0)
    .map((limit: { userId: Types.ObjectId }) => limit.userId);
  const users = await UserModel.find({ _id: { $in: userIds }, isActive: true })
    .select('_id displayName')
    .lean<{ _id: Types.ObjectId; displayName: string }[]>();
  const namesById = new Map(users.map((user) => [String(user._id), user.displayName]));

  for (const limit of budget.memberLimits ?? []) {
    if (limit.limitPaise <= 0) continue;
    const userId = String(limit.userId);
    if (!memberships.some((membership) => String(membership.userId) === userId)) continue;
    const member = totalsByMember.get(userId);
    const spentPaise = member?.totalPaise ?? 0;
    const name = namesById.get(userId) ?? member?.name ?? '';
    for (const [threshold, type] of [
      [80, 'member_budget_warning'],
      [100, 'member_budget_exceeded'],
    ] as const) {
      if (!crossedBudgetThreshold(spentPaise, limit.limitPaise, threshold)) continue;
      await createForUsers({
        familyId,
        actorId,
        type,
        category: 'budget',
        recipientIds: [userId, ...adminIds],
        dedupeKey: `budget:${budget._id}:member:${userId}:${periodKey}:${threshold}`,
        params: { amountPaise: spentPaise, month, year, threshold, member: name },
        entityType: 'budget',
        entityId: budget._id,
      });
    }
  }
}

function crossedBudgetThreshold(spentPaise: number, limitPaise: number, threshold: 80 | 100): boolean {
  if (limitPaise <= 0) return false;
  const percentage = (spentPaise / limitPaise) * 100;
  return threshold === 80 ? percentage >= 80 : percentage > 100;
}

function isOnlyDuplicateKeyError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null || !('writeErrors' in error)) return false;
  const writeErrors = (error as { writeErrors?: Array<{ code?: number }> }).writeErrors;
  return Boolean(writeErrors?.length && writeErrors.every(({ code }) => code === 11000));
}

function getInsertedUserIds(error: unknown): string[] {
  if (typeof error !== 'object' || error === null || !('insertedDocs' in error)) return [];
  const inserted = (error as { insertedDocs?: Array<{ userId: Types.ObjectId }> }).insertedDocs;
  return inserted?.map(({ userId }) => userId.toString()) ?? [];
}
