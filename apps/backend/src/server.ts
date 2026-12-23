import { app } from './app';
import { connectDatabase } from './config/database';
import { env } from './config/env';
import mongoose from 'mongoose';
import { startNotificationScheduler } from './services/notificationScheduler.service';

async function startServer(): Promise<void> {
  try {
    await connectDatabase();

    const server = app.listen(env.PORT, () => {
      console.info(`API listening on port ${env.PORT}.`);
    });
    const stopNotificationScheduler = startNotificationScheduler();

    const shutdown = (signal: NodeJS.Signals): void => {
      console.info(`${signal} received. Closing the server.`);
      stopNotificationScheduler();
      server.close((error) => {
        if (error) {
          console.error('Error while closing the HTTP server:', error);
          process.exitCode = 1;
        }

        void mongoose.disconnect().catch((disconnectError: unknown) => {
          console.error('Error while disconnecting from MongoDB:', disconnectError);
          process.exitCode = 1;
        });
      });
    };

    process.once('SIGINT', shutdown);
    process.once('SIGTERM', shutdown);
  } catch (error) {
    console.error('Unable to start the API server:', error);
    process.exitCode = 1;
  }
}

void startServer();
