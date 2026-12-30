import { useState } from "react";
import { Bug } from "lucide-react";
import { findEgg, useEggs } from "@/lib/eggs";

const spots = [
  { x: "0%", flip: -18 },
  { x: "-340%", flip: 200 },
  { x: "-120%", flip: 24 },
  { x: "-560%", flip: 170 },
];

/**
 * Crawls out somewhere new once the skyline has been explored. It runs from a mouse three
 * times, then holds still. A tap or key press always catches it.
 */
export function SkylineBug() {
  const [start] = useState(() => Math.floor(Math.random() * spots.length));
  const [dodges, setDodges] = useState(0);
  const caught = useEggs().found.includes("bug");
  if (caught) return null;
  const { x, flip } = spots[(start + dodges) % spots.length]!;

  return (
    <button
      type="button"
      aria-label="Catch the bug"
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse") setDodges((count) => Math.min(count + 1, 3));
      }}
      onClick={() => findEgg("bug")}
      className="bug absolute right-4 top-2 z-10 flex h-11 w-11 items-center justify-center text-slate-500 hover:text-amber-400"
      style={{ transform: `translateX(${x}) rotate(${flip}deg)` }}
    >
      <Bug size={18} strokeWidth={1.5} />
    </button>
  );
}
