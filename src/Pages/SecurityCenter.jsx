import { useState, useEffect, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  ShieldAlert, Activity, Radar, Users, ScrollText, Ban, RefreshCw, Loader2, X, Globe, KeyRound,
  Bug, Lock, UserX, Gauge, Terminal, Pause, Play, Search, ShieldCheck, Fingerprint, ChevronLeft, ChevronRight, Crosshair,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { apiFetch } from '../utils/api';
import './security-center.css';

const WINDOWS = [
  { h: 1, label: '1H' }, { h: 24, label: '24H' }, { h: 168, label: '7D' }, { h: 720, label: '30D' },
];
const TABS = [
  { id: 'overview', label: 'Overview', icon: Gauge },
  { id: 'live', label: 'Live Feed', icon: Terminal },
  { id: 'ips', label: 'IP Intelligence', icon: Radar },
  { id: 'people', label: 'People', icon: Users },
  { id: 'logs', label: 'Event Logs', icon: ScrollText },
  { id: 'blocks', label: 'Blocklist', icon: Ban },
];
const LEVEL_COLOR = { info: '#64748b', low: '#38bdf8', elevated: '#f5b83d', medium: '#f5b83d', high: '#ff7a45', critical: '#ff3d6e' };
const riskColor = (score) => (score >= 70 ? LEVEL_COLOR.critical : score >= 40 ? LEVEL_COLOR.high : score >= 15 ? LEVEL_COLOR.elevated : '#2ee6a6');
const BLOCK_DURATIONS = [
  { h: 1, label: '1 hour' }, { h: 24, label: '24 hours' }, { h: 168, label: '7 days' }, { h: 720, label: '30 days' }, { h: 0, label: 'Permanent' },
];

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

function Sev({ level }) {
  return <span className={`soc-sev ${level || 'info'}`}>{level || 'info'}</span>;
}

function Risk({ score }) {
  const c = riskColor(score);
  return (
    <div className="soc-risk" title={`Risk score ${score}/100`}>
      <div className="soc-risk-bar"><div className="soc-risk-fill" style={{ width: `${Math.max(3, score)}%`, background: c, boxShadow: score >= 40 ? `0 0 8px ${c}` : 'none' }} /></div>
      <span className="soc-risk-n" style={{ color: c }}>{score}</span>
    </div>
  );
}

function Status({ code }) {
  return <span className={`soc-status s${String(code)[0]}`}>{code}</span>;
}

function Empty({ children }) {
  return <div className="soc-empty">{children}</div>;
}

function Spinner() {
  return <div className="soc-empty"><Loader2 size={18} className="soc-spin" style={{ display: 'inline' }} /> querying sensors…</div>;
}

function Stat({ icon, label, value, sub, tone }) {
  return (
    <div className="soc-stat" style={{ '--tone': tone }}>
      <div className="soc-stat-l">{icon} {label}</div>
      <div className="soc-stat-v" style={tone && Number(String(value).replace(/,/g, '')) > 0 ? { color: tone } : undefined}>{value}</div>
      {sub && <div className="soc-stat-s">{sub}</div>}
    </div>
  );
}

// Stacked bars: threats (red) / warnings (amber) / normal traffic (slate) per time bucket
function Timeline({ data, hours }) {
  if (!data.length) return <Empty>No traffic recorded in this window.</Empty>;
  const W = 720, H = 180, P = 22;
  const max = Math.max(...data.map((d) => d.total), 1);
  const bw = (W - P) / data.length;
  const label = (iso) => {
    const d = new Date(iso);
    return hours <= 24 ? `${pad(d.getHours())}:00` : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
  };
  const every = Math.ceil(data.length / 8);
  const y = (v) => ((H - P) * v) / max;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="soc-chart" preserveAspectRatio="none" role="img" aria-label="Requests and threats over time">
      {[0.25, 0.5, 0.75, 1].map((f) => (
        <line key={f} x1={P} x2={W} y1={H - P - (H - P) * f} y2={H - P - (H - P) * f} stroke="#1c2a38" strokeDasharray="3 4" />
      ))}
      <text x={0} y={10} fill="#4d6276" fontSize="9" fontFamily="monospace">{max}</text>
      {data.map((d, i) => {
        const x = P + i * bw + bw * 0.15;
        const w = Math.max(1, bw * 0.7);
        const normal = d.total - d.threats - d.warnings;
        const hT = y(d.threats), hW = y(d.warnings), hN = y(normal);
        const base = H - P;
        return (
          <g key={d.at}>
            <title>{`${stamp(d.at)} — ${d.total} requests, ${d.warnings} warnings, ${d.threats} threats`}</title>
            <rect x={x} y={base - hN - hW - hT} width={w} height={hN} fill="#2b4256" rx="1" />
            <rect x={x} y={base - hW - hT} width={w} height={hW} fill="#f5b83d" rx="1" />
            <rect x={x} y={base - hT} width={w} height={hT} fill="#ff3d6e" rx="1" />
            {i % every === 0 && <text x={x + w / 2} y={H - 6} fill="#4d6276" fontSize="9" textAnchor="middle" fontFamily="monospace">{label(d.at)}</text>}
          </g>
        );
      })}
    </svg>
  );
}

