-- ════════════════════════════════════════════════════════════════════════
-- JG:TUBE — Personal AI Video Platform · Supabase PostgreSQL 스키마 (v1.0)
-- 프로젝트: jg-tube (ndtjtslkgtiecocvzdmw) · 개인 사용자 1명 전용
--   videos        : YouTube 영상 메타데이터 캐시 (영상 원본은 저장하지 않음)
--   watch_history : 시청 이력 + 시청 완료율(%)
--   feedback      : 좋아요 / 싫어요 / 관심 없음
--   user_weights  : 취향 가중치(카테고리별) + 추천 모델 가중치
--   daily_curation: 오늘의 추천 영상 20편 (하루 1회 자동 편성 캐시)
--   playlists     : 재생 대기열(queue) · 저장(saved) · 사용자 목록(custom)
--   search_cache  : YouTube search.list(100유닛/회) 할당량 보호용 검색 캐시
--   api_quota_log : YouTube API 일일 할당량 기록 (서버 전용)
-- ════════════════════════════════════════════════════════════════════════

create extension if not exists pgcrypto;

-- 1) videos ──────────────────────────────────────────────────────────────
create table if not exists public.videos (
  id            text primary key,                       -- YouTube video ID
  title         text not null,
  channel       text not null default '',
  description   text not null default '',
  thumbnail     text not null default '',               -- i.ytimg.com/vi/<id>/hqdefault.jpg
  category      text not null default 'other',          -- hiphop | ai | env | cinema | travel | sports
  duration_sec  integer not null default 0,
  view_count    bigint not null default 0,
  published_at  timestamptz,
  source        text not null default 'seed',           -- seed | search | curation
  meta          jsonb not null default '{}'::jsonb,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists videos_category_idx on public.videos (category);

-- 2) watch_history ───────────────────────────────────────────────────────
create table if not exists public.watch_history (
  id             bigserial primary key,
  user_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  video_id       text not null references public.videos (id) on delete cascade,
  title          text not null default '',
  channel        text not null default '',
  thumbnail      text not null default '',
  category       text not null default 'other',
  started_at     timestamptz not null default now(),
  ended_at       timestamptz,
  watched_sec    integer not null default 0,
  duration_sec   integer not null default 0,
  completion_pct numeric(5,2) not null default 0,       -- 0 ~ 100
  completed      boolean not null default false,        -- 85% 이상 시청
  context        text not null default 'recommendation' -- recommendation | queue | search | saved | category
);
create index if not exists watch_history_user_idx on public.watch_history (user_id, started_at desc);
create index if not exists watch_history_video_idx on public.watch_history (user_id, video_id);

-- 3) feedback ────────────────────────────────────────────────────────────
create table if not exists public.feedback (
  id          bigserial primary key,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  video_id    text not null references public.videos (id) on delete cascade,
  category    text not null default 'other',
  reaction    text not null check (reaction in ('like', 'dislike', 'not_interested')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (user_id, video_id)
);
create index if not exists feedback_user_idx on public.feedback (user_id, updated_at desc);

-- 4) user_weights ────────────────────────────────────────────────────────
create table if not exists public.user_weights (
  user_id           uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  category_weights  jsonb not null default '{"hiphop":0.2,"ai":0.2,"env":0.15,"cinema":0.2,"travel":0.15,"sports":0.1}'::jsonb,
  seed_weights      jsonb not null default '{"hiphop":0.2,"ai":0.2,"env":0.15,"cinema":0.2,"travel":0.15,"sports":0.1}'::jsonb,
  model             jsonb not null default '{"interest":30,"completion":25,"feedback":20,"recent":15,"explore":10}'::jsonb,
  stats             jsonb not null default '{}'::jsonb,
  updated_at        timestamptz not null default now()
);

-- 5) daily_curation ──────────────────────────────────────────────────────
create table if not exists public.daily_curation (
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  curation_date date not null default ((now() at time zone 'Asia/Seoul')::date),
  items         jsonb not null default '[]'::jsonb,     -- 20편 [{id,title,...,score,matchPct,reason}]
  model_version text not null default 'v1.0',
  generated_at  timestamptz not null default now(),
  primary key (user_id, curation_date)
);

