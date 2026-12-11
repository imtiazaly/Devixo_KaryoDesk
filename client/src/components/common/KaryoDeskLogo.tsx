import React from "react";

interface KaryoDeskLogoProps {
  size?: "sm" | "md" | "lg" | "xl";
  showWordmark?: boolean;
  className?: string;
  badge?: string;
}

const sizeMap = {
  sm: { icon: 22, text: "text-sm", gap: "gap-2" },
  md: { icon: 28, text: "text-base", gap: "gap-2.5" },
  lg: { icon: 38, text: "text-xl", gap: "gap-3" },
  xl: { icon: 50, text: "text-2xl", gap: "gap-3.5" },
};

export const KaryoDeskLogo: React.FC<KaryoDeskLogoProps> = ({
  size = "md",
  showWordmark = true,
  className = "",
  badge,
}) => {
  const currentSize = sizeMap[size];
  const px = currentSize.icon;

  return (
    <div
      className={`inline-flex items-center ${currentSize.gap} ${className} select-none`}
    >
      {/* ── Premium 3D Isometric 'K' Emblem ── */}
      <div
        className="relative shrink-0 flex items-center justify-center rounded-xl bg-gradient-to-b from-zinc-900 via-zinc-950 to-black p-1 border border-indigo-500/35 shadow-lg shadow-indigo-500/15"
        style={{ width: px + 8, height: px + 8 }}
      >
        {/* Ambient 3D Glow */}
        <div className="absolute inset-0 rounded-xl bg-indigo-500/20 blur-md -z-10" />

        <svg
          width={px}
          height={px}
          viewBox="0 0 32 32"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            {/* Left 3D Pillar Front Face */}
            <linearGradient
              id="kd-pillar-front"
              x1="5"
              y1="4"
              x2="12"
              y2="28"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#a5b4fc" />
              <stop offset="50%" stopColor="#6366f1" />
              <stop offset="100%" stopColor="#3730a3" />
            </linearGradient>

            {/* Left Pillar 3D Bevel Edge */}
            <linearGradient
              id="kd-pillar-side"
              x1="11"
              y1="5"
              x2="13.5"
              y2="27"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#4338ca" />
              <stop offset="100%" stopColor="#1e1b4b" />
            </linearGradient>

            {/* Upper Wing (Luminous Violet to Cyan) */}
            <linearGradient
              id="kd-wing-top"
              x1="12"
              y1="16"
              x2="27"
              y2="5"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#a855f7" />
              <stop offset="55%" stopColor="#6366f1" />
              <stop offset="100%" stopColor="#22d3ee" />
            </linearGradient>

            {/* Lower Wing (Deep Indigo to Electric Sky) */}
            <linearGradient
              id="kd-wing-bottom"
              x1="12"
              y1="16"
              x2="27"
              y2="27"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#312e81" />
              <stop offset="55%" stopColor="#4f46e5" />
              <stop offset="100%" stopColor="#38bdf8" />
            </linearGradient>

            {/* Soft 3D Glow Filter */}
            <filter id="kd-glow" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="0.7" result="blur" />
              <feComposite in="SourceGraphic" in2="blur" operator="over" />
            </filter>
          </defs>

          {/* 1. 3D Pillar Side Depth */}
          <path
            d="M 10.5 5.5 L 13 7 L 13 25 L 10.5 26.5 Z"
            fill="url(#kd-pillar-side)"
          />

          {/* 2. Left Vertical Pillar (Front Face) */}
          <path
            d="M 5 7 C 5 5.6 6.1 4.5 7.5 4.5 L 10.2 4.5 C 11 4.5 11.5 5 11.5 5.8 L 11.5 26.2 C 11.5 27 11 27.5 10.2 27.5 L 7.5 27.5 C 6.1 27.5 5 26.4 5 25 Z"
            fill="url(#kd-pillar-front)"
          />

          {/* 3. Lower 'K' Wing (Behind upper fold for 3D overlap) */}
          <path
            d="M 12.2 16.2 L 17.5 13.8 L 26.6 25 C 27.3 25.9 26.7 27.3 25.5 27.3 L 21.8 27.3 C 21 27.3 20.3 26.9 19.8 26.3 L 12.2 16.2 Z"
            fill="url(#kd-wing-bottom)"
          />

          {/* 4. Upper 'K' Wing (Luminous 3D Foreground Ribbon) */}
          <path
            d="M 11.5 16.2 L 20.2 5.4 C 20.7 4.8 21.4 4.5 22.1 4.5 L 25.6 4.5 C 26.8 4.5 27.4 5.9 26.6 6.8 L 16.8 18.4 C 16 19.3 14.6 19.3 13.7 18.4 L 11.5 16.2 Z"
            fill="url(#kd-wing-top)"
            filter="url(#kd-glow)"
          />

          {/* 5. Specular 3D Highlight Edge on Top Wing */}
          <path
            d="M 21.2 5.2 L 25.4 5.2"
            stroke="#e0f2fe"
            strokeWidth="0.9"
            strokeLinecap="round"
            opacity="0.7"
          />

          {/* 6. Luminous Core Vertex Node */}
          <polygon
            points="14.5,14.2 16.8,16.2 14.5,18.2 12.6,16.2"
            fill="#ffffff"
            opacity="0.9"
          />
        </svg>
      </div>

      {/* ── Brand Wordmark ── */}
      {showWordmark && (
        <div className="flex items-center gap-2">
          <span
            className={`font-bold tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-white via-zinc-200 to-indigo-300 ${currentSize.text}`}
          >
            KaryoDesk
          </span>
          {badge && (
            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-indigo-950/60 text-indigo-300 border border-indigo-500/30">
              {badge}
            </span>
          )}
        </div>
      )}
    </div>
  );
};
