/**
 * Netlify Function: Analytics Summary
 * GET /.netlify/functions/summary
 */

import type { Handler } from "@netlify/functions";
import { getAdminDb } from "../_lib/firebaseAdmin.js";

export const handler: Handler = async (event) => {
  if (event.httpMethod !== "GET") {
    return {
      statusCode: 405,
      body: JSON.stringify({ error: "Method not allowed" }),
    };
  }

  const apiKey = process.env.ANALYTICS_API_KEY;
  const authHeader = event.headers.authorization;
  const queryKey = event.queryStringParameters?.key;

  if (!apiKey || (authHeader !== `Bearer ${apiKey}` && queryKey !== apiKey)) {
    return {
      statusCode: 401,
      body: JSON.stringify({ error: "Unauthorized" }),
    };
  }

  try {
    const db = getAdminDb();

    const days = parseInt(event.queryStringParameters?.days || "30", 10);

    const cutoffTime = Date.now() - days * 24 * 60 * 60 * 1000;

    const snapshot = await db
      .collection("analytics_events")
      .where("receivedAt", ">=", cutoffTime)
      .orderBy("receivedAt", "desc")
      .limit(5000)
      .get();

    const uniqueVisitors = new Set<string>();
    const pageViews: Record<string, number> = {};
    let totalPageViews = 0;

    snapshot.forEach((doc) => {
      const data = doc.data();

      if (data.visitorId) {
        uniqueVisitors.add(data.visitorId);
      }

      if (data.eventName === "page_view") {
        totalPageViews++;
        const path = data.path || "unknown";
        pageViews[path] = (pageViews[path] || 0) + 1;
      }
    });

    return {
      statusCode: 200,
      headers: {
        "Cache-Control": "s-maxage=10, stale-while-revalidate=59",
      },
      body: JSON.stringify({
        totalVisits: totalPageViews,
        uniqueVisitors: uniqueVisitors.size,
        topPages: Object.entries(pageViews)
          .map(([path, count]) => ({ path, count }))
          .sort((a, b) => b.count - a.count)
          .slice(0, 10),
      }),
    };
  } catch (error) {
    console.error("Analytics error:", error);
    return {
      statusCode: 500,
      body: JSON.stringify({ error: "Internal server error" }),
    };
  }
};
