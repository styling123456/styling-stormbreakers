import { islands, RADIUS, stormZone, type Game } from '../game/sim';
const coord = (v: number) => 52 - (v / RADIUS) * 46;
export function Minimap({ g, id, label }: { g: Game; id: number; label: string }) {
  const zone = stormZone(g.time);
  return (
    <svg className="minimap" viewBox="0 0 104 104" role="img" aria-label={label}>
      <circle cx="52" cy="52" r="49" fill="#0b2630" stroke="#987f54" strokeWidth="1.1" />
      <circle cx="52" cy="52" r="46" fill="#153b44" stroke="#577779" strokeWidth=".55" />
      <g fill="none" stroke="#719395" opacity=".37" strokeWidth=".65">
        <circle cx="52" cy="52" r="30" />
        <circle cx="52" cy="52" r="15" />
        <path d="M6 52h92M52 6v92M20 20l64 64m0-64L20 84" strokeDasharray="2 3" />
      </g>
      {islands.map((k, i) => (
        <circle key={i} cx={coord(k.x)} cy={coord(k.z)} r={(k.r / RADIUS) * 45} fill="#769176" />
      ))}
      {g.mode === 'storm' && (
        <circle
          cx={coord(zone.x)}
          cy={coord(zone.z)}
          r={(zone.r / RADIUS) * 46}
          fill="none"
          stroke="#c6adef"
          strokeDasharray="3 2"
        />
      )}
      {g.loot
        .filter((l) => !l.wait)
        .map((l) => (
          <rect
            key={l.id}
            x={coord(l.x) - 1.45}
            y={coord(l.z) - 1.45}
            width="2.9"
            height="2.9"
            fill={l.kind === 'chest' ? '#ebc675' : '#77d4b7'}
          />
        ))}
      {g.ships
        .filter((s) => !s.down)
        .map((s) => (
          <path
            key={s.id}
            d={s.id === id ? 'M0-5 3.4 3-0 1.4-3.4 3Z' : 'M0-3.2 2.4 2.5 0 1.3-2.4 2.5Z'}
            transform={
              'translate(' +
              coord(s.x) +
              ' ' +
              coord(s.z) +
              ') rotate(' +
              (s.heading * 180) / Math.PI +
              ')'
            }
            fill={s.id === id ? '#ffe190' : '#e98571'}
          />
        ))}
      <text x="52" y="10" textAnchor="middle" fill="#e7d7aa" fontSize="6">
        N
      </text>
    </svg>
  );
}
