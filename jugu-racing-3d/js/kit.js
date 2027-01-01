/*! ══════════════════════════════════════════════════════════════════════════
   JuGu Kit v2.0 — 하이퍼 X 비주얼 업그레이드 키트 (2027-01-01 고화질 2차 폴리싱)
   ──────────────────────────────────────────────────────────────────────────
   · v1.0 의 거친 카본 오버레이(GLB 삼각형 절단)와 허공에 뜬 LED 박스/윙 엔드플레이트를 제거.
   · 대신 GLB 실표면을 베이크한 데이터(js/kit-data.js)로:
       1) 매끈한 카본 본넷 패널 — 파라메트릭 격자(17×37), 표면 밀착(+4.5mm), 경계는 곡선.
       2) 프론트 LED DRL — 차체 곡면을 따라 흐르는 얇은 리본(2cm·끝단 테이퍼) + 은은한 글로우.
       3) 리어 LED 라이트 바 — 테일 곡면 밀착 리본(기존 스톡 박스는 숨김, 제동 시 밝아짐).
       4) 윙 트레일링 엣지 오렌지 핀스트라이프 — 절제된 두께(1.4cm)·낮은 발광.
       5) 사이드 스커트 카본 블레이드 + 오렌지 헤어라인(1cm 미만).
       6) 리파인드 스플리터/디퓨저(얇은 카본 + 오렌지 립), 시안 네온 림링·디스크·캘리퍼.
   · 외부 CDN/텍스처 없음 — 100% 절차적 CanvasTexture.
   · 비파괴: 물리 스펙·휠 노드·세이브 무변경. GLB가 없으면(절차적 폴백) 에어로 박스만 적용.
   ══════════════════════════════════════════════════════════════════════════ */
