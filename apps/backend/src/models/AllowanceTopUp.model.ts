import { Schema, model } from 'mongoose';

const allowanceTopUpSchema = new Schema(
  {
    familyId: { type: Schema.Types.ObjectId, ref: 'Family', required: true },
    allowanceId: { type: Schema.Types.ObjectId, ref: 'Allowance', required: true },
    amountPaise: {
      type: Number,
      required: true,
      min: 1,
      max: 10_000_000_000,
      validate: {
        validator: (amount: number) => Number.isSafeInteger(amount),
        message: 'Amount must be an integer in paise.',
      },
    },
    note: { type: String, trim: true, maxlength: 500 },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    isDeleted: { type: Boolean, default: false, required: true },
    deletedAt: { type: Date },
    deletedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

allowanceTopUpSchema.index({ familyId: 1, allowanceId: 1, isDeleted: 1, createdAt: -1 });

export const AllowanceTopUpModel = model('AllowanceTopUp', allowanceTopUpSchema);
