import { Schema, model } from 'mongoose';

const allowanceSchema = new Schema(
  {
    familyId: { type: Schema.Types.ObjectId, ref: 'Family', required: true },
    memberUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    startDate: { type: Date, required: true },
    endDate: { type: Date },
    isActive: { type: Boolean, default: true, required: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    isDeleted: { type: Boolean, default: false, required: true },
    deletedAt: { type: Date },
    deletedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

allowanceSchema.index({ familyId: 1, memberUserId: 1, isDeleted: 1 });
allowanceSchema.index({ familyId: 1, isActive: 1, isDeleted: 1 });

export const AllowanceModel = model('Allowance', allowanceSchema);
