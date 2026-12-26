# HEROES: SKY WAR — v0.5.2 (아케이드 슈팅 · 50스테이지 · 난이도 +20% · 진동 -40%(HEROES 계열 ×0.60) · 필살기 3종 차별화 🔺 · 초레어 3D 시네마틱 · 멀티 어댑터 · 5단계 Suno BGM)

1942/1943 스타일의 **종스크롤 아케이드 슈팅**. `JuGu` 저장소 안에서 **독립 폴더**(`tmp/JuGu/sky-war/`)로만 작업한다.
(`heroes/` · `jg-tube/` · `jg-beat/` · `index.html`(대문)은 건드리지 않는다)

- 실행 파일: **`index.html`** (단일 자가완결 HTML — Three.js r160 · CSS · JS · 스토리 영상(MP4 data URI) 인라인, 약 **5.39MB** — 5,646,724 bytes · 5.39 MiB)
- 오리지널 코드네임(저작권 우회): 기체 `ARC-01 / AEGIS-02 / STORM-03(MJOLNIR-X) / VIBRA-04 / TITAN-05`, 스테이지 `METRO SKYLINE / VERDANT VALLEY / ORBITAL FORTRESS / AETHER TEMPLE / INFINITY FRONT`, 보스 `HIVE MOTHERSHIP VEX-01 / IRONMAUL WARLORD / OMEGA CORE / AETHER GENERAL FROST / TITAN LEVIATHAN`
- 스토리 세계관: 2142년, VEX 하이브 함대의 침공 — 완전 오리지널 SF (마블 등 외부 상표·이름 미사용)

## 구조

```
sky-war/
  index.html            ← 빌드 산출물 (배포/미니앱 대상 파일, 단독 실행)
  build.py              ← src/ + vendor/three.min.js + media/ → index.html
  vendor/three.min.js   ← Three.js r160 (heroes/js/vendor/three.min.js 복사본)
  media/                ← 스토리 영상 5편 (854×480 H.264/AAC compact MP4) + 포스터 JPG (GitHub Pages 배포용, 빌드 시 data URI 로도 내장)
  audio/                ← Suno v6.1 BGM 4곡 (80kbps MP3 · -16 LUFS · 44.1kHz stereo)
    bgm_title.mp3       ← 'SKY WAR — Aegis Dawn'   (타이틀 · 웅장한 시네마틱, 2:40)
    bgm_battle.mp3      ← 'SKY WAR — Metro Overdrive' (일반전 · 하이템포 일렉트로닉 메탈 아케이드, 2:16)
    bgm_boss.mp3        ← "SKY WAR — Warlord's Wrath" (보스전 · 긴박한 오케스트라 메탈, 3:02)
    bgm_final.mp3       ← 'SKY WAR — Leviathan Finale' (최종전 · 대형 시네마틱 오케스트라 피날레, 3:25)
  src/
    template.html       ← DOM 골격 (자리표시자 /*__CSS__*/ /*__THREE__*/ /*__MEDIA__*/ /*__SRC__*/)
    style.css           ← 아케이드 UI (남청 + 앰버 골드, 모바일 390×844 우선 + PC 반응형) + 시네마/브리핑 모달
    core.js             ← 상수·유틸·세이브(localStorage `skw_save_v1`)·뷰포트 계측·해금 규칙
    data.js             ← 기체 5종 · 적 15종 · 스테이지 5개 · 아이템 · 테마 색 · 스토리 5편(SW.STORIES)
    art.js              ← 절차적 캔버스 아트(하늘·원경·근경 5테마, 가로/세로 타일 랩, 구름, 글로우 스프라이트)
    audio.js            ← Web Audio 아케이드 SFX 합성 33종 + BGM 엔진(playBgm·크로스페이드·일시정지·토글·visibilitychange)
    net.js              ← 멀티플레이 확장 어댑터 SW.net(전송) · SW.multiplayer(로비·슬롯 4·동기화 이벤트·게임 루프 훅)
    gfx3d.js            ← Three.js r160 2.5D + 3D 기체 고도화 + 필살기 3D 연출(fxPlay: ring/beam/dome/flash/bolt) + 지원 드론 3D 모델 + 미세진동 카메라 + 초레어 시네마틱 카메라(줌·틸트·FOV)
    gfx2d.js            ← 2D Canvas 오버레이(탄환·파티클·빔·체인·충격파·아이템·플로터·미세진동·지원 드론) + WebGL 손실 시 전체 2D 폴백 렌더러
    game.js             ← 시뮬레이션: 플레이어·자동연사·보조무기·윙맨·필살기 3종(필살/전술/지원 차별화)·지원 드론 편대·미세진동(microVibe)·탄막·보스 AI(2페이즈)·아이템·충돌·클리어/게임오버·초레어 시네마틱(5%)
    ui.js               ← 타이틀·격납고·50스테이지 작전 구역·HUD(🔺 필살기 3버튼)·모달·시네마·브리핑·멀티 로비 미리보기·인앱 히스토리 스택(뒤로가기)
  test/
    qa_v4.py            ← v0.4.0 종합 QA (PC·MO): 50스테이지/난이도/필살기 3종 🔺/5% 시네마틱/멀티 어댑터/폴백/세이브/뒤로가기
    qa_specials.py      ← v0.5.2 필살기 3종 차별화 + 진동 -40% QA (PC·MO): 필살(기체별 시그니처)/전술(EMP+슬로우+유도 살보)/지원(드론 편대+HULL 회복+방어막)/미세진동·햅틱(HEROES VIB_PATTERNS ×0.60 대조)/폴백/스크린샷
    portal_mock.html    ← 뒤로가기 QA용 직전 페이지(포털) 목
    qa.py               ← 기존 종합 QA (PC 1280×800 / MO 390×844 / 5테마·5기체 / 2D 폴백 / 자연 진행) — 스토리 게이트 대응 패치
    qa_upgrade.py       ← 3단계 업그레이드 QA (스토리 영상·3D 기체·5단계 BGM·세이브 보존·2D 폴백·콘솔 오류 0) — PC/MO 각 66항목
    smoke.py, walk.py   ← 로드 스모크 · 화면 순회 보조 스크립트
    shots/              ← QA 스크린샷 (검수용, QA 재실행 시 PNG로 다시 생성)
    qa_result*.json · qa_upgrade_result.json
```

## 빌드

```bash
cd tmp/JuGu/sky-war && python3 build.py     # → index.html (약 5.39MB, sha256 앞 12자리 출력)
```

- `build.py` 는 `media/story_*.mp4`(854×480 · 12초/8초)와 포스터 JPG 를 **data URI 로 index.html 에 내장**(`window.SW_MEDIA`).
  → 미니앱(오프라인 단일 HTML)에서도 스토리 영상이 파일 없이 재생된다. GitHub Pages 는 같은 영상이 `sky-war/media/` 에도 있어 직접 링크/다운로드 가능.
