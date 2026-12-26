// ═══════════════════════════════════════════════════════════════════════════
// JG:TUBE · Edge Function — youtube-search
//   · YouTube Data API v3 search.list(100유닛/회) + videos.list(1유닛/회) 를 서버 측에서 호출한다.
//   · YOUTUBE_API_KEY 는 Supabase Edge Function Secret 에만 저장한다(공개 GitHub 금지).
//   · search_cache 테이블(12시간 TTL)로 재검색을 막아 일일 무료 할당량(10,000유닛)을 보호한다.
//   · api_quota_log 로 하루 사용량을 기록하고, 9,000유닛을 넘기면 신규 호출을 중단한다.
//   · 인증: 로그인 사용자 JWT(role=authenticated/service_role) 뿐 아니라, 공개 publishable 키(apikey 헤더)로 오는
//     비로그인(anon) 요청도 허용한다 — 로그인 전에도 실시간 검색이 동작하도록. (할당량 가드·12시간 캐시는 동일)
//   · 자동 주입 env: SUPABASE_URL · SUPABASE_SERVICE_ROLE_KEY · SUPABASE_PUBLISHABLE_KEYS · SUPABASE_ANON_KEY (hosted Edge Function 기본 제공)
// ═══════════════════════════════════════════════════════════════════════════

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json; charset=utf-8' } });

const CATEGORIES = ['hiphop', 'ai', 'env', 'cinema', 'travel', 'sports'];
const CACHE_HOURS = 12;
const DAILY_UNIT_LIMIT = 9000;          // 무료 10,000유닛 중 안전 상한
const SEARCH_UNITS = 100;               // search.list
const VIDEOS_UNITS = 1;                 // videos.list

function envOr(name: string, fallback = ''): string {
  try { return Deno.env.get(name) || fallback; } catch (_e) { return fallback; }
}
const SB_URL = envOr('SUPABASE_URL');
const SRK = envOr('SUPABASE_SERVICE_ROLE_KEY');

function svcHeaders(extra: Record<string, string> = {}) {
  return { apikey: SRK, Authorization: `Bearer ${SRK}`, 'Content-Type': 'application/json', ...extra };
}

// ── JWT 검증 (verify_jwt 게이트웨이 통과 후, authenticated 사용자만 허용) ──
function decodeJwt(token: string): Record<string, any> | null {
  try {
    const part = token.split('.')[1];
    if (!part) return null;
    const b64 = part.replace(/-/g, '+').replace(/_/g, '/');
    const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
    const bin = atob(padded);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const txt = new TextDecoder().decode(bytes);
    return JSON.parse(txt);
  } catch (_e) { return null; }
}

function authUser(req: Request): { sub: string; role: string } | null {
  const h = req.headers.get('Authorization') || '';
  const m = h.match(/^Bearer\s+(.+)$/i);
  if (!m) return null;
  const payload = decodeJwt(m[1]);
  if (!payload || !payload.sub) return null;
  if (payload.exp && Date.now() / 1000 > Number(payload.exp) + 60) return null;
  const role = String(payload.role || '');
  if (role !== 'authenticated' && role !== 'service_role') return null;
  return { sub: String(payload.sub), role };
}

