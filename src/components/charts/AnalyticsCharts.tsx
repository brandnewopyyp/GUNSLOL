import { useMemo, useState } from 'react';

export interface ViewsSeriesPoint {
  label: string;
  views: number;
  clicks: number;
}

export function ProfileViewsChart({ data }: { data: ViewsSeriesPoint[] }) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const { linePath, areaPath, points, maxVal } = useMemo(() => {
    const safeData = data.length > 0 ? data : [{ label: 'Today', views: 0, clicks: 0 }];
    const maxV = Math.max(4, ...safeData.map((d) => d.views));
    const width = 640;
    const height = 210;
    const padX = 24;
    const padTop = 20;
    const padBottom = 26;
    const usableW = width - padX * 2;
    const usableH = height - padTop - padBottom;

    const pts = safeData.map((d, i) => {
      const x = safeData.length === 1 ? width / 2 : padX + (i / (safeData.length - 1)) * usableW;
      const y = padTop + usableH - (d.views / maxV) * usableH;
      return { x, y, ...d };
    });

    if (pts.length === 1) {
      const p = pts[0];
      return {
        linePath: `M ${padX} ${p.y} L ${width - padX} ${p.y}`,
        areaPath: `M ${padX} ${padTop + usableH} L ${padX} ${p.y} L ${width - padX} ${p.y} L ${width - padX} ${padTop + usableH} Z`,
        points: pts,
        maxVal: maxV,
      };
    }

    let path = `M ${pts[0].x} ${pts[0].y}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const curr = pts[i];
      const next = pts[i + 1];
      const cx = (curr.x + next.x) / 2;
      path += ` C ${cx} ${curr.y}, ${cx} ${next.y}, ${next.x} ${next.y}`;
    }

    const baseLine = padTop + usableH;
    const area = `${path} L ${pts[pts.length - 1].x} ${baseLine} L ${pts[0].x} ${baseLine} Z`;

    return { linePath: path, areaPath: area, points: pts, maxVal: maxV };
  }, [data]);

  const activePoint = hoveredIdx !== null ? points[hoveredIdx] : null;

  return (
    <div className="relative w-full">
      <svg viewBox="0 0 640 210" className="w-full h-52 overflow-visible" role="img" aria-label="Profile views chart">
        <defs>
          <linearGradient id="voidAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#9B87F5" stopOpacity="0.38" />
            <stop offset="100%" stopColor="#9B87F5" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {/* Horizontal subtle grid lines */}
        {[0, 0.5, 1].map((frac, idx) => {
          const y = 20 + (210 - 46) * (1 - frac);
          const val = Math.round(maxVal * frac);
          return (
            <g key={idx}>
              <line x1="24" y1={y} x2="616" y2={y} stroke="#26262E" strokeDasharray="3 3" strokeWidth="1" />
              <text x="4" y={y + 4} fill="#91919E" fontSize="10" className="tabular-nums font-mono">
                {val}
              </text>
            </g>
          );
        })}

        <path d={areaPath} fill="url(#voidAreaGrad)" />
        <path d={linePath} fill="none" stroke="#9B87F5" strokeWidth="2.5" strokeLinecap="round" />

        {/* X axis sparse labels */}
        {points.map((pt, idx) => {
          const showLabel =
            points.length <= 7 || idx === 0 || idx === points.length - 1 || idx === Math.floor(points.length / 2);
          return (
            <g key={pt.label + idx}>
              {showLabel && (
                <text
                  x={pt.x}
                  y={202}
                  textAnchor="middle"
                  fill="#91919E"
                  fontSize="10"
                  className="tabular-nums"
                >
                  {pt.label}
                </text>
              )}
              <circle
                cx={pt.x}
                cy={pt.y}
                r={hoveredIdx === idx ? 5 : 3}
                fill={hoveredIdx === idx ? '#F5F5F7' : '#9B87F5'}
                stroke="#08080B"
                strokeWidth="1.5"
                className="cursor-pointer transition-all"
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
              />
            </g>
          );
        })}
      </svg>

      {activePoint && (
        <div
          className="pointer-events-none absolute top-2 right-3 rounded-lg bg-[#1B1B22] border border-[#26262E] px-3 py-2 text-xs shadow-lg"
        >
          <p className="text-[#91919E]">{activePoint.label}</p>
          <p className="text-[#F5F5F7] font-semibold tabular-nums">
            {activePoint.views.toLocaleString()} views · {activePoint.clicks.toLocaleString()} clicks
          </p>
        </div>
      )}
    </div>
  );
}

export function VisitorDevicesChart({
  desktop,
  mobile,
  tablet,
}: {
  desktop: number;
  mobile: number;
  tablet: number;
}) {
  const total = desktop + mobile + tablet;
  const radius = 52;
  const circumference = 2 * Math.PI * radius;

  const desktopLen = total > 0 ? (desktop / total) * circumference : circumference;
  const mobileLen = total > 0 ? (mobile / total) * circumference : 0;
  const tabletLen = total > 0 ? (tablet / total) * circumference : 0;

  return (
    <div className="flex flex-col items-center justify-center gap-4">
      <div className="relative w-36 h-36 flex items-center justify-center">
        <svg viewBox="0 0 140 140" className="w-full h-full -rotate-90" role="img" aria-label="Visitor device distribution">
          <circle cx="70" cy="70" r={radius} fill="none" stroke="#1B1B22" strokeWidth="18" />
          {total > 0 ? (
            <>
              <circle
                cx="70"
                cy="70"
                r={radius}
                fill="none"
                stroke="#9B87F5"
                strokeWidth="18"
                strokeDasharray={`${desktopLen} ${circumference}`}
                strokeDashoffset={0}
              />
              <circle
                cx="70"
                cy="70"
                r={radius}
                fill="none"
                stroke="#6366F1"
                strokeWidth="18"
                strokeDasharray={`${mobileLen} ${circumference}`}
                strokeDashoffset={-desktopLen}
              />
              <circle
                cx="70"
                cy="70"
                r={radius}
                fill="none"
                stroke="#3F3F52"
                strokeWidth="18"
                strokeDasharray={`${tabletLen} ${circumference}`}
                strokeDashoffset={-(desktopLen + mobileLen)}
              />
            </>
          ) : (
            <circle cx="70" cy="70" r={radius} fill="none" stroke="#26262E" strokeWidth="18" />
          )}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-xs text-[#91919E]">Total</span>
          <span className="text-sm font-semibold text-[#F5F5F7] tabular-nums">
            {total.toLocaleString()} {total === 1 ? 'Event' : 'Events'}
          </span>
        </div>
      </div>

      <div className="flex items-center justify-center gap-5 text-xs text-[#91919E]">
        <span className="inline-flex items-center gap-1.5 tabular-nums">
          <span className="w-2.5 h-2.5 rounded-sm bg-[#9B87F5]" />
          Desktop ({desktop})
        </span>
        <span className="inline-flex items-center gap-1.5 tabular-nums">
          <span className="w-2.5 h-2.5 rounded-sm bg-[#6366F1]" />
          Mobile ({mobile})
        </span>
        <span className="inline-flex items-center gap-1.5 tabular-nums">
          <span className="w-2.5 h-2.5 rounded-sm bg-[#3F3F52]" />
          Tablet ({tablet})
        </span>
      </div>
    </div>
  );
}
