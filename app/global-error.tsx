"use client";

import { useEffect } from "react";
import { reportError } from "@/components/shared/ErrorReporter";

/** The very last safety net: even the root layout crashed. */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => reportError(error.message || "Fatal error", error.stack), [error]);
  return (
    <html lang="fr">
      <body style={{ margin: 0, fontFamily: "system-ui, sans-serif", background: "#f5f2ec", color: "#17130f" }}>
        <main style={{ minHeight: "100dvh", display: "grid", placeItems: "center", textAlign: "center", padding: 24 }}>
          <div style={{ maxWidth: 360 }}>
            <p style={{ fontSize: 36, margin: 0 }}>Oups.</p>
            <p>Un problème est survenu. Nous avons été prévenus.</p>
            <p>Something went wrong. We've been notified.</p>
            <button type="button" onClick={reset} style={{ marginTop: 16, minHeight: 44, borderRadius: 999, border: "1px solid currentColor", padding: "0 24px", background: "none", font: "inherit", cursor: "pointer" }}>
              Réessayer · Retry
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}
