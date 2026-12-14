/* منصة نظام المنافسات والمشتريات الحكومية – واجهة ثابتة تعمل على GitHub Pages دون خادم.
   البيانات: kb.json (تبنيه أدوات المعالجة من النصوص الرسمية وملف الربط والأدلة 06–11). */
'use strict';
const $ = s => document.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let KB = null;
const MAIN = () => $('#main');

/* ---------- التخزين المحلي ---------- */
let SKEY = 'gtpl-v2';
const DEF = () => ({ v: 2, done: {}, quiz: {}, wrong: {}, fav: {}, notes: {}, hist: [], checks: {}, last: '' });
let S = DEF(), storeOK = true;
function loadStore() {
  try {
    const raw = localStorage.getItem(SKEY);
    if (raw) {
      const d = JSON.parse(raw), base = DEF();
      for (const k of Object.keys(base)) if (d[k] !== undefined && typeof d[k] === typeof base[k] && Array.isArray(d[k]) === Array.isArray(base[k])) base[k] = d[k];
      S = base;
    }
  } catch (e) { storeOK = false; }
}
function save() {
  if (GUEST || LOCKED) return;
  try { localStorage.setItem(SKEY, JSON.stringify(S)); }
  catch (e) { if (storeOK) toast('تعذر حفظ التقدم في هذا المتصفح (قد يكون التصفح الخاص مفعلاً).'); storeOK = false; }
}
/* ---------- حسابات الجهاز: لكل مستخدم تقدمه وإجاباته، ويمكن قفلها برمز ---------- */
const PKEY = 'gtpl-profiles', UKEY = 'gtpl-unlock';
let PROF = null, GUEST = false, LOCKED = false, WHO = { sel: '', err: '' };
const keyOf = id => id === 'p1' ? 'gtpl-v2' : 'gtpl-v2:' + id;
const curProf = () => PROF.list.find(p => p.id === PROF.cur);
function loadProfiles() {
  try { PROF = JSON.parse(localStorage.getItem(PKEY)); } catch (e) { PROF = null; }
  if (!PROF || !Array.isArray(PROF.list) || !PROF.list.length) PROF = { cur: 'p1', list: [{ id: 'p1', name: 'حسابي' }] };
  PROF.list = PROF.list.filter(p => p && /^p\d+$/.test(p.id) && typeof p.name === 'string');
  if (!PROF.list.length) PROF.list = [{ id: 'p1', name: 'حسابي' }];
  if (!PROF.list.some(p => p.id === PROF.cur)) PROF.cur = PROF.list[0].id;
}
function saveProfiles() { try { localStorage.setItem(PKEY, JSON.stringify(PROF)); } catch (e) { } }
function isUnlocked(id) { try { return sessionStorage.getItem(UKEY) === id; } catch (e) { return false; } }
function setUnlocked(id) { try { if (id) sessionStorage.setItem(UKEY, id); else sessionStorage.removeItem(UKEY); } catch (e) { } }
function useProfile(id, unlocked) {
  PROF.cur = id; saveProfiles(); GUEST = false; SKEY = keyOf(id); S = DEF(); loadStore();
  if (unlocked === true) setUnlocked(id); else if (unlocked === false) setUnlocked('');
  LOCKED = !!(curProf().pin && !isUnlocked(id));
  if (LOCKED) { S = DEF(); WHO = { sel: id, err: '' }; }
}
async function pinHash(pin, salt) {
  const txt = salt + ':' + pin;
  if (window.crypto && crypto.subtle) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(txt)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); }
  let h = 2166136261; for (let i = 0; i < txt.length; i++) { h ^= txt.charCodeAt(i); h = Math.imul(h, 16777619); } return 'f' + (h >>> 0).toString(16);
}
const newSalt = () => Math.random().toString(36).slice(2) + Date.now().toString(36);
const validPin = v => /^\d{4,8}$/.test(v);
function nudgeOff() { try { return localStorage.getItem('gtpl-nudge') === '1' || PROF.list.length > 1; } catch (e) { return true; } }
function whoBadge() { const el = $('#whoBtn'); if (!el || !PROF) return; el.textContent = GUEST ? 'ضيف' : LOCKED ? 'دخول' : curProf().name; el.title = GUEST ? 'تتصفح كضيف' : 'المستخدم الحالي: ' + curProf().name; }
function pWho(q) {
  const add = q && q.get('new') === '1';
  let h = `<h1>${LOCKED ? 'ادخل إلى حسابك' : 'من يستخدم المنصة؟'}</h1><p class="lead">لكل مستخدم على هذا الجهاز دروسه وإجاباته ومفضلته وملاحظاته، ولا يراها غيره. ضع رمزاً لحسابك حتى لا يفتحه أحد سواك.</p>`;
  h += `<div class="card alist">${PROF.list.map(p => `<div class="it${p.id === WHO.sel ? ' on' : ''}" data-prof="${p.id}" tabindex="0" role="button"><span class="num">${p.pin ? '🔒' : '👤'}</span><span class="t">${esc(p.name)}${p.id === PROF.cur && !GUEST && !LOCKED ? ' <span class="small muted">(الحالي)</span>' : ''}</span></div>`).join('')}</div>`;
  const sel = PROF.list.find(p => p.id === WHO.sel);
  if (sel && sel.pin) h += `<form class="card" id="pinForm" data-id="${sel.id}"><label for="pinIn"><b>رمز ${esc(sel.name)}</b></label><div class="row"><input id="pinIn" class="note-ed" style="min-height:0;flex:1" type="password" inputmode="numeric" autocomplete="off" maxlength="8" required><button class="btn p">دخول</button></div>${WHO.err ? `<p class="small" style="color:var(--bad);margin:6px 0 0">${esc(WHO.err)}</p>` : ''}</form>`;
  h += add ? `<form class="card" id="newProf"><h3 style="margin-top:0">مستخدم جديد</h3><label for="npName">الاسم</label><input id="npName" class="note-ed" style="min-height:0" maxlength="30" required><label for="npPin" style="display:block;margin-top:8px">رمز من 4 إلى 8 أرقام (اختياري، ويُنصح به)</label><input id="npPin" class="note-ed" style="min-height:0" type="password" inputmode="numeric" autocomplete="new-password" maxlength="8"><div class="row" style="margin-top:8px"><button class="btn p">إنشاء والبدء</button><a class="btn" href="#/who">إلغاء</a></div></form>`
    : `<div class="row"><a class="btn" href="#/who?new=1">+ مستخدم جديد</a><button class="btn" data-guest="1">تصفح كضيف دون حفظ</button></div>`;
  h += `<p class="small muted" style="margin-top:14px">الحسابات والتقدم محفوظة في هذا المتصفح فقط ولا تصل إلى أي خادم. الرمز يمنع غيرك من فتح حسابك على هذا الجهاز، فلا تنسه: لا يمكن استرجاعه.</p>`;
  return { title: 'اختيار المستخدم', html: h };
}
function profCard() {
  const p = curProf();
  if (GUEST) return `<div class="card"><b>أنت تتصفح كضيف</b><p class="small muted" style="margin:4px 0">لا يُحفظ شيء من تقدمك. اختر حسابك أو أنشئ حساباً لتحفظ دراستك.</p><a class="btn p" href="#/who">اختر حسابك</a></div>`;
  return `<div class="card"><div class="row" style="justify-content:space-between;align-items:center"><div><b>👤 ${esc(p.name)}</b> <span class="lbl ${p.pin ? 'l-gd' : 'l-dr'}">${p.pin ? 'محمي برمز' : 'بلا رمز'}</span><div class="small muted">تقدمك وإجاباتك لهذا الحساب وحده، ومحفوظة في هذا الجهاز فقط.${p.pin ? '' : ' ضع رمزاً حتى لا يفتح حسابك غيرك على هذا الجهاز.'}</div></div></div>
  <div class="row" style="margin-top:8px"><button class="btn s" data-pact="rename">تغيير الاسم</button><button class="btn s" data-pact="pin">${p.pin ? 'تغيير الرمز' : 'وضع رمز'}</button>${p.pin ? '<button class="btn s" data-pact="unpin">إزالة الرمز</button><button class="btn s" data-pact="lock">قفل حسابي</button>' : ''}<a class="btn s" href="#/who">تبديل المستخدم</a><a class="btn s" href="#/who?new=1">مستخدم جديد</a>${PROF.list.length > 1 ? '<button class="btn s" data-pact="del" style="color:var(--bad)">حذف هذا الحساب</button>' : ''}</div>
  <form id="pinSet" class="row" style="margin-top:8px" hidden><input id="ps1" class="note-ed" style="min-height:0;flex:1" type="password" inputmode="numeric" autocomplete="new-password" maxlength="8" placeholder="الرمز الجديد (4–8 أرقام)" aria-label="الرمز الجديد"><input id="ps2" class="note-ed" style="min-height:0;flex:1" type="password" inputmode="numeric" autocomplete="new-password" maxlength="8" placeholder="أعد كتابة الرمز" aria-label="تأكيد الرمز"><button class="btn p">حفظ الرمز</button></form></div>`;
}
async function profAction(a) {
  const p = curProf();
  if (a === 'rename') { const n = (prompt('اسم الحساب', p.name) || '').trim().slice(0, 30); if (n) { p.name = n; saveProfiles(); route(); } return; }
  if (a === 'pin') { const f = $('#pinSet'); f.hidden = false; $('#ps1').focus(); return; }
  if (a === 'unpin') { if (confirm('إزالة الرمز تجعل حسابك مفتوحاً لمن يستخدم هذا الجهاز. هل تريد المتابعة؟')) { delete p.pin; delete p.salt; saveProfiles(); toast('أزيل الرمز.'); route(); } return; }
  if (a === 'lock') { setUnlocked(''); LOCKED = true; WHO = { sel: p.id, err: '' }; location.hash = '#/who'; route(); return; }
  if (a === 'del') {
    if (!confirm(`سيُحذف حساب «${p.name}» وكل تقدمه من هذا الجهاز نهائياً. هل تريد المتابعة؟`)) return;
    try { localStorage.removeItem(keyOf(p.id)); } catch (e) { }
    PROF.list = PROF.list.filter(x => x.id !== p.id); setUnlocked(''); saveProfiles();
    WHO = { sel: '', err: '' }; GUEST = true; S = DEF(); location.hash = '#/who'; route(); toast('حُذف الحساب.');
  }
}
async function whoPick(id) {
  const p = PROF.list.find(x => x.id === id); if (!p) return;
  if (!p.pin || (id === PROF.cur && isUnlocked(id))) { useProfile(id, !!p.pin); WHO = { sel: '', err: '' }; afterLogin(); return; }
  WHO = { sel: id, err: '' }; route(); const i = $('#pinIn'); if (i) i.focus();
}
function afterLogin() { const h = location.hash; if (/^#\/who/.test(h) || !h) location.hash = '#/me'; else route(); toast('أهلاً ' + curProf().name); }
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove('on'), 2600); }

/* ---------- المواد والإحالات ---------- */
const AB = { law: 'ن', reg: 'ل' }, DOC = { law: 'النظام', reg: 'اللائحة' };
const A = id => KB && KB.arts[id];
const short = (id, p) => { const a = A(id); return a ? AB[a.k] + a.n + (p ? '/' + p : '') : id; };
const full = id => { const a = A(id); return a ? a.title + ' من ' + DOC[a.k] : id; };
const MK = /⟦([a-z]+-\d+)(?:\.\.(\d+))?(?::([^|⟧]*))?\|([^⟧]*)⟧/g;
const plain = s => String(s ?? '').replace(MK, '$4');
function refA(id, p, label, toN) {
  const a = A(id);
  if (!a) return esc(label);
  const to = toN ? a.k + '-' + toN : '';
  return `<a class="ref" href="#/a/${id}" data-ref="${id}" data-p="${esc(p || '')}" data-to="${to}" title="${esc(full(id) + ' – ' + a.subj)}">${label}</a>`;
}
function rich(s) { return esc(s).replace(MK, (m, id, toN, p, t) => refA(id, p, t, toN)); }
function refChips(list) {
  if (!list || !list.length) return '';
  return '<span class="chips">' + list.map(r => refA(r.id, r.p, esc(short(r.id, r.p)))).join(' ') + '</span>';
}
const ORDER = ['law', 'reg'];
function artIds(k) { const out = []; for (let n = 1; n <= KB.meta[k].count; n++) out.push(k + '-' + n); return out; }
const ST = { 'معدّلة': 'st-mod', 'مستحدثة': 'st-new', 'دون تغيير جوهري': 'st-same' };
const stBadge = a => `<span class="lbl ${ST[a.st] || 'st-same'}">${esc(a.st)}</span>`;
const L_OFF = '<span class="lbl l-off">نص نظامي رسمي</span>';
const L_EXP = '<span class="lbl l-exp">شرح تعليمي – غير ملزم</span>';
const L_GD = '<span class="lbl l-gd">إرشاد تطبيقي</span>';
const L_DR = '<span class="lbl l-dr">مسودة من إعداد المنصة – تحتاج مراجعة</span>';
const L_AUTO = '<span class="lbl l-auto">ربط مقترح آلياً – تحقّق منه</span>';

/* فقرات المادة: تحديد الفقرة المشار إليها لتمييزها */
const ORDW = 'أولا|ثانيا|ثالثا|رابعا|خامسا|سادسا|سابعا|ثامنا|تاسعا|عاشرا';
const dn = s => String(s).replace(/[\u064B-\u065F\u0670]/g, '');
const PM = new RegExp('^\\s*\\(?(\\d+|' + ORDW + '|[أ-ي])\\s*[-–):]');
const lvl = t => /^\d+$/.test(t) ? 2 : (new RegExp('^(' + ORDW + ')$').test(t) ? 3 : 1);
const pmark = s => { const m = dn(s).match(PM); return m ? m[1] : null; };
function findParas(text, p) {
  if (!p) return [];
  const toks = dn(p).split('/').map(x => x.trim()).filter(Boolean);
  let start = 0, idx = -1, last = null;
  const scan = (from, tok) => { for (let i = from; i < text.length; i++) if (pmark(text[i]) === tok) return i; return -1; };
  for (const tok of toks) {
    const rg = tok.match(/^(\d+)\s*[–-]\s*(\d+)$/);
    if (rg) { const out = []; for (let k = +rg[1]; k <= +rg[2]; k++) { const i = scan(start, String(k)); if (i >= 0) out.push(...extend(text, i, String(k))); } return out.length ? out : (idx >= 0 ? extend(text, idx, last) : []); }
    const i = scan(start, tok); if (i < 0) break; idx = i; last = tok; start = i + 1;
  }
  return idx >= 0 ? extend(text, idx, last) : [];
}
function extend(text, i, tok) {
  const out = [i], L = lvl(tok);
  for (let j = i + 1; j < text.length; j++) { const m = pmark(text[j]); if (m && lvl(m) >= L) break; if (!m && L === 1) break; out.push(j); }
  return out;
}
function textHTML(a, p) {
  const hl = new Set(findParas(a.text, p));
  return '<div class="legal">' + a.text.map((t, i) => {
    const m = pmark(t); const cls = [hl.has(i) ? 'hl' : '', m && lvl(m) === 1 ? 'sub' : ''].join(' ').trim();
    return `<p${cls ? ` class="${cls}"` : ''}>${rich(t)}</p>`;
  }).join('') + '</div>';
}

