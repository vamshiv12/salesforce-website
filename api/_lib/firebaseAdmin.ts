/**
 * Firebase Admin SDK initialization for server-side operations
 * Used in Vercel serverless functions to write to Firestore
 */

import { initializeApp, getApps, cert, App } from "firebase-admin/app";
import { getFirestore, Firestore } from "firebase-admin/firestore";

let adminApp: App;
let adminDb: Firestore;

/**
 * Initialize Firebase Admin SDK (Singleton)
 */
export function getAdminApp(): App {
  if (adminApp) return adminApp;

  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY;

  if (!projectId) throw new Error("FIREBASE_PROJECT_ID missing");
  if (!clientEmail) throw new Error("FIREBASE_CLIENT_EMAIL missing");
  if (!privateKey) throw new Error("FIREBASE_PRIVATE_KEY missing");

  const formattedPrivateKey = privateKey.replace(/\\n/g, "\n");

  adminApp =
    getApps().length > 0
      ? getApps()[0]
      : initializeApp({
          credential: cert({
            projectId,
            clientEmail,
            privateKey: formattedPrivateKey,
          }),
        });

  if (process.env.NODE_ENV !== "production") {
    console.log("🔥 Firebase Admin initialized:", projectId);
  }

  return adminApp;
}

/**
 * Get Firestore Admin Instance
 */
export function getAdminDb(): Firestore {
  if (adminDb) return adminDb;

  const app = getAdminApp();
  adminDb = getFirestore(app);

  return adminDb;
}
