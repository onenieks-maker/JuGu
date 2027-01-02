/* =====================================================================
 * JU:GU FIGHT HEROES : 대격돌 — ARENAS (4종 3D 경기장)
 *  - NEO CITY / TITAN COLOSSEUM / HELL ARENA / INFINITY ZONE
 *  - 절차적 CanvasTexture(바닥·창문·용암·성운) + 조명 + 환경 파티클
 * ===================================================================== */
(function (global) {
  'use strict';
  const FH = global.FH = global.FH || {};
  const T = global.THREE;

  /* =================================================================
   * [2027-01-02 Meshy] TITAN COLOSSEUM 석주 — Meshy 10_heroes_arena_pillar.glb
   *  · models/arena-pillar.glb (5,999→7,998 tri 데시메이트 · 176,792 B) — Pickle 미니앱에서는
   *    sync inline_glb 로 페이지에 내장된 window.__FH_MODEL_DATA__['models/arena-pillar.glb'](data URI) 우선,
   *    없으면 ./models/arena-pillar.glb fetch, 둘 다 실패하면 기존 절차 원통 기둥 유지(폴백).
   *  · game.js 로딩 단계에서 FH.Arena.preloadPillar() 로 미리 파싱해 둔다(경기장 빌드는 동기).
   * ================================================================= */
  const PILLAR = { geo: null, ready: false, failed: false, tris: 0, promise: null };
  function b64ToBuf(uri) {
    const i = uri.indexOf(','); const b64 = i >= 0 ? uri.slice(i + 1) : uri;
    const bin = global.atob(b64); const n = bin.length; const u8 = new Uint8Array(n);
    for (let k = 0; k < n; k++) u8[k] = bin.charCodeAt(k);
    return u8.buffer;
  }
  function loadPillarGeo() {
    if (PILLAR.ready) return Promise.resolve(PILLAR.geo);
    if (PILLAR.promise) return PILLAR.promise;
    PILLAR.promise = new Promise(function (resolve) {
      try {
        if (!T || !T.GLTFLoader) { PILLAR.failed = true; resolve(null); return; }
        const loader = new T.GLTFLoader();
        const done = function (gltf) {
          try {
            const root = gltf.scene || (gltf.scenes && gltf.scenes[0]);
            root.updateMatrixWorld(true);
            let geo = null;
            root.traverse(function (o) { if (o.isMesh && !geo) geo = o.geometry; });
            if (!geo) { PILLAR.failed = true; resolve(null); return; }
            geo.__meshyShared = true;   /* 아레나 dispose 에서 공유 지오메트리를 해제하지 않음 */
            PILLAR.geo = geo; PILLAR.tris = Math.round((geo.index ? geo.index.count : geo.attributes.position.count) / 3);
            PILLAR.ready = true; resolve(geo);
          } catch (e) { PILLAR.failed = true; resolve(null); }
        };
        const fail = function () { PILLAR.failed = true; resolve(null); };
        const emb = global.__FH_MODEL_DATA__ && global.__FH_MODEL_DATA__['models/arena-pillar.glb'];
        if (emb) loader.parse(b64ToBuf(emb), '', done, fail);
        else loader.load('./models/arena-pillar.glb', done, undefined, fail);
      } catch (e) { PILLAR.failed = true; resolve(null); }
    });
    return PILLAR.promise;
  }

  function canvasTex(w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d'); draw(x, w, h);
    const t = new T.CanvasTexture(c);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.colorSpace = T.SRGBColorSpace;
    return t;
  }
  function rand(seed) { let s = seed; return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }

  /* ---------------- 공통: 환경 파티클 ---------------- */
  function makeParticles(count, color, size, spread, height, rise, opacity) {
    const pos = new Float32Array(count * 3);
    const spd = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.random() * spread;
      pos[i * 3] = Math.cos(a) * r; pos[i * 3 + 1] = Math.random() * height; pos[i * 3 + 2] = Math.sin(a) * r;
      spd[i] = rise * (0.4 + Math.random() * 0.9);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3));
    const m = new T.PointsMaterial({ color: new T.Color(color), size: size, transparent: true, opacity: opacity, blending: T.AdditiveBlending, depthWrite: false, sizeAttenuation: true });
    const p = new T.Points(g, m);
    p.userData = { spd: spd, height: height, count: count };
    return p;
  }
  function updateParticles(p, dt) {
    const arr = p.geometry.attributes.position.array;
    const spd = p.userData.spd, H = p.userData.height;
    for (let i = 0; i < p.userData.count; i++) {
      arr[i * 3 + 1] += spd[i] * dt;
      if (arr[i * 3 + 1] > H) arr[i * 3 + 1] = 0;
    }
    p.geometry.attributes.position.needsUpdate = true;
  }

  /* ---------------- 경량 환경 큐브맵 (금속·바닥 반사광 — v2 3D 비주얼) ---------------- */
  let _envCube = null;
  function getEnvMap() {
    if (_envCube) return _envCube;
    if (!T || !T.CubeTexture) return null;
    try {
      const faces = [];
      for (let f = 0; f < 6; f++) {
        const c = document.createElement('canvas'); c.width = 64; c.height = 64;
        const x = c.getContext('2d');
        const g = x.createLinearGradient(0, 0, 0, 64);
        if (f === 2) { g.addColorStop(0, '#22376a'); g.addColorStop(1, '#0b1428'); }
        else if (f === 3) { g.addColorStop(0, '#060a14'); g.addColorStop(1, '#04060c'); }
        else { g.addColorStop(0, '#2a4480'); g.addColorStop(0.55, '#152654'); g.addColorStop(1, '#050a16'); }
        x.fillStyle = g; x.fillRect(0, 0, 64, 64);
        x.fillStyle = f % 2 ? 'rgba(120,240,255,0.55)' : 'rgba(255,130,245,0.45)';
        x.fillRect(0, 40, 64, 5);
        x.fillStyle = 'rgba(255,255,255,0.28)'; x.fillRect(0, 12, 64, 3);
        faces.push(c);
      }
      _envCube = new T.CubeTexture(faces);
      _envCube.colorSpace = T.SRGBColorSpace;
      _envCube.needsUpdate = true;
    } catch (e) { _envCube = null; }
    return _envCube;
  }

  function mkFloor(radius, mat) {
    const m = new T.Mesh(new T.CircleGeometry(radius, 64), mat);
    m.rotation.x = -Math.PI / 2; m.receiveShadow = true;
    return m;
  }
  function mkBoundary(radius, color) {
    const g = new T.Group();
    const ring = new T.Mesh(new T.TorusGeometry(radius, 0.085, 8, 96), new T.MeshStandardMaterial({ color: 0x111111, emissive: new T.Color(color), emissiveIntensity: 2.2, metalness: 0.6, roughness: 0.3 }));
    ring.rotation.x = Math.PI / 2; ring.position.y = 0.06;
    g.add(ring);
    const ring2 = new T.Mesh(new T.RingGeometry(radius - 0.16, radius, 96), new T.MeshBasicMaterial({ color: new T.Color(color), transparent: true, opacity: 0.5, side: T.DoubleSide, depthWrite: false }));
    ring2.rotation.x = -Math.PI / 2; ring2.position.y = 0.02;
    g.add(ring2);
    return g;
  }
  function mkCenterMark(radius, color, text) {
    const tex = canvasTex(512, 512, function (c, w, h) {
      c.clearRect(0, 0, w, h);
      c.strokeStyle = color; c.lineWidth = 6;
      c.beginPath(); c.arc(256, 256, 200, 0, Math.PI * 2); c.stroke();
      c.lineWidth = 2; c.beginPath(); c.arc(256, 256, 150, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.arc(256, 256, 90, 0, Math.PI * 2); c.stroke();
      c.font = 'bold 54px Arial'; c.fillStyle = color; c.textAlign = 'center'; c.textBaseline = 'middle';
      if (text) c.fillText(text, 256, 256);
      c.lineWidth = 3;
      for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; c.beginPath(); c.moveTo(256 + Math.cos(a) * 150, 256 + Math.sin(a) * 150); c.lineTo(256 + Math.cos(a) * 200, 256 + Math.sin(a) * 200); c.stroke(); }
    });
    const m = new T.Mesh(new T.CircleGeometry(radius, 48), new T.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.85, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.y = 0.015;
    return m;
  }

  /* =================================================================
   * NEO CITY
   * ================================================================= */
  function buildNeoCity(def, opts) {
    opts = opts || {};
    const G = new T.Group();
    const R = def.radius;
    const floorTex = canvasTex(512, 512, function (c, w, h) {
      c.fillStyle = '#070d1d'; c.fillRect(0, 0, w, h);
      c.strokeStyle = 'rgba(61,242,255,0.55)'; c.lineWidth = 2;
      for (let i = 0; i <= 8; i++) { const p = i * w / 8; c.beginPath(); c.moveTo(p, 0); c.lineTo(p, h); c.stroke(); c.beginPath(); c.moveTo(0, p); c.lineTo(w, p); c.stroke(); }
      c.strokeStyle = 'rgba(255,61,242,0.35)'; c.lineWidth = 5;
      c.strokeRect(0, 0, w, h);
      c.fillStyle = 'rgba(61,242,255,0.10)';
      for (let i = 0; i < 10; i++) { c.beginPath(); c.arc(Math.random() * w, Math.random() * h, 30, 0, Math.PI * 2); c.fill(); }
    });
    floorTex.repeat.set(6, 6);
    const floor = mkFloor(R + 0.4, new T.MeshStandardMaterial({ map: floorTex, color: 0x9fb7ff, roughness: 0.28, metalness: 0.55, emissive: 0x0a1c3a, emissiveIntensity: 0.55 }));
    G.add(floor);
    G.add(mkBoundary(R, def.accent));
    G.add(mkCenterMark(2.2, '#3df2ff', 'NEO'));
    // 바깥 도로 바닥
    const outer = new T.Mesh(new T.RingGeometry(R + 0.4, 60, 64), new T.MeshStandardMaterial({ color: 0x04070f, roughness: 0.8, metalness: 0.2 }));
    outer.rotation.x = -Math.PI / 2; outer.position.y = -0.02; G.add(outer);

    // 빌딩 (창문 텍스처)
    const winTex = canvasTex(128, 256, function (c, w, h) {
      c.fillStyle = '#050912'; c.fillRect(0, 0, w, h);
      for (let y = 6; y < h; y += 14) for (let x = 6; x < w; x += 16) {
        const r = Math.random();
        if (r < 0.42) { c.fillStyle = r < 0.2 ? '#3df2ff' : r < 0.32 ? '#ff3df2' : '#8fa8ff'; c.fillRect(x, y, 9, 8); }
      }
    });
    winTex.repeat.set(1, 2);
    const rnd = rand(4242);
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2 + rnd() * 0.15;
      const dist = R + 4.5 + rnd() * 9;
      const bw = 2.2 + rnd() * 2.4, bh = 5 + rnd() * 13, bd = 2 + rnd() * 2;
      const mat = new T.MeshStandardMaterial({ map: winTex.clone(), emissiveMap: winTex, emissive: new T.Color(i % 3 === 0 ? 0xff3df2 : 0x3df2ff), emissiveIntensity: 0.9, color: 0x1a2338, roughness: 0.5, metalness: 0.4 });
      mat.map.repeat.set(Math.max(1, Math.round(bw / 1.5)), Math.max(1, Math.round(bh / 2.2)));
      const b = new T.Mesh(new T.BoxGeometry(bw, bh, bd), mat);
      b.position.set(Math.cos(a) * dist, bh / 2 - 0.1, Math.sin(a) * dist);
      b.rotation.y = -a + Math.PI / 2;
      G.add(b);
      // 옥상 네온 라인
      const cap = new T.Mesh(new T.BoxGeometry(bw * 1.02, 0.16, bd * 1.02), new T.MeshBasicMaterial({ color: new T.Color(i % 2 ? 0x3df2ff : 0xff3df2) }));
      cap.position.set(b.position.x, bh + 0.05, b.position.z); cap.rotation.y = b.rotation.y; G.add(cap);
    }
    // 홀로그램 빌보드
    const billTex = canvasTex(512, 128, function (c, w, h) {
      c.fillStyle = 'rgba(4,10,28,0.9)'; c.fillRect(0, 0, w, h);
      c.strokeStyle = '#3df2ff'; c.lineWidth = 4; c.strokeRect(4, 4, w - 8, h - 8);
      c.font = 'bold 58px Arial'; c.fillStyle = '#7df4ff'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('FIGHT HEROES', 256, 48);
      c.font = 'bold 26px Arial'; c.fillStyle = '#ff7df4'; c.fillText('NEO CITY · OPEN ARENA', 256, 96);
    });
    for (let i = 0; i < 3 && !opts.showcase; i++) {
      const a = i * Math.PI * 2 / 3 + 0.5;
      const bill = new T.Mesh(new T.PlaneGeometry(7, 1.75), new T.MeshBasicMaterial({ map: billTex, transparent: true, side: T.DoubleSide }));
      bill.position.set(Math.cos(a) * (R + 3.2), 4.2 + i * 0.3, Math.sin(a) * (R + 3.2));
      bill.lookAt(0, 3, 0);
      G.add(bill);
    }
    // 조명
    G.add(new T.HemisphereLight(0x3a5a9a, 0x0a0a18, 0.9));
    const key = new T.DirectionalLight(0xbfe4ff, 1.5); key.position.set(5, 14, 7); G.add(key);
    const p1 = new T.PointLight(0x3df2ff, 2.4, 26); p1.position.set(-8, 5, -6); G.add(p1);
    const p2 = new T.PointLight(0xff3df2, 2.2, 26); p2.position.set(8, 5, 6); G.add(p2);
    // 비 + 별
    const rain = makeParticles(320, 0x9fd7ff, 0.06, R + 9, 14, -11, 0.55);
    rain.position.y = 14; G.add(rain);
    return {
      group: G, key: key,
      animated: [],
      update: function (dt, t) {
        const arr = rain.geometry.attributes.position.array;
        for (let i = 0; i < rain.userData.count; i++) { arr[i * 3 + 1] -= 11 * dt; if (arr[i * 3 + 1] < 0) arr[i * 3 + 1] = 14; }
        rain.geometry.attributes.position.needsUpdate = true;
        p1.intensity = 2.2 + Math.sin(t * 3) * 0.4; p2.intensity = 2.0 + Math.cos(t * 2.4) * 0.4;
      }
    };
  }

  /* =================================================================
   * TITAN COLOSSEUM
   * ================================================================= */
  function buildTitan(def) {
    const G = new T.Group();
    const R = def.radius;
    const floorTex = canvasTex(512, 512, function (c, w, h) {
      c.fillStyle = '#7a6648'; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 900; i++) { c.fillStyle = 'rgba(' + (90 + Math.random() * 60 | 0) + ',' + (70 + Math.random() * 45 | 0) + ',40,0.25)'; c.fillRect(Math.random() * w, Math.random() * h, 4, 4); }
      c.strokeStyle = 'rgba(50,35,20,0.55)'; c.lineWidth = 5;
      for (let i = 0; i <= 4; i++) { const p = i * w / 4; c.beginPath(); c.moveTo(p, 0); c.lineTo(p, h); c.stroke(); c.beginPath(); c.moveTo(0, p); c.lineTo(w, p); c.stroke(); }
      c.strokeStyle = 'rgba(30,20,10,0.7)'; c.lineWidth = 10; c.beginPath(); c.arc(256, 256, 200, 0, Math.PI * 2); c.stroke();
    });
    floorTex.repeat.set(5, 5);
    const floor = mkFloor(R + 0.4, new T.MeshStandardMaterial({ map: floorTex, color: 0xd8c090, roughness: 0.92, metalness: 0.04 }));
    G.add(floor);
    G.add(mkBoundary(R, def.accent));
    G.add(mkCenterMark(2.2, '#ffb347', 'TITAN'));
    // 석주 12개 + 횃불
    const stone = new T.MeshStandardMaterial({ color: 0x9a8768, roughness: 0.9, metalness: 0.05 });
    const torches = [];
    const PH = 6.5;
    if (PILLAR.ready && PILLAR.geo) {
      /* [2027-01-02 Meshy] 실제 석주 GLB — InstancedMesh 12본(1 드로우콜). 원본 높이 1.899m → 6.5m */
      const pScale = PH / 1.8992;
      const pMat = new T.MeshStandardMaterial({ color: 0xa89c86, roughness: 0.86, metalness: 0.06 });
      pMat.name = 'arenaPillarStone';
      const im = new T.InstancedMesh(PILLAR.geo, pMat, 12);
      im.name = 'titanPillars'; im.castShadow = true; im.receiveShadow = false; im.frustumCulled = false;
      const dummy = new T.Object3D();
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        dummy.position.set(Math.cos(a) * (R + 1.5), 0, Math.sin(a) * (R + 1.5));
        dummy.rotation.set(0, -a + Math.PI / 2, 0);
        dummy.scale.setScalar(pScale);
        dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix);
      }
      im.instanceMatrix.needsUpdate = true;
      G.add(im);
      for (let i = 0; i < 12; i++) {
        if (i % 2 !== 0) continue;
        const a = (i / 12) * Math.PI * 2;
        const x = Math.cos(a) * (R + 1.5), z = Math.sin(a) * (R + 1.5);
        const fl = new T.Mesh(new T.SphereGeometry(0.3, 10, 8), new T.MeshBasicMaterial({ color: 0xffb347 }));
        fl.position.set(x, PH + 0.42, z); G.add(fl);
        const li = new T.PointLight(0xff8a3c, 1.8, 16); li.position.set(x, PH + 0.78, z); G.add(li); torches.push({ m: fl, l: li, ph: i });
      }
    } else {
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const x = Math.cos(a) * (R + 1.5), z = Math.sin(a) * (R + 1.5);
        const h = PH;
        const col = new T.Mesh(new T.CylinderGeometry(0.42, 0.52, h, 10), stone);
        col.position.set(x, h / 2, z); col.castShadow = true; G.add(col);
        const cap = new T.Mesh(new T.BoxGeometry(1.25, 0.4, 1.25), stone); cap.position.set(x, h + 0.2, z); G.add(cap);
        const base = new T.Mesh(new T.BoxGeometry(1.35, 0.5, 1.35), stone); base.position.set(x, 0.25, z); G.add(base);
        if (i % 2 === 0) {
          const fl = new T.Mesh(new T.SphereGeometry(0.3, 10, 8), new T.MeshBasicMaterial({ color: 0xffb347 }));
          fl.position.set(x, h + 0.95, z); G.add(fl);
          const li = new T.PointLight(0xff8a3c, 1.8, 16); li.position.set(x, h + 1.2, z); G.add(li); torches.push({ m: fl, l: li, ph: i });
        }
      }
    }
    // 외벽 아치 (링 세그먼트)
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const wall = new T.Mesh(new T.BoxGeometry(3.2, 5.5, 0.9), stone);
      wall.position.set(Math.cos(a) * (R + 5.2), 2.75, Math.sin(a) * (R + 5.2));
      wall.rotation.y = -a + Math.PI / 2;
      G.add(wall);
    }
    // 거대 타이탄 조각상 (원거리 실루엣)
    const darkStone = new T.MeshStandardMaterial({ color: 0x554a3a, roughness: 0.95 });
    [-1, 1].forEach(function (sx) {
      const g = new T.Group();
      const body = new T.Mesh(new T.BoxGeometry(4.5, 9, 3), darkStone); body.position.y = 4.5; g.add(body);
      const head = new T.Mesh(new T.BoxGeometry(2.2, 2.2, 2.2), darkStone); head.position.y = 10.2; g.add(head);
      const armL = new T.Mesh(new T.BoxGeometry(1.3, 6.5, 1.3), darkStone); armL.position.set(-3, 5.6, 0); armL.rotation.z = 0.28; g.add(armL);
      const armR = new T.Mesh(new T.BoxGeometry(1.3, 6.5, 1.3), darkStone); armR.position.set(3, 5.6, 0); armR.rotation.z = -0.28; g.add(armR);
      g.position.set(sx * 12, 0, -R - 8); g.rotation.y = sx * -0.35; G.add(g);
      // 눈 발광
      const eye = new T.Mesh(new T.BoxGeometry(1.4, 0.25, 0.1), new T.MeshBasicMaterial({ color: 0xff7a3c })); eye.position.set(sx * 12, 10.4, -R - 6.85); eye.rotation.y = sx * -0.35; G.add(eye);
    });
    // 조명
    G.add(new T.HemisphereLight(0xffd9a0, 0x201408, 0.85));
    const key = new T.DirectionalLight(0xffd2a0, 2.0); key.position.set(-6, 15, 8); G.add(key);
    const dust = makeParticles(140, 0xffcf8a, 0.07, R + 3, 8, 0.7, 0.5); G.add(dust);
    return {
      group: G, key: key,
      animated: torches.map(function (o) { return o.m; }),
      update: function (dt, t) {
        updateParticles(dust, dt);
        torches.forEach(function (o) {
          const f = 0.82 + Math.sin(t * 9 + o.ph) * 0.12 + Math.sin(t * 23 + o.ph) * 0.06;
          o.m.scale.setScalar(f); o.l.intensity = 1.6 * f;
        });
      }
    };
  }

  /* =================================================================
   * HELL ARENA
   * ================================================================= */
  function buildHell(def) {
    const G = new T.Group();
    const R = def.radius;
    const lavaTex = canvasTex(512, 512, function (c, w, h) {
      c.fillStyle = '#1a0a06'; c.fillRect(0, 0, w, h);
      // 균열
      c.strokeStyle = '#ff5a1c'; c.lineWidth = 3;
      for (let i = 0; i < 26; i++) {
        let x = Math.random() * w, y = Math.random() * h;
        c.beginPath(); c.moveTo(x, y);
        for (let k = 0; k < 8; k++) { x += (Math.random() - 0.5) * 60; y += (Math.random() - 0.5) * 60; c.lineTo(x, y); }
        c.stroke();
      }
      c.strokeStyle = 'rgba(255,190,60,0.9)'; c.lineWidth = 1.2;
      for (let i = 0; i < 14; i++) {
        let x = Math.random() * w, y = Math.random() * h;
        c.beginPath(); c.moveTo(x, y);
        for (let k = 0; k < 8; k++) { x += (Math.random() - 0.5) * 60; y += (Math.random() - 0.5) * 60; c.lineTo(x, y); }
        c.stroke();
      }
    });
    lavaTex.repeat.set(4, 4);
    const floor = mkFloor(R + 0.4, new T.MeshStandardMaterial({ map: lavaTex, color: 0x9a8a84, emissiveMap: lavaTex, emissive: new T.Color(0xff5a1c), emissiveIntensity: 1.15, roughness: 0.85, metalness: 0.1 }));
    G.add(floor);
    G.add(mkBoundary(R, def.accent));
    G.add(mkCenterMark(2.2, '#ff5a1c', 'HELL'));
    // 용암 지대
    const lavaMat = new T.MeshBasicMaterial({ color: new T.Color(0xff4a1c), transparent: true, opacity: 0.92 });
    const lava = new T.Mesh(new T.RingGeometry(R + 1.6, 70, 64), lavaMat);
    lava.rotation.x = -Math.PI / 2; lava.position.y = -0.35; G.add(lava);
    // 용암 발광 링
    const glowRing = new T.Mesh(new T.RingGeometry(R + 0.4, R + 1.7, 64), new T.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.55, side: T.DoubleSide, depthWrite: false }));
    glowRing.rotation.x = -Math.PI / 2; glowRing.position.y = -0.2; G.add(glowRing);
    // 화산 암석 첨탑
    const rock = new T.MeshStandardMaterial({ color: 0x2a1612, roughness: 0.95, metalness: 0.05 });
    const rnd = rand(777);
    for (let i = 0; i < 22; i++) {
      const a = rnd() * Math.PI * 2, d = R + 3 + rnd() * 14;
      const h = 3 + rnd() * 11;
      const sp = new T.Mesh(new T.ConeGeometry(1 + rnd() * 1.6, h, 6), rock);
      sp.position.set(Math.cos(a) * d, h / 2 - 0.4, Math.sin(a) * d);
      sp.rotation.y = rnd() * 3; G.add(sp);
    }
    // 화산 (배경)
    const volc = new T.Mesh(new T.ConeGeometry(14, 16, 12), new T.MeshStandardMaterial({ color: 0x1c0c0a, roughness: 1, emissive: 0x551505, emissiveIntensity: 0.7 }));
    volc.position.set(0, 6, -R - 22); G.add(volc);
    const crater = new T.Mesh(new T.SphereGeometry(2.6, 10, 8), new T.MeshBasicMaterial({ color: 0xff7a2c }));
    crater.position.set(0, 14.2, -R - 22); G.add(crater);
    // 조명
    G.add(new T.HemisphereLight(0xff6a3c, 0x160404, 0.75));
    const key = new T.DirectionalLight(0xff9a5c, 1.8); key.position.set(4, 14, 6); G.add(key);
    const p1 = new T.PointLight(0xff3a14, 3.2, 30); p1.position.set(0, 3, 0); G.add(p1);
    const embers = makeParticles(180, 0xffb347, 0.09, R + 4, 10, 1.6, 0.8); G.add(embers);
    return {
      group: G, key: key,
      animated: [crater, floor],
      update: function (dt, t) {
        updateParticles(embers, dt);
        floor.material.emissiveIntensity = 1.0 + Math.sin(t * 2.2) * 0.22;
        p1.intensity = 2.9 + Math.sin(t * 5.5) * 0.5;
        crater.scale.setScalar(1 + Math.sin(t * 1.7) * 0.08);
      }
    };
  }

  /* =================================================================
   * INFINITY ZONE
   * ================================================================= */
  function buildInfinity(def) {
    const G = new T.Group();
    const R = def.radius;
    const floorTex = canvasTex(512, 512, function (c, w, h) {
      const grd = c.createRadialGradient(256, 256, 10, 256, 256, 256);
      grd.addColorStop(0, '#2a1a6a'); grd.addColorStop(0.55, '#140b3a'); grd.addColorStop(1, '#070318');
      c.fillStyle = grd; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 220; i++) { c.fillStyle = 'rgba(190,220,255,' + (0.3 + Math.random() * 0.7) + ')'; const s = Math.random() < 0.1 ? 2.4 : 1.2; c.fillRect(Math.random() * w, Math.random() * h, s, s); }
      c.strokeStyle = 'rgba(154,107,255,0.8)'; c.lineWidth = 3;
      c.beginPath(); c.arc(256, 256, 220, 0, Math.PI * 2); c.stroke();
      c.strokeStyle = 'rgba(61,242,255,0.65)'; c.lineWidth = 2;
      c.beginPath(); c.arc(256, 256, 170, 0, Math.PI * 2); c.stroke();
      c.font = 'bold 40px Arial'; c.fillStyle = '#9fe8ff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('∞', 256, 256);
    });
    const floor = mkFloor(R + 0.4, new T.MeshStandardMaterial({ map: floorTex, color: 0xcabfff, emissiveMap: floorTex, emissive: 0x5a3aff, emissiveIntensity: 0.75, roughness: 0.3, metalness: 0.6 }));
    G.add(floor);
    G.add(mkBoundary(R, def.accent));
    // 에너지 회전 고리
    const ringMat = new T.MeshStandardMaterial({ color: 0x111122, emissive: new T.Color(def.accent), emissiveIntensity: 2.2, metalness: 0.7, roughness: 0.25 });
    const ring1 = new T.Mesh(new T.TorusGeometry(R + 2.2, 0.12, 8, 100), ringMat);
    ring1.rotation.x = Math.PI / 2; ring1.position.y = 0.4; G.add(ring1);
    const ring2 = new T.Mesh(new T.TorusGeometry(R + 1.2, 0.07, 8, 100), new T.MeshStandardMaterial({ color: 0x111122, emissive: new T.Color(def.accent2), emissiveIntensity: 2.2, metalness: 0.7, roughness: 0.25 }));
    ring2.rotation.x = Math.PI / 2.3; ring2.position.y = 3.2; G.add(ring2);
    // 별
    const starGeo = new T.BufferGeometry();
    const N = 900, sp = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      const a = Math.random() * Math.PI * 2, e = Math.acos(Math.random() * 1.6 - 0.6), r = 55 + Math.random() * 30;
      sp[i * 3] = Math.sin(e) * Math.cos(a) * r; sp[i * 3 + 1] = Math.abs(Math.cos(e)) * r * 0.7 - 5; sp[i * 3 + 2] = Math.sin(e) * Math.sin(a) * r;
    }
    starGeo.setAttribute('position', new T.BufferAttribute(sp, 3));
    const stars = new T.Points(starGeo, new T.PointsMaterial({ color: 0xbfd6ff, size: 0.55, transparent: true, opacity: 0.9, depthWrite: false, sizeAttenuation: true }));
    G.add(stars);
    // 성운 스프라이트 (큰 반투명 구체)
    const neb1 = new T.Mesh(new T.SphereGeometry(60, 16, 12), new T.MeshBasicMaterial({ color: 0x3a1a8a, transparent: true, opacity: 0.22, side: T.BackSide, depthWrite: false }));
    G.add(neb1);
    // 부유 암석
    const rocks = [];
    const rnd = rand(99);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + rnd() * 0.3, d = R + 3.5 + rnd() * 8;
      const m = new T.Mesh(new T.IcosahedronGeometry(0.5 + rnd() * 0.9, 0), new T.MeshStandardMaterial({ color: 0x4a3a7a, roughness: 0.7, metalness: 0.3, emissive: 0x2a1a6a, emissiveIntensity: 0.6 }));
      m.position.set(Math.cos(a) * d, 2 + rnd() * 6, Math.sin(a) * d);
      m.userData = { y: m.position.y, ph: rnd() * 6, sp: 0.3 + rnd() * 0.5 };
      G.add(m); rocks.push(m);
    }
    // 조명
    G.add(new T.HemisphereLight(0x7a6aff, 0x0a0420, 0.8));
    const key = new T.DirectionalLight(0xbfd0ff, 1.6); key.position.set(6, 14, -6); G.add(key);
    const p1 = new T.PointLight(0x9a6bff, 2.6, 28); p1.position.set(-7, 5, 5); G.add(p1);
    const p2 = new T.PointLight(0x3df2ff, 2.2, 28); p2.position.set(7, 5, -5); G.add(p2);
    const dust = makeParticles(150, 0xbfd6ff, 0.08, R + 5, 9, 0.5, 0.65); G.add(dust);
    return {
      group: G, key: key,
      animated: [ring1, ring2, stars].concat(rocks),
      update: function (dt, t) {
        updateParticles(dust, dt);
        ring1.rotation.z += dt * 0.25; ring2.rotation.z -= dt * 0.4;
        stars.rotation.y += dt * 0.012;
        rocks.forEach(function (m) { m.position.y = m.userData.y + Math.sin(t * m.userData.sp + m.userData.ph) * 0.5; m.rotation.y += dt * 0.4; m.rotation.x += dt * 0.2; });
        p1.intensity = 2.4 + Math.sin(t * 2.6) * 0.5; p2.intensity = 2.1 + Math.cos(t * 2.1) * 0.4;
      }
    };
  }

