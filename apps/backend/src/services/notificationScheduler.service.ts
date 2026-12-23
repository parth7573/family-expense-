import { FamilyDocumentModel } from '../models/FamilyDocument.model';
import { FamilyMemberModel } from '../models/FamilyMember.model';
import { createForUsers, notifyWithoutAffectingRequest } from './notifications.service';
import { getIstDateParts, getIstDayRange } from '../utils/istDateRange';

const DAY_MS = 24 * 60 * 60 * 1000;
const EXPIRY_REMINDER_DAYS = 30;
const EXPIRY_STAGES = new Set([30, 7, 1]);

export async function runDocumentExpiryNotifications(now = new Date()): Promise<void> {
  const { start } = getIstDayRange(now);
  const until = new Date(start.getTime() + EXPIRY_REMINDER_DAYS * DAY_MS);
  const documents = await FamilyDocumentModel.find({
    isDeleted: false,
    reminderEnabled: true,
    expiryDate: { $lte: until },
  }).select('_id familyId title expiryDate').lean();

  for (const document of documents) {
    const expiryDate = document.expiryDate as Date;
    const daysRemaining = getIstDayNumber(expiryDate) - getIstDayNumber(start);
    const expired = daysRemaining < 0;
    if (!expired && !EXPIRY_STAGES.has(daysRemaining)) continue;
    const stage = expired ? 'expired' : String(daysRemaining);
    const memberships = await FamilyMemberModel.find({
      familyId: document.familyId,
      status: 'active',
    }).select('userId').lean();
    await createForUsers({
      familyId: document.familyId,
      recipientIds: memberships.map(({ userId }) => userId),
      type: expired ? 'document_expired' : 'document_expiring',
      category: 'documents',
      dedupeKey: `document:${document._id}:${stage}`,
      params: { title: document.title, days: Math.max(0, daysRemaining) },
      entityType: 'document',
      entityId: document._id,
    });
  }
}

export async function runMonthlyReportReadyNotifications(now = new Date()): Promise<void> {
  const current = getIstDateParts(now);
  if (current.day !== 1) return;
  const reportMonth = current.month === 1 ? 12 : current.month - 1;
  const reportYear = current.month === 1 ? current.year - 1 : current.year;
  const memberships = await FamilyMemberModel.find({ status: 'active' })
    .select('familyId userId')
    .lean();
  const byFamily = new Map<string, { familyId: typeof memberships[number]['familyId']; userIds: string[] }>();
  for (const membership of memberships) {
    const familyKey = String(membership.familyId);
    const family = byFamily.get(familyKey) ?? {
      familyId: membership.familyId,
      userIds: [],
    };
    family.userIds.push(String(membership.userId));
    byFamily.set(familyKey, family);
  }
  for (const family of byFamily.values()) {
    await createForUsers({
      familyId: family.familyId,
      recipientIds: family.userIds,
      type: 'report_ready',
      category: 'reports',
      dedupeKey: `report-ready:${family.familyId}:${reportYear}-${String(reportMonth).padStart(2, '0')}`,
      params: { month: reportMonth, year: reportYear },
      entityType: 'report',
    });
  }
}

export function startNotificationScheduler(): () => void {
  let timer: NodeJS.Timeout | undefined;
  let stopped = false;
  const schedule = (): void => {
    if (stopped) return;
    timer = setTimeout(async () => {
      const now = new Date();
      await notifyWithoutAffectingRequest('document expiry', () => runDocumentExpiryNotifications(now));
      await notifyWithoutAffectingRequest('monthly report ready', () => runMonthlyReportReadyNotifications(now));
      schedule();
    }, getDelayUntilNextNineAmIst(new Date()));
  };
  schedule();
  return () => {
    stopped = true;
    if (timer) clearTimeout(timer);
  };
}

export function getDelayUntilNextNineAmIst(now: Date): number {
  const parts = getIstDateParts(now);
  let target = getIstDayRange(`${parts.year}-${String(parts.month).padStart(2, '0')}-${String(parts.day).padStart(2, '0')}`).start;
  target = new Date(target.getTime() + 9 * 60 * 60 * 1000);
  if (target.getTime() <= now.getTime()) target = new Date(target.getTime() + DAY_MS);
  return target.getTime() - now.getTime();
}

function getIstDayNumber(date: Date): number {
  const { year, month, day } = getIstDateParts(date);
  return Math.floor(Date.UTC(year, month - 1, day) / DAY_MS);
}
