# JuGu Racing 3D — PHASE 1. 기술 전수조사 (2026-12-31)

조사 대상: `onenieks-maker/JuGu` `main` @ `0902c34` (로컬 클론 `work/jugu_racing_20261231/JuGu`, 브랜치 `feature/jugu-racing-3d`)
조사 방법: 저장소 실파일 grep/헤더 확인, `three.min.js` REVISION 리터럴·클래스 식별자 카운트, Mini3D 런타임 소스 판독, 포털 `index.html` 마크업 확인, 기존 3D 앱(`hyper-dodge`·`sky-war`)의 품질/복구 패턴 판독.

## 1. 결론 요약

| 항목 | 저장소 내 실체 | 판정 | 레이싱 3D 적용 |
|---|---|---|---|
| Three.js | `sky-war/vendor/three.min.js` = **r160** (`const REVISION = '160'`, 1,280,118 B, 전역 `THREE` 빌드) | **유지(r160)** — 최신은 r188(2026-12-21)이나 저장소 전체가 r160 전역 빌드 전용(비모듈, `GLTFLoader`도 r160용)이라 업그레이드 시 호환 비용만 증가 | `jugu-racing-3d/vendor/three.min.js`로 복사(동일 sha256 `4e6a4501…`) |
| Mini3D Runtime | `assets/mini3d-runtime.js` = **v1.0.0** (25,087 B, IIFE, `global.Mini3D`) | 사용 가능 — `init/attach/dispose/restore/setQuality/getMetrics/forceFallback/simulateContextLoss/on` 제공 | 그대로 복사, `Mini3D.init({profile:'game',quality:'auto',fallback:'2d'})` + `attach(...)` |
| GLTFLoader | `heroes/js/vendor/vendor_extra.js` 안 로컬 경량 `GLTFLoader`(GLB 2.0 리더, `THREE.GLTFLoader` 등록), `fight-heroes/js/vendor/gltfloader.js` | 사용 가능하나 **GLB 자산이 없음** | 차량 12종은 절차적 PBR 모델로 제작(지시서 "모델이 없으면 자체 제작 가능한 절차적 3D 모델"). 벤더 번들은 참고용으로만 복사 |
| GSAP | 같은 `vendor_extra.js` 하단에 **GSAP 3.12.5** 번들(전역 `gsap`) | 사용 가능 | 메뉴/결과 패널 트윈에 사용(오프라인 로컬) |
| LOD / InstancedMesh | `THREE.LOD`, `THREE.InstancedMesh` 존재 | 사용 가능 | 트리·건물·가드레일 기둥·바위 = `InstancedMesh`, 차량 원거리 단순 메시 = `LOD` |
| PBR Material | `MeshStandardMaterial`, `MeshPhysicalMaterial` 존재 | 사용 가능 | 차체 `MeshPhysicalMaterial`(clearcoat), 노면/환경 `MeshStandardMaterial` |
| HDR / PMREM | `PMREMGenerator` 존재하나 **`RoomEnvironment` 없음**(addons 미포함) | 부분 — `PMREMGenerator.fromScene()`로 자체 제작 환경 씬(하늘 그라데이션 + 발광 패널)을 큐브맵으로 구워 `scene.environment`에 적용 | 절차적 환경맵 생성(트랙별 하늘/조명 톤), 실패 시 envMap 없이 폴백 |
| Shadow Mapping | `PCFSoftShadowMap`, `DirectionalLight` shadow 지원 | 사용 가능 | High/Medium만 그림자(Medium은 1024), Low는 끔 |
| Post Processing | `EffectComposer`·`UnrealBloomPass` **저장소 내 0건** | 없음 | 모션 블러는 자체 경량 패스(씬→RenderTarget→풀스크린 쿼드 셰이더 방사형 블러)를 High에서 옵션으로 구현. 블룸은 야간 네온을 가산(Additive) 발광 메시·스프라이트로 대체 |
| 모바일 자동 품질 | Mini3D `autoQuality()`: `lowEnd`(모바일/터치/≤4코어/≤4GB/softGL) → low, 그 외 high. 45fps 미만 3연속 하향, 30fps 미만 2연속 Low 강제, Low에서 30 미만 5연속 → `lowfps` 경고 | 사용 가능 | 그대로 Mini3D `attach({applyQuality})`로 연동, 앱은 예산(파티클 500/250/100, DPR 2.0/1.5/1.0, shadow)만 소비 |
| Context Lost 복구 / 2D Fallback | Mini3D `attach`: `webglcontextlost` → 1.6초 타임아웃 시 `fallback('context-lost-timeout')`, `restored` 시 `onContextRestored`→`restore` 성공하면 3D 재개. `hyper-dodge/index.html`의 J-01 패턴(복구 시 `renderer.resetState()` 후 3D 재개, 실패 시 2D 폴백) | 사용 가능 | 동일 계약 + **2D 캔버스 폴백 렌더러**(탑다운 트랙/차량/HUD)를 실제 구현해 컨텍스트 복구 실패 시에도 플레이가 끊기지 않게 함 |

