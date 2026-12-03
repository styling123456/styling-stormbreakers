import { useId } from 'react';
import type { Mode } from '../game/sim';
export function BrandMark() {
  return (
    <svg viewBox="0 0 52 52" aria-hidden="true">
      <circle cx="26" cy="26" r="24" fill="none" stroke="currentColor" strokeWidth="1.4" />
      <circle
        cx="26"
        cy="26"
        r="20.7"
        fill="none"
        stroke="currentColor"
        opacity=".43"
        strokeWidth=".7"
        strokeDasharray="1 3"
      />
      <g fill="currentColor">
        <path d="M25 8v24H12c6-6 10-15 13-24Zm3 4c2 7 6 13 12 18H28ZM9 35c10 2 24 1 35-3l-6 8H17Z" />
        <path d="m26 3 1.5 3H24.5z" />
      </g>
    </svg>
  );
}
export function CompassArt() {
  return (
    <svg viewBox="0 0 100 100" fill="none" className="compass-art" aria-hidden="true">
      <g stroke="currentColor">
        <circle cx="50" cy="52" r="34" strokeWidth=".6" />
        <circle cx="50" cy="52" r="28" strokeDasharray="1 4" strokeWidth="2" />
        <path d="M50 14v72M14 52h72M29 31l43 42m0-42L29 73" strokeWidth=".65" />
        <path d="M50 20l5 27 25 5-25 4-5 26-5-26-25-4 25-5z" strokeWidth="1" />
        <path
          d="m50 20 5 27-5 5zm30 32-25 4-5-4zM50 82l-5-26 5-4zm-30-30 25-5 5 5z"
          fill="currentColor"
          opacity=".72"
        />
      </g>
      <text x="50" y="11" fill="currentColor" textAnchor="middle" fontFamily="serif" fontSize="9">
        N
      </text>
    </svg>
  );
}
function Saber() {
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      <path
        d="M-2 12C2-5 17-31 38-46c-4 15-18 40-32 58l-6 4z"
        fill="#e4d6aa"
        stroke="#33504d"
        strokeWidth="1.6"
      />
      <path d="M4 11C18-9 27-27 38-46 30-24 19-3 7 14z" fill="#91aaa0" />
      <path
        d="M-5 6c5 3 9 7 15 8l1 4c-8 0-18-5-22-9z"
        fill="#e5af63"
        stroke="#655137"
        strokeWidth="1.5"
      />
      <path d="m0 13 5 4-11 14-5-4z" fill="#a16b3e" stroke="#614936" strokeWidth="1.6" />
      <path d="m-2 19 4 2m-7 2 4 2m-7 2 4 2" stroke="#efd397" strokeWidth="1.7" />
      <path
        d="M-8 26c-1 3 1 6 5 6 13-1 14-17 13-18"
        stroke="#e5b675"
        strokeWidth="3.5"
        fill="none"
      />
      <circle cx="-10" cy="30" r="3.4" fill="#f3cc85" />
    </g>
  );
}
export function ModeArt({ mode }: { mode: Mode }) {
  const id = useId()
      .replace(/:/g, '')
      .replace(/[^a-z0-9]/gi, ''),
    battle = mode === 'battle',
    storm = mode === 'storm';
  const tint = battle ? '#90b5a2' : storm ? '#a4bccc' : '#d6b571';
  return (
    <svg
      className="mode-art"
      viewBox="0 0 240 112"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={id + 'bg'} cx="46%" cy="34%" r="81%">
          <stop stopColor={battle ? '#345b58' : storm ? '#334e62' : '#60513d'} />
          <stop offset="1" stopColor={battle ? '#162f34' : storm ? '#192934' : '#332e26'} />
        </radialGradient>
        <pattern id={id + 'grid'} width="18" height="18" patternUnits="userSpaceOnUse">
          <path d="M18 0H0v18" fill="none" stroke={tint} strokeWidth=".6" opacity=".16" />
        </pattern>
      </defs>
      <path d="M0 0h240v112H0z" fill={'url(#' + id + 'bg)'} />
      <path d="M0 0h240v112H0z" fill={'url(#' + id + 'grid)'} />
      <g stroke={tint} fill="none" opacity=".27" strokeWidth=".8">
        {[0, 1, 2, 3, 4].map((i) => (
          <path
            key={i}
            d={
              'M-9 ' +
              (21 + i * 6) +
              ' Q 16 ' +
              (4 + i * 5) +
              ' 39 ' +
              (12 + i * 5) +
              ' T 73 ' +
              (-6 + i * 5) +
              ' M168 ' +
              (120 + i * 5) +
              ' q -6 -25 13 -34 t 30 -19 q 12 -9 37 -4'
            }
          />
        ))}
        <circle cx="120" cy="57" r="43" strokeDasharray="3 5" />
        <circle cx="120" cy="57" r="34" />
        <path d="M53 56h28m80 0h22M120 6v10m0 81v8M33 82l4-4m-4 0 4 4m162-59 4-4m-4 0 4 4" />
      </g>
      {battle ? (
        <g transform="translate(119 60)">
          <Saber />
          <g transform="scale(-1 1)">
            <Saber />
          </g>
        </g>
      ) : storm ? (
        <g>
          <g stroke="#aacad4" strokeWidth="1.6" opacity=".67" strokeLinecap="round">
            <path d="m80 62-7 11m9 0-4 7m71-2-5 7m16-20-5 9m-64 8-3 5" />
          </g>
          <path
            d="M83 61c-10-2-12-14-4-21 4-4 9-5 14-3 6-15 26-20 36-7 10-7 26-1 27 11 13-1 18 14 9 20-5 4-16 4-23 4H92Z"
            fill="#6e8798"
            stroke="#334956"
            strokeWidth="2"
          />
          <path
            d="M79 51c6-4 13-4 18-1 7-12 20-13 28-5 8-6 17-5 24 2 8-3 14 0 18 4-1-9-6-11-13-11-2-11-14-17-25-11-12-13-29-8-36 7-10-3-20 5-18 13Z"
            fill="#bfcccb"
          />
          <path
            d="m122 53-16 25h12l-7 20 29-34h-15l8-11z"
            fill="#ecc578"
            stroke="#6d6451"
            strokeWidth="1.2"
          />
        </g>
      ) : (
        <g transform="translate(121 59) rotate(-6)" strokeLinejoin="round">
          <ellipse cx="0" cy="28" rx="46" ry="5" fill="#241f1a" opacity=".42" />
          <path d="m-37-15 56 2 17-7-55-4z" fill="#bc9660" stroke="#493725" strokeWidth="2" />
          <path d="m-37-15 56 2v37l-55-5z" fill="#986135" stroke="#443528" strokeWidth="2" />
          <path d="m19-13 17-7v35l-17 9z" fill="#6c482e" stroke="#423120" strokeWidth="2" />
          <path
            d="M-37-10q3-23 17-23l47 3q10 2 10 13L19-8z"
            fill="#b98149"
            stroke="#4d3a29"
            strokeWidth="2"
          />
          <g stroke="#774f32" fill="none" strokeWidth="1.4">
            <path d="m-32-22 56 3m-50-9 55 3m-60 31 47 4m-47 2 47 4" />
          </g>
          <path
            d="M-30 20v-33q0-16 12-20l7 1c-10 6-12 12-12 22v31zm37 3v-33c0-9 1-17 12-21l7 1c-10 5-13 12-12 22v32z"
            fill="#d4ae68"
            stroke="#755c36"
            strokeWidth="1"
          />
          <path d="m-37-7 56 3 17-7v5l-17 7-56-4z" fill="#e6c478" />
          <rect x="-8" y="-6" width="10" height="12" rx="2" fill="#f6d68d" stroke="#715431" />
          <path d="M-3-2v4" stroke="#654729" strokeWidth="2" />
          <g fill="#ffdb87">
            <path d="m45-29 1.4 4.5L51-23l-4.6 1.4L45-17l-1.2-4.6L39-23l4.8-1.5z" />
            <path d="m-42 1 1 3 3 1-3 1-1 3-1-3-3-1 3-1z" />
          </g>
        </g>
      )}
    </svg>
  );
}
