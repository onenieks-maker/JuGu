/*! ══════════════════════════════════════════════════════════════════════════
   JuGu Drivers v1.0 — 오리지널 5인 레이싱 크루 (2027-01-01)
   ──────────────────────────────────────────────────────────────────────────
   · 레퍼런스 컨셉(보라 단발·블랙/틸 후드·네이비 포니테일 제복·금발 근육질·고글 메카닉)을
     오리지널 캐릭터로 재해석 — 외부 IP 명칭/로고 없음.
   · 포트레이트: assets/drivers/<id>.webp (로컬 에셋, 외부 CDN 없음)
   · build3D(THREE, id): 개러지 쇼룸에 서는 3D 드라이버 피규어(절차적, 약 1.7m)
   ══════════════════════════════════════════════════════════════════════════ */
(function (root) {
  'use strict';
  if (root.JGRDrivers && root.JGRDrivers.__jgr) return;

  var DEFS = [
    {
      id: 'luna', name: '루나', role: '스트리트 튜너', tag: '밸런스', height: 1.70, pose: 'hip',
      pal: { skin: 0xf6cfb2, hair: 0xb7a4ee, hairHi: 0xd9ccff, jacket: 0xbcc0da, jacket2: 0x8f93b2, inner: 0x17181f, pants: 0x555a6b, pants2: 0x3c4050, shoe: 0xe3e5ef, sole: 0x7c6cf0, accent: 0x8f7cff, dark: 0x20222c, metal: 0xb9bfcc, gold: 0xe8c35a, white: 0xf4f5fa, eye: 0x4a3a7a },
      hair: 'bob', cap: 'visor', extras: ['crop', 'harness', 'pockets', 'choker']
    },
    {
      id: 'kairo', name: '카이로', role: '팀 후드 레이서', tag: '스퍼트', height: 1.79, pose: 'pocket',
      pal: { skin: 0xecc3a4, hair: 0x20242e, hairHi: 0x39425a, jacket: 0x1a1d25, jacket2: 0x2c313d, inner: 0x2fb7c9, pants: 0x1f232c, pants2: 0x2b303b, shoe: 0x15171c, sole: 0xe7e9ee, accent: 0x35c9dd, dark: 0x12141a, metal: 0xc8ccd6, gold: 0x8fd8e6, white: 0xf1f3f8, eye: 0x27344d },
      hair: 'spiky', cap: null, extras: ['hood', 'zip', 'pockets']
    },
    {
      id: 'rei', name: '레이', role: '제복 레이서', tag: '테크', height: 1.69, pose: 'down',
      pal: { skin: 0xf7d6bd, hair: 0x1b2030, hairHi: 0x34406a, jacket: 0x232a44, jacket2: 0x171c30, inner: 0x0f1220, pants: 0x14161f, pants2: 0x1e2230, shoe: 0x101219, sole: 0x2a2e3c, accent: 0xd8b25a, dark: 0x12141c, metal: 0xd9dde8, gold: 0xe0b95e, white: 0xf2f3f7, eye: 0x39466f },
      hair: 'ponytail', cap: null, extras: ['uniform', 'skirt', 'tights', 'boots', 'goldtrim']
    },
    {
      id: 'bruno', name: '볼트', role: '파워 트레이너', tag: '파워', height: 1.90, pose: 'down',
      pal: { skin: 0xefc39f, hair: 0xe4cf87, hairHi: 0xf6e7ab, jacket: 0x24262d, jacket2: 0x33363f, inner: 0x1b1d24, pants: 0x2d3039, pants2: 0x3a3e49, shoe: 0x1a1c21, sole: 0x454a55, accent: 0x35c9dd, dark: 0x15171c, metal: 0xc4c9d3, gold: 0xd7b45e, white: 0xf2f3f6, eye: 0x4a3f2c },
      hair: 'buzz', cap: null, extras: ['muscle', 'harness', 'kneepads', 'gloves']
    },
    {
      id: 'mika', name: '미카', role: '치프 메카닉', tag: '서포트', height: 1.62, pose: 'hip',
      pal: { skin: 0xf8d2b6, hair: 0xc45a2e, hairHi: 0xe57a45, jacket: 0x4d564f, jacket2: 0x6a736c, inner: 0x1b1d21, pants: 0x262a31, pants2: 0x3d342c, shoe: 0x2a2c31, sole: 0x8a6a44, accent: 0xe07a34, dark: 0x1a1c21, metal: 0xb9bec7, gold: 0xe0a23e, white: 0xf1f2f5, eye: 0x5a3320 },
      hair: 'bob', cap: 'goggles', extras: ['bomber', 'shorts', 'kneepad1', 'boots', 'beltpouch']
    }
  ];

  function get(id) {
    for (var i = 0; i < DEFS.length; i++) if (DEFS[i].id === id) return DEFS[i];
    return DEFS[0];
  }

  /* ── 3D 피규어 빌더 ─────────────────────────────────────────────────── */
  function build3D(THREE, id, opts) {
    opts = opts || {};
    var d = get(id), P = d.pal, ex = {};
    (d.extras || []).forEach(function (k) { ex[k] = true; });

    var mats = {};
    function M(key, hex, kind) {
      if (mats[key]) return mats[key];
      var m;
      if (kind === 'metal') m = new THREE.MeshStandardMaterial({ color: hex, metalness: 0.85, roughness: 0.3, envMapIntensity: 1.1 });
      else if (kind === 'gold') m = new THREE.MeshStandardMaterial({ color: hex, metalness: 0.8, roughness: 0.32, envMapIntensity: 1.1, emissive: 0x2a1d04, emissiveIntensity: 0.25 });
      else if (kind === 'skin') m = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.72, metalness: 0.0, envMapIntensity: 0.55 });
      else if (kind === 'hair') m = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.52, metalness: 0.05, envMapIntensity: 0.7 });
      else if (kind === 'lens') m = new THREE.MeshPhysicalMaterial({ color: hex, metalness: 0.6, roughness: 0.08, clearcoat: 1.0, clearcoatRoughness: 0.05, envMapIntensity: 1.3 });
      else if (kind === 'rubber') m = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.9, metalness: 0.0, envMapIntensity: 0.4 });
      else m = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.68, metalness: 0.04, envMapIntensity: 0.55 });
      m.name = 'drv-' + key;
      m.userData.__jgrhSkip = true;
      mats[key] = m; return m;
    }
    var mSkin = M('skin', P.skin, 'skin'), mHair = M('hair', P.hair, 'hair'), mHairHi = M('hairHi', P.hairHi, 'hair');
    var mJacket = M('jacket', P.jacket), mJacket2 = M('jacket2', P.jacket2), mInner = M('inner', P.inner);
    var mPants = M('pants', P.pants), mPants2 = M('pants2', P.pants2), mShoe = M('shoe', P.shoe), mSole = M('sole', P.sole);
    var mAccent = M('accent', P.accent), mDark = M('dark', P.dark), mMetal = M('metal', P.metal, 'metal');
    var mGold = M('gold', P.gold, 'gold'), mWhite = M('white', P.white), mEye = M('eye', P.eye, 'lens');
    var mRubber = M('rubber', 0x15171b, 'rubber'), mGoggle = M('goggle', 0xe07a34, 'gold'), mLens = M('lens', 0x2a3a48, 'lens');

    var group = new THREE.Group(); group.name = 'driver-' + d.id;
    var geos = [];
    function add(geo, mat, x, y, z, rx, ry, rz, parent) {
      geos.push(geo);
      var m = new THREE.Mesh(geo, mat);
      m.position.set(x || 0, y || 0, z || 0);
      if (rx) m.rotation.x = rx; if (ry) m.rotation.y = ry; if (rz) m.rotation.z = rz;
      m.castShadow = true; m.receiveShadow = false;
      (parent || group).add(m); return m;
    }
    function sph(r, ws, hs) { return new THREE.SphereGeometry(r, ws || 14, hs || 10); }
    function cyl(rt, rb, h, seg) { return new THREE.CylinderGeometry(rt, rb, h, seg || 12, 1); }
    function bx(w, h, dp) { return new THREE.BoxGeometry(w, h, dp); }
    function cn(r, h, seg) { return new THREE.ConeGeometry(r, h, seg || 8); }

    var build = ex.muscle ? 1.14 : (d.id === 'rei' || d.id === 'luna' || d.id === 'mika' ? 0.94 : 1.0);

    /* ── 다리 & 신발 ── */
    for (var s = -1; s <= 1; s += 2) {
      var lx = s * 0.105 * (ex.muscle ? 1.08 : 1);
      var bareLeg = ex.shorts || ex.tights;
      var legMat = ex.tights ? mPants : (ex.shorts ? mSkin : (s > 0 && ex.kneepad1 ? mShoe : mPants));
      if (ex.boots || ex.muscle) {
        /* 부츠/전투화: 발목 위까지 */
        add(cyl(0.070, 0.060, 0.34, 12), ex.muscle ? mShoe : mDark, lx, 0.27, 0, 0, 0, 0);
        add(cyl(0.078, 0.072, 0.20, 12), ex.muscle ? mPants : mDark, lx, 0.48, 0, 0, 0, 0);
      }
      if (ex.shorts) {
        /* 미카: 허벅지 노출 + 니패드 + 롱부츠 */
        add(cyl(0.084, 0.066, 0.34, 12), mSkin, lx, 0.62, 0, 0, 0, 0);
        add(cyl(0.076, 0.062, 0.34, 12), mShoe, lx, 0.30, 0, 0, 0, 0);
        add(bx(0.135, 0.10, 0.05), mShoe, lx, 0.46, 0.075, 0.1, 0, 0);
        add(sph(0.078, 10, 8), mMetal, s > 0 ? lx : -lx, 0.545, 0.045, 0, 0, 0).scale.set(1, 1.1, 0.8);
      } else if (ex.skirt) {
        add(cyl(0.082, 0.056, 0.76, 12), mPants, lx, 0.50, 0, 0, 0, 0);   /* 타이즈 */
      } else if (ex.muscle) {
        add(cyl(0.10, 0.076, 0.30, 12), mPants, lx, 0.78, 0, 0, 0, 0);
        add(sph(0.085, 10, 8), mPants2, lx, 0.585, 0.04, 0, 0, 0).scale.set(1.0, 1.15, 0.85);
      } else {
        add(cyl(0.086, 0.062, 0.78, 12), mPants, lx, 0.49, 0, 0, 0, 0);
      }
      /* 신발 */
      add(bx(0.14, 0.095, 0.30), mShoe, lx, 0.052, 0.035, 0, 0, 0);
      add(sph(0.076, 10, 8), mShoe, lx, 0.06, 0.17, 0, 0, 0).scale.set(1.0, 0.72, 1.0);
      add(bx(0.148, 0.028, 0.315), mSole, lx, 0.014, 0.035, 0, 0, 0);
      if (ex.pockets && !ex.muscle) add(bx(0.10, 0.12, 0.05), mPants2, lx + s * 0.055, 0.56, 0.03, 0, 0, 0);
    }

    /* ── 힙 · 벨트 ── */
    var hipW = ex.muscle ? 0.96 : 0.88;
    if (!ex.skirt && !ex.shorts) {
      /* 골반-허벅지 연결부(팬츠) */
      add(cyl(0.166 * (ex.muscle ? 1.1 : 1), 0.184 * (ex.muscle ? 1.1 : 1), 0.16, 14), mPants, 0, 0.855, 0, 0, 0, 0).scale.set(1.02, 1, 0.72);
    }
    add(sph(0.195, 14, 10), ex.shorts ? mPants : mPants, 0, 0.92, 0, 0, 0, 0).scale.set(hipW, 0.72, 0.72);
    if (ex.skirt) {
      /* 제복 스커트 */
      add(cyl(0.175, 0.30, 0.34, 16), mJacket, 0, 0.81, 0, 0, 0, 0).scale.set(1.06, 1, 0.72);
      add(cyl(0.178, 0.305, 0.03, 16), mAccent, 0, 0.645, 0, 0, 0, 0).scale.set(1.06, 1, 0.72);
    }
    if (ex.shorts) {
      add(cyl(0.185, 0.195, 0.19, 14), mPants, 0, 0.86, 0, 0, 0, 0).scale.set(1.0, 1, 0.72);
    }
    var beltMat = d.id === 'rei' ? mWhite : mDark;
    add(cyl(0.172 * (ex.muscle ? 1.08 : 1), 0.172 * (ex.muscle ? 1.08 : 1), 0.055, 16), beltMat, 0, 1.0, 0, 0, 0, 0).scale.set(1.02, 1, 0.74);
    add(bx(0.085, 0.06, 0.035), mMetal, 0, 1.0, 0.135, 0, 0, 0);
    if (ex.beltpouch) {
      add(bx(0.11, 0.13, 0.07), mPants2, 0.19, 0.93, 0.03, 0, 0, 0.1);
      add(bx(0.08, 0.09, 0.06), mPants2, -0.19, 0.94, 0.0, 0, 0, -0.1);
    }

    /* ── 몸통(라테) ── */
    function lathe(profile, mat, y0, sx, sz) {
      var pts = [];
      for (var i = 0; i < profile.length; i++) pts.push(new THREE.Vector2(profile[i][0], profile[i][1]));
      var g = new THREE.LatheGeometry(pts, 16);
      var m = add(g, mat, 0, y0 || 0, 0, 0, 0, 0);
      m.scale.set(sx || 1.16, 1, sz || 0.74);
      return m;
    }
    var torsoProf = ex.muscle
      ? [[0.155, 0.0], [0.185, 0.12], [0.235, 0.28], [0.255, 0.40], [0.20, 0.48], [0.085, 0.53]]
      : [[0.145, 0.0], [0.165, 0.12], [0.195, 0.28], [0.19, 0.40], [0.15, 0.47], [0.075, 0.52]];
    if (ex.crop) {
      /* 루나: 크롭 재킷 + 복근 노출 */
      lathe([[0.140, 0.0], [0.155, 0.10], [0.160, 0.17]], mSkin, 0.99, 1.12, 0.72);
      lathe([[0.176, 0.0], [0.195, 0.14], [0.19, 0.26], [0.15, 0.33], [0.075, 0.385]], mJacket, 1.155, 1.2, 0.76);
      /* 크롭탑 */
      add(bx(0.20, 0.14, 0.05), mInner, 0, 1.30, 0.128, -0.04, 0, 0);
    } else if (ex.bomber) {
      lathe(torsoProf, mTeeOr(), 0.99, 1.16, 0.76);
      lathe([[0.178, 0.0], [0.205, 0.15], [0.205, 0.28], [0.17, 0.36], [0.08, 0.42]], ex.muscle ? mJacket : mJacket, 1.10, 1.24, 0.82);
    } else {
      lathe(torsoProf, ex.muscle ? mInner : (ex.uniform ? mJacket : mJacket), 0.99, 1.16, 0.74);
    }
    function mTeeOr() { return mInner; }
    if (ex.muscle) {
      /* 탱크톱 위 하네스 */
      for (var h = -1; h <= 1; h += 2) {
        add(bx(0.055, 0.44, 0.035), mPants2, h * 0.10, 1.30, 0.165, 0.05, 0, h * 0.14);
        add(bx(0.055, 0.40, 0.035), mPants2, h * 0.10, 1.30, -0.16, -0.05, 0, h * 0.14);
        add(bx(0.060, 0.075, 0.04), mMetal, h * 0.085, 1.25, 0.19, 0, 0, 0);
      }
      add(bx(0.25, 0.06, 0.035), mPants2, 0, 1.20, 0.175, 0, 0, 0);
    }
    if (ex.uniform) {
      /* 제복 금장 + 넥타이/흰 셔츠 */
      add(bx(0.075, 0.24, 0.03), mWhite, 0, 1.34, 0.16, -0.02, 0, 0);
      add(bx(0.028, 0.28, 0.025), mDark, 0, 1.32, 0.172, -0.02, 0, 0);
      for (var gb = -1; gb <= 1; gb += 2) {
        add(bx(0.09, 0.022, 0.03), mGold, gb * 0.075, 1.465, 0.155, 0.25, 0, gb * 0.35);
        add(bx(0.032, 0.30, 0.03), mGold, gb * 0.185, 1.28, 0.135, -0.02, gb * 0.25, 0);
        add(bx(0.085, 0.035, 0.03), mGold, gb * 0.245, 1.165, 0.02, 0, 0, 0);
        add(bx(0.04, 0.06, 0.04), mMetal, gb * 0.07, 1.30, 0.17, 0, 0, 0);
      }
    } else if (ex.hood) {
      /* 카이로: 틸 안감 후드 + 스트링 */
      var hood = add(new THREE.TorusGeometry(0.16, 0.055, 8, 18, Math.PI * 1.15), mAccent, 0, 1.47, -0.02, Math.PI / 2 + 0.2, 0, -Math.PI * 0.075);
      hood.scale.set(1.05, 0.8, 0.75);
      add(bx(0.34, 0.11, 0.10), mJacket2, 0, 1.44, -0.13, 0.25, 0, 0);
      for (var st = -1; st <= 1; st += 2) add(bx(0.018, 0.19, 0.02), mWhite, st * 0.05, 1.32, 0.145, -0.05, 0, 0);
      add(bx(0.02, 0.36, 0.025), mAccent, 0.0, 1.27, 0.148, -0.02, 0, 0);
    } else if (ex.crop) {
      /* 루나: 재킷 지퍼/하네스 */
      for (var hs = -1; hs <= 1; hs += 2) {
        add(bx(0.05, 0.34, 0.03), mDark, hs * 0.105, 1.33, 0.15, 0.02, 0, hs * 0.12);
        add(bx(0.06, 0.055, 0.035), mMetal, hs * 0.10, 1.28, 0.17, 0, 0, 0);
        add(bx(0.03, 0.24, 0.03), mAccent, hs * 0.205, 1.33, 0.05, 0, 0, 0);
      }
      add(bx(0.05, 0.05, 0.03), mAccent, -0.10, 1.16, 0.135, 0, 0, 0);
    } else if (ex.bomber) {
      /* 미카: 오렌지 카라 + 그래픽 티 + 지퍼 */
      add(new THREE.TorusGeometry(0.11, 0.032, 8, 16, Math.PI * 1.2), mAccent, 0, 1.475, 0.01, Math.PI / 2 + 0.15, 0, -Math.PI * 0.1);
      add(bx(0.19, 0.20, 0.025), mDark, 0, 1.33, 0.152, -0.02, 0, 0);
      add(bx(0.15, 0.035, 0.03), mPants2, 0, 1.35, 0.168, 0, 0, 0.35);
      add(bx(0.15, 0.035, 0.03), mPants2, 0, 1.30, 0.168, 0, 0, -0.35);
      add(bx(0.02, 0.36, 0.03), mAccent, 0.05, 1.28, 0.165, -0.03, 0, 0);
    }
    if (ex.choker) add(new THREE.TorusGeometry(0.062, 0.012, 6, 16), mDark, 0, 1.52, 0, Math.PI / 2, 0, 0);

    /* ── 어깨 · 팔 ── */
    var armR = ex.muscle ? 1.5 : 1.0;
    var armUpper = ex.muscle ? mSkin : (ex.uniform ? mJacket : mJacket);
    var armLower = ex.muscle ? mSkin : (ex.uniform ? mJacket : (ex.bomber ? mJacket : mJacket));
    var sleeves = !ex.muscle;
    var arms = [];
    var pose = d.pose;
    for (var a = -1; a <= 1; a += 2) {
      var shX = a * (ex.muscle ? 0.285 * build : 0.225 * build);
      var shY = 1.425;
      var shoulder = new THREE.Group(); shoulder.position.set(shX, shY, 0); group.add(shoulder);
      add(sph(0.078 * armR, 12, 8), sleeves ? mJacket : mSkin, 0, 0, 0, 0, 0, 0, shoulder);
      add(cyl(0.049 * armR, 0.044 * armR, 0.29, 10), armUpper, 0, -0.145, 0, 0, 0, 0, shoulder);
      var elbow = new THREE.Group(); elbow.position.set(0, -0.29, 0); shoulder.add(elbow);
      add(cyl(0.045 * armR, 0.038 * armR, 0.26, 10), armLower, 0, -0.13, 0, 0, 0, 0, elbow);
      /* 소매 액센트 밴드 */
      if (sleeves) add(cyl(0.046 * armR, 0.046 * armR, 0.03, 10), ex.uniform ? mGold : (ex.bomber ? mAccent : mAccent), 0, -0.225, 0, 0, 0, 0, elbow);
      /* 손(장갑) */
      var handMat = (ex.gloves || d.id === 'luna' || d.id === 'kairo' || d.id === 'rei') ? mDark : mSkin;
      add(sph(0.052, 10, 8), handMat, 0, -0.272, 0.01, 0, 0, 0, elbow).scale.set(0.88, 1.1, 0.9);
      if (ex.uniform) add(cyl(0.056, 0.056, 0.05, 10), mWhite, 0, -0.22, 0, 0, 0, 0, elbow);
      /* 포즈 */
      var uz = 0.16, fz = 0.05, ux = 0.0, fx = 0.0;
      if (pose === 'hip') { uz = 0.62; fz = -1.25; ux = 0.10; fx = 0.20; }
      else if (pose === 'pocket') { uz = 0.26; fz = -0.62; ux = 0.05; fx = -0.55; }
      else if (pose === 'down') { uz = 0.20; fz = -0.10; ux = 0.02; fx = 0.10; }
      shoulder.rotation.z = a * uz; shoulder.rotation.x = ux;
      elbow.rotation.z = a * fz; elbow.rotation.x = fx;
      arms.push({ shoulder: shoulder, elbow: elbow });
    }

    /* ── 목 · 머리 ── */
    add(cyl(0.052, 0.060, 0.10, 12), mSkin, 0, 1.545, 0, 0, 0, 0);
    var headG = new THREE.Group(); headG.position.set(0, 1.66, 0.005); group.add(headG);
    var head = add(sph(0.148, 18, 14), mSkin, 0, 0, 0, 0, 0, 0, headG); head.scale.set(0.94, 1.05, 0.96);
    /* 귀 */
    for (var e2 = -1; e2 <= 1; e2 += 2) add(sph(0.03, 8, 6), mSkin, e2 * 0.135, -0.005, 0, 0, 0, 0, headG).scale.set(0.6, 1, 0.8);
    /* 눈·눈썹·코·입 */
    for (var ey = -1; ey <= 1; ey += 2) {
      add(sph(0.019, 10, 8), mEye, ey * 0.052, -0.004, 0.129, 0, 0, 0, headG).scale.set(0.95, 1.3, 0.35);
      add(bx(0.05, 0.010, 0.016), mHair, ey * 0.054, 0.042, 0.134, 0, 0, ey * 0.16, headG);
    }
    add(sph(0.014, 8, 6), mSkin, 0, -0.032, 0.143, 0, 0, 0, headG).scale.set(0.8, 1.0, 0.9);
    add(bx(0.032, 0.008, 0.016), M('mouth', 0xa25a52), 0, -0.082, 0.134, 0, 0, 0, headG);

    /* ── 헤어 스타일 ── */
    var hs = d.hair;
    function hairCap(r, y, z, sy, sz) {
      var h = add(sph(r || 0.161, 16, 12), mHair, 0, y == null ? 0.024 : y, z == null ? -0.026 : z, 0, 0, 0, headG);
      h.scale.set(1.03, sy || 0.99, sz || 0.97); return h;
    }
    function bang(w, h, dp, x, y, z, rz, rx, mat) {
      var b = add(bx(w, h, dp), mat || mHair, x, y, z, rx || 0.22, 0, rz || 0, headG);
      return b;
    }
    if (hs === 'bob') {
      hairCap();
      /* 옆 머리 + 뒷머리 + 앞머리 */
      for (var sd = -1; sd <= 1; sd += 2) {
        var side = add(cyl(0.055, 0.045, 0.19, 10), mHair, sd * 0.132, -0.055, -0.005, 0.05, 0, sd * 0.06, headG);
        side.scale.set(0.72, 1, 1.05);
        bang(0.115, 0.07, 0.06, sd * 0.07, 0.108, 0.114, sd * 0.30, 0.3, mHair);
        bang(0.06, 0.10, 0.05, sd * 0.125, 0.045, 0.098, sd * 0.12, 0.25, mHairHi);
      }
      add(cyl(0.10, 0.085, 0.14, 12), mHair, 0, -0.05, -0.09, 0.1, 0, 0, headG).scale.set(1.22, 1, 0.82);
      bang(0.085, 0.115, 0.055, 0.0, 0.108, 0.126, 0.06, 0.25, mHairHi);
      if (d.id === 'mika') {
        /* 고글: 머리 위 + 렌즈 2 + 스트랩 */
        add(new THREE.TorusGeometry(0.145, 0.016, 6, 20), mDark, 0, 0.065, -0.01, Math.PI / 2 + 0.12, 0, 0, headG);
        for (var gg = -1; gg <= 1; gg += 2) {
          var gr = add(new THREE.TorusGeometry(0.043, 0.014, 8, 18), mGoggle, gg * 0.062, 0.125, 0.108, 1.28, 0, 0, headG);
          add(sph(0.038, 10, 8), mLens, gg * 0.062, 0.117, 0.112, 0, 0, 0, headG).scale.set(1, 0.8, 0.5);
        }
      }
    } else if (hs === 'spiky') {
      hairCap(0.158, 0.02, -0.025, 1.0, 0.98);
      var spikes = [[0, 0.16, 0.02, 0.14], [0.09, 0.14, 0.0, 0.12], [-0.09, 0.14, 0.0, 0.12], [0.05, 0.15, -0.08, 0.11], [-0.06, 0.14, -0.09, 0.11], [0.0, 0.12, 0.10, 0.12], [0.12, 0.093, 0.06, 0.09], [-0.12, 0.093, 0.06, 0.09]];
      for (var sp = 0; sp < spikes.length; sp++) {
        var q = spikes[sp];
        add(cn(0.048, q[3], 7), sp % 2 ? mHair : mHairHi, q[0], q[1], q[2], q[2] > 0 ? 0.5 : -0.3, 0, q[0] * 3.2, headG);
      }
      for (var bd = -1; bd <= 1; bd += 2) bang(0.10, 0.06, 0.055, bd * 0.075, 0.085, 0.108, bd * 0.32, 0.3, mHair);
    } else if (hs === 'ponytail') {
      hairCap(0.158, 0.025, -0.028, 1.0, 0.98);
      /* 포니테일: 위쪽 묶음 → 뒤로 흘러내리는 긴 꼬리 */
      add(sph(0.055, 10, 8), mHairHi, 0, 0.145, -0.105, 0, 0, 0, headG);
      add(cyl(0.062, 0.075, 0.22, 10), mHair, 0, 0.10, -0.17, -0.65, 0, 0, headG);
      add(cyl(0.050, 0.062, 0.26, 10), mHair, 0, -0.02, -0.25, -0.18, 0, 0, headG);
      add(cyl(0.032, 0.050, 0.28, 10), mHairHi, 0, -0.25, -0.275, -0.06, 0, 0, headG);
      add(cyl(0.012, 0.03, 0.18, 8), mHair, 0, -0.46, -0.285, -0.04, 0, 0, headG);
      for (var rj = -1; rj <= 1; rj += 2) {
        add(cyl(0.036, 0.030, 0.24, 8), mHair, rj * 0.13, -0.09, 0.0, 0, 0, rj * 0.04, headG).scale.set(0.7, 1, 0.95);
      }
      bang(0.13, 0.06, 0.06, 0, 0.10, 0.11, 0, 0.3, mHair);
      for (var r2 = -1; r2 <= 1; r2 += 2) bang(0.075, 0.09, 0.055, r2 * 0.085, 0.075, 0.105, r2 * 0.38, 0.3, mHair);
      /* 제복 헤어핀 */
      add(bx(0.06, 0.018, 0.02), mGold, 0.085, 0.115, 0.10, 0, 0, 0.5, headG);
    } else if (hs === 'buzz') {
      hairCap(0.154, 0.03, -0.02, 0.92, 0.94);
      var spk = [[0, 0.145, 0.03, 0.10], [0.075, 0.135, 0.02, 0.09], [-0.075, 0.135, 0.02, 0.09], [0.04, 0.14, -0.06, 0.085], [-0.05, 0.14, -0.06, 0.085], [0.0, 0.10, 0.115, 0.08]];
      for (var s2 = 0; s2 < spk.length; s2++) {
        var k2 = spk[s2];
        add(cn(0.042, k2[3], 6), s2 % 2 ? mHairHi : mHair, k2[0], k2[1], k2[2], k2[2] > 0.08 ? 0.6 : (k2[2] < 0 ? -0.4 : 0), 0, k2[0] * 3, headG);
      }
    }
    if (d.cap === 'visor') {
      /* 루나: 스포티 바이저 + 헤어밴드 */
      add(cyl(0.160, 0.160, 0.03, 18, 1, true), mDark, 0, 0.082, -0.02, 0, 0, 0, headG).scale.set(1.0, 1, 0.96);
      var visor = add(new THREE.CylinderGeometry(0.195, 0.195, 0.016, 18, 1, true, -Math.PI * 0.34, Math.PI * 0.68), mDark, 0, 0.066, 0.062, 0.34, 0, 0, headG);
      visor.scale.set(1.0, 1, 0.94);
      add(bx(0.04, 0.028, 0.03), mAccent, 0, 0.088, 0.152, 0, 0, 0, headG);
    }

    /* 전체 스케일: 설계 키 1.80 → 캐릭터 키 */
    group.scale.setScalar(d.height / 1.80);

    var baseY = 0;
    function update(t) {
      /* 미세한 아이들 모션(호흡·좌우 스웨이) */
      var br = Math.sin(t * 1.5);
      group.position.y = baseY + br * 0.006;
      headG.rotation.y = Math.sin(t * 0.45) * 0.12;
      headG.rotation.x = Math.sin(t * 0.7 + 1) * 0.025;
      for (var i = 0; i < arms.length; i++) arms[i].shoulder.rotation.x = (i === 0 ? 1 : -1) * 0 + Math.sin(t * 1.5 + i) * 0.015;
    }
    return { group: group, head: headG, geos: geos, mats: mats, update: update, baseY: baseY, def: d };
  }

  function dispose3D(THREE, built) {
    if (!built) return;
    try {
      for (var i = 0; i < built.geos.length; i++) { try { built.geos[i].dispose(); } catch (e) { } }
      for (var k in built.mats) { try { built.mats[k].dispose(); } catch (e2) { } }
    } catch (e3) { }
  }

  root.JGRDrivers = { __jgr: true, DEFS: DEFS, get: get, build3D: build3D, dispose3D: dispose3D };
})(typeof window !== 'undefined' ? window : this);
