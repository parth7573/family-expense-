import request from 'supertest';

jest.mock('../config/env', () => ({ env: { CORS_ORIGINS: [] } }));
jest.mock('../config/firebase', () => ({
  firebaseAdminAuth: {
    verifyIdToken: jest.fn().mockResolvedValue({ uid: 'user-a', email_verified: true }),
  },
}));
jest.mock('../config/cloudinary', () => ({
  uploadCloudinaryAsset: jest.fn().mockResolvedValue({
    publicId: 'private/asset',
    resourceType: 'image',
    format: 'jpg',
    bytes: 1024,
  }),
  getSignedAssetUrl: jest.fn((_asset: unknown, thumbnail?: boolean) =>
    thumbnail ? 'https://signed.test/thumbnail' : 'https://signed.test/full',
  ),
  deleteCloudinaryAsset: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('../models/User.model', () => ({
  UserModel: { findOne: jest.fn(), create: jest.fn() },
}));
jest.mock('../models/FamilyMember.model', () => ({
  FamilyMemberModel: { findOne: jest.fn() },
}));
jest.mock('../models/Family.model', () => ({
  FamilyModel: { findOne: jest.fn(), updateOne: jest.fn() },
}));
jest.mock('../models/FamilyDocument.model', () => ({
  FamilyDocumentModel: {
    countDocuments: jest.fn(),
    findOne: jest.fn(),
    find: jest.fn(),
    create: jest.fn(),
    deleteOne: jest.fn(),
  },
}));
jest.mock('../models/Expense.model', () => ({
  ExpenseModel: { findOne: jest.fn(), findOneAndUpdate: jest.fn() },
}));
jest.mock('../models/AuditLog.model', () => ({
  AuditLogModel: { create: jest.fn(), deleteOne: jest.fn() },
}));

import { app } from '../app';
import { getSignedAssetUrl, uploadCloudinaryAsset } from '../config/cloudinary';
import { AuditLogModel } from '../models/AuditLog.model';
import { ExpenseModel } from '../models/Expense.model';
import { FamilyDocumentModel } from '../models/FamilyDocument.model';
import { FamilyMemberModel } from '../models/FamilyMember.model';
import { FamilyModel } from '../models/Family.model';
import { UserModel } from '../models/User.model';

const familyA = '64b000000000000000000001';
const userA = '64b000000000000000000002';
const userB = '64b000000000000000000003';
const documentId = '64b000000000000000000004';
const expenseId = '64b000000000000000000005';
let familyRole: 'admin' | 'member' = 'member';

const mocked = (value: unknown) => value as jest.Mock;
const auth = <T extends { set: (field: string, value: string) => T }>(call: T): T =>
  call.set('Authorization', 'Bearer test-token');

function queryResult<T>(value: T) {
  const query = Promise.resolve(value) as Promise<T> & { populate: jest.Mock };
  query.populate = jest.fn().mockResolvedValue(value);
  return query;
}

function documentRecord(uploaderId = userB) {
  const record = {
    _id: documentId,
    familyId: familyA,
    uploadedBy: uploaderId,
    title: 'Insurance policy',
    type: 'insurance',
    image: { publicId: 'private/asset', resourceType: 'image', format: 'jpg', bytes: 1024 },
    notes: null,
    expiryDate: null,
    reminderEnabled: false,
    isDeleted: false,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    save: jest.fn().mockResolvedValue(undefined),
    populate: jest.fn().mockResolvedValue(undefined),
  };
  mocked(FamilyDocumentModel.findOne).mockReturnValue(queryResult(record));
  return record;
}

beforeEach(() => {
  jest.clearAllMocks();
  familyRole = 'member';
  mocked(UserModel.findOne).mockResolvedValue({ _id: userA, displayName: 'Member A', isActive: true });
  mocked(FamilyMemberModel.findOne).mockResolvedValue({ familyId: familyA, role: familyRole });
  mocked(FamilyModel.findOne).mockResolvedValue({ _id: familyA });
  mocked(FamilyModel.updateOne).mockResolvedValue({ matchedCount: 1 });
  mocked(FamilyDocumentModel.countDocuments).mockResolvedValue(0);
  mocked(FamilyDocumentModel.findOne).mockReturnValue(queryResult(null));
  mocked(ExpenseModel.findOne).mockReturnValue(queryResult(null));
  mocked(AuditLogModel.create).mockResolvedValue([]);
});

describe('family document routes', () => {
  it('does not expose a document from another family or sign its asset', async () => {
    const response = await auth(request(app).get(`/api/v1/documents/${documentId}`));
    const update = await auth(
      request(app).patch(`/api/v1/documents/${documentId}`).send({ title: 'Unauthorized edit' }),
    );
    const remove = await auth(request(app).delete(`/api/v1/documents/${documentId}`));

    expect(response.status).toBe(404);
    expect(update.status).toBe(404);
    expect(remove.status).toBe(404);
    expect(FamilyDocumentModel.findOne).toHaveBeenCalledWith({
      _id: documentId,
      familyId: familyA,
      isDeleted: false,
    });
    expect(getSignedAssetUrl).not.toHaveBeenCalled();
  });

  it('hides soft-deleted documents from family reads', async () => {
    const response = await auth(request(app).get(`/api/v1/documents/${documentId}`));

    expect(response.status).toBe(404);
    expect(FamilyDocumentModel.findOne).toHaveBeenCalledWith({
      _id: documentId,
      familyId: familyA,
      isDeleted: false,
    });
  });

  it('returns signed URLs only after finding a document in the authenticated family', async () => {
    documentRecord(userA);
    const response = await auth(request(app).get(`/api/v1/documents/${documentId}`));

    expect(response.status).toBe(200);
    expect(response.body.data.document.image.url).toBe('https://signed.test/full');
    expect(response.body.data.document.image.thumbnailUrl).toBe('https://signed.test/thumbnail');
  });

  it("denies a member editing another member's document but permits an admin", async () => {
    const record = documentRecord(userB);
    const denied = await auth(
      request(app).patch(`/api/v1/documents/${documentId}`).send({ title: 'Updated policy' }),
    );
    expect(denied.status).toBe(403);
    expect(record.save).not.toHaveBeenCalled();

    familyRole = 'admin';
    mocked(FamilyMemberModel.findOne).mockResolvedValue({ familyId: familyA, role: familyRole });
    const allowed = await auth(
      request(app).patch(`/api/v1/documents/${documentId}`).send({ title: 'Updated policy' }),
    );
    expect(allowed.status).toBe(200);
    expect(record.save).toHaveBeenCalledTimes(1);
    expect(AuditLogModel.create).toHaveBeenCalled();
  });

  it('rejects unsupported and oversized files before uploading to Cloudinary', async () => {
    const unsupported = await auth(request(app).post('/api/v1/documents'))
      .field('title', 'Unsupported')
      .field('type', 'other')
      .attach('file', Buffer.from('not an image'), { filename: 'bad.txt', contentType: 'text/plain' });
    expect(unsupported.status).toBe(400);

    const oversizedImage = Buffer.alloc(5 * 1024 * 1024 + 1);
    oversizedImage.set([0xff, 0xd8, 0xff]);
    const oversized = await auth(request(app).post('/api/v1/documents'))
      .field('title', 'Large image')
      .field('type', 'other')
      .attach('file', oversizedImage, { filename: 'large.jpg', contentType: 'image/jpeg' });
    expect(oversized.status).toBe(413);
    expect(uploadCloudinaryAsset).not.toHaveBeenCalled();
  });

  it('uploads PDF documents as raw Cloudinary assets and signs them with the stored format', async () => {
    const pdfAsset = {
      publicId: 'private/policy.pdf',
      resourceType: 'raw',
      format: 'pdf',
      bytes: 12,
    };
    const createdDocument = {
      _id: documentId,
      familyId: familyA,
      uploadedBy: { _id: userA, displayName: 'Member A', profileImage: null },
      title: 'Insurance policy',
      type: 'insurance',
      image: pdfAsset,
      notes: null,
      expiryDate: null,
      reminderEnabled: false,
      isDeleted: false,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T00:00:00.000Z'),
      populate: jest.fn().mockResolvedValue(undefined),
    };
    mocked(uploadCloudinaryAsset).mockResolvedValueOnce(pdfAsset);
    mocked(FamilyDocumentModel.create).mockResolvedValueOnce([createdDocument]);

    const response = await auth(request(app).post('/api/v1/documents'))
      .field('title', 'Insurance policy')
      .field('type', 'insurance')
      .attach('file', Buffer.from('%PDF-1.7\n'), {
        filename: 'policy.pdf',
        contentType: 'application/pdf',
      });

    expect(response.status).toBe(201);
    expect(uploadCloudinaryAsset).toHaveBeenCalledWith(
      expect.any(Buffer),
      `families/${familyA}/documents`,
      'raw',
      'pdf',
    );
    expect(getSignedAssetUrl).toHaveBeenNthCalledWith(1, pdfAsset);
    expect(getSignedAssetUrl).toHaveBeenNthCalledWith(2, pdfAsset);
    expect(response.body.data.document.image.format).toBe('pdf');
    expect(response.body.data.document.image.thumbnailUrl).toBe('https://signed.test/full');
  });

  it('uploads JPEG documents with the normalized jpg format and returns signed URLs', async () => {
    const imageAsset = {
      publicId: 'private/photo',
      resourceType: 'image',
      format: 'jpg',
      bytes: 4,
    };
    const createdDocument = {
      _id: documentId,
      familyId: familyA,
      uploadedBy: { _id: userA, displayName: 'Member A', profileImage: null },
      title: 'Family photo',
      type: 'other',
      image: imageAsset,
      notes: null,
      expiryDate: null,
      reminderEnabled: false,
      isDeleted: false,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T00:00:00.000Z'),
      populate: jest.fn().mockResolvedValue(undefined),
    };
    mocked(uploadCloudinaryAsset).mockResolvedValueOnce(imageAsset);
    mocked(FamilyDocumentModel.create).mockResolvedValueOnce([createdDocument]);

    const response = await auth(request(app).post('/api/v1/documents'))
      .field('title', 'Family photo')
      .field('type', 'other')
      .attach('file', Buffer.from([0xff, 0xd8, 0xff, 0x00]), {
        filename: 'photo.jpeg',
        contentType: 'image/jpeg',
      });

    expect(response.status).toBe(201);
    expect(uploadCloudinaryAsset).toHaveBeenCalledWith(
      expect.any(Buffer),
      `families/${familyA}/documents`,
      'image',
      'jpg',
    );
    expect(response.body.data.document.image.format).toBe('jpg');
    expect(response.body.data.document.image.url).toBe('https://signed.test/full');
    expect(response.body.data.document.image.thumbnailUrl).toBe('https://signed.test/thumbnail');
  });

  it('logs safe upload diagnostics and returns the backend error code', async () => {
    const cloudinaryError = Object.assign(
      new Error('Cloudinary request failed: https://api.cloudinary.test/upload?api_key=secret&signature=signed'),
      { code: '4000', http_code: 400 },
    );
    mocked(uploadCloudinaryAsset).mockRejectedValueOnce(cloudinaryError);
    const errorLog = jest.spyOn(console, 'error').mockImplementation(() => undefined);

    try {
      const response = await auth(request(app).post('/api/v1/documents'))
        .field('title', 'Policy')
        .field('type', 'other')
        .attach('file', Buffer.from([0xff, 0xd8, 0xff]), {
          filename: 'policy.jpg',
          contentType: 'image/jpeg',
        });

      expect(response.status).toBe(500);
      expect(response.body.code).toBe('4000');
      expect(response.body.message).toBe('An unexpected error occurred.');
      const serializedLog = JSON.stringify(errorLog.mock.calls);
      expect(serializedLog).toContain('Cloudinary request failed: [redacted-url]');
      expect(serializedLog).not.toContain('secret');
      expect(serializedLog).not.toContain('signed');
    } finally {
      errorLog.mockRestore();
    }
  });

  it('allows PDFs up to 10 MB and rejects larger PDF files before Cloudinary upload', async () => {
    const oversizedPdf = Buffer.alloc(10 * 1024 * 1024 + 1);
    oversizedPdf.write('%PDF-1.7');
    const response = await auth(request(app).post('/api/v1/documents'))
      .field('title', 'Large PDF')
      .field('type', 'other')
      .attach('file', oversizedPdf, {
        filename: 'large.pdf',
        contentType: 'application/pdf',
      });

    expect(response.status).toBe(413);
    expect(uploadCloudinaryAsset).not.toHaveBeenCalled();
  });

  it('enforces the 200-document family limit without uploading another asset', async () => {
    mocked(FamilyDocumentModel.countDocuments).mockResolvedValue(200);
    mocked(FamilyModel.updateOne)
      .mockResolvedValueOnce({ matchedCount: 1 })
      .mockResolvedValueOnce({ matchedCount: 0 });

    const image = Buffer.from([0xff, 0xd8, 0xff, 0x00]);
    const response = await auth(request(app).post('/api/v1/documents'))
      .field('title', 'At capacity')
      .field('type', 'other')
      .attach('file', image, { filename: 'valid.jpg', contentType: 'image/jpeg' });

    expect(response.status).toBe(409);
    expect(uploadCloudinaryAsset).not.toHaveBeenCalled();
  });
});

describe('expense receipt routes', () => {
  it('returns a short-lived signed receipt URL for an expense in the active family', async () => {
    const expense = {
      _id: expenseId,
      familyId: familyA,
      createdBy: userA,
      paidBy: userA,
      title: 'Water bill',
      amountPaise: 12000,
      categoryId: '64b000000000000000000006',
      paymentMethod: 'cash',
      expenseDate: new Date('2026-01-01T00:00:00.000Z'),
      receipt: {
        publicId: 'private/receipt',
        resourceType: 'image',
        format: 'jpg',
        bytes: 1024,
      },
      isDeleted: false,
      populate: jest.fn().mockResolvedValue(undefined),
    };
    mocked(ExpenseModel.findOne).mockReturnValue(queryResult(expense));

    const response = await auth(request(app).get(`/api/v1/expenses/${expenseId}`));

    expect(response.status).toBe(200);
    expect(response.body.data.expense.receipt.url).toBe('https://signed.test/full');
    expect(response.body.data.expense.receipt.thumbnailUrl).toBe('https://signed.test/thumbnail');
    expect(ExpenseModel.findOne).toHaveBeenCalledWith({
      _id: expenseId,
      familyId: familyA,
      isDeleted: false,
    });
  });

  it('does not upload or sign a receipt for an expense outside the active family', async () => {
    const upload = await auth(request(app).post(`/api/v1/expenses/${expenseId}/receipt`))
      .attach('file', Buffer.from([0xff, 0xd8, 0xff]), {
        filename: 'receipt.jpg',
        contentType: 'image/jpeg',
      });
    expect(upload.status).toBe(404);
    expect(uploadCloudinaryAsset).not.toHaveBeenCalled();

    const read = await auth(request(app).get(`/api/v1/expenses/${expenseId}`));
    const remove = await auth(request(app).delete(`/api/v1/expenses/${expenseId}/receipt`));
    expect(read.status).toBe(404);
    expect(remove.status).toBe(404);
    expect(getSignedAssetUrl).not.toHaveBeenCalled();
    expect(ExpenseModel.findOne).toHaveBeenCalledWith({
      _id: expenseId,
      familyId: familyA,
      isDeleted: false,
    });
  });
});
