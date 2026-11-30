// Inline SVG illustrations for the Security Center. Self-contained (no image files), tinted by props so
// they follow the current threat level. Decorative: every one is aria-hidden.
import { useId } from 'react';

const TONES = {
  low: ['#2ee6a6', '#38bdf8'],
  elevated: ['#f5b83d', '#fb923c'],
  high: ['#ff7a45', '#f43f5e'],
  critical: ['#ff3d6e', '#a855f7'],
};

// Hero: a shield inside a sweeping radar with orbiting nodes; hostile blips appear when under threat
export function RadarShield({ level = 'low', size = 240 }) {
  const id = useId().replace(/:/g, '');
  const [a, b] = TONES[level] || TONES.low;
  const hostile = level === 'high' || level === 'critical';
  return (
    <svg width={size} height={size} viewBox="0 0 240 240" aria-hidden="true" className="soc-illo">
      <defs>
        <radialGradient id={`${id}glow`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={a} stopOpacity="0.35" />
          <stop offset="70%" stopColor={a} stopOpacity="0.04" />
          <stop offset="100%" stopColor={a} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}shield`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={a} />
          <stop offset="100%" stopColor={b} />
        </linearGradient>
        <linearGradient id={`${id}sweep`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor={a} stopOpacity="0" />
          <stop offset="100%" stopColor={a} stopOpacity="0.45" />
        </linearGradient>
      </defs>
      <circle cx="120" cy="120" r="118" fill={`url(#${id}glow)`} />
      {[100, 76, 52].map((r) => (
        <circle key={r} cx="120" cy="120" r={r} fill="none" stroke={a} strokeOpacity="0.18" strokeDasharray={r === 100 ? '2 6' : undefined} />
      ))}
      <line x1="20" y1="120" x2="220" y2="120" stroke={a} strokeOpacity="0.1" />
      <line x1="120" y1="20" x2="120" y2="220" stroke={a} strokeOpacity="0.1" />
      <g className="soc-illo-sweep" style={{ transformOrigin: '120px 120px' }}>
        <path d="M120 120 L220 120 A100 100 0 0 0 190.7 49.3 Z" fill={`url(#${id}sweep)`} />
      </g>
      {/* friendly nodes */}
      {[[52, 80], [188, 168], [70, 178], [176, 62]].map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r="9" fill={a} fillOpacity="0.12" />
          <circle cx={x} cy={y} r="3.5" fill={a} />
        </g>
      ))}
      {/* hostile blips */}
      {hostile && [[196, 104], [44, 140]].map(([x, y], i) => (
        <g key={`h${i}`} className="soc-illo-blip" style={{ animationDelay: `${i * 0.6}s` }}>
          <circle cx={x} cy={y} r="12" fill="#ff3d6e" fillOpacity="0.18" />
          <circle cx={x} cy={y} r="4.5" fill="#ff3d6e" />
        </g>
      ))}
      {/* shield */}
      <g className="soc-illo-float">
        <path d="M120 72 L152 84 V112 C152 136 138 152 120 160 C102 152 88 136 88 112 V84 Z" fill={`url(#${id}shield)`} />
        <path d="M120 72 L152 84 V112 C152 136 138 152 120 160 Z" fill="#000" fillOpacity="0.14" />
        <path d="M120 80 L145 89.5 V112 C145 131 134 144 120 151" fill="none" stroke="#fff" strokeOpacity="0.35" strokeWidth="1.5" />
        {hostile ? (
          <g stroke="#0b1018" strokeWidth="5" strokeLinecap="round"><line x1="120" y1="98" x2="120" y2="118" /><circle cx="120" cy="130" r="1.2" fill="#0b1018" /></g>
        ) : (
          <path d="M106 115 L116 125 L135 103" fill="none" stroke="#0b1018" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
        )}
      </g>
    </svg>
  );
}