- `audio/bgm_*.mp3` 는 `audio/` 상대 경로로 불러온다(미니앱 업로드 시 폴더의 audio/ 가 함께 포함 · GitHub Pages 에도 동일).

## 3단계 업그레이드 (2026-12-26)

### 1) 메인 스토리 영상 5편 + 시네마/브리핑
- **생성**: `videos` CLI(생성형 영상 모델)로 오리지널 SF 프롬프트 5편 → ffmpeg 로 854×480 H.264(high, crf 27, maxrate 420k, faststart) + AAC 64k 리사이즈·압축 (원본 1280×720 24fps)
  - `media/story_00_opening.mp4` — EP.01 궤도의 균열 (12초, 프롤로그 · METRO SKYLINE)
  - `media/story_02_verdant.mp4` — EP.02 정글 요새 계곡 (8초) · `story_03_orbital.mp4` — EP.03 궤도 요새 · `story_04_aether.mp4` — EP.04 천공 신전 · `story_05_infinity.mp4` — EP.05 인피니티 최종전
- **타이틀 「▶ 스토리 영상」 → 시네마 모달**: 5편 목록(포스터·EP·WATCHED/NEW) → 선택 시 모달 안에서 영상 재생 + 시간 동기 자막 + **SKIP ▶▶ 즉시 스킵** + 브리핑 텍스트. 시청한 편은 `save.storySeen` 에 남고 '이 전선으로' 로 바로 출격 가능.
- **첫 출격 브리핑**: 각 작전 구역 첫 `출격 개시` 시 스토리영상 모달이 먼저 열림 → `SKIP ▶▶`/`영상 건너뛰기` 로 즉시 브리핑 텍스트로 전환, `출격 개시`(또는 영상 재생 중 바로) 를 누르면 전투 시작. 한 번 본 전선은 다음부터 바로 출격.
- 영상 재생 중 BGM 은 일시정지, 닫으면 복귀. 가로 넘침 없음(390px 포함).

### 2) 비행기 3D 기체 고도화 (`src/gfx3d.js`)
- **플레이어 5기**: 다층 동체(하부 육각 동체 + 상부 척추/장갑 데크) · 후퇴 주익 + 카나드 · 앞전 스트립 · 윙팁 미사일/윙렛 · 경사 트윈 미익 · **반사 캐노피**(금속 반사 유리 + 프레임 + 시트) · **트윈 엔진 노즐**(노즐 립 + 내부 터빈 **회전 로터**) · **가변 에프터버너 화염**(정점 색상 그라데이션) · 기체별 개성(AEGIS 이중 회전 에너지 실드링 · STORM 전극 코일+링 · VIBRA 스텔스 델타+발광 엣지 · TITAN 4발 엔진+회전 포탑/레이더)
- **적 15종(7 shape)**: arrow — 다트 요격기(덴타익·카나드·트윈 테일·로터·화염) / wing — 와스프·발키리(초승달 날개 + **회전 프로펠러 2기**) / block — 캐리어·브루트(다층 함체·비행갑판·엔진 4기·회전 실드링) / obelisk(6각 오벨리스크·이중 회전링) / ring(팔면체 코어·역회전 링) / needle(침형 랜서) / orb(자이로 코어)
- **보스 5종**: 부위별 디테일 확장 — HIVE 마더십(3층 함체·측면 날개·포탑 포드·엔진 4기·궤도 링·측면 로터) / IRONMAUL(장갑 4층·현측 주포 2문·미사일 포드·회전 레이더) / OMEGA CORE(장갑 클로 4장·역회전 링 2중·회전 위성 노드) / 프로스트(겹친 후퇴 날개·빙결 스파이크·헤일로 링·날개끝 로터) / 타이탄 리바이어던(3층 선체·척추 마디·주포탑 4기·엔진 6기·회전 링 2중)
- **동적 연출**: 좌우 이동 시 실시간 롤(뱅킹) + 살짝 요잉/피칭 · 화염 스케일이 추진(thrust)·기체 속도에 따라 변함 · 회전 로터/링 · 피격 시 흰색 가산 플래시 셸 · 보스 격노 시 회전/화염/코어 박동 가속
- **성능**: 정적 파트는 재질별 1개 메시로 **베이크**(`bake()` — 3각형 단위 병합, 거울 파트 winding 보정), 동적 파트(로터·링·화염·플래시·코어)는 태그로 분리해 clone 후 재사용. 로터/화염은 각각 1메시. 적 6~10메시, 보스 26~45메시(대부분 베이크), 실측 draw calls: MO 보스전 66 · 적 7종 동시 94 · 적/보스 최대 132(PC) (`g3.debugModel()` 로 QA 검증)
- **환경 반사맵**: 절차적 큐브맵(6면 캔버스)을 `scene.environment` 로 적용해 금속·캐노피 반사. WebGL 컨텍스트 손실 시 기존 3D→2D 폴백 그대로 동작.

### 3) 5단계 상황별 BGM (`src/audio.js`)
- **Suno 유료 계정(akajugu · Pro, v6.1 모델)으로 4곡 생성** — 브라우저로 suno.com 로그인 세션에서 직접 생성(인스트루멘탈, 가사 비움) 후 MP3 다운로드 → ffmpeg 2-pass loudnorm **-16 LUFS**(실측 -16.2~-16.3), 44.1kHz stereo **80kbps MP3** 로 인코딩.
- `SW.audio.playBgm(key)`: `title`(타이틀·격납고·작전구역·클리어) / `battle`(1~4전선 웨이브) / `boss`(1~4전선 보스 경고 시점 전환) / `final`(제5전선 인피니티 전선 — 웨이브·최종보스·엔딩).
- 동작: 0.45~0.5초 **크로스페이드** · 같은 곡 재호출 시 **중복 재생 방지** · **첫 사용자 터치/키 입력 뒤 재생**(`onGesture`) · 일시정지 시 정지/재개 · `visibilitychange` 로 탭 숨김 정지·복귀 시 재개 · 게임오버 시 정지 · **BGM ON/OFF 토글**(`save.bgm`, SFX 토글과 독립, 타이틀 하단 두 번째 줄).
- 세이브 호환: 기존 `skw_save_v1` 필드 100% 유지 + `bgm`, `storySeen` 만 추가(없는 구버전 세이브는 기본값으로 로드).


## 4단계 업그레이드 — v0.4.0 (2026-12-26)

### 1) 50스테이지 (5전선 × 10) · 순차 난이도 곡선 (`src/data.js`)
- `SW.STAGES` 50개 자동 생성: `STAGE 01~50`, 전선별 10스테이지 (1전선 01~10 메트로 · 2전선 11~20 정글 · 3전선 21~30 궤도 · 4전선 31~40 천공 · 5전선 41~50 인피니티)
- **5단위 중간보스**(05·15·25·35·45, MID BOSS) · **10단위 챕터 보스**(10·20·30·40·50, CHAPTER BOSS, 기존 보스 5종) · 나머지는 스테이지 수호기(GUARD, 챕터 보스 모델 축소판)
  - 챕터 보스 HP: 7,176 → 11,861 → 18,165 → 25,789 → 40,645 (10→50스테이지 단조 증가)
