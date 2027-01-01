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

const pushTranslations: Record<'en' | 'hi' | 'gu', Record<string, { title: string; body: string }>> = {
  en: {
    expense_added: { title: 'New family expense', body: '{{actor}} added {{amountPaise}} for {{title}}.' },
    member_joined: { title: 'A member joined', body: '{{member}} joined your family.' },
    budget_warning: { title: 'Family budget almost used', body: 'Your family has used 80% of its monthly budget.' },
    budget_exceeded: { title: 'Family budget exceeded', body: 'Your family has exceeded its monthly budget.' },
    member_budget_warning: { title: 'Member limit almost used', body: '{{member}} has used 80% of their monthly limit.' },
    member_budget_exceeded: { title: 'Member limit exceeded', body: '{{member}} has exceeded their monthly limit.' },
    budget_updated: { title: 'Family budget updated', body: 'The monthly family budget has been changed.' },
    document_expiring: { title: 'Document expiring soon', body: '{{title}} expires in {{days}} days.' },
    document_expired: { title: 'Document expired', body: '{{title}} has expired.' },
    report_ready: { title: 'Monthly report is ready', body: 'Your report for {{month}} {{year}} is ready to view.' },
  },
  hi: {
    expense_added: { title: 'परिवार का नया खर्च', body: '{{actor}} ने {{title}} के लिए {{amountPaise}} जोड़े।' },
    member_joined: { title: 'एक सदस्य जुड़ा', body: '{{member}} आपके परिवार में जुड़ा।' },
    budget_warning: { title: 'परिवार का बजट लगभग खत्म', body: 'आपके परिवार ने मासिक बजट का 80% उपयोग कर लिया है।' },
    budget_exceeded: { title: 'परिवार का बजट पार हो गया', body: 'आपके परिवार ने मासिक बजट पार कर लिया है।' },
    member_budget_warning: { title: 'सदस्य सीमा लगभग खत्म', body: '{{member}} ने मासिक सीमा का 80% उपयोग कर लिया है।' },
    member_budget_exceeded: { title: 'सदस्य सीमा पार हो गई', body: '{{member}} ने मासिक सीमा पार कर ली है।' },
    budget_updated: { title: 'परिवार का बजट अपडेट हुआ', body: 'मासिक परिवार बजट बदल दिया गया है।' },
    document_expiring: { title: 'दस्तावेज़ जल्द समाप्त होगा', body: '{{title}} {{days}} दिनों में समाप्त होगा।' },
    document_expired: { title: 'दस्तावेज़ समाप्त हो गया', body: '{{title}} समाप्त हो गया है।' },
    report_ready: { title: 'मासिक रिपोर्ट तैयार है', body: '{{month}} {{year}} की आपकी रिपोर्ट देखने के लिए तैयार है।' },
  },
  gu: {
    expense_added: { title: 'પરિવારનો નવો ખર્ચ', body: '{{actor}}એ {{title}} માટે {{amountPaise}} ઉમેર્યા.' },
    member_joined: { title: 'સદಸ್ಯ જોડાયા', body: '{{member}} તમારા પરિવારમાં જોડાયા.' },
    budget_warning: { title: 'પરિવારનો બજેટ લગભગ પૂરો', body: 'તમારા પરિવારોએ માસિક બજેટના 80% વાપરી લીધા છે.' },
    budget_exceeded: { title: 'પરિવારનો બજેટ ઓળંગ્યો', body: 'તમારા પરિવારોએ માસિક બજેટ ઓળંગી દીધો છે.' },
    member_budget_warning: { title: 'સદસ્ય મર્યાદા લગભગ પૂરી', body: '{{member}}એ માસિક મર્યાદાના 80% વાપરી લીધા છે.' },
    member_budget_exceeded: { title: 'સદસ્ય મર્યાદા ઓળંગી', body: '{{member}}એ માસિક મર્યાદા ઓળંગી દીધી છે.' },
    budget_updated: { title: 'પરિવારનો બજેટ અપડેટ થયો', body: 'માસિક પરિવાર બજેટ બદલાયું છે.' },
    document_expiring: { title: 'દસ્તાવેજ ટૂંક સમયમાં સમાપ્ત થશે', body: '{{title}} {{days}} દિવસમાં સમાપ્ત થશે.' },
    document_expired: { title: 'દસ્તાવેજ સમાપ્ત થયો', body: '{{title}} સમાપ્ત થયો છે.' },
    report_ready: { title: 'માસિક અહેવાલ તૈયાર છે', body: '{{month}} {{year}}નો તમારો અહેવાલ જોવા માટે તૈયાર છે.' },
  },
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
  }).select('userId token').lean();
  const users = await UserModel.find({
    _id: { $in: userIds.map((id) => new Types.ObjectId(id)) },
  }).select('_id language').lean();
  const languageByUser = new Map(users.map((user) => [String(user._id), user.language]));
  const registrationsByLanguage = new Map<string, Array<{ token: string }>>();
  for (const registration of registrations) {
    const language = languageByUser.get(String(registration.userId)) ?? 'en';
    const group = registrationsByLanguage.get(language) ?? [];
    group.push({ token: registration.token });
    registrationsByLanguage.set(language, group);
  }

  for (const [language, languageRegistrations] of registrationsByLanguage) {
    const text = resolvePushText(payload, language);
    for (let offset = 0; offset < languageRegistrations.length; offset += 500) {
      const tokens = languageRegistrations.slice(offset, offset + 500).map(({ token }) => token);
      if (!tokens.length) continue;
      const result = await firebaseAdminMessaging.sendEachForMulticast({
        tokens,
        notification: text,
        android: {
          priority: 'high',
          notification: { channelId: 'default' },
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
      console.info(JSON.stringify({
        level: 'info',
        event: 'push_send_completed',
        successCount: result.successCount,
        failureCount: result.failureCount,
        errorCodes: result.responses
          .map((response) => response.error?.code)
          .filter((code): code is string => Boolean(code)),
      }));
    }
  }

  function resolvePushText(
    payload: Record<string, unknown>,
    language: string,
  ): { title: string; body: string } {
    const type = typeof payload.type === 'string' ? payload.type : '';
    const locale = language === 'hi' || language === 'gu' ? language : 'en';
    const translation = pushTranslations[locale][type] ?? {
      title: 'Spendoc',
      body: 'You have a new family update.',
    };
    const params = payload.params && typeof payload.params === 'object'
      ? payload.params as Record<string, unknown>
      : {};
    const interpolate = (template: string) =>
      template.replace(/\{\{(\w+)\}\}/g, (_match, key: string) =>
        params[key] === undefined ? '' : String(params[key]),
      );
    return { title: interpolate(translation.title), body: interpolate(translation.body) };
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
