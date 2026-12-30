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
| `js/tracks.js` | **트랙 5종** — 도심 서킷·산악 와인딩·해안 고속도로·야간 네온 서킷·오프로드 랠리. 스플라인 샘플(충돌 데이터)과 시각 메시 분리, 레이싱 라인·한계속도 프로파일, 지형·하늘·소품(InstancedMesh), 도심·야간은 CC0 GLB 건물(근경)+InstancedMesh 스카이라인(원경) |
| `js/ai.js` | **AI 경쟁 차량** — 레이싱 라인 추종, 코너 감속, 추월/방어/회피, 난이도 3단(쉬움 0.80·보통 0.90·어려움 0.985), 스턱 리셋 |
| `js/audio.js` | Web Audio 절차 사운드(엔진 RPM 연동·스키드·충돌·비프·클릭) |
| `js/fallback2d.js` | WebGL 복구 실패/미지원 시 Canvas 2D 탑다운 폴백 렌더러 |
| `js/game.js` | 런타임 — 모드 6종, 카메라 4종, HUD/미니맵/속도계, 파티클(연기·먼지·물보라·비), 세이브(localStorage), Mini3D 자동 품질·컨텍스트 복구·2D 폴백, 모션 블러 포스트 패스 |
| `tests/physics.test.js` | Node 단위 테스트 38개 (`node jugu-racing-3d/tests/physics.test.js`) — 그립·ESC/TCS·속도감응 조향·핸드브레이크 드리프트 회귀 포함 |
| `models/` | CC0 GLB 차량 12종·건물 6종 + `CREDITS.md`(출처/라이선스) |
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

## 세이브

`localStorage['jugu.racing3d.save.v1']` — 크레딧, 해금 차량, 트랙별 최고 랩, 최고 속도, 드리프트 점수, 우승/레이스 횟수, 설정(품질·모션블러·주행보조 ESC/TCS·사운드·수동변속·난이도·카메라), 선택(차량·트랙·모드·색상).