/* ---------- العلاقات ---------- */
const RT = { 'إحالة صريحة في النص': 'rt-x', 'ورد ذكرها في نص المادة': 'rt-x', 'مادة مفصِّلة في اللائحة': 'rt-c', 'المادة المقابلة في النظام': 'rt-c', 'مباشر': 'rt-c', 'تكميلي': 'rt-c', 'غير مباشر': 'rt-i', 'استثنائي/مقيد': 'rt-e', 'إجرائي': 'rt-p' };
const RT_ORDER = ['إحالة صريحة في النص', 'ورد ذكرها في نص المادة', 'مادة مفصِّلة في اللائحة', 'المادة المقابلة في النظام', 'مباشر', 'تكميلي', 'إجرائي', 'استثنائي/مقيد', 'غير مباشر'];
const RT_HELP = {
  'إحالة صريحة في النص': 'نص هذه المادة يحيل إلى المادة الأخرى صراحة.',
  'ورد ذكرها في نص المادة': 'نص المادة الأخرى يحيل إلى هذه المادة صراحة.',
  'مادة مفصِّلة في اللائحة': 'مادة اللائحة التي تفصّل حكم هذه المادة (من ملف الربط الرسمي).',
  'المادة المقابلة في النظام': 'مادة النظام التي تصدر هذه المادة تنفيذاً لها (من ملف الربط الرسمي).',
  'مباشر': 'ارتباط مباشر في الحكم.', 'تكميلي': 'تكمل إحداهما حكم الأخرى.', 'إجرائي': 'تتعلق بإجراء أو تسلسل في التنفيذ.',
  'استثنائي/مقيد': 'تقيّد الحكم أو تستثني منه أو تشترط له موافقة.', 'غير مباشر': 'تؤثر في الحكم من موضوع آخر.'
};
function srcInfo(src) {
  const parts = [];
  if (/x(?!r)/.test(src)) parts.push('إحالة صريحة في النص الرسمي');
  if (/xr/.test(src)) parts.push('المادة الأخرى تحيل إليها صراحة');
  if (/m/.test(src)) parts.push('ملف الربط الرسمي بين اللائحة والنظام');
  if (/g/.test(src)) parts.push('دليل العلاقات (07)');
  const review = src === 'g';
  return { txt: parts.join(' + '), review };
}
function relSorted(a) { return (a.rel || []).slice().sort((x, y) => RT_ORDER.indexOf(x.t) - RT_ORDER.indexOf(y.t) || x.to.localeCompare(y.to, 'en', { numeric: true })); }
function relationsHTML(a) {
  const rels = relSorted(a);
  if (!rels.length) return '<p class="muted">لا توجد ارتباطات موثقة لهذه المادة في النصوص أو ملف الربط أو دليل العلاقات.</p>';
  let h = '<div class="legend">' + Object.entries({ 'rt-x': 'إحالة صريحة', 'rt-c': 'مباشر / تفصيلي / تكميلي', 'rt-p': 'إجرائي', 'rt-e': 'استثناء / قيد', 'rt-i': 'غير مباشر' }).map(([c, l]) => `<span class="rt ${c}" style="border-radius:6px;padding:0 7px">${l}</span>`).join('') + '</div>';
  h += rels.map(r => {
    const b = A(r.to); if (!b) return '';
    const s = srcInfo(r.src);
    return `<div class="rel"><span class="rt ${RT[r.t] || 'rt-i'}" title="${esc(RT_HELP[r.t] || '')}">${esc(r.t)}</span><div style="flex:1">${refA(r.to, '', esc(short(r.to)))} <span>${esc(b.subj)}</span>${r.why ? `<div class="small">${esc(r.why)}</div>` : ''}<div class="small muted">المصدر: ${esc(s.txt)}${s.review ? ' · <span class="rev">⚠ لم يرد في النص ولا في ملف الربط – يحتاج مراجعة بشرية</span>' : ''}</div></div></div>`;
  }).join('');
  return h;
}

/* رسم العلاقات: المادة في المركز وما يرتبط بها حولها */
const RCOL = { 'rt-x': '#1c3a63', 'rt-c': '#1d4f91', 'rt-p': '#b07a12', 'rt-e': '#b42318', 'rt-i': '#7c8a83' };
function graphSVG(center, nodes) {
  // nodes: [{id,label,cls,title,href|ref}]
  const N = nodes.length, sm = window.innerWidth < 600, W = sm ? 430 : 640, H = sm ? (N > 16 ? 480 : 430) : (N > 16 ? 560 : 460), cx = W / 2, cy = H / 2, R = Math.min(W, H) / 2 - (sm ? 40 : 50);
  let lines = '', circ = '';
  nodes.forEach((n, i) => {
    const ang = -Math.PI / 2 + 2 * Math.PI * i / Math.max(N, 1);
    const x = cx + R * Math.cos(ang), y = cy + R * Math.sin(ang), col = RCOL[n.cls] || '#7c8a83';
    lines += `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="${col}" stroke-width="1.6" opacity=".55"${n.cls === 'rt-i' ? ' stroke-dasharray="5 4"' : ''}/>`;
    const act = n.ref ? `data-ref="${n.ref}"` : `data-href="${n.href}"`;
    circ += `<g class="n" ${act} tabindex="0" role="button" aria-label="${esc(n.title)}"><title>${esc(n.title)}</title>${n.sq ? `<rect x="${(x - 34).toFixed(1)}" y="${(y - 16).toFixed(1)}" width="68" height="32" rx="7" fill="var(--card)" stroke="${col}" stroke-width="2"/>` : `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="23" fill="var(--card)" stroke="${col}" stroke-width="2"/>`}<text x="${x.toFixed(1)}" y="${(y + 5).toFixed(1)}" text-anchor="middle">${esc(n.label)}</text></g>`;
  });
  return `<svg class="graph" viewBox="0 0 ${W} ${H}" role="img" aria-label="رسم الارتباطات">${lines}${circ}<g><circle cx="${cx}" cy="${cy}" r="${center.length > 8 ? 52 : 38}" fill="#1c3a63"/>${centerText(center, cx, cy)}</g></svg>`;
}
function centerText(c, cx, cy) {
  const w = c.split(' '); let l1 = c, l2 = '';
  if (c.length > 8 && w.length > 1) { const h = Math.ceil(w.length / 2); l1 = w.slice(0, h).join(' '); l2 = w.slice(h).join(' '); }
  const st = 'style="fill:#fff;font-weight:700;font-size:' + (c.length > 14 ? 12 : 13) + 'px"';
  return l2 ? `<text x="${cx}" y="${cy - 3}" text-anchor="middle" ${st}>${esc(l1)}</text><text x="${cx}" y="${cy + 15}" text-anchor="middle" ${st}>${esc(l2)}</text>` : `<text x="${cx}" y="${cy + 5}" text-anchor="middle" ${st}>${esc(l1)}</text>`;
}
function artGraph(a) {
  const seen = new Set();
  const nodes = relSorted(a).filter(r => A(r.to) && !seen.has(r.to) && seen.add(r.to)).slice(0, 30)
    .map(r => ({ label: short(r.to), cls: RT[r.t] || 'rt-i', title: short(r.to) + ' – ' + A(r.to).subj + ' (' + r.t + ')', ref: r.to }));
  if (!nodes.length) return '';
  return graphSVG(short(a.id), nodes);
}

/* ---------- اللوحة الجانبية ---------- */
const PNL = { stack: [], cur: null };
const TABS = [['text', 'النص'], ['ex', 'الشرح'], ['rel', 'الارتباطات'], ['use', 'يظهر في'], ['note', 'ملاحظاتي']];
function openPanel(id, p, to, tab, push = true) {
  if (!A(id)) { toast('لم أجد هذه المادة.'); return; }
  if (PNL.cur && push && PNL.cur.id !== id) PNL.stack.push(PNL.cur);
  PNL.cur = { id, p: p || '', to: to || '', tab: tab || 'text' };
  renderPanel();
  if (window.gtplTrack) gtplTrack({ t: 'art', r: id });
  $('#panel').classList.add('on'); $('#scrim').classList.add('on'); $('#panel').setAttribute('aria-hidden', 'false');
  addHist(id);
  setTimeout(() => { const hl = $('#pBody .hl'); if (hl) hl.scrollIntoView({ block: 'center' }); else $('#pBody').scrollTop = 0; $('#pClose').focus({ preventScroll: true }); }, 60);
}
function closePanel() { $('#panel').classList.remove('on'); $('#scrim').classList.remove('on'); $('#panel').setAttribute('aria-hidden', 'true'); PNL.stack = []; PNL.cur = null; }
function renderPanel() {
  const { id, p, to, tab } = PNL.cur, a = A(id);
  $('#pTitle').textContent = short(id, p) + ' – ' + a.subj;
  $('#pSub').textContent = full(id) + ' · ' + a.bab + (a.fasl && a.fasl !== a.bab ? ' · ' + a.fasl : '');
  $('#pBack').hidden = !PNL.stack.length;
  $('#pTabs').innerHTML = TABS.map(([k, l]) => `<button role="tab" data-ptab="${k}" class="${k === tab ? 'on' : ''}" aria-selected="${k === tab}">${l}</button>`).join('');
  $('#pBody').innerHTML = artSection(a, tab, p, to, true);
}
function artActions(a, inPanel) {
  const fav = S.fav[a.id];
  let h = '<div class="pacts noprint">';
  if (inPanel) h += `<a class="btn s" href="#/a/${a.id}">صفحة المادة</a>`;
  h += `<button class="btn s" data-fav="${a.id}">${fav ? '★ في المفضلة' : '☆ أضف للمفضلة'}</button>`;
  h += `<button class="btn s" data-copy="${a.id}">نسخ النص</button>`;
  if (a.k === 'reg' && a.page) h += `<a class="btn s" target="_blank" rel="noopener" href="${KB.meta.reg.pdf}#page=${a.page}">الأصل في ملف اللائحة (ص ${a.page})</a>`;
  if (a.cmp) h += `<a class="btn s" href="compare.html#${a.cmp}">المقارنة بالسابق</a>`;
  h += `<a class="btn s" href="#/map/a/${a.id}">خريطة علاقاتها</a>`;
  return h + '</div>';
}
function artSection(a, tab, p, to, inPanel) {
  if (tab === 'text') {
    let h = artActions(a, inPanel);
    if (to && A(to)) {
      const n1 = a.n, n2 = A(to).n, k = a.k; const ch = [];
      for (let n = n1; n <= n2; n++) ch.push(`<button class="chip${n === n1 ? ' on' : ''}" data-open="${k}-${n}">${AB[k]}${n}</button>`);
      h += `<div class="box"><div class="small muted">الإحالة تشمل المواد من ${AB[k]}${n1} إلى ${AB[k]}${n2}:</div><div class="chips">${ch.join('')}</div></div>`;
    }
    h += `<div class="row" style="margin-bottom:6px">${L_OFF}${stBadge(a)}<span class="small muted">${a.k === 'law' ? esc(KB.meta.law.instrument) : esc(KB.meta.reg.instrument) + (a.page ? ' – صفحة ' + a.page : '')}</span></div>`;
    h += textHTML(a, p);
    if (a.cites && a.cites.length) h += `<p class="small muted">تحيل هذه المادة صراحة إلى: ${refChips(a.cites.map(c => ({ id: c[0] + '-' + c[1], p: c[2] })))}</p>`;
    return h;
  }
  if (tab === 'ex') {
    let h = '';
    if (a.ex) {
      const e = a.ex, G = KB.groups.find(g => g.id === a.g);
      h += `<div class="box exp">${L_EXP}<h4 style="display:inline">ببساطة</h4><p>${rich(e.simple)}</p>${e.goal ? `<p><b>الغاية:</b> ${rich(e.goal)}</p>` : ''}${e.terms ? `<p><b>مصطلحات:</b> ${rich(e.terms)}</p>` : ''}</div>`;
      if (e.apply || e.note) h += `<div class="box gd">${L_GD}<h4 style="display:inline">التطبيق العملي</h4>${e.apply ? `<p>${rich(e.apply)}</p>` : ''}${e.note ? `<p><b>تنبيه:</b> ${rich(e.note)}</p>` : ''}</div>`;
      if (e.example) h += `<div class="box exp"><h4>مثال</h4><p>${rich(e.example)}</p></div>`;
      if (e.mistake) h += `<div class="box warn"><h4>خطأ شائع</h4><p>${rich(e.mistake)}</p></div>`;
      if (G) h += `<p class="small">الدرس المرتبط: <a href="#/learn/g/${G.id}">${esc(G.title)}</a></p>`;
    } else {
      const law = (a.rel || []).filter(r => r.t === 'المادة المقابلة في النظام').map(r => r.to);
      h += `<p class="muted">لا يتضمن دليل الشرح (07) شرحاً مستقلاً لمواد اللائحة؛ الشرح مرتبط بمادة النظام التي تصدر هذه المادة تنفيذاً لها.</p>`;
      if (law.length) h += `<p>شرح المادة المقابلة في النظام: ${law.map(id => `<button class="chip" data-open="${id}" data-tab="ex">${esc(short(id))} – ${esc(A(id).subj)}</button>`).join(' ')}</p>`;
    }
    if (a.notes && a.notes.length) h += `<div class="box"><h4>ما الذي تغيّر عن ${a.k === 'law' ? 'النظام' : 'اللائحة'} السابق${a.k === 'law' ? '' : 'ة'}</h4><ul class="dots">${a.notes.map(n => `<li>${rich(n)}</li>`).join('')}</ul>${a.cmp ? `<a class="small" href="compare.html#${a.cmp}">قارن النصين كاملين</a>` : ''}</div>`;
    return h || '<p class="muted">لا يوجد شرح لهذه المادة.</p>';
  }
  if (tab === 'rel') return `<p class="small muted">اضغط أي مادة لقراءة نصها هنا دون مغادرة الصفحة.</p>${artGraph(a)}${relationsHTML(a)}`;
  if (tab === 'use') return useHTML(a);
  if (tab === 'note') {
    return `<label for="note-${a.id}"><b>ملاحظتي على ${esc(short(a.id))}</b> <span class="small muted">(تحفظ في هذا المتصفح فقط)</span></label><textarea class="note-ed" id="note-${a.id}" data-note="${a.id}" placeholder="اكتب ملاحظتك…">${esc(S.notes[a.id] || '')}</textarea>
    <div class="row" style="margin-top:8px"><button class="btn s" data-fav="${a.id}">${S.fav[a.id] ? '★ في المفضلة' : '☆ أضف للمفضلة'}</button></div>`;
  }
  return '';
}
const USE_T = { map: 'خريطة العلاقات', cycle: 'دليل دورة الشراء', what: 'ماذا أفعل؟', case: 'حالة عملية', change: 'الجديد والمعدل', risk: 'سجل المخاطر', quiz: 'اختبار' };
function useHref(u) {
  return { map: `#/map/${u.id}`, cycle: `#/cycle/${u.id}`, what: `#/what/${u.id}`, case: `#/learn/case/${u.id}`, change: `#/learn/changes`, risk: `#/risks`, quiz: `#/test/${u.id}` }[u.t] || '#/';
}
function useHTML(a) {
  const us = a.use || [];
  if (!us.length) return '<p class="muted">لم تُذكر هذه المادة في الأدلة التطبيقية أو الاختبارات.</p>';
  const by = {}; us.forEach(u => (by[u.t] = by[u.t] || []).push(u));
  return Object.keys(USE_T).filter(t => by[t]).map(t => `<h3>${USE_T[t]}</h3><ul class="dots">${by[t].map(u => `<li><a href="${useHref(u)}">${esc(u.l)}</a></li>`).join('')}</ul>`).join('');
}
function addHist(id) { S.hist = [id, ...S.hist.filter(x => x !== id)].slice(0, 50); save(); }