// Empty state: calm shield with a check and sparkles — "nothing hostile"
export function AllClear({ size = 120 }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" aria-hidden="true" className="soc-illo">
      <defs>
        <linearGradient id={`${id}g`} x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#2ee6a6" /><stop offset="100%" stopColor="#38bdf8" /></linearGradient>
      </defs>
      <circle cx="60" cy="62" r="44" fill="#2ee6a6" fillOpacity="0.07" />
      <circle cx="60" cy="62" r="32" fill="#2ee6a6" fillOpacity="0.07" />
      <path d="M60 30 L82 38 V58 C82 75 72 86 60 92 C48 86 38 75 38 58 V38 Z" fill={`url(#${id}g)`} />
      <path d="M50 60 L57 67 L71 52" fill="none" stroke="#06231a" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      {[[20, 32, 4], [98, 26, 3], [102, 80, 4], [16, 86, 3]].map(([x, y, r], i) => (
        <path key={i} className="soc-illo-twinkle" style={{ animationDelay: `${i * 0.4}s` }} d={`M${x} ${y - r * 2} L${x + r / 2} ${y - r / 2} L${x + r * 2} ${y} L${x + r / 2} ${y + r / 2} L${x} ${y + r * 2} L${x - r / 2} ${y + r / 2} L${x - r * 2} ${y} L${x - r / 2} ${y - r / 2} Z`} fill="#a7f3d0" />
      ))}
    </svg>
  );
}

