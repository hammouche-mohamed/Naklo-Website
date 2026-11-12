import { Fragment } from "react";

/**
 * Renders copy where *starred words* are the heading's keyword: italic serif in
 * the third colour (deep olive, `.kw`). Plain strings pass through untouched.
 */
export default function Kw({ text }: { text: string }) {
  const parts = text.split(/\*([^*]+)\*/g);
  if (parts.length === 1) return <>{text}</>;
  return (
    <>
      {parts.map((p, i) =>
        i % 2 ? (
          <em key={i} className="kw">
            {p}
          </em>
        ) : (
          <Fragment key={i}>{p}</Fragment>
        )
      )}
    </>
  );
}