/* ---------- البحث ---------- */
const DIA = /[ؐ-ًؚ-ٰٟۖ-ۭـ]/g;
function norm(s) {
  return String(s ?? '').replace(MK, '$4').replace(DIA, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
    .replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[^\p{L}\p{N}]+/gu, ' ').trim().toLowerCase();
}
const STOP = new Set('في من على الى عن ما ماذا هل او و ثم مع هذا هذه ذلك التي الذي عند اذا كيف متى لا لم ان قد كل بعد قبل اي يتم انا لدي عندي'.split(' '));
const qtoks = q => norm(q).split(' ').filter(t => t && !STOP.has(t) && (t.length > 1 || /\d/.test(t)));
function hlRe(toks) {
  const ch = c => ({ 'ا': '[اأإآٱ]', 'ي': '[يىئ]', 'ه': '[هة]', 'و': '[وؤ]' }[c] || c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const parts = toks.filter(t => t.length > 1).map(t => [...t].map(c => ch(c) + '[\\u064B-\\u065F\\u0670\\u0640]*').join(''));
  return parts.length ? new RegExp('(' + parts.join('|') + ')', 'g') : null;
}
function snippet(text, toks, len = 170) {
  const t = plain(text), re = hlRe(toks);
  let i = 0;
  if (re) { const m = re.exec(t); if (m) i = Math.max(0, m.index - 60); re.lastIndex = 0; }
  let s = (i > 0 ? '…' : '') + t.slice(i, i + len) + (t.length > i + len ? '…' : '');
  s = esc(s);
  return re ? s.replace(re, '<mark>$1</mark>') : s;
}
let IDX = null;
function buildIndex() {
  IDX = [];
  const add = (type, title, href, body, extra = {}) => IDX.push({ type, title, href, body, nt: norm(title), nb: norm(body), ...extra });
  for (const k of ORDER) for (const id of artIds(k)) {
    const a = A(id);
    add('مادة', `${short(id)} – ${a.subj}`, `#/a/${id}`, a.text.join(' '), { ref: id, k });
    if (a.ex) add('شرح مادة', `شرح ${short(id)} – ${a.subj}`, `#/a/${id}`, Object.values(a.ex).join(' '), { ref: id, tab: 'ex' });
  }
  KB.whatdo.forEach(w => add('ماذا أفعل؟', w.title, `#/what/${w.id}`, [w.desc, w.ruling, (w.proc || []).join(' '), (w.limits || []).join(' ')].join(' ')));
  KB.cycle.forEach(c => add('دورة الشراء', `المرحلة ${c.n}: ${c.name}`, `#/cycle/${c.n}`, [c.owner, c.steps.map(s => s.t).join(' '), c.docs.join(' '), c.checks.join(' '), c.risks.join(' '), c.next].join(' ')));
  KB.map.forEach(m => add('خريطة', m.topic, `#/map/${m.id}`, m.effect || ''));
  KB.groups.forEach(g => add('درس', g.title, `#/learn/g/${g.id}`, [g.terms, g.example, g.mistakes.join(' ')].join(' ')));
  KB.cases.forEach(c => add('حالة عملية', c.title, `#/learn/case/${c.id}`, c.fact + ' ' + c.analysis));
  KB.changes.forEach(c => add('الجديد والمعدل', `${c.subj} (ن${c.n})`, `#/learn/changes`, [c.chg, c.effect, c.note].join(' ')));
  KB.risks.forEach(r => add('مخاطر', r.topic + ': ' + r.duty, `#/risks`, [r.action, r.impact, r.owner].join(' ')));
  Object.values(KB.qs).forEach(q => add('سؤال', q.q, `#/test/${testOfQ(q.n) || 't1'}`, [q.ans, q.src].join(' ')));
}
let QT = null;
function testOfQ(n) { if (!QT) { QT = {}; KB.tests.forEach(t => t.qs.forEach(x => { if (!QT[x]) QT[x] = t.id; })); } return QT[n]; }
function search(q) {
  if (!IDX) buildIndex();
  const toks = qtoks(q); const res = [];
  const m = norm(q).match(/^(?:(ن|ل|نظام|لائحه|الماده|ماده)\s*)?(\d{1,3})$/);
  if (m) {
    const ks = !m[1] ? ORDER : (/^(ن|نظام)$/.test(m[1]) ? ['law'] : /^(ل|لائحه)$/.test(m[1]) ? ['reg'] : ORDER);
    ks.forEach(k => { const id = k + '-' + m[2]; if (A(id)) res.push({ e: IDX.find(e => e.ref === id && e.type === 'مادة'), s: 1000 }); });
  }
  if (!toks.length) return { res, toks };
  for (const e of IDX) {
    let s = 0, ok = true;
    for (const t of toks) {
      const inT = e.nt.includes(t), inB = e.nb.includes(t);
      if (!inT && !inB) { ok = false; break; }
      s += (inT ? 6 : 0) + (inB ? 1 + Math.min(4, e.nb.split(t).length - 2) * .3 : 0);
    }
    if (!ok) continue;
    if (toks.length > 1 && (e.nt + ' ' + e.nb).includes(toks.join(' '))) s += 6;
    if (e.type === 'مادة') s += 1.5;
    if (!res.some(r => r.e === e)) res.push({ e, s });
  }
  res.sort((a, b) => b.s - a.s);
  return { res, toks };
}

/* ---------- «ماذا أفعل؟»: مطابقة وصف الحالة ---------- */
const KW = {
  w1: ['تعديل نطاق', 'تعديل المواصفات', 'تعديل الكميات', 'تعديل الكراسه', 'تعديل وثائق', 'ملحق', 'بعد الطرح', 'بعد الاعلان', 'تغيير المواصفات', 'تعديل الشروط'],
  w2: ['عرض وحيد', 'عرض واحد', 'متقدم واحد', 'متنافس واحد', 'عرضا واحدا', 'لم يتقدم الا', 'لم يتقدم سوي'],
  w3: ['شراء مباشر', 'الشراء المباشر', 'حاله طارئه', 'طوارئ', 'عاجل', 'دون منافسه', 'بدون منافسه'],
  w4: ['لم يستوف', 'لم يرفق', 'لم يقدم', 'ضمان ابتدائي', 'الضمان الابتدائي', 'نقص الضمان', 'غير مستوف', 'عدم استيفاء', 'نقص مستند', 'نقص المستندات', 'استبعاد', 'مستند ناقص', 'سجل تجاري', 'شهاده الزكاه', 'ضمان ابتدائي ناقص'],
  w5: ['تعارض مصالح', 'تعارض', 'قرابه', 'قريب', 'مصلحه شخصيه', 'صله'],
  w6: ['تعديل العقد', 'امر تغيير', 'اوامر تغيير', 'زياده كميات', 'زياده الكميات', 'تخفيض', 'اعمال اضافيه', 'اضافه بنود', 'زياده نطاق'],
  w7: ['تمديد', 'امدد', 'يمدد', 'نمدد', 'امد العقد', 'تمديد العقد', 'مد المده', 'تمديد المده', 'مهله اضافيه', 'اطاله مده'],
  w8: ['تاخر', 'تاخير', 'متاخر', 'متعثر', 'تعثر', 'بطء التنفيذ', 'لم يلتزم بالمده'],
  w9: ['غرامه تاخير', 'غرامات التاخير', 'تطبيق الغرامه', 'غرامه', 'غرامات', 'جزاء', 'جزاءات', 'حسم'],
  w10: ['انهاء العقد', 'انهاء', 'فسخ', 'سحب العمل', 'سحب المشروع', 'الغاء العقد'],
  w11: ['تظلم', 'تظلمات', 'اعتراض', 'شكوي', 'متظلم', 'يعترض'],
  w12: ['اسعار مرتفعه', 'تجاوز التكلفه', 'تجاوزت التكلفه', 'اعلي من التكلفه', 'يتجاوز التكلفه', 'ارتفاع الاسعار', 'فوق التكلفه'],
  w13: ['البوابه', 'بوابه', 'منصه اعتماد', 'تعطل', 'عطل', 'توقف النظام'],
  w14: ['استفسار', 'استفسارات', 'سؤال من', 'اسئله', 'ايضاح', 'توضيح', 'يستفسر'],
  w15: ['خطا في', 'خطا', 'تصحيح', 'اعاده التقييم', 'اعاده الفحص', 'خطا في التقييم', 'خطا في الفحص', 'اكتشاف خطا']
};
let KWN = null;
function matchCases(q) {
  if (!KWN) { KWN = {}; for (const [k, v] of Object.entries(KW)) KWN[k] = v.map(norm); }
  const nq = ' ' + norm(q) + ' ', toks = qtoks(q);
  const out = KB.whatdo.map(w => {
    let s = 0; const hits = [];
    for (const kw of KWN[w.id] || []) {
      const re = new RegExp('(^| )(ال|و|ب|لل|بال|وال|ف|فال)?' + kw.replace(/ /g, ' (ال)?') + '(ي|ه|ها|هم|نا|ك|كم|ات|ين|ون)?( |$)');
      if (re.test(nq)) { s += kw.includes(' ') ? 6 : 4; hits.push(kw); }
    }
    const nt = norm(w.title), nd = norm(w.desc + ' ' + w.ruling);
    for (const t of toks) { if (t.length < 3) continue; if (nt.includes(t)) s += 1.5; else if (nd.includes(t)) s += .5; }
    return { w, s, hits };
  }).filter(x => x.s > 0).sort((a, b) => b.s - a.s);
  return out;
}

/* ---------- «ماذا أفعل؟»: البحث عن الجواب في النصوص والشروح ---------- */
const STOP2 = new Set('كم ابغي ابغا ابي ودي اريد نبي نبغي ايش وش شو هو هي هم يا لو مثلا عشان علشان لي لنا جدا كذا الحين حاليا وهل فهل بس فقط شي شيء يعني اللي الي'.split(' '));
const SYN = {
  امدد: ['تمديد', 'تمدد'], امد: ['تمديد'], يمدد: ['تمديد'], نمدد: ['تمديد'], 
  اطرح: ['طرح'], نطرح: ['طرح'], اطرحها: ['طرح'], احسب: ['حساب', 'احتساب', 'تحسب'], نحسب: ['حساب', 'احتساب'],
  منخفض: ['متدني', 'تدني', 'منخفض'], رخيص: ['متدني', 'تدني'], مرتفع: ['مرتفع', 'ارتفاع', 'تجاوز'], غالي: ['مرتفع', 'تجاوز'],
  ارفق: ['ارفاق', 'يرفق', 'مرفق'], يرفق: ['ارفاق', 'يرفق'], اوقف: ['ايقاف', 'وقف'], الغي: ['الغاء'], نلغي: ['الغاء'],
  اشتري: ['شراء'], نشتري: ['شراء'], مقاول: ['متعاقد', 'مقاول'], مورد: ['متعاقد', 'مورد'], شركه: ['متعاقد', 'متنافس', 'شركه'],
  تاخر: ['تاخر', 'تاخير'], تاخير: ['تاخر', 'تاخير'], متاخر: ['تاخر', 'تاخير'], اعترض: ['تظلم', 'اعتراض'], اعتراض: ['تظلم', 'اعتراض'],
  عقد: ['عقد'], ترسيه: ['ترسيه'], ارسي: ['ترسيه'], نرسي: ['ترسيه'], اقل: ['اقل', 'ادني'], اعلي: ['اعلي', 'حد'],
  تجديد: ['تجديد', 'تمديد'], زياده: ['زياده'], انقص: ['تخفيض', 'نقص'], ضمان: ['ضمان'], متقدم: ['متقدم', 'متنافس'], المتقدم: ['متقدم', 'متنافس']
};
function stem(t) {
  let s = t;
  for (const p of ['وال', 'بال', 'فال', 'كال', 'لل', 'ال']) if (s.startsWith(p) && s.length - p.length >= 3) { s = s.slice(p.length); break; }
  for (const x of ['ات', 'ون', 'ين', 'ها', 'هم', 'ه', 'ي']) if (s.endsWith(x) && s.length - x.length >= 3) { s = s.slice(0, -x.length); break; }
  return s;
}
function ansToks(q) {
  return norm(q).split(' ').filter(t => t && !STOP.has(t) && !STOP2.has(t) && (t.length > 1 || /\d/.test(t)))
    .map(t => { const st = stem(t); const alts = new Set([st, ...(SYN[t] || []), ...(SYN[st] || [])].map(x => x.length >= 3 ? stem(x) : x)); return { t, alts: [...alts] }; });
}
const hasTok = (txt, a) => a.length < 3 ? (' ' + txt + ' ').includes(' ' + a + ' ') : txt.includes(a);
function findAnswers(q) {
  if (!IDX) buildIndex();
  const toks = ansToks(q); if (!toks.length) return { hits: [], toks };
  const N = IDX.length;
  const w = toks.map(tk => { const df = IDX.filter(e => tk.alts.some(a => hasTok(e.nb, a) || hasTok(e.nt, a))).length; return df ? Math.log(1 + N / df) : 0; });
  const total = w.reduce((s, x) => s + x, 0); if (!total) return { hits: [], toks };
  const hits = [];
  for (const e of IDX) {
    let m = 0, s = 0;
    toks.forEach((tk, i) => {
      const inT = tk.alts.some(a => hasTok(e.nt, a)), inB = tk.alts.some(a => hasTok(e.nb, a));
      if (inT || inB) { m += w[i]; s += w[i] * (inT ? 3 : 1); }
    });
    const cov = m / total;
    if (cov < (toks.length === 1 ? 1 : .6)) continue;
    const bonus = { 'سؤال': 1.2, 'مادة': .8, 'شرح مادة': .6, 'ماذا أفعل؟': 1 }[e.type] || 0;
    hits.push({ e, sc: cov * 10 + s + bonus });
  }
  hits.sort((a, b) => b.sc - a.sc);
  const out = [], per = {}, cap = { 'مادة': 3, 'سؤال': 2, 'شرح مادة': 2, 'ماذا أفعل؟': 0 };
  const seen = new Set();
  for (const h of hits) {
    const t = h.e.type, key = h.e.ref ? h.e.ref : t + h.e.title;
    if ((per[t] || 0) >= (cap[t] ?? 1) || seen.has(key)) continue;
    per[t] = (per[t] || 0) + 1; seen.add(key); out.push(h);
    if (out.length >= 6) break;
  }
  return { hits: out, toks };
}
function bestPara(a, alts) {
  let best = a.text[0], bs = -1;
  for (const p of a.text) { const n = norm(p); const s = alts.filter(x => hasTok(n, x)).length; if (s > bs) { bs = s; best = p; } }
  return best;
}
function answerCard(h, toks) {
  const e = h.e, alts = toks.flatMap(t => t.alts).filter(x => x.length > 2);
  if (e.type === 'سؤال') {
    const q = Object.values(KB.qs).find(x => x.q === e.title);
    return `<div class="card">${L_EXP}<h3 style="margin:6px 0">${esc(q.q)}</h3><p><b>الجواب:</b> ${rich(String(q.ans).replace(/^[أ-ي]\)\s*/, ''))}</p>${q.src ? `<p class="small"><b>المصدر:</b> ${rich(q.src)}</p>` : ''}</div>`;
  }
  if (e.type === 'مادة') {
    const a = A(e.ref), bp = bestPara(a, alts), bi = a.text.indexOf(bp); let p = plain(bp); for (let j = bi + 1; j < a.text.length && /[:：]\s*$/.test(p) && p.length < 420; j++) p += ' ' + plain(a.text[j]);
    return `<div class="card">${L_OFF}<h3 class="ans-t" style="margin:6px 0">${refA(e.ref, '', full(e.ref) + ' – ' + a.subj)}</h3><p>${snippet(p, alts, 420)}</p><p class="small muted">اضغط اسم المادة لقراءة نصها كاملاً وارتباطاتها.</p></div>`;
  }
  const lbl = e.type === 'شرح مادة' || e.type === 'درس' || e.type === 'حالة عملية' ? L_EXP : L_GD;
  return `<a class="tile" style="margin:8px 0" href="${e.href}"><p class="small muted" style="margin:0">${esc(e.type)}</p><h3>${esc(e.title)}</h3><p>${snippet(e.body, alts, 260)}</p></a>`.replace('<p class="small muted"', lbl + '<p class="small muted"');
}

const artSet = list => new Set((list || []).map(r => r.id || r));
function overlap(a, b) { let n = 0; for (const x of a) if (b.has(x)) n++; return n; }
function caseArts(w) { return artSet([...(w.law || []), ...(w.reg || [])]); }
function stageArts(c) { return artSet([...(c.law || []), ...(c.reg || [])]); }
function topicArts(m) { return artSet([...(m.law || []), ...(m.reg || []), ...(m.other || [])]); }
function relatedBy(src, list, fn, min = 1) { return list.map(x => ({ x, n: overlap(src, fn(x)) })).filter(o => o.n >= min).sort((a, b) => b.n - a.n).map(o => o.x); }

/* ---------- التقدم ---------- */
const LESSONS = () => ['l1', ...KB.groups.map(g => g.id), 'changes'];
function progress() {
  const ls = LESSONS(), done = ls.filter(l => S.done[l]).length;
  const casesDone = KB.cases.filter(c => S.done[c.id]).length;
  const qs = Object.values(S.quiz); const avg = qs.length ? Math.round(qs.reduce((s, q) => s + q.s / Math.max(q.t, 1), 0) / qs.length * 100) : null;
  const units = done + casesDone / 5;
  const level = units < 4 ? 'مبتدئ' : (units < 12 || avg === null || avg < 70) ? 'متوسط' : 'متقدم';
  return { ls, done, total: ls.length, casesDone, avg, tests: qs.length, level, wrong: Object.keys(S.wrong).length };
}
function pbar(n, t) { const p = t ? Math.round(n / t * 100) : 0; return `<div class="bar" role="progressbar" aria-valuenow="${p}" aria-valuemin="0" aria-valuemax="100"><i style="width:${p}%"></i></div>`; }
function markBtn(id) { return `<button class="btn ${S.done[id] ? '' : 'p'}" data-done="${id}">${S.done[id] ? '✓ أنهيت هذا الدرس (اضغط للتراجع)' : 'أنهيت هذا الدرس'}</button>`; }
function setLast() { S.last = location.hash; save(); }

/* ---------- قائمة تحقق ---------- */
function checklist(prefix, items, sugFn) {
  const n = items.filter((_, i) => S.checks[prefix + i]).length;
  return `<div data-cl="${prefix}" data-total="${items.length}"><div class="row small muted" style="justify-content:space-between"><span class="clc">${n} من ${items.length} مكتمل</span><button class="btn s" data-reset="${prefix}" data-n="${items.length}">مسح العلامات</button></div>${pbar(n, items.length)}
  <ul class="clean">${items.map((t, i) => { const ok = !!S.checks[prefix + i]; return `<li class="ck${ok ? ' ok' : ''}"><input type="checkbox" id="${prefix}${i}" data-ck="${prefix + i}"${ok ? ' checked' : ''}><label class="ct" for="${prefix}${i}"><b>${i + 1}.</b> ${rich(t)}${sugFn ? sugFn(i) : ''}</label></li>`; }).join('')}</ul></div>`;
}
const sugHTML = sug => sug && sug.length ? `<div class="sug">${L_AUTO}${sug.map(id => refA(id, '', esc(short(id)))).join(' ')}</div>` : '';

/* ---------- الصفحات ---------- */
function crumbs(list) { return `<nav class="crumbs" aria-label="المسار"><a href="#/">الرئيسية</a>${list.map(([l, h]) => ' › ' + (h ? `<a href="${h}">${esc(l)}</a>` : esc(l))).join('')}</nav>`; }
function daysTo(d) { const t = new Date(d + 'T00:00:00+03:00') - new Date(); return Math.ceil(t / 864e5); }

function pHome() {
  const d = daysTo(KB.meta.effective);
  const nrel = Object.values(KB.arts).reduce((s, a) => s + (a.rel || []).length, 0);
  const tryQ = ['تمديد العقد', 'عرض وحيد', 'الضمان النهائي', 'الشراء المباشر'];
  let h = `<section class="home-top"><div>
  <div class="eff">${d > 0 ? `<b>بقي ${d} يوماً</b><span>على العمل بالنظام الجديد في 2 يناير 2027م</span>` : '<b>النظام الجديد ساري</b><span>منذ 2 يناير 2027م</span>'}</div>
  <h1>اسأل عن حالتك، وخذ الحكم من نصّه</h1>
  <p class="sub">نظام المنافسات والمشتريات الحكومية (م/76) ولائحته التنفيذية، مترابطان مادةً بمادة، مع خطوات تطبيقية لكل مرحلة شراء.</p>
  <div class="ask"><form id="homeSearch" role="search"><input id="homeQ" type="search" placeholder="اكتب موضوعاً أو رقم مادة، مثل: ل40" aria-label="بحث في النظام واللائحة"><button>ابحث</button></form>
  <div class="try"><span>جرّب:</span>${tryQ.map(t => `<a href="#/search?q=${encodeURIComponent(t)}">${t}</a>`).join('')}</div></div>
  </div>
  <ul class="facts" aria-label="محتوى المنصة"><li><b>101</b><span>مادة في النظام</span></li><li><b>180</b><span>مادة في اللائحة التنفيذية</span></li><li><b>${nrel.toLocaleString('en')}</b><span>إحالة تفتح نص المادة المرتبطة</span></li><li><b>${KB.cycle.length}</b><span>مرحلة في دورة الشراء</span></li></ul>
  </section>`;
  if (S.last && S.last !== '#/') h += `<div class="continue"><span>تابع من حيث توقفت.</span><a class="btn p s" href="${esc(S.last)}">متابعة</a></div>`;
  h += `<div class="rail-h"><h2>دورة الشراء من الاحتياج إلى إقفال العقد</h2><a href="#/cycle">الدليل كاملاً</a></div>
  <nav class="rail" aria-label="مراحل دورة الشراء">${KB.cycle.map(c => { const p = stageProgress(c); return `<a href="#/cycle/${c.n}" class="${p.t && p.n === p.t ? 'ok' : ''}"><i>${c.n}</i>${esc(c.name)}<small>${esc(c.owner || '')}</small></a>`; }).join('')}</nav>`;
  h += `<section class="home-sec"><h2>أقسام المنصة</h2><div class="idx">
  ${tile('#/what', '؟', 'ماذا أفعل؟', 'صف حالتك أو اختر مشكلة شائعة، وخذ الإجراء خطوة بخطوة مع مواده.')}
  ${tile('#/browse', '§', 'تصفح المواد', 'النظام واللائحة كاملين بالأبواب والفصول، مع الشرح والإحالات.')}
  ${tile('#/learn', '✎', 'تعلّم واختبر نفسك', `دروس من الأساسيات إلى المتقدم و147 سؤالاً. مستواك الآن: ${progress().level}.`)}
  ${tile('#/map', '⌘', 'خريطة العلاقات', 'كل موضوع ومواد النظام واللائحة المرتبطة به ونوع العلاقة.')}
  ${tile('#/risks', '⚠', 'المخاطر وقوائم التحقق', '23 خطراً شائعاً وخمس قوائم تحقق قبل الطرح وأثناءه وبعده.')}
  ${tile('compare.html', '⇄', 'المقارنة مع النظام السابق', 'النص السابق والجديد لكل مادة، والتغييرات ملوّنة.')}
  ${tile('#/me', '★', 'سجلّي', 'مفضلتك وملاحظاتك وما تصفحته ونتائج اختباراتك.')}
  ${tile('#/sources', '✓', 'المصادر والتحقق', 'من أين أُخذت النصوص، وكيف تتحقق منها بنفسك.')}
  </div></section>`;
  h += `<section class="home-sec"><h2>أسئلة يتكرر طرحها</h2><ul class="cases">${KB.whatdo.map(w => `<li><a href="#/what/${w.id}">${esc(w.title.replace(/[؟?]$/, ''))}</a></li>`).join('')}</ul></section>`;
  h += `<section class="home-sec"><h2>الموضوعات</h2><div class="chips" style="margin-top:8px">${KB.map.map(m => `<a class="chip" href="#/map/${m.id}">${esc(m.topic)}</a>`).join('')}</div></section>`;
  h += `<div class="box gd" style="margin-top:32px"><h4>كيف تقرأ المحتوى</h4><p>${L_OFF} النص كما صدر. ${L_EXP} تبسيط للفهم. ${L_GD} خطوات عملية مبنية على المواد. ${L_AUTO} اقتراح آلي يحتاج تحققاً. المرجع عند أي اختلاف هو النص الرسمي. <a href="#/sources">المصادر وطريقة التحقق</a></p></div>`;
  return { title: 'الرئيسية', html: h };
}
const tile = (href, ic, t, p) => `<a href="${href}"><span class="ic" aria-hidden="true">${ic}</span><b>${t}</b><span>${p}</span></a>`;

function pArt(id) {
  const a = A(id); if (!a) return notFound();
  if (FRESH && window.gtplTrack) gtplTrack({ t: 'art', r: id });
  const ids = artIds(a.k), i = ids.indexOf(id);
  let h = crumbs([['المواد', '#/browse?k=' + a.k], [short(id)]]);
  h += `<h1>${esc(a.title)} من ${DOC[a.k]}: ${esc(a.subj)}</h1><p class="lead">${esc(a.bab)}${a.fasl && a.fasl !== a.bab ? ' – ' + esc(a.fasl) : ''}</p>`;
  h += `<div class="two"><div><div class="card">${artSection(a, 'text', '', '', false)}</div>
  <h2>الشرح والتطبيق</h2><div class="card">${artSection(a, 'ex')}</div>
  <h2>الارتباطات</h2><div class="card">${artSection(a, 'rel')}</div></div>
  <div><h2 style="margin-top:0">يظهر في</h2><div class="card">${useHTML(a)}</div>
  <h2>ملاحظاتي</h2><div class="card">${artSection(a, 'note')}</div></div></div>`;
  h += `<div class="pager">${i > 0 ? `<a class="btn" href="#/a/${ids[i - 1]}">→ ${esc(short(ids[i - 1]))}</a>` : '<span></span>'}${i < ids.length - 1 ? `<a class="btn" href="#/a/${ids[i + 1]}">${esc(short(ids[i + 1]))} ←</a>` : ''}</div>`;
  addHist(id);
  return { title: short(id) + ' – ' + a.subj, html: h };
}

function pBrowse(q) {
  const k = q.get('k') === 'reg' ? 'reg' : 'law', f = q.get('q') || '', st = q.get('st') || '';
  let h = crumbs([['المواد']]) + `<h1>تصفح المواد</h1><p class="lead">اضغط أي مادة لقراءة نصها وشرحها وارتباطاتها في اللوحة الجانبية.</p>`;
  h += `<div class="row" style="margin-bottom:10px"><a class="chip${k === 'law' ? ' on' : ''}" href="#/browse?k=law">النظام (101)</a><a class="chip${k === 'reg' ? ' on' : ''}" href="#/browse?k=reg">اللائحة (180)</a>
  <input id="bf" type="search" class="note-ed" style="min-height:0;flex:1;min-width:180px" placeholder="صفِّ بالرقم أو الموضوع أو كلمة في النص" value="${esc(f)}" data-k="${k}">
  <select id="bst" class="btn" aria-label="حالة المادة"><option value="">كل المواد</option>${Object.keys(ST).map(s => `<option${s === st ? ' selected' : ''}>${s}</option>`).join('')}</select></div><div id="blist">${browseList(k, f, st)}</div>`;
  return { title: 'تصفح المواد', html: h };
}
function browseList(k, f, st) {
  const toks = qtoks(f), nf = norm(f);
  const ids = artIds(k).filter(id => { const a = A(id); if (st && a.st !== st) return false; if (!f) return true; if (/^\d+$/.test(nf)) return String(a.n) === nf; const s = norm(a.subj + ' ' + a.text.join(' ') + ' ' + a.bab + ' ' + a.fasl); return toks.every(t => s.includes(t)); });
  if (!ids.length) return '<p class="muted">لا توجد مواد مطابقة.</p>';
  const groups = []; let cur = null;
  for (const id of ids) { const a = A(id); const key = a.bab; if (!cur || cur.key !== key) groups.push(cur = { key, items: [] }); cur.items.push(a); }
  return groups.map(g => `<details class="grp" open><summary>${esc(g.key)} <span class="muted small">(${g.items.length})</span></summary><div class="alist">${g.items.map(a => `<div class="it" data-open="${a.id}" tabindex="0" role="button"><span class="num">${short(a.id)}</span><span class="t">${esc(a.subj)}<small>${esc(a.fasl || '')}</small></span>${stBadge(a)}${S.fav[a.id] ? '<span aria-label="في المفضلة">★</span>' : ''}</div>`).join('')}</div></details>`).join('');
}

/* التعلم */
function pLearn() {
  const pr = progress();
  let h = crumbs([['تعلّم']]) + `<h1>تعلّم واختبر نفسك</h1><p class="lead">مسار من الفهم العام إلى التطبيق، مبني على دليل المنهج (06) والشرح مادة بمادة (07). تقدمك يحفظ في هذا المتصفح.</p>`;
  h += `<div class="card"><div class="row" style="justify-content:space-between"><div><b>مستواك: ${pr.level}</b><div class="small muted">${pr.done} من ${pr.total} دروس · ${pr.casesDone} من ${KB.cases.length} حالات · ${pr.tests} اختبار${pr.avg !== null ? ` · متوسط النتائج ${pr.avg}%` : ''}</div></div>${S.last ? `<a class="btn p" href="${esc(S.last)}">تابع من حيث توقفت</a>` : `<a class="btn p" href="#/learn/l1">ابدأ الدرس الأول</a>`}</div>${pbar(pr.done, pr.total)}
  ${pr.wrong ? `<p class="small" style="margin:8px 0 0">لديك ${pr.wrong} سؤالاً أخطأت فيه. <a href="#/test/review">راجعها الآن</a></p>` : ''}</div>`;
  h += `<h2>الخطة</h2><div class="card"><ul class="clean">${KB.plan.map(p => `<li style="padding:6px 0;border-bottom:1px solid var(--line)"><b>${esc(p[0])}</b> – ${esc(p[1])}<div class="small muted">الهدف: ${esc(p[2])} · المدة المقترحة: ${esc(p[3])}</div></li>`).join('')}</ul></div>`;
  h += `<h2>الوحدة 1: الفهم العام</h2><div class="grid">${lessonTile('l1', '#/learn/l1', 'صورة كلية عن النظام', 'الأهداف والمبادئ والنطاق وعلاقة النظام باللائحة ودورة المشتريات.')}</div>`;
  h += `<h2>الوحدة 2: مادة بمادة</h2><div class="grid">${KB.groups.map((g, i) => lessonTile(g.id, '#/learn/g/' + g.id, `${i + 1}. ${g.title}`, `المواد ${g.from}–${g.to} من النظام${chapterScore(g)}`)).join('')}</div>`;
  h += `<h2>الوحدة 3: الجديد والمعدل</h2><div class="grid">${lessonTile('changes', '#/learn/changes', 'ما الذي تغيّر', `${KB.changes.length} تغييراً جوهرياً في النظام و${KB.regnews.length} مستجداً في اللائحة.`)}</div>`;
  h += `<h2>الوحدة 4: التطبيقات</h2><div class="grid">${KB.cases.map(c => lessonTile(c.id, '#/learn/case/' + c.id, c.title, esc(plain(c.fact)).slice(0, 110))).join('')}</div>`;
  h += `<h2>الوحدة 5: الاختبارات</h2><div class="grid">${KB.tests.filter(t => t.kind === 'topic').map(t => testTile(t)).join('')}</div><p><a href="#/learn/tests">كل الاختبارات (${KB.tests.length})</a></p>`;
  return { title: 'تعلّم', html: h };
}
function lessonTile(id, href, t, p) { return `<a class="tile" href="${href}"><h3>${S.done[id] ? '✓ ' : ''}${esc(t)}</h3><p>${p}</p></a>`; }
function testTile(t) { const r = S.quiz[t.id]; return `<a class="tile" href="#/test/${t.id}"><h3>${esc(t.title)}</h3><p>${t.qs.length} أسئلة${r ? ` · آخر نتيجة ${r.s} من ${r.t}` : ''}</p></a>`; }
function groupTests(g) { return KB.tests.filter(t => t.kind === 'chapter' && t.arts.some(n => n >= g.from && n <= g.to)); }
function chapterScore(g) { const ts = groupTests(g).filter(t => S.quiz[t.id]); return ts.length ? ` · اختبرت ${ts.length} من ${groupTests(g).length}` : ''; }

function pL1() {
  setLast();
  let h = crumbs([['تعلّم', '#/learn'], ['الفهم العام']]) + `<h1>الدرس الأول: صورة كلية عن النظام</h1><p class="lead">الهدف: أن تعرف ما يحكمه النظام، وكيف تفصّله اللائحة، وأين يقع كل باب في دورة المشتريات.</p>`;
  h += KB.l1.map(s => `<div class="card"><h3 style="margin-top:0">${esc(s.h)}</h3><p>${rich(s.b)}</p></div>`).join('');
  h += `<h2>أبواب النظام وموضوعاتها</h2><div class="card"><ul class="clean">${KB.babmap.map(b => `<li style="padding:6px 0;border-bottom:1px solid var(--line)"><b>${esc(b[0])}</b> <span class="muted">(المواد ${esc(b[1])})</span><div class="small">${esc(b[2])}</div></li>`).join('')}</ul></div>`;
  h += `<div class="box gd"><h4>ملخص</h4><p>النظام يضع الأحكام العامة، واللائحة تفصّل الإجراءات والمدد والنماذج. ابدأ من دورة الشراء لترى ترتيب المراحل، ثم ادرس المواد مجموعة مجموعة.</p></div>`;
  h += `<div class="row" style="margin-top:14px">${markBtn('l1')}<a class="btn" href="#/learn/g/g1">الدرس التالي ←</a></div>`;
  return { title: 'الفهم العام', html: h };
}
function pLessonG(gid) {
  const gi = KB.groups.findIndex(g => g.id === gid); if (gi < 0) return notFound();
  const g = KB.groups[gi]; setLast();
  const lawIds = g.arts.map(n => 'law-' + n);
  let h = crumbs([['تعلّم', '#/learn'], ['الدرس ' + (gi + 1)]]) + `<h1>الدرس ${gi + 1}: ${esc(g.title)}</h1><p class="lead">المواد ${g.from}–${g.to} من النظام، مع موادها المفصلة في اللائحة.</p>`;
  h += `<div class="card"><h3 style="margin-top:0">أهداف الدرس</h3><ul class="dots"><li>أن تعرف ما تقرره المواد ${g.from}–${g.to} من النظام بلغة بسيطة.</li><li>أن تصل إلى المواد المفصلة لها في اللائحة.</li><li>أن تطبقها على مثال، وتتجنب الأخطاء الشائعة.</li></ul>${g.terms ? `<p><b>مصطلحات الدرس:</b> ${rich(g.terms)}</p>` : ''}</div>`;
  h += `<h2>الشرح مادة بمادة</h2>`;
  h += lawIds.map(id => {
    const a = A(id), e = a.ex || {};
    const regs = (a.rel || []).filter(r => r.to.startsWith('reg-') && /m|x/.test(r.src)).map(r => ({ id: r.to, p: '' }));
    return `<div class="card"><h3 style="margin-top:0">${refA(id, '', esc(short(id)))} – ${esc(a.subj)} ${stBadge(a)}</h3>
    ${e.simple ? `<p>${L_EXP}${rich(e.simple)}</p>` : ''}${e.apply ? `<p>${L_GD}${rich(e.apply)}</p>` : ''}${e.example ? `<p><b>مثال:</b> ${rich(e.example)}</p>` : ''}${e.mistake ? `<p><b>خطأ شائع:</b> ${rich(e.mistake)}</p>` : ''}
    <details><summary class="small">النص النظامي</summary>${textHTML(a, '')}</details>
    ${regs.length ? `<p class="small">المواد المفصلة في اللائحة: ${refChips(regs)}</p>` : ''}</div>`;
  }).join('');
  if (g.example) h += `<h2>مثال تطبيقي</h2><div class="box gd">${L_GD}<p>${rich(g.example)}</p></div>`;
  if (g.mistakes && g.mistakes.length) h += `<h2>أخطاء شائعة</h2><div class="box warn"><ul class="dots">${g.mistakes.map(m => `<li>${rich(m)}</li>`).join('')}</ul></div>`;
  const ls = new Set(lawIds), cs = KB.cases.filter(c => c.refs.some(r => ls.has(r.id)));
  if (cs.length) h += `<h2>حالات وسيناريوهات</h2><div class="chips">${cs.map(c => `<a class="chip" href="#/learn/case/${c.id}">${esc(c.title)}</a>`).join('')}</div>`;
  const ws = KB.whatdo.filter(w => overlap(caseArts(w), ls));
  if (ws.length) h += `<h3>في «ماذا أفعل؟»</h3><div class="chips">${ws.map(w => `<a class="chip" href="#/what/${w.id}">${esc(w.title)}</a>`).join('')}</div>`;
  h += `<h2>ملخص</h2><div class="card"><ul class="dots">${lawIds.map(id => `<li>${refA(id, '', esc(short(id)))}: ${esc(A(id).subj)}</li>`).join('')}</ul></div>`;
  const ts = groupTests(g);
  if (ts.length) h += `<h2>اختبر نفسك</h2><div class="grid">${ts.map(testTile).join('')}</div>`;
  const prev = gi > 0 ? '#/learn/g/' + KB.groups[gi - 1].id : '#/learn/l1', next = gi < KB.groups.length - 1 ? '#/learn/g/' + KB.groups[gi + 1].id : '#/learn/changes';
  h += `<div class="row" style="margin-top:16px">${markBtn(g.id)}</div><div class="pager"><a class="btn" href="${prev}">→ الدرس السابق</a><a class="btn" href="${next}">الدرس التالي ←</a></div>`;
  return { title: g.title, html: h };
}
function pChanges() {
  setLast();
  let h = crumbs([['تعلّم', '#/learn'], ['الجديد والمعدل']]) + `<h1>الجديد والمعدل</h1><p class="lead">أهم التغييرات عن النظام السابق ولائحته، ولكل تغيير أثره العملي والمادة المفصلة له. <a href="compare.html">قارن النصوص كاملة</a></p>`;
  h += `<h2>في النظام</h2>` + KB.changes.map(c => `<div class="card" id="ch-${c.n}"><h3 style="margin-top:0">${refA('law-' + c.n, '', 'ن' + c.n)} – ${esc(c.subj)} ${c.new ? '<span class="lbl st-new">مستحدثة</span>' : ''}</h3><p>${rich(c.chg)}</p>${c.effect ? `<p><b>الأثر:</b> ${rich(c.effect)}</p>` : ''}${c.note ? `<p class="small">${L_GD}${rich(c.note)}</p>` : ''}${c.regs && c.regs.length ? `<p class="small">في اللائحة: ${refChips(c.regs)}</p>` : ''}</div>`).join('');
  h += `<h2>مستجدات اللائحة</h2>` + KB.regnews.map(r => `<div class="card"><h3 style="margin-top:0">${esc(r.topic)} ${refChips(r.refs)}</h3><p><b>الآن:</b> ${rich(r.new)}</p><p class="small muted">${rich(r.old)}</p></div>`).join('');
  h += `<div class="row" style="margin-top:14px">${markBtn('changes')}<a class="btn" href="#/learn/cases">إلى الحالات العملية ←</a></div>`;
  return { title: 'الجديد والمعدل', html: h };
}
function pCases() {
  let h = crumbs([['تعلّم', '#/learn'], ['حالات عملية']]) + `<h1>حالات عملية</h1><p class="lead">فكّر في الحالة أولاً، ثم اعرض التحليل والمواد.</p><div class="grid">${KB.cases.map(c => lessonTile(c.id, '#/learn/case/' + c.id, c.title, esc(plain(c.fact)))).join('')}</div>`;
  return { title: 'حالات عملية', html: h };
}
function pCase(cid) {
  const i = KB.cases.findIndex(c => c.id === cid); if (i < 0) return notFound();
  const c = KB.cases[i]; setLast();
  let h = crumbs([['تعلّم', '#/learn'], ['حالات عملية', '#/learn/cases'], [c.title]]) + `<h1>حالة ${i + 1}: ${esc(c.title)}</h1>`;
  h += `<div class="card"><h3 style="margin-top:0">الوقائع</h3><p>${rich(c.fact)}</p><label class="small muted" for="myans">ما الذي ستفعله؟ (اختياري، لا يحفظ)</label><textarea id="myans" class="note-ed"></textarea>
  <button class="btn p" data-reveal="an-${c.id}" style="margin-top:8px">اعرض التحليل</button></div>
  <div id="an-${c.id}" hidden><div class="box gd">${L_GD}<h4 style="display:inline">التحليل</h4><p>${rich(c.analysis)}</p></div><p class="small">المواد: ${refChips(c.refs)}</p></div>`;
  h += `<div class="row" style="margin-top:14px">${markBtn(c.id)}</div><div class="pager">${i > 0 ? `<a class="btn" href="#/learn/case/${KB.cases[i - 1].id}">→ السابقة</a>` : '<span></span>'}${i < KB.cases.length - 1 ? `<a class="btn" href="#/learn/case/${KB.cases[i + 1].id}">التالية ←</a>` : `<a class="btn" href="#/learn/tests">إلى الاختبارات ←</a>`}</div>`;
  return { title: c.title, html: h };
}
function pTests() {
  let h = crumbs([['تعلّم', '#/learn'], ['الاختبارات']]) + `<h1>الاختبارات</h1><p class="lead">${Object.keys(KB.qs).length} سؤالاً من دليل المنهج، مع الإجابة ومصدرها النظامي.</p>`;
  h += `<h2>اختبارات الموضوعات</h2><div class="grid">${KB.tests.filter(t => t.kind === 'topic').map(testTile).join('')}</div>`;
  h += `<h2>اختبارات الفصول</h2>` + KB.groups.map(g => { const ts = groupTests(g); return ts.length ? `<h3>${esc(g.title)}</h3><div class="grid">${ts.map(testTile).join('')}</div>` : ''; }).join('');
  const orphan = KB.tests.filter(t => t.kind === 'chapter' && !KB.groups.some(g => groupTests(g).includes(t)));
  if (orphan.length) h += `<h3>أخرى</h3><div class="grid">${orphan.map(testTile).join('')}</div>`;
  if (Object.keys(S.wrong).length) h += `<p><a class="btn p" href="#/test/review">راجع الأسئلة التي أخطأت فيها (${Object.keys(S.wrong).length})</a></p>`;
  return { title: 'الاختبارات', html: h };
}
let QZ = null;
function pTest(tid) {
  let t;
  if (tid === 'review') { const qs = Object.keys(S.wrong).map(Number).filter(n => KB.qs[n]); t = { id: 'review', title: 'مراجعة ما أخطأت فيه', qs }; if (!qs.length) return { title: 'مراجعة', html: crumbs([['تعلّم', '#/learn'], ['مراجعة']]) + '<h1>لا توجد أسئلة للمراجعة</h1><p>أحسنت. لم تخطئ في أي سؤال محفوظ.</p><a class="btn" href="#/learn/tests">الاختبارات</a>' }; }
  else t = KB.tests.find(x => x.id === tid);
  if (!t) return notFound();
  if (tid !== 'review') setLast();
  QZ = { t, ans: {} };
  const last = S.quiz[t.id];
  let h = crumbs([['تعلّم', '#/learn'], ['الاختبارات', '#/learn/tests'], [t.title]]) + `<h1>اختبار: ${esc(t.title)}</h1><p class="lead">${t.qs.length} أسئلة. أسئلة الاختيار تصحَّح فوراً، والأسئلة المفتوحة تعرض إجابتها النموذجية لتقيّم نفسك.${last ? ` آخر نتيجة: ${last.s} من ${last.t}.` : ''}</p>`;
  h += t.qs.map((n, i) => qHTML(KB.qs[n], i)).join('');
  h += `<div class="card" id="qres"><button class="btn p" data-finish="1">إنهاء وحفظ النتيجة</button> <span class="small muted" id="qprog">أجبت عن 0 من ${t.qs.length}</span></div>`;
  return { title: 'اختبار: ' + t.title, html: h };
}
function qHTML(q, i) {
  if (!q) return '';
  const auto = q.ai !== undefined && q.opts && q.opts.length;
  let h = `<div class="card q" id="q${q.n}" data-qn="${q.n}"><div class="small muted">السؤال ${i + 1} · ${esc(q.type)}</div><b>${rich(q.q)}</b>`;
  if (auto) h += `<div class="opts">${q.opts.map((o, j) => `<button class="opt" data-qa="${q.n}" data-j="${j}">${'أبجدهوز'[j] || ''}) ${rich(o)}</button>`).join('')}</div>`;
  else h += `<textarea class="note-ed" placeholder="اكتب إجابتك (اختياري)"></textarea><button class="btn s" data-qshow="${q.n}" style="margin-top:6px">اعرض الإجابة النموذجية</button>`;
  h += `<div class="fb" hidden></div></div>`;
  return h;
}
function qFeedback(q, ok) {
  return `<p class="${ok ? 'done' : ''}" style="${ok ? '' : 'color:var(--bad);font-weight:600'}">${ok === null ? '' : ok ? '✓ إجابة صحيحة' : '✗ إجابة غير صحيحة'}</p><p><b>الإجابة:</b> ${rich(q.ans)}</p>${q.src ? `<p class="small"><b>المصدر:</b> ${rich(q.src)}</p>` : ''}`;
}
function qRecord(n, ok) {
  QZ.ans[n] = ok;
  $('#qprog').textContent = `أجبت عن ${Object.keys(QZ.ans).length} من ${QZ.t.qs.length}`;
}
function finishQuiz() {
  const { t, ans } = QZ, ks = Object.keys(ans);
  if (!ks.length) { toast('أجب عن سؤال واحد على الأقل.'); return; }
  const s = ks.filter(k => ans[k]).length;
  ks.forEach(k => { if (ans[k]) delete S.wrong[k]; else S.wrong[k] = t.id; });
  if (t.id !== 'review') S.quiz[t.id] = { s, t: ks.length, d: new Date().toISOString().slice(0, 10) };
  save(); window.gtplTrack && gtplTrack({ t: 'test', p: 'test:' + t.id });
  const pct = Math.round(s / ks.length * 100);
  $('#qres').innerHTML = `<h3 style="margin-top:0">نتيجتك: ${s} من ${ks.length} (${pct}%)</h3><p>${pct >= 80 ? 'ممتاز، أنت متمكن من هذا الموضوع.' : pct >= 50 ? 'جيد، راجع الأسئلة التي أخطأت فيها.' : 'يحسن أن تعيد الدرس ثم تختبر نفسك مرة أخرى.'}</p><div class="row">${Object.keys(S.wrong).length ? '<a class="btn p" href="#/test/review">راجع ما أخطأت فيه</a>' : ''}<a class="btn" href="#/learn">العودة إلى التعلم</a><button class="btn" data-retry="1">أعد الاختبار</button></div>`;
}

