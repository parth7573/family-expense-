import mongoose from 'mongoose';
import { env } from './env';

export async function connectDatabase(): Promise<void> {
  mongoose.connection.on('error', (error) => {
    console.error(JSON.stringify({
      level: 'error',
      event: 'mongodb_connection_error',
      errorName: error.name,
    }));
  });

  const attempts = 5;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      await mongoose.connect(env.MONGODB_URI, {
        serverSelectionTimeoutMS: 10_000,
        connectTimeoutMS: 10_000,
        maxPoolSize: 20,
        minPoolSize: 2,
      });
      console.info(JSON.stringify({ level: 'info', event: 'mongodb_connected' }));
      return;
    } catch (error) {
      console.error(JSON.stringify({
        level: 'error',
        event: 'mongodb_connect_attempt_failed',
        attempt,
        errorName: error instanceof Error ? error.name : 'UnknownError',
      }));
      if (attempt === attempts) throw error;
      await new Promise((resolve) => setTimeout(resolve, Math.min(1_000 * 2 ** (attempt - 1), 15_000)));
    }
  }
}
