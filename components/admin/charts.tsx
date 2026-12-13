"use client";

/**
 * Minimal chart kit for the admin, following the dataviz spec:
 * single-series columns in one hue (magnitude), ≤24px bars with a 4px rounded
 * data-end, hairline recessive grid, hover tooltip per mark, text in ink tokens
 * (never the series colour), sr-only table view. Two-series parts use the
 * validated --color-s-data-1 / --color-s-data-2 pair with a legend + labels.
 */
import { useState } from "react";

function niceMax(v: number) {
  if (v <= 0) return 1;
  const pow = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / pow;
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10;
  return step * pow;
}

function compact(n: number) {
  if (n >= 1_000_000) return `${+(n / 1_000_000).toFixed(1)}M`;
  if (n >= 10_000) return `${Math.round(n / 1000)}K`;
  return new Intl.NumberFormat("fr-FR", { numberingSystem: "latn" }).format(n);
}

export interface Point {
  label: string;
  value: number;
  /** tooltip title, defaults to label */
  title?: string;
  highlight?: boolean;
}

/** Vertical columns, one series. */
export function ColumnChart({
  data,
  format,
  height = 200,
  caption,
  labelEvery = 1,
}: {
  data: Point[];
  format: (n: number) => string;
  height?: number;
  caption: string;
  labelEvery?: number;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const max = niceMax(Math.max(0, ...data.map((d) => d.value)));
  const ticks = [0, max / 2, max];
  const every = Math.max(labelEvery, Math.ceil(data.length / 7)); // about seven labels fit under a phone chart

  return (
    <figure className="relative">
      <div className="flex" style={{ height }}>
        {/* y-axis */}
        <div className="tabular relative w-12 shrink-0 text-[11px] text-s-ink-3" aria-hidden="true">
          {ticks.map((t) => (
            <span key={t} className="absolute end-2 -translate-y-1/2" style={{ bottom: `${(t / max) * 100}%`, transform: "translateY(50%)" }}>
              {compact(t)}
            </span>
          ))}
        </div>
        {/* plot */}
        <div className="relative flex-1">
          {ticks.map((t) => (
            <div key={t} className="absolute inset-x-0 h-px bg-s-grid" style={{ bottom: `${(t / max) * 100}%` }} aria-hidden="true" />
          ))}
          <div className="absolute inset-0 flex items-end">
            {data.map((d, i) => (
              <div
                key={i}
                className="relative flex h-full flex-1 items-end justify-center"
                onMouseEnter={() => setHover(i)}
                onMouseLeave={() => setHover(null)}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
                tabIndex={0}
                role="img"
                aria-label={`${d.title ?? d.label}: ${format(d.value)}`}
              >
                <div
                  className={`w-[min(24px,60%)] rounded-t-[4px] transition-opacity ${d.highlight ? "bg-s-data-1" : "bg-s-data-1/70"} ${
                    hover !== null && hover !== i ? "opacity-50" : ""
                  }`}
                  style={{ height: `${(d.value / max) * 100}%`, minHeight: d.value > 0 ? 2 : 0 }}
                />
                {hover === i && (
                  <div className="pointer-events-none absolute bottom-full z-10 mb-2 whitespace-nowrap rounded-[8px] border border-s-line bg-s-raised px-2.5 py-1.5 text-center shadow-[0_8px_20px_-8px_rgb(0_0_0/0.4)]">
                    <p className="text-[11px] text-s-ink-3">{d.title ?? d.label}</p>
                    <p className="tabular text-[13px] font-medium text-s-ink">{format(d.value)}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
      {/* x-axis */}
      <div className="ms-12 mt-2 flex text-[11px] text-s-ink-3" aria-hidden="true">
        {data.map((d, i) => (
          <span key={i} className={`flex min-w-0 flex-1 justify-center whitespace-nowrap ${d.highlight ? "font-medium text-s-ink-2" : ""}`}>
            {i % every === 0 ? d.label : ""}
          </span>
        ))}
      </div>
      <figcaption className="sr-only">{caption}</figcaption>
      {/* a table ignores the 1px size of sr-only and would widen the page: the wrapper takes it */}
      <div className="sr-only">
        <table>
        <caption>{caption}</caption>
        <tbody>
          {data.map((d, i) => (
            <tr key={i}>
              <th scope="row">{d.title ?? d.label}</th>
              <td>{format(d.value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </figure>
  );
}

/** Ranked horizontal bars (magnitude, one hue) with the value at the tip. */
export function BarList({
  data,
  format,
  caption,
}: {
  data: { label: string; value: number; sub?: string }[];
  format: (n: number) => string;
  caption: string;
}) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <ul className="flex flex-col gap-3" aria-label={caption}>
      {data.map((d) => (
        <li key={d.label} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1">
          <span className="truncate text-[14px] text-s-ink">{d.label}</span>
          <span className="tabular text-[13px] text-s-ink-2">
            {format(d.value)}
            {d.sub && <span className="ms-2 text-s-ink-3">{d.sub}</span>}
          </span>
          <span className="col-span-2 h-2 overflow-hidden rounded-full bg-s-grid" aria-hidden="true">
            <span className="block h-full rounded-full bg-s-data-1" style={{ width: `${(d.value / max) * 100}%` }} />
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Part-to-whole of exactly two parts: 100% bar with a 2px surface gap, legend + labels. */
export function SplitBar({
  a,
  b,
  format,
}: {
  a: { label: string; value: number };
  b: { label: string; value: number };
  format: (n: number) => string;
}) {
  const total = a.value + b.value || 1;
  const pa = Math.round((a.value / total) * 100);
  return (
    <div>
      <div className="flex h-3 gap-[2px] overflow-hidden rounded-full" role="img" aria-label={`${a.label} ${pa}%, ${b.label} ${100 - pa}%`}>
        {a.value > 0 && <span className="h-full rounded-s-full bg-s-data-1" style={{ width: `${pa}%` }} />}
        {b.value > 0 && <span className="h-full flex-1 rounded-e-full bg-s-data-2" />}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-[13px]">
        {[
          { ...a, cls: "bg-s-data-1", pct: pa },
          { ...b, cls: "bg-s-data-2", pct: 100 - pa },
        ].map((p) => (
          <li key={p.label} className="flex items-center gap-2">
            <span className={`h-2.5 w-2.5 rounded-full ${p.cls}`} aria-hidden="true" />
            <span className="text-s-ink-2">{p.label}</span>
            <span className="tabular text-s-ink">{p.pct}%</span>
            <span className="tabular text-s-ink-3">· {format(p.value)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Hero number tile  -  not a chart. */
export function StatTile({
  label,
  value,
  trend,
  hint,
}: {
  label: string;
  value: string;
  trend?: number | null;
  hint?: string;
}) {
  const up = (trend ?? 0) >= 0;
  return (
    <div className="a-rise min-w-0 rounded-[16px] border border-s-line bg-s-surface p-5 max-[359px]:p-3.5">
      <p className="s-label !text-[10px] text-s-ink-3">{label}</p>
      <p className="tabular font-dish mt-3 text-[28px] leading-none max-[359px]:text-[22px] sm:text-[38px]">{value}</p>
      {(trend !== undefined && trend !== null) || hint ? (
        <p className="mt-3 flex items-center gap-1.5 text-[12px] text-s-ink-3">
          {trend !== undefined && trend !== null && (
            <span className={`tabular inline-flex items-center gap-0.5 font-medium ${up ? "text-s-free" : "text-s-danger"}`}>
              <span aria-hidden="true">{up ? "↑" : "↓"}</span>
              {Math.abs(Math.round(trend))}%
            </span>
          )}
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/**
 * Weekday x hour heat grid, one hue light to dark (magnitude). 2px gaps, 4px cells,
 * hover/focus readout line, native titles and an sr-only table for screen readers.
 */
export function HeatGrid({
  grid,
  rowLabels,
  fromHour,
  toHour,
  readout,
  legend,
  caption,
}: {
  /** grid[row][hour] = count */
  grid: number[][];
  rowLabels: string[];
  fromHour: number;
  toHour: number;
  readout: (row: string, hour: number, value: number) => string;
  legend: { less: string; more: string };
  caption: string;
}) {
  const [hover, setHover] = useState<{ r: number; h: number } | null>(null);
  const hours = Array.from({ length: toHour - fromHour + 1 }, (_, i) => fromHour + i);
  const max = Math.max(1, ...grid.flat());
  const shade = (v: number) => (v <= 0 ? "var(--color-s-grid)" : `color-mix(in srgb, var(--color-s-data-1) ${Math.round(18 + 82 * (v / max))}%, var(--color-s-surface))`);
  const active = hover ? readout(rowLabels[hover.r], hover.h, grid[hover.r][hover.h]) : null;

  return (
    <figure>
      <div role="img" aria-label={caption} className="overflow-x-auto pb-1">
        <div className="grid min-w-[34rem] gap-[2px]" style={{ gridTemplateColumns: `3.25rem repeat(${hours.length}, minmax(0, 1fr))` }}>
          <span aria-hidden="true" />
          {hours.map((h) => (
            <span key={h} aria-hidden="true" className="tabular pb-1 text-center text-[10px] text-s-ink-3">
              {h % 2 === 0 ? h : ""}
            </span>
          ))}
          {rowLabels.map((label, r) => (
            <div key={label} className="contents">
              <span aria-hidden="true" className="flex items-center pe-2 text-[12px] text-s-ink-3">
                {label}
              </span>
              {hours.map((h) => {
                const v = grid[r][h];
                return (
                  <span
                    key={h}
                    tabIndex={v > 0 ? 0 : -1}
                    title={readout(label, h, v)}
                    onMouseEnter={() => setHover({ r, h })}
                    onMouseLeave={() => setHover(null)}
                    onFocus={() => setHover({ r, h })}
                    onBlur={() => setHover(null)}
                    className="h-7 rounded-[4px] outline-offset-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-s-ink"
                    style={{ background: shade(v) }}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>
      <figcaption className="mt-3 flex min-h-5 flex-wrap items-center justify-between gap-3 text-[12px]">
        <span className="tabular text-s-ink-2" aria-live="polite">
          {active}
        </span>
        <span className="flex items-center gap-2 text-s-ink-3" aria-hidden="true">
          {legend.less}
          {[0, 0.25, 0.5, 0.75, 1].map((p) => (
            <span key={p} className="h-3 w-5 rounded-[3px]" style={{ background: shade(p * max || 0) }} />
          ))}
          {legend.more}
        </span>
      </figcaption>
      {/* a table ignores the 1px size of sr-only and would widen the page: the wrapper takes it */}
      <div className="sr-only">
        <table>
        <caption>{caption}</caption>
        <tbody>
          {rowLabels.map((label, r) => (
            <tr key={label}>
              <th scope="row">{label}</th>
              {hours.map((h) => (
                <td key={h}>{`${h}h: ${grid[r][h]}`}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </figure>
  );
}