/* دورة الشراء */
function stageProgress(c) { const t = c.steps.length + c.checks.length; const n = c.steps.filter((_, i) => S.checks[`cy${c.n}s${i}`]).length + c.checks.filter((_, i) => S.checks[`cy${c.n}c${i}`]).length; return { n, t }; }
function pCycle() {
  let h = crumbs([['دورة الشراء']]) + `<h1>دليل دورة الشراء</h1><p class="lead">18 مرحلة من تحديد الاحتياج إلى إقفال العقد. لكل مرحلة: المسؤول، والإجراءات بالترتيب، والمواد، والمستندات، والمخاطر، وقائمة تحقق تحفظ تقدمك.</p>`;
  h += `<div class="flow">${KB.cycle.map(c => { const p = stageProgress(c); return `<a class="mtopic" href="#/cycle/${c.n}"><b>${c.n}. ${esc(c.name)}</b><small>${esc(c.owner || '')}</small><small>${p.n ? `${p.n} من ${p.t} مكتمل` : ''}</small></a>`; }).join('')}</div>`;
  h += `<p style="margin-top:16px"><a class="btn" href="#/risks">سجل المخاطر وقوائم التحقق ←</a></p>`;
  return { title: 'دليل دورة الشراء', html: h };
}
function pStage(n) {
  n = +n; const c = KB.cycle.find(x => x.n === n); if (!c) return notFound();
  let h = crumbs([['دورة الشراء', '#/cycle'], [c.name]]);
  h += `<div class="stepper" role="navigation" aria-label="المراحل">${KB.cycle.map(x => `<a href="#/cycle/${x.n}" class="${x.n === n ? 'on' : stageProgress(x).n === stageProgress(x).t && stageProgress(x).t ? 'ok' : ''}">${x.n}. ${esc(x.name)}</a>`).join('')}</div>`;
  h += `<h1>المرحلة ${n}: ${esc(c.name)}</h1><p class="lead">${L_GD}المسؤول: ${esc(c.owner || '—')}</p>`;
  h += `<div class="two"><div>`;
  h += `<h2>الإجراءات بالترتيب</h2><div class="card">${checklist(`cy${n}s`, c.steps.map(s => s.t), i => sugHTML(c.steps[i].sug))}</div>`;
  h += `<h2>قائمة التحقق</h2><div class="card">${checklist(`cy${n}c`, c.checks)}</div>`;
  h += `</div><div><h2 style="margin-top:0">المواد النظامية</h2><div class="card"><p><b>النظام:</b> ${refChips(c.law) || '—'}</p><p><b>اللائحة:</b> ${refChips(c.reg) || '—'}</p></div>`;
  h += `<h2>المستندات</h2><div class="card"><ul class="dots">${c.docs.map(d => `<li>${rich(d)}</li>`).join('')}</ul></div>`;
  h += `<h2>المخاطر</h2><div class="box warn"><ul class="dots">${c.risks.map(d => `<li>${rich(d)}</li>`).join('')}</ul></div>`;
  const sa = stageArts(c);
  const ws = relatedBy(sa, KB.whatdo, caseArts).slice(0, 5);
  if (ws.length) h += `<h2>مواقف قد تواجهها</h2><div class="card"><ul class="dots">${ws.map(w => `<li><a href="#/what/${w.id}">${esc(w.title)}</a></li>`).join('')}</ul></div>`;
  const rs = KB.risks.filter(r => overlap(artSet(r.refs), sa));
  if (rs.length) h += `<h2>من سجل المخاطر</h2><div class="card small">${rs.map(r => `<p><b>${esc(r.topic)}:</b> ${esc(r.duty)} – ${esc(r.action)} <span class="muted">(${esc(r.level)})</span></p>`).join('')}</div>`;
  h += `</div></div>`;
  h += `<div class="box gd"><h4>المرحلة التالية</h4><p>${rich(c.next)}</p></div>`;
  h += `<div class="pager">${n > 1 ? `<a class="btn" href="#/cycle/${n - 1}">→ ${esc(KB.cycle[n - 2].name)}</a>` : '<span></span>'}${n < KB.cycle.length ? `<a class="btn p" href="#/cycle/${n + 1}">${esc(KB.cycle[n].name)} ←</a>` : ''}</div>`;
  return { title: c.name, html: h };
}
function pRisks(q) {
  const lv = q.get('lv') || '';
  const levels = [...new Set(KB.risks.map(r => r.level))];
  let h = crumbs([['المخاطر وقوائم التحقق']]) + `<h1>المخاطر وقوائم التحقق</h1><p class="lead">${L_GD}من سجل المخاطر (11). العلامات في القوائم تحفظ في هذا المتصفح.</p>`;
  h += `<h2>قوائم التحقق</h2>` + KB.checklists.map(k => `<details class="grp"><summary>${esc(k.title)} <span class="small muted">(${k.items.length} بنود)</span></summary><div>${checklist(`k${k.id}i`, k.items)}</div></details>`).join('');
  h += `<h2>سجل المخاطر</h2><div class="chips" style="margin-bottom:8px"><a class="chip${!lv ? ' on' : ''}" href="#/risks">الكل</a>${levels.map(l => `<a class="chip${l === lv ? ' on' : ''}" href="#/risks?lv=${encodeURIComponent(l)}">${esc(l)}</a>`).join('')}</div>`;
  h += KB.risks.filter(r => !lv || r.level === lv).map(r => `<div class="card"><h3 style="margin-top:0">${esc(r.topic)} <span class="lbl ${/عال/.test(r.level) ? 'l-dr' : 'l-gd'}">${esc(r.level)}</span></h3><dl class="kv"><dt>الالتزام</dt><dd>${rich(r.duty)}</dd><dt>الإجراء الوقائي</dt><dd>${rich(r.action)}</dd><dt>المسؤول</dt><dd>${esc(r.owner)}</dd><dt>الأثر عند المخالفة</dt><dd>${rich(r.impact)}</dd><dt>المواد</dt><dd>${refChips(r.refs)}</dd></dl></div>`).join('');
  return { title: 'المخاطر وقوائم التحقق', html: h };
}

