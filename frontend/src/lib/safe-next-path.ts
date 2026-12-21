/**
 * Only allow redirects back into this site, never to another origin. Without a page to
 * return to, signing in goes to the home page (US-29 AC3).
 */
export function safeNextPath(
  next: string | null | undefined,
  fallback = "/",
): string {
  if (
    !next ||
    !next.startsWith("/") ||
    next.startsWith("//") ||
    next.startsWith("/\\") ||
    // Going back to the login page or the callback would loop (US-29 AC12).
    /^\/(login|auth\/callback)(?=$|[/?#])/.test(next)
  ) {
    return fallback;
  }
  return next;
}