- 난이도 계수(스테이지 i=0~49): 적 HP ×(1+0.07i+1.1(i/49)²)=1.00→**5.53** · 적 탄속 ×(1+0.006i)=1.00→**1.29** · 적 사격 간격 ×1/(1+0.007i) (더 자주 쏨) · 적 피해 ×(1+0.004i)
- 웨이브: 전선 기본 웨이브(17~24개)에 tier·전선에 따라 추가 웨이브(최대 31개)·수량 배율(최대 2.4배)·스트림 간격 압축(최소 0.62배) 적용 → 적 수 86(01) → 274(50), 길이 32s → 49.9s
- **스테이지 선택 UI**: 상단 전선 탭 5개(가로 스크롤 · 클리어 n/10 · LOCKED) + 현재 전선 타일 10개(2열 그리드, 번호/이름/Lv·GUARD·MID·BOSS/상태 CLEAR·OPEN·LOCK) + 상세(보스·위협도 10칸·배율·보상·브리핑) — 390×844에서 한 화면에 스크롤 없이 표시
- 스토리 5편은 각 챕터 첫 스테이지(01·11·21·31·41) 첫 출격 시 브리핑으로 연결 (`SW.STORIES[i].stage = 0,10,20,30,40`, `storySeen`은 챕터 0~4)

### 2) 필살기 3종 · 🔺 삼각형 배치 (`src/game.js`, `src/gfx3d.js`, `src/gfx2d.js`)
- 기체마다 **전술 특수기(TAC, 쿨다운 8~11s) · 지원기(SUP, 쿨다운 14~16s) · 초필살기(ULT, 게이지 100%)** 3종
  - ARC: 랜스 버스트(1.2초 관통 빔) / 애프터버너(6초 속도 1.6·연사 1.35배) / 오버드라이브 비전
  - AEGIS: 디스크 노바(확산 충격파+9방향 디스크) / 이지스 돔(4초 무적+적탄 지속 소거) / 이지스 노바
  - STORM: 체인 템페스트(최대 8기 연쇄 번개) / EMP 서지(전탄 소거+3초 사격 봉쇄) / 묠니르 폭풍
  - VIBRA: 소닉 레이브(3연 충격파+1.6초 연사 1.8배) / 페이즈 클로크(3초 무적+시간 감속) / 팬서 러시
  - TITAN: 모탈 배럿(관통 중포 3발) / 아이언 월(4.5초 피해 65% 감소+충격파) / 타이탄 브레이커
- **HUD**: 원형 버튼 3개(52px)를 **위 1개(필살) · 아래 좌(전술)·우(지원) 2개** 삼각형으로 배치. 각 버튼에 링 게이지(쿨다운/차지)·남은 초·READY·active 펄스. 390px에서 우하단 112×110px, 좌측 정보와 겹치지 않음
- 입력: 버튼 터치 · 키보드 `Q/1`(전술) `E/2`(지원) `Space/Z/3`(초필살기)
- **3D 연출**: `SW.g3.fxPlay(kind, opts)` — ring(확산 링) · beam(수직 빔) · dome(가드 돔, 플레이어 추적) · flash · bolt(번개). 2D 폴백에서도 충격파/빔/체인/오라가 그려진다

### 3) 초레어 3D 시네마틱 — 필살기 사용 시 **정확히 5%** (`SW.cinematic`, `SW.CINEMATICS`)
- 모든 필살기(전술·지원·초필살기) 발동 시 `SW.cinematic.chance = 0.05` 로 판정 → 발동하면 기체별 고유 이벤트 2종 중 1종(총 10종):
  - ARC-01: **오비탈 하이퍼 빔**(궤도 하이퍼 빔 + 카메라 틸트) · **트윈 랜스 크로스**
  - AEGIS-02: **골든 트리플 돔**(황금 3중 돔) · **리플렉트 월**(반사 편대 쇼크웨이브)
  - STORM-03: **뇌신 폭풍 소용돌이**(3D 번개 폭풍) · **천둥의 심판**(연쇄 대낙뢰)
  - VIBRA-04: **섀도우 파이브**(스텔스 분신 5기 일제 사격) · **디멘션 웨이브**
  - TITAN-05: **위성 궤도 포격**(6연 폭격) · **오버드라이브 쿼드**(4발 초중포)
- 연출: 2.2~2.6초 **슬로우모션**(게임 시간 ×0.45) + **3D 카메라 줌인·틸트·FOV 펀치**(`g.startCineCam`) + 초대형 fxPlay 이펙트 + `#rareBanner` 배너(ULTRA RARE · 코드 / 이벤트명 / 부제) + 전용 SFX(`cinematic`) + 대미지 폭발(rareBlast)
- 테스트 훅: `SW.cinematic.forceNext(idx)` (다음 필살기에 강제 발동) · `SW.cinematic.resetStats()` · `SW.cinematic.state()` · `SW.g3.debugCam()` · `SW.g3.debugFx()`

### 4) Google Play 멀티플레이 확장 어댑터 (`src/net.js`)
- `SW.net`: 전송 어댑터 레지스트리(`register/use/connect/send/on/disconnect/status`) — 지금은 오프라인 **`local-preview`** 루프백 어댑터만 등록. 출시 시 `SW.net.register('playgames', factory)` 또는 `SW.multiplayer.attachTransport('playgames', factory)` 로 Play Games Services 실시간 어댑터를 끼우면 됨
- `SW.multiplayer`: 로비 상태(open/mode coop·versus/code/slots 4) · 플레이어 슬롯(로컬/준비/기체/팀) · 동기화 이벤트 상수(`lobby:join·leave·ready·mode·ship·start`, `sync:state·input·event·score`, `net:ping`) · 이벤트 로그 · 15Hz 상태 스냅샷 훅(`syncFrame(G, dt)` — realtime 어댑터가 붙었을 때만 동작) · 원격 상태(`remotePlayers()`)
- **타이틀 카드(2026-12-27 문구 정리)**: `MULTIPLAYER — 준비 중 · 미리보기만 가능 (실서버 미연결)` → 미리보기 모달(모달 제목 `멀티플레이 로비 (미리보기)` · "실제 서버에 연결되지 않아 다른 기기와 함께 플레이할 수 없습니다" 안내 · CO-OP/VERSUS 전환 · 4슬롯 · 준비 토글 · 게스트 미리보기 · ROOM CODE · 이벤트 로그 · 어댑터 상태). 이전 문구 `COMING SOON · Google Play 확장 예정` 은 목업을 실제 출시 예정 기능처럼 보여줘 정리.