// Empty state: magnifying glass over a data grid — "no results"
export function NoResults({ size = 120 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" aria-hidden="true" className="soc-illo">
      <rect x="16" y="26" width="70" height="62" rx="10" fill="#38bdf8" fillOpacity="0.08" stroke="#38bdf8" strokeOpacity="0.3" />
      {[40, 54, 68].map((y) => <rect key={y} x="26" y={y} width={y === 54 ? 34 : 48} height="6" rx="3" fill="#38bdf8" fillOpacity="0.25" />)}
      <circle cx="78" cy="70" r="20" fill="#0b1018" stroke="#a78bfa" strokeWidth="6" />
      <circle cx="78" cy="70" r="13" fill="#a78bfa" fillOpacity="0.12" />
      <line x1="92" y1="85" x2="104" y2="98" stroke="#a78bfa" strokeWidth="8" strokeLinecap="round" />
      <path d="M71 66 Q78 60 85 66" fill="none" stroke="#c4b5fd" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

// Empty state for the blocklist / block dialog: firewall bricks with a shield
export function Firewall({ size = 120, tone = '#ff3d6e' }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" aria-hidden="true" className="soc-illo">
      <defs>
        <linearGradient id={`${id}b`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={tone} stopOpacity="0.55" /><stop offset="100%" stopColor={tone} stopOpacity="0.2" /></linearGradient>
      </defs>
      <circle cx="60" cy="60" r="50" fill={tone} fillOpacity="0.06" />
      {[0, 1, 2, 3].map((row) => [0, 1, 2].map((col) => {
        const x = 20 + col * 27 + (row % 2 ? 13 : 0);
        return x + 24 <= 102 ? <rect key={`${row}-${col}`} x={x} y={44 + row * 13} width="24" height="10" rx="2.5" fill={`url(#${id}b)`} /> : null;
      }))}
      <g className="soc-illo-float">
        <path d="M60 14 L78 21 V37 C78 51 70 59 60 64 C50 59 42 51 42 37 V21 Z" fill="#0b1018" stroke={tone} strokeWidth="3" />
        <line x1="52" y1="31" x2="68" y2="47" stroke={tone} strokeWidth="4" strokeLinecap="round" />
        <line x1="68" y1="31" x2="52" y2="47" stroke={tone} strokeWidth="4" strokeLinecap="round" />
      </g>
      {[[30, 100], [90, 102], [60, 106]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="2" fill={tone} fillOpacity="0.5" />)}
    </svg>
  );
}

// Live feed idle state: terminal window with blinking prompt
export function TerminalIdle({ size = 120 }) {
  return (
    <svg width={size} height={size * 0.8} viewBox="0 0 120 96" aria-hidden="true" className="soc-illo">
      <rect x="8" y="10" width="104" height="76" rx="10" fill="#0b1018" stroke="#2ee6a6" strokeOpacity="0.35" />
      <rect x="8" y="10" width="104" height="16" rx="10" fill="#2ee6a6" fillOpacity="0.08" />
      {['#ff5f57', '#febc2e', '#28c840'].map((c, i) => <circle key={c} cx={20 + i * 10} cy="18" r="3" fill={c} />)}
      <path d="M20 42 L28 48 L20 54" fill="none" stroke="#2ee6a6" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="34" y="45" width="8" height="10" fill="#2ee6a6" className="soc-cursor-svg" />
      <rect x="20" y="64" width="50" height="4" rx="2" fill="#38bdf8" fillOpacity="0.25" />
      <rect x="20" y="72" width="32" height="4" rx="2" fill="#38bdf8" fillOpacity="0.15" />
    </svg>
  );
}

// Dossier header art for an IP: globe with a pinned node
export function GlobeNode({ size = 88, tone = '#38bdf8' }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg width={size} height={size} viewBox="0 0 88 88" aria-hidden="true" className="soc-illo">
      <defs>
        <radialGradient id={`${id}g`} cx="35%" cy="30%" r="75%"><stop offset="0%" stopColor={tone} stopOpacity="0.55" /><stop offset="100%" stopColor={tone} stopOpacity="0.08" /></radialGradient>
      </defs>
      <circle cx="44" cy="44" r="32" fill={`url(#${id}g)`} stroke={tone} strokeOpacity="0.6" />
      <ellipse cx="44" cy="44" rx="14" ry="32" fill="none" stroke={tone} strokeOpacity="0.45" />
      <line x1="12" y1="44" x2="76" y2="44" stroke={tone} strokeOpacity="0.45" />
      <path d="M17 30 H71 M17 58 H71" stroke={tone} strokeOpacity="0.25" />
      <g className="soc-illo-float">
        <path d="M62 10 C69 10 74 15 74 22 C74 30 62 40 62 40 C62 40 50 30 50 22 C50 15 55 10 62 10 Z" fill={tone} />
        <circle cx="62" cy="22" r="4.5" fill="#0b1018" />
      </g>
    </svg>
  );
}

// Dossier header art for a person: avatar inside a fingerprint ring
export function PersonPrint({ size = 88, tone = '#a78bfa' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 88 88" aria-hidden="true" className="soc-illo">
      <circle cx="44" cy="44" r="40" fill={tone} fillOpacity="0.08" />
      {[36, 30, 24].map((r, i) => (
        <circle key={r} cx="44" cy="44" r={r} fill="none" stroke={tone} strokeOpacity={0.5 - i * 0.12} strokeWidth="2" strokeDasharray={`${r * 1.4} ${r * 0.5}`} strokeLinecap="round" transform={`rotate(${i * 40} 44 44)`} />
      ))}
      <circle cx="44" cy="38" r="8" fill={tone} />
      <path d="M30 58 C32 50 38 47 44 47 C50 47 56 50 58 58 Z" fill={tone} />
    </svg>
  );
}

// Illustration for an empty "people" state: two figures behind a shield
export function TeamShield({ size = 120 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" aria-hidden="true" className="soc-illo">
      <circle cx="60" cy="64" r="46" fill="#a78bfa" fillOpacity="0.07" />
      <circle cx="42" cy="50" r="10" fill="#a78bfa" fillOpacity="0.7" />
      <path d="M24 82 C26 70 33 64 42 64 C51 64 58 70 60 82 Z" fill="#a78bfa" fillOpacity="0.7" />
      <circle cx="78" cy="50" r="10" fill="#38bdf8" fillOpacity="0.7" />
      <path d="M60 82 C62 70 69 64 78 64 C87 64 94 70 96 82 Z" fill="#38bdf8" fillOpacity="0.7" />
      <path d="M60 58 L74 63 V75 C74 85 68 91 60 95 C52 91 46 85 46 75 V63 Z" fill="#2ee6a6" stroke="#0b1018" strokeWidth="3" />
      <path d="M54 76 L58.5 80.5 L67 71" fill="none" stroke="#06231a" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
