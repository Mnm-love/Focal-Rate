import { useEffect, useRef, useState } from 'react';
import { api, localDate } from './api.js';

const CATS = ['Study', 'Health', 'Personal Development', 'Productivity'];
const DAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

function Auth({ onAuth }) {
  const [mode, setMode] = useState('login'), [f, setF] = useState({ name: '', email: '', password: '' }), [err, setErr] = useState('');
  const submit = async () => {
    try { const r = await api('/auth/' + mode, 'POST', f); localStorage.setItem('fr_token', r.token); onAuth(r.user); } catch (e) { setErr(e.message); }
  };
  return (
    <main style={{ margin: '10vh auto', maxWidth: 380 }}>
      <div className="card">
        <h2 style={{ color: 'var(--g)' }}>✔ Focal Rate</h2><p className="mut">Focus better. Build habits. Track your progress.</p>
        {mode === 'register' && <div className="row"><input placeholder="Name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>}
        <div className="row"><input placeholder="Email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></div>
        <div className="row"><input type="password" placeholder="Password (8+ chars)" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></div>
        {err && <p className="err">{err}</p>}
        <button className="p" onClick={submit}>{mode === 'login' ? 'Log in' : 'Create account'}</button>{' '}
        <button className="s" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setErr(''); }}>{mode === 'login' ? 'Need an account?' : 'Have an account?'}</button>
      </div>
    </main>
  );
}

function Dashboard({ habits }) {
  const [st, setSt] = useState(null);
  useEffect(() => { api('/stats?today=' + localDate()).then(setSt).catch(() => {}); }, []);
  const active = habits.filter((h) => h.status === 'active'), done = active.filter((h) => h.doneToday).length;
  const max = Math.max(1, ...(st?.week || []).map((d) => d.minutes));
  return (<>
    <div className="grid">
      <div className="card"><div className="mut">Studied today</div><div className="big">{st?.todayTotal ?? 0}m</div></div>
      <div className="card"><div className="mut">This week</div><div className="big">{((st?.weekTotal ?? 0) / 60).toFixed(1)}h</div></div>
      <div className="card"><div className="mut">Habits today</div><div className="big">{done}/{active.length}</div></div>
      <div className="card"><div className="mut">Best habit streak</div><div className="big">{Math.max(0, ...habits.map((h) => h.longest))}d</div></div>
    </div>
    <div className="card"><b>Weekly study activity</b>
      {st?.weekTotal === 0 && <p className="mut">No study time yet this week. Start the timer to log a session.</p>}
      <div className="bars">{(st?.week || []).map((d) => <div key={d.date}><i style={{ height: (d.minutes / max) * 100 }} />{d.date.slice(8)}</div>)}</div>
    </div>
  </>);
}

function Habits({ habits, reload }) {
  const blank = { name: '', description: '', category: 'Study', days: [] };
  const [f, setF] = useState(blank), [cat, setCat] = useState(''), [err, setErr] = useState('');
  const today = localDate();
  const act = async (fn) => { try { await fn(); setErr(''); reload(); } catch (e) { setErr(e.message); } };
  const shown = habits.filter((h) => !cat || h.category === cat);
  const since = localDate(new Date(Date.now() - 29 * 864e5));
  return (<>
    <div className="card"><b>New habit</b>
      <div className="row" style={{ marginTop: 8 }}>
        <input placeholder="Name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        <input placeholder="Description" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
        <select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>{CATS.map((c) => <option key={c}>{c}</option>)}</select>
      </div>
      <div className="row"><span className="mut">Days (none = daily):</span>
        {DAYS.map((d, i) => <button key={i} className={f.days.includes(i) ? 'p' : 's'} onClick={() => setF({ ...f, days: f.days.includes(i) ? f.days.filter((x) => x !== i) : [...f.days, i] })}>{d}</button>)}
        <button className="p" onClick={() => act(async () => { await api('/habits', 'POST', f); setF(blank); })}>Add</button>
      </div>{err && <p className="err">{err}</p>}
    </div>
    <div className="row"><select value={cat} onChange={(e) => setCat(e.target.value)}><option value="">All categories</option>{CATS.map((c) => <option key={c}>{c}</option>)}</select></div>
    {!shown.length && <div className="card mut">No habits yet. Create your first one above.</div>}
    {shown.map((h) => (
      <div className="card" key={h._id} style={{ opacity: h.status === 'paused' ? 0.6 : 1 }}>
        <div className="row"><b>{h.name}</b><span className="mut">{h.category}{h.status === 'paused' ? ' · paused' : ''}</span></div>
        {h.description && <div className="mut">{h.description}</div>}
        <div className="row" style={{ marginTop: 8 }}>
          <button className={h.doneToday ? 's' : 'p'} onClick={() => act(() => h.doneToday ? api(`/habits/${h._id}/complete/${today}`, 'DELETE') : api(`/habits/${h._id}/complete`, 'PUT', { date: today }))}>{h.doneToday ? 'Undo today' : 'Mark done'}</button>
          <span>🔥 {h.current} · best {h.longest} · 30-day {Math.round((h.dates.filter((d) => d >= since).length / 30) * 100)}%</span>
          <button className="s" onClick={() => act(() => api('/habits/' + h._id, 'PATCH', { status: h.status === 'paused' ? 'active' : 'paused' }))}>{h.status === 'paused' ? 'Resume' : 'Pause'}</button>
          <button className="s" onClick={() => act(() => api('/habits/' + h._id, 'PATCH', { status: 'archived' }))}>Archive</button>
          <button className="s" onClick={() => confirm('Delete this habit?') && act(() => api('/habits/' + h._id, 'DELETE'))}>Delete</button>
        </div>
        <div className="heat">{[...Array(90)].map((_, i) => { const d = localDate(new Date(Date.now() - (89 - i) * 864e5)); return <b key={d} title={d} className={h.dates.includes(d) ? 'on' : ''} />; })}</div>
      </div>))}
  </>);
}

