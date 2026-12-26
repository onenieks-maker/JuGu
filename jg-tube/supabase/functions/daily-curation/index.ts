// ═══════════════════════════════════════════════════════════════════════════
// JG:TUBE · Edge Function — daily-curation
//   · '오늘의 추천 영상 20편'을 하루 1회 자동 편성해 daily_curation 에 캐시한다.
//   · 가중치 모델: 기존 관심 분야 30% · 시청 완료율 25% · 좋아요/저장 20% · 최근 관심사 15% · 새로운 분야 탐색 10%
//   · 영상 풀이 부족하면 youtube-search 함수를 최대 2회 호출해 보충한다(캐시·할당량 가드 내장).
//   · 결과는 daily_curation(하루 1회) + user_weights(학습된 카테고리 가중치) 에 저장한다.
//   · 자동 주입 env: SUPABASE_URL · SUPABASE_SERVICE_ROLE_KEY / 프로젝트 Secret: YOUTUBE_API_KEY
// ═══════════════════════════════════════════════════════════════════════════

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json; charset=utf-8' } });

const CATEGORIES = ['hiphop', 'ai', 'env', 'cinema', 'travel', 'sports'];
const DEFAULT_SEED: Record<string, number> = { hiphop: 0.20, ai: 0.20, env: 0.15, cinema: 0.20, travel: 0.15, sports: 0.10 };
const FACTOR_WEIGHTS = { interest: 30, completion: 25, feedback: 20, recent: 15, explore: 10 };
const MODEL_VERSION = 'v1.0';
const TARGET_COUNT = 20;
const MAX_PER_CATEGORY = 5;
const RECENT_DAYS = 14;
const QUERY_BANK: Record<string, string[]> = {
  hiphop: ['hip hop rap official music video', 'korean hip hop rap mv', 'classic hip hop hits'],
  ai: ['artificial intelligence explained', 'AGI future technology documentary', 'AI robotics breakthrough'],
  env: ['wastewater treatment plant engineering', 'environmental engineering explained', 'climate change energy transition'],
  cinema: ['official movie trailer 4K', 'film analysis cinema', 'sci-fi movie trailer official'],
  travel: ['travel 4K scenic relaxation', 'walking tour city 4K', 'exploration travel documentary'],
  sports: ['sports highlights official', 'olympic games final highlights', 'football soccer highlights'],
};

function envOr(name: string, fallback = ''): string {
  try { return Deno.env.get(name) || fallback; } catch (_e) { return fallback; }
}
const SB_URL = envOr('SUPABASE_URL');
const SRK = envOr('SUPABASE_SERVICE_ROLE_KEY');

