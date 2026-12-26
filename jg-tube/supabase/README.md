# JG:TUBE — Supabase 백엔드 구성 (v1.0)

> 프로젝트: **jg-tube** (`ndtjtslkgtiecocvzdmw`, ap-south-1) · 조직 `onenieks-maker's Org` (Free Plan)
> 공개 페이지: `https://onenieks-maker.github.io/JuGu/jg-tube/`
> **공개 GitHub(`JuGu` 저장소)에는 어떤 비밀키도 넣지 않는다.** 이 폴더에는 스키마·함수 소스·문서만 있다.

## 1. 테이블 (스키마 `public`, 전부 RLS 적용)

| 테이블 | 용도 | 접근 정책 |
|---|---|---|
| `videos` | YouTube 영상 메타데이터 캐시(원본 영상은 저장하지 않음, video ID·제목·채널·썸네일·분야·길이·조회수) | 로그인 사용자만 select/insert/update |
| `watch_history` | 시청 이력 + **시청 완료율(%)**·완료 여부(85%↑) | 본인(`auth.uid() = user_id`)만 |
| `feedback` | 좋아요 / 싫어요 / 관심 없음 (`like`·`dislike`·`not_interested`, 영상당 1건 upsert) | 본인만 |
| `user_weights` | 학습된 분야별 가중치(`category_weights`), 초기 관심(`seed_weights`), 모델 가중치(`model`), 통계(`stats`) | 본인만 |
| `daily_curation` | 오늘의 추천 영상 20편 (하루 1회 자동 편성 캐시, `(user_id, curation_date)` PK) | 본인만 |
| `playlists` | 재생 대기열(`kind='queue'`)·저장한 영상(`kind='saved'`)·사용자 목록(`custom`) — `items` jsonb | 본인만 |
| `search_cache` | YouTube `search.list` 결과 12시간 캐시(할당량 보호) | 로그인 사용자 select만 (쓰기는 service_role) |
| `api_quota_log` | YouTube API 일일 할당량 기록(서버 전용) | 정책 없음(RLS 전면 차단, service_role 만 쓰기) |

- 스키마 원문: [`schema.sql`](./schema.sql)
- Auth: 이메일+비밀번호 **단일 계정** `onenieks@gmail.com` (관리자 API 로 생성·이메일 인증 완료). **외부 회원가입 비활성화**(`disable_signup = true`), `site_url = https://onenieks-maker.github.io/JuGu/jg-tube/`.
- 로그인 비밀번호: Pickle 금고 named secret **`JGTUBE_USER_PW`** (공개 페이지·저장소에 없음). DB 비밀번호: 금고 로그인 `db.jg-tube.supabase.co`.
- 공개 클라이언트에는 **publishable key**(`sb_publishable_…`, 공개 전제 키)만 사용. anon·service_role 원본 키는 페이지에 넣지 않는다.

## 2. Edge Functions (Deno, 외부 의존성 0 — `fetch` 만 사용)

### `youtube-search` — `POST /functions/v1/youtube-search`
- 요청: `{ query, category?, maxResults? (1~25, 기본 12), order? }` · **로그인 JWT(`Authorization: Bearer <user JWT>`) 또는 공개 publishable 키(`apikey: sb_publishable_…`) 둘 다 허용** — 로그인 전(LOCAL)에도 실시간 검색이 동작한다(비로그인은 `apikey` 헤더만). 게이트웨이 `verify_jwt` 유지 + **함수 내부에서도 JWT 를 Supabase Auth(`/auth/v1/user`)로 확인해 서명·세션을 검증**한다(payload decode 만 하지 않음). 비로그인은 환경의 publishable/anon 키와 정확히 일치할 때만 허용(서명 없는 anon JWT 판정 제거).
- **요청 제한(2026-12-27 추가)**: 클라이언트(로그인 사용자 sub 또는 `x-forwarded-for` IP)별 **분당 10회 · KST 하루 200회**. `api_quota_log` 에 `endpoint='search.req'`(units 0) 로그로 집계하며 초과 시 `429 { error:'rate_limited', retryAfter }` + `Retry-After` 헤더. (9,000유닛 일일 가드·12시간 캐시는 그대로)
- 동작: `search_cache` 에서 12시간 이내 결과가 있으면 **YouTube 호출 없이** 반환(0유닛) → 없으면
  `search.list`(100유닛) + `videos.list`(1유닛) 호출, embed 불가 영상 제외, `videos` 테이블 upsert, `search_cache` 12시간 저장, `api_quota_log` 기록.
