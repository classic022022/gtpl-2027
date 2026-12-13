// خادم سجل الاستخدام ولوحة الإدارة لمنصة نظام المنافسات.
// يستقبل أحداث الاستخدام من الموقع (GitHub Pages) ويحفظها في Supabase، ويعرض لوحة /admin بكلمة مرور.
// المتغيرات (في Render فقط): SUPABASE_URL، SUPABASE_SERVICE_KEY، ADMIN_PASSWORD، ALLOWED_ORIGINS (اختياري).
'use strict';
const express = require('express');
const crypto = require('crypto');
const path = require('path');

const PORT = process.env.PORT || 3000;
const SB_URL = (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
const SB_KEY = (process.env.SUPABASE_SERVICE_KEY || '').replace(/\s+/g, ''); // يحذف المسافات والأسطر الزائدة عند اللصق
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '';
const ORIGINS = (process.env.ALLOWED_ORIGINS || 'https://classic022022.github.io').split(',').map(s => s.trim()).filter(Boolean);
const MEMORY = !SB_URL || !SB_KEY; // وضع التجربة المحلي: يحفظ في الذاكرة فقط
const KINDS = new Set(['visit', 'page', 'art', 'search', 'what', 'learn', 'test', 'act']);
let TITLES = {}; try { TITLES = require('./titles.json'); } catch (e) { }
const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

/* ---------- التخزين ---------- */
const mem = [];
async function sb(pathq, opt = {}) {
  const r = await fetch(SB_URL + pathq, {
    ...opt,
    headers: { apikey: SB_KEY, ...(SB_KEY.startsWith('eyJ') ? { Authorization: 'Bearer ' + SB_KEY } : {}), 'Content-Type': 'application/json', ...(opt.headers || {}) }
  });
  if (!r.ok) throw new Error('supabase ' + r.status + ' ' + (await r.text()).slice(0, 200));
  const t = await r.text();
  return t ? JSON.parse(t) : null;
}
async function insertEvents(rows) {
  if (!rows.length) return;
  if (MEMORY) { rows.forEach(r => mem.push({ id: mem.length + 1, ts: new Date().toISOString(), ...r })); if (mem.length > 20000) mem.splice(0, mem.length - 20000); return; }
  await sb('/rest/v1/gtpl_events', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(rows) });
}
function riyadhDay(ts) { return new Date(new Date(ts).getTime() + 3 * 3600e3).toISOString().slice(0, 10); }
function memStats(days) {
  const since = Date.now() - days * 864e5, e = mem.filter(x => new Date(x.ts).getTime() >= since);
  const cnt = (arr, key, lim, extra) => {
    const m = new Map();
    arr.forEach(x => { const k = key(x); if (k == null) return; const o = m.get(k) || { n: 0, v: new Set(), h: Infinity }; o.n++; o.v.add(x.vid); if (x.hits != null) o.h = Math.min(o.h, x.hits); m.set(k, o); });
    return [...m].sort((a, b) => b[1].n - a[1].n).slice(0, lim).map(([k, o]) => extra(k, o));
  };
  const daily = {};
  e.forEach(x => { const d = riyadhDay(x.ts); const o = daily[d] || (daily[d] = { d, visits: 0, v: new Set(), pages: 0 }); if (x.kind === 'visit') o.visits++; if (x.kind === 'page') o.pages++; o.v.add(x.vid); });
  const dev = {};
  cnt(e, x => x.device || '?', 9, (k, o) => { dev[k] = o.v.size; });
  return {
    visits: e.filter(x => x.kind === 'visit').length, visitors: new Set(e.map(x => x.vid)).size,
    pageviews: e.filter(x => x.kind === 'page').length, searches: e.filter(x => x.kind === 'search').length, questions: e.filter(x => x.kind === 'what').length,
    devices: dev,
    daily: Object.values(daily).sort((a, b) => a.d < b.d ? -1 : 1).map(o => ({ d: o.d, visits: o.visits, visitors: o.v.size, pages: o.pages })),
    pages: cnt(e.filter(x => x.kind === 'page' && x.path), x => x.path, 25, (k, o) => ({ path: k, n: o.n })),
    arts: cnt(e.filter(x => x.kind === 'art' && x.ref), x => x.ref, 30, (k, o) => ({ ref: k, n: o.n, people: o.v.size })),
    terms: cnt(e.filter(x => x.kind === 'search' && x.q), x => x.q.trim().toLowerCase(), 40, (k, o) => ({ q: k, n: o.n, min_hits: o.h === Infinity ? null : o.h })),
    noresult: cnt(e.filter(x => x.kind === 'search' && x.hits === 0), x => x.q.trim().toLowerCase(), 20, (k, o) => ({ q: k, n: o.n })),
    newvis: (() => { const first = new Map(); mem.forEach(x => { if (!first.has(x.vid)) first.set(x.vid, new Date(x.ts).getTime()); }); return [...first.values()].filter(t => t >= since).length; })(),
    hours: cnt(e.filter(x => x.kind === 'visit' || x.kind === 'page'), x => (new Date(x.ts).getUTCHours() + 3) % 24, 24, (k, o) => ({ h: k, n: o.n })).sort((a, b) => a.h - b.h),
    weekdays: cnt(e, x => new Date(new Date(x.ts).getTime() + 3 * 3600e3).getUTCDay(), 7, (k, o) => ({ w: k, n: o.v.size })).sort((a, b) => a.w - b.w),
    sources: cnt(e.filter(x => x.kind === 'visit'), x => x.path || 'direct', 15, (k, o) => ({ src: k, n: o.n })),
    sections: cnt(e.filter(x => x.kind === 'page'), x => x.path === 'compare' ? 'compare' : (String(x.path || '').split('/')[1] || 'home'), 30, (k, o) => ({ s: k, n: o.n, people: o.v.size })),
    learned: cnt(e.filter(x => x.kind === 'learn'), x => x.path, 30, (k, o) => ({ p: k, n: o.n })),
    tested: cnt(e.filter(x => x.kind === 'test'), x => x.path, 30, (k, o) => ({ p: k, n: o.n, people: o.v.size })),
    acts: cnt(e.filter(x => x.kind === 'act'), x => x.path, 20, (k, o) => ({ p: k, n: o.n })),
    asks: e.filter(x => x.kind === 'what').slice(-200).reverse().map(x => ({ ts: x.ts, q: x.q, matched: x.matched, hits: x.hits }))
  };
}
async function stats(days) {
  if (MEMORY) return memStats(days);
  return sb('/rest/v1/rpc/gtpl_stats', { method: 'POST', body: JSON.stringify({ days }) });
}
async function questions(days) {
  if (MEMORY) { const since = Date.now() - days * 864e5; return mem.filter(x => x.kind === 'what' && new Date(x.ts).getTime() >= since).reverse(); }
  const from = new Date(Date.now() - days * 864e5).toISOString();
  return sb(`/rest/v1/gtpl_events?select=ts,q,matched,hits&kind=eq.what&ts=gte.${encodeURIComponent(from)}&order=ts.desc&limit=5000`);
}

