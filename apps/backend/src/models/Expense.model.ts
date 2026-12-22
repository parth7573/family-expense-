import { PAYMENT_METHODS } from '@family-expense-manager/shared';
import { Schema, model } from 'mongoose';

const receiptSchema = new Schema(
  {
    publicId: { type: String, required: true, trim: true },
    resourceType: { type: String, enum: ['image', 'raw'], required: true },
    format: { type: String, required: true, trim: true },
    bytes: { type: Number, required: true, min: 1 },
  },
  { _id: false },
);

const expenseSchema = new Schema(
  {
    familyId: { type: Schema.Types.ObjectId, ref: 'Family', required: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    paidBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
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
    allowanceId: { type: Schema.Types.ObjectId, ref: 'Allowance' },
    isAllowanceExpense: { type: Boolean, default: false, required: true },
    categoryId: { type: Schema.Types.ObjectId, ref: 'ExpenseCategory', required: true },
    description: { type: String, trim: true, maxlength: 1000 },
    paymentMethod: { type: String, enum: PAYMENT_METHODS, required: true },
    expenseDate: { type: Date, required: true },
    receipt: { type: receiptSchema },
    notes: { type: String, trim: true, maxlength: 1000 },
    isDeleted: { type: Boolean, default: false, required: true },
    deletedAt: { type: Date },
    deletedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

expenseSchema.index({ familyId: 1, expenseDate: -1 });
expenseSchema.index({ familyId: 1, isDeleted: 1, expenseDate: -1, createdAt: -1 });
expenseSchema.index({ familyId: 1, categoryId: 1 });
expenseSchema.index({ familyId: 1, paidBy: 1, expenseDate: -1 });
expenseSchema.index({ familyId: 1, createdBy: 1, expenseDate: -1 });
expenseSchema.index({ familyId: 1, allowanceId: 1, isAllowanceExpense: 1, isDeleted: 1 });

export const ExpenseModel = model('Expense', expenseSchema);
