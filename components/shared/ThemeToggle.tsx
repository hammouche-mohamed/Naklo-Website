"use client";

import { useTheme } from "@/lib/theme";

/**
 * Light/dark switch. Unstyled shell: pass sizing/colour classes so it fits
 * the guest header, the staff top bar or the admin sidebar.
 */
export default function ThemeToggle({
  className = "grid h-10 w-10 place-items-center rounded-full",
  labels = { toLight: "Light mode", toDark: "Dark mode" },
}: {
  className?: string;
  labels?: { toLight: string; toDark: string };
}) {
  const { dark, toggle } = useTheme();
  const label = dark ? labels.toLight : labels.toDark;
  return (
    <button type="button" onClick={toggle} aria-label={label} title={label} className={className}>
      <span
        aria-hidden="true"
        className="material-symbols-outlined leading-none"
        style={{ fontSize: 20, fontVariationSettings: "'FILL' 0, 'wght' 300" }}
        suppressHydrationWarning
      >
        {dark ? "light_mode" : "dark_mode"}
      </span>
    </button>
  );
}
