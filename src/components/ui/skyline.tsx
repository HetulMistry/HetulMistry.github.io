import { memo, useEffect, useMemo, useRef, useState } from "react";
import { format, parseISO } from "date-fns";
import { RotateCcw } from "lucide-react";
import { SkylineBug } from "@/components/eggs/SkylineBug";
import { findEgg } from "@/lib/eggs";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import type { Activity } from "@/components/ui/contribution-graph";

const WEEK = 20;
const FACE = 16;
const DAY_X = 8;
const DAY_Y = 10;
const DEEP_X = 6;
const DEEP_Y = 8;
const TALLEST = 118;
const GROUND = TALLEST + DAY_Y * 7 + 6;
const HEIGHT = GROUND + 4;
/** Construction speed: each day breaks ground this long after the one before. */
const DAY_MS = 6;
const RISE_MS = 520;
/** Different days, buildings and filters to try before the bug crawls out. */
const CURIOUS = 12;

interface Lot {
  day: Activity;
  index: number;
  week: number;
  back: number;
  x: number;
  y: number;
  h: number;
}

interface Span {
  id: string;
  from: number;
  to: number;
  text: string;
}

const longDate = (date: string) => format(parseISO(date), "MMM d, yyyy");
const plural = (count: number, noun: string) =>
  `${count.toLocaleString("en")} ${noun}${count === 1 ? "" : "s"}`;

/** Two columns of windows down the front face, with a few left dark. */
function windowsPath({ x, y, h, index }: Lot) {
  const rows = Math.max(1, Math.floor((h - 3) / 8));
  let path = "";
  for (let row = 0; row < rows; row++)
    for (let column = 0; column < 2; column++)
      if (rows === 1 || (index * 7 + row * 5 + column * 3) % 6)
        path += `M${x + 3 + column * 6.5} ${y - h + 3 + row * 8}h3.5v4h-3.5z`;
  return path;
}

const Building = memo(function Building({
  lot,
  active,
  dim,
  lit,
  glowDelay,
}: {
  lot: Lot;
  active: boolean;
  dim: boolean;
  lit: boolean;
  glowDelay: number;
}) {
  const { day, index, x, y, h } = lot;
  const top = y - h;
  const slab = (at: number) => `M${x} ${at}l${DEEP_X} ${-DEEP_Y}h${FACE}l${-DEEP_X} ${DEEP_Y}z`;
  return (
    <g
      data-date={day.date}
      data-index={index}
      data-level={day.level}
      data-active={active || undefined}
      data-dim={dim || undefined}
    >
      <path className="lot" d={slab(y)} />
      {h > 0 && (
        <g
          className="tower"
          style={{ transformOrigin: `${x}px ${y}px`, animationDelay: `${index * DAY_MS}ms` }}
        >
          <path className="side" d={`M${x + FACE} ${y}V${top}l${DEEP_X} ${-DEEP_Y}V${y - DEEP_Y}z`} />
          <path className="front" d={`M${x} ${top}h${FACE}V${y}H${x}z`} />
          <path className="top" d={slab(top)} />
          {lit && (
            <path className="lights" d={windowsPath(lot)} style={{ animationDelay: `${glowDelay}ms` }} />
          )}
        </g>
      )}
    </g>
  );
});

function survey(data: Activity[]) {
  const offset = data.length ? new Date(`${data[0]!.date}T00:00:00Z`).getUTCDay() : 0;
  const max = Math.max(1, ...data.map((day) => day.count));
  const lots: Lot[] = data.map((day, index) => {
    const week = Math.floor((index + offset) / 7);
    const back = 6 - ((index + offset) % 7);
    return {
      day,
      index,
      week,
      back,
      x: week * WEEK + back * DAY_X,
      y: GROUND - back * DAY_Y,
      h: day.count ? Math.round(8 + Math.sqrt(day.count / max) * (TALLEST - 8)) : 0,
    };
  });

  const months: (Span & { x: number; label: string })[] = [];
  const totals: number[] = [];
  let sum = 0;
  let tallest = 0;
  let run = 0;
  let streak = { from: 0, to: -1 };
  data.forEach((day, index) => {
    sum += day.count;
    totals.push(sum);
    if (day.count > data[tallest]!.count) tallest = index;
    run = day.count ? run + 1 : 0;
    if (run > streak.to - streak.from + 1) streak = { from: index - run + 1, to: index };
    if (day.date.endsWith("-01")) {
      const month = day.date.slice(0, 7);
      const days = data.filter((other) => other.date.startsWith(month));
      const count = days.reduce((all, other) => all + other.count, 0);
      const busy = days.filter((other) => other.count).length;
      const name = format(parseISO(day.date), "MMMM yyyy");
      months.push({
        id: month,
        from: index,
        to: index + days.length - 1,
        x: lots[index]!.week * WEEK,
        label: name.slice(0, 3),
        text: count
          ? `${plural(count, "contribution")} in ${name}, across ${plural(busy, "day")}.`
          : `A quiet ${name}. Nothing went up.`,
      });
    }
  });

  const highlights: (Span & { label: string })[] = [];
  if (sum > 0) {
    const best = data[tallest]!;
    const length = streak.to - streak.from + 1;
    highlights.push({
      id: "busiest",
      label: "Busiest day",
      from: tallest,
      to: tallest,
      text: `${plural(best.count, "contribution")} on ${longDate(best.date)}, the tallest building in town.`,
    });
    highlights.push({
      id: "streak",
      label: "Longest streak",
      ...streak,
      text:
        length === 1
          ? `One day, ${longDate(data[streak.from]!.date)}.`
          : `${length} days in a row, ${longDate(data[streak.from]!.date)} to ${longDate(data[streak.to]!.date)}.`,
    });
  }

  return {
    lots,
    // Painter's order: the far row first, then left to right.
    painted: [...lots].sort((a, b) => b.back - a.back || a.week - b.week),
    months,
    highlights,
    totals,
    total: sum,
    tallest: sum > 0 ? tallest : -1,
    width: Math.ceil((data.length + offset) / 7) * WEEK + 7 * DAY_X,
  };
}