/* [v7.14 · 2026-12-29] 정적 메시 재질별 병합 유틸 — 같은 재질의 정적 메시를 하나의 BufferGeometry 로 합쳐 드로우콜을 줄인다. */
function mergeStaticMeshes(THREE, root, skipFn, opts) {
  opts = opts || {};
  try {
    root.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
    const buckets = new Map();
    function walk(o) {
      if (o !== root && skipFn && skipFn(o)) return;
      if (o !== root && o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && o.visible && o.children.length === 0 &&
          o.geometry && o.material && !Array.isArray(o.material) && o.material.uuid &&
          o.geometry.attributes && o.geometry.attributes.position &&
          !(o.geometry.morphAttributes && Object.keys(o.geometry.morphAttributes).length)) {
        const key = o.material.uuid + '|' + (o.renderOrder || 0) + '|' + (o.castShadow ? 1 : 0) + '|' + (o.receiveShadow ? 1 : 0);
        let b = buckets.get(key);
        if (!b) { b = []; buckets.set(key, b); }
        b.push(o);
        return;
      }
      for (let i = 0; i < o.children.length; i++) walk(o.children[i]);
    }
    walk(root);
    let n = 0;
    buckets.forEach(function (list) {
      if (list.length < 2) return;
      let total = 0, hasUv = false;
      const prepped = [];
      for (let i = 0; i < list.length; i++) {
        const o = list[i];
        const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
        const m = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
        g.applyMatrix4(m);
        if (g.attributes.uv) hasUv = true;
        total += g.attributes.position.count;
        prepped.push({ g: g, o: o });
      }
      const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3);
      const uv = hasUv ? new Float32Array(total * 2) : null;
      let off = 0;
      for (let i = 0; i < prepped.length; i++) {
        const g = prepped[i].g, c = g.attributes.position.count;
        pos.set(g.attributes.position.array.subarray(0, c * 3), off * 3);
        if (g.attributes.normal) nor.set(g.attributes.normal.array.subarray(0, c * 3), off * 3);
        if (uv && g.attributes.uv) uv.set(g.attributes.uv.array.subarray(0, c * 2), off * 2);
        off += c;
        g.dispose();
      }
      const ng = new THREE.BufferGeometry();
      ng.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      ng.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      if (uv) ng.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      ng.computeBoundingSphere();
      const first = list[0];
      const mesh = new THREE.Mesh(ng, first.material);
      mesh.castShadow = first.castShadow; mesh.receiveShadow = first.receiveShadow;
      mesh.renderOrder = first.renderOrder || 0;
      mesh.name = (opts.namePrefix || 'merged') + ':' + list.length;
      mesh.userData.mergedCount = list.length;
      root.add(mesh);
      for (let i = 0; i < list.length; i++) { const o = list[i]; if (o.parent) o.parent.remove(o); }
      n++;
    });
    return n;
  } catch (e) { return 0; }
}

  const BUILDERS = { neo: buildNeoCity, titan: buildTitan, hell: buildHell, infinity: buildInfinity };

  /* [v2.1] 아레나 자원 해제 — 경기/경기장 선택 화면을 떠날 때 지오메트리·재질·CanvasTexture 를 반납해 GPU 메모리 누수 방지
   *  · scene.environment 로 쓰이는 공유 큐브맵(_envCube)은 재사용하므로 건드리지 않는다. */
  function disposeArena(arena) {
    if (!arena) return;
    try {
      if (arena.group) arena.group.traverse(function (o) {
        if (o.geometry && !o.geometry.__meshyShared) { try { o.geometry.dispose(); } catch (e) {} }
        const ms = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []);
        ms.forEach(function (m) {
          if (!m) return;
          ['map', 'alphaMap', 'emissiveMap', 'bumpMap', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap'].forEach(function (k) {
            const tx = m[k]; if (tx && tx.dispose) { try { tx.dispose(); } catch (e) {} }
          });
          try { m.dispose(); } catch (e) {}
        });
      });
      if (arena.key && arena.key.shadow && arena.key.shadow.map) { try { arena.key.shadow.map.dispose(); arena.key.shadow.map = null; } catch (e) {} }
    } catch (e) {}
  }

  FH.Arena = {
    dispose: disposeArena,
    preloadPillar: loadPillarGeo,
    pillarInfo: function () { return { ready: PILLAR.ready, failed: PILLAR.failed, tris: PILLAR.tris }; },
    build: function (id, opts) {
      opts = opts || {};
      const def = FH.DATA.ARENA_MAP[id] || FH.DATA.ARENAS[0];
      const a = BUILDERS[def.id](def, opts);
      a.id = def.id; a.def = def;
      a.group.name = 'arena_' + def.id;
      // [v7.14] 아레나 정적 메시 재질별 병합(애니메이션 오브젝트는 제외) — 드로우콜 절감
      try {
        const __animSet = new Set(a.animated || []);
        mergeStaticMeshes(T, a.group, function (o) { return __animSet.has(o); }, { namePrefix: 'arena' });
      } catch (eMerge) {}
      // 그림자 설정
      if (a.key) {
        a.key.castShadow = !!(opts.shadows !== false);
        if (a.key.shadow) {
          a.key.shadow.mapSize.set(opts.shadowSize || 1024, opts.shadowSize || 1024);
          const sc = a.key.shadow.camera;
          sc.left = -13; sc.right = 13; sc.top = 13; sc.bottom = -13; sc.near = 1; sc.far = 40;
          a.key.shadow.bias = -0.0012;
        }
      }
      a.defaultFog = { color: def.fog, density: 0.014 };
      return a;
    },
    getEnvMap: getEnvMap,
    // 타이틀/선택 화면용 미니 쇼케이스 (바닥 + 조명만 재사용)
    buildShowcase: function (id, shadows) {
      return this.build(id || 'neo', { shadows: shadows, showcase: true });
    }
  };
})(window);
