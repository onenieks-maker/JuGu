# JuGu Racing 3D — PHASE 10 품질 검증 (Playwright · Chromium 1259 SwiftShader)

- 일시: 2026-12-31 (KST) · 환경: headless Chromium `--use-gl=swiftshader`(소프트웨어 GL), 로컬 정적 서버
- 산출물: `work/jugu_racing_20261231/qa/out/final_qa_pc.json`, `final_qa_mobile.json`, 스크린샷 `qa/shots/final_*.png`
- 결과: **PC(1280×800) 37/37 PASS · 모바일(390×844) 22/22 PASS · 물리엔진 Node 테스트 29/29 PASS**

## 1. PC 1280×800 (37개 검증)

| 영역 | 검증 내용 | 결과 |
|---|---|---|
| 포털 | `JuGu Racing 3D` 카드 존재(11개 중 5번째), **T-Log 바로 위(4→5 인접)**, 링크 `./jugu-racing-3d/`, 대문 모듈 목록 `JUGU RACING 3D` → `T-LOG` 순서, 카드 클릭 → `/jugu-racing-3d/` 이동·`<title>JuGu Racing 3D</title>` | PASS 5/5 |
| 로비 | 로고/타이틀 `JuGu Racing 3D`, 모드 6종 카드·전환, 트랙 5종 카드·전환, 차량 12종 카드, 보유 6종 전환, 크레딧 45,000으로 하이퍼 X 해금(보유 7·크레딧 차감·선택), 가로 오버플로우 0 | PASS 8/8 |
| 모드 6종 | 그랑프리 3랩 완주·결과창·랩타임 3개·기록 저장, 타임어택 3랩 실버 메달, 드리프트 2랩 4,015점, 랠리 오프로드 4대 완주, AI 대전 1:1 2랩, 프리 드라이브 무제한 주행 | PASS 6/6 |
| AI | 그랑프리 AI 5대 랩 진행(2~3랩)·트랙 이탈 없음(max\|d\| 7.77 ≤ 경계 8.7), 12초 간격 4회 스냅샷에서 **추월 순위 변동 11건** | PASS 2/2 |
| 실시간 주행(키보드) | ↑ 3초 가속 55 km/h(rpm 4,675 → 4,675>2,200), ← 조향 요레이트(steer 0.49, Δyaw 2.64 rad), **핸드브레이크 드리프트 최대 슬립각 1.01 rad(58°)**, ↓ 브레이크 21→0 km/h, R 트랙 복귀(d 0.03 m) | PASS 5/5 |
| 카메라·UI | `C` 4종 순환 chase→bumper→cockpit→replay→chase, `P`/버튼 일시정지·재개 | PASS 2/2 |
| 수동변속 | manual 설정 시 autoTransmission=false, `E` 1→2→3, `Q` →2 | PASS 1/1 |
| 컨텍스트 손실 | `Mini3D.simulateContextLoss` → contextlost → 1.6s 타임아웃 → **2D Canvas 폴백**(주행 150.8 km/h 유지, state racing) → `restore3D` WebGL 복귀 | PASS 2/2 |
| 세이브/로드 | 새로고침 후 크레딧(61,311)·해금 7종·기록 4트랙·레이스 수 유지 | PASS 1/1 |
| 로그 | 콘솔 에러 0 · 페이지 에러 0 · 외부 요청 0 | PASS 3/3 |

### PC 성능 (소프트웨어 GL · Low 자동 품질 · 1280×800 · DPR 1)

| 지표 | 값 |
|---|---|
| FPS | 3.0 (SwiftShader CPU 래스터 — 실제 GPU 대비 수십 배 느림; 게임 로직은 실시간 유지) |
| Draw calls | **19** (Low 예산 60 이내) |
| Triangles | **5,866** (Low 예산 50,000 이내) |
| Textures / Geometries | 22 / ~170 |
| JS Heap | 12.6 MB |
| 품질 | Mini3D 자동 → low (softGL 감지) |

추가 측정(별도 스크립트 `features.py`): High 품질 + 모션 블러 ON 스크린샷 `qa/shots/feat_high_motionblur.png`(방사형 블러·그림자 확인), Medium/Low 전환·컨텍스트 손실·2D 폴백·3D 복귀 모두 정상.

## 2. 모바일 390×844 (22개 검증)

| 영역 | 검증 내용 | 결과 |
|---|---|---|
| 레이아웃 | 로비·차고·트랙·설정·레이스 탭 가로 오버플로우 0 (scrollWidth 390), HUD 요소 8종 화면 내 배치, 가로 회전 844×390 오버플로우 0·캔버스 844×390 리사이즈 | PASS 8/8 |
| 로비 터치 | 차고에서 랠리 그레이블 선택 → 레이스 반영, START → 레이싱 진입, 터치 컨트롤 표시 | PASS 3/3 |
| 터치 조작 | GAS 홀드 74 km/h·2단, ◀ + HANDBRAKE 드리프트(steer 0.49 · slip 0.53 rad · 56 km/h), BRK 감속·정지(R 전환), 카메라 버튼, 음소거 토글, 일시정지/계속하기 | PASS 7/7 |
| 회전·세이브 | 가로 회전 리사이즈, 새로고침 후 선택 차량 유지 | PASS 2/2 |
| 로그 | 콘솔 에러 0 · 페이지 에러 0 · 외부 요청 0 | PASS 3/3 |

### 모바일 성능 (SwiftShader · 390×844 · Low 자동 품질 · DPR 1)

| 지표 | 값 |
|---|---|
| FPS | 7.5 (소프트웨어 GL) |
| Draw calls / Triangles | 19 / 7,146 |
| JS Heap | 13.9 MB |

## 3. 오프라인 실행

- `file:///…/jugu-racing-3d/index.html` 직접 열기: 부팅 lobby → 레이스 시작 → 112.8 km/h 주행·20 draw calls·콘솔/페이지 에러 0 (네트워크 요청 0). 외부 CDN·폰트·fetch 없음.

## 4. 대표 스크린샷 (`work/jugu_racing_20261231/qa/shots/`)

- 포털: `final_portal_card.png` (T-Log 위 JuGu Racing 3D 카드)
- PC: `final_pc_lobby.png`, `final_pc_garage.png`, `final_pc_track_tab.png`, `final_pc_settings_tab.png`, `final_pc_race_hud.png`, `final_pc_drift.png`, `final_pc_pause.png`, `final_pc_result_grandprix.png`, `final_pc_ctxloss_fallback.png`, `final_pc_restored3d.png`
- 트랙 5종: `pc_track_city-circuit.png`, `pc_track_mountain-winding.png`, `pc_track_coast-highway.png`, `pc_track_neon-circuit.png`, `pc_track_offroad-rally.png`
- 카메라: `pc_cam_bumper.png`, `pc_cam_cockpit.png`, `pc_cam_replay.png`
- 품질: `feat_high_motionblur.png`, `feat_high_noblur.png`, `feat_medium.png`, `feat_low.png`, `feat_2d_fallback.png`
- 모바일: `final_mo_lobby.png`, `final_mo_garage.png`, `final_mo_race_gas.png`, `final_mo_drift.png`, `final_mo_cockpit.png`, `final_mo_pause.png`, `final_mo_landscape.png`

## 5. QA 스크립트

`work/jugu_racing_20261231/qa/` — `common.py`(하네스), `final_qa_pc.py`, `final_qa_mo.py`, `shots_tour.py`, `features.py`, `offline_file.py`, `sim2.py`(모드별 시뮬레이션).
물리 테스트: `node jugu-racing-3d/tests/physics.test.js` (29/29 PASS).
