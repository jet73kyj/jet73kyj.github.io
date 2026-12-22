// 교육비 납입증명서 (소득공제) — 셈과 서식은 이 파일 한 곳 (2026-12-22)
//   쓰는 화면: 납부 계산(billing-new.html) 「소득공제」 · 소득공제 발행 리스트(deduct-list.html)
//   금액 = 그해에 실제로 낸 돈 (카드 + 계좌 · 낸 날 기준). 납부 금액은 이미 정부 지원금을 뺀 돈이라 또 빼지 않는다
(function () {
  const CENTER = {
    name: '자라는 나무',
    biz:  '314-82-75463',
    addr: '대전광역시 서구 문정로 22, 10층 (탄방동 충렬공회관)'
  };
  const CSS = `
  .dcover { position:fixed; inset:0; background:rgba(0,0,0,.45); z-index:900; display:flex; align-items:flex-start;
            justify-content:center; padding:20px; overflow:auto; }
  .dwin { background:#fff; border-radius:10px; width:100%; max-width:760px; }
  .dbody { padding:26px 30px; }
  .dfoot { padding:12px 18px; border-top:1px solid #e8ebe4; display:flex; gap:8px; justify-content:flex-end; }
  .dtitle { text-align:center; font-size:19px; font-weight:700; letter-spacing:.35em; border:1px solid #333; padding:14px; margin-bottom:16px; }
  .dsec { background:#F8F1E8; font-weight:600; font-size:13px; border:1px solid #333; border-bottom:none; padding:6px 9px; }
  table.dt { width:100%; border-collapse:collapse; font-size:13px; margin-bottom:14px; }
  table.dt th, table.dt td { border:1px solid #333; padding:7px 9px; }
  table.dt th { background:#f7f8f5; font-weight:600; text-align:left; white-space:nowrap; }
  table.dt td.num { text-align:right; }
  table.dt tr.sum td, table.dt tr.sum th { background:#fdf6e3; font-weight:700; }
  .dnote { font-size:11.5px; color:#5a6156; line-height:1.7; margin-bottom:14px; }
  .dsign { font-size:13px; line-height:2.1; margin-top:18px; }
  .dsign .r { text-align:right; }
  @media print {
    body > *:not(.dcover) { display:none !important; }
    .dcover { position:static; background:none; padding:0; display:block; overflow:visible; }
    .dwin { max-width:none; border-radius:0; }
    .dfoot { display:none !important; }
  }`;
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function jumin6(b) {
    const t = String(b || '').replace(/[^0-9]/g, '');
    return t.length >= 8 ? t.slice(2, 8) + '-' : '';
  }
  async function all(mk) {
    const out = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await mk().range(from, from + 999);
      if (error) throw error;
      out.push.apply(out, data || []);
      if (!data || data.length < 1000) return out;
    }
  }

  // 그해에 낸 돈 — { 아동번호: { mon:{1..12}, gross, unpaid } }. childId 를 주면 그 아동만
  async function load(sb, yr, childId) {
    yr = String(yr);
    // 낸 날과 몫인 달의 해가 다를 수 있어 앞뒤 한 해까지 읽는다
    const a = (Number(yr) - 1) + '-01', b = (Number(yr) + 1) + '-12';
    const one = q => childId ? q.eq('child_id', childId) : q;
    const pays = await all(() => one(sb.from('nl_payments').select('id, child_id, month_key, amount, support_type_id, paid_on')
      .gte('month_key', a).lte('month_key', b)).order('id'));
    const lines = await all(() => one(sb.from('nl_pay_lines').select('child_id, month_key, seq, amount, paid_on')
      .gte('month_key', a).lte('month_key', b)).order('month_key').order('child_id').order('seq'));
    const out = {};
    const add = (cid, mk, on, amt) => {
      if (!on || String(on).slice(0, 4) !== yr || !amt) return;
      const g = out[cid] = out[cid] || { mon: {}, gross: 0, unpaid: 0 };
      // 몫인 달이 다른 해이면 낸 달 칸에 적는다
      const m = Number(String(String(mk).slice(0, 4) === yr ? mk : on).slice(5, 7));
      g.mon[m] = (g.mon[m] || 0) + amt; g.gross += amt;
    };
    const base = {}, got = {}, un = {};
    pays.forEach(p => {
      const amt = Number(p.amount) || 0, k = p.child_id + '|' + p.month_key;
      if (!p.paid_on) { if (String(p.month_key).slice(0, 4) === yr) un[k] = (un[k] || 0) + (Number(p.support_type_id) === 2 ? 0 : amt); }
      if (!p.paid_on) { if (Number(p.support_type_id) === 2 && String(p.month_key).slice(0, 4) === yr) un[k + '|2'] = amt; return; }
      if (Number(p.support_type_id) !== 2) base[k] = (base[k] || 0) + amt;
      add(p.child_id, p.month_key, p.paid_on, amt);
    });
    // 받은 줄 합이 납부 줄 합보다 크면 그만큼 더한다 — 더 받은 돈(다음 달 이월) · 일부 받은 돈 (현금영수증과 같은 셈)
    lines.forEach(l => { if (l.paid_on && Number(l.amount) > 0) (got[l.child_id + '|' + l.month_key] = got[l.child_id + '|' + l.month_key] || []).push(l); });
    Object.keys(got).forEach(k => {
      let d = got[k].reduce((t, l) => t + Number(l.amount), 0) - (base[k] || 0);
      if (d > 0 && un[k]) un[k] = Math.max(0, un[k] - d);
      const [cid, mk] = k.split('|');
      got[k].slice().sort((x, z) => String(z.paid_on).localeCompare(String(x.paid_on))).forEach(l => {
        if (d <= 0) return;
        const t = Math.min(d, Number(l.amount)); d -= t;
        add(cid, mk, l.paid_on, t);
      });
    });
    Object.keys(un).forEach(k => { const cid = k.split('|')[0]; if (un[k] > 0 && out[cid]) out[cid].unpaid += un[k]; });
    return out;
  }

  function html(c, yr, g) {
    const mon = g.mon, gross = g.gross;
    const cell = m => (mon[m] ? mon[m].toLocaleString() : '');
    let payRows = '';
    for (let i = 1; i <= 6; i++) {
      const j = i + 6;
      payRows += '<tr>'
        + '<th>' + String(i).padStart(2, '0') + ' 월</th>'
        + '<td class="num">' + cell(i) + ' 원</td>'
        + '<th>' + String(j).padStart(2, '0') + ' 월</th>'
        + '<td class="num">' + cell(j) + ' 원</td></tr>';
    }
    return (
      '<div class="dbody">'
    + '<div class="dtitle">' + yr + '년 교육비 납입증명서</div>'

    + '<div class="dsec">1. 신청인</div>'
    + '<table class="dt">'
    + '<tr><th style="width:15%">① 성 명</th><td style="width:35%"></td>'
    +     '<th style="width:22%">② 주민등록번호<br>(납세번호)</th><td></td></tr>'
    + '<tr><th>③ 주 소</th><td colspan="3"></td></tr>'
    + '<tr><th rowspan="2">대상<br>학생</th>'
    +     '<td>④ 성 명: <b>' + esc(c.name) + '</b></td>'
    +     '<th>주민등록번호</th><td>' + jumin6(c.birth) + '</td></tr>'
    + '<tr><td>⑥ 주 소</td><td colspan="2">⑦ 관계: <b>자녀</b></td></tr>'
    + '</table>'

    + '<div class="dsec">2. 교육기관</div>'
    + '<table class="dt">'
    + '<tr><th style="width:15%">⑧ 기관명</th><td style="width:35%"><b>' + CENTER.name + '</b></td>'
    +     '<th style="width:22%">⑨ 사업자등록번호</th><td><b>' + CENTER.biz + '</b></td></tr>'
    + '<tr><th>⑩ 소재지</th><td colspan="2">' + CENTER.addr + '</td>'
    +     '<th>⑪ 전화<br>팩스</th></tr>'
    + '</table>'

    + '<div class="dsec">3. 수강료 납입금액</div>'
    + '<table class="dt">'
    + '<tr><th>납부 월</th><th>납부금액</th><th>납부 월</th><th>납부금액</th></tr>'
    + payRows
    + '<tr class="sum"><th colspan="2" style="text-align:center;">연간합계액</th>'
    +     '<td class="num">' + gross.toLocaleString() + ' 원</td>'
    +     '<td style="text-align:center;">용도: 제출용</td></tr>'
    + '</table>'

    + '<div class="dnote">※ 정부 지원금을 뺀, 보호자가 실제로 납부한 금액입니다.</div>'

    + '<div class="dnote">소득세법 제52조 및 소득세법시행령 제113조 제1항의 규정에 의하여 '
    + '위와 같이 교육비를 납부하였음을 증명하여 주시기 바랍니다.</div>'
    + '<div class="dsign"><div class="r">' + yr + ' 년 &nbsp;&nbsp; 월 &nbsp;&nbsp; 일</div>'
    + '<div class="r">신 청 인 &nbsp;&nbsp;&nbsp;&nbsp; (서명 또는 날인)</div></div>'

    + '<div class="dnote" style="margin-top:16px;">위와 같이 교육비를 납입하였음을 증명합니다.</div>'
    + '<div class="dsign"><div class="r">' + yr + ' 년 &nbsp;&nbsp; 월 &nbsp;&nbsp; 일</div>'
    + '<div class="r" style="font-size:15px;font-weight:600;letter-spacing:.3em;">'
    + CENTER.name + ' &nbsp;[직인]</div></div>'
    + '</div>'
    + '<div class="dfoot">'
    + '<button class="dclose" type="button">닫기</button>'
    + '<button class="dprint" type="button">인쇄 · PDF</button></div>'
    );
  }

  // 증명서 창을 연다. opt.onPrint — 「인쇄 · PDF」를 누른 뒤 부른다
  async function open(sb, c, yr, opt) {
    yr = String(yr); opt = opt || {};
    if (!document.getElementById('nlDeductCss')) {
      const st = document.createElement('style'); st.id = 'nlDeductCss'; st.textContent = CSS; document.head.appendChild(st);
    }
    const old = document.querySelector('.dcover'); if (old) old.remove();
    const cover = document.createElement('div');
    cover.className = 'dcover';
    cover.innerHTML = '<div class="dwin"><div class="dbody">불러오는 중...</div></div>';
    document.body.appendChild(cover);
    let g = null;
    cover.addEventListener('click', e => {
      if (e.target === cover || e.target.classList.contains('dclose')) { cover.remove(); return; }
      if (e.target.classList.contains('dprint')) {
        // PDF 파일 이름이 「2026년 교육비납입증명서 홍길동」이 되게 인쇄하는 동안만 제목을 바꾼다
        const t = document.title; document.title = yr + '년 교육비납입증명서 ' + c.name;
        try { window.print(); } finally { document.title = t; }
        if (opt.onPrint) opt.onPrint(g.gross);
      }
    });
    try {
      g = (await load(sb, yr, c.id))[c.id] || { mon: {}, gross: 0, unpaid: 0 };
    } catch (e) {
      cover.querySelector('.dbody').textContent = '납부 기록을 읽지 못했습니다. ' + (e.message || e);
      return;
    }
    cover.querySelector('.dwin').innerHTML = html(c, yr, g);
  }

  window.NLDeduct = { load, open };
})();
