# JuGu Racing 3D — 로컬 3D 모델 출처 · 라이선스 (CREDITS)

모든 `.glb` 모델은 **CC0 1.0 Universal (퍼블릭 도메인)** 무료 모델이며, 외부 CDN 없이
`jugu-racing-3d/models/` 안에 로컬 파일로 포함되어 오프라인에서 동작합니다.
원본 GLB는 `tools` 파이프라인으로 ① 부위별 재질 분리(페인트·스모크 글래스·카본 트림·타이어·브러시드 휠·레드 캘리퍼)
② 페인트 텍셀 무채색 중립화(리버리 컬러 틴팅용, 원본 텍스처의 그림자 명암은 상대 밝기로 보존)
③ 원본 토폴로지 유지(데시메이션 없음) + Taubin 부피보존 스무딩(날카로운 엣지·휠 고정) + 각도제한(55°) 스무드 노멀 float32
④ AI 노멀맵 제거(평탄한 노멀맵이 클리어코트 반사에서 미세 요철을 과장하던 문제) ⑤ 텍스처 JPEG 압축(기준 1024)만 거쳤습니다.
(2026-12-31 차량 매끈화 — 형상 자체를 새로 창작하지 않은 2차 가공)

출처: **Mint (mint.gg) 무료 CC0 3D 라이브러리** — 각 모델 페이지에 "Free under CC0 1.0: no account,
no attribution, commercial use allowed" 명시. 모델 페이지 URL은 `https://mint.gg/free-3d-models/<slug>`,
다운로드 URL은 `https://mint.gg/free-3d-models/download/<slug>.glb`.

## 차량 (`models/cars/<차량 id>.glb`)

| 차량 id (게임) | 원본 모델 (slug) | 출처 URL | 라이선스 | 비고 |
|---|---|---|---|---|
| hyper-x (하이퍼 X) | Track-Only Hypercar | https://mint.gg/free-3d-models/track-only-hypercar | CC0 1.0 | 드라이버블 GLB(`https://mint.gg/api/moving-packs/free/track-only-hypercar`) — 바디 + 휠 4개가 분리 노드(회전·조향 가능). GLB `asset.copyright = "CC0 1.0"` |
| spark-rs (스파크 RS) | 1990s Tuner Coupe | https://mint.gg/free-3d-models/1990s-tuner-coupe | CC0 1.0 | 정지 GLB → 바퀴 4개 공간 분리(하프 원 검출) |
| coupe-gt (쿠페 GT) | Grand Tourer Coupe | https://mint.gg/free-3d-models/grand-tourer-coupe | CC0 1.0 | 〃 |
| vortex-v8 (보텍스 V8) | Supercar | https://mint.gg/free-3d-models/supercar | CC0 1.0 | 〃 |
| sedan-e (세단 E) | Silver Sedan Car | https://mint.gg/free-3d-models/silver-sedan-car | CC0 1.0 | 〃 |
| suv-titan (SUV 타이탄) | Black SUV | https://mint.gg/free-3d-models/black-suv | CC0 1.0 | 〃 |
| rally-gravel (랠리 그레이블) | Group B Rally Car | https://mint.gg/free-3d-models/group-b-rally-car | CC0 1.0 | 〃 |
| hatch-turbo (해치 터보) | 1980s Hot Hatch | https://mint.gg/free-3d-models/1980s-hot-hatch | CC0 1.0 | 〃 |
| drift-king (드리프트 킹) | JDM Tuner Sports Car | https://mint.gg/free-3d-models/jdm-tuner-sports-car | CC0 1.0 | 〃 |
| electric-z (일렉트릭 Z) | Electric Hypercar | https://mint.gg/free-3d-models/electric-hypercar | CC0 1.0 | 〃 |
| classic-69 (클래식 69) | 1960s Fastback Coupe | https://mint.gg/free-3d-models/1960s-fastback-coupe | CC0 1.0 | 〃 |
| offroad-x (오프로드 X) | Lifted Pickup Truck | https://mint.gg/free-3d-models/lifted-pickup-truck | CC0 1.0 | 〃 |

| meshy-gt (Meshy GT) | 2027-01-02 Meshy 6 Lite 무텍스처 생성 — `09_racing_hypercar_body.glb` (prompt: sleek futuristic aerodynamic hypercar body shell …) | 로컬 생성 자산(`downloads/meshy_glb_20270102/`) | Meshy 계정 생성물(유료 플랜 상업 이용 허용) | `scripts/make_car_glb.py`로 ① Y +90° 축 정렬(+Z 전면) ② TANGENT·TEXCOORD 제거·uint16 인덱스(무손실) ③ 휠(rim·tire)·하부 트림 파트 분할(실측 좌표 기반) → 765,900 B(원본 1,468,964 B의 52%). 바퀴가 바디에 포함(분리 휠 노드 없음) |

## 도심·야간 트랙 건물 (`models/buildings/<slug>.glb`)

| 파일 | 출처 URL | 라이선스 | 삼각형(압축 후) |
|---|---|---|---|
| apartment-tower-block.glb | https://mint.gg/free-3d-models/apartment-tower-block | CC0 1.0 | 8,678 |
| glass-office-building.glb | https://mint.gg/free-3d-models/glass-office-building | CC0 1.0 | 10,838 |
| mid-rise-office-building.glb | https://mint.gg/free-3d-models/mid-rise-office-building | CC0 1.0 | 12,954 |
| modern-commercial-building.glb | https://mint.gg/free-3d-models/modern-commercial-building | CC0 1.0 | 12,014 |
| cyberpunk-city-building.glb | https://mint.gg/free-3d-models/cyberpunk-city-building | CC0 1.0 | 4,454 |
| brick-apartment-building.glb | https://mint.gg/free-3d-models/brick-apartment-building | CC0 1.0 | 11,522 |

## 코드 라이브러리

- `vendor/gltfloader.js` — three.js r160 `GLTFLoader` (+ `BufferGeometryUtils`) 로컬 번들, **MIT License** (Copyright © 2010-2023 three.js authors). `vendor/vendor-extra.js`에서 GLTFLoader 부분만 분리해 로드합니다(외부 요청 0).
- `vendor/three.min.js` — three.js r160, MIT License (기존 파일).

## 로딩 실패 / 오프라인 폴백

- 로컬 http(s)에서 GLB 로드 성공(13/13 차량, 6/6 건물) → 실제 GLB 모델 표시.
- `file://` 직접 열기(fetch CORS 차단)·네트워크 실패·파싱 실패 시 → 기존 **절차적 PBR 차량/도심 박스 건물/InstancedMesh 스카이라인**으로 자동 폴백(게임 진행에 영향 없음).
