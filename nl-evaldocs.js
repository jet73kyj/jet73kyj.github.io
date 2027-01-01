// =====================================================================
// nl-evaldocs.js — 평가보고서 올리기·보기 (2026-09-11 만듦)
//   쓰는 곳: inquiry.html(신규 아동 관리) · children-new.html(아동 목록)
//            record-develop · record-support · record-center (보기 전용, 2026-09-15)
//   초기 상담 창에 「초기 상담지」(nl_intake_notes) 보기를 더함 (2026-10-08)
//   파일    : Supabase 저장소 nl-evaldocs / 아동번호 / 영어이름.jpg
//   목록 표 : nl_eval_docs (파일 한 개 = 한 줄)
//   보는 사람: 8·9번 + 그 아동 담당 치료사 / 올리기·지우기: 8·9번만 (표·저장소 잠금)
//   사진은 긴 쪽 2,000픽셀 · 화질 80% 로 줄여 올린다. PDF 는 그대로.
// =====================================================================
(function () {
  const BUCKET = 'nl-evaldocs';
  const MAXPX  = 2000;          // 사진 긴 쪽
  const QUAL   = 0.8;           // 사진 화질
  const SMALL  = 600 * 1024;    // 이보다 작은 사진은 그대로 올린다
  const LIMIT  = 50 * 1024 * 1024;  // 무료 요금제 파일 한 개 한도
  const SHOWN  = 5;             // 묶음마다 처음에 보여줄 파일 수

  let SB = null, MEID = null;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function kb(n) {
    n = Number(n) || 0;
    return n >= 1024 * 1024 ? (n / 1024 / 1024).toFixed(1) + 'MB' : Math.round(n / 1024) + 'KB';
  }
  function extOf(name) {
    const m = String(name || '').toLowerCase().match(/\.([a-z0-9]{1,5})$/);
    return m ? m[1] : 'bin';
  }
  function isPdf(r) { return /\.pdf$/i.test(r.file_path || '') || /\.pdf$/i.test(r.file_name || ''); }
  // 화면에서 펼쳐 볼 수 없는 갈래 — 내려받아 여는 것
  function isDoc(r) {
    return /\.(hwp|hwpx|doc|docx)$/i.test(r.file_path || '')
        || /\.(hwp|hwpx|doc|docx)$/i.test(r.file_name || '');
  }
  function md(d) {
    if (!d) return '날짜 없음';
    const p = String(d).split('-');
    return Number(p[0]) + '년 ' + Number(p[1]) + '월 ' + Number(p[2]) + '일';
  }

  // 사진 줄이기 — 실패하면 원래 파일 그대로
  async function shrink(file) {
    const orig = { blob: file, ext: extOf(file.name), type: file.type || 'application/octet-stream' };
    if (!/^image\//.test(file.type || '')) return orig;
    if (file.size < SMALL) return orig;
    try {
      const url = URL.createObjectURL(file);
      const img = await new Promise((ok, no) => {
        const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url;
      });
      let w = img.naturalWidth, h = img.naturalHeight;
      const r = Math.min(1, MAXPX / Math.max(w, h));
      w = Math.round(w * r); h = Math.round(h * r);
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      const g = c.getContext('2d');
      g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
      g.drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      const blob = await new Promise(ok => c.toBlob(ok, 'image/jpeg', QUAL));
      if (!blob || blob.size >= file.size) return orig;
      return { blob: blob, ext: 'jpg', type: 'image/jpeg' };
    } catch (e) { return orig; }
  }

  // ---------- 꾸밈 (화면의 button·input 기본 꾸밈을 이긴다) ----------
  function ensureStyle() {
    if (document.getElementById('nlDocStyle')) return;
    const st = document.createElement('style');
    st.id = 'nlDocStyle';
    st.textContent =
      '#nlDocWrap{position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:9999;display:flex;align-items:flex-start;justify-content:center;overflow:auto;padding:30px 12px;box-sizing:border-box;}'
    + '#nlDocWrap .dk{background:#fff;border-radius:12px;max-width:760px;width:100%;padding:18px 20px;box-sizing:border-box;font-size:14px;color:#333;}'
    + '#nlDocWrap h3{margin:0 0 4px;font-size:17px;color:#1b5e20;}'
    + '#nlDocWrap .sub{color:#777;font-size:12.5px;margin-bottom:12px;}'
    + '#nlDocWrap .up{border:1px solid #cfe0d0;background:#f6faf5;border-radius:9px;padding:12px;display:flex;flex-wrap:wrap;gap:10px;align-items:flex-end;}'
    + '#nlDocWrap label{display:block;font-size:12px;color:#666;margin-bottom:3px;}'
    + '#nlDocWrap input[type=text],#nlDocWrap input[type=date]{width:auto;padding:8px 10px;border:1px solid #ccc;border-radius:7px;font-size:14px;margin:0;}'
    + '#nlDocWrap input[type=file]{width:auto;padding:6px 0;border:none;font-size:13px;margin:0;}'
    + '#nlDocWrap button{width:auto;margin:0;padding:7px 13px;border-radius:7px;border:1px solid #cfd6cc;background:#fff;color:#444;font-size:13px;font-weight:normal;cursor:pointer;}'
    + '#nlDocWrap button.go{background:#2e7d32;border-color:#2e7d32;color:#fff;font-weight:bold;}'
    + '#nlDocWrap button.del{color:#c62828;}'
    + '#nlDocWrap button:disabled{background:#bbb;border-color:#bbb;color:#fff;}'
    + '#nlDocWrap .dz{flex-basis:100%;border:2px dashed #85b7eb;border-radius:10px;background:#e6f1fb;padding:20px 12px;text-align:center;color:#0c447c;font-size:14px;cursor:pointer;}'
    + '#nlDocWrap .dz small{display:block;color:#185fa5;font-size:12px;margin-top:4px;}'
    + '#nlDocWrap .dz.over{background:#b5d4f4;border-color:#378add;}'
    + '#nlDocWrap .dz.busy{background:#eee;border-color:#bbb;color:#888;cursor:default;}'
    + '#nlDocWrap .f{display:none;}'
    + '#nlDocWrap .msg{margin-top:10px;font-size:13px;white-space:pre-wrap;}'
    + '#nlDocWrap .grp{border:1px solid #e0e5df;border-radius:9px;margin-top:12px;overflow:hidden;}'
    + '#nlDocWrap .gh{background:#f1f8e9;padding:9px 12px;display:flex;flex-wrap:wrap;gap:8px;align-items:center;}'
    + '#nlDocWrap .gh b{flex:1;min-width:200px;color:#33691e;}'
    + '#nlDocWrap .it{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:7px 12px;border-top:1px solid #eee;}'
    + '#nlDocWrap .it small{color:#999;margin-left:6px;}'
    + '#nlDocWrap .more{padding:7px 12px;border-top:1px solid #eee;color:#2e7d32;cursor:pointer;font-size:13px;}'
    + '#nlDocWrap .none{color:#999;padding:16px 4px;}';
    document.head.appendChild(st);
  }

  // ---------- 개수 세기 (단추에 붙일 숫자) ----------
  // 돌려주는 것: { byEval: {평가번호: 파일수}, other: 타기관 파일수 }
  async function count(cid) {
    const out = { byEval: {}, other: 0, total: 0 };
    if (!SB || !cid) return out;
    const { data, error } = await SB.from('nl_eval_docs')
      .select('eval_id, source').eq('child_id', Number(cid));
    if (error || !data) return out;
    data.forEach(r => {
      out.total++;
      if (r.source === '타기관') out.other++;
      else if (r.eval_id) out.byEval[r.eval_id] = (out.byEval[r.eval_id] || 0) + 1;
    });
    return out;
  }

  // ---------- 창 열기 ----------
  // o = { cid, kid(아동 이름·번호 표시용), source:'센터'|'타기관', evalId, title, date, onChange }
  async function open(o) {
    ensureStyle();
    close();
    seen(o.cid, '평가보고서 목록');
    // o.view 가 참이면 누구든 보기만 (기록지 화면에서 부를 때)
    const ED = canUse() && !o.view;
    // 2026-10-30 — 센터 · 타기관 단추를 하나로 (o.source 가 없으면 「전체」)
    //   이름은 직접 적고, 「평가 받은 날」이 이 아동의 센터 평가일과 같으면 그 평가에 저절로 잇는다
    const isAll    = !o.source || o.source === '전체';
    const isCenter = o.source === '센터';
    const wrap = document.createElement('div');
    wrap.id = 'nlDocWrap';
    wrap.innerHTML =
      '<div class="dk">'
      + '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;">'
      +   '<div><h3>' + (isAll ? '평가보고서' : isCenter ? '평가보고서 (우리 센터)' : '타기관 평가보고서') + '</h3>'
      +   '<div class="sub">' + esc(o.kid || (o.cid + '번 아동'))
      +     (isCenter && o.title ? ' · ' + esc(o.title) : '') + '</div></div>'
      +   '<button type="button" data-a="close">닫기</button>'
      + '</div>'
      + (ED
        ? '<div class="up">'
          + '<div><label>' + (isAll ? '평가 · 문서 이름' : isCenter ? '문서 이름' : '기관·문서 이름') + '</label>'
          +   '<input type="text" class="t" style="width:230px;" placeholder="'
          +   (isAll ? '언어평가 결과보고서' : isCenter ? '언어평가 결과보고서' : '○○대학병원 발달평가') + '" value="' + esc(o.title || '') + '"></div>'
          + '<div><label>평가 받은 날</label><input type="date" class="d" value="' + esc(o.date || '') + '"></div>'
          + (isAll ? '<div style="flex-basis:100%;font-size:12px;color:#5a6156;">「평가 받은 날」이 우리 센터 평가일과 같으면 그 평가 보고서로 저절로 이어집니다. 다른 기관 보고서는 그 기관에서 평가 받은 날을 적어 주세요.</div>' : '')
          + '<div class="dz">⬆ 여기에 사진·PDF·한글 파일을 끌어다 놓으세요'
          +   '<small>이름과 평가 받은 날이 적혀 있으면 바로 올라갑니다 · 비어 있으면 적을 때까지 기다립니다</small>'
          +   '<small>여러 개를 한꺼번에 놓아도 됩니다 · 눌러서 고를 수도 있습니다</small>'
          +   '<small style="color:#b45309;">한글·워드 파일은 화면에서 열리지 않습니다. '
          +   '한글에서 「파일 → PDF로 저장하기」로 바꿔 올려 주세요</small></div>'
          + '<input type="file" class="f" multiple accept="image/*,.pdf,application/pdf,.hwp,.hwpx,.doc,.docx">'
          + '<button type="button" class="go" data-a="up" style="display:none;">준비된 파일 올리기</button>'
          + '</div>'
        : '')
      + '<div class="msg"></div>'
      + '<div class="list"><div class="none">불러오는 중…</div></div>'
      + '</div>';
    document.body.appendChild(wrap);
    wrap.addEventListener('click', ev => { if (ev.target === wrap) close(); });
    wrap.querySelector('[data-a="close"]').onclick = close;

    const say = (t, ok) => {
      const m = wrap.querySelector('.msg');
      m.textContent = t || '';
      m.style.color = ok === false ? '#b71c1c' : '#1b5e20';
    };

    let ROWS = [];
    async function load() {
      let q = SB.from('nl_eval_docs').select('*').eq('child_id', Number(o.cid));
      if (!isAll) q = isCenter ? q.eq('eval_id', Number(o.evalId)) : q.eq('source', '타기관');
      const { data, error } = await q;
      if (error) { say('❌ 목록을 불러오지 못했습니다.\n' + error.message, false); ROWS = []; }
      else ROWS = data || [];
      draw();
    }

    function draw() {
      const box = wrap.querySelector('.list');
      if (!ROWS.length) { box.innerHTML = '<div class="none">아직 올린 보고서가 없습니다.</div>'; return; }
      // 같은 이름·같은 날짜끼리 한 묶음
      const G = {};
      ROWS.forEach(r => {
        const k = (r.title || '') + '|' + (r.doc_date || '');
        (G[k] = G[k] || []).push(r);
      });
      const keys = Object.keys(G).sort((a, b) => {
        const da = G[a][0].doc_date || '', db = G[b][0].doc_date || '';
        return db.localeCompare(da);        // 최근 것 위로
      });
      box.innerHTML = keys.map((k, gi) => {
        const L = G[k].sort((a, b) => (a.page_no || 0) - (b.page_no || 0) || a.id - b.id);
        // 사진 · PDF · 한글·워드 파일을 나눠 센다 (2026-09-16 — 한글 파일이 「사진」으로 세지던 것)
        const nDoc = L.filter(r => isDoc(r)).length;
        const nPdf = L.filter(r => isPdf(r)).length;
        const nImg = L.length - nDoc - nPdf;
        const kind = [nImg ? '사진 ' + nImg + '장' : '', nPdf ? 'PDF ' + nPdf + '개' : '',
                      nDoc ? '파일 ' + nDoc + '개' : ''].filter(Boolean).join(' · ');
        return '<div class="grp" data-g="' + gi + '">'
          + '<div class="gh"><b>' + esc(L[0].title || '(이름 없음)') + ' · ' + md(L[0].doc_date) + ' · ' + kind
          +   (isAll ? ' <span style="font-weight:normal;font-size:12px;color:' + (L[0].eval_id ? '#2e7d32' : '#777') + ';">· '
          +     (L[0].eval_id ? '센터 평가' : '타기관') + '</span>' : '') + '</b>'
          +   '<button type="button" data-a="all" data-g="' + gi + '">한꺼번에 보기</button>'
          +   (ED ? '<button type="button" class="del" data-a="gdel" data-g="' + gi + '">묶음 지우기</button>' : '')
          + '</div>'
          + L.map((r, i) =>
              '<div class="it"' + (i >= SHOWN ? ' data-hide="1" style="display:none;"' : '') + '>'
              + '<span>' + (r.page_no ? r.page_no + '. ' : '') + esc(r.file_name) + '<small>' + kb(r.file_size) + '</small></span>'
              + '<span style="display:flex;gap:6px;">'
              +   '<button type="button" data-a="one" data-id="' + r.id + '">'
              +     (isDoc(r) ? '내려받기' : '보기') + '</button>'
              +   (ED ? '<button type="button" class="del" data-a="del" data-id="' + r.id + '">지우기</button>' : '')
              + '</span></div>').join('')
          + (L.length > SHOWN ? '<div class="more" data-a="more">나머지 ' + (L.length - SHOWN) + '개 펼치기</div>' : '')
          + '</div>';
      }).join('');
      box._groups = keys.map(k => G[k]);
    }

    // 목록 안의 단추들
    wrap.querySelector('.list').addEventListener('click', async ev => {
      const b = ev.target.closest('[data-a]');
      if (!b) return;
      const a = b.dataset.a, box = wrap.querySelector('.list');
      if (a === 'more') {
        b.parentNode.querySelectorAll('[data-hide]').forEach(x => x.style.display = '');
        b.remove(); return;
      }
      if (a === 'one') {
        const r = ROWS.find(x => x.id === Number(b.dataset.id));
        if (!r) return;
        seen(o.cid, '평가보고서 파일');
        if (isDoc(r)) {                                 // 한글·워드는 내려받는다
          const sg = await SB.storage.from(BUCKET).createSignedUrl(r.file_path, 600, { download: r.file_name });
          if (sg.error || !sg.data) { say('❌ 파일을 내려받지 못했습니다.\n' + (sg.error ? sg.error.message : ''), false); return; }
          const aTag = document.createElement('a');
          aTag.href = sg.data.signedUrl; aTag.download = r.file_name;
          document.body.appendChild(aTag); aTag.click(); aTag.remove();
          return;
        }
        const w = window.open('', '_blank');           // 먼저 창을 열어야 막히지 않는다
        const { data, error } = await SB.storage.from(BUCKET).createSignedUrl(r.file_path, 600);
        if (error || !data) { if (w) w.close(); say('❌ 파일을 열지 못했습니다.\n' + (error ? error.message : ''), false); return; }
        if (w) w.location = data.signedUrl; else location.href = data.signedUrl;
        return;
      }
      if (a === 'all') {
        const L = box._groups[Number(b.dataset.g)] || [];
        seen(o.cid, '평가보고서 파일');
        const w = window.open('', '_blank');
        const { data, error } = await SB.storage.from(BUCKET)
          .createSignedUrls(L.map(r => r.file_path), 1800);
        if (error || !data) { if (w) w.close(); say('❌ 파일을 열지 못했습니다.\n' + (error ? error.message : ''), false); return; }
        const url = {}; data.forEach(d => { url[d.path] = d.signedUrl; });
        const body = L.map(r => {
          const u = url[r.file_path] || '';
          if (isDoc(r))
            return '<p style="margin:18px 0;"><a href="' + esc(u) + '" download style="font-size:16px;">📎 '
                 + esc(r.file_name) + ' 내려받기</a></p>';
          return isPdf(r)
            ? '<p style="margin:18px 0;"><a href="' + esc(u) + '" target="_blank" style="font-size:16px;">📄 ' + esc(r.file_name) + ' 열기 (PDF)</a></p>'
            : '<div style="margin:0 0 18px;"><div style="color:#888;font-size:12px;margin-bottom:4px;">'
              + (r.page_no || '') + '. ' + esc(r.file_name) + '</div>'
              + '<img src="' + esc(u) + '" style="max-width:100%;border:1px solid #ddd;"></div>';
        }).join('');
        if (w) {
          w.document.open();
          w.document.write('<!DOCTYPE html><html><head><meta charset="utf-8"><title>'
            + esc(L[0] ? L[0].title : '평가보고서') + '</title></head>'
            + '<body style="font-family:sans-serif;max-width:900px;margin:20px auto;padding:0 12px;">'
            + '<h2 style="font-size:18px;">' + esc(L[0] ? L[0].title : '') + ' · ' + md(L[0] && L[0].doc_date) + '</h2>'
            + '<p style="color:#b71c1c;font-size:12px;">이 창의 주소는 30분 뒤 만료됩니다. 민감한 자료이니 다 보신 뒤 창을 닫아 주세요.</p>'
            + body + '</body></html>');
          w.document.close();
        }
        return;
      }
      if (a === 'del' || a === 'gdel') {
        const L = a === 'del'
          ? ROWS.filter(x => x.id === Number(b.dataset.id))
          : (box._groups[Number(b.dataset.g)] || []);
        if (!L.length) return;
        if (!confirm(a === 'del'
            ? '「' + L[0].file_name + '」 파일을 지웁니다. 되돌릴 수 없습니다.\n계속할까요?'
            : '「' + L[0].title + '」 묶음의 파일 ' + L.length + '개를 모두 지웁니다. 되돌릴 수 없습니다.\n계속할까요?')) return;
        // 목록 줄을 먼저 지우고 파일을 나중에 지운다 (2026-09-21)
        //   반대로 하면 둘째가 실패할 때 「목록엔 있는데 안 열리는 줄」이 남는다
        const { error: e2 } = await SB.from('nl_eval_docs').delete().in('id', L.map(r => r.id));
        if (e2) { say('❌ 목록에서 지우지 못했습니다.\n' + e2.message, false); return; }
        const { error: e1 } = await SB.storage.from(BUCKET).remove(L.map(r => r.file_path));
        if (e1) say('⚠️ 목록에서는 지웠으나 파일은 남았습니다.\n' + e1.message, false);
        else say('✅ ' + L.length + '개를 지웠습니다.', true);
        await load();
        if (o.onChange) o.onChange();
      }
    });

    // 올리기 — 끌어다 놓거나 골라서 넣은 파일을 올린다 (2026-09-30 고침)
    //   이름 · 평가 받은 날이 둘 다 있을 때만 바로 올린다. 하나라도 비면 기다린다
    //   전에는 이름 칸을 벗어나는 순간(날짜 칸을 누르는 순간) 올라가 날짜가 빠졌음
    const upBtn = wrap.querySelector('[data-a="up"]');
    const dz    = wrap.querySelector('.dz');
    const fin   = wrap.querySelector('.f');
    const tIn   = wrap.querySelector('.t');
    const dIn   = wrap.querySelector('.d');
    let PENDING = [], BUSY = false;
    const nameLbl = isAll ? '평가 · 문서 이름' : isCenter ? '문서 이름' : '기관·문서 이름';

    function take(list) {
      if (BUSY) return;
      const files = Array.from(list || []).filter(f =>
        /^image\//.test(f.type || '') || /\.pdf$/i.test(f.name) || f.type === 'application/pdf'
        || /\.(hwp|hwpx|doc|docx)$/i.test(f.name));
      const skip = (list ? list.length : 0) - files.length;
      if (!files.length) { say('⚠️ 사진 · PDF · 한글(hwp) · 워드 파일만 올릴 수 있습니다.', false); return; }
      PENDING = PENDING.concat(files);
      if (!tIn.value.trim() || !dIn.value) {
        const need = [!tIn.value.trim() ? '「' + nameLbl + '」' : '', !dIn.value ? '「평가 받은 날」' : ''].filter(Boolean).join('과 ');
        upBtn.style.display = '';
        upBtn.textContent = '준비된 ' + PENDING.length + '개 올리기';
        say('⚠️ 파일 ' + PENDING.length + '개가 준비되었습니다.\n위 ' + need + '을 적어 주세요. 다 적으면 저절로 올라갑니다.'
          + (skip ? '\n(올릴 수 없는 ' + skip + '개는 뺐습니다)' : ''), false);
        (!tIn.value.trim() ? tIn : dIn).focus();
        return;
      }
      go();
    }

    if (dz) {
      dz.onclick = () => { if (!BUSY) fin.click(); };
      ['dragenter', 'dragover'].forEach(n => dz.addEventListener(n, ev => {
        ev.preventDefault(); ev.stopPropagation();
        if (!BUSY) dz.classList.add('over');
      }));
      dz.addEventListener('dragleave', ev => { ev.preventDefault(); dz.classList.remove('over'); });
      dz.addEventListener('drop', ev => {
        ev.preventDefault(); ev.stopPropagation();
        dz.classList.remove('over');
        take(ev.dataTransfer && ev.dataTransfer.files);
      });
      fin.onchange = () => { take(fin.files); fin.value = ''; };
      // 상자 밖에 잘못 놓아도 브라우저가 파일을 열어 버리지 않게
      ['dragover', 'drop'].forEach(n => wrap.addEventListener(n, ev => ev.preventDefault()));
      // 두 칸이 다 차면 올림 — 이름 칸을 벗어나는 것만으로는 올리지 않음
      const ready = () => PENDING.length && tIn.value.trim() && dIn.value;
      tIn.addEventListener('keydown', ev => {
        if (ev.key !== 'Enter' || !PENDING.length) return;
        if (ready()) go(); else { say('⚠️ 「평가 받은 날」도 적어 주세요.', false); dIn.focus(); }
      });
      dIn.addEventListener('change', () => { if (ready()) go(); });
    }

    async function go(byBtn) {
      if (BUSY) return;
      const title = tIn.value.trim();
      const dd    = dIn.value || null;
      const files = PENDING.slice();
      if (!title)        { say('⚠️ ' + nameLbl + '을 적어 주세요.', false); return; }
      if (!files.length) { say('⚠️ 올릴 파일을 끌어다 놓아 주세요.', false); return; }
      // 날짜를 모르는 보고서는 「올리기」 단추로만, 한 번 물은 뒤 올림
      if (!dd) {
        if (!byBtn) { say('⚠️ 「평가 받은 날」을 적어 주세요.', false); dIn.focus(); return; }
        if (!confirm('평가 받은 날이 비어 있습니다. 날짜 없이 올릴까요?')) { dIn.focus(); return; }
      }
      PENDING = [];
      BUSY = true;
      if (dz) { dz.classList.add('busy'); }
      // 파일 이름 차례대로 (1쪽, 2쪽 … 이 섞이지 않게)
      files.sort((a, b) => a.name.localeCompare(b.name, 'ko', { numeric: true }));

      // 같은 묶음에 이미 있으면 그 뒤로 이어 번호를 매긴다
      const already = ROWS.filter(r => (r.title || '') === title && (r.doc_date || null) === dd);
      let pno = already.reduce((m, r) => Math.max(m, r.page_no || 0), 0);

      upBtn.style.display = 'none';
      // 어느 평가에 이을지 (전체 창) — 같은 이름·날짜 묶음이 있으면 그것을 따르고,
      //   없으면 이 아동의 같은 날 센터 평가(취소 뺌)를 찾는다. 여럿이면 이름에 평가 종류가 든 것
      let linkId = isCenter ? Number(o.evalId) : null, linkNm = '';
      if (isAll) {
        const same = already.find(r => r.eval_id);
        if (same) linkId = same.eval_id;
        else if (already.length) linkId = null;
        else if (dd) {
          const [ev, ty] = await Promise.all([
            SB.from('nl_evaluations').select('id, eval_type_id, status')
              .eq('child_id', Number(o.cid)).eq('eval_date', dd),
            SB.from('nl_eval_types').select('id, name')
          ]);
          const tn = {}; ((ty && ty.data) || []).forEach(t => { tn[t.id] = t.name; });
          const L = ((ev && ev.data) || []).filter(e => e.status !== '취소');
          const hit = L.find(e => tn[e.eval_type_id] && title.indexOf(String(tn[e.eval_type_id]).replace(/평가$/, '')) >= 0) || L[0];
          if (hit) { linkId = hit.id; linkNm = tn[hit.eval_type_id] || '평가'; }
        }
      }
      let okN = 0, fail = [];
      const stamp = Date.now();
      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        say('올리는 중… ' + (i + 1) + ' / ' + files.length + '\n(창을 닫지 마세요)', true);
        const s = await shrink(f);
        if (s.blob.size > LIMIT) { fail.push(f.name + ' — 50MB가 넘어 올릴 수 없습니다'); continue; }
        const path = o.cid + '/' + stamp + '_' + String(i + 1).padStart(3, '0') + '.' + s.ext;
        const u = await SB.storage.from(BUCKET).upload(path, s.blob, { contentType: s.type, upsert: false });
        if (u.error) { fail.push(f.name + ' — ' + u.error.message); continue; }
        pno++;
        const ins = await SB.from('nl_eval_docs').insert({
          child_id: Number(o.cid),
          eval_id: linkId,
          source: linkId ? '센터' : '타기관',
          title: title, doc_date: dd,
          file_path: path, file_name: f.name,
          file_size: s.blob.size, page_no: pno,
          uploaded_by: MEID
        });
        if (ins.error) {
          await SB.storage.from(BUCKET).remove([path]);   // 목록에 못 적었으면 파일도 거둔다
          pno--;
          fail.push(f.name + ' — ' + ins.error.message);
          continue;
        }
        okN++;
      }
      BUSY = false;
      if (dz) dz.classList.remove('busy');
      say((okN ? '✅ ' + okN + '개를 올렸습니다.'
            + (isAll ? (linkId ? (linkNm ? ' (' + md(dd) + ' ' + linkNm + '에 이었습니다)' : ' (센터 평가 보고서)')
                              : ' (같은 날 센터 평가가 없어 타기관 보고서로 올렸습니다)') : '') : '')
        + (fail.length ? '\n❌ 못 올린 것 ' + fail.length + '개\n' + fail.join('\n') : ''), !fail.length);
      await load();
      if (o.onChange) o.onChange();
    }
    if (upBtn) upBtn.onclick = () => go(true);

    await load();
  }

  function close() {
    const w = document.getElementById('nlDocWrap');
    if (w) w.remove();
  }


  // ---------- 초기 상담 + 평가보고서 보기 전용 창 (2026-09-15) ----------
  // 기록지 세 화면이 부른다. 표 잠금이 담당 아동 것만 내려준다
  function closeIntake() {
    const w = document.getElementById('nlIntakeWrap');
    if (w) w.remove();
  }
  function ageOf(b) {
    if (!b) return '';
    const d = new Date(String(b) + 'T00:00:00');
    if (isNaN(d)) return '';
    const n = new Date();
    let m = (n.getFullYear() - d.getFullYear()) * 12 + (n.getMonth() - d.getMonth());
    if (n.getDate() < d.getDate()) m--;
    if (m < 0) return '';
    return '만 ' + Math.floor(m / 12) + '년 ' + (m % 12) + '개월 (' + m + '개월)';
  }
  // 생년월일 2021.03.05 (2026-09-16)
  function birthDot(b) {
    const m = String(b || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    return m ? m[1] + '.' + m[2] + '.' + m[3] : '';
  }
  async function openIntake(cid) {
    ensureStyle();
    closeIntake();
    cid = Number(cid);
    if (!SB || !cid) { alert('아동을 먼저 고르세요.'); return; }
    seen(cid, '상담 · 보고서 창');
    const wrap = document.createElement('div');
    wrap.id = 'nlIntakeWrap';
    wrap.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:9000;'
      + 'display:flex;align-items:flex-start;justify-content:center;overflow:auto;'
      + 'padding:30px 12px;box-sizing:border-box;';
    wrap.innerHTML = '<div style="background:#fff;border-radius:12px;max-width:720px;width:100%;'
      + 'padding:18px 20px;box-sizing:border-box;font-size:14px;color:#333;">'
      + '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;">'
      +   '<div class="ik-h" style="font-size:16px;font-weight:bold;color:#1a468f;">' + cid + '번</div>'
      +   '<button type="button" data-x="1" style="width:auto;margin:0;padding:6px 12px;border-radius:7px;'
      +     'border:1px solid #cfd6cc;background:#fff;color:#444;font-size:13px;cursor:pointer;">닫기</button>'
      + '</div>'
      // 초기 상담 한 묶음 — 상담 글 · 상담지 · 문의 때 적은 글 (2027-01-01 은정님)
      + '<div style="margin-top:14px;font-weight:bold;">초기 상담</div>'
      + '<div class="ik-m" style="margin-top:5px;">불러오는 중...</div>'
      + '<div style="margin-top:10px;font-size:13px;font-weight:600;color:#555;">상담지</div>'
      + '<div class="ik-q" style="margin-top:4px;">불러오는 중...</div>'
      + '<div class="ik-t"></div>'
      + '<div class="ik-n"></div>'
      + '<div style="margin-top:16px;font-weight:bold;">평가 일정</div>'
      + '<div class="ik-e" style="margin-top:4px;">불러오는 중...</div>'
      + '<div style="margin-top:16px;font-weight:bold;">평가보고서</div>'
      + '<div class="ik-d" style="margin-top:4px;">불러오는 중...</div>'
      + '<div style="margin-top:12px;color:#999;font-size:12px;">보기 전용입니다. 고칠 내용은 행정실에 말씀해 주세요.</div>'
      + '</div>';
    document.body.appendChild(wrap);
    wrap.addEventListener('click', ev => {
      if (ev.target === wrap || ev.target.closest('[data-x]')) closeIntake();
    });

    const [ch, dc] = await Promise.all([
      SB.from('nl_children').select('id, name, birth, memo, memo_at').eq('id', cid).maybeSingle(),
      SB.from('nl_eval_docs').select('eval_id, source, title, doc_date').eq('child_id', cid)
    ]);
    if (!document.getElementById('nlIntakeWrap')) return;

    const c = ch.data;
    const kid = (c && c.name ? c.name + ' · ' : '') + cid + '번';
    // 제목 — 이름 2021.03.05 만 5년 6개월 (66개월) · 143번 (2027-01-01)
    const ag = c ? [birthDot(c.birth), ageOf(c.birth)].filter(Boolean).join(' ') : '';
    wrap.querySelector('.ik-h').innerHTML = esc(c && c.name ? c.name : kid)
      + ' <span style="font-weight:normal;color:#777;font-size:13px;">' + esc([ag, c && c.name ? cid + '번' : ''].filter(Boolean).join(' · ')) + '</span>';
    const mBox = wrap.querySelector('.ik-m');
    if (ch.error) mBox.textContent = '❌ 초기 상담을 불러오지 못했습니다. ' + ch.error.message;
    else if (!c) mBox.textContent = '이 아동의 정보를 볼 수 없습니다.';
    else {
      const memo = String(c.memo == null ? '' : c.memo).trim();
      mBox.innerHTML = '<div style="font-size:13px;font-weight:600;color:#555;">상담 글'
        + (c.memo_at ? ' <span style="font-weight:normal;color:#777;font-size:12.5px;">· ' + esc(c.memo_at) + ' 적음</span>' : '')
        + '</div>'
        + '<div style="background:#f5f7f4;border-radius:8px;padding:10px 12px;margin-top:5px;'
        +   'white-space:pre-wrap;word-break:break-all;line-height:1.6;">'
        +   (memo ? esc(memo) : '<span style="color:#999;">적힌 내용이 없습니다.</span>')
        + '</div>';
    }

    drawEvals(wrap.querySelector('.ik-e'), cid);
    drawIntakeNotes(wrap.querySelector('.ik-q'), cid, c ? c.birth : null);
    drawTalk(wrap.querySelector('.ik-t'), wrap.querySelector('.ik-n'), cid);

    const box = wrap.querySelector('.ik-d');
    if (dc.error) { box.textContent = '❌ 보고서를 불러오지 못했습니다. ' + dc.error.message; return; }
    // 우리 센터 것은 평가마다, 타기관 것은 한 묶음
    const G = {};
    (dc.data || []).forEach(r => {
      const k = r.source === '타기관' ? 'other' : 'ev' + r.eval_id;
      if (!G[k]) G[k] = { src: r.source === '타기관' ? '타기관' : '센터', ev: r.eval_id,
                         title: r.title || '', date: r.doc_date || '', n: 0 };
      G[k].n++;
      if ((r.doc_date || '') > G[k].date) { G[k].date = r.doc_date || ''; G[k].title = r.title || G[k].title; }
    });
    const keys = Object.keys(G).sort((a, b) => (G[b].date || '').localeCompare(G[a].date || ''));
    if (!keys.length) { box.innerHTML = '<div style="color:#999;padding:4px 0;">올린 보고서가 없습니다.</div>'; return; }
    box.innerHTML = keys.map(k => {
      const g = G[k];
      const nm = g.src === '타기관' ? '타기관 평가보고서' : (g.title || '우리 센터 평가보고서');
      return '<div style="display:flex;align-items:center;gap:8px;padding:7px 0;border-bottom:1px solid #eee;">'
        + '<span style="flex:1;">' + esc(g.date || '날짜 없음') + ' · ' + esc(nm) + ' · 파일 ' + g.n + '개</span>'
        + '<button type="button" data-k="' + k + '" style="width:auto;margin:0;padding:6px 12px;border-radius:7px;'
        +   'border:1px solid #85b7eb;background:#e3f0fb;color:#0c447c;font-size:13px;font-weight:600;cursor:pointer;">보기</button></div>';
    }).join('');
    box.querySelectorAll('[data-k]').forEach(b => {
      const g = G[b.dataset.k];
      b.onclick = () => open(g.src === '타기관'
        ? { cid: cid, kid: kid, source: '타기관', view: true }
        : { cid: cid, kid: kid, source: '센터', evalId: Number(g.ev), title: g.title, date: g.date, view: true });
    });
  }

  // ---------- 문의 때 적은 글 · 상담 메모 (2027-01-01) — 보기 전용 ----------
  //   문의 글은 서버 nl_inq_talk (선생님께는 상담 내용만) · 상담 메모는 「선생님께 보임」을 켠 것만
  async function drawTalk(tBox, nBox, cid) {
    const [q, n] = await Promise.all([
      SB.rpc('nl_inq_talk', { p_child: cid }),
      SB.from('nl_child_notes').select('id, note_date, content').eq('child_id', cid).eq('th_show', true)
        .order('note_date', { ascending: false }).order('id', { ascending: false })
    ]);
    if (!document.body.contains(tBox)) return;
    const row = (d, t) => '<div style="background:#f5f7f4;border-radius:8px;padding:8px 11px;margin-top:5px;white-space:pre-wrap;word-break:break-all;line-height:1.6;">'
      + '<span style="color:#777;font-size:12.5px;">' + esc(d || '날짜 없음') + '</span>\n' + esc(t) + '</div>';
    if (q.error) tBox.innerHTML = '<div style="color:#999;margin-top:8px;">문의 때 적은 글을 불러오지 못했습니다.</div>';
    else if ((q.data || []).length) tBox.innerHTML = '<div style="margin-top:10px;font-size:13px;font-weight:600;color:#555;">문의 때 적은 글</div>'
      + q.data.map(x => row(x.inquiry_date, x.body)).join('');
    nBox.innerHTML = '<div style="margin-top:16px;font-weight:bold;">상담 메모</div>'
      + (n.error ? '<div style="color:#999;padding:4px 0;">상담 메모를 불러오지 못했습니다.</div>'
        : (n.data || []).length ? n.data.map(x => row(x.note_date, x.content)).join('')
        : '<div style="color:#999;padding:4px 0;">선생님께 전하는 상담 메모가 없습니다.</div>');
  }

  // ---------- 평가 일정 (2026-11-06) — 보기 전용 ----------
  //   날짜 · 시각 · 종류 · 개수(구성) · 상태 · 담당 · 취소 뺌
  //   선생님 계정은 서버 잠금대로 자기가 맡은 평가만 보임 (nl_evals_therapist_read)
  async function drawEvals(box, cid) {
    const [ev, ty, fe, th] = await Promise.all([
      SB.from('nl_evaluations').select('id, eval_date, eval_time, eval_type_id, item_cnt, fee, status, therapist_id')
        .eq('child_id', cid).neq('status', '취소').order('eval_date', { ascending: false }),
      SB.from('nl_eval_types').select('id, name'),
      SB.from('nl_eval_fees').select('name, amount, active'),
      SB.from('nl_therapists').select('id, name')
    ]);
    if (!document.getElementById('nlIntakeWrap')) return;
    if (ev.error) { box.innerHTML = '<div style="color:#999;">평가 일정을 불러오지 못했습니다.</div>'; return; }
    const list = ev.data || [];
    if (!list.length) { box.innerHTML = '<div style="color:#999;padding:4px 0;">잡힌 평가가 없습니다.</div>'; return; }
    const TN = {}; (ty.data || []).forEach(x => TN[x.id] = x.name || '');
    const HN = {}; (th.data || []).forEach(x => HN[x.id] = x.name || '');
    const feeOf = nm => { const f = (fe.data || []).find(x => x.active !== false && String(x.name || '').indexOf(nm) >= 0); return f ? Number(f.amount) : null; };
    const fJi = feeOf('지능'), fBy = feeOf('베일리');
    const wk = ['일', '월', '화', '수', '목', '금', '토'];
    const tm = t => { if (!t) return ''; const [h, m] = String(t).split(':').map(Number); return (h < 12 ? '오전 ' : '오후 ') + ((h % 12) || 12) + ':' + String(m).padStart(2, '0'); };
    const what = e => {
      const nm = TN[e.eval_type_id] || '평가', n = Number(e.item_cnt) || 1, fee = Number(e.fee);
      if (nm.indexOf('심리') >= 0) return n >= 2 ? '심리 + 지능' : (fJi != null && fee === fJi ? '지능평가' : nm);
      if (nm.indexOf('발달') >= 0 && n === 1 && ((fBy != null && fee === fBy) || fee === 250000))   /* 250,000 = 2026-12-28 전 베일리 금액 */ return nm + ' · 베일리';
      return nm + ' · ' + n + '개';
    };
    box.innerHTML = list.map(e => {
      const d = e.eval_date ? new Date(e.eval_date + 'T00:00:00') : null;
      const dt = d ? (d.getMonth() + 1) + '월 ' + d.getDate() + '일(' + wk[d.getDay()] + ')' : '날짜 미정';
      const stc = e.status === '완료' ? '#2e7d32' : '#b26a00';
      return '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;padding:7px 0;border-bottom:1px solid #eee;">'
        + '<span style="font-weight:600;">' + esc(dt) + (e.eval_time ? ' ' + esc(tm(e.eval_time)) : '') + '</span>'
        + '<span>' + esc(what(e)) + '</span>'
        + (e.therapist_id && HN[e.therapist_id] ? '<span style="color:#777;">' + esc(HN[e.therapist_id]) + ' 선생님</span>' : '')
        + '<span style="margin-left:auto;color:' + stc + ';font-weight:600;">' + esc(e.status || '예정') + '</span></div>';
    }).join('');
  }

  // ---------- 초기 상담지 (2026-10-08) — 보기 전용 ----------
  //   nl_intake_notes · nl_intake_answers — 표 잠금이 담당 아동 것만 내려준다
  const IK_AREAS = ['사회정서', '언어', '인지', '운동'];
  const IK_COL = { '가능': ['#EAF3DE', '#27500A'], '부분': ['#FAEEDA', '#854F0B'], '어려움': ['#FBE4DE', '#993C1D'] };
  function ikMonths(birth, at) {
    if (!birth) return null;
    const d = new Date(String(birth).slice(0, 10) + 'T00:00:00');
    const n = new Date(String(at || '').slice(0, 10) + 'T00:00:00');
    if (isNaN(d) || isNaN(n)) return null;
    let m = (n.getFullYear() - d.getFullYear()) * 12 + (n.getMonth() - d.getMonth());
    if (n.getDate() < d.getDate()) m--;
    return m < 0 ? null : m;
  }
  async function drawIntakeNotes(box, cid, birth) {
    const n = await SB.from('nl_intake_notes').select('*').eq('child_id', cid).order('consult_on', { ascending: false });
    if (!document.getElementById('nlIntakeWrap')) return;
    if (n.error) { box.innerHTML = '<div style="color:#999;">초기 상담지를 불러오지 못했습니다.</div>'; return; }
    const notes = n.data || [];
    if (!notes.length) { box.innerHTML = '<div style="color:#999;padding:4px 0;">적힌 초기 상담지가 없습니다.</div>'; return; }
    const formIds = Array.from(new Set(notes.map(x => x.form_id)));
    const [f, it, an, th] = await Promise.all([
      SB.from('nl_intake_forms').select('id, name').in('id', formIds),
      SB.from('nl_intake_items').select('*').in('form_id', formIds).order('sort_no'),
      SB.from('nl_intake_answers').select('note_id, item_id, choice, text_val').in('note_id', notes.map(x => x.id)),
      SB.from('nl_therapists').select('id, name')
    ]);
    if (!document.getElementById('nlIntakeWrap')) return;
    if (f.error || it.error || an.error) { box.innerHTML = '<div style="color:#999;">초기 상담지를 불러오지 못했습니다.</div>'; return; }
    const FN = {}; (f.data || []).forEach(x => FN[x.id] = String(x.name).replace(' 초기 상담지', ''));
    const TH = {}; ((th && th.data) || []).forEach(x => TH[x.id] = x.name);
    const ANS = {}; (an.data || []).forEach(a => { (ANS[a.note_id] = ANS[a.note_id] || {})[a.item_id] = a; });
    const pre = 'background:#f5f7f4;border-radius:8px;padding:8px 11px;margin-top:3px;white-space:pre-wrap;word-break:break-all;line-height:1.6;';
    box.innerHTML = notes.map((x, i) => {
      const A = ANS[x.id] || {};
      const items = (it.data || []).filter(q => q.form_id === x.form_id);
      const cnt = { '가능': 0, '부분': 0, '어려움': 0 };
      Object.keys(A).forEach(k => { if (A[k].choice) cnt[A[k].choice]++; });
      const who = x.source === '학부모' ? '학부모 작성' : x.source === '구글' ? '구글 자료' : '센터 작성';
      const cs = x.counselor_id ? TH[x.counselor_id] : x.counselor_name;
      const mo = ikMonths(birth, x.consult_on);
      let body = '';
      if (x.channel) body += '<div style="margin-top:8px;color:#777;font-size:12.5px;">유입경로 · ' + esc(x.channel) + '</div>';
      if (x.chief) body += '<div style="margin-top:8px;font-size:12.5px;color:#555;">주 호소문제</div><div style="' + pre + '">' + esc(x.chief) + '</div>';
      IK_AREAS.forEach(a => {
        const qs = items.filter(q => q.area === a && q.kind === '3단계');
        if (!qs.length) return;
        body += '<div style="margin-top:10px;font-weight:600;color:#B07A4A;font-size:13px;">' + esc(a) + '</div>';
        qs.forEach(q => {
          const c = (A[q.id] || {}).choice;
          const col = IK_COL[c];
          body += '<div style="display:flex;gap:8px;align-items:center;padding:4px 0;border-bottom:1px solid #f1eeea;font-size:13px;">'
            + '<span style="flex:1;line-height:1.5;">' + esc(q.question) + '</span>'
            + (col ? '<span style="white-space:nowrap;font-size:12px;font-weight:600;padding:2px 9px;border-radius:9px;background:'
                     + col[0] + ';color:' + col[1] + ';">' + esc(c) + '</span>'
                   : '<span style="color:#bbb;font-size:12px;">—</span>')
            + '</div>';
        });
      });
      items.filter(q => q.kind === '글').forEach(q => {
        const t = (A[q.id] || {}).text_val;
        if (!t) return;
        body += '<div style="margin-top:8px;font-size:12.5px;color:#555;">' + esc(q.question) + '</div><div style="' + pre + '">' + esc(t) + '</div>';
      });
      if (x.total_memo) body += '<div style="margin-top:8px;font-size:12.5px;color:#555;">종합 메모 및 추천 방향</div><div style="' + pre + '">' + esc(x.total_memo) + '</div>';
      return '<div style="border:1px solid #eee;border-radius:9px;margin-top:6px;">'
        + '<div style="display:flex;align-items:center;gap:8px;padding:7px 10px;flex-wrap:wrap;">'
        +   '<span style="flex:1;min-width:200px;">' + esc(x.consult_on || '날짜 없음') + ' · ' + esc(FN[x.form_id] || '')
        +     ' · ' + who + (cs ? ' · 상담 ' + esc(cs) : '')
        +     (mo != null ? ' <span style="color:#999;font-size:12px;">(' + mo + '개월)</span>' : '')
        +     (cnt['어려움'] ? ' · <span style="color:#993C1D;">어려움 ' + cnt['어려움'] + '</span>' : '')
        +     (cnt['부분'] ? ' · <span style="color:#854F0B;">부분 ' + cnt['부분'] + '</span>' : '')
        +   '</span>'
        +   '<button type="button" data-ikn="' + i + '" style="width:auto;margin:0;padding:6px 12px;border-radius:7px;'
        +     'border:1px solid #EFD5DF;background:#FBF0F4;color:#993556;font-size:13px;font-weight:600;cursor:pointer;">펼치기</button>'
        + '</div>'
        + '<div data-ikb="' + i + '" style="display:none;padding:0 12px 10px;">' + (body || '<div style="color:#999;">적힌 답이 없습니다.</div>') + '</div>'
        + '</div>';
    }).join('');
    box.querySelectorAll('[data-ikn]').forEach(b => b.onclick = () => {
      const el = box.querySelector('[data-ikb="' + b.dataset.ikn + '"]');
      const on = el.style.display === 'none';
      el.style.display = on ? 'block' : 'none';
      b.textContent = on ? '접기' : '펼치기';
    });
  }

  function canUse() { return window.nlIs ? window.nlIs('office', MEID) : (MEID === 8 || MEID === 19); }
  // 열어 본 기록 (2026-12-23 은정님) — 누가 · 언제 · 어느 아동. 화면에는 아무것도 안 나오고, 못 적어도 하던 일은 그대로
  //   같은 것을 30분 안에 다시 열면 한 줄 (서버 nl_view_log) · 보는 곳은 view-log.html (원장님만)
  function seen(cid, what) {
    try { if (SB && Number(cid)) SB.rpc('nl_view_log', { p_child: Number(cid), p_what: what }).then(() => {}, () => {}); } catch (e) {}
  }

  window.NLDocs = {
    init: function (sb, meId) { SB = sb; MEID = Number(meId) || null; },
    canUse: canUse,
    count: count,
    seen: seen,
    open: open,
    openIntake: openIntake,
    closeIntake: closeIntake,
    close: close
  };
})();
