/**
 * Which sign-in providers the Supabase project has turned on, read from its public
 * /auth/v1/settings endpoint. Used to hide the Google button when Google is off.
 */
export async function isGoogleSignInEnabled(): Promise<boolean> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return false;
  try {
    const response = await fetch(`${url}/auth/v1/settings`, {
      headers: { apikey: key },
      next: { revalidate: 300 },
    });
    if (!response.ok) return false;
    const settings = (await response.json()) as {
      external?: Record<string, boolean>;
    };
    return settings.external?.google === true;
  } catch {
    return false;
  }
}
