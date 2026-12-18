import { Schema, model } from 'mongoose';

const familySchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    inviteCode: { type: String, required: true, unique: true, uppercase: true, trim: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    profileImage: { type: String, trim: true },
    currency: { type: String, default: 'INR', uppercase: true, trim: true },
    documentsCount: { type: Number, default: 0, min: 0, required: true },
    isDeleted: { type: Boolean, default: false, required: true },
  },
  { timestamps: true },
);

familySchema.index({ isDeleted: 1, inviteCode: 1 });

export const FamilyModel = model('Family', familySchema);
