import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { User, Habit, Completion, Session, Room } from './models.js';

const app = express();
app.use(cors({ origin: (process.env.CLIENT_URL || 'http://localhost:5173').split(',') }));
app.use(express.json());

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const bad = (res, msg, code = 400) => res.status(code).json({ error: msg });
const wrap = (fn) => (req, res) => fn(req, res).catch((e) => bad(res, e.code === 11000 ? 'Already exists' : 'Server error', e.code === 11000 ? 409 : 500));
const sign = (u) => ({ token: jwt.sign({ id: u._id }, process.env.JWT_SECRET, { expiresIn: '7d' }), user: { name: u.name, email: u.email } });
const auth = (req, res, next) => {
  try { req.uid = jwt.verify((req.headers.authorization || '').replace('Bearer ', ''), process.env.JWT_SECRET).id; next(); }
  catch { bad(res, 'Unauthorized', 401); }
};

app.get('/api/health', (_, r) => r.json({ ok: true }));
app.post('/api/auth/register', wrap(async (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !/\S+@\S+\.\S+/.test(email || '') || (password || '').length < 8) return bad(res, 'Name, valid email and 8+ char password required');
  if (await User.findOne({ email: email.toLowerCase() })) return bad(res, 'Email already registered', 409);
  res.json(sign(await User.create({ name, email, hash: await bcrypt.hash(password, 10) })));
}));
app.post('/api/auth/login', wrap(async (req, res) => {
  const u = await User.findOne({ email: (req.body.email || '').toLowerCase() });
  if (!u || !(await bcrypt.compare(req.body.password || '', u.hash))) return bad(res, 'Invalid credentials', 401);
  res.json(sign(u));
}));

// Streaks use local YYYY-MM-DD dates; unscheduled days never break a streak.
const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const fmt = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
function streaks(days, dates, today) {
  const set = new Set(dates), sched = (d) => !days.length || days.includes(d.getDay());
  let current = 0, d = parse(today);
  if (!set.has(fmt(d))) d.setDate(d.getDate() - 1);
  for (let i = 0; i < 3650; i++) { if (sched(d)) { if (set.has(fmt(d))) current++; else break; } d.setDate(d.getDate() - 1); }
  let longest = 0, run = 0;
  if (dates.length) for (let x = parse([...dates].sort()[0]), end = parse(today); x <= end; x.setDate(x.getDate() + 1)) {
    if (!sched(x)) continue;
    if (set.has(fmt(x))) longest = Math.max(longest, ++run); else if (fmt(x) !== today) run = 0;
  }
  return { current, longest };
}

app.use('/api', auth);
app.get('/api/habits', wrap(async (req, res) => {
  const today = req.query.today; if (!DATE.test(today || '')) return bad(res, 'today=YYYY-MM-DD required');
  const habits = await Habit.find({ user: req.uid, status: { $ne: 'archived' } }).lean();
  const comps = await Completion.find({ user: req.uid }).lean();
  res.json(habits.map((h) => {
    const dates = comps.filter((c) => String(c.habit) === String(h._id)).map((c) => c.date);
    return { ...h, dates, doneToday: dates.includes(today), ...streaks(h.days, dates, today) };
  }));
}));
app.post('/api/habits', wrap(async (req, res) => {
  const { name, description, category, days } = req.body;
  if (!name?.trim()) return bad(res, 'Name required');
  res.json(await Habit.create({ user: req.uid, name: name.trim(), description, category, days: (days || []).filter((n) => n >= 0 && n <= 6) }));
}));
app.patch('/api/habits/:id', wrap(async (req, res) => {
  const { name, description, category, days, status } = req.body;
  const set = Object.fromEntries(Object.entries({ name, description, category, days, status }).filter(([, v]) => v !== undefined));
  res.json(await Habit.findOneAndUpdate({ _id: req.params.id, user: req.uid }, set, { new: true, runValidators: true }));
}));
app.delete('/api/habits/:id', wrap(async (req, res) => {
  await Habit.deleteOne({ _id: req.params.id, user: req.uid }); await Completion.deleteMany({ habit: req.params.id, user: req.uid }); res.json({ ok: true });
}));
app.put('/api/habits/:id/complete', wrap(async (req, res) => {
  if (!DATE.test(req.body.date || '') || !(await Habit.exists({ _id: req.params.id, user: req.uid }))) return bad(res, 'Invalid request');
  await Completion.updateOne({ habit: req.params.id, date: req.body.date }, { user: req.uid }, { upsert: true }); res.json({ ok: true });
}));
app.delete('/api/habits/:id/complete/:date', wrap(async (req, res) => {
  await Completion.deleteOne({ habit: req.params.id, date: req.params.date, user: req.uid }); res.json({ ok: true });
}));

app.get('/api/sessions', wrap(async (req, res) => res.json(await Session.find({ user: req.uid }).sort('-createdAt').limit(50))));
app.post('/api/sessions', wrap(async (req, res) => {
  const { subject, room, minutes, date } = req.body;
  if (!(minutes > 0) || minutes > 1440 || !DATE.test(date || '')) return bad(res, 'Valid minutes and date required');
  res.json(await Session.create({ user: req.uid, subject, room, minutes: Math.round(minutes), date }));
}));
app.get('/api/stats', wrap(async (req, res) => {
  const today = req.query.today; if (!DATE.test(today || '')) return bad(res, 'today required');
  const days = [...Array(7)].map((_, i) => { const d = parse(today); d.setDate(d.getDate() - 6 + i); return fmt(d); });
  const s = await Session.find({ user: req.uid, date: { $in: days } }).lean();
  const week = days.map((date) => ({ date, minutes: s.filter((x) => x.date === date).reduce((a, x) => a + x.minutes, 0) }));
  res.json({ week, weekTotal: week.reduce((a, x) => a + x.minutes, 0), todayTotal: week[6].minutes });
}));

app.get('/api/rooms', wrap(async (req, res) => {
  const q = String(req.query.q || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  res.json(await Room.find(q ? { name: new RegExp(q, 'i') } : {}).sort('-createdAt').limit(50));
}));
app.post('/api/rooms', wrap(async (req, res) => {
  if (!req.body.name?.trim()) return bad(res, 'Name required');
  res.json(await Room.create({ name: req.body.name.trim(), topic: req.body.topic, owner: req.uid }));
}));

if (!process.env.JWT_SECRET || !process.env.MONGODB_URI) { console.error('Set JWT_SECRET and MONGODB_URI'); process.exit(1); }
await mongoose.connect(process.env.MONGODB_URI);
app.listen(process.env.PORT || 5000, () => console.log('API running'));