/* ماذا أفعل؟ */
function pWhat(q) {
  const d = q.get('d') || '', st = q.get('st') || '', tp = q.get('tp') || '';
  let h = crumbs([['ماذا أفعل؟']]) + `<h1>ماذا أفعل؟</h1><p class="lead">صف حالتك بكلماتك، أو اختر المرحلة أو الموضوع. ستحصل على الإجراء مسنداً إلى المواد، ولن تعرض عليك المنصة حكماً لحالة لا يغطيها الدليل.</p>`;
  h += `<form class="card" id="whatForm"><label for="wd"><b>صف الحالة</b></label><textarea id="wd" class="note-ed" placeholder="مثال: المقاول تأخر في التنفيذ ويطلب تمديد مدة العقد">${esc(d)}</textarea><div class="row" style="margin-top:8px"><button class="btn p">ابحث عن الإجراء</button></div></form>`;
  if (d) {
    const m = matchCases(d), strong = m.filter(x => x.s >= 3), A2 = findAnswers(d);
    if (FRESH && window.gtplTrack) gtplTrack({ t: 'what', q: d.slice(0, 500), m: strong.length ? strong[0].w.id : '', n: A2.hits.length });
    h += `<h2>النتيجة</h2>`;
    if (strong.length) {
      const w = strong[0].w;
      h += `<div class="card" style="border-inline-start:4px solid var(--green)">${w.src === 'draft' ? L_DR : L_GD}<h3 style="margin:6px 0">${esc(w.title)}</h3><p><b>الحكم باختصار:</b> ${rich(w.ruling)}</p>${(w.law || []).length || (w.reg || []).length ? `<p class="small"><b>المواد:</b> ${refChips([...(w.law || []), ...(w.reg || [])])}</p>` : ''}<div class="row"><a class="btn p" href="#/what/${w.id}">الإجراء خطوة بخطوة</a></div></div>`;
      if (strong.length > 1) h += `<p class="small muted">حالات قريبة: ${strong.slice(1, 4).map(x => `<a href="#/what/${x.w.id}">${esc(x.w.title)}</a>`).join(' · ')}</p>`;
    }
    if (A2.hits.length) {
      h += `<h3>${strong.length ? 'ومن النصوص والشروح' : 'ما وجدته في النظام واللائحة والشروح'}</h3>`;
      if (!strong.length) h += `<p class="small muted">لا توجد في الدليل حالة إجرائية تطابق سؤالك، فهذه أقرب النصوص والإجابات له. اقرأ النص الرسمي قبل الاعتماد عليه.</p>`;
      h += A2.hits.map(x => answerCard(x, A2.toks)).join('');
      h += `<p class="small"><a href="#/search?q=${encodeURIComponent(d)}">كل نتائج البحث عن سؤالك</a></p>`;
    }
    if (!strong.length && !A2.hits.length) {
      const near = m.filter(x => x.s >= 1.5).slice(0, 3);
      h += `<div class="box warn"><h4>لم أجد جواباً لهذا الوصف</h4><p>لم أجد حالة أو نصاً يطابق كلماتك، ولن أعطيك حكماً من عندي. جرّب كلمات أخرى مثل اسم الإجراء (تمديد، غرامة، شراء مباشر، ضمان)${near.length ? '، أو انظر هذه الحالات القريبة' : ''}، أو <a href="#/search?q=${encodeURIComponent(d)}">ابحث في نصوص النظام واللائحة</a>.</p></div>`;
      h += near.map(x => `<a class="tile" style="margin:8px 0" href="#/what/${x.w.id}"><h3>${esc(x.w.title)}</h3><p>${esc(plain(x.w.desc))}</p></a>`).join('');
    }
  }
  h += `<h2>أو اختر</h2><div class="row"><select id="wst" class="btn" aria-label="المرحلة"><option value="">المرحلة…</option>${KB.cycle.map(c => `<option value="${c.n}"${String(c.n) === st ? ' selected' : ''}>${c.n}. ${esc(c.name)}</option>`).join('')}</select>
  <select id="wtp" class="btn" aria-label="الموضوع"><option value="">الموضوع…</option>${KB.map.map(m => `<option value="${m.id}"${m.id === tp ? ' selected' : ''}>${esc(m.topic)}</option>`).join('')}</select></div>`;
  let list = KB.whatdo, note = 'كل الحالات';
  if (st) { const c = KB.cycle.find(x => String(x.n) === st); if (c) { list = relatedBy(stageArts(c), KB.whatdo, caseArts); note = 'الحالات المرتبطة بمرحلة «' + c.name + '» (بحسب المواد المشتركة)'; } }
  else if (tp) { const m = KB.map.find(x => x.id === tp); if (m) { list = relatedBy(topicArts(m), KB.whatdo, caseArts); note = 'الحالات المرتبطة بموضوع «' + m.topic + '» (بحسب المواد المشتركة)'; } }
  h += `<p class="small muted" style="margin-top:12px">${esc(note)}</p>` + (list.length ? `<div class="grid">${list.map(w => { const p = whatProg(w); return `<a class="tile" href="#/what/${w.id}"><h3>${esc(w.title)}</h3><p>${esc(plain(w.desc))}${p.n ? ` · أنجزت ${p.n} من ${p.t}` : ''}</p>${w.src === 'draft' ? `<p>${L_DR}</p>` : ''}</a>`; }).join('')}</div>` : '<p class="muted">لا توجد حالة في الدليل مرتبطة بهذا الاختيار.</p>');
  return { title: 'ماذا أفعل؟', html: h };
}
function whatProg(w) { return { n: w.steps.filter((_, i) => S.checks[`w${w.id}s${i}`]).length, t: w.steps.length }; }
function pWhatCase(id) {
  const w = KB.whatdo.find(x => x.id === id); if (!w) return notFound();
  const L = w.src === 'draft' ? L_DR : L_GD;
  let h = crumbs([['ماذا أفعل؟', '#/what'], [w.title]]) + `<h1>${esc(w.title)}</h1><p class="lead">${L}${rich(w.desc)}</p>`;
  if (w.src === 'draft') h += `<div class="box dr"><p>هذه الحالة ليست في دليل «ماذا أفعل؟» الأصلي، وأعدتها المنصة من نصوص النظام واللائحة مباشرة. كل حكم فيها مسند إلى مادة، لكنها تحتاج مراجعة بشرية قبل الاعتماد.</p></div>`;
  h += `<div class="two"><div>`;
  h += `<h2>فهم الحالة والحكم</h2><div class="box ${w.src === 'draft' ? 'dr' : 'gd'}"><p>${rich(w.ruling)}</p></div>`;
  h += `<h2>الإجراء خطوة بخطوة</h2><div class="card">${checklist(`w${w.id}s`, w.steps.map(s => s.t), i => sugHTML(w.steps[i].sug))}<p class="small muted" style="margin:8px 0 0">المواد المقترحة لكل خطوة مختارة آلياً من مواد هذه الحالة؛ المواد المعتمدة للحالة في القائمة المجاورة.</p></div>`;
  if (w.proc && w.proc.length) h += `<h3>الإجراء كما ورد في الدليل</h3><div class="card"><ul class="dots">${w.proc.map(p => `<li>${rich(p)}</li>`).join('')}</ul></div>`;
  if (w.limits && w.limits.length) h += `<h2>الضوابط والاستثناءات</h2><div class="box warn"><ul class="dots">${w.limits.map(p => `<li>${rich(p)}</li>`).join('')}</ul></div>`;
  if (w.see) { const s = KB.whatdo.find(x => x.id === w.see); if (s) h += `<p>انظر أيضاً: <a href="#/what/${s.id}">${esc(s.title)}</a></p>`; }
  h += `</div><div><h2 style="margin-top:0">المواد النظامية</h2><div class="card"><p><b>النظام:</b> ${refChips(w.law) || '—'}</p><p><b>اللائحة:</b> ${refChips(w.reg) || '—'}</p><p class="small muted">اضغط أي مادة لقراءة نصها والفقرة المقصودة مميزة.</p></div>`;
  if (w.auth) h += `<h2>الصلاحية والاعتمادات</h2><div class="card"><p>${rich(w.auth)}</p></div>`;
  if (w.risks && w.risks.length) h += `<h2>المخاطر</h2><div class="box warn"><ul class="dots">${w.risks.map(p => `<li>${rich(p)}</li>`).join('')}</ul></div>`;
  const ca = caseArts(w), stages = relatedBy(ca, KB.cycle, stageArts).slice(0, 2);
  if (stages.length) h += `<h2>المستندات المعتادة</h2><div class="card small">${stages.map(c => `<p><b>من مرحلة <a href="#/cycle/${c.n}">${esc(c.name)}</a>:</b> ${c.docs.map(esc).join('، ')}</p>`).join('')}</div>`;
  const others = relatedBy(ca, KB.whatdo.filter(x => x.id !== w.id), caseArts).slice(0, 4);
  if (others.length) h += `<h2>حالات مرتبطة</h2><div class="card"><ul class="dots">${others.map(x => `<li><a href="#/what/${x.id}">${esc(x.title)}</a></li>`).join('')}</ul></div>`;
  h += `</div></div><div class="box"><p class="small">${esc(KB.meta.disclaimer)}</p></div>`;
  return { title: w.title, html: h };
}

