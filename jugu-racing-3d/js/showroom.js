/*! ══════════════════════════════════════════════════════════════════════════
   JuGu Showroom v2.0 — 하이테크 3D 개러지 쇼룸 (2027-01-01 고화질 2차 폴리싱)
   ──────────────────────────────────────────────────────────────────────────
   · 로비/차고 화면의 3D 스테이지(showStage)에만 scissor 렌더 → 나머지 UI 뒤로는 그리지 않음
   · 천장 LED 트러스, 짙은 에폭시 콘크리트 반사 바닥(절차적 PBR + 바닥 마킹),
     텔레메트리 모니터 월(캔버스 텍스처), 타이어 랙·공구 캐비닛·페그보드 소품,
     블루/시안 + 웜 오렌지 림라이트, PMREMGenerator.fromScene 환경맵(High)
   · v2.0: 로우폴리 3D 드라이버 피규어 제거 → 고해상도 투명 전신 스탠딩 일러스트를
     차량 옆 시네마틱 빌보드 레이어로 배치(접지 그림자·액센트 라이트 풀 포함).
     드라이버 선택 시 A/B 레이어 크로스페이드(High/Medium 0.28s, Low 즉시 교체).
   · v2.0: 쇼룸 전용 노출(ACES)·스튜디오 소프트박스 환경맵·배경 디밍으로 차량 곡면 반사 강조.
   · Low/Medium 보호: Low = 그림자 OFF·환경맵 경량·정적 구도·30fps 상한
   · WebGL 실패/2D 폴백에서는 생성되지 않고, CSS 폴백 배경(showroom-hero.webp)이 대신 보인다.
   ══════════════════════════════════════════════════════════════════════════ */
