/* =====================================================================
 * HEROES: RISE OF LEGENDS — BATTLE 3D (Three.js 실시간 3D 전투 렌더러)
 * 2.5D 논리 좌표(x, depth, z)를 그대로 3D 월드로 사상하여
 * 영웅·적·보스·투사체·장판·이펙트·파티클·데미지 숫자를 렌더링.
 * WebGL/THREE 미지원 시 available()=false → 기존 2D 캔버스 폴백.
 * ===================================================================== */
(function (global) {
  'use strict';

  const T = global.THREE;
  const H3 = global.Hero3D;
  const UNIT = 100;       // 논리 px → 3D unit
  const DEPTH_Z = 7.2;    // depth 0..1 → z 범위

  const S = {
    supported: false, inited: false, active: false, renderer: null, scene: null, camera: null,
    canvas: null, dmgLayer: null, dmgPool: [], dmgIdx: 0,
    heroRig: null, heroId: null, enemyRigs: new Map(), botRigs: new Map(),
    projMeshes: new Map(), areaMeshes: new Map(), fxObjs: new Map(), fxSeq: 0,
    keyLight: null, rimLight: null, heroLight: null, hemi: null, skyMats: null, themeId: 0, ground: null, skyline: null, moon: null,
    particles: null, pGeo: null, pPos: null, pCol: null, pMax: 500,
    cam: { x: 0, y: 4.2, z: 8, lx: 2, ly: 1.3, lz: 0, fov: 48, mode: 'normal', init: false, dyn: 0, view: 'wide', pulse: 0 },
    W: 1, H: 1, dpr: 1, quality: 'high', time: 0, lastInfo: {},
    hulkStepT: 0, hulkDust: [], extraShake: 0, shadowsOn: true,
    texCache: {}, matBasic: {},
    ultChargeFx: null, charges: [],
    // v4.0: 품질 자동 조정 · 지오메트리 캐시 · 오브젝트 풀링 · 적 텔레그래프
    userQuality: 'high', qualityEff: 'high', lowEnd: false, autoLevel: 0, autoAdjusted: false, autoReason: '',
    fillLight: null, heroRimLight: null, groundBounce: null, envMap: null,
    geo: {}, enemyRigPool: {}, projPool: {}, teleMeshes: new Map(), teleMat: null, coopMesh: null,
    perf: { frames: 0, acc: 0, badStreak: 0, goodStreak: 0, lastCheck: 0, fps: 60 },
    stats: { frames: 0, fxPeak: 0, lastMode: 'normal', hulkRendered: false, hulkHeightRatio: 0, heroMeshes: 0, motions: {}, pools: { enemyReused: 0, projReused: 0 }, bossMeshes: {}, bossFeatures: {}, bossIntro: false }
  };;

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function wx(x) { return x / UNIT; }
  function wz(depth) { return (depth - 0.52) * DEPTH_Z; }
  function wy(z) { return (z || 0) / UNIT; }

  /* ---------------- 텍스처 ---------------- */
  function canvasTex(key, w, h, draw, opts) {
    if (S.texCache[key]) return S.texCache[key];
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const ctx = c.getContext('2d');
    draw(ctx, w, h);
    const t = new T.CanvasTexture(c);
    if (opts && opts.repeat) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(opts.repeat[0], opts.repeat[1]); }
    if (opts && opts.srgb !== false) t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 4;
    S.texCache[key] = t;
    return t;
  }
  function groundTex() {
    return canvasTex('ground', 256, 256, function (c, w, h) {
      c.fillStyle = '#141c2f'; c.fillRect(0, 0, w, h);
      // 아스팔트 노이즈
      for (let i = 0; i < 900; i++) {
        c.fillStyle = 'rgba(255,255,255,' + (Math.random() * 0.035) + ')';
        c.fillRect(Math.random() * w, Math.random() * h, 2, 2);
      }
      c.strokeStyle = 'rgba(110,190,255,0.30)'; c.lineWidth = 2;
      c.strokeRect(0, 0, w, h);
      c.strokeStyle = 'rgba(110,190,255,0.12)'; c.lineWidth = 1;
      c.beginPath(); c.moveTo(w / 2, 0); c.lineTo(w / 2, h); c.moveTo(0, h / 2); c.lineTo(w, h / 2); c.stroke();
    }, { repeat: [90, 4] });
  }
  function windowTex(variant) {
    return canvasTex('win' + variant, 64, 128, function (c, w, h) {
      c.fillStyle = variant === 1 ? '#0b1226' : variant === 2 ? '#131a30' : '#0a0f1d'; c.fillRect(0, 0, w, h);
      for (let y = 6; y < h - 6; y += 10) {
        for (let x = 5; x < w - 5; x += 8) {
          const on = Math.random() < (variant === 1 ? 0.42 : 0.3);
          c.fillStyle = on ? (Math.random() < 0.3 ? 'rgba(255,120,90,0.95)' : 'rgba(255,205,130,0.95)') : 'rgba(40,60,100,0.35)';
          c.fillRect(x, y, 5, 6);
        }
      }
    }, { repeat: [1, 1] });
  }
  function runeTex() {
    return canvasTex('rune', 256, 256, function (c, w, h) {
      c.clearRect(0, 0, w, h);
      c.translate(w / 2, h / 2);
      c.strokeStyle = 'rgba(255,255,255,0.95)'; c.lineWidth = 4;
      c.beginPath(); c.arc(0, 0, 116, 0, Math.PI * 2); c.stroke();
      c.lineWidth = 2; c.beginPath(); c.arc(0, 0, 92, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.arc(0, 0, 62, 0, Math.PI * 2); c.stroke();
      for (let i = 0; i < 6; i++) {
        const a = i / 6 * Math.PI * 2;
        c.beginPath(); c.moveTo(Math.cos(a) * 62, Math.sin(a) * 62); c.lineTo(Math.cos(a) * 116, Math.sin(a) * 116); c.stroke();
        c.beginPath(); c.arc(Math.cos(a) * 104, Math.sin(a) * 104, 8, 0, Math.PI * 2); c.stroke();
      }
      c.beginPath(); c.moveTo(0, -62); c.lineTo(54, 31); c.lineTo(-54, 31); c.closePath(); c.stroke();
      c.beginPath(); c.moveTo(0, 62); c.lineTo(-54, -31); c.lineTo(54, -31); c.closePath(); c.stroke();
    }, { srgb: false });
  }
  function crackTex() {
    return canvasTex('cracks', 256, 256, function (c, w, h) {
      c.clearRect(0, 0, w, h); c.translate(w / 2, h / 2);
      c.strokeStyle = 'rgba(255,255,255,0.95)'; c.lineCap = 'round';
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2 + Math.random() * 0.3;
        let x = 0, y = 0, len = 0; c.lineWidth = 3 + Math.random() * 3;
        c.beginPath(); c.moveTo(0, 0);
        while (len < 110 + Math.random() * 16) {
          const step = 12 + Math.random() * 14; x += Math.cos(a + (Math.random() - 0.5) * 0.7) * step; y += Math.sin(a + (Math.random() - 0.5) * 0.7) * step; len += step;
          c.lineTo(x, y);
        }
        c.stroke();
      }
      c.fillStyle = 'rgba(255,255,255,0.35)'; c.beginPath(); c.arc(0, 0, 34, 0, Math.PI * 2); c.fill();
    }, { srgb: false });
  }

  /* ---------------- 기본 오브젝트 ---------------- */
  function fxMat(color, opacity, additive) {
    return new T.MeshBasicMaterial({
      color: new T.Color(color || '#ffffff'), transparent: true, opacity: opacity == null ? 1 : opacity,
      depthWrite: false, side: T.DoubleSide, blending: additive ? T.AdditiveBlending : T.NormalBlending
    });
  }
  // v4.0: 공통 지오메트리 재사용 — 이펙트/장판/링이 프레임마다 새 지오메트리를 만들지 않는다.
  function fxGeo(name) {
    if (S.geo[name]) return S.geo[name];
    let g;
    if (name === 'ring') g = new T.RingGeometry(0.82, 1, 48);
    else if (name === 'disc') g = new T.CircleGeometry(0.5, 32);
    else if (name === 'sph') g = new T.SphereGeometry(0.5, 14, 10);
    else if (name === 'plane') g = new T.PlaneGeometry(1, 1);
    else if (name === 'box') g = new T.BoxGeometry(1, 1, 1);
    else if (name === 'octa') g = new T.OctahedronGeometry(0.5, 0);
    else if (name === 'cyl') g = new T.CylinderGeometry(0.5, 0.5, 1, 16, 1, true);
    else if (name === 'tor') g = new T.TorusGeometry(0.5, 0.1, 8, 28);
    else g = new T.BoxGeometry(1, 1, 1);
    S.geo[name] = g; return g;
  }
  function flatRing(color, opacity, additive) {
    const m = new T.Mesh(fxGeo('ring'), fxMat(color, opacity, additive !== false));
    m.rotation.x = -Math.PI / 2; return m;
  }
  function flatDisc(color, opacity, additive, tex) {
    const mat = fxMat(color, opacity, additive);
    if (tex) { mat.map = tex; mat.alphaMap = tex; mat.color = new T.Color(color || '#ffffff'); }
    const m = new T.Mesh(fxGeo('disc'), mat);
    m.rotation.x = -Math.PI / 2; return m;
  }
  function glowSphere(color, opacity) {
    const m = new T.Mesh(fxGeo('sph'), fxMat(color, opacity, true));
    return m;
  }
  function disposeObj(o) {
    if (!o) return;
    o.traverse && o.traverse(function (n) { if (n.material && n.material.__fx) { try { n.material.dispose(); } catch (e) {} } });
  }
  function fxM(color, op, additive) { const m = fxMat(color, op, additive); m.__fx = true; return m; }

  /* ---------------- v4.0 품질·환경맵·오브젝트 풀 helpers ---------------- */
  function makeEnvCube() {
    try {
      const faces = [];
      for (let i = 0; i < 6; i++) {
        const cv = document.createElement('canvas'); cv.width = 64; cv.height = 64;
        const c = cv.getContext('2d');
        const g = c.createLinearGradient(0, 0, 0, 64);
        if (i === 2 || i === 3) { g.addColorStop(0, '#182a4e'); g.addColorStop(0.5, '#3a4a72'); g.addColorStop(1, '#070b16'); }
        else { g.addColorStop(0, '#101a30'); g.addColorStop(0.55, '#273a60'); g.addColorStop(0.62, '#5d6a8e'); g.addColorStop(1, '#060912'); }
        c.fillStyle = g; c.fillRect(0, 0, 64, 64);
        // 반사광 하이라이트 밴드
        const rg = c.createRadialGradient(32, 26, 2, 32, 26, 30);
        rg.addColorStop(0, i % 2 ? 'rgba(140,225,255,0.55)' : 'rgba(255,205,140,0.5)');
        rg.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = rg; c.fillRect(0, 0, 64, 64);
        faces.push(cv);
      }
      const tex = new T.CubeTexture(faces);
      tex.needsUpdate = true;
      if ('colorSpace' in tex && T.SRGBColorSpace) tex.colorSpace = T.SRGBColorSpace;
      return tex;
    } catch (e) { return null; }
  }
  function resolveQuality() {
    let q = S.userQuality || 'high';
    // 소프트웨어 WebGL/저사양 기기: 사용자가 '높음'을 골라도 자동으로 '낮음'(그림자 OFF·DPR 1·파티클 축소)으로 시작
    if (q === 'high' && S.lowEnd) q = 'low';
    if (S.autoLevel >= 1 && q === 'high') q = 'medium';
    if (S.autoLevel >= 2) q = 'low';
    return q;
  }
  function detectQuality() {
    let gpu = 'unknown';
    try {
      const gl = S.renderer.getContext();
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      gpu = (ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) || gl.getParameter(gl.RENDERER) || 'unknown';
    } catch (e) {}
    S.gpu = String(gpu || 'unknown');
    const hw = (typeof navigator !== 'undefined' && navigator.hardwareConcurrency) || 8;
    const mem = (typeof navigator !== 'undefined' && navigator.deviceMemory) || 8;
    const software = /swiftshader|software|llvmpipe|basic render/i.test(S.gpu);
    S.lowEnd = software || hw <= 4 || mem <= 4;
    let uq = 'high';
    try { uq = (global.GameSave && global.GameSave.state && global.GameSave.state.settings && global.GameSave.state.settings.quality) || 'high'; } catch (e) {}
    S.userQuality = uq;
    S.autoLevel = 0;
    S.autoAdjusted = S.lowEnd && uq !== 'low';
    S.autoReason = software ? 'software-webgl' : (hw <= 4 || mem <= 4 ? 'low-end-device' : '');
    S.quality = resolveQuality(); S.qualityEff = S.quality;
  }
  function applyQuality() {
    S.quality = resolveQuality(); S.qualityEff = S.quality;
    S.shadowsOn = S.quality !== 'low';
    try { if (S.renderer) S.renderer.shadowMap.enabled = S.shadowsOn; } catch (e) {}
    if (S.keyLight) {
      const ms = S.quality === 'high' ? 2048 : 1024;
      try {
        if (S.keyLight.shadow.mapSize.x !== ms) {
          S.keyLight.shadow.mapSize.set(ms, ms);
          if (S.keyLight.shadow.map) { S.keyLight.shadow.map.dispose(); S.keyLight.shadow.map = null; }
        }
      } catch (e) {}
    }
    S.pMax = S.quality === 'high' ? 500 : S.quality === 'medium' ? 320 : 160;
    // 저품질: 보조 조명·환경 반사맵을 끄고 핵심 4점 조명만 유지해 모바일/저사양 GPU 부담을 줄인다.
    const extra = S.quality !== 'low';
    if (S.fillLight) S.fillLight.visible = extra;
    if (S.heroRimLight) S.heroRimLight.visible = extra;
    if (S.groundBounce) S.groundBounce.visible = extra;
    try { if (S.scene) { S.scene.environment = extra ? S.envMap : null; } } catch (e) {}
    if (S.supported && S.W > 1) resize(S.W, S.H, S.dpr);
    return S.quality;
  }
  function setUserQuality(q) {
    if (q !== 'high' && q !== 'medium' && q !== 'low') return S.quality;
    S.userQuality = q;
    S.autoAdjusted = S.lowEnd && q !== 'low';
    return applyQuality();
  }
  function autoDisable(v) { S.autoDisabled = v !== false; return S.autoDisabled; }
  function forceQuality(q) {
    if (q !== 'high' && q !== 'medium' && q !== 'low') return S.quality;
    S.lowEnd = false; S.autoDisabled = true; S.autoLevel = 0; S.userQuality = q; S.quality = q; S.qualityEff = q;
    applyQuality(); return S.quality;
  }

  /* ---------------- 초기화 ---------------- */
  function init() {
    if (S.inited) return S.supported;
    S.inited = true;
    if (!T || !H3) return false;
    S.canvas = document.getElementById('battle3d-canvas');
    if (!S.canvas) return false;
    // [v3.2] WebGL 미지원 기기 — THREE.WebGLRenderer 생성 전에 감지 (콘솔 에러 없이 2D 전투로 폴백)
    try {
      const probe = document.createElement('canvas');
      const g = probe.getContext('webgl2') || probe.getContext('webgl') || probe.getContext('experimental-webgl');
      if (!g) return false;
    } catch (e) { return false; }
    try {
      S.renderer = new T.WebGLRenderer({ canvas: S.canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
    } catch (e) { try { S.renderer = null; } catch (e2) {} }
    if (!S.renderer) return false;
    try {
      S.renderer.shadowMap.enabled = true;
      S.renderer.shadowMap.type = T.PCFSoftShadowMap;
      if ('outputColorSpace' in S.renderer) S.renderer.outputColorSpace = T.SRGBColorSpace;
      S.renderer.toneMapping = T.ACESFilmicToneMapping;
      S.renderer.toneMappingExposure = 1.16;

      S.scene = new T.Scene();
      S.scene.background = new T.Color('#070b18');
      // v4.0: 금속·갑옷 반사광을 위한 경량 환경 큐브맵
      S.envMap = makeEnvCube();
      if (S.envMap) { S.scene.environment = S.envMap; if ('environmentIntensity' in S.scene) S.scene.environmentIntensity = 0.55; }
      S.scene.fog = new T.Fog(0x0a1226, 30, 80);
      S.camera = new T.PerspectiveCamera(48, 1, 0.1, 220);
      S.camera.position.set(0, 4.2, 8);

      // 조명
      const hemi = new T.HemisphereLight(0x9fc0ff, 0x32202c, 0.82); S.scene.add(hemi); S.hemi = hemi;
      const key = new T.DirectionalLight(0xfff1dc, 2.65); key.position.set(-4, 15, 8); key.castShadow = true;
      key.shadow.mapSize.set(2048, 2048);
      key.shadow.camera.left = -14; key.shadow.camera.right = 14; key.shadow.camera.top = 11; key.shadow.camera.bottom = -11;
      key.shadow.camera.near = 1; key.shadow.camera.far = 60; key.shadow.bias = -0.0007; key.shadow.normalBias = 0.02;
      if ('radius' in key.shadow) key.shadow.radius = 3.2;
      S.scene.add(key); S.scene.add(key.target); S.keyLight = key;
      const rim = new T.DirectionalLight(0xff6a4a, 1.15); rim.position.set(6, 6, -10); S.scene.add(rim); S.rimLight = rim;
      // v4.0: 림라이트/필라이트/지면 반사광 3점 보강 — 캐릭터 입체감·금속 하이라이트 강화
      const fill = new T.DirectionalLight(0x73d8ff, 0.85); fill.position.set(5, 5, 11); S.scene.add(fill); S.fillLight = fill;
      const heroLight = new T.PointLight(0x7fe3ff, 7.5, 8.5, 2); heroLight.position.set(0, 2, 1); S.scene.add(heroLight); S.heroLight = heroLight;
      const heroRim = new T.PointLight(0xffd28a, 3.8, 7.5, 2); heroRim.position.set(0, 2.4, -1.2); S.scene.add(heroRim); S.heroRimLight = heroRim;
      const bounce = new T.PointLight(0x5f86ff, 2.2, 9, 2); bounce.position.set(0, 0.25, 0.6); S.scene.add(bounce); S.groundBounce = bounce;

      // 바닥
      const gmat = new T.MeshStandardMaterial({ map: groundTex(), color: 0xffffff, metalness: 0.35, roughness: 0.55 });
      const ground = new T.Mesh(new T.PlaneGeometry(220, 18), gmat);
      ground.rotation.x = -Math.PI / 2; ground.position.set(24, 0, 0); ground.receiveShadow = true; S.scene.add(ground); S.ground = ground;
      // 도로 변 발광 라인
      [-1, 1].forEach(function (side) {
        const strip = new T.Mesh(new T.BoxGeometry(220, 0.05, 0.08), H3.mat('#5fe6ff', { em: '#5fe6ff', ei: 1.2, metal: 0.4, rough: 0.3 }));
        strip.position.set(24, 0.03, side * (DEPTH_Z / 2 + 0.3)); S.scene.add(strip);
      });
      // 스카이라인
      const sky = new T.Group(); S.scene.add(sky); S.skyline = sky;
      const mats = [
        new T.MeshStandardMaterial({ map: windowTex(0), emissiveMap: windowTex(0), emissive: new T.Color(0xffc080), emissiveIntensity: 0.85, roughness: 0.8, metalness: 0.2 }),
        new T.MeshStandardMaterial({ map: windowTex(1), emissiveMap: windowTex(1), emissive: new T.Color(0xffb070), emissiveIntensity: 0.9, roughness: 0.8, metalness: 0.2 }),
        new T.MeshStandardMaterial({ map: windowTex(2), emissiveMap: windowTex(2), emissive: new T.Color(0x88c8ff), emissiveIntensity: 0.8, roughness: 0.8, metalness: 0.2 })
      ];
      S.skyMats = mats;
      for (let i = 0; i < 60; i++) {
        const hgt = 2.2 + Math.random() * 4.6 + (i % 6 === 0 ? 2.4 : 0);
        const bw = 1.2 + Math.random() * 1.6;
        const b = new T.Mesh(new T.BoxGeometry(bw, hgt, 1.4), mats[i % 3]);
        b.position.set(-8 + i * 1.3 + Math.random() * 0.5, hgt / 2 - 0.1, -13 - Math.random() * 9);
        b.castShadow = false; b.receiveShadow = false;
        sky.add(b);
      }
      // 달
      const moon = new T.Mesh(new T.SphereGeometry(2.6, 20, 14), new T.MeshBasicMaterial({ color: 0xff8a6a, fog: false }));
      moon.position.set(22, 10.5, -34); S.scene.add(moon); S.moon = moon;
      // 별
      const starGeo = new T.BufferGeometry(); const sp = new Float32Array(220 * 3);
      for (let i = 0; i < 220; i++) { sp[i * 3] = rand(-30, 80); sp[i * 3 + 1] = rand(6, 34); sp[i * 3 + 2] = rand(-58, -30); }
      starGeo.setAttribute('position', new T.BufferAttribute(sp, 3));
      S.scene.add(new T.Points(starGeo, new T.PointsMaterial({ color: 0xdbe9ff, size: 0.16, sizeAttenuation: true, fog: false, transparent: true, opacity: 0.8 })));

      // 파티클
      S.pGeo = new T.BufferGeometry();
      S.pPos = new Float32Array(S.pMax * 3); S.pCol = new Float32Array(S.pMax * 3);
      S.pGeo.setAttribute('position', new T.BufferAttribute(S.pPos, 3));
      S.pGeo.setAttribute('color', new T.BufferAttribute(S.pCol, 3));
      S.particles = new T.Points(S.pGeo, new T.PointsMaterial({ size: 0.11, sizeAttenuation: true, vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false, blending: T.AdditiveBlending }));
      S.particles.frustumCulled = false; S.scene.add(S.particles);

      // 데미지 숫자 DOM 풀
      S.dmgLayer = document.getElementById('dmg-layer');
      if (S.dmgLayer) {
        S.dmgLayer.innerHTML = '';
        for (let i = 0; i < 48; i++) {
          const d = document.createElement('div'); d.className = 'dmg-num'; d.style.display = 'none';
          S.dmgLayer.appendChild(d); S.dmgPool.push(d);
        }
      }
      S.supported = true;
      detectQuality();
      applyQuality();
      return true;
    } catch (e) {
      S.supported = false; return false;
    }
  }

  function resize(W, H, dpr) {
    if (!S.supported) return;
    S.W = W; S.H = H; S.dpr = dpr || 1;
    const q = S.quality || 'high';
    const cap = q === 'high' ? 2 : q === 'medium' ? 1.5 : 1;
    S.renderer.setPixelRatio(Math.min(S.dpr || 1, cap));
    S.renderer.setSize(W, H, false);
    if (S.camera) { S.camera.aspect = W / Math.max(1, H); S.camera.updateProjectionMatrix(); }
  }

  function reset() {
    if (!S.supported) return;
    // 동적 오브젝트 제거
    if (S.heroRig) { S.scene.remove(S.heroRig.root); S.heroRig = null; S.heroId = null; }
    S.enemyRigs.forEach(function (r) { S.scene.remove(r.root); if (!r.isBoss && r.kind === 'enemy') { const pk = r.poolKey || (r.poolKey = 'enemy:' + r.enemyType + ':' + (r.elite ? 1 : 0) + ':' + (r.strongElite ? 1 : 0)); (S.enemyRigPool[pk] || (S.enemyRigPool[pk] = [])).push(r); } else disposeObj(r.root); });
    S.enemyRigs.clear();
    S.teleMeshes.forEach(function (g) { S.scene.remove(g.obj); }); S.teleMeshes.clear();
    if (S.coopMesh) { S.scene.remove(S.coopMesh); S.coopMesh = null; }
    S.botRigs.forEach(function (r) { S.scene.remove(r.root); }); S.botRigs.clear();
    S.projMeshes.forEach(function (m) { S.scene.remove(m); if (m.userData && m.userData.__pool) { (S.projPool[m.userData.__pool] || (S.projPool[m.userData.__pool] = [])).push(m); } else disposeObj(m); }); S.projMeshes.clear();
    S.areaMeshes.forEach(function (a) { S.scene.remove(a.mesh); disposeObj(a.mesh); if (a.extra) { S.scene.remove(a.extra); disposeObj(a.extra); } }); S.areaMeshes.clear();
    S.fxObjs.forEach(function (f) { S.scene.remove(f.obj); disposeObj(f.obj); }); S.fxObjs.clear();
    S.dmgPool.forEach(function (d) { d.style.display = 'none'; });
    S.cam.init = false; S.cam.mode = 'normal'; S.cam.dyn = 0;
    S.hulkStepT = 0; S.extraShake = 0; S.charges = [];
    S.stats.frames = 0; S.stats.fxPeak = 0;
  }

  /* ---------------- 영웅 리그 ---------------- */
  function ensureHero(h) {
    if (!S.heroRig || S.heroId !== h.id) {
      if (S.heroRig) S.scene.remove(S.heroRig.root);
      S.heroRig = H3.createRig('hero', h.id);
      S.heroId = h.id;
      S.scene.add(S.heroRig.root);
      S.stats.heroMeshes = 0;
      S.heroRig.root.traverse(function (o) { if (o.isMesh) { o.castShadow = true; S.stats.heroMeshes++; } });
      if (S.heroRig.isHulk) {
        const box = new T.Box3().setFromObject(S.heroRig.root);
        S.stats.hulkRendered = true;
        S.stats.hulkHeight = box.max.y - box.min.y;
      }
    }
    return S.heroRig;
  }

  /* ---------------- 투사체 메시 ---------------- */
  // 미사일 전용 지오메트리(공유 캐시): 로컬 +x가 기수 방향
  let _missileGeo = null;
  function missileGeo() {
    if (_missileGeo) return _missileGeo;
    const fin = new T.BoxGeometry(0.30, 0.2, 0.024); fin.translate(-0.2, 0.21, 0);       // 꼬리 날개(방사형)
    const canard = new T.BoxGeometry(0.16, 0.1, 0.02); canard.translate(0.32, 0.16, 0);     // 전방 카나드
    _missileGeo = {
      nose: new T.ConeGeometry(0.125, 0.42, 16),
      body: new T.CylinderGeometry(0.125, 0.125, 0.62, 16),
      mid: new T.CylinderGeometry(0.132, 0.132, 0.06, 16),
      band: new T.TorusGeometry(0.131, 0.017, 8, 20),
      nozzle: new T.CylinderGeometry(0.075, 0.115, 0.14, 14),
      engRing: new T.TorusGeometry(0.085, 0.022, 6, 18),
      engCore: new T.SphereGeometry(0.085, 12, 10),
      fin: fin, canard: canard,
      fIn: new T.ConeGeometry(0.075, 0.42, 12, 1, true),
      fMid: new T.ConeGeometry(0.12, 0.75, 14, 1, true),
      fOut: new T.ConeGeometry(0.17, 1.15, 14, 1, true),
      puff: new T.SphereGeometry(1, 10, 8)
    };
    return _missileGeo;
  }

  // 미사일 메시 프레임 갱신: 비행 방향으로 기수 회전·롤 + 추진 화염 깜빡임/잔상
  function updateMissileMesh(p, m, dt, x, y, z) {
    const ud = m.userData;
    let dx = 0, dy = 0, dz = 0;
    if (ud.px != null) { dx = x - ud.px; dy = y - ud.py; dz = z - ud.pz; }
    ud.px = x; ud.py = y; ud.pz = z;
    const hlen = Math.hypot(dx, dz);
    if (hlen > 0.0008) {
      ud.yaw = Math.atan2(-dz, dx); ud.pitch = clamp(Math.atan2(dy, hlen), -0.9, 0.9);
    } else if (ud.yaw == null) {
      ud.yaw = (p.vx || 0) >= 0 ? 0 : Math.PI; ud.pitch = 0;
    }
    m.rotation.set(0, ud.yaw, ud.pitch || 0);
    if (ud.spin) ud.spin.rotation.x += dt * 13;
    const t = S.time;
    if (ud.flames) {
      const f1 = Math.sin(t * 47 + (p.x || 0) * 0.11), f2 = Math.sin(t * 83 + (p.y || 0) * 0.07);
      ud.flames.forEach(function (fl, i) {
        const k = 0.86 + 0.22 * f1 + 0.08 * f2 * (i === 0 ? 1 : 0.5);
        fl.scale.set(k, 0.9 + 0.25 * (f1 * 0.5 + 0.5) + i * 0.05, k);   // 로컬 y = 꼬리 방향 길이
        fl.material.opacity = fl.userData.baseOp * (0.8 + 0.2 * f2);
      });
    }
    if (ud.puffs) {
      ud.puffs.forEach(function (pf, i) {
        const k = 0.8 + 0.3 * Math.sin(t * 36 + i * 1.9);
        pf.scale.setScalar(pf.userData.baseS * k);
        pf.material.opacity = pf.userData.baseOp * (0.75 + 0.25 * Math.sin(t * 40 + i * 2.3));
      });
    }
    if (ud.engine && ud.engine.material) ud.engine.material.opacity = 0.85 + 0.15 * Math.sin(t * 60);
  }

  function makeProjMesh(p) {
    const g = new T.Group();
    const c = p.color || '#ffd166';
    const fm = fxMat(c, 1, true); fm.__fx = true;
    if (p.kind === 'arrow') {
      const sh = new T.Mesh(new T.CylinderGeometry(0.018, 0.018, 0.72, 6), fm); sh.rotation.z = Math.PI / 2; g.add(sh);
      const tip = new T.Mesh(new T.ConeGeometry(0.06, 0.18, 8), fxMat('#ffffff', 1, true)); tip.material.__fx = true; tip.rotation.z = -Math.PI / 2; tip.position.x = 0.42; g.add(tip);
    } else if (p.kind === 'missile') {
      // 정밀 유도 미사일: 뾰족한 원뿔 탄두 + 메탈 바디·조인트 밴드 + 꼬리 날개 4매·전방 카나드 + 발광 추진기·화염 꼬리 잔상
      const bodyMat = H3.mat('#c6d1e2', { metal: 0.92, rough: 0.26 });
      const tipMat = H3.mat('#eef4ff', { metal: 0.95, rough: 0.14 });
      const darkMat = H3.mat('#232a3a', { metal: 0.85, rough: 0.4 });
      const MG = missileGeo();
      const spin = new T.Group(); spin.rotation.x = rand(0, Math.PI * 2); g.add(spin);   // 비행 롤 그룹
      const nose = new T.Mesh(MG.nose, tipMat); nose.rotation.z = -Math.PI / 2; nose.position.x = 0.52; spin.add(nose);
      const body = new T.Mesh(MG.body, bodyMat); body.rotation.z = Math.PI / 2; spin.add(body);
      const band = new T.Mesh(MG.band, fxMat(c, 0.95, true)); band.material.__fx = true; band.rotation.y = Math.PI / 2; band.position.x = 0.31; spin.add(band);
      const mid = new T.Mesh(MG.mid, darkMat); mid.rotation.z = Math.PI / 2; mid.position.x = 0.08; spin.add(mid);
      const nozzle = new T.Mesh(MG.nozzle, darkMat); nozzle.rotation.z = Math.PI / 2; nozzle.position.x = -0.38; spin.add(nozzle);
      for (let i = 0; i < 4; i++) {
        const fin = new T.Mesh(MG.fin, bodyMat); fin.rotation.x = i * Math.PI / 2; spin.add(fin);
        const can = new T.Mesh(MG.canard, tipMat); can.rotation.x = i * Math.PI / 2 + Math.PI / 4; spin.add(can);
      }
      // 후면 발광 추진기(노즐 글로우 링 + 엔진 코어)
      const engRing = new T.Mesh(MG.engRing, fxMat('#fff1c8', 0.95, true)); engRing.material.__fx = true; engRing.rotation.y = Math.PI / 2; engRing.position.x = -0.45; g.add(engRing);
      const engine = new T.Mesh(MG.engCore, fxMat('#fff3c4', 0.95, true)); engine.material.__fx = true; engine.position.x = -0.44; g.add(engine);
      // 화염 꼬리: 외곽 시스 → 컬러 플레임 → 백열 코어
      const flames = [];
      [[MG.fOut, c, 0.24, -0.44 - 0.575], [MG.fMid, c, 0.62, -0.44 - 0.375], [MG.fIn, '#fff7dd', 0.95, -0.44 - 0.21]].forEach(function (f) {
        const m2 = new T.Mesh(f[0], fxMat(f[1], f[2], true)); m2.material.__fx = true; m2.rotation.z = Math.PI / 2; m2.position.x = f[3];
        m2.userData.baseOp = f[2]; g.add(m2); flames.push(m2);
      });
      // 꼬리 잔상(뒤로 갈수록 작고 흐려지는 후광 3단)
      const puffs = [];
      [[-1.02, 0.11, 0.34], [-1.34, 0.085, 0.22], [-1.62, 0.06, 0.13]].forEach(function (q) {
        const pf = new T.Mesh(MG.puff, fxMat(c, q[2], true)); pf.material.__fx = true; pf.position.x = q[0]; pf.scale.setScalar(q[1]);
        pf.userData.baseS = q[1]; pf.userData.baseOp = q[2]; g.add(pf); puffs.push(pf);
      });
      g.userData.spin = spin; g.userData.flames = flames; g.userData.puffs = puffs; g.userData.engine = engine;
    } else if (p.kind === 'shield') {
      const d = new T.Mesh(new T.CylinderGeometry(0.34, 0.34, 0.08, 20), fxMat(c, 0.95, true)); d.material.__fx = true; d.rotation.x = Math.PI / 2; g.add(d);
      const r = new T.Mesh(new T.TorusGeometry(0.34, 0.04, 6, 20), fxMat('#ffffff', 0.9, true)); r.material.__fx = true; g.add(r);
    } else if (p.kind === 'hammer') {
      const hd = new T.Mesh(new T.BoxGeometry(0.36, 0.24, 0.24), fxMat('#cfd9e8', 1, false)); hd.material.__fx = true; g.add(hd);
      const hd2 = new T.Mesh(new T.BoxGeometry(0.38, 0.07, 0.26), fxMat(c, 1, true)); hd2.material.__fx = true; g.add(hd2);
      const hl = new T.Mesh(new T.CylinderGeometry(0.03, 0.03, 0.5, 6), fxMat('#6b4423', 1, false)); hl.material.__fx = true; hl.position.x = -0.3; hl.rotation.z = Math.PI / 2; g.add(hl);
    } else if (p.kind === 'arc') {
      const s = new T.Mesh(new T.SphereGeometry(0.13, 10, 8), fm); g.add(s);
      const t = new T.Mesh(new T.ConeGeometry(0.09, 0.42, 8), fxMat(c, 0.55, true)); t.material.__fx = true; t.rotation.z = Math.PI / 2; t.position.x = -0.25; g.add(t);
    } else if (p.kind === 'vision' || p.kind === 'doomorb') {
      const s = new T.Mesh(new T.SphereGeometry(p.kind === 'vision' ? 0.13 : 0.16, 10, 8), fm); g.add(s);
      const t = new T.Mesh(new T.CylinderGeometry(0.05, 0.02, 0.6, 8), fxMat(c, 0.5, true)); t.material.__fx = true; t.rotation.z = Math.PI / 2; t.position.x = -0.32; g.add(t);
    } else if (p.kind === 'mystic') {
      // 닥터 스트레인지: 오렌지 비전 에너지탄 + 회전 마법진 링 (3D)
      const big = (p.radius || 22) > 26;
      const s = new T.Mesh(new T.SphereGeometry(big ? 0.24 : 0.16, 12, 10), fm); g.add(s);
      const core = new T.Mesh(new T.SphereGeometry(big ? 0.12 : 0.08, 8, 6), fxMat('#fff3c4', 1, true)); core.material.__fx = true; g.add(core);
      const ring = new T.Mesh(new T.TorusGeometry(big ? 0.36 : 0.26, 0.035, 6, 20), fxMat('#ffd166', 0.95, true)); ring.material.__fx = true; ring.rotation.y = Math.PI / 2; g.add(ring);
      const trail = new T.Mesh(new T.ConeGeometry(big ? 0.16 : 0.1, 0.7, 8), fxMat(c, 0.55, true)); trail.material.__fx = true; trail.rotation.z = Math.PI / 2; trail.position.x = -0.42; g.add(trail);
    } else {
      const s = new T.Mesh(new T.SphereGeometry(Math.max(0.1, (p.radius || 18) / 160), 10, 8), fm); g.add(s);
    }
    return g;
  }

  /* ---------------- 이펙트 빌더 ---------------- */
  function makeFx(fx, B) {
    const c = fx.color || '#ffd166';
    const X = wx(fx.x || 0), Z = wz(fx.depth != null ? fx.depth : 0.55), Y = wy(fx.z || 0);
    const kind = fx.kind;
    const Rraw = (fx.r || 80) / UNIT;
    const rCap = (kind === 'ring' || kind === 'warning') ? 2.8 : (kind === 'magicCircle' || kind === 'cracks' || kind === 'crater') ? 2.2 : (kind === 'orbit') ? 2.0 : 1.5;
    const R = Math.min(rCap, Rraw);
    const g = new T.Group(); g.position.set(X, 0, Z);
    let update = null;
    if (kind === 'ring') {
      const ring = flatRing(c, 0.8, true); ring.material.__fx = true; ring.position.y = 0.04; g.add(ring);
      const ring2 = flatRing('#ffffff', 0.4, true); ring2.material.__fx = true; ring2.position.y = 0.06; g.add(ring2);
      update = function (p) { const s = R * (0.25 + 0.85 * p); ring.scale.set(s, s, s); ring.material.opacity = (1 - p) * 0.62; ring2.scale.set(s * 0.82, s * 0.82, s * 0.82); ring2.material.opacity = (1 - p) * 0.28; };
    } else if (kind === 'impact') {
      const d = flatDisc(c, 0.3, true); d.material.__fx = true; d.position.y = 0.05; g.add(d);
      const s0 = glowSphere('#ffffff', 0.28); s0.material.__fx = true; s0.position.y = Math.max(0.2, Y); g.add(s0);
      update = function (p) { const s = R * (1.0 + p * 0.4); d.scale.set(s * 2, s * 2, 1); d.material.opacity = (1 - p) * 0.28; const ss = R * (0.55 - p * 0.38); s0.scale.setScalar(Math.max(0.05, ss)); s0.material.opacity = (1 - p) * 0.26; };
    } else if (kind === 'explosion') {
      const sp = glowSphere(c, 0.32); sp.material.__fx = true; g.add(sp);
      const sp2 = glowSphere('#ffffff', 0.16); sp2.material.__fx = true; g.add(sp2);
      g.position.y = Math.max(0.15, Y);
      update = function (p) { const s = R * (0.3 + p * 0.92); sp.scale.setScalar(s); sp.material.opacity = (1 - p) * 0.24; sp2.scale.setScalar(s * 0.42); sp2.material.opacity = (1 - p) * 0.1; };
    } else if (kind === 'slash') {
      const m = new T.Mesh(new T.TorusGeometry(0.42, 0.07, 6, 20, Math.PI), fxMat(c, 0.9, true)); m.material.__fx = true;
      g.add(m); g.position.y = Math.max(0.6, Y);
      const dir = fx.dir || 1; m.rotation.y = dir > 0 ? 0 : Math.PI;
      update = function (p) { const s = (R || 0.7) * (0.8 + p * 0.8); m.scale.set(s, s, s); m.material.opacity = (1 - p) * 0.9; m.rotation.z = -0.8 + p * 1.6; };
    } else if (kind === 'beam') {
      // 레이저/빔: 고휘도 흰색 코어 + 2겹 발광 에너지 시스 + 빔을 따라 흐르는 에너지 링 + 총구·착탄 스파크
      const len = (fx.len || 600) / UNIT, w = Math.min(fx.big ? 0.56 : 0.42, Math.max(0.08, (fx.w || 60) / UNIT / 2)), dir = fx.dir || 1;
      const cy = Math.max(0.5, Y), x0 = (fx.x / UNIT) + dir * 0.06, x1 = x0 + dir * len;
      const beam = new T.Group();
      function layer(rad, color, op, normalBlend) {
        const mat = normalBlend
          ? new T.MeshBasicMaterial({ color: new T.Color(color), transparent: true, opacity: op, depthWrite: false, side: T.FrontSide, blending: T.NormalBlending })
          : fxMat(color, op, true);
        mat.__fx = true; mat.toneMapped = false;   // 발광 색을 톤매핑에 희석되지 않게 원색 유지
        const m = new T.Mesh(new T.CylinderGeometry(rad, rad, len, 18, 1, true), mat);
        m.rotation.z = Math.PI / 2; m.position.set(x0 + dir * len / 2, cy, Z); beam.add(m); return m;
      }
      const outer = layer(w * 1.06, c, 0.16);            // 외곽 발광 헤일로(가산)
      // 에너지 시스: 원 색상의 채도를 올려 또렷한 색 실린더로(흰 코어와 확실히 대비)
      let sheathCol = c; try { sheathCol = new T.Color(c); sheathCol.offsetHSL(0, 0.2, -0.05); } catch (e) { sheathCol = c; }
      const sheath = layer(w * 0.68, sheathCol, 0.5, true);
      const core = layer(w * 0.20, '#ffffff', 0.82);     // 고휘도 흰색 코어
      // 빔을 따라 흐르는 에너지 링(빔 축과 수직인 토러스)
      const rings = [];
      const ringN = fx.big ? 10 : 6;
      for (let i = 0; i < ringN; i++) {
        const big = i % 2 === 0;
        const rm = fxMat(i % 4 === 0 ? '#ffffff' : c, 0.9, true); rm.__fx = true; rm.toneMapped = false;
        const ring = new T.Mesh(new T.TorusGeometry(w * (big ? 0.96 : 0.72), Math.max(0.016, w * (big ? 0.07 : 0.052)), 6, 22), rm);
        ring.rotation.y = Math.PI / 2; ring.userData.phase = i / ringN; beam.add(ring); rings.push(ring);
      }
      // 총구 스파크
      const muzzle = new T.Mesh(new T.SphereGeometry(w * 0.9, 12, 10), fxMat(c, 0.85, true)); muzzle.material.__fx = true; muzzle.position.set(x0, cy, Z); beam.add(muzzle);
      const muzzleCore = new T.Mesh(new T.SphereGeometry(w * 0.42, 10, 8), fxMat('#ffffff', 0.95, true)); muzzleCore.material.__fx = true; muzzleCore.position.set(x0, cy, Z); beam.add(muzzleCore);
      // 착탄 스파크: 중심 섬광 + 방사형 스파이크 6개 + 퍼지는 충격 링
      const hitGlow = new T.Mesh(new T.SphereGeometry(w * 0.62, 14, 10), fxMat('#ffffff', 0.9, true)); hitGlow.material.__fx = true; hitGlow.position.set(x1, cy, Z); beam.add(hitGlow);
      const hitRing = new T.Mesh(new T.TorusGeometry(w * 0.75, Math.max(0.016, w * 0.07), 6, 24), fxMat(c, 0.8, true)); hitRing.material.__fx = true; hitRing.rotation.y = Math.PI / 2; hitRing.position.set(x1, cy, Z); beam.add(hitRing);
      const spikes = [];
      const spikeGeo = new T.ConeGeometry(Math.max(0.03, w * 0.14), w * 1.5, 6); spikeGeo.translate(0, w * 0.75, 0);
      for (let i = 0; i < 6; i++) {
        const sp = new T.Mesh(spikeGeo, fxMat(i % 2 ? c : '#ffffff', 0.85, true)); sp.material.__fx = true;
        sp.rotation.x = i / 6 * Math.PI * 2 + 0.26; sp.position.set(x1, cy, Z); beam.add(sp); spikes.push(sp);
      }
      S.scene.add(beam);
      return { obj: beam, update: (function (parts, rings, spikes, len, dir, x0) { return function (p) {
        const grow = Math.min(1, p / 0.16), fade = p > 0.62 ? Math.max(0, 1 - (p - 0.62) / 0.38) : 1;
        const vis = fade * grow, t = S.time;
        const flick = 1 + Math.sin(t * 46) * 0.07;
        parts.core.material.opacity = 0.85 * vis; parts.core.scale.set(flick, 1, flick);
        const sp1 = 0.88 + 0.12 * Math.sin(t * 31);
        parts.sheath.material.opacity = (0.44 + 0.1 * Math.sin(t * 27)) * vis; parts.sheath.scale.set(sp1, 1 + 0.03 * Math.sin(t * 22), sp1);
        parts.outer.material.opacity = 0.14 * vis * flick; const so = 1.05 + 0.09 * Math.sin(t * 19); parts.outer.scale.set(so, 1, so);
        // 흐르는 에너지 링: 총구 → 착탄점으로 이동하며 중간에서 가장 밝게
        for (let i = 0; i < rings.length; i++) {
          const r = rings[i], ph = (r.userData.phase + t * (fx.big ? 1.1 : 1.7)) % 1;
          r.position.set(x0 + dir * ph * len, parts.cy, parts.z);
          r.scale.setScalar(0.72 + 0.38 * Math.sin(ph * Math.PI));
          r.material.opacity = vis * Math.sin(ph * Math.PI) * 0.95;
        }
        // 총구 스파크
        parts.muzzle.scale.setScalar(0.85 + 0.3 * Math.sin(t * 52)); parts.muzzle.material.opacity = 0.8 * vis;
        parts.muzzleCore.scale.setScalar(0.85 + 0.25 * Math.sin(t * 60 + 1)); parts.muzzleCore.material.opacity = 0.95 * vis;
        // 착탄 스파크: 섬광 펄스 + 방사형 스파이크 + 퍼지는 링
        parts.hitGlow.scale.setScalar(0.75 + 0.45 * Math.abs(Math.sin(t * 40)) + 0.3 * grow); parts.hitGlow.material.opacity = 0.92 * vis;
        const rp = (t * 3.2) % 1; parts.hitRing.scale.setScalar(0.55 + rp * 1.2); parts.hitRing.material.opacity = vis * (1 - rp) * 0.85;
        for (let i = 0; i < spikes.length; i++) {
          const sp = spikes[i], k = 0.75 + 0.45 * Math.abs(Math.sin(t * 34 + i * 1.1));
          sp.scale.set(k, 0.8 + 0.5 * Math.abs(Math.sin(t * 28 + i)), k); sp.material.opacity = 0.85 * vis;
        }
      }; })({ core: core, sheath: sheath, outer: outer, muzzle: muzzle, muzzleCore: muzzleCore, hitGlow: hitGlow, hitRing: hitRing, cy: cy, z: Z }, rings, spikes, len, dir, x0), preAdded: true };
    } else if (kind === 'magicCircle') {
      const d = flatDisc(c, 0.8, false, runeTex()); d.material.__fx = true; d.position.y = 0.06; g.add(d);
      const r = flatRing(c, 0.75, false); r.material.__fx = true; r.position.y = 0.05; g.add(r);
      update = function (p) { const s = R * 2 * (0.4 + 0.6 * Math.min(1, p * 2.2)); d.scale.set(s, s, 1); d.rotation.z += 0.06; d.material.opacity = 0.72 * (p > 0.75 ? (1 - p) / 0.25 : 1); r.scale.set(s * 0.56, s * 0.56, s * 0.56); r.material.opacity = 0.65 * (1 - p); };
    } else if (kind === 'cracks' || kind === 'crater') {
      const isCrater = kind === 'crater';
      const d = flatDisc(isCrater ? '#0a0d16' : c, isCrater ? 0.85 : 0.92, !isCrater, crackTex()); d.material.__fx = true; d.position.y = 0.035; g.add(d);
      const r = flatRing(isCrater ? '#ffb347' : c, 0.85, true); r.material.__fx = true; r.position.y = 0.05; g.add(r);
      update = function (p) { const s = R * 2; d.scale.set(s, s, 1); const fade = isCrater ? Math.min(1, (1 - p) * 2.2) : (1 - p); d.material.opacity = (isCrater ? 0.82 : 0.9) * fade; r.scale.set(s * 0.56, s * 0.56, s * 0.56); r.material.opacity = (isCrater ? (1 - p) * 0.4 : (1 - p) * 0.7); };
    } else if (kind === 'bolt') {
      const hgt = 12, rad = Math.max(0.08, (fx.r || 90) / UNIT * 0.08);
      const m = new T.Mesh(new T.CylinderGeometry(rad * 0.4, rad, hgt, 8, 1, true), fxMat(c, 0.95, true)); m.material.__fx = true; m.position.set(X, hgt / 2, Z); g.add(m);
      const fl = flatDisc('#ffffff', 0.95, true); fl.material.__fx = true; fl.position.y = 0.07; g.add(fl);
      update = function (p) { m.scale.set(1 + Math.sin(p * 40) * 0.3, 1, 1); m.material.opacity = (1 - p) * 0.95; const s = R * 2 * (0.6 + p * 0.8); fl.scale.set(s, s, 1); fl.material.opacity = (1 - p) * 0.9; };
    } else if (kind === 'portal') {
      // 공간 포탈 (원형 3D): 오렌지 마법진 + 보랏빛 공간 왜곡
      const pr = Math.min(1.6, Math.max(0.35, (fx.r || 46) / UNIT * 1.4));
      const disc = new T.Mesh(new T.CircleGeometry(pr, 24), fxMat(c, 0.55, true)); disc.material.__fx = true; disc.position.y = Math.max(0.5, Y); g.add(disc);
      const ring = new T.Mesh(new T.TorusGeometry(pr, 0.07, 8, 28), fxMat(c, 0.95, true)); ring.material.__fx = true; ring.position.y = Math.max(0.5, Y); g.add(ring);
      const ring2 = new T.Mesh(new T.TorusGeometry(pr * 0.72, 0.045, 6, 24), fxMat('#b06cff', 0.9, true)); ring2.material.__fx = true; ring2.position.y = Math.max(0.5, Y); g.add(ring2);
      update = function (p) {
        const sc = 0.55 + 0.55 * Math.min(1, p * 1.6);
        disc.scale.setScalar(sc); ring.scale.setScalar(sc); ring2.scale.setScalar(sc);
        ring.rotation.y += 0.12; ring2.rotation.y -= 0.1; disc.rotation.z += 0.05;
        const op = p > 0.7 ? Math.max(0, (1 - p) / 0.3) : 1;
        disc.material.opacity = 0.55 * op; ring.material.opacity = 0.95 * op; ring2.material.opacity = 0.9 * op;
      };
    } else if (kind === 'arrowRain') {
      const arrows = [];
      for (let i = 0; i < 9; i++) {
        const a = new T.Mesh(new T.CylinderGeometry(0.022, 0.022, 0.9, 5), fxMat(c, 0.95, true)); a.material.__fx = true;
        a.position.set(rand(-R, R), 5 + rand(0, 3), rand(-R, R)); a.rotation.z = rand(-0.15, 0.15); g.add(a); arrows.push(a);
      }
      update = function (p) { const y = (1 - p) * 6.5; arrows.forEach(function (a, i) { a.position.y = 0.4 + ((p + i * 0.07) % 1) * 3.2; a.material.opacity = 0.95 * (1 - p * 0.5); }); };
    } else if (kind === 'chain') {
      const p1 = new T.Vector3(wx(fx.x1), wy(fx.z1 || 50) + 0.4, wz(fx.d1)), p2 = new T.Vector3(wx(fx.x2), wy(fx.z2 || 50) + 0.4, wz(fx.d2));
      const len = p1.distanceTo(p2) || 0.1;
      const m = new T.Mesh(new T.CylinderGeometry(0.035, 0.035, len, 6), fxMat(c, 0.95, true)); m.material.__fx = true;
      m.position.copy(p1).add(p2).multiplyScalar(0.5);
      m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), p2.clone().sub(p1).normalize());
      const grp = new T.Group(); grp.add(m); S.scene.add(grp);
      return { obj: grp, update: function (p) { m.material.opacity = (1 - p) * 0.95; }, preAdded: true };
    } else if (kind === 'guard') {
      const sp = new T.Mesh(new T.SphereGeometry(1, 18, 12), fxMat(c, 0.22, true)); sp.material.__fx = true; sp.scale.setScalar(1.35); sp.position.y = 1.1; g.add(sp);
      const wr = new T.Mesh(new T.TorusGeometry(1.25, 0.03, 6, 36), fxMat(c, 0.8, true)); wr.material.__fx = true; wr.rotation.x = Math.PI / 2; wr.position.y = 1.0; g.add(wr);
      return { obj: g, follow: fx.follow, update: function (p, dt) { wr.rotation.z += dt * 2; sp.material.opacity = 0.16 + Math.abs(Math.sin(S.time * 4)) * 0.1; } };
    } else if (kind === 'dash') {
      const dir = fx.dir || 1;
      const m = new T.Mesh(new T.BoxGeometry(2.2, 0.24, 0.55), fxMat(c, 0.55, true)); m.material.__fx = true; m.position.set(dir * 0.8, Math.max(0.4, Y), 0); g.add(m);
      update = function (p) { m.scale.set(1 - p * 0.6, 1 - p * 0.5, 1 - p * 0.5); m.material.opacity = (1 - p) * 0.6; };
    } else if (kind === 'spawn') {
      const r = flatRing(c, 0.9, true); r.material.__fx = true; r.position.y = 0.05; g.add(r);
      const b = glowSphere(c, 0.7); b.material.__fx = true; b.position.y = 0.8; g.add(b);
      update = function (p) { const s = 1.6 * (1 - p) + 0.2; r.scale.set(s, s, s); r.material.opacity = (1 - p) * 0.9; b.scale.setScalar(1.3 * p); b.material.opacity = (1 - p) * 0.7; };
    } else if (kind === 'warning') {
      const r = flatRing(c, 0.85, true); r.material.__fx = true; r.position.y = 0.05; g.add(r);
      update = function (p) { const s = 1.9; r.scale.set(s, s, s); r.material.opacity = (0.35 + 0.5 * Math.abs(Math.sin(p * Math.PI * 5))); };
    } else if (kind === 'rareDrop' || kind === 'legendaryDrop') {
      const col = kind === 'legendaryDrop' ? '#ffb020' : '#ffd166';
      const pil = new T.Mesh(new T.CylinderGeometry(0.14, 0.24, 9, 12, 1, true), fxMat(col, 0.34, true)); pil.material.__fx = true; pil.position.y = 4.5; g.add(pil);
      const r = flatRing(col, 0.95, true); r.material.__fx = true; r.position.y = 0.05; g.add(r);
      const r2 = flatRing('#ffffff', 0.8, true); r2.material.__fx = true; r2.position.y = 0.07; g.add(r2);
      const cr = new T.Mesh(new T.OctahedronGeometry(0.22, 0), fxMat(col, 1, true)); cr.material.__fx = true; cr.position.y = 1.4; g.add(cr);
      update = function (p) { const s = 1.0 + p * 1.1; r.scale.set(s, s, s); r2.scale.set(s * 0.6, s * 0.6, s * 0.6); r.material.opacity = (1 - p) * 0.78; r2.material.opacity = (1 - p) * 0.5; cr.rotation.y += 0.08; cr.position.y = 1.4 + Math.sin(p * Math.PI) * 0.8; pil.material.opacity = Math.sin(p * Math.PI) * 0.3; cr.material.opacity = 1 - p * 0.6; };
    } else if (kind === 'ultShield') {
      const ring = flatRing(c, 0.9, true); ring.material.__fx = true; ring.position.y = 0.05; g.add(ring);
      const sh = new T.Mesh(new T.CylinderGeometry(1.1, 1.1, 2.0, 22, 1, true), fxMat(c, 0.22, true)); sh.material.__fx = true; sh.position.y = 1.1; g.add(sh);
      update = function (p) { const s = 2.2 + p * 0.8; ring.scale.set(s, s, s); ring.material.opacity = (1 - p) * 0.95; sh.material.opacity = (1 - p) * 0.4; sh.scale.set(1 + p * 0.3, 1, 1 + p * 0.3); };
    } else if (kind === 'muzzle') {
      const sp = glowSphere(c, 0.95); sp.material.__fx = true; sp.position.y = Math.max(0.5, Y); g.add(sp);
      update = function (p) { sp.scale.setScalar(0.4 + p * 0.5); sp.material.opacity = (1 - p) * 0.95; };
    } else if (kind === 'charge') {
      const sp = glowSphere(c, 0.45); sp.material.__fx = true; sp.position.y = 1.1; g.add(sp);
      const r = flatRing(c, 0.85, true); r.material.__fx = true; r.position.y = 0.05; g.add(r);
      update = function (p) { sp.scale.setScalar(0.4 + p * 1.2); sp.material.opacity = 0.22 + p * 0.3; const s = 2.2 - p * 1.2; r.scale.set(s, s, s); r.material.opacity = 0.45 + p * 0.4; };
    } else if (kind === 'meteor' || kind === 'meteorFall') {
      const rock = new T.Mesh(new T.IcosahedronGeometry(0.34, 0), fxMat('#3a2418', 1, false)); rock.material.__fx = true; rock.position.y = 14; g.add(rock);
      const fire = glowSphere('#ff7a2d', 0.9); fire.material.__fx = true; fire.position.y = 14; g.add(fire);
      const trail = new T.Mesh(new T.ConeGeometry(0.3, 4.2, 10, 1, true), fxMat('#ff7a2d', 0.55, true)); trail.material.__fx = true; trail.position.y = 16.2; trail.rotation.x = Math.PI; g.add(trail);
      const warn = flatRing('#ff3b5c', 0.9, true); warn.material.__fx = true; warn.position.y = 0.06; g.add(warn);
      update = function (p) {
        const y = Math.max(0, 14 * (1 - p * p));
        rock.position.y = y; fire.position.y = y; trail.position.y = y + 2.1; fire.scale.setScalar(1 + Math.sin(p * 30) * 0.2);
        rock.rotation.x += 0.14; rock.rotation.y += 0.1; rock.material.opacity = p >= 1 ? 0 : 1; fire.material.opacity = p >= 1 ? 0 : 0.9; trail.material.opacity = p >= 1 ? 0 : 0.55;
        const s = R * 2; warn.scale.set(s, s, s); warn.material.opacity = 0.4 + 0.5 * Math.abs(Math.sin(p * 12));
      };
    } else if (kind === 'core') {
      const sp = glowSphere(c, 0.45); sp.material.__fx = true; sp.position.y = 1.6; g.add(sp);
      const rk = new T.Mesh(new T.TorusGeometry(0.6, 0.06, 8, 28), fxMat('#c9d6e6', 0.9, true)); rk.material.__fx = true; rk.position.y = 1.6; g.add(rk);
      update = function (p) { const s = 0.8 + p * 1.15; sp.scale.setScalar(s); sp.material.opacity = 0.18 + 0.14 * Math.sin(p * 14); rk.scale.setScalar(1 + p * 1.3); rk.rotation.x = p * 8; rk.rotation.y = p * 6; rk.material.opacity = 0.9; };
    } else if (kind === 'orbit') {
      const s1 = glowSphere(c, 0.6); s1.material.__fx = true; g.add(s1);
      for (let i = 0; i < 4; i++) {
        const o = glowSphere(i % 2 ? '#ffffff' : c, 0.8); o.material.__fx = true; g.add(o);
        o.userData.a = i / 4 * Math.PI * 2;
      }
      update = function (p) {
        const R2 = R * (0.6 + p * 1.4);
        g.children.forEach(function (o, i) {
          if (i === 0) { o.position.y = 1.2; o.scale.setScalar(0.45 + Math.sin(p * 20) * 0.1); o.material.opacity = 0.45 * (1 - p * 0.4); return; }
          const a = o.userData.a + p * 9; o.position.set(Math.cos(a) * R2, 1.2 + Math.sin(a * 2) * 0.4, Math.sin(a) * R2); o.scale.setScalar(0.24); o.material.opacity = 0.75 * (1 - p * 0.5);
        });
      };
    } else if (kind === 'energyCollapse') {
      // 보스 처치: 에너지가 중심으로 수축했다가 백색 섬광으로 소멸
      const core = glowSphere(c, 0.8); core.material.__fx = true; core.position.y = 1.5; g.add(core);
      const sheath = new T.Mesh(fxGeo('cyl'), fxMat(c, 0.52, true)); sheath.material.__fx = true; sheath.position.y = 1.5; g.add(sheath);
      const r1 = flatRing(c, 0.9, true); r1.material.__fx = true; r1.position.y = 0.06; g.add(r1);
      const r2 = flatRing('#ffffff', 0.8, true); r2.material.__fx = true; r2.position.y = 0.09; g.add(r2);
      update = function (p, dt) {
        const suck = Math.min(1, p / 0.62);
        const burst = p > 0.62 ? (p - 0.62) / 0.38 : 0;
        const fade = p > 0.68 ? Math.max(0, 1 - (p - 0.68) / 0.32) : 1;
        const s = 1.9 * (1 - suck * 0.85) + 0.1;
        core.scale.setScalar(s * (1.4 + burst * 9));
        core.material.opacity = (0.75 * (1 - suck * 0.2) + burst * 0.6) * fade;
        sheath.scale.set(2.7 * s, 3.1 * s, 2.7 * s);
        sheath.rotation.y += dt * (2.4 + suck * 5);
        sheath.material.opacity = (0.45 * (1 - suck * 0.85) + burst * 0.3) * fade;
        const rs = 2.4 * (1 - suck * 0.72) + burst * 3.6;
        r1.scale.set(rs, rs, rs); r1.rotation.z += dt * 2.2; r1.material.opacity = (0.75 * (1 - burst * 0.3)) * fade;
        r2.scale.set(rs * 0.65, rs * 0.65, rs * 0.65); r2.rotation.z -= dt * 3.2; r2.material.opacity = 0.68 * fade;
      };
    } else if (kind === 'bossDebris') {
      // 보스 처치: 장갑/에너지 파편이 사방으로 튀어 중력 낙하
      const count = S.quality === 'low' ? Math.min(10, fx.count || 12) : (fx.count || 18);
      const mat = fxMat(c, 0.95, true); mat.__fx = true;
      const matDark = fxMat('#1a2233', 0.95, false); matDark.__fx = true;
      const pieces = [];
      for (let i = 0; i < count; i++) {
        const mesh = new T.Mesh(i % 3 === 0 ? fxGeo('octa') : fxGeo('box'), i % 4 === 0 ? matDark : mat);
        const sc = rand(0.14, 0.42);
        mesh.scale.set(sc * rand(0.7, 1.5), sc * rand(0.6, 1.25), sc * rand(0.6, 1.2));
        mesh.position.set(rand(-0.3, 0.3), 0.9 + rand(0, 2.8), rand(-0.3, 0.3));
        mesh.rotation.set(rand(0, 3), rand(0, 3), rand(0, 3));
        mesh.userData = { vx: rand(-4.8, 4.8), vy: rand(2.6, 8.8), vz: rand(-3.2, 3.2), rx: rand(-7, 7), ry: rand(-7, 7), rz: rand(-7, 7) };
        g.add(mesh); pieces.push(mesh);
      }
      const rk = flatRing(c, 0.9, true); rk.material.__fx = true; rk.position.y = 0.05; g.add(rk);
      update = function (p, dt) {
        mat.opacity = Math.max(0, 1 - p * 1.1); matDark.opacity = Math.max(0, 1 - p * 0.9);
        for (let i = 0; i < pieces.length; i++) {
          const m = pieces[i], u = m.userData;
          u.vy -= 11.5 * dt;
          m.position.x += u.vx * dt; m.position.y += u.vy * dt; m.position.z += u.vz * dt;
          if (m.position.y < 0.12) { m.position.y = 0.12; u.vy *= -0.32; u.vx *= 0.62; u.vz *= 0.62; }
          m.rotation.x += u.rx * dt; m.rotation.y += u.ry * dt; m.rotation.z += u.rz * dt;
        }
        const s = 0.7 + p * 2.6; rk.scale.set(s, s, s); rk.material.opacity = Math.max(0, (1 - p) * 0.82);
      };
    } else if (kind === 'dust') {
      const r = flatRing(c, 0.52, false); r.material.__fx = true; r.position.y = 0.05; g.add(r);
      const b = flatDisc(c, 0.26, false); b.material.__fx = true; b.position.y = 0.035; g.add(b);
      update = function (p) { const s = 1.3 + p * 1.4; r.scale.set(s, s, s); b.scale.set(s * 1.15, s * 1.15, 1); r.material.opacity = (1 - p) * 0.5; b.material.opacity = (1 - p) * 0.25; };
    }
    if (!update) return null;
    S.scene.add(g);
    return { obj: g, update: update };
  }

  /* ---------------- 챕터별 배경 분위기 / 조명 테마 ---------------- */
  function applyTheme(chapterId) {
    if (!S.supported || !S.scene) return;
    const D = global.GAME_DATA || {};
    const th = (D.CHAPTER_THEMES && (D.CHAPTER_THEMES[chapterId] || D.CHAPTER_THEMES[1])) || null;
    S.themeId = chapterId;
    // [INFINITY WAR] 테마 전환 시 인피니티 전용 배경 오브젝트 정리
    if (S.iwBackdrop) { try { S.scene.remove(S.iwBackdrop); disposeObj(S.iwBackdrop); } catch (e) {} S.iwBackdrop = null; S.iwRings = null; }
    if (!th || !th.d3) return;
    if (th.iwFx && D.CHAPTER_THEMES[chapterId] && D.CHAPTER_THEMES[chapterId] === th && chapterId !== 1) buildIwBackdrop(th);
    const t3 = th.d3;
    S.theme = th;
    try {
      S.scene.background = new T.Color(t3.bg);
      if (S.scene.fog) { S.scene.fog.color.set(t3.fog); if (t3.near != null) S.scene.fog.near = t3.near; if (t3.far != null) S.scene.fog.far = t3.far; }
      if (S.hemi) { S.hemi.color.set(t3.hemiSky); S.hemi.groundColor.set(t3.hemiGround); S.hemi.intensity = t3.hemiInt; }
      if (S.keyLight) { S.keyLight.color.set(t3.key); S.keyLight.intensity = t3.keyInt; }
      if (S.rimLight) { S.rimLight.color.set(t3.rim); S.rimLight.intensity = t3.rimInt; }
      if (S.fillLight) { S.fillLight.color.set(t3.rim || '#73d8ff'); S.fillLight.intensity = 0.62 + Math.min(1, (t3.hemiInt || 1)) * 0.3; }
      if (S.heroRimLight) { S.heroRimLight.color.set(t3.rim || '#ffd28a'); S.heroRimLight.intensity = 3.0 + (t3.rimInt || 1.6) * 0.9; }
      if (S.groundBounce) { S.groundBounce.color.set(t3.hemiGround || '#5f86ff'); S.groundBounce.intensity = 1.9 + (t3.hemiInt || 1) * 0.5; }
      if ('environmentIntensity' in S.scene) S.scene.environmentIntensity = 0.42 + Math.min(1.4, (t3.keyInt || 2.7)) * 0.08;
      if (S.moon && S.moon.material) S.moon.material.color.set(t3.moon);
      if (S.ground && S.ground.material && S.ground.material.color) S.ground.material.color.set(t3.ground);
      if (S.skyMats) S.skyMats.forEach(function (m, i) { if (m && m.emissive) m.emissive.set(t3.win[i] || t3.win[0]); });
      if (S.renderer) S.renderer.toneMappingExposure = t3.exposure != null ? t3.exposure : 1.12;
    } catch (e) {}
  }

  // INFINITY WAR 스테이지별 3D 배경 — 행성·후광·차원 포탈·전함·파편
  function buildIwBackdrop(th) {
    if (!S.supported || !S.scene) return;
    try {
      const t3 = th.d3 || {};
      const g = new T.Group();
      const pcol = t3.planet || th.accent || '#fbbf24';
      const pr = t3.planetR || 4;
      const pos = t3.planetPos || [22, 12, -42];
      const planet = new T.Mesh(new T.SphereGeometry(pr, 24, 16), new T.MeshBasicMaterial({ color: pcol, fog: false }));
      planet.position.set(pos[0], pos[1], pos[2]); g.add(planet);
      const ring = new T.Mesh(new T.TorusGeometry(pr * 1.7, pr * 0.06, 8, 48), new T.MeshBasicMaterial({ color: th.accent || pcol, fog: false, transparent: true, opacity: 0.66 }));
      ring.position.copy(planet.position); ring.rotation.x = 1.1; g.add(ring);
      const halo = new T.Mesh(new T.CircleGeometry(pr * 2.7, 32), new T.MeshBasicMaterial({ color: pcol, fog: false, transparent: true, opacity: 0.14, blending: T.AdditiveBlending, depthWrite: false }));
      halo.position.set(pos[0], pos[1], pos[2] - 1); g.add(halo);
      if (th.iwFx === 'alien') {
        for (let i = 0; i < 3; i++) {
          const r = new T.Mesh(new T.TorusGeometry(4 + i * 1.3, 0.12, 8, 48), new T.MeshBasicMaterial({ color: i % 2 ? '#5cffc0' : '#38bdf8', fog: false, transparent: true, opacity: 0.55 - i * 0.12 }));
          r.position.set(-12 + i * 2, 7 + i * 0.5, -34); r.rotation.x = 0.3; g.add(r);
        }
      } else if (th.iwFx === 'collapse') {
        for (let i = 0; i < 16; i++) {
          const m = new T.Mesh(new T.BoxGeometry(rand(0.3, 1.1), rand(0.3, 0.9), rand(0.3, 0.9)), new T.MeshBasicMaterial({ color: i % 3 ? '#e879f9' : '#facc15', fog: false, transparent: true, opacity: 0.45 }));
          m.position.set(rand(-14, 40), rand(3, 16), rand(-30, -12)); m.rotation.set(rand(0, 3), rand(0, 3), rand(0, 3)); g.add(m);
        }
      } else if (th.iwFx === 'spacewar') {
        for (let i = 0; i < 5; i++) {
          const m = new T.Mesh(new T.BoxGeometry(rand(3, 6), 0.5, 1.1), new T.MeshBasicMaterial({ color: '#243050', fog: false }));
          m.position.set(rand(-14, 44), rand(5, 12), rand(-34, -22)); m.rotation.y = rand(-0.2, 0.2); g.add(m);
        }
      } else if (th.iwFx === 'ruins') {
        for (let i = 0; i < 8; i++) {
          const m = new T.Mesh(new T.BoxGeometry(rand(0.5, 1.6), rand(2, 6), 1.2), new T.MeshBasicMaterial({ color: '#1a1410', fog: false }));
          m.position.set(rand(-16, 40), 1.5, rand(-22, -14)); m.rotation.z = rand(-0.25, 0.25); g.add(m);
        }
      } else if (th.iwFx === 'multiverse') {
        for (let i = 0; i < 10; i++) {
          const m = new T.Mesh(new T.BoxGeometry(rand(0.3, 0.9), rand(0.3, 1.0), rand(0.2, 0.6)), new T.MeshBasicMaterial({ color: i % 2 ? '#34d399' : '#86efac', fog: false, transparent: true, opacity: 0.5 }));
          m.position.set(rand(-16, 40), rand(3, 16), rand(-30, -14)); m.rotation.set(rand(0, 3), rand(0, 3), rand(0, 3)); g.add(m);
        }
      } else if (th.iwFx === 'chrono') {
        for (let i = 0; i < 3; i++) {
          const r = new T.Mesh(new T.TorusGeometry(5 + i * 1.6, 0.12, 8, 48), new T.MeshBasicMaterial({ color: i % 2 ? '#38bdf8' : '#facc15', fog: false, transparent: true, opacity: 0.5 - i * 0.1 }));
          r.position.set(12 + i, 10 + i * 0.6, -34); r.rotation.x = 0.4; g.add(r);
        }
      } else if (th.iwFx === 'celestial') {
        for (let i = 0; i < 3; i++) {
          const r = new T.Mesh(new T.TorusGeometry(6 + i * 1.8, 0.14, 8, 48), new T.MeshBasicMaterial({ color: i % 2 ? '#fde047' : '#ffe08a', fog: false, transparent: true, opacity: 0.55 - i * 0.1 }));
          r.position.set(10 + i, 11 + i * 0.5, -32); r.rotation.x = 0.9; g.add(r);
        }
      }
      S.scene.add(g); S.iwBackdrop = g;
    } catch (e) {}
  }

  /* ---------------- 메인 렌더 ---------------- */
  function render(B, realDt) {
    if (!S.supported) { return false; }
    if (!B || !B.active) return false;
    const real = Math.max(0.001, realDt || 0.016);
    const dt = Math.min(0.05, real);
    S.time = B.time;
    S.stats.frames++;
    const V4 = global.HEROES_V4;

    // 챕터별 배경·조명 테마 적용 (챕터 1~5 + INFINITY WAR 스테이지 테마)
    const chap = B.iwTheme ? B.iwTheme : (B.chapter || 1);
    if (S.themeId !== chap) applyTheme(chap);

    /* ---- v4.0 그래픽 품질 자동 조정 (저사양/소프트웨어 WebGL·저FPS) ---- */
    const uq = B.quality || S.userQuality || 'high';
    if (uq !== S.userQuality) { S.userQuality = uq; applyQuality(); }
    S.perf.frames++; S.perf.acc += real;
    if (!S.autoDisabled && S.perf.acc >= 2.2) {
      const fps = S.perf.frames / S.perf.acc;
      S.perf.fps = Math.round(fps * 10) / 10;
      if (S.perf.frames >= 12) {
        if (fps < 20) { S.perf.badStreak++; S.perf.goodStreak = 0; }
        else if (fps > 50) { S.perf.goodStreak++; S.perf.badStreak = 0; }
        else { S.perf.badStreak = 0; S.perf.goodStreak = 0; }
        if (S.perf.badStreak >= 2 && S.autoLevel < 2) {
          S.autoLevel++; S.autoAdjusted = true;
          S.autoReason = (S.autoReason ? S.autoReason + '+' : '') + 'fps-' + Math.round(fps);
          S.perf.badStreak = 0;
          applyQuality();
        }
      }
      S.perf.frames = 0; S.perf.acc = 0;
    }

    const h = B.heroes && B.heroes[B.activeIdx];
    if (!h) return false;
    const rig = ensureHero(h);
    const isUlt = !!B.ultAnim;
    const ultT = isUlt ? B.ultAnim.t : 0;

    /* ---- 영웅 포즈 ---- */
    const facing = h.facing || 1;
    let hY = wy(h.z) + (rig.hover || 0);
    if (isUlt && rig.heroId === 'hulkman' && B.ultAnim.heroId === 'hulkman') {
      if (ultT >= 0.34 && ultT < 0.95) hY += Math.sin(((ultT - 0.34) / 0.61) * Math.PI) * 4.2;
    }
    rig.root.position.set(wx(h.x), hY, wz(h.depth));
    rig.root.rotation.y = facing > 0 ? Math.PI / 2 : -Math.PI / 2;
    let hAnim = h.anim || 'IDLE';
    if (!h.alive) hAnim = 'DEATH';
    else if (isUlt && B.ultAnim.heroId === h.id) hAnim = 'ULTIMATE';
    else if (h.guardT > 0) hAnim = 'GUARD';
    H3.animate(rig, {
      anim: hAnim, time: B.time, animT: h.animT || 0, animDur: h.animDur || 0.4,
      runSpeed: (h.stats && h.stats.spd || 240) / 240,
      ultT: ultT, ultDur: isUlt ? B.ultAnim.dur : 2.2,
      rageMode: !!(B.ev && B.ev.rageT > 0), guard: h.guardT > 0, hitFlash: h.hitFlash || 0
    });
    // 헐크 달리기 지면 진동 + 먼지
    if (rig.isHulk && hAnim === 'RUN' && h.alive) {
      S.hulkStepT -= dt;
      if (S.hulkStepT <= 0) {
        S.hulkStepT = 0.34;
        S.extraShake = Math.max(S.extraShake, 5.5);
        if (B.cam && (B.cam.shake || 0) < 3.2) B.cam.shake = 3.2;
        for (let i = 0; i < 4; i++) S.hulkDust.push({ x: wx(h.x) - facing * 0.3 + rand(-0.2, 0.2), z: wz(h.depth) + rand(-0.3, 0.3), y: 0.1, t: 0, life: 0.5 });
      }
    }
    if (h.hitFlash > 0) rig.root.position.x -= facing * 0.06 * Math.sin(Math.min(1, h.hitFlash * 6) * Math.PI);
    // 영웅 3점 라이트 (키·림·지면 반사)
    S.heroLight.position.set(wx(h.x), 2.2, wz(h.depth) + 1.6);
    const glowC = (h.cfg && h.cfg.glow) || '#7fe3ff';
    S.heroLight.color.set(glowC);
    S.heroLight.intensity = isUlt ? 15 : (B.ev && B.ev.rageT > 0 ? 11 : 7);
    if (S.heroRimLight) {
      S.heroRimLight.position.set(wx(h.x) - facing * 0.4, 2.5, wz(h.depth) - 1.4);
      S.heroRimLight.intensity = isUlt ? 11 : (B.ev && B.ev.rageT > 0 ? 8 : 4.2);
    }
    if (S.groundBounce) { S.groundBounce.position.set(wx(h.x), 0.25, wz(h.depth) + 0.6); }
    S.keyLight.position.set(wx(h.x) - 5, 15, wz(h.depth) + 8);
    S.keyLight.target.position.set(wx(h.x) + 2, 0, wz(h.depth));
    S.keyLight.target.updateMatrixWorld();

    /* ---- 헐크 먼지 파티클(로컬) ---- */
    for (let i = S.hulkDust.length - 1; i >= 0; i--) {
      const d = S.hulkDust[i]; d.t += dt; if (d.t >= d.life) { S.hulkDust.splice(i, 1); continue; }
      d.y += dt * 0.7; d.x -= facing * dt * 0.6;
    }

    /* ---- 적 (오브젝트 풀링 · 7종 모션 · 보스 등장/페이즈/처치 연출) ---- */
    const seen = {};
    for (let i = 0; i < B.enemies.length; i++) {
      const e = B.enemies[i];
      seen[e.id] = true;
      const wantBoss = !!e.isBoss;
      let r = S.enemyRigs.get(e.id);
      if (!r) {
        if (wantBoss) {
          r = H3.createRig('boss', e.cfg.id || e.type, { cfg: e.cfg });
          r.isBoss = true; r.kind = 'boss';
          let mc = 0; r.root.traverse(function (o) { if (o.isMesh) { mc++; o.castShadow = true; o.receiveShadow = S.quality !== 'low'; } });
          S.stats.bossMeshes[e.type] = mc;
          S.stats.bossFeatures[e.type] = (r.bossFeatures || []).slice();
          r.homeScale = r.root.scale.clone();
        } else {
          const pk = 'enemy:' + e.type + ':' + (e.elite ? 1 : 0) + ':' + (e.strongElite ? 1 : 0);
          const pool = S.enemyRigPool[pk] || [];
          if (pool.length) {
            r = pool.pop(); S.stats.pools.enemyReused++;
            r.root.visible = true; r.root.rotation.set(0, 0, 0); r.root.scale.copy(r.homeScale);
          } else {
            r = H3.createRig('enemy', e.type, { elite: !!e.elite, strongElite: !!e.strongElite });
            r.poolKey = pk; r.kind = 'enemy'; r.isBoss = false; r.homeScale = r.root.scale.clone();
            r.root.traverse(function (o) { if (o.isMesh) { o.castShadow = true; o.receiveShadow = S.quality !== 'low'; } });
          }
        }
        r.baseScale = r.homeScale.x * (wantBoss && e.cfg && e.cfg.scale3d ? e.cfg.scale3d : 1);
        S.enemyRigs.set(e.id, r); S.scene.add(r.root);
      }
      const eFacing = e.facing || -1;
      const baseScale = r.baseScale || r.homeScale.x || 1;
      let ey = wy(e.z || 0) + (r.hover || 0);
      const eyGround = ey;
      r.root.position.set(wx(e.x), ey, wz(e.depth));
      r.root.rotation.set(0, eFacing > 0 ? Math.PI / 2 : -Math.PI / 2, 0);
      const flash = e.hitFlash > 0 ? 1 : 0;
      let scaleMul = (1 + flash * 0.025);
      let animName;
      let animTuse = e.dead ? (e.deadT || 0) : (e.animT || 0);
      let animDurUse = e.windup > 0 ? (e.windupDur || 0.5) : (e.animDur || 0.4);
      let prof = e.profile || null;

      if (wantBoss) {
        // ---- 보스 등장 전용 카메라 컷 + 강림 연출 ----
        if (B.phase === 'intro' && B.isBossIntro && B.introT > 0) {
          const dur = (e.cfg && e.cfg.iw) ? 3.0 : ((prof && (prof.tier === 'final' || prof.tier === 'late')) ? 3.0 : 2.7);
          const k = clamp(1 - B.introT / dur, 0, 1);
          const ease = 1 - Math.pow(1 - k, 3);
          const arch = (prof && prof.archetype) || r.bossArchetype || 'mech';
          S.stats.bossIntro = true;
          if (arch === 'mech' || arch === 'titan' || arch === 'brute') {
            ey += (1 - ease) * 5.6;
            scaleMul *= 0.72 + 0.28 * ease;
            r.root.rotation.y += (1 - ease) * 3.6;
          } else {
            ey = eyGround - (1 - ease) * 1.7 + Math.sin(k * Math.PI) * 0.18;
            scaleMul *= 0.62 + 0.38 * ease;
            r.root.rotation.y += (1 - ease) * (arch === 'cosmic' ? 4.5 : 2.2);
          }
        }
        // ---- 보스 페이즈 외형 변화: 체격·오라 강화 ----
        const ph = e.phase || 1;
        if (e.cfg && e.cfg.dsBoss) scaleMul *= 1 + 0.14 * ((e.dsPhase || 1) - 1) + 0.018 * Math.sin(B.time * 8);
        else scaleMul *= 1 + 0.055 * (ph - 1) + (e.enraged ? 0.015 * Math.sin(B.time * 9) : 0);
        // ---- 보스 처치 슬로모션: 붕괴하며 잦아드는 스케일 ----
        if (e.dead) {
          const dtm = e.deadT || 0;
          scaleMul *= clamp(1 - Math.max(0, dtm - 1.25) * 0.12, 0.68, 1);
          ey = eyGround;
        }
        animName = e.dead ? 'DEATH' : (e.anim || 'IDLE');
        animDurUse = e.dead ? 1.2 : (e.animDur || 0.7);
      } else {
        // 일반 적: v4.0 7종 모션 (Idle/Walk/Attack/Hit/Knockback/Stun/Death)
        if (e.dead) animName = 'DEATH';
        else if (e.motion7) animName = e.motion7;
        else if (e.launchT > 0 || (e.knockT > 0)) animName = 'Knockback';
        else if (e.stun > 0) animName = 'Stun';
        else if (e.windup > 0) animName = 'Attack';
        else if (e.anim === 'HIT' || e.hitT > 0) animName = 'Hit';
        else if (e.anim === 'RUN') animName = 'Walk';
        else animName = 'Idle';
        const mk = String(animName).toUpperCase();
        if (!e.dead || mk === 'DEATH') S.stats.motions[mk] = (S.stats.motions[mk] || 0) + 1;
        if (e.dead) ey = Math.max(0, eyGround - Math.min(0.3, (e.deadT || 0) * 0.4));
        // 격노한 적은 미세한 붉은 스케일 펄스
        if (e.enrage && !e.dead) scaleMul *= 1.025 + 0.012 * Math.sin(B.time * 12 + e.id);
      }
      r.root.position.set(wx(e.x), ey, wz(e.depth));
      r.root.scale.setScalar(baseScale * scaleMul);
      const phaseCol = (prof && prof.phases && prof.phases[(e.phase || 1) - 1] && prof.phases[(e.phase || 1) - 1].color) || (e.cfg && e.cfg.coreCol) || '#ff5c7a';
      H3.animate(r, {
        anim: animName,
        time: B.time + (e.id % 7) * 0.37, animT: animTuse, animDur: animDurUse,
        hitFlash: flash, rageMode: !!(e.enraged || e.enrage),
        bossPhase: e.phase || 1, phaseColor: phaseCol, enraged: !!e.enraged,
        runSpeed: e.isBoss ? 1 : clamp((e.spd || 120) / 150, 0.6, 1.6)
      });
    }
    S.enemyRigs.forEach(function (r, id) {
      if (!seen[id]) {
        S.scene.remove(r.root);
        S.enemyRigs.delete(id);
        if (!r.isBoss && r.poolKey) {
          const pool = S.enemyRigPool[r.poolKey] || (S.enemyRigPool[r.poolKey] = []);
          if (pool.length < 8) { r.root.visible = false; r.root.rotation.set(0, 0, 0); r.root.scale.copy(r.homeScale); pool.push(r); }
          else disposeObj(r.root);
        } else if (r.isBoss) disposeObj(r.root);
      }
    });

    /* ---- 둠 봇 ---- */
    const seenBot = {};
    for (let i = 0; i < (B.bots || []).length; i++) {
      const b = B.bots[i]; seenBot[b.id] = true;
      let r = S.botRigs.get(b.id);
      if (!r) { r = H3.createRig('bot'); S.botRigs.set(b.id, r); S.scene.add(r.root); }
      r.root.position.set(wx(b.x), 0.55 + Math.sin(B.time * 4 + b.id) * 0.12, wz(b.depth));
      r.joints.body.rotation.y = B.time * 2.2;
    }
    S.botRigs.forEach(function (r, id) { if (!seenBot[id]) { S.scene.remove(r.root); S.botRigs.delete(id); } });

    /* ---- 투사체 (풀링) ---- */
    const seenP = new Set();
    for (let i = 0; i < B.projectiles.length; i++) {
      const p = B.projectiles[i]; seenP.add(p);
      let m = S.projMeshes.get(p);
      if (!m) {
        const pk = p.kind || 'bolt';
        const pool = S.projPool[pk] || (S.projPool[pk] = []);
        if (pool.length) {
          m = pool.pop(); S.stats.pools.projReused++;
          m.visible = true;
          if (m.userData) { m.userData.px = m.userData.py = m.userData.pz = null; }
        } else { m = makeProjMesh(p); m.userData = m.userData || {}; m.userData.__pool = pk; }
        S.projMeshes.set(p, m); S.scene.add(m);
      }
      const py = wy(p.y != null ? p.y : 55) + (p.kind === 'missile' ? 0.2 : 0);
      m.position.set(wx(p.x), py, wz(p.depth));
      if (p.kind === 'shield' || p.kind === 'hammer') { m.rotation.y = (p.spin || 0); }
      else if (p.kind === 'missile') { updateMissileMesh(p, m, dt, wx(p.x), py, wz(p.depth)); }
      else { m.rotation.y = (p.vx || 1) >= 0 ? 0 : Math.PI; m.rotation.z = clamp(Math.atan2((p.vd || 0) * DEPTH_Z * 100, Math.abs(p.vx || 800)), -1.2, 1.2) * ((p.vx || 1) >= 0 ? 1 : -1); }
    }
    S.projMeshes.forEach(function (m, p) {
      if (!seenP.has(p)) {
        S.scene.remove(m); S.projMeshes.delete(p);
        const pk = m.userData && m.userData.__pool;
        if (pk) {
          const pool = S.projPool[pk] || (S.projPool[pk] = []);
          if (pool.length < 24) { m.visible = false; pool.push(m); }
          else disposeObj(m);
        } else disposeObj(m);
      }
    });

    /* ---- 장판(텔레그래프) — 공유 지오메트리 + 3D 입체 경고 ---- */
    const seenA = {};
    for (let i = 0; i < B.areas.length; i++) {
      const a = B.areas[i]; seenA[a.id] = true;
      let o = S.areaMeshes.get(a.id);
      if (!o) {
        const col = a.owner === 'player' ? (a.color || '#5fe6ff') : (a.color || '#ff3b5c');
        let mesh, extra = null;
        if (a.shape === 'rect') {
          const mat = fxMat(col, 0.32, false); mat.__fx = true;
          mesh = new T.Mesh(fxGeo('plane'), mat);
          mesh.scale.set((a.w || 300) / UNIT, (a.hd || 0.3) * DEPTH_Z, 1);
          mesh.rotation.x = -Math.PI / 2; mesh.position.set(wx(a.x), 0.03, wz(a.depth));
        } else {
          mesh = flatDisc(col, 0.28, false); mesh.material.__fx = true;
          const rr = (a.r || 100) / UNIT; mesh.scale.set(rr * 2, rr * 2, 1); mesh.position.set(wx(a.x), 0.03, wz(a.depth));
          const ring = flatRing(col, 0.8, false); ring.material.__fx = true; ring.scale.set(rr, rr, rr); ring.position.set(wx(a.x), 0.045, wz(a.depth));
          const grp = new T.Group(); grp.add(mesh); grp.add(ring); mesh = grp; extra = ring;
        }
        o = { mesh: mesh, extra: extra, col: col };
        S.areaMeshes.set(a.id, o); S.scene.add(mesh);
      }
      const prog = Math.min(1, (a.t || 0) / Math.max(0.05, a.delay || 1));
      o.mesh.traverse(function (n) {
        if (!n.material) return;
        if (n.geometry && n.geometry.type === 'CircleGeometry') n.material.opacity = 0.12 + prog * 0.34 + (a.triggered ? -0.2 : 0);
        else if (n.geometry && n.geometry.type === 'RingGeometry') n.material.opacity = 0.55 + 0.35 * Math.abs(Math.sin(B.time * 8));
        else n.material.opacity = 0.2 + prog * 0.32;
      });
    }
    S.areaMeshes.forEach(function (o, id) { if (!seenA[id]) { S.scene.remove(o.mesh); disposeObj(o.mesh); S.areaMeshes.delete(id); } });

    /* ---- v4.0 일반 적 공격 방향/범위 텔레그래프 + 협동 공격 경고 ---- */
    updateEnemyTelegraphs(B);

    /* ---- 이펙트 ---- */
    const seenF = new Set();
    for (let i = 0; i < B.effects.length; i++) {
      const fx = B.effects[i]; seenF.add(fx);
      if (fx._b3dDead) continue;
      let f = S.fxObjs.get(fx);
      if (!f) {
        const built = makeFx(fx, B);
        if (!built) { fx._b3dSkip = true; continue; }
        f = built; f.fx = fx; S.fxObjs.set(fx, f);
        if (!f.preAdded) S.scene.add(f.obj);
      }
      if (f.follow) {
        const tgt = f.follow;
        f.obj.position.set(wx(tgt.x), 0, wz(tgt.depth));
      }
      const p = 1 - Math.max(0, fx.life) / Math.max(0.01, fx.maxLife || fx.life || 0.4);
      try { f.update(clamp(p, 0, 1), dt, fx); } catch (e) {}
    }
    S.fxObjs.forEach(function (f, fx) {
      if (!seenF.has(fx)) { S.scene.remove(f.obj); disposeObj(f.obj); S.fxObjs.delete(fx); }
    });
    if (S.fxObjs.size > S.stats.fxPeak) S.stats.fxPeak = S.fxObjs.size;

    // 영웅 필살기 충전 글로우 (ultAnim 진행 중 && 아직 발사 전)
    if (isUlt) {
      const bt = B.ultAnim.t;
      if (!S.ultChargeFx) {
        const col = (h.cfg && h.cfg.glow) || '#7fe3ff';
        const grp = new T.Group();
        const sp = glowSphere(col, 0.55); sp.material.__fx = true; grp.add(sp);
        const r1 = flatRing(col, 0.95, true); r1.material.__fx = true; r1.position.y = 0.05; grp.add(r1);
        S.scene.add(grp); S.ultChargeFx = { obj: grp, sp: sp, r1: r1 };
      }
      const p = clamp(bt / 0.34, 0, 1);
      S.ultChargeFx.obj.position.set(wx(h.x), 1.1 + hY, wz(h.depth));
      S.ultChargeFx.sp.scale.setScalar(0.5 + p * 2.0);
      S.ultChargeFx.sp.material.opacity = 0.35 + p * 0.45 + Math.sin(B.time * 30) * 0.08;
      S.ultChargeFx.r1.scale.setScalar(3.4 - p * 1.8); S.ultChargeFx.r1.material.opacity = 0.6 + p * 0.35;
      S.ultChargeFx.obj.visible = bt < 0.75;
    } else if (S.ultChargeFx) { S.scene.remove(S.ultChargeFx.obj); S.ultChargeFx = null; }

    /* ---- 파티클 ---- */
    const parts = B.particles || [];
    let pc = 0;
    for (let i = 0; i < parts.length && pc < S.pMax; i++) {
      const p = parts[i];
      S.pPos[pc * 3] = wx(p.x); S.pPos[pc * 3 + 1] = wy(p.z || 0) + 0.05; S.pPos[pc * 3 + 2] = wz(p.depth);
      const c = _col(p.color || '#ffd166');
      S.pCol[pc * 3] = c.r; S.pCol[pc * 3 + 1] = c.g; S.pCol[pc * 3 + 2] = c.b;
      pc++;
    }
    for (let i = 0; i < S.hulkDust.length && pc < S.pMax; i++) {
      const d = S.hulkDust[i];
      S.pPos[pc * 3] = d.x; S.pPos[pc * 3 + 1] = d.y; S.pPos[pc * 3 + 2] = d.z;
      const k = 1 - d.t / d.life; S.pCol[pc * 3] = 0.45 * k; S.pCol[pc * 3 + 1] = 0.42 * k; S.pCol[pc * 3 + 2] = 0.38 * k;
      pc++;
    }
    S.pGeo.setDrawRange(0, pc);
    S.pGeo.attributes.position.needsUpdate = true;
    S.pGeo.attributes.color.needsUpdate = true;

    /* ---- 카메라 ---- */
    updateCamera(B, h, rig, dt, isUlt, ultT, facing);

    /* ---- 렌더 ---- */
    S.renderer.render(S.scene, S.camera);

    /* ---- 데미지 숫자 DOM 프로젝션 ---- */
    updateDmgTexts(B, dt);
    S.active = true;
    return true;
  }

  /* ---- v4.0 적 공격 예고(방향 사각/원형 범위) 3D 표시 ---- */
  function updateEnemyTelegraphs(B) {
    const seenT = {};
    function acquire(key) {
      let g = S.teleMeshes.get(key);
      if (g) return g;
      const pool = S.telePool || (S.telePool = []);
      if (pool.length) { g = pool.pop(); g.obj.visible = true; }
      else {
        const grp = new T.Group();
        const mr = fxMat('#ff5c5c', 0.3, true); const mc = fxMat('#ff5c5c', 0.22, true); const mg = fxMat('#ffb347', 0.8, true); const mt = fxMat('#ffd166', 0.85, true);
        const rect = new T.Mesh(fxGeo('plane'), mr); rect.rotation.x = -Math.PI / 2; rect.position.y = 0.04; grp.add(rect);
        const circle = new T.Mesh(fxGeo('disc'), mc); circle.rotation.x = -Math.PI / 2; circle.position.y = 0.038; grp.add(circle);
        const ring = new T.Mesh(fxGeo('ring'), mg); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.046; grp.add(ring);
        const tip = new T.Mesh(fxGeo('box'), mt); tip.position.y = 0.05; tip.scale.set(0.12, 0.012, 0.18); grp.add(tip);
        S.scene.add(grp);
        g = { obj: grp, rect: rect, circle: circle, ring: ring, tip: tip, mats: { rect: mr, circle: mc, ring: mg, tip: mt } };
      }
      S.teleMeshes.set(key, g); return g;
    }
    // 개별 적 예고
    for (let i = 0; i < B.enemies.length; i++) {
      const e = B.enemies[i];
      if (e.isBoss || e.dead || !e.telegraph) continue;
      const tg = e.telegraph;
      if (!tg || !(tg.t > 0)) continue;
      const key = 'e' + e.id; seenT[key] = true;
      const g = acquire(key);
      const col = tg.kind === 'coop' ? '#ff8a3d' : (e.strongElite ? '#ffd166' : (e.elite ? '#ffb347' : '#ff5c5c'));
      const prog = clamp(1 - tg.t / Math.max(0.05, tg.dur || 0.5), 0, 1);
      const pulse = 0.55 + 0.45 * Math.abs(Math.sin(B.time * 14));
      g.mats.rect.color.set(col); g.mats.circle.color.set(col); g.mats.ring.color.set(col); g.mats.tip.color.set(tg.kind === 'coop' ? '#ffd166' : '#ffffff');
      g.rect.visible = tg.shape === 'rect'; g.circle.visible = tg.shape === 'circle'; g.ring.visible = tg.shape === 'circle'; g.tip.visible = tg.shape === 'rect';
      const gx = wx(tg.x), gz = wz(tg.depth);
      if (tg.shape === 'rect') {
        const ww = (tg.w || 120) / UNIT, hh = (tg.hd || 0.25) * DEPTH_Z;
        g.rect.position.set(gx, 0.04, gz); g.rect.scale.set(ww, hh, 1);
        g.mats.rect.opacity = 0.14 + prog * 0.30 + 0.08 * pulse;
        const dir = tg.dir || eFacingSign(e);
        g.tip.position.set(gx + dir * ww / 2, 0.055, gz); g.tip.scale.set(0.12, 0.012, hh * 1.08);
        g.mats.tip.opacity = 0.45 + 0.5 * pulse;
      } else {
        const rr = (tg.r || 90) / UNIT;
        g.circle.position.set(gx, 0.038, gz); g.circle.scale.set(rr * 2, rr * 2, 1);
        g.ring.position.set(gx, 0.046, gz); g.ring.scale.set(rr, rr, rr);
        g.mats.circle.opacity = 0.10 + prog * 0.26; g.mats.ring.opacity = 0.45 + 0.45 * pulse;
      }
    }
    // 협동 공격 경고 링
    if (B.coop && B.coop.t > 0) {
      const c = B.coop; const key = 'coop'; seenT[key] = true;
      const g = acquire(key);
      const col = '#ff8a3d'; const prog = clamp(1 - c.t / Math.max(0.1, c.dur || 1.2), 0, 1);
      const pulse = 0.5 + 0.5 * Math.abs(Math.sin(B.time * 15));
      g.mats.rect.color.set(col); g.mats.circle.color.set(col); g.mats.ring.color.set(col); g.mats.tip.color.set('#ffe066');
      g.rect.visible = false; g.tip.visible = false; g.circle.visible = true; g.ring.visible = true;
      const gx = wx(c.x), gz = wz(c.depth); const rr = 1.55 + 0.95 * prog;
      g.circle.position.set(gx, 0.038, gz); g.circle.scale.set(rr * 2, rr * 2, 1);
      g.ring.position.set(gx, 0.047, gz); g.ring.scale.set(rr, rr, rr); g.ring.rotation.z = B.time * 1.4;
      g.mats.circle.opacity = 0.12 + prog * 0.26; g.mats.ring.opacity = 0.5 + 0.45 * pulse;
    }
    S.teleMeshes.forEach(function (g, key) {
      if (!seenT[key]) {
        g.obj.visible = false; S.teleMeshes.delete(key);
        const pool = S.telePool || (S.telePool = []);
        if (pool.length < 16) pool.push(g);
      }
    });
  }
  function eFacingSign(e) { return (e.facing || -1) >= 0 ? 1 : -1; }

  const _colCache = {};
  function _col(hex) {
    if (_colCache[hex]) return _colCache[hex];
    let c = String(hex || '#ffffff').replace('#', '');
    if (c.length === 3) c = c[0] + c[0] + c[1] + c[1] + c[2] + c[2];
    const r = parseInt(c.substring(0, 2), 16) / 255, g = parseInt(c.substring(2, 4), 16) / 255, b = parseInt(c.substring(4, 6), 16) / 255;
    const o = { r: isFinite(r) ? r : 1, g: isFinite(g) ? g : 1, b: isFinite(b) ? b : 1 };
    _colCache[hex] = o; return o;
  }

  /* ---------------- 카메라 연출 ---------------- */
  function camViewSetting() {
    try {
      const sv = global.GameSave || global.Save || (global.__HEROES__ && global.__HEROES__.save);
      const st = sv && sv.state && sv.state.settings;
      if (st && st.battleCam === 'normal') return 'normal';
    } catch (e) {}
    return 'wide';
  }

  // 화면 비율별 카메라 프로파일: 가로(≥1:1) 기준 → 세로 모바일(≈0.46)일수록 뒤로·위로·넓게
  // - 와이드(기본 시야): 초와이드 — 가로 z 12.5 / 세로 모바일(≈0.46) z 22.0 (좌우 전장 약 1,400~1,700 논리px)
  // - 기본(battleCam='normal'): 직전 와이드 수준 — 가로 z 8.6 / 세로 z 14.0
  function camProfile(aspect, basic) {
    const port = clamp((1.0 - aspect) / 0.54, 0, 1);
    if (basic) {
      return {
        port: port,
        z: 8.6 + port * 5.4,        // 가로 8.6 → 세로 14.0 (약 1.63배)
        y: 4.5 + port * 2.1,        // 가로 4.5 → 세로 6.6
        fov: 49 + port * 13,        // 49° → 62°
        ahead: 2.2 - port * 0.6,    // 진행 방향(적 방향) 선행 2.2 → 1.6
        lookY: 1.25 - port * 0.15,
        side: 1.25 + port * 0.55    // 3/4 대각 측면 오프셋
      };
    }
    return {
      port: port,
      z: 12.5 + port * 9.5,       // 가로 12.5 → 세로 22.0 (약 1.76배)
      y: 6.2 + port * 3.8,        // 가로 6.2 → 세로 10.0
      fov: 54 + port * 14,        // 54° → 68°
      ahead: 3.2 - port * 0.6,    // 진행 방향(적 방향) 선행 3.2 → 2.6
      lookY: 1.25 - port * 0.15,
      side: 1.3 + port * 0.6      // 3/4 대각 측면 오프셋
    };
  }

  // 전장 혼잡도(0..1)와 적 무리 방향 리드: 다수 적·돌진·공격 예고·적 투사체·콤보·보스 돌진
  function battleHeat(B, h) {
    let ahead = 0, runners = 0, windups = 0, ex = 0, en = 0;
    const list = B.enemies || [];
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (e.dead || e.spawnT > 0) continue;
      const dx = e.x - h.x;
      if (dx < -760 || dx > 1400) continue;   // 초와이드 시야 기준으로 혼잡도 감지 범위 확장
      if (dx > -80) { ahead++; ex += e.x; en++; }
      if (e.anim === 'RUN' && dx > -300 && dx < 1100) runners++;
      if (e.windup > 0 && dx > -180 && dx < 1100) windups++;
    }
    let eproj = 0;
    const pl = B.projectiles || [];
    for (let i = 0; i < pl.length; i++) {
      const p = pl[i];
      if (p.owner === 'enemy' && Math.abs(p.x - h.x) < 1300) eproj++;
    }
    const bossCharge = (B.boss && !B.boss.dead && B.boss.charge) ? 1 : 0;
    const combo = clamp((B.combo || 0) / 40, 0, 1);
    const heat = clamp((ahead - 2) * 0.16 + runners * 0.09 + windups * 0.10 + eproj * 0.05 + combo * 0.08 + bossCharge * 0.45, 0, 1);
    const lead = en ? clamp((ex / en - h.x) / 100 * 0.26, 0, 1.6) : 0;
    return { heat: heat, lead: lead };
  }

  function updateCamera(B, h, rig, dt, isUlt, ultT, facing) {
    const cam = S.cam;
    const hx = wx(h.x), hz = wz(h.depth);
    let tx, ty, tz, lx, ly, lz, fov = 48, mode = 'normal', speed = 7;
    const boss = B.boss;
    const aspect = S.W / Math.max(1, S.H);
    const view = camViewSetting();
    cam.view = view;
    const tight = view === 'normal';
    const base = camProfile(aspect, tight);
    const port = base.port;
    const portrait = aspect < 1.0;
    const bz = base.z, by = base.y, bfov = base.fov, bahead = base.ahead;
    // 원거리 카메라에 맞춰 안개 시작·끝 거리도 함께 밀어냄(스카이라인·바닥 원근감 유지)
    if (S.scene && S.scene.fog) {
      const td = S.theme && S.theme.d3;
      const fn = (td && td.near != null) ? td.near : 30, ff = (td && td.far != null) ? td.far : 80;
      const shift = Math.max(0, bz - (tight ? 14.0 : 12.5)) * 0.95;
      S.scene.fog.near = fn + shift; S.scene.fog.far = ff + shift;
    }

    // 전장 혼잡도 스무딩: 넓어질 때는 빠르게, 복귀는 천천히
    const hinfo = battleHeat(B, h);
    cam.dyn += (hinfo.heat - cam.dyn) * Math.min(1, dt * (hinfo.heat > cam.dyn ? 2.4 : 1.0));
    if (cam.dyn < 0.001) cam.dyn = 0;
    const dyn = cam.dyn;
    const t = B.time;

    if (B.phase === 'intro' && B.isBossIntro && boss) {
      mode = 'bossIntro';
      const bx = wx(boss.x), bdz = wz(boss.depth);
      const introDur = (boss.cfg && boss.cfg.iw) ? 3.0 : ((boss.profile && (boss.profile.tier === 'final' || boss.profile.tier === 'late')) ? 3.0 : 2.7);
      const k = clamp(1 - (B.introT || 0) / introDur, 0, 1);
      // 초와이드 프로파일에 비례 + 보스 등장 컷인 푸시(PHASE 등급별 웅장한 하이앵글)
      const push = (boss.profile && boss.profile.tier === 'final') ? 1.25 : 1;
      tx = bx - (portrait ? 2.4 : 3.8) - k * 1.2 * push; ty = 1.9 + k * 0.4; tz = bdz + bz * (portrait ? 0.62 : 0.80) - k * 1.05 * push;
      lx = bx; ly = 2.8 + port * 0.3; lz = bdz; fov = bfov - (portrait ? 11 : 6) - k * 2.5; speed = 4;
    } else if (isUlt) {
      mode = 'ult';
      const dir = B.ultAnim.dir || facing;
      const ut = B.ultAnim.t;
      const k = clamp(ut / Math.max(0.4, B.ultAnim.dur), 0, 1);
      const close = Math.min(1, ut / 0.34);
      // 3D 클로즈업: 와이드 시야에서 영웅 쪽으로 확 당겨진 뒤 빔 방향으로 이동, 종료 후 와이드로 복귀
      tx = hx + dir * (0.2 + close * (portrait ? 0.3 : 0.9)) - dir * k * 0.4;
      ty = (portrait ? 2.8 : 2.0) + close * 0.8 - (h.id === 'hulkman' ? Math.min(1, Math.max(0, (ut - 0.34) / 0.6)) * 0.5 : 0);
      // 궁극기 클로즈업 거리도 와이드 프로파일에 비례(와이드 z의 0.60배 세로 / 0.72배 가로) → 종료 후 새 와이드로 복귀
      tz = hz + bz * (portrait ? 0.60 : 0.72) - close * 1.5 + Math.sin(ut * 2.2) * 0.3;
      lx = hx + dir * (0.3 + close * (portrait ? 0.25 : 0.8));
      ly = (portrait ? 1.8 : 1.35) + (h.id === 'hulkman' && ut > 0.34 && ut < 1.2 ? 0.5 : 0.1);
      lz = hz;
      fov = bfov - close * Math.max(0, bfov - (portrait ? 46 : 44)); speed = 14;
    } else if (B.phase === 'bossDeath' || B.phase === 'victory') {
      mode = 'finish';
      // 승리 연출: 천천히 회전하는 와이드 대각 앵글
      const bx = boss ? wx(boss.x) : hx;
      const bdz = boss ? wz(boss.depth) : hz;
      tx = bx - (2.6 + port * 1.0) + Math.sin(t * 0.45) * 1.2; ty = by * 0.95; tz = bdz + bz * 0.95 + Math.cos(t * 0.4) * 0.8;
      lx = bx; ly = 2.0; lz = bdz; fov = bfov; speed = 3;
    } else if (B.phase === 'defeat') {
      mode = 'defeat';
      tx = hx + 2.4; ty = by * 1.05; tz = hz + bz * 1.0; lx = hx; ly = 0.8; lz = hz; fov = bfov; speed = 3;
    } else if (boss && !boss.dead) {
      // 보스전: 웅장한 대각 앵글 + 느린 궤도 유영 + 돌진 시 다이내믹 줌아웃
      mode = 'boss';
      const bx = wx(boss.x), bdz = wz(boss.depth);
      const mid = (hx + bx) / 2;
      const orbit = Math.sin(t * 0.33);
      // [v4.0] 보스 공격 예고/돌진 시 줌아웃, 강타 순간 줌인 펄스로 타격감 강화
      const atkKick = (boss.anim === 'ATTACK' ? 0.055 : 0) + (boss.charge ? 0.12 : 0);
      const zoomOut = 1 + 0.09 * dyn + atkKick;
      const hitZoom = cam.pulse * 0.9;
      tx = mid + 0.4 - (2.4 + port * 1.4) * (1 - dyn * 0.35) + orbit * (0.9 + port * 0.45) - hitZoom * 0.35;
      tz = (hz + bdz) / 2 + bz * (1.14 + port * 0.06) * zoomOut + Math.cos(t * 0.27) * 0.7 - hitZoom * 0.75;
      ty = by * 1.16 * (1 + 0.10 * dyn) + 0.3 + port * 0.3;
      lx = mid + 0.5; ly = 1.65 + port * 0.85; lz = (hz + bdz) / 2;
      fov = bfov + 2 + dyn * 3 - cam.pulse * 4.5; speed = 4.2;
    } else {
      // 일반 추격: 3/4 대각 와이드 + 느린 유영 + 적 다수·돌진 시 다이내믹 줌아웃
      mode = 'normal';
      const osc = Math.sin(t * 0.21);
      const crane = Math.sin(t * 0.16 + 0.7);
      const zoomOut = 1 + 0.11 * dyn;   // 초와이드 기본 거리 기준 비례 줌아웃
      const lookAhead = bahead + (h.anim === 'RUN' ? facing * (0.35 + port * 0.1) : 0) + hinfo.lead * (0.35 + 0.65 * dyn);
      lx = hx + lookAhead; lz = hz;
      ly = base.lookY + hz * 0.02;
      // 카메라를 전장 왼쪽 위에 두고 오른쪽(적 방향)을 비스듬히 내려다보는 구도
      tx = lx - (base.side + port * 0.25) * (1 - dyn * 0.55) + osc * (0.55 + port * 0.2);
      tz = hz + bz * zoomOut + crane * 0.35 - cam.pulse * 0.55;
      ty = by * (1 + 0.13 * dyn) + crane * 0.25 + hz * -0.05 - cam.pulse * 0.12;
      fov = bfov + 4 * dyn - cam.pulse * 3.5; speed = 6;
      if (rig.isHulk) { ly += 0.55; ty += 0.45; tz += 0.9 + port * 0.9; }
    }

    if (!cam.init) { cam.x = tx; cam.y = ty; cam.z = tz; cam.lx = lx; cam.ly = ly; cam.lz = lz; cam.fov = fov; cam.init = true; }
    const a = Math.min(1, dt * speed);
    cam.x += (tx - cam.x) * a; cam.y += (ty - cam.y) * a; cam.z += (tz - cam.z) * a;
    cam.lx += (lx - cam.lx) * Math.min(1, dt * speed * 1.2); cam.ly += (ly - cam.ly) * Math.min(1, dt * speed * 1.2); cam.lz += (lz - cam.lz) * Math.min(1, dt * speed * 1.2);
    cam.fov += (fov - cam.fov) * Math.min(1, dt * 6);
    cam.mode = mode;

    // 흔들림 (B.cam.shake + 헐크 스텝 + 이벤트) — v4.0에서 강도·회전 흔들림 강화
    let sh = (B.cam.shake || 0) + S.extraShake;
    S.extraShake = Math.max(0, S.extraShake - dt * 30);
    const hitK = clamp(sh / 34, 0, 1.2);
    cam.pulse += (Math.min(1, hitK) - cam.pulse) * Math.min(1, dt * 14);
    if (cam.pulse < 0.001) cam.pulse = 0;
    const sx = sh > 0 ? rand(-1, 1) * sh * 0.014 : 0;
    const sy = sh > 0 ? rand(-1, 1) * sh * 0.012 : 0;
    const sz = sh > 0 ? rand(-1, 1) * sh * 0.008 : 0;
    // 피치/롤 각도 흔들림
    const roll = sh > 0 ? rand(-1, 1) * sh * 0.0032 : 0;

    S.camera.position.set(cam.x + sx, cam.y + sy, cam.z + sz);
    S.camera.fov = cam.fov; S.camera.updateProjectionMatrix();
    S.camera.lookAt(cam.lx + sx * 0.5, cam.ly + sy * 0.5, cam.lz);
    S.camera.rotation.z += roll;
  }

  /* ---------------- 데미지 숫자 ---------------- */
  const _v = { x: 0, y: 0, z: 0 };
  function updateDmgTexts(B, dt) {
    if (!S.dmgLayer) return;
    const list = B.dmgTexts || [];
    const W = S.W, H = S.H;
    for (let i = 0; i < S.dmgPool.length; i++) {
      const el = S.dmgPool[i];
      const d = list[i];
      if (!d || i >= 48) { if (el.style.display !== 'none') el.style.display = 'none'; continue; }
      const vec = new T.Vector3(wx(d.x), wy(d.z || 60) + 0.55, wz(d.depth));
      vec.project(S.camera);
      if (vec.z > 1 || vec.z < -1) { el.style.display = 'none'; continue; }
      const px = (vec.x * 0.5 + 0.5) * W, py = (-vec.y * 0.5 + 0.5) * H;
      const life = Math.max(0, d.life), maxL = d.maxLife || 0.72;
      const k = life / maxL;
      const scale = (d.crit ? 1.12 : (d.size && d.size >= 16 ? 1.08 : 1)) * (0.74 + 0.26 * Math.min(1, (1 - k) * 5));
      el.style.display = 'block';
      el.textContent = d.text;
      el.style.color = d.color || '#ffffff';
      el.style.opacity = String(Math.min(1, life * 3));
      el.style.transform = 'translate(-50%, -50%) translate(' + px.toFixed(1) + 'px,' + py.toFixed(1) + 'px) scale(' + scale.toFixed(2) + ')';
      el.className = 'dmg-num' + (d.crit ? ' crit' : '') + (d.size >= 20 ? ' big' : '');
    }
  }

  function getInfo() {
    let pools = { enemy: 0, proj: 0, tele: 0 };
    try { Object.keys(S.enemyRigPool).forEach(function (k) { pools.enemy += S.enemyRigPool[k].length; }); Object.keys(S.projPool).forEach(function (k) { pools.proj += S.projPool[k].length; }); pools.tele = (S.telePool || []).length; } catch (e) {}
    return {
      supported: S.supported, active: S.active, frames: S.stats.frames,
      heroId: S.heroId, heroMeshes: S.stats.heroMeshes, hulkRendered: S.stats.hulkRendered, hulkHeight: S.stats.hulkHeight || 0,
      enemyRigs: S.enemyRigs.size, fx: S.fxObjs.size, fxPeak: S.stats.fxPeak, camMode: S.cam.mode,
      canvas: { w: S.canvas ? S.canvas.width : 0, h: S.canvas ? S.canvas.height : 0 },
      renderer: S.renderer ? (S.renderer.info && S.renderer.info.render ? { calls: S.renderer.info.render.calls, triangles: S.renderer.info.render.triangles } : null) : null,
      cam: S.camera ? { x: S.camera.position.x, y: S.camera.position.y, z: S.camera.position.z, fov: S.camera.fov, lx: S.cam.lx, ly: S.cam.ly, lz: S.cam.lz, dyn: S.cam.dyn, view: S.cam.view, aspect: S.W / Math.max(1, S.H), pulse: S.cam.pulse || 0 } : null,
      quality: S.quality, userQuality: S.userQuality, qualityEff: S.qualityEff, lowEnd: !!S.lowEnd, autoAdjusted: !!S.autoAdjusted,
      autoReason: S.autoReason || '', autoLevel: S.autoLevel, autoDisabled: !!S.autoDisabled, gpu: S.gpu || '', fps: S.perf.fps || 0,
      shadowMap: !!S.shadowsOn, envMap: !!S.envMap, pMax: S.pMax, dpr: S.dpr, pixelRatio: S.renderer ? S.renderer.getPixelRatio() : 1,
      lights: { key: !!S.keyLight, rim: !!S.rimLight, fill: !!S.fillLight, hero: !!S.heroLight, heroRim: !!S.heroRimLight, bounce: !!S.groundBounce },
      motions: S.stats.motions, pools: S.stats.pools, poolSizes: pools, bossMeshes: S.stats.bossMeshes, bossFeatures: S.stats.bossFeatures, bossIntro: !!S.stats.bossIntro,
      telegraphs: S.teleMeshes.size, memory: S.renderer && S.renderer.info && S.renderer.info.memory ? { geometries: S.renderer.info.memory.geometries, textures: S.renderer.info.memory.textures } : null
    };
  }

  // [v3.2] 보스 페이즈 변화(외형/색) 시 3D 리그 재생성 요청
  function refreshEnemy(id) {
    try {
      const r = S.enemyRigs.get(id);
      if (r) { S.scene.remove(r.root); S.enemyRigs.delete(id); if (!r.isBoss && r.poolKey) { const p = S.enemyRigPool[r.poolKey] || (S.enemyRigPool[r.poolKey] = []); if (p.length < 8) p.push(r); } else disposeObj(r.root); }
    } catch (e) {}
  }
  global.Battle3D = {
    init: init, resize: resize, reset: reset, render: render, getInfo: getInfo, refreshEnemy: refreshEnemy,
    setUserQuality: setUserQuality, autoDisable: autoDisable, forceQuality: forceQuality, applyQuality: applyQuality,
    available: function () { return init(); },
    isActive: function () { return S.supported && S.active; },
    _state: S
  };
})(window);
