import { useTheme } from "@/lib/theme";

/**
 * Lightweight SVG representation of the Spatial IDE for mobile viewports,
 * reduced-motion mode, slow connections, or WebGL fallback.
 */
export function RuntimeFallback() {
  const { isLight } = useTheme();
  const panelBg = isLight ? "#f1f5f9" : "#0c1018";
  const statusBg = isLight ? "#e2e8f0" : "#090c12";
  const panelStroke = isLight ? "#94a3b8" : "#334155";
  const gradStart = isLight ? "#ffffff" : "#1e293b";
  const gradEnd = isLight ? "#e2e8f0" : "#090a0d";
  const accent = isLight ? "#0284c7" : "#38BDF8";
  const codeLine = isLight ? "#334155" : "#E5E7EB";

  return (
    <div
      className="surface-card relative overflow-hidden rounded-lg p-5"
      aria-label="RUNTIME Spatial IDE preview"
    >
      <div className="mb-3 flex items-center justify-between border-b border-white/8 pb-2.5 font-mono text-[11px]">
        <span className="text-slate-400">~/hetulmistry/index.tsx</span>
        <span className="text-sky-400">SPATIAL IDE</span>
      </div>

      <svg
        viewBox="0 0 320 156"
        className="w-full"
        role="img"
        aria-label="Layered spatial IDE workspace preview"
      >
        <defs>
          <linearGradient id="rtFrameGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={gradStart} stopOpacity="0.88" />
            <stop offset="100%" stopColor={gradEnd} stopOpacity="0.96" />
          </linearGradient>
        </defs>

        <rect
          x="24"
          y="20"
          width="62"
          height="100"
          rx="4"
          fill={panelBg}
          stroke={panelStroke}
          strokeWidth="1"
        />
        <rect
          x="94"
          y="12"
          width="150"
          height="108"
          rx="4"
          fill="url(#rtFrameGrad)"
          stroke={accent}
          strokeOpacity="0.55"
          strokeWidth="1"
        />
        <rect
          x="252"
          y="22"
          width="40"
          height="96"
          rx="4"
          fill={panelBg}
          stroke={panelStroke}
          strokeWidth="1"
        />
        <line x1="108" y1="32" x2="188" y2="32" stroke="#A78BFA" strokeWidth="3" strokeLinecap="round" />
        <line x1="108" y1="46" x2="212" y2="46" stroke="#34D399" strokeWidth="3" strokeLinecap="round" />
        <line x1="116" y1="62" x2="196" y2="62" stroke={codeLine} strokeOpacity="0.7" strokeWidth="3" strokeLinecap="round" />
        <rect
          x="100"
          y="74"
          width="138"
          height="18"
          rx="3"
          fill={accent}
          fillOpacity="0.16"
          stroke={accent}
          strokeOpacity="0.7"
        />
        <line x1="110" y1="83" x2="216" y2="83" stroke={accent} strokeWidth="3" strokeLinecap="round" />
        <rect
          x="52"
          y="126"
          width="216"
          height="18"
          rx="3"
          fill={statusBg}
          stroke={panelStroke}
          strokeWidth="1"
        />
        <line x1="64" y1="135" x2="174" y2="135" stroke="#10B981" strokeOpacity="0.85" strokeWidth="2.5" strokeLinecap="round" />
      </svg>

      <p className="mt-2 font-mono text-[11px] text-slate-400">
        Scroll down to enter the interactive IDE workspace &amp; terminal.
      </p>
    </div>
  );
}
