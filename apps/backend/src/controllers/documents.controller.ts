import type { Request, RequestHandler } from 'express';
import { Types } from 'mongoose';
import type { FamilyDocumentType } from '@family-expense-manager/shared';
import { FamilyDocumentModel } from '../models/FamilyDocument.model';
import { FamilyModel } from '../models/Family.model';
import { AuditLogModel } from '../models/AuditLog.model';
import {
  deleteCloudinaryAsset,
  getSignedAssetUrl,
  uploadCloudinaryAsset,
  type StoredCloudinaryAsset,
} from '../config/cloudinary';
import { validateDocumentUpload } from '../middlewares/upload.middleware';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/apiResponse';
import { documentIdParamsSchema, listDocumentsQuerySchema } from '../validators/document.validators';

const POPULATE_UPLOADER = { path: 'uploadedBy', select: 'displayName profileImage' };
const MAX_FAMILY_DOCUMENTS = 200;

export const createDocument: RequestHandler = asyncHandler(async (request, response) => {
  const familyId = requireFamilyId(request);
  const user = requireUser(request);
  const input = request.body as {
    title: string;
    type: FamilyDocumentType;
    notes?: string;
    expiryDate?: string;
    reminderEnabled?: boolean;
  };
  const file = validateDocumentUpload(request);
  const existingCount = await FamilyDocumentModel.countDocuments({ familyId, isDeleted: false });
  await FamilyModel.updateOne(
    { _id: familyId, documentsCount: { $exists: false } },
    { $set: { documentsCount: existingCount } },
  );
  const reservation = await FamilyModel.updateOne(
    {
      _id: familyId,
      isDeleted: false,
      documentsCount: { $lt: MAX_FAMILY_DOCUMENTS },
    },
    { $inc: { documentsCount: 1 } },
  );
  if (reservation.matchedCount === 0) {
    throw new AppError('This family has reached the 200 document limit.', 409);
  }

  let asset: StoredCloudinaryAsset | undefined;
  let documentId: Types.ObjectId | undefined;
  try {
    const uploadedAsset = await uploadCloudinaryAsset(
      file.buffer,
      `families/${familyId}/documents`,
      file.resourceType,
      file.format,
    );
    asset = { ...uploadedAsset, format: file.format };
    documentId = new Types.ObjectId();
    const [document] = await FamilyDocumentModel.create([
      {
        _id: documentId,
        familyId,
        uploadedBy: user._id,
        title: input.title,
        type: input.type,
        image: asset,
        ...(input.notes ? { notes: input.notes } : {}),
        ...(input.expiryDate ? { expiryDate: new Date(input.expiryDate) } : {}),
        reminderEnabled: input.reminderEnabled ?? false,
        isDeleted: false,
      },
    ]);
    await AuditLogModel.create({
      familyId,
      userId: user._id,
      action: 'family_document_created',
      entityType: 'FamilyDocument',
      entityId: documentId,
      after: auditDocument(document),
    });
    await document.populate(POPULATE_UPLOADER);
    return sendSuccess(response, 'Document uploaded.', { document: await serializeDocument(document, true) }, 201);
  } catch (error) {
    if (documentId) {
      await AuditLogModel.deleteOne({ entityId: documentId, entityType: 'FamilyDocument' });
      await FamilyDocumentModel.deleteOne({ _id: documentId, familyId });
    }
    if (asset) await deleteCloudinaryAsset(asset);
    await FamilyModel.updateOne({ _id: familyId }, { $inc: { documentsCount: -1 } });
    throw error;
  }
});

