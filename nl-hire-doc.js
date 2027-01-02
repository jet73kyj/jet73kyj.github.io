// 입사 전 개인정보동의서 서식 — 한 곳 (2027-01-02 은정님)
//   forms.html (빈 서식 인쇄 · 받은 동의서 PDF) 과 hire-sign.html (핸드폰 작성) 이 함께 씀
//   nlHireDoc() = 빈 서식 / nlHireDoc({name, rrn, birth, tel, date, sign}) = 채운 서식
function nlHireDoc(d) {
  d = d || null;
  const E = x => String(x == null ? '' : x).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const dm = x => { const m = String(x || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? [m[1], Number(m[2]), Number(m[3])] : null; };
  const SG = d && /^data:image\/png;base64,[A-Za-z0-9+\/]+=*$/.test(d.sign || '') ? '<img src="' + d.sign + '" alt="서명" style="position:absolute;right:-8px;top:50%;transform:translateY(-50%);height:44px;max-width:110px;object-fit:contain;">' : '';
  // 외국인등록번호는 뒤 첫 자리가 5~8
  const rr = d ? E(d.rrn) : '', fr = d && /^\d{6}-[5-8]/.test(d.rrn || '');
  const dd = d && dm(d.date), bd = d && dm(d.birth);
  // 입사 전 개인정보동의서 (2026-11-16 은정님) — 행정정보 공동이용 지침 [별지 제8호서식] 그대로
  //   대전 서구청이 발달재활 제공인력 채용 때 범죄경력 · 결격사유 확인 · 인쇄해서 받음 · 화면 글은 저장 안 함
  //   원본의 「우무」는 「유무」로 고침 · 주민등록번호 등 고유식별번호 칸은 늘 빈칸
  const sp = n => '&nbsp;'.repeat(n);
  const sig = (who, rows) => '<div style="display:flex;justify-content:flex-end;margin-top:8px;"><table class="sigt"><tr><td rowspan="' + rows.length + '" style="padding-right:14px;vertical-align:top;">' + who + '</td>'
    + rows.map((r, k) => (k ? '<tr>' : '') + '<td>' + r[0] + ' :</td><td style="width:' + (d ? 210 : 150) + 'px;position:relative;">' + (r[2] || '') + '</td><td style="color:#888;font-size:11px;">' + (r[1] || '') + '</td></tr>').join('') + '</table></div>';
  return '<div ' + (d ? 'class="hdoc"' : 'class="dsheet" id="dsHire"') + '><div class="dno">■ 행정정보 공동이용 지침 [별지 제8호서식]</div>'
    + '<h2>행정정보 공동이용 사전동의서</h2>'
    + '<div style="font-size:11px;margin:-6px 0 4px;">※ 색상이 어두운 난은 대상자(법정대리인)가 작성하지 않으며, [ &nbsp;]에는 해당되는 곳에 √표를 합니다.</div>'
    + '<table><colgroup><col style="width:42%"><col></colgroup>'
    + '<tr><th style="text-align:left;background:#d9d9d9;">접수번호</th><th style="text-align:left;background:#d9d9d9;">접수일시</th></tr>'
    + '<tr><td style="padding:10px 8px;">이용기관 명칭</td><td>대전광역시 서구청(노인장애인과)</td></tr>'
    + '<tr><td style="padding:10px 8px;">이용사무(이용목적)</td><td>발달재활서비스 제공인력 채용시<br>범죄사실 유무 및 결격사유 확인</td></tr>'
    + '<tr><td style="padding:10px 8px;">공동이용 행정정보 보유ㆍ이용 기간<div style="font-size:10.5px;">(주기적으로 정보를 조회하는 경우 조회 기간·주기 명시)</div></td>'
    +   '<td>채용심사시 1회 조회<br>(동의일로부터 채용 결격사유 확인 완료 시까지)</td></tr>'
    + '<tr><td style="padding:10px 8px;">행정정보 공동이용을 위해 제공하는 정보</td><td>성명, 생년월일, 전화번호, 고유식별번호</td></tr>'
    + '<tr><td style="padding:26px 8px;">공동이용 행정정보(첨부서류)</td><td>- 범죄경력 사실 조회 행정정보<br>- 결격사유 확인 행정정보</td></tr>'
    + '</table>'
    + '<div class="box" style="border-left:none;border-right:none;">본인은 위 사무의 처리를 위하여 「전자정부법」 제36조에 따른 행정정보의 공동이용을 통하여 이용기관의 업무처리담당자가 전자적으로 본인의 공동이용 행정정보(첨부서류)를 확인하는 것에 동의합니다.'
    +   '<div style="font-size:11px;margin-top:2px;">※ 행정정보의 공동이용에 대하여 동의하지 아니할 경우에도 불이익은 없으며, 동의하지 아니한 경우 본인이 해당 첨부서류를 직접 제출하여야 합니다.</div>'
    +   '<div style="margin-top:12px;">이용기관은 본인이 동의한 위 공동이용 행정정보를 확인하기 위해 「전자정부법 시행령」 제90조에 따라 주민등록번호, 여권번호, 운전면허의 면허번호 또는 외국인등록번호가 포함된 행정정보를 처리할 수 있습니다. 이용기관이 요청하는 경우 기재하여 주십시오.</div>'
    +   '<div style="margin-top:6px;">(필요시 기재) &nbsp;' + (d && !fr ? '[√]주민등록번호( ' + rr + ' )' : '[ &nbsp;]주민등록번호(' + sp(28) + ')') + ' &nbsp;[ &nbsp;]여권번호(' + sp(28) + ')<br>'
    +   sp(24) + '[ &nbsp;]운전면허의 면허번호(' + sp(20) + ') &nbsp;' + (d && fr ? '[√]외국인등록번호( ' + rr + ' )' : '[ &nbsp;]외국인등록번호(' + sp(20) + ')') + '</div>'
    +   '<div class="hsp"></div>'
    +   '<div style="text-align:right;margin-top:16px;">' + (dd ? dd[0] + '년 &nbsp;' + dd[1] + '월 &nbsp;' + dd[2] + '일' : '년' + sp(10) + '월' + sp(10) + '일') + '</div>'
    +   sig('대상자(본인)', [['성' + sp(4) + '명', '(서명 또는 인)', d ? E(d.name) + SG : ''], ['생년월일', '', bd ? bd[0] + '. ' + bd[1] + '. ' + bd[2] + '.' : ''], ['전화번호', '', d ? E(d.tel) : '']])
    +   '<div style="font-size:11px;margin-top:12px;">※ 14세 미만 아동인 경우 법정대리인의 동의가 필요합니다.(법정대리인의 동의가 필요 없는 경우에는 생략이 가능합니다.)</div>'
    +   sig('법정대리인', [['성' + sp(4) + '명', '(서명 또는 인)'], ['전화번호']])
    +   '<div style="font-size:15px;font-weight:700;margin-top:10px;">대전광역시 서구청장 <span style="font-size:12px;font-weight:normal;">귀하</span></div>'
    + '</div></div>';
}

// 채운 서식 모양 — A4 안쪽 186 × 273mm (96dpi 로 703 × 1032px)
const NL_HIRE_CSS = '.hdoc{box-sizing:border-box;width:703px;min-height:1030px;display:flex;flex-direction:column;background:#fff;color:#111;font-family:"Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR",sans-serif;font-size:13.5px;line-height:1.5;text-align:left}'
  + '.hdoc *{box-sizing:border-box}.hdoc .dno{font-size:12px;margin-bottom:4px}.hdoc h2{text-align:center;font-size:23px;margin:6px 0 14px;color:#111;font-weight:700}'
  + '.hdoc table{width:100%;border-collapse:collapse;font-size:13.5px}.hdoc th,.hdoc td{border:1px solid #333;vertical-align:middle;color:#111}.hdoc>table th{padding:7px 8px;font-weight:normal}'
  + '.hdoc>table td{padding:15px 10px!important;line-height:1.6}.hdoc>table tr:last-child td{padding:30px 10px!important}'
  + '.hdoc .box{flex:1;margin:0;border-radius:0;display:flex;flex-direction:column;border:1px solid #333;border-width:1px 0;padding:10px 8px 4px;line-height:1.75}.hdoc .box>div{margin-top:10px!important}.hdoc .hsp{flex:1}'
  + '.hdoc table.sigt{width:auto}.hdoc table.sigt td{border:none;padding:5px 6px;white-space:nowrap}';
function nlHireCss() { if (document.getElementById('nlHireCss')) return; const s = document.createElement('style'); s.id = 'nlHireCss'; s.textContent = NL_HIRE_CSS; document.head.appendChild(s); }
// 채운 서식 → A4 한 장 PDF (jsPDF)
async function nlHirePdf(d) {
  const load = u => new Promise((ok, no) => { const sc = document.createElement('script'); sc.src = 'https://cdnjs.cloudflare.com/ajax/libs/' + u; sc.onload = ok; sc.onerror = () => no(new Error('PDF 도구를 불러오지 못했습니다')); document.head.appendChild(sc); });
  if (!window.html2canvas) await load('html2canvas/1.4.1/html2canvas.min.js');
  if (!window.jspdf) await load('jspdf/2.5.1/jspdf.umd.min.js');
  nlHireCss();
  const w = document.createElement('div'); w.style.cssText = 'position:absolute;left:0;top:0;width:703px;z-index:-1;background:#fff'; w.innerHTML = nlHireDoc(d); document.body.appendChild(w);
  const y = window.scrollY; window.scrollTo(0, 0);
  try {
    await Promise.all([...w.querySelectorAll('img')].map(i => i.decode().catch(() => {})));
    const el = w.firstElementChild, cv = await html2canvas(el, { scale: 2.5, backgroundColor: '#ffffff', scrollX: 0, scrollY: 0 });
    // A4 한 장 안에 (186 × 273mm) — 길면 비율대로 줄임
    const k = Math.min(186 / cv.width, 273 / cv.height), W = cv.width * k, P = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' });
    P.addImage(cv.toDataURL('image/jpeg', 0.95), 'JPEG', (210 - W) / 2, 12, W, cv.height * k);
    return P;
  } finally { w.remove(); window.scrollTo(0, y); }
}