### 5) 뒤로가기 — 인앱 히스토리 스택 (`src/ui.js`)
- 화면/모달이 바뀔 때마다 `history.pushState` 로 한 단계씩 쌓는다(110ms 폴 + 클릭/키 이벤트 즉시 폴, hyper-dodge와 같은 패턴)
- **폰 하단 뒤로가기(`popstate`)·상단 ‹ 버튼(`#ttBack·#hgBack·#stBack`)** 은 언제나 직전 화면/모달로: 전투 중 첫 뒤로가기 → **일시정지(경기 유지)**, 한 번 더 → 스테이지 선택. 브리핑 모달 → 출격은 한 단계로 합침
- **타이틀(루트)에서만** 앱 밖으로: `history.back()`(없으면 https 대문 `../`). 타이틀 상단 ‹ 버튼도 동일
- 세이브 호환: `skw_save_v1` 기존 필드 100% 유지 — `clearedStages` 허용 범위 0~49로 확장, `storySeen`은 챕터 0~4(구버전 0~4 값 체계 그대로), `bestStage` 0~49 clamp

## 조작

| 입력 | 동작 |
|---|---|
| 화면 드래그 (터치·마우스) | 기체 이동 (터치한 지점 기준 상대 이동 — 손가락에 기체가 가려지지 않음) |
| WASD / 방향키 | 기체 이동 |
| (자동) | 연사는 항상 켜짐. 보조무기는 아이템으로 획득 |
| 필살기 버튼 3종 (🔺) | 위: **필살** — 기체별 시그니처 궁극기(게이지 100% · Space·Z) / 아래 왼쪽: **전술** — EMP+슬로우 모션+정밀 유도 미사일 살보(쿨다운 · Q·1) / 아래 오른쪽: **지원** — 드론 편대 4기+HULL 회복+방어막(쿨다운 · E·2) |
| 상단 ‹ 버튼 | 직전 화면으로 복귀 (타이틀에서는 직전 페이지/대문) |
| 일시정지 버튼 / P · Esc | 일시정지 (재개·재시작·기지로) |
| 좌상단 ‹ / 시스템 뒤로가기 | 직전 화면으로 복귀 (플레이 중이면 일시정지 · 스토리 모달은 닫기) |

## 1~2단계 구현 범위 (유지)

- **전투**: 종스크롤, 자동 연사, 적 탄막 회피, 피격 무적 1.5초, 방어막 1회 흡수
- **기체 5종** (외형·주무기 5레벨·보조무기·궁극기 모두 차별화) — ARC 오버드라이브 비전 / AEGIS 이지스 노바 / STORM 묠니르 폭풍 / VIBRA 팬서 러시 / TITAN 타이탄 브레이커
- **스테이지 5개**: 각기 다른 배경(3D 2.5D 패럴랙스)·적 3종·웨이브 17~19개·보스(2페이즈, 50%에서 격노)·보스 전용 공격 패턴 8종
- **아이템**: W·M·S·G·U·H (자석 흡수) · **UI**: 타이틀·격납고·작전구역·HUD·일시정지·클리어·엔딩·게임오버·랭킹(TOP 8)·조작법 모달
- **저장**: `localStorage.skw_save_v1` — best, totalScore, runs, kills, bestStage, playSec, clearedStages, unlockedShips, ranking[8], sfx, bgm, storySeen, lastShip, lastStage
- **해금**: STAGE 01 클리어 또는 15,000점 → AEGIS-02 / 45,000 → STORM-03 / 90,000 → VIBRA-04 / 160,000 → TITAN-05. 다음 스테이지는 이전 스테이지 클리어로 개방
- **2D 폴백**: `webglcontextlost` 시 `SW.g3.mode='2d'`, `gfx2d.js` 가 배경·기체·탄막·보스까지 전부 Canvas 2D 로 렌더

## 2026-12-26 보강 — 모바일 필살기 3버튼 즉발 터치 · 3-프로필 저장

### 1) 모바일 필살기 버튼(`#btnUlt` · `#btnSp1` · `#btnSp2`) 즉발 터치 (`src/ui.js`, `src/style.css`)
- 기존: `click` 리스너만 있어 손가락을 **떼야** 발동(드래그 중 두 번째 손가락 탭은 click 이 취소될 수 있음).
- 변경: `pointerdown`(마우스·터치·펜) + `touchstart`(구형 WebView 폴백)에서 `stopPropagation()` + `preventDefault()` 로 캔버스 드래그(`pointerId`)와 분리하고 **닿는 순간 같은 태스크에서 즉시 `SW.game.trySpecial(slot)` 호출**(실측 0.0~0.2ms).
- 중복 발동 방지: 같은 탭에서 뒤따라오는 touchstart·pointerdown·click 은 120ms 디듀프로 1회만 발동. `click` 은 키보드(Enter/Space → `detail===0`) 폴백으로만 사용.
- 히트 영역: `.spec-btn::after` 로 보이는 원(52px)보다 5px 큰 **62px 원**까지 터치 인정. `touch-action:none`, `-webkit-tap-highlight-color:transparent`, 누를 때 `.down` 시각 피드백.
- 검증: `qa_jugu_full_20261226/test_skywar_touch.py` (CDP 멀티터치: 한 손가락 드래그 중 다른 손가락으로 즉발 · touchEnd 이전 발동 · 중복 0 · 키보드 폴백) **16/16 PASS**.

### 2) 사용자 프로필 3종 — 지후 · 아빠 · 게스트 (`src/core.js`, `src/ui.js`, `src/template.html`, `src/style.css`)
- **저장 슬롯**: 지후 = 기존 키 `skw_save_v1` 그대로 승계(기존 세이브 100% 보존 · 마이그레이션 불필요) / 아빠 = `skw_save_profile_dad_v1` / 게스트 = `skw_save_profile_guest_v1`. 활성 프로필은 `skw_active_profile_v1` (없으면 `지후`).
- **전환 UI**: 타이틀 화면에 3개 프로필 칩(현재 프로필 강조 · BEST 표시) — 한 번 누르면 바로 전환, 현재 칩을 누르면 프로필 상세 모달. **일시정지 모달**에 `👤 프로필` 버튼 → 프로필 모달(전환하면 이번 출격 종료 후 타이틀 · `계속하기`로 복귀 가능).
- 프로필마다 점수·해금 기체·스테이지 클리어·설정(sfx/bgm)·선택 기체/스테이지가 완전히 분리된다. 전환 시 현재 프로필을 먼저 저장하고 새 프로필을 로드한다.
- 검증: `qa_jugu_full_20261226/test_skywar_profiles.py` **PC 34/34 · MO 34/34 PASS** — 기존 `skw_save_v1` 원문 불변 승계, 3프로필 독립 키 분리, 새로고침 후 활성 프로필 유지, 인게임 전환(출격 종료→타이틀), 모달 전환.

## v0.5.2 — 난이도 +20% · 진동 -40% (2026-12-27)

