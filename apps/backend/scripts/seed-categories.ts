import mongoose from 'mongoose';
import { DEFAULT_EXPENSE_CATEGORIES } from '@family-expense-manager/shared';
import { connectDatabase } from '../src/config/database';
import { ExpenseCategoryModel } from '../src/models/ExpenseCategory.model';

async function seedDefaultCategories(): Promise<void> {
  await connectDatabase();

  const operations = DEFAULT_EXPENSE_CATEGORIES.map((name) => ({
    updateOne: {
      filter: { isSystem: true, name },
      update: {
        $setOnInsert: {
          name,
          normalizedName: name.toLowerCase(),
          isSystem: true,
          isActive: true,
        },
      },
      upsert: true,
    },
  }));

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
