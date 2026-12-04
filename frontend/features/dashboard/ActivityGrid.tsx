"use client";

import { useEffect, useRef } from "react";
import type { Attempt } from "@/lib/schemas";
import { dayKey } from "./stats";

const WEEKS = 52;
const CELL = 11;
const GAP = 3;
const LEFT = 28;
const TOP = 16;
const DAY_LABELS = ["", "Mon", "", "Wed", "", "Fri", ""];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** GitHub-style grid: a year of weeks, one cell per day, shade = attempts that day. */
export function ActivityGrid({ attempts }: { attempts: Attempt[] }) {
  // On narrow screens the year scrolls sideways; start at the latest weeks, not last year's.
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, []);

  const counts = new Map<string, number>();
  for (const a of attempts) {
    const k = dayKey(new Date(a.submittedAt));
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const start = new Date(today);
  start.setDate(today.getDate() - today.getDay() - (WEEKS - 1) * 7);

  const cells: { x: number; y: number; date: Date; n: number }[] = [];
  const monthLabels: { x: number; label: string }[] = [];
  for (let w = 0; w < WEEKS; w++) {
    const weekStart = new Date(start);
    weekStart.setDate(start.getDate() + w * 7);
    // Label a column when a new month starts inside it
    if (weekStart.getDate() <= 7 && w > 0) monthLabels.push({ x: w, label: MONTHS[weekStart.getMonth()]! });
    for (let d = 0; d < 7; d++) {
      const date = new Date(weekStart);
      date.setDate(weekStart.getDate() + d);
      if (date > today) continue;
      cells.push({ x: w, y: d, date, n: counts.get(dayKey(date)) ?? 0 });
    }
  }

  const activeDays = cells.filter((c) => c.n > 0).length;
  const width = LEFT + WEEKS * (CELL + GAP);
  const height = TOP + 7 * (CELL + GAP);
  const opacity = (n: number) => (n === 1 ? 0.4 : n === 2 ? 0.65 : n < 5 ? 0.85 : 1);

  return (
    <figure>
      <div ref={scroller} className="overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full min-w-[640px]"
          role="img"
          aria-label={`Activity over the last year: ${activeDays} active days`}
        >
          {monthLabels.map((m) => (
            <text key={m.x} x={LEFT + m.x * (CELL + GAP)} y={10} fontSize="9" fill="var(--ink-muted)">
              {m.label}
            </text>
          ))}
          {DAY_LABELS.map((l, i) =>
            l ? (
              <text key={i} x={0} y={TOP + i * (CELL + GAP) + CELL - 2} fontSize="9" fill="var(--ink-muted)">
                {l}
              </text>
            ) : null,
          )}
          {cells.map((c) => {
            const x = LEFT + c.x * (CELL + GAP);
            const y = TOP + c.y * (CELL + GAP);
            return (
              <g key={dayKey(c.date)}>
                <rect x={x} y={y} width={CELL} height={CELL} rx={2} fill="var(--rule)" />
                {c.n > 0 && (
                  <rect x={x} y={y} width={CELL} height={CELL} rx={2} fill="var(--accent)" opacity={opacity(c.n)} />
                )}
                <title>{`${c.date.toDateString()}: ${c.n} quiz${c.n === 1 ? "" : "zes"}`}</title>
              </g>
            );
          })}
        </svg>
      </div>
      <figcaption className="mt-2 flex items-center justify-between font-mono text-xs text-ink-muted">
        <span>
          {activeDays} active day{activeDays === 1 ? "" : "s"} in the last year
        </span>
        <span className="flex items-center gap-1" aria-hidden>
          Less
          {[0, 1, 2, 3, 5].map((n) => (
            <svg key={n} width="11" height="11">
              <rect width="11" height="11" rx="2" fill="var(--rule)" />
              {n > 0 && <rect width="11" height="11" rx="2" fill="var(--accent)" opacity={opacity(n)} />}
            </svg>
          ))}
          More
        </span>
      </figcaption>
    </figure>
  );
}
