"use client";

import { useEffect } from "react";
import { reportError } from "@/components/shared/ErrorReporter";

/** A page crashed: say so kindly, let them retry, and report it. */
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => reportError(error.message || "Page error", error.stack), [error]);
  return (
    <main className="grid min-h-dvh place-items-center px-6 text-center">
      <div className="max-w-sm">
        <p className="font-dish text-[40px] leading-tight">Oups.</p>
        <p className="mt-3 text-[15px] opacity-80">Un problème est survenu. Nous avons été prévenus.</p>
        <p className="text-[14px] opacity-70">Something went wrong. We've been notified.</p>
        <p dir="rtl" className="text-[14px] opacity-70">حدث خطأ. تم إبلاغ الفريق.</p>
        <button type="button" onClick={reset} className="mt-6 min-h-11 rounded-full border border-current px-6 text-[15px] font-medium">
          Réessayer · Retry · إعادة المحاولة
        </button>
      </div>
    </main>
  );
}