사용자 요청 "스카이워 난이도는 20%올리고 진동은 40%더 내려줘" 반영. `src/data.js` 의 **`SW.DIFF_SCALE = 1.20`** 하나로 v0.5.1 의 스테이지·적·보스 난이도 계수 전체를 ×1.20 했고, v0.5.1 에서 HEROES 계열로 올린 햅틱 펄스 길이와 미세진동(`tremor`) 진폭을 **×0.60(진동 -40%)** 했다. 50스테이지 구조·기체 5종/필살기 3종 차별화·3프로필 세이브(`skw_save_v1` 승계)·5% 초레어 시네마틱·Suno BGM 4곡은 그대로다.

### 1) 난이도 ×1.20 (`src/data.js SW.DIFF_SCALE = 1.20`, `src/game.js`)

| 항목 | v0.5.1 (STAGE 01 → 50) | v0.5.2 (STAGE 01 → 50) | v0.5.1 대비 |
|---|---|---|---|
| 적 HP 배율 `hpMul` | 1.00 → 5.53 | 1.20 → 6.636 | ×1.20 |
| 적 탄속 배율 `spdMul` | 1.00 → 1.294 | 1.20 → 1.553 | ×1.20 |
| 적 사격 간격 `rateMul` (짧을수록 자주) | 1.000 → 0.745 | 0.833 → 0.621 | 사격 빈도 ×1.20 |
| 적 피해 배율 `dmgMul` | 1.00 → 1.196 | 1.20 → 1.435 | ×1.20 |
| 웨이브 수량 배율 `boost` | 1.00 → 2.40 | 1.20 → 2.88 | ×1.20 |
| 웨이브 수량 상한 (역할 a / b) | 14 / 9 | 17 / 11 | ×1.20 |
| 스트림·다이브 간격 `gapMul` | 1.00 → 0.62 | 0.83 → 0.52 | 간격 20% 촘촘 |
| 추가 웨이브 수 `extraN` · 웨이브 수 | 0 → 12 · 17~31개 | 0 → 12 · 17~31개 (동일) | 구조 유지 |
| 스테이지 적 수 `enemyTotal` (01·10·20·30·40·50) | 86·199·234·262·233·274 | 103·234·290·317·276·328 | 1.14~1.24배(평균 1.19배) |
| 보스 HP (STAGE 01 수호기 → 50 챕터보스) | 1,248 → 40,645 | 1,498 → 48,774 | ×1.20 (50단계 전부 정확히 1.200) |
| 챕터 보스 HP (10→50) | 7,176 → 11,861 → 18,165 → 25,789 → 40,645 | 8,611 → 14,233 → 21,798 → 30,947 → 48,774 | ×1.20 |
| 보스 탄속 `sm` | 1.00 → 1.196 | 1.20 → 1.435 | ×1.20 |
| 보스 발사 간격 `rm` | 1.00 → 0.803 | 0.833 → 0.669 | 빈도 ×1.20 |
| 보스 피해 `dm` | 1.00 → 1.392 | 1.20 → 1.670 | ×1.20 |
| STAGE 50 타이탄 리바이어던 패턴① (wall) | 탄속 27.51 · 간격 0.884 · 피해 17 | 탄속 33.01 · 간격 0.736 · 피해 20 | ×1.20 |

- `SW.DIFF_SCALE = 1.20` 이 `src/data.js` 한 곳에서 적 HP·탄속·사격 간격·피해·웨이브 수량·상한·간격·보스 HP·탄속·발사 간격·피해에 곱해진다. `src/game.js` `addEnemy` 의 폴백 HP 배율에도 같은 상수를 적용.
- 50스테이지 곡선 단조 증가(적 HP·탄속·피해 ↑, 사격 간격 ↓), 전선별 적 수·보스 HP 증가, 중간보스 > 직전 수호기, 연속 스테이지 적 수 비감소(45/45쌍) 모두 유지.

### 2) 진동 -40% (`src/core.js SW.HAPTIC_PATTERNS`, `src/game.js microVibe`, `SW.VIBE_SCALE = 0.60`)

| 상황 | v0.5.1 (HEROES 계열) | v0.5.2 = `Math.round(v × 0.60)` |
|---|---|---|
| 일반 명중 `hit` | `[8]` | `[5]` |
| 연속 격파 `combo` · 피격 `damage` · 궁극기 준비 `ready` | `[14,10,12]` | `[8,6,7]` |
| 강타격 `heavy` · 전술 EMP `tac` | `[24,14,24]` | `[14,8,14]` |
| 크리티컬 `crit` · 지원 드론 `sup` | `[34,20,40]` | `[20,12,24]` |
| 필살 `ult` · 보스 등장 `bossIn` | `[55,30,90,30,140]` | `[33,18,54,18,84]` |
| 보스 처치·페이즈 `clear` · 초레어 `cinematic` | `[80,50,160,50,240,60,320]` | `[48,30,96,30,144,36,192]` |

| 미세진동 `tremor` (화면 px / 지속 ms) | v0.5.1 | v0.5.2 (×0.60) |
|---|---|---|
| 전술 `tac` | 2.4px / 150ms | 1.44px / 150ms |
| 지원 `sup` | 2.6px / 160ms | 1.56px / 160ms |
| 필살 `ult` | 3.2px / 200ms | 1.92px / 200ms |
| 초레어 시네마틱 `cinematic` | 3.4px / 220ms | 2.04px / 220ms |
| 초레어 폭발 `rareBlast` | 2.8px / 170ms | 1.68px / 170ms |
| 타이탄 중력파 (필살 중) | 2.0px / 130ms | 1.2px / 130ms |

- `microVibe` clamp 를 1.2~2.1px 로 축소(기존 2.0~3.5px). 지속 시간(ms)·스로틀 gap·여운(`G.calmT`) 가드·`G.shake` 미사용은 그대로.
- `SW.VERSION = '0.5.2-diff20-vibe60-1227'`.

### 3) v0.5.2 QA · 빌드
- `python3 qa_specials.py pc|mo` → **PC 92/92 · MO 92/92 PASS (FAIL 0)** — 햅틱 패턴이 `HEROES VIB_PATTERNS ×0.60`(진동 -40%) 인지, 전술/지원/필살 tremor 1.44/1.56/1.92px·150/160/200ms, 모든 `navigator.vibrate` 호출이 HEROES×0.60 패턴 집합 안인지, `G.shake` 증가 0, 3D 카메라 변위 ≤2.2px.
- `python3 qa_v4.py pc|mo` → **PC 132/132 · MO 132/132 PASS (FAIL 0)**. 새 검사 `난이도 v0.5.2 +20%: SW.DIFF_SCALE=1.20 · 적 HP·탄속·사격 빈도·피해·보스 HP 가 v0.5.1 스케일 ×1.20` 추가. §E 전술 유도 미사일 검사는 발동 순간(`SW.game.trySpecial` 반환 직후) 에 세도록 보강(220ms 뒤에는 빠른 유도탄이 이미 적에게 닿아 사라질 수 있음).
- `test_skywar_touch.py local mo` → **16/16 PASS**
- `tools/ci/verify_site.py` → **PASS 235 · FAIL 0 · WARN 0**
- 빌드 `index.html` 5,646,572 bytes(5.38MB) · **sha256 앞 12자리 `79e4d137218a`** · md5 `ff64cf6189185272db339c9633d156ff`

