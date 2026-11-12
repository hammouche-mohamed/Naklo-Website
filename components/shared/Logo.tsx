/** Naklo logo, from the brand files in /public/brand (burnt orange, transparent background). */
const WORD_RATIO = 260 / 84; // naklo-wordmark.png
const MARK_RATIO = 149 / 135; // naklo-icon.png

interface LogoProps {
  /** rendered height in px */
  height?: number;
  className?: string;
}

/** The word "Naklo". */
export function LogoWordmark({ height = 28, className = "" }: LogoProps) {
  return (
    <img
      src="/brand/naklo-wordmark.png"
      alt="Naklo"
      width={Math.round(height * WORD_RATIO)}
      height={height}
      draggable={false}
      className={`block shrink-0 select-none ${className}`}
    />
  );
}

interface FullProps extends LogoProps {
  /** hide the tagline on phones, where the header has no room for it */
  taglineFromSm?: boolean;
}

/**
 * The N, "Naklo" and the tagline together. The tagline is real text (crisp at any size, in the page font)
 * rather than part of the picture, so it stays readable in headers.
 */
export function LogoFull({ height = 48, className = "", taglineFromSm = false }: FullProps) {
  return (
    <span className={`flex shrink-0 items-center gap-[0.14em] ${className}`} style={{ fontSize: height }} aria-label="Naklo, L'QR 9oddamak, wach rak testanna" role="img">
      <img src="/brand/naklo-icon.png" alt="" width={Math.round(height * MARK_RATIO)} height={height} draggable={false} className="block shrink-0 select-none" />
      <span className="flex min-w-0 flex-col" style={{ gap: height * 0.04 }} aria-hidden="true">
        <img src="/brand/naklo-wordmark.png" alt="" width={Math.round(height * 0.69 * WORD_RATIO)} height={Math.round(height * 0.69)} draggable={false} className="block select-none" />
        <span
          className={`whitespace-nowrap font-semibold leading-none tracking-[0.005em] text-s-accent ${taglineFromSm ? "hidden sm:block" : ""}`}
          style={{ fontSize: Math.max(9, height * 0.2), paddingInlineStart: height * 0.05 }}
        >
          L&apos;QR 9oddamak, wach rak testanna
        </span>
      </span>
    </span>
  );
}
