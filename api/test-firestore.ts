import type { Handler } from "@netlify/functions";
import { getAdminDb } from "./_lib/firebaseAdmin";

export const handler: Handler = async () => {
  try {
    console.log("[Test] Getting admin DB");
    const db = getAdminDb();

    console.log("[Test] Listing collections");
    const collections = await db.listCollections();
    const collectionNames = collections.map((col) => col.id);

    console.log("[Test] Attempting to read analytics_events");
    const eventsRef = db.collection("analytics_events");
    const snapshot = await eventsRef.limit(1).get();

    return {
      statusCode: 200,
      body: JSON.stringify({
        success: true,
        collections: collectionNames,
        analyticsEventsExists: collectionNames.includes("analytics_events"),
        documentCount: snapshot.size,
        message: "Firestore access working!",
      }),
    };
  } catch (error) {
    console.error("[Test] Error:", error);

    return {
      statusCode: 500,
      body: JSON.stringify({
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
        stack: error instanceof Error ? error.stack : undefined,
      }),
    };
  }
};
