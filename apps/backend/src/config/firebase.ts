import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getMessaging } from 'firebase-admin/messaging';
import { env } from './env';

const firebaseApp =
  getApps().find((app) => app.name === '[DEFAULT]') ??
  initializeApp({
    credential: cert({
      projectId: env.FIREBASE_PROJECT_ID,
      clientEmail: env.FIREBASE_CLIENT_EMAIL,
      privateKey: env.FIREBASE_PRIVATE_KEY,
    }),
  });

export const firebaseAdminAuth = getAuth(firebaseApp);
export const firebaseAdminMessaging = getMessaging(firebaseApp);
console.info(JSON.stringify({
  level: 'info',
  event: 'firebase_messaging_initialized',
  pushEnabled: env.PUSH_ENABLED,
  messagingInitialized: true,
}));