/* الخريطة */
const PHASES = [['التخطيط والإعداد', ['m1', 'm2', 'm3', 'm4', 'm5']], ['الطرح والعروض', ['m6', 'm7', 'm8']], ['الترسية والتعاقد', ['m9', 'm16', 'm10', 'm11']], ['التنفيذ والإقفال', ['m12', 'm13', 'm14', 'm15']], ['طبقة الحوكمة', ['m17', 'm18']]];
function pMap() {
  let h = crumbs([['الخريطة']]) + `<h1>خريطة العلاقات</h1><p class="lead">${esc(KB.mapvis)}</p>`;
  h += PHASES.map(([t, ids], i) => `<div class="phase"><h3><i>${i < 4 ? i + 1 : '◆'}</i>${esc(t)}</h3><div class="flow">${ids.map(id => { const m = KB.map.find(x => x.id === id); return m ? `<a class="mtopic" href="#/map/${m.id}"><b>${esc(m.topic)}</b><small>${(m.law || []).length} من النظام · ${(m.reg || []).length} من اللائحة</small><small>${esc(m.effect || '')}</small></a>` : ''; }).join('')}</div></div>`).join('');
  h += `<h2>استكشف علاقات مادة</h2><form class="row" id="mapArt"><input id="mapArtQ" class="note-ed" style="min-height:0;max-width:220px" placeholder="مثال: ن23 أو ل40" aria-label="رقم المادة"><button class="btn p">اعرض</button></form>`;
  h += `<h2>كيف تقرأ الخريطة</h2><div class="card"><ul class="dots">${KB.mapnotes.map(n => `<li>${rich(n)}</li>`).join('')}</ul><div class="legend">${Object.entries(RT_HELP).map(([k, v]) => `<span><span class="rt ${RT[k]}" style="border-radius:6px;padding:0 6px">${esc(k)}</span> ${esc(v)}</span>`).join('<br>')}</div></div>`;
  return { title: 'خريطة العلاقات', html: h };
}
function pMapTopic(id) {
  const m = KB.map.find(x => x.id === id); if (!m) return notFound();
  const ph = PHASES.find(p => p[1].includes(id));
  let h = crumbs([['الخريطة', '#/map'], [m.topic]]) + `<h1>${esc(m.topic)}</h1><p class="lead">${ph ? 'المرحلة: ' + esc(ph[0]) + ' · ' : ''}${esc(m.effect || '')}</p>`;
  const nodes = [
    ...(m.law || []).map(r => ({ label: short(r.id), cls: 'rt-x', title: short(r.id) + ' – ' + A(r.id).subj + ' (مادة أساسية في النظام)', ref: r.id })),
    ...(m.reg || []).map(r => ({ label: short(r.id), cls: 'rt-c', title: short(r.id) + ' – ' + A(r.id).subj + ' (مادة مفصلة في اللائحة)', ref: r.id })),
    ...(m.other || []).map(r => ({ label: short(r.id), cls: 'rt-i', title: short(r.id) + ' – ' + A(r.id).subj + ' (مادة من موضوع آخر تؤثر في الحكم)', ref: r.id })),
    ...(m.links || []).filter(l => l.to && l.to !== m.id).map(l => { const t = KB.map.find(x => x.id === l.to); return t ? { label: l.label.slice(0, 9), sq: 1, cls: 'rt-p', title: 'موضوع مرتبط: ' + t.topic, href: '#/map/' + t.id } : null; }).filter(Boolean)
  ];
  h += `<div class="two"><div class="card"><div class="legend"><span><span class="rt rt-x">●</span> النظام</span><span><span class="rt rt-c">●</span> اللائحة</span><span><span class="rt rt-i">●</span> غير مباشر</span><span><span class="rt rt-p">■</span> موضوع مرتبط</span></div>${graphSVG(m.topic, nodes)}</div><div>`;
  h += `<div class="card"><p><b>المواد الأساسية في النظام:</b> ${refChips(m.law) || '—'}</p><p><b>المواد المفصلة في اللائحة:</b> ${refChips(m.reg) || '—'}</p><p><b>مواد ذات علاقة غير مباشرة:</b> ${refChips(m.other) || '—'}</p></div>`;
  if (m.links && m.links.length) h += `<h2>يتصل بـ</h2><div class="card"><ul class="dots">${m.links.map(l => { const t = l.to && l.to !== m.id && KB.map.find(x => x.id === l.to); return t ? `<li>${esc(l.label)} <span class="small muted">(في موضوع <a href="#/map/${t.id}">${esc(t.topic)}</a>)</span></li>` : `<li>${esc(l.label)}</li>`; }).join('')}</ul><p class="small muted" style="margin:4px 0 0">الصلات كما وردت في دليل الخريطة (08)، والإحالة إلى موضوع الخريطة الأقرب للتنقل.</p></div>`;
  h += `</div></div>`;
  const ta = topicArts(m);
  const cs = relatedBy(ta, KB.cycle, stageArts).slice(0, 4), ws = relatedBy(ta, KB.whatdo, caseArts).slice(0, 5);
  if (cs.length) h += `<h2>في دورة الشراء</h2><div class="chips">${cs.map(c => `<a class="chip" href="#/cycle/${c.n}">${c.n}. ${esc(c.name)}</a>`).join('')}</div>`;
  if (ws.length) h += `<h2>ماذا أفعل؟</h2><div class="chips">${ws.map(w => `<a class="chip" href="#/what/${w.id}">${esc(w.title)}</a>`).join('')}</div>`;
  const ids = [...(m.law || []), ...(m.reg || [])].map(r => r.id);
  h += `<h2>العلاقات بين مواد الموضوع</h2>` + ids.map(aid => { const a = A(aid); const rs = relSorted(a).filter(r => ta.has(r.to)); return rs.length ? `<div class="card"><b>${refA(aid, '', esc(short(aid)))} – ${esc(a.subj)}</b>${rs.map(r => `<div class="small">${'<span class="rt ' + (RT[r.t] || 'rt-i') + '" style="border-radius:6px;padding:0 6px">' + esc(r.t) + '</span>'} ${refA(r.to, '', esc(short(r.to)))}${r.why ? ' – ' + esc(r.why) : ''}${srcInfo(r.src).review ? ' <span class="rev">⚠ يحتاج مراجعة</span>' : ''}</div>`).join('')}</div>` : ''; }).join('');
  return { title: m.topic, html: h };
}
function pMapArt(id) {
  const a = A(id); if (!a) return notFound();
  let h = crumbs([['الخريطة', '#/map'], [short(id)]]) + `<h1>علاقات ${esc(short(id))}: ${esc(a.subj)}</h1><p class="lead">${esc(full(id))}. اضغط أي دائرة لقراءة نص المادة.</p>`;
  h += `<div class="row" style="margin-bottom:10px">${refA(id, '', 'اقرأ نص المادة')}<a class="btn s" href="#/a/${id}">صفحة المادة</a></div>`;
  h += `<div class="card">${artGraph(a) || '<p class="muted">لا توجد ارتباطات.</p>'}</div><h2>تفاصيل العلاقات</h2><div class="card">${relationsHTML(a)}</div>`;
  return { title: 'علاقات ' + short(id), html: h };
}

