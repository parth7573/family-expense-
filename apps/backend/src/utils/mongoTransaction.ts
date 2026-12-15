import mongoose, { type ClientSession } from 'mongoose';

function transactionsUnavailable(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const candidate = error as { code?: number; codeName?: string; message?: string };
  return (
    candidate.code === 20 ||
    (candidate.codeName === 'IllegalOperation' &&
      candidate.message?.toLowerCase().includes('transaction') === true)
  );
}

export async function runAtomic<T>(
  operation: (session?: ClientSession) => Promise<T>,
  compensate: () => Promise<void>,
): Promise<T> {
  const session = await mongoose.startSession();

  try {
    try {
      let result!: T;
      await session.withTransaction(async () => {
        result = await operation(session);
      });
      return result;
    } catch (error) {
      if (!transactionsUnavailable(error)) throw error;

      try {
        return await operation();
      } catch (operationError) {
        await compensate();
        throw operationError;
      }
    }
  } finally {
    await session.endSession();
  }
}
