/* =====================================================================
 * JU:GU FIGHT HEROES : 대격돌 — GAME (상태 머신 · 렌더 루프 · 화면 전환)
 *  - 로딩 → 타이틀(3D 쇼케이스) → 영웅 선택 → 경기장 선택 → 배틀 → 결과
 *  - HERO COLLECTION(360° 회전·필살기 미리보기) / TRAINING / SETTINGS
 *  - 렌더러 1대 + 씬 전환(Title / Preview / Arena / Battle)
 * ===================================================================== */
(function (global) {
  'use strict';
  const FH = global.FH = global.FH || {};
  const D = FH.DATA;
  const T = global.THREE;
  const $ = function (id) { return document.getElementById(id); };
  const UI = FH.UI;

  const Game = {
    renderer: null, canvas: null,
    W: 0, H: 0,
    settings: null,
    state: 'loading',             // loading | title | select | collection | arena | battle | result
    input: null,
    lastTime: 0,
    // title
    title: null,                  // {scene, camera, arena, rig, heroId, effect, camAngle, camTarget}
    // preview (select / collection)
    preview: null,                // {scene, camera, rig, heroId, rot, targetRot, dragging, autoT, fx}
    // arena select
    arenaView: null,              // {scene, camera, arena, rigs:[], arenaId, t}
    // battle
    battle: null,
    paused: false,
    // selection state
    pending: null,                // {mode, picks:[], selHero, cpuTeam:[], arenaId}
    // settings return
    settingsFrom: 'title',
    touchEnabled: false,
    ultPreviewT: 0
  };

  /* =================================================================
   * 초기화
   * ================================================================= */
  Game.init = function () {
    this.canvas = $('gl');
    /* [v2.1] WebGL 미지원 기기(WebView·구형 GPU) → 2.5D Canvas 폴백 렌더러.
     *  · WebGLRenderer 생성 전에 프로브해 콘솔 에러 없이 전환한다.
     *  · 전투 로직·카메라·UI·오디오는 3D와 동일하게 동작한다. */
    this.renderMode = 'webgl';
    const canGL = (typeof FH.probeWebGL === 'function') ? FH.probeWebGL() : true;
    if (canGL) {
      try {
        this.renderer = new T.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
      } catch (e) { this.renderer = null; }
    }
    if (!this.renderer) {
      if (typeof FH.Render2D === 'function') {
        this.renderer = new FH.Render2D({ canvas: this.canvas });
        this.renderer.game = this;
        this.renderMode = '2.5d';
        try { document.body.classList.add('render-2d'); } catch (e) {}
      } else {
        $('loadText').textContent = '이 브라우저에서는 WebGL을 사용할 수 없습니다.';
        return;
      }
    }
    this.settings = FH.Store.getSettings();
    this.renderer.outputColorSpace = T.SRGBColorSpace;
    this.renderer.shadowMap.type = T.PCFSoftShadowMap;
    /* [Phase B-1 · G-06] 품질 판단의 유일한 주체는 Mini3D — 앱 자체 autoStep·_autoQuality 제거(이중 자동 하향 없음).
       attach 가 현재 품질로 applyQuality 를 1회 실행하므로, Mini3D 미부착(폴백 경로)일 때만 설정 등급을 직접 적용한다. */
    this.effectiveQuality = 'high';
    try { FH.Motion = { shake: this.settings.shake !== false }; } catch (eM) { }
    this.resize();
    this.initMini3D();
    /* [High 전용 리얼리티] 갑옷·아레나 PBR 마이크로 디테일·림 밸런스·노출 — effectiveQuality 가 high 일 때만 동작 */
    try { if (global.JGRH && this.renderMode === "webgl" && this.renderer && this.renderer.isWebGLRenderer) this.reality = global.JGRH.attach(this.renderer, { THREE: T, isHigh: function () { return Game.effectiveQuality === "high"; }, exposure: 1.2, env: { mode: "off" }, rim: { color: 0x7fc8ff, intensity: 0.8, pos: [7, 8, -12] }, envBoost: 1.35 }); } catch (eRH) {}
    if (!this.mini3d) this.applyRendererSettings();
    global.addEventListener('resize', function () { Game.resize(); });
    // [v2] WebGL 컨텍스트 손실/복구 — [Phase B-1 · G-04] Mini3D attach 콜백이 단일 경로(기본 restore=false → 2D 유지)
    this.glStatus = 'ok';
    const self0 = this;
    if (!this.mini3d) {
      this.canvas.addEventListener('webglcontextlost', function (ev) { try { ev.preventDefault(); } catch (e) {} self0._onGlLost(); }, false);
    }

    this.input = new FH.Input();
    UI.init();
    this.bindUI();
    this.bindStageDrag();
    this.detectTouch();
    FH.Audio.setVolumes({ bgm: this.settings.bgm, sfx: this.settings.sfx, announcer: this.settings.announcer });
    UI.updateRecord();

    const self = this;
    // GLB 프리로드
    const ids = D.HEROES.map(function (h) { return h.id; });
    UI.setLoading(4, '엔진 초기화 중…');
    FH.RigLib.preload(ids, function (done, total) {
      UI.setLoading(8 + Math.round(done / total * 84), '히어로 로딩 중… ' + done + ' / ' + total);
    }).then(function () {
      UI.setLoading(94, '경기장 석주 준비 중…');
      return (FH.Arena && FH.Arena.preloadPillar) ? FH.Arena.preloadPillar() : null;
    }).then(function () {
      UI.setLoading(96, '경기장 준비 중…');
      setTimeout(function () {
        UI.setLoading(100, 'READY');
        self.buildTitle();
        self.goTitle(true);
        self.lastTime = performance.now();
        requestAnimationFrame(function (t) { self.frame(t); });
      }, 30);
    });
  };

  /* [Phase B-1 · G-06] 공통 Mini3D 게임 런타임 부착 — Mini3D 가 품질 판단의 유일한 주체다.
     · 사용자 설정 HIGH(기본) = Mini3D 'auto' (저사양에서 자동 low 시작·자동 하향 허용)
     · 사용자 설정 MED/LOW = 수동 등급으로 잠금(Mini3D setQuality('manual:*'))
     · applyQuality(q, budget) 는 Mini3D 가 내려준 등급을 DPR·노출·그림자에 그대로 적용만 한다(재질·지오메트리 재생성 없음).
     · 'quality' 이벤트는 UI/로그 동기화용(effectiveQuality·console.info)으로만 사용한다. */
  Game.initMini3D = function () {
    var self = this;
    try {
      var M = global.Mini3D;
      if (!M || !M.attach || !this.renderer) return false;
      var qm = { MED: 'medium', LOW: 'low' };
      var q0 = this.settings.quality === 'HIGH' ? 'auto' : (qm[this.settings.quality] || 'auto');
      M.init({ profile: 'game', quality: q0, fallback: '2d' });
      this.mini3d = M.attach({
        id: 'fight-heroes-3d', canvas: this.canvas, renderer: this.renderer,
        applyQuality: function (q, budget) {
          /* Mini3D 단일 판단 결과(q)를 실행만 한다: HIGH→DPR≤2·그림자 유지·노출 1.14 / MED→DPR≤1.5·노출 1.08 / LOW→DPR 1·그림자 OFF·노출 1.08 */
          try { self.applyQualityProfile(q); self.resize(); } catch (eQ0) { }
        },
        onContextLost: function () { try { self._onGlLost(); } catch (e) { } },
        /* [Phase B-1 · G-04] 기본 2D 유지 — webglcontextrestored 가 와도 1회 복원 시도가 false 면 2D 폴백 유지(같은 세션 자동 재시도 금지) */
        onContextRestored: function () { return false; },
        restore: function () { return false; },
        fallback: function (reason) {
          /* 2D 폴백 계약: 기존 컨텍스트 손실 오버레이 + render2d 폴백/안전 타이틀 복귀 경로 유지 */
          try { if (global.console && console.info) console.info('[FH] Mini3D fallback:', reason); } catch (e0) { }
          try { self._onGlLost(); } catch (e) { }
        },
        disposeResources: function () { }
      });
      try {
        M.on('quality', function (p) {
          try {
            self.effectiveQuality = (p && p.quality) || self.effectiveQuality;
            if (global.console && console.info) console.info('[FH] Mini3D quality →', p && p.quality, '(' + (p && p.reason) + ')');
          } catch (e) { }
        });
      } catch (eOn) { }
      return true;
    } catch (e) { this.mini3d = null; return false; }
  };

  /* Mini3D 등급(q) → 시각 프로파일. 기존 autoStep 1/2 가 쓰던 값(DPR·노출·그림자)을 그대로 등급별로 유지한다. */
  Game.applyQualityProfile = function (q) {
    q = (q === 'low' || q === 'medium' || q === 'high') ? q : 'high';
    try {
      const dpr = global.devicePixelRatio || 1;
      const cap = q === 'low' ? 1 : q === 'medium' ? 1.5 : 2;
      this.renderer.setPixelRatio(Math.min(dpr, cap));
      this.renderer.shadowMap.enabled = !!(this.settings.shadows && q !== 'low');
      /* [v2] ACES 필름 톤매핑 — 하이라이트 롤오프로 네온·이펙트 발광이 더 풍부해짐 (포스트프로세싱 없이 저비용) */
      if (T.ACESFilmicToneMapping !== undefined) {
        this.renderer.toneMapping = T.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = q === 'high' ? 1.14 : 1.08;
      }
      this.effectiveQuality = q;
    } catch (e) { }
  };

  Game.applyRendererSettings = function () {
    const q = this.settings.quality;
    try { FH.Motion = { shake: this.settings.shake !== false }; } catch (eM) { }
    try {
      if (this.mini3d && global.Mini3D) {
        /* HIGH(기본) = auto(자동 하향 허용), MED/LOW = 사용자가 고른 등급으로 수동 잠금 */
        global.Mini3D.setQuality(q === 'HIGH' ? 'auto' : ({ MED: 'medium', LOW: 'low' }[q] || 'auto'));
        return;
      }
    } catch (eQ) { }
    /* Mini3D 미부착(폴백) 경로: 설정 등급을 그대로 시각 프로파일에 적용 */
    this.applyQualityProfile(q === 'HIGH' ? 'high' : (q === 'MED' ? 'medium' : 'low'));
  };

  /* [v2] 경량 환경 큐브맵 — 바닥·금속 반사감 (arena.js getEnvMap 공유) */
  Game.applyEnv = function (scene) {
    try {
      const em = FH.Arena && FH.Arena.getEnvMap ? FH.Arena.getEnvMap() : null;
      if (em && scene) { scene.environment = em; if ('environmentIntensity' in scene) scene.environmentIntensity = 0.42; }
    } catch (e) {}
  };

  /* [v2] WebGL 컨텍스트 손실/복구 — 전투 일시정지 + 안내 오버레이 + 복구 실패 시 안전한 타이틀 복귀 */
  Game._onGlLost = function () {
    if (this.glStatus === 'lost') return;
    this.glStatus = 'lost';
    this._glWasPaused = (this.state === 'battle' && !this.paused);
    if (this.state === 'battle') this.paused = true;
    const ov = $('glLost'); if (ov) ov.classList.add('on');
    const self = this;
    clearTimeout(this._glTimer);
    this._glTimer = setTimeout(function () {
      if (self.glStatus === 'lost') self._onGlFatal();
    }, 7000);
  };
  Game._onGlRestored = function () {
    clearTimeout(this._glTimer);
    /* [v2.1] 7초 초과로 타이틀에 안전 복귀(fatal)한 뒤에도 컨텍스트가 돌아오면 상태를 정상화한다 */
    if (this.glStatus !== 'lost' && this.glStatus !== 'fatal') return;
    const wasFatal = this.glStatus === 'fatal';
    this.glStatus = 'ok';
    const ov = $('glLost'); if (ov) ov.classList.remove('on');
    if (!wasFatal && this.state === 'battle' && this._glWasPaused) { this.paused = false; if (this.battle) this.battle.pause(false); }
    this._glWasPaused = false;
    if (FH.UI && FH.UI.toast) FH.UI.toast('3D 그래픽이 복구되었습니다');
  };
  Game._onGlFatal = function () {
    this.glStatus = 'fatal';
    const ov = $('glLost'); if (ov) ov.classList.remove('on');
    this._glWasPaused = false; this.paused = false; this._glTimer = null;
    try { if (this.state === 'battle') { this.disposeBattle(); } } catch (e) {}
    try { this.goTitle(); } catch (e) {}
    if (FH.UI && FH.UI.toast) FH.UI.toast('3D 그래픽을 복구하지 못해 타이틀로 돌아갔습니다 · 세이브는 그대로입니다');
  };

  Game.resize = function () {
    this.W = global.innerWidth; this.H = global.innerHeight;
    this.renderer.setSize(this.W, this.H, false);
    const asp = this.W / Math.max(1, this.H);
    if (this.battle) { if (this.battle.cam && this.battle.cam.refreshViewport) this.battle.cam.refreshViewport(true); else { this.battle.camera.aspect = asp; this.battle.camera.clearViewOffset(); this.battle.camera.updateProjectionMatrix(); } }
    if (this.title) { this.title.camera.aspect = asp; this.title.camera.updateProjectionMatrix(); this.applyViewOffset(this.title.camera, this.titleCenter()); }
    if (this.preview) { this.preview.camera.aspect = asp; this.preview.camera.updateProjectionMatrix(); this.applyViewOffset(this.preview.camera, this.previewCenter()); }
    if (this.arenaView) { this.arenaView.camera.aspect = asp; this.arenaView.camera.updateProjectionMatrix(); this.applyViewOffset(this.arenaView.camera, null); }
  };

  Game.detectTouch = function () {
    let on = false;
    try {
      on = (global.matchMedia && global.matchMedia('(pointer: coarse)').matches) || (global.navigator.maxTouchPoints > 0);
    } catch (e) {}
    this.setTouch(on);
  };
  Game.setTouch = function (on) {
    this.touchEnabled = !!on;
    document.body.classList.toggle('touch-on', !!on);
  };

  /* 뷰 오프셋: 3D 중심(화면 중앙)을 지정 좌표로 이동 */
  Game.applyViewOffset = function (camera, center) {
    const W = this.W, H = this.H;
    if (!center) { camera.clearViewOffset(); return; }
    const cx = Math.max(0, Math.min(W, center.x)), cy = Math.max(0, Math.min(H, center.y));
    camera.setViewOffset(W, H, W / 2 - cx, H / 2 - cy, W, H);
  };
  Game.titleCenter = function () {
    if (this.W <= 720) return { x: this.W / 2, y: this.H * 0.40 };
    return { x: this.W * 0.5, y: this.H * 0.52 };
  };
  Game.previewCenter = function () {
    return UI.stageCenter(this.state === 'collection' ? 'collection' : 'select');
  };

  /* =================================================================
   * 타이틀 씬
   * ================================================================= */
  Game.buildTitle = function () {
    const T3 = T;
    const scene = new T3.Scene();
    scene.background = new T3.Color(0x04060f);
    scene.fog = new T3.FogExp2(0x060a1c, 0.022);
    this.applyEnv(scene);
    const arena = FH.Arena.buildShowcase('neo', this.settings.shadows && this.settings.quality !== 'LOW');
    scene.add(arena.group);
    // 쇼케이스 스포트라이트
    const spot = new T3.SpotLight(0xbfe8ff, 3.2, 30, 0.5, 0.5, 1.2);
    spot.position.set(0, 9, 4); spot.target.position.set(0, 1, 0); scene.add(spot); scene.add(spot.target);
    const rimA = new T3.PointLight(0xff3df2, 2.2, 16); rimA.position.set(-3, 2.4, -2.5); scene.add(rimA);
    const rimB = new T3.PointLight(0x3df2ff, 2.2, 16); rimB.position.set(3, 2.2, -2.0); scene.add(rimB);
    // 부유 파티클
    const N = 90; const pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) { const a = Math.random() * Math.PI * 2, r = 1.2 + Math.random() * 4; pos[i * 3] = Math.cos(a) * r; pos[i * 3 + 1] = 0.2 + Math.random() * 3.4; pos[i * 3 + 2] = Math.sin(a) * r; }
    const pg = new T3.BufferGeometry(); pg.setAttribute('position', new T3.BufferAttribute(pos, 3));
    const parts = new T3.Points(pg, new T3.PointsMaterial({ color: 0x7fe6ff, size: 0.07, transparent: true, opacity: 0.75, blending: T3.AdditiveBlending, depthWrite: false }));
    scene.add(parts);

    const camera = new T3.PerspectiveCamera(42, this.W / Math.max(1, this.H), 0.1, 220);
    const last = FH.Store.getLast();
    const heroDef = D.HERO_MAP[last.hero] || D.HEROES[0];
    let rig = null;
    try { rig = new FH.Rig(heroDef, { isPlayer: true }); scene.add(rig.group); rig.setState('idle'); } catch (e) { rig = null; }

    this.title = {
      scene: scene, camera: camera, arena: arena, rig: rig, heroId: heroDef.id,
      parts: parts, spot: spot, rimA: rimA, rimB: rimB,
      camAngle: -0.35, camTarget: -0.35, camDist: 5.4, camDistT: 5.4, camH: 1.85, camHT: 1.85,
      lookY: 1.05
    };
    const PRESETS = [
      { a: 0.35, d: 4.7, h: 1.7 },   // quick
      { a: -0.30, d: 5.0, h: 1.9 },  // 1v1
      { a: 0.15, d: 5.6, h: 2.25 },  // 3v3
      { a: -0.55, d: 5.3, h: 1.75 }, // collection
      { a: 0.6, d: 5.2, h: 1.6 },    // training
      { a: -0.1, d: 5.9, h: 2.0 }    // settings
    ];
    this.title.presets = PRESETS;
    const items = document.querySelectorAll('#titleMenu .menu-item');
    items.forEach(function (it, idx) {
      const p = PRESETS[idx] || PRESETS[0];
      const on = function () { if (Game.title) { Game.title.camTarget = p.a; Game.title.camDistT = p.d; Game.title.camHT = p.h; } };
      it.addEventListener('pointerenter', on);
      it.addEventListener('focus', on);
    });
  };

  Game.setTitleHero = function (heroId) {
    if (!this.title) return;
    const tl = this.title;
    if (tl.heroId === heroId) return;
    const def = D.HERO_MAP[heroId]; if (!def) return;
    if (tl.rig) { tl.rig.dispose(); tl.rig = null; }
    try {
      const rig = new FH.Rig(def, { isPlayer: true });
      rig.group.position.set(0, 0, 0); rig.group.rotation.y = 0;
      rig.setState('idle');
      tl.scene.add(rig.group); tl.rig = rig; tl.heroId = heroId;
    } catch (e) {}
  };

  Game.updateTitle = function (dt) {
    const tl = this.title; if (!tl) return;
    const t = performance.now() / 1000;
    // 카메라 프리셋 보간
    tl.camAngle += (tl.camTarget - tl.camAngle) * (1 - Math.exp(-3.2 * dt));
    tl.camDist += (tl.camDistT - tl.camDist) * (1 - Math.exp(-3.2 * dt));
    tl.camH += (tl.camHT - tl.camH) * (1 - Math.exp(-3.2 * dt));
    const sway = Math.sin(t * 0.45) * 0.05;
    const a = tl.camAngle + sway;
    tl.camera.position.set(Math.sin(a) * tl.camDist, tl.camH + Math.sin(t * 0.7) * 0.06, Math.cos(a) * tl.camDist);
    tl.camera.lookAt(Math.sin(a) * -0.25, tl.lookY, 0);
    this.applyViewOffset(tl.camera, this.titleCenter());
    if (tl.rig) { tl.rig.group.rotation.y = 0.22 + Math.sin(t * 0.6) * 0.12; tl.rig.update(dt, {}); }
    tl.arena.update(dt, t);
    // 파티클 상승
    const arr = tl.parts.geometry.attributes.position.array;
    for (let i = 0; i < arr.length / 3; i++) { arr[i * 3 + 1] += dt * (0.25 + (i % 5) * 0.05); if (arr[i * 3 + 1] > 3.8) arr[i * 3 + 1] = 0.1; }
    tl.parts.geometry.attributes.position.needsUpdate = true;
    tl.rimA.intensity = 2.0 + Math.sin(t * 2.2) * 0.5; tl.rimB.intensity = 2.0 + Math.cos(t * 1.9) * 0.5;
    FH.Audio.state();
  };

  /* =================================================================
   * 프리뷰 씬 (영웅 선택 / 도감)
   * ================================================================= */
  Game.buildPreview = function () {
    const scene = new T.Scene();
    scene.background = new T.Color(0x050810);
    scene.fog = new T.FogExp2(0x070c1c, 0.03);
    this.applyEnv(scene);
    // 무대
    const ped = new T.Mesh(new T.CylinderGeometry(1.55, 1.7, 0.22, 48), new T.MeshStandardMaterial({ color: 0x101a33, metalness: 0.7, roughness: 0.3, emissive: 0x0a1a3a, emissiveIntensity: 0.8 }));
    ped.position.y = -0.11; ped.receiveShadow = true; scene.add(ped);
    const ring = new T.Mesh(new T.RingGeometry(1.55, 1.68, 64), new T.MeshBasicMaterial({ color: 0x3df2ff, transparent: true, opacity: 0.85, side: T.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.012; scene.add(ring);
    const ring2 = new T.Mesh(new T.RingGeometry(2.2, 2.28, 64), new T.MeshBasicMaterial({ color: 0xff3df2, transparent: true, opacity: 0.5, side: T.DoubleSide }));
    ring2.rotation.x = -Math.PI / 2; ring2.position.y = -0.2; scene.add(ring2);
    const floor = new T.Mesh(new T.CircleGeometry(12, 48), new T.MeshStandardMaterial({ color: 0x060a16, roughness: 0.6, metalness: 0.5 }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = -0.22; scene.add(floor);
    // 조명
    scene.add(new T.HemisphereLight(0x8fb0ff, 0x0a0a18, 0.9));
    const key = new T.SpotLight(0xffffff, 3.4, 24, 0.52, 0.55, 1.1); key.position.set(2.5, 7, 4.5); key.target.position.set(0, 1, 0); scene.add(key); scene.add(key.target);
    const rimA = new T.PointLight(0x3df2ff, 2.4, 14); rimA.position.set(-2.8, 2.2, -2.4); scene.add(rimA);
    const rimB = new T.PointLight(0xff3df2, 2.2, 14); rimB.position.set(2.8, 2.0, -2.2); scene.add(rimB);
    const camera = new T.PerspectiveCamera(38, this.W / Math.max(1, this.H), 0.1, 120);
    camera.position.set(0, 1.35, 4.7);

    const fxScene = new T.Scene();
    this.preview = {
      scene: scene, camera: camera, rig: null, heroId: null, rot: 0.5, targetRot: 0.5,
      dragging: false, lastX: 0, auto: true, autoT: 0, ring: ring, ring2: ring2, rimA: rimA, rimB: rimB,
      ultT: 0, ultMove: null
    };
    // 선택 화면 전용 경량 FX (프리뷰 씬에 직접)
    this.previewFX = new FH.FX(scene);
    this.previewFX.camera = camera;
  };

  Game.setPreviewHero = function (heroId) {
    if (!this.preview) this.buildPreview();
    const pv = this.preview;
    if (pv.heroId === heroId && pv.rig) return;
    if (pv.rig) { pv.rig.dispose(); pv.rig = null; }
    const def = D.HERO_MAP[heroId] || D.HEROES[0];
    try {
      const rig = new FH.Rig(def, { isPlayer: true });
      rig.group.position.set(0, 0, 0); rig.group.rotation.y = 0;
      rig.setState('idle');
      pv.scene.add(rig.group); pv.rig = rig; pv.heroId = heroId;
      pv.ring.material.color.set(def.colors.glow);
      pv.rimA.color.set(def.colors.glow);
      pv.rot = 0.55; pv.targetRot = 0.55; pv.ultT = 0; pv.ultMove = null;
    } catch (e) {}
  };

  Game.updatePreview = function (dt) {
    const pv = this.preview; if (!pv) return;
    const t = performance.now() / 1000;
    if (pv.ultT > 0) {
      pv.ultT -= dt;
      if (pv.rig) pv.rig.update(dt, {});
      if (pv.ultT <= 0 && pv.rig) { pv.rig.setState('idle'); }
    } else {
      if (pv.auto && !pv.dragging) pv.targetRot += dt * 0.55;
      pv.rot += (pv.targetRot - pv.rot) * (1 - Math.exp(-8 * dt));
      if (pv.rig) {
        pv.rig.group.rotation.y = pv.rot;
        pv.rig.update(dt, {});
      }
    }
    if (pv.rig) pv.rig.group.rotation.y = (pv.ultT > 0 ? pv.rot + 0.35 : pv.rot);
    // 스테이지 영역에 맞춰 카메라 거리 자동 조정 (모바일 28vh 스테이지에서도 전신이 보이게)
    const info = UI.stageInfo(this.state === 'collection' ? 'collection' : 'select');
    const tanHalf = Math.tan(38 * Math.PI / 360);
    const wantH = Math.max(90, info.h * 0.86);
    let d = (this.H * 1.95) / (2 * tanHalf * wantH);
    d = Math.max(4.7, Math.min(16, d));
    const camY = 1.30 + 0.05 * Math.sin(t * 0.5) + (d - 4.7) * 0.025;
    pv.camera.position.set(0, camY, d);
    pv.camera.lookAt(0, 1.0, 0);
    this.applyViewOffset(pv.camera, { x: info.cx, y: info.cy });
    pv.rimA.intensity = 2.2 + Math.sin(t * 2.1) * 0.4; pv.rimB.intensity = 2.0 + Math.cos(t * 1.7) * 0.4;
    pv.ring.material.opacity = 0.65 + Math.sin(t * 3) * 0.2;
    pv.ring2.rotation.z = t * 0.4;
    if (this.previewFX) this.previewFX.update(dt);
  };

  Game.playUltPreview = function () {
    const pv = this.preview; if (!pv || !pv.rig) return;
    const hero = D.HERO_MAP[pv.heroId];
    const move = { startup: 30, active: 10, recovery: 30 };
    const ults = D.ultList ? D.ultList(hero) : [hero.ultimate];
    const ult = ults[Math.floor(Math.random() * ults.length)] || hero.ultimate;
    pv.ultT = (30 + 10 + 30) / 60 + 0.5;
    pv.rig.setState('ultimate', pv.ultT, move);
    UI.ultCut(hero, ult.name, ult.kind);
    UI.flash();
    FH.Audio.sfx('charge'); FH.Audio.sfx('hit_ult');
    FH.Audio.voice(hero.id);
    const fx = this.previewFX;
    const col = ult.color || hero.colors.glow, main = hero.colors.main;
    fx.groundRing(new T.Vector3(0, 0.02, 0), main, 3.2, 0.7);
    fx.pulse(new T.Vector3(0, 1.1, 0), col, 1.2, 0.7);
    setTimeout(function () {
      if (!Game.preview) return;
      fx.pulse(new T.Vector3(0, 1.15, 0), col, 2.0, 0.6);
      fx.groundRing(new T.Vector3(0, 0.02, 0), col, 4.0, 0.6);
      if (ult.kind === 'beam') fx.beam(new T.Vector3(0, 1.2, 0), new T.Vector3(0, 1.2, -12), col, 1.8, 0.6);
      for (let i = 0; i < (ult.kind === 'barrage' ? 7 : 5); i++) fx.lightning(new T.Vector3((Math.random() - 0.5) * 2.4, 0.1, (Math.random() - 0.5) * 2.4), col, i * 0.05);
    }, 420);
  };

  Game.bindStageDrag = function () {
    const self = this;
    ['selectStage', 'colStage'].forEach(function (id) {
      const el = $(id); if (!el) return;
      el.addEventListener('pointerdown', function (e) {
        if (self.state !== 'select' && self.state !== 'collection') return;
        if (!self.preview) return;
        self.preview.dragging = true; self.preview.lastX = e.clientX;
        try { el.setPointerCapture(e.pointerId); } catch (err) {}
      });
      el.addEventListener('pointermove', function (e) {
        if (!self.preview || !self.preview.dragging) return;
        const dx = e.clientX - self.preview.lastX; self.preview.lastX = e.clientX;
        self.preview.targetRot += dx * 0.012; self.preview.rot = self.preview.targetRot;
      });
      const end = function () { if (self.preview) { self.preview.dragging = false; self.preview.autoT = 2.0; } };
      el.addEventListener('pointerup', end);
      el.addEventListener('pointercancel', end);
    });
  };

  /* =================================================================
   * 경기장 선택 씬
   * ================================================================= */
  Game.buildArenaView = function (arenaId, heroId, oppIds) {
    if (this.arenaView) this._disposeArenaView();
    const scene = new T.Scene();
    const def = D.ARENA_MAP[arenaId] || D.ARENAS[0];
    const arena = FH.Arena.build(arenaId, { shadows: this.settings.shadows && this.settings.quality !== 'LOW', shadowSize: 512 });
    scene.add(arena.group);
    scene.fog = new T.FogExp2(def.fog, arena.defaultFog.density * 0.85);
    scene.background = new T.Color(def.sky);
    this.applyEnv(scene);
    const camera = new T.PerspectiveCamera(50, this.W / Math.max(1, this.H), 0.1, 220);
    const rigs = [];
    const pDef = D.HERO_MAP[heroId] || D.HEROES[0];
    const eDef = D.HERO_MAP[oppIds[0]] || D.HEROES[1];
    try {
      const pr = new FH.Rig(pDef, { isPlayer: true }); pr.group.position.set(-1.6, 0, -0.4); pr.group.rotation.y = Math.atan2(1.6, 0.4); pr.setState('idle'); scene.add(pr.group); rigs.push(pr);
      for (let i = 0; i < oppIds.length; i++) {
        const ed = D.HERO_MAP[oppIds[i]] || D.HEROES[1];
        const er = new FH.Rig(ed, { isPlayer: false });
        er.group.position.set(i === 0 ? 1.6 : (i === 1 ? 2.6 : 2.6), 0, i === 0 ? 0.4 : (i === 1 ? -0.2 : 1.0)); er.group.rotation.y = Math.atan2(-1.6, -0.4); er.setState('idle'); scene.add(er.group); rigs.push(er);
      }
    } catch (e) {}
    this.arenaView = { scene: scene, camera: camera, arena: arena, rigs: rigs, arenaId: arenaId, t: 0 };
  };
  Game._disposeArenaView = function () {
    if (!this.arenaView) return;
    this.arenaView.rigs.forEach(function (r) { try { r.dispose(); } catch (e) {} });
    try { if (this.arenaView.arena && FH.Arena && FH.Arena.dispose) FH.Arena.dispose(this.arenaView.arena); } catch (e) {}
    if (this.arenaView.arena && this.arenaView.arena.group.parent) this.arenaView.arena.group.parent.remove(this.arenaView.arena.group);
    this.arenaView = null;
  };
  Game.updateArenaView = function (dt) {
    const av = this.arenaView; if (!av) return;
    av.t += dt;
    const t = av.t;
    const a = Math.sin(t * 0.22) * 0.55 + 0.25;
    av.camera.position.set(Math.sin(a) * 7.2, 3.1 + Math.sin(t * 0.4) * 0.3, Math.cos(a) * 7.2);
    av.camera.lookAt(0, 1.15, 0.2);
    this.applyViewOffset(av.camera, null);
    av.arena.update(dt, t);
    av.rigs.forEach(function (r) { r.update(dt, {}); });
  };

  /* =================================================================
   * 화면 전환
   * ================================================================= */
  Game.disposeBattle = function () {
    if (this.battle) { try { this.battle.dispose(); } catch (e) {} this.battle = null; }
    UI.setHud(false);
  };

  Game.goTitle = function (first) {
    this.disposeBattle();
    this._disposeArenaView();
    this.paused = false;
    this.state = 'title';
    UI.show('scr-title');
    UI.updateRecord();
    const last = FH.Store.getLast();
    this.setTitleHero(last.hero || 'mymanman');
    if (this.title) { this.title.camTarget = -0.35; this.title.camAngle = -0.35; this.title.camDistT = 5.4; }
    FH.Audio.playBgm(first ? 'bgm_menu_suno' : 'bgm_menu_suno');
    this.input.clearEdges();
    if (first) navInit(); else navPush();
  };

  Game.startSelect = function (mode) {
    this.disposeBattle();
    this._disposeArenaView();
    const last = FH.Store.getLast();
    this.pending = { mode: mode, picks: [], selHero: last.hero || 'mymanman', cpuTeam: [], arenaId: last.arena || 'neo', opp: null };
    this.state = 'select';
    UI.show('scr-select');
    const titleMap = { '1v1': ['1 VS 1 BATTLE', '영웅을 선택하세요'], '3v3': ['3 VS 3 TEAM BATTLE', '팀원 3명을 선택하세요 (아무 순서로 3명)'], 'training': ['TRAINING', '연습할 영웅을 선택하세요'] };
    const tm = titleMap[mode] || titleMap['1v1'];
    $('selModeEn').textContent = tm[0]; $('selHint').textContent = tm[1];
    UI.markHeroCards('heroGrid', this.pending.selHero, []);
    this.updateSelectUI();
    FH.Audio.sfx('select');
    FH.Audio.playBgm('heroes_select');
    if (navTopState() === 'result') navReplaceTop(); else navPush();
  };

  Game.updateSelectUI = function () {
    const pd = this.pending; if (!pd) return;
    const hero = D.HERO_MAP[pd.selHero] || D.HEROES[0];
    UI.renderHeroInfo(hero, 'sel');
    $('stageName').textContent = hero.name + ' · ' + D.TYPES[hero.type].ko;
    // 3v3 슬롯
    const slots = $('selSlots');
    if (pd.mode === '3v3') {
      let html = '';
      for (let i = 0; i < 3; i++) {
        const id = pd.picks[i];
        if (id) { const h = D.HERO_MAP[id]; html += '<div class="slot filled"><img src="./' + h.portrait + '" alt=""></div>'; }
        else html += '<div class="slot">' + (i + 1) + '</div>';
      }
      slots.innerHTML = html; slots.style.display = 'flex';
    } else { slots.innerHTML = ''; slots.style.display = 'none'; }
    UI.markHeroCards('heroGrid', pd.selHero, pd.picks);
    const need = pd.mode === '3v3' ? 3 : 1;
    const ready = pd.mode === '3v3' ? pd.picks.length === 3 : pd.picks.length === 1;
    $('selGo').disabled = !ready;
    $('selGo').textContent = pd.mode === '3v3' ? (ready ? '다음 → (' + pd.picks.length + '/3)' : '3명 선택 (' + pd.picks.length + '/3)') : '다음 →';
    this.setPreviewHero(pd.selHero);
  };

  Game.onHeroPick = function (id) {
    const pd = this.pending; if (!pd) return;
    FH.Audio.sfx('ui');
    if (pd.mode === '3v3') {
      const at = pd.picks.indexOf(id);
      if (at >= 0) { pd.picks.splice(at, 1); }
      else if (pd.picks.length < 3) { pd.picks.push(id); FH.Audio.voice(id); }
      else { UI.toast('3명까지 선택할 수 있습니다. 다른 슬롯을 빼고 선택하세요.'); }
    } else {
      pd.picks = [id];
      FH.Audio.voice(id);
    }
    pd.selHero = id;
    this.updateSelectUI();
    if (this.W <= 720) this.scrollInfoTop();
    navSync();
  };
  Game.scrollInfoTop = function () { const s = $('selSide'); if (s) s.scrollTop = 0; };

  Game.onCollectionPick = function (id) {
    FH.Audio.sfx('ui');
    this.preview.heroId = null;
    this.setPreviewHero(id);
    const hero = D.HERO_MAP[id];
    UI.renderHeroInfo(hero, 'col');
    $('colStageName').textContent = hero.name + ' · ' + D.TYPES[hero.type].ko;
    UI.markHeroCards('colGrid', id, []);
    FH.Audio.voice(id);
  };

  Game.goArena = function () {
    const pd = this.pending; if (!pd) return;
    // CPU 팀 구성
    const pool = D.HEROES.map(function (h) { return h.id; });
    const pickRandom = function (exclude) {
      const cand = pool.filter(function (x) { return exclude.indexOf(x) < 0; });
      return cand[Math.floor(Math.random() * cand.length)];
    };
    if (pd.mode === '3v3') {
      pd.cpuTeam = [];
      while (pd.cpuTeam.length < 3) { const c = pickRandom(pd.cpuTeam); if (c) pd.cpuTeam.push(c); }
    } else {
      pd.opp = pickRandom(pd.picks);
      pd.cpuTeam = [pd.opp];
    }
    this.state = 'arena';
    UI.show('scr-arena');
    UI.markArenaCards(pd.arenaId);
    UI.syncQuickDiff(this.settings.difficulty);
    this.updateArenaUI();
    FH.Audio.sfx('select');
    FH.Audio.playBgm('bgm_menu_suno');
    navPush();
  };

  Game.updateArenaUI = function () {
    const pd = this.pending; if (!pd) return;
    const heroRow = function (h, side) {
      return '<div class="vs-row"><img src="./' + h.portrait + '" alt=""><div class="vs-info"><b>' + h.name + '</b><span>' + h.title + '</span></div><span class="vs-tag" style="background:' + D.TYPES[h.type].color + '">' + D.TYPES[h.type].en + '</span></div>';
    };
    let vs = '';
    if (pd.mode === '3v3') {
      vs += '<div class="vs-mid">PLAYER TEAM</div>';
      pd.picks.forEach(function (id) { vs += heroRow(D.HERO_MAP[id]); });
      vs += '<div class="vs-mid">VS</div>';
      pd.cpuTeam.forEach(function (id) { vs += heroRow(D.HERO_MAP[id]); });
    } else {
      vs += '<div class="vs-mid">PLAYER</div>' + heroRow(D.HERO_MAP[pd.picks[0]]) + '<div class="vs-mid">VS · ' + this.settings.difficulty + '</div>' + heroRow(D.HERO_MAP[pd.cpuTeam[0]]);
    }
    $('vsCard').innerHTML = vs;
    const a = D.ARENA_MAP[pd.arenaId] || D.ARENAS[0];
    $('arenaDetail').innerHTML = '<span class="ad-ko">' + a.ko + '</span><h3>' + a.name + '</h3><p>' + a.desc + '</p><p style="color:#8ea3c4">모드: ' + (pd.mode === '3v3' ? '3 VS 3 태그 대격돌' : pd.mode === 'training' ? 'TRAINING (더미 무한 체력)' : '1 VS 1 · ' + (this.settings.rounds === 3 ? '3라운드 (2선승)' : '단판 승부')) + ' · 난이도 ' + this.settings.difficulty + '</p>';
    this.buildArenaView(pd.arenaId, pd.picks[0], pd.cpuTeam);
  };

  Game.onArenaPick = function (id) {
    const pd = this.pending; if (!pd) return;
    pd.arenaId = id;
    UI.markArenaCards(id);
    const a = D.ARENA_MAP[id];
    $('arenaDetail').innerHTML = '<span class="ad-ko">' + a.ko + '</span><h3>' + a.name + '</h3><p>' + a.desc + '</p>';
    this.buildArenaView(pd.arenaId, pd.picks[0], pd.cpuTeam);
    navSync();
  };

  Game.startBattle = function (cfg) {
    cfg = cfg || {};
    const pd = this.pending || {};
    const mode = cfg.mode || pd.mode || '1v1';
    const playerTeam = cfg.playerTeam || (mode === '3v3' ? pd.picks.slice() : [pd.picks[0] || 'mymanman']);
    const cpuTeam = cfg.cpuTeam || (mode === 'training' ? ['thing'] : pd.cpuTeam.slice());
    const arenaId = cfg.arenaId || pd.arenaId || 'neo';
    this.disposeBattle();
    this._disposeArenaView();
    UI.hideAll();
    const q = this.settings.quality;
    const battle = new FH.Battle({
      mode: mode, playerTeam: playerTeam, cpuTeam: cpuTeam, arenaId: arenaId,
      difficulty: this.settings.difficulty, rounds: this.settings.rounds,
      quality: q, shadows: !!(this.settings.shadows && q !== 'LOW'),
      aspect: this.W / Math.max(1, this.H),
      onEvent: this.onBattleEvent.bind(this)
    });
    this.battle = battle;
    this.paused = false;
    this.state = 'battle';
    UI.setHud(true, mode);
    UI.initTeamStrips(battle);
    UI._cache = {};
    FH.Store.saveLast({ hero: playerTeam[0], arena: arenaId, team: playerTeam, mode: mode });
    this.setTitleHero(playerTeam[0]);
    FH.Audio.setVolumes({ bgm: this.settings.bgm, sfx: this.settings.sfx, announcer: this.settings.announcer });
    this.input.clearEdges();
    if (navTopState() === 'pause' || navTopState() === 'result') navReplaceTop(); else navPush();
  };

  Game.pauseGame = function () {
    if (this.state !== 'battle' || this.paused) return;
    this.paused = true;
    if (this.battle) this.battle.pause(true);
    UI.show('scr-pause');
    FH.Audio.sfx('ui');
    navPush();
  };
  Game.resumeGame = function (direct) {
    if (this.state !== 'battle') return;
    if (!direct && navTopState() === 'pause' && Nav.idx > 0) { if (navBack()) return; }
    this.paused = false;
    if (this.battle) this.battle.pause(false);
    UI.hideAll();
    this.input.clearEdges();
    FH.Audio.sfx('ui');
  };

  /* =================================================================
   * 배틀 이벤트
   * ================================================================= */
  Game.onBattleEvent = function (ev) {
    const b = this.battle;
    this._events = this._events || [];
    this._events.push({ t: ev.type, d: ev.dmg, combo: ev.combo, blocked: ev.blocked, kind: ev.kind, side: ev.side, text: ev.text, winnerSide: ev.winnerSide, name: ev.name, en: ev.en, ultKind: ev.ultKind, ultId: ev.ultId, result: ev.result ? { win: ev.result.win, time: ev.result.time, bestCombo: ev.result.bestCombo, damageDealt: ev.result.damageDealt } : undefined });
    if (this._events.length > 120) this._events.shift();
    switch (ev.type) {
      case 'banner':
        UI.banner(ev.text, ev.sub, ev.cls);
        break;
      case 'hit':
        UI.damagePopup(ev.dmg, ev.x, ev.y, ev.z, { blocked: ev.blocked, kind: ev.kind, combo: ev.combo, enemy: ev.targetSide === 'player' }, b.camera);
        if (!ev.blocked && ev.targetSide === 'cpu' && ev.combo >= 2) UI.comboPop();
        break;
      case 'ultimateStart':
        UI.ultCut(ev.hero, ev.name, ev.ultKind);
        UI.flash();
        break;
      case 'swap':
        if (ev.side === 'player') UI.toast(ev.hero.name + ' TAG IN!');
        break;
      case 'assist':
        if (ev.side === 'player') UI.toast(ev.hero.name + ' 지원 공격!');
        break;
      case 'gaugeFull':
        if (ev.side === 'player') UI.toast('궁극기 게이지 MAX! ' + (document.body.classList.contains('touch-on') ? '궁극 버튼으로 발동!' : '[U] 궁극기 발동 가능'));
        break;
      case 'dummyReset':
        UI.toast('TRAINING 더미 리셋');
        break;
      case 'overheat':
        UI.toast(ev.side === 'player' ? '과열! 1.5초간 발사 잠금' : '상대 과열! 반격 찬스');
        break;
      case 'guardBreak':
        UI.toast(ev.side === 'player' ? '가드 브레이크! 스턴' : '가드 브레이크! 반격 찬스');
        break;
      case 'superArmor':
        if (ev.side === 'player') UI.toast('슈퍼아머! 경직 무시');
        break;
      case 'reflect':
        if (ev.side === 'player') UI.toast('방패 반사!');
        break;
      case 'ward':
        if (ev.side === 'player') UI.toast('염동력 장막! 투사체 제거');
        break;
      case 'parry':
        if (ev.side === 'player') UI.toast('탄 상쇄!');
        break;
      case 'matchEnd':
        this.onMatchEnd(ev.result);
        break;
    }
  };

  Game.onMatchEnd = function (res) {
    if (res.mode !== 'training') {
      try { FH.Store.recordMatch(res); } catch (e) {}
      UI.updateRecord();
    }
    this.state = 'result';
    UI.setHud(false);
    UI.showResult(res);
    navReplaceTop();
  };

  /* =================================================================
   * 입력 → 배틀 명령
   * ================================================================= */
  Game.feedBattleInput = function () {
    const b = this.battle; if (!b) return;
    const inp = this.input.poll();
    // 카메라
    if (inp.camDx || inp.camDy) b.camInput(inp.camDx, inp.camDy);
    if (inp.zoomD) b.zoomInput(inp.zoomD);
    // 카메라 기준 이동 벡터
    const cam = b.camera;
    const fwd = new T.Vector3(); cam.getWorldDirection(fwd); fwd.y = 0;
    if (fwd.lengthSq() < 1e-6) fwd.set(0, 0, -1); fwd.normalize();
    const right = new T.Vector3().crossVectors(fwd, new T.Vector3(0, 1, 0)).normalize();
    const mx = fwd.x * inp.my + right.x * inp.mx;
    const mz = fwd.z * inp.my + right.z * inp.mx;
    let swap = inp.swap;
    if (inp.swapCycle && b.mode === '3v3') {
      const t = b.teams.player;
      for (let k = 1; k <= 2; k++) {
        const idx = (t.active + k) % 3;
        if (t.members[idx] && t.members[idx].alive) { swap = idx; break; }
      }
    }
    b.setInput({
      mx: mx, mz: mz, block: inp.block, jump: inp.jump, jumpHold: inp.jumpHold, light: inp.light, heavy: inp.heavy, special: inp.special,
      dodge: inp.dodge, ultimate: inp.ultimate, assist: inp.assist, swap: swap
    });
  };

  /* =================================================================
   * 메인 루프
   * ================================================================= */
  Game.frame = function (now) {
    const self = this;
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    try {
      if (this.glStatus === 'lost') { /* 컨텍스트 복구 대기 — 렌더 생략 */ }
      else {
        this._frameBody(dt);
        /* [Phase B-1 · G-06] 앱 자체 자동 품질 하향(_autoQuality) 제거 — 품질 판단은 Mini3D 단일 주체 */
      }
    } catch (e) {
      if (global.console && console.error) console.error('frame error:', e && e.message, e && e.stack);
    }
    requestAnimationFrame(function (t) { self.frame(t); });
  };

  Game._frameBody = function (dt) {
    if (this.state === 'battle' || this.state === 'result') {
      const inp = this.input.poll();
      if (this.state === 'battle' && inp.pause && !this.paused) { this.pauseGame(); this.render(); return; }
      if (this.state === 'battle' && !this.paused) {
        this._applyInputToBattle(inp);
        this.battle.update(dt);
        UI.hudUpdate(this.battle);
      } else if (this.state === 'battle' && this.paused) {
        // 정지 중 — 렌더 생략
      } else {
        this.battle.update(dt);
      }
      this.renderer.render(this.battle.scene, this.battle.camera);
    } else if (this.state === 'title') {
      const inp = this.input.poll();
      this.updateTitle(dt);
      this.renderer.render(this.title.scene, this.title.camera);
    } else if (this.state === 'select' || this.state === 'collection') {
      this.input.poll();
      if (this.preview && this.preview.autoT > 0) { this.preview.autoT -= dt; }
      this.updatePreview(dt);
      this.renderer.render(this.preview.scene, this.preview.camera);
    } else if (this.state === 'arena') {
      this.input.poll();
      this.updateArenaView(dt);
      this.renderer.render(this.arenaView.scene, this.arenaView.camera);
    } else if (this.state === 'settings') {
      this.input.poll();
      const bg = this._bgScene();
      if (bg) this.renderer.render(bg, this._bgCamera());
    }
  };

  Game._applyInputToBattle = function (inp) {
    const b = this.battle; if (!b) return;
    if (inp.camDx || inp.camDy) b.camInput(inp.camDx, inp.camDy);
    if (inp.zoomD) b.zoomInput(inp.zoomD);
    const cam = b.camera;
    const fwd = new T.Vector3(); cam.getWorldDirection(fwd); fwd.y = 0;
    if (fwd.lengthSq() < 1e-6) fwd.set(0, 0, -1); fwd.normalize();
    const right = new T.Vector3().crossVectors(fwd, new T.Vector3(0, 1, 0)).normalize();
    const mx = fwd.x * inp.my + right.x * inp.mx;
    const mz = fwd.z * inp.my + right.z * inp.mx;
    let swap = inp.swap;
    if (inp.swapCycle && b.mode === '3v3') {
      const t = b.teams.player;
      for (let k = 1; k <= 2; k++) {
        const idx = (t.active + k) % 3;
        if (t.members[idx] && t.members[idx].alive) { swap = idx; break; }
      }
    }
    b.setInput({ mx: mx, mz: mz, block: inp.block, jump: inp.jump, jumpHold: inp.jumpHold, light: inp.light, heavy: inp.heavy, special: inp.special, dodge: inp.dodge, ultimate: inp.ultimate, assist: inp.assist, swap: swap });
  };

  Game._bgScene = function () {
    if (this.battle) return this.battle.scene;
    if (this.preview) return this.preview.scene;
    return this.title ? this.title.scene : null;
  };
  Game._bgCamera = function () {
    if (this.battle) return this.battle.camera;
    if (this.preview) return this.preview.camera;
    return this.title ? this.title.camera : null;
  };
  Game.render = function () {
    try {
      if (this.battle) this.renderer.render(this.battle.scene, this.battle.camera);
      else if (this.title) this.renderer.render(this.title.scene, this.title.camera);
    } catch (e) {}
  };

  /* =================================================================
   * 버튼 바인딩
   * ================================================================= */
  Game.bindUI = function () {
    const self = this;
    // 타이틀 메뉴
    document.querySelectorAll('#titleMenu .menu-item').forEach(function (b) {
      b.addEventListener('click', function () {
        FH.Audio.sfx('select');
        const m = b.getAttribute('data-menu');
        if (m === 'quick') self.quickFight();
        else if (m === '1v1') self.startSelect('1v1');
        else if (m === '3v3') self.startSelect('3v3');
        else if (m === 'collection') self.goCollection();
        else if (m === 'training') self.startSelect('training');
        else if (m === 'settings') self.openSettings('title');
      });
    });
    $('selBack').addEventListener('click', function () { FH.Audio.sfx('back'); if (!navBack()) self.goTitle(); });
    $('selGo').addEventListener('click', function () {
      if (this.disabled) return;
      FH.Audio.sfx('select');
      if (self.pending.mode === 'training') { self.pending.cpuTeam = ['thing']; self.pending.arenaId = self.pending.arenaId || 'neo'; self.startBattle(); }
      else self.goArena();
    });
    $('arenaBack').addEventListener('click', function () { FH.Audio.sfx('back'); if (!navBack()) { self.state = 'select'; UI.show('scr-select'); self.updateSelectUI(); } });
    $('arenaGo').addEventListener('click', function () { FH.Audio.sfx('select'); self.startBattle(); });
    $('rerollBtn').addEventListener('click', function () {
      const pd = self.pending; if (!pd) return;
      const pool = D.HEROES.map(function (h) { return h.id; });
      const pick = function (ex) { const c = pool.filter(function (x) { return ex.indexOf(x) < 0; }); return c[Math.floor(Math.random() * c.length)]; };
      if (pd.mode === '3v3') { pd.cpuTeam = []; while (pd.cpuTeam.length < 3) pd.cpuTeam.push(pick(pd.cpuTeam)); }
      else pd.cpuTeam = [pick(pd.picks)];
      FH.Audio.sfx('ui'); self.updateArenaUI();
    });
    document.querySelectorAll('#quickDiff button').forEach(function (b) {
      b.addEventListener('click', function () {
        self.settings.difficulty = b.getAttribute('data-diff');
        FH.Store.saveSettings(self.settings);
        UI.syncQuickDiff(self.settings.difficulty); UI.syncSettingsUI();
        self.updateArenaUI(); FH.Audio.sfx('ui'); navSync();
      });
    });
    $('colBack').addEventListener('click', function () { FH.Audio.sfx('back'); if (!navBack()) self.goTitle(); });
    $('colUlt').addEventListener('click', function () { self.playUltPreview(); });
    $('setBack').addEventListener('click', function () { FH.Audio.sfx('back'); if (!navBack()) self.closeSettings(); });
    // 설정 세그먼트
    const seg = function (id, apply) {
      const el = $(id); if (!el) return;
      el.querySelectorAll('button').forEach(function (b) {
        b.addEventListener('click', function () {
          apply(b.getAttribute('data-v')); FH.Audio.sfx('ui');
          FH.Store.saveSettings(self.settings); UI.syncSettingsUI(); self.applyRendererSettings();
          $('setSaved').textContent = '저장됨 ✓';
        });
      });
    };
    seg('setDiff', function (v) { self.settings.difficulty = v; });
    seg('setRounds', function (v) { self.settings.rounds = parseInt(v, 10); });
    seg('setQuality', function (v) { self.settings.quality = v; });
    seg('setAnn', function (v) { self.settings.announcer = v === '1'; FH.Audio.setVolumes({ announcer: self.settings.announcer }); });
    seg('setShadow', function (v) { self.settings.shadows = v === '1'; });
    seg('setShake', function (v) { self.settings.shake = v === '1'; });
    $('setBgm').addEventListener('input', function () {
      self.settings.bgm = Number(this.value) / 100; $('setBgmV').textContent = this.value + '%';
      FH.Audio.setVolumes({ bgm: self.settings.bgm }); FH.Store.saveSettings(self.settings);
    });
    $('setSfx').addEventListener('input', function () {
      self.settings.sfx = Number(this.value) / 100; $('setSfxV').textContent = this.value + '%';
      FH.Audio.setVolumes({ sfx: self.settings.sfx }); FH.Store.saveSettings(self.settings);
    });
    $('setSfx').addEventListener('change', function () { FH.Audio.sfx('hit_light'); });
    $('setReset').addEventListener('click', function () {
      const st = FH.Store.getStats(); st.wins = 0; st.losses = 0; st.matches = 0; st.tagWins = 0; st.bestCombo = 0; st.fastestKO = 0; st.plays = {};
      FH.Store.saveStats(st); UI.updateRecord(); $('setSaved').textContent = '전적 초기화됨'; UI.toast('전적 기록을 초기화했습니다'); FH.Audio.sfx('ui');
    });
    // 결과
    $('resRematch').addEventListener('click', function () { FH.Audio.sfx('select'); self.startBattle(); });
    $('resChange').addEventListener('click', function () { FH.Audio.sfx('select'); self.startSelect(self.pending.mode === 'training' ? '1v1' : self.pending.mode); });
    $('resMenu').addEventListener('click', function () { FH.Audio.sfx('back'); if (!navRoot()) self.goTitle(); });
    // 일시정지
    $('btnPause').addEventListener('click', function () { self.pauseGame(); });
    $('pauseResume').addEventListener('click', function () { self.resumeGame(); });
    $('pauseSettings').addEventListener('click', function () { FH.Audio.sfx('ui'); self.openSettings('pause'); });
    $('pauseRetry').addEventListener('click', function () { FH.Audio.sfx('select'); self.resumeGame(true); self.startBattle(); });
    $('pauseQuit').addEventListener('click', function () { FH.Audio.sfx('back'); if (!navRoot()) { self.resumeGame(true); self.goTitle(); } });
  };

  Game.quickFight = function () {
    const pool = D.HEROES.map(function (h) { return h.id; });
    const rnd = function () { return pool[Math.floor(Math.random() * pool.length)]; };
    const p = rnd(); let o = rnd(); while (o === p) o = rnd();
    const a = D.ARENAS[Math.floor(Math.random() * D.ARENAS.length)].id;
    this.pending = { mode: '1v1', picks: [p], selHero: p, cpuTeam: [o], arenaId: a };
    this.startBattle();
  };

  Game.goCollection = function () {
    this.disposeBattle();
    this.state = 'collection';
    UI.show('scr-collection');
    const st = FH.Store.getStats();
    const id = st.favHero || FH.Store.getLast().hero || 'mymanman';
    this.preview && (this.preview.heroId = null);
    this.setPreviewHero(id);
    UI.renderHeroInfo(D.HERO_MAP[id], 'col');
    $('colStageName').textContent = D.HERO_MAP[id].name + ' · ' + D.TYPES[D.HERO_MAP[id].type].ko;
    UI.markHeroCards('colGrid', id, []);
    FH.Audio.playBgm('bgm_menu_suno');
    navPush();
  };

  Game.openSettings = function (from) {
    this.settingsFrom = from || 'title';
    this._prevState = this.state;
    this.state = 'settings';
    UI.show('scr-settings');
    UI.syncSettingsUI();
    $('setSaved').textContent = '자동 저장';
    navPush();
  };
  Game.closeSettings = function () {
    if (this.settingsFrom === 'pause') {
      this.state = 'battle';
      UI.show('scr-pause');
      return;
    }
    this.state = this._prevState && this._prevState !== 'settings' ? this._prevState : 'title';
    if (this.state === 'title') { UI.show('scr-title'); }
    else if (this.state === 'select') { UI.show('scr-select'); this.updateSelectUI(); }
    else if (this.state === 'collection') { UI.show('scr-collection'); }
    else if (this.state === 'arena') { UI.show('scr-arena'); }
    else { this.goTitle(); }
  };


  /* =================================================================
   * [NAV] 하단 뒤로가기(history.pushState/popstate) 단계별 복귀
   *  - 타이틀 → 영웅 선택 → 경기장 → 전투 → 결과 → 설정/도감/일시정지
   *  - 뒤로가기 1회: 모달/설정 닫기, 전투 중이면 일시정지, 이전 화면으로 1단계 복귀
   *  - 최초 화면(타이틀)까지 돌아온 뒤의 뒤로가기는 브라우저 기본 이동(포털 등)
   * ================================================================= */
  const Nav = { ok: true, applying: false, stack: [], idx: 0 };
  function navSnap() {
    const g = Game;
    const st = g.state === 'battle' ? (g.paused ? 'pause' : 'battle') : g.state;
    const pd = g.pending;
    return {
      st: st,
      from: g.settingsFrom || '',
      pending: pd ? { mode: pd.mode || '', picks: (pd.picks || []).slice(), selHero: pd.selHero || '', cpuTeam: (pd.cpuTeam || []).slice(), arenaId: pd.arenaId || '' } : null
    };
  }
  function navKey(x) {
    if (!x) return '';
    const p = x.pending || {};
    return [x.st || '', x.from || '', x.pending ? 1 : 0, p.mode || '', p.selHero || '', (p.picks || []).join(','), (p.cpuTeam || []).join(','), p.arenaId || ''].join('|');
  }
  function navTopState() { const c = Nav.stack[Nav.idx]; return c && c.s ? c.s.st : ''; }
  function navInit() {
    Nav.stack = [{ s: navSnap() }]; Nav.idx = 0; Nav.applying = false;
    try { history.replaceState({ __fh: 1, i: 0 }, ''); Nav.ok = true; } catch (e) { Nav.ok = false; }
    window.addEventListener('popstate', navOnPop);
  }
  function navPush() {
    if (Nav.applying || !Nav.ok || !Nav.stack.length) return false;
    const s = navSnap();
    const cur = Nav.stack[Nav.idx];
    if (cur && navKey(cur.s) === navKey(s)) return false;
    const next = Nav.idx + 1;
    Nav.stack.length = next;
    Nav.stack[next] = { s: s };
    Nav.idx = next;
    try { history.pushState({ __fh: 1, i: next }, ''); } catch (e) { Nav.ok = false; }
    return true;
  }
  function navReplaceTop() {
    if (!Nav.stack.length) return false;
    Nav.stack[Nav.idx] = { s: navSnap() };
    if (Nav.ok) { try { history.replaceState({ __fh: 1, i: Nav.idx }, ''); } catch (e) {} }
    return true;
  }
  function navSync() {
    if (Nav.applying || !Nav.stack.length) return;
    Nav.stack[Nav.idx] = { s: navSnap() };
  }
  function navBack() {
    if (Nav.applying) return false;
    if (Nav.idx <= 0) return false;
    if (Nav.ok) { try { history.back(); return true; } catch (e) { } }
    Nav.idx--; navApply(Nav.stack[Nav.idx].s); return true;
  }
  function navRoot() {
    if (Nav.applying) return false;
    if (Nav.idx <= 0) return false;
    if (Nav.ok) { try { history.go(-Nav.idx); return true; } catch (e) { } }
    Nav.idx = 0; Nav.applying = true; try { navApply(Nav.stack[0].s); } finally { Nav.applying = false; }
    return true;
  }
  function navRestoreSelect(pd) {
    if (!pd || !pd.mode) return false;
    Game.disposeBattle();
    Game._disposeArenaView();
    Game.paused = false;
    Game.pending = { mode: pd.mode, picks: (pd.picks || []).slice(), selHero: pd.selHero || 'mymanman', cpuTeam: (pd.cpuTeam || []).slice(), arenaId: pd.arenaId || 'neo', opp: null };
    Game.state = 'select';
    UI.show('scr-select');
    const titleMap = { '1v1': ['1 VS 1 BATTLE', '영웅을 선택하세요'], '3v3': ['3 VS 3 TEAM BATTLE', '팀원 3명을 선택하세요 (아무 순서로 3명)'], 'training': ['TRAINING', '연습할 영웅을 선택하세요'] };
    const tm = titleMap[pd.mode] || titleMap['1v1'];
    $('selModeEn').textContent = tm[0]; $('selHint').textContent = tm[1];
    UI.markHeroCards('heroGrid', Game.pending.selHero, []);
    Game.updateSelectUI();
    FH.Audio.playBgm('heroes_select');
    return true;
  }
  function navRestoreArena(pd) {
    if (!pd || !pd.mode || !pd.picks || !pd.picks.length || !pd.cpuTeam || !pd.cpuTeam.length) return false;
    Game.disposeBattle();
    Game.paused = false;
    Game.pending = { mode: pd.mode, picks: pd.picks.slice(), selHero: pd.selHero || 'mymanman', cpuTeam: pd.cpuTeam.slice(), arenaId: pd.arenaId || 'neo', opp: pd.cpuTeam.length === 1 ? pd.cpuTeam[0] : null };
    Game.state = 'arena';
    UI.show('scr-arena');
    UI.markArenaCards(Game.pending.arenaId);
    UI.syncQuickDiff(Game.settings.difficulty);
    Game.updateArenaUI();
    FH.Audio.sfx('select');
    FH.Audio.playBgm('bgm_menu_suno');
    return true;
  }
  function navApply(s) {
    Nav.applying = true;
    try {
      const st = s && s.st ? s.st : 'title';
      if (st === 'pause') {
        if (Game.battle && Game.state === 'battle') {
          if (!Game.paused) { Game.paused = true; if (Game.battle) Game.battle.pause(true); }
          UI.show('scr-pause');
        } else { Game.goTitle(); }
      } else if (st === 'battle') {
        if (Game.battle && Game.state === 'battle') {
          if (Game.paused) { Game.paused = false; if (Game.battle) Game.battle.pause(false); UI.hideAll(); Game.input.clearEdges(); }
        } else { Game.goTitle(); }
      } else if (st === 'select') {
        if (!navRestoreSelect(s.pending)) Game.goTitle();
      } else if (st === 'arena') {
        if (!navRestoreArena(s.pending)) { if (!navRestoreSelect(s.pending)) Game.goTitle(); }
      } else if (st === 'collection') {
        Game.goCollection();
      } else if (st === 'settings') {
        Game.openSettings(s.from || 'title');
      } else if (st === 'result') {
        Game.goTitle();
      } else {
        Game.goTitle();
      }
    } catch (e) {
      try { console.error('[FH] nav restore failed:', e); } catch (e2) {}
    } finally { Nav.applying = false; }
  }
  function navOnPop(ev) {
    const st = ev && ev.state;
    let i = (st && st.__fh === 1 && typeof st.i === 'number') ? st.i : -1;
    if (i < 0 || !Nav.stack[i]) i = 0;
    // 전투 중(일시정지 아님) 뒤로가기 1회 = 일시정지 (전투는 유지)
    if (Game.state === 'battle' && Game.battle && !Game.paused) {
      Nav.idx = i;
      Nav.stack.length = i + 1;
      Nav.applying = true;
      try { Game.pauseGame(); } finally { Nav.applying = false; }
      Nav.stack[i + 1] = { s: navSnap() };
      Nav.idx = i + 1;
      try { history.pushState({ __fh: 1, i: i + 1 }, ''); } catch (e) {}
      return;
    }
    Nav.idx = i;
    navApply(Nav.stack[i].s);
    Nav.stack[i] = { s: navSnap() };
    try { history.replaceState({ __fh: 1, i: i }, ''); } catch (e) {}
  }

  /* =================================================================
   * 디버그 / QA 훅 (자동 테스트용)
   * ================================================================= */
  FH.debug = {
    nav: function () { return { idx: Nav.idx, ok: Nav.ok, stack: Nav.stack.map(function (x) { return x.s; }) }; },
    state: function () {
      const g = FH.Game;
      const out = { state: g.state, paused: g.paused, pending: g.pending ? { mode: g.pending.mode, picks: g.pending.picks.slice(), cpuTeam: (g.pending.cpuTeam || []).slice(), arenaId: g.pending.arenaId } : null };
      if (g.battle) {
        const h = g.battle.hudState();
        out.battle = { mode: g.battle.mode, state: g.battle.state, time: h.time, round: h.round, p: h.player, e: h.enemy, roundsWon: h.roundsWon, roundsLost: h.roundsLost, combo: h.combo, bestCombo: g.battle.bestCombo, dmgDealt: g.battle.damageDealt };
      }
      return out;
    },
    battle: function () { return FH.Game.battle; },
    events: function () { return (FH.Game._events || []).slice(); },
    clearEvents: function () { FH.Game._events = []; },
    setHp: function (side, hp) { const b = FH.Game.battle; if (!b) return; const m = b.activeOf(side === 'p' || side === 'player' ? 'player' : 'cpu'); if (m) m.hp = hp; },
    setGauge: function (side, v) { const b = FH.Game.battle; if (!b) return; const m = b.activeOf(side === 'p' || side === 'player' ? 'player' : 'cpu'); if (m) m.gauge = v; },
    skipIntro: function () { const b = FH.Game.battle; if (b && b.state === 'intro') { b.introF = 103; } },
    // 고정 스텝 시뮬레이션을 빠르게 진행 (헤드리스 QA용) — 렌더 없이 battle.update 반복
    advance: function (seconds, stepDt) {
      const b = FH.Game.battle; if (!b) return;
      const dt = stepDt || 1 / 60; let left = seconds;
      while (left > 0) { b.update(Math.min(dt, left)); left -= dt; }
      if (FH.Game.state === 'battle') UI.hudUpdate(b);
    },
    setSettings: function (o) {
      Object.assign(FH.Game.settings, o || {});
      FH.Store.saveSettings(FH.Game.settings); FH.UI.syncSettingsUI(); FH.Game.applyRendererSettings();
    },
    mini3d: function () { return (global.Mini3D && global.Mini3D.getMetrics ? global.Mini3D.getMetrics() : null); },
    setTouch: function (on) { FH.Game.setTouch(on); },
    place: function (side, x, z) { const b = FH.Game.battle; if (!b) return; const m = b.activeOf(side === 'p' || side === 'player' ? 'player' : 'cpu'); if (m) { m.pos.x = x; m.pos.z = z; } },
    dims: function () { return { w: FH.Game.W, h: FH.Game.H, touch: FH.Game.touchEnabled }; },
    ultimates: function () {
      const out = {};
      D.HEROES.forEach(function (h) { out[h.id] = (h.ultimates || []).map(function (u) { return { id: u.id, name: u.name, en: u.en, kind: u.kind, mult: u.mult }; }); });
      return out;
    },
    lastUlt: function () {
      const b = FH.Game.battle; if (!b) return null;
      const p = b.playerActive(), e = b.enemyActive('player');
      return { p: p ? { id: p.lastUltId, name: p.lastUltName } : null, e: e ? { id: e.lastUltId, name: e.lastUltName } : null };
    }
  };

  /* ---------------- 부트 ---------------- */
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { Game.init(); });
  else Game.init();

  FH.Game = Game;
})(window);