/* البحث */
const TYPES = ['مادة', 'شرح مادة', 'ماذا أفعل؟', 'دورة الشراء', 'خريطة', 'درس', 'حالة عملية', 'الجديد والمعدل', 'مخاطر', 'سؤال'];
function pSearch(q) {
  const qs = q.get('q') || '', ty = q.get('t') || '';
  let h = crumbs([['البحث']]) + `<h1>البحث</h1><form class="row" id="sForm" role="search"><input id="sQ" type="search" class="note-ed" style="min-height:0;flex:1" value="${esc(qs)}" placeholder="كلمة أو عبارة أو رقم مادة (ن23، ل40)" aria-label="بحث"><button class="btn p">ابحث</button></form>`;
  if (!qs.trim()) return { title: 'البحث', html: h + '<p class="muted">اكتب ما تبحث عنه. البحث يتجاهل التشكيل والهمزات.</p>' };
  const { res, toks } = search(qs);
  if (FRESH && !ty && window.gtplTrack) gtplTrack({ t: 'search', q: qs.slice(0, 500), n: res.length });
  const cnt = {}; res.forEach(r => cnt[r.e.type] = (cnt[r.e.type] || 0) + 1);
  const shown = res.filter(r => !ty || r.e.type === ty);
  h += `<div class="chips" style="margin:10px 0"><a class="chip${!ty ? ' on' : ''}" href="#/search?q=${encodeURIComponent(qs)}">الكل (${res.length})</a>${TYPES.filter(t => cnt[t]).map(t => `<a class="chip${t === ty ? ' on' : ''}" href="#/search?q=${encodeURIComponent(qs)}&t=${encodeURIComponent(t)}">${t} (${cnt[t]})</a>`).join('')}</div>`;
  if (!res.length) {
    h += `<div class="box warn"><p>لا توجد نتائج لـ«${esc(qs)}». جرّب كلمة أخرى أو أقل، أو <a href="#/what?d=${encodeURIComponent(qs)}">صف الحالة في «ماذا أفعل؟»</a>.</p></div>`;
    return { title: 'البحث', html: h };
  }
  const wm = matchCases(qs);
  if (!ty && wm.length && wm[0].s >= 4) h += `<div class="box gd"><p>هل تقصد: <a href="#/what/${wm[0].w.id}">${esc(wm[0].w.title)}</a></p></div>`;
  h += shown.slice(0, 80).map(({ e }) => {
    const src = e.ref ? `<span class="small muted"> · ${e.type === 'مادة' ? (A(e.ref).k === 'law' ? esc(KB.meta.law.instrument) : esc(KB.meta.reg.instrument)) : 'شرح تعليمي'}</span>` : '';
    const open = e.ref ? ` data-open="${e.ref}"${e.tab ? ` data-tab="${e.tab}"` : ''}` : '';
    return `<div class="res"><span class="lbl ${e.type === 'مادة' ? 'l-off' : e.type === 'شرح مادة' ? 'l-exp' : 'l-gd'}">${e.type}</span><a class="h" href="${e.href}"${open}>${esc(e.title)}</a>${src}<p>${snippet(e.body, toks)}</p></div>`;
  }).join('');
  if (shown.length > 80) h += `<p class="muted small">تُعرض أول 80 نتيجة من ${shown.length}. أضف كلمة لتضييق البحث.</p>`;
  return { title: 'بحث: ' + qs, html: h };
}

/* سجلي */
function pMe() {
  const pr = progress();
  let h = crumbs([['سجلّي']]) + `<h1>سجلّي</h1><p class="lead">تقدمك وإجاباتك ومفضلتك وملاحظاتك خاصة بك، ومحفوظة في هذا الجهاز فقط ولا تصل إلى أي خادم${storeOK ? '' : ' (الحفظ غير متاح الآن في هذا المتصفح)'}. يمكنك تصديرها ونقلها إلى جهاز آخر.</p>`;
  h += profCard();
  h += `<div class="card"><b>مستواك: ${pr.level}</b><div class="small muted">${pr.done} من ${pr.total} دروس · ${pr.casesDone} حالات · ${pr.tests} اختبارات${pr.avg !== null ? ` · متوسط ${pr.avg}%` : ''}</div>${pbar(pr.done, pr.total)}<p class="small muted" style="margin:6px 0 0">المستوى: مبتدئ حتى 4 دروس، ومتقدم بعد 12 درساً مع متوسط اختبارات 70% فأكثر.</p></div>`;
  const qd = Object.entries(S.quiz);
  h += `<h2>نتائج الاختبارات</h2>` + (qd.length ? `<div class="card"><ul class="clean">${qd.map(([id, r]) => { const t = KB.tests.find(x => x.id === id); return t ? `<li style="padding:5px 0;border-bottom:1px solid var(--line)"><a href="#/test/${id}">${esc(t.title)}</a> – ${r.s} من ${r.t} <span class="small muted">(${esc(r.d)})</span></li>` : ''; }).join('')}</ul></div>` : '<p class="muted">لم تختبر نفسك بعد.</p>');
  if (pr.wrong) {
    const by = {}; Object.entries(S.wrong).forEach(([n, t]) => { by[t] = (by[t] || 0) + 1; });
    h += `<h2>موضوعات تحتاج مراجعة</h2><div class="card"><ul class="dots">${Object.entries(by).map(([t, n]) => { const tt = KB.tests.find(x => x.id === t); return `<li>${esc(tt ? tt.title : t)}: ${n}</li>`; }).join('')}</ul><a class="btn p" href="#/test/review">راجعها الآن</a></div>`;
  }
  const fav = Object.keys(S.fav).filter(A);
  h += `<h2>المفضلة</h2>` + (fav.length ? `<div class="card alist">${fav.map(id => `<div class="it" data-open="${id}" tabindex="0" role="button"><span class="num">${short(id)}</span><span class="t">${esc(A(id).subj)}</span><button class="btn s" data-fav="${id}">إزالة</button></div>`).join('')}</div>` : '<p class="muted">أضف مادة للمفضلة من لوحة نصها.</p>');
  const notes = Object.entries(S.notes).filter(([id, t]) => A(id) && t.trim());
  h += `<h2>ملاحظاتي</h2>` + (notes.length ? `<div class="card alist">${notes.map(([id, t]) => `<div class="it" data-open="${id}" data-tab="note" tabindex="0" role="button"><span class="num">${short(id)}</span><span class="t">${esc(t.slice(0, 140))}</span></div>`).join('')}</div>` : '<p class="muted">لا توجد ملاحظات.</p>');
  const prog = [...KB.whatdo.map(w => ({ l: w.title, h: '#/what/' + w.id, ...whatProg(w) })), ...KB.cycle.map(c => ({ l: 'المرحلة ' + c.n + ': ' + c.name, h: '#/cycle/' + c.n, ...stageProgress(c) }))].filter(x => x.n);
  if (prog.length) h += `<h2>قوائم تحقق بدأتها</h2><div class="card"><ul class="dots">${prog.map(x => `<li><a href="${x.h}">${esc(x.l)}</a> – ${x.n} من ${x.t}</li>`).join('')}</ul></div>`;
  const hist = S.hist.filter(A).slice(0, 20);
  h += `<h2>آخر ما تصفحته</h2>` + (hist.length ? `<div class="chips">${hist.map(id => `<button class="chip" data-open="${id}">${esc(short(id))} – ${esc(A(id).subj)}</button>`).join('')}</div>` : '<p class="muted">لا يوجد.</p>');
  h += `<h2>نقل البيانات</h2><div class="row"><button class="btn" data-export="1">تصدير سجلي</button><label class="btn">استيراد سجل<input type="file" accept="application/json,.json" id="imp" hidden></label><button class="btn" data-wipe="1" style="color:var(--bad)">مسح سجل هذا الحساب</button></div>`;
  return { title: 'سجلّي', html: h };
}

/* المصادر */
function pSources() {
  const arts = Object.values(KB.arts), rels = arts.flatMap(a => a.rel || []);
  const s = JSON.stringify(KB); const nMk = (s.match(/⟦/g) || []).length;
  const nx = rels.filter(r => /x/.test(r.src)).length, nm = rels.filter(r => /m/.test(r.src)).length, ng = rels.filter(r => r.src === 'g').length;
  let h = crumbs([['المصادر والتحقق']]) + `<h1>المصادر والتحقق</h1><p class="lead">من أين جاء كل محتوى في المنصة، وكيف تحققنا منه.</p>`;
  h += `<h2>الإصدار المعتمد</h2><div class="card"><dl class="kv"><dt>النظام</dt><dd>${esc(KB.meta.law.name)} – ${esc(KB.meta.law.instrument)} (${KB.meta.law.count} مادة)</dd><dt>اللائحة</dt><dd>${esc(KB.meta.reg.name)} – ${esc(KB.meta.reg.instrument)} (${KB.meta.reg.count} مادة)</dd><dt>العمل بهما</dt><dd>من 2 يناير 2027م</dd><dt>تاريخ بناء المنصة</dt><dd>${esc(KB.meta.built)}</dd></dl>
  <p class="small">المنصة تعرض الإصدار الجديد وحده. النصوص السابقة موجودة فقط في <a href="compare.html">صفحة المقارنة</a> ولا تختلط بالنصوص الجديدة.</p>
  <div class="row"><a class="btn" target="_blank" rel="noopener" href="${KB.meta.reg.pdf}">ملف اللائحة الرسمي (PDF)</a><a class="btn" href="docs/law-regulation-mapping.xlsx">ملف ربط اللائحة بالنظام (Excel)</a><a class="btn" href="compare.html">المقارنة مع السابق</a></div></div>`;
  h += `<h2>أنواع المحتوى</h2><div class="card"><ul class="clean"><li>${L_OFF} نص المادة كما صدر، دون تعديل.</li><li>${L_EXP} من دليل الشرح مادة بمادة (07). للفهم، وليس بديلاً عن النص.</li><li>${L_GD} من أدلة المنهج (06) والخريطة (08) ودورة الشراء (09) و«ماذا أفعل؟» (10) والمخاطر (11). خطوات عملية مسندة إلى مواد.</li><li>${L_DR} حالتان أعدتهما المنصة من النصوص مباشرة (استفسارات المتنافسين، وخطأ في فحص العروض أو تقييمها).</li><li>${L_AUTO} مواد مقترحة لكل خطوة بمطابقة الكلمات، مأخوذة من مواد الحالة نفسها فقط.</li></ul></div>`;
  h += `<h2>ما تحققنا منه</h2><div class="card"><ul class="dots">
  <li>نصوص المواد الـ281 مطابقة لملف الربط الرسمي، ومواد اللائحة الـ180 مطابقة لملف PDF المنشور (كل مادة مربوطة بصفحتها).</li>
  <li>${nMk.toLocaleString('en')} إحالة في النصوص والأدلة تفتح المادة الصحيحة، ولا توجد إحالة إلى مادة غير موجودة.</li>
  <li>الإحالات الصريحة من اللائحة إلى النظام مطابقة لعمود «إحالات صريحة» في ملف الربط.</li>
  <li>من ${rels.length.toLocaleString('en')} ارتباطاً: ${nx} مؤكدة بإحالة صريحة في النص، و${nm} من ملف الربط الرسمي، و${ng} من دليل العلاقات وحده وهي معلّمة «تحتاج مراجعة بشرية».</li>
  <li>مفاتيح إجابات أسئلة الاختيار راجعناها مقابل خياراتها، وصححنا أرقام مواد خاطئة في عناوين درس الجديد والمعدل وفق النص.</li>
  <li>صححنا خمس كلمات مجزأة في نصوص صفحة المقارنة (ن27، ن48، ن81، ن86، ن96) وحذفنا عنوان باب التصق بآخر ل178.</li></ul></div>`;
  h += `<h2>حدود المنصة</h2><div class="box warn"><ul class="dots"><li>لا تعطي المنصة حكماً لحالة لا يغطيها الدليل، وتحيلك إلى النص أو الإدارة القانونية.</li><li>لم تصدر بعد آلية الوزير للأحكام الانتقالية، ولا لائحة التفضيل الجديدة، ولا نماذج العقود الجديدة؛ ستضاف عند صدورها.</li><li>${esc(KB.meta.disclaimer)}</li></ul></div>`;
  h += `<h2>سجل التحديثات</h2><div class="card"><ul class="dots"><li>2026-12-13: إضافة صفحة إخلاء المسؤولية واسم المعدّ أسفل الموقع.</li><li>2026-12-13: مطابقة النصوص السابقة في صفحة المقارنة مع النسخة المحدثة من النظام الحالي ولائحته (الإصدار 05، يونيو 2026)، وحسابات خاصة لكل مستخدم على الجهاز مع رمز دخول.</li><li>2026-12-12: إطلاق المنصة التفاعلية (النصوص المترابطة، التعلم والاختبارات، دورة الشراء، «ماذا أفعل؟»، الخريطة، البحث، السجل). صفحة المقارنة السابقة باقية كما هي.</li></ul></div>`;
  return { title: 'المصادر والتحقق', html: h };
}
function pDisclaimer() {
  let h = crumbs([['إخلاء المسؤولية']]) + `<h1>إخلاء المسؤولية</h1><p class="lead">اقرأ هذه الحدود قبل الاعتماد على أي محتوى في المنصة.</p>`;
  h += `<div class="card"><ul class="dots">
  <li>هذه المنصة جهد شخصي للتعلم والإرشاد، وليست موقعاً رسمياً. لا تصدر عن وزارة المالية ولا عن هيئة كفاءة الإنفاق والمشروعات الحكومية ولا عن أي جهة حكومية، ولا تعبّر عن رأي أي جهة يعمل بها معدّها.</li>
  <li>النصوص النظامية منقولة من المصادر الرسمية المنشورة. والمرجع المعتمد عند أي اختلاف هو النص الرسمي المنشور في جريدة أم القرى، وما يصدر عن الجهات المختصة.</li>
  <li>الشرح والإرشاد التطبيقي و«ماذا أفعل؟» والدروس والاختبارات والمقارنة بين الإصدارين للفهم والتدريب فقط. وهي ليست رأياً قانونياً، ولا تغني عن الرجوع إلى النص وإلى الإدارة القانونية في جهتك.</li>
  <li>قد تصدر تعديلات أو قرارات أو أدلة أو نماذج لاحقة لم تُضمَّن بعد في المنصة، فتحقق من آخر إصدار قبل الاعتماد على أي معلومة.</li>
  <li>لا يتحمل معدّ المنصة أي مسؤولية عن قرار أو إجراء يُتخذ اعتماداً على محتواها.</li></ul></div>
  <p class="small"><a href="#/sources">المصادر والتحقق</a> · <a href="compare.html">المقارنة مع النظام السابق</a></p>`;
  return { title: 'إخلاء المسؤولية', html: h };
}
function notFound() { return { title: 'غير موجودة', html: '<h1>الصفحة غير موجودة</h1><p><a href="#/">العودة إلى الرئيسية</a></p>' }; }

