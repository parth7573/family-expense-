import { randomBytes } from 'node:crypto';
import { Schema, model } from 'mongoose';

const familySchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    inviteCode: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      default: () => randomBytes(6).toString('hex').toUpperCase(),
    },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    profileImage: { type: String, trim: true },
    currency: { type: String, default: 'INR', uppercase: true, trim: true },
  },
  { timestamps: true },
);

export const FamilyModel = model('Family', familySchema);