- 할당량 보호: 하루 사용량이 9,000유닛(KST 자정 기준)에 가까우면 신규 호출 중단 → 만료 캐시가 있으면 stale 로 반환, 없으면 `429 quota_guard`.
- 비밀키: **`YOUTUBE_API_KEY`** (Edge Function Secret). 키가 없으면 `503 youtube_api_key_missing` → 프론트는 로컬 라이브러리 검색으로 자동 폴백.

### `daily-curation` — `POST /functions/v1/daily-curation`
- 요청: `{ force?: boolean }` · 로그인 JWT 필요(함수 내부 `/auth/v1/user` 서명 검증 · 사용자별 분당 20회 인메모리 제한 → 429 `rate_limited`).
- 동작: 오늘(KST) `daily_curation` 이 있으면 그대로 반환 → 없으면
  `videos` + `feedback` + `watch_history` + `playlists` + `user_weights` 를 읽어 점수 계산 →
  분야별 최소 1편·최대 5편 다양성 제한으로 **20편** 선별 → 재생 순서(관심도 − 긴 영상 페널티) 정렬 →
  `daily_curation` 저장 + `user_weights` 갱신. 영상 풀이 부족하면 `youtube-search` 를 최대 2회 호출해 보충(키 없으면 생략).
- **가중치 모델(초기 설계값)**: 기존 관심 분야 **30%** · 시청 완료율 **25%** · 좋아요/저장 **20%** · 최근 관심사 **15%**(최근 14일) · 새로운 분야 탐색 **10%**.
  싫어요·관심 없음 영상은 제외, 최근 14일에 85% 이상 시청한 영상은 제외, 좋아요 +0.12·저장 +0.08·대기열 +0.04 보정.
- `회원가입이 없는 1인 전용` 구조라 `user_id = auth.uid()` 로만 데이터가 보인다.

## 3. 시크릿·환경변수 (값은 금고/대시보드에만)

| 이름 | 위치 | 용도 |
|---|---|---|
| `YOUTUBE_API_KEY` | Supabase Edge Function Secret (`supabase secrets set`) | YouTube Data API v3 키 (GCP 프로젝트 `jg-tube` / API 제한: YouTube Data API v3) |
| `SUPABASE_URL` · `SUPABASE_SERVICE_ROLE_KEY` | Edge Function 자동 주입(호스팅 기본값) | REST(service_role) 접근 — 함수 코드에서만 사용 |
| `SUPABASE_ACCESS_TOKEN` | Pickle 금고 named secret (7일 만료 PAT, 2027-01-02 만료) | CLI 배포·Management API SQL 실행용(배포 후 만료) |
| `JGTUBE_USER_PW` | Pickle 금고 named secret | `onenieks@gmail.com` 로그인 비밀번호 |
| DB 비밀번호 | Pickle 금고 로그인 `db.jg-tube.supabase.co` | 직접 psql 접속용(현재 미사용) |

## 4. 배포 메모 (2026-12-26 · 2026-12-27 보안 보강 재배포)
```bash
# 함수 배포 (supabase CLI, workdir = jg-tube/)
supabase functions deploy youtube-search --remote=ndtjtslkgtiecocvzdmw --yes --use-api
supabase functions deploy daily-curation --remote=ndtjtslkgtiecocvzdmw --yes --use-api
# 키 등록
supabase secrets set YOUTUBE_API_KEY=<값> --project-ref ndtjtslkgtiecocvzdmw
```
- 스키마 적용: Management API `POST /v1/projects/{ref}/database/query` 로 `schema.sql` 실행(또는 SQL Editor 붙여넣기).
- 초기 큐레이션 시드 86편: YouTube oEmbed 로 제목·채널 검증 후 `videos` 테이블에 insert (`source='seed'`).
