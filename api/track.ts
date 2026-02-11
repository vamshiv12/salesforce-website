import type { Handler } from "@netlify/functions";
import { getAdminDb } from "./_lib/firebaseAdmin";
import { createHash } from "crypto";

interface TrackingPayload {
  ts: number;
  path: string;
  source: string;
  refDomain: string;
  utm?: {
    utm_source?: string;
    utm_medium?: string;
    utm_campaign?: string;
    utm_content?: string;
    utm_term?: string;
  };
  linkedinWebview?: boolean;
  visitorId: string;
  eventName?: string;
  category?: string;
  label?: string;
  sessionId?: string;
  screenSize?: string;
  ip?: string;
  [key: string]: any;
}

/**
 * Hash IP for privacy
 */
function hashIP(ip: string): string {
  const salt = process.env.IP_HASH_SALT || "change-this-salt";
  return createHash("sha256")
    .update(ip + salt)
    .digest("hex")
    .substring(0, 16);
}

/**
 * Get client IP (Netlify version)
 */
function getClientIP(event: any): string {
  const headers = event.headers || {};
  const forwarded = headers["x-forwarded-for"];

  if (forwarded) {
    return forwarded.split(",")[0].trim();
  }

  return headers["client-ip"] || "unknown";
}

/**
 * Format YYYY-MM-DD
 */
function getDateString(timestamp: number): string {
  return new Date(timestamp).toISOString().split("T")[0];
}

export const handler: Handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return {
      statusCode: 405,
      body: JSON.stringify({ error: "Method not allowed" }),
    };
  }

  try {
    if (!event.body) {
      return {
        statusCode: 400,
        body: JSON.stringify({ error: "Missing body" }),
      };
    }

    const payload: TrackingPayload = JSON.parse(event.body);

    if (!payload.path || !payload.source) {
      return {
        statusCode: 400,
        body: JSON.stringify({ error: "Invalid payload" }),
      };
    }

    const clientIP = getClientIP(event);
    const ipHash = hashIP(clientIP);
    const receivedAt = Date.now();
    const dateStr = getDateString(payload.ts || receivedAt);
    const userAgent = event.headers["user-agent"] || "";

    const eventDoc = {
      ...payload,
      receivedAt,
      dateStr,
      ip: clientIP,
      ipHash,
      userAgent,
      createdAt: new Date(),
    };

    const db = getAdminDb();
    await db.collection("analytics_events").add(eventDoc);

    return {
      statusCode: 200,
      body: JSON.stringify({ success: true }),
    };
  } catch (error) {
    console.error("[Track API] Error:", error);

    return {
      statusCode: 500,
      body: JSON.stringify({
        error: "Internal server error",
        message: error instanceof Error ? error.message : "Unknown error",
      }),
    };
  }
};
