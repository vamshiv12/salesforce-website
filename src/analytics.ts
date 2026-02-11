import { db } from "./firebase";
import {
  collection,
  getDocs,
  query,
  writeBatch,
  doc,
  type Firestore,
} from "firebase/firestore/lite";
import { logEvent as trackEvent } from "./lib/track";

const EVENTS_COLLECTION = "analytics_events";

export interface AnalyticsEvent {
  eventName: string;
  category?: string;
  label?: string;
  timestamp: Date;
  dateStr?: string;
  sessionId?: string;
  userAgent?: string;
  screenSize?: string;
  ip?: string;
  [key: string]: any;
}

/**
 * Log event (uses /api/track)
 */
export const logEvent = async (eventName: string, data: any = {}) => {
  await trackEvent(eventName, data);
};

/**
 * Clear analytics collection
 */
export const clearAnalytics = async () => {
  try {
    if (!db) {
      console.warn("[Analytics] Firestore not initialized.");
      return false;
    }

    const firestore = db as Firestore; // ✅ Safe cast after guard

    const q = query(collection(firestore, EVENTS_COLLECTION));
    const snapshot = await getDocs(q);
    const batch = writeBatch(firestore);

    snapshot.docs.forEach((docSnap) => {
      batch.delete(doc(firestore, EVENTS_COLLECTION, docSnap.id));
    });

    await batch.commit();
    return true;
  } catch (e) {
    console.error("[Analytics] Error clearing analytics:", e);
    return false;
  }
};

/**
 * Fetch analytics stats
 */
export const getAnalyticsStats = async () => {
  try {
    if (!db) {
      console.warn("[Analytics] Firestore not initialized.");
      return null;
    }

    const firestore = db as Firestore; // ✅ Safe cast

    const q = query(collection(firestore, EVENTS_COLLECTION));
    const snapshot = await getDocs(q);

    const events: AnalyticsEvent[] = snapshot.docs.map((docSnap) => {
      const d = docSnap.data();

      const date =
        d.timestamp && typeof d.timestamp.toDate === "function"
          ? d.timestamp.toDate()
          : new Date(d.dateStr || Date.now());

      return {
        ...d,
        eventName: d.eventName || "unknown",
        timestamp: date,
      } as AnalyticsEvent;
    });

    const stats: Record<string, number> = {};
    const uniqueSessions = new Set<string>();
    const topProjects: Record<string, number> = {};
    const deviceStats = { mobile: 0, desktop: 0 };
    const conversions = {
      hire: 0,
      resume: 0,
      email: 0,
      linkedin: 0,
      github: 0,
      trailhead: 0,
      other: 0,
    };

    events.forEach((e) => {
      stats[e.eventName] = (stats[e.eventName] || 0) + 1;

      if (e.sessionId) uniqueSessions.add(e.sessionId);

      if (e.eventName === "view_project" && e["project"]) {
        const pName = e["project"];
        topProjects[pName] = (topProjects[pName] || 0) + 1;
      }

      const isMobile =
        /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
          e.userAgent || "",
        );
      if (isMobile) deviceStats.mobile++;
      else deviceStats.desktop++;

      const name = e.eventName.toLowerCase();

      if (name === "click_hire_me") conversions.hire++;
      else if (name.includes("resume")) conversions.resume++;
      else if (name.includes("email")) conversions.email++;
      else if (name.includes("linkedin")) conversions.linkedin++;
      else if (name.includes("github")) conversions.github++;
      else if (name.includes("trailhead")) conversions.trailhead++;
      else if (name.includes("social")) conversions.other++;
    });

    return {
      totalEvents: events.length,
      uniqueVisitors: uniqueSessions.size,
      breakdown: stats,
      topProjects: Object.entries(topProjects).sort(([, a], [, b]) => b - a),
      deviceStats,
      conversions,
      recentEvents: events.sort(
        (a, b) => b.timestamp.getTime() - a.timestamp.getTime(),
      ),
    };
  } catch (e) {
    console.error("[Analytics] Error fetching stats:", e);
    return null;
  }
};
