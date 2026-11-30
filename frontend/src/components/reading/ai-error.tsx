import { PillButton } from "@/components/common/pill-button";
import { cn } from "@/lib/utils";

import { CrisisNotice } from "./crisis-notice";

/**
 * What the reader shows when a reply fails: helplines and no retry for a crisis
 * (SEC-01 AC4), otherwise the friendly message with 再試一次 (US-12).
 */
export function AiError({
  error,
  crisis,
  onRetry,
  onCancel,
  className,
}: {
  error: string;
  crisis: boolean;
  onRetry: () => void;
  onCancel?: () => void;
  className?: string;
}) {
  if (crisis) {
    return (
      <div className={className}>
        <CrisisNotice message={error} />
      </div>
    );
  }
  const small = onCancel ? "px-5 py-2 text-sm" : undefined;
  return (
    <div
      className={cn(
        "border-champagne-soft bg-abyss/60 rounded-xl border text-center",
        onCancel ? "p-3" : "p-4",
        className,
      )}
    >
      <p className="text-cream text-sm">{error}</p>
      <div
        className={cn("flex justify-center gap-2", onCancel ? "mt-2" : "mt-3")}
      >
        <PillButton variant="ghost" className={small} onClick={onRetry}>
          再試一次
        </PillButton>
        {onCancel && (
          <PillButton variant="ghost" className={small} onClick={onCancel}>
            取消
          </PillButton>
        )}
      </div>
    </div>
  );
}