## v0.5.1 — HEROES 수준 진동 튜닝: 필살기 3종 구분 햅틱 + 타격·클리어·보스 햅틱 (2026-12-27)

사용자 요청 "스카이워도 히어로즈 레전같은 진동이 느껴졌으면해" 반영. `heroes/js/battle.js` 의 실제 진동 구현(`VIB_PATTERNS` 6단계 · `vibrate(tier, gapMs)`)을 전수 확인하고, SKY WAR 의 햅틱을 **HEROES 와 같은 패턴 계열**로 올렸다(v0.5.0 의 `navigator.vibrate(12)` 단발은 안드로이드 기기에서 거의 체감되지 않았다).

### 1) HEROES 실제 패턴 ↔ SKY WAR 적용 비교
| 상황 | HEROES (`heroes/js/battle.js`) | SKY WAR (`src/core.js SW.HAPTIC_PATTERNS`) |
|---|---|---|
| 일반 명중 | tier0 `[8]` — `vibrate(0, 55)` | `hit` `[8]` — 스로틀 200ms |
| 연속 콤보 | tier1 `[14,10,12]` — `vibrate(1, 55)` | `combo` `[14,10,12]` — 적 격파, 스로틀 90ms |
| 피격 | `vibrate(1, 60)` → `[14,10,12]` | `damage` `[14,10,12]` — 스로틀 120ms |
| 궁극기 게이지 100% | `vibrate(1, 50)` → `[14,10,12]` | `ready` `[14,10,12]` — 스로틀 500ms |
| 강공격 | tier2 `[24,14,24]` — `vibrate(2, 55)` | `heavy` `[24,14,24]`(28+ 피해, 160ms) · **`tac` 전술 EMP `[24,14,24]`** |
| 크리티컬 | tier3 `[34,20,40]` — `vibrate(3, 90)` | `crit` `[34,20,40]`(보스 28+ 피해, 200ms) · **`sup` 지원 드론·회복 `[34,20,40]`** |
| 필살기(궁극기) 발동 | tier4 `[55,30,90,30,140]` — `vibrate(4)` | **`ult` 필살 발동 `[55,30,90,30,140]`** · `bossIn` 보스 등장 `[55,30,90,30,140]` |
| 보스 처치·페이즈 전환 | tier5 `[80,50,160,50,240,60,320]` — `vibrate(5)` | `clear` `[80,50,160,50,240,60,320]`(보스 격파 · 2페이즈 격노) · `cinematic` 5% 초레어 `[80,50,160,50,240,60,320]` |

### 2) 바뀐 점 (`src/core.js`, `src/game.js`, `src/gfx2d.js`, `src/gfx3d.js`)
- **전술·지원·필살 3종 햅틱 리듬 분리**: 전술 `[24,14,24]`(62ms·짧은 두 번) / 지원 `[34,20,40]`(94ms·묵직한 두 번) / 필살 `[55,30,90,30,140]`(345ms·점점 커지는 세 번) — HEROES tier2·tier3·tier4 와 같은 값.
- **미세 화면 떨림(tremor) 소폭 보강**: 진폭 2.0~3.5px · 지속 120~220ms (전술 2.4px/150ms · 지원 2.6px/160ms · 필살 3.2px/200ms · 초레어 시네마틱 3.4px/220ms). `G.shake` 대형 흔들림은 v0.5.0 처럼 쓰지 않는다(발동 순간 `G.shake` 증가 0).
- **타격·클리어·보스 햅틱 추가(스로틀)**: `SW.haptic.event(kind)` — gap(ms) 스로틀(HEROES `vibrate(tier, gapMs)` 방식) + `G.calmT` 여운 가드로 특수기·필살 패턴이 울리는 동안 잔진동이 덮어쓰지 않게 했다. 적 격파 `combo` · 28+ 피해 `heavy` · 보스 28+ 피해 `crit` · 피격 `damage` · 방패 파괴 `heavy` · 궁극기 준비 `ready` · 보스 등장 `bossIn` · 보스 2페이즈/격파 `clear` · 5% 초레어 `cinematic`.
- 미지원 환경은 조용히 무시(기존과 동일). `SW.haptic.log` 레코드에 `label·totalMs·src(special|event)` 추가, `SW.debug.clearVibeLog()` 는 로그+스로틀 시계를 함께 초기화. 버전 `SW.VERSION = '0.5.1-heroes-haptic-1227'`.

### 3) v0.5.1 QA
- `python3 qa_specials.py pc|mo` → **PC 92/92 · MO 92/92 PASS (FAIL 0)** — `heroes/js/battle.js` 의 `VIB_PATTERNS` 원문을 직접 읽어 SKY WAR 패턴과 일치 확인, 전술/지원/필살 tremor(진폭·지속)·패턴 구분, 모든 `navigator.vibrate` 호출이 HEROES 패턴 집합 안인지, `G.shake` 증가 0, 3D 카메라 변위 ≤3.5px.
- `qa_v4.py` → **PC 131/131 PASS** · MO 130/131 (초레어 시네마틱 arc 카메라 타이밍 플레이크 — v0.5.0 과 동일한 기존 현상)
- `test_skywar_touch.py local mo` → **16/16 PASS**
- `tools/ci/verify_site.py` → **PASS 235 · FAIL 0 · WARN 0**
- 최종 빌드 `index.html` 5.38MB · **sha256 앞 12자리 `71779e23f213`**

## v0.5.0 — 필살기 3종(필살 / 전술 / 지원) 차별화 + 발동 시 미세진동 (2026-12-26)

사용자 요청 "스카이워 필살기 각각 다르게 구현하고 발동시 미세진동만 발현됐음 좋겠어" 반영. 세 버튼의 역할을 완전히 분리하고, 발동 순간의 화면 흔들림을 얕은 미세 진동(1.5~3px · 120~180ms)으로만 낸다.

### 1) 버튼별 정체성 — 한눈에 "필살 / 전술 / 지원" 구분
| 버튼 | 이름 | 입력·자원 | 핵심 메커니즘 | 색 |
|---|---|---|---|---|
| 위 `#btnUlt` | **필살** | 게이지 100% · Space/Z/3 | 기체별 시그니처 대형 궁극기 (5종 모두 메커니즘이 다름) | 보라/금 |
| 아래 좌 `#btnSp1` | **전술** | 쿨다운 8~11s · Q/1 | **적탄 전체 소거(EMP) + 적 사격 봉쇄(1.5~2.2s) + 슬로우 모션(1.2~1.9s) + 정밀 유도 미사일 일제 사격** | 앰버 |
| 아래 우 `#btnSp2` | **지원** | 쿨다운 14~16s · E/2 | **드론 편대 4기 소환(8~10초 지속 편대 사격) + HULL 일부 회복 + 방어막 +1** (+기체별 보호 필드) | 시안 |

