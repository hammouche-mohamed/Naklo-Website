"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/** Re-runs a soft fade each time the route changes. Opacity only, so fixed bars inside keep working. */
export default function PageFade({ children, className = "" }: { children: ReactNode; className?: string }) {
  const pathname = usePathname();
  return (
    <div key={pathname} className={`page-in ${className}`}>
      {children}
    </div>
  );
}
