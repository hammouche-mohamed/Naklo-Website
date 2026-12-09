/**
 * Naklo logo, from the brand files in /public/brand (burnt orange, transparent background).
 * The three files are trimmed (no empty margin), so a logo of a given height is really that height and the pieces line up.
 * If you replace one, keep it trimmed (no empty margin) and update the sizes here and in lib/brandIcon.tsx:
 */
const MARK_RATIO = 1080 / 967; // naklo-icon.png               the N with the fork
const WORD_RATIO = 2626 / 751; // naklo-wordmark.png            "Naklo"
const FULL_RATIO = 2626 / 1007; // naklo-full-wordmark.png       "Naklo" with the tagline under it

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
  /** on phones show only the word "Naklo" (the tagline would be too small to read in a narrow header) */
  taglineFromSm?: boolean;
}

/** The N, then "Naklo" with the tagline under it (all from the brand pictures). */
export function LogoFull({ height = 48, className = "", taglineFromSm = false }: FullProps) {
  const wordH = height * 0.72; // the word alone, vertically centred next to the N, when the tagline is hidden
  return (
    <span dir="ltr" className={`flex shrink-0 items-center ${className}`} style={{ gap: height * 0.16 }} aria-label="Naklo, L'QR 9oddamak, wach rak testanna" role="img">
      <img src="/brand/naklo-icon.png" alt="" width={Math.round(height * MARK_RATIO)} height={height} draggable={false} className="block shrink-0 select-none" />
      {taglineFromSm && <img src="/brand/naklo-wordmark.png" alt="" width={Math.round(wordH * WORD_RATIO)} height={Math.round(wordH)} draggable={false} className="block select-none sm:hidden" />}
      <img
        src="/brand/naklo-full-wordmark.png"
        alt=""
        width={Math.round(height * FULL_RATIO)}
        height={height}
        draggable={false}
        className={`block select-none ${taglineFromSm ? "hidden sm:block" : ""}`}
      />
    </span>
  );
}