function svcHeaders(extra: Record<string, string> = {}) {
  return { apikey: SRK, Authorization: `Bearer ${SRK}`, 'Content-Type': 'application/json', ...extra };
}
function decodeJwt(token: string): Record<string, any> | null {
  try {
    const part = token.split('.')[1];
    if (!part) return null;
    const b64 = part.replace(/-/g, '+').replace(/_/g, '/');
    const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
    const bin = atob(padded);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch (_e) { return null; }
}
function safeEqual(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
/* [2026-12-27 P2-2] 서버 측 JWT 서명·세션 검증 — Bearer 토큰을 Supabase Auth(/auth/v1/user)로 확인한다.
 *   · service_role 키(서버 간 호출, 상수 시간 비교)는 그대로 허용. */
async function authUser(req: Request): Promise<{ sub: string; role: string } | null> {
  const h = req.headers.get('Authorization') || '';
  const m = h.match(/^Bearer\s+(.+)$/i);
  if (!m) return null;
  const token = m[1].trim();
  if (SRK && safeEqual(token, SRK)) return { sub: 'service_role', role: 'service_role' };
  const p = decodeJwt(token);
  if (!p || !p.sub) return null;
  if (p.exp && Date.now() / 1000 > Number(p.exp) + 60) return null;
  if (String(p.role || '') !== 'authenticated') return null;
  try {
    const apikey = envOr('SUPABASE_PUBLISHABLE_KEY') || envOr('SUPABASE_ANON_KEY') || SRK;
    const r = await fetch(`${SB_URL}/auth/v1/user`, { headers: { Authorization: `Bearer ${token}`, apikey } });
    if (!r.ok) return null;
    const u: any = await r.json().catch(() => null);
    if (!u || !u.id) return null;
    return { sub: String(u.id), role: 'authenticated' };
  } catch (_e) { return null; }
}
/* [P2-3] 사용자별 요청 제한 — 분당 20회(인메모리, 인스턴스 단위) */
const RL_WINDOW_MS = 60 * 1000, RL_MAX = 20;
const RL_MAP = new Map<string, number[]>();
function rateOk(key: string): boolean {
  const now = Date.now();
  const arr = (RL_MAP.get(key) || []).filter((t) => now - t < RL_WINDOW_MS);
  if (arr.length >= RL_MAX) { RL_MAP.set(key, arr); return false; }
  arr.push(now); RL_MAP.set(key, arr);
  if (RL_MAP.size > 500) { let n = 0; for (const k of Array.from(RL_MAP.keys())) { RL_MAP.delete(k); if (++n >= 250) break; } }
  return true;
}
function kstDate(): string {
  return new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
}
function hash32(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0);
}
function jitter(seed: string): number { return (hash32(seed) % 1000) / 1000; }
function normMap(m: Record<string, number>): Record<string, number> {
  let sum = 0;
  for (const c of CATEGORIES) sum += Math.max(0, Number(m[c]) || 0);
  if (sum <= 0) return { ...DEFAULT_SEED };
  const out: Record<string, number> = {};
  for (const c of CATEGORIES) out[c] = Math.max(0, Number(m[c]) || 0) / sum;
  return out;
}

async function restGet(path: string): Promise<any[]> {
  const r = await fetch(`${SB_URL}/rest/v1/${path}`, { headers: svcHeaders() });
  if (!r.ok) return [];
  const j = await r.json().catch(() => []);
  return Array.isArray(j) ? j : [];
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST' && req.method !== 'GET') return json({ ok: false, error: 'method_not_allowed' }, 405);

  const user = await authUser(req);
  if (!user) return json({ ok: false, error: 'unauthorized', message: '로그인이 필요합니다.' }, 401);
  if (!rateOk('u:' + user.sub)) return json({ ok: false, error: 'rate_limited', message: '요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.' }, 429);
  const uid = user.sub;

  let body: Record<string, any> = {};
  if (req.method === 'POST') { try { body = await req.json(); } catch (_e) { body = {}; } }
  const force = body.force === true;
  const date = kstDate();

  // 1) 오늘의 캐시 확인
  if (!force) {
    const cached = await restGet(`daily_curation?user_id=eq.${uid}&curation_date=eq.${date}&select=items,generated_at,model_version&limit=1`);
    if (cached.length && Array.isArray(cached[0].items) && cached[0].items.length) {
      return json({ ok: true, cached: true, date, modelVersion: cached[0].model_version || MODEL_VERSION, generatedAt: cached[0].generated_at, items: cached[0].items });
    }
  }

  // 2) 데이터 로드 (병렬)
  const [videosRaw, feedback, history, weightsRows, playlistRows] = await Promise.all([
    restGet(`videos?select=id,title,channel,thumbnail,category,duration_sec,view_count,published_at,source&limit=1000`),
    restGet(`feedback?user_id=eq.${uid}&select=video_id,category,reaction,updated_at&limit=2000`),
    restGet(`watch_history?user_id=eq.${uid}&select=video_id,category,completion_pct,completed,watched_sec,duration_sec,started_at,context&order=started_at.desc&limit=500`),
    restGet(`user_weights?user_id=eq.${uid}&select=category_weights,seed_weights,model,stats&limit=1`),
    restGet(`playlists?user_id=eq.${uid}&select=kind,items&limit=20`),
  ]);

  // 3) 프로필 분석
  const savedSet = new Set<string>();
  const queueSet = new Set<string>();
  const savedByCat: Record<string, number> = {};
  for (const p of playlistRows) {
    for (const it of (Array.isArray(p.items) ? p.items : [])) {
      const id = it && it.id; if (!id) continue;
      if (p.kind === 'saved') { savedSet.add(id); const c = it.category || 'other'; savedByCat[c] = (savedByCat[c] || 0) + 1; }
      if (p.kind === 'queue') queueSet.add(id);
    }
  }

  const reactionByVideo = new Map<string, string>();
  const like: Record<string, number> = {}, dislike: Record<string, number> = {}, notInt: Record<string, number> = {};
  let recentFrom = Date.now() - RECENT_DAYS * 86400 * 1000;
  const recentCount: Record<string, number> = {};
  for (const f of feedback) {
    const c = f.category || 'other';
    if (f.reaction === 'like') like[c] = (like[c] || 0) + 1;
    else if (f.reaction === 'dislike') dislike[c] = (dislike[c] || 0) + 1;
    else if (f.reaction === 'not_interested') notInt[c] = (notInt[c] || 0) + 1;
    if (f.video_id) reactionByVideo.set(f.video_id, f.reaction);
    if (Date.parse(f.updated_at) >= recentFrom) recentCount[c] = (recentCount[c] || 0) + 1;
  }

  const completionSum: Record<string, number> = {}, completionN: Record<string, number> = {};
  const completedRecent = new Set<string>();
  let totalWatchSec = 0, completionPctSum = 0;
  for (const h of history) {
    const c = h.category || 'other';
    const pct = Math.max(0, Math.min(100, Number(h.completion_pct) || 0));
    completionSum[c] = (completionSum[c] || 0) + pct; completionN[c] = (completionN[c] || 0) + 1;
    totalWatchSec += Number(h.watched_sec) || 0; completionPctSum += pct;
    if (Date.parse(h.started_at) >= recentFrom) {
      recentCount[c] = (recentCount[c] || 0) + 1;
      if (pct >= 85) completedRecent.add(h.video_id);
    }
  }

  const seedRaw: Record<string, number> = {};
  const storedSeed = weightsRows[0]?.seed_weights || {};
  for (const c of CATEGORIES) seedRaw[c] = Math.max(0.01, Number(storedSeed[c] ?? DEFAULT_SEED[c]));
  const seedWeights = normMap(seedRaw);

  // 카테고리 가중치 = 초기 관심(seed) + 피드백 보정 → 정규화
  const learnedRaw: Record<string, number> = {};
  for (const c of CATEGORIES) {
    learnedRaw[c] = Math.max(0.05,
      (seedWeights[c] || 0.1)
      + 0.5 * (like[c] || 0) + 0.25 * (savedByCat[c] || 0)
      - 0.5 * (dislike[c] || 0) - 0.8 * (notInt[c] || 0));
  }
  const categoryWeights = normMap(learnedRaw);
  let maxW = 0; for (const c of CATEGORIES) maxW = Math.max(maxW, categoryWeights[c] || 0);

  const completionAvg: Record<string, number> = {};
  for (const c of CATEGORIES) completionAvg[c] = completionN[c] ? (completionSum[c] / completionN[c]) / 100 : 0.5;

  const recentTotal = Object.values(recentCount).reduce((a, b) => a + b, 0);
  const recentShare: Record<string, number> = {};
  for (const c of CATEGORIES) recentShare[c] = recentTotal ? ((recentCount[c] || 0) / recentTotal) : categoryWeights[c];

  // 4) 영상 풀 준비 (+ 부족한 분야는 youtube-search 로 최대 2회 보충)
  const pool = new Map<string, any>();
  for (const v of videosRaw) pool.set(v.id, v);
  let replenished = 0;
  const hasKey = !!envOr('YOUTUBE_API_KEY');
  if (hasKey) {
    const counts: Record<string, number> = {};
    for (const c of CATEGORIES) counts[c] = 0;
    for (const v of pool.values()) if (counts[v.category] !== undefined) counts[v.category]++;
    const weak = CATEGORIES.filter((c) => counts[c] < 12).sort((a, b) => counts[a] - counts[b]).slice(0, 2);
    const dayIdx = Math.floor(Date.parse(date) / 86400000);
    for (const c of weak) {
      const qBank = QUERY_BANK[c] || [];
      const q = qBank.length ? qBank[dayIdx % qBank.length] : c + ' videos';
      try {
        const rr = await fetch(`${SB_URL}/functions/v1/youtube-search`, {
          method: 'POST',
          headers: { ...svcHeaders(), Authorization: req.headers.get('Authorization') || '' },
          body: JSON.stringify({ query: q, category: c, maxResults: 10 }),
        });
        const rj = await rr.json().catch(() => ({}));
        if (rj && rj.ok && Array.isArray(rj.results) && rj.results.length) {
          for (const v of rj.results) if (v && v.id && !pool.has(v.id)) pool.set(v.id, v);
          replenished++;
        } else break; // 할당량·키 문제면 즉시 중단
      } catch (_e) { break; }
    }
  }

  // 5) 점수 계산 (가중치 모델)
  type Scored = any & { score: number; play_score: number; factors: Record<string, number> };
  const scored: Scored[] = [];
  for (const v of pool.values()) {
    const cat = v.category;
    if (!CATEGORIES.includes(cat)) continue;
    const reaction = reactionByVideo.get(v.id);
    if (reaction === 'dislike' || reaction === 'not_interested') continue;
    if (completedRecent.has(v.id)) continue;

    const interest = categoryWeights[cat] || 0.05;
    const completion = completionAvg[cat] ?? 0.5;
    const affRaw = ((like[cat] || 0) * 1.0 + (savedByCat[cat] || 0) * 0.6 - (dislike[cat] || 0) * 0.8 - (notInt[cat] || 0) * 1.2) / 2;
    const affinity = (Math.tanh(affRaw) + 1) / 2;
    const recent = recentShare[cat] ?? interest;
    const exploreBase = maxW > 0 ? Math.max(0, 1 - interest / maxW) : 0.5;
    const explore = Math.max(0, Math.min(1, exploreBase + jitter(v.id + date) * 0.25));

    let score = 0.30 * interest + 0.25 * completion + 0.20 * affinity + 0.15 * recent + 0.10 * explore;
    if (reaction === 'like') score += 0.12;
    if (savedSet.has(v.id)) score += 0.08;
    if (queueSet.has(v.id)) score += 0.04;
    score += Math.min(0.03, (Math.log10((Number(v.view_count) || 0) + 1) / 10) * 0.03);
    score += jitter(v.id + date) * 0.02;
    score = Math.max(0, Math.min(1, score));

    // 재생 순서: 관심도 + 영상 길이 고려 (60분 이상은 뒤로)
    const dur = Number(v.duration_sec) || 0;
    const lenPenalty = dur > 3600 ? 0.06 : dur > 1800 ? 0.03 : 0;
    scored.push({
      ...v, score,
      play_score: score - lenPenalty,
      factors: {
        interest: +interest.toFixed(3), completion: +completion.toFixed(3),
        feedback: +affinity.toFixed(3), recent: +recent.toFixed(3), explore: +explore.toFixed(3),
      },
    });
  }
  scored.sort((a, b) => b.score - a.score);

  // 6) 20편 선별: 분야별 최소 1편 + 최대 5편 다양성 제한
  const picked: Scored[] = [];
  const pickedIds = new Set<string>();
  const perCat: Record<string, number> = {};
  for (const c of CATEGORIES) perCat[c] = 0;
  for (const c of CATEGORIES) {
    const top = scored.find((s) => s.category === c && !pickedIds.has(s.id));
    if (top) { picked.push(top); pickedIds.add(top.id); perCat[c]++; }
  }
  for (const s of scored) {
    if (picked.length >= TARGET_COUNT) break;
    if (pickedIds.has(s.id)) continue;
    if (perCat[s.category] >= MAX_PER_CATEGORY) continue;
    picked.push(s); pickedIds.add(s.id); perCat[s.category]++;
  }
  for (const s of scored) {
    if (picked.length >= TARGET_COUNT) break;
    if (pickedIds.has(s.id)) continue;
    picked.push(s); pickedIds.add(s.id);
  }
  picked.sort((a, b) => b.play_score - a.play_score);

  const learned = history.length > 0 || feedback.length > 0;
  const items = picked.map((s, i) => ({
    id: s.id, title: s.title, channel: s.channel, thumbnail: s.thumbnail, category: s.category,
    duration_sec: Number(s.duration_sec) || 0, view_count: Number(s.view_count) || 0, published_at: s.published_at || null,
    order: i + 1, score: +s.score.toFixed(4), matchPct: Math.round(s.score * 100),
    reason: learned ? '취향 학습 반영' : '초기 큐레이션 시드',
    factors: s.factors,
  }));

  const stats = {
    totalWatched: history.length,
    avgCompletionPct: history.length ? +(completionPctSum / history.length).toFixed(1) : 0,
    totalWatchSec,
    likes: feedback.filter((f) => f.reaction === 'like').length,
    dislikes: feedback.filter((f) => f.reaction === 'dislike').length,
    notInterested: feedback.filter((f) => f.reaction === 'not_interested').length,
    saved: savedSet.size,
    poolSize: scored.length,
    lastCurationDate: date,
  };

  // 7) 저장: daily_curation + user_weights (병렬)
  const nowIso = new Date().toISOString();
  await Promise.all([
    fetch(`${SB_URL}/rest/v1/daily_curation?on_conflict=user_id,curation_date`, {
      method: 'POST',
      headers: svcHeaders({ Prefer: 'resolution=merge-duplicates,return=minimal' }),
      body: JSON.stringify({ user_id: uid, curation_date: date, items, model_version: MODEL_VERSION, generated_at: nowIso }),
    }).catch(() => null),
    fetch(`${SB_URL}/rest/v1/user_weights?on_conflict=user_id`, {
      method: 'POST',
      headers: svcHeaders({ Prefer: 'resolution=merge-duplicates,return=minimal' }),
      body: JSON.stringify({ user_id: uid, category_weights: categoryWeights, seed_weights: seedWeights, model: FACTOR_WEIGHTS, stats }),
    }).catch(() => null),
  ]);

  return json({
    ok: true, cached: false, date, modelVersion: MODEL_VERSION, generatedAt: nowIso,
    categoryWeights, seedWeights, model: FACTOR_WEIGHTS, stats,
    replenished, hasKey, items,
  });
});
