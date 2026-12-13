'use strict';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => Number(n || 0).toLocaleString('ar-SA');
let T = {}, D = null, askF = 'all', askQ = '';
const PAGES = [[/^\/$/, 'الرئيسية'], [/^\/browse/, 'تصفح المواد'], [/^\/learn\/l1/, 'الدرس الأول'], [/^\/learn\/g\/(g\d+)/, m => 'درس: ' + (T['g-' + m[1]] || m[1])], [/^\/learn\/changes/, 'الجديد والمعدل'], [/^\/learn\/case\/(c\d+)/, m => 'حالة عملية: ' + (T['case-' + m[1]] || m[1])], [/^\/learn\/cases/, 'الحالات العملية'], [/^\/learn\/tests/, 'الاختبارات'], [/^\/learn/, 'التعلم'],
  [/^\/test\/(t\d+)/, m => 'اختبار: ' + (T['test-' + m[1]] || m[1])], [/^\/test\/review/, 'مراجعة الأخطاء'], [/^\/cycle\/(\d+)/, m => 'دورة الشراء: ' + (T['cycle-' + m[1]] || m[1])], [/^\/cycle/, 'دورة الشراء'], [/^\/risks/, 'المخاطر وقوائم التحقق'],
  [/^\/what\/(w\d+)/, m => 'ماذا أفعل؟: ' + (T[m[1]] || m[1])], [/^\/what/, 'ماذا أفعل؟'], [/^\/map\/a\/((?:law|reg)-\d+)/, m => 'خريطة: ' + (T[m[1]] || m[1])], [/^\/map\/(m\d+)/, m => 'خريطة: ' + (T['map-' + m[1]] || m[1])], [/^\/map/, 'خريطة النظام'],
  [/^\/a\/((?:law|reg)-\d+)/, m => 'صفحة المادة: ' + (T[m[1]] || m[1])], [/^\/search/, 'البحث'], [/^\/me/, 'سجلّي'], [/^\/sources/, 'المصادر والتحقق'], [/^\/disclaimer/, 'إخلاء المسؤولية'], [/^compare/, 'صفحة المقارنة'], [/^\/who/, 'اختيار المستخدم']];
