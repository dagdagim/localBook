import admin from 'firebase-admin';
import { env } from './env.js';
import { logger } from './logger.js';

let messagingInstance: admin.messaging.Messaging | null = null;
let initAttempted = false;

export function getFirebaseMessaging(): admin.messaging.Messaging | null {
  if (initAttempted) return messagingInstance;
  initAttempted = true;

  if (!env.FIREBASE_PROJECT_ID || !env.FIREBASE_CLIENT_EMAIL || !env.FIREBASE_PRIVATE_KEY) {
    return null;
  }

  try {
    const app = admin.apps.length
      ? admin.apps[0]!
      : admin.initializeApp({
          credential: admin.credential.cert({
            projectId: env.FIREBASE_PROJECT_ID,
            clientEmail: env.FIREBASE_CLIENT_EMAIL,
            privateKey: env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
          }),
        });
    messagingInstance = admin.messaging(app);
    return messagingInstance;
  } catch (err) {
    logger.warn({ err }, 'Firebase Admin initialization skipped');
    return null;
  }
}
