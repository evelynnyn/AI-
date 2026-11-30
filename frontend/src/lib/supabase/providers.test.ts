import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { isGoogleSignInEnabled } from "./providers";

function settings(external: Record<string, boolean>, status = 200) {
  return vi.fn(
    async () => new Response(JSON.stringify({ external }), { status }),
  );
}

describe("isGoogleSignInEnabled", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://supabase.test");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("US-29 AC10: true when the project has Google turned on", async () => {
    const fetchMock = settings({ email: true, google: true });
    vi.stubGlobal("fetch", fetchMock);

    expect(await isGoogleSignInEnabled()).toBe(true);
    expect(fetchMock).toHaveBeenCalledWith(
      "http://supabase.test/auth/v1/settings",
      expect.objectContaining({ headers: { apikey: "anon" } }),
    );
  });

  it("US-29 AC10: false when Google is off, the request fails or Supabase is unreachable", async () => {
    vi.stubGlobal("fetch", settings({ email: true, google: false }));
    expect(await isGoogleSignInEnabled()).toBe(false);

    vi.stubGlobal("fetch", settings({ google: true }, 500));
    expect(await isGoogleSignInEnabled()).toBe(false);

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("fetch failed");
      }),
    );
    expect(await isGoogleSignInEnabled()).toBe(false);
  });
});