(function (root) {
  'use strict';
  if (root.JGRShowroom && root.JGRShowroom.__jgr) return;

  var VERSION = '2.0.0';

  function cvs(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function rnd(seed) { var s = seed; return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; }

  /* ── 절차적 텍스처 ───────────────────────────────────────────────────── */
  function floorMaps() {
    var N = 1024, c = cvs(N, N), g = c.getContext('2d'), r = rnd(17);
    g.fillStyle = '#0d1119'; g.fillRect(0, 0, N, N);
    /* 에폭시 얼룩·흔적 */
    for (var i = 0; i < 3600; i++) {
      var x = r() * N, y = r() * N, w = 3 + r() * 42, h = 1 + r() * 3;
      var v = 0.02 + r() * 0.07;
      g.fillStyle = 'rgba(' + Math.round(50 + r() * 50) + ',' + Math.round(70 + r() * 55) + ',' + Math.round(100 + r() * 60) + ',' + v.toFixed(3) + ')';
      g.fillRect(x, y, w, h);
    }
    for (var j = 0; j < 26; j++) {
      var px = r() * N, py = r() * N, pr = 40 + r() * 160;
      var rg = g.createRadialGradient(px, py, 2, px, py, pr);
      rg.addColorStop(0, 'rgba(90,130,190,0.055)'); rg.addColorStop(1, 'rgba(90,130,190,0)');
      g.fillStyle = rg; g.fillRect(px - pr, py - pr, pr * 2, pr * 2);
    }
    /* 패널 이음매(2m 격자) */
    for (var k = 0; k <= N; k += 128) {
      g.strokeStyle = 'rgba(0,0,0,0.55)'; g.lineWidth = 3; g.beginPath(); g.moveTo(k, 0); g.lineTo(k, N); g.stroke();
      g.beginPath(); g.moveTo(0, k); g.lineTo(N, k); g.stroke();
      g.strokeStyle = 'rgba(96,128,170,0.22)'; g.lineWidth = 1; g.beginPath(); g.moveTo(k + 2, 0); g.lineTo(k + 2, N); g.stroke();
      g.beginPath(); g.moveTo(0, k + 2); g.lineTo(N, k + 2); g.stroke();
    }
    /* 러프니스: 대부분 매끈(짙은 값) + 줄무늬 */
    var R = cvs(512, 512), rg2 = R.getContext('2d');
    rg2.fillStyle = '#3c3c3c'; rg2.fillRect(0, 0, 512, 512);
    var rr = rnd(23);
    for (var q = 0; q < 500; q++) {
      var vv = 42 + Math.floor(rr() * 66);
      rg2.fillStyle = 'rgba(' + vv + ',' + vv + ',' + vv + ',0.55)';
      rg2.fillRect(rr() * 512, rr() * 512, 10 + rr() * 90, 1 + rr() * 4);
    }
    return { color: c, rough: R };
  }

  function wallCanvas() {
    var N = 512, c = cvs(N, N), g = c.getContext('2d'), r = rnd(31);
    var gr = g.createLinearGradient(0, 0, 0, N); gr.addColorStop(0, '#141a26'); gr.addColorStop(1, '#0b0f17');
    g.fillStyle = gr; g.fillRect(0, 0, N, N);
    for (var i = 0; i < 1400; i++) { g.fillStyle = 'rgba(120,150,200,' + (r() * 0.035).toFixed(3) + ')'; g.fillRect(r() * N, r() * N, 1 + r() * 20, 1); }
    g.strokeStyle = 'rgba(0,0,0,0.6)'; g.lineWidth = 4;
    for (var x = 0; x <= N; x += 128) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, N); g.stroke(); }
    g.strokeStyle = 'rgba(110,140,190,0.16)'; g.lineWidth = 1.5;
    for (var x2 = 4; x2 <= N; x2 += 128) { g.beginPath(); g.moveTo(x2, 0); g.lineTo(x2, N); g.stroke(); }
    g.strokeStyle = 'rgba(0,0,0,0.55)'; g.lineWidth = 3;
    for (var y = 0; y <= N; y += 170) { g.beginPath(); g.moveTo(0, y); g.lineTo(N, y); g.stroke(); }
    /* 리벳 */
    g.fillStyle = 'rgba(140,165,205,0.35)';
    for (var yy = 18; yy < N; yy += 128) for (var xx = 18; xx < N; xx += 128) { g.beginPath(); g.arc(xx, yy, 2.4, 0, 6.3); g.fill(); }
    return c;
  }

  function telemetryCanvas(kind) {
    var W = 1024, H = 512, c = cvs(W, H), g = c.getContext('2d'), r = rnd(kind === 'main' ? 41 : kind === 'side' ? 47 : 53);
    /* 배경: 딥 네이비 디스플레이 */
    var bg = g.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#07131f'); bg.addColorStop(1, '#0a1a2c');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(70,180,220,0.09)'; g.lineWidth = 1;
    for (var gx = 0; gx < W; gx += 32) { g.beginPath(); g.moveTo(gx, 0); g.lineTo(gx, H); g.stroke(); }
    for (var gy = 0; gy < H; gy += 32) { g.beginPath(); g.moveTo(0, gy); g.lineTo(W, gy); g.stroke(); }
    var cyan = '#45e0ff', cyan2 = '#2b8fd8', orange = '#ff8a3a', gold = '#ffc233', text = '#bfe9ff';
    g.textBaseline = 'top';
    if (kind === 'main') {
      /* 좌측: 하이퍼카 실루엣 와이어프레임 */
      g.strokeStyle = cyan; g.lineWidth = 3; g.shadowColor = cyan; g.shadowBlur = 10;
      g.beginPath();
      g.moveTo(70, 360); g.lineTo(120, 330); g.quadraticCurveTo(180, 280, 270, 268); g.lineTo(340, 220);
      g.quadraticCurveTo(430, 190, 540, 210); g.lineTo(650, 255); g.quadraticCurveTo(760, 275, 830, 320); g.lineTo(870, 360);
      g.closePath(); g.stroke();
      g.beginPath(); g.arc(230, 360, 42, 0, 6.3); g.stroke(); g.beginPath(); g.arc(700, 360, 42, 0, 6.3); g.stroke();
      g.beginPath(); g.arc(230, 360, 20, 0, 6.3); g.stroke(); g.beginPath(); g.arc(700, 360, 20, 0, 6.3); g.stroke();
      g.beginPath(); g.moveTo(340, 220); g.lineTo(290, 255); g.moveTo(540, 210); g.lineTo(650, 255); g.stroke();
      g.shadowBlur = 0;
      /* 우측: 게이지 + 바 차트 */
      g.strokeStyle = 'rgba(69,224,255,0.35)'; g.lineWidth = 10; g.beginPath(); g.arc(850, 150, 86, Math.PI * 0.8, Math.PI * 0.8 + Math.PI * 1.35); g.stroke();
      g.strokeStyle = orange; g.lineWidth = 10; g.beginPath(); g.arc(850, 150, 86, Math.PI * 0.8, Math.PI * 0.8 + Math.PI * 0.95); g.stroke();
      g.fillStyle = text; g.font = 'bold 46px sans-serif'; g.fillText('86%', 800, 120);
      g.font = 'bold 15px sans-serif'; g.fillStyle = cyan2; g.fillText('THROTTLE', 806, 175);
      for (var b = 0; b < 22; b++) {
        var bh = 18 + r() * 120;
        g.fillStyle = b % 5 === 4 ? orange : (b < 11 ? cyan2 : cyan);
        g.fillRect(560 + b * 19, 430 - bh, 12, bh);
      }
      g.fillStyle = cyan2; g.font = 'bold 14px sans-serif'; g.fillText('TORQUE / RPM TRACE', 560, 444);
    } else if (kind === 'side') {
      g.strokeStyle = cyan; g.lineWidth = 2.5; g.shadowColor = cyan; g.shadowBlur = 8;
      g.beginPath();
      for (var t = 0; t <= 90; t++) {
        var xx = 40 + t / 90 * (W - 80), yy = H * 0.55 + Math.sin(t * 0.28) * 46 + Math.sin(t * 0.71) * 22 + (r() - 0.5) * 8;
        if (t === 0) g.moveTo(xx, yy); else g.lineTo(xx, yy);
      }
      g.stroke(); g.shadowBlur = 0;
      g.strokeStyle = 'rgba(255,138,58,0.75)'; g.lineWidth = 2;
      g.beginPath();
      for (var t2 = 0; t2 <= 60; t2++) { var xx2 = 40 + t2 / 60 * (W - 80), yy2 = H * 0.28 + Math.cos(t2 * 0.42) * 26; if (t2 === 0) g.moveTo(xx2, yy2); else g.lineTo(xx2, yy2); }
      g.stroke();
    } else {
      /* small: 숫자 타일 그리드 */
      var labels = ['SPD', 'RPM', 'BOOST', 'G-FORCE', 'TEMP', 'FUEL', 'LAP', 'DELTA'];
      for (var i = 0; i < 8; i++) {
        var col = i % 4, row = (i / 4) | 0;
        var x0 = 28 + col * 245, y0 = 30 + row * 220;
        g.fillStyle = 'rgba(20,48,78,0.85)'; g.fillRect(x0, y0, 225, 190);
        g.strokeStyle = 'rgba(69,224,255,0.45)'; g.lineWidth = 2; g.strokeRect(x0, y0, 225, 190);
        g.fillStyle = cyan2; g.font = 'bold 16px sans-serif'; g.fillText(labels[i], x0 + 16, y0 + 14);
        g.fillStyle = i % 3 === 1 ? orange : cyan; g.font = 'bold 54px sans-serif';
        g.fillText(String(Math.round((i % 3 === 0 ? 60 + r() * 260 : 1 + r() * 9) * 10) / 10), x0 + 16, y0 + 62);
      }
    }
    return c;
  }

  function pegboardCanvas() {
    var W = 512, H = 256, c = cvs(W, H), g = c.getContext('2d'), r = rnd(61);
    g.fillStyle = '#141a23'; g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(120,150,190,0.18)';
    for (var y = 12; y < H; y += 20) for (var x = 12; x < W; x += 20) { g.beginPath(); g.arc(x, y, 1.6, 0, 6.3); g.fill(); }
    g.strokeStyle = '#aeb9c9'; g.lineWidth = 5; g.lineCap = 'round';
    function wrench(x, y, l, ang) {
      g.save(); g.translate(x, y); g.rotate(ang);
      g.beginPath(); g.moveTo(0, 0); g.lineTo(l, 0); g.stroke();
      g.beginPath(); g.arc(0, 0, 9, 0, 6.3); g.stroke();
      g.beginPath(); g.arc(l, 0, 11, 0.4, 5.9); g.stroke();
      g.restore();
    }
    for (var i = 0; i < 5; i++) wrench(34 + i * 22, 40 + i * 6, 96 + i * 12, Math.PI / 2 - 0.06 + r() * 0.1);
    wrench(200, 60, 120, 0.08); wrench(200, 110, 100, -0.06); wrench(200, 160, 140, 0.02);
    g.strokeStyle = '#8b96a8'; g.lineWidth = 4;
    for (var j = 0; j < 4; j++) { g.beginPath(); g.moveTo(370 + j * 26, 40); g.lineTo(370 + j * 26, 120 + j * 14); g.stroke(); g.beginPath(); g.arc(370 + j * 26, 36, 7, 0, 6.3); g.stroke(); }
    g.fillStyle = '#ff8a3a'; g.fillRect(360, 185, 110, 34);
    g.fillStyle = '#132030'; g.font = 'bold 18px sans-serif'; g.fillText('JGR TOOLS', 370, 193);
    return c;
  }

  function signCanvas() {
    var W = 1024, H = 160, c = cvs(W, H), g = c.getContext('2d');
    g.clearRect(0, 0, W, H);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = '#35d6ff'; g.shadowBlur = 26;
    g.fillStyle = '#e8fbff'; g.font = '900 76px sans-serif';
    g.fillText('JuGu RACING 3D', W / 2, 62);
    g.shadowColor = '#ff8a3a'; g.shadowBlur = 14;
    g.fillStyle = '#ffb066'; g.font = '800 30px sans-serif';
    g.fillText('H Y P E R   G A R A G E', W / 2, 126);
    return c;
  }

  function cabinetCanvas() {
    var W = 512, H = 256, c = cvs(W, H), g = c.getContext('2d');
    var gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#7a2226'); gr.addColorStop(1, '#4b1215');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    for (var row = 0; row < 5; row++) {
      var y = 8 + row * 49;
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, y + 44, W, 4);
      g.fillStyle = 'rgba(255,255,255,0.07)'; g.fillRect(0, y, W, 2);
      for (var col = 0; col < 3; col++) {
        g.fillStyle = '#c9ced6'; g.fillRect(48 + col * 160, y + 20, 84, 7);
      }
    }
    g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 6; g.strokeRect(2, 2, W - 4, H - 4);
    return c;
  }

  function rimCanvas() {
    var N = 256, c = cvs(N, N), g = c.getContext('2d'), cx = N / 2;
    g.fillStyle = '#0b0d12'; g.fillRect(0, 0, N, N);
    var rg = g.createRadialGradient(cx, cx, 10, cx, cx, 128);
    rg.addColorStop(0, '#2a2f38'); rg.addColorStop(0.32, '#556070'); rg.addColorStop(0.42, '#2f3540'); rg.addColorStop(0.7, '#14171d'); rg.addColorStop(1, '#0b0c10');
    g.fillStyle = rg; g.beginPath(); g.arc(cx, cx, 128, 0, 6.3); g.fill();
    g.strokeStyle = '#aeb8c8'; g.lineWidth = 7;
    for (var i = 0; i < 10; i++) { var a = i / 10 * Math.PI * 2; g.beginPath(); g.moveTo(cx + Math.cos(a) * 18, cx + Math.sin(a) * 18); g.lineTo(cx + Math.cos(a + 0.12) * 96, cx + Math.sin(a + 0.12) * 96); g.stroke(); g.beginPath(); g.moveTo(cx + Math.cos(a) * 18, cx + Math.sin(a) * 18); g.lineTo(cx + Math.cos(a - 0.12) * 96, cx + Math.sin(a - 0.12) * 96); g.stroke(); }
    g.strokeStyle = '#35e6ff'; g.lineWidth = 4; g.shadowColor = '#35e6ff'; g.shadowBlur = 10; g.beginPath(); g.arc(cx, cx, 104, 0, 6.3); g.stroke(); g.shadowBlur = 0;
    g.fillStyle = '#e8ecf4'; g.beginPath(); g.arc(cx, cx, 16, 0, 6.3); g.fill();
    return c;
  }

  /* ── 쇼룸 생성 ───────────────────────────────────────────────────────── */
  function create(THREE, renderer, opts) {
    opts = opts || {};
    var Cars = root.JGRCars, Drivers = root.JGRDrivers;
    if (!THREE || !renderer || !Cars) return null;

    var S = {
      quality: opts.quality || 'high', key: '', visible: true, active: true,
      car: null, driverObj: null, wheels: [], ownGeos: [], ownMats: [], ownTex: [],
      envHigh: null, envLow: null, lastRender: 0, frames: 0, renders: 0, t0: (typeof performance !== 'undefined' ? performance.now() : Date.now()), damp: 0,
      stand: { layers: [], active: 0, curId: null, tex: {}, loading: {}, fades: 0, pending: null, heroH: 1.75, baseY: 0.086, pos: [-1.98, 0.086, 1.78] },
      exposure: { high: 1.16, medium: 1.08, low: 1.00 }
    };

    var scene = new THREE.Scene();
    scene.background = new THREE.Color(0x05070d);
    scene.fog = new THREE.Fog(0x05070d, 13, 36);
    var camera = new THREE.PerspectiveCamera(34, 16 / 9, 0.1, 120);
    var target = new THREE.Vector3(-0.22, 0.70, 0.12);
    var camDir = new THREE.Vector3(0.50, 0.235, 0.835).normalize();

    var carHolder = new THREE.Group(); scene.add(carHolder);
    var driverHolder = new THREE.Group(); scene.add(driverHolder);
    var staticGroup = new THREE.Group(); scene.add(staticGroup);

    function regTex(cv, srgb) {
      var t = new THREE.CanvasTexture(cv);
      if (srgb !== false && THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      S.ownTex.push(t); return t;
    }
    function regMat(m) { S.ownMats.push(m); return m; }
    function regGeo(g) { S.ownGeos.push(g); return g; }
    function mesh(geo, mat, x, y, z, rx, ry, rz, parent) {
      var m = new THREE.Mesh(geo, mat);
      m.position.set(x || 0, y || 0, z || 0);
      if (rx) m.rotation.x = rx; if (ry) m.rotation.y = ry; if (rz) m.rotation.z = rz;
      (parent || staticGroup).add(m); return m;
    }

    /* ── 드라이버 전신 스탠딩 빌보드(투명 WebP) + 접지 그림자 + 액센트 라이트 풀 ── */
    var standCfg = S.stand;
    function standAsset(id) {
      if (root.JGRDrivers && root.JGRDrivers.stand) return root.JGRDrivers.stand(id);
      return './assets/drivers/stand/' + id + '.webp';
    }
    function standDef(id) { return (root.JGRDrivers && root.JGRDrivers.get) ? root.JGRDrivers.get(id) : { id: id || 'luna', height: 1.75, accent: '#8f7cff' }; }
    var standLoader = new THREE.TextureLoader();
    var standMaxAn = 4; try { standMaxAn = Math.min(8, renderer.capabilities.getMaxAnisotropy()); } catch (eAn) { }
    function makeStandLayer() {
      var mat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, opacity: 0, color: 0xf4f7ff, side: THREE.DoubleSide, fog: false });
      mat.__fx = true; mat.userData.__jgrhSkip = true;
      var geo = new THREE.PlaneGeometry(1, 1); S.ownGeos.push(geo);
      var m = new THREE.Mesh(geo, mat);
      m.visible = false; m.renderOrder = 5; m.frustumCulled = false;
      driverHolder.add(m);
      return { mesh: m, mat: mat, id: null, op: 0, target: 0 };
    }
    var standLayers = [makeStandLayer(), makeStandLayer()];
    standCfg.layers = standLayers;
    var footShadowTex = (function () {
      var c = cvs(128, 128), g = c.getContext('2d');
      var rg = g.createRadialGradient(64, 64, 4, 64, 64, 64);
      rg.addColorStop(0, 'rgba(0,0,0,0.92)'); rg.addColorStop(0.45, 'rgba(0,0,0,0.55)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = rg; g.fillRect(0, 0, 128, 128);
      var t = new THREE.CanvasTexture(c); S.ownTex.push(t); return t;
    })();
    var footShadowGeo = new THREE.PlaneGeometry(1, 1); S.ownGeos.push(footShadowGeo);
    var footShadowMat = new THREE.MeshBasicMaterial({ map: footShadowTex, transparent: true, opacity: 0.8, depthWrite: false, toneMapped: false, fog: false }); S.ownMats.push(footShadowMat);
    var footShadow = new THREE.Mesh(footShadowGeo, footShadowMat);
    footShadow.rotation.x = -Math.PI / 2; footShadow.renderOrder = 2; footShadow.position.set(standCfg.pos[0], 0.0875, standCfg.pos[2]);
    footShadow.scale.set(0.78, 0.46, 1); driverHolder.add(footShadow);
    var footPoolTex = (function () {
      var c = cvs(128, 128), g = c.getContext('2d'); var rg = g.createRadialGradient(64, 64, 2, 64, 64, 64);
      rg.addColorStop(0, 'rgba(255,255,255,0.7)'); rg.addColorStop(0.5, 'rgba(255,255,255,0.2)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = rg; g.fillRect(0, 0, 128, 128);
      var t = new THREE.CanvasTexture(c); S.ownTex.push(t); return t;
    })();
    var footPoolGeo = new THREE.PlaneGeometry(1, 1); S.ownGeos.push(footPoolGeo);
    var footPoolMat = new THREE.MeshBasicMaterial({ map: footPoolTex, transparent: true, opacity: 0.26, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false, color: 0x8f7cff }); S.ownMats.push(footPoolMat);
    var footPool = new THREE.Mesh(footPoolGeo, footPoolMat);
    footPool.rotation.x = -Math.PI / 2; footPool.renderOrder = 1; footPool.position.set(standCfg.pos[0], 0.088, standCfg.pos[2]); footPool.scale.set(2.3, 1.25, 1); driverHolder.add(footPool);

    /* file:// 오프라인에서는 외부 이미지 WebGL 텍스처 업로드가 CORS 로 차단 → 빌보드 생략(콘솔 에러 0) */
    standCfg.disabled = !!(root.location && root.location.protocol === 'file:');
    function standTexture(id) {
      if (standCfg.disabled) return null;
      if (standCfg.tex[id]) return standCfg.tex[id];
      if (standCfg.loading[id]) return null;
      standCfg.loading[id] = true;
      try {
        standLoader.load(standAsset(id), function (tx) {
          try { if (THREE.SRGBColorSpace) tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = standMaxAn; tx.generateMipmaps = true; tx.minFilter = THREE.LinearMipmapLinearFilter; tx.magFilter = THREE.LinearFilter; tx.needsUpdate = true; } catch (eT) { }
          standCfg.tex[id] = tx; standCfg.loading[id] = false; standCfg.loaded = (standCfg.loaded || 0) + 1;
          if (standCfg.pending === id) { try { applyStand(id); } catch (eA) { } }
          S.needRender = true;
        }, undefined, function () { standCfg.loading[id] = false; standCfg.loadErr = (standCfg.loadErr || 0) + 1; });
      } catch (eL) { standCfg.loading[id] = false; standCfg.loadErr = (standCfg.loadErr || 0) + 1; }
      return null;
    }

    function applyStand(id, instant) {
      id = id || 'luna';
      if (standCfg.appliedId === id) { standCfg.pending = null; standCfg.curId = id; return; }
      if (standCfg.disabled) { standCfg.appliedId = id; standCfg.curId = id; standCfg.pending = null; return; }
      var tx = standTexture(id);
      if (!tx) { standCfg.pending = id; standCfg.curId = id; S.needRender = true; return; }
      standCfg.appliedId = id;
      standCfg.pending = null;
      var d = standDef(id);
      var h = d.height || 1.75;
      var img = tx.image || {};
      var aspect = (img.width && img.height) ? (img.width / img.height) : 0.36;
      var from = standLayers[standCfg.active], to = standLayers[1 - standCfg.active];
      to.id = id; to.mat.map = tx; to.mat.needsUpdate = true;
      to.mesh.scale.set(h * aspect, h, 1);
      to.mesh.position.set(standCfg.pos[0], standCfg.pos[1] + h * 0.5 + 0.001, standCfg.pos[2]);
      to.mesh.visible = true;
      var lowQ = (S.quality === 'low');
      if (lowQ || instant) { to.op = 1; to.target = 1; from.op = 0; from.target = 0; from.mesh.visible = false; }
      else { to.op = 0; to.target = 1; from.target = 0; }
      to.mat.opacity = to.op; from.mat.opacity = from.op;
      standCfg.active = 1 - standCfg.active;
      standCfg.curId = id; standCfg.fades++;
      footShadow.scale.set(Math.min(0.95, h * 0.46), Math.min(0.55, h * 0.27), 1);
      try { footPoolMat.color.set(d.accent || '#8f7cff'); } catch (ec) { }
      S.needRender = true;
    }

    function standFaceCamera() {
      var cx = camera.position.x, cz = camera.position.z;
      for (var i = 0; i < standLayers.length; i++) {
        var m = standLayers[i].mesh;
        if (!m.visible) continue;
        m.rotation.y = Math.atan2(cx - standCfg.pos[0], cz - standCfg.pos[2]);
      }
    }

    /* ── 바닥 & 마킹 ── */
    var fm = floorMaps();
    var floorTex = regTex(fm.color); floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(4, 4);
    var floorRough = regTex(fm.rough, false); floorRough.wrapS = floorRough.wrapT = THREE.RepeatWrapping; floorRough.repeat.set(4, 4);
    var floorMat = regMat(new THREE.MeshPhysicalMaterial({
      map: floorTex, roughnessMap: floorRough, roughness: 0.95, metalness: 0.62,
      clearcoat: 0.75, clearcoatRoughness: 0.14, envMapIntensity: 1.25, color: 0xdfe8f5
    }));
    var floor = mesh(regGeo(new THREE.PlaneGeometry(44, 44)), floorMat, 0, 0, -2, -Math.PI / 2, 0, 0);
    floor.receiveShadow = true;

    /* 바닥 마킹(베이 라인) */
    var markMat = regMat(new THREE.MeshBasicMaterial({ color: 0xbfd0e6, transparent: true, opacity: 0.5, depthWrite: false, toneMapped: false }));
    var markMat2 = regMat(new THREE.MeshBasicMaterial({ color: 0xffa53a, transparent: true, opacity: 0.8, depthWrite: false, toneMapped: false }));
    function stripe(mat, w, d, x, z, ry) {
      var m = mesh(regGeo(new THREE.PlaneGeometry(w, d)), mat, x, 0.008, z, -Math.PI / 2, 0, ry || 0);
      m.renderOrder = 1; m.receiveShadow = false; return m;
    }
    stripe(markMat, 0.10, 7.4, -3.45, 0.4, 0.06); stripe(markMat, 0.10, 7.4, 3.35, 0.4, -0.06);
    stripe(markMat, 6.6, 0.10, -0.05, 4.05); stripe(markMat, 6.6, 0.10, -0.05, -3.25);
    /* 코너 해저드 브래킷(오렌지) */
    stripe(markMat2, 0.8, 0.12, -3.05, 3.62, 0); stripe(markMat2, 0.12, 0.8, -3.42, 3.25, 0);
    stripe(markMat2, 0.8, 0.12, 2.95, 3.62, 0); stripe(markMat2, 0.12, 0.8, 3.32, 3.25, 0);
    stripe(markMat2, 0.8, 0.12, -3.05, -2.84, 0); stripe(markMat2, 0.8, 0.12, 2.95, -2.84, 0);
    /* 통로 라인 */
    stripe(markMat, 14, 0.08, 0, 5.4);

    /* ── 턴테이블 ── */
    var discMat = regMat(new THREE.MeshPhysicalMaterial({ color: 0x141a24, metalness: 0.85, roughness: 0.28, clearcoat: 0.6, clearcoatRoughness: 0.15, envMapIntensity: 1.2 }));
    var disc = mesh(regGeo(new THREE.CylinderGeometry(3.6, 3.72, 0.08, 72)), discMat, 0, 0.04, 0);
    disc.receiveShadow = true;
    var ringCyanMat = regMat(new THREE.MeshBasicMaterial({ color: 0x35e6ff, toneMapped: false }));
    var ringOrangeMat = regMat(new THREE.MeshBasicMaterial({ color: 0xff7a2a, toneMapped: false }));
    mesh(regGeo(new THREE.TorusGeometry(3.6, 0.022, 6, 96)), ringCyanMat, 0, 0.085, 0, Math.PI / 2, 0, 0);
    mesh(regGeo(new THREE.TorusGeometry(3.7, 0.014, 6, 96, Math.PI * 0.85)), ringOrangeMat, 0, 0.02, 0, Math.PI / 2, 0, 2.2);

    /* 접지 AO 데칼(차량 아래) */
    var aoCv = cvs(128, 128), ag = aoCv.getContext('2d');
    var agr = ag.createRadialGradient(64, 64, 6, 64, 64, 64);
    agr.addColorStop(0, 'rgba(0,0,0,0.85)'); agr.addColorStop(0.55, 'rgba(0,0,0,0.45)'); agr.addColorStop(1, 'rgba(0,0,0,0)');
    ag.fillStyle = agr; ag.fillRect(0, 0, 128, 128);
    var aoMat = regMat(new THREE.MeshBasicMaterial({ map: regTex(aoCv), transparent: true, opacity: 0.72, depthWrite: false, toneMapped: false }));
    var aoPlane = mesh(regGeo(new THREE.PlaneGeometry(3.4, 6.0)), aoMat, 0, 0.092, 0, -Math.PI / 2, 0, 0, carHolder);
    aoPlane.renderOrder = 2;

    /* ── 벽 · 기둥 · 천장 ── */
    var wallTex = regTex(wallCanvas()); wallTex.wrapS = wallTex.wrapT = THREE.RepeatWrapping; wallTex.repeat.set(4, 2);
    var wallMat = regMat(new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.55, metalness: 0.42, envMapIntensity: 0.6, color: 0xa6b0be }));
    var wallBack = mesh(regGeo(new THREE.BoxGeometry(32, 7.4, 0.5)), wallMat, 0, 3.7, -8.4);
    wallBack.receiveShadow = true;
    var wallL = mesh(regGeo(new THREE.BoxGeometry(0.5, 7.4, 22)), wallMat, -11.5, 3.7, -2);
    var ceilMat = regMat(new THREE.MeshStandardMaterial({ color: 0x070a10, roughness: 0.85, metalness: 0.2 }));
    mesh(regGeo(new THREE.BoxGeometry(34, 0.3, 24)), ceilMat, 0, 7.45, -2);
    /* 벽 베이스보드 */
    mesh(regGeo(new THREE.BoxGeometry(32, 0.5, 0.16)), regMat(new THREE.MeshStandardMaterial({ color: 0x0b0f16, roughness: 0.5, metalness: 0.5 })), 0, 0.25, -8.08);
    /* 기둥 2개 + 수직 네온 스트립 */
    var pillarMat = regMat(new THREE.MeshStandardMaterial({ color: 0x11161f, roughness: 0.45, metalness: 0.6 }));
    mesh(regGeo(new THREE.BoxGeometry(0.75, 7.4, 0.75)), pillarMat, -8.3, 3.7, -7.75);
    mesh(regGeo(new THREE.BoxGeometry(0.75, 7.4, 0.75)), pillarMat, 8.6, 3.7, -7.75);
    mesh(regGeo(new THREE.BoxGeometry(0.06, 4.6, 0.06)), ringCyanMat, -7.9, 3.6, -7.8);
    mesh(regGeo(new THREE.BoxGeometry(0.06, 4.6, 0.06)), ringOrangeMat, 8.2, 3.6, -7.8);

    /* ── 텔레메트리 모니터 월 ── */
    var monFrameMat = regMat(new THREE.MeshStandardMaterial({ color: 0x0a0d13, roughness: 0.4, metalness: 0.55 }));
    function monitor(kind, w, h, x, y, z, ry) {
      var grp = new THREE.Group(); grp.position.set(x, y, z); if (ry) grp.rotation.y = ry; staticGroup.add(grp);
      mesh(regGeo(new THREE.BoxGeometry(w + 0.12, h + 0.12, 0.08)), monFrameMat, 0, 0, -0.045, 0, 0, 0, grp);
      var t = regTex(telemetryCanvas(kind));
      var mat = regMat(new THREE.MeshBasicMaterial({ map: t, toneMapped: false, color: 0x8ea3b8 }));
      mat.userData.__jgrhSkip = true;
      mesh(regGeo(new THREE.PlaneGeometry(w, h)), mat, 0, 0, 0.002, 0, 0, 0, grp);
      return grp;
    }
    monitor('main', 2.4, 1.2, -0.85, 3.35, -8.05);
    monitor('side', 1.25, 0.70, -2.85, 3.62, -8.03);
    monitor('side', 1.15, 0.64, 1.05, 3.72, -8.03);
    monitor('grid', 1.22, 0.62, -1.35, 2.42, -8.03);
    monitor('grid', 1.18, 0.60, 0.45, 2.40, -8.03);
    /* 스크린 광 확산(블룸 대용) */
    var glowT = regTex((function () { var c = cvs(128, 128), g = c.getContext('2d'); var rg = g.createRadialGradient(64, 64, 2, 64, 64, 64); rg.addColorStop(0, 'rgba(80,200,255,0.8)'); rg.addColorStop(1, 'rgba(80,200,255,0)'); g.fillStyle = rg; g.fillRect(0, 0, 128, 128); return c; })());
    var screenGlow = regMat(new THREE.MeshBasicMaterial({ map: glowT, transparent: true, opacity: 0.14, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    screenGlow.__jgrhSkip = true;
    mesh(regGeo(new THREE.PlaneGeometry(6.6, 3.4)), screenGlow, -0.8, 3.15, -8.02);

    /* 네온 사인 */
    var signTex = regTex(signCanvas());
    var signMat = regMat(new THREE.MeshBasicMaterial({ map: signTex, transparent: true, opacity: 0.82, toneMapped: false, color: 0xc4d4e4 }));
    signMat.userData.__jgrhSkip = true;
    mesh(regGeo(new THREE.PlaneGeometry(2.95, 0.47)), signMat, -5.45, 3.5, -8.0);

    /* ── 페그보드 + 공구 캐비닛(좌측) ── */
    var pegTex = regTex(pegboardCanvas());
    var pegMat = regMat(new THREE.MeshStandardMaterial({ map: pegTex, roughness: 0.6, metalness: 0.35, color: 0x8e98a4 }));
    mesh(regGeo(new THREE.PlaneGeometry(2.7, 1.35)), pegMat, -5.55, 2.35, -8.13);
    var cabTex = regTex(cabinetCanvas());
    var cabMat = regMat(new THREE.MeshStandardMaterial({ map: cabTex, roughness: 0.42, metalness: 0.45, color: 0x878d97 }));
    var cab = mesh(regGeo(new THREE.BoxGeometry(2.7, 1.15, 0.85)), cabMat, -5.55, 0.575, -7.3);
    cab.castShadow = false;
    mesh(regGeo(new THREE.BoxGeometry(2.8, 0.06, 0.95)), regMat(new THREE.MeshStandardMaterial({ color: 0x1a1e26, roughness: 0.35, metalness: 0.7 })), -5.55, 1.18, -7.3);
    /* 캐비닛 위 소품(툴박스) */
    mesh(regGeo(new THREE.BoxGeometry(0.75, 0.28, 0.4)), regMat(new THREE.MeshStandardMaterial({ color: 0xc23a1e, roughness: 0.5, metalness: 0.35 })), -6.1, 1.35, -7.3);
    mesh(regGeo(new THREE.BoxGeometry(0.6, 0.22, 0.35)), regMat(new THREE.MeshStandardMaterial({ color: 0x1b2028, roughness: 0.5, metalness: 0.4 })), -5.0, 1.32, -7.3);

    /* ── 타이어 랙 & 타이어 스택 ── */
    var tireMat = regMat(new THREE.MeshStandardMaterial({ color: 0x0d0e11, roughness: 0.92, metalness: 0.0, envMapIntensity: 0.5 }));
    var rackMat = regMat(new THREE.MeshStandardMaterial({ color: 0x28303c, roughness: 0.42, metalness: 0.75 }));
    var tireGeo = regGeo(new THREE.TorusGeometry(0.27, 0.115, 8, 20));
    var rack = [];
    function rackBar(w, h, d, x, y, z) { return mesh(regGeo(new THREE.BoxGeometry(w, h, d)), rackMat, x, y, z); }
    rackBar(0.10, 3.0, 0.10, 3.5, 1.5, -7.85); rackBar(0.10, 3.0, 0.10, 7.3, 1.5, -7.85);
    rackBar(0.06, 0.06, 1.1, 3.5, 0.55, -7.35); rackBar(0.06, 0.06, 1.1, 7.3, 0.55, -7.35);
    rackBar(4.0, 0.07, 1.0, 5.4, 1.22, -7.35); rackBar(4.0, 0.07, 1.0, 5.4, 2.10, -7.35); rackBar(4.0, 0.07, 1.0, 5.4, 2.98, -7.35);
    for (var rci = 0; rci < 3; rci++) for (var rr2 = 0; rr2 < 3; rr2++) {
      var tm = mesh(tireGeo, tireMat, 3.95 + rci * 0.95, 1.55 + rr2 * 0.88, -7.28, 0, 0, 0);
      tm.castShadow = false;
    }
    /* 바닥 타이어 스택(우측 전경) */
    for (var st = 0; st < 3; st++) { var t1 = mesh(tireGeo, tireMat, 4.55, 0.14 + st * 0.24, 1.75, Math.PI / 2, 0, 0); t1.castShadow = true; }
    for (var st2 = 0; st2 < 2; st2++) { var t2 = mesh(tireGeo, tireMat, 5.35, 0.14 + st2 * 0.24, 0.75, Math.PI / 2, 0, 0); t2.castShadow = true; }
    /* 비스듬히 기댄 타이어 */
    mesh(tireGeo, tireMat, 3.86, 0.36, 2.45, Math.PI / 2 - 0.35, 0.3, 0.1);

    /* ── 천장 트러스 + LED 바(InstancedMesh) ── */
    var instMat = regMat(new THREE.MeshStandardMaterial({ color: 0x2b3344, roughness: 0.45, metalness: 0.78, envMapIntensity: 0.7 }));
    var instList = [];
    function seg(x, y, z, sx, sy, sz, rx, ry, rz) { instList.push({ x: x, y: y, z: z, sx: sx, sy: sy, sz: sz, rx: rx || 0, ry: ry || 0, rz: rz || 0 }); }
    var trussZ = [-5.6, -0.4, 4.8];
    for (var ti = 0; ti < trussZ.length; ti++) {
      var tz = trussZ[ti], y0 = 6.45, y1 = 6.95, lenT = 25, x0 = -12.5;
      seg(0, y1, tz, lenT, 0.11, 0.11);
      seg(0, y0, tz - 0.36, lenT, 0.09, 0.09); seg(0, y0, tz + 0.36, lenT, 0.09, 0.09);
      var step = 1.15, diagLen = Math.sqrt(0.36 * 0.36 + (y1 - y0) * (y1 - y0));
      var ang = Math.atan2(y1 - y0, 0.36);
      for (var xd = x0; xd < x0 + lenT; xd += step) {
        seg(xd, (y0 + y1) / 2, tz - 0.18, 0.055, diagLen, 0.055, ang, 0, 0);
        seg(xd + step / 2, (y0 + y1) / 2, tz + 0.18, 0.055, diagLen, 0.055, -ang, 0, 0);
        seg(xd, y0 + 0.08, tz, 0.05, 0.34, 0.05);
      }
    }
    /* 트러스 사이 연결 빔 */
    for (var bx2 = -9; bx2 <= 9; bx2 += 4.5) { seg(bx2, 6.95, -0.4, 0.09, 0.09, 10.4); seg(bx2, 6.45, -0.4, 0.07, 0.07, 10.4); }
    var trussMesh = new THREE.InstancedMesh(regGeo(new THREE.BoxGeometry(1, 1, 1)), instMat, instList.length);
    var dm = new THREE.Object3D();
    for (var ii = 0; ii < instList.length; ii++) {
      var it = instList[ii];
      dm.position.set(it.x, it.y, it.z); dm.rotation.set(it.rx, it.ry, it.rz); dm.scale.set(it.sx, it.sy, it.sz);
      dm.updateMatrix(); trussMesh.setMatrixAt(ii, dm.matrix);
    }
    trussMesh.instanceMatrix.needsUpdate = true; trussMesh.castShadow = false; staticGroup.add(trussMesh);

    /* LED 바 (천장 조명관) — 인스턴스 */
    var ledPos = [];
    for (var lz = 0; lz < 3; lz++) for (var lx2 = -1; lx2 <= 1; lx2++) ledPos.push({ x: lx2 * 5.2, y: 6.15, z: [-4.6, 0.4, 4.6][lz], len: 2.9 });
    var ledMat = regMat(new THREE.MeshBasicMaterial({ color: 0xaec9de, toneMapped: false }));
    ledMat.userData.__jgrhSkip = true;
    var ledMesh = new THREE.InstancedMesh(regGeo(new THREE.BoxGeometry(1, 1, 1)), ledMat, ledPos.length);
    for (var li = 0; li < ledPos.length; li++) {
      var lp = ledPos[li]; dm.position.set(lp.x, lp.y, lp.z); dm.rotation.set(0, 0, 0); dm.scale.set(lp.len, 0.09, 0.16); dm.updateMatrix(); ledMesh.setMatrixAt(li, dm.matrix);
    }
    ledMesh.instanceMatrix.needsUpdate = true; staticGroup.add(ledMesh);
    /* 형광등 글레어(가산 평면) */
    var glareMat = regMat(new THREE.MeshBasicMaterial({ map: glowT, color: 0xbfe8ff, transparent: true, opacity: 0.20, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    glareMat.__jgrhSkip = true;
    for (var gl2 = 0; gl2 < 3; gl2++) { var gm = mesh(regGeo(new THREE.PlaneGeometry(9.5, 1.6)), glareMat, 0, 5.9, [-4.6, 0.4, 4.6][gl2], -Math.PI / 2, 0, 0); gm.renderOrder = 1; }
    /* 벽면 라이트 스트립: 오렌지(우측 백월) + 시안(좌측) */
    mesh(regGeo(new THREE.BoxGeometry(6.4, 0.09, 0.06)), ringOrangeMat, 5.2, 4.05, -8.1);
    mesh(regGeo(new THREE.BoxGeometry(0.09, 3.2, 0.06)), ringCyanMat, -7.55, 3.4, -8.1);
    mesh(regGeo(new THREE.BoxGeometry(4.8, 0.07, 0.06)), ringCyanMat, -4.8, 1.72, -8.1);
    var orangeGlow = regMat(new THREE.MeshBasicMaterial({ map: glowT, color: 0xff7a2a, transparent: true, opacity: 0.19, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    orangeGlow.__jgrhSkip = true;
    var og = mesh(regGeo(new THREE.PlaneGeometry(8.5, 2.6)), orangeGlow, 5.2, 3.9, -8.05); og.renderOrder = 1;
    var cyanGlow = regMat(new THREE.MeshBasicMaterial({ map: glowT, color: 0x35c8ff, transparent: true, opacity: 0.14, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    cyanGlow.__jgrhSkip = true;
    var cg = mesh(regGeo(new THREE.PlaneGeometry(5.5, 3.2)), cyanGlow, -4.6, 3.4, -8.04); cg.renderOrder = 1;

    /* 덕트 */
    var ductMat = regMat(new THREE.MeshStandardMaterial({ color: 0x1e2530, roughness: 0.5, metalness: 0.6 }));
    var duct = mesh(regGeo(new THREE.CylinderGeometry(0.34, 0.34, 25, 14)), ductMat, 0, 6.9, -6.9, 0, 0, Math.PI / 2);

    /* ── 조명(v2.0 밸런스: 웜화이트 키 + 시안 필 + 웜 오렌지 림 + 쿨 블루 림) ── */
    var hemi = new THREE.HemisphereLight(0x8fa4cc, 0x0b0d13, 0.36); scene.add(hemi);
    var key = new THREE.DirectionalLight(0xfff4e6, 2.10); key.position.set(5.5, 9, 6.5); key.target.position.set(0, 0.5, 0); scene.add(key); scene.add(key.target);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.near = 1; key.shadow.camera.far = 32; key.shadow.camera.left = -6.5; key.shadow.camera.right = 6.5; key.shadow.camera.top = 6.5; key.shadow.camera.bottom = -6.5;
    key.shadow.bias = -0.0007; key.shadow.normalBias = 0.02;
    var fill = new THREE.DirectionalLight(0x55c4ff, 0.60); fill.position.set(-7, 4.2, -2.5); scene.add(fill);
    var rim = new THREE.DirectionalLight(0xff8a3a, 0.78); rim.position.set(7, 3.2, -6.5); scene.add(rim);
    var rim2 = new THREE.DirectionalLight(0x5aa8ff, 0.42); rim2.position.set(-6.5, 3.6, -6.0); scene.add(rim2);
    var warm = new THREE.DirectionalLight(0xffd9a8, 0.22); warm.position.set(0, 2.2, 7); scene.add(warm);

    /* ── 환경맵 ── */
    function buildEnvLow() {
      try {
        var W = 512, H = 256, c = cvs(W, H), x = c.getContext('2d');
        var gr = x.createLinearGradient(0, 0, 0, H);
        gr.addColorStop(0, '#0a1220'); gr.addColorStop(0.42, '#1a2a45'); gr.addColorStop(0.55, '#0e1522'); gr.addColorStop(1, '#05070c');
        x.fillStyle = gr; x.fillRect(0, 0, W, H);
        function soft(u, v, rx, ry, col, a) {
          x.save(); x.translate(u * W, v * H); x.scale(rx * W, ry * H);
          var rg = x.createRadialGradient(0, 0, 0, 0, 0, 1);
          rg.addColorStop(0, 'rgba(' + col + ',' + a + ')'); rg.addColorStop(0.5, 'rgba(' + col + ',' + (a * 0.45).toFixed(3) + ')'); rg.addColorStop(1, 'rgba(' + col + ',0)');
          x.fillStyle = rg; x.beginPath(); x.arc(0, 0, 1, 0, 6.3); x.fill(); x.restore();
        }
        soft(0.30, 0.10, 0.30, 0.06, '235,248,255', 0.95); soft(0.55, 0.08, 0.22, 0.05, '210,240,255', 0.85); soft(0.80, 0.12, 0.26, 0.06, '235,248,255', 0.9);
        soft(0.16, 0.42, 0.16, 0.16, '60,200,255', 0.7); soft(0.82, 0.40, 0.20, 0.13, '255,125,45', 0.75); soft(0.50, 0.55, 0.5, 0.06, '90,140,200', 0.35);
        var t = new THREE.CanvasTexture(c); t.mapping = THREE.EquirectangularReflectionMapping; if (THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
        var pm = new THREE.PMREMGenerator(renderer); var rt = pm.fromEquirectangular(t); try { pm.dispose(); } catch (e1) { } try { t.dispose(); } catch (e2) { }
        return rt.texture;
      } catch (e) { return null; }
    }
    function buildEnvHigh() {
      try {
        var es = new THREE.Scene();
        es.background = new THREE.Color(0x05070d);
        var room = new THREE.Mesh(new THREE.BoxGeometry(26, 12, 26), new THREE.MeshBasicMaterial({ color: 0x0b111c, side: THREE.BackSide, toneMapped: false }));
        room.position.set(0, 4.5, -2); es.add(room);
        function panel(col, w, h, x, y, z, rx, ry, rz) {
          var m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide, toneMapped: false }));
          m.position.set(x, y, z); m.rotation.set(rx || 0, ry || 0, rz || 0); es.add(m); return m;
        }
        /* 천장 스트립 소프트박스 4줄 — 차체 곡면에 길고 고운 하이라이트 반사 */
        panel(0xdfeefb, 0.55, 15, -4.2, 10.3, -1.0, Math.PI / 2, 0, 0);
        panel(0xd6e8f6, 0.85, 15, -1.5, 10.3, -1.0, Math.PI / 2, 0, 0);
        panel(0xd6e8f6, 0.85, 15, 1.5, 10.3, -1.0, Math.PI / 2, 0, 0);
        panel(0xf6e4cc, 0.55, 15, 4.2, 10.3, -1.0, Math.PI / 2, 0, 0);
        /* 좌우 벽 소프트박스 — 왼쪽 쿨 시안, 오른쪽 웜 오렌지 */
        panel(0x6cc0f0, 9, 2.2, -12.6, 4.6, -0.5, 0, Math.PI / 2, 0);
        panel(0x2a72cc, 6.5, 1.4, -12.6, 2.2, -0.5, 0, Math.PI / 2, 0);
        panel(0xf2a462, 8, 1.8, 12.6, 4.4, 0.0, 0, -Math.PI / 2, 0);
        /* 백월(차 뒤) — 오렌지 스트립 + 쿨 블루 블록 */
        panel(0xf2742a, 8.5, 0.42, 4.6, 4.35, -11.0, 0, 0, 0);
        panel(0x3282e8, 6.5, 2.2, -3.8, 3.6, -11.0, 0, 0, 0);
        /* 전방(+Z) 하이 소프트박스 — 본넷·앞유리에 밝은 반사 */
        panel(0xe8dccb, 7.5, 2.2, 2.2, 6.6, 11.4, 0, Math.PI, 0);
        panel(0xdaeefc, 0.7, 11, -2.8, 5.4, 11.4, 0, Math.PI, 0);
        /* 바닥 바운스 */
        panel(0x1a2436, 20, 14, 0, 0.02, 0, -Math.PI / 2, 0, 0);
        panel(0x2aa8d8, 0.5, 9, 0, 0.12, 3.8, -Math.PI / 2, 0, 0);
        var pm2 = new THREE.PMREMGenerator(renderer);
        var env = pm2.fromScene(es, 0.022, 0.1, 70).texture;
        try { pm2.dispose(); } catch (e1) { }
        es.traverse(function (o) { if (o.isMesh) { try { o.geometry.dispose(); o.material.dispose(); } catch (e2) { } } });
        return env;
      } catch (e) { return null; }
    }
    S.envLow = buildEnvLow();
    S.envHigh = null;

    function applyQuality(q) {
      q = q || 'high';
      S.quality = q;
      if (q === 'high' && !S.envHigh) S.envHigh = buildEnvHigh();
      scene.environment = q === 'high' ? (S.envHigh || S.envLow) : S.envLow;
      var wantShadow = q !== 'low';
      if (key.castShadow !== wantShadow) key.castShadow = wantShadow;
      var sz = q === 'high' ? 2048 : 1024;
      if (key.shadow.mapSize.x !== sz) {
        key.shadow.mapSize.set(sz, sz);
        if (key.shadow.map) { try { key.shadow.map.dispose(); } catch (e0) { } key.shadow.map = null; }
      }
      key.shadow.camera.left = q === 'high' ? -6.5 : -5.5; key.shadow.camera.right = q === 'high' ? 6.5 : 5.5;
      key.shadow.camera.top = q === 'high' ? 6.5 : 5.5; key.shadow.camera.bottom = q === 'high' ? -6.5 : -5.5;
      key.shadow.camera.updateProjectionMatrix();
      /* 환경 반사 강도 품질 스케일 */
      var k = q === 'low' ? 0.68 : q === 'medium' ? 0.86 : 1.0;
      scene.traverse(function (o) {
        if (o.isMesh && o.material) {
          var m = o.material;
          if (m.isMeshStandardMaterial || m.isMeshPhysicalMaterial) {
            if (m.userData.baseEnv == null && m.envMapIntensity != null) m.userData.baseEnv = m.envMapIntensity;
            if (m.userData.baseEnv != null) m.envMapIntensity = m.userData.baseEnv * k;
          }
        }
      });
      S.needRender = true;
    }

    function fitCamera() {
      var aspect = camera.aspect || 1.6;
      var vf = camera.fov * Math.PI / 180;
      var tanV = Math.tan(vf / 2);
      var needW = 3.25, needH = 1.78;
      var dW = needW / (tanV * aspect), dH = needH / tanV;
      var dist = Math.max(dW, dH, 8.6);
      camera.position.copy(target).addScaledVector(camDir, dist);
      camera.lookAt(target);
      camera.near = Math.max(0.1, dist * 0.02); camera.far = 140; camera.updateProjectionMatrix();
    }

    /* ── 절차적 차량용 쇼룸 휠(GL B 없이 절차적 폴백일 때) ─────────────── */
    var rimTex = null;
    function addProcWheels(car, style) {
      if (!car || !car.wheelLocal) return;
      if (!rimTex) rimTex = regTex(rimCanvas());
      var r = car.wheelRadius || 0.35, width = 0.25;
      var tireG = regGeo(new THREE.CylinderGeometry(r, r, width, 22, 1)); tireG.rotateZ(Math.PI / 2);
      var rimG = regGeo(new THREE.CylinderGeometry(r * 0.64, r * 0.64, width + 0.02, 22, 1)); rimG.rotateZ(Math.PI / 2);
      var discG = regGeo(new THREE.CylinderGeometry(r * 0.5, r * 0.5, width + 0.03, 18, 1)); discG.rotateZ(Math.PI / 2);
      var tm = regMat(new THREE.MeshStandardMaterial({ color: 0x0d0e11, roughness: 0.9, metalness: 0.02 }));
      var rm = regMat(new THREE.MeshStandardMaterial({ map: rimTex, roughness: 0.32, metalness: 0.85 }));
      var dmm = regMat(new THREE.MeshStandardMaterial({ color: 0x3a3f48, roughness: 0.35, metalness: 0.9 }));
      var ringG = regGeo(new THREE.TorusGeometry(r * 0.8, 0.016, 8, 40)); ringG.rotateY(Math.PI / 2);
      var ringM = regMat(new THREE.MeshBasicMaterial({ color: 0x35e6ff, toneMapped: false }));
      for (var i = 0; i < car.wheelLocal.length; i++) {
        var wl = car.wheelLocal[i];
        var wg = new THREE.Group(); wg.position.set(wl.x, wl.y, wl.z); if (wl.steer) wg.rotation.y = (wl.x > 0 ? 1 : -1) * 0.20;
        var tire = new THREE.Mesh(tireG, tm); tire.castShadow = true; wg.add(tire);
        var rim = new THREE.Mesh(rimG, rm); wg.add(rim);
        var dd = new THREE.Mesh(discG, dmm); wg.add(dd);
        if (style === 'iridescent') { var rg2 = new THREE.Mesh(ringG, ringM); wg.add(rg2); }
        car.group.add(wg); S.wheels.push(wg);
      }
      S.wheelsCar = car;
    }

    /* ── 차량/드라이버 표시 ─────────────────────────────────────────────── */
    function clearCar() {
      if (S.car) {
        try { carHolder.remove(S.car.lod); } catch (e) { }
        try { if (S.wheelsCar === S.car) { for (var i = 0; i < S.wheels.length; i++) { try { S.car.group.remove(S.wheels[i]); } catch (e1) { } } S.wheels = []; S.wheelsCar = null; } } catch (e2) { }
        try { Cars.disposeCar(S.car); } catch (e3) { }
        S.car = null;
      }
    }
    function show(o) {
      if (!o || !o.def) return;
      var key = [o.def.id, o.colorHex || '', o.style || '', 'm' + (Cars.modelsInfo ? Cars.modelsInfo().ok : 0)].join('|');
      S.visible = true; S.active = true;
      /* 드라이버 스탠딩은 차량 재빌드 없이 A/B 레이어 크로스페이드로 즉시 교체 */
      try { applyStand(o.driverId || 'luna'); } catch (eD0) { }
      if (key === S.key && S.car) { S.needRender = true; return; }
      S.key = key;
      S.lockTurn = false;
      clearCar();
      var car = null;
      try { car = Cars.buildCar(THREE, o.def, o.colorHex, { style: o.style, showroom: true }); } catch (eB) { car = null; }
      if (car) {
        car.lod.position.set(0, 0.085, 0);
        car.lod.rotation.y = 0;
        carHolder.add(car.lod);
        S.car = car;
        if (!car.glb) addProcWheels(car, o.style);
        else if (car.wheels) {
          /* 쇼룸 스탠스: 앞바퀴 살짝 조향 */
          for (var w = 0; w < car.wheels.length; w++) { var wn = car.wheels[w]; if (wn.steer && wn.left) wn.steer.rotation.y = 0.20; }
        }
      }
      S.needRender = true;
    }

    function hide() { S.visible = false; S.active = false; }

    function render(now, dt) {
      if (!S.visible || !S.active) return;
      var el = opts.stageEl || (root.document && root.document.getElementById('showStage'));
      if (!el) return;
      var r = el.getBoundingClientRect();
      if (r.width < 8 || r.height < 8) return;
      var cw = renderer.domElement.clientWidth || root.innerWidth, ch = renderer.domElement.clientHeight || root.innerHeight;
      var q = S.quality;
      /* Low: 30fps 상한 */
      if (q === 'low' && S.lastRender && now - S.lastRender < 30) return;
      S.lastRender = now;
      var t = (now - S.t0) / 1000;
      if (dt == null) dt = 0.016;
      /* 턴테이블 회전: High/Medium 은 은은한 왕복, Low 는 정적 구도 */
      if (q !== 'low' && !S.lockTurn) carHolder.rotation.y = 0.34 + Math.sin(t * 0.30) * 0.22;
      else if (!S.lockTurn) carHolder.rotation.y = 0.42;
      /* 드라이버 스탠딩 크로스페이드(0.28s) + 빌보드가 카메라를 향하도록 */
      if (dt > 0.1) dt = 0.1;
      for (var li = 0; li < 2; li++) {
        var LL = standCfg.layers[li];
        if (LL.op !== LL.target) {
          var stp = dt / 0.28;
          if (LL.op < LL.target) LL.op = Math.min(LL.target, LL.op + stp); else LL.op = Math.max(LL.target, LL.op - stp);
          LL.mat.opacity = LL.op;
          if (LL.op <= 0) LL.mesh.visible = false;
        }
      }
      standFaceCamera();

      var dpr = renderer.getPixelRatio ? renderer.getPixelRatio() : 1;
      var px = Math.max(0, Math.floor(r.left)), py = Math.max(0, Math.floor(ch - r.bottom));
      var pw = Math.max(1, Math.min(Math.round(r.width), Math.round(cw - px)));
      var ph = Math.max(1, Math.min(Math.round(r.height), Math.round(ch - py)));
      camera.aspect = pw / ph; camera.updateProjectionMatrix(); fitCamera();
      if (S.view) {
        camera.position.set(S.view.pos[0], S.view.pos[1], S.view.pos[2]);
        camera.fov = S.view.fov || 34; camera.updateProjectionMatrix();
        camera.lookAt(S.view.look[0], S.view.look[1], S.view.look[2]);
      }
      renderer.setScissorTest(true);
      renderer.setViewport(px, py, pw, ph);
      renderer.setScissor(px, py, pw, ph);
      /* 쇼룸 전용 노출(ACES) — 렌더 후 원복해 레이스 화면 노출에는 영향 없음 */
      var oldExp = renderer.toneMappingExposure;
      var ex = S.exposure[q] != null ? S.exposure[q] : S.exposure.high;
      try { renderer.toneMappingExposure = ex; } catch (eE) { }
      renderer.render(scene, camera);
      try { renderer.toneMappingExposure = oldExp; } catch (eE2) { }
      renderer.setScissorTest(false);
      renderer.setViewport(0, 0, cw, ch);
      S.renders++; S.frames++;
    }

    function resize() { S.needRender = true; }
    function setView(pos, look, fov) { S.view = pos ? { pos: pos, look: look, fov: fov } : null; S.needRender = true; }
    function setTurn(rad) { carHolder.rotation.y = rad; S.lockTurn = true; }

    function onRestore() {
      /* WebGL 컨텍스트 복구 후 렌더타깃(환경맵)이 비므로 재생성 */
      try { if (S.envLow && S.envLow.dispose) S.envLow.dispose(); } catch (e0) { }
      try { if (S.envHigh && S.envHigh.dispose) S.envHigh.dispose(); } catch (e1) { }
      S.envLow = buildEnvLow(); S.envHigh = null;
      applyQuality(S.quality);
    }

    function dispose() {
      try { clearCar(); } catch (e) { }
      try {
        for (var sk in standCfg.tex) { try { standCfg.tex[sk].dispose(); } catch (eT0) { } }
        standCfg.tex = {}; standCfg.curId = null; standCfg.appliedId = null; standCfg.pending = null;
      } catch (e1) { }
      try { staticGroup.traverse(function (o) { if (o.isMesh) { /* 개별 등록 지오/재질은 아래에서 해제 */ } }); } catch (e2) { }
      for (var i = 0; i < S.ownGeos.length; i++) { try { S.ownGeos[i].dispose(); } catch (e3) { } }
      for (var j = 0; j < S.ownMats.length; j++) { try { S.ownMats[j].dispose(); } catch (e4) { } }
      for (var k = 0; k < S.ownTex.length; k++) { try { S.ownTex[k].dispose(); } catch (e5) { } }
      try { if (S.envLow && S.envLow.dispose) S.envLow.dispose(); } catch (e6) { }
      try { if (S.envHigh && S.envHigh.dispose) S.envHigh.dispose(); } catch (e7) { }
      S.ownGeos = []; S.ownMats = []; S.ownTex = [];
    }

    function state() {
      var info = renderer.info;
      return {
        version: VERSION, quality: S.quality, visible: S.visible, key: S.key, renders: S.renders,
        car: S.car ? { id: S.car.group.name, glb: !!S.car.glb, hasKit: !!S.car.kit, hoodCarbon: !!(S.car.kit && S.car.kit.hood), kitParts: S.car.kit ? S.car.kit.geos.length : 0 } : null,
        driver: standCfg.appliedId || standCfg.curId,
        stand: { id: standCfg.appliedId || standCfg.curId, pending: standCfg.pending, disabled: !!standCfg.disabled, texLoaded: Object.keys(standCfg.tex).length, fades: standCfg.fades, activeLayer: standCfg.active,
                 layers: standCfg.layers.map(function (L) { return { id: L.id, op: Number(L.op.toFixed(3)), visible: L.mesh.visible, w: Number(L.mesh.scale.x.toFixed(3)), h: Number(L.mesh.scale.y.toFixed(3)) }; }) },
        exposure: S.exposure[S.quality] || S.exposure.high,
        fog: scene.fog ? [scene.fog.near, scene.fog.far] : null,
        env: S.quality === 'high' ? (S.envHigh ? 'fromScene' : 'equirect') : 'equirect',
        shadow: !!key.castShadow, shadowSize: key.shadow.mapSize.x,
        calls: info.render ? info.render.calls : 0, triangles: info.render ? info.render.triangles : 0,
        geometries: info.memory ? info.memory.geometries : 0, textures: info.memory ? info.memory.textures : 0
      };
    }

    applyQuality(S.quality);
    return { scene: scene, camera: camera, show: show, hide: hide, render: render, resize: resize, setQuality: applyQuality, onRestore: onRestore, dispose: dispose, state: state, setView: setView, setTurn: setTurn, _S: S };
  }

  root.JGRShowroom = { __jgr: true, version: VERSION, create: create };
})(typeof window !== 'undefined' ? window : this);