/* ---------- استقبال الأحداث ---------- */
const clip = (v, n) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, n) : null);
const hitsBucket = new Map(); // حد بسيط للطلبات لكل جهاز
function cors(req, res) {
  const o = req.headers.origin;
  if (o && (ORIGINS.includes(o) || ORIGINS.includes('*'))) { res.set('Access-Control-Allow-Origin', o); res.set('Vary', 'Origin'); }
}
app.options('/e', (req, res) => { cors(req, res); res.set('Access-Control-Allow-Methods', 'POST'); res.set('Access-Control-Allow-Headers', 'Content-Type'); res.sendStatus(204); });
app.post('/e', express.text({ type: () => true, limit: '32kb' }), async (req, res) => {
  cors(req, res);
  const o = req.headers.origin;
  if (o && !ORIGINS.includes(o) && !ORIGINS.includes('*')) return res.sendStatus(403);
  let b; try { b = JSON.parse(req.body || '{}'); } catch { return res.sendStatus(400); }
  const vid = clip(b.vid, 40); if (!vid || !/^[\w-]+$/.test(vid)) return res.sendStatus(400);
  const now = Date.now(), hb = hitsBucket.get(vid) || { t: now, n: 0 };
  if (now - hb.t > 60e3) { hb.t = now; hb.n = 0; }
  hb.n++; hitsBucket.set(vid, hb);
  if (hb.n > 30) return res.sendStatus(429);
  if (hitsBucket.size > 50000) hitsBucket.clear();
  const dev = b.dev === 'mobile' || b.dev === 'desktop' ? b.dev : null;
  const rows = (Array.isArray(b.ev) ? b.ev : []).slice(0, 60).filter(x => x && KINDS.has(x.t)).map(x => ({
    vid, sid: clip(b.sid, 40), kind: x.t, device: dev,
    path: clip(x.p, 120), ref: /^(law|reg)-\d{1,3}$/.test(x.r || '') ? x.r : null,
    q: clip(x.q, 500), matched: /^[a-z]\d{1,4}$/.test(x.m || '') ? x.m : null,
    hits: Number.isInteger(x.n) && x.n >= 0 && x.n < 100000 ? x.n : null
  }));
  try { await insertEvents(rows); res.sendStatus(204); }
  catch (err) { console.error(err.message); res.sendStatus(502); }
});

