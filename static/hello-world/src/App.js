import React, { useEffect, useRef, useState } from 'react';
import { invoke, router, rovo } from '@forge/bridge';
import './App.css';

const COPIES = 4;
const DESIGN_H = 760;
const pct = (c) => Math.round((c.have / c.need) * 100);
const level = (p) => (p === 100 ? 'ready' : p >= 50 ? 'close' : 'risk');
const words = { ready: 'Ready', close: 'Almost there', risk: 'At risk' };
const mod = (a, n) => ((a % n) + n) % n;
const rel = (v, s, M) => mod(v - s + M / 2, M) - M / 2;
const smooth = (x) => x * x * (3 - 2 * x);
const L = ({ i, children }) => (
  <div className="m"><div className="line" style={{ animationDelay: `${620 + i * 75}ms` }}>{children}</div></div>
);

export default function App() {
  const [items, setItems] = useState(null);
  const [info, setInfo] = useState({ master: null, mismatches: 0 });
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [rovoOn, setRovoOn] = useState(false);
  const [active, setActive] = useState(0);
  const [detail, setDetail] = useState(false);
  const root = useRef(null);
  const tapes = useRef([]);
  const sheet = useRef(null);
  const scale = useRef(1);
  const [fit, setFit] = useState({ s: 1, w: 1280 });
  const sim = useRef({ s: 0, T: 0, drag: null, a: -1, px: 0, py: 0, tx: 0, ty: 0, open: false, ready: false, unit: 60 });

  scale.current = fit.s;
  useEffect(() => {
    const calc = () => {
      const s = Math.min(1.8, Math.max(0.7, window.innerHeight / DESIGN_H));
      setFit({ s, w: Math.max(900, Math.round(window.innerWidth / s)) });
    };
    calc();
    window.addEventListener('resize', calc);
    return () => window.removeEventListener('resize', calc);
  }, []);

  const load = () => invoke('getCriteria')
    .then((d) => { setItems(d.criteria); setInfo({ master: d.master, mismatches: d.mismatches }); })
    .catch(() => setError('Couldn’t load the criteria. Reload the page.'));
  useEffect(() => { load(); }, []);
  useEffect(() => {
    Promise.resolve(rovo && rovo.isEnabled ? rovo.isEnabled() : false).then(setRovoOn).catch(() => {});
  }, []);

  const step = (dir) => { const S = sim.current; if (!S.open) S.T = Math.round(S.T) + dir; };
  const goTo = (j) => {
    const S = sim.current; const N = items.length; const cur = Math.round(S.T);
    S.T = cur + mod(j - mod(cur, N) + N / 2, N) - N / 2;
  };
  const coverRect = () => {
    const S = sim.current;
    const el = tapes.current[mod(Math.round(S.s), tapes.current.length)];
    const b = el.querySelector('.cv').getBoundingClientRect();
    const r = root.current.getBoundingClientRect();
    const k = scale.current;
    return `inset(${(b.top - r.top) / k}px ${(r.right - b.right) / k}px ${(r.bottom - b.bottom) / k}px ${(b.left - r.left) / k}px round 3px)`;
  };
  const FULL = 'inset(0px 0px 0px 0px round 0px)';
  const openDetail = () => {
    const S = sim.current;
    if (S.open || !items) return;
    S.open = true;
    sheet.current.getAnimations().forEach((a) => a.cancel());
    sheet.current.animate([{ clipPath: coverRect() }, { clipPath: FULL }],
      { duration: 1050, easing: 'cubic-bezier(.76,0,.18,1)', fill: 'both' });
    setDetail(true);
  };
  const closeDetail = () => {
    const S = sim.current;
    if (!S.open) return;
    S.open = false;
    sheet.current.getAnimations().forEach((a) => a.cancel());
    const a = sheet.current.animate([{ clipPath: FULL }, { clipPath: coverRect() }],
      { duration: 850, easing: 'cubic-bezier(.76,0,.18,1)', fill: 'both' });
    a.onfinish = () => { a.cancel(); setDetail(false); };
  };

  useEffect(() => {
    if (!items) return undefined;
    const N = items.length; const M = N * COPIES; const S = sim.current; const el = root.current;
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const P = 1400;
    let H; let ws; let d; let gap; let U; let XS = [0]; let raf; let last = performance.now();
    const measure = () => {
      const w = el.clientWidth; const h = el.clientHeight;
      H = Math.min(h * 0.44, w * 0.33, 400); S.H = H;
      ws = (H * 142) / 840; d = (H * 474) / 900; gap = H * 0.035; U = H * (w < 768 ? 1.05 : 1.3);
      S.unit = ws + gap;
      XS = [0];
      for (let i = 1; i * 2 <= U * 3; i += 1) XS.push(XS[i - 1] + 2 / (1 + ((i * 2) / U) ** 1.6));
      el.style.setProperty('--H', `${H}px`);
    };
    const scl = (u) => 1 / (1 + (Math.abs(u) / U) ** 1.6);
    const xsc = (u) => {
      const q = Math.abs(u) / 2; const i = Math.min(XS.length - 2, Math.floor(q));
      return Math.sign(u) * (XS[i] + (XS[i + 1] - XS[i]) * Math.min(1, q - i));
    };
    const B = (r) => (Math.abs(r) < 1 ? (r + Math.sin(Math.PI * r) / Math.PI) / 2 : Math.sign(r) * 0.5);
    const F = (r) => r * (ws + gap) + (d - ws + 1.4 * gap) * B(r);

    measure();
    if (!S.ready) {
      let low = 0;
      items.forEach((c, j) => { if (pct(c) < pct(items[low])) low = j; });
      S.s = N * 2 + low; S.T = S.s; S.ready = true;
    }
    const frame = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      S.s += (S.T - S.s) * (1 - Math.exp(-(reduce ? 60 : S.drag ? 18 : 5.2) * dt));
      const ease = 1 - Math.exp(-7 * dt);
      S.ty += (S.px * 7 - S.ty) * ease; S.tx += (-S.py * 4 - S.tx) * ease;
      for (let v = 0; v < M; v += 1) {
        const t = tapes.current[v]; if (!t) continue;
        const r = rel(v, S.s, M); const o = smooth(Math.max(0, 1 - Math.abs(r))); const u = F(r);
        if (Math.abs(u) > U * 1.95) { t.style.display = 'none'; continue; }
        t.style.display = 'block';
        const sc = scl(u); const k = 1 / sc;
        const z = P * (1 - k) + o * H * 0.1;
        const x = xsc(u) * k;
        const y = (H * 0.5 * (1 - sc) * 0.42 + o * H * 0.012) * k;
        const ry = Math.sign(u) * Math.min(1, Math.abs(u) / U) * 26 * (1 - o) - 90 * o + S.ty * o;
        t.style.transform = `translate3d(${x}px,${y}px,${z}px) rotateX(${S.tx * o}deg) rotateY(${ry}deg)`;
        t.style.zIndex = Math.round(3000 + z);
        t.style.setProperty('--ss', Math.min(0.6, o * 0.55 + (1 - sc) * 0.32));
        t.style.setProperty('--sc', (1 - o) * 0.82);
      }
      const a = mod(Math.round(S.s), N);
      if (a !== S.a) { S.a = a; setActive(a); }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    const key = (e) => {
      if (e.key === 'Escape') closeDetail();
      else if (e.key === 'Enter') openDetail();
      else if (e.key === 'ArrowLeft') step(-1);
      else if (e.key === 'ArrowRight') step(1);
    };
    window.addEventListener('resize', measure);
    window.addEventListener('keydown', key);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', measure); window.removeEventListener('keydown', key); };
  }, [items, fit.w]);

  const down = (e) => { const S = sim.current; if (!S.open) S.drag = { x: e.clientX, T0: S.T, moved: false }; };
  const move = (e) => {
    const S = sim.current; const r = root.current.getBoundingClientRect();
    S.px = ((e.clientX - r.left) / r.width) * 2 - 1; S.py = ((e.clientY - r.top) / r.height) * 2 - 1;
    if (!S.drag) return;
    const dx = e.clientX - S.drag.x;
    if (Math.abs(dx) > 5) S.drag.moved = true;
    if (S.drag.moved) S.T = S.drag.T0 - dx / scale.current / S.unit;
  };
  const up = (e) => {
    const S = sim.current; const dr = S.drag; S.drag = null;
    if (!dr) return;
    if (dr.moved) { S.T = Math.round(S.T); return; }
    const tape = e.target.closest && e.target.closest('.tape');
    if (!tape) {
      const b = root.current.getBoundingClientRect(); const H = S.H || 360;
      const dx = (e.clientX - b.left - b.width / 2) / scale.current; const dy = (e.clientY - b.top - b.height * 0.41) / scale.current;
      if (Math.abs(dx) < H * 0.28 && Math.abs(dy) < H * 0.54 && Math.abs(S.T - S.s) < 0.5) openDetail();
      return;
    }
    const r = rel(Number(tape.dataset.v), S.s, tapes.current.length);
    if (Math.abs(r) < 0.5) openDetail(); else S.T = Math.round(S.T + r);
  };
  const wheel = (e) => {
    const S = sim.current; if (S.open) return;
    S.T += ((Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) / S.unit) * 0.5;
    clearTimeout(S.idle); S.idle = setTimeout(() => { S.T = Math.round(S.T); }, 160);
  };
  const createTask = async (id) => {
    setBusy(true); setError('');
    try {
      const key = await invoke('createTask', { id });
      setItems((list) => list.map((c) => (c.id === id ? { ...c, task: key } : c)));
    } catch (e) { setError('Couldn’t create the task. Check that this project allows new work items.'); }
    setBusy(false);
  };
  const addSamples = async () => {
    setBusy(true); setNote('');
    try {
      const created = await invoke('seedSamples');
      setNote(created > 0 ? `Created ${created} sample pages. They can take a minute to appear. Press Refresh.`
        : 'Sample pages already exist in your Confluence space.');
    } catch (e) { setNote('Couldn’t create sample pages. Check that you can edit a Confluence space.'); }
    setBusy(false);
  };

  if (!items) return <p className="msg">{error || 'Checking evidence…'}</p>;
  const N = items.length;
  const have = items.reduce((s, c) => s + c.have, 0);
  const need = items.reduce((s, c) => s + c.need, 0);
  const total = Math.round((have / need) * 100);
  const cur = items[Math.min(active, N - 1)];
  const cp = pct(cur); const lv = level(cp);
  const empty = items.every((c) => c.pages.length === 0);
  const banner = info.master
    ? `Master data: ${info.master.students || '?'} students · ${info.master.faculty || '?'} faculty · ${info.mismatches ? `${info.mismatches} page(s) disagree` : 'all pages agree'}`
    : 'No master data page yet (label a page pr-master)';
  const arrow = (flip) => (
    <svg width="24" height="12" viewBox="0 0 25 12" style={flip ? { transform: 'scaleX(-1)' } : null}>
      <path d="M6 1L1 6l5 5M1 6h23" fill="none" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  );

  return (
    <div className="fit" style={{ height: DESIGN_H * fit.s }}>
    <div className="app" ref={root} style={{ width: fit.w, height: DESIGN_H, transform: `scale(${fit.s})` }}>
      <div className="grain" />
      <div className="kanji l">EVIDENCE</div>
      <div className="kanji r">READY?</div>

      <header className="bar">
        <div className="brand"><b className="lbl">PROOFREADY</b><i /><span className="lbl">ACCREDITATION READINESS</span></div>
        <div className="acts">
          <button className="box" onClick={load}>REFRESH</button>
          <button className="box" disabled={busy} onClick={addSamples}>ADD SAMPLE DATA</button>
          {rovoOn && (
            <button className="box solid" onClick={() => rovo.open({ type: 'forge', agentName: 'ProofReady Assistant', agentKey: 'proofready-agent', prompt: 'Are we ready for the visit?' })}>
              ASK ROVO
            </button>
          )}
        </div>
      </header>

      <div className="overall">
        <span className="lbl">Overall readiness</span>
        <strong>{total}%</strong>
        <span className={`lbl banner ${info.mismatches ? 'warn' : ''}`}>{banner}</span>
        {note && <span className="lbl banner">{note}</span>}
        {error && !detail && <span className="lbl banner warn">{error}</span>}
      </div>
      {empty && (
        <div className="start">
          <b>Get started</b>
          <p>Label Confluence pages pr-c1 to pr-c7, ay-2026-27 and approved, or load sample evidence to try the app.</p>
          <button className="box solid" disabled={busy} onClick={addSamples}>LOAD SAMPLE EVIDENCE</button>
        </div>
      )}

      <div className="floor" />
      <section className="shelf" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerLeave={up} onWheel={wheel}>
        <div className="stage">
          {Array.from({ length: N * COPIES }, (_, v) => {
            const c = items[v % N]; const p = pct(c);
            return (
              <div key={v} data-v={v} className={`tape ${level(p)}`} ref={(n) => { tapes.current[v] = n; }}>
                <div className="sp"><span className="chip">C{c.id}</span><span className="vt">{c.name}</span><span className="sp-pct">{p}%</span></div>
                <div className="cv">
                  <span className="top">CRITERION {c.id}</span>
                  <span className="nm">{c.name}</span>
                  <span className="big">{p}%</span>
                  <span className="bar2"><i style={{ width: `${p}%` }} /></span>
                  <span className="top">{c.have} / {c.need} PAGES COUNTED</span>
                  <span className="go">OPEN DETAILS →</span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <div className="cap">
        <div className="m"><div className="ttl" key={`t${active}`}>{cur.name}</div></div>
        <div className="m"><div className="sub lbl" key={`s${active}`}>CRITERION {cur.id} / {cur.have} OF {cur.need} COUNTED{cur.task ? ` / ${cur.task} OPEN` : ''}</div></div>
        <div className="rule" />
        <div className="m"><div className="yr" key={`y${active}`}>2026-27 — {words[lv].toUpperCase()}</div></div>
      </div>
      <button className="arr a-l" onClick={() => step(-1)} aria-label="Previous criterion">{arrow(false)}</button>
      <button className="arr a-r" onClick={() => step(1)} aria-label="Next criterion">{arrow(true)}</button>

      <div className="ruler" onClick={(e) => {
        const r = e.currentTarget.getBoundingClientRect(); const p = ((e.clientX - r.left) / r.width) * 100; let best = 0;
        items.forEach((c, j) => { if (Math.abs(pct(c) - p) < Math.abs(pct(items[best]) - p)) best = j; });
        goTo(best);
      }}>
        <div className="line0" />
        {Array.from({ length: 21 }, (_, i) => (
          <span key={i} className={`tick ${i % 5 === 0 ? 'maj' : ''}`} style={{ left: `${i * 5}%` }}>{i % 5 === 0 ? <em>{i * 5}%</em> : null}</span>
        ))}
        {items.map((c) => <span key={c.id} className={`mk ${level(pct(c))}`} style={{ left: `${pct(c)}%` }} />)}
        <span className="dot" style={{ left: `${cp}%` }} />
      </div>
      <footer className="foot"><span className="lbl">BUILT ON ATLASSIAN FORGE</span><span className="lbl">JIRA · CONFLUENCE · ROVO</span></footer>

      <div className={`sheet ${detail ? 'on' : ''} ${lv}`} ref={sheet}>
        <button className="box close" onClick={closeDetail}>CLOSE</button>
        <div className="sheet-l">
          <L i={0}><span className="lbl tone">CRITERION {cur.id}</span></L>
          <L i={1}><h2>{cur.name}</h2></L>
          <L i={2}><p className="meta">{cur.have} of {cur.need} evidence pages counted — {words[lv]}</p></L>
          <L i={3}>
            <div className="pages">
              {cur.pages.length === 0 && <p>No evidence pages yet. Add Confluence pages labelled pr-c{cur.id}, ay-2026-27 and approved.</p>}
              {cur.pages.map((p) => (
                <div className="row" key={p.url}>
                  <button className="lnk" onClick={() => router.open(p.url)}>{p.title}</button>
                  <span className={`st ${p.state === 'Counted' ? 'ok' : 'bad'}`}>{p.state}</span>
                </div>
              ))}
            </div>
          </L>
          <L i={4}>
            {cur.task
              ? <button className="box solid" onClick={() => router.open(`/browse/${cur.task}`)}>OPEN TASK {cur.task}</button>
              : cp < 100 && <button className="box solid" disabled={busy} onClick={() => createTask(cur.id)}>{busy ? 'CREATING…' : 'CREATE JIRA TASK'}</button>}
            {error && <p className="warn">{error}</p>}
          </L>
        </div>
        <div className="sheet-r">
          <div className="poster">
            <svg viewBox="0 0 200 200">
              <circle cx="100" cy="100" r="80" className="r0" />
              <circle cx="100" cy="100" r="80" className="r1" pathLength="100" style={{ strokeDashoffset: 100 - cp }} />
            </svg>
            <b>{cp}%</b>
            <span className="lbl">READINESS</span>
            <dl>
              <dt>Pages found</dt><dd>{cur.pages.length}</dd>
              <dt>Counted</dt><dd>{cur.have}</dd>
              <dt>Required</dt><dd>{cur.need}</dd>
            </dl>
          </div>
        </div>
      </div>
    </div>
    </div>
  );
}
