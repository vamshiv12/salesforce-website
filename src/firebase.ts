// Firebase disabled for local UI development
// Original Firebase logic intentionally removed

import type { Auth } from "firebase/auth";
import type { Firestore } from "firebase/firestore";

export const db: Firestore | null = null;
export const auth: Auth | null = null;

export default null;
