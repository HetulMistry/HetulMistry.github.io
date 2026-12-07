import { useEffect } from "react";
import type { SectionSculptureId } from "@/components/3d/runtime/runtimeStore";

interface Section3DAnchorProps {
  section: SectionSculptureId;
  domId: string;
  label: string;
  className?: string;
}

function emitSection3D(
  section: SectionSculptureId,
  action: "hover" | "leave" | "click",
) {
  window.dispatchEvent(
    new CustomEvent("runtime:section-3d", {
      detail: { section, action },
    }),
  );
}

/**
 * Transparent interactive layout anchor aligned 1:1 with its corresponding
 * 3D sculpture inside the single persistent RuntimeCanvas.
 */
export function Section3DAnchor({
  section,
  domId,
  label,
  className = "",
}: Section3DAnchorProps) {
  useEffect(() => {
    window.dispatchEvent(new Event("runtime:anchor-mount"));
  }, []);

  return (
    <button
      id={domId}
      type="button"
      onMouseEnter={() => emitSection3D(section, "hover")}
      onMouseLeave={() => emitSection3D(section, "leave")}
      onClick={() => emitSection3D(section, "click")}
      aria-label={`${label} interactive 3D element`}
      className={`group relative hidden cursor-pointer items-end justify-center rounded-xl border border-white/6 bg-white/1.5 transition hover:border-white/15 hover:bg-white/3 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-sky-400/50 lg:flex ${className}`}
    >
      {/* Subtle schematic fallback shown only when 3D canvas is inactive */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 hidden items-center justify-center [.runtime-3d-off_&]:flex"
      >
        {section === "about" && (
          <div className="flex items-end gap-1.5 pb-4">
            {[20, 34, 16, 42, 28, 36, 22].map((h, i) => (
              <span
                key={i}
                style={{ height: `${h}px` }}
                className={`w-2 rounded-t-sm transition-transform duration-200 group-hover:scale-y-110 ${i % 3 === 1
                  ? "bg-sky-400/75"
                  : i === 6
                    ? "bg-purple-400/70"
                    : "bg-emerald-400/80"
                  }`}
              />
            ))}
          </div>
        )}
        {section === "skills" && (
          <div className="flex flex-col gap-1.5 pb-4">
            {[
              "border-sky-400/60 bg-sky-400/10",
              "border-emerald-400/60 bg-emerald-400/10",
              "border-purple-400/60 bg-purple-400/10",
              "border-amber-400/60 bg-amber-400/10",
            ].map((cls, i) => (
              <span
                key={i}
                className={`h-2.5 w-24 rounded-sm border transition-transform duration-200 group-hover:scale-x-105 ${cls}`}
              />
            ))}
          </div>
        )}
        {section === "contact" && (
          <div className="flex items-center gap-3 pb-4">
            <span className="h-12 w-3 rounded-sm border border-sky-400/50 bg-transparent" />
            <span className="h-3 w-3 rotate-45 rounded-xs border border-sky-400 bg-sky-400/30 shadow-[0_0_12px_rgba(56,189,248,0.65)]" />
            <span className="h-12 w-3 rounded-sm border border-sky-400/50 bg-transparent" />
          </div>
        )}
      </div>

      <span className="relative z-10 mb-1.5 rounded border border-white/10 bg-[#08090C]/92 px-2 py-0.5 font-mono text-[10px] text-slate-400 opacity-75 transition-opacity duration-150 group-hover:text-slate-200 group-hover:opacity-100">
        {label}
      </span>
    </button>
  );
}
