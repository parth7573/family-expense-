import { FAMILY_MEMBER_STATUSES, FAMILY_ROLES } from '@family-expense-manager/shared';
import { Schema, model } from 'mongoose';

const familyMemberSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    familyId: { type: Schema.Types.ObjectId, ref: 'Family', required: true, index: true },
    role: { type: String, enum: FAMILY_ROLES, required: true, default: 'member' },
    status: { type: String, enum: FAMILY_MEMBER_STATUSES, required: true, default: 'active' },
    joinedAt: { type: Date, default: Date.now, required: true },
  },
  { timestamps: true },
);

familyMemberSchema.index({ userId: 1, familyId: 1 }, { unique: true });
familyMemberSchema.index(
  { userId: 1 },
  { unique: true, partialFilterExpression: { status: 'active' } },
);

export const FamilyMemberModel = model('FamilyMember', familyMemberSchema);
