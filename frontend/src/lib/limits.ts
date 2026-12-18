/**
 * Limits the backend enforces, shown and checked on screen before sending.
 * limits.test.ts compares them with backend/openapi.json so the two cannot drift (R4).
 */
export const QUESTION_MAX = 200;
export const MAX_FOLLOW_UPS = 5;
/** The most a learner can write in practice mode (US-27). */
export const PRACTICE_MAX = 500;
