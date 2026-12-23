import {
  FAMILY_DOCUMENT_TYPES,
  type FamilyDocumentType,
} from '@family-expense-manager/shared';
import { Schema, Types, model } from 'mongoose';

export interface FamilyDocumentRecord {
  familyId: Types.ObjectId;
  uploadedBy: Types.ObjectId;
  title: string;
  type: FamilyDocumentType;
  image: {
    publicId: string;
    resourceType: 'image' | 'raw';
    format: string;
    bytes: number;
  };
  notes?: string;
  expiryDate?: Date;
  reminderEnabled: boolean;
  isDeleted: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}

const documentImageSchema = new Schema(
  {
    publicId: { type: String, required: true, trim: true },
    resourceType: { type: String, enum: ['image', 'raw'], required: true },
    format: { type: String, required: true, trim: true },
    bytes: { type: Number, required: true, min: 1 },
  },
  { _id: false },
);

const familyDocumentSchema = new Schema<FamilyDocumentRecord>(
  {
    familyId: { type: Schema.Types.ObjectId, ref: 'Family', required: true },
    uploadedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    type: { type: String, enum: FAMILY_DOCUMENT_TYPES, required: true },
    image: { type: documentImageSchema, required: true },
    notes: { type: String, trim: true, maxlength: 1000 },
    expiryDate: { type: Date },
    reminderEnabled: { type: Boolean, default: false, required: true },
    isDeleted: { type: Boolean, default: false, required: true },
  },
  { timestamps: true },
);

familyDocumentSchema.index({ familyId: 1, createdAt: -1 });
familyDocumentSchema.index({ familyId: 1, type: 1 });
familyDocumentSchema.index({ familyId: 1, isDeleted: 1, createdAt: -1 });
familyDocumentSchema.index({ reminderEnabled: 1, expiryDate: 1, isDeleted: 1 });

export const FamilyDocumentModel = model<FamilyDocumentRecord>(
  'FamilyDocument',
  familyDocumentSchema,
);
