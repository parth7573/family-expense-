import { runDocumentExpiryNotifications, runMonthlyReportReadyNotifications } from '../services/notificationScheduler.service';
import { FamilyDocumentModel } from '../models/FamilyDocument.model';
import { FamilyMemberModel } from '../models/FamilyMember.model';
import { createForUsers } from '../services/notifications.service';

jest.mock('../models/FamilyDocument.model', () => ({
  FamilyDocumentModel: { find: jest.fn() },
}));
jest.mock('../models/FamilyMember.model', () => ({
  FamilyMemberModel: { find: jest.fn() },
}));
jest.mock('../services/notifications.service', () => ({
  createForUsers: jest.fn(),
  notifyWithoutAffectingRequest: jest.fn(),
}));

const mockDocumentFind = FamilyDocumentModel.find as jest.Mock;
const mockMemberFind = FamilyMemberModel.find as jest.Mock;
const mockCreateForUsers = createForUsers as jest.Mock;

function selectedResult<T>(value: T) {
  return { select: () => ({ lean: async () => value }) };
}

describe('notification scheduler jobs', () => {
  beforeEach(() => jest.clearAllMocks());

  it('notifies at the 30, 7, and 1 day stages and after expiry with per-stage dedupe keys', async () => {
    const familyId = '100000000000000000000001';
    const expiringDocuments = [
      ['200000000000000000000001', '2026-01-31T12:00:00.000Z'],
      ['200000000000000000000002', '2026-01-08T12:00:00.000Z'],
      ['200000000000000000000003', '2026-01-02T12:00:00.000Z'],
      ['200000000000000000000004', '2025-12-31T12:00:00.000Z'],
      ['200000000000000000000005', '2026-01-10T12:00:00.000Z'],
    ] as const;
    mockDocumentFind.mockReturnValue(selectedResult(
      expiringDocuments.map(([id, date]) => ({
        _id: id,
        familyId,
        title: 'Insurance',
        expiryDate: new Date(date),
      })),
    ));
    mockMemberFind.mockReturnValue(selectedResult([
      { userId: '300000000000000000000001' },
      { userId: '300000000000000000000002' },
    ]));

    await runDocumentExpiryNotifications(new Date('2026-01-01T06:00:00.000Z'));

    expect(mockDocumentFind).toHaveBeenCalledWith(expect.objectContaining({
      reminderEnabled: true,
      isDeleted: false,
    }));
    expect(mockCreateForUsers).toHaveBeenCalledTimes(4);
    const events = mockCreateForUsers.mock.calls.map(([event]) => event);
    expect(events.map(({ type }: { type: string }) => type)).toEqual([
      'document_expiring',
      'document_expiring',
      'document_expiring',
      'document_expired',
    ]);
    expect(events.map(({ dedupeKey }: { dedupeKey: string }) => dedupeKey)).toEqual([
      'document:200000000000000000000001:30',
      'document:200000000000000000000002:7',
      'document:200000000000000000000003:1',
      'document:200000000000000000000004:expired',
    ]);
    expect(events[0]).toMatchObject({
      familyId,
      recipientIds: ['300000000000000000000001', '300000000000000000000002'],
      category: 'documents',
      params: { title: 'Insurance', days: 30 },
      entityType: 'document',
    });
  });

  it('announces the previous month report only on the first IST day of a month', async () => {
    mockMemberFind.mockReturnValue(selectedResult([
      { familyId: '100000000000000000000001', userId: '300000000000000000000001' },
      { familyId: '100000000000000000000001', userId: '300000000000000000000002' },
    ]));
    await runMonthlyReportReadyNotifications(new Date('2026-02-01T04:00:00.000Z'));
    expect(mockCreateForUsers).toHaveBeenCalledWith(expect.objectContaining({
      type: 'report_ready',
      category: 'reports',
      params: { month: 1, year: 2026 },
      recipientIds: ['300000000000000000000001', '300000000000000000000002'],
      entityType: 'report',
    }));

    mockCreateForUsers.mockClear();
    await runMonthlyReportReadyNotifications(new Date('2026-02-02T04:00:00.000Z'));
    expect(mockCreateForUsers).not.toHaveBeenCalled();
  });
});