/* ---------- لوحة الإدارة ---------- */
const SECRET = crypto.createHash('sha256').update('gtpl-admin:' + ADMIN_PASSWORD + ':' + SB_KEY).digest();
const sign = v => v + '.' + crypto.createHmac('sha256', SECRET).update(v).digest('base64url');
function authed(req) {
  const c = (req.headers.cookie || '').split(/;\s*/).find(s => s.startsWith('gtpl_admin='));
  if (!c || !ADMIN_PASSWORD) return false;
  const v = decodeURIComponent(c.slice(11)), i = v.lastIndexOf('.');
  if (i < 1) return false;
  const body = v.slice(0, i), exp = Buffer.from(sign(body)), got = Buffer.from(v);
  const ok = exp.length === got.length && crypto.timingSafeEqual(exp, got);
  return ok && Number(body) > Date.now();
}
const tries = new Map();
function page(title, body) {
  return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${title}</title><link rel="stylesheet" href="/admin/admin.css"></head><body>${body}</body></html>`;
}
const loginPage = msg => page('دخول الإدارة', `<main class="login"><h1>إدارة منصة نظام المنافسات</h1>${!ADMIN_PASSWORD ? '<p class="err">لم تُضبط كلمة مرور الإدارة بعد. أضف المتغير ADMIN_PASSWORD في Render.</p>' : ''}${msg ? `<p class="err">${msg}</p>` : ''}<form method="post" action="/admin/login"><label for="pw">كلمة المرور</label><input id="pw" name="pw" type="password" autocomplete="current-password" required><button>دخول</button></form></main>`);

app.use('/admin/admin.css', express.static(path.join(__dirname, 'admin.css')));
app.get('/admin', (req, res) => {
  res.set('Cache-Control', 'no-store');
  if (!authed(req)) return res.type('html').send(loginPage(''));
  res.sendFile(path.join(__dirname, 'admin.html'));
});
app.get('/admin/titles.json', (req, res) => { if (!authed(req)) return res.sendStatus(401); res.sendFile(path.join(__dirname, 'titles.json')); });
app.get('/admin/admin.js', (req, res) => { if (!authed(req)) return res.sendStatus(401); res.sendFile(path.join(__dirname, 'admin.js')); });
app.post('/admin/login', express.urlencoded({ extended: false, limit: '2kb' }), (req, res) => {
  const ip = req.ip || '?', now = Date.now(), t = tries.get(ip) || { t: now, n: 0 };
  if (now - t.t > 15 * 60e3) { t.t = now; t.n = 0; }
  t.n++; tries.set(ip, t);
  if (t.n > 10) return res.status(429).type('html').send(loginPage('محاولات كثيرة. انتظر ربع ساعة ثم أعد المحاولة.'));
  const pw = String((req.body && req.body.pw) || '');
  const a = crypto.createHash('sha256').update(pw).digest(), b = crypto.createHash('sha256').update(ADMIN_PASSWORD).digest();
  if (!ADMIN_PASSWORD || !crypto.timingSafeEqual(a, b)) return res.status(401).type('html').send(loginPage('كلمة المرور غير صحيحة.'));
  tries.delete(ip);
  const exp = String(Date.now() + 7 * 864e5);
  res.set('Set-Cookie', `gtpl_admin=${encodeURIComponent(sign(exp))}; Path=/admin; HttpOnly; SameSite=Strict; Max-Age=${7 * 86400}${req.secure ? '; Secure' : ''}`);
  res.redirect(303, '/admin');
});
app.post('/admin/logout', (req, res) => { res.set('Set-Cookie', 'gtpl_admin=; Path=/admin; Max-Age=0'); res.redirect(303, '/admin'); });
const daysOf = req => Math.max(1, Math.min(365, parseInt(req.query.days, 10) || 30));
app.get('/admin/api/stats', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  if (!authed(req)) return res.sendStatus(401);
  try { res.json({ memory: MEMORY, days: daysOf(req), ...(await stats(daysOf(req))) }); }
  catch (err) { console.error(err.message); res.status(502).json({ error: 'تعذر قراءة البيانات من Supabase.' }); }
});
// قائمة أسئلة «ماذا أفعل؟» للمستشار (CSV أو Markdown)
app.get('/admin/export/questions.:fmt(csv|md)', async (req, res) => {
  if (!authed(req)) return res.sendStatus(401);
  try {
    const rows = await questions(daysOf(req)), fmt = req.params.fmt;
    const day = new Date().toISOString().slice(0, 10);
    res.set('Content-Disposition', `attachment; filename="gtpl-questions-${day}.${fmt}"`);
    if (fmt === 'csv') {
      const q = s => '"' + String(s ?? '').replace(/"/g, '""') + '"';
      return res.type('text/csv; charset=utf-8').send('﻿' + ['التاريخ,السؤال,الحالة المطابقة,عدد النصوص المقترحة'].concat(rows.map(r => [q(r.ts), q(r.q), q(r.matched ? (TITLES[r.matched] || r.matched) : ''), q(r.hits ?? '')].join(','))).join('\r\n'));
    }
    const groups = new Map();
    rows.forEach(r => { const k = (r.q || '').trim(); if (!k) return; const g = groups.get(k) || { n: 0, matched: r.matched, hits: r.hits, last: r.ts }; g.n++; groups.set(k, g); });
    const lines = [`# أسئلة «ماذا أفعل؟» – آخر ${daysOf(req)} يوماً (${rows.length} سؤالاً، ${groups.size} سؤالاً مختلفاً)`, '',
      'للمراجعة من المستشار: لكل سؤال، هل الجواب الحالي صحيح وكافٍ؟ وما الحالة أو الإضافة المقترحة مع المادة؟ لا يُعدل الموقع إلا بعد اعتماد المدير.', '',
      '| # | السؤال | مرات | الحالة المطابقة | نصوص مقترحة | آخر مرة |', '|---|---|---|---|---|---|'];
    [...groups].sort((a, b) => (a[1].matched ? 1 : 0) - (b[1].matched ? 1 : 0) || b[1].n - a[1].n).forEach(([k, g], i) => lines.push(`| ${i + 1} | ${k.replace(/\|/g, '/').replace(/\s+/g, ' ')} | ${g.n} | ${g.matched ? (TITLES[g.matched] || g.matched) : 'لا توجد'} | ${g.hits ?? ''} | ${String(g.last).slice(0, 10)} |`));
    res.type('text/markdown; charset=utf-8').send(lines.join('\n') + '\n');
  } catch (err) { console.error(err.message); res.sendStatus(502); }
});

app.get('/health', (req, res) => res.json({ ok: true, store: MEMORY ? 'memory' : 'supabase' }));
app.get('/', (req, res) => res.redirect('/admin'));
app.listen(PORT, () => console.log('gtpl admin on :' + PORT + (MEMORY ? ' (memory mode)' : '')));
