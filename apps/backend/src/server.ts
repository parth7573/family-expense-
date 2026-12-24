import { app } from './app';
import { connectDatabase } from './config/database';
import { env } from './config/env';
import mongoose from 'mongoose';
import { startNotificationScheduler } from './services/notificationScheduler.service';

async function startServer(): Promise<void> {
  try {
    await connectDatabase();

    const server = app.listen(env.PORT, () => {
      console.info(JSON.stringify({
        level: 'info',
        event: 'api_listening',
        port: env.PORT,
        environment: env.NODE_ENV,
      }));
    });
    const stopNotificationScheduler = startNotificationScheduler();

    const shutdown = (signal: NodeJS.Signals): void => {
      console.info(JSON.stringify({ level: 'info', event: 'shutdown_started', signal }));
      stopNotificationScheduler();
      server.close((error) => {
        if (error) {
          console.error(JSON.stringify({
            level: 'error',
            event: 'http_server_close_failed',
            errorName: error.name,
          }));
          process.exitCode = 1;
        }

        void mongoose.disconnect().catch((disconnectError: unknown) => {
          console.error(JSON.stringify({
            level: 'error',
            event: 'mongodb_disconnect_failed',
            errorName: disconnectError instanceof Error ? disconnectError.name : 'UnknownError',
          }));
          process.exitCode = 1;
        });
      });
    };

    process.once('SIGINT', shutdown);
    process.once('SIGTERM', shutdown);
  } catch (error) {
    console.error(JSON.stringify({
      level: 'error',
      event: 'api_start_failed',
      errorName: error instanceof Error ? error.name : 'UnknownError',
    }));
    process.exitCode = 1;
  }
}

void startServer();