// ---------------------------------------------------------------- Overview
function Overview({ hours, refreshKey, openIp, openUser, askBlock }) {
  const [data, setData] = useState(null);
  useEffect(() => {
    let alive = true;
    apiFetch(`/security/overview?hours=${hours}`)
      .then((d) => { if (alive) setData(d.data); })
      .catch((e) => toast.error(e.message));
    return () => { alive = false; };
  }, [hours, refreshKey]);

  if (!data) return <Spinner />;
  const t = data.totals;
  const sevMax = Math.max(...data.severities.map((s) => s.count), 1);
  const catMax = Math.max(...data.categories.map((c) => c.count), 1);
  return (
    <div className="soc-grid" style={{ gap: 16 }}>
      <div className="soc-grid soc-grid-stats">
        <Stat icon={<Activity size={12} />} label="Events" value={num(t.requests)} sub={`${num(t.uniqueIps)} source IPs`} tone="#38bdf8" />
        <Stat icon={<Users size={12} />} label="Active users" value={num(t.activeUsers)} sub="signed-in accounts" tone="#a78bfa" />
        <Stat icon={<KeyRound size={12} />} label="Failed logins" value={num(t.failedLogins)} sub="password / OTP" tone={LEVEL_COLOR.medium} />
        <Stat icon={<Lock size={12} />} label="Access denied" value={num(t.forbidden)} sub="privilege violations" tone={LEVEL_COLOR.high} />
        <Stat icon={<Crosshair size={12} />} label="Recon probes" value={num(t.probes)} sub="scanner activity" tone={LEVEL_COLOR.high} />
        <Stat icon={<Bug size={12} />} label="Exploit payloads" value={num(t.attacks)} sub="XSS / SQLi / NoSQLi…" tone={LEVEL_COLOR.critical} />
        <Stat icon={<ShieldAlert size={12} />} label="High-risk IPs" value={num(t.highRiskIps)} sub="unblocked, score ≥ 40" tone={LEVEL_COLOR.critical} />
        <Stat icon={<Ban size={12} />} label="Blocked IPs" value={num(t.blockedIps)} sub="active blocks" tone="#2ee6a6" />
      </div>

      <div className="soc-grid soc-grid-2">
        <div className="soc-panel">
          <div className="soc-panel-h">
            <span className="soc-panel-t"><Activity size={13} /> Threat timeline</span>
            <span className="soc-legend"><span><i style={{ background: '#2b4256' }} />traffic</span><span><i style={{ background: '#f5b83d' }} />warnings</span><span><i style={{ background: '#ff3d6e' }} />threats</span></span>
          </div>
          <div className="soc-panel-b"><Timeline data={data.timeline} hours={hours} /></div>
        </div>
        <div className="soc-panel">
          <div className="soc-panel-h"><span className="soc-panel-t"><Gauge size={13} /> Severity mix</span></div>
          <div className="soc-panel-b">
            {data.severities.map((s) => (
              <div className="soc-hbar" key={s.severity}>
                <Sev level={s.severity} />
                <div className="soc-hbar-track"><div className="soc-hbar-fill" style={{ width: `${(s.count / sevMax) * 100}%`, background: LEVEL_COLOR[s.severity] }} /></div>
                <span style={{ textAlign: 'right' }}>{num(s.count)}</span>
              </div>
            ))}
            <div style={{ height: 1, background: 'var(--soc-line)', margin: '12px 0' }} />
            {data.categories.slice(0, 7).map((c) => (
              <div className="soc-hbar" key={c.category}>
                <span className="soc-dim" style={{ textTransform: 'uppercase', fontSize: 10, letterSpacing: '0.08em' }}>{c.category}</span>
                <div className="soc-hbar-track"><div className="soc-hbar-fill" style={{ width: `${(c.count / catMax) * 100}%`, background: ['attack', 'recon'].includes(c.category) ? '#ff3d6e' : '#38bdf8' }} /></div>
                <span style={{ textAlign: 'right' }}>{num(c.count)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="soc-grid soc-grid-2">
        <div className="soc-panel">
          <div className="soc-panel-h"><span className="soc-panel-t"><Crosshair size={13} /> Top threat sources</span></div>
          {data.topThreats.length === 0 ? <Empty><ShieldCheck size={16} style={{ display: 'inline', verticalAlign: -3 }} /> No hostile sources detected in this window.</Empty> : (
            <div className="soc-table-wrap">
              <table className="soc-table">
                <thead><tr><th>Source</th><th>Risk</th><th>Identity</th><th>Indicators</th><th>Last seen</th><th /></tr></thead>
                <tbody>
                  {data.topThreats.map((r) => (
                    <tr key={r.ip} className="click" onClick={() => openIp(r.ip)}>
                      <td><span className="soc-ip">{r.ip}</span>{r.private && <div className="soc-faint" style={{ fontSize: 10 }}>internal</div>}</td>
                      <td><Risk score={r.score} /></td>
                      <td>{r.users.length ? r.users.map((u) => u.name).join(', ') : <span className="soc-faint">anonymous</span>}</td>
                      <td>
                        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                          {r.attacks > 0 && <span className="soc-tag blocked">{r.attacks} exploit</span>}
                          {r.probes > 0 && <span className="soc-tag">{r.probes} probe</span>}
                          {r.failedLogins > 0 && <span className="soc-tag">{r.failedLogins} failed login</span>}
                          {r.forbidden > 0 && <span className="soc-tag">{r.forbidden} denied</span>}
                        </div>
                      </td>
                      <td className="soc-dim soc-mono">{ago(r.lastSeen)}</td>
                      <td onClick={(e) => e.stopPropagation()}>
                        {r.blocked ? <span className="soc-tag blocked">BLOCKED</span>
                          : <button type="button" className="soc-btn sm danger" onClick={() => askBlock(r.ip, `Risk ${r.score}/100`)}><Ban size={12} /> Block</button>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
        <div className="soc-panel">
          <div className="soc-panel-h"><span className="soc-panel-t"><ShieldAlert size={13} /> Latest alerts</span></div>
          <div style={{ maxHeight: 420, overflowY: 'auto' }}>
            {data.alerts.length === 0 ? <Empty>All quiet. No medium+ alerts.</Empty> : data.alerts.map((a) => (
              <div key={a._id} className="soc-alert" onClick={() => (a.user ? openUser(a.user) : openIp(a.ip))}>
                <Sev level={a.severity} />
                <div style={{ minWidth: 0 }}>
                  <div className="soc-alert-m">{a.action}</div>
                  <div className="soc-alert-meta">{stamp(a.createdAt)} · {a.ip}{a.userName ? ` · ${a.userName}` : ''} · {a.method} <Status code={a.status} /></div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Live feed
function LiveFeed({ openIp, openUser }) {
  const [rows, setRows] = useState([]);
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
        setRows((prev) => (isFirst ? incoming : [...incoming, ...prev].slice(0, 400)));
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
    <div className="soc-panel">
      <div className="soc-panel-h">
        <span className="soc-panel-t"><span className={`soc-live ${paused ? 'off' : ''}`} /> {paused ? 'Stream paused' : 'Streaming events · 4s'}</span>
        <div className="soc-controls">
          <label className="soc-check"><input type="checkbox" checked={hideNoise} onChange={(e) => setHideNoise(e.target.checked)} /> hide session checks</label>
          <button type="button" className={`soc-btn sm ${paused ? 'ok' : ''}`} onClick={() => setPaused((p) => !p)}>{paused ? <><Play size={12} /> Resume</> : <><Pause size={12} /> Pause</>}</button>
        </div>
      </div>
      <div className="soc-term">
        {rows.length === 0 && <div style={{ padding: '4px 14px' }} className="soc-faint">waiting for events <span className="soc-cursor" /></div>}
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
        {rows.length > 0 && !paused && <div style={{ padding: '4px 14px' }}><span className="soc-cursor" /></div>}
      </div>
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
    <div className="soc-panel">
      <div className="soc-panel-h" style={{ flexWrap: 'wrap' }}>
        <span className="soc-panel-t"><Radar size={13} /> Source IPs {rows && <span className="soc-faint">({rows.length})</span>}</span>
        <div className="soc-controls">
          <div style={{ position: 'relative' }}>
            <Search size={12} style={{ position: 'absolute', left: 9, top: 10, color: 'var(--soc-faint)' }} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ip / user / device" style={{ paddingLeft: 26, width: 190 }} />
          </div>
          <select value={level} onChange={(e) => setLevel(e.target.value)}>
            <option value="">All levels</option><option value="critical">Critical</option><option value="high">High</option><option value="elevated">Elevated</option><option value="low">Low</option>
          </select>
          <select value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="risk">Sort: risk</option><option value="recent">Sort: last seen</option><option value="requests">Sort: volume</option>
          </select>
        </div>
      </div>
      {!rows ? <Spinner /> : rows.length === 0 ? <Empty>No matching sources.</Empty> : (
        <div className="soc-table-wrap">
          <table className="soc-table">
            <thead><tr><th>IP address</th><th>Risk</th><th>Level</th><th>Accounts</th><th>Device</th><th>Req</th><th>Failed</th><th>Denied</th><th>Probe</th><th>Exploit</th><th>Last seen</th><th>Action</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.ip} className={`click sev-${r.level === 'elevated' ? 'medium' : r.level}`} onClick={() => openIp(r.ip)}>
                  <td>
                    <span className="soc-ip">{r.ip}</span>
                    <div className="soc-faint" style={{ fontSize: 10 }}>{r.private ? 'internal network' : 'public'}</div>
                  </td>
                  <td><Risk score={r.score} /></td>
                  <td><Sev level={r.level} /></td>
                  <td style={{ maxWidth: 180 }}>{r.users.length ? r.users.map((u) => `${u.name}${u.role ? ` (${u.role})` : ''}`).join(', ') : <span className="soc-faint">anonymous</span>}</td>
                  <td className="soc-dim" style={{ maxWidth: 180, fontSize: 11 }}>{r.devices.slice(0, 2).join(', ')}{r.devices.length > 2 ? ` +${r.devices.length - 2}` : ''}</td>
                  <td className="soc-mono">{num(r.requests)}</td>
                  <td className="soc-mono" style={{ color: r.failedLogins ? LEVEL_COLOR.medium : undefined }}>{r.failedLogins}</td>
                  <td className="soc-mono" style={{ color: r.forbidden ? LEVEL_COLOR.high : undefined }}>{r.forbidden}</td>
                  <td className="soc-mono" style={{ color: r.probes ? LEVEL_COLOR.high : undefined }}>{r.probes}</td>
                  <td className="soc-mono" style={{ color: r.attacks ? LEVEL_COLOR.critical : undefined }}>{r.attacks}</td>
                  <td className="soc-dim soc-mono" style={{ whiteSpace: 'nowrap' }}>{ago(r.lastSeen)}</td>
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
  if (!rows) return <Spinner />;
  if (!rows.length) return <Empty>No accounts.</Empty>;
  return (
    <div className="soc-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))' }}>
      {rows.map((u) => (
        <button type="button" key={u.id} className="soc-panel" onClick={() => openUser(u.id)}
          style={{ textAlign: 'left', padding: 14, cursor: 'pointer', color: 'inherit', borderColor: u.score >= 40 ? riskColor(u.score) : undefined }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'flex-start' }}>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 700, color: '#fff', fontSize: 14, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{u.name}</div>
              <div className="soc-faint soc-mono" style={{ fontSize: 11, overflow: 'hidden', textOverflow: 'ellipsis' }}>{u.email}</div>
            </div>
            <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
              <span className="soc-tag" style={{ color: u.role === 'admin' ? '#d8b4fe' : undefined }}>{u.role}</span>
              {u.status !== 'active' && <span className="soc-tag blocked">{u.status}</span>}
            </div>
          </div>
          <div style={{ margin: '12px 0 8px' }}><Risk score={u.score} /></div>
          <div className="soc-mono soc-dim" style={{ fontSize: 11, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
            <span>events <b style={{ color: '#fff' }}>{num(u.requests)}</b></span>
            <span>writes <b style={{ color: '#fff' }}>{num(u.writes)}</b></span>
            <span>IPs <b style={{ color: '#fff' }}>{u.ips.length}</b></span>
            <span>denied <b style={{ color: u.forbidden ? LEVEL_COLOR.high : '#fff' }}>{u.forbidden}</b></span>
          </div>
          <div className="soc-faint soc-mono" style={{ fontSize: 10, marginTop: 8, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {u.lastSeen ? `last seen ${ago(u.lastSeen)} · ${u.ips.slice(0, 2).join(', ')}` : 'no activity in this window'}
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
    <div className="soc-panel">
      <div className="soc-panel-h" style={{ flexWrap: 'wrap' }}>
        <span className="soc-panel-t"><ScrollText size={13} /> Event log <span className="soc-faint">({num(total)})</span></span>
        <div className="soc-controls">
          <div style={{ position: 'relative' }}>
            <Search size={12} style={{ position: 'absolute', left: 9, top: 10, color: 'var(--soc-faint)' }} />
            <input value={f.q} onChange={(e) => set('q', e.target.value)} placeholder="search action / path / ip / email" style={{ paddingLeft: 26, width: 230 }} />
          </div>
          <select value={f.minSeverity} onChange={(e) => set('minSeverity', e.target.value)}>
            <option value="">Any severity</option><option value="low">≥ Low</option><option value="medium">≥ Medium</option><option value="high">≥ High</option><option value="critical">Critical</option>
          </select>
          <select value={f.category} onChange={(e) => set('category', e.target.value)}>
            <option value="">All categories</option>{CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <label className="soc-check"><input type="checkbox" checked={f.hideNoise} onChange={(e) => set('hideNoise', e.target.checked)} /> hide session checks</label>
        </div>
      </div>
      {!rows ? <Spinner /> : rows.length === 0 ? <Empty>No events match.</Empty> : (
        <div className="soc-table-wrap">
          <table className="soc-table">
            <thead><tr><th>Time</th><th>Sev</th><th>Source</th><th>Actor</th><th>Activity</th><th>Request</th><th>Status</th><th>Device</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r._id} className={`sev-${r.severity}`}>
                  <td className="soc-mono soc-dim" style={{ whiteSpace: 'nowrap' }}>{stamp(r.createdAt)}</td>
                  <td><Sev level={r.severity} /></td>
                  <td><button type="button" className="soc-ip" onClick={() => openIp(r.ip)}>{r.ip}</button></td>
                  <td style={{ whiteSpace: 'nowrap' }}>
                    {r.user ? <button type="button" className="soc-user" onClick={() => openUser(r.user)}>{r.userName}</button> : <span className="soc-faint">{r.email || 'anonymous'}</span>}
                    {r.role && <div className="soc-faint" style={{ fontSize: 10 }}>{r.role}</div>}
                  </td>
                  <td style={{ minWidth: 260 }}>
                    {r.action}
                    {r.tags?.length > 0 && <div style={{ display: 'flex', gap: 4, marginTop: 3, flexWrap: 'wrap' }}>{r.tags.map((t) => <span key={t} className="soc-tag">{t}</span>)}</div>}
                  </td>
                  <td className="soc-mono" style={{ fontSize: 11, maxWidth: 260, overflowWrap: 'anywhere' }}><span className={`soc-method ${r.method}`}>{r.method}</span> <span className="soc-dim">{r.path}</span></td>
                  <td><Status code={r.status} /><div className="soc-faint soc-mono" style={{ fontSize: 10 }}>{r.durationMs}ms</div></td>
                  <td className="soc-dim" style={{ fontSize: 11, whiteSpace: 'nowrap' }}>{r.device}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="soc-pager">
        <span>page {page} / {pages}</span>
        <div className="soc-controls">
          <button type="button" className="soc-btn sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}><ChevronLeft size={12} /> Prev</button>
          <button type="button" className="soc-btn sm" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>Next <ChevronRight size={12} /></button>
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
      <form className="soc-panel soc-panel-b" style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'flex-end' }}
        onSubmit={(e) => { e.preventDefault(); if (ip.trim()) askBlock(ip.trim(), 'Manual block'); }}>
        <div style={{ flex: '1 1 240px' }}>
          <label className="soc-label" htmlFor="soc-block-ip">Block an IP address manually</label>
          <input id="soc-block-ip" value={ip} onChange={(e) => setIp(e.target.value)} placeholder="e.g. 203.0.113.9 or 2001:db8::1" style={{ width: '100%' }} />
        </div>
        <button type="submit" className="soc-btn danger" disabled={!ip.trim()}><Ban size={13} /> Block IP</button>
      </form>
      <div className="soc-panel">
        <div className="soc-panel-h"><span className="soc-panel-t"><Ban size={13} /> Active blocks {rows && <span className="soc-faint">({rows.length})</span>}</span></div>
        {!rows ? <Spinner /> : rows.length === 0 ? <Empty>No IPs are blocked.</Empty> : (
          <div className="soc-table-wrap">
            <table className="soc-table">
              <thead><tr><th>IP address</th><th>Reason</th><th>Blocked by</th><th>Since</th><th>Expires</th><th>Refused requests</th><th /></tr></thead>
              <tbody>
                {rows.map((b) => (
                  <tr key={b._id} className="sev-critical">
                    <td><button type="button" className="soc-ip" onClick={() => openIp(b.ip)}>{b.ip}</button></td>
                    <td style={{ maxWidth: 280 }}>{b.reason || <span className="soc-faint">—</span>}</td>
                    <td>{b.blockedByName || '—'}</td>
                    <td className="soc-mono soc-dim">{stamp(b.createdAt)}</td>
                    <td className="soc-mono">{b.expiresAt ? stamp(b.expiresAt) : <span style={{ color: LEVEL_COLOR.critical }}>permanent</span>}</td>
                    <td className="soc-mono">{num(b.hits)}{b.lastHitAt && <div className="soc-faint" style={{ fontSize: 10 }}>last {ago(b.lastHitAt)}</div>}</td>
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
  const c = LEVEL_COLOR[a.level] || '#2ee6a6';
  return (
    <div className="soc-report" style={{ borderColor: a.level === 'low' ? undefined : c }}>
      <div className="soc-report-h">
        <div>
          <div className="soc-label" style={{ marginBottom: 2 }}>Analyst assessment</div>
          <div className="soc-verdict" style={{ color: a.level === 'low' ? '#2ee6a6' : c }}>{a.verdict}</div>
        </div>
        <div style={{ width: 180 }}><div className="soc-label" style={{ marginBottom: 4 }}>Risk score</div><Risk score={a.score} /></div>
      </div>
      {a.findings.map((f, i) => (
        <div className="soc-finding" key={i}><div><Sev level={f.level} /></div><div>{f.text}</div></div>
      ))}
      <div className="soc-reco"><ShieldCheck size={16} style={{ color: 'var(--soc-accent)', flexShrink: 0, marginTop: 2 }} /><div><b className="soc-accent soc-mono" style={{ fontSize: 11, letterSpacing: '0.1em' }}>RECOMMENDED ACTION · </b>{a.recommendation}</div></div>
    </div>
  );
}

function EventList({ events, openIp, showIp = true }) {
  if (!events.length) return <Empty>No events.</Empty>;
  return (
    <div className="soc-term" style={{ maxHeight: 380 }}>
      {events.map((r) => (
        <div key={r._id} className={`soc-term-row ${r.severity}`} style={{ gridTemplateColumns: showIp ? '118px 78px 120px minmax(0,1fr)' : '118px 78px minmax(0,1fr)', cursor: 'default' }} title={`${r.method} ${r.path} → ${r.status} · ${r.device}`}>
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
  return createPortal(
    <div className="soc-drawer-bg" onClick={close}>
      <aside className="soc soc-drawer" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={isIp ? `IP dossier ${target.id}` : 'User dossier'}>
        <div className="soc-head" style={{ marginBottom: 14 }}>
          <div style={{ minWidth: 0 }}>
            <div className="soc-sub">{isIp ? 'SOURCE DOSSIER' : 'SUBJECT DOSSIER'} · last {WINDOWS.find((w) => w.h === hours)?.label || `${hours}h`}</div>
            <div className="soc-title" style={{ fontSize: 20, letterSpacing: '0.06em', textTransform: 'none', overflowWrap: 'anywhere' }}>
              {isIp ? <Globe size={18} className="soc-accent" /> : <Fingerprint size={18} className="soc-accent" />}
              {isIp ? target.id : d?.user?.name || '…'}
            </div>
            {d && isIp && (
              <div style={{ display: 'flex', gap: 6, marginTop: 6, flexWrap: 'wrap' }}>
                <span className="soc-tag">{d.private ? 'internal network' : 'public internet'}</span>
                {d.blocked && <span className="soc-tag blocked">BLOCKED{d.blocked.expiresAt ? ` until ${stamp(d.blocked.expiresAt)}` : ' permanently'}</span>}
                {d.isYou && <span className="soc-tag new">this is your IP</span>}
              </div>
            )}
            {d && !isIp && d.user && (
              <div style={{ display: 'flex', gap: 6, marginTop: 6, flexWrap: 'wrap' }}>
                <span className="soc-tag">{d.user.email}</span><span className="soc-tag">{d.user.role}</span>
                <span className={`soc-tag ${d.user.status !== 'active' ? 'blocked' : ''}`}>{d.user.status}</span>
              </div>
            )}
          </div>
          <div className="soc-controls">
            {d && isIp && !d.isYou && (d.blocked
              ? <button type="button" className="soc-btn ok" onClick={() => unblock(target.id)}><ShieldCheck size={13} /> Unblock</button>
              : <button type="button" className="soc-btn danger" onClick={() => askBlock(target.id, d.assessment ? `${d.assessment.verdict} — risk ${d.assessment.score}/100` : 'Manual block')}><Ban size={13} /> Block IP</button>)}
            <button type="button" className="soc-btn" onClick={close} aria-label="Close"><X size={14} /></button>
          </div>
        </div>

        {!d ? <Spinner /> : d.empty ? (
          <Empty>No activity recorded {isIp ? 'from this IP' : 'for this person'} in the selected window. Try a longer window.</Empty>
        ) : (
          <div className="soc-grid" style={{ gap: 16 }}>
            <Report a={d.assessment} />

            <div className="soc-kv">
              <div><div className="k">Events</div><div className="v">{num(d.stats.requests)}</div></div>
              <div><div className="k">Writes</div><div className="v">{num(d.stats.writes)}</div></div>
              <div><div className="k">Failed logins</div><div className="v" style={{ color: d.stats.failedLogins ? LEVEL_COLOR.medium : undefined }}>{d.stats.failedLogins}</div></div>
              <div><div className="k">Denied</div><div className="v" style={{ color: d.stats.forbidden ? LEVEL_COLOR.high : undefined }}>{d.stats.forbidden}</div></div>
              <div><div className="k">Probes</div><div className="v" style={{ color: d.stats.probes ? LEVEL_COLOR.high : undefined }}>{d.stats.probes}</div></div>
              <div><div className="k">Exploits</div><div className="v" style={{ color: d.stats.attacks ? LEVEL_COLOR.critical : undefined }}>{d.stats.attacks}</div></div>
            </div>

            {isIp && d.accounts?.length > 0 && (
              <div className="soc-panel">
                <div className="soc-panel-h"><span className="soc-panel-t"><Users size={13} /> Accounts used from this IP</span></div>
                <div className="soc-panel-b" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {d.accounts.map((a) => (
                    <button type="button" key={a.id} className="soc-btn" onClick={() => openUser(a.id)}><Fingerprint size={12} /> {a.name} <span className="soc-faint">{a.role}</span></button>
                  ))}
                </div>
              </div>
            )}
            {isIp && d.stats.emails?.length > 0 && (
              <div className="soc-panel">
                <div className="soc-panel-h"><span className="soc-panel-t"><KeyRound size={13} /> Accounts targeted at sign-in</span></div>
                <div className="soc-panel-b" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{d.stats.emails.map((e) => <span key={e} className="soc-tag">{e}</span>)}</div>
              </div>
            )}

            {!isIp && d.sources?.length > 0 && (
              <div className="soc-panel">
                <div className="soc-panel-h"><span className="soc-panel-t"><Globe size={13} /> Where they connected from</span></div>
                <div className="soc-table-wrap">
                  <table className="soc-table">
                    <thead><tr><th>IP</th><th>Device</th><th>Events</th><th>Last</th><th /></tr></thead>
                    <tbody>
                      {d.sources.map((s) => (
                        <tr key={`${s.ip}|${s.device}`}>
                          <td><button type="button" className="soc-ip" onClick={() => openIp(s.ip)}>{s.ip}</button>{s.newIp && <> <span className="soc-tag new">new</span></>}</td>
                          <td className="soc-dim">{s.device}</td>
                          <td className="soc-mono">{num(s.count)}</td>
                          <td className="soc-mono soc-dim">{ago(s.last)}</td>
                          <td>{s.blocked ? <span className="soc-tag blocked">BLOCKED</span>
                            : <button type="button" className="soc-btn sm danger" onClick={() => askBlock(s.ip, `Used by ${d.user.name}`)}><Ban size={11} /> Block</button>}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div className="soc-panel">
              <div className="soc-panel-h"><span className="soc-panel-t"><Activity size={13} /> Activity breakdown</span></div>
              <div className="soc-panel-b">
                {d.topActions.map((a) => (
                  <div key={a.action} className="soc-hbar" style={{ gridTemplateColumns: 'minmax(0,1fr) 120px 40px' }}>
                    <span style={{ overflowWrap: 'anywhere', fontFamily: 'inherit', fontSize: 12 }}>{a.action}</span>
                    <div className="soc-hbar-track"><div className="soc-hbar-fill" style={{ width: `${(a.count / d.topActions[0].count) * 100}%`, background: /Access denied|probe|payload|Failed|Rate limit/i.test(a.action) ? '#ff7a45' : '#38bdf8' }} /></div>
                    <span style={{ textAlign: 'right' }}>{a.count}</span>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <div className="soc-label">Event timeline (latest {d.events.length})</div>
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
        <div className="soc-title" style={{ fontSize: 15, marginBottom: 4 }}><Ban size={16} style={{ color: 'var(--soc-critical)' }} /> Block source</div>
        <div className="soc-mono soc-ip" style={{ fontSize: 16, marginBottom: 14, cursor: 'default' }}>{ip}</div>
        <p className="soc-dim" style={{ fontSize: 12, marginBottom: 14, lineHeight: 1.5 }}>
          Every request from this IP — website, dashboard and API — will be refused with HTTP 403. Staff on the same network
          (shop Wi-Fi, mobile carrier NAT) will be locked out too.
        </p>
        <label className="soc-label" htmlFor="soc-reason">Reason (for the audit trail)</label>
        <input id="soc-reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} placeholder="e.g. credential stuffing against staff accounts" style={{ width: '100%', marginBottom: 12 }} />
        <span className="soc-label">Duration</span>
        <div className="soc-seg" style={{ marginBottom: 18, flexWrap: 'wrap' }}>
          {BLOCK_DURATIONS.map((d) => (
            <button type="button" key={d.h} className={`soc-btn sm ${hours === d.h ? 'on' : ''}`} onClick={() => setHours(d.h)}>{d.label}</button>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <button type="button" className="soc-btn" onClick={onCancel}>Cancel</button>
          <button type="submit" className="soc-btn danger" disabled={busy} autoFocus>{busy ? <Loader2 size={13} className="soc-spin" /> : <Ban size={13} />} Block {hours ? `for ${BLOCK_DURATIONS.find((d) => d.h === hours).label}` : 'permanently'}</button>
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
  const [posture, setPosture] = useState(null);
  const [now, setNow] = useState(() => new Date());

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

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  // Threat posture for the header + alert count on the tab
  useEffect(() => {
    let alive = true;
    apiFetch(`/security/overview?hours=${hours}`)
      .then((d) => { if (alive) setPosture({ ...d.data.posture, highRiskIps: d.data.totals.highRiskIps }); })
      .catch(() => {});
    return () => { alive = false; };
  }, [hours, refreshKey]);

  const pc = posture ? (posture.level === 'low' ? '#2ee6a6' : LEVEL_COLOR[posture.level]) : '#7f93a6';
  const postureLabel = { low: 'Secure', elevated: 'Guarded', high: 'Under threat', critical: 'Active attack' }[posture?.level] || '…';

  return (
    <div className="animate-fade-in-up">
      <div className="soc">
        <div className="soc-head">
          <div style={{ minWidth: 0 }}>
            <div className="soc-title"><ShieldAlert size={20} className="soc-accent" /> Security Operations Center</div>
            <div className="soc-sub">
              <span className={`soc-live ${auto ? '' : 'off'}`} style={{ display: 'inline-block', marginRight: 8, verticalAlign: 0 }} />
              {auto ? 'SENSORS ONLINE' : 'AUTO-REFRESH OFF'} · {now.toLocaleTimeString('en-IN', { hour12: false })} IST · window {WINDOWS.find((w) => w.h === hours)?.label}
            </div>
          </div>
          <div className="soc-controls">
            <div className="soc-gauge" title={posture ? `Highest unblocked source risk: ${posture.score}/100` : undefined}>
              <svg width="34" height="34" viewBox="0 0 36 36" aria-hidden="true">
                <circle cx="18" cy="18" r="15" fill="none" stroke="#1c2a38" strokeWidth="4" />
                <circle cx="18" cy="18" r="15" fill="none" stroke={pc} strokeWidth="4" strokeLinecap="round"
                  strokeDasharray={`${((posture?.score || 0) / 100) * 94.2} 94.2`} transform="rotate(-90 18 18)" style={{ filter: `drop-shadow(0 0 3px ${pc})` }} />
                <text x="18" y="22" textAnchor="middle" fontSize="10" fontWeight="700" fill="#fff" fontFamily="monospace">{posture?.score ?? '–'}</text>
              </svg>
              <div>
                <div className="soc-gauge-l">Threat posture</div>
                <div className="soc-gauge-v" style={{ color: pc }}>{postureLabel}</div>
              </div>
            </div>
            <div className="soc-seg">
              {WINDOWS.map((w) => (
                <button type="button" key={w.h} className={`soc-btn ${hours === w.h ? 'on' : ''}`} onClick={() => setHours(w.h)}>{w.label}</button>
              ))}
            </div>
            <button type="button" className={`soc-btn ${auto ? 'on' : ''}`} onClick={() => setAuto((a) => !a)} title="Refresh every 20 seconds">
              {auto ? <Pause size={13} /> : <Play size={13} />} Auto
            </button>
            <button type="button" className="soc-btn" onClick={refresh} title="Refresh now"><RefreshCw size={13} /></button>
          </div>
        </div>

        <div className="soc-tabs" role="tablist">
          {TABS.map((t) => (
            <button type="button" key={t.id} role="tab" aria-selected={tab === t.id} className={`soc-tab ${tab === t.id ? 'on' : ''}`} onClick={() => setTab(t.id)}>
              <t.icon size={14} /> {t.label}
              {t.id === 'ips' && posture?.highRiskIps > 0 && <span className="soc-count">{posture.highRiskIps}</span>}
            </button>
          ))}
        </div>

        {tab === 'overview' && <Overview hours={hours} refreshKey={refreshKey} openIp={openIp} openUser={openUser} askBlock={askBlock} />}
        {tab === 'live' && <LiveFeed openIp={openIp} openUser={openUser} />}
        {tab === 'ips' && <IpTable hours={hours} refreshKey={refreshKey} openIp={openIp} askBlock={askBlock} unblock={unblock} />}
        {tab === 'people' && <People hours={hours} refreshKey={refreshKey} openUser={openUser} />}
        {tab === 'logs' && <Logs hours={hours} refreshKey={refreshKey} openIp={openIp} openUser={openUser} />}
        {tab === 'blocks' && <Blocklist refreshKey={refreshKey} askBlock={askBlock} unblock={unblock} openIp={openIp} />}

        <div className="soc-faint soc-mono" style={{ fontSize: 10, marginTop: 16, display: 'flex', gap: 6, alignItems: 'center' }}>
          <UserX size={11} /> Every API request is recorded with IP, account and device for 90 days. Passwords, OTPs and tokens are never stored.
        </div>
      </div>

      {dossier && <Dossier target={dossier} hours={hours} refreshKey={refreshKey} close={closeDossier} openIp={openIp} openUser={openUser} askBlock={askBlock} unblock={unblock} />}
      {blockTarget && <BlockDialog ip={blockTarget.ip} reason={blockTarget.reason} onCancel={() => setBlockTarget(null)} onDone={() => { setBlockTarget(null); refresh(); }} />}
    </div>
  );
}