- HUD 버튼 title/aria-label 도 역할 설명으로 갱신(`필살 · 기체별 시그니처 궁극기`, `전술 · EMP + 슬로우 모션 + 유도 살보`, `지원 · 드론 편대 4기 + HULL 회복 + 방어막`). 격납고 상세의 `필살/전술/지원` 라벨은 색상으로 구분(보라/앰버/시안).
- 지원 상태 표시: HUD 우상단 pill `DRONE n` + 지원 버튼 active(남은 시간) — 드론 편대 지속 동안 표시. `G.drones` · `p.droneT/droneN` 상태, `SW.debug.state()` 에 `drones/droneT/droneN/tremor/shake/calmT/ultBomb/ultWave` 추가.

### 2) 필살(궁극기, `#btnUlt`) — 기체별 시그니처 대형 궁극기 (`src/game.js`, `src/data.js`)
| 기체 | 이름 | v0.5.0 연출·타격 패턴 |
|---|---|---|
| ARC-01 아크 스트라이커 | 오버드라이브 비전 | **초대형 궤도 레이저 스윕** — 화면 전체 높이의 거대 빔(폭 7.2 · 판정 4.0)이 2.8초간 좌우로 쓸며 닿는 적·적탄을 소거(`beam.full/sweep`). 3D 이동 빔 + 스윕 지점 링/플래시 |
| AEGIS-02 이지스 실드윙 | 이지스 노바 | 3중 확산 방패 충격파 + **2.4초 전화면 플라즈마 폭격 9연타**(0.22s 간격 · 60피해) + 4.4초 무적 방어막 |
| STORM-03 스톰 브레이커 | 묠니르 폭풍 | **2.8초 22연속 추적 연쇄 낙뢰** — 적/보스를 추격해 착탄, 주변 적 2기에게 연쇄 번개가 튐. 3D 상단 낙뢰 볼트 + 충격 링 |
| VIBRA-04 팬서 인터셉터 | 팬서 러시 | **초고속 분신 연쇄 참격** — 3.2초간 0.12초 간격으로 분신 참격선이 적을 추격(34피해 · 4.2 범위), 슬로우 모션 + 연사 2배 + 충격파 펄스 |
| TITAN-05 타이탄 헤비 | 타이탄 브레이커 | **방어막(3D 돔) + 3연속 중력파 충격** — 78 범위 140피해(중장갑 1.6배) · 매 파동마다 적을 충격 중심으로 끌어당김(`gravityPull`) · 적탄 소거 |

### 3) 전술(`#btnSp1`) — 전황 제어: 전술 EMP + 슬로우 모션 + 정밀 유도 미사일 살보
- 공통: **적탄 전체 소거**(`clearBullets`) · **적 사격 봉쇄**(`empT`) · **슬로우 모션**(`slowT` · 적탄 32% 속도 + 2D 슬로우 비네트) · EMP 2D 충격파(피해 0) + 3D EMP 링·슬로우 필드 돔 · **정밀 유도 미사일 일제 사격**(`homing` 탄환).
- 기체별 살보: ARC 10발 유도 미사일(16피해 · emp 1.5s · slow 1.4s) / AEGIS 8발 유도 실드 디스크(15 · emp 2.0s) / STORM 8발 유도 연쇄 번개(14 · chain 2 · emp 2.2s) / VIBRA 12발 유도 소닉 다트(10 · homing 7 · slow 1.9s) / TITAN 6발 중형 유도 로켓(28 · 폭발 4.5 · slow 1.2s).
- 필살·지원과 완전히 분리: 드론을 소환하지 않고, 궁극기를 발동하지 않으며, HULL을 회복하지 않는다.

### 4) 지원(`#btnSp2`) — 아군 편대: 드론 편대 4기 + HULL 회복 + 방어막
- 공통: **드론 편대 4기 소환**(8~10초 · 주변을 선회하며 지속 편대 사격 — 자동연사와 별개로 계속 발사) · **HULL 일부 회복**(20~30) · **방어막 +1** · 2D/3D 등장 링·플래시.
- 3D 드론 모델(`gfx3d.js buildDrone(style)`): 6각 포드 + 후퇴익 + 발광 코어 + 회전 로터/링 + 화염, 기체별 색(ARC 녹색 / AEGIS 시안 / STORM 하늘 / VIBRA 보라 / TITAN 앰버). `g.ensureDrones(n, style)` 풀 4기 재사용, `SW.g3.debugModel().drones/droneStyle` 로 검증. 2D 폴백에서도 드론 4기 표시.
- 기체별: ARC 스트라이크 윙(HULL +20 · 9초) / AEGIS 이지스 가디언(+25 · 9초 · **3초 가디언 필드 guardT**) / STORM 테슬라 드론(+18 · 8초 · 연쇄 번개) / VIBRA 팬텀 드론(+18 · 8초 · 고속 연사) / TITAN 리페어 크루저(+30 · 10초 · **2.5초 피해 65% 감소 fortT**).

### 5) 발동 시 미세진동만 (`src/core.js SW.haptic`, `src/game.js microVibe`, `src/gfx3d.js`, `src/gfx2d.js`)
- **화면**: 대형 `G.shake` 대신 별도의 **`G.tremor`** — 진폭 **1.5~3px**(전술 2.0 · 지원 2.2 · 필살 2.6px) · 지속 **120~180ms**(전술 130 · 지원 140 · 필살 150ms) 짧은 감쇠. 3D 카메라는 px 진폭을 월드 단위로 환산(`2·camDist·tan(fov/2)/뷰포트높이`)해 좌우/상하 1px 미만~3px만 흔들고, 2D 캔버스(폴백·오버레이)는 같은 px 진폭으로 translate 한다. 실시간(tick)으로 감쇠해 슬로우모션·시네마틱 중에도 창 안에 끝난다.
- **발동 순간의 `G.shake`(대형 흔들림)는 제거**했다: tryUlt/trySpecial/titan 파동/초레어 시네마틱(`rareBlast`·`triggerCinematic`)이 모두 `microVibe` 로 대체. 발동 후 1.1초~궁극기 지속시간 동안은 `G.calmT` 로 킬 셰이크 누적도 막는다(발동 직후 대량 격추로 화면이 흔들리지 않게).
- **햅틱**: `SW.haptic.micro(kind)` → `navigator.vibrate` **짧고 약한 패턴만** — 초필살기 `[10, 18, 10]`(총 38ms) · 전술/지원 `12`(12ms 단발) · 시네마틱 `[10, 18, 10]`. 미지원/차단 환경은 조용히 무시, `SW.haptic.log` 에 호출 기록, `SW.debug.vibration()`/`SW.debug.clearVibeLog()` 테스트 훅. *(v0.5.0 당시 기록 — v0.5.1 에서 위 v0.5.1 절의 HEROES 패턴 계열로 교체)*
- 검증: `test/qa_specials.py` 가 발동 순간 `G.shake` 증가 ≤0.01 · `G.tremor` 진폭 1.5~3px/지속 0.12~0.18s · 3D 카메라 변위 ≤3.2px · `navigator.vibrate` 호출이 `12` 또는 `[10,18,10]` 뿐임을 실측(PC·MO 각 86항목 PASS).

