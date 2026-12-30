// 네이버 블로그 새 글을 소식(nl_news)에 자동으로 넣는다 (2026-12-30 은정님 · 확인 없이 바로 올림)
// 실행: 매일 아침 9시(한국) — .github/workflows/naver-blog-sync.yml
// 열쇠는 GitHub 비밀값 SUPABASE_SERVICE_KEY 에만 둔다 (파일에는 적지 않음)
const BLOG_ID = 'gt1889';
const SB_URL = 'https://mrezaqgfyvgdtukzkidb.supabase.co';
const KEY = process.env.SUPABASE_SERVICE_KEY;
if (!KEY) { console.error('SUPABASE_SERVICE_KEY 가 없습니다.'); process.exit(1); }

const dec = s => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&amp;/g, '&').replace(/&lt;/g, '<')
                  .replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").trim();
const kst = d => new Date(d).toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' });

const xml = await (await fetch(`https://rss.blog.naver.com/${BLOG_ID}.xml`)).text();
const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].slice(0, 30).map(m => {
  const b = m[1];
  const pick = tag => { const r = b.match(new RegExp(`<${tag}>([\\s\\S]*?)<\\/${tag}>`)); return r ? dec(r[1]) : ''; };
  const desc = pick('description').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  return { title: pick('title'), url: pick('link').split('?')[0], pub: pick('pubDate'), desc };
}).filter(x => x.title && x.url);

// 새 형식 키(sb_secret_…)는 apikey 머리글만 쓴다 (Bearer 로 보내면 거절될 수 있음)
const MODE = process.env.MODE || 'sync';
const H = KEY.startsWith('eyJ') ? { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' } : { apikey: KEY, 'Content-Type': 'application/json' };

// 정리 모드 (2026-12-30 은정님): 자동으로 들어온 블로그 글 중 올린 날이 2개월 넘은 것만 지운다
//   조건 — kind 블로그 · staff_id 없음(자동 등록) · from_date 가 2개월 전보다 오래됨. 직원이 직접 쓴 글은 안 건드림
if (MODE === 'cleanup') {
  const d = new Date(); d.setMonth(d.getMonth() - 2);
  const cut = d.toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' });
  const r = await fetch(`${SB_URL}/rest/v1/nl_news?kind=eq.블로그&staff_id=is.null&from_date=lt.${cut}`,
    { method: 'DELETE', headers: { ...H, Prefer: 'return=representation' } });
  const gone = await r.json();
  if (!r.ok || !Array.isArray(gone)) { console.error('지우기 실패', r.status, JSON.stringify(gone)); process.exit(1); }
  console.log(`기준일 ${cut} 이전 자동 등록 글 ${gone.length}개를 지웠습니다.`);
  process.exit(0);
}
const have = await (await fetch(`${SB_URL}/rest/v1/nl_news?select=url&kind=eq.블로그`, { headers: H })).json();
if (!Array.isArray(have)) { console.error('기존 글 조회 실패', have); process.exit(1); }
const seen = new Set(have.map(x => (x.url || '').split('?')[0]));

const rows = items.filter(x => !seen.has(x.url)).map(x => ({
  kind: '블로그', title: x.title, url: x.url, body: x.desc ? x.desc.slice(0, 150) : null,
  from_date: kst(x.pub), to_date: null, pinned: false, staff_id: null,
}));
console.log(`피드 ${items.length}개 · 새 글 ${rows.length}개`);
if (!rows.length) process.exit(0);

const r = await fetch(`${SB_URL}/rest/v1/nl_news`, { method: 'POST', headers: { ...H, Prefer: 'return=minimal' }, body: JSON.stringify(rows) });
if (!r.ok) { console.error('넣기 실패', r.status, await r.text()); process.exit(1); }
console.log('넣었습니다:', rows.map(x => x.title).join(' / '));
