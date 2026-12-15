/* 학부모 모니터링 설문 (품질평가 C3.3 · 양식 28호 바탕 · 2026-12-15)
   문항은 여기 한 곳 — 학부모 앱(parent.html) · 링크 설문(survey.html) · 품질평가 결과 정리(quality.html)가 함께 씀
   답은 { 열쇠: 값 } 한 덩어리로 서버에 저장 (누가 답했는지는 저장하지 않음)
   ★ 문항을 바꾸면 VER 를 올릴 것 — 지난 응답의 열쇠가 바뀌면 결과 정리가 어긋난다 */
window.NLSurvey = (function () {
  const VER = 'v1';
  const S5 = ['매우 그렇다', '약간 그렇다', '보통이다', '거의 그렇지 않다', '전혀 그렇지 않다'];
  const YN = ['예', '아니오'];
  const QS = [
    { sec: '기본 정보' },
    { k: 'svc', g: '공통', lb: '이용 서비스', t: '아이가 받고 있는 수업을 모두 골라 주세요', o: ['언어', '감각통합', '놀이', '미술', '음악', '인지', '심리', '운동', '기타'], multi: true },
    { k: 'period', g: '공통', lb: '서비스 이용기간', t: '우리 센터를 이용한 기간은 얼마나 되나요?', o: ['6개월 미만', '6개월~1년 미만', '1년~2년 미만', '2년 이상'] },
    { k: 'route', g: '공통', lb: '기관 인지경로', t: '우리 센터를 어떻게 알게 되셨나요?', o: ['인터넷 검색/SNS', '블로그/카페', '주변 이웃/지인 소개', '이용 경험자 추천', '시·군·구 안내', '기타'] },
    { sec: '서비스 안내' },
    { k: 'explain', g: '서비스 적정성', lb: '서비스 이용 설명', t: '서비스 내용 · 계약 · 본인부담금에 대해 충분한 설명을 들으셨나요?', o: S5, score: true },
    { k: 'pretest', g: '서비스 적정성', lb: '사전 상담/평가', t: '수업을 시작하기 전에 상담과 평가(검사)를 받으셨나요?', o: YN },
    { k: 'voucher', g: '서비스 적정성', lb: '바우처 카드 보호자 소지, 매회 결제', t: '바우처 카드는 보호자가 가지고 계시고, 수업 때마다 결제하시나요?', o: YN },
    { k: 'selfpay', g: '서비스 적정성', lb: '본인부담금 안내 이해', t: '본인부담금은 먼저 내는 것이라는 안내를 받고 이해하셨나요?', o: YN },
    { sec: '선생님과 수업' },
    { k: 'fit', g: '서비스 만족도', lb: '필요한 서비스 제공', t: '선생님은 아이에게 필요한 수업을 알맞게 해 주셨나요?', o: S5, score: true },
    { k: 'expert', g: '서비스 만족도', lb: '제공인력 전문성', t: '선생님은 수업에 필요한 지식과 전문성을 갖추고 계셨나요?', o: S5, score: true },
    { k: 'kind', g: '서비스 만족도', lb: '제공인력 친절도', t: '선생님은 친절하셨나요?', o: S5, score: true },
    { k: 'time', g: '서비스 적정성', lb: '서비스 제공일정 준수', t: '약속한 날짜와 시간을 잘 지켰나요? (수업 시간을 다 채웠나요?)', o: S5, score: true },
    { sec: '센터 환경' },
    { k: 'place', g: '서비스 만족도', lb: '시설 환경', t: '수업하는 공간(시설 환경)에 만족하시나요?', o: S5, score: true },
    { k: 'tool', g: '서비스 만족도', lb: '교재/교구', t: '수업에 쓰는 교재 · 교구에 만족하시나요?', o: S5, score: true },
    { k: 'solve', g: '서비스 적정성', lb: '불편 사항 해결 노력', t: '불편한 점이 있을 때 센터가 해결하려고 노력했나요?', o: S5.concat(['불편한 점이 없었다']), score: true },
    { sec: '전체' },
    { k: 'help', g: '서비스 만족도', lb: '서비스 제공 효과성', t: '수업이 아이에게 도움이 되었나요?', o: S5, score: true },
    { k: 'recommend', g: '서비스 만족도', lb: '추천 의향', t: '다른 분께 우리 센터 선생님을 추천하실 마음이 있으신가요?', o: S5, score: true },
    { k: 'overall', g: '서비스 만족도', lb: '전반적 만족도', t: '여러 가지를 생각할 때 우리 센터에 전반적으로 만족하시나요?', o: S5, score: true },
    { sec: '의견' },
    { k: 'good', lb: '가장 만족한 점', t: '가장 만족하셨던 점을 적어 주세요 (선택)', text: true },
    { k: 'wish', lb: '바라는 점', t: '불편했던 점이나 바라는 점을 적어 주세요 (선택)', text: true }
  ];
  const esc = v => String(v == null ? '' : v).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const CSS = '.nlsv{font-family:-apple-system,"Malgun Gothic",sans-serif;color:#2F2926}'
    + '.nlsv .sv-sec{font-size:14px;font-weight:600;color:#B07A4A;margin:18px 0 6px;padding-bottom:6px;border-bottom:2px solid #F0E4D6}'
    + '.nlsv .sv-q{padding:11px 0;border-bottom:1px solid #ECE8E3}.nlsv .sv-t{font-size:14.5px;line-height:1.6;margin-bottom:8px}'
    + '.nlsv .sv-t.miss{color:#B3261E}.nlsv .sv-n{color:#A39C95;margin-right:4px}'
    + '.nlsv .sv-o{display:flex;flex-wrap:wrap;gap:6px}'
    + '.nlsv .sv-o button{flex:1 1 auto;min-width:30%;font:inherit;font-size:14px;padding:10px 8px;border-radius:8px;border:1px solid #E2DCD5;background:#fff;color:#5F5E5A;cursor:pointer;margin:0;width:auto}'
    + '.nlsv .sv-o button.on{background:#B07A4A;border-color:#B07A4A;color:#fff;font-weight:500}'
    + '.nlsv textarea{width:100%;box-sizing:border-box;font:inherit;font-size:15px;padding:10px 12px;border:1px solid #E2DCD5;border-radius:8px;min-height:76px;line-height:1.6}'
    + '.nlsv .sv-send{width:100%;font:inherit;font-size:16px;font-weight:600;padding:14px;border-radius:10px;border:none;background:#B07A4A;color:#fff;cursor:pointer;margin-top:16px}'
    + '.nlsv .sv-send:disabled{background:#C9C3BC}.nlsv .sv-msg{font-size:14px;color:#993C1D;margin-top:8px;white-space:pre-wrap}';
  function css() { if (document.getElementById('nlsvcss')) return; const s = document.createElement('style'); s.id = 'nlsvcss'; s.textContent = CSS; document.head.appendChild(s); }

  // el 안에 설문을 그린다 · onSubmit(답) 은 성공하면 true, 실패하면 오류 글을 돌려준다
  function render(el, onSubmit) {
    css();
    const A = {}; let n = 0;
    let h = '<div class="nlsv">';
    QS.forEach(q => {
      if (q.sec) { h += '<div class="sv-sec">' + esc(q.sec) + '</div>'; return; }
      n++;
      h += '<div class="sv-q" data-k="' + q.k + '"><div class="sv-t"><span class="sv-n">' + n + '.</span>' + esc(q.t) + (q.multi ? ' <span class="sv-n">(여럿 고름)</span>' : '') + '</div>';
      h += q.text ? '<textarea maxlength="500" data-k="' + q.k + '"></textarea>'
        : '<div class="sv-o">' + q.o.map(o => '<button type="button" data-v="' + esc(o) + '">' + esc(o) + '</button>').join('') + '</div>';
      h += '</div>';
    });
    h += '<button type="button" class="sv-send">보내기</button><div class="sv-msg"></div></div>';
    el.innerHTML = h;
    el.querySelectorAll('.sv-q').forEach(d => {
      const q = QS.find(x => x.k === d.dataset.k);
      d.querySelectorAll('.sv-o button').forEach(b => b.onclick = () => {
        if (q.multi) { b.classList.toggle('on'); A[q.k] = [...d.querySelectorAll('button.on')].map(x => x.dataset.v); }
        else { d.querySelectorAll('button').forEach(x => x.classList.remove('on')); b.classList.add('on'); A[q.k] = b.dataset.v; }
        d.querySelector('.sv-t').classList.remove('miss');
      });
    });
    const send = el.querySelector('.sv-send'), msg = el.querySelector('.sv-msg');
    send.onclick = async () => {
      msg.textContent = '';
      el.querySelectorAll('textarea').forEach(t => { const v = t.value.trim(); if (v) A[t.dataset.k] = v; else delete A[t.dataset.k]; });
      const miss = QS.filter(q => q.k && !q.text && !(q.multi ? (A[q.k] || []).length : A[q.k]));
      if (miss.length) {
        miss.forEach(q => el.querySelector('.sv-q[data-k="' + q.k + '"] .sv-t').classList.add('miss'));
        msg.textContent = '빨간 글씨 문항 ' + miss.length + '개를 골라 주세요';
        el.querySelector('.sv-q[data-k="' + miss[0].k + '"]').scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
      send.disabled = true; send.textContent = '보내는 중…';
      const r = await onSubmit(Object.assign({ _v: VER }, A));
      if (r !== true) { send.disabled = false; send.textContent = '보내기'; msg.textContent = r || '보내지 못했습니다. 잠시 뒤 다시 눌러 주세요'; }
    };
  }

  // 응답 목록 → 결과보고서 「조사 결과(요약)」 글 ([구분] · 내용: 보기 n명(%) …)
  function summary(list) {
    const N = list.length; if (!N) return { result: '', good: [], wish: [] };
    const pct = c => Math.round(c * 1000 / N) / 10;
    const groups = ['공통', '서비스 만족도', '서비스 적정성'];
    const lines = [];
    groups.forEach(g => {
      const qs = QS.filter(q => q.g === g); if (!qs.length) return;
      lines.push('[' + g + ']');
      qs.forEach(q => {
        const cnt = {}; let sum = 0, sc = 0;
        list.forEach(a => { const v = a[q.k]; (Array.isArray(v) ? v : (v == null ? [] : [v])).forEach(x => { cnt[x] = (cnt[x] || 0) + 1; });
          if (q.score) { const i = S5.indexOf(v); if (i >= 0) { sum += 5 - i; sc++; } } });
        const parts = q.o.filter(o => cnt[o]).map(o => o + ' ' + cnt[o] + '명(' + pct(cnt[o]) + '%)');
        if (q.score && sc) parts.push('평균 ' + (Math.round(sum * 100 / sc) / 100) + '점');
        lines.push('· ' + q.lb + ': ' + (parts.join(' · ') || '응답 없음'));
      });
    });
    return { result: lines.join('\n'), good: list.map(a => a.good).filter(Boolean), wish: list.map(a => a.wish).filter(Boolean) };
  }
  return { VER, QS, render, summary, esc };
})();
