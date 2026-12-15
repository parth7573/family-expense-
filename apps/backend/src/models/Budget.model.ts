import { Schema, model } from 'mongoose';

const categoryLimitSchema = new Schema(
  {
    categoryId: { type: Schema.Types.ObjectId, ref: 'ExpenseCategory', required: true },
    limitPaise: {
      type: Number,
      required: true,
      min: 0,
      validate: { validator: Number.isSafeInteger, message: 'Limit must be an integer in paise.' },
    },
  },
  { _id: false },
);

const budgetSchema = new Schema(
  {
    familyId: { type: Schema.Types.ObjectId, ref: 'Family', required: true },
    month: { type: Number, required: true, min: 1, max: 12, validate: Number.isInteger },
    year: { type: Number, required: true, min: 2000, validate: Number.isInteger },
    totalBudgetPaise: {
      type: Number,
      required: true,
      min: 0,
      validate: { validator: Number.isSafeInteger, message: 'Budget must be an integer in paise.' },
    },
    categoryLimits: { type: [categoryLimitSchema], default: [] },
  },
  { timestamps: true },
);

budgetSchema.index({ familyId: 1, year: 1, month: 1 }, { unique: true });

export const BudgetModel = model('Budget', budgetSchema);
