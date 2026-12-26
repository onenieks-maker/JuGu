# HEROES: SKY WAR — 1~3단계 (아케이드 슈팅 · 스토리 영상 · 3D 기체 고도화 · 5단계 Suno BGM)

1942/1943 스타일의 **종스크롤 아케이드 슈팅**. `JuGu` 저장소 안에서 **독립 폴더**(`tmp/JuGu/sky-war/`)로만 작업한다.
(`heroes/` · `jg-tube/` · `jg-beat/` · `index.html`(대문)은 건드리지 않는다)

- 실행 파일: **`index.html`** (단일 자가완결 HTML — Three.js r160 · CSS · JS · 스토리 영상(MP4 data URI) 인라인, 약 **5.27MB**)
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
    audio.js            ← Web Audio 아케이드 SFX 합성 30종 + BGM 엔진(playBgm·크로스페이드·일시정지·토글·visibilitychange)
    gfx3d.js            ← Three.js r160 2.5D + 3D 기체 고도화(베이크 메시 · 동적 파트 · 환경 반사맵 · 뱅킹 롤 · 피격 플래시)
    gfx2d.js            ← 2D Canvas 오버레이(탄환·파티클·빔·체인·충격파·아이템·플로터) + WebGL 손실 시 전체 2D 폴백 렌더러
    game.js             ← 시뮬레이션: 플레이어·자동연사·보조무기·윙맨·궁극기 5종·편대·탄막·보스 AI(2페이즈)·아이템·충돌·클리어/게임오버
    ui.js               ← 타이틀·격납고·작전 구역·HUD·모달·시네마(스토리 목록/재생/스킵)·첫 출격 브리핑·입력·뒤로가기·루프
  test/
    qa.py               ← 기존 종합 QA (PC 1280×800 / MO 390×844 / 5테마·5기체 / 2D 폴백 / 자연 진행) — 스토리 게이트 대응 패치
    qa_upgrade.py       ← 3단계 업그레이드 QA (스토리 영상·3D 기체·5단계 BGM·세이브 보존·2D 폴백·콘솔 오류 0) — PC/MO 각 66항목
    smoke.py, walk.py   ← 로드 스모크 · 화면 순회 보조 스크립트
    shots/              ← QA 스크린샷 (검수용, QA 재실행 시 PNG로 다시 생성)
    qa_result*.json · qa_upgrade_result.json
```

## 빌드

```bash
cd tmp/JuGu/sky-war && python3 build.py     # → index.html (5.27MB, sha256 앞 12자리 출력)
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

## 조작

| 입력 | 동작 |
|---|---|
| 화면 드래그 (터치·마우스) | 기체 이동 (터치한 지점 기준 상대 이동 — 손가락에 기체가 가려지지 않음) |
| WASD / 방향키 | 기체 이동 |
| (자동) | 연사는 항상 켜짐. 보조무기는 아이템으로 획득 |
| ULT 버튼 / Space · Z | 궁극기 발동 (게이지 100%) |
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

## QA

```bash
cd tmp/JuGu/sky-war/test
python3 qa_upgrade.py pc|mo|all   # 3단계 업그레이드 QA (PC·MO 각 66항목, 약 2분/모드)
python3 qa.py pc|mo|themes|fallback|full   # 기존 종합 QA (스토리 브리핑 자동 스킵 패치됨)
```

- **최종 빌드 `sha256:b1f17c73b1eb` (index.html 5.27MB)**
  - `qa_upgrade.py`: **PC 66 / 66 PASS · MO 66 / 66 PASS (FAIL 0)** — 스토리(시네마 목록 5편·854×480 영상 재생/자막/스킵/storySeen·브리핑 게이트) · 3D(5기 모델 메시·트라이앵글·로터/화염/링/환경맵·적 7 shape·보스 부위·뱅킹 롤 양방향·draw calls) · BGM(타이틀→일반전→보스전→최종전→엔딩, 중복 재생 방지, 일시정지/재개, BGM 토글, visibilitychange, SFX OFF 와 독립) · 구버전 세이브 보존 · 2D 폴백 · 콘솔 오류 0
  - `qa.py`: PC 67 / 67 · MO 65 / 65 · 5테마·5기체 16 / 16 · 2D 폴백 8 / 8 · 자연 진행 5 / 5 (총 161 / 161)
  - 자연 진행(스테이지 01, 스킵 없이): 웨이브→보스→클리어 정상, 탄막 상한 유지
  - 실측 draw calls: MO 보스전 66 · 적 7종 동시 94 · PC 보스전 103 / 적 동시 132 · PC 타이틀 41 (이전 30~50 → 모델 고도화 후에도 100 내외 유지)
- 테스트 환경은 GPU 없는 소프트웨어 렌더(swiftshader)라 FPS 수치는 참고용. 실제 기기 GPU에서 60FPS 목표.
- `AudioContext encountered an error...` 콘솔 메시지는 헤드리스 무음 환경 특성으로 QA에서 제외한다.
