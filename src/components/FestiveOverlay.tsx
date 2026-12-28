import type { CSSProperties } from 'react';

interface SnowflakeSpec {
  id: number;
  leftPct: number;
  sizePx: number;
  durationSec: number;
  delaySec: number;
  swayPx: number;
  opacity: number;
  kind: 'crystal' | 'dot';
}

const SNOWFLAKES: SnowflakeSpec[] = [
  { id: 1, leftPct: 3, sizePx: 14, durationSec: 13, delaySec: -4, swayPx: 18, opacity: 0.65, kind: 'crystal' },
  { id: 2, leftPct: 8, sizePx: 5, durationSec: 11, delaySec: -9, swayPx: 12, opacity: 0.55, kind: 'dot' },
  { id: 3, leftPct: 12, sizePx: 16, durationSec: 16, delaySec: -2, swayPx: 22, opacity: 0.5, kind: 'crystal' },
  { id: 4, leftPct: 17, sizePx: 6, durationSec: 10, delaySec: -7, swayPx: 14, opacity: 0.45, kind: 'dot' },
  { id: 5, leftPct: 22, sizePx: 12, durationSec: 14, delaySec: -11, swayPx: 16, opacity: 0.6, kind: 'crystal' },
  { id: 6, leftPct: 27, sizePx: 4, durationSec: 12, delaySec: -3, swayPx: 10, opacity: 0.5, kind: 'dot' },
  { id: 7, leftPct: 31, sizePx: 17, durationSec: 18, delaySec: -14, swayPx: 24, opacity: 0.42, kind: 'crystal' },
  { id: 8, leftPct: 36, sizePx: 5, durationSec: 11, delaySec: -6, swayPx: 12, opacity: 0.6, kind: 'dot' },
  { id: 9, leftPct: 41, sizePx: 13, durationSec: 15, delaySec: -1, swayPx: 18, opacity: 0.52, kind: 'crystal' },
  { id: 10, leftPct: 46, sizePx: 6, durationSec: 13, delaySec: -10, swayPx: 15, opacity: 0.45, kind: 'dot' },
  { id: 11, leftPct: 51, sizePx: 15, durationSec: 17, delaySec: -5, swayPx: 20, opacity: 0.58, kind: 'crystal' },
  { id: 12, leftPct: 56, sizePx: 4, durationSec: 9.5, delaySec: -8, swayPx: 11, opacity: 0.65, kind: 'dot' },
  { id: 13, leftPct: 61, sizePx: 14, durationSec: 14.5, delaySec: -12, swayPx: 16, opacity: 0.5, kind: 'crystal' },
  { id: 14, leftPct: 66, sizePx: 6, durationSec: 12, delaySec: -2.5, swayPx: 14, opacity: 0.48, kind: 'dot' },
  { id: 15, leftPct: 71, sizePx: 18, durationSec: 19, delaySec: -15, swayPx: 24, opacity: 0.45, kind: 'crystal' },
  { id: 16, leftPct: 76, sizePx: 5, durationSec: 10.5, delaySec: -4.5, swayPx: 12, opacity: 0.55, kind: 'dot' },
  { id: 17, leftPct: 81, sizePx: 13, durationSec: 13.5, delaySec: -9.5, swayPx: 19, opacity: 0.62, kind: 'crystal' },
  { id: 18, leftPct: 86, sizePx: 6, durationSec: 11.5, delaySec: -1.5, swayPx: 13, opacity: 0.46, kind: 'dot' },
  { id: 19, leftPct: 90, sizePx: 15, durationSec: 15.5, delaySec: -13, swayPx: 20, opacity: 0.55, kind: 'crystal' },
  { id: 20, leftPct: 95, sizePx: 5, durationSec: 10, delaySec: -6.5, swayPx: 11, opacity: 0.6, kind: 'dot' },
  { id: 21, leftPct: 6, sizePx: 11, durationSec: 16.5, delaySec: -14.5, swayPx: 15, opacity: 0.4, kind: 'crystal' },
  { id: 22, leftPct: 19, sizePx: 14, durationSec: 12.5, delaySec: -5.5, swayPx: 17, opacity: 0.48, kind: 'crystal' },
  { id: 23, leftPct: 44, sizePx: 12, durationSec: 14, delaySec: -11.5, swayPx: 15, opacity: 0.44, kind: 'crystal' },
  { id: 24, leftPct: 63, sizePx: 5, durationSec: 13, delaySec: -3.5, swayPx: 12, opacity: 0.52, kind: 'dot' },
  { id: 25, leftPct: 78, sizePx: 11, durationSec: 15, delaySec: -8.5, swayPx: 16, opacity: 0.48, kind: 'crystal' },
  { id: 26, leftPct: 93, sizePx: 16, durationSec: 17.5, delaySec: -10.5, swayPx: 18, opacity: 0.5, kind: 'crystal' },
];

