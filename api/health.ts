/**
 * Netlify Function: Health Check
 * GET /.netlify/functions/health
 */

import type { Handler } from "@netlify/functions";

export const handler: Handler = async () => {
  try {
    // Check environment variables
    const envCheck = {
      FIREBASE_PROJECT_ID: !!process.env.FIREBASE_PROJECT_ID,
      FIREBASE_CLIENT_EMAIL: !!process.env.FIREBASE_CLIENT_EMAIL,
      FIREBASE_PRIVATE_KEY: !!process.env.FIREBASE_PRIVATE_KEY,
      ANALYTICS_API_KEY: !!process.env.ANALYTICS_API_KEY,
      IP_HASH_SALT: !!process.env.IP_HASH_SALT,
    };

    const missing = Object.entries(envCheck)
      .filter(([, exists]) => !exists)
      .map(([key]) => key);

    let firebaseStatus = "not_tested";
    let firebaseError: string | null = null;

    try {
      const { getAdminDb } = await import("./_lib/firebaseAdmin.js");
      const db = getAdminDb();

      firebaseStatus = "initialized";

      // Simple test read (does not require index)
      await db.collection("_health_check").limit(1).get();

      firebaseStatus = "connected";
    } catch (err) {
      firebaseStatus = "error";
      firebaseError =
        err instanceof Error ? err.message : "Unknown Firebase error";
    }

    return {
      statusCode: 200,
      body: JSON.stringify({
        status: missing.length === 0 ? "ok" : "missing_env_vars",
        timestamp: new Date().toISOString(),
        environment: {
          variables: envCheck,
          missing,
        },
        firebase: {
          status: firebaseStatus,
          error: firebaseError,
        },
      }),
    };
  } catch (error) {
    return {
      statusCode: 500,
      body: JSON.stringify({
        status: "error",
        message:
          error instanceof Error ? error.message : "Unknown server error",
      }),
    };
  }
};