/* ---------- الموجّه ---------- */
const ROUTES = [
  [/^\/?$/, pHome], [/^\/a\/((?:law|reg)-\d+)$/, pArt], [/^\/browse$/, pBrowse], [/^\/learn$/, pLearn], [/^\/learn\/l1$/, pL1], [/^\/learn\/g\/(g\d+)$/, pLessonG],
  [/^\/learn\/changes$/, pChanges], [/^\/learn\/cases$/, pCases], [/^\/learn\/case\/(c\d+)$/, pCase], [/^\/learn\/tests$/, pTests], [/^\/test\/(t\d+|review)$/, pTest],
  [/^\/cycle$/, pCycle], [/^\/cycle\/(\d+)$/, pStage], [/^\/risks$/, pRisks], [/^\/what$/, pWhat], [/^\/what\/(w\d+)$/, pWhatCase],
  [/^\/map$/, pMap], [/^\/map\/(m\d+)$/, pMapTopic], [/^\/map\/a\/((?:law|reg)-\d+)$/, pMapArt], [/^\/search$/, pSearch], [/^\/me$/, pMe], [/^\/sources$/, pSources], [/^\/disclaimer$/, pDisclaimer]
];
let FRESH = true, LASTH = null;
function route() {
  if (!KB) return;
  let h = location.hash.replace(/^#/, '');
  if (/^(law|reg)-(\d+|old-.*)$/.test(h)) { location.replace('compare.html#' + h); return; }
  const [path, qs] = h.split('?'); const q = new URLSearchParams(qs || '');
  let out = null;
  FRESH = location.hash !== LASTH; LASTH = location.hash;
  try {
    if (LOCKED || path === '/who') out = pWho(q);
    else for (const [re, fn] of ROUTES) { const m = (path || '/').match(re); if (m) { out = fn(...m.slice(1), q); break; } }
    if (!out) out = notFound();
  } catch (e) { console.error(e); out = { title: 'خطأ', html: `<div class="err">حدث خطأ أثناء عرض هذه الصفحة. <a href="#/">العودة إلى الرئيسية</a></div>` }; }
  closePanel(); $('#menu').classList.remove('on');
  if (!GUEST && !LOCKED && /^\/(learn)?$/.test(path || '/') && !curProf().pin && !nudgeOff()) out.html = `<div class="box gd small" style="margin-top:10px" id="nudge">تقدمك في الدروس والاختبارات خاص بك ومحفوظ في هذا الجهاز. إن كان الجهاز يستخدمه غيرك، <a href="#/me">ضع رمزاً لحسابك</a> أو <a href="#/who?new=1">أنشئ حساباً لكل مستخدم</a>. <button class="btn s" data-nudge="1">لا حاجة</button></div>` + out.html;
  if (GUEST && path !== '/who') out.html = `<div class="box warn small" style="margin-top:10px">تتصفح كضيف ولا يُحفظ تقدمك. <a href="#/who">اختر حسابك</a></div>` + out.html;
  MAIN().innerHTML = out.html;
  whoBadge();
  if (FRESH && !LOCKED && window.gtplTrack) gtplTrack({ t: 'page', p: (path || '/').slice(0, 120) });
  document.title = out.title + ' | منصة نظام المنافسات';
  const sec = (path || '/').split('/')[1] || 'home';
  const nav = { a: 'browse', test: 'learn', risks: 'cycle', search: '', sources: '', disclaimer: '' }[sec] ?? sec;
  $$('[data-nav]').forEach(a => a.classList.toggle('on', a.dataset.nav === nav));
  window.scrollTo(0, 0);
}

/* ---------- الأحداث ---------- */
function onClick(e) {
  const t = e.target;
  const ref = t.closest('a.ref');
  if (ref && !e.ctrlKey && !e.metaKey && !e.shiftKey) { e.preventDefault(); openPanel(ref.dataset.ref, ref.dataset.p, ref.dataset.to); return; }
  const op = t.closest('[data-open]');
  if (op && !t.closest('[data-fav]')) { e.preventDefault(); const inPanel = !!op.closest('#panel'); openPanel(op.dataset.open, '', inPanel && PNL.cur ? PNL.cur.to : '', op.dataset.tab, true); return; }
  const g = t.closest('svg.graph .n');
  if (g) { if (g.dataset.ref) openPanel(g.dataset.ref); else location.hash = g.dataset.href; return; }
  const tb = t.closest('[data-ptab]');
  if (tb) { PNL.cur.tab = tb.dataset.ptab; renderPanel(); $('#pBody').scrollTop = 0; return; }
  const fav = t.closest('[data-fav]');
  if (fav) { const id = fav.dataset.fav; if (S.fav[id]) delete S.fav[id]; else { S.fav[id] = 1; window.gtplTrack && gtplTrack({ t: 'act', p: 'fav', r: id }); } save(); toast(S.fav[id] ? 'أضيفت إلى المفضلة' : 'أزيلت من المفضلة'); if (PNL.cur) renderPanel(); if (location.hash.startsWith('#/me') || location.hash.startsWith('#/a/')) route(); return; }
  const cp = t.closest('[data-copy]');
  if (cp) { const a = A(cp.dataset.copy); const txt = `${full(a.id)} (${a.subj})\n` + a.text.map(plain).join('\n') + `\n— ${a.k === 'law' ? KB.meta.law.instrument : KB.meta.reg.instrument}`; copyText(txt); window.gtplTrack && gtplTrack({ t: 'act', p: 'copy', r: a.id }); return; }
  const dn = t.closest('[data-done]');
  if (dn) { const id = dn.dataset.done; if (S.done[id]) delete S.done[id]; else S.done[id] = new Date().toISOString().slice(0, 10); save(); dn.outerHTML = markBtn(id); if (S.done[id]) window.gtplTrack && gtplTrack({ t: 'learn', p: 'learn:' + id }); if (S.done[id]) toast('أحسنت، سجلت الدرس مكتملاً.'); return; }
  const rv = t.closest('[data-reveal]');
  if (rv) { const el = document.getElementById(rv.dataset.reveal); el.hidden = false; rv.remove(); return; }
  const rs = t.closest('[data-reset]');
  if (rs) { const p = rs.dataset.reset, n = +rs.dataset.n; for (let i = 0; i < n; i++) delete S.checks[p + i]; save(); const box = rs.closest('[data-cl]'); $$('input[data-ck]', box).forEach(c => { c.checked = false; c.closest('.ck').classList.remove('ok'); }); updCl(box); return; }
  const qa = t.closest('[data-qa]');
  if (qa) { const n = qa.dataset.qa, q = KB.qs[n], j = +qa.dataset.j, card = qa.closest('.q'); if (card.dataset.answered) return; card.dataset.answered = 1; const ok = j === q.ai; $$('.opt', card).forEach((b, k) => { b.disabled = true; if (k === q.ai) b.classList.add('ok'); else if (k === j) b.classList.add('no'); }); const fb = $('.fb', card); fb.hidden = false; fb.innerHTML = qFeedback(q, ok); qRecord(n, ok); return; }
  const qsh = t.closest('[data-qshow]');
  if (qsh) { const n = qsh.dataset.qshow, q = KB.qs[n], card = qsh.closest('.q'); qsh.remove(); const fb = $('.fb', card); fb.hidden = false; fb.innerHTML = qFeedback(q, null) + `<div class="row"><span class="small">هل أصبت؟</span><button class="btn s" data-self="${n}" data-ok="1">نعم</button><button class="btn s" data-self="${n}" data-ok="0">لا</button></div>`; return; }
  const sf = t.closest('[data-self]');
  if (sf) { const ok = sf.dataset.ok === '1'; qRecord(sf.dataset.self, ok); sf.parentElement.innerHTML = `<span class="small ${ok ? 'done' : ''}">${ok ? '✓ سجلتها صحيحة' : 'سجلتها للمراجعة'}</span>`; return; }
  if (t.closest('[data-finish]')) { finishQuiz(); return; }
  if (t.closest('[data-retry]')) { route(); return; }
  if (t.closest('[data-export]')) { const b = new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(b); window.gtplTrack && gtplTrack({ t: 'act', p: 'export' }); a.download = 'gtpl-sijilli-' + (curProf().name || 'hisabi').replace(/[^\p{L}\p{N}]+/gu, '-') + '.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); return; }
  if (t.closest('[data-wipe]')) { if (confirm('سيُمسح كل تقدمك ومفضلتك وملاحظاتك في هذا الحساب. هل تريد المتابعة؟')) { S = DEF(); save(); route(); toast('مُسح السجل.'); } return; }
  if (t.closest('[data-nudge]')) { try { localStorage.setItem('gtpl-nudge', '1'); } catch (x) { } const n = $('#nudge'); if (n) n.remove(); return; }
  const pf = t.closest('[data-prof]');
  if (pf) { whoPick(pf.dataset.prof); return; }
  const pa = t.closest('[data-pact]');
  if (pa) { profAction(pa.dataset.pact); return; }
  if (t.closest('[data-guest]')) { setUnlocked(''); GUEST = true; LOCKED = false; S = DEF(); WHO = { sel: '', err: '' }; location.hash = '#/'; route(); return; }
  if (t.closest('[data-close-menu]')) { $('#menu').classList.remove('on'); return; }
}
function updCl(box) { const p = box.dataset.cl, tot = +box.dataset.total; let n = 0; for (let i = 0; i < tot; i++) if (S.checks[p + i]) n++; $('.clc', box).textContent = `${n} من ${tot} مكتمل`; $('.bar i', box).style.width = Math.round(n / tot * 100) + '%'; if (n === tot && tot) toast('اكتملت القائمة.'); }
function copyText(txt) {
  const ok = () => toast('نُسخ النص.');
  if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(txt).then(ok, () => fallbackCopy(txt, ok)); else fallbackCopy(txt, ok);
}
function fallbackCopy(txt, ok) { const ta = document.createElement('textarea'); ta.value = txt; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); ok(); } catch (e) { toast('تعذر النسخ.'); } ta.remove(); }
function onChange(e) {
  const t = e.target;
  if (t.dataset.ck) { if (t.checked) S.checks[t.dataset.ck] = 1; else delete S.checks[t.dataset.ck]; save(); t.closest('.ck').classList.toggle('ok', t.checked); updCl(t.closest('[data-cl]')); return; }
  if (t.id === 'bst') { const k = $('#bf').dataset.k; location.hash = `#/browse?k=${k}${$('#bf').value ? '&q=' + encodeURIComponent($('#bf').value) : ''}${t.value ? '&st=' + encodeURIComponent(t.value) : ''}`; return; }
  if (t.id === 'wst') { location.hash = t.value ? '#/what?st=' + t.value : '#/what'; return; }
  if (t.id === 'wtp') { location.hash = t.value ? '#/what?tp=' + t.value : '#/what'; return; }
  if (t.id === 'imp' && t.files[0]) {
    const r = new FileReader(); r.onload = () => { try { const d = JSON.parse(r.result); if (!d || typeof d !== 'object' || !('done' in d)) throw 0; if (GUEST) { toast('اختر حسابك أولاً ثم استورد السجل.'); return; } localStorage.setItem(SKEY, JSON.stringify(d)); loadStore(); save(); route(); toast('استُورد السجل.'); } catch (x) { toast('الملف ليس سجلاً صالحاً.'); } }; r.readAsText(t.files[0]);
  }
}
let noteT;
function onInput(e) {
  const t = e.target;
  if (t.dataset.note) { clearTimeout(noteT); noteT = setTimeout(() => { const v = t.value; if (v.trim() && !S.notes[t.dataset.note]) window.gtplTrack && gtplTrack({ t: 'act', p: 'note', r: t.dataset.note }); if (v.trim()) S.notes[t.dataset.note] = v; else delete S.notes[t.dataset.note]; save(); }, 400); return; }
  if (t.id === 'bf') { clearTimeout(noteT); noteT = setTimeout(() => { $('#blist').innerHTML = browseList(t.dataset.k, t.value, $('#bst').value); history.replaceState(null, '', `#/browse?k=${t.dataset.k}${t.value ? '&q=' + encodeURIComponent(t.value) : ''}${$('#bst').value ? '&st=' + encodeURIComponent($('#bst').value) : ''}`); }, 200); }
}
function onSubmit(e) {
  const f = e.target; e.preventDefault();
  const go = q => { if (q.trim()) location.hash = '#/search?q=' + encodeURIComponent(q.trim()); };
  if (f.id === 'hsearch') go($('#hq').value);
  else if (f.id === 'msearch') go($('#mq').value);
  else if (f.id === 'homeSearch') go($('#homeQ').value);
  else if (f.id === 'sForm') go($('#sQ').value);
  else if (f.id === 'pinForm') { const id = f.dataset.id, p = PROF.list.find(x => x.id === id), v = $('#pinIn').value; if (!p) return; pinHash(v, p.salt || '').then(hh => { if (hh === p.pin) { useProfile(id, true); WHO = { sel: '', err: '' }; afterLogin(); } else { WHO.err = 'الرمز غير صحيح.'; route(); const i = $('#pinIn'); if (i) i.focus(); } }); }
  else if (f.id === 'newProf') {
    const name = $('#npName').value.trim().slice(0, 30), pin = $('#npPin').value.trim();
    if (!name) { toast('اكتب الاسم.'); return; }
    if (pin && !validPin(pin)) { toast('الرمز من 4 إلى 8 أرقام.'); return; }
    let n = 1; while (PROF.list.some(x => x.id === 'p' + n)) n++;
    const p = { id: 'p' + n, name }; PROF.list.push(p);
    const done = () => { saveProfiles(); try { localStorage.removeItem(keyOf(p.id)); } catch (x) { } useProfile(p.id, true); WHO = { sel: '', err: '' }; location.hash = '#/me'; toast('أهلاً ' + name); };
    if (pin) { p.salt = newSalt(); pinHash(pin, p.salt).then(hh => { p.pin = hh; done(); }); } else done();
  }
  else if (f.id === 'pinSet') {
    const a = $('#ps1').value.trim(), b = $('#ps2').value.trim(), p = curProf();
    if (!validPin(a)) { toast('الرمز من 4 إلى 8 أرقام.'); return; }
    if (a !== b) { toast('الرمزان غير متطابقين.'); return; }
    p.salt = newSalt(); pinHash(a, p.salt).then(hh => { p.pin = hh; saveProfiles(); setUnlocked(p.id); toast('حُفظ الرمز. سيُطلب عند فتح المنصة من جديد.'); route(); });
  }
  else if (f.id === 'whatForm') { const d = $('#wd').value.trim(); location.hash = d ? '#/what?d=' + encodeURIComponent(d) : '#/what'; }
  else if (f.id === 'mapArt') { const v = norm($('#mapArtQ').value); const m = v.match(/^(ن|ل|نظام|لائحه)?\s*(\d{1,3})$/); const k = m && /^ل|لائحه/.test(m[1] || '') ? 'reg' : 'law'; const id = m ? k + '-' + m[2] : ''; if (A(id)) location.hash = '#/map/a/' + id; else toast('اكتب رقم مادة صحيحاً، مثل ن23 أو ل40.'); }
}
function onKey(e) {
  if (e.key === 'Escape') { if ($('#panel').classList.contains('on')) closePanel(); $('#menu').classList.remove('on'); }
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-open][role=button],[data-prof][role=button],svg.graph .n')) { e.preventDefault(); e.target.click ? e.target.click() : e.target.dispatchEvent(new MouseEvent('click', { bubbles: true })); }
}

/* ---------- البدء ---------- */
function boot() {
  loadProfiles();
  useProfile(PROF.cur);
  document.addEventListener('click', onClick);
  document.addEventListener('change', onChange);
  document.addEventListener('input', onInput);
  document.addEventListener('submit', onSubmit);
  document.addEventListener('keydown', onKey);
  $('#scrim').addEventListener('click', closePanel);
  $('#pClose').addEventListener('click', closePanel);
  $('#pBack').addEventListener('click', () => { const p = PNL.stack.pop(); if (p) { PNL.cur = p; renderPanel(); } });
  $('#menuBtn').addEventListener('click', () => $('#menu').classList.add('on'));
  window.addEventListener('hashchange', route);
  window.addEventListener('error', ev => { console.error(ev.error || ev.message); });
  load();
}
function load() {
  MAIN().innerHTML = '<div class="loading">جارٍ تحميل النصوص…</div>';
  fetch('kb.json', { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then(d => { KB = d; route(); })
    .catch(err => { console.error(err); MAIN().innerHTML = `<div class="err" style="margin-top:30px"><b>تعذر تحميل نصوص المنصة.</b> تحقق من الاتصال ثم أعد المحاولة.<div style="margin-top:10px"><button class="btn" id="retry">إعادة المحاولة</button> <a class="btn" href="compare.html">صفحة المقارنة</a></div></div>`; $('#retry').onclick = load; });
}
(() => {
  const b = document.getElementById('totop'); if (!b) return;
  const f = () => b.classList.toggle('show', window.scrollY > 500);
  window.addEventListener('scroll', f, { passive: true }); window.addEventListener('hashchange', () => setTimeout(f, 50)); f();
  b.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'instant' }));
})();
boot();