export const listDocuments: RequestHandler = asyncHandler(async (request, response) => {
  const familyId = requireFamilyId(request);
  const query = listDocumentsQuerySchema.parse(request.query);
  const filter: Record<string, unknown> = { familyId, isDeleted: false };
  if (query.type === 'bills') {
    filter.type = { $in: ['electricity_bill', 'water_bill', 'internet_bill'] };
  } else if (query.type) {
    filter.type = query.type;
  }
  if (query.search) {
    filter.title = { $regex: query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
  }
  const [documents, total] = await Promise.all([
    FamilyDocumentModel.find(filter)
      .populate(POPULATE_UPLOADER)
      .sort({ createdAt: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit),
    FamilyDocumentModel.countDocuments(filter),
  ]);
  const totalPages = Math.ceil(total / query.limit);
  return sendSuccess(response, 'Documents loaded.', {
    documents: await Promise.all(documents.map((document) => serializeDocument(document, false))),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages,
      hasNextPage: query.page < totalPages,
      hasPreviousPage: query.page > 1 && total > 0,
    },
  });
});

export const getDocument: RequestHandler = asyncHandler(async (request, response) => {
  const familyId = requireFamilyId(request);
  const { id } = documentIdParamsSchema.parse(request.params);
  const document = await FamilyDocumentModel.findOne({ _id: id, familyId, isDeleted: false }).populate(
    POPULATE_UPLOADER,
  );
  if (!document) throw new AppError('Document not found.', 404);
  return sendSuccess(response, 'Document loaded.', {
    document: await serializeDocument(document, true),
  });
});

export const updateDocument: RequestHandler = asyncHandler(async (request, response) => {
  const familyId = requireFamilyId(request);
  const user = requireUser(request);
  const { id } = documentIdParamsSchema.parse(request.params);
  const document = await FamilyDocumentModel.findOne({ _id: id, familyId, isDeleted: false });
  if (!document) throw new AppError('Document not found.', 404);
  assertCanManageDocument(request, document.uploadedBy);

  const input = request.body as {
    title?: string;
    type?: FamilyDocumentType;
    notes?: string;
    expiryDate?: string | null;
    reminderEnabled?: boolean;
  };
  const file = request.file ? validateDocumentUpload(request) : null;
  const uploadedAsset = file
    ? await uploadCloudinaryAsset(
        file.buffer,
        `families/${familyId}/documents`,
        file.resourceType,
        file.format,
      )
    : null;
  const nextAsset = uploadedAsset && file
    ? { ...uploadedAsset, format: file.format }
    : null;
  const before = auditDocument(document);
  if (input.title !== undefined) document.title = input.title;
  if (input.type !== undefined) document.type = input.type;
  if (input.notes !== undefined) document.notes = input.notes;
  if (input.expiryDate !== undefined) {
    if (input.expiryDate === null) document.expiryDate = undefined;
    else document.expiryDate = new Date(input.expiryDate);
  }
  if (input.reminderEnabled !== undefined) document.reminderEnabled = input.reminderEnabled;
  if (nextAsset) document.image = nextAsset;
  await document.save();
  await AuditLogModel.create({
    familyId,
    userId: user._id,
    action: 'family_document_updated',
    entityType: 'FamilyDocument',
    entityId: document._id,
    before,
    after: auditDocument(document),
  });
  if (nextAsset) await deleteCloudinaryAsset(toAsset(before.image));
  await document.populate(POPULATE_UPLOADER);
  return sendSuccess(response, 'Document updated.', {
    document: await serializeDocument(document, true),
  });
});

export const deleteDocument: RequestHandler = asyncHandler(async (request, response) => {
  const familyId = requireFamilyId(request);
  const user = requireUser(request);
  const { id } = documentIdParamsSchema.parse(request.params);
  const document = await FamilyDocumentModel.findOne({ _id: id, familyId, isDeleted: false });
  if (!document) throw new AppError('Document not found.', 404);
  assertCanManageDocument(request, document.uploadedBy);

  const before = auditDocument(document);
  const deletedAt = new Date();
  document.isDeleted = true;
  await document.save();
  await AuditLogModel.create({
    familyId,
    userId: user._id,
    action: 'family_document_deleted',
    entityType: 'FamilyDocument',
    entityId: document._id,
    before,
    after: { ...before, isDeleted: true, deletedAt },
  });
  await FamilyModel.updateOne(
    { _id: familyId, documentsCount: { $gt: 0 } },
    { $inc: { documentsCount: -1 } },
  );
  await deleteCloudinaryAsset(toAsset(document.image));
  return sendSuccess(response, 'Document deleted.', { documentId: id, isDeleted: true });
});

function assertCanManageDocument(request: Request, uploaderId: unknown): void {
  if (request.familyRole === 'admin') return;
  if (idOf(uploaderId) !== idOf(request.user?._id)) {
    throw new AppError('You can only change documents you uploaded.', 403);
  }
}

function requireUser(request: Request) {
  if (!request.user) throw new AppError('Please log in to continue.', 401);
  return request.user;
}

function requireFamilyId(request: Request): Types.ObjectId {
  if (!request.familyId) throw new AppError('Join a family to continue.', 403);
  return request.familyId;
}

async function serializeDocument(value: unknown, includeFullUrl: boolean) {
  const document = toRecord(value);
  const uploader = toRecord(document.uploadedBy);
  const asset = toAsset(document.image);
  const now = Date.now();
  const expiryDate = toIsoString(document.expiryDate);
  const expiryTime = expiryDate === null ? null : Date.parse(expiryDate);
  const expiryStatus =
    expiryTime === null
      ? null
      : expiryTime < now
        ? 'expired'
        : expiryTime <= now + 30 * 24 * 60 * 60 * 1000
          ? 'expiring'
          : null;
  const signedUrl = includeFullUrl ? await getSignedAssetUrl(asset) : undefined;
  return {
    id: idOf(document._id),
    title: document.title,
    type: document.type,
    image: {
      ...(signedUrl ? { url: signedUrl } : {}),
      thumbnailUrl:
        asset.resourceType === 'image'
          ? await getSignedAssetUrl(asset, true)
          : await getSignedAssetUrl(asset),
      format: asset.format,
      bytes: asset.bytes,
    },
    notes: document.notes ?? null,
    expiryDate,
    expiryStatus,
    reminderEnabled: Boolean(document.reminderEnabled),
    uploadedBy: {
      id: idOf(uploader?._id ?? document.uploadedBy),
      name: uploader?.displayName ?? '',
      profileImage: uploader?.profileImage ?? null,
    },
    createdAt: toIsoString(document.createdAt),
    updatedAt: toIsoString(document.updatedAt),
  };
}

function toIsoString(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (!(value instanceof Date) && typeof value !== 'string' && typeof value !== 'number') {
    throw new TypeError('Expected a Date, string, or number for a timestamp.');
  }
  const date = value instanceof Date ? value : new Date(value);
  return date.toISOString();
}

function auditDocument(value: unknown) {
  const document = toRecord(value);
  return {
    title: document.title,
    type: document.type,
    image: document.image,
    notes: document.notes ?? null,
    expiryDate: document.expiryDate ?? null,
    reminderEnabled: Boolean(document.reminderEnabled),
    isDeleted: Boolean(document.isDeleted),
  };
}

function toAsset(value: unknown): StoredCloudinaryAsset {
  const asset = toRecord(value);
  return {
    publicId: String(asset.publicId),
    resourceType: asset.resourceType as 'image' | 'raw',
    format: String(asset.format),
    bytes: Number(asset.bytes),
  };
}

function toRecord(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null) return {};
  const candidate = value as { toObject?: () => unknown };
  const plain = typeof candidate.toObject === 'function' ? candidate.toObject() : value;
  return typeof plain === 'object' && plain !== null ? (plain as Record<string, unknown>) : {};
}

function idOf(value: unknown): string {
  if (typeof value === 'string') return value;
  if (value instanceof Types.ObjectId) return value.toHexString();
  if (typeof value === 'object' && value !== null && '_id' in value) {
    return idOf((value as { _id: unknown })._id);
  }
  return '';
}