(function (root) {
  'use strict';
  if (root.JGRKit && root.JGRKit.__jgrkit) return;

  var VERSION = '2.0.0';
  var CACHE = null;

  function cvs(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

  /* ── 절차적 카본 파이버 2×2 트윌 (미세·저대비 → 고급스러운 새틴 카본) ── */
  function carbonCanvases() {
    var N = 256, C = cvs(N, N), B = cvs(N, N), R = cvs(N, N);
    var gc = C.getContext('2d'), gb = B.getContext('2d'), gr = R.getContext('2d');
    gc.fillStyle = '#0e1116'; gc.fillRect(0, 0, N, N);
    gb.fillStyle = '#808080'; gb.fillRect(0, 0, N, N);
    gr.fillStyle = '#8a8a8a'; gr.fillRect(0, 0, N, N);
    var cells = 16, cell = N / cells;
    for (var i = 0; i < cells; i++) {
      for (var j = 0; j < cells; j++) {
        var horiz = ((i + j) % 4) < 2;
        var x = i * cell, y = j * cell;
        var g1 = horiz ? gc.createLinearGradient(x, y, x + cell, y) : gc.createLinearGradient(x, y, x, y + cell);
        var g2 = horiz ? gb.createLinearGradient(x, y, x + cell, y) : gb.createLinearGradient(x, y, x, y + cell);
        if (horiz) {
          g1.addColorStop(0, '#15181e'); g1.addColorStop(0.42, '#343c48'); g1.addColorStop(0.58, '#2c333d'); g1.addColorStop(1, '#13161b');
          g2.addColorStop(0, '#6e6e6e'); g2.addColorStop(0.45, '#d2d2d2'); g2.addColorStop(0.6, '#c2c2c2'); g2.addColorStop(1, '#6a6a6a');
        } else {
          g1.addColorStop(0, '#101318'); g1.addColorStop(0.42, '#232a33'); g1.addColorStop(0.58, '#1e242c'); g1.addColorStop(1, '#0d1014');
          g2.addColorStop(0, '#585858'); g2.addColorStop(0.45, '#a8a8a8'); g2.addColorStop(0.6, '#989898'); g2.addColorStop(1, '#555');
        }
        gc.fillStyle = g1; gc.fillRect(x, y, cell, cell);
        gb.fillStyle = g2; gb.fillRect(x, y, cell, cell);
        gc.strokeStyle = horiz ? 'rgba(255,255,255,0.07)' : 'rgba(255,255,255,0.04)'; gc.lineWidth = 1;
        for (var k = 2; k < cell; k += 4) {
          gc.beginPath();
          if (horiz) { gc.moveTo(x, y + k); gc.lineTo(x + cell, y + k); } else { gc.moveTo(x + k, y); gc.lineTo(x + k, y + cell); }
          gc.stroke();
        }
        gc.strokeStyle = 'rgba(0,0,0,0.30)'; gc.strokeRect(x + 0.5, y + 0.5, cell - 1, cell - 1);
        var rv = 136 + Math.floor(((i * 7 + j * 13) % 9) * 3); gr.fillStyle = 'rgb(' + rv + ',' + rv + ',' + rv + ')'; gr.fillRect(x, y, cell, cell);
      }
    }
    return { color: C, bump: B, rough: R };
  }

  function discCanvas() {
    var N = 128, c = cvs(N, N), g = c.getContext('2d'), cx = N / 2;
    g.fillStyle = '#20242a'; g.fillRect(0, 0, N, N);
    var rg = g.createRadialGradient(cx, cx, 8, cx, cx, cx);
    rg.addColorStop(0, '#0f1114'); rg.addColorStop(0.32, '#2a2e35'); rg.addColorStop(0.42, '#5a6068'); rg.addColorStop(0.72, '#8b9199'); rg.addColorStop(0.9, '#4b5058'); rg.addColorStop(1, '#191c20');
    g.fillStyle = rg; g.beginPath(); g.arc(cx, cx, cx, 0, 6.3); g.fill();
    for (var r = 14; r < 58; r += 3) { g.strokeStyle = 'rgba(255,255,255,' + (0.04 + (r % 4) * 0.015) + ')'; g.lineWidth = 1; g.beginPath(); g.arc(cx, cx, r, 0, 6.3); g.stroke(); }
    for (var k = 0; k < 12; k++) {
      var a = k / 12 * Math.PI * 2;
      for (var rr = 30; rr <= 50; rr += 8) { g.fillStyle = 'rgba(0,0,0,0.55)'; g.beginPath(); g.arc(cx + Math.cos(a + rr * 0.02) * rr, cx + Math.sin(a + rr * 0.02) * rr, 1.7, 0, 6.3); g.fill(); }
    }
    return c;
  }

  function glowCanvas() {
    var N = 128, c = cvs(N, N), g = c.getContext('2d');
    var rg = g.createRadialGradient(N / 2, N / 2, 1, N / 2, N / 2, N / 2);
    rg.addColorStop(0, 'rgba(255,255,255,0.95)'); rg.addColorStop(0.35, 'rgba(255,255,255,0.42)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = rg; g.fillRect(0, 0, N, N);
    return c;
  }

  /* 리본 글로우용 가로 페더 텍스처 (v 방향으로 부드럽게 사라지는 띠) */
  function stripGlowCanvas() {
    var W = 8, H = 64, c = cvs(W, H), g = c.getContext('2d'), im = g.createImageData(W, H);
    for (var y = 0; y < H; y++) {
      var t = (y + 0.5) / H * 2 - 1; var a = Math.pow(Math.max(0, 1 - t * t), 1.6);
      for (var x = 0; x < W; x++) { var i = (y * W + x) * 4; im.data[i] = 255; im.data[i + 1] = 255; im.data[i + 2] = 255; im.data[i + 3] = Math.round(a * 255); }
    }
    g.putImageData(im, 0, 0);
    return c;
  }

  function tex(THREE, kind) {
    CACHE = CACHE || {};
    if (CACHE[kind]) return CACHE[kind];
    var t = null;
    if (kind === 'carbon.color' || kind === 'carbon.bump' || kind === 'carbon.rough') {
      var cc = CACHE.__cc || (CACHE.__cc = carbonCanvases());
      var cv = kind === 'carbon.color' ? cc.color : kind === 'carbon.bump' ? cc.bump : cc.rough;
      t = new THREE.CanvasTexture(cv);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      if (kind === 'carbon.color' && THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
    } else if (kind === 'disc') {
      t = new THREE.CanvasTexture(discCanvas());
      if (THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
    } else if (kind === 'glow') {
      t = new THREE.CanvasTexture(glowCanvas());
      if (THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
    } else if (kind === 'strip') {
      t = new THREE.CanvasTexture(stripGlowCanvas());
      t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping;
      if (THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
    }
    CACHE[kind] = t;
    return t;
  }

  /* ── 공용 재질(캐시, 차량 인스턴스 공유 — dispose 하지 않음) ─────────── */
  function mats(THREE) {
    CACHE = CACHE || {};
    if (CACHE.mats) return CACHE.mats;
    var carbon = new THREE.MeshPhysicalMaterial({
      color: 0xffffff, map: tex(THREE, 'carbon.color'),
      bumpMap: tex(THREE, 'carbon.bump'), bumpScale: 0.004,
      roughnessMap: tex(THREE, 'carbon.rough'), roughness: 0.46, metalness: 0.34,
      clearcoat: 0.96, clearcoatRoughness: 0.07, envMapIntensity: 1.35, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
    });
    carbon.name = 'jgr-carbon'; carbon.userData.__jgrhSkip = true;
    /* 오렌지 핀스트라이프 — 절제된 발광(레퍼런스 2번) */
    var orange = new THREE.MeshStandardMaterial({ color: 0x3a1708, emissive: 0xff5f10, emissiveIntensity: 0.85, roughness: 0.42, metalness: 0.3 });
    orange.name = 'jgr-orange'; orange.userData.__jgrhSkip = true;
    var cyan = new THREE.MeshStandardMaterial({ color: 0x06222a, emissive: 0x2fe6ff, emissiveIntensity: 1.15, roughness: 0.32, metalness: 0.1 });
    cyan.name = 'jgr-cyan'; cyan.userData.__jgrhSkip = true;
    var led = new THREE.MeshBasicMaterial({ color: 0xeefaff, toneMapped: false, side: THREE.DoubleSide });
    led.name = 'jgr-led'; led.userData.__jgrhSkip = true;
    var disc = new THREE.MeshStandardMaterial({ map: tex(THREE, 'disc'), color: 0xcfd4da, metalness: 0.85, roughness: 0.34, envMapIntensity: 0.9 });
    disc.name = 'jgr-disc';
    var caliper = new THREE.MeshPhysicalMaterial({ color: 0xff6a12, metalness: 0.45, roughness: 0.36, clearcoat: 0.7, clearcoatRoughness: 0.2, emissive: 0x2a0d00, emissiveIntensity: 0.35, envMapIntensity: 1.0 });
    caliper.name = 'jgr-caliper';
    CACHE.mats = { carbon: carbon, orange: orange, cyan: cyan, led: led, disc: disc, caliper: caliper,
      glowStrip: null, glowTail: null, glowHead: null };
    return CACHE.mats;
  }

  function glowStripMat(THREE, color, opacity) {
    var m = new THREE.MeshBasicMaterial({ map: tex(THREE, 'strip'), color: color, transparent: true, opacity: opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, fog: false });
    m.name = 'jgr-glow-strip'; m.userData.__jgrhSkip = true; m.__fx = true;
    return m;
  }

  function box(THREE, w, h, d) { return new THREE.BoxGeometry(w, h, d); }
  function addMesh(THREE, parent, geo, mat, x, y, z, rx, ry, rz, owned) {
    var m = new THREE.Mesh(geo, mat);
    m.position.set(x || 0, y || 0, z || 0);
    if (rx) m.rotation.x = rx;
    if (ry) m.rotation.y = ry;
    if (rz) m.rotation.z = rz;
    m.castShadow = true; m.receiveShadow = false;
    parent.add(m);
    if (owned) owned.push(geo);
    return m;
  }

  function applyIridescent(THREE, mat, baseHex) {
    if (!mat) return;
    mat.color.set(baseHex || '#6a5cff');
    if ('iridescence' in mat) {
      mat.iridescence = 1.0;
      mat.iridescenceIOR = 1.85;
      if (mat.iridescenceThicknessRange) { mat.iridescenceThicknessRange[0] = 140; mat.iridescenceThicknessRange[1] = 520; }
    }
    mat.metalness = 0.82; mat.roughness = 0.25;
    mat.clearcoat = 1.0; mat.clearcoatRoughness = 0.045;
    mat.envMapIntensity = 1.55;
    if ('sheen' in mat) { mat.sheen = 0.5; if (mat.sheenColor) mat.sheenColor.set(0x7fb8ff); mat.sheenRoughness = 0.45; }
    mat.needsUpdate = true;
  }

  /* ── 베이크 데이터 → 지오메트리 ───────────────────────────────────────── */
  function data() { return root.JGRKitData || null; }

  function buildHoodGeometry(THREE, hd) {
    var nu = hd.nu, nv = hd.nv, n = nu * nv;
    var pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3), uv = new Float32Array(n * 2);
    for (var i = 0; i < n; i++) {
      var x = hd.pos[i * 3], y = hd.pos[i * 3 + 1], z = hd.pos[i * 3 + 2];
      pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
      nrm[i * 3] = hd.nrm[i * 3]; nrm[i * 3 + 1] = hd.nrm[i * 3 + 1]; nrm[i * 3 + 2] = hd.nrm[i * 3 + 2];
      uv[i * 2] = x / 0.36; uv[i * 2 + 1] = z / 0.36;
    }
    var idx = [];
    for (var j = 0; j < nv - 1; j++) for (var i2 = 0; i2 < nu - 1; i2++) {
      var a = j * nu + i2, b = a + 1, c = a + nu, d2 = c + 1;
      idx.push(a, c, b, b, c, d2);
    }
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeBoundingSphere();
    return g;
  }

  /* 리본 지오메트리: data = [x,y,z,nx,ny,nz,hw, ...] */
  function buildRibbonGeometry(THREE, arr, opts) {
    opts = opts || {};
    var n = arr.length / 7, mirror = !!opts.mirror, wScale = opts.widthScale || 1, offN = opts.offsetN || 0;
    var P = [], Nn = [], HW = [];
    for (var i = 0; i < n; i++) {
      var s = mirror ? -1 : 1;
      P.push(new THREE.Vector3(arr[i * 7] * s, arr[i * 7 + 1], arr[i * 7 + 2]));
      Nn.push(new THREE.Vector3(arr[i * 7 + 3] * s, arr[i * 7 + 4], arr[i * 7 + 5]).normalize());
      HW.push(arr[i * 7 + 6] * wScale);
    }
    var nv = n * 2, pos = new Float32Array(nv * 3), nrm = new Float32Array(nv * 3), uv = new Float32Array(nv * 2);
    var T = new THREE.Vector3(), S = new THREE.Vector3(), V = new THREE.Vector3();
    for (var k = 0; k < n; k++) {
      var a = P[Math.max(0, k - 1)], b = P[Math.min(n - 1, k + 1)];
      T.subVectors(b, a); if (T.lengthSq() < 1e-12) T.set(0, 0, 1); T.normalize();
      S.crossVectors(Nn[k], T); if (S.lengthSq() < 1e-10) S.set(1, 0, 0); S.normalize();
      for (var side = 0; side < 2; side++) {
        var sg = side === 0 ? 1 : -1;
        V.copy(P[k]).addScaledVector(S, HW[k] * sg).addScaledVector(Nn[k], offN);
        var o = (k * 2 + side);
        pos[o * 3] = V.x; pos[o * 3 + 1] = V.y; pos[o * 3 + 2] = V.z;
        nrm[o * 3] = Nn[k].x; nrm[o * 3 + 1] = Nn[k].y; nrm[o * 3 + 2] = Nn[k].z;
        uv[o * 2] = k / (n - 1); uv[o * 2 + 1] = side === 0 ? 0 : 1;
      }
    }
    var idx = [];
    for (var q = 0; q < n - 1; q++) {
      var v0 = q * 2, v1 = v0 + 1, v2 = v0 + 2, v3 = v0 + 3;
      if (mirror) idx.push(v0, v2, v1, v1, v2, v3); else idx.push(v0, v1, v2, v1, v3, v2);
    }
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeBoundingSphere();
    return g;
  }

  /* ── 하이퍼 X 전용 키트 ───────────────────────────────────────────────── */
  function addHyperKit(THREE, car, def, style, opts) {
    var d = def.dims || {};
    var M = mats(THREE);
    var mt = car.metrics || { W: d.wid || 2.06, L: d.len || 4.72, H: d.hei || 1.10 };
    var W = mt.W, L = mt.L, H = mt.H;
    var hw = W / 2, hl = L / 2;
    var g = new THREE.Group(); g.name = 'jgr-kit';
    var owned = [];      /* 고유 지오메트리 */
    var ownedMats = [];  /* 고유 재질 */
    var K = data();

    /* 0) GLB 스톡 헤드/테일 박스 숨김(허공에 뜨는 원인) */
    try {
      for (var ci = 0; ci < car.group.children.length; ci++) {
        var ch = car.group.children[ci];
        if (ch && ch.isMesh && (ch.material === car.headMat || ch.material === car.tailMat)) ch.visible = false;
      }
    } catch (e0) { }

    /* 1) 카본 본넷 패널 (베이크 표면 격자) */
    var hood = null;
    if (K && K.hood && car.glb) {
      var hg = buildHoodGeometry(THREE, K.hood);
      hood = new THREE.Mesh(hg, M.carbon);
      hood.name = 'jgr-carbon-hood'; hood.castShadow = false; hood.receiveShadow = false;
      hood.userData.__kit = true;
      g.add(hood); owned.push(hg);
    }

    /* 2) 프론트 스플리터(얇은 카본) + 오렌지 립 — 2027-01-01: 노즈 하단면(y≈0.18)에 밀짝 밀어 넣어 하공 간격 제거 */
    addMesh(THREE, g, box(THREE, W * 0.76, 0.014, 0.50), M.carbon, 0, 0.170, hl - 0.19, 0, 0, 0, owned);
    addMesh(THREE, g, box(THREE, W * 0.72, 0.008, 0.014), M.orange, 0, 0.171, hl + 0.062, 0, 0, 0, owned);

    /* 3) 사이드 스커트 카본 블레이드 + 오렌지 헤어라인 (표면 밀착 리본) */
    if (K && K.ribbons && K.ribbons.skirt) {
      var sk = K.ribbons.skirt, skl = K.ribbons.skirtline;
      for (var sm = 0; sm < 2; sm++) {
        var mir = sm === 1;
        var gsk = buildRibbonGeometry(THREE, sk, { mirror: mir });
        var msk = new THREE.Mesh(gsk, M.carbon); msk.castShadow = false; g.add(msk); owned.push(gsk);
        var gsl = buildRibbonGeometry(THREE, skl, { mirror: mir, offsetN: 0.003 });
        var msl = new THREE.Mesh(gsl, M.orange); msl.castShadow = false; g.add(msl); owned.push(gsl);
      }
    }

    /* 4) 리어 디퓨저(얇은 카본 램프 + 핀 5 + 오렌지 트림) — 후방으로 올라가는 램프 */
    var diff = new THREE.Group(); diff.name = 'jgr-diffuser';
    diff.position.set(0, 0.155, -hl + 0.16); diff.rotation.x = 0.33; g.add(diff);
    addMesh(THREE, diff, box(THREE, W * 0.68, 0.016, 0.32), M.carbon, 0, 0, 0, 0, 0, 0, owned);
    for (var f = -2; f <= 2; f++) {
      addMesh(THREE, diff, box(THREE, 0.014, 0.070, 0.29), M.carbon, f * 0.26, -0.020, 0, 0, 0, 0, owned);
    }
    addMesh(THREE, diff, box(THREE, W * 0.62, 0.008, 0.012), M.orange, 0, 0.012, -0.158, 0, 0, 0, owned);

    /* 5) 프론트 LED DRL 리본(곡면 밀착) + 글로우 */
    if (K && K.ribbons && K.ribbons.drl) {
      var glowHeadMat = glowStripMat(THREE, 0xa8e4ff, 0.42);
      ownedMats.push(glowHeadMat);
      for (var dm = 0; dm < 2; dm++) {
        var md = dm === 1;
        var gd = buildRibbonGeometry(THREE, K.ribbons.drl, { mirror: md, offsetN: 0.0015, widthScale: 0.88 });
        var mLed = new THREE.Mesh(gd, M.led); mLed.castShadow = false; mLed.renderOrder = 4; g.add(mLed); owned.push(gd);
        var gg = buildRibbonGeometry(THREE, K.ribbons.drl, { mirror: md, widthScale: 4.4, offsetN: 0.0035 });
        var mGl = new THREE.Mesh(gg, glowHeadMat); mGl.castShadow = false; mGl.renderOrder = 3; g.add(mGl); owned.push(gg);
      }
      car.kitLedMat = M.led;
    }

    /* 6) 리어 LED 라이트 바 리본(테일 곡면 밀착, car.tailMat 공유 → 제동 시 밝아짐) + 레드 글로우 */
    var tailGlowMat = null;
    if (K && K.ribbons && K.ribbons.tail && car.tailMat) {
      var gt = buildRibbonGeometry(THREE, K.ribbons.tail, { offsetN: 0.0015 });
      var mTail = new THREE.Mesh(gt, car.tailMat); mTail.castShadow = false; mTail.renderOrder = 4; g.add(mTail); owned.push(gt);
      tailGlowMat = glowStripMat(THREE, 0xff3524, 0.34);
      ownedMats.push(tailGlowMat);
      var gtg = buildRibbonGeometry(THREE, K.ribbons.tail, { widthScale: 4.6, offsetN: 0.0035 });
      var mTg = new THREE.Mesh(gtg, tailGlowMat); mTg.castShadow = false; mTg.renderOrder = 3; g.add(mTg); owned.push(gtg);
      car.kitTailGlow = tailGlowMat;
    }

    /* 7) 윙 트레일링 엣지 오렌지 핀스트라이프 (표면 밀착 리본) */
    if (K && K.ribbons && K.ribbons.wing) {
      var gw = buildRibbonGeometry(THREE, K.ribbons.wing, { offsetN: 0.012 });
      var mw = new THREE.Mesh(gw, M.orange); mw.castShadow = false; g.add(mw); owned.push(gw);
    }

    /* 8) 휠: 시안 네온 림링(절제) + 브레이크 디스크 + 오렌지 캘리퍼 */
    var wheelKit = [];
    if (car.wheels && car.wheels.length) {
      var wR = car.wheelRadius || 0.386;
      var ringGeo = new THREE.TorusGeometry(wR * 0.74, 0.0095, 8, 56);
      ringGeo.rotateY(Math.PI / 2);
      var glowGeo = new THREE.TorusGeometry(wR * 0.74, 0.024, 6, 36);
      glowGeo.rotateY(Math.PI / 2);
      var discGeo = new THREE.CylinderGeometry(wR * 0.60, wR * 0.60, 0.03, 24, 1);
      discGeo.rotateZ(Math.PI / 2);
      var calGeo = box(THREE, 0.045, 0.10, 0.13);
      var cyanGlow = (style === 'iridescent');
      var glowWheelMat = new THREE.MeshBasicMaterial({ color: 0x2fe6ff, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
      glowWheelMat.__jgrhSkip = true; glowWheelMat.__fx = true;
      ownedMats.push(glowWheelMat);
      for (var wi = 0; wi < car.wheels.length; wi++) {
        var wn = car.wheels[wi];
        var wnode = wn.wheel; if (!wnode) continue;
        var sign = wn.left ? 1 : -1;
        var faceX = sign * ((wn.halfW != null ? wn.halfW : 0.15) + 0.012);
        if (cyanGlow) {
          var ring = new THREE.Mesh(ringGeo, M.cyan); ring.position.x = faceX; ring.castShadow = false; wnode.add(ring); wheelKit.push({ mesh: ring, geo: ringGeo, mat: null });
          var gl = new THREE.Mesh(glowGeo, glowWheelMat); gl.position.x = faceX; gl.castShadow = false; wnode.add(gl); wheelKit.push({ mesh: gl, geo: glowGeo, mat: null });
        }
        var disc = new THREE.Mesh(discGeo, M.disc); disc.castShadow = false; disc.position.set(sign * 0.085, 0, 0); wnode.add(disc); wheelKit.push({ mesh: disc, geo: discGeo, mat: null });
        var holder = wnode.parent;
        if (holder) {
          var cal = new THREE.Mesh(calGeo, M.caliper); cal.castShadow = false;
          var base = wnode.position;
          cal.position.set(base.x + sign * 0.085, base.y + 0.115, base.z + 0.035);
          holder.add(cal); wheelKit.push({ mesh: cal, geo: calGeo, mat: null, holder: holder });
        }
      }
    }
    car.group.add(g);
    var uniqueGeo = owned.filter(function (x, i) { return owned.indexOf(x) === i; });
    car.kit = { group: g, geos: uniqueGeo, mats: ownedMats, wheelKit: wheelKit, tailGlow: tailGlowMat, hood: hood };
    return car.kit;
  }

  function enhanceCar(THREE, car, def, opts) {
    opts = opts || {};
    if (!car || !def) return car;
    var style = opts.style || null;
    var isHyper = def.id === 'hyper-x';
    if (style === 'iridescent') applyIridescent(THREE, car.bodyMat, opts.heroHex || (def.colors && def.colors[0]));
    if (!isHyper) return car;
    try { addHyperKit(THREE, car, def, style, opts); } catch (eKit) { try { console.warn('[kit] hyper kit 실패', eKit && eKit.message); } catch (e2) { } }
    return car;
  }

  function disposeCarKit(THREE, car) {
    if (!car) return;
    try {
      if (car.kit) {
        var k = car.kit;
        if (k.group && k.group.parent) k.group.parent.remove(k.group);
        var done = [];
        function dg(g) { if (g && done.indexOf(g) < 0) { done.push(g); try { g.dispose(); } catch (e0) { } } }
        for (var i = 0; i < k.geos.length; i++) dg(k.geos[i]);
        for (var mi = 0; mi < (k.mats ? k.mats.length : 0); mi++) { try { k.mats[mi].dispose(); } catch (e1) { } }
        for (var w = 0; w < k.wheelKit.length; w++) {
          var wk = k.wheelKit[w];
          if (wk.mesh && wk.mesh.parent) wk.mesh.parent.remove(wk.mesh);
          if (wk.mat) { try { wk.mat.dispose(); } catch (e2) { } }
        }
        if (car.wheels && car.wheels.length) {
          for (var q = 0; q < k.wheelKit.length; q++) { var wm = k.wheelKit[q]; if (!wm.mat) dg(wm.geo); }
        }
        car.kit = null;
      }
      if (car.kitTailGlow) { try { car.kitTailGlow.dispose(); } catch (e3) { } car.kitTailGlow = null; }
      car.kitLedMat = null;
    } catch (e) { }
  }

  root.JGRKit = {
    __jgrkit: true, version: VERSION,
    enhanceCar: enhanceCar, disposeCarKit: disposeCarKit,
    mats: mats, tex: tex, applyIridescent: applyIridescent,
    carbonMaterial: function (THREE) { return mats(THREE).carbon; }
  };
})(typeof window !== 'undefined' ? window : this);