// ── anon/publishable 호출 허용 — 유효한 publishable 키(apikey 헤더) 또는 legacy anon JWT ──
function publishableKeys(): string[] {
  const out: string[] = [];
  const add = (raw: unknown) => {
    if (!raw) return;
    if (typeof raw === 'string') {
      const s = raw.trim();
      if (!s) return;
      if (s.startsWith('{') || s.startsWith('[')) {
        try { add(JSON.parse(s)); return; } catch (_e) { /* 일반 문자열로 취급 */ }
      }
      if (out.indexOf(s) < 0) out.push(s);
      return;
    }
    if (Array.isArray(raw)) { raw.forEach(add); return; }
    if (typeof raw === 'object') { Object.values(raw as Record<string, unknown>).forEach(add); }
  };
  add(envOr('SUPABASE_PUBLISHABLE_KEYS'));
  add(envOr('SUPABASE_PUBLISHABLE_KEY'));
  add(envOr('SUPABASE_ANON_KEY'));
  return out;
}
function safeEqual(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
function isValidAnon(req: Request): boolean {
  const candidates: string[] = [];
  const apikey = (req.headers.get('apikey') || '').trim();
  if (apikey) candidates.push(apikey);
  const h = (req.headers.get('Authorization') || '').trim();
  const m = h.match(/^Bearer\s+(.+)$/i);
  if (m) candidates.push(m[1].trim());
  if (!candidates.length) return false;
  const keys = publishableKeys();
  for (const c of candidates) {
    for (const k of keys) { if (safeEqual(c, k)) return true; }
    const payload = decodeJwt(c);   // legacy anon JWT
    if (payload && String(payload.role || '') === 'anon') return true;
  }
  return false;
}

function kstDayStartIso(): string {
  // Asia/Seoul(UTC+9) 자정 → UTC ISO
  const now = Date.now();
  const kst = new Date(now + 9 * 3600 * 1000);
  const y = kst.getUTCFullYear(), mo = kst.getUTCMonth(), d = kst.getUTCDate();
  const startUtc = Date.UTC(y, mo, d) - 9 * 3600 * 1000;
  return new Date(startUtc).toISOString();
}

function todayUnits(): Promise<number> {
  const start = encodeURIComponent(kstDayStartIso());
  return fetch(`${SB_URL}/rest/v1/api_quota_log?select=units&created_at=gte.${start}`, { headers: svcHeaders() })
    .then((r) => r.json())
    .then((rows: any[]) => Array.isArray(rows) ? rows.reduce((a, r) => a + (Number(r.units) || 0), 0) : 0)
    .catch(() => 0);
}

async function logQuota(endpoint: string, units: number, queryKey: string) {
  try {
    await fetch(`${SB_URL}/rest/v1/api_quota_log`, {
      method: 'POST',
      headers: svcHeaders({ Prefer: 'return=minimal' }),
      body: JSON.stringify({ endpoint, units, query_key: queryKey }),
    });
  } catch (_e) { /* 기록 실패는 검색을 막지 않는다 */ }
}

// ── 유틸 ────────────────────────────────────────────────────────────────
function decodeEntities(s: string): string {
  return String(s || '')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&#(\d+);/g, (_m, d) => String.fromCharCode(Number(d)));
}
function isoDurationToSec(iso: string): number {
  const m = String(iso || '').match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?$/);
  if (!m) return 0;
  return Math.round((Number(m[1] || 0) * 3600) + (Number(m[2] || 0) * 60) + Number(m[3] || 0));
}
function normalizeCategory(c: unknown, query: string): string {
  const s = String(c || '').toLowerCase();
  if (CATEGORIES.includes(s)) return s;
  const q = (query || '').toLowerCase();
  if (/(hip.?hop|rap|음악|music|song|mv|뮤직)/.test(q)) return 'hiphop';
  if (/(ai|agi|인공지능|llm|gpt|robot|로봇|tech|tech|future)/.test(q)) return 'ai';
  if (/(환경|환경공학|environment|engineering|폐수|하수|wastewater|climate|기후|energy|에너지|공학)/.test(q)) return 'env';
  if (/(cinema|movie|영화|trailer|예고편|film)/.test(q)) return 'cinema';
  if (/(travel|여행|exploration|탐험|4k|walking|tour|도시|city)/.test(q)) return 'travel';
  if (/(sport|스포츠|football|soccer|축구|basketball|농구|olympic|올림픽|highlight|하이라이트|goal)/.test(q)) return 'sports';
  return 'other';
}
function queryKeyOf(category: string, query: string, order: string, maxResults: number): string {
  const q = String(query || '').trim().toLowerCase().replace(/\s+/g, ' ').slice(0, 80);
  return `q:${category}:${order}:${maxResults}:${q}`;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST' && req.method !== 'GET') return json({ ok: false, error: 'method_not_allowed' }, 405);

  const user = authUser(req);
  const anonOk = !user && isValidAnon(req);
  if (!user && !anonOk) return json({ ok: false, error: 'unauthorized', message: '유효한 API 키(apikey) 또는 로그인이 필요합니다.' }, 401);

  let body: Record<string, any> = {};
  if (req.method === 'POST') {
    try { body = await req.json(); } catch (_e) { body = {}; }
  } else {
    const u = new URL(req.url);
    body = { query: u.searchParams.get('query') || '', category: u.searchParams.get('category') || '', maxResults: u.searchParams.get('maxResults') || 12 };
  }

  const query = String(body.query || '').trim();
  const category = normalizeCategory(body.category, query);
  const order = ['relevance', 'viewCount', 'date', 'rating'].includes(String(body.order)) ? String(body.order) : 'relevance';
  const maxResults = Math.max(1, Math.min(25, Number(body.maxResults) || 12));
  if (!query) return json({ ok: false, error: 'query_required', message: '검색어가 필요합니다.' }, 400);

  const qKey = queryKeyOf(category, query, order, maxResults);
  const nowIso = new Date().toISOString();

  // 1) 신선한 캐시 확인 (12시간)
  type CacheRow = { query_key: string; results: any[]; expires_at: string };
  let staleCache: CacheRow | null = null;
  try {
    const r = await fetch(
      `${SB_URL}/rest/v1/search_cache?query_key=eq.${encodeURIComponent(qKey)}&select=query_key,results,expires_at&limit=1`,
      { headers: svcHeaders() },
    );
    if (r.ok) {
      const rows: CacheRow[] = await r.json();
      if (rows.length) {
        const expires = Date.parse(rows[0].expires_at);
        if (expires > Date.now()) {
          return json({ ok: true, cached: true, source: 'cache', queryKey: qKey, results: rows[0].results || [], quotaUsed: 0 });
        }
        staleCache = rows[0];
      }
    }
  } catch (_e) { /* 캐시 조회 실패 시 진행 */ }

  // 2) API 키 확인
  const ytKey = envOr('YOUTUBE_API_KEY');
  if (!ytKey) {
    if (staleCache) return json({ ok: true, cached: true, stale: true, source: 'stale-cache', queryKey: qKey, results: staleCache.results || [], quotaUsed: 0, note: 'YOUTUBE_API_KEY 미설정 — 만료 캐시 반환' });
    return json({ ok: false, error: 'youtube_api_key_missing', message: 'YouTube API 키가 Supabase Secret 에 등록되지 않았습니다.', results: [] }, 503);
  }

  // 3) 일일 할당량 가드
  const usedToday = await todayUnits();
  if (usedToday + SEARCH_UNITS + VIDEOS_UNITS > DAILY_UNIT_LIMIT) {
    if (staleCache) return json({ ok: true, cached: true, stale: true, source: 'stale-cache', queryKey: qKey, results: staleCache.results || [], quotaUsed: 0, quotaToday: usedToday, note: '일일 할당량 보호 — 만료 캐시 반환' });
    return json({ ok: false, error: 'quota_guard', message: '오늘 YouTube API 할당량 한도에 가까워 새 검색을 잠시 멈췄습니다.', results: [], quotaToday: usedToday }, 429);
  }

  // 4) YouTube search.list (100유닛)
  const searchUrl = 'https://www.googleapis.com/youtube/v3/search?' + new URLSearchParams({
    part: 'snippet', type: 'video', videoEmbeddable: 'true', maxResults: String(maxResults),
    q: query, order, key: ytKey, regionCode: 'KR', relevanceLanguage: 'ko',
  }).toString();

  let sRes: Response;
  try { sRes = await fetch(searchUrl); }
  catch (e) {
    if (staleCache) return json({ ok: true, cached: true, stale: true, source: 'stale-cache', queryKey: qKey, results: staleCache.results || [], quotaUsed: 0 });
    return json({ ok: false, error: 'youtube_unreachable', message: 'YouTube API 에 연결하지 못했습니다.', results: [] }, 502);
  }
  const sJson: any = await sRes.json().catch(() => ({}));

  if (!sRes.ok) {
    const reason = sJson?.error?.errors?.[0]?.reason || sJson?.error?.status || `http_${sRes.status}`;
    if (staleCache) {
      return json({ ok: true, cached: true, stale: true, source: 'stale-cache', queryKey: qKey, results: staleCache.results || [], quotaUsed: 0, note: `YouTube 오류(${reason}) — 만료 캐시 반환` });
    }
    return json({ ok: false, error: 'youtube_error', reason, message: sJson?.error?.message || 'YouTube API 오류', results: [] }, sRes.status === 403 ? 429 : 502);
  }
  await logQuota('search.list', SEARCH_UNITS, qKey);

  const ids: string[] = (sJson.items || []).map((it: any) => it?.id?.videoId).filter(Boolean);
  if (!ids.length) {
    // 빈 결과도 캐시 (재검색으로 할당량 낭비 방지)
    await upsertCache(qKey, [], nowIso);
    return json({ ok: true, cached: false, source: 'youtube', queryKey: qKey, results: [], quotaUsed: SEARCH_UNITS });
  }

  // 5) videos.list (1유닛) — 길이·조회수·embed 가능 여부
  const vUrl = 'https://www.googleapis.com/youtube/v3/videos?' + new URLSearchParams({
    part: 'snippet,contentDetails,statistics,status', id: ids.join(','), key: ytKey,
  }).toString();
  let vJson: any = {};
  try {
    const vRes = await fetch(vUrl);
    if (vRes.ok) { vJson = await vRes.json(); await logQuota('videos.list', VIDEOS_UNITS, qKey); }
  } catch (_e) { /* details 없이 search 결과만 사용 */ }

  const details = new Map<string, any>();
  for (const v of (vJson.items || [])) details.set(v.id, v);

  const results: any[] = [];
  for (const it of (sJson.items || [])) {
    const id = it?.id?.videoId;
    if (!id) continue;
    const d = details.get(id);
    const sn = (d?.snippet) || it.snippet || {};
    const status = d?.status || {};
    if (d && status.embedable === false) continue;
    if (d && status.embeddable === false) continue;
    const thumb = sn?.thumbnails?.high?.url || sn?.thumbnails?.medium?.url || sn?.thumbnails?.default?.url || `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
    results.push({
      id,
      title: decodeEntities(sn.title || ''),
      channel: decodeEntities(sn.channelTitle || sn.videoOwnerChannelTitle || ''),
      description: decodeEntities(sn.description || '').slice(0, 600),
      thumbnail: thumb,
      category,
      duration_sec: isoDurationToSec(d?.contentDetails?.duration || ''),
      view_count: Number(d?.statistics?.viewCount || 0),
      published_at: sn.publishedAt || it.snippet?.publishedAt || null,
      source: 'search',
    });
  }

  // 6) videos 테이블 upsert + search_cache 저장 (병렬)
  await Promise.all([
    upsertVideos(results),
    upsertCache(qKey, results, nowIso),
  ]);

  return json({
    ok: true, cached: false, source: 'youtube', queryKey: qKey,
    results, quotaUsed: SEARCH_UNITS + (vJson.items ? VIDEOS_UNITS : 0),
    quotaToday: usedToday + SEARCH_UNITS + VIDEOS_UNITS,
  });
});

async function upsertVideos(rows: any[]) {
  if (!rows.length) return;
  try {
    await fetch(`${SB_URL}/rest/v1/videos?on_conflict=id`, {
      method: 'POST',
      headers: svcHeaders({ Prefer: 'resolution=merge-duplicates,return=minimal' }),
      body: JSON.stringify(rows.map((v) => ({
        id: v.id, title: v.title, channel: v.channel, description: v.description,
        thumbnail: v.thumbnail, category: v.category, duration_sec: v.duration_sec,
        view_count: v.view_count, published_at: v.published_at, source: v.source,
      }))),
    });
  } catch (_e) { /* 캐시 저장 실패가 응답을 막지 않는다 */ }
}

async function upsertCache(queryKey: string, results: any[], nowIso: string) {
  const expires = new Date(Date.parse(nowIso) + CACHE_HOURS * 3600 * 1000).toISOString();
  try {
    await fetch(`${SB_URL}/rest/v1/search_cache?on_conflict=query_key`, {
      method: 'POST',
      headers: svcHeaders({ Prefer: 'resolution=merge-duplicates,return=minimal' }),
      body: JSON.stringify({ query_key: queryKey, results, created_at: nowIso, expires_at: expires }),
    });
  } catch (_e) { /* ignore */ }
}