## 2. Three.js r160 실측 API (vendor/three.min.js 식별자 카운트)

- `WebGLRenderer` 45, `PMREMGenerator` 9, `InstancedMesh` 6, `LOD` 9
- `CatmullRomCurve3` 8, `TubeGeometry` 7, `ExtrudeGeometry` 8, `ShapeGeometry` 7
- `MeshStandardMaterial` 7, `MeshPhysicalMaterial` 6, `CanvasTexture` 3, `DataTexture` 11
- `DirectionalLight` 11, `HemisphereLight` 10, `SpotLight` 11, `PointLight` 11
- `FogExp2` 7, `Fog` 7, `CubeCamera` 6, `WebGLCubeRenderTarget` 6
- `SRGBColorSpace` 22, `ACESFilmicToneMapping` 5, `PCFSoftShadowMap` 4
- `EffectComposer` **0**, `UnrealBloomPass` **0**, `RoomEnvironment` **0** → addons 계열 미번들.

**업그레이드 판단:** r188(2026-12-21 릴리스)까지 존재하나, 본 저장소는 전역 UMD/미니파이드 r160 + 자체 `GLTFLoader`(r160 전역 `THREE` 전제) + Mini3D가 r160 기준으로 검증돼 있다. 레이싱 앱 하나 때문에 전역 번들을 바꾸면 HEROES·SKY WAR 등 기존 앱과의 정합이 깨질 위험이 있어 **r160 유지**가 맞다. 필요한 기능(PMREM, MeshPhysicalMaterial, InstancedMesh, LOD)은 r160에 모두 있다.

## 3. Mini3D Runtime v1.0.0 계약 (실코드 확인)

- `Mini3D.init({ canvas, profile:'env'|'game'|'shop', quality:'auto'|'high'|'medium'|'low', fallback:'2d' })`
- `Mini3D.attach({ id, canvas, renderer, scene, camera, applyQuality, fallback, onContextLost, onContextRestored, restore, disposeResources })` → `{ id, record, dispose(), restore(), isLost() }`
- 예산: High `dprCap 2.0 · particles 500 · draw 150 · tri 300k`, Medium `1.5 · 250 · 100 · 150k`, Low `1.0 · 100 · 60 · 50k`
- 자동 품질: 45fps 미만 3연속 → 1단계 하향 / 30fps 미만 2연속 → Low / Low에서도 30 미만 5연속 → `lowfps` 경고만.
- `getMetrics()`: `quality, qualityMode, fps, fpsMin, drawCalls, triangles, textures, geometries, heapMB, contexts{created,lost,live}, restores, fallbacks, fallbackActive, fallbackReason, contextLostEvents, device, budget`
- `simulateContextLoss(id)`: `WEBGL_lose_context.loseContext()` 호출(QA용).

## 4. 기존 앱 패턴 (hyper-dodge / sky-war)

- `hyper-dodge/index.html` L61270~61490: `Mini3D.init({profile:'game',quality:'auto',fallback:'2d'})` → `attach({ applyQuality:(q,budget)=>{autoQ=q; applyQuality()}, onContextRestored:()=>{ renderer.resetState(); ...; return true }, restore:()=>renderMode!=='canvas2d', fallback:(reason)=>switchTo25D(reason), disposeResources })`.
- `sky-war/src/core.js` L160/L250~: `quality:'auto'` + Mini3D 예산 기반 DPR/파티클 상한. → 레이싱 앱도 같은 방식으로 예산을 직접 소비.