function Timer() {
  const [subject, setSubject] = useState(''), [sec, setSec] = useState(0), [run, setRun] = useState(false), [list, setList] = useState([]), [manual, setManual] = useState(30), [err, setErr] = useState('');
  const t = useRef();
  const load = () => api('/sessions').then(setList).catch(() => {});
  useEffect(() => { load(); }, []);
  useEffect(() => { if (run) t.current = setInterval(() => setSec((s) => s + 1), 1000); return () => clearInterval(t.current); }, [run]);
  const save = async (minutes) => { try { await api('/sessions', 'POST', { subject: subject || 'General', minutes, date: localDate() }); setErr(''); load(); } catch (e) { setErr(e.message); } };
  const stop = async () => { setRun(false); if (sec >= 30) await save(Math.max(1, Math.round(sec / 60))); setSec(0); };
  const mm = String(Math.floor(sec / 60)).padStart(2, '0'), ss = String(sec % 60).padStart(2, '0');
  return (<>
    <div className="card">
      <div className="big">{mm}:{ss}</div>
      <div className="row"><input placeholder="Subject (e.g. Python)" value={subject} onChange={(e) => setSubject(e.target.value)} />
        {!run ? <button className="p" onClick={() => setRun(true)}>{sec ? 'Resume' : 'Start'}</button> : <button className="s" onClick={() => setRun(false)}>Pause</button>}
        <button className="s" disabled={!sec} onClick={stop}>Stop &amp; save</button></div>
      <div className="row"><span className="mut">Manual entry:</span><input type="number" min="1" value={manual} onChange={(e) => setManual(+e.target.value)} style={{ width: 80 }} /> min<button className="s" onClick={() => save(manual)}>Add</button></div>
      {err && <p className="err">{err}</p>}
    </div>
    <div className="card"><b>History</b>{!list.length && <p className="mut">No sessions yet.</p>}{list.map((s) => <div key={s._id} className="row mut" style={{ margin: '6px 0' }}>{s.date} · {s.subject} · {s.minutes} min</div>)}</div>
  </>);
}

function Rooms() {
  const [q, setQ] = useState(''), [list, setList] = useState([]), [f, setF] = useState({ name: '', topic: '' });
  const load = () => api('/rooms?q=' + encodeURIComponent(q)).then(setList).catch(() => {});
  useEffect(() => { load(); }, [q]);
  return (<>
    <div className="row"><input placeholder="Search rooms" value={q} onChange={(e) => setQ(e.target.value)} /></div>
    <div className="card row"><input placeholder="Room name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /><input placeholder="Topic" value={f.topic} onChange={(e) => setF({ ...f, topic: e.target.value })} />
      <button className="p" onClick={async () => { await api('/rooms', 'POST', f).catch(() => {}); setF({ name: '', topic: '' }); load(); }}>Create room</button></div>
    {!list.length && <div className="card mut">No rooms found.</div>}
    {list.map((r) => <div key={r._id} className="card"><b>{r.name}</b><div className="mut">{r.topic}</div></div>)}
  </>);
}

export default function App() {
  const [user, setUser] = useState(null), [ready, setReady] = useState(false), [tab, setTab] = useState('Dashboard'), [habits, setHabits] = useState([]);
  const [dark, setDark] = useState(localStorage.getItem('fr_dark') === '1');
  useEffect(() => { document.documentElement.dataset.theme = dark ? 'dark' : 'light'; localStorage.setItem('fr_dark', dark ? '1' : '0'); }, [dark]);
  const reload = () => api('/habits?today=' + localDate()).then(setHabits).catch(() => {});
  useEffect(() => {
    if (!localStorage.getItem('fr_token')) return setReady(true);
    api('/habits?today=' + localDate()).then((h) => { setHabits(h); setUser({}); }).catch(() => localStorage.removeItem('fr_token')).finally(() => setReady(true));
  }, []);
  useEffect(() => { if (user) reload(); }, [user]);
  if (!ready) return <main className="loading"><div className="card" style={{maxWidth:420,margin:'15vh auto',textAlign:'center'}}><h2 style={{color:'var(--g)'}}>✓ Focal Rate</h2><p className="mut">Preparing your focus space…</p><div className="loader" /></div></main>;
  if (!user) return <Auth onAuth={setUser} />;
  const tabs = { Dashboard: <Dashboard habits={habits} />, Habits: <Habits habits={habits} reload={reload} />, 'Study Timer': <Timer />, 'Study Rooms': <Rooms /> };
  return (
    <div className="app">
      <nav><h1>✔ Focal Rate</h1>
        {Object.keys(tabs).map((t) => <button key={t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>{t}</button>)}
        <button onClick={() => setDark(!dark)}>{dark ? '☀ Light' : '🌙 Dark'}</button>
        <button onClick={() => { localStorage.removeItem('fr_token'); setUser(null); }}>Log out</button></nav>
      <main><h2>{tab}</h2>{tabs[tab]}</main>
    </div>);
}
