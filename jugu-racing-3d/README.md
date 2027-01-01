# JuGu Racing 3D

자동차 물리엔진·AI 경쟁·환경 변화·차량 커스터마이징·모바일 조작을 갖춘 오프라인 3D 레이싱 게임.
`onenieks-maker/JuGu` 저장소의 **독립 프로젝트 폴더**(`jugu-racing-3d/`)이며, 포털(`JuGu/index.html`)의 **T-Log 카드 바로 위**에 진입 카드가 있습니다.

- 라이브: `https://onenieks-maker.github.io/JuGu/jugu-racing-3d/`
- 외부 CDN 의존성 **0건** (오프라인 실행 유지) → `file://`에서는 GLB fetch 제한으로 절차적 모델 자동 폴백
- Three.js **r160**(저장소 `sky-war/vendor/three.min.js` 복사) · Mini3D Runtime **v1.0.0** · 로컬 `vendor/gltfloader.js`(three.js r160 GLTFLoader MIT, vendor-extra에서 분리)
- **CC0 GLB 실제 모델 18종 로컬 포함** — 차량 12종(`models/cars/*.glb`, 총 ~5.0MB) + 도심·야간 건물 6종(`models/buildings/*.glb`, 총 ~1.9MB). 출처·라이선스는 `models/CREDITS.md`(모두 CC0 1.0, Mint/mint.gg)
- 로딩 실패·`file://` CORS 시 기존 **절차적 PBR 차량·InstancedMesh 도심 건물**로 자동 폴백

## 실행

```
# 로컬 정적 서버 예시
python3 -m http.server 8080   # → http://localhost:8080/jugu-racing-3d/
# 또는 index.html 을 파일로 직접 열기(file://)
```

## 폴더 구조

| 파일 | 내용 |
|---|---|
| `index.html` | 로비·HUD·터치 컨트롤·일시정지·결과 마크업 |
| `css/style.css` | 모바일 390px 우선, PC 1280px 대응, 외부 폰트 0 |
| `js/physics.js` | **PHASE 2 물리엔진** — 고정 dt 1/120 accumulator, 12개 물리 모델(엔진 토크/RPM·6단+R 기어·질량/관성·구동방식별 가속·제동·Pacejka 타이어·횡력·언더/오버스티어·드리프트/슬립각·서스펜션 피치/롤/범프·차량/벽 충돌·노면 마찰·공기저항/다운포스) + **2026-12-31 그립·ESC/TCS 튜닝**(횡그립 +10%·타이어 강성 +22%·속도 감응 조향 강화·ESC 자세제어 기본 ON·핸드브레이크 전용 드리프트) |
| `js/cars.js` | **차량 12종** 스펙(FWD/RWD/AWD) + CC0 GLB 모델 로더(부위별 MeshPhysicalMaterial 업그레이드·휠 노드 회전/조향·LOD) + 절차적 PBR 폴백 모델 |
| `js/kit.js` | **하이퍼 X 비주얼 키트(2027-01-01)** — 절차적 카본 파이버 2×2 트윌 PBR 텍스처·브레이크 디스크·글로우 / 이리데센트 클리어코트 프리셋(`iridescence`) / GLB 차체 삼각형 영역 추출 카본 후드 오버레이 / 프론트 스플리터·사이드 스커트·디퓨저·GT 윙 엔드플레이트·LED DRL·리어 라이트 바·시안 네온 림링·브레이크 디스크·캘리퍼 |
| `js/drivers.js` | **오리지널 드라이버 5인**(루나·카이로·레이·볼트·미카) 정의와 절차적 3D 피규어 빌더 + 아이들 모션 |
| `js/showroom.js` | **하이테크 3D 개러지 쇼룸** — 천장 LED 트러스·에폭시 반사 바닥·턴테이블·텔레메트리 모니터 월·타이어 랙·공구 캐비닛·네온 사인·PMREM `fromScene` 환경맵·선택 차량/드라이버 배치(로비 스테이지 전용 scissor 렌더) |
| `js/tracks.js` | **트랙 5종** — 도심 서킷·산악 와인딩·해안 고속도로·야간 네온 서킷·오프로드 랠리. 스플라인 샘플(충돌 데이터)과 시각 메시 분리, 레이싱 라인·한계속도 프로파일, 지형·하늘·소품(InstancedMesh), 도심·야간은 CC0 GLB 건물(근경)+InstancedMesh 스카이라인(원경) |
| `js/ai.js` | **AI 경쟁 차량** — 레이싱 라인 추종, 코너 감속, 추월/방어/회피, 난이도 3단(쉬움 0.80·보통 0.90·어려움 0.985), 스턱 리셋 |
| `js/audio.js` | Web Audio 절차 사운드(엔진 RPM 연동·스키드·충돌·비프·클릭) |
| `js/fallback2d.js` | WebGL 복구 실패/미지원 시 Canvas 2D 탑다운 폴백 렌더러 |
| `js/game.js` | 런타임 — 모드 6종, 카메라 4종, HUD/미니맵/속도계, 파티클(연기·먼지·물보라·비), 세이브(localStorage), Mini3D 자동 품질·컨텍스트 복구·2D 폴백, 모션 블러 포스트 패스 |
| `tests/physics.test.js` | Node 단위 테스트 38개 (`node jugu-racing-3d/tests/physics.test.js`) — 그립·ESC/TCS·속도감응 조향·핸드브레이크 드리프트 회귀 포함 |
| `models/` | CC0 GLB 차량 12종·건물 6종 + `CREDITS.md`(출처/라이선스) |
| `assets/drivers/` | 드라이버 5인 포트레이트(360×480 WebP)·로딩 배너·쇼룸 2D 폴백 히어로(로컬 에셋, 외부 CDN 없음) |
| `PHASE1_AUDIT.md` | PHASE 1 기술 전수조사 |
| `docs/PHASE2_PHYSICS.md` | PHASE 2 물리엔진 검증 수치 |
| `docs/QA_REPORT.md` | PHASE 10 Playwright QA 결과 |

