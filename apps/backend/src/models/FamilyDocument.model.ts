import { FAMILY_DOCUMENT_TYPES } from '@family-expense-manager/shared';
import { Schema, model } from 'mongoose';

const documentImageSchema = new Schema(
  {
    publicId: { type: String, required: true, trim: true },
    url: { type: String, required: true, trim: true },
  },
  { _id: false },
);

const familyDocumentSchema = new Schema(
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

export const FamilyDocumentModel = model('FamilyDocument', familyDocumentSchema);