/**
 * Contributions as a city: one lot per day, one block per week, one building per busy day.
 * It builds itself in date order the first time it is seen, then answers to mouse, touch and keys.
 */
export function Skyline({ data, period }: { data: Activity[]; period: string }) {
  const city = useMemo(() => survey(data), [data]);
  const reduced = useMediaQuery("(prefers-reduced-motion: reduce)");
  const [run, setRun] = useState(0);
  const [phase, setPhase] = useState<"waiting" | "building" | "built">("waiting");
  const [active, setActive] = useState<number | null>(null);
  const [spanId, setSpanId] = useState<string | null>(null);
  const [lit, setLit] = useState<ReadonlySet<number>>(new Set());
  const [glowFrom, setGlowFrom] = useState<number | null>(null);
  const [bugOut, setBugOut] = useState(false);
  const explored = useRef(new Set<string>());
  const plot = useRef<HTMLDivElement>(null);
  const counter = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (phase !== "waiting" || !plot.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) setPhase("building");
      },
      { threshold: 0.4 },
    );
    observer.observe(plot.current);
    return () => observer.disconnect();
  }, [phase]);

  // The count climbs with the buildings. Written straight to the DOM so 371 lots stay put.
  useEffect(() => {
    if (phase !== "building") return;
    if (reduced) {
      setPhase("built");
      return;
    }
    const start = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      const at = Math.floor((now - start) / DAY_MS);
      if (counter.current)
        counter.current.textContent = (
          city.totals[Math.max(0, Math.min(at, city.totals.length - 1))] ?? 0
        ).toLocaleString("en");
      if (now - start < city.totals.length * DAY_MS + RISE_MS) frame = requestAnimationFrame(tick);
      else setPhase("built");
    });
    return () => cancelAnimationFrame(frame);
  }, [phase, run, reduced, city]);

  const span = [...city.months, ...city.highlights].find((item) => item.id === spanId);
  const buildings = city.lots.filter((lot) => lot.h > 0);
  const allLit = buildings.length > 0 && buildings.every((lot) => lit.has(lot.index));
  const picked = active === null ? undefined : city.lots[active];
  const describe = (lot: Lot) => `${plural(lot.day.count, "contribution")} on ${longDate(lot.day.date)}`;

  const explore = (what: string) => {
    explored.current.add(what);
    if (explored.current.size >= CURIOUS) setBugOut(true);
  };
  const visit = (index: number | null) => {
    setActive(index);
    if (index !== null) explore(`day ${index}`);
  };

  const press = (index: number) => {
    if (!city.lots[index]?.h) return;
    explore(`press ${index}`);
    if (index === city.tallest) {
      // The tallest building holds the switch for the whole city.
      setGlowFrom(index);
      setLit(allLit ? new Set() : new Set(buildings.map((lot) => lot.index)));
      if (!allLit) findEgg("lights");
      return;
    }
    setGlowFrom(null);
    setLit((before) => {
      const next = new Set(before);
      if (!next.delete(index)) next.add(index);
      return next;
    });
  };

  const indexAt = (element: Element | null) => {
    const lot = element?.closest("[data-index]");
    return lot && plot.current?.contains(lot) ? Number(lot.getAttribute("data-index")) : null;
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    const last = city.lots.length - 1;
    const at = active ?? last;
    const next = {
      ArrowLeft: at - 1,
      ArrowDown: at - 1,
      ArrowRight: at + 1,
      ArrowUp: at + 1,
      PageDown: at - 7,
      PageUp: at + 7,
      Home: 0,
      End: last,
    }[event.key];
    if (next !== undefined) visit(Math.max(0, Math.min(last, next)));
    else if (event.key === "Enter" || event.key === " ") press(at);
    else if (event.key === "Escape") setActive(null);
    else return;
    event.preventDefault();
  };

  const toggleSpan = (id: string) => {
    setSpanId((now) => (now === id ? null : id));
    explore(id);
  };
  const left = picked ? ((picked.x + FACE / 2 + DEEP_X / 2) / city.width) * 100 : 0;

  return (
    <>
      {bugOut && <SkylineBug />}
      <div className="relative">
        <div
          ref={plot}
          role="slider"
          tabIndex={0}
          aria-label="Contributions by day, drawn as a skyline"
          aria-valuemin={0}
          aria-valuemax={Math.max(0, city.lots.length - 1)}
          aria-valuenow={active ?? Math.max(0, city.lots.length - 1)}
          aria-valuetext={
            picked ? describe(picked) : `${plural(city.total, "contribution")} in the last ${period}`
          }
          className="skyline-plot"
          onKeyDown={onKeyDown}
          onBlur={() => setActive(null)}
          onPointerDown={(event) => visit(indexAt(event.target as Element))}
          onPointerMove={(event) =>
            // A touch stays bound to where it began, so look up what is under the finger.
            visit(
              indexAt(
                event.pointerType === "mouse"
                  ? (event.target as Element)
                  : document.elementFromPoint(event.clientX, event.clientY),
              ),
            )
          }
          onPointerLeave={(event) => {
            if (event.pointerType === "mouse") setActive(null);
          }}
          onClick={(event) => {
            const index = indexAt(event.target as Element);
            if (index !== null) press(index);
          }}
        >
          <svg
            key={run}
            viewBox={`0 0 ${city.width} ${HEIGHT}`}
            className="skyline block h-auto w-full"
            data-phase={phase}
            data-night={allLit || undefined}
            aria-hidden
          >
            {city.painted.map((lot) => (
              <Building
                key={lot.day.date}
                lot={lot}
                active={lot.index === active}
                dim={span !== undefined && (lot.index < span.from || lot.index > span.to)}
                lit={lit.has(lot.index)}
                glowDelay={
                  glowFrom === null ? 0 : Math.abs(lot.week - city.lots[glowFrom]!.week) * 28
                }
              />
            ))}
          </svg>
        </div>

        {picked && (
          <div
            role="tooltip"
            className="pointer-events-none absolute z-50 rounded-md border border-white/10 bg-dark-900/95 px-3 py-1.5 font-sans text-xs whitespace-nowrap text-slate-200 shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_12px_28px_-8px_rgba(0,0,0,0.75)]"
            style={{
              left: `${left}%`,
              top: `${((picked.y - picked.h - DEEP_Y) / HEIGHT) * 100}%`,
              // Shifting by its own share of the width keeps it inside both edges.
              transform: `translate(-${left}%, calc(-100% - 6px))`,
            }}
          >
            {describe(picked)}
          </div>
        )}
      </div>

      <div className="relative h-9" role="group" aria-label="Show one month">
        {city.months.map((month) => (
          <button
            key={month.id}
            type="button"
            aria-label={format(parseISO(`${month.id}-01`), "MMM yyyy")}
            aria-pressed={spanId === month.id}
            onClick={() => toggleSpan(month.id)}
            className="skyline-month absolute top-0 h-9 pr-2 text-left text-xs"
            style={{ left: `${(month.x / city.width) * 100}%` }}
          >
            {month.label}
          </button>
        ))}
      </div>

      <div className="mt-4 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <p className="min-h-12 max-w-xl text-sm leading-6 text-slate-400 lg:min-h-0" aria-live="polite">
          {span ? (
            span.text
          ) : (
            <span key="total">
              <span ref={counter} aria-live="off" className="tabular-nums text-slate-200">
                {city.total.toLocaleString("en")}
              </span>{" "}
              contributions in the last {period}. Each building is a day, and taller means busier.
            </span>
          )}
        </p>
        <div className="flex flex-wrap gap-2">
          {city.highlights.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={spanId === item.id}
              onClick={() => toggleSpan(item.id)}
              className="key h-10 px-3 text-sm"
            >
              {item.label}
            </button>
          ))}
          {!reduced && (
            <button
              type="button"
              onClick={() => {
                setSpanId(null);
                setRun((value) => value + 1);
                setPhase("building");
              }}
              className="key h-10 px-3 text-sm"
            >
              <RotateCcw size={14} aria-hidden /> Rebuild
            </button>
          )}
        </div>
      </div>
    </>
  );
}