## 조작

- **PC**: `↑/W` 가속 · `↓/S` 브레이크 · `←→/A D` 조향 · `Space` 핸드브레이크 · `E/Q` 기어 ±(수동) · `C` 카메라 · `R` 트랙 복귀 · `P/Esc` 일시정지 · `M` 음소거
- **모바일**: 하단 터치 버튼(◀ ▶ · GAS · BRK · HANDBRAKE · ＋ −). 정지 상태에서 브레이크를 잡으면 후진(R) 전환, R에서 정지+브레이크 → 1단 복귀.

## 모드 6종

그랑프리(AI 5대·3랩) · 타임어택(3랩 메달) · 드리프트(2랩 점수) · 랠리(오프로드·AI 3대) · 프리 드라이브 · AI 대전(1:1·2랩)

## 품질·최적화

- Mini3D Runtime `attach({applyQuality, fallback, onContextRestored, restore})` — 45fps 미만 3연속 하향, 30fps 미만 2연속 Low, Low 예산 DPR≤1.0·파티클 100·그림자 OFF
- `InstancedMesh`(휠 24개 = 1 인스턴스 메시, 소품, 건물), 정적 지오 병합 도로/연석/가드레일 리본, `THREE.LOD`(차량 원거리 단일 메시)
- WebGL 컨텍스트 손실 1.6초 내 복구되면 `renderer.resetState()` 후 3D 재개, 실패 시 2D Canvas 폴백(물리·랩·AI·HUD 유지)
- 모션 블러: RenderTarget + 풀스크린 방사형 블러(High 품질 + 설정 ON에서만)

## 2027-01-01 비주얼 업그레이드 (차량·드라이버·개러지)

- **차량(하이퍼카)**: 레퍼런스 스타일 — 이리데센트 블루-퍼플 메탈릭(`iridescence` + 클리어코트), 절차적 카본 파이버 PBR(후드 오버레이·에어로 파츠), 오렌지 핀스트라이프 액센트, LED 주간주행등·리어 라이트 바, 대형 GT 윙 엔드플레이트, 시안 네온 림링·브레이크 디스크·캘리퍼. `hyper-x` 기본 컬러 0번이 이리데센트 프리셋이며 기존 컬러(빨강·차콜·시안·옐로)도 그대로 선택 가능(키트·픽셀은 색상과 무관하게 유지).
- **드라이버 5인**: 루나(스트리트 튜너)·카이로(팀 후드 레이서)·레이(제복 레이서)·볼트(파워 트레이너)·미카(치프 메카닉). 차고 탭에서 선택 → `localStorage`에 저장되고 3D 쇼룸 피규어·스테이지 카드·HUD 칩·결과에 반영. 선택은 외형 전용(물리·성능 영향 없음).
- **3D 개러지 쇼룸**: 로비 좌측/모바일 상단 스테이지에 선택 차량+드라이버를 배치. `renderer.setScissor`로 스테이지 영역만 렌더하고, **High에서 PMREM `fromScene` 환경맵·그림자 2048**, Medium 1024, **Low는 그림자 OFF·경량 환경맵·정적 구도·30fps 상한**으로 예산을 보호한다. 2D 폴백/미지원 시에는 CSS 히어로 이미지로 대체.
- **보존**: 물리엔진·트랙 5종·모드·사운드·세이브 v1·뒤로가기 없음(단일 진입)·모바일 조작 100% 유지. 기존 세이브에 `selected.driverId`가 없으면 자동으로 `luna`를 채운다.

## 세이브

`localStorage['jugu.racing3d.save.v1']` — 크레딧, 해금 차량, 트랙별 최고 랩, 최고 속도, 드리프트 점수, 우승/레이스 횟수, 설정(품질·모션블러·주행보조 ESC/TCS·사운드·수동변속·난이도·카메라), 선택(차량·트랙·모드·색상·드라이버).