-- 6) playlists (queue · saved · custom) ──────────────────────────────────
create table if not exists public.playlists (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name       text not null,
  kind       text not null default 'custom' check (kind in ('queue', 'saved', 'custom')),
  items      jsonb not null default '[]'::jsonb,        -- [{id,title,channel,thumbnail,category,duration_sec}]
  updated_at timestamptz not null default now(),
  unique (user_id, kind, name)
);

-- 7) search_cache — YouTube search.list(100유닛) 결과 12시간 캐시 ─────────
create table if not exists public.search_cache (
  query_key  text primary key,
  results    jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '12 hours')
);

-- 8) api_quota_log — YouTube API 일일 10,000유닛 보호용 기록 (서버 전용) ──
create table if not exists public.api_quota_log (
  id         bigserial primary key,
  endpoint   text not null,                             -- search.list(100) | videos.list(1)
  units      integer not null default 0,
  query_key  text,
  created_at timestamptz not null default now()
);
create index if not exists api_quota_log_created_idx on public.api_quota_log (created_at desc);

-- ═════════════════════════─────── RLS ────────────────────────────────────
alter table public.videos         enable row level security;
alter table public.watch_history  enable row level security;
alter table public.feedback       enable row level security;
alter table public.user_weights   enable row level security;
alter table public.daily_curation enable row level security;
alter table public.playlists      enable row level security;
alter table public.search_cache   enable row level security;
alter table public.api_quota_log  enable row level security;

-- videos: 로그인한 본인(authenticated)만 읽기/쓰기 (외부 회원가입은 꺼 둠 → 단일 사용자)
drop policy if exists "videos_auth_select" on public.videos;
create policy "videos_auth_select" on public.videos
  for select to authenticated using (true);
drop policy if exists "videos_auth_insert" on public.videos;
create policy "videos_auth_insert" on public.videos
  for insert to authenticated with check (true);
drop policy if exists "videos_auth_update" on public.videos;
create policy "videos_auth_update" on public.videos
  for update to authenticated using (true) with check (true);

-- 개인 데이터: 본인 계정(auth.uid())만 접근
drop policy if exists "watch_history_own" on public.watch_history;
create policy "watch_history_own" on public.watch_history
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "feedback_own" on public.feedback;
create policy "feedback_own" on public.feedback
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "user_weights_own" on public.user_weights;
create policy "user_weights_own" on public.user_weights
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "daily_curation_own" on public.daily_curation;
create policy "daily_curation_own" on public.daily_curation
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "playlists_own" on public.playlists;
create policy "playlists_own" on public.playlists
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- search_cache: 로그인한 사용자는 읽기만 (쓰기는 Edge Function service_role 전용)
drop policy if exists "search_cache_auth_select" on public.search_cache;
create policy "search_cache_auth_select" on public.search_cache
  for select to authenticated using (true);

-- api_quota_log: 클라이언트 정책 없음(RLS 전면 차단, service_role 만 접근)

-- ═════════════════════════──── Data API GRANT ────────────────────────────
grant usage on schema public to anon, authenticated, service_role;
grant select, insert, update, delete on public.videos, public.watch_history, public.feedback,
  public.user_weights, public.daily_curation, public.playlists to authenticated;
grant select on public.search_cache to authenticated;
grant all on public.videos, public.watch_history, public.feedback, public.user_weights,
  public.daily_curation, public.playlists, public.search_cache, public.api_quota_log to service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;

-- updated_at 자동 갱신
create or replace function public.jg_touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;
drop trigger if exists videos_touch on public.videos;
create trigger videos_touch before update on public.videos
  for each row execute function public.jg_touch_updated_at();
drop trigger if exists feedback_touch on public.feedback;
create trigger feedback_touch before update on public.feedback
  for each row execute function public.jg_touch_updated_at();
drop trigger if exists playlists_touch on public.playlists;
create trigger playlists_touch before update on public.playlists
  for each row execute function public.jg_touch_updated_at();
drop trigger if exists user_weights_touch on public.user_weights;
create trigger user_weights_touch before update on public.user_weights
  for each row execute function public.jg_touch_updated_at();

-- pg_cron / pg_net 은 사용하지 않음 (일일 추천 편성은 Edge Function daily-curation 이 담당)
