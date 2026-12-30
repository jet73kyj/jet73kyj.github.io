// 퇴사한 선생님의 퇴사 뒤 남은 보강이 있으면 대표(8번)에게 알림을 넣는다 (2026-12-30 은정님)
// 매일 아침 10시(한국) — .github/workflows/leave-makeup-alert.yml · 열쇠는 SUPABASE_SERVICE_KEY 만 사용
const SB_URL = 'https://mrezaqgfyvgdtukzkidb.supabase.co';
const BOSS = 8;
const KEY = process.env.SUPABASE_SERVICE_KEY;
if (!KEY) { console.error('SUPABASE_SERVICE_KEY 가 없습니다.'); process.exit(1); }
const H = KEY.startsWith('eyJ') ? { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' } : { apikey: KEY, 'Content-Type': 'application/json' };
const kst = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' });
const get = async (q) => { const r = await fetch(`${SB_URL}/rest/v1/${q}`, { headers: H }); const j = await r.json(); if (!Array.isArray(j)) throw new Error(JSON.stringify(j)); return j; };

const today = kst();
const leavers = await get(`nl_therapists?select=id,name,left_on&left_on=not.is.null`);
const out = [];
for (const t of leavers) {
  if (String(t.left_on) >= today) continue;            // 퇴사일 당일까지는 일하는 날 (2026-12-23 규칙)
  const mk = await get(`nl_sessions?select=id,plan_date,start_time,child_id,status,makeup_for&therapist_id=eq.${t.id}&plan_date=gt.${t.left_on}&makeup_for=not.is.null&status=in.(예정,보강)&order=plan_date`);
  if (!mk.length) continue;
  const kids = await get(`nl_children?select=id,name&id=in.(${[...new Set(mk.map(x => x.child_id))].join(',')})`);
  const nm = Object.fromEntries(kids.map(k => [k.id, k.name]));
  for (const x of mk) out.push({ t, x, name: nm[x.child_id] || `${x.child_id}번` });
}
console.log(`퇴사 뒤 남은 보강 ${out.length}건`);
if (!out.length) process.exit(0);

// 같은 날 같은 보강은 두 번 알리지 않는다
const sent = await get(`nl_alerts?select=body&to_therapist_id=eq.${BOSS}&kind=eq.퇴사보강남음&created_at=gte.${today}T00:00:00%2B09:00`);
const seen = new Set(sent.map(x => x.body));
const rows = out.map(({ t, x, name }) => ({
  to_therapist_id: BOSS, kind: '퇴사보강남음', child_id: x.child_id, when_date: x.plan_date,
  body: `${t.name} 선생님(퇴사) 뒤 남은 보강 · ${name} · ${x.plan_date} ${String(x.start_time).slice(0,5)} — 후임 선생님께 넘겨 주세요`,
})).filter(r => !seen.has(r.body));
console.log(`새로 알릴 것 ${rows.length}건`);
if (!rows.length) process.exit(0);

const r = await fetch(`${SB_URL}/rest/v1/nl_alerts`, { method: 'POST', headers: { ...H, Prefer: 'return=minimal' }, body: JSON.stringify(rows) });
if (!r.ok) { console.error('알림 넣기 실패', r.status, await r.text()); process.exit(1); }
console.log('알림을 넣었습니다.');
