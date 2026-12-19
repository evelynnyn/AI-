import { z } from "zod";

/**
 * Sign-in with a self-chosen username instead of an email (US-29). Supabase Auth needs
 * an email, so each username maps to an address under a reserved domain that can never
 * receive mail. Usernames are case-insensitive: "Luna" and "luna" are the same account,
 * and Supabase rejects a second sign-up with the same address, so names are unique.
 */
export const USERNAME_DOMAIN = "users.star-tarot.example";
export const USERNAME_MIN = 3;
export const USERNAME_MAX = 20;

export const usernameSchema = z
  .string()
  .trim()
  .min(USERNAME_MIN, `帳號至少需要 ${USERNAME_MIN} 個字元`)
  .max(USERNAME_MAX, `帳號最多 ${USERNAME_MAX} 個字元`)
  .regex(/^[A-Za-z0-9_]+$/, "帳號只能使用英文字母、數字和底線（_）");

export function usernameToEmail(username: string): string {
  return `${username.trim().toLowerCase()}@${USERNAME_DOMAIN}`;
}

/** What the header shows: the username, never the internal address. */
export function displayName(user: {
  email?: string | null;
  user_metadata?: Record<string, unknown> | null;
}): string {
  const fromMetadata = user.user_metadata?.username;
  if (typeof fromMetadata === "string" && fromMetadata) return fromMetadata;
  const email = user.email ?? "";
  const suffix = `@${USERNAME_DOMAIN}`;
  return email.endsWith(suffix) ? email.slice(0, -suffix.length) : email;
}