## 5. 포털 `index.html`의 T-Log 카드 위치

- `index.html` L749~750(대문 모듈 목록 `g-modules`의 마지막 `<li>`), L860~868(카드 본문):
  ```html
  <li>
    <a class="card" href="https://onenieks-maker.github.io/TRAVEL-LOG/">
      <div class="ico" aria-hidden="true">📒</div>
      <div class="txt"><strong>T-Log</strong><span>여행 기록 · 사진 · AI 스토리 아카이브</span></div>
      <div class="arrow" aria-hidden="true">→</div>
    </a>
  </li>
  ```
- `JG STUDIO` 패널의 `ul.cards`는 현재 10개 카드(HEROES, SKY WAR, K-POP IDOL, FIGHT HEROES, **T-Log**, 포켓몬겟찬스, 삼국 대결, 지후 퀘스트, 포켓몬 풋볼, 하이퍼 피구).
- 배치: T-Log `<li>` **바로 앞**에 `href="./jugu-racing-3d/"` 카드 삽입, 대문 `g-modules`에도 `JuGu Racing 3D` 항목 1개 추가(마크업·아이콘 클래스 동일).

## 6. 동기화 스크립트 구조

- `scripts/sync_github_miniapps.py`: `scripts/miniapp_sync_map.json`의 `apps[]`(22개) 중 `repo == "JuGu"` 항목을 `git archive <commit> -- <source_dir>`로 스테이징(`work/synced_miniapps/<key>/`) → `mini-app update <id>`.
- JuGu 매핑 13개(heroes, sky-war, fight-heroes, kpop-idol-2027, jihu-quest, three-kingdoms, pokemon-football, hyper-dodge, pokemon-catch, jg-beat, jg-video, jg-tube, t-log). **`jugu-racing-3d` 항목은 아직 없음** — Pickle 미니앱 id(uuid)가 필요하므로 이번 작업에서는 매핑을 건드리지 않고, 원하면 별도 등록.
- 한도: 파일 80개·파일당 5MB·합계 30MB·페이지 20MB, 허용 확장자 `.css .gif .jpg .js .m4a .mp3 .png .svg .ttf .webp .woff`.
- 본 프로젝트 구성 파일 수(약 15개)와 크기(three.min.js 1.28MB 포함 약 3MB)는 한도 안.

## 7. 외부 CDN / 오프라인 요건

- 전체 앱은 `jugu-racing-3d/` 내부 파일만 로드한다(`vendor/three.min.js`, `vendor/mini3d-runtime.js`, `vendor/vendor-extra.js`, `js/*.js`, `css/style.css`). 외부 폰트·이미지·스크립트·API 호출 0건. `<script src>` 전부 상대경로, `fetch`/`XMLHttpRequest` 없음 → `file://`에서도 실행 가능.

## 8. 구현 방향 확정

1. `js/physics.js` — 고정 `dt = 1/120` accumulator, 12개 물리 모델(엔진 토크/RPM, 6단+R 기어, 질량·관성, 구동방식별 가속·제동, Pacejka 간략 타이어, 횡력, 언더/오버스티어, 드리프트·슬립각·핸드브레이크, 스프링-댐퍼 서스펜션 피치·롤·범프, 차량-차량/차량-벽 충돌, 노면 마찰계수, 공기저항·다운포스). Node 단위 테스트로 수치 검증.
2. `js/cars.js` — 12종 스펙 + 절차적 PBR 메시 빌더(휠 회전/조향/서스펜션/브레이크등/헤드라이트 연동, 컬러 변경).
3. `js/tracks.js` — 5종 트랙 스플라인(시각 메시와 분리된 충돌 데이터: 중심선 샘플·노면 폭·숄더·벽·마찰계수) + 환경/날씨/지형/소품(InstancedMesh).
4. `js/ai.js` — 레이싱 라인·코너 감속·추월/방어/회피·난이도 3단.
5. `js/game.js` — 모드 6종, 카메라 4종, HUD/미니맵/속도계, 파티클, 세이브, 품질 연동, 오디오, 2D 폴백.
6. `index.html` + `css/style.css` — 390px 우선 모바일 + PC 키보드, 대시보드 UI.
