/*! ══════════════════════════════════════════════════════════════════════════
   JuGu Reality High v1.0 — High 품질 전용 3D 리얼리티 레이어
   ──────────────────────────────────────────────────────────────────────────
   · High 품질에서만 동작한다(Low/Medium 에서는 아무 것도 만들지 않고 즉시 비활성 → 예산·동작 100% 보존).
   · 외부 HDR/CDN 없이 100% 로컬 절차 생성:
       1) 절차적 환경광(IBL) — 캔버스 등방위 스카이 + 소프트박스 → PMREMGenerator.fromEquirectangular
       2) PBR 마이크로 디테일 — 금속 브러시드 / 무광 그레인 / 플라스틱 페블 절차적 bump + roughness CanvasTexture
       3) 접지 AO 데칼 — 방사형 그라디언트 소프트 섀도(캐릭터·차량 밑)
       4) 림 라이트 밸런스 — 쿨 백라이트 1점 추가(그림자 없음)
       5) 톤매핑·색공간 정합 — ACESFilmic + sRGB + 노출 미세 보정(원래 값 저장 후 Low 전환 시 복원)
   · 사용법:
       var ctl = JGRH.attach(renderer, { THREE: THREE, isHigh: function(){ return quality === 'high'; },
                                         exposure: 1.2, env: { mode: 'auto'|'build'|'off', palette: {...} },
                                         rim: { color: 0x66ccff, intensity: 1.1, pos: [8, 6, -14] },
                                         envBoost: 1.3 });
       ctl.ao(parent, radius, y, opacity)   // 접지 AO 데칼(High 일 때만 표시)
       JGRH.active()                         // 마지막으로 부착된 컨트롤러
   ══════════════════════════════════════════════════════════════════════════ */