function pageName(p) { for (const [re, l] of PAGES) { const m = String(p).match(re); if (m) return typeof l === 'function' ? l(m) : l; } return p; }
function table(rows, head, cell, max) {
  if (!rows || !rows.length) return '<p class="muted small">لا توجد بيانات في هذه الفترة.</p>';
  const top = max || Math.max(...rows.map(r => r.n || 0), 1);
  return `<table><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${cell(r, top)}</tr>`).join('')}</tbody></table>`;
}
const barCell = (label, n, top) => `<td>${label}<div class="bar"><i style="width:${Math.round(n / top * 100)}%"></i></div></td><td class="n">${fmt(n)}</td>`;
const SEC = { home: 'الرئيسية', what: 'ماذا أفعل؟', cycle: 'دورة الشراء', risks: 'المخاطر وقوائم التحقق', map: 'خريطة النظام', learn: 'التعلم والدروس', test: 'الاختبارات', browse: 'تصفح المواد', a: 'صفحات المواد', search: 'البحث', me: 'سجلّي', sources: 'المصادر', disclaimer: 'إخلاء المسؤولية', compare: 'صفحة المقارنة', who: 'اختيار المستخدم' };
const ACT = { copy: 'نسخ نص مادة', fav: 'إضافة مادة للمفضلة', note: 'كتابة ملاحظة على مادة', export: 'تصدير السجل' };
const DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
function itemName(p) {
  const [k, id] = String(p).split(':');
  if (k === 'test') return T['test-' + id] || id;
  if (id === 'l1') return 'الدرس الأول';
  return T['g-' + id] || T['case-' + id] || T[id] || id;
}
const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
function summary(d) {
  const per = { 1: 'اليوم', 7: 'خلال آخر 7 أيام', 30: 'خلال آخر 30 يوماً', 90: 'خلال آخر 90 يوماً', 365: 'خلال آخر سنة' }[d.days] || ('خلال آخر ' + d.days + ' يوماً');
  if (!d.visitors) return `<div class="card sum"><p>${per} لم تُسجل أي زيارة بعد.</p></div>`;
  const out = [], sec = (d.sections || []).filter(x => x.s !== 'who'), art = (d.arts || [])[0], term = (d.terms || [])[0], hr = [...(d.hours || [])].sort((a, b) => b.n - a.n)[0];
  out.push(`${per} دخل المنصة <b>${fmt(d.visitors)}</b> شخصاً (جهازاً)، منهم <b>${fmt(d.newvis)}</b> لأول مرة، في <b>${fmt(d.visits)}</b> زيارة، وتصفحوا <b>${fmt(d.pageviews)}</b> صفحة (${(d.pageviews / Math.max(d.visits, 1)).toLocaleString('ar-SA', { maximumFractionDigits: 1 })} صفحة في الزيارة).`);
  if (sec.length) out.push(`أكثر الأقسام استخداماً: ${sec.slice(0, 3).map(x => `<b>${esc(SEC[x.s] || x.s)}</b> (${fmt(x.people)} شخص)`).join('، ')}.`);
  if (art) out.push(`أكثر مادة رُوجعت: <b>${esc(T[art.ref] || art.ref)}</b> (${fmt(art.n)} مرة).`);
  if (term) out.push(`أكثر ما بُحث عنه: «${esc(term.q)}» (${fmt(term.n)} مرة)${(d.noresult || []).length ? `، و${fmt(d.noresult.length)} كلمة بحث لم تجد نتائج` : ''}.`);
  if (d.questions) { const no = (d.asks || []).filter(a => !a.matched).length; out.push(`طُرح <b>${fmt(d.questions)}</b> سؤالاً في «ماذا أفعل؟»${no ? `، منها ${fmt(no)} لم تطابق حالة في الدليل وتحتاج مراجعة المستشار` : ''}.`); }
  const L = (d.learned || []).reduce((a, x) => a + x.n, 0), Ts = (d.tested || []).reduce((a, x) => a + x.n, 0);
  if (L || Ts) out.push(`في التعلم: أُنهي ${fmt(L)} درساً أو حالة، وأُكمل ${fmt(Ts)} اختباراً.`);
  if (hr) out.push(`أكثر ساعة نشاطاً: ${fmt(hr.h)}:00 بتوقيت الرياض. الدخول من الجوال ${fmt(pct((d.devices || {}).mobile || 0, d.visitors))}%.`);
  return `<div class="card sum"><h2>الصورة العامة</h2><ul>${out.map(x => `<li>${x}</li>`).join('')}</ul></div>`;
}
function bars(arr, key, lab, max) { const mx = Math.max(1, ...arr.map(x => x.n)); return `<div class="chart">${arr.map(x => `<i title="${esc(lab(x))}: ${x.n}" style="height:${Math.round(x.n / mx * 100)}%"></i>`).join('')}</div>`; }
function render() {
  const d = D; if (!d) return;
  let h = d.memory ? '<div class="warn">وضع التجربة: الخادم يعمل دون Supabase، فالأرقام في الذاكرة فقط وتضيع عند إعادة التشغيل. أضف SUPABASE_URL وSUPABASE_SERVICE_KEY في Render.</div>' : '';
  h += `<div class="kpis"><div class="kpi"><b>${fmt(d.visits)}</b><span>زيارة</span></div><div class="kpi"><b>${fmt(d.visitors)}</b><span>زائر (جهاز)</span></div><div class="kpi"><b>${fmt(d.pageviews)}</b><span>مشاهدة صفحة</span></div><div class="kpi"><b>${fmt(d.searches)}</b><span>عملية بحث</span></div><div class="kpi"><b>${fmt(d.questions)}</b><span>سؤال في «ماذا أفعل؟»</span></div><div class="kpi"><b>${fmt((d.devices || {}).mobile)} / ${fmt((d.devices || {}).desktop)}</b><span>جوال / حاسب</span></div></div>`;
  h = h.replace('<div class="kpis">', summary(d) + '<div class="kpis">');
  h = h.replace('<span>زائر (جهاز)</span>', `<span>زائر (جهاز)، منهم ${fmt(d.newvis)} جديد</span>`);
  const dl = d.daily || [], mx = Math.max(1, ...dl.map(x => x.visitors));
  h += `<div class="card"><h2>الزوار يومياً</h2>${dl.length ? `<div class="chart">${dl.map(x => `<i title="${x.d}: ${x.visitors} زائر، ${x.visits} زيارة" style="height:${Math.round(x.visitors / mx * 100)}%"></i>`).join('')}</div><p class="small muted">${esc(dl[0].d)} ← ${esc(dl[dl.length - 1].d)} · أعلى يوم: ${fmt(mx)} زائر</p>` : '<p class="muted small">لا توجد بيانات.</p>'}</div>`;
  const hrs = Array.from({ length: 24 }, (_, i) => ({ h: i, n: ((d.hours || []).find(x => x.h === i) || {}).n || 0 }));
  const wds = Array.from({ length: 7 }, (_, i) => ({ w: i, n: ((d.weekdays || []).find(x => x.w === i) || {}).n || 0 }));
  h += `<div class="grid"><div class="card"><h2>الأقسام: أين يقضي الناس وقتهم</h2>${table((d.sections || []).filter(x => x.s !== 'who'), ['القسم', 'مشاهدات'], (r, t) => barCell(`${esc(SEC[r.s] || r.s)} <span class="muted small">(${fmt(r.people)} شخص)</span>`, r.n, t))}</div>`;
  h += `<div class="card"><h2>أوقات النشاط</h2><p class="small muted">حسب الساعة (بتوقيت الرياض)</p>${bars(hrs, 'h', x => x.h + ':00')}<p class="small muted chartx"><span>0</span><span>6</span><span>12</span><span>18</span><span>23</span></p><p class="small muted">حسب اليوم (زوار)</p>${table(wds, ['اليوم', 'زوار'], (r, t) => barCell(DAYS[r.w], r.n, t))}</div></div>`;
  h += `<div class="grid"><div class="card"><h2>من أين يأتي الزوار</h2>${table(d.sources, ['المصدر', 'زيارات'], (r, t) => barCell(r.src === 'direct' ? 'مباشر (رابط محفوظ أو مكتوب أو تطبيق محادثة)' : esc(r.src), r.n, t))}</div>`;
  h += `<div class="card"><h2>التعلم والاختبارات</h2>${table(d.learned, ['الدرس أو الحالة المنجزة', 'مرات'], (r, t) => barCell(esc(itemName(r.p)), r.n, t))}${table(d.tested, ['الاختبار المكتمل', 'مرات'], (r, t) => barCell(`${esc(itemName(r.p))} <span class="muted small">(${fmt(r.people)} شخص)</span>`, r.n, t))}<p class="small muted">تُحصى الإنجازات دون أسماء ودون إجابات أو درجات؛ تبقى إجابات كل مستخدم على جهازه.</p></div></div>`;
  if ((d.acts || []).length) h += `<div class="card"><h2>ما يفعله المستخدمون بالمواد</h2>${table(d.acts, ['الإجراء', 'مرات'], (r, t) => barCell(esc(ACT[r.p] || r.p), r.n, t))}</div>`;
  h += `<div class="grid"><div class="card"><h2>أكثر الصفحات اطلاعاً</h2>${table(d.pages, ['الصفحة', 'مشاهدات'], (r, t) => barCell(esc(pageName(r.path)), r.n, t))}</div>`;
  h += `<div class="card"><h2>أكثر المواد مراجعة</h2>${table(d.arts, ['المادة', 'فتحات'], (r, t) => barCell(`${esc(T[r.ref] || r.ref)} <span class="muted small">(${fmt(r.people)} شخص)</span>`, r.n, t))}</div></div>`;
  h += `<div class="grid"><div class="card"><h2>أكثر كلمات البحث</h2>${table(d.terms, ['الكلمة', 'مرات'], (r, t) => barCell(esc(r.q) + (r.min_hits === 0 ? ' <span class="tag">بلا نتائج</span>' : ''), r.n, t))}</div>`;
  h += `<div class="card"><h2>بحث لم يجد نتائج</h2><p class="small muted">كلمات يبحث عنها الناس ولا تجدها المنصة؛ مرشحة لإضافة شرح أو مرادف.</p>${table(d.noresult, ['الكلمة', 'مرات'], (r, t) => barCell(esc(r.q), r.n, t))}</div></div>`;
  const asks = (d.asks || []).filter(a => (askF === 'all' || (askF === 'no' ? !a.matched : !!a.matched)) && (!askQ || String(a.q).includes(askQ)));
  const nNo = (d.asks || []).filter(a => !a.matched).length;
  h += `<div class="card"><h2>أسئلة «ماذا أفعل؟»</h2><p class="small muted">آخر ${fmt((d.asks || []).length)} سؤال؛ منها ${fmt(nNo)} لم تطابق حالة في الدليل. هذه القائمة يراجعها المستشار ويقترح لها أجوبة وإضافات، ولا يتغير الموقع إلا بعد اعتمادك.</p>
  <div class="filter"><select id="af"><option value="all">الكل</option><option value="no">لم تطابق حالة</option><option value="yes">طابقت حالة</option></select><input id="aq" type="search" placeholder="تصفية بكلمة" value="${esc(askQ)}"></div>
  ${table(asks, ['السؤال', 'النتيجة', 'التاريخ'], a => `<td>${esc(a.q)}</td><td>${a.matched ? `<span class="tag ok">${esc(T[a.matched] || a.matched)}</span>` : `<span class="tag">لا حالة مطابقة</span>${a.hits ? ` <span class="small muted">(${fmt(a.hits)} نصوص مقترحة)</span>` : ''}`}</td><td class="n small">${esc(new Date(a.ts).toLocaleString('ar-SA', { timeZone: 'Asia/Riyadh', dateStyle: 'short', timeStyle: 'short' }))}</td>`, 1)}
  <div class="row"><a href="/admin/export/questions.md?days=${d.days}">تنزيل قائمة الأسئلة للمستشار (Markdown)</a><a href="/admin/export/questions.csv?days=${d.days}">تنزيلها Excel (CSV)</a></div></div>`;
  $('#app').innerHTML = h;
  $('#af').value = askF;
}
async function load() {
  const days = $('#days').value;
  try {
    const r = await fetch('/admin/api/stats?days=' + days, { credentials: 'same-origin' });
    if (r.status === 401) { location.reload(); return; }
    const j = await r.json(); if (!r.ok) throw new Error(j.error || r.status);
    D = j; render();
  } catch (e) { $('#app').innerHTML = `<div class="warn">تعذر تحميل الأرقام: ${esc(e.message)}. قد يكون الخادم يستيقظ؛ أعد التحميل بعد دقيقة.</div>`; }
}
document.addEventListener('change', e => { if (e.target.id === 'days') load(); if (e.target.id === 'af') { askF = e.target.value; render(); } });
let tq; document.addEventListener('input', e => { if (e.target.id === 'aq') { clearTimeout(tq); tq = setTimeout(() => { askQ = e.target.value.trim(); render(); const i = $('#aq'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 250); } });
fetch('/admin/titles.json').then(r => r.ok ? r.json() : {}).then(t => { T = t || {}; }).catch(() => {}).finally(load);
