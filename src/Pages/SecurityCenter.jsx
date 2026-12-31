import { useState, useEffect, useCallback, useRef, createElement } from 'react';
import { createPortal } from 'react-dom';
import {
  ShieldAlert, Activity, Radar, Users, ScrollText, Ban, RefreshCw, Loader2, X, Globe, KeyRound,
  Bug, Lock, Gauge, Terminal, Pause, Play, Search, ShieldCheck, ChevronLeft, ChevronRight, Crosshair,
  AlertTriangle, Info, ScanSearch, EyeOff,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { apiFetch } from '../utils/api';
import { RadarShield, AllClear, NoResults, Firewall, TerminalIdle, GlobeNode, PersonPrint, TeamShield } from '../Components/SecurityIllustrations';
import './security-center.css';

const WINDOWS = [
  { h: 1, label: '1H' }, { h: 24, label: '24H' }, { h: 168, label: '7D' }, { h: 720, label: '30D' },
];
const WINDOW_WORDS = { 1: 'the last hour', 24: 'the last 24 hours', 168: 'the last 7 days', 720: 'the last 30 days' };
const TABS = [
  { id: 'overview', label: 'Overview', icon: Gauge },
  { id: 'live', label: 'Live Feed', icon: Terminal },
  { id: 'ips', label: 'IP Intelligence', icon: Radar },
  { id: 'people', label: 'People', icon: Users },
  { id: 'logs', label: 'Event Logs', icon: ScrollText },
  { id: 'blocks', label: 'Blocklist', icon: Ban },
];
const LEVEL_COLOR = { info: '#64748b', low: '#0ea5e9', elevated: '#f59e0b', medium: '#f59e0b', high: '#f97316', critical: '#e11d48' };
const riskColor = (score) => (score >= 70 ? LEVEL_COLOR.critical : score >= 40 ? LEVEL_COLOR.high : score >= 15 ? LEVEL_COLOR.elevated : '#00754A');
const SEV_ICON = { info: Info, low: Info, medium: AlertTriangle, high: ShieldAlert, critical: Bug };
const BLOCK_DURATIONS = [
  { h: 1, label: '1 hour' }, { h: 24, label: '24 hours' }, { h: 168, label: '7 days' }, { h: 720, label: '30 days' }, { h: 0, label: 'Permanent' },
];
const POSTURE = {
  low: { word: 'Secure', title: 'All systems secure', sub: 'No hostile activity needs your attention. Staff are working normally and every request is being watched.' },
  elevated: { word: 'Guarded', title: 'Some unusual activity', sub: 'A few sources look suspicious — failed sign-ins or odd requests. Worth a look, nothing urgent.' },
  high: { word: 'Under threat', title: 'Threats detected', sub: 'At least one source is behaving like an attacker. Review it and block it if it isn’t one of your staff.' },
  critical: { word: 'Active attack', title: 'Active attack in progress', sub: 'Someone is scanning or trying to break in right now. Open the top threat and block it.' },
};
const AVATAR_GRADS = ['#00754A,#34c38f', '#7c3aed,#db2777', '#0284c7,#6366f1', '#d97706,#e11d48', '#059669,#65a30d'];

const pad = (n) => String(n).padStart(2, '0');
const clock = (iso) => { const d = new Date(iso); return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`; };
const stamp = (iso) => (iso ? new Date(iso).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }) : '—');
const ago = (iso) => {
  if (!iso) return 'never';
  const s = Math.max(0, Math.floor((Date.now() - new Date(iso)) / 1000));
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
};
const num = (n) => Number(n || 0).toLocaleString('en-IN');
const initials = (name = '') => name.split(/\s+/).filter((w) => /^[a-z0-9]/i.test(w)).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?';
const gradFor = (key = '') => AVATAR_GRADS[[...key].reduce((s, c) => s + c.charCodeAt(0), 0) % AVATAR_GRADS.length];

// ---------------------------------------------------------------- small pieces
function Sev({ level }) {
  return <span className={`soc-sev ${level || 'info'}`}>{level || 'info'}</span>;
}

function Risk({ score }) {
  const c = riskColor(score);
  return (
    <div className="soc-risk" title={`Risk score ${score}/100`}>
      <div className="soc-risk-bar"><div className="soc-risk-fill" style={{ width: `${Math.max(4, score)}%`, background: `linear-gradient(90deg, ${c}99, ${c})`, boxShadow: score >= 40 ? `0 0 10px ${c}` : 'none' }} /></div>
      <span className="soc-risk-n" style={{ color: c }}>{score}</span>
    </div>
  );
}

function Status({ code }) {
  return <span className={`soc-status s${String(code)[0]}`}>{code}</span>;
}

function Avatar({ name, size = 30 }) {
  return <span className="soc-avatar" style={{ width: size, height: size, background: `linear-gradient(135deg, ${gradFor(name)})` }}>{initials(name)}</span>;
}

function Empty({ art, title, text }) {
  return (
    <div className="soc-empty soc-fade">
      {art}
      {title && <div className="soc-empty-t">{title}</div>}
      {text && <div className="soc-empty-s">{text}</div>}
    </div>
  );
}

function Loading({ rows = 4 }) {
  return (
    <div style={{ padding: 18, display: 'grid', gap: 12 }} aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => <div key={i} className="soc-skel" style={{ width: `${90 - i * 12}%` }} />)}
    </div>
  );
}

function PanelTitle({ icon, children, tone }) {
  return (
    <span className="soc-panel-t">
      <span className="soc-ico" style={tone ? { color: tone, background: `${tone}1f` } : undefined}>{createElement(icon, { size: 15 })}</span>
      {children}
    </span>
  );
}

function Stat({ icon, label, value, sub, tone }) {
  return (
    <div className="soc-stat soc-fade" style={{ '--tone': tone }}>
      <div className="soc-stat-top">
        <span className="soc-stat-l">{label}</span>
        <span className="soc-stat-ico">{icon}</span>
      </div>
      <div className="soc-stat-v">{value}</div>
      {sub && <div className="soc-stat-s">{sub}</div>}
    </div>
  );
}

// Smooth area chart: all traffic (cyan) with warnings (amber) and threats (red) layered on top
// The API only returns buckets that had traffic; lay them on a continuous axis for the whole window
const fillBuckets = (data, hours, minutes) => {
  if (!data.length || !minutes) return data;
  const step = minutes * 60000;
  const byTime = new Map(data.map((d) => [new Date(d.at).getTime(), d]));
  let last = Math.max(...byTime.keys());
  while (last + step <= Date.now()) last += step;
  const count = Math.max(1, Math.ceil((hours * 60) / minutes));
  return Array.from({ length: count }, (_, i) => {
    const t = last - (count - 1 - i) * step;
    return byTime.get(t) || { at: new Date(t).toISOString(), total: 0, threats: 0, warnings: 0 };
  });
};

function Timeline({ data: raw, hours, minutes }) {
  const data = fillBuckets(raw, hours, minutes);
  if (!data.length) return <Empty art={<NoResults size={96} />} title="No traffic yet" text="Requests will chart here as soon as people use the app." />;
  const W = 760, H = 200, L = 30, B = 24, T = 10;
  const max = Math.max(...data.map((d) => d.total), 1);
  const n = data.length;
  const x = (i) => (n === 1 ? (L + W) / 2 : L + (i * (W - L)) / (n - 1));
  const y = (v) => H - B - ((H - B - T) * v) / max;
  const smooth = (vals) => vals.map((v, i) => {
    if (i === 0) return `M${x(0)},${y(v)}`;
    const cx = (x(i - 1) + x(i)) / 2;
    return `C${cx},${y(vals[i - 1])} ${cx},${y(v)} ${x(i)},${y(v)}`;
  }).join(' ');
  const area = (vals) => `${smooth(vals)} L${x(n - 1)},${H - B} L${x(0)},${H - B} Z`;
  const total = data.map((d) => d.total);
  const warn = data.map((d) => d.warnings + d.threats);
  const threat = data.map((d) => d.threats);
  const label = (iso) => {
    const d = new Date(iso);
    return hours <= 1 ? `${pad(d.getHours())}:${pad(d.getMinutes())}` : hours <= 24 ? `${pad(d.getHours())}:00` : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
  };
  const every = Math.max(1, Math.ceil(n / 7));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="soc-chart" preserveAspectRatio="none" role="img" aria-label="Requests, warnings and threats over time">
      <defs>
        <linearGradient id="socTot" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#0ea5e9" stopOpacity="0.45" /><stop offset="100%" stopColor="#0ea5e9" stopOpacity="0" /></linearGradient>
        <linearGradient id="socWarn" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#f59e0b" stopOpacity="0.5" /><stop offset="100%" stopColor="#f59e0b" stopOpacity="0" /></linearGradient>
        <linearGradient id="socThr" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#e11d48" stopOpacity="0.65" /><stop offset="100%" stopColor="#e11d48" stopOpacity="0.05" /></linearGradient>
      </defs>
      {[0.25, 0.5, 0.75, 1].map((f) => (
        <g key={f}>
          <line x1={L} x2={W} y1={y(max * f)} y2={y(max * f)} stroke="rgba(100,116,139,0.22)" strokeDasharray="4 6" />
          <text x={L - 6} y={y(max * f) + 3} style={{ fill: 'var(--soc-faint)' }} fontSize="10" textAnchor="end">{Math.round(max * f)}</text>
        </g>
      ))}
      <path d={area(total)} fill="url(#socTot)" />
      <path d={smooth(total)} fill="none" stroke="#0ea5e9" strokeWidth="2" />
      <path d={area(warn)} fill="url(#socWarn)" />
      <path d={area(threat)} fill="url(#socThr)" />
      <path d={smooth(threat)} fill="none" stroke="#e11d48" strokeWidth="2" />
      {data.map((d, i) => (
        <g key={`${d.at}-${i}`}>
          <title>{`${stamp(d.at)} — ${d.total} requests, ${d.warnings} warnings, ${d.threats} threats`}</title>
          <rect x={x(i) - (W - L) / n / 2} y={T} width={(W - L) / n} height={H - B - T} fill="transparent" />
          {d.threats > 0 && <circle cx={x(i)} cy={y(d.threats)} r="3.5" fill="#e11d48" style={{ stroke: 'var(--soc-panel)' }} strokeWidth="1.5" />}
          {i % every === 0 && <text x={x(i)} y={H - 6} style={{ fill: 'var(--soc-faint)' }} fontSize="10" textAnchor="middle">{label(d.at)}</text>}
        </g>
      ))}
    </svg>
  );
}

// Donut of the severity mix
function SeverityDonut({ severities }) {
  const total = severities.reduce((s, x) => s + x.count, 0);
  const R = 46, C = 2 * Math.PI * R;
  let offset = 0;
  return (
    <div className="soc-donut-wrap">
      <svg width="132" height="132" viewBox="0 0 132 132" role="img" aria-label="Severity mix">
        <circle cx="66" cy="66" r={R} fill="none" style={{ stroke: 'var(--soc-panel-3)' }} strokeWidth="14" />
        {total > 0 && severities.filter((s) => s.count).map((s) => {
          const len = (s.count / total) * C;
          const el = (
            <circle key={s.severity} cx="66" cy="66" r={R} fill="none" stroke={LEVEL_COLOR[s.severity]} strokeWidth="14"
              strokeDasharray={`${Math.max(0, len - 2)} ${C}`} strokeDashoffset={-offset} transform="rotate(-90 66 66)" strokeLinecap="butt" />
          );
          offset += len;
          return el;
        })}
        <text x="66" y="63" textAnchor="middle" style={{ fill: 'var(--soc-text)' }} fontSize="22" fontWeight="700">{num(total)}</text>
        <text x="66" y="81" textAnchor="middle" style={{ fill: 'var(--soc-dim)' }} fontSize="11">events</text>
      </svg>
      <div style={{ display: 'grid', gap: 8, flex: 1, minWidth: 140 }}>
        {severities.map((s) => (
          <div key={s.severity} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, fontSize: 13 }}>
            <Sev level={s.severity} />
            <span style={{ fontWeight: 600 }}>{num(s.count)} <span className="soc-faint" style={{ fontWeight: 400, fontSize: 11 }}>{total ? `${Math.round((s.count / total) * 100)}%` : ''}</span></span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Overview
function Overview({ data, hours, openIp, openUser, askBlock }) {
  if (!data) return <div className="soc-panel"><Loading rows={6} /></div>;
  const t = data.totals;
  const catMax = Math.max(...data.categories.map((c) => c.count), 1);
  return (
    <div className="soc-grid" style={{ gap: 16 }}>
      <div className="soc-grid soc-grid-stats">
        <Stat icon={<Activity size={17} />} label="Events" value={num(t.requests)} sub={`from ${num(t.uniqueIps)} IP addresses`} tone="#0ea5e9" />
        <Stat icon={<Users size={17} />} label="Active users" value={num(t.activeUsers)} sub="signed-in accounts" tone="#8b5cf6" />
        <Stat icon={<KeyRound size={17} />} label="Failed sign-ins" value={num(t.failedLogins)} sub="wrong password or OTP" tone={LEVEL_COLOR.medium} />
        <Stat icon={<Lock size={17} />} label="Access denied" value={num(t.forbidden)} sub="tried admin-only pages" tone={LEVEL_COLOR.high} />
        <Stat icon={<Crosshair size={17} />} label="Scanner probes" value={num(t.probes)} sub="looking for weak spots" tone={LEVEL_COLOR.high} />
        <Stat icon={<Bug size={17} />} label="Attack payloads" value={num(t.attacks)} sub="XSS · SQL · NoSQL injection" tone={LEVEL_COLOR.critical} />
        <Stat icon={<ShieldAlert size={17} />} label="High-risk IPs" value={num(t.highRiskIps)} sub="not blocked yet" tone={LEVEL_COLOR.critical} />
        <Stat icon={<Ban size={17} />} label="Blocked IPs" value={num(t.blockedIps)} sub="refused at the door" tone="#00754A" />
      </div>

      <div className="soc-grid soc-grid-2">
        <div className="soc-panel soc-fade">
          <div className="soc-panel-h" style={{ flexWrap: 'wrap' }}>
            <PanelTitle icon={Activity} tone="#0ea5e9">Traffic &amp; threats</PanelTitle>
            <span className="soc-legend"><span><i style={{ background: '#0ea5e9' }} />Traffic</span><span><i style={{ background: '#f59e0b' }} />Warnings</span><span><i style={{ background: '#e11d48' }} />Threats</span></span>
          </div>
          <div className="soc-panel-b"><Timeline data={data.timeline} hours={hours} minutes={data.bucketMinutes} /></div>
        </div>
        <div className="soc-panel soc-fade">
          <div className="soc-panel-h"><PanelTitle icon={Gauge} tone="#8b5cf6">Severity mix</PanelTitle></div>
          <div className="soc-panel-b">
            <SeverityDonut severities={data.severities} />
            <div style={{ height: 1, background: 'var(--soc-line)', margin: '18px 0 12px' }} />
            <div className="soc-label">What people did</div>
            {data.categories.slice(0, 6).map((c) => (
              <div className="soc-hbar" key={c.category}>
                <span className="soc-dim" style={{ textTransform: 'capitalize' }}>{c.category}</span>
                <div className="soc-hbar-track"><div className="soc-hbar-fill" style={{ width: `${(c.count / catMax) * 100}%`, background: ['attack', 'recon'].includes(c.category) ? 'linear-gradient(90deg,#f97316,#e11d48)' : 'linear-gradient(90deg,#00754A,#0ea5e9)' }} /></div>
                <span style={{ textAlign: 'right', fontWeight: 600 }}>{num(c.count)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="soc-grid soc-grid-2">
        <div className="soc-panel soc-fade">
          <div className="soc-panel-h"><PanelTitle icon={Crosshair} tone="#e11d48">Top threat sources</PanelTitle></div>
          {data.topThreats.length === 0 ? (
            <Empty art={<AllClear />} title="No hostile sources" text={`Nobody has probed, attacked or brute-forced the app in ${WINDOW_WORDS[hours] || 'this window'}.`} />
          ) : (
            <div className="soc-table-wrap">
              <table className="soc-table compact">
                <thead><tr><th>Source</th><th>Risk</th><th>Who</th><th>Signals</th><th /></tr></thead>
                <tbody>
                  {data.topThreats.map((r) => (
                    <tr key={r.ip} className="click" onClick={() => openIp(r.ip)}>
                      <td><span className="soc-ip">{r.ip}</span><div className="soc-faint" style={{ fontSize: 11, marginTop: 2 }}>{r.private ? 'internal' : 'internet'} · {ago(r.lastSeen)}</div></td>
                      <td><Risk score={r.score} /></td>
                      <td>{r.users.length ? r.users.map((u) => u.name).join(', ') : <span className="soc-faint">anonymous</span>}</td>
                      <td>
                        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                          {r.attacks > 0 && <span className="soc-tag blocked">{r.attacks} exploit</span>}
                          {r.probes > 0 && <span className="soc-tag new">{r.probes} probe</span>}
                          {r.failedLogins > 0 && <span className="soc-tag">{r.failedLogins} failed login</span>}
                          {r.forbidden > 0 && <span className="soc-tag violet">{r.forbidden} denied</span>}
                        </div>
                      </td>
                      <td onClick={(e) => e.stopPropagation()}>
                        {r.blocked ? <span className="soc-tag blocked">Blocked</span>
                          : <button type="button" className="soc-btn sm danger" onClick={() => askBlock(r.ip, `Risk ${r.score}/100`)}><Ban size={12} /> Block</button>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
        <div className="soc-panel soc-fade">
          <div className="soc-panel-h"><PanelTitle icon={ShieldAlert} tone="#f59e0b">Latest alerts</PanelTitle><span className="soc-faint" style={{ fontSize: 12 }}>{data.alerts.length}</span></div>
          <div style={{ maxHeight: 440, overflowY: 'auto' }}>
            {data.alerts.length === 0 ? <Empty art={<AllClear size={96} />} title="All quiet" text="No warnings or threats in this window." /> : data.alerts.map((a) => {
              const Icon = SEV_ICON[a.severity] || Info;
              const c = LEVEL_COLOR[a.severity];
              return (
                <div key={a._id} className="soc-alert" onClick={() => (a.user ? openUser(a.user) : openIp(a.ip))}>
                  <span className="soc-alert-dot" style={{ color: c, background: `${c}1f` }}><Icon size={15} /></span>
                  <div style={{ minWidth: 0 }}>
                    <div className="soc-alert-m">{a.action}</div>
                    <div className="soc-alert-meta"><Sev level={a.severity} /> {ago(a.createdAt)} · <span className="soc-mono">{a.ip}</span>{a.userName ? ` · ${a.userName}` : ''}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Live feed
function LiveFeed({ openIp, openUser }) {
  const [rows, setRows] = useState(null);
  const [paused, setPaused] = useState(false);
  const [hideNoise, setHideNoise] = useState(true);
  const [fresh, setFresh] = useState(() => new Set());
  const latest = useRef(null);

  useEffect(() => {
    let alive = true;
    latest.current = null;
    // First call loads the latest 60 events; later calls fetch only what arrived after the newest one shown
    const tick = async () => {
      const isFirst = latest.current === null;
      try {
        const qs = new URLSearchParams({ limit: isFirst ? '60' : '100', hours: '24', ...(hideNoise ? { hideNoise: '1' } : {}) });
        if (!isFirst) qs.set('after', latest.current);
        const d = await apiFetch(`/security/logs?${qs}`);
        if (!alive) return;
        const incoming = d.data || [];
        if (incoming.length) latest.current = incoming[0].createdAt;
        setRows((prev) => (isFirst || !prev ? incoming : [...incoming, ...prev].slice(0, 400)));
        setFresh(new Set(isFirst ? [] : incoming.map((r) => r._id)));
      } catch (e) {
        if (alive) toast.error(e.message, { id: 'soc-live' });
      }
    };
    tick();
    const id = paused ? null : setInterval(tick, 4000);
    return () => { alive = false; if (id) clearInterval(id); };
  }, [paused, hideNoise]);

  return (
    <div className="soc-panel soc-fade">
      <div className="soc-panel-h" style={{ flexWrap: 'wrap' }}>
        <span className="soc-panel-t">
          <span className="soc-term-bar"><i style={{ background: '#ff5f57' }} /><i style={{ background: '#febc2e' }} /><i style={{ background: '#28c840' }} /></span>
          <span style={{ marginLeft: 6 }}>live-events</span>
          <span className="soc-tag" style={{ gap: 6 }}><span className={`soc-live ${paused ? 'off' : ''}`} />{paused ? 'paused' : 'streaming · 4s'}</span>
        </span>
        <div className="soc-controls">
          <label className="soc-check"><input type="checkbox" checked={hideNoise} onChange={(e) => setHideNoise(e.target.checked)} /> Hide session checks</label>
          <button type="button" className={`soc-btn sm ${paused ? 'ok' : ''}`} onClick={() => setPaused((p) => !p)}>{paused ? <><Play size={12} /> Resume</> : <><Pause size={12} /> Pause</>}</button>
        </div>
      </div>
      {rows === null ? <Loading rows={8} /> : rows.length === 0 ? (
        <Empty art={<TerminalIdle />} title="Waiting for events" text="New requests appear here the moment they happen." />
      ) : (
        <div className="soc-term">
          {rows.map((r) => (
            <div key={r._id} className={`soc-term-row ${r.severity} ${fresh.has(r._id) ? 'soc-row-new' : ''}`}
              onClick={() => (r.user ? openUser(r.user) : openIp(r.ip))} title={`${r.method} ${r.path} → ${r.status} · ${r.device}`}>
              <span className="t">{clock(r.createdAt)}</span>
              <span className="lvl"><Sev level={r.severity} /></span>
              <span className="ip">{r.ip}</span>
              <span className="msg">
                {r.userName ? <span className="who">{r.userName}</span> : <span className="soc-faint">anon</span>}
                <span className="soc-faint"> › </span>{r.action} <span className="soc-faint">[{r.status}]</span>
              </span>
            </div>
          ))}
          {!paused && <div style={{ padding: '4px 18px' }}><span className="soc-cursor" /></div>}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- IP intelligence
function IpTable({ hours, refreshKey, openIp, askBlock, unblock }) {
  const [rows, setRows] = useState(null);
  const [q, setQ] = useState('');
  const [level, setLevel] = useState('');
  const [sort, setSort] = useState('risk');
  useEffect(() => {
    let alive = true;
    const t = setTimeout(() => {
      const qs = new URLSearchParams({ hours, sort, ...(q ? { q } : {}), ...(level ? { level } : {}) });
      apiFetch(`/security/ips?${qs}`).then((d) => { if (alive) setRows(d.data); }).catch((e) => toast.error(e.message));
    }, 250);
    return () => { alive = false; clearTimeout(t); };
  }, [hours, refreshKey, q, level, sort]);

  return (
    <div className="soc-panel soc-fade">
      <div className="soc-panel-h" style={{ flexWrap: 'wrap' }}>
        <PanelTitle icon={Radar} tone="#0ea5e9">Source IPs {rows && <span className="soc-faint" style={{ fontWeight: 400 }}>· {rows.length}</span>}</PanelTitle>
        <div className="soc-controls">
          <div className="soc-search"><Search size={14} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search IP, person or device" style={{ width: 220 }} aria-label="Search IPs" /></div>
          <select value={level} onChange={(e) => setLevel(e.target.value)} aria-label="Risk level">
            <option value="">All risk levels</option><option value="critical">Critical</option><option value="high">High</option><option value="elevated">Elevated</option><option value="low">Low</option>
          </select>
          <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort">
            <option value="risk">Riskiest first</option><option value="recent">Most recent</option><option value="requests">Most requests</option>
          </select>
        </div>
      </div>
      {!rows ? <Loading rows={6} /> : rows.length === 0 ? (
        <Empty art={<NoResults />} title="No matching IPs" text="Try a different search, risk level or a longer time window." />
      ) : (
        <div className="soc-table-wrap">
          <table className="soc-table">
            <thead><tr><th>IP address</th><th>Risk</th><th>Accounts</th><th>Device</th><th>Requests</th><th>Signals</th><th>Last seen</th><th /></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.ip} className={`click sev-${r.level === 'elevated' ? 'medium' : r.level}`} onClick={() => openIp(r.ip)}>
                  <td>
                    <span className="soc-ip">{r.ip}</span>
                    <div className="soc-faint" style={{ fontSize: 11, marginTop: 2 }}>{r.private ? 'internal network' : 'internet'}</div>
                  </td>
                  <td><Risk score={r.score} /><div style={{ marginTop: 6 }}><Sev level={r.level} /></div></td>
                  <td style={{ minWidth: 170 }}>
                    {r.users.length ? (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <div style={{ display: 'flex' }}>{r.users.slice(0, 3).map((u, i) => <span key={u.id} style={{ marginLeft: i ? -8 : 0, boxShadow: '0 0 0 2px #0e1624', borderRadius: 10 }}><Avatar name={u.name} size={26} /></span>)}</div>
                        <span style={{ fontSize: 12 }}>{r.users.map((u) => u.name).join(', ')}</span>
                      </div>
                    ) : <span className="soc-faint">anonymous</span>}
                  </td>
                  <td className="soc-dim" style={{ minWidth: 150, fontSize: 12 }}>
                    {r.devices.slice(0, 2).map((dv) => <div key={dv}>{dv}</div>)}{r.devices.length > 2 && <div className="soc-faint">+{r.devices.length - 2} more</div>}
                  </td>
                  <td style={{ fontWeight: 600 }}>{num(r.requests)}<div className="soc-faint" style={{ fontSize: 11, fontWeight: 400 }}>{num(r.writes)} changes</div></td>
                  <td style={{ minWidth: 150 }}>
                    <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                      {r.attacks > 0 && <span className="soc-tag blocked">{r.attacks} exploit</span>}
                      {r.probes > 0 && <span className="soc-tag new">{r.probes} probe</span>}
                      {r.failedLogins > 0 && <span className="soc-tag">{r.failedLogins} failed login</span>}
                      {r.forbidden > 0 && <span className="soc-tag violet">{r.forbidden} denied</span>}
                      {!r.attacks && !r.probes && !r.failedLogins && !r.forbidden && <span className="soc-faint" style={{ fontSize: 12 }}>clean</span>}
                    </div>
                  </td>
                  <td className="soc-dim" style={{ whiteSpace: 'nowrap' }}>{ago(r.lastSeen)}</td>
                  <td onClick={(e) => e.stopPropagation()}>
                    {r.blocked
                      ? <button type="button" className="soc-btn sm ok" onClick={() => unblock(r.ip)}><ShieldCheck size={12} /> Unblock</button>
                      : <button type="button" className="soc-btn sm danger" onClick={() => askBlock(r.ip, r.score ? `Risk ${r.score}/100 (${r.level})` : '')}><Ban size={12} /> Block</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- People
function People({ hours, refreshKey, openUser }) {
  const [rows, setRows] = useState(null);
  useEffect(() => {
    let alive = true;
    apiFetch(`/security/users?hours=${hours}`).then((d) => { if (alive) setRows(d.data); }).catch((e) => toast.error(e.message));
    return () => { alive = false; };
  }, [hours, refreshKey]);
  if (!rows) return <div className="soc-panel"><Loading rows={5} /></div>;
  if (!rows.length) return <div className="soc-panel"><Empty art={<TeamShield />} title="No accounts yet" text="Team members you add will show up here with their activity." /></div>;
  return (
    <div className="soc-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))' }}>
      {rows.map((u) => (
        <button type="button" key={u.id} className="soc-panel soc-person soc-fade" onClick={() => openUser(u.id)}
          style={{ borderColor: u.score >= 40 ? `${riskColor(u.score)}99` : undefined }}>
          <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
            <Avatar name={u.name} size={44} />
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ fontWeight: 700, color: 'var(--soc-text)', fontSize: 15, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{u.name}</div>
              <div className="soc-faint" style={{ fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{u.email}</div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-end', flexShrink: 0 }}>
              <span className={`soc-tag ${u.role === 'admin' ? 'violet' : ''}`} style={{ textTransform: 'capitalize' }}>{u.role}</span>
              {u.status !== 'active' && <span className="soc-tag blocked">{u.status}</span>}
            </div>
          </div>
          <div style={{ margin: '16px 0 14px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 6 }}><span className="soc-dim">Risk</span><Sev level={u.level} /></div>
            <Risk score={u.score} />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6, textAlign: 'center' }}>
            {[['Events', u.requests], ['Changes', u.writes], ['IPs', u.ips.length], ['Denied', u.forbidden]].map(([k, v]) => (
              <div key={k} style={{ padding: '8px 4px', borderRadius: 10, background: 'var(--soc-panel-2)' }}>
                <div style={{ fontSize: 16, fontWeight: 700, color: k === 'Denied' && v ? LEVEL_COLOR.high : 'var(--soc-text)' }}>{num(v)}</div>
                <div className="soc-faint" style={{ fontSize: 10 }}>{k}</div>
              </div>
            ))}
          </div>
          <div className="soc-faint" style={{ fontSize: 12, marginTop: 12, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {u.lastSeen ? <>Last seen {ago(u.lastSeen)} · <span className="soc-mono">{u.ips.slice(0, 2).join(', ')}</span></> : 'No activity in this window'}
          </div>
        </button>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- Event logs
const CATEGORIES = ['auth', 'session', 'sales', 'stock', 'admin', 'data', 'marketing', 'public', 'security', 'recon', 'attack', 'error', 'system'];
function Logs({ hours, refreshKey, openIp, openUser }) {
  const [rows, setRows] = useState(null);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [f, setF] = useState({ q: '', minSeverity: '', category: '', hideNoise: true });
  useEffect(() => {
    let alive = true;
    const t = setTimeout(() => {
      const qs = new URLSearchParams({ hours, page, limit: 50 });
      if (f.q) qs.set('q', f.q);
      if (f.minSeverity) qs.set('minSeverity', f.minSeverity);
      if (f.category) qs.set('category', f.category);
      if (f.hideNoise) qs.set('hideNoise', '1');
      apiFetch(`/security/logs?${qs}`).then((d) => {
        if (!alive) return;
        setRows(d.data); setPages(d.pagination.totalPages); setTotal(d.pagination.total);
      }).catch((e) => toast.error(e.message));
    }, 250);
    return () => { alive = false; clearTimeout(t); };
  }, [hours, refreshKey, page, f]);
  const set = (k, v) => { setF((p) => ({ ...p, [k]: v })); setPage(1); };

  return (
    <div className="soc-panel soc-fade">
      <div className="soc-panel-h" style={{ flexWrap: 'wrap' }}>
        <PanelTitle icon={ScrollText} tone="#8b5cf6">Event log <span className="soc-faint" style={{ fontWeight: 400 }}>· {num(total)}</span></PanelTitle>
        <div className="soc-controls">
          <div className="soc-search"><Search size={14} /><input value={f.q} onChange={(e) => set('q', e.target.value)} placeholder="Search activity, path, IP, email" style={{ width: 240 }} aria-label="Search events" /></div>
          <select value={f.minSeverity} onChange={(e) => set('minSeverity', e.target.value)} aria-label="Minimum severity">
            <option value="">Any severity</option><option value="low">Low and above</option><option value="medium">Medium and above</option><option value="high">High and above</option><option value="critical">Critical only</option>
          </select>
          <select value={f.category} onChange={(e) => set('category', e.target.value)} aria-label="Category">
            <option value="">All categories</option>{CATEGORIES.map((c) => <option key={c} value={c}>{c[0].toUpperCase() + c.slice(1)}</option>)}
          </select>
          <label className="soc-check"><input type="checkbox" checked={f.hideNoise} onChange={(e) => set('hideNoise', e.target.checked)} /> Hide session checks</label>
        </div>
      </div>
      {!rows ? <Loading rows={8} /> : rows.length === 0 ? <Empty art={<NoResults />} title="No events match" text="Loosen the filters or pick a longer time window." /> : (
        <div className="soc-table-wrap">
          <table className="soc-table">
            <thead><tr><th>Time</th><th>Severity</th><th>Source</th><th>Who</th><th>Activity</th><th>Request</th><th>Result</th><th>Device</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r._id} className={`sev-${r.severity}`}>
                  <td className="soc-dim" style={{ whiteSpace: 'nowrap', fontSize: 12 }}>{stamp(r.createdAt)}</td>
                  <td><Sev level={r.severity} /></td>
                  <td><button type="button" className="soc-ip" onClick={() => openIp(r.ip)}>{r.ip}</button></td>
                  <td style={{ whiteSpace: 'nowrap' }}>
                    {r.user ? (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <Avatar name={r.userName} size={24} />
                        <div><button type="button" className="soc-user" onClick={() => openUser(r.user)}>{r.userName}</button>{r.role && <div className="soc-faint" style={{ fontSize: 11, textTransform: 'capitalize' }}>{r.role}</div>}</div>
                      </div>
                    ) : <span className="soc-faint">{r.email || 'anonymous'}</span>}
                  </td>
                  <td style={{ minWidth: 260 }}>
                    {r.action}
                    {r.tags?.length > 0 && <div style={{ display: 'flex', gap: 4, marginTop: 5, flexWrap: 'wrap' }}>{r.tags.map((t) => <span key={t} className="soc-tag">{t.replace(/_/g, ' ')}</span>)}</div>}
                  </td>
                  <td style={{ fontSize: 12, maxWidth: 260, overflowWrap: 'anywhere' }}><span className={`soc-method ${r.method}`}>{r.method}</span> <span className="soc-dim soc-mono">{r.path}</span></td>
                  <td><Status code={r.status} /><div className="soc-faint" style={{ fontSize: 11 }}>{r.durationMs} ms</div></td>
                  <td className="soc-dim" style={{ fontSize: 12, whiteSpace: 'nowrap' }}>{r.device}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="soc-pager">
        <span>Page {page} of {pages}</span>
        <div className="soc-controls">
          <button type="button" className="soc-btn sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}><ChevronLeft size={13} /> Previous</button>
          <button type="button" className="soc-btn sm" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>Next <ChevronRight size={13} /></button>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Blocklist
function Blocklist({ refreshKey, askBlock, unblock, openIp }) {
  const [rows, setRows] = useState(null);
  const [ip, setIp] = useState('');
  useEffect(() => {
    let alive = true;
    apiFetch('/security/blocks').then((d) => { if (alive) setRows(d.data); }).catch((e) => toast.error(e.message));
    return () => { alive = false; };
  }, [refreshKey]);
  return (
    <div className="soc-grid" style={{ gap: 16 }}>
      <form className="soc-panel soc-fade" style={{ display: 'flex', gap: 18, flexWrap: 'wrap', alignItems: 'center', padding: 20 }}
        onSubmit={(e) => { e.preventDefault(); if (ip.trim()) askBlock(ip.trim(), 'Manual block'); }}>
        <Firewall size={84} />
        <div style={{ flex: '1 1 260px', minWidth: 0 }}>
          <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--soc-text)' }}>Block an IP address</div>
          <div className="soc-dim" style={{ fontSize: 13, margin: '4px 0 12px' }}>Every request from it will be refused — website, dashboard and API.</div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <input value={ip} onChange={(e) => setIp(e.target.value)} placeholder="e.g. 203.0.113.9 or 2001:db8::1" aria-label="IP address to block" style={{ flex: '1 1 220px' }} />
            <button type="submit" className="soc-btn danger" disabled={!ip.trim()}><Ban size={14} /> Block IP</button>
          </div>
        </div>
      </form>
      <div className="soc-panel soc-fade">
        <div className="soc-panel-h"><PanelTitle icon={Ban} tone="#e11d48">Active blocks {rows && <span className="soc-faint" style={{ fontWeight: 400 }}>· {rows.length}</span>}</PanelTitle></div>
        {!rows ? <Loading rows={3} /> : rows.length === 0 ? <Empty art={<Firewall tone="#00754A" />} title="No IPs blocked" text="When you block a source from a dossier or the IP list, it shows up here." /> : (
          <div className="soc-table-wrap">
            <table className="soc-table">
              <thead><tr><th>IP address</th><th>Reason</th><th>Blocked by</th><th>Since</th><th>Expires</th><th>Refused</th><th /></tr></thead>
              <tbody>
                {rows.map((b) => (
                  <tr key={b._id} className="sev-critical">
                    <td><button type="button" className="soc-ip" onClick={() => openIp(b.ip)}>{b.ip}</button></td>
                    <td style={{ maxWidth: 280 }}>{b.reason || <span className="soc-faint">—</span>}</td>
                    <td>{b.blockedByName ? <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Avatar name={b.blockedByName} size={24} />{b.blockedByName}</div> : '—'}</td>
                    <td className="soc-dim" style={{ fontSize: 12 }}>{stamp(b.createdAt)}</td>
                    <td style={{ fontSize: 12 }}>{b.expiresAt ? stamp(b.expiresAt) : <span className="soc-tag blocked">Permanent</span>}</td>
                    <td><span style={{ fontWeight: 700 }}>{num(b.hits)}</span>{b.lastHitAt && <div className="soc-faint" style={{ fontSize: 11 }}>last {ago(b.lastHitAt)}</div>}</td>
                    <td><button type="button" className="soc-btn sm ok" onClick={() => unblock(b.ip)}><ShieldCheck size={12} /> Unblock</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Dossier (IP or person)
function Report({ a }) {
  const c = a.level === 'low' ? '#00754A' : LEVEL_COLOR[a.level] || '#00754A';
  return (
    <div className="soc-report soc-fade" style={{ borderColor: `${c}66` }}>
      <div className="soc-report-h">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span className="soc-stat-ico" style={{ '--tone': c, width: 42, height: 42, borderRadius: 13 }}><ScanSearch size={19} /></span>
          <div>
            <div className="soc-faint" style={{ fontSize: 12 }}>Analyst assessment</div>
            <div className="soc-verdict" style={{ color: c }}>{a.verdict}</div>
          </div>
        </div>
        <div style={{ width: 200 }}><div className="soc-faint" style={{ fontSize: 12, marginBottom: 6 }}>Risk score</div><Risk score={a.score} /></div>
      </div>
      {a.findings.map((f, i) => (
        <div className="soc-finding" key={i}><div><Sev level={f.level} /></div><div>{f.text}</div></div>
      ))}
      <div className="soc-reco"><ShieldCheck size={18} style={{ color: 'var(--soc-accent)', flexShrink: 0, marginTop: 1 }} /><div><b className="soc-accent">Recommended: </b>{a.recommendation}</div></div>
    </div>
  );
}

function EventList({ events, openIp, showIp = true }) {
  if (!events.length) return <Empty art={<TerminalIdle size={100} />} title="No events" />;
  return (
    <div className="soc-term boxed" style={{ maxHeight: 380 }}>
      {events.map((r) => (
        <div key={r._id} className={`soc-term-row ${r.severity}`} style={{ gridTemplateColumns: showIp ? '118px 84px 120px minmax(0,1fr)' : '118px 84px minmax(0,1fr)', cursor: 'default' }} title={`${r.method} ${r.path} → ${r.status} · ${r.device}`}>
          <span className="t">{stamp(r.createdAt)}</span>
          <span className="lvl"><Sev level={r.severity} /></span>
          {showIp && <span className="ip"><button type="button" className="soc-ip" onClick={() => openIp(r.ip)}>{r.ip}</button></span>}
          <span className="msg">{r.userName && <span className="who">{r.userName} › </span>}{r.action} <span className="soc-faint">[{r.status}]</span></span>
        </div>
      ))}
    </div>
  );
}

function Dossier({ target, hours, refreshKey, close, openIp, openUser, askBlock, unblock }) {
  const [d, setD] = useState(null);
  useEffect(() => {
    let alive = true;
    const url = target.kind === 'ip' ? `/security/ips/${encodeURIComponent(target.id)}?hours=${hours}` : `/security/users/${target.id}?hours=${hours}`;
    apiFetch(url).then((r) => { if (alive) setD(r.data); }).catch((e) => { toast.error(e.message); close(); });
    return () => { alive = false; };
  }, [target, hours, refreshKey, close]);

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [close]);

  const isIp = target.kind === 'ip';
  const tone = d?.assessment ? (d.assessment.level === 'low' ? '#00754A' : LEVEL_COLOR[d.assessment.level]) : isIp ? '#0ea5e9' : '#8b5cf6';
  return createPortal(
    <div className="soc-drawer-bg" onClick={close}>
      <aside className="soc soc-drawer" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={isIp ? `IP dossier ${target.id}` : 'Person dossier'}>
        <div className="soc-dossier-head">
          <div style={{ display: 'flex', gap: 16, alignItems: 'center', minWidth: 0 }}>
            {isIp ? <GlobeNode tone={tone} /> : <PersonPrint tone={tone} />}
            <div style={{ minWidth: 0 }}>
              <div className="soc-faint" style={{ fontSize: 12 }}>{isIp ? 'IP dossier' : 'Person dossier'} · {WINDOW_WORDS[hours] || `${hours}h`}</div>
              <div style={{ fontSize: 24, fontWeight: 700, color: 'var(--soc-text)', letterSpacing: '-0.02em', overflowWrap: 'anywhere', fontFamily: isIp ? 'var(--soc-mono)' : undefined }}>
                {isIp ? target.id : d?.user?.name || '…'}
              </div>
              {d && isIp && (
                <div style={{ display: 'flex', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
                  <span className="soc-tag"><Globe size={11} style={{ marginRight: 4 }} />{d.private ? 'Internal network' : 'Public internet'}</span>
                  {d.blocked && <span className="soc-tag blocked">Blocked{d.blocked.expiresAt ? ` until ${stamp(d.blocked.expiresAt)}` : ' permanently'}</span>}
                  {d.isYou && <span className="soc-tag new">This is your IP</span>}
                </div>
              )}
              {d && !isIp && d.user && (
                <div style={{ display: 'flex', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
                  <span className="soc-tag">{d.user.email}</span>
                  <span className={`soc-tag ${d.user.role === 'admin' ? 'violet' : ''}`} style={{ textTransform: 'capitalize' }}>{d.user.role}</span>
                  <span className={`soc-tag ${d.user.status !== 'active' ? 'blocked' : ''}`} style={{ textTransform: 'capitalize' }}>{d.user.status}</span>
                </div>
              )}
            </div>
          </div>
          <div className="soc-controls">
            {d && isIp && !d.isYou && (d.blocked
              ? <button type="button" className="soc-btn ok" onClick={() => unblock(target.id)}><ShieldCheck size={14} /> Unblock</button>
              : <button type="button" className="soc-btn danger" onClick={() => askBlock(target.id, d.assessment ? `${d.assessment.verdict} — risk ${d.assessment.score}/100` : 'Manual block')}><Ban size={14} /> Block IP</button>)}
            <button type="button" className="soc-btn icon" onClick={close} aria-label="Close"><X size={16} /></button>
          </div>
        </div>

        {!d ? <div className="soc-panel"><Loading rows={7} /></div> : d.empty ? (
          <div className="soc-panel"><Empty art={<NoResults />} title="Nothing recorded" text={`No activity ${isIp ? 'from this IP' : 'for this person'} in ${WINDOW_WORDS[hours] || 'this window'}. Try a longer window.`} /></div>
        ) : (
          <div className="soc-grid" style={{ gap: 16 }}>
            <Report a={d.assessment} />

            <div className="soc-kv">
              {[
                ['Events', d.stats.requests], ['Changes', d.stats.writes],
                ['Failed sign-ins', d.stats.failedLogins, LEVEL_COLOR.medium], ['Denied', d.stats.forbidden, LEVEL_COLOR.high],
                ['Probes', d.stats.probes, LEVEL_COLOR.high], ['Exploits', d.stats.attacks, LEVEL_COLOR.critical],
              ].map(([k, v, c]) => <div key={k}><div className="k">{k}</div><div className="v" style={{ color: c && v ? c : undefined }}>{num(v)}</div></div>)}
            </div>

            {isIp && d.accounts?.length > 0 && (
              <div className="soc-panel">
                <div className="soc-panel-h"><PanelTitle icon={Users} tone="#8b5cf6">Accounts used from this IP</PanelTitle></div>
                <div className="soc-panel-b" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {d.accounts.map((a) => (
                    <button type="button" key={a.id} className="soc-btn" style={{ height: 44, paddingLeft: 6 }} onClick={() => openUser(a.id)}>
                      <Avatar name={a.name} size={30} /> <span>{a.name}</span> <span className="soc-faint" style={{ fontWeight: 400, textTransform: 'capitalize' }}>{a.role}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
            {isIp && d.stats.emails?.length > 0 && (
              <div className="soc-panel">
                <div className="soc-panel-h"><PanelTitle icon={KeyRound} tone="#f59e0b">Accounts targeted at sign-in</PanelTitle></div>
                <div className="soc-panel-b" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{d.stats.emails.map((e) => <span key={e} className="soc-tag new">{e}</span>)}</div>
              </div>
            )}

            {!isIp && d.sources?.length > 0 && (
              <div className="soc-panel">
                <div className="soc-panel-h"><PanelTitle icon={Globe} tone="#0ea5e9">Where they connected from</PanelTitle></div>
                <div className="soc-table-wrap">
                  <table className="soc-table">
                    <thead><tr><th>IP</th><th>Device</th><th>Events</th><th>Last</th><th /></tr></thead>
                    <tbody>
                      {d.sources.map((s) => (
                        <tr key={`${s.ip}|${s.device}`}>
                          <td><button type="button" className="soc-ip" onClick={() => openIp(s.ip)}>{s.ip}</button>{s.newIp && <> <span className="soc-tag new">New</span></>}</td>
                          <td className="soc-dim">{s.device}</td>
                          <td style={{ fontWeight: 600 }}>{num(s.count)}</td>
                          <td className="soc-dim">{ago(s.last)}</td>
                          <td>{s.blocked ? <span className="soc-tag blocked">Blocked</span>
                            : <button type="button" className="soc-btn sm danger" onClick={() => askBlock(s.ip, `Used by ${d.user.name}`)}><Ban size={11} /> Block</button>}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div className="soc-panel">
              <div className="soc-panel-h"><PanelTitle icon={Activity} tone="#00754A">What they did</PanelTitle></div>
              <div className="soc-panel-b">
                {d.topActions.map((a) => {
                  const bad = /Access denied|probe|payload|Failed|Rate limit|wrong/i.test(a.action);
                  return (
                    <div key={a.action} className="soc-hbar" style={{ gridTemplateColumns: 'minmax(0,1fr) 120px 40px' }}>
                      <span style={{ overflowWrap: 'anywhere', fontSize: 13 }}>{a.action}</span>
                      <div className="soc-hbar-track"><div className="soc-hbar-fill" style={{ width: `${(a.count / d.topActions[0].count) * 100}%`, background: bad ? 'linear-gradient(90deg,#f97316,#e11d48)' : 'linear-gradient(90deg,#00754A,#0ea5e9)' }} /></div>
                      <span style={{ textAlign: 'right', fontWeight: 600 }}>{a.count}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="soc-label">Event timeline · latest {d.events.length}</div>
              <EventList events={d.events} openIp={openIp} showIp={!isIp} />
            </div>
          </div>
        )}
      </aside>
    </div>,
    document.body
  );
}

// ---------------------------------------------------------------- Block dialog
function BlockDialog({ ip, reason: initialReason, onCancel, onDone }) {
  const [reason, setReason] = useState(initialReason || '');
  const [hours, setHours] = useState(0);
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const r = await apiFetch('/security/blocks', { method: 'POST', body: { ip, reason, hours } });
      toast.success(r.message || `${ip} blocked`);
      onDone();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };
  return createPortal(
    <div className="soc-modal-bg" onClick={onCancel}>
      <form className="soc soc-modal" onClick={(e) => e.stopPropagation()} onSubmit={submit} role="dialog" aria-modal="true" aria-label={`Block ${ip}`}>
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 6 }}><Firewall size={110} /></div>
        <div style={{ textAlign: 'center', fontSize: 20, fontWeight: 700, color: 'var(--soc-text)' }}>Block this IP?</div>
        <div style={{ textAlign: 'center', margin: '6px 0 14px' }}><span className="soc-ip" style={{ fontSize: 16, cursor: 'default' }}>{ip}</span></div>
        <p className="soc-dim" style={{ fontSize: 13, marginBottom: 18, lineHeight: 1.55, textAlign: 'center' }}>
          Every request from this address will be refused. Staff on the same network (shop Wi-Fi, mobile carrier) would be locked out too.
        </p>
        <label className="soc-label" htmlFor="soc-reason">Reason</label>
        <input id="soc-reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} placeholder="e.g. password spraying against staff accounts" style={{ width: '100%', marginBottom: 14 }} />
        <span className="soc-label">How long</span>
        <div className="soc-seg" style={{ marginBottom: 22, flexWrap: 'wrap', width: '100%' }}>
          {BLOCK_DURATIONS.map((d) => (
            <button type="button" key={d.h} className={`soc-btn sm ${hours === d.h ? 'on' : ''}`} style={{ flex: 1 }} onClick={() => setHours(d.h)}>{d.label}</button>
          ))}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.4fr', gap: 10 }}>
          <button type="button" className="soc-btn" onClick={onCancel}>Cancel</button>
          <button type="submit" className="soc-btn danger" disabled={busy} autoFocus>{busy ? <Loader2 size={14} className="soc-spin" /> : <Ban size={14} />} Block {hours ? `for ${BLOCK_DURATIONS.find((d) => d.h === hours).label}` : 'permanently'}</button>
        </div>
      </form>
    </div>,
    document.body
  );
}

// ---------------------------------------------------------------- Page
export default function SecurityCenter() {
  const [tab, setTab] = useState('overview');
  const [hours, setHours] = useState(24);
  const [refreshKey, setRefreshKey] = useState(0);
  const [auto, setAuto] = useState(true);
  const [dossier, setDossier] = useState(null);
  const [blockTarget, setBlockTarget] = useState(null);
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(() => setRefreshKey((k) => k + 1), []);
  const openIp = useCallback((ip) => setDossier({ kind: 'ip', id: ip }), []);
  const openUser = useCallback((id) => setDossier({ kind: 'user', id: String(id) }), []);
  const closeDossier = useCallback(() => setDossier(null), []);
  const askBlock = useCallback((ip, reason = '') => setBlockTarget({ ip, reason }), []);
  const unblock = useCallback(async (ip) => {
    try {
      const r = await apiFetch(`/security/blocks/${encodeURIComponent(ip)}`, { method: 'DELETE' });
      toast.success(r.message || `${ip} unblocked`);
      setRefreshKey((k) => k + 1);
    } catch (e) {
      toast.error(e.message);
    }
  }, []);

  // Auto-refresh the analysis views (the live feed polls on its own)
  useEffect(() => {
    if (!auto || tab === 'live') return undefined;
    const id = setInterval(() => setRefreshKey((k) => k + 1), 20000);
    return () => clearInterval(id);
  }, [auto, tab]);

  // Overview data powers the hero (posture) and the Overview tab
  useEffect(() => {
    let alive = true;
    const t = setTimeout(() => setLoading(true), 0);
    apiFetch(`/security/overview?hours=${hours}`)
      .then((d) => { if (alive) setOverview(d.data); })
      .catch((e) => { if (alive) toast.error(e.message, { id: 'soc-ov' }); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; clearTimeout(t); };
  }, [hours, refreshKey]);

  const level = overview?.posture?.level || 'low';
  const pc = level === 'low' ? '#00754A' : LEVEL_COLOR[level];
  const P = POSTURE[level];
  const t = overview?.totals;

  return (
    <div className="animate-fade-in-up">
      <div className="soc">
        <section className="soc-hero" data-level={level}>
          <div style={{ minWidth: 0 }}>
            <span className="soc-eyebrow"><span className={`soc-live ${auto ? '' : 'off'}`} /> Security Center · {auto ? 'live' : 'paused'}</span>
            <h2 className="soc-hero-title">{overview ? P.title : 'Scanning…'}</h2>
            <p className="soc-hero-sub">{overview ? P.sub : 'Loading the latest activity across every IP and account.'}</p>
            <div className="soc-hero-meta">
              <span className="soc-pill" style={{ borderColor: `${pc}66` }}><Gauge size={14} style={{ color: pc }} /> Threat level <b style={{ color: pc }}>{P.word}</b></span>
              {t && <span className="soc-pill"><Activity size={14} /> <b>{num(t.requests)}</b> events</span>}
              {t && <span className="soc-pill"><Globe size={14} /> <b>{num(t.uniqueIps)}</b> IPs</span>}
              {t && <span className="soc-pill"><Users size={14} /> <b>{num(t.activeUsers)}</b> people</span>}
              {t?.highRiskIps > 0 && (
                <button type="button" className="soc-btn danger" onClick={() => { const top = overview.topThreats.find((r) => !r.blocked); if (top) openIp(top.ip); }}>
                  <Crosshair size={14} /> Investigate top threat
                </button>
              )}
            </div>
          </div>
          <div className="soc-hero-art"><RadarShield level={level} size={220} /></div>
        </section>

        <div className="soc-toolbar">
          <div className="soc-tabs" role="tablist" aria-label="Security Center sections">
            {TABS.map((tb) => (
              <button type="button" key={tb.id} role="tab" aria-selected={tab === tb.id} className={`soc-tab ${tab === tb.id ? 'on' : ''}`} onClick={() => setTab(tb.id)}>
                <tb.icon size={15} /> {tb.label}
                {tb.id === 'ips' && t?.highRiskIps > 0 && <span className="soc-count">{t.highRiskIps}</span>}
              </button>
            ))}
          </div>
          <div className="soc-controls">
            <div className="soc-seg" role="group" aria-label="Time window">
              {WINDOWS.map((w) => (
                <button type="button" key={w.h} className={`soc-btn ${hours === w.h ? 'on' : ''}`} onClick={() => setHours(w.h)}>{w.label}</button>
              ))}
            </div>
            <button type="button" className={`soc-btn ${auto ? 'on' : ''}`} onClick={() => setAuto((a) => !a)} title="Refresh every 20 seconds">
              {auto ? <Pause size={14} /> : <Play size={14} />} Auto
            </button>
            <button type="button" className="soc-btn icon" onClick={refresh} title="Refresh now" aria-label="Refresh now">
              <RefreshCw size={15} className={loading ? 'soc-spin' : ''} />
            </button>
          </div>
        </div>

        {tab === 'overview' && <Overview data={overview} hours={hours} openIp={openIp} openUser={openUser} askBlock={askBlock} />}
        {tab === 'live' && <LiveFeed openIp={openIp} openUser={openUser} />}
        {tab === 'ips' && <IpTable hours={hours} refreshKey={refreshKey} openIp={openIp} askBlock={askBlock} unblock={unblock} />}
        {tab === 'people' && <People hours={hours} refreshKey={refreshKey} openUser={openUser} />}
        {tab === 'logs' && <Logs hours={hours} refreshKey={refreshKey} openIp={openIp} openUser={openUser} />}
        {tab === 'blocks' && <Blocklist refreshKey={refreshKey} askBlock={askBlock} unblock={unblock} openIp={openIp} />}

        <div className="soc-foot">
          <EyeOff size={13} /> Every request is kept for 90 days with its IP, account and device. Passwords, OTPs and tokens are never stored.
        </div>
      </div>

      {dossier && <Dossier target={dossier} hours={hours} refreshKey={refreshKey} close={closeDossier} openIp={openIp} openUser={openUser} askBlock={askBlock} unblock={unblock} />}
      {blockTarget && <BlockDialog ip={blockTarget.ip} reason={blockTarget.reason} onCancel={() => setBlockTarget(null)} onDone={() => { setBlockTarget(null); refresh(); }} />}
    </div>
  );
}
