/* HEROES: SKY WAR — gfx3d.js : Three.js r160 2.5D 렌더러 — 3D 기체 고도화판
 *  - 카메라: PerspectiveCamera(fov 38) — z=0 평면의 세로 100 유닛이 화면 높이와 1:1 로 매핑된다.
 *  - 플레이어 5기 · 적 15종(shape 7종) · 보스 5종: 다층 동체 · 후퇴익/카나드 · 반사 캐노피 · 트윈 엔진 노즐 ·
 *    가변 에프터버너 화염 · 실시간 롤(뱅킹) · 회전 로터/에너지 링 · 피격 플래시 · 보스 부위별 디테일
 *  - 성능: 정적 파트는 재질별 1개 메시로 베이크(드로우 콜 절감), 동적 파트(로터·링·화염·플래시·코어)는 태그로 분리
 *  - WebGL 실패/컨텍스트 손실 시 mode='2d' 로 내려가고 gfx2d.js 가 전체를 2D Canvas 로 그린다. */
(function () {
  'use strict';
  var SW = window.SW;
  var T = window.THREE;

  var g = SW.g3 = {
    ok: false, mode: '2d', renderer: null, scene: null, camera: null,
    fov: 38, camDist: 145.2, themeIdx: 0, lost: false, err: '',
    attract: true, attractT: 0,
    bgRoot: null, world: null, bgLayers: [], clouds: [], stars: null,
    player: null, shipId: null, bossH: null,
    enemyTpl: {}, wingMeshes: [], shieldMesh: null, shieldRing: null,
    tplCache: {}, envTex: null, pDyn: null, bossDyn: null, wingFx: [],
    droneMeshes: [], droneFx: [], droneStyle: null,
    fxRoot: null, fxList: [], fxStats: { count: 0, kinds: {} }, cineCam: null,
    /* [v0.7.0 Phase 2] Mini3D 게임 런타임 연동 상태 */
    mini: null, quality: 'high', qualityMode: 'auto', qualityEff: 'high', particleCap: 500,
    cloudLimit: 18, camPunch: null, punchCount: 0, fallbackReason: '', disposeCount: 0
  };

  /* ---------------- 머티리얼 / 지오메트리 헬퍼 ---------------- */
  function std(color, o) {
    o = o || {};
    return new T.MeshStandardMaterial({
      color: color,
      metalness: o.metal != null ? o.metal : 0.55,
      roughness: o.rough != null ? o.rough : 0.38,
      emissive: o.em != null ? o.em : 0x000000,
      emissiveIntensity: o.ei != null ? o.ei : 1,
      envMapIntensity: o.env != null ? o.env : 0.9,
      side: o.side === 2 ? T.DoubleSide : T.FrontSide
    });
  }
  /* 투명/반사 캐노피 — 금속 반사 + 약한 발광 + 반투명 */
  function glass(color, em, op) {
    return new T.MeshStandardMaterial({
      color: color, metalness: 0.95, roughness: 0.06, envMapIntensity: 1.9,
      emissive: em != null ? em : 0x1a2c44, emissiveIntensity: 0.55,
      transparent: true, opacity: op != null ? op : 0.56, depthWrite: false, side: T.DoubleSide
    });
  }
  function glowM(color, op) {
    return new T.MeshBasicMaterial({
      color: color, transparent: true, opacity: op != null ? op : 1,
      blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false
    });
  }
  function mesh(geo, mat, x, y, z) {
    var m = new T.Mesh(geo, mat);
    if (x != null) m.position.set(x, y || 0, z || 0);
    return m;
  }
  function box(w, h, d, mat, x, y, z) { return mesh(new T.BoxGeometry(w, h, d), mat, x, y, z); }
  function cyl(rt, rb, h, seg, mat, x, y, z) { return mesh(new T.CylinderGeometry(rt, rb, h, seg), mat, x, y, z); }
  function cone(r, h, seg, mat, x, y, z) { return mesh(new T.ConeGeometry(r, h, seg), mat, x, y, z); }
  function coneDown(r, h, seg, mat, x, y, z) { var geo = new T.ConeGeometry(r, h, seg); geo.rotateX(Math.PI); return mesh(geo, mat, x, y, z); }
  function sph(r, mat, x, y, z) { return mesh(new T.SphereGeometry(r, 12, 10), mat, x, y, z); }
  function torus(r, tube, mat, x, y, z, seg) { return mesh(new T.TorusGeometry(r, tube, 8, seg || 26), mat, x, y, z); }
  function extrude(pts, depth, mat) {
    var sh = new T.Shape();
    sh.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length; i++) sh.lineTo(pts[i][0], pts[i][1]);
    sh.closePath();
    var geo = new T.ExtrudeGeometry(sh, { depth: depth, bevelEnabled: false });
    geo.translate(0, 0, -depth / 2);
    return new T.Mesh(geo, mat);
  }
  function mirrorX(m) {
    var c = m.clone();
    c.scale.x *= -1;
    c.position.x *= -1;
    if (m.rotation) { c.rotation.copy(m.rotation); c.rotation.z = -m.rotation.z; }
    return c;
  }
  function glowDisc(r, color, x, y, z, op) {
    return mesh(new T.CircleGeometry(r, 14), glowM(color, op), x, y, z);
  }

  /* ---------------- 동적 파트 태그 ---------------- */
  function dynTag(obj, tag, spin, ph) {
    obj.userData.dyn = true; obj.userData.tag = tag;
    if (spin != null) obj.userData.spin = spin;
    if (ph != null) obj.userData.ph = ph;
    return obj;
  }
  /* 회전 로터/프로펠러/터빈 — XY 평면에서 Z축 회전(탑뷰에서 보임). 날개+허브를 1개 메시로 병합(드로우 콜 1) */
  function rotor(r, blades, mat, hubMat, x, y, z, spin) {
    var list = [];
    for (var i = 0; i < blades; i++) {
      var bg = new T.BoxGeometry(r * 1.9, r * 0.26, 0.06).toNonIndexed();
      bg.rotateZ(i * Math.PI / blades);
      list.push(bg);
    }
    if (hubMat) {
      var hg = new T.CylinderGeometry(r * 0.34, r * 0.34, 0.12, 8).toNonIndexed();
      hg.rotateX(Math.PI / 2);
      list.push(hg);
    }
    var m = new T.Mesh(mergeGeos(list), mat);
    m.position.set(x, y, z || 0);
    return dynTag(m, 'rotor', spin != null ? spin : 18);
  }
  /* 회전 에너지 링 */
  function energyRing(r, tube, mat, x, y, z, spin, seg) {
    var t = torus(r, tube, mat, x, y, z || 0, seg || 22);
    return dynTag(t, 'ring', spin != null ? spin : 1.2);
  }
  /* 가변 에프터버너 화염 — 정점 색상 그라데이션 1개 메시(노즐 백열 → 끝단 소멸) */
  function addFlame(parent, x, y, z, r, len, cOut, cIn) {
    var geo = new T.ConeGeometry(r, len, 10, 4);
    geo.rotateX(Math.PI); geo.translate(0, -len / 2, 0);
    var posA = geo.getAttribute('position'), n = posA.count;
    var col = new Float32Array(n * 3);
    var cB = new T.Color(cIn), cM = new T.Color(cOut), cT = new T.Color(0x000000);
    var tmp = new T.Color();
    for (var i = 0; i < n; i++) {
      var t = Math.max(0, Math.min(1, -posA.getY(i) / len));
      if (t < 0.45) tmp.copy(cB).lerp(cM, t / 0.45);
      else tmp.copy(cM).lerp(cT, (t - 0.45) / 0.55);
      col[i * 3] = tmp.r; col[i * 3 + 1] = tmp.g; col[i * 3 + 2] = tmp.b;
    }
    geo.setAttribute('color', new T.BufferAttribute(col, 3));
    var mat = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.92, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, toneMapped: false, fog: false });
    var m = new T.Mesh(geo, mat);
    m.position.set(x, y, z || 0);
    dynTag(m, 'flame', null, Math.random() * 6.28);
    parent.add(m);
    return m;
  }
  /* 피격 플래시 셸 */
  function flashShell(sx, sy, sz, mat) {
    var m = sph(1, mat || flashMaterial(), 0, 0, 0.1);
    m.scale.set(sx, sy, sz);
    dynTag(m, 'flash', null);
    m.visible = false;
    return m;
  }
  var _flashMat = null;
  function flashMaterial() {
    if (!_flashMat) _flashMat = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
    return _flashMat;
  }

  /* ---------------- 정적 메시 베이크 (재질별 병합) ---------------- */
  function flipWinding(geo) {
    var attrs = ['position', 'normal', 'uv'];
    for (var a = 0; a < attrs.length; a++) {
      var at = geo.getAttribute(attrs[a]); if (!at) continue;
      var arr = at.array, n = at.itemSize;
      for (var i = 0; i + 2 < at.count; i += 3) {
        for (var k = 0; k < n; k++) {
          var i1 = (i + 1) * n + k, i2 = (i + 2) * n + k;
          var tmp = arr[i1]; arr[i1] = arr[i2]; arr[i2] = tmp;
        }
      }
      at.needsUpdate = true;
    }
  }
  function mergeGeos(list) {
    var total = 0, hasUv = true, i;
    for (i = 0; i < list.length; i++) {
      total += list[i].getAttribute('position').count;
      if (!list[i].getAttribute('uv')) hasUv = false;
    }
    var pos = new Float32Array(total * 3), nor = new Float32Array(total * 3);
    var uv = hasUv ? new Float32Array(total * 2) : null;
    var o = 0;
    for (i = 0; i < list.length; i++) {
      var p = list[i].getAttribute('position'), nn = list[i].getAttribute('normal'), u = list[i].getAttribute('uv');
      pos.set(p.array, o * 3); if (nn) nor.set(nn.array, o * 3); if (uv && u) uv.set(u.array, o * 2);
      o += p.count;
      list[i].dispose();
    }
    var geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new T.BufferAttribute(nor, 3));
    if (uv) geo.setAttribute('uv', new T.BufferAttribute(uv, 2));
    geo.computeBoundingSphere();
    return geo;
  }
  function bake(root) {
    root.updateMatrixWorld(true);
    var buckets = [], dyn = [];
    (function walk(node) {
      for (var i = 0; i < node.children.length; i++) {
        var c = node.children[i];
        if (c.userData && c.userData.dyn) { dyn.push(c); continue; }
        if (c.isMesh) {
          var geo = c.geometry.index ? c.geometry.toNonIndexed() : c.geometry.clone();
          var neg = c.matrixWorld.determinant() < 0;
          geo.applyMatrix4(c.matrixWorld);
          if (neg) flipWinding(geo);
          var b = null;
          for (var k = 0; k < buckets.length; k++) if (buckets[k].mat === c.material) { b = buckets[k]; break; }
          if (!b) { b = { mat: c.material, list: [] }; buckets.push(b); }
          b.list.push(geo);
        }
        walk(c);
      }
    })(root);
    var out = new T.Group();
    for (var i = 0; i < buckets.length; i++) out.add(new T.Mesh(mergeGeos(buckets[i].list), buckets[i].mat));
    for (var d = 0; d < dyn.length; d++) {
      var o = dyn[d];
      var p = new T.Vector3(), q = new T.Quaternion(), s = new T.Vector3();
      o.matrixWorld.decompose(p, q, s);
      o.position.copy(p); o.quaternion.copy(q); o.scale.copy(s);
      out.add(o);
    }
    return out;
  }
  function collectDyn(root) {
    var res = { rotors: [], rings: [], flames: [], flash: [], cores: [], wings: [], swivels: [] };
    root.traverse(function (o) {
      var u = o.userData; if (!u || !u.dyn) return;
      if (u.tag === 'rotor') res.rotors.push(o);
      else if (u.tag === 'ring') res.rings.push(o);
      else if (u.tag === 'flame') res.flames.push(o);
      else if (u.tag === 'flash') res.flash.push(o);
      else if (u.tag === 'core') res.cores.push(o);
      else if (u.tag === 'wing') res.wings.push(o);
      else if (u.tag === 'swivel') res.swivels.push(o);
    });
    return res;
  }
  function countMeshes(root) {
    var c = { meshes: 0, tris: 0 };
    if (!root) return c;
    root.traverse(function (o) {
      if (!o.isMesh) return;
      c.meshes++;
      var pos = o.geometry.getAttribute('position');
      if (pos) c.tris += ((o.geometry.index ? o.geometry.index.count : pos.count) / 3) | 0;
    });
    return c;
  }

  /* ============================================================
   *  플레이어 기체 5종 모델 (정면 = +Y, 기수 상방)
   * ============================================================ */
  function buildArc(grp) {
    var red = std(0xc21b20, { metal: 0.62, rough: 0.3 });
    var redD = std(0x6e0c14, { metal: 0.55, rough: 0.42 });
    var gold = std(0xffc24a, { metal: 0.88, rough: 0.22 });
    var dark = std(0x1a1e2a, { metal: 0.72, rough: 0.34 });
    var glassM = glass(0xffe08a, 0xffb02e, 0.5);
    /* 다층 동체: 하부 육각 동체 + 상부 척추 데크 */
    var hull = cyl(0.44, 0.92, 3.0, 6, red, 0, -0.15, 0); hull.rotation.y = Math.PI / 6; grp.add(hull);
    var spine = extrude([[0, 1.75], [0.34, 1.05], [0.3, -1.1], [0, -1.85], [-0.3, -1.1], [-0.34, 1.05]], 0.34, redD); spine.position.set(0, 0.1, 0.4); grp.add(spine);
    /* 기수 콘 + 골드 팁 + 센서 핏ot */
    var nose = cone(0.44, 1.55, 6, red, 0, 2.05, 0); nose.rotation.y = Math.PI / 6; grp.add(nose);
    grp.add(cone(0.2, 0.95, 8, gold, 0, 3.2, 0));
    grp.add(box(0.05, 0.8, 0.05, dark, 0, 3.85, 0));
    /* 측면 흡기 덕트 + 골드 립 */
    grp.add(box(0.34, 1.25, 0.6, dark, 0.66, -0.55, 0.02));
    grp.add(box(0.34, 1.25, 0.6, dark, -0.66, -0.55, 0.02));
    grp.add(box(0.36, 0.18, 0.64, gold, 0.66, 0.1, 0.02));
    grp.add(box(0.36, 0.18, 0.64, gold, -0.66, 0.1, 0.02));
    /* 후퇴 주익 + 앞전 골드 스트립 + 윙팁 미사일 레일/윙렛 */
    var wl = extrude([[0.48, 0.95], [1.35, 0.42], [3.05, -0.95], [2.8, -1.7], [1.45, -1.5], [0.5, -1.95]], 0.16, redD); wl.position.z = 0.02; grp.add(wl); grp.add(mirrorX(wl));
    var le = box(1.95, 0.11, 0.1, gold, 1.66, 0.24, 0.12); le.rotation.z = 0.52; grp.add(le); grp.add(mirrorX(le));
    [1, -1].forEach(function (s) {
      grp.add(cyl(0.09, 0.09, 1.9, 6, gold, s * 2.92, -1.05, 0.1));
      grp.add(cone(0.09, 0.42, 6, dark, s * 2.92, 0.11, 0.1));
      var wf = box(0.06, 0.95, 0.42, redD, s * 2.86, -1.35, 0.24); wf.rotation.z = s * 0.22; grp.add(wf);
    });
    /* 카나드 (전방 소형 후퇴익) */
    var can = extrude([[0.4, 1.5], [0.95, 1.22], [1.05, 0.88], [0.4, 1.0]], 0.1, gold); can.position.z = 0.05; grp.add(can); grp.add(mirrorX(can));
    /* 트윈 경사 수직미익 */
    [1, -1].forEach(function (s) {
      var tf = box(0.07, 1.0, 0.5, redD, s * 0.62, -1.5, 0.26); tf.rotation.z = s * 0.14; grp.add(tf);
    });
    /* 캐노피: 반사 유리 + 프레임 + 시트 */
    var cp = sph(0.36, glassM, 0, 0.92, 0.46); cp.scale.set(0.8, 1.62, 0.72); grp.add(cp);
    grp.add(box(0.52, 0.07, 0.1, gold, 0, 1.08, 0.56));
    grp.add(box(0.12, 0.42, 0.12, dark, 0, 0.86, 0.5));
    /* 트윈 엔진 노즐 + 내부 터빈 로터 + 가변 화염 */
    [0.5, -0.5].forEach(function (sx) {
      grp.add(cyl(0.3, 0.38, 0.75, 10, dark, sx, -1.95, 0));
      grp.add(torus(0.34, 0.055, gold, sx, -2.3, 0, 14));
      grp.add(glowDisc(0.26, 0xffd27a, sx, -2.31, 0.03, 0.95));
      grp.add(rotor(0.24, 4, gold, null, sx, -2.2, 0.3, 22));
      addFlame(grp, sx, -2.33, 0, 0.27, 1.55, 0xff8a3c, 0xfff0c0);
    });
    grp.add(flashShell(1.85, 2.5, 0.9));
  }

  function buildAegis(grp) {
    var blue = std(0x2563c9, { metal: 0.6, rough: 0.32 });
    var steel = std(0xd9e3f2, { metal: 0.86, rough: 0.22 });
    var navy = std(0x12224a, { metal: 0.6, rough: 0.4 });
    var dark = std(0x0d1730, { metal: 0.7, rough: 0.35 });
    var glassM = glass(0x9fe6ff, 0x3fb8ff, 0.56);
    var gl1 = glowM(0x7fe0ff, 0.9);
    /* 다층 동체: 주 동체 + 상부 장갑 + 노즈 */
    var bodyA = cyl(0.5, 0.85, 2.9, 6, blue, 0, -0.2, 0); bodyA.rotation.y = Math.PI / 6; grp.add(bodyA);
    grp.add(box(0.62, 2.0, 0.3, navy, 0, 0.2, 0.42));
    var noseA = cone(0.5, 1.5, 6, steel, 0, 2.0, 0); noseA.rotation.y = Math.PI / 6; grp.add(noseA);
    grp.add(cone(0.2, 0.6, 8, blue, 0, 2.95, 0));
    /* 넓은 델타 글라이딩 윙 + 카나드 */
    var dw = extrude([[0.55, 0.9], [2.45, -0.35], [2.25, -1.25], [0.6, -1.75]], 0.14, blue); dw.position.z = 0.0; grp.add(dw); grp.add(mirrorX(dw));
    var dwg = box(1.35, 0.09, 0.1, steel, 1.5, 0.35, 0.1); dwg.rotation.z = 0.6; grp.add(dwg); grp.add(mirrorX(dwg));
    var canA = extrude([[0.42, 1.55], [1.0, 1.3], [1.08, 0.96], [0.42, 1.05]], 0.09, steel); grp.add(canA); grp.add(mirrorX(canA));
    /* 이지스 실드 링: 고정 스파이크 허브 + 회전 이중 에너지 링 */
    grp.add(torus(1.78, 0.16, steel, 0, -0.35, 0, 30));
    grp.add(torus(1.02, 0.09, blue, 0, -0.35, 0.06, 22));
    var hub = sph(0.52, steel, 0, -0.35, 0.16); hub.scale.set(1, 1, 0.55); grp.add(hub);
    for (var sa = 0; sa < 4; sa++) {
      var sp = box(3.4, 0.14, 0.1, navy, 0, -0.35, 0.02); sp.rotation.z = sa * Math.PI / 4; grp.add(sp);
    }
    grp.add(energyRing(1.35, 0.06, gl1, 0, -0.35, 0.22, 2.2, 26));
    grp.add(energyRing(0.72, 0.045, gl1, 0, -0.35, 0.26, -3.2, 20));
    /* 캐노피 */
    var cpA = sph(0.34, glassM, 0, 0.85, 0.45); cpA.scale.set(0.82, 1.5, 0.7); grp.add(cpA);
    grp.add(box(0.48, 0.06, 0.1, steel, 0, 1.02, 0.55));
    /* 트윈 엔진 */
    [0.45, -0.45].forEach(function (sx) {
      grp.add(cyl(0.26, 0.32, 0.6, 8, dark, sx, -1.72, 0));
      grp.add(torus(0.3, 0.05, steel, sx, -2.0, 0, 14));
      grp.add(glowDisc(0.22, 0x7fe0ff, sx, -2.02, 0.03, 0.95));
      grp.add(rotor(0.2, 4, steel, null, sx, -1.9, 0.3, 18));
      addFlame(grp, sx, -2.03, 0, 0.23, 1.3, 0x3fb8ff, 0xdcf6ff);
    });
    grp.add(flashShell(2.4, 2.3, 0.9));
  }

  function buildStorm(grp) {
    var st = std(0xcfd8e4, { metal: 0.88, rough: 0.2 });
    var nv = std(0x1a2a4f, { metal: 0.62, rough: 0.38 });
    var gd = std(0xffcc4d, { metal: 0.88, rough: 0.24 });
    var dark = std(0x141c2e, { metal: 0.7, rough: 0.36 });
    var coil = glowM(0x8ff0ff, 0.95);
    var glassM = glass(0x8ff0ff, 0x44d0ff, 0.55);
    /* 중앙 포드 (다층) + 상부 장갑 */
    grp.add(box(0.78, 3.0, 0.5, st, 0, -0.1, 0));
    grp.add(box(0.5, 2.2, 0.34, nv, 0, 0.1, 0.36));
    var nS = cone(0.44, 1.25, 4, nv, 0, 1.95, 0); nS.rotation.y = Math.PI / 4; grp.add(nS);
    grp.add(cone(0.15, 0.7, 6, gd, 0, 2.85, 0));
    /* 전방 카나드 (골드 팁) */
    grp.add(box(1.5, 0.42, 0.2, st, 0, 1.55, 0.12));
    grp.add(box(0.36, 0.52, 0.26, gd, 0.86, 1.55, 0.12));
    grp.add(box(0.36, 0.52, 0.26, gd, -0.86, 1.55, 0.12));
    /* 주익 + 후퇴 윙팁 */
    var wS = extrude([[0.4, -0.35], [1.95, -1.35], [1.8, -2.05], [0.35, -1.85]], 0.16, st); grp.add(wS); grp.add(mirrorX(wS));
    var wE = extrude([[1.62, -1.42], [2.18, -1.3], [2.1, -2.0], [1.7, -2.02]], 0.2, gd); grp.add(wE); grp.add(mirrorX(wE));
    /* 날개 전극 코일 + 회전 에너지 링 */
    grp.add(sph(0.28, coil, 1.86, -1.66, 0.24));
    grp.add(sph(0.28, coil, -1.86, -1.66, 0.24));
    var cr = energyRing(0.62, 0.05, coil, 0, 0.35, 0.34, 2.8, 20); cr.scale.set(1, 1, 1); grp.add(cr);
    grp.add(energyRing(0.42, 0.04, gd, 0, 0.35, 0.4, -4.0, 16));
    /* 트윈 테일 붐 + 엔진 */
    grp.add(box(0.22, 1.9, 0.34, nv, 0.78, -1.1, 0.02));
    grp.add(box(0.22, 1.9, 0.34, nv, -0.78, -1.1, 0.02));
    grp.add(box(0.08, 0.8, 0.4, st, 0.78, -1.5, 0.24));
    grp.add(box(0.08, 0.8, 0.4, st, -0.78, -1.5, 0.24));
    /* 캐노피 */
    var cpS = sph(0.32, glassM, 0, 0.62, 0.42); cpS.scale.set(0.8, 1.45, 0.62); grp.add(cpS);
    grp.add(box(0.44, 0.06, 0.1, gd, 0, 0.78, 0.5));
    /* 트윈 노즐 + 로터 + 화염 */
    [0.3, -0.3].forEach(function (sx) {
      grp.add(cyl(0.28, 0.3, 0.6, 8, dark, sx, -1.85, 0));
      grp.add(torus(0.3, 0.05, gd, sx, -2.12, 0, 12));
      grp.add(glowDisc(0.22, 0x8ff0ff, sx, -2.14, 0.03, 0.95));
      grp.add(rotor(0.2, 4, gd, null, sx, -2.0, 0.3, 26));
      addFlame(grp, sx, -2.15, 0, 0.24, 1.35, 0x63e2ff, 0xeafcff);
    });
    grp.add(flashShell(2.3, 2.4, 0.9));
  }

  function buildVibra(grp) {
    var stealth = std(0x1a1526, { metal: 0.78, rough: 0.28 });
    var viol = std(0x2c2148, { metal: 0.62, rough: 0.38 });
    var edge = glowM(0xb06bff, 0.95);
    var teal = glowM(0x39f3c8, 0.95);
    var dark = std(0x0c0a14, { metal: 0.7, rough: 0.34 });
    var glassM = glass(0x39f3c8, 0x1fd0b0, 0.5);
    /* 스텔스 무미익 델타 윙 (상·하 2층) */
    var wV = extrude([[0, 2.3], [2.15, -0.35], [1.5, -1.95], [0, -1.45], [-1.5, -1.95], [-2.15, -0.35]], 0.16, stealth); grp.add(wV);
    var wV2 = extrude([[0, 1.5], [1.25, -0.3], [0.85, -1.35], [0, -1.0], [-0.85, -1.35], [-1.25, -0.3]], 0.22, viol); wV2.position.z = 0.12; grp.add(wV2);
    /* 융기 동체 + 노즈 */
    grp.add(box(0.5, 3.1, 0.46, viol, 0, 0.15, 0.14));
    var nV = cone(0.3, 1.3, 4, stealth, 0, 2.25, 0.05); nV.rotation.y = Math.PI / 4; grp.add(nV);
    /* 발광 스트립 */
    grp.add(box(0.16, 2.4, 0.14, edge, 0, 0.2, 0.4));
    var e1 = box(0.08, 3.3, 0.08, edge, 1.075, 0.975, 0.14); e1.rotation.z = 2.46; grp.add(e1);
    var e2 = box(0.08, 3.3, 0.08, edge, -1.075, 0.975, 0.14); e2.rotation.z = -2.46; grp.add(e2);
    var t1 = box(0.06, 2.2, 0.08, teal, 0.76, 0.9, 0.16); t1.rotation.z = 2.46; grp.add(t1);
    var t2 = box(0.06, 2.2, 0.08, teal, -0.76, 0.9, 0.16); t2.rotation.z = -2.46; grp.add(t2);
    /* 전방 센서 핀 (카나드 대신) + 수직 스태빌라이저 2장 */
    grp.add(cyl(0.08, 0.08, 1.4, 6, teal, 0.34, 1.9, 0.2));
    grp.add(cyl(0.08, 0.08, 1.4, 6, teal, -0.34, 1.9, 0.2));
    var f1 = box(0.06, 0.9, 0.4, stealth, 0.9, -1.05, 0.26); f1.rotation.z = -0.5; grp.add(f1);
    var f2 = box(0.06, 0.9, 0.4, stealth, -0.9, -1.05, 0.26); f2.rotation.z = 0.5; grp.add(f2);
    /* 캐노피 */
    var cpV = sph(0.26, glassM, 0, 0.95, 0.32); cpV.scale.set(0.8, 1.6, 0.62); grp.add(cpV);
    /* 트윈 엔진 + 화염 */
    [0.42, -0.42].forEach(function (sx) {
      grp.add(cyl(0.2, 0.25, 0.5, 8, dark, sx, -1.55, 0));
      grp.add(glowDisc(0.18, 0xb06bff, sx, -1.8, 0.03, 0.95));
      grp.add(rotor(0.17, 4, teal, null, sx, -1.66, 0.3, 30));
      addFlame(grp, sx, -1.82, 0, 0.19, 1.15, 0xb06bff, 0xf0dcff);
    });
    grp.add(flashShell(2.0, 2.3, 0.8));
  }

  function buildTitan(grp) {
    var ol = std(0x5d7a43, { metal: 0.5, rough: 0.5 });
    var stl = std(0x7a8794, { metal: 0.78, rough: 0.33 });
    var gun = std(0x3a4048, { metal: 0.82, rough: 0.3 });
    var gdt = std(0xe8b23a, { metal: 0.82, rough: 0.28 });
    var dark = std(0x1c2026, { metal: 0.7, rough: 0.4 });
    var glassM = glass(0xffb347, 0xff8a1f, 0.55);
    /* 중장갑 다층 선체 */
    grp.add(box(1.55, 3.0, 0.8, ol, 0, -0.1, 0));
    grp.add(box(1.15, 2.2, 0.4, stl, 0, 0.05, 0.52));
    grp.add(box(1.05, 0.9, 0.62, stl, 0, 1.95, 0.05));
    grp.add(box(0.7, 0.6, 0.5, gdt, 0, 2.65, 0.05));
    /* 좌우 장갑 포드 + 스텁 윙 + 카나드 */
    grp.add(box(1.1, 2.5, 0.72, gun, 1.72, -0.35, 0));
    grp.add(box(1.1, 2.5, 0.72, gun, -1.72, -0.35, 0));
    grp.add(box(0.5, 1.6, 0.3, ol, 2.38, 0.35, 0.1));
    grp.add(box(0.5, 1.6, 0.3, ol, -2.38, 0.35, 0.1));
    grp.add(box(0.42, 0.7, 0.36, gdt, 2.5, 1.15, 0.1));
    grp.add(box(0.42, 0.7, 0.36, gdt, -2.5, 1.15, 0.1));
    grp.add(box(1.85, 0.5, 0.95, gdt, 0, 0.55, 0));
    /* 트윈 헤비 캐논 + 포구 링 */
    grp.add(cyl(0.17, 0.2, 2.6, 8, gun, 0.52, 2.0, 0.18));
    grp.add(cyl(0.17, 0.2, 2.6, 8, gun, -0.52, 2.0, 0.18));
    grp.add(torus(0.22, 0.07, gdt, 0.52, 3.32, 0.18, 12));
    grp.add(torus(0.22, 0.07, gdt, -0.52, 3.32, 0.18, 12));
    /* 포탑 링 (회전) + 상부 레이더 접시 (회전) */
    grp.add(torus(0.5, 0.1, stl, 0, 0.05, 0.6, 16));
    grp.add(rotor(0.4, 3, gdt, stl, 0, 0.05, 0.72, 1.6));
    /* 캐노피 (장갑 슬릿) */
    var cpt = sph(0.3, glassM, 0, 0.62, 0.52); cpt.scale.set(1.4, 0.62, 0.56); grp.add(cpt);
    /* 4발 엔진 노즐 + 로터 + 화염 */
    [[0.48, -1.72, 1], [-0.48, -1.72, 1], [1.72, -1.66, 0.8], [-1.72, -1.66, 0.8]].forEach(function (p) {
      grp.add(cyl(0.32, 0.4, 0.55, 8, gun, p[0], p[1], 0));
      grp.add(torus(0.34, 0.06, gdt, p[0], p[1] - 0.28, 0, 12));
      grp.add(glowDisc(0.26, 0xffb347, p[0], p[1] - 0.3, 0.03, 0.95));
      grp.add(rotor(0.24, 4, gdt, null, p[0], p[1] - 0.1, 0.34, 16));
      addFlame(grp, p[0], p[1] - 0.32, 0, 0.27, 1.2 * p[2], 0xff7a2c, 0xffe6a8);
    });
    grp.add(flashShell(2.75, 2.6, 1.1));
  }

  function buildPlayer(kind) {
    var raw = new T.Group();
    if (kind === 'aegis') buildAegis(raw);
    else if (kind === 'storm') buildStorm(raw);
    else if (kind === 'vibra') buildVibra(raw);
    else if (kind === 'titan') buildTitan(raw);
    else buildArc(raw);
    var grp = bake(raw);
    grp.userData.kind = kind;
    return grp;
  }

  /* 윙맨 (소형 편대기) — 단순화한 고도화 모델 */
  function buildWing() {
    var raw = new T.Group();
    var b = std(0xffc24a, { metal: 0.65, rough: 0.3 });
    var a = std(0x2a3348, { metal: 0.7, rough: 0.35 });
    var glassM = glass(0x9fe6ff, 0x3fb8ff, 0.55);
    var hull = cyl(0.28, 0.52, 1.9, 6, b, 0, 0, 0); hull.rotation.y = Math.PI / 6; raw.add(hull);
    var nose = cone(0.28, 1.0, 6, b, 0, 1.35, 0); nose.rotation.y = Math.PI / 6; raw.add(nose);
    var w = extrude([[0.3, 0.5], [1.55, -0.35], [1.35, -0.85], [0.3, -0.9]], 0.1, a); raw.add(w); raw.add(mirrorX(w));
    raw.add(box(0.06, 0.5, 0.3, a, 0.48, -0.85, 0.16));
    raw.add(box(0.06, 0.5, 0.3, a, -0.48, -0.85, 0.16));
    var cp = sph(0.22, glassM, 0, 0.5, 0.28); cp.scale.set(0.8, 1.4, 0.6); raw.add(cp);
    [0.28, -0.28].forEach(function (sx) {
      raw.add(cyl(0.16, 0.2, 0.36, 8, a, sx, -1.0, 0));
      raw.add(glowDisc(0.14, 0x7fe9ff, sx, -1.2, 0.03, 0.95));
      raw.add(rotor(0.13, 3, b, null, sx, -1.08, 0.26, 26));
      addFlame(raw, sx, -1.22, 0, 0.15, 0.95, 0x7fe9ff, 0xf0ffff);
    });
    var grp = bake(raw);
    grp.scale.setScalar(1.15);
    return grp;
  }

  /* 지원 드론 (지원 편대 소환) — 소형 6각 포드 + 회전 링 + 발광 코어 + 화염 (기체별 색) */
  function buildDrone(style) {
    var raw = new T.Group();
    var bodyC = 0x6fe8a0, darkC = 0x142a2a, glowC = 0x7dff8a;
    if (style === 'aegis') { bodyC = 0x7fe0ff; darkC = 0x122744; glowC = 0xd8fbff; }
    else if (style === 'storm') { bodyC = 0xa8f2ff; darkC = 0x163346; glowC = 0x8ff0ff; }
    else if (style === 'vibra') { bodyC = 0xb06bff; darkC = 0x241a44; glowC = 0x39f3c8; }
    else if (style === 'titan') { bodyC = 0xffd27a; darkC = 0x3a2a16; glowC = 0xffb347; }
    var bm = std(bodyC, { metal: 0.72, rough: 0.28 });
    var dm = std(darkC, { metal: 0.66, rough: 0.36 });
    var gm = glowM(glowC, 0.95);
    var hull = cyl(0.34, 0.52, 1.25, 6, bm, 0, 0, 0); hull.rotation.y = Math.PI / 6; raw.add(hull);
    var nose = cone(0.34, 0.75, 6, dm, 0, 1.0, 0); nose.rotation.y = Math.PI / 6; raw.add(nose);
    var wing = extrude([[0.5, 0.25], [1.35, -0.35], [1.15, -0.8], [0.5, -0.75]], 0.12, bm);
    raw.add(wing); raw.add(mirrorX(wing));
    raw.add(sph(0.3, gm, 0, 0.15, 0.36));
    raw.add(cyl(0.2, 0.25, 0.35, 8, dm, 0, -0.78, 0));
    raw.add(glowDisc(0.18, glowC, 0, -0.97, 0.03, 0.95));
    raw.add(rotor(0.2, 3, bm, null, 0, -0.8, 0.28, 24));
    addFlame(raw, 0, -1.0, 0, 0.2, 1.05, glowC, 0xffffff);
    raw.add(energyRing(1.05, 0.045, gm, 0, 0.05, 0, 1.9, 20));
    var grp = bake(raw);
    grp.scale.setScalar(1.22);
    return grp;
  }

  /* ============================================================
   *  적 유닛 모델 (shape 별) — 템플릿 캐시 후 clone()
   * ============================================================ */
  function buildEnemy(def) {
    var raw = new T.Group();
    var body = std(def.color, { metal: 0.58, rough: 0.38 });
    var acc = std(def.accent, { metal: 0.62, rough: 0.34 });
    var dark = std(0x14161f, { metal: 0.72, rough: 0.34 });
    var gl = glowM(def.glow, 0.95);
    var glassE = glass(def.glow, def.glow, 0.5);
    var s = def.size || 1;
    var geo, i;
    var gd = function (r, x, y, z) { return mesh(new T.CircleGeometry(r, 12), gl, x, y, z); };
    switch (def.shape) {
      case 'arrow': {
        /* 다트형 요격기: 다층 동체 + 후퇴 델타익 + 카나드 + 트윈 테일 + 터빈 + 화염 */
        var hull = cyl(0.3 * s, 0.62 * s, 1.9 * s, 6, body, 0, 0.1 * s, 0); hull.rotation.y = Math.PI / 6; raw.add(hull);
        geo = new T.ConeGeometry(0.3 * s, 1.5 * s, 6); geo.rotateY(Math.PI / 6); geo.rotateX(Math.PI);
        raw.add(mesh(geo, acc, 0, 1.65 * s, 0));
        raw.add(box(0.3 * s, 1.5 * s, 0.2 * s, acc, 0, 0.2 * s, 0.34 * s));
        var w = extrude([[0.32 * s, 0.5 * s], [1.95 * s, -0.45 * s], [1.6 * s, -1.15 * s], [0.32 * s, -1.0 * s]], 0.14, acc);
        w.position.z = -0.02; raw.add(w); raw.add(mirrorX(w));
        var wc = extrude([[0.28 * s, 1.15 * s], [0.86 * s, 0.85 * s], [0.82 * s, 0.55 * s], [0.28 * s, 0.72 * s]], 0.08, body); raw.add(wc); raw.add(mirrorX(wc));
        raw.add(box(0.06 * s, 0.75 * s, 0.36 * s, acc, 0.5 * s, -1.15 * s, 0.2 * s));
        raw.add(box(0.06 * s, 0.75 * s, 0.36 * s, acc, -0.5 * s, -1.15 * s, 0.2 * s));
        var cp = sph(0.24 * s, glassE, 0, 0.62 * s, 0.3 * s); cp.scale.set(0.8, 1.5, 0.62); raw.add(cp);
        [0.3 * s, -0.3 * s].forEach(function (sx) {
          raw.add(cyl(0.17 * s, 0.22 * s, 0.42 * s, 8, dark, sx, -1.12 * s, 0));
          raw.add(gd(0.15 * s, sx, -1.34 * s, 0.03, 0.95));
          raw.add(rotor(0.14 * s, 4, acc, null, sx, -1.22 * s, 0.26, 26));
          addFlame(raw, sx, -1.36 * s, 0, 0.16 * s, 0.95 * s, def.glow, 0xffffff);
        });
        raw.add(flashShell(1.25 * s, 1.75 * s, 0.7 * s));
        break;
      }
      case 'wing': {
        /* 와스프/발키리: 구형 동체 + 초승달 날개 + 회전 프로펠러 2기 */
        var b = sph(0.85 * s, body, 0, 0, 0); b.scale.set(0.95, 1.3, 0.66); raw.add(b);
        raw.add(box(0.34 * s, 1.3 * s, 0.3 * s, acc, 0, 0.15 * s, 0.4 * s));
        var w2 = extrude([[0.4 * s, 0.35 * s], [2.35 * s, 0.6 * s], [2.1 * s, -0.7 * s], [0.45 * s, -1.0 * s]], 0.14, acc);
        raw.add(w2); raw.add(mirrorX(w2));
        var wg = extrude([[2.0 * s, 0.72 * s], [2.6 * s, 0.4 * s], [2.35 * s, -0.86 * s], [1.95 * s, -0.78 * s]], 0.18, body); raw.add(wg); raw.add(mirrorX(wg));
        raw.add(sph(0.4 * s, gl, 0, -0.72 * s, 0.3 * s));
        raw.add(cone(0.3 * s, 0.9 * s, 5, acc, 0, -1.45 * s, 0));
        raw.add(box(0.08 * s, 0.6 * s, 0.3 * s, body, 0.55 * s, -1.15 * s, 0.2 * s));
        raw.add(box(0.08 * s, 0.6 * s, 0.3 * s, body, -0.55 * s, -1.15 * s, 0.2 * s));
        var e = sph(0.3 * s, glassE, 0, 0.55 * s, 0.42 * s); e.scale.set(0.9, 1.2, 0.5); raw.add(e);
        [1.42 * s, -1.42 * s].forEach(function (px) {
          raw.add(cyl(0.14 * s, 0.18 * s, 0.5 * s, 8, dark, px, -0.05 * s, 0.1));
          raw.add(rotor(0.45 * s, 3, acc, gl, px, 0.25 * s, 0.26 * s, 24));
          raw.add(gd(0.13 * s, px, -0.34 * s, 0.04, 0.9));
          addFlame(raw, px, -0.36 * s, 0, 0.14 * s, 0.8 * s, def.glow, 0xffffff);
        });
        raw.add(flashShell(2.1 * s, 1.6 * s, 0.85 * s));
        break;
      }
      case 'block': {
        /* 캐리어/브루트: 다층 함체 + 비행갑판 + 엔진 4기 + 회전 실드링 + 포탑 */
        raw.add(box(2.3 * s, 1.9 * s, 0.9 * s, body, 0, 0, 0));
        raw.add(box(1.65 * s, 1.2 * s, 0.5 * s, acc, 0, 0.1 * s, 0.6 * s));
        raw.add(box(0.8 * s, 0.5 * s, 0.5 * s, body, 0, 0.75 * s, 0.5 * s));
        raw.add(box(0.55 * s, 1.5 * s, 0.7 * s, acc, 1.35 * s, 0.1 * s, 0));
        raw.add(box(0.55 * s, 1.5 * s, 0.7 * s, acc, -1.35 * s, 0.1 * s, 0));
        raw.add(box(1.0 * s, 0.16 * s, 0.9 * s, dark, 0, 0.86 * s, 0.2 * s));
        raw.add(box(0.5 * s, 0.2 * s, 0.7 * s, gl, -0.6 * s, 0.9 * s, 0.2));
        raw.add(box(0.5 * s, 0.2 * s, 0.7 * s, gl, 0.6 * s, 0.9 * s, 0.2));
        raw.add(sph(0.46 * s, gl, 0, -0.3 * s, 0.86 * s));
        var cb = box(0.2 * s, 1.4 * s, 0.2 * s, dark, 0.85 * s, 1.0 * s, 0.1); cb.rotation.z = -0.3; raw.add(cb);
        var cb2 = box(0.2 * s, 1.4 * s, 0.2 * s, dark, -0.85 * s, 1.0 * s, 0.1); cb2.rotation.z = 0.3; raw.add(cb2);
        [[0.62 * s, -1.15 * s], [-0.62 * s, -1.15 * s], [1.3 * s, -0.85 * s], [-1.3 * s, -0.85 * s]].forEach(function (p) {
          raw.add(cyl(0.24 * s, 0.3 * s, 0.55 * s, 8, dark, p[0], p[1], 0));
          raw.add(gd(0.2 * s, p[0], p[1] - 0.3 * s, 0.03, 0.95));
          addFlame(raw, p[0], p[1] - 0.32 * s, 0, 0.21 * s, 1.0 * s, def.glow, 0xffffff);
        });
        raw.add(energyRing(1.15 * s, 0.07 * s, gl, 0, -0.2 * s, 0.72 * s, 0.9, 24));
        raw.add(flashShell(1.7 * s, 1.6 * s, 0.9 * s));
        break;
      }
      case 'obelisk': {
        /* 토템/룬 워든: 6각 오벨리스크 + 회전 링 2중 + 크리스털 팁 + 핀 */
        raw.add(cyl(0.42 * s, 0.86 * s, 2.6 * s, 6, body, 0, -0.1 * s, 0));
        raw.add(cyl(0.3 * s, 0.44 * s, 0.9 * s, 6, acc, 0, 1.55 * s, 0));
        raw.add(cone(0.36 * s, 1.0 * s, 4, acc, 0, 2.4 * s, 0));
        raw.add(sph(0.26 * s, gl, 0, 2.1 * s, 0.2 * s));
        raw.add(box(0.2 * s, 1.4 * s, 0.5 * s, dark, 0.66 * s, -0.2 * s, 0.12 * s));
        raw.add(box(0.2 * s, 1.4 * s, 0.5 * s, dark, -0.66 * s, -0.2 * s, 0.12 * s));
        raw.add(sph(0.42 * s, gl, 0, -0.75 * s, 0.5 * s));
        raw.add(energyRing(1.02 * s, 0.08 * s, gl, 0, 0.35 * s, 0.1, 1.6, 22));
        raw.add(energyRing(0.7 * s, 0.06 * s, gl, 0, -0.55 * s, 0.18, -2.4, 18));
        raw.add(flashShell(1.3 * s, 2.1 * s, 0.8 * s));
        break;
      }
      case 'ring': {
        /* 센티널 드론: 팔면체 코어 + 역회전 링 2중 + 4핀 */
        raw.add(mesh(new T.OctahedronGeometry(0.9 * s, 0), body));
        raw.add(mesh(new T.OctahedronGeometry(0.55 * s, 0), acc));
        raw.add(torus(1.28 * s, 0.1 * s, acc, 0, 0, 0, 22));
        raw.add(sph(0.42 * s, gl, 0, 0, 0.36 * s));
        raw.add(energyRing(0.95 * s, 0.06 * s, gl, 0, 0, 0.1 * s, -3.0, 20));
        for (i = 0; i < 4; i++) {
          var fn = box(0.5 * s, 0.16 * s, 0.14 * s, dark, 0, 0, 0);
          fn.position.set(Math.cos(i * Math.PI / 2 + 0.78) * 1.45 * s, Math.sin(i * Math.PI / 2 + 0.78) * 1.45 * s, 0);
          fn.rotation.z = i * Math.PI / 2 + 0.78 + Math.PI / 2; raw.add(fn);
        }
        raw.add(flashShell(1.5 * s, 1.5 * s, 0.8 * s));
        break;
      }
      case 'needle': {
        /* 랜서/스피어: 침형 동체 + 전방 카나드 + 측면 블레이드 + 후방 로터 */
        raw.add(cyl(0.24 * s, 0.54 * s, 3.0 * s, 5, body, 0, 0.1 * s, 0));
        raw.add(cyl(0.12 * s, 0.24 * s, 1.4 * s, 5, acc, 0, 2.2 * s, 0));
        geo = new T.ConeGeometry(0.13 * s, 1.0 * s, 5); geo.rotateX(Math.PI);
        raw.add(mesh(geo, acc, 0, 3.35 * s, 0));
        raw.add(box(0.12 * s, 2.1 * s, 0.14 * s, gl, 0, 0.2 * s, 0.42 * s));
        var nb = extrude([[0.25 * s, 0.9 * s], [1.15 * s, 0.1 * s], [1.0 * s, -0.5 * s], [0.25 * s, -0.45 * s]], 0.1, acc);
        raw.add(nb); raw.add(mirrorX(nb));
        var nb2 = extrude([[0.22 * s, -0.9 * s], [0.95 * s, -1.4 * s], [0.8 * s, -1.85 * s], [0.22 * s, -1.65 * s]], 0.1, body);
        raw.add(nb2); raw.add(mirrorX(nb2));
        raw.add(box(0.06 * s, 0.8 * s, 0.34 * s, acc, 0.32 * s, -1.85 * s, 0.18 * s));
        raw.add(box(0.06 * s, 0.8 * s, 0.34 * s, acc, -0.32 * s, -1.85 * s, 0.18 * s));
        var cpN = sph(0.2 * s, glassE, 0, 1.25 * s, 0.22 * s); cpN.scale.set(0.8, 1.8, 0.55); raw.add(cpN);
        raw.add(cyl(0.2 * s, 0.25 * s, 0.5 * s, 8, dark, 0, -1.65 * s, 0));
        raw.add(gd(0.18 * s, 0, -1.92 * s, 0.03, 0.95));
        raw.add(rotor(0.18 * s, 4, acc, null, 0, -1.78 * s, 0.26, 30));
        addFlame(raw, 0, -1.94 * s, 0, 0.19 * s, 1.1 * s, def.glow, 0xffffff);
        raw.add(flashShell(0.95 * s, 2.0 * s, 0.65 * s));
        break;
      }
      default: { /* orb */
        /* 오메가 릴레이: 구체 코어 + 자이로 링 2중 + 적도 밴드 + 핀 + 추진 화염 */
        raw.add(sph(1.02 * s, body, 0, 0, 0));
        raw.add(sph(0.62 * s, acc, 0, 0, 0.3 * s));
        raw.add(mesh(new T.TorusGeometry(1.06 * s, 0.07 * s, 6, 24), acc));
        raw.add(torus(1.32 * s, 0.11 * s, gl, 0, 0, 0, 24));
        raw.add(energyRing(0.86 * s, 0.06 * s, gl, 0, 0, 0.5 * s, -2.6, 18));
        raw.add(sph(0.46 * s, gl, 0, 0, 0.72 * s));
        for (i = 0; i < 3; i++) {
          var fin = box(0.4 * s, 0.14 * s, 0.4 * s, dark, 0, 0, -0.3 * s);
          fin.rotation.z = i * Math.PI * 2 / 3 + 0.5; fin.position.set(Math.cos(i * Math.PI * 2 / 3 + 0.5) * 1.05 * s, Math.sin(i * Math.PI * 2 / 3 + 0.5) * 1.05 * s, -0.3 * s);
          raw.add(fin);
        }
        raw.add(cyl(0.24 * s, 0.3 * s, 0.4 * s, 8, dark, 0, -1.15 * s, 0));
        addFlame(raw, 0, -1.34 * s, 0, 0.22 * s, 0.9 * s, def.glow, 0xffffff);
        raw.add(flashShell(1.5 * s, 1.5 * s, 0.8 * s));
        break;
      }
    }
    return bake(raw);
  }

  /* ============================================================
   *  [v0.8.0] 보스 기체 24종 모델
   *   · guard0~4  (수호기 — 경량 호위기)
   *   · elite0~4  (정예 수호기)
   *   · mid0~4    (중간보스 — 테마별 고유 실루엣)
   *   · ch0~4     (챕터 보스 — 기존 5종 고도화)
   *   · over0~3   (마일스톤 50/100/150/200 오버로드)
   *   정적 파트는 bake() 로 재질별 병합, 동적 파트는 dynTag:
   *     rotor(회전) · ring(에너지 링) · flame(추진 화염) · core(발광 코어) ·
   *     wing(날갯짓) · swivel(플레이어 추적 포탑) · flash(피격 플래시)
   * ============================================================ */
  function extX(pts, depth, mat, mirror) {
    var p = pts;
    if (mirror) { p = pts.slice().reverse().map(function (q) { return [-q[0], q[1]]; }); }
    return extrude(p, depth, mat);
  }
  function wingPair(raw, pts, depth, mat, z) {
    var a = extrude(pts, depth, mat); a.position.z = z || 0; raw.add(a);
    raw.add(mirrorX(a)); return a;
  }
  /* 날갯짓하는 날개 한 쌍 — 힌지(±hx,hy,hz) 기준, pts 는 오른쪽(+X) 기준 상대 좌표 */
  function flapPair(raw, hx, hy, hz, pts, depth, mat, amp, spd) {
    [1, -1].forEach(function (s) {
      var g = new T.Group(); g.position.set(s * hx, hy, hz || 0);
      g.add(extX(pts, depth, mat, s < 0));
      dynTag(g, 'wing');
      g.userData.side = s; g.userData.amp = amp; g.userData.spd = spd || 2.2; g.userData.ph = s < 0 ? 1.4 : 0;
      raw.add(g);
    });
  }
  /* 회전 추적 포탑 — 포신은 -Y(플레이어 방향) */
  function turret(raw, x, y, z, s, baseMat, darkMat, glowMat, twin) {
    raw.add(cyl(1.0 * s, 1.25 * s, 0.8 * s, 10, baseMat, x, y, z));
    var g = new T.Group(); g.position.set(x, y, z + 0.35 * s);
    g.add(box(0.38 * s, 1.9 * s, 0.38 * s, darkMat, 0, -0.85 * s, 0));
    if (twin) g.add(box(0.34 * s, 1.7 * s, 0.34 * s, darkMat, 0.62 * s, -0.75 * s, 0));
    g.add(sph(0.45 * s, glowMat, 0, -1.8 * s, 0));
    g.add(box(0.9 * s, 0.7 * s, 0.8 * s, baseMat, 0, -0.15 * s, 0));
    dynTag(g, 'swivel'); g.userData.ph = x * 0.37 + y * 0.21;
    raw.add(g);
  }
  /* 엔진 1기 — 노즐 + 발광 링 + 화염 */
  function engine(raw, x, y, z, r, len, darkMat, glowMat, flameA) {
    raw.add(cyl(r, r * 1.18, r * 1.5, 10, darkMat, x, y, z));
    raw.add(torus(r * 1.12, r * 0.16, glowMat, x, y - r * 0.78, z, 14));
    addFlame(raw, x, y - r * 0.82, z, r * 0.86, len, flameA, 0xffffff);
  }
  function engineBank(raw, xs, y, z, r, len, darkMat, glowMat, flameA) {
    for (var i = 0; i < xs.length; i++) engine(raw, xs[i], y, z, r, len, darkMat, glowMat, flameA);
  }
  /* 궤도 위성(실드 드론) — n기 구체를 병합해 회전 그룹 1개로 */
  function orbiter(raw, n, rad, size, mat, glowMat, spin, zOff, phase0) {
    var gm = [], gg = [], i, a;
    for (i = 0; i < n; i++) {
      a = (phase0 || 0) + i * Math.PI * 2 / n;
      var g1 = new T.SphereGeometry(size, 8, 6); g1.translate(Math.cos(a) * rad, Math.sin(a) * rad, 0);
      gm.push(g1.toNonIndexed());
      var g2 = new T.SphereGeometry(size * 0.5, 8, 6); g2.translate(Math.cos(a) * rad, Math.sin(a) * rad, size * 0.62);
      gg.push(g2.toNonIndexed());
    }
    var grp = new T.Group(); grp.position.set(0, 0, zOff || 0);
    grp.add(new T.Mesh(mergeGeos(gm), mat)); grp.add(new T.Mesh(mergeGeos(gg), glowMat));
    dynTag(grp, 'rotor', spin || 1.2);
    raw.add(grp); return grp;
  }
  function coreSphere(raw, r, mat, x, y, z, ph) {
    var c = sph(r, mat, x, y, z); dynTag(c, 'core', null, ph || 0); raw.add(c); return c;
  }

  function buildBoss(key) {
    if (typeof key === 'number') key = 'ch' + key;
    var raw = new T.Group(), i, x;
    var darkB = std(0x14171f, { metal: 0.72, rough: 0.36 });
    switch (key) {
    /* ================= 수호기 GUARD (경량 호위기) ================= */
    case 'guard0': { /* VEX GUARDIAN — 콤팩트 다트 호위기 */
      var g0c = std(0x4a3364, { metal: 0.62, rough: 0.4 }), g0c2 = std(0x6d4d96, { metal: 0.6, rough: 0.36 });
      var g0o = glowM(0xff8a4d, 0.95), g0g = glowM(0xc07bff, 0.95);
      raw.add(box(5.0, 6.4, 1.8, g0c, 0, 0, 0));
      raw.add(box(3.2, 3.0, 1.2, g0c2, 0, 1.4, 1.0));
      raw.add(coneDown(1.25, 2.6, 5, g0c2, 0, -4.4, 0.2));
      wingPair(raw, [[2.2, 1.6], [7.6, -1.2], [6.8, -3.0], [2.2, -2.2]], 0.6, g0c2, -0.1);
      [-3.6, 3.6].forEach(function (px) {
        raw.add(cyl(1.0, 1.15, 2.4, 8, g0c, px, -0.2, 0.3));
        raw.add(sph(0.6, g0o, px, -1.6, 0.8));
        turret(raw, px, -2.0, 0.8, 0.62, g0c2, darkB, g0o, false);
      });
      engineBank(raw, [-1.7, 1.7], -3.9, 0.3, 0.85, 2.4, darkB, g0o, 0xc07bff);
      coreSphere(raw, 1.15, g0g, 0, 0.9, 1.7, 0.4);
      raw.add(energyRing(3.6, 0.22, g0g, 0, 0.4, 1.4, 0.9, 24));
      [-5.4, 5.4].forEach(function (px) { raw.add(rotor(0.9, 3, g0c2, g0o, px, 0.2, 0.7, 3.2)); });
      raw.add(flashShell(7.8, 5.2, 2.2));
      break;
    }
    case 'guard1': { /* JUNGLE SENTINEL — 집게 포탑 크롤러 */
      var g1c = std(0x5e7a3f, { metal: 0.52, rough: 0.48 }), g1c2 = std(0x86a154, { metal: 0.58, rough: 0.4 });
      var g1g = glowM(0xb6ff6a, 0.95), g1o = glowM(0xffb14a, 0.95);
      raw.add(box(5.6, 5.2, 2.0, g1c, 0, 0.4, 0));
      raw.add(box(4.0, 2.2, 1.2, g1c2, 0, 2.6, 0.9));
      [-1.9, 1.9].forEach(function (px) {
        raw.add(coneDown(0.65, 3.0, 4, g1c2, px, -4.2, 0.2));
        raw.add(box(0.5, 2.0, 0.6, g1o, px, -2.6, 0.8));
      });
      wingPair(raw, [[2.6, 0.6], [7.4, 0.0], [6.6, -2.2], [2.6, -2.0]], 0.5, g1c2, -0.1);
      turret(raw, 0, 1.6, 1.5, 0.8, g1c2, darkB, g1o, true);
      engineBank(raw, [-1.4, 1.4], -3.4, 0.4, 0.8, 2.2, darkB, g1o, 0xffb14a);
      coreSphere(raw, 1.0, g1g, 0, -0.6, 1.6, 1.1);
      raw.add(energyRing(3.8, 0.24, g1g, 0, 0.4, 1.5, 0.9, 24));
      raw.add(torus(2.4, 0.18, g1o, 0, -0.6, 1.8, 20));
      [-6.0, 6.0].forEach(function (px) { raw.add(rotor(1.25, 4, g1c2, g1o, px, 0.4, 0.9, 5.0)); });
      raw.add(flashShell(8.0, 5.2, 2.2));
      break;
    }
    case 'guard2': { /* DRONE COMMANDER — 회전 링 드론 */
      var g2c = std(0x2c4a6a, { metal: 0.72, rough: 0.3 }), g2c2 = std(0x6f8fb8, { metal: 0.7, rough: 0.28 });
      var g2g = glowM(0x7fd8ff, 0.95), g2p = glowM(0xff6b8a, 0.95);
      raw.add(sph(2.6, g2c, 0, 0.2, 0.3));
      raw.add(sph(1.8, g2c2, 0, 0.2, 0.9));
      raw.add(torus(3.8, 0.42, g2c2, 0, 0.2, 0.5, 26));
      coreSphere(raw, 0.95, g2p, 0, -0.2, 2.2, 0.2);
      raw.add(energyRing(4.9, 0.24, g2g, 0, 0.2, 0.8, -1.1, 28));
      for (i = 0; i < 3; i++) {
        var a2 = i * Math.PI * 2 / 3;
        raw.add(glowDisc(0.85, 0x7fd8ff, Math.cos(a2) * 4.4, 0.2 + Math.sin(a2) * 4.4, 0.7, 0.9));
        raw.add(rotor(0.75, 3, g2c2, g2g, Math.cos(a2) * 4.4, 0.2 + Math.sin(a2) * 4.4, 0.9, 4.2));
      }
      engineBank(raw, [-1.2, 1.2], -3.6, 0.3, 0.7, 2.0, darkB, g2g, 0x7fd8ff);
      raw.add(flashShell(6.4, 6.4, 2.6));
      break;
    }
    case 'guard3': { /* VALKYRIE CAPTAIN — 날갯짓 호위기 */
      var g3c = std(0x4f6fb2, { metal: 0.62, rough: 0.34 }), g3c2 = std(0xb9d8f2, { metal: 0.72, rough: 0.24 });
      var g3g = glowM(0x9fe6ff, 0.95), g3o = glowM(0xffe2a0, 0.95);
      raw.add(box(3.0, 7.4, 1.8, g3c, 0, 0.4, 0));
      raw.add(box(1.8, 4.0, 1.0, g3c2, 0, 1.4, 1.0));
      raw.add(coneDown(1.0, 2.8, 5, g3c2, 0, -4.6, 0.2));
      flapPair(raw, 1.3, 1.2, 0.1, [[0.4, 1.5], [6.6, 0.2], [5.6, -1.8], [2.6, -1.4], [0.4, -2.4]], 0.4, g3c2, 0.24, 2.6);
      [-1.1, 1.1].forEach(function (px) { raw.add(cone(0.42, 2.2, 4, g3c2, px, 4.2, 0.5)); });
      [-3.4, 3.4].forEach(function (px) { raw.add(sph(0.5, g3g, px, 0.6, 1.2)); });
      coreSphere(raw, 0.95, g3g, 0, -0.4, 1.6, 0.9);
      raw.add(energyRing(3.4, 0.2, g3o, 0, 0.2, 1.5, 0.9, 24));
      raw.add(energyRing(4.5, 0.18, g3g, 0, -0.2, 1.25, -1.2, 26));
      engineBank(raw, [-1.0, 1.0], -3.6, 0.4, 0.6, 2.2, darkB, g3g, 0x9fe6ff);
      raw.add(flashShell(5.6, 6.2, 2.2));
      break;
    }
    case 'guard4': { /* VOID CRUISER — 초승달 호위함 */
      var g4c = std(0x3a2a5e, { metal: 0.66, rough: 0.36 }), g4c2 = std(0x5c4a8f, { metal: 0.62, rough: 0.34 });
      var g4g = glowM(0xffd24a, 0.95), g4v = glowM(0xd18aff, 0.95);
      raw.add(extrude([[0, 2.8], [2.6, 1.2], [2.2, -2.4], [0, -1.4], [-2.2, -2.4], [-2.6, 1.2]], 1.6, g4c));
      wingPair(raw, [[2.2, 1.8], [7.8, -1.6], [7.0, -3.2], [2.2, -2.0]], 0.5, g4c2, -0.1);
      [-1.6, 1.6].forEach(function (px) { raw.add(coneDown(0.6, 2.8, 4, g4c2, px, -4.2, 0.2)); raw.add(sph(0.45, g4g, px, -3.0, 0.9)); });
      coreSphere(raw, 1.05, g4v, 0, 0.2, 1.4, 0.6);
      raw.add(energyRing(3.5, 0.22, g4g, 0, 0.2, 1.2, -0.8, 24));
      turret(raw, 0, 0.6, 1.3, 0.66, g4c2, darkB, g4g, false);
      engineBank(raw, [-4.2, 4.2], -0.8, 0.2, 0.6, 1.8, darkB, g4g, 0xffd24a);
      raw.add(flashShell(7.8, 4.6, 2.2));
      break;
    }

    /* ================= 정예 수호기 ELITE ================= */
    case 'elite0': { /* 정예 VEX GUARDIAN — 쌍동선체 랜스 */
      var e0c = std(0x4a3364, { metal: 0.62, rough: 0.4 }), e0c2 = std(0x7a58a8, { metal: 0.6, rough: 0.36 });
      var e0o = glowM(0xff8a4d, 0.95), e0g = glowM(0xc07bff, 0.95);
      [-3.2, 3.2].forEach(function (px) {
        raw.add(box(3.2, 9.0, 1.8, e0c, px, 0, 0));
        raw.add(box(2.0, 4.4, 1.0, e0c2, px, 1.2, 0.9));
        raw.add(coneDown(1.1, 3.4, 5, e0c2, px, -5.8, 0.2));
        raw.add(sph(0.6, e0o, px, -4.4, 0.8));
      });
      raw.add(box(7.2, 2.4, 1.4, e0c, 0, 0.8, 0.4));
      raw.add(box(4.2, 1.6, 1.0, e0c2, 0, 1.6, 1.2));
      wingPair(raw, [[5.2, 1.2], [9.4, -1.4], [8.6, -3.2], [5.2, -2.0]], 0.5, e0c2, -0.1);
      turret(raw, -4.6, 2.4, 1.0, 0.9, e0c2, darkB, e0o, true);
      turret(raw, 4.6, 2.4, 1.0, 0.9, e0c2, darkB, e0o, true);
      coreSphere(raw, 1.5, e0g, 0, -1.2, 1.8, 0.3);
      raw.add(torus(2.2, 0.26, e0c2, 0, -1.2, 1.8, 24));
      raw.add(energyRing(5.6, 0.28, e0g, 0, 0.4, 1.2, 0.8, 30));
      engineBank(raw, [-3.8, -2.4, 2.4, 3.8], -5.6, 0.3, 0.85, 2.6, darkB, e0o, 0xc07bff);
      raw.add(flashShell(10.4, 6.4, 2.6));
      break;
    }
    case 'elite1': { /* 정예 JUNGLE SENTINEL — 로터 건십 */
      var e1c = std(0x5e7a3f, { metal: 0.52, rough: 0.48 }), e1c2 = std(0x8aa85c, { metal: 0.58, rough: 0.4 });
      var e1g = glowM(0xb6ff6a, 0.95), e1o = glowM(0xffb14a, 0.95);
      raw.add(box(7.0, 6.4, 2.2, e1c, 0, 0.4, 0));
      raw.add(box(4.4, 3.2, 1.2, e1c2, 0, 1.4, 1.2));
      raw.add(coneDown(1.2, 3.0, 5, e1c2, 0, -4.6, 0.3));
      wingPair(raw, [[3.2, 1.6], [9.4, 0.4], [8.4, -2.6], [3.2, -2.4]], 0.6, e1c2, -0.1);
      [-5.6, 5.6].forEach(function (px) { raw.add(rotor(2.6, 4, e1c2, e1o, px, 0.8, 1.2, 6.0)); });
      [-2.2, 2.2].forEach(function (px) {
        raw.add(box(1.4, 1.2, 0.8, e1c, px, 2.8, 1.0));
        raw.add(cyl(0.28, 0.3, 1.4, 6, darkB, px, 3.6, 1.4));
        raw.add(sph(0.42, e1o, px, 2.7, 1.6));
      });
      turret(raw, 0, -1.8, 1.4, 0.95, e1c2, darkB, e1o, true);
      coreSphere(raw, 1.5, e1g, 0, 0.2, 1.8, 1.0);
      raw.add(torus(2.2, 0.24, e1c2, 0, 0.2, 1.8, 24));
      engineBank(raw, [-2.8, -1.1, 1.1, 2.8], -4.2, 0.4, 0.9, 2.6, darkB, e1o, 0xffb14a);
      raw.add(flashShell(11.0, 6.2, 2.8));
      break;
    }
    case 'elite2': { /* 정예 DRONE COMMANDER — 드론 하이브 */
      var e2c = std(0x2c4a6a, { metal: 0.72, rough: 0.3 }), e2c2 = std(0x7a9cc4, { metal: 0.7, rough: 0.28 });
      var e2g = glowM(0x7fd8ff, 0.95), e2p = glowM(0xff6b8a, 0.95);
      raw.add(cyl(3.6, 4.2, 2.0, 6, e2c, 0, 0.2, 0));
      raw.add(cyl(2.4, 3.0, 1.2, 6, e2c2, 0, 0.2, 1.0));
      coreSphere(raw, 1.5, e2p, 0, 0.2, 2.0, 0.5);
      raw.add(torus(4.6, 0.4, e2c2, 0, 0.2, 0.8, 30));
      raw.add(energyRing(6.2, 0.3, e2g, 0, 0.2, 1.0, -0.9, 32));
      for (i = 0; i < 4; i++) {
        var a4 = i * Math.PI / 2 + Math.PI / 4;
        var ax = Math.cos(a4) * 5.6, ay = 0.2 + Math.sin(a4) * 5.6;
        raw.add(box(3.0, 0.8, 0.8, e2c, ax * 0.78, 0.2 + (ay - 0.2) * 0.78, 0.4));
        raw.add(sph(1.1, e2c2, ax, ay, 0.7));
        raw.add(sph(0.62, e2g, ax, ay, 1.3));
        raw.add(rotor(1.0, 3, e2c2, e2g, ax, ay, 1.4, 3.6));
      }
      orbiter(raw, 3, 3.0, 0.55, e2c2, e2g, 1.6, 1.6, 0.4);
      engineBank(raw, [-1.4, 1.4], -4.0, 0.3, 0.8, 2.2, darkB, e2g, 0x7fd8ff);
      raw.add(flashShell(9.0, 9.0, 2.8));
      break;
    }
    case 'elite3': { /* 정예 VALKYRIE CAPTAIN — 트윈 붐 랜스 */
      var e3c = std(0x4f6fb2, { metal: 0.62, rough: 0.34 }), e3c2 = std(0xc4e0f6, { metal: 0.72, rough: 0.24 });
      var e3g = glowM(0x9fe6ff, 0.95), e3o = glowM(0xffe2a0, 0.95);
      raw.add(box(3.4, 10.0, 2.0, e3c, 0, 0.4, 0));
      raw.add(box(2.0, 5.0, 1.2, e3c2, 0, 1.8, 1.1));
      raw.add(coneDown(1.25, 4.0, 5, e3c2, 0, -6.4, 0.3));
      raw.add(sph(0.55, e3o, 0, -5.0, 1.0));
      [-4.2, 4.2].forEach(function (px) {
        raw.add(cyl(1.3, 1.5, 4.4, 8, e3c, px, 0.2, 0.2));
        raw.add(coneDown(0.8, 2.4, 5, e3c2, px, -3.2, 0.3));
        raw.add(sph(0.5, e3g, px, -2.2, 0.9));
      });
      flapPair(raw, 2.2, 1.2, 0.0, [[0.6, 1.6], [8.4, -0.4], [7.4, -2.2], [4.0, -1.4], [0.6, -2.6]], 0.4, e3c2, 0.22, 2.4);
      [-1.6, 1.6].forEach(function (px) { raw.add(cone(0.5, 2.8, 4, e3c2, px, 5.4, 0.4)); });
      coreSphere(raw, 1.3, e3g, 0, -0.6, 1.9, 0.7);
      raw.add(torus(2.0, 0.22, e3c2, 0, -0.6, 1.9, 24));
      raw.add(energyRing(5.2, 0.26, e3o, 0, 0.4, 1.4, 1.0, 30));
      engineBank(raw, [-4.6, -3.8, 3.8, 4.6], -2.2, 0.2, 0.72, 2.2, darkB, e3g, 0x9fe6ff);
      raw.add(flashShell(11.0, 7.6, 2.8));
      break;
    }
    case 'elite4': { /* 정예 VOID CRUISER — 중장 초승달 순양함 */
      var e4c = std(0x3a2a5e, { metal: 0.66, rough: 0.36 }), e4c2 = std(0x6a55a4, { metal: 0.62, rough: 0.34 });
      var e4g = glowM(0xffd24a, 0.95), e4v = glowM(0xb06bff, 0.95);
      raw.add(box(8.0, 7.4, 2.2, e4c, 0, 0.4, 0));
      raw.add(box(5.2, 3.8, 1.4, e4c2, 0, 1.4, 1.1));
      wingPair(raw, [[4.0, 2.4], [11.0, -0.8], [10.0, -4.0], [4.0, -2.6]], 0.6, e4c2, -0.1);
      [-2.4, 2.4].forEach(function (px) {
        raw.add(coneDown(1.0, 4.2, 5, e4c2, px, -5.4, 0.2));
        raw.add(sph(0.58, e4g, px, -3.7, 0.9));
      });
      [-6.6, 6.6].forEach(function (px) {
        raw.add(coneDown(0.6, 3.0, 4, e4c2, px, -1.6, 0.3));
        raw.add(cyl(0.55, 0.6, 1.8, 6, darkB, px, -2.8, 0.8));
        raw.add(sph(0.4, e4v, px, -3.8, 0.8));
      });
      turret(raw, -4.4, 2.2, 1.2, 1.0, e4c2, darkB, e4g, true);
      turret(raw, 4.4, 2.2, 1.2, 1.0, e4c2, darkB, e4g, true);
      coreSphere(raw, 1.9, e4v, 0, -0.4, 2.0, 0.4);
      raw.add(torus(2.8, 0.3, e4c2, 0, -0.4, 2.0, 28));
      raw.add(energyRing(6.4, 0.34, e4g, 0, 0.4, 1.6, -0.7, 32));
      engineBank(raw, [-4.6, -2.2, 2.2, 4.6], -4.8, 0.4, 0.95, 2.8, darkB, e4g, 0xb06bff);
      raw.add(flashShell(12.4, 6.8, 2.8));
      break;
    }

    /* ================= 중간보스 MID ================= */
    case 'mid0': { /* HIVE WARDEN VEX-02 — 집게(pincer) 맨티스 */
      var m0c = std(0x4a3364, { metal: 0.62, rough: 0.4 }), m0c2 = std(0x7a58a8, { metal: 0.6, rough: 0.36 });
      var m0o = glowM(0xff8a4d, 0.95), m0g = glowM(0xc07bff, 0.95);
      raw.add(box(5.4, 11.0, 2.2, m0c, 0, 0.4, 0));
      raw.add(box(3.6, 6.0, 1.2, m0c2, 0, 1.4, 1.2));
      raw.add(coneDown(1.2, 3.0, 5, m0c2, 0, -6.8, 0.3));
      wingPair(raw, [[2.4, 2.2], [9.0, 0.6], [8.0, -2.0], [2.4, -1.4]], 0.5, m0c2, -0.2);
      wingPair(raw, [[2.4, -1.6], [7.2, -3.6], [6.2, -5.4], [2.4, -4.2]], 0.4, m0c, 0.1);
      [-1, 1].forEach(function (s) {
        var arm = extrude([[0, 1.2], [4.4, 2.6], [5.6, -0.6], [3.4, -0.8], [3.0, -3.4], [0, -1.6]], 1.0, m0c2);
        arm.position.set(s * 3.0, -1.2, 0.4);
        if (s < 0) arm.scale.x *= -1;
        raw.add(arm);
        raw.add(sph(0.95, m0o, s * 6.2, -3.2, 1.0));
        raw.add(cyl(1.1, 1.3, 1.8, 8, m0c, s * 4.2, 0.8, 0.4));
        raw.add(rotor(1.0, 3, m0c2, m0o, s * 4.2, 0.8, 1.1, 3.4));
      });
      turret(raw, -2.2, 2.8, 1.4, 0.82, m0c2, darkB, m0o, true);
      turret(raw, 2.2, 2.8, 1.4, 0.82, m0c2, darkB, m0o, true);
      coreSphere(raw, 1.8, m0g, 0, -1.2, 2.0, 0.2);
      raw.add(torus(2.6, 0.32, m0c2, 0, -1.2, 2.0, 28));
      raw.add(energyRing(6.0, 0.34, m0g, 0, 0.4, 1.6, 0.9, 32));
      engineBank(raw, [-3.4, -1.6, 1.6, 3.4], -5.4, 0.4, 0.9, 2.8, darkB, m0o, 0xc07bff);
      raw.add(flashShell(11.4, 8.2, 2.8));
      break;
    }
    case 'mid1': { /* BRUTE CAPTAIN — 램 돌격 전함 */
      var m1c = std(0x5e7a3f, { metal: 0.52, rough: 0.48 }), m1c2 = std(0x93ab62, { metal: 0.58, rough: 0.4 });
      var m1o = glowM(0xffb14a, 0.95), m1g = glowM(0xb6ff6a, 0.95);
      raw.add(extrude([[0, 5.4], [9.6, 1.4], [8.4, -3.0], [0, -1.8], [-8.4, -3.0], [-9.6, 1.4]], 2.4, m1c));
      raw.add(box(13.0, 5.0, 3.0, m1c, 0, 4.4, 0));
      raw.add(box(9.0, 2.6, 1.4, m1c2, 0, 5.4, 1.4));
      raw.add(box(2.0, 5.2, 1.2, m1o, 0, 1.8, 2.4));
      raw.add(coneDown(1.8, 4.2, 6, m1c2, 0, 6.6, 0.4));
      turret(raw, -5.2, 5.2, 1.6, 1.35, m1c2, darkB, m1o, true);
      turret(raw, 5.2, 5.2, 1.6, 1.35, m1c2, darkB, m1o, true);
      [-7.6, -6.0, 6.0, 7.6].forEach(function (px) {
        raw.add(box(1.5, 2.4, 1.0, m1c, px, 6.8, 1.2));
        raw.add(cyl(0.34, 0.34, 1.6, 6, darkB, px, 7.8, 1.6));
        raw.add(sph(0.42, m1o, px, 6.2, 1.6));
      });
      wingPair(raw, [[8.0, 4.4], [11.4, 2.0], [10.8, -2.8], [8.0, -3.6]], 0.8, m1c2, -0.2);
      coreSphere(raw, 2.2, m1g, 0, 0.16, 2.4, 1.2);
      raw.add(torus(3.2, 0.36, m1c2, 0, 0.16, 2.4, 30));
      raw.add(energyRing(6.8, 0.36, m1o, 0, 2.0, 1.8, 0.8, 34));
      engineBank(raw, [-6.0, -2.5, 2.5, 6.0], -5.2, 0.4, 1.05, 3.0, darkB, m1o, 0xffb14a);
      raw.add(rotor(1.9, 4, m1c2, m1o, 0, 5.8, 2.6, 2.4));
      raw.add(flashShell(11.6, 7.8, 3.0));
      break;
    }
    case 'mid2': { /* OMEGA OBSERVER — 감시안 소서 */
      var m2c = std(0x8fa4c4, { metal: 0.82, rough: 0.24 }), m2c2 = std(0x2e3e5e, { metal: 0.74, rough: 0.3 });
      var m2g = glowM(0x7fd8ff, 0.95), m2p = glowM(0xff6b8a, 0.95), m2o = glowM(0xffd24a, 0.95);
      raw.add(cyl(8.4, 9.4, 1.8, 28, m2c2, 0, 0.4, 0));
      raw.add(cyl(6.0, 8.4, 1.2, 24, m2c, 0, 1.6, 0.4));
      raw.add(sph(3.4, m2c2, 0, 0.4, 1.4));
      raw.add(torus(6.4, 0.5, m2c2, 0, 0.6, 1.4, 30));
      coreSphere(raw, 2.2, m2p, 0, 0.4, 3.4, 0.8);
      raw.add(torus(2.9, 0.36, m2c, 0, 0.4, 3.3, 28));
      raw.add(energyRing(9.4, 0.34, m2g, 0, 0.4, 2.2, 0.7, 36));
      raw.add(energyRing(7.6, 0.22, m2p, 0, 0.4, 2.6, -1.2, 32));
      orbiter(raw, 3, 7.2, 1.0, m2c, m2g, 1.3, 1.8, 0.5);
      [-1, 1].forEach(function (s) {
        raw.add(box(3.4, 1.2, 1.0, m2c2, s * 8.0, 0.4, 0.6));
        raw.add(sph(0.7, m2o, s * 10.2, 0.4, 0.9));
      });
      engineBank(raw, [-2.4, 2.4], -3.0, 1.0, 1.2, 2.6, darkB, m2g, 0x7fd8ff);
      raw.add(flashShell(10.6, 7.6, 3.2));
      break;
    }
    case 'mid3': { /* FROST HIGH PRIEST — 신탁 신관 */
      var m3c = std(0x4f6fb2, { metal: 0.62, rough: 0.34 }), m3c2 = std(0xc4e0f6, { metal: 0.72, rough: 0.24 });
      var m3g = glowM(0x9fe6ff, 0.95), m3o = glowM(0xffe2a0, 0.95), m3v = glowM(0xc8a6ff, 0.95);
      raw.add(box(4.6, 11.0, 2.6, m3c, 0, 0.4, 0));
      raw.add(box(3.0, 5.6, 1.4, m3c2, 0, 1.4, 1.4));
      raw.add(coneDown(1.5, 3.2, 5, m3c2, 0, -6.6, 0.3));
      raw.add(cone(1.1, 3.0, 5, m3c2, 0, 6.6, 0.6));
      flapPair(raw, 1.8, 1.8, 0.0, [[0.4, 1.8], [8.8, 0.8], [8.0, -1.8], [4.0, -1.2], [0.4, -2.6]], 0.4, m3c2, 0.26, 2.0);
      wingPair(raw, [[2.0, -1.2], [6.4, -3.2], [5.6, -5.0], [2.0, -3.8]], 0.4, m3c, 0.1);
      [-1.4, 1.4].forEach(function (px) { raw.add(cone(0.5, 2.6, 4, m3c2, px, 5.0, 0.5)); raw.add(sph(0.45, m3o, px, 3.8, 0.9)); });
      [-7.6, 7.6].forEach(function (px) { raw.add(sph(0.7, m3g, px, 1.0, 0.9)); raw.add(rotor(0.85, 3, m3c2, m3g, px, 1.0, 1.0, 4.0)); });
      coreSphere(raw, 1.9, m3g, 0, -1.2, 2.0, 0.6);
      raw.add(torus(2.8, 0.3, m3c2, 0, -1.2, 2.0, 28));
      raw.add(energyRing(6.4, 0.32, m3o, 0, 0.4, 2.0, 1.0, 32));
      raw.add(energyRing(4.8, 0.2, m3v, 0, -1.2, 2.2, -1.4, 28));
      orbiter(raw, 4, 5.4, 0.6, m3c2, m3v, -0.9, 2.2, 0.8);
      engineBank(raw, [-1.8, 1.8], -5.4, 0.4, 0.9, 3.0, darkB, m3g, 0x9fe6ff);
      raw.add(flashShell(10.2, 7.4, 2.9));
      break;
    }
    case 'mid4': { /* LEVIATHAN HERALD — 화살촉 전함 */
      var m4c = std(0x2a1e4a, { metal: 0.66, rough: 0.38 }), m4c2 = std(0x4a3680, { metal: 0.62, rough: 0.36 });
      var m4g = glowM(0xffd24a, 0.95), m4v = glowM(0xd18aff, 0.95);
      raw.add(extrude([[0, 7.0], [10.4, 0.4], [7.0, -4.4], [0, -2.6], [-7.0, -4.4], [-10.4, 0.4]], 2.2, m4c));
      raw.add(box(11.0, 4.4, 2.2, m4c2, 0, 4.6, 0.8));
      raw.add(box(6.0, 2.4, 1.2, m4c, 0, 6.6, 1.4));
      [-1.8, 1.8].forEach(function (px) { raw.add(coneDown(1.0, 3.8, 5, m4c2, px, 8.4, 0.4)); raw.add(sph(0.55, m4g, px, 6.4, 1.0)); });
      wingPair(raw, [[7.0, 1.0], [12.2, -1.8], [11.0, -4.8], [7.0, -3.4]], 0.7, m4c2, -0.2);
      [-8.4, 8.4].forEach(function (px) {
        raw.add(box(2.2, 4.4, 1.2, m4c, px, 3.0, 1.0));
        [-0.6, 0.6].forEach(function (ox) {
          raw.add(cyl(0.32, 0.34, 2.0, 6, darkB, px + ox, 4.6, 1.5));
          raw.add(sph(0.36, m4v, px + ox, 2.6, 1.6));
        });
      });
      turret(raw, -3.0, 6.0, 1.8, 1.0, m4c2, darkB, m4g, true);
      turret(raw, 3.0, 6.0, 1.8, 1.0, m4c2, darkB, m4g, true);
      coreSphere(raw, 2.4, m4g, 0, 0.4, 2.4, 1.4);
      raw.add(torus(3.4, 0.36, m4c2, 0, 0.4, 2.4, 30));
      raw.add(energyRing(7.4, 0.4, m4v, 0, 0.4, 2.0, 0.7, 34));
      raw.add(energyRing(5.4, 0.26, m4g, 0, 0.4, 2.4, -1.1, 28));
      engineBank(raw, [-6.8, -3.6, 3.6, 6.8], -4.6, 0.6, 1.1, 3.2, darkB, m4g, 0xb06bff);
      raw.add(flashShell(13.0, 9.0, 3.2));
      break;
    }

    /* ================= 챕터 보스 CH (기존 5종 고도화) ================= */
    case 'ch0': { /* HIVE MOTHERSHIP VEX-01 */
      var hc = std(0x4a3364, { metal: 0.62, rough: 0.4 });
      var hc2 = std(0x6d4d96, { metal: 0.6, rough: 0.36 });
      var hg = glowM(0xc07bff, 0.95), hg2 = glowM(0xff8a4d, 0.95);
      raw.add(box(22, 6.4, 3.0, hc, 0, 0, 0));
      raw.add(box(15.5, 4.2, 1.6, hc2, 0, 0.6, 1.4));
      raw.add(box(9.5, 2.4, 1.2, hc, 0, 1.2, 2.2));
      raw.add(box(12, 0.5, 0.7, hg2, 0, -0.6, 1.9));
      wingPair(raw, [[10.5, 2.6], [15.5, 0.4], [14.6, -2.4], [10.5, -3.2]], 0.7, hc2, -0.2);
      raw.add(box(9, 0.9, 1.1, hc, 0, 3.3, 0.2));
      [-8.5, -5.0, 5.0, 8.5].forEach(function (px) { raw.add(coneDown(1.5, 3.8, 5, hc, px, -4.6, 0)); });
      raw.add(coneDown(2.2, 5.4, 6, hc2, 0, -5.7, 0));
      [-9.5, -6.5, 6.5, 9.5].forEach(function (px) {
        raw.add(box(2.0, 2.2, 1.4, hc2, px, 2.6, 1.5));
        turret(raw, px, 2.6, 2.2, 0.72, hc2, darkB, hg2, false);
      });
      [-7.5, -2.6, 2.6, 7.5].forEach(function (px) {
        raw.add(cyl(1.1, 1.3, 1.6, 10, darkB, px, -3.5, 0.4));
        raw.add(torus(1.15, 0.16, hg2, px, -4.3, 0.4, 16));
        addFlame(raw, px, -4.35, 0.4, 0.95, 3.6, 0xc07bff, 0xfff0d0);
      });
      coreSphere(raw, 2.7, hg, 0, -1.2, 2.0, 0);
      raw.add(torus(3.6, 0.42, hc2, 0, -1.2, 2.2, 30));
      raw.add(energyRing(5.4, 0.5, hg, 0, 0.6, 2.4, 0.7, 34));
      raw.add(energyRing(7.0, 0.26, hg2, 0, 0.6, 2.0, -0.5, 36));
      orbiter(raw, 4, 8.4, 0.62, hc2, hg2, 1.0, 2.2, 0.4);
      [-11.5, 11.5].forEach(function (px) { raw.add(rotor(1.5, 4, hc2, hg2, px, 0, 1.6, 3.0)); });
      raw.add(flashShell(13.5, 6.5, 3.0));
      break;
    }
    case 'ch1': { /* IRONMAUL WARLORD */
      var wc = std(0x5e7a3f, { metal: 0.52, rough: 0.48 });
      var wc2 = std(0x86a154, { metal: 0.58, rough: 0.4 });
      var wg = glowM(0xffb14a, 0.95), wg2 = glowM(0xb6ff6a, 0.95);
      raw.add(box(20, 6.2, 3.0, wc, 0, 0, 0));
      raw.add(box(15.5, 3.6, 1.5, wc2, 0, 0.9, 1.4));
      raw.add(box(11.2, 2.0, 1.2, wc, 0, 1.6, 2.3));
      raw.add(box(6.2, 1.6, 1.0, wc2, 0, 2.4, 2.8));
      [-6.6, 6.6].forEach(function (px) { raw.add(coneDown(1.35, 4.8, 6, wc2, px, -4.9, 0.3)); });
      raw.add(coneDown(2.0, 4.6, 6, wc, 0, -5.0, 0));
      coreSphere(raw, 2.6, wg, 0, -0.4, 2.2, 1.3);
      raw.add(torus(3.5, 0.4, wc2, 0, -0.4, 2.3, 28));
      [-8.8, 8.8].forEach(function (px) {
        raw.add(cyl(2.0, 2.4, 2.4, 10, wc2, px, 0.6, 0.2));
        turret(raw, px, 0.6, 2.0, 1.3, wc2, darkB, wg, true);
        raw.add(glowDisc(1.5, 0xff8a3c, px, -0.8, 0.8, 0.9));
      });
      [-8.4, -5.8, 5.8, 8.4].forEach(function (px) {
        raw.add(box(1.9, 1.3, 0.9, wc, px, 2.7, 1.6));
        raw.add(cyl(0.3, 0.3, 1.4, 6, darkB, px - 0.4, 3.2, 2.0));
        raw.add(cyl(0.3, 0.3, 1.4, 6, darkB, px + 0.4, 3.2, 2.0));
        raw.add(sph(0.5, wg2, px, 2.4, 2.1));
      });
      [-6.8, -2.3, 2.3, 6.8].forEach(function (px) {
        raw.add(cyl(1.2, 1.45, 1.7, 10, darkB, px, -3.4, 0.4));
        raw.add(torus(1.24, 0.16, wg2, px, -4.25, 0.4, 16));
        addFlame(raw, px, -4.3, 0.4, 1.0, 3.4, 0xff8a3c, 0xfff0c0);
      });
      raw.add(rotor(1.9, 4, wc2, wg, 0, 2.7, 3.4, 2.2));
      raw.add(energyRing(4.9, 0.44, wg, 0, 0.4, 2.4, 0.8, 30));
      raw.add(flashShell(12.4, 6.4, 3.0));
      break;
    }
    case 'ch2': { /* OMEGA CORE */
      var oc = std(0xc9d2e0, { metal: 0.82, rough: 0.24 });
      var oc2 = std(0x3a4a68, { metal: 0.72, rough: 0.32 });
      var og = glowM(0x7fd8ff, 0.95), og2 = glowM(0xff6b8a, 0.95);
      raw.add(sph(4.6, oc, 0, 0, 0.4));
      raw.add(sph(3.2, oc2, 0, 0, 0.9));
      coreSphere(raw, 1.9, og2, 0, -0.6, 4.2, 2.1);
      raw.add(torus(2.5, 0.4, oc2, 0, -0.6, 4.0, 26));
      for (i = 0; i < 4; i++) {
        var ang = i * Math.PI / 2 + Math.PI / 4;
        var claw = extrude([[0, 3.0], [2.2, 1.2], [1.6, -2.2], [0, -1.6], [-1.6, -2.2], [-2.2, 1.2]], 1.2, oc2);
        claw.position.set(Math.cos(ang) * 7.6, Math.sin(ang) * 7.6, 0.2); claw.rotation.z = ang + Math.PI / 2; raw.add(claw);
        raw.add(sph(0.95, og, Math.cos(ang) * 9.6, Math.sin(ang) * 9.6, 1.2));
        turret(raw, Math.cos(ang) * 5.6, Math.sin(ang) * 5.6, 1.6, 0.8, oc2, darkB, og, true);
      }
      raw.add(box(14, 1.4, 1.8, oc2, 0, 5.6, 0));
      raw.add(box(14, 1.4, 1.8, oc2, 0, -5.6, 0));
      raw.add(energyRing(8.4, 0.6, og, 0, 0, 0.8, 0.7, 34));
      raw.add(energyRing(6.6, 0.34, oc, 0, 0, 0.5, -1.0, 30));
      orbiter(raw, 4, 5.4, 0.7, oc2, og, 1.4, 1.6, 0.5);
      [-4, 4].forEach(function (px) { raw.add(cyl(1.2, 1.5, 1.4, 10, darkB, px, -7.0, 0.3)); addFlame(raw, px, -7.7, 0.3, 0.95, 2.8, 0x7fd8ff, 0xffffff); });
      raw.add(flashShell(10.6, 10.2, 4.2));
      break;
    }
    case 'ch3': { /* AETHER GENERAL FROST */
      var ac = std(0x4f6fb2, { metal: 0.62, rough: 0.34 });
      var ac2 = std(0xb9d8f2, { metal: 0.72, rough: 0.24 });
      var ag = glowM(0x9fe6ff, 0.95), ag2 = glowM(0xffe2a0, 0.95);
      raw.add(box(9.5, 7.0, 2.8, ac, 0, 0, 0));
      raw.add(box(5.6, 4.2, 1.4, ac2, 0, 0.6, 1.5));
      raw.add(box(2.8, 5.8, 1.0, ac, 0, 0.3, 2.4));
      flapPair(raw, 2.5, 2.2, -0.1, [[0, 0], [11.0, -1.6], [9.7, -4.6], [4.5, -3.2], [2.0, -6.2], [0, -5.4]], 0.5, ac2, 0.22, 2.2);
      wingPair(raw, [[3.2, 1.4], [9.5, 0.6], [8.8, -1.6], [3.2, -1.8]], 0.3, ac, 0.45);
      [-10.5, -7.0, 7.0, 10.5].forEach(function (px) { raw.add(coneDown(0.7, 4.4, 5, ac2, px, -2.4, 0.4)); });
      raw.add(coneDown(1.6, 4.8, 5, ac, 0, -5.5, 0.2));
      [-4.2, 4.2].forEach(function (px) { raw.add(cone(0.7, 3.4, 4, ac2, px, 4.7, 0.4)); });
      [-8.6, 8.6].forEach(function (px) { raw.add(cone(0.5, 2.8, 4, ac2, px, 2.8, 0.3)); });
      coreSphere(raw, 2.1, ag, 0, -0.8, 2.0, 0.7);
      raw.add(torus(3.3, 0.32, ac2, 0, -0.8, 2.1, 28));
      raw.add(energyRing(6.2, 0.34, ag2, 0, 0.4, 2.2, 0.9, 30));
      raw.add(energyRing(4.6, 0.2, ag, 0, 0.4, 2.4, -1.3, 26));
      [-6.8, 6.8].forEach(function (px) { raw.add(sph(0.8, ag, px, 1.0, 1.9)); turret(raw, px, 1.0, 2.2, 0.72, ac2, darkB, ag2, true); });
      [-3.0, 3.0].forEach(function (px) { raw.add(cyl(0.95, 1.15, 1.4, 10, darkB, px, -3.9, 0.4)); addFlame(raw, px, -4.55, 0.4, 0.8, 3.0, 0x9fe6ff, 0xffffff); });
      [-12.6, 12.6].forEach(function (px) { raw.add(glowDisc(1.3, 0x9fe6ff, px, 0.4, 0.6, 0.9)); raw.add(rotor(1.0, 3, ac2, ag, px, 0.4, 0.9, 4.0)); });
      raw.add(flashShell(12.6, 6.8, 3.0));
      break;
    }
    case 'ch4': { /* TITAN LEVIATHAN */
      var tc = std(0x2a1e4a, { metal: 0.66, rough: 0.38 });
      var tc2 = std(0x46327a, { metal: 0.62, rough: 0.36 });
      var tg = glowM(0xffd24a, 0.95), tg2 = glowM(0xb06bff, 0.95);
      raw.add(box(34, 9.6, 4.0, tc, 0, 0, 0));
      raw.add(box(25, 5.4, 2.0, tc2, 0, 1.2, 1.7));
      raw.add(box(15, 3.0, 1.4, tc, 0, 2.2, 2.8));
      wingPair(raw, [[15.5, 3.2], [22, 0.4], [20.6, -3.6], [15.5, -4.4]], 0.9, tc2, -0.2);
      raw.add(coneDown(3.0, 7.0, 6, tc2, 0, -8.2, 0.3));
      [-13, -9, 9, 13].forEach(function (px) { raw.add(coneDown(1.6, 4.6, 5, tc, px, -6.6, 0)); });
      for (x = -15; x <= 15; x += 5) { raw.add(box(0.6, 0.7, 1.4, tg2, x, 4.6, 1.4)); raw.add(box(2.2, 1.3, 1.6, tc2, x, 3.6, 1.2)); }
      [-11, -5.5, 5.5, 11].forEach(function (px) { turret(raw, px, 4.4, 2.2, 1.35, tc2, darkB, tg, true); });
      coreSphere(raw, 3.4, tg, 0, -1.0, 2.6, 1.9);
      raw.add(torus(4.5, 0.46, tc2, 0, -1.0, 2.8, 30));
      raw.add(energyRing(7.2, 0.5, tg2, 0, 0.2, 2.8, 0.6, 34));
      raw.add(energyRing(4.8, 0.3, tg, 0, -1.0, 3.2, -1.1, 26));
      [-12, -7.5, -3, 3, 7.5, 12].forEach(function (px) {
        raw.add(cyl(1.3, 1.6, 1.8, 10, darkB, px, -5.3, 1.0));
        raw.add(torus(1.34, 0.16, tg, px, -6.2, 1.0, 14));
        addFlame(raw, px, -6.25, 1.0, 1.05, 4.0, 0xb06bff, 0xfff0c0);
      });
      [-15.5, -12.6, 12.6, 15.5].forEach(function (px) { raw.add(glowDisc(1.3, 0xffd24a, px, 5.2, 0.6, 0.9)); raw.add(rotor(1.3, 4, tc2, tg, px, 5.2, 1.0, 2.6)); });
      raw.add(flashShell(19.5, 10.2, 3.6));
      break;
    }

    /* ================= 마일스톤 오버로드 OVERLORD I~IV ================= */
    case 'over0': { /* OVERLORD I — 초중량 노급함 */
      var o0c = std(0x2a1e4a, { metal: 0.66, rough: 0.38 }), o0c2 = std(0x4a3680, { metal: 0.62, rough: 0.36 }), o0c3 = std(0x6a55a4, { metal: 0.62, rough: 0.34 });
      var o0g = glowM(0xffd24a, 0.95), o0v = glowM(0xd18aff, 0.95);
      raw.add(box(34, 9.6, 4.0, o0c, 0, 0.4, 0));
      raw.add(box(26, 5.6, 2.2, o0c2, 0, 2.0, 1.8));
      raw.add(box(16, 3.0, 1.4, o0c, 0, 3.4, 2.9));
      wingPair(raw, [[12.5, 4.2], [21.5, 0.8], [20.0, -4.2], [12.5, -5.0]], 1.0, o0c2, -0.2);
      raw.add(coneDown(3.2, 7.2, 6, o0c3, 0, -8.4, 0.4));
      for (x = -15; x <= 15; x += 5) { raw.add(box(0.7, 0.8, 1.4, o0v, x, 5.4, 1.6)); raw.add(box(2.4, 1.4, 1.7, o0c2, x, 4.4, 1.4)); }
      [-5.4, 5.4].forEach(function (px) {
        raw.add(cyl(1.9, 2.4, 7.4, 12, o0c3, px, 5.6, 1.6));
        raw.add(torus(2.0, 0.28, o0g, px, 9.2, 1.6, 16));
        raw.add(sph(0.9, o0g, px, 9.6, 1.6));
      });
      [-13, -8.5, 8.5, 13].forEach(function (px) { turret(raw, px, 3.4, 1.8, 1.15, o0c3, darkB, o0g, true); });
      turret(raw, -3.2, -2.6, 2.2, 1.0, o0c3, darkB, o0g, true);
      turret(raw, 3.2, -2.6, 2.2, 1.0, o0c3, darkB, o0g, true);
      coreSphere(raw, 3.4, o0g, 0, -1.2, 2.8, 1.6);
      raw.add(torus(4.6, 0.48, o0c2, 0, -1.2, 2.8, 32));
      raw.add(energyRing(7.4, 0.5, o0v, 0, 0.4, 3.0, 0.6, 34));
      raw.add(energyRing(5.0, 0.3, o0g, 0, -1.2, 3.2, -1.1, 28));
      engineBank(raw, [-14, -10, -6, -2, 2, 6, 10, 14], -5.6, 1.0, 1.25, 3.8, darkB, o0g, 0xb06bff);
      [-16.4, -13.2, 13.2, 16.4].forEach(function (px) { raw.add(glowDisc(1.2, 0xffd24a, px, 5.0, 0.8, 0.9)); raw.add(rotor(1.2, 4, o0c2, o0g, px, 5.0, 1.2, 2.8)); });
      raw.add(flashShell(19.5, 10.6, 3.8));
      break;
    }
    case 'over1': { /* OVERLORD II — 회전 성채(시타델) */
      var o1c = std(0x6f86b0, { metal: 0.82, rough: 0.24 }), o1c2 = std(0x24324e, { metal: 0.74, rough: 0.3 });
      var o1g = glowM(0x7fd8ff, 0.95), o1p = glowM(0xbfe9ff, 0.95), o1v = glowM(0xc8a6ff, 0.95);
      raw.add(sph(6.0, o1c, 0, 0.4, 0.4));
      raw.add(sph(4.2, o1c2, 0, 0.4, 1.2));
      raw.add(torus(7.4, 0.7, o1c2, 0, 0.4, 0.8, 34));
      coreSphere(raw, 2.8, o1p, 0, 0.4, 4.2, 0.4);
      raw.add(torus(3.6, 0.4, o1c, 0, 0.4, 4.0, 30));
      raw.add(energyRing(12.6, 0.72, o1g, 0, 0.4, 1.2, 0.55, 40));
      raw.add(energyRing(10.0, 0.42, o1v, 0, 0.4, 1.8, -0.85, 36));
      raw.add(torus(8.6, 0.18, o1c, 0, 0.4, 2.4, 32));
      orbiter(raw, 6, 9.6, 0.95, o1c, o1g, 0.9, 2.2, 0.2);
      for (i = 0; i < 4; i++) {
        var a1 = i * Math.PI / 2 + Math.PI / 4, cx = Math.cos(a1) * 9.0, cy = 0.4 + Math.sin(a1) * 9.0;
        raw.add(box(4.2, 1.8, 1.4, o1c2, cx, cy, 0.6));
        raw.add(sph(1.1, o1g, cx * 1.22, 0.4 + (cy - 0.4) * 1.22, 1.0));
        turret(raw, cx * 0.82, 0.4 + (cy - 0.4) * 0.82, 1.4, 1.0, o1c, darkB, o1g, true);
      }
      raw.add(box(18, 1.6, 2.0, o1c2, 0, 8.2, 0.4));
      raw.add(box(18, 1.6, 2.0, o1c2, 0, -7.4, 0.4));
      engineBank(raw, [-5.4, -1.8, 1.8, 5.4], -8.8, 0.8, 1.3, 3.2, darkB, o1g, 0x7fd8ff);
      [-11.2, 11.2].forEach(function (px) { raw.add(glowDisc(1.2, 0x7fd8ff, px, 0.4, 0.8, 0.9)); raw.add(rotor(1.2, 4, o1c, o1g, px, 0.4, 1.2, 3.0)); });
      raw.add(flashShell(15.5, 12.5, 4.4));
      break;
    }
    case 'over2': { /* OVERLORD III — 대천사 세라프 */
      var o2c = std(0x4f6fb2, { metal: 0.62, rough: 0.34 }), o2c2 = std(0xd0e6fa, { metal: 0.72, rough: 0.24 }), o2c3 = std(0x2a3f6e, { metal: 0.66, rough: 0.32 });
      var o2g = glowM(0x9fe6ff, 0.95), o2o = glowM(0xffe2a0, 0.95), o2v = glowM(0xc8a6ff, 0.95);
      raw.add(box(9.0, 15.0, 3.0, o2c, 0, 0.4, 0));
      raw.add(box(6.0, 9.0, 1.6, o2c2, 0, 1.6, 1.4));
      raw.add(box(3.0, 4.0, 1.2, o2c3, 0, 2.8, 2.4));
      raw.add(coneDown(2.2, 5.2, 6, o2c2, 0, -9.2, 0.4));
      raw.add(cone(1.4, 4.4, 5, o2c2, 0, 9.2, 0.8));
      flapPair(raw, 3.6, 4.4, 0.0, [[0.6, 2.4], [14.2, 1.2], [13.4, -2.6], [7.0, -1.6], [3.4, -5.4], [0.6, -3.8]], 0.7, o2c2, 0.24, 1.9);
      wingPair(raw, [[4.0, -2.0], [11.0, -5.0], [9.6, -8.4], [4.0, -5.6]], 0.5, o2c, -0.2);
      [-5.2, 5.2].forEach(function (px) { raw.add(cone(0.8, 4.2, 4, o2c2, px, 8.0, 0.5)); raw.add(sph(0.6, o2g, px, 6.0, 1.0)); });
      turret(raw, -5.2, 3.0, 1.8, 1.15, o2c2, darkB, o2g, true);
      turret(raw, 5.2, 3.0, 1.8, 1.15, o2c2, darkB, o2g, true);
      turret(raw, -2.6, -4.0, 2.2, 1.0, o2c2, darkB, o2g, true);
      turret(raw, 2.6, -4.0, 2.2, 1.0, o2c2, darkB, o2g, true);
      coreSphere(raw, 2.6, o2g, 0, 0.6, 2.8, 0.4);
      coreSphere(raw, 1.2, o2o, -3.0, 0.6, 2.2, 1.6);
      coreSphere(raw, 1.2, o2o, 3.0, 0.6, 2.2, 2.6);
      raw.add(torus(3.8, 0.4, o2c2, 0, 0.6, 2.8, 30));
      raw.add(energyRing(7.2, 0.42, o2o, 0, 0.6, 2.4, 1.0, 34));
      raw.add(energyRing(9.8, 0.28, o2v, 0, 0.6, 1.8, -0.7, 38));
      orbiter(raw, 4, 6.2, 0.7, o2c2, o2v, -1.0, 2.6, 0.6);
      engineBank(raw, [-4.6, -2.0, 2.0, 4.6], -7.4, 0.8, 1.2, 3.6, darkB, o2g, 0x9fe6ff);
      [-15.8, 15.8].forEach(function (px) { raw.add(glowDisc(1.25, 0xffe2a0, px, 3.4, 0.8, 0.9)); raw.add(rotor(1.1, 3, o2c2, o2o, px, 3.4, 1.2, 3.6)); });
      raw.add(flashShell(18.5, 11.5, 4.0));
      break;
    }
    case 'over3': { /* OVERLORD IV — 최종 리바이어던 */
      var o3c = std(0x2a1e4a, { metal: 0.66, rough: 0.38 }), o3c2 = std(0x46327a, { metal: 0.62, rough: 0.36 }), o3c3 = std(0x6a55a4, { metal: 0.62, rough: 0.34 });
      var o3g = glowM(0xffd24a, 0.95), o3v = glowM(0xb06bff, 0.95), o3o = glowM(0xff8a4d, 0.95);
      raw.add(box(34, 10.2, 4.2, o3c, 0, 0.4, 0));
      raw.add(box(26, 6.0, 2.4, o3c2, 0, 1.8, 1.8));
      raw.add(box(17, 3.4, 1.6, o3c, 0, 3.2, 3.0));
      raw.add(box(8.4, 2.2, 1.2, o3c3, 0, 4.6, 3.6));
      wingPair(raw, [[12.8, 4.4], [22.4, 0.8], [20.8, -4.6], [12.8, -5.4]], 1.1, o3c2, -0.2);
      wingPair(raw, [[14.0, 2.0], [18.6, 1.0], [18.0, -1.8], [14.0, -2.2]], 0.5, o3c3, 0.4);
      raw.add(coneDown(3.4, 7.8, 6, o3c3, 0, -8.6, 0.4));
      [-10, -5, 5, 10].forEach(function (px) { raw.add(coneDown(1.7, 4.8, 5, o3c, px, -6.8, 0.2)); });
      for (x = -16; x <= 16; x += 4) { raw.add(box(0.7, 0.9, 1.5, o3g, x, 5.8, 1.6)); raw.add(box(2.4, 1.4, 1.8, o3c2, x, 4.6, 1.2)); }
      [-6.2, 6.2].forEach(function (px) {
        raw.add(cyl(2.0, 2.6, 8.0, 12, o3c3, px, 5.8, 1.8));
        raw.add(torus(2.1, 0.3, o3g, px, 9.8, 1.8, 16));
        raw.add(sph(1.0, o3g, px, 10.2, 1.8));
      });
      [-13.5, -9.5, 9.5, 13.5].forEach(function (px) { turret(raw, px, 3.4, 2.0, 1.25, o3c3, darkB, o3g, true); });
      turret(raw, -3.6, -2.8, 2.4, 1.1, o3c3, darkB, o3g, true);
      turret(raw, 3.6, -2.8, 2.4, 1.1, o3c3, darkB, o3g, true);
      coreSphere(raw, 3.8, o3g, 0, -1.4, 3.0, 1.4);
      coreSphere(raw, 1.6, o3o, -6.0, -0.6, 2.6, 0.4);
      coreSphere(raw, 1.6, o3o, 6.0, -0.6, 2.6, 2.2);
      raw.add(torus(5.0, 0.5, o3c2, 0, -1.4, 3.0, 32));
      raw.add(energyRing(8.0, 0.52, o3v, 0, 0.4, 3.2, 0.6, 36));
      raw.add(energyRing(5.4, 0.32, o3g, 0, -1.4, 3.4, -1.1, 30));
      raw.add(energyRing(11.4, 0.26, o3g, 0, 0.4, 2.2, -0.45, 40));
      orbiter(raw, 4, 9.0, 0.85, o3c2, o3g, 1.1, 2.6, 0.3);
      engineBank(raw, [-14.5, -10.5, -6.5, -2.5, 2.5, 6.5, 10.5, 14.5], -5.9, 1.0, 1.3, 4.2, darkB, o3g, 0xb06bff);
      [-16.8, -13.4, 13.4, 16.8].forEach(function (px) { raw.add(glowDisc(1.25, 0xffd24a, px, 5.2, 0.8, 0.9)); raw.add(rotor(1.25, 4, o3c2, o3g, px, 5.2, 1.2, 2.6)); });
      raw.add(flashShell(20.5, 11.2, 4.0));
      break;
    }
    default: { /* 알 수 없는 키 → ch0 폴백 */
      raw.add(box(20, 6, 3, darkB, 0, 0, 0));
      coreSphere(raw, 2, glowM(0xffffff, 0.9), 0, 0, 1.5, 0);
      raw.add(flashShell(10, 5, 2.5));
      break;
    }
    }
    return bake(raw);
  }

  /* ============================================================
   *  환경 반사맵 (절차적 큐브 텍스처 — 금속·캐노피 반사용)
   * ============================================================ */
  function makeEnv() {
    var faces = [];
    for (var i = 0; i < 6; i++) {
      var c = document.createElement('canvas'); c.width = c.height = 64;
      var x = c.getContext('2d');
      var grd;
      if (i === 2) { grd = x.createLinearGradient(0, 0, 0, 64); grd.addColorStop(0, '#ffffff'); grd.addColorStop(0.45, '#cfe2ff'); grd.addColorStop(1, '#8fb0e8'); }
      else if (i === 3) { grd = x.createLinearGradient(0, 0, 0, 64); grd.addColorStop(0, '#4a5870'); grd.addColorStop(1, '#121722'); }
      else { grd = x.createLinearGradient(0, 0, 0, 64); grd.addColorStop(0, '#eef5ff'); grd.addColorStop(0.47, '#9dbcec'); grd.addColorStop(0.53, '#3c4c68'); grd.addColorStop(1, '#151b27'); }
      x.fillStyle = grd; x.fillRect(0, 0, 64, 64);
      if (i === 4) {
        var rg = x.createRadialGradient(22, 16, 2, 22, 16, 20);
        rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
        x.fillStyle = rg; x.fillRect(0, 0, 64, 64);
      }
      faces.push(c);
    }
    var tex = new T.CubeTexture(faces);
    tex.colorSpace = T.SRGBColorSpace; tex.needsUpdate = true;
    return tex;
  }

  /* ============================================================
   *  초기화
   * ============================================================ */
  g.init = function (canvas) {
    g.canvas = canvas;
    if (!T) { g.ok = false; g.mode = '2d'; g.err = 'THREE missing'; return false; }
    try {
      var r = new T.WebGLRenderer({ canvas: canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
      r.setClearColor(0x04060c, 1);
      if (T.SRGBColorSpace) r.outputColorSpace = T.SRGBColorSpace;
      r.toneMapping = T.ACESFilmicToneMapping;
      r.toneMappingExposure = 1.16;
      g.renderer = r;
    } catch (e) {
      g.ok = false; g.mode = '2d'; g.err = String(e && e.message || e);
      return false;
    }
    g.scene = new T.Scene();
    g.fov = 38;
    g.camDist = (SW.VIEW_H / 2) / Math.tan((g.fov / 2) * SW.DEG);
    g.camera = new T.PerspectiveCamera(g.fov, 1, 1, 900);
    g.camera.position.set(0, 0, g.camDist);
    g.camera.lookAt(0, 0, 0);

    g.hemi = new T.HemisphereLight(0xbcd4ff, 0x30241a, 1.25);
    g.scene.add(g.hemi);
    g.sun = new T.DirectionalLight(0xfff0d0, 2.1);
    g.sun.position.set(40, 70, 120);
    g.scene.add(g.sun);
    g.rim = new T.DirectionalLight(0x66aaff, 1.15);
    g.rim.position.set(-60, -30, 60);
    g.scene.add(g.rim);

    try { g.envTex = makeEnv(); g.scene.environment = g.envTex; } catch (eEnv) { g.envTex = null; }
    /* [High 전용 리얼리티] 기체·구조물 PBR 마이크로 디테일·환경 반사 부스트·림 밸런스 (High 에서만) */
    try { if (window.JGRH) g.reality = window.JGRH.attach(r, { THREE: T, isHigh: function () { return g.quality === 'high'; }, exposure: 1.2, env: { mode: 'off' }, rim: { color: 0x8fd8ff, intensity: 0.9, pos: [-50, 40, 90] }, envBoost: 1.35 }); } catch (eRH) { }

    g.bgRoot = new T.Group(); g.scene.add(g.bgRoot);
    g.world = new T.Group(); g.scene.add(g.world);
    g.fxRoot = new T.Group(); g.scene.add(g.fxRoot);

    g.ok = true; g.mode = '3d';
    g.resize();
    g.setTheme(0);
    /* [v0.7.0 Phase 2] 공통 Mini3D 게임 런타임(품질 자동·FPS 감시·컨텍스트 복구·2D 폴백 계약)에 부착.
       Mini3D 가 없을 때(구형 미니앱 등)만 기존 자체 리스너로 폴백한다. */
    if (!attachMini3D(canvas, r)) bindContextEvents(canvas, r);
    return true;
  };

  /* ---- [v0.7.0 Phase 2] Fallback 자체 컨텍스트 리스너 ---- */
  function bindContextEvents(canvas, r) {
    canvas.addEventListener('webglcontextlost', function (ev) {
      try { ev.preventDefault(); } catch (e) { }
      g.lost = true; g.mode = '2d';
      if (SW.on3dLost) { try { SW.on3dLost(); } catch (e2) { } }
    }, false);
    canvas.addEventListener('webglcontextrestored', function () {
      g.lost = false;
      try { r.resetState && r.resetState(); } catch (e) { }
      if (g.mode === '2d') { g.mode = '3d'; if (SW.on3dRestored) { try { SW.on3dRestored(); } catch (e2) { } } }
    }, false);
  }

  /* ---- [v0.7.0 Phase 2] Mini3D 품질 프로파일 적용(DPR 상한·구름/별·환경 반사·파티클 예산) ---- */
  function applyQuality(q, budget) {
    budget = budget || { dprCap: 2.0, particles: 500 };
    q = (q === 'low' || q === 'medium' || q === 'high') ? q : 'high';
    g.quality = q; g.qualityEff = q;
    SW.quality = q;
    SW.dprCap = budget.dprCap || 2.0;
    SW.particleCap = budget.particles || 500;
    g.particleCap = SW.particleCap;
    g.cloudLimit = q === 'high' ? 18 : (q === 'medium' ? 12 : 6);
    for (var i = 0; i < g.clouds.length; i++) g.clouds[i].mesh.visible = i < g.cloudLimit;
    if (g.stars) g.stars.visible = q !== 'low';
    try { if (g.scene) g.scene.environment = (q === 'low') ? null : g.envTex; } catch (eEnv) { }
    try {
      SW.measure();
      if (g.renderer) {
        g.renderer.setPixelRatio(SW.view.dpr);
        g.renderer.setSize(SW.view.w, SW.view.h, false);
      }
      if (g.camera) { g.camera.aspect = SW.view.w / SW.view.h; g.camera.updateProjectionMatrix(); }
    } catch (e2) { }
  }

  /* ---- [v0.7.0 Phase 2] Mini3D 부착 ---- */
  function attachMini3D(canvas, r) {
    var M = window.Mini3D;
    if (!M || !M.attach) return false;
    try {
      var q0 = (SW.save && SW.save.quality) || 'auto';
      M.init({ profile: 'game', quality: q0, fallback: '2d' });
      g.qualityMode = q0;
      g.mini = M.attach({
        id: 'skw3d', canvas: canvas, renderer: r, scene: g.scene, camera: g.camera,
        applyQuality: function (q, budget, reason) { applyQuality(q, budget); g.qualityMode = (M.state && M.state.mode) || 'auto'; },
        resize: function () { g.resize(); },
        onContextLost: function () {
          g.lost = true; g.mode = '2d';
          if (SW.on3dLost) { try { SW.on3dLost(); } catch (e) { } }
        },
        /* [Phase B-1 · G-04] 기본 restore=false — webglcontextrestored 가 와도 2D 폴백 유지(같은 세션 자동 재시도 금지 · 다음 진입 시 새 Renderer) */
        onContextRestored: function () { return false; },
        restore: function () { return false; },
        fallback: function (reason) {
          g.lost = true; g.mode = '2d'; g.fallbackReason = String(reason || 'fallback');
          if (SW.on3dFallback) { try { SW.on3dFallback(g.fallbackReason); } catch (e3) { } }
        },
        disposeResources: function () { g.dispose(); }
      });
      return true;
    } catch (e) {
      g.mini = null;
      return false;
    }
  }

  /* 품질 수동/자동 전환 — UI(btnQual) → 이 경로 */
  g.setQuality = function (q) {
    if (!(q === 'auto' || q === 'high' || q === 'medium' || q === 'low')) q = 'auto';
    g.qualityMode = q;
    if (window.Mini3D && window.Mini3D.setQuality) return window.Mini3D.setQuality(q);
    return g.quality;
  };

  /* 카메라 임팩트 펀치(줌·FOV) — 히트스톱과 함께 큰 격파·보스·피격 순간에만 짧게 */
  g.punchCam = function (amp, dur) {
    amp = Math.max(0, +amp || 0.5); dur = Math.max(0.06, +dur || 0.18);
    if (g.camPunch && g.camPunch.t < g.camPunch.dur * 0.4 && g.camPunch.amp >= amp) return;
    g.camPunch = { t: 0, dur: dur, amp: amp };
    g.punchCount = (g.punchCount || 0) + 1;
  };

  /* 자원 정리(반복 진입·종료 QA) — Mini3D disposeResources 로 호출 */
  g.dispose = function () {
    try { g.fxClear(); } catch (e) { }
    try { clearBg(); } catch (e1) { }
    try { if (g.renderer) { g.renderer.dispose(); } } catch (e2) { }
    g.renderer = null; g.scene = null; g.camera = null; g.mini = null;
    g.ok = false; g.mode = '2d'; g.disposeCount = (g.disposeCount || 0) + 1;
  };

  g.fitLayers = function () {
    if (!g.bgLayers || !g.camera || !g.bgRoot) return;
    var v = SW.view, aspect = v.w / v.h;
    for (var i = 0; i < g.bgLayers.length; i++) {
      var L = g.bgLayers[i];
      var dist = g.camDist - L.z;
      var visH = SW.VIEW_H * dist / g.camDist;
      var visW = visH * aspect;
      var n = Math.max(1, Math.ceil((visW + 10) / L.baseW));
      L.tex.repeat.set(n, 1);
      if (L.mesh.geometry) L.mesh.geometry.dispose();
      L.mesh.geometry = new T.PlaneGeometry(L.baseW * n, L.h);
      L.mesh.position.x = 0;
    }
  };

  g.resize = function () {
    if (!g.renderer) return;
    var v = SW.view;
    try {
      g.renderer.setPixelRatio(v.dpr);
      g.renderer.setSize(v.w, v.h, false);
      g.camera.aspect = v.w / v.h;
      g.camera.updateProjectionMatrix();
      g.fitLayers();
    } catch (e) { }
  };

  /* ============================================================
   *  배경 테마
   * ============================================================ */
  function clearBg() {
    while (g.bgRoot.children.length) {
      var c = g.bgRoot.children.pop();
      c.traverse(function (o) {
        if (o.geometry) o.geometry.dispose();
        if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); }
      });
    }
    g.bgLayers = []; g.clouds = []; g.stars = null;
  }

  g.setTheme = function (idx) {
    if (!g.scene) return;
    idx = idx | 0; if (idx < 0 || idx >= SW.THEMES.length) idx = 0;
    if (g.themeIdx === idx && g.bgLayers.length && g._themeBuilt) return;
    g.themeIdx = idx; g._themeBuilt = true;
    var art = SW.Art.theme(idx), th = art.t;
    clearBg();
    g.scene.fog = new T.FogExp2(th.fog, 0.0034);
    g.scene.background = new T.Color(th.sky[0]);
    g.hemi.color.setHex(th.ambTop); g.hemi.groundColor.setHex(th.ambBot);
    g.sun.color.setHex(th.sun); g.rim.color.setHex(th.ambTop);

    var skyTex = new T.CanvasTexture(art.sky); skyTex.colorSpace = T.SRGBColorSpace;
    var sky = new T.Mesh(new T.PlaneGeometry(860, 400), new T.MeshBasicMaterial({ map: skyTex, depthWrite: false, fog: false }));
    sky.position.set(0, 30, -200);
    g.bgRoot.add(sky);

    function layer(img, z, baseW, h, speed, tint, opacity) {
      var tex = new T.CanvasTexture(img);
      tex.wrapS = T.RepeatWrapping; tex.wrapT = T.RepeatWrapping;
      tex.colorSpace = T.SRGBColorSpace;
      var mat = new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: opacity == null ? 1 : opacity });
      if (tint != null) mat.color.setHex(tint);
      var m = new T.Mesh(new T.PlaneGeometry(1, 1), mat);
      m.position.set(0, 0, z);
      m.renderOrder = -10;
      g.bgRoot.add(m);
      g.bgLayers.push({ mesh: m, tex: tex, h: h, baseW: baseW, z: z, speed: speed, off: Math.random() });
    }
    layer(art.far, -125, 176, 206, 7 + idx * 0.9, th.tintFar != null ? th.tintFar : 0xcfe0ff, 1);
    layer(art.near, -72, 124, 162, 17 + idx * 1.6, 0xffffff, 1);
    g.fitLayers();

    var cloudTex = new T.CanvasTexture(art.cloud); cloudTex.colorSpace = T.SRGBColorSpace;
    var cxr = (SW.view.halfW + 22);
    for (var i = 0; i < 18; i++) {
      var z = -72 + Math.random() * 44;
      var mat2 = new T.MeshBasicMaterial({ map: cloudTex, transparent: true, depthWrite: false, opacity: 0.26 + Math.random() * 0.3, color: new T.Color(th.cloud) });
      var cw = 24 + Math.random() * 30;
      var m2 = new T.Mesh(new T.PlaneGeometry(cw, cw * 0.5), mat2);
      m2.position.set((Math.random() * 2 - 1) * cxr, (Math.random() * 2 - 1) * 125, z);
      g.bgRoot.add(m2);
      m2.visible = i < (g.cloudLimit || 18);
      g.clouds.push({ mesh: m2, sp: 7 + (z + 72) * 0.34 + Math.random() * 4, sway: 0.5 + Math.random() * 1.5, ph: Math.random() * 6, xr: cxr });
    }

    if (th.star) {
      var N = 520, pos = new Float32Array(N * 3);
      for (var k = 0; k < N; k++) {
        pos[k * 3] = (Math.random() * 2 - 1) * 160;
        pos[k * 3 + 1] = (Math.random() * 2 - 1) * 120;
        pos[k * 3 + 2] = -170 + Math.random() * 120;
      }
      var pg = new T.BufferGeometry();
      pg.setAttribute('position', new T.BufferAttribute(pos, 3));
      var pm = new T.PointsMaterial({ color: 0xffffff, size: 0.6, sizeAttenuation: true, transparent: true, opacity: 0.9, depthWrite: false, fog: false });
      g.stars = new T.Points(pg, pm);
      g.stars.visible = g.quality !== 'low';
      g.bgRoot.add(g.stars);
    }
  };

  g.updateBg = function (dt, k) {
    var i;
    for (i = 0; i < g.bgLayers.length; i++) {
      var L = g.bgLayers[i];
      L.tex.offset.y = (L.tex.offset.y + (L.speed * k * dt) / L.h) % 1;
    }
    var now = SW.now() / 1000;
    for (i = 0; i < g.clouds.length; i++) {
      var c = g.clouds[i];
      c.mesh.position.y -= c.sp * k * dt;
      c.mesh.position.x += Math.sin(now * 0.35 + c.ph) * c.sway * dt;
      if (c.mesh.position.y < -78) { c.mesh.position.y = 78 + Math.random() * 24; c.mesh.position.x = (Math.random() * 2 - 1) * (c.xr || 72); }
    }
    if (g.stars) {
      var arr = g.stars.geometry.attributes.position.array;
      for (i = 1; i < arr.length; i += 3) {
        arr[i] -= (5 + ((i * 37) % 13)) * k * dt;
        if (arr[i] < -120) arr[i] += 240;
      }
      g.stars.geometry.attributes.position.needsUpdate = true;
    }
  };

  /* ============================================================
   *  플레이어 · 윙맨 · 실드
   * ============================================================ */
  g.setPlayer = function (shipDef) {
    if (!g.world) return;
    /* 이전 런의 잔여물(적·보스 메시) 정리 — 윙맨 풀과 플레이어·실드는 유지 */
    if (g.bossH) { g.world.remove(g.bossH); g.bossH = null; g.bossDyn = null; }
    for (var ci = g.world.children.length - 1; ci >= 0; ci--) {
      var ch = g.world.children[ci];
      if (ch === g.player || ch === g.shieldMesh || ch === g.shieldRing) continue;
      if (g.wingMeshes.indexOf(ch) >= 0) { ch.visible = false; continue; }
      if (g.droneMeshes.indexOf(ch) >= 0) { ch.visible = false; continue; }
      g.world.remove(ch);
    }
    g.fxClear();
    if (g.player && g.shipId === shipDef.id) return;
    if (g.player) { g.world.remove(g.player); g.player = null; g.pDyn = null; }
    g.shipId = shipDef.id;
    var grp = buildPlayer(shipDef.model || shipDef.id);
    g.player = grp;
    g.pDyn = collectDyn(grp);
    g.world.add(grp);
    if (!g.shieldMesh) {
      var sm = new T.Mesh(new T.IcosahedronGeometry(5.9, 1), new T.MeshBasicMaterial({ color: 0x7fe0ff, transparent: true, opacity: 0.24, wireframe: true, depthWrite: false, toneMapped: false, blending: T.AdditiveBlending, fog: false }));
      g.shieldMesh = sm; g.world.add(sm);
      var sr = new T.Mesh(new T.TorusGeometry(5.9, 0.12, 6, 40), glowM(0x9feaff, 0.8));
      g.shieldRing = sr; g.world.add(sr);
    }
    g.shieldMesh.material.color.set(shipDef.id === 'aegis' ? 0x7fc8ff : 0x7fe9ff);
    g.shieldRing.material.color.set(shipDef.id === 'aegis' ? 0x7fc8ff : 0x7fe9ff);
  };

  g.ensureWings = function (n, shipDef) {
    if (!g.world) return;
    while (g.wingMeshes.length < n) {
      var grp = buildWing();
      grp.visible = false;
      g.world.add(grp);
      g.wingMeshes.push(grp);
      g.wingFx.push(collectDyn(grp));
    }
  };

  /* 지원 편대 드론 풀 — 기체 스타일별로 4기 생성·재사용 */
  g.ensureDrones = function (n, style) {
    if (!g.world) return;
    if (g.droneStyle !== style) {
      for (var di = 0; di < g.droneMeshes.length; di++) {
        if (g.droneMeshes[di].parent) g.droneMeshes[di].parent.remove(g.droneMeshes[di]);
      }
      g.droneMeshes.length = 0; g.droneFx.length = 0; g.droneStyle = style;
    }
    while (g.droneMeshes.length < n) {
      var dgrp = buildDrone(style);
      dgrp.visible = false;
      g.world.add(dgrp);
      g.droneMeshes.push(dgrp);
      g.droneFx.push(collectDyn(dgrp));
    }
  };

  /* ============================================================
   *  적 · 보스
   * ============================================================ */
  g.addEnemy = function (e) {
    if (!g.world) return;
    var key = e.key;
    var tpl = g.enemyTpl[key];
    if (!tpl) { tpl = buildEnemy(e.def); g.enemyTpl[key] = tpl; }
    var m = tpl.clone();
    m.position.set(e.x, e.y, 0);
    g.world.add(m);
    e._h = m;
    e._fx = collectDyn(m);
  };
  g.removeEnemy = function (e) {
    if (e._h && e._h.parent) e._h.parent.remove(e._h);
    e._h = null; e._fx = null;
  };

  g.addBoss = function (b) {
    if (!g.world) return;
    if (g.bossH) { g.world.remove(g.bossH); g.bossH = null; g.bossDyn = null; }
    /* [v0.8.0] 모델은 보스 아키타입 키(def.model: guard0~4 · elite0~4 · mid0~4 · ch0~4 · over0~3)로 고른다.
       구버전(테마만 있는 호출)은 테마 기준 ch0~4 폴백 */
    var key = (b.def && b.def.model) ? b.def.model : null;
    if (!key) {
      var chIdx = (b.def && b.def.chapter != null) ? b.def.chapter : Math.floor((b.stageIdx || 0) / 10);
      chIdx = ((chIdx % 5) + 5) % 5;
      key = 'ch' + chIdx;
    }
    var grp = buildBoss(key);
    var sc = (b.def && b.def.scale) ? b.def.scale : 1;
    grp.userData.bossScale = sc;
    grp.position.set(b.x, b.y, 0);
    grp.scale.setScalar(sc);
    g.world.add(grp);
    g.bossH = grp;
    g.bossKey = key;
    g.bossDyn = collectDyn(grp);
    b._h = grp;
  };
  g.removeBoss = function (b) {
    if (g.bossH) { g.world.remove(g.bossH); g.bossH = null; g.bossDyn = null; }
    if (b) b._h = null;
  };

  /* ============================================================
   *  동적 파트 애니메이션 헬퍼
   * ============================================================ */
  function animFlames(fx, dt, now, k, phase) {
    if (!fx || !fx.flames) return;
    for (var i = 0; i < fx.flames.length; i++) {
      var fl = fx.flames[i];
      var ph = fl.userData.ph || i * 1.7;
      var sc = k * (0.82 + 0.15 * Math.sin(now * 38 + ph + phase * 0.7) + 0.06 * Math.sin(now * 93 + ph * 2));
      fl.scale.set(1 + 0.07 * Math.sin(now * 57 + ph), sc, 1);
    }
  }
  function animRotors(fx, dt, k) {
    if (!fx || !fx.rotors) return;
    for (var i = 0; i < fx.rotors.length; i++) {
      var r = fx.rotors[i];
      r.rotation.z += dt * (r.userData.spin || 16) * (k == null ? 1 : k);
    }
  }
  function animRings(fx, dt, k) {
    if (!fx || !fx.rings) return;
    for (var i = 0; i < fx.rings.length; i++) {
      var r = fx.rings[i];
      r.rotation.z += dt * (r.userData.spin || 1.2) * (k == null ? 1 : k);
      r.rotation.x = Math.sin(SW.now() / 1400 + i) * 0.18;
    }
  }
  function animCores(fx, now, k) {
    if (!fx || !fx.cores) return;
    for (var i = 0; i < fx.cores.length; i++) {
      var c = fx.cores[i];
      var s = 1 + 0.09 * Math.sin(now * 3.2 * k + (c.userData.ph || 0));
      if (c.userData._bs == null) c.userData._bs = c.scale.x;
      c.scale.setScalar(c.userData._bs * s);
    }
  }
  /* [v0.8.0] 날갯짓 — wing 태그 그룹을 힌지 축(z)으로 좌우 대칭 회전 */
  function animWings(fx, now, k) {
    if (!fx || !fx.wings) return;
    for (var i = 0; i < fx.wings.length; i++) {
      var w = fx.wings[i], u = w.userData;
      var amp = (u.amp || 0.22) * (0.55 + 0.45 * (k || 1));
      w.rotation.z = (u.side || 1) * amp * Math.sin(now * (u.spd || 2.2) + (u.ph || 0));
    }
  }
  /* [v0.8.0] 추적 포탑 — 플레이어 방향으로 최대 ±0.6rad 스윕 */
  function animSwivels(fx, dt, now, b, k) {
    if (!fx || !fx.swivels) return;
    var G = SW.game && SW.game.G;
    var px = (G && G.player) ? G.player.x : 0, py = (G && G.player) ? G.player.y : -30;
    var dx = px - (b ? b.x : 0), dy = py - (b ? b.y : 0);
    var tgt = SW.clamp(Math.atan2(dx, -dy), -0.6, 0.6);
    for (var i = 0; i < fx.swivels.length; i++) {
      var s = fx.swivels[i];
      var cur = s.userData._ang || 0;
      cur += (tgt - cur) * Math.min(1, dt * 5);
      s.userData._ang = cur;
      s.rotation.z = cur + Math.sin(now * 0.8 + (s.userData.ph || 0)) * 0.05;
    }
  }

  /* ============================================================
   *  매 프레임 동기화 + 렌더
   * ============================================================ */
  g.update = function (dt) {
    var G = SW.game && SW.game.G;
    var active = !!(G && G.active);
    var scrollK;
    if (G && G.paused) scrollK = 0.12;
    else if (G && active) scrollK = 1 + (G.speedMul || 0);
    else scrollK = 1;

    if (g.mode !== '3d' || !g.renderer) return;

    g.updateBg(dt, scrollK);
    var now = SW.now() / 1000;
    var i, m, fx;

    /* --- 플레이어 --- */
    if (g.player) {
      fx = g.pDyn;
      if (active && G.player) {
        var p = G.player;
        g.player.visible = true;
        g.player.scale.setScalar(1);
        g.player.position.set(p.x, p.y, 0);
        /* 실시간 롤(뱅킹): 기울기 + 살짝 요잉/피칭 */
        g.player.rotation.z = -p.bank;
        g.player.rotation.y = -p.bank * 0.55;
        g.player.rotation.x = 0.05 * (p.thrust || 0);
        if (p.inv > 0 && !p.ultOn && !(p.guardT > 0) && Math.floor(now * 18) % 2 === 0) g.player.visible = false;
        animFlames(fx, dt, now, 0.62 + 0.46 * (p.thrust || 0), 0);
        animRotors(fx, dt, 0.8 + 0.5 * (p.thrust || 0));
        animRings(fx, dt, p.ultOn ? 2.6 : 1);
        animCores(fx, now, 1);
        if (fx && fx.flash) for (i = 0; i < fx.flash.length; i++) fx.flash[i].visible = (p.hitFx > 0) || (p.inv > 1.9);
      } else {
        /* 타이틀 아트랙트 비행 */
        var a = g.attractT += dt;
        g.player.visible = true;
        g.player.scale.setScalar(1.5);
        g.player.position.set(Math.sin(a * 0.55) * Math.min(10, SW.view.halfW * 0.42), 22 + Math.sin(a * 0.8) * 2.0, 0);
        g.player.rotation.z = Math.cos(a * 0.55) * 0.32;
        g.player.rotation.y = Math.cos(a * 0.55) * 0.28;
        g.player.rotation.x = 0;
        animFlames(fx, dt, now, 0.86, 1);
        animRotors(fx, dt, 1);
        animRings(fx, dt, 1);
        animCores(fx, now, 1);
        if (fx && fx.flash) for (i = 0; i < fx.flash.length; i++) fx.flash[i].visible = false;
      }
    }
    if (g.shieldMesh) {
      var showSh = !!(G && G.player && G.player.shield > 0 && active);
      g.shieldMesh.visible = showSh;
      g.shieldRing.visible = showSh;
      if (showSh) {
        g.shieldMesh.position.set(G.player.x, G.player.y, 0);
        g.shieldRing.position.set(G.player.x, G.player.y, 0);
        g.shieldMesh.rotation.y += dt * 0.8; g.shieldMesh.rotation.x += dt * 0.4;
        g.shieldRing.rotation.z += dt * 1.6;
        var sc = 1 + Math.sin(now * 5) * 0.03;
        g.shieldRing.scale.setScalar(sc);
      }
    }

    /* --- 윙맨 --- */
    var wings = (G && G.wings) ? G.wings : [];
    g.ensureWings(Math.max(2, wings.length), G ? G.ship : null);
    for (i = 0; i < g.wingMeshes.length; i++) {
      var wm = g.wingMeshes[i];
      if (i < wings.length && active) {
        wm.visible = true; wm.position.set(wings[i].x, wings[i].y, 0.1); wm.rotation.z = -wings[i].bank;
        wm.rotation.y = -wings[i].bank * 0.5;
        animFlames(g.wingFx[i], dt, now, 0.9, i);
        animRotors(g.wingFx[i], dt, 1);
      } else wm.visible = false;
    }

    /* --- 지원 드론 편대 (지원 필살기) --- */
    var drs = (G && G.drones) ? G.drones : [];
    if (drs.length) {
      g.ensureDrones(drs.length, G.shipId || (G.ship && G.ship.id) || 'arc');
      for (i = 0; i < g.droneMeshes.length; i++) {
        var dmh = g.droneMeshes[i];
        if (i < drs.length && active) {
          dmh.visible = true;
          dmh.position.set(drs[i].x, drs[i].y, 0.12);
          dmh.rotation.z = -(drs[i].bank || 0);
          dmh.rotation.y = -(drs[i].bank || 0) * 0.5;
          animFlames(g.droneFx[i], dt, now, 0.95, i + 3);
          animRotors(g.droneFx[i], dt, 1.5);
          animRings(g.droneFx[i], dt, 1.5);
        } else dmh.visible = false;
      }
    } else if (g.droneMeshes.length) {
      for (i = 0; i < g.droneMeshes.length; i++) g.droneMeshes[i].visible = false;
    }

    /* --- 적 --- */
    var en = (G && G.enemies) ? G.enemies : [];
    for (i = 0; i < en.length; i++) {
      var e = en[i], h = e._h;
      if (!h) continue;
      h.position.set(e.x, e.y, 0);
      var s = 1 + Math.max(0, e.hitT) * 2.4;
      h.scale.setScalar(s);
      var bank = SW.clamp((e.x - (e.px != null ? e.px : e.x)) * 0.55, -0.55, 0.55);
      if (e.def.shape === 'ring' || e.def.shape === 'orb') { h.rotation.z += dt * (e.def.shape === 'orb' ? -1.4 : 1.9); }
      else if (e.def.shape === 'obelisk') { h.rotation.y += dt * 0.9; h.rotation.z = bank * 0.5; }
      else { h.rotation.z = bank; h.rotation.y = -bank * 0.4; }
      fx = e._fx;
      if (fx) {
        animRotors(fx, dt, 1);
        animRings(fx, dt, 1);
        animFlames(fx, dt, now, 0.9, i);
        for (var z = 0; z < fx.flash.length; z++) fx.flash[z].visible = (e.hitT > 0);
      }
      e.px = e.x;
    }
    /* --- 보스 --- */
    if (g.bossH && (!G || !G.boss || G.boss.gone)) g.bossH.visible = false;
    if (g.bossH && G && G.boss && !G.boss.gone) {
      var b = G.boss;
      g.bossH.visible = true;
      g.bossH.position.set(b.x, b.y, 0);
      var bs = 1 + Math.max(0, b.hitT) * 1.1;
      g.bossH.scale.setScalar(bs * (g.bossH.userData.bossScale || 1));
      var enr = b.enraged ? 2.0 : 1;
      var bfx = g.bossDyn;
      if (bfx) {
        animRings(bfx, dt, enr);
        animRotors(bfx, dt, enr);
        animFlames(bfx, dt, now, (b.enraged ? 1.15 : 0.92) + Math.max(0, b.hitT) * 0.4, 3);
        animCores(bfx, now, enr * (b.dead ? 0.3 : 1));
        animWings(bfx, now, enr);
        animSwivels(bfx, dt, now, b, enr);
        for (var bz = 0; bz < bfx.flash.length; bz++) bfx.flash[bz].visible = (b.hitT > 0);
      }
      /* [v0.8.0] 기체별 비행 롤(뱅킹) · 모션별 피치 — 좌우 이동 방향으로 기울고, hover 는 미세 부유 */
      var bPrevX = g.bossH.userData.px;
      var bDx = (bPrevX == null) ? 0 : (b.x - bPrevX);
      g.bossH.userData.px = b.x;
      var bBank = g.bossH.userData.bank || 0;
      bBank += (SW.clamp(-bDx * 1.7, -0.3, 0.3) - bBank) * Math.min(1, dt * 8);
      g.bossH.userData.bank = bBank;
      if (b.dead) { g.bossH.rotation.z = Math.sin(now * 24) * 0.05; g.bossH.rotation.y = 0; g.bossH.rotation.x = 0; g.bossH.position.y = b.y + Math.sin(now * 9) * 0.4; }
      else {
        var bMot = (b.def && b.def.motion) || 'weave';
        var bTilt = bMot === 'hover' ? Math.sin(now * 1.5) * 0.035
          : (bMot === 'lunge' ? -0.07 * Math.max(0, Math.sin(b.t * 0.42)) : Math.sin(now * 1.1) * 0.015);
        g.bossH.rotation.z = bBank + Math.sin(now * 0.9) * 0.02;
        g.bossH.rotation.y = bBank * 0.55;
        g.bossH.rotation.x = bTilt;
      }
    }

    /* --- 3D 필살기 연출(fxPlay) 갱신 --- */
    fxUpdate(dt, now);

    /* --- 카메라 셰이크 --- */
    var shk = (G && G.shake) ? G.shake : 0;
    var trm = (G && G.tremor) ? G.tremor : null;
    var trk = (trm && trm.t > 0) ? Math.max(0, trm.t / trm.dur) : 0;
    if (shk > 0.02) {
      g.camera.position.x = Math.sin(SW.now() * 0.09) * shk * 0.32;
      g.camera.position.y = Math.cos(SW.now() * 0.11) * shk * 0.32;
    } else if (trk > 0) {
      /* 미세 진동 — 화면 px 진폭(v0.5.2 1.2~2.1px)을 월드 단위로 환산해 카메라를 아주 살짝 떤다 */
      var wpp = (2 * g.camDist * Math.tan((g.fov * SW.DEG) / 2)) / Math.max(1, SW.view.h || 800);
      var tms = SW.now();
      g.camera.position.x = Math.sin(tms * 0.12) * trm.amp * trk * wpp;
      g.camera.position.y = Math.cos(tms * 0.14) * trm.amp * trk * wpp;
    } else { g.camera.position.x = 0; g.camera.position.y = 0; }
    /* --- 초레어 시네마틱 카메라: 줌인 + 3D 틸트(롤) + FOV 펀치 --- */
    if (g.cineCam) {
      g.camPunch = null;   /* 초레어 시네마틱 카메라가 우선 — 펀치가 남아 fov/줌 복귀를 방해하지 않게 */
      var cc = g.cineCam;
      cc.t += dt;
      var ck = Math.min(1, cc.t / cc.dur);
      if (ck >= 1) {
        g.cineCam = null;
        g.camera.fov = g.fov; g.camera.updateProjectionMatrix();
        g.camera.position.set(0, 0, g.camDist);
        g.camera.rotation.set(0, 0, 0);
      } else {
        var env = Math.sin(ck * Math.PI);
        var cst = cc.style || 1;
        var dir = (cst % 2) ? 1 : -1;
        g.camera.position.z = g.camDist * (1 - (0.15 + 0.04 * cst) * env);
        g.camera.position.x += Math.sin(cc.t * 5.2) * 1.8 * env;
        g.camera.position.y += (G && G.player ? G.player.y * 0.16 : 0) * env;
        g.camera.fov = g.fov - (4 + cst) * env;
        g.camera.updateProjectionMatrix();
        g.camera.lookAt(0, 0, 0);
        g.camera.rotation.z += dir * (0.09 + 0.02 * cst) * env;      /* 3D 틸트 */
      }
    } else {
      /* [v0.7.0 Phase 2] 카메라 임팩트 펀치 — 큰 격파·보스·피격 순간 짧게 당겼다 복귀 */
      var pz = g.camDist, pfov = g.fov;
      if (g.camPunch) {
        var cp = g.camPunch; cp.t += dt;
        var cpk = cp.t / cp.dur;
        if (cpk >= 1) { g.camPunch = null; }
        else {
          var penv = Math.sin(cpk * Math.PI); penv *= penv;
          pz = g.camDist - Math.min(4.5, cp.amp * 2.4) * penv;
          pfov = g.fov - Math.min(3.4, cp.amp * 1.5) * penv;
        }
      }
      if (pz !== g.camDist || pfov !== g.fov || g.camera.position.z !== g.camDist || g.camera.fov !== pfov) {
        g.camera.position.z = pz;
        g.camera.rotation.z = 0;
        g.camera.fov = pfov; g.camera.updateProjectionMatrix();
      }
    }

    try { g.renderer.render(g.scene, g.camera); } catch (e3) { }
  };

  /* ============================================================
   *  필살기 3D 연출 (fxPlay) — 원·빔·돔·섬광·번개
   *   game.js → SW.g3.fxPlay(kind, {x,y,r0,r1,r,dur,w,len,color,follow,x1,y1,x2,y2})
   *   kind: 'ring' | 'beam' | 'dome' | 'flash' | 'bolt'
   * ============================================================ */
  function fxMat(color, op) {
    return new T.MeshBasicMaterial({
      color: color, transparent: true, opacity: op, blending: T.AdditiveBlending,
      depthWrite: false, side: T.DoubleSide, toneMapped: false, fog: false
    });
  }
  g.fxClear = function () {
    if (!g.fxRoot) { g.fxList.length = 0; return; }
    for (var i = 0; i < g.fxList.length; i++) {
      var f = g.fxList[i];
      if (f.obj.parent) f.obj.parent.remove(f.obj);
      if (f.obj.geometry) f.obj.geometry.dispose();
      if (f.obj.material) f.obj.material.dispose();
    }
    g.fxList.length = 0;
  };
  g.fxPlay = function (kind, o) {
    if (g.mode !== '3d' || !g.fxRoot || !T) return null;
    o = o || {};
    var color = o.color != null ? o.color : 0xffd166;
    var dur = o.dur || 0.6;
    if (g.fxList.length > 40) { /* 폭주 방지 */ var old = g.fxList.shift(); if (old.obj.parent) old.obj.parent.remove(old.obj); if (old.obj.geometry) old.obj.geometry.dispose(); if (old.obj.material) old.obj.material.dispose(); }
    var m, u = { k: kind };
    if (kind === 'ring') {
      u.r0 = o.r0 != null ? o.r0 : 2; u.r1 = o.r1 != null ? o.r1 : 20;
      m = new T.Mesh(new T.RingGeometry(0.8, 1.0, 48), fxMat(color, 0.9));
      m.position.set(o.x || 0, o.y || 0, 1.2);
      m.scale.setScalar(u.r0);
    } else if (kind === 'beam') {
      u.w = o.w || 2.4;
      m = new T.Mesh(new T.CylinderGeometry(1, 1, 1, 14, 1, true), fxMat(color, 0.7));
      var len = o.len || 110;
      m.scale.set(u.w, len, u.w * 0.4);
      m.position.set(o.x || 0, (o.y || 0) + len / 2, 1.0);
    } else if (kind === 'dome') {
      u.r = o.r || 6; u.follow = !!o.follow;
      m = new T.Mesh(new T.SphereGeometry(1, 18, 12), fxMat(color, 0.26));
      m.scale.setScalar(u.r);
      m.position.set(o.x || 0, o.y || 0, 0.6);
    } else if (kind === 'bolt') {
      var dx = (o.x2 || 0) - (o.x1 || 0), dy = (o.y2 || 0) - (o.y1 || 0);
      var L = Math.sqrt(dx * dx + dy * dy) || 1;
      u.w = o.w || 0.5;
      m = new T.Mesh(new T.CylinderGeometry(1, 1, 1, 6, 1, true), fxMat(color, 0.85));
      m.scale.set(u.w, L, u.w);
      m.position.set((o.x1 || 0) + dx / 2, (o.y1 || 0) + dy / 2, 1.1);
      m.rotation.z = -Math.atan2(dx, dy);
    } else { /* flash */
      u.r = o.r || 2;
      m = new T.Mesh(new T.SphereGeometry(1, 12, 8), fxMat(color, 0.8));
      m.scale.setScalar(u.r);
      m.position.set(o.x || 0, o.y || 0, 0.9);
    }
    m.userData.fx = u;
    g.fxRoot.add(m);
    g.fxList.push({ obj: m, kind: kind, t: 0, dur: dur, o: o, u: u });
    g.fxStats.count++;
    g.fxStats.kinds[kind] = (g.fxStats.kinds[kind] || 0) + 1;
    return m;
  };
  function fxUpdate(dt, now) {
    for (var i = g.fxList.length - 1; i >= 0; i--) {
      var f = g.fxList[i];
      f.t += dt;
      var k = Math.min(1, f.t / f.dur), obj = f.obj, u = f.u;
      if (f.kind === 'ring') {
        var r = u.r0 + (u.r1 - u.r0) * SW.easeOut(k);
        obj.scale.setScalar(r);
        obj.material.opacity = 0.9 * (1 - k * k);
      } else if (f.kind === 'beam') {
        var pulse = 1 + 0.14 * Math.sin(now * 46);
        obj.scale.x = u.w * pulse; obj.scale.z = u.w * 0.4 * pulse;
        obj.material.opacity = 0.7 * (k < 0.15 ? k / 0.15 : (1 - (k - 0.15) / 0.85));
      } else if (f.kind === 'dome') {
        if (u.follow && SW.game && SW.game.G && SW.game.G.player) obj.position.set(SW.game.G.player.x, SW.game.G.player.y, 0.6);
        obj.scale.setScalar(u.r * (1 + 0.04 * Math.sin(now * 7)));
        obj.material.opacity = 0.26 * (k < 0.08 ? k / 0.08 : (k > 0.85 ? (1 - k) / 0.15 : 1));
      } else if (f.kind === 'bolt') {
        obj.material.opacity = 0.85 * (1 - k);
      } else {
        obj.scale.setScalar(u.r * (1 + 0.7 * k));
        obj.material.opacity = 0.8 * (1 - k);
      }
      if (f.t >= f.dur) {
        if (obj.parent) obj.parent.remove(obj);
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) obj.material.dispose();
        g.fxList.splice(i, 1);
      }
    }
  }
  g.debugFx = function () {
    return { count: g.fxStats.count, active: g.fxList.length, kinds: (function () { var o = {}; for (var k in g.fxStats.kinds) o[k] = g.fxStats.kinds[k]; return o; })() };
  };

  /* 초레어 시네마틱 카메라 — game.js triggerCinematic → startCineCam(dur, style) */
  g.startCineCam = function (dur, style) {
    g.camPunch = null;
    g.cineCam = { t: 0, dur: Math.max(0.6, dur || 2.4), style: style || 1 };
    return true;
  };
  g.debugCam = function () {
    return g.cineCam ? { active: true, t: +g.cineCam.t.toFixed(2), dur: g.cineCam.dur, z: +g.camera.position.z.toFixed(1), roll: +g.camera.rotation.z.toFixed(3), fov: +g.camera.fov.toFixed(1) }
      : { active: false, z: +g.camera.position.z.toFixed(1), roll: 0, fov: +g.camera.fov.toFixed(1) };
  };

  /* 테스트/폴백용: 강제로 WebGL 컨텍스트를 잃게 한다 */
  g.loseContext = function () {
    if (!g.renderer) return false;
    try {
      var ext = g.renderer.getContext().getExtension('WEBGL_lose_context');
      if (ext) { g._lce = ext; ext.loseContext(); return true; }
      g.renderer.forceContextLoss();
      return true;
    } catch (e) { return false; }
  };
  /* QA · 복구: 손실 전에 잡아 둔 WEBGL_lose_context 로 컨텍스트 복구 이벤트를 유발한다([Phase B-1 · G-04] 정책상 restore=false → 2D 폴백 유지 확인용) */
  g.restoreContext = function () {
    try {
      var ext = g._lce;
      if (!ext && g.renderer) { try { ext = g.renderer.getContext().getExtension('WEBGL_lose_context'); } catch (e0) { } }
      if (!ext) return false;
      g._lce = ext; ext.restoreContext(); return true;
    } catch (e) { return false; }
  };

  g.stats = function () {
    var info = g.renderer && g.renderer.info;
    var mini = null;
    try { mini = window.Mini3D ? window.Mini3D.getMetrics() : null; } catch (eM) { }
    return {
      mode: g.mode, ok: g.ok, lost: g.lost, theme: g.themeIdx,
      quality: g.quality, qualityMode: g.qualityMode, qualityEff: g.qualityEff, particleCap: g.particleCap, cloudLimit: g.cloudLimit,
      punch: g.punchCount || 0, punchActive: !!g.camPunch, fallbackReason: g.fallbackReason || '', disposeCount: g.disposeCount || 0,
      mini3d: mini,
      calls: info ? info.render.calls : 0, tris: info ? info.render.triangles : 0,
      geos: info && info.memory ? info.memory.geometries : 0, tex: info && info.memory ? info.memory.textures : 0,
      err: g.err
    };
  };

  /* QA · 디버그: 모델 디테일 통계 */
  g.debugModel = function () {
    var out = { player: countMeshes(g.player), boss: countMeshes(g.bossH), enemyTpl: {}, pDyn: null, bossDyn: null, env: !!g.envTex,
      drones: g.droneMeshes.length, droneStyle: g.droneStyle, droneMeshes: countMeshes(g.droneMeshes[0] || null) };
    for (var k in g.enemyTpl) out.enemyTpl[k] = countMeshes(g.enemyTpl[k]);
    if (g.pDyn) out.pDyn = { rotors: g.pDyn.rotors.length, rings: g.pDyn.rings.length, flames: g.pDyn.flames.length, flash: g.pDyn.flash.length };
    if (g.bossDyn) out.bossDyn = { rotors: g.bossDyn.rotors.length, rings: g.bossDyn.rings.length, flames: g.bossDyn.flames.length, cores: g.bossDyn.cores.length, flash: g.bossDyn.flash.length, wings: (g.bossDyn.wings || []).length, swivels: (g.bossDyn.swivels || []).length };
    out.bossKey = g.bossKey || null;
    if (g.bossH) {
      try {
        var bb = new T.Box3().setFromObject(g.bossH);
        out.bossBox = { w: +(bb.max.x - bb.min.x).toFixed(1), h: +(bb.max.y - bb.min.y).toFixed(1) };
      } catch (eB) { }
    }
    return out;
  };
})();