### 6) 보존 확인
- 모바일 3버튼 즉발 터치(`pointerdown`/`touchstart` · 62px 히트 영역 · 120ms 디듀프) — `qa_jugu_full_20261226/test_skywar_touch.py` **16/16 PASS**
- 지후·아빠·게스트 3-프로필 분리(`skw_save_v1` 승계) — `test_skywar_profiles.py` **PC 34/34 · MO 34/34 PASS**
- 뒤로가기 스택 · 50스테이지 · Suno BGM 4곡 · 5% 초레어 3D 시네마틱(`SW.cinematic.chance = 0.05`) 그대로 — `qa_v4.py` **PC 131/131 · MO 131/131 PASS**

### 7) v0.5.0 QA · 스크린샷
- `python3 qa_specials.py all` → **PC 86/86 · MO 86/86 (총 172/172 PASS, FAIL 0)** (`qa_specials_result_pc.json` · `qa_specials_result_mo.json`)
- `python3 qa_v4.py pc|mo` → **PC 131/131 · MO 131/131 (총 262/262 PASS)** (`qa_v4_result.json` 병합 · `_pc.json` · `_mo.json`)
- `tools/ci/verify_site.py` → **PASS 235 · FAIL 0 · WARN 0**
- 최종 빌드 `index.html` 5.38MB, **sha256 앞 12자리 `8b748f30550f`**
- 확인 스크린샷(`test/shots/`): `pc_spec_tac_arc.png`(전술 EMP+유도 살보) · `pc_spec_sup_arc.png` / `mo_spec_sup_arc.png`(지원 드론 편대) · `pc_spec_ult_{arc,aegis,storm,vibra,titan}.png` · `mo_spec_ult_{arc,aegis,storm,vibra,titan}.png`(필살 5기) · `pc_spec_sup_titan.png` · `mo_spec_sup_titan.png` · `pc_spec_fallback_2d.png` · `mo_spec_fallback_2d.png`

## QA

```bash
cd tmp/JuGu/sky-war/test
python3 qa_v4.py all   # v0.4.0 종합 QA (PC·MO: 50스테이지·난이도·필살기 3종 🔺·5% 시네마틱·멀티 어댑터·폴백·세이브·뒤로가기)
python3 qa_specials.py all  # v0.5.2 필살기 3종 차별화 + 진동 -40% QA (PC·MO: 전술 EMP/슬로우/유도 살보 · 지원 드론/회복/방어막 · 필살 5기 시그니처 · 미세진동·햅틱(HEROES×0.60 대조) · 2D 폴백)
python3 qa_upgrade.py pc|mo|all   # 3단계(5스테이지 시절) 업그레이드 QA — 아카이브용, v0.4 UI 변경으로 일부 미대응
python3 qa.py pc|mo|themes|fallback|full   # 1~2단계(5스테이지 시절) QA — 아카이브용
```

- **v0.5.2 문구·가독성 정리 재빌드 `sha256:23475561ef87` (2026-12-27 · index.html 5.65MB/5.39MiB)** — MULTIPLAYER 목업 문구 정리, 뒤로가기 소형 버튼 44px·소형 라벨 11px. 난이도(+20%)·진동(-40%) 로직은 v0.5.2 와 동일(src/data.js·core.js·game.js 무변경)
- **v0.5.2 빌드 `sha256:79e4d137218a` (index.html 5.38MB · 난이도 +20% · 진동 -40%)** — `qa_specials.py` PC 92/92 · MO 92/92 PASS, `qa_v4.py` PC 132/132 · MO 132/132 PASS, `test_skywar_touch.py local mo` 16/16 PASS, `verify_site.py` PASS 235 · FAIL 0 · WARN 0 (위 v0.5.2 절 참고)
- **v0.5.0 빌드 `sha256:8b748f30550f` (index.html 5.38MB)** — `qa_specials.py` PC 86/86 · MO 86/86 PASS, `qa_v4.py` PC 131/131 · MO 131/131 PASS, `verify_site.py` PASS 235 · FAIL 0 · WARN 0 · v0.5.1 에서 햅틱을 HEROES 수준으로 상향(`sha256:71779e23f213`)
  · 이전 빌드: `sha256:c6199228419c` → `4a915da3fbe1` → `f539769c4118` (v0.4.0+보강, 5.36MB)
  - `qa_v4.py`: PC **131 / 131 PASS** · MO 130 / 131 (초레어 시네마틱 arc 1건은 부하 시 카메라 타이밍 플레이크 — 수정 전 HEAD 빌드에서도 동일 재현)
  - 2026-12-26 보강 QA: 필살기 터치 16/16 · 3-프로필 34/34(PC·MO) PASS
  - `qa_upgrade.py`: **PC 66 / 66 PASS · MO 66 / 66 PASS (FAIL 0)** — 스토리(시네마 목록 5편·854×480 영상 재생/자막/스킵/storySeen·브리핑 게이트) · 3D(5기 모델 메시·트라이앵글·로터/화염/링/환경맵·적 7 shape·보스 부위·뱅킹 롤 양방향·draw calls) · BGM(타이틀→일반전→보스전→최종전→엔딩, 중복 재생 방지, 일시정지/재개, BGM 토글, visibilitychange, SFX OFF 와 독립) · 구버전 세이브 보존 · 2D 폴백 · 콘솔 오류 0
  - `qa.py`: PC 67 / 67 · MO 65 / 65 · 5테마·5기체 16 / 16 · 2D 폴백 8 / 8 · 자연 진행 5 / 5 (총 161 / 161)
  - 자연 진행(스테이지 01, 스킵 없이): 웨이브→보스→클리어 정상, 탄막 상한 유지
  - 실측 draw calls: MO 보스전 66 · 적 7종 동시 94 · PC 보스전 103 / 적 동시 132 · PC 타이틀 41 (이전 30~50 → 모델 고도화 후에도 100 내외 유지)
- 테스트 환경은 GPU 없는 소프트웨어 렌더(swiftshader)라 FPS 수치는 참고용. 실제 기기 GPU에서 60FPS 목표.
- `AudioContext encountered an error...` 콘솔 메시지는 헤드리스 무음 환경 특성으로 QA에서 제외한다.
