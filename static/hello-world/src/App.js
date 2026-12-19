import React, { useEffect, useState } from 'react';
import { invoke, router, rovo } from '@forge/bridge';
import './App.css';

const pct = (c) => Math.round((c.have / c.need) * 100);
const level = (p) => (p === 100 ? 'ready' : p >= 50 ? 'close' : 'risk');
const words = { all: 'All', risk: 'At risk', close: 'Almost there', ready: 'Ready' };

export default function App() {
  const [items, setItems] = useState(null);
  const [filter, setFilter] = useState('all');
  const [openId, setOpenId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [rovoOn, setRovoOn] = useState(false);
  const [note, setNote] = useState('');
  const [info, setInfo] = useState({ master: null, mismatches: 0 });

  const load = () => invoke('getCriteria').then((d) => { setItems(d.criteria); setInfo({ master: d.master, mismatches: d.mismatches }); })
    .catch(() => setError('Couldn’t load the criteria. Reload the page.'));
  useEffect(() => { load(); }, []);
  useEffect(() => {
    Promise.resolve(rovo && rovo.isEnabled ? rovo.isEnabled() : false).then(setRovoOn).catch(() => {});
  }, []);

  if (!items) return <p className="msg">{error || 'Checking evidence…'}</p>;

  const have = items.reduce((s, c) => s + c.have, 0);
  const need = items.reduce((s, c) => s + c.need, 0);
  const total = Math.round((have / need) * 100);
  const open = items.find((c) => c.id === openId);

  const createTask = async (id) => {
    setBusy(true);
    setError('');
    try {
      const key = await invoke('createTask', { id });
      setItems((list) => list.map((c) => (c.id === id ? { ...c, task: key } : c)));
    } catch (e) {
      setError('Couldn’t create the task. Check that this project has the Task work type.');
    }
    setBusy(false);
  };

  const addSamples = async () => {
    setBusy(true);
    setNote('');
    try {
      const created = await invoke('seedSamples');
      setNote(created > 0
        ? `Created ${created} sample pages. They can take a minute to appear. Press Refresh.`
        : 'Sample pages already exist in your Confluence space.');
    } catch (e) {
      setNote('Couldn’t create sample pages. Check that you can edit a Confluence space.');
    }
    setBusy(false);
  };

  return (
    <main>
      <header>
        <div>
          <h1>Are we ready for the visit?</h1>
          <p>{need - have} pieces of evidence still needed.</p>
        </div>
        <div className="ring">
          <svg viewBox="0 0 120 120">
            <circle cx="60" cy="60" r="52" />
            <circle className="fill" cx="60" cy="60" r="52" pathLength="100"
              style={{ strokeDashoffset: 100 - total }} />
          </svg>
          <strong>{total}%</strong>
        </div>
      </header>

      <div className={`banner ${info.mismatches ? 'warn' : ''}`}>
        {info.master
          ? `Master data: ${info.master.students || '?'} students, ${info.master.faculty || '?'} faculty. ${info.mismatches ? `${info.mismatches} evidence page(s) disagree.` : 'All evidence pages agree.'}`
          : 'No master data page yet. Add a page labelled pr-master with “Total students: N” and “Total faculty: N” to check numbers across criteria.'}
      </div>

      <nav>
        {Object.keys(words).map((k) => (
          <button key={k} className={filter === k ? 'on' : ''} onClick={() => setFilter(k)}>{words[k]}</button>
        ))}
        <button onClick={load}>Refresh</button>
        <button disabled={busy} onClick={addSamples}>Add sample data</button>
        {rovoOn && (
          <button className="on" onClick={() => rovo.open({ type: 'forge', agentName: 'ProofReady Assistant', agentKey: 'proofready-agent', prompt: 'Are we ready for the visit?' })}>
            Ask Rovo
          </button>
        )}
      </nav>

      {open && (
        <aside key={open.id}>
          <h2>{open.name}</h2>
          {open.pages.length === 0 && <p>No evidence pages yet.</p>}
          {open.pages.map((p) => (
            <div className="row" key={p.url}>
              <button onClick={() => router.open(p.url)}>{p.title}</button>
              <span>{p.state}</span>
            </div>
          ))}
          {open.task && <button onClick={() => router.open(`/browse/${open.task}`)}>Open task {open.task}</button>}
          {!open.task && pct(open) < 100 && (
            <button className="on" disabled={busy} onClick={() => createTask(open.id)}>
              {busy ? 'Creating…' : 'Create Jira task'}
            </button>
          )}
          {error && <p>{error}</p>}
        </aside>
      )}

      {items.every((c) => c.pages.length === 0) && (
        <aside>
          <h2>Get started</h2>
          <p>ProofReady reads Confluence pages labelled with a criterion (pr-c1 to pr-c7), the year (ay-2026-27) and approved. Label your own pages, or load sample evidence to try it.</p>
          <button className="on" disabled={busy} onClick={addSamples}>Load sample evidence</button>
        </aside>
      )}
      {note && <p>{note}</p>}

      <div className="grid">
        {items.filter((c) => filter === 'all' || level(pct(c)) === filter).map((c, i) => (
          <button key={c.id} className={`card ${level(pct(c))}`} style={{ animationDelay: `${i * 70}ms` }}
            onClick={() => { setOpenId(c.id); setError(''); }}>
            <span className="name">{c.name}</span>
            <span className="num">{pct(c)}%</span>
            <span className="bar"><i style={{ width: `${pct(c)}%` }} /></span>
            <span>{words[level(pct(c))]}{c.task ? ` · ${c.task} open` : ''}</span>
          </button>
        ))}
      </div>
    </main>
  );
}
