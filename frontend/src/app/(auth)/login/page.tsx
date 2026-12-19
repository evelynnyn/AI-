import Link from "next/link";
import { redirect } from "next/navigation";

import { LoginForm } from "@/components/auth/login-form";
import { safeNextPath } from "@/lib/safe-next-path";
import { isGoogleSignInEnabled } from "@/lib/supabase/providers";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "登入｜星語塔羅" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const { next, error } = await searchParams;
  const nextPath = safeNextPath(next);

  // Already signed in: go straight on instead of showing the form again (US-29 AC11).
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user) redirect(nextPath);

  const googleEnabled = await isGoogleSignInEnabled();

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 py-12">
      <LoginForm
        next={nextPath}
        callbackFailed={error === "callback"}
        googleEnabled={googleEnabled}
      />
      <Link
        href="/"
        className="text-muted-foreground hover:text-champagne text-sm underline-offset-4 hover:underline"
      >
        先以訪客身分占卜（紀錄只存在這台裝置）
      </Link>
    </div>
  );
}