(function (global) {
  'use strict';
  if (global.JGRH && global.JGRH.__jgrh) return;

  var CUR = null;
  var VERSION = '1.0.0';

  function cvs(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function hash2(ix, iy, s) { var n = Math.sin(ix * 127.1 + iy * 311.7 + s * 74.7) * 43758.5453; return n - Math.floor(n); }
  function vnoise(u, v, f, seed) {
    var x = u * f, y = v * f, x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
    var sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    var i0 = ((x0 % f) + f) % f, j0 = ((y0 % f) + f) % f, i1 = (i0 + 1) % f, j1 = (j0 + 1) % f;
    var a = hash2(i0, j0, seed), b = hash2(i1, j0, seed), c = hash2(i0, j1, seed), d = hash2(i1, j1, seed);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  }
  function fbm(u, v, f, seed, oct) {
    var s = 0, amp = 0.5, fr = f, norm = 0, o;
    for (o = 0; o < (oct || 3); o++) { s += amp * vnoise(u, v, fr, seed + o * 17); norm += amp; amp *= 0.5; fr *= 2; }
    return s / norm;
  }
  function bake(N, fn) {
    var c = cvs(N, N), g = c.getContext('2d'), im = g.createImageData(N, N), d = im.data, x, y, i, v;
    for (y = 0; y < N; y++) for (x = 0; x < N; x++) {
      i = (y * N + x) * 4; v = fn((x + 0.5) / N, (y + 0.5) / N, x, y);
      v = v < 0 ? 0 : v > 1 ? 1 : v; v = Math.round(v * 255);
      d[i] = v; d[i + 1] = v; d[i + 2] = v; d[i + 3] = 255;
    }
    g.putImageData(im, 0, 0); return c;
  }

  /* ── 절차적 마이크로 텍스처 원본(한 번만 생성) ── */
  var BASE = null;
  function bases() {
    if (BASE) return BASE;
    var N = 256;
    /* 금속 — 브러시드 스트릭(가로 방향 연마 결) */
    var mBump = bake(N, function (u, v) { return 0.5 + 0.30 * (vnoise(u, v, 96, 5) - 0.5) + 0.14 * (vnoise(u, v, 18, 9) - 0.5) + 0.05 * (fbm(u, v, 4, 13, 2) - 0.5); });
    var mRough = bake(N, function (u, v) { return 0.86 + 0.16 * (vnoise(u, v, 72, 21) - 0.5) + 0.08 * (fbm(u, v, 5, 27, 2) - 0.5); });
    /* 무광(코트·천·잔디·고무) — 잔입자 그레인 */
    var gBump = bake(N, function (u, v, x, y) { return 0.5 + 0.26 * (fbm(u, v, 48, 31, 2) - 0.5) + 0.16 * (hash2(x, y, 37) - 0.5) + 0.10 * (fbm(u, v, 6, 41, 2) - 0.5); });
    var gRough = bake(N, function (u, v) { return 0.90 + 0.14 * (fbm(u, v, 36, 51, 2) - 0.5) + 0.08 * (fbm(u, v, 5, 57, 2) - 0.5); });
    /* 플라스틱·피부·도장 — 미세 페블(오렌지필) */
    var pBump = bake(N, function (u, v) { return 0.5 + 0.20 * (fbm(u, v, 64, 61, 2) - 0.5) + 0.08 * (fbm(u, v, 10, 67, 2) - 0.5); });
    var pRough = bake(N, function (u, v) { return 0.93 + 0.10 * (fbm(u, v, 40, 71, 2) - 0.5); });
    BASE = {
      metal: { bump: mBump, rough: mRough },
      matte: { bump: gBump, rough: gRough },
      pebble: { bump: pBump, rough: pRough }
    };
    return BASE;
  }

  /* ── 접지 AO 방사형 그라디언트(검정 알파) ── */
  var AOCANVAS = null;
  function aoCanvas() {
    if (AOCANVAS) return AOCANVAS;
    var c = cvs(128, 128), g = c.getContext('2d');
    var gr = g.createRadialGradient(64, 64, 4, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,0.95)');
    gr.addColorStop(0.38, 'rgba(255,255,255,0.68)');
    gr.addColorStop(0.72, 'rgba(255,255,255,0.22)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    AOCANVAS = c; return c;
  }

  function attach(renderer, opts) {
    opts = opts || {};
    var T = opts.THREE || global.THREE;
    if (!T || !renderer || !renderer.render) return null;
    if (renderer.__jgrh) return renderer.__jgrh;

    var ctl = {
      active: false, scene: null, frames: 0, matCount: 0, envBuilt: 0, rimCount: 0,
      texClones: 0, aoCount: 0, scans: 0, lastError: '', toggles: 0, highFrames: 0,
      scenes: [], mats: [], matDone: null, aoList: [], texCache: {}
    };
    ctl.matDone = new WeakSet();

    var maxAn = 4;
    try { maxAn = Math.min(4, renderer.capabilities.getMaxAnisotropy()); } catch (e0) { }

    function cloneTex(kind, rep) {
      var key = kind + '@' + rep;
      if (ctl.texCache[key]) return ctl.texCache[key];
      var b = bases()[kind];
      function mk(cv) {
        var t = new T.CanvasTexture(cv);
        t.wrapS = t.wrapT = T.RepeatWrapping;
        t.repeat.set(rep, rep);
        t.anisotropy = maxAn;
        if ('colorSpace' in t) t.colorSpace = T.NoColorSpace || '';
        ctl.texClones++;
        return t;
      }
      var entry = { bump: mk(b.bump), rough: mk(b.rough) };
      ctl.texCache[key] = entry; return entry;
    }

    function buildEnv(palette) {
      try {
        var p = palette || {};
        var W = 512, H = 256, c = cvs(W, H), x = c.getContext('2d');
        var gr = x.createLinearGradient(0, 0, 0, H);
        gr.addColorStop(0, p.top || '#0b1730');
        gr.addColorStop(0.42, p.horizon || '#23406e');
        gr.addColorStop(0.52, p.horizon || '#23406e');
        gr.addColorStop(1, p.bottom || '#070a12');
        x.fillStyle = gr; x.fillRect(0, 0, W, H);
        function soft(u, v, rx, ry, hex, a) {
          if (!hex) return;
          var m = /^#?([0-9a-f]{6})$/i.exec(String(hex).trim()); var r = 255, g = 255, b = 255;
          if (m) { r = parseInt(m[1].substr(0, 2), 16); g = parseInt(m[1].substr(2, 2), 16); b = parseInt(m[1].substr(4, 2), 16); }
          x.save(); x.translate(u * W, v * H); x.scale(rx * W, ry * H);
          var rg = x.createRadialGradient(0, 0, 0, 0, 0, 1);
          rg.addColorStop(0, 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')');
          rg.addColorStop(0.45, 'rgba(' + r + ',' + g + ',' + b + ',' + (a * 0.5).toFixed(3) + ')');
          rg.addColorStop(1, 'rgba(' + r + ',' + g + ',' + b + ',0)');
          x.fillStyle = rg; x.beginPath(); x.arc(0, 0, 1, 0, Math.PI * 2); x.fill(); x.restore();
        }
        soft(0.30, 0.20, 0.26, 0.16, p.key || '#fff0d8', 0.95);      /* 키 소프트박스(따뜻) */
        soft(0.74, 0.30, 0.22, 0.14, p.fill || '#7cc4ff', 0.70);     /* 필(쿨) */
        soft(0.50, 0.50, 0.60, 0.05, p.horizon || '#3a5a8a', 0.45);  /* 지평선 산란 */
        soft(0.84, 0.16, 0.12, 0.10, p.accent || '#ff9a5a', 0.35);   /* 액센트 림 */
        var tex = new T.CanvasTexture(c);
        tex.mapping = T.EquirectangularReflectionMapping;
        if (T.SRGBColorSpace && 'colorSpace' in tex) tex.colorSpace = T.SRGBColorSpace;
        var pm = new T.PMREMGenerator(renderer);
        var rt = pm.fromEquirectangular(tex);
        try { pm.dispose(); } catch (e1) { }
        try { tex.dispose(); } catch (e2) { }
        ctl.envBuilt++;
        return rt.texture;
      } catch (e) { ctl.lastError = 'env:' + String(e && e.message || e).slice(0, 80); return null; }
    }

    function classify(m) {
      if (!m || !(m.isMeshStandardMaterial || m.isMeshPhysicalMaterial)) return null;
      if (m.normalMap || m.bumpMap) return null;                          /* 이미 디테일 맵 보유 */
      if (m.transparent && (m.opacity < 0.88 || m.depthWrite === false)) return null; /* 유리·발광 오버레이 제외 */
      if (m.userData && m.userData.__jgrhSkip) return null;
      if (m.color && m.emissive && m.color.getHex() === 0 && m.emissive.getHex() !== 0 && (m.emissiveIntensity || 0) >= 0.7) return null;
      var met = (typeof m.metalness === 'number') ? m.metalness : 0;
      var rgh = (typeof m.roughness === 'number') ? m.roughness : 1;
      if (met >= 0.42 && rgh <= 0.62) return 'metal';
      if (rgh >= 0.72 && met < 0.35) return 'matte';
      return 'pebble';
    }

    function applyOne(mat, geo) {
      if (ctl.matCount >= 900) return;
      if (ctl.matDone.has(mat)) return;
      ctl.matDone.add(mat);
      var kind = classify(mat);
      if (!kind) return;
      if (!geo.boundingSphere) { try { geo.computeBoundingSphere(); } catch (e0) { } }
      var r = (geo.boundingSphere && geo.boundingSphere.radius) || 1;
      if (!(r > 0)) r = 1;
      var rep = Math.max(1, Math.min(56, Math.round(r * (kind === 'metal' ? 0.85 : 0.6))));
      var tx = cloneTex(kind, rep);
      var st = {
        mat: mat, kind: kind, rep: rep,
        bumpMap: mat.bumpMap || null, bumpScale: (typeof mat.bumpScale === 'number') ? mat.bumpScale : 1,
        roughnessMap: mat.roughnessMap || null,
        envMapIntensity: (typeof mat.envMapIntensity === 'number') ? mat.envMapIntensity : null
      };
      mat.bumpMap = tx.bump;
      mat.bumpScale = kind === 'metal' ? 0.016 : kind === 'matte' ? 0.022 : 0.009;
      mat.roughnessMap = tx.rough;
      if (st.envMapIntensity != null) mat.envMapIntensity = st.envMapIntensity * (opts.envBoost || 1.3);
      mat.needsUpdate = true;
      ctl.mats.push(st); ctl.matCount++;
    }

    function scan(scene) {
      ctl.scans++;
      var budget = 1400, visited = 0;
      try {
        scene.traverse(function (o) {
          if (visited > budget || ctl.matCount >= 900) return;
          if (!(o.isMesh || o.isInstancedMesh || o.isSkinnedMesh)) return;
          if (!o.visible && o.isMesh) return;
          var g = o.geometry;
          if (!g || !g.attributes || !g.attributes.uv) return;
          if (o.isInstancedMesh && o.count > 300) return;
          var m = o.material; if (!m) return;
          visited++;
          if (Array.isArray(m)) { for (var i = 0; i < m.length; i++) applyOne(m[i], g); }
          else applyOne(m, g);
        });
      } catch (e) { ctl.lastError = 'scan:' + String(e && e.message || e).slice(0, 80); }
    }

    function ensureScene(scene) {
      if (!scene || !scene.isScene) return;
      if (ctl.scenes.indexOf(scene) >= 0) return;
      ctl.scenes.push(scene);
      var mode = (opts.env && opts.env.mode) || 'off';
      if (mode !== 'off' && !scene.environment) {
        var tex = buildEnv(opts.env && opts.env.palette);
        if (tex) { scene.__jgrhEnv = true; scene.environment = tex; ctl.envTex = tex; }
      }
      if (opts.rim) {
        try {
          var rm = opts.rim;
          var l = new T.DirectionalLight(rm.color != null ? rm.color : 0x7cc8ff, rm.intensity != null ? rm.intensity : 1.0);
          var ps = rm.pos || [8, 6, -12];
          l.position.set(ps[0], ps[1], ps[2]);
          l.name = '__jgrh_rim';
          scene.add(l); ctl.rimCount++;
          scene.__jgrhRim = l;
        } catch (eR) { }
      }
    }

    function restoreMats() {
      for (var i = 0; i < ctl.mats.length; i++) {
        var st = ctl.mats[i], m = st.mat;
        try {
          m.bumpMap = st.bumpMap; m.bumpScale = st.bumpScale; m.roughnessMap = st.roughnessMap;
          if (st.envMapIntensity != null) m.envMapIntensity = st.envMapIntensity;
          m.needsUpdate = true;
        } catch (e0) { }
      }
      ctl.mats = []; ctl.matCount = 0; ctl.matDone = new WeakSet();
    }

    function setActive(hi, scene) {
      if (hi === ctl.active && (!hi || scene === ctl.scene)) { if (hi) ensureScene(scene); return; }
      ctl.toggles++;
      if (hi) {
        ctl.active = true; ctl.scene = scene; ctl.frames = 0;
        try {
          if (opts.exposure != null && ctl.toneOrig == null) {
            ctl.toneOrig = { tm: renderer.toneMapping, exp: renderer.toneMappingExposure, cs: renderer.outputColorSpace };
          }
          if (T.ACESFilmicToneMapping !== undefined) renderer.toneMapping = T.ACESFilmicToneMapping;
          if (T.SRGBColorSpace !== undefined && 'outputColorSpace' in renderer) renderer.outputColorSpace = T.SRGBColorSpace;
          if (opts.exposure != null) renderer.toneMappingExposure = opts.exposure;
        } catch (eT) { }
        ensureScene(scene);
        for (var i = 0; i < ctl.aoList.length; i++) { if (ctl.aoList[i].parent || ctl.aoList[i].__jgrhParent) ctl.aoList[i].visible = true; }
        scan(scene);
      } else {
        ctl.active = false;
        restoreMats();
        for (var j = 0; j < ctl.aoList.length; j++) { try { ctl.aoList[j].visible = false; } catch (e1) { } }
        for (var k = 0; k < ctl.scenes.length; k++) {
          var sc = ctl.scenes[k];
          try { if (sc.__jgrhRim) { sc.remove(sc.__jgrhRim); sc.__jgrhRim = null; ctl.rimCount = Math.max(0, ctl.rimCount - 1); } } catch (e2) { }
          try { if (sc.__jgrhEnv) { sc.environment = null; sc.__jgrhEnv = false; } } catch (e3) { }
        }
        try { if (ctl.envTex && ctl.envTex.dispose) ctl.envTex.dispose(); } catch (e4) { }
        ctl.envTex = null; ctl.scenes = [];
        try {
          if (ctl.toneOrig) {
            renderer.toneMapping = ctl.toneOrig.tm; renderer.toneMappingExposure = ctl.toneOrig.exp;
            if (ctl.toneOrig.cs !== undefined && 'outputColorSpace' in renderer) renderer.outputColorSpace = ctl.toneOrig.cs;
            ctl.toneOrig = null;
          }
        } catch (eT2) { }
        ctl.scene = null;
      }
    }

    function frame(scene) {
      if (!scene || !scene.isScene) return;
      var hi = false;
      try { hi = !!opts.isHigh(); } catch (e0) { hi = false; }
      if (hi !== ctl.active || (hi && scene !== ctl.scene)) setActive(hi, scene);
      if (ctl.active) {
        ctl.frames++; ctl.highFrames++;
        if (ctl.frames === 1 || (ctl.frames % 45) === 0) {
          ensureScene(scene);
          /* 새로 등장한 액터(전투 소환·상대 차량 등)의 재질도 45프레임마다 증분 스캔 */
          if (ctl.matCount < 900) scan(scene);
        }
        if ((ctl.frames % 180) === 0) prune();
      }
    }
    function prune() {
      var keep = [];
      for (var i = 0; i < ctl.aoList.length; i++) { var a = ctl.aoList[i]; if (a.parent || a.__jgrhParent) keep.push(a); }
      ctl.aoList = keep;
    }

    /* 접지 AO 데칼 부착(부모의 자식 → 이동·회전을 따라감). High 일 때만 보인다. */
    ctl.ao = function (parent, radius, y, opacity, len) {
      if (!parent) return null;
      try {
        var geo = new T.PlaneGeometry(1, 1);
        geo.__fxGeo = true;
        var tex = new T.CanvasTexture(aoCanvas());
        if (T.SRGBColorSpace && 'colorSpace' in tex) tex.colorSpace = T.SRGBColorSpace;
        var mat = new T.MeshBasicMaterial({ map: tex, transparent: true, opacity: opacity == null ? 0.56 : opacity, depthWrite: false, color: 0x000000, fog: false, toneMapped: false });
        mat.__fx = true;
        var m = new T.Mesh(geo, mat);
        m.rotation.x = -Math.PI / 2;
        var w = radius * 2, l = (len != null ? len : radius) * 2;
        m.scale.set(w, l, 1);
        m.position.set(0, y == null ? 0.03 : y, 0);
        m.renderOrder = 1;
        m.name = '__jgrh_ao';
        m.visible = ctl.active;
        m.__jgrhParent = parent;
        parent.add(m);
        ctl.aoList.push(m); ctl.aoCount = ctl.aoList.length;
        return m;
      } catch (e) { ctl.lastError = 'ao:' + String(e && e.message || e).slice(0, 80); return null; }
    };

    ctl.state = function () {
      return {
        version: VERSION, active: ctl.active, frames: ctl.frames, highFrames: ctl.highFrames,
        materials: ctl.matCount, scans: ctl.scans, envBuilt: ctl.envBuilt, envActive: !!(ctl.scene && ctl.scene.environment && ctl.scene.__jgrhEnv),
        rimActive: !!(ctl.scene && ctl.scene.__jgrhRim), rimCount: ctl.rimCount, aoCount: ctl.aoList.length,
        texClones: ctl.texClones, toggles: ctl.toggles, exposure: renderer.toneMappingExposure, toneMapping: renderer.toneMapping, err: ctl.lastError
      };
    };

    var origRender = renderer.render;
    renderer.render = function (scene, camera) {
      try { frame(scene); } catch (eF) { ctl.lastError = 'frame:' + String(eF && eF.message || eF).slice(0, 80); }
      return origRender.apply(this, arguments);
    };
    renderer.__jgrh = ctl;
    CUR = ctl;
    return ctl;
  }

  global.JGRH = {
    __jgrh: true, version: VERSION,
    attach: attach,
    active: function () { return CUR; },
    stats: function () { return CUR ? CUR.state() : null; }
  };
})(typeof window !== 'undefined' ? window : this);