function CrystalSnowflakeSvg({ sizePx }: { sizePx: number }) {
  return (
    <svg
      width={sizePx}
      height={sizePx}
      viewBox="0 0 24 24"
      fill="none"
      className="text-sky-100 drop-shadow-[0_0_5px_rgba(186,230,253,0.45)]"
      aria-hidden="true"
    >
      <path
        d="M12 2v20M3.34 7l17.32 10M20.66 7L3.34 17M9.5 4.5L12 7l2.5-2.5M9.5 19.5L12 17l2.5 2.5M4.5 9.8l3.2-.8-.8-3.2M19.5 14.2l-3.2.8.8 3.2M17.1 5.8l-.8 3.2 3.2.8M6.9 18.2l.8-3.2-3.2-.8"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Frosted crystal icicle border attached cleanly to the bottom edge of the header.
 */
export function TopIcicleBorder() {
  return (
    <div
      className="pointer-events-none absolute inset-x-0 top-full h-6 overflow-hidden select-none"
      aria-hidden="true"
    >
      <svg className="h-full w-full" preserveAspectRatio="none">
        <defs>
          <linearGradient id="accord-ice-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="rgba(224, 242, 254, 0.52)" />
            <stop offset="55%" stopColor="rgba(125, 211, 252, 0.22)" />
            <stop offset="100%" stopColor="rgba(56, 189, 248, 0.04)" />
          </linearGradient>
          <linearGradient id="accord-ice-sheen" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="rgba(255, 255, 255, 0.6)" />
            <stop offset="100%" stopColor="rgba(186, 230, 253, 0.05)" />
          </linearGradient>
          <pattern
            id="accord-icicle-pattern"
            width="240"
            height="24"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M0 0 H240 V2
                 C235 4 233 9 231 15 C229 8 227 3 222 2
                 C217 4 216 14 213 21 C210 12 208 4 203 2
                 C198 4 196 10 194 14 C192 9 190 3 185 2
                 C179 4 176 15 173 23 C170 13 168 4 163 2
                 C158 3 156 8 154 12 C152 7 149 3 144 2
                 C138 4 136 12 133 18 C130 10 127 3 122 2
                 C116 4 114 14 111 22 C108 13 105 4 100 2
                 C95 3 93 8 91 13 C89 7 86 3 81 2
                 C75 4 73 11 70 17 C67 10 64 3 59 2
                 C54 4 51 14 48 23 C45 14 42 4 37 2
                 C31 3 29 9 27 14 C25 8 22 3 17 2
                 C12 4 10 12 7 19 C4 11 2 4 0 2 Z"
              fill="url(#accord-ice-grad)"
            />
            <path
              d="M6 2 L7 18 L8 2 M47 2 L48 22 L49 2 M110 2 L111 21 L112 2 M172 2 L173 22 L174 2 M212 2 L213 20 L214 2"
              stroke="url(#accord-ice-sheen)"
              strokeWidth="0.9"
              strokeLinecap="round"
            />
            <circle cx="27" cy="2" r="1.4" fill="rgba(253, 230, 138, 0.75)" />
            <circle cx="81" cy="2" r="1.4" fill="rgba(167, 243, 208, 0.7)" />
            <circle cx="144" cy="2" r="1.4" fill="rgba(186, 230, 253, 0.85)" />
            <circle cx="194" cy="2" r="1.4" fill="rgba(253, 230, 138, 0.75)" />
          </pattern>
        </defs>
        <rect width="100%" height="24" fill="url(#accord-icicle-pattern)" />
      </svg>
    </div>
  );
}

function SideIcicleStrip({ side }: { side: 'left' | 'right' }) {
  const isRight = side === 'right';
  const gradId = `accord-side-ice-${side}`;
  return (
    <div
      className={`pointer-events-none fixed top-16 bottom-0 z-20 hidden w-5 overflow-hidden select-none md:block ${
        isRight ? 'right-0 -scale-x-100' : 'left-0'
      }`}
      aria-hidden="true"
    >
      <svg className="h-full w-full" preserveAspectRatio="none">
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="rgba(224, 242, 254, 0.36)" />
            <stop offset="60%" stopColor="rgba(125, 211, 252, 0.14)" />
            <stop offset="100%" stopColor="rgba(56, 189, 248, 0)" />
          </linearGradient>
          <pattern
            id={`accord-side-pattern-${side}`}
            width="20"
            height="220"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M0 0 V220 H1
                 C3 214 9 211 14 208 C8 205 3 202 1 196
                 C3 190 12 187 18 184 C11 181 3 178 1 171
                 C3 164 8 160 12 157 C7 154 3 151 1 145
                 C3 138 11 135 16 132 C10 129 3 126 1 119
                 C3 111 7 108 11 105 C6 102 3 99 1 92
                 C3 85 13 81 19 78 C12 75 3 72 1 65
                 C3 57 8 54 12 51 C7 48 3 45 1 39
                 C3 31 11 28 16 25 C10 22 3 19 1 12
                 C2 6 2 3 1 0 Z"
              fill={`url(#${gradId})`}
            />
          </pattern>
        </defs>
        <rect width="20" height="100%" fill={`url(#accord-side-pattern-${side})`} />
      </svg>
    </div>
  );
}

function CornerIceCluster({ corner }: { corner: 'bottom-left' | 'bottom-right' }) {
  const isRight = corner === 'bottom-right';
  return (
    <div
      className={`pointer-events-none fixed bottom-0 z-20 hidden h-28 w-44 select-none sm:block ${
        isRight ? 'right-0 -scale-x-100' : 'left-0'
      }`}
      aria-hidden="true"
    >
      <div className="h-full w-full bg-[radial-gradient(ellipse_at_bottom_left,rgba(186,230,253,0.14),rgba(56,189,248,0.04)_55%,transparent_75%)]" />
    </div>
  );
}

/**
 * Full-viewport winter overlay with gentle CSS-animated snowflakes and frosted
 * icicle borders along the edges of the screen. Purely decorative and click-through.
 */
export function FestiveOverlay({ enabled }: { enabled: boolean }) {
  if (!enabled) return null;

  return (
    <>
      <div
        className="pointer-events-none fixed inset-x-0 top-0 z-10 h-64 bg-[radial-gradient(ellipse_at_top,rgba(56,189,248,0.14),rgba(16,185,129,0.05)_45%,transparent_75%)] select-none"
        aria-hidden="true"
      />

      <SideIcicleStrip side="left" />
      <SideIcicleStrip side="right" />
      <CornerIceCluster corner="bottom-left" />
      <CornerIceCluster corner="bottom-right" />

      <div
        className="pointer-events-none fixed inset-0 z-40 overflow-hidden select-none"
        aria-hidden="true"
      >
        {SNOWFLAKES.map((flake) => {
          const outerStyle = {
            left: `${flake.leftPct}%`,
            animationName: 'accord-snow-fall',
            animationDuration: `${flake.durationSec}s`,
            animationDelay: `${flake.delaySec}s`,
            animationTimingFunction: 'linear',
            animationIterationCount: 'infinite',
            '--flake-opacity': String(flake.opacity),
          } as CSSProperties;

          const innerStyle = {
            animationName: 'accord-snow-sway',
            animationDuration: `${Math.max(3.4, flake.durationSec * 0.42)}s`,
            animationDelay: `${flake.delaySec * 0.5}s`,
            animationTimingFunction: 'ease-in-out',
            animationDirection: 'alternate',
            animationIterationCount: 'infinite',
            '--flake-sway': `${flake.swayPx}px`,
          } as CSSProperties;

          return (
            <div
              key={flake.id}
              className="accord-snowflake absolute -top-6 will-change-transform"
              style={outerStyle}
            >
              <div className="accord-snowflake-inner" style={innerStyle}>
                {flake.kind === 'crystal' ? (
                  <CrystalSnowflakeSvg sizePx={flake.sizePx} />
                ) : (
                  <span
                    className="block rounded-full bg-sky-100/85 shadow-[0_0_6px_rgba(186,230,253,0.65)]"
                    style={{ width: flake.sizePx, height: flake.sizePx }}
                  />
                )}
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
