import { Schema, model } from 'mongoose';

const expenseCategorySchema = new Schema(
  {
    familyId: { type: Schema.Types.ObjectId, ref: 'Family' },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    normalizedName: { type: String, required: true, lowercase: true, trim: true },
    isSystem: { type: Boolean, default: false, required: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

expenseCategorySchema.index(
  { name: 1 },
  { unique: true, partialFilterExpression: { isSystem: true } },
);
expenseCategorySchema.index(
  { familyId: 1, normalizedName: 1 },
  { unique: true, partialFilterExpression: { familyId: { $exists: true } } },
);

export const ExpenseCategoryModel = model('ExpenseCategory', expenseCategorySchema);
