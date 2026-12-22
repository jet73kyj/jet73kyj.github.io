// ═════════════════════════════════════════════
// 인쇄 종이 맞춤 (2026-12-22 은정님)
//   로고 · 직인 · 성명 때문에 종이가 한 장 더 나오지 않게, 인쇄 직전에 높이를 재어 넘치는 만큼만 줄인다
//   쓰는 법 — <script src="nl-printfit.js"></script> 뒤에
//     NLFit.add('고를 요소', { mode:'one' | 'tail', w:쓸 폭(mm), h:쓸 높이(mm), min:가장 작은 비율, soft:그래도 안 되면 여러 장, grow:글상자를 글만큼 늘림 })
//     one  = 무엇이든 한 장에 / tail = 여러 장 문서에서 마지막 장이 꼬리(서명 · 로고)뿐일 때만 당겨 올림
//   인쇄 단추 · Ctrl+P 모두 듣는다 (beforeprint). 안 넘치면 아무것도 안 바꾼다. 인쇄가 끝나면 되돌린다
// ═════════════════════════════════════════════
(function () {
  const MM = 96 / 25.4, RULES = [];
  let undo = [];
  // @media print 꾸밈을 잠깐 화면에도 걸어, 인쇄되는 모양 그대로 높이를 잰다 (화면에 그려지기 전에 되돌림)
  function asPrint(fn) {
    const on = [];
    const walk = rs => { for (const r of rs) {
      if (!r.media) continue;
      const t = r.media.mediaText;
      if (/\bprint\b/.test(t) && !/not/.test(t)) { on.push([r, t]); r.media.mediaText = t.replace(/\bonly\s+print\b|\bprint\b/g, 'all'); }
      else if (/^screen\b/.test(t)) { on.push([r, t]); r.media.mediaText = 'not all'; }
      if (r.cssRules) walk(r.cssRules);
    } };
    for (const s of document.styleSheets) { try { walk(s.cssRules); } catch (e) { /* 바깥 꾸밈은 못 읽음 */ } }
    try { return fn(); } finally { on.reverse().forEach(([r, t]) => { r.media.mediaText = t; }); }
  }
  const tall = el => {           // 요소 안 내용이 실제로 차지한 높이 (mm)
    const top = el.getBoundingClientRect().top;
    let b = top;
    for (const c of el.children) { const r = c.getBoundingClientRect(); if (r.height && r.bottom > b) b = r.bottom; }
    return (b - top) / MM;
  };
  function fit() {
    reset();
    if (!RULES.length) return;
    asPrint(() => {
      RULES.forEach(R => document.querySelectorAll(R.sel).forEach(el => {
        if (!el.offsetHeight) return;
        if (R.mode === 'tail' && el.querySelector('[style*="page-break-before"], [style*="page-break-after"]')) return;   // 일부러 나눈 문서
        const css = el.getAttribute('style');
        const tas = R.grow ? [...el.querySelectorAll('textarea')].map(t => [t, t.style.height]) : [];   // 인쇄에도 글상자를 쓰는 서식
        const back = () => { tas.forEach(([t, h]) => { t.style.height = h; }); if (css === null) el.removeAttribute('style'); else el.setAttribute('style', css); };
        const fixed = R.fix || 0;                     // 높이를 못 박아 둔 장 (종이를 채우는 표)
        const at = z => {
          el.style.setProperty('width', (R.w / z) + 'mm', 'important');
          el.style.setProperty('max-width', 'none', 'important');
          el.style.zoom = z === 1 ? '' : String(z);
          if (fixed) el.style.height = (fixed / z) + 'mm';
          tas.forEach(([t]) => { t.style.height = 'auto'; t.style.height = (t.scrollHeight + 4) + 'px'; });
          return tall(el);
        };
        const h1 = at(1);
        let goal = 0;
        if (R.mode === 'tail') {
          const n = Math.floor(h1 / R.h), rest = h1 - n * R.h;
          if (n >= 1 && rest > 0 && rest < (R.rest || 60)) goal = n * R.h - (n > 1 ? 6 * n : 3);
        } else if (h1 > R.h - 2) goal = R.h - 3;
        const keep = () => { if (tas.length) { at(1); undo.push(back); } else back(); };
        if (!goal) { keep(); return; }
        let lo = R.min || (R.mode === 'tail' ? 0.8 : 0.6), hi = 1;
        if (at(lo) > goal) {                          // 가장 작게 해도 넘침
          if (R.mode === 'tail' || R.soft) { keep(); return; }   // 글이 아주 긴 문서는 그대로 여러 장
        } else for (let i = 0; i < 9; i++) { const z = (lo + hi) / 2; if (at(z) <= goal) lo = z; else hi = z; }
        const z = Math.floor(lo * 1000) / 1000;
        at(z);
        undo.push(back);
      }));
    });
  }
  function reset() { undo.forEach(f => f()); undo = []; }
  window.addEventListener('beforeprint', fit);
  window.addEventListener('afterprint', reset);
  window.NLFit = { add: (sel, o) => RULES.push(Object.assign({ sel, mode: 'one', w: 182, h: 265 }, o || {})), fit, reset };
})();
