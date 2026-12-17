import mongoose from 'mongoose';
import {
  DEFAULT_EXPENSE_CATEGORIES,
  DEFAULT_EXPENSE_CATEGORY_DETAILS,
} from '@family-expense-manager/shared';
import { connectDatabase } from '../src/config/database';
import { ExpenseCategoryModel } from '../src/models/ExpenseCategory.model';

async function seedDefaultCategories(): Promise<void> {
  await connectDatabase();

  const operations = DEFAULT_EXPENSE_CATEGORIES.map((name) => {
    const details = DEFAULT_EXPENSE_CATEGORY_DETAILS[name];
    return {
      updateOne: {
        filter: { isSystem: true, name, familyId: { $exists: false } },
        update: {
          $set: {
            iconKey: details.iconKey,
            colorKey: details.colorKey,
            translationKey: details.translationKey,
          },
          $setOnInsert: {
            normalizedName: name.toLowerCase(),
            isActive: true,
            isDeleted: false,
          },
        },
        upsert: true,
      },
    };
  });

  await ExpenseCategoryModel.bulkWrite(operations);
  console.info(`Seeded ${DEFAULT_EXPENSE_CATEGORIES.length} default expense categories.`);
}

seedDefaultCategories()
  .catch((error: unknown) => {
    console.error('Failed to seed default expense categories:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
