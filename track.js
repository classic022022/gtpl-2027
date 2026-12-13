/* سجل استخدام مجهول للمنصة: زيارات وصفحات ومواد وبحث وأسئلة «ماذا أفعل؟».
   لا يرسل اسماً ولا ملاحظات ولا إجابات اختبار؛ معرّف عشوائي للجهاز فقط. يتوقف بلا أثر إن لم يُضبط الخادم. */
(function () {
  'use strict';
  var m = document.querySelector('meta[name="gtpl-api"]'), API = m ? (m.content || '').replace(/\/+$/, '') : '';
  var Q = [], VID = '', SID = '';
  function rid() { var a = new Uint8Array(12); (window.crypto || {}).getRandomValues ? crypto.getRandomValues(a) : a.forEach(function (_, i) { a[i] = Math.random() * 256; }); return Array.prototype.map.call(a, function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''); }
  function dev() { try { return matchMedia('(max-width: 760px), (pointer: coarse)').matches ? 'mobile' : 'desktop'; } catch (e) { return 'desktop'; } }
  function flush() {
    if (!API || !Q.length) return;
    var body = JSON.stringify({ vid: VID, sid: SID, dev: dev(), ev: Q.splice(0, 60) });
    try { if (!(navigator.sendBeacon && navigator.sendBeacon(API + '/e', body))) fetch(API + '/e', { method: 'POST', body: body, keepalive: true, mode: 'no-cors' }).catch(function () {}); } catch (e) {}
  }
  function track(e) { if (!API) return; Q.push(e); if (Q.length >= 40) flush(); }
  if (API) {
    try { VID = localStorage.getItem('gtpl-vid') || ''; if (!VID) { VID = rid(); localStorage.setItem('gtpl-vid', VID); } } catch (e) { VID = VID || rid(); }
    try { SID = sessionStorage.getItem('gtpl-sid') || ''; if (!SID) { SID = rid(); sessionStorage.setItem('gtpl-sid', SID); var src = ''; try { var u = document.referrer ? new URL(document.referrer) : null; if (u && u.host !== location.host) src = u.host; } catch (e) {} track({ t: 'visit', p: src || 'direct' }); } } catch (e) { SID = SID || rid(); }
    addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') flush(); });
    setInterval(flush, 15000);
  }
  window.gtplTrack = track;
  window.gtplFlush = flush;
})();
