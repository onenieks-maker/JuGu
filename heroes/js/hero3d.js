/* =====================================================================
 * HEROES: RISE OF LEGENDS — HERO 3D MODELS (Three.js PBR 관절 리그)
 * Three.js r160 로컬 번들(window.THREE) 기반.
 * 7영웅 · 일반 적 5종 · 엘리트 · 랜덤 보스 4종 · DESTROYER · 둠 봇을
 * MeshStandardMaterial(금속/거칠기/발광) + 관절 그룹 + 절차 애니메이션으로 구성.
 * WebGL/THREE 미지원 시 null 반환 → gl3d.js 기존 렌더러가 폴백.
 * ===================================================================== */
(function (global) {
  'use strict';

  const T = global.THREE;
  if (!T) { global.Hero3D = null; return; }

  /* ---------------- 지오메트리 / 머티리얼 캐시 ---------------- */
  const GEO = {};
  const MAT = {};

  function geo(name) {
    if (GEO[name]) return GEO[name];
    let g;
    switch (name) {
      case 'box': g = new T.BoxGeometry(1, 1, 1); break;
      case 'sph': g = new T.SphereGeometry(0.5, 12, 10); break;
      case 'sphHi': g = new T.SphereGeometry(0.5, 20, 14); break;
      case 'cyl': g = new T.CylinderGeometry(0.5, 0.5, 1, 12); break;
      case 'cylT': g = new T.CylinderGeometry(0.3, 0.5, 1, 12); break;
      case 'cone': g = new T.ConeGeometry(0.5, 1, 12); break;
      case 'tor': g = new T.TorusGeometry(0.5, 0.1, 8, 24); break;
      case 'torThin': g = new T.TorusGeometry(0.5, 0.035, 6, 28); break;
      case 'plane': g = new T.PlaneGeometry(1, 1); break;
      case 'circle': g = new T.CircleGeometry(0.5, 28); break;
      case 'ring': g = new T.RingGeometry(0.34, 0.5, 36); break;
      case 'ico': g = new T.IcosahedronGeometry(0.5, 1); break;
      case 'cap': g = new T.CapsuleGeometry(0.35, 0.6, 6, 12); break;
      case 'bow': g = new T.TorusGeometry(0.42, 0.028, 6, 16, Math.PI * 1.15); break;
      default: g = new T.BoxGeometry(1, 1, 1);
    }
    GEO[name] = g;
    return g;
  }

  function mat(color, opt) {
    opt = opt || {};
    const em = opt.em || null;
    const ei = opt.ei != null ? opt.ei : (em ? 1.1 : 0);
    const metal = opt.metal != null ? opt.metal : 0.45;
    const rough = opt.rough != null ? opt.rough : 0.45;
    const op = opt.op != null ? opt.op : 1;
    const side = opt.side != null ? opt.side : ((op < 1 && opt.double !== false) ? T.DoubleSide : T.FrontSide);
    const key = [color, em || '', ei, metal, rough, op, side].join('|');
    if (MAT[key]) return MAT[key];
    const m = new T.MeshStandardMaterial({
      color: new T.Color(color || '#888888'),
      metalness: metal, roughness: rough,
      emissive: new T.Color(em || '#000000'), emissiveIntensity: ei,
      transparent: op < 1, opacity: op, side: side,
      depthWrite: op >= 1
    });
    MAT[key] = m;
    return m;
  }

  function add(parent, gname, color, opt, pos, scl, rot) {
    const m = new T.Mesh(geo(gname), mat(color, opt));
    if (pos) m.position.set(pos[0], pos[1], pos[2]);
    if (scl != null) { if (typeof scl === 'number') m.scale.setScalar(scl); else m.scale.set(scl[0], scl[1], scl[2]); }
    if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
    m.castShadow = !(opt && opt.noShadow);
    m.receiveShadow = !(opt && opt.noShadow);
    parent.add(m);
    return m;
  }
  function pivot(parent, x, y, z) {
    const g = new T.Group();
    g.position.set(x || 0, y || 0, z || 0);
    parent.add(g);
    return g;
  }

  const HERO_PALETTES = {
    mymanman: { body: '#c62828', accent: '#f5b942', dark: '#5a1010', glow: '#5fe6ff', eye: '#7ff0ff', metal: 0.82, rough: 0.26, bodyMetal: 0.8, bodyRough: 0.24 },
    captain:  { body: '#1e56d6', accent: '#e53935', dark: '#0f2350', glow: '#9fd0ff', eye: '#dbe9ff', metal: 0.55, rough: 0.45, bodyMetal: 0.5, bodyRough: 0.42 },
    thor:     { body: '#8a97ab', accent: '#c9d6e6', dark: '#2b3446', glow: '#7fdcff', eye: '#bfefff', metal: 0.88, rough: 0.22, bodyMetal: 0.9, bodyRough: 0.22 },
    hulkman:  { body: '#2e9e4f', accent: '#5c2e91', dark: '#2f7d3f', glow: '#9dff7a', eye: '#d9ff9c', skin: '#34b45a', metal: 0.14, rough: 0.68, bodyMetal: 0.12, bodyRough: 0.7 },
    doctorstrange:{ body: '#1e3a66', accent: '#c9a227', dark: '#101c33', glow: '#ff9a3d', eye: '#ffd166', metal: 0.38, rough: 0.52, bodyMetal: 0.32, bodyRough: 0.55 },
    visionx:  { body: '#0e8f8f', accent: '#b91c5c', dark: '#0a3b3f', glow: '#7df9ff', eye: '#eaffff', metal: 0.6, rough: 0.3, bodyMetal: 0.6, bodyRough: 0.28 },
    irondoom: { body: '#1f6f4a', accent: '#6d28d9', dark: '#0d2c22', glow: '#7dffb0', eye: '#b8ffd6', metal: 0.85, rough: 0.22, bodyMetal: 0.86, bodyRough: 0.22 },
    /* ----- v3.2 UNIVERSE: FANTASTIC FOUR · X-MEN ----- */
    mrfan:     { body: '#1f5fc4', accent: '#7fd8ff', dark: '#0d2a5c', glow: '#7fd8ff', eye: '#e6f7ff', metal: 0.25, rough: 0.5, bodyMetal: 0.2, bodyRough: 0.55 },
    invwoman:  { body: '#2563eb', accent: '#bfe9ff', dark: '#0f2660', glow: '#bfe9ff', eye: '#ffffff', metal: 0.3, rough: 0.45, bodyMetal: 0.25, bodyRough: 0.5 },
    torcho:    { body: '#f97316', accent: '#facc15', dark: '#7c2d12', glow: '#ffb347', eye: '#fff7cc', metal: 0.2, rough: 0.4, bodyMetal: 0.15, bodyRough: 0.4 },
    thing:     { body: '#d97706', accent: '#f59e0b', dark: '#5c3a12', glow: '#ffb347', eye: '#fff2cc', metal: 0.1, rough: 0.85, bodyMetal: 0.08, bodyRough: 0.88 },
    wolverine: { body: '#eab308', accent: '#1d4ed8', dark: '#3f2d05', glow: '#ffe066', eye: '#fff9c4', metal: 0.45, rough: 0.4, bodyMetal: 0.4, bodyRough: 0.42 },
    cyclops:   { body: '#1e40af', accent: '#facc15', dark: '#0b1a45', glow: '#ff5c5c', eye: '#ffe4e6', metal: 0.35, rough: 0.42, bodyMetal: 0.3, bodyRough: 0.45 },
    storm:     { body: '#e2e8f0', accent: '#0ea5e9', dark: '#1e293b', glow: '#9fe8ff', eye: '#f0f9ff', metal: 0.3, rough: 0.45, bodyMetal: 0.25, bodyRough: 0.5 },
    jeangrey:  { body: '#e11d48', accent: '#f97316', dark: '#4c0519', glow: '#ffb347', eye: '#fff1d6', metal: 0.25, rough: 0.45, bodyMetal: 0.2, bodyRough: 0.5 }
  };

  /* ---------------- 휴머노이드 기본 리그 ---------------- */
  function buildHumanoid(o) {
    o = o || {};
    const b = o.bulk || 1;
    const legLen = o.legLen || 1;
    const root = new T.Group();
    const J = {};
    const bodyOpt = { metal: o.bodyMetal != null ? o.bodyMetal : (o.metal != null ? o.metal : 0.5), rough: o.bodyRough != null ? o.bodyRough : (o.rough != null ? o.rough : 0.45) };
    const armOpt = { metal: o.bodyMetal != null ? o.bodyMetal : (o.metal != null ? o.metal : 0.5), rough: o.bodyRough != null ? o.bodyRough : 0.45 };
    const accOpt = { metal: o.metal != null ? o.metal : 0.65, rough: o.rough != null ? o.rough : 0.3 };

    const hipsY = 0.94 * legLen;
    const hips = pivot(root, 0, hipsY, 0); J.hips = hips;
    add(hips, 'box', o.accent || o.dark, accOpt, [0, 0.02, 0], [0.42 * b, 0.2, 0.26 * b]);
    add(hips, 'box', o.dark || o.accent, accOpt, [0, 0.12, 0], [0.46 * b, 0.07, 0.28 * b]);

    const torso = pivot(hips, 0, 0.12, 0); J.torso = torso;
    add(torso, 'box', o.body, bodyOpt, [0, 0.16, 0], [0.42 * b, 0.30, 0.25 * b]);
    add(torso, 'box', o.body, bodyOpt, [0, 0.43, 0], [0.56 * b, 0.34, 0.31 * b]);
    // 가슴 상판(어깨 라인)
    add(torso, 'box', o.accent || o.body, accOpt, [0, 0.55, 0], [0.5 * b, 0.08, 0.3 * b]);

    // 어깨 관절
    const sx = 0.37 * b, sy = 0.56;
    J.shoulderL = pivot(torso, -sx, sy, 0);
    J.shoulderR = pivot(torso, sx, sy, 0);
    add(J.shoulderL, 'sph', o.accent || o.body, accOpt, [0, 0, 0], [0.24 * b, 0.2 * b, 0.24 * b]);
    add(J.shoulderR, 'sph', o.accent || o.body, accOpt, [0, 0, 0], [0.24 * b, 0.2 * b, 0.24 * b]);

    // 팔
    ['L', 'R'].forEach(function (s) {
      const sh = J['shoulder' + s], sgn = s === 'L' ? -1 : 1;
      add(sh, 'cyl', o.arm || o.body, armOpt, [0, -0.17, 0], [0.15 * b, 0.36, 0.15 * b]);
      const el = pivot(sh, 0, -0.34, 0); J['elbow' + s] = el;
      add(el, 'cyl', o.fore || o.body, armOpt, [0, -0.16, 0], [0.13 * b, 0.34, 0.13 * b]);
      const hd = pivot(el, 0, -0.34, 0); J['hand' + s] = hd;
      add(hd, 'sph', o.hand || o.accent || o.body, accOpt, [0, -0.03, 0], [0.17 * b, 0.17 * b, 0.17 * b]);
      if (o.shoulderPad) {
        add(sh, 'box', o.accent || o.body, accOpt, [sgn * 0.04, 0.06, 0], [0.3 * b, 0.14, 0.28 * b]);
      }
    });

    // 다리
    ['L', 'R'].forEach(function (s) {
      const sgn = s === 'L' ? -1 : 1;
      const lg = pivot(hips, sgn * 0.14 * b, -0.1, 0); J['leg' + s] = lg;
      add(lg, 'cyl', o.leg || o.dark || o.body, armOpt, [0, -0.22, 0], [0.17 * b, 0.44, 0.17 * b]);
      const kn = pivot(lg, 0, -0.44, 0); J['knee' + s] = kn;
      add(kn, 'cyl', o.shin || o.leg || o.dark || o.body, armOpt, [0, -0.21, 0], [0.145 * b, 0.42, 0.145 * b]);
      add(kn, 'box', o.boots || o.accent || o.dark || o.body, accOpt, [0, -0.43, 0.06], [0.2 * b, 0.11, 0.34 * b]);
    });

    // 목 / 머리
    add(torso, 'cyl', o.dark || o.body, bodyOpt, [0, 0.68, 0], [0.14, 0.12, 0.14]);
    const head = pivot(torso, 0, 0.72, 0); J.head = head;
    add(head, 'sph', o.head || o.skin || o.body, bodyOpt, [0, 0.15, 0], [0.36, 0.38, 0.34]);
    // 눈
    const eyeC = o.eye || o.glow || '#ffffff';
    add(head, 'sph', eyeC, { em: eyeC, ei: 1.6, metal: 0.1, rough: 0.2, noShadow: true }, [-0.075, 0.17, 0.145], [0.055, 0.045, 0.03]);
    add(head, 'sph', eyeC, { em: eyeC, ei: 1.6, metal: 0.1, rough: 0.2, noShadow: true }, [0.075, 0.17, 0.145], [0.055, 0.045, 0.03]);

    return {
      root: root, joints: J, bulk: b, legLen: legLen,
      baseHipsY: hipsY, height: 2.1 * legLen, glow: o.glow || '#7fe3ff'
    };
  }

  /* =================================================================
   * 영웅 7종 빌더
   * ================================================================= */
  function buildHeroModel(heroId) {
    const P = HERO_PALETTES[heroId] || HERO_PALETTES.mymanman;
    let rig;
    if (heroId === 'mymanman') {
      rig = buildHumanoid({ body: P.body, accent: P.accent, dark: P.dark, glow: P.glow, eye: P.eye, bulk: 1.02, shoulderPad: true,
        bodyMetal: 0.82, bodyRough: 0.24, metal: 0.8, rough: 0.24, arm: '#d32f2f', fore: '#f5b942', hand: '#e53935', leg: '#8f1d1d', shin: '#f5b942', boots: '#f5b942' });
      const J = rig.joints;
      // 아크 리액터
      add(J.torso, 'sph', '#5fe6ff', { em: '#5fe6ff', ei: 2.0, metal: 0.1, rough: 0.2, noShadow: true }, [0, 0.42, 0.165], [0.15, 0.15, 0.07]);
      add(J.torso, 'tor', '#f5b942', { metal: 0.95, rough: 0.2 }, [0, 0.42, 0.16], [0.2, 0.2, 0.2], [Math.PI / 2, 0, 0]);
      // 골드 마스크/헬멧
      add(J.head, 'box', '#f5b942', { metal: 0.92, rough: 0.22 }, [0, 0.12, 0.11], [0.3, 0.13, 0.12]);
      add(J.head, 'box', '#f5b942', { metal: 0.92, rough: 0.22 }, [0, 0.27, 0.05], [0.34, 0.08, 0.28]);
      add(J.head, 'box', '#c62828', { metal: 0.85, rough: 0.24 }, [0, 0.33, -0.02], [0.3, 0.1, 0.26]);
      add(J.head, 'box', '#7ff0ff', { em: '#7ff0ff', ei: 2.2, noShadow: true }, [0, 0.2, 0.175], [0.14, 0.03, 0.02]);
      // 어깨 포드
      add(J.torso, 'box', '#7a1616', { metal: 0.8, rough: 0.3 }, [-0.44, 0.62, -0.08], [0.16, 0.26, 0.16]);
      add(J.torso, 'box', '#7a1616', { metal: 0.8, rough: 0.3 }, [0.44, 0.62, -0.08], [0.16, 0.26, 0.16]);
      add(J.torso, 'cyl', '#ffb347', { em: '#ffb347', ei: 1.4, noShadow: true }, [-0.44, 0.78, -0.08], [0.08, 0.06, 0.08]);
      add(J.torso, 'cyl', '#ffb347', { em: '#ffb347', ei: 1.4, noShadow: true }, [0.44, 0.78, -0.08], [0.08, 0.06, 0.08]);
      // 리펄서 글러브(손바닥 발광)
      add(J.handL, 'sph', '#5fe6ff', { em: '#5fe6ff', ei: 2.2, noShadow: true }, [0, -0.03, 0.09], [0.12, 0.12, 0.07]);
      add(J.handR, 'sph', '#5fe6ff', { em: '#5fe6ff', ei: 2.2, noShadow: true }, [0, -0.03, 0.09], [0.12, 0.12, 0.07]);
      // 추진 부츠 불꽃
      add(J.kneeL, 'cone', '#7ff0ff', { em: '#7ff0ff', ei: 2.0, noShadow: true, op: 0.85 }, [0, -0.56, -0.02], [0.14, 0.24, 0.14], [Math.PI, 0, 0]);
      add(J.kneeR, 'cone', '#7ff0ff', { em: '#7ff0ff', ei: 2.0, noShadow: true, op: 0.85 }, [0, -0.56, -0.02], [0.14, 0.24, 0.14], [Math.PI, 0, 0]);
      rig.flames = true;
    } else if (heroId === 'captain') {
      rig = buildHumanoid({ body: P.body, accent: P.accent, dark: P.dark, glow: P.glow, eye: P.eye, bulk: 1.0, shoulderPad: true,
        bodyMetal: 0.5, bodyRough: 0.42, metal: 0.58, rough: 0.35, arm: '#1e56d6', fore: '#e53935', hand: '#f5f7fb', leg: '#163f9e', shin: '#1e56d6', boots: '#e53935' });
      const J = rig.joints;
      // 가슴 별 + 스트라이프
      add(J.torso, 'box', '#ffffff', { metal: 0.6, rough: 0.3 }, [0, 0.45, 0.165], [0.15, 0.15, 0.03], [0, 0, Math.PI / 4]);
      add(J.torso, 'box', '#e53935', { metal: 0.5, rough: 0.4 }, [0, 0.24, 0.135], [0.2, 0.16, 0.02]);
      add(J.torso, 'box', '#ffffff', { metal: 0.5, rough: 0.4 }, [0, 0.24, 0.146], [0.06, 0.16, 0.02]);
      // 헬멧 A 윙
      add(J.head, 'box', '#1e56d6', { metal: 0.55, rough: 0.35 }, [0, 0.27, 0], [0.32, 0.14, 0.3]);
      add(J.head, 'box', '#ffffff', { metal: 0.6, rough: 0.3 }, [0, 0.2, 0.15], [0.1, 0.08, 0.04]);
      add(J.head, 'cone', '#dbe9ff', { metal: 0.7, rough: 0.25 }, [-0.19, 0.32, 0.0], [0.08, 0.2, 0.04], [0, 0, 0.6]);
      add(J.head, 'cone', '#dbe9ff', { metal: 0.7, rough: 0.25 }, [0.19, 0.32, 0.0], [0.08, 0.2, 0.04], [0, 0, -0.6]);
      // 원형 방패 (왼팔)
      const sh = pivot(J.elbowL, -0.08, -0.28, 0.08);
      add(sh, 'cyl', '#e53935', { metal: 0.72, rough: 0.28 }, [0, 0, 0], [0.78, 0.07, 0.78], [Math.PI / 2, 0, 0]);
      add(sh, 'cyl', '#f5f7fb', { metal: 0.65, rough: 0.3 }, [0, 0, 0.03], [0.58, 0.06, 0.58], [Math.PI / 2, 0, 0]);
      add(sh, 'cyl', '#1e56d6', { metal: 0.72, rough: 0.28 }, [0, 0, 0.06], [0.38, 0.06, 0.38], [Math.PI / 2, 0, 0]);
      add(sh, 'box', '#ffffff', { metal: 0.7, rough: 0.25 }, [0, 0, 0.09], [0.16, 0.16, 0.04], [0, 0, Math.PI / 4]);
      rig.shield = sh;
    } else if (heroId === 'thor') {
      rig = buildHumanoid({ body: P.body, accent: P.accent, dark: P.dark, glow: P.glow, eye: P.eye, bulk: 1.1, shoulderPad: true,
        bodyMetal: 0.9, bodyRough: 0.22, metal: 0.9, rough: 0.2, arm: '#9aa8bc', fore: '#c9d6e6', hand: '#c9d6e6', head: '#e0b07a', skin: '#e0b07a', leg: '#3a4558', shin: '#8a97ab', boots: '#5a6578' });
      const J = rig.joints;
      // 망토
      add(J.torso, 'box', '#b71c1c', { metal: 0.15, rough: 0.82 }, [0, -0.02, -0.19], [0.68, 1.05, 0.05], [0.12, 0, 0]);
      add(J.torso, 'box', '#7f1515', { metal: 0.15, rough: 0.85 }, [0, 0.42, -0.2], [0.62, 0.24, 0.06]);
      // 헬멧 윙
      add(J.head, 'box', '#c9d6e6', { metal: 0.92, rough: 0.2 }, [0, 0.3, 0], [0.34, 0.12, 0.3]);
      add(J.head, 'cone', '#e6eefb', { metal: 0.85, rough: 0.2 }, [-0.18, 0.4, 0.0], [0.09, 0.26, 0.05], [0, 0, 0.55]);
      add(J.head, 'cone', '#e6eefb', { metal: 0.85, rough: 0.2 }, [0.18, 0.4, 0.0], [0.09, 0.26, 0.05], [0, 0, -0.55]);
      // 금발 수염
      add(J.head, 'cone', '#e2b24a', { metal: 0.35, rough: 0.5 }, [0, 0.0, 0.12], [0.16, 0.2, 0.1], [Math.PI, 0, 0]);
      add(J.head, 'box', '#e2b24a', { metal: 0.35, rough: 0.5 }, [0, 0.09, 0.13], [0.2, 0.04, 0.06]);
      // 가슴 원판 갑옷
      add(J.torso, 'cyl', '#c9d6e6', { metal: 0.95, rough: 0.18 }, [-0.13, 0.44, 0.16], [0.2, 0.04, 0.2], [Math.PI / 2, 0, 0]);
      add(J.torso, 'cyl', '#c9d6e6', { metal: 0.95, rough: 0.18 }, [0.13, 0.44, 0.16], [0.2, 0.04, 0.2], [Math.PI / 2, 0, 0]);
      // 묠니르 (오른손)
      const w = pivot(J.handR, 0, -0.08, 0.05);
      add(w, 'cyl', '#6b4423', { metal: 0.2, rough: 0.8 }, [0, -0.05, 0.3], [0.07, 0.62, 0.07], [Math.PI / 2, 0, 0]);
      add(w, 'box', '#cfd9e8', { metal: 0.96, rough: 0.14 }, [0, -0.05, 0.68], [0.42, 0.24, 0.26]);
      add(w, 'box', '#7fdcff', { em: '#7fdcff', ei: 1.8, noShadow: true }, [0, -0.05, 0.68], [0.44, 0.06, 0.28]);
      rig.weapon = w;
    } else if (heroId === 'hulkman') {
      rig = buildHumanoid({ body: P.skin, accent: '#34b45a', dark: P.accent, glow: P.glow, eye: P.eye, head: P.skin, bulk: 1.62, legLen: 0.97,
        bodyMetal: 0.1, bodyRough: 0.72, metal: 0.15, rough: 0.7, arm: P.skin, fore: '#2e9e4f', hand: '#34b45a', leg: '#5c2e91', shin: '#2e9e4f', boots: '#5c2e91' });
      const J = rig.joints;
      // 거대 흉근 · 삼각근
      add(J.torso, 'sph', '#34b45a', { metal: 0.1, rough: 0.72 }, [-0.2, 0.46, 0.13], [0.36, 0.28, 0.24]);
      add(J.torso, 'sph', '#34b45a', { metal: 0.1, rough: 0.72 }, [0.2, 0.46, 0.13], [0.36, 0.28, 0.24]);
      add(J.torso, 'sph', '#34b45a', { metal: 0.1, rough: 0.72 }, [-0.5, 0.62, 0], [0.44, 0.4, 0.4]);
      add(J.torso, 'sph', '#34b45a', { metal: 0.1, rough: 0.72 }, [0.5, 0.62, 0], [0.44, 0.4, 0.4]);
      // 거대 팔뚝 / 주먹
      ['L', 'R'].forEach(function (s) {
        add(J['elbow' + s], 'sph', '#34b45a', { metal: 0.1, rough: 0.72 }, [0, -0.16, 0], [0.42, 0.44, 0.42]);
        add(J['hand' + s], 'sph', '#34b45a', { metal: 0.1, rough: 0.72 }, [0, -0.1, 0], [0.42, 0.4, 0.42]);
        add(J['hand' + s], 'sph', '#1f7a3a', { metal: 0.1, rough: 0.78 }, [0, -0.16, 0.08], [0.3, 0.2, 0.3]);
      });
      // 찢어진 바지 (허벅지)
      add(J.hips, 'box', '#5c2e91', { metal: 0.15, rough: 0.85 }, [0, -0.04, 0], [0.72, 0.3, 0.44]);
      add(J.legL, 'box', '#5c2e91', { metal: 0.15, rough: 0.85 }, [0, -0.12, 0], [0.34, 0.3, 0.34]);
      add(J.legR, 'box', '#5c2e91', { metal: 0.15, rough: 0.85 }, [0, -0.12, 0], [0.34, 0.3, 0.34]);
      // 머리카락 / 분노 눈썹
      add(J.head, 'sph', '#16181d', { metal: 0.1, rough: 0.9 }, [0, 0.33, -0.02], [0.38, 0.24, 0.36]);
      add(J.head, 'box', '#16181d', { metal: 0.1, rough: 0.9 }, [0, 0.24, 0.15], [0.3, 0.05, 0.06], [0, 0, 0]);
      rig.isHulk = true;
      rig.root.scale.setScalar(1.56); // 다른 영웅 대비 약 1.47배 (체형 포함 1.4~1.6배)
    } else if (heroId === 'doctorstrange') {
      rig = buildHumanoid({ body: P.body, accent: P.accent, dark: P.dark, glow: P.glow, eye: P.eye, bulk: 0.92,
        bodyMetal: 0.32, bodyRough: 0.56, metal: 0.45, rough: 0.42, arm: '#1e3a66', fore: '#c9a227', hand: '#c9a227', leg: '#101c33', shin: '#1e3a66', boots: '#c9a227' });
      const J = rig.joints;
      // 붉은색 입체 망토 (Cloak of Levitation) — 3단 레이어 + 높은 깃
      add(J.torso, 'box', '#b71c1c', { metal: 0.2, rough: 0.72 }, [0, -0.05, -0.21], [0.74, 1.12, 0.06], [0.14, 0, 0]);
      add(J.torso, 'box', '#8f1414', { metal: 0.2, rough: 0.75 }, [0, -0.58, -0.31], [0.84, 0.52, 0.06], [0.3, 0, 0]);
      add(J.torso, 'box', '#d32f2f', { metal: 0.25, rough: 0.68 }, [0, 0.46, -0.18], [0.62, 0.26, 0.08]);
      add(J.torso, 'cone', '#b71c1c', { metal: 0.2, rough: 0.7 }, [-0.2, 0.8, -0.08], [0.2, 0.36, 0.12], [0, 0, 0.38]);
      add(J.torso, 'cone', '#b71c1c', { metal: 0.2, rough: 0.7 }, [0.2, 0.8, -0.08], [0.2, 0.36, 0.12], [0, 0, -0.38]);
      // 마법사 로브 벨트 + 아가모토의 눈 (가슴 오렌지 링 + 초록 보석)
      add(J.torso, 'box', '#c9a227', { metal: 0.65, rough: 0.32 }, [0, 0.04, 0.135], [0.46, 0.09, 0.07]);
      add(J.torso, 'tor', '#ff9a3d', { em: '#ff9a3d', ei: 2.0, noShadow: true }, [0, 0.42, 0.17], [0.24, 0.24, 0.24], [Math.PI / 2, 0, 0]);
      add(J.torso, 'sph', '#3dff9a', { em: '#3dff9a', ei: 2.3, noShadow: true }, [0, 0.42, 0.2], [0.1, 0.1, 0.05]);
      // 머리: 검은 머리 + 백발 관자 + 콧수염·염소 수염
      add(J.head, 'sph', '#1d1612', { metal: 0.1, rough: 0.9 }, [0, 0.32, -0.03], [0.38, 0.24, 0.36]);
      add(J.head, 'box', '#c9c9c9', { metal: 0.1, rough: 0.8 }, [-0.165, 0.25, 0.06], [0.05, 0.13, 0.16]);
      add(J.head, 'box', '#c9c9c9', { metal: 0.1, rough: 0.8 }, [0.165, 0.25, 0.06], [0.05, 0.13, 0.16]);
      add(J.head, 'box', '#1d1612', { metal: 0.1, rough: 0.9 }, [0, 0.07, 0.155], [0.17, 0.035, 0.05]);
      add(J.head, 'cone', '#1d1612', { metal: 0.1, rough: 0.9 }, [0, 0.0, 0.13], [0.09, 0.14, 0.07], [Math.PI, 0, 0]);
      // 양손 끝 오렌지색 3D 회전 마법진 (2중 링 + 발광 코어)
      function handCircle(parent, scale) {
        const g = pivot(parent, 0, -0.07, 0.16);
        add(g, 'tor', '#ff9a3d', { em: '#ff9a3d', ei: 2.4, noShadow: true }, [0, 0, 0], [1.0 * scale, 1.0 * scale, 1.0 * scale], [Math.PI / 2, 0, 0]);
        add(g, 'torThin', '#ffd166', { em: '#ffd166', ei: 2.2, noShadow: true }, [0, 0, 0.02], [1.32 * scale, 1.32 * scale, 1.32 * scale], [Math.PI / 2, 0, 0]);
        add(g, 'sph', '#fff3c4', { em: '#ffb347', ei: 2.6, noShadow: true }, [0, 0, 0.03], [0.24 * scale, 0.24 * scale, 0.12 * scale]);
        return g;
      }
      rig.magicRings = [handCircle(J.handL, 0.52), handCircle(J.handR, 0.52)];
      // 공중 부양 마법 에너지: 발밑 마법진 링 + 주위를 도는 부유 입자(구체 3개)
      const halo = pivot(rig.root, 0, 0.08, 0);
      add(halo, 'torThin', '#ff9a3d', { em: '#ff9a3d', ei: 1.8, op: 0.85, noShadow: true }, [0, 0, 0], [1.25, 1.25, 1.25], [Math.PI / 2, 0, 0]);
      add(halo, 'torThin', '#3dff9a', { em: '#3dff9a', ei: 1.6, op: 0.7, noShadow: true }, [0, 0, 0], [0.85, 0.85, 0.85], [Math.PI / 2, 0, 0]);
      rig.mysticHalo = halo;
      const orbs = new T.Group(); orbs.position.set(0, 1.15, 0); rig.root.add(orbs);
      for (let i = 0; i < 3; i++) {
        const o = add(orbs, 'sph', i % 2 ? '#3dff9a' : '#ffb347', { em: i % 2 ? '#3dff9a' : '#ff9a3d', ei: 2.2, noShadow: true }, [0, 0, 0], [0.085, 0.085, 0.085]);
        o.userData.a = i / 3 * Math.PI * 2;
      }
      rig.mysticOrbs = orbs;
      rig.hover = 0.1;
    } else if (heroId === 'visionx') {
      rig = buildHumanoid({ body: P.body, accent: '#eab308', dark: P.dark, glow: P.glow, eye: P.eye, bulk: 0.95, head: '#10a3a3',
        bodyMetal: 0.62, bodyRough: 0.28, metal: 0.68, rough: 0.26, arm: '#0e8f8f', fore: '#b91c5c', hand: '#eaffff', leg: '#0a5f63', shin: '#b91c5c', boots: '#eab308' });
      const J = rig.joints;
      // 망토
      add(J.torso, 'box', '#b91c5c', { metal: 0.2, rough: 0.7 }, [0, -0.04, -0.19], [0.62, 1.02, 0.05], [0.13, 0, 0]);
      add(J.torso, 'box', '#eab308', { metal: 0.55, rough: 0.35 }, [0, 0.46, -0.19], [0.5, 0.3, 0.07]);
      // 가슴 다이아몬드 + 이마 코어
      add(J.torso, 'box', '#7df9ff', { em: '#7df9ff', ei: 2.2, metal: 0.15, rough: 0.2, noShadow: true }, [0, 0.44, 0.165], [0.17, 0.17, 0.04], [0, 0, Math.PI / 4]);
      add(J.head, 'sph', '#7df9ff', { em: '#7df9ff', ei: 2.4, metal: 0.1, rough: 0.15, noShadow: true }, [0, 0.32, 0.12], [0.11, 0.13, 0.08]);
      add(J.head, 'cone', '#eab308', { metal: 0.75, rough: 0.3 }, [0, 0.42, 0.0], [0.12, 0.16, 0.08]);
      // 에너지 손
      add(J.handL, 'sph', '#7df9ff', { em: '#7df9ff', ei: 2.2, noShadow: true }, [0, -0.04, 0.05], [0.2, 0.2, 0.2]);
      add(J.handR, 'sph', '#7df9ff', { em: '#7df9ff', ei: 2.2, noShadow: true }, [0, -0.04, 0.05], [0.2, 0.2, 0.2]);
      // 부양 링
      const halo = pivot(rig.root, 0, 0.16, 0);
      add(halo, 'torThin', '#7df9ff', { em: '#7df9ff', ei: 1.8, op: 0.8, noShadow: true }, [0, 0, 0], [1.5, 1.5, 1.5], [Math.PI / 2, 0, 0]);
      rig.halo = halo;
      rig.hover = 0.34;
    } else if (heroId === 'irondoom') {
      rig = buildHumanoid({ body: P.body, accent: P.accent, dark: P.dark, glow: P.glow, eye: P.eye, bulk: 1.08, head: '#1a5b3d', shoulderPad: true,
        bodyMetal: 0.86, bodyRough: 0.22, metal: 0.88, rough: 0.22, arm: '#1f6f4a', fore: '#6d28d9', hand: '#6d28d9', leg: '#12402d', shin: '#1f6f4a', boots: '#6d28d9' });
      const J = rig.joints;
      // 망토 & 후드
      add(J.torso, 'box', '#3b1a7a', { metal: 0.35, rough: 0.55 }, [0, -0.06, -0.2], [0.72, 1.08, 0.05], [0.13, 0, 0]);
      add(J.head, 'sph', '#1a5b3d', { metal: 0.82, rough: 0.25 }, [0, 0.24, -0.05], [0.48, 0.46, 0.46]);
      // 강철 마스크
      add(J.head, 'box', '#9aa8b8', { metal: 0.96, rough: 0.16 }, [0, 0.14, 0.13], [0.3, 0.24, 0.1]);
      add(J.head, 'box', '#0d2c22', { metal: 0.8, rough: 0.3 }, [0, 0.06, 0.18], [0.14, 0.03, 0.03]);
      // 왕관 뿔
      add(J.head, 'cone', '#c9d6e6', { metal: 0.95, rough: 0.18 }, [-0.14, 0.42, 0.0], [0.09, 0.22, 0.09], [0, 0, 0.3]);
      add(J.head, 'cone', '#c9d6e6', { metal: 0.95, rough: 0.18 }, [0, 0.48, 0.0], [0.1, 0.24, 0.1]);
      add(J.head, 'cone', '#c9d6e6', { metal: 0.95, rough: 0.18 }, [0.14, 0.42, 0.0], [0.09, 0.22, 0.09], [0, 0, -0.3]);
      // 거대 어깨 갑판 + 발광 스파이크
      add(J.torso, 'box', '#1a5b3d', { metal: 0.9, rough: 0.2 }, [-0.46, 0.68, 0], [0.34, 0.24, 0.36]);
      add(J.torso, 'box', '#1a5b3d', { metal: 0.9, rough: 0.2 }, [0.46, 0.68, 0], [0.34, 0.24, 0.36]);
      add(J.torso, 'box', '#7dffb0', { em: '#7dffb0', ei: 2.0, noShadow: true }, [-0.5, 0.84, 0], [0.07, 0.18, 0.07]);
      add(J.torso, 'box', '#7dffb0', { em: '#7dffb0', ei: 2.0, noShadow: true }, [0.5, 0.84, 0], [0.07, 0.18, 0.07]);
      // 가슴 코어
      add(J.torso, 'sph', '#7dffb0', { em: '#7dffb0', ei: 2.2, noShadow: true }, [0, 0.44, 0.165], [0.16, 0.16, 0.07]);
      add(J.torso, 'tor', '#a855f7', { metal: 0.9, rough: 0.2 }, [0, 0.44, 0.16], [0.24, 0.24, 0.24], [Math.PI / 2, 0, 0]);
      // 둠 지팡이
      const w = pivot(J.handR, 0.04, -0.08, 0.06);
      add(w, 'cyl', '#2a3344', { metal: 0.88, rough: 0.22 }, [0, 0.35, 0], [0.07, 1.7, 0.07]);
      add(w, 'sph', '#7dffb0', { em: '#7dffb0', ei: 2.4, noShadow: true }, [0, 1.26, 0], [0.22, 0.22, 0.22]);
      add(w, 'tor', '#c9d6e6', { metal: 0.95, rough: 0.2 }, [0, 1.26, 0], [0.34, 0.34, 0.34], [Math.PI / 2, 0, 0]);
      rig.weapon = w;
      rig.orb = w;
    } else if (heroId === 'mrfan') {
      rig = buildHumanoid({ body: P.body, accent: P.accent, dark: P.dark, glow: P.glow, eye: P.eye, bulk: 0.98, head: '#e8b98a',
        bodyMetal: 0.2, bodyRough: 0.55, metal: 0.3, rough: 0.45, arm: '#1f5fc4', fore: '#7fd8ff', hand: '#bfe9ff', leg: '#163a8a', shin: '#7fd8ff', boots: '#0d2a5c' });
      const J = rig.joints;
      // 판타스틱 4 엠블럼 + 늘어나는 고무 팔
      add(J.torso, 'sph', '#e6f7ff', { em: '#bfe9ff', ei: 1.4, noShadow: true }, [0, 0.44, 0.165], [0.15, 0.15, 0.05]);
      add(J.handR, 'sph', P.glow, { em: P.glow, ei: 2.0, noShadow: true }, [0, -0.05, 0.04], [0.21, 0.21, 0.21]);
      add(J.handL, 'sph', P.glow, { em: P.glow, ei: 2.0, noShadow: true }, [0, -0.05, 0.04], [0.21, 0.21, 0.21]);
      add(J.head, 'box', '#3b2a1c', { metal: 0.1, rough: 0.7 }, [0, 0.31, -0.02], [0.32, 0.1, 0.3]);
    } else if (heroId === 'invwoman') {
      rig = buildHumanoid({ body: P.body, accent: P.accent, dark: P.dark, glow: P.glow, eye: P.eye, bulk: 0.9, head: '#f1c9a5',
        bodyMetal: 0.22, bodyRough: 0.5, metal: 0.3, rough: 0.4, arm: '#bfe9ff', fore: '#2563eb', hand: '#ffffff', leg: '#1e3a8a', shin: '#bfe9ff', boots: '#0f2660' });
      const J = rig.joints;
      // 백금발 + 포스 필드 링
      add(J.head, 'sph', '#f8e9b0', { metal: 0.3, rough: 0.5 }, [0, 0.30, -0.07], [0.4, 0.34, 0.36]);
      add(J.torso, 'torThin', P.glow, { em: P.glow, ei: 1.8, op: 0.75, noShadow: true }, [0, 0.34, 0.24], [0.7, 0.7, 0.7], [Math.PI / 2, 0, 0]);
      add(J.torso, 'box', '#e6f7ff', { em: '#bfe9ff', ei: 1.2, noShadow: true }, [0, 0.46, 0.165], [0.16, 0.16, 0.04], [0, 0, Math.PI / 4]);
      const ff = pivot(J.handR, 0, 0.02, 0.2);
      add(ff, 'torThin', '#bfe9ff', { em: '#bfe9ff', ei: 2.2, op: 0.7, noShadow: true }, [0, 0, 0], [0.42, 0.42, 0.42], [Math.PI / 2, 0, 0]);
      rig.orb = ff;
    } else if (heroId === 'torcho') {
      rig = buildHumanoid({ body: P.body, accent: P.accent, dark: P.dark, glow: P.glow, eye: P.eye, bulk: 0.95, head: '#ffb347',
        bodyMetal: 0.12, bodyRough: 0.4, metal: 0.15, rough: 0.35, arm: '#fb923c', fore: '#facc15', hand: '#fff1a8', leg: '#c2410c', shin: '#f97316', boots: '#7c2d12' });
      const J = rig.joints;
      // 불꽃 머리 + 항성 코어
      add(J.head, 'cone', '#ffd166', { em: '#ffb347', ei: 2.2, op: 0.85, noShadow: true }, [0, 0.44, 0], [0.3, 0.5, 0.3]);
      add(J.head, 'cone', '#ff7a3d', { em: '#ff7a3d', ei: 1.6, op: 0.8, noShadow: true }, [-0.16, 0.34, 0], [0.16, 0.32, 0.16], [0, 0, 0.35]);
      add(J.head, 'cone', '#ff7a3d', { em: '#ff7a3d', ei: 1.6, op: 0.8, noShadow: true }, [0.16, 0.34, 0], [0.16, 0.32, 0.16], [0, 0, -0.35]);
      add(J.torso, 'sph', '#ffe066', { em: '#ffd166', ei: 2.6, noShadow: true }, [0, 0.44, 0.165], [0.17, 0.17, 0.07]);
      add(J.handR, 'sph', '#ffd166', { em: '#ffb347', ei: 2.4, noShadow: true }, [0, -0.04, 0.05], [0.2, 0.2, 0.2]);
      add(J.handL, 'sph', '#ffd166', { em: '#ffb347', ei: 2.4, noShadow: true }, [0, -0.04, 0.05], [0.2, 0.2, 0.2]);
    } else if (heroId === 'thing') {
      rig = buildHumanoid({ body: P.body, accent: P.accent, dark: P.dark, glow: P.glow, eye: P.eye, bulk: 1.34, legLen: 0.98, shoulderPad: true, head: '#c26a12',
        bodyMetal: 0.06, bodyRough: 0.9, metal: 0.1, rough: 0.86, arm: '#b45309', fore: '#d97706', hand: '#92400e', leg: '#92400e', shin: '#b45309', boots: '#5c3a12' });
      const J = rig.joints;
      // 바위 판 + 무거운 눈썹
      for (let i = 0; i < 3; i++) add(J.torso, 'box', i % 2 ? '#b45309' : '#f59e0b', { metal: 0.05, rough: 0.92 }, [-0.2 + i * 0.2, 0.42 - (i % 2) * 0.12, 0.17], [0.2, 0.2, 0.06], [0.1 * (i - 1), 0, 0.12 * (i % 2 ? 1 : -1)]);
      add(J.head, 'box', '#5c3a12', { metal: 0.05, rough: 0.9 }, [0, 0.27, 0.15], [0.32, 0.07, 0.1]);
      add(J.handL, 'box', '#92400e', { metal: 0.05, rough: 0.92 }, [0, -0.06, 0], [0.34, 0.3, 0.34]);
      add(J.handR, 'box', '#92400e', { metal: 0.05, rough: 0.92 }, [0, -0.06, 0], [0.34, 0.3, 0.34]);
    } else if (heroId === 'wolverine') {
      rig = buildHumanoid({ body: P.body, accent: P.accent, dark: P.dark, glow: P.glow, eye: P.eye, bulk: 1.02, shoulderPad: true, head: '#f1c9a5',
        bodyMetal: 0.35, bodyRough: 0.45, metal: 0.4, rough: 0.4, arm: '#eab308', fore: '#1d4ed8', hand: '#1d4ed8', leg: '#1d4ed8', shin: '#eab308', boots: '#3f2d05' });
      const J = rig.joints;
      // 검은 머리 + 아다만티움 발톱 3개씩
      add(J.head, 'cone', '#111827', { metal: 0.1, rough: 0.7 }, [-0.14, 0.42, 0], [0.14, 0.26, 0.14], [0, 0, 0.55]);
      add(J.head, 'cone', '#111827', { metal: 0.1, rough: 0.7 }, [0.14, 0.42, 0], [0.14, 0.26, 0.14], [0, 0, -0.55]);
      ['L', 'R'].forEach(function (sd) {
        for (let i = 0; i < 3; i++) add(J['hand' + sd], 'box', '#e5e7eb', { em: '#ffffff', ei: 0.5, metal: 0.95, rough: 0.12, noShadow: true }, [-0.06 + i * 0.06, -0.04, 0.3], [0.035, 0.035, 0.62]);
      });
      add(J.torso, 'box', '#1d4ed8', { metal: 0.3, rough: 0.5 }, [0, 0.44, 0.165], [0.4, 0.14, 0.04]);
    } else if (heroId === 'cyclops') {
      rig = buildHumanoid({ body: P.body, accent: P.accent, dark: P.dark, glow: P.glow, eye: P.eye, bulk: 0.96, shoulderPad: true, head: '#e8b98a',
        bodyMetal: 0.32, bodyRough: 0.45, metal: 0.38, rough: 0.4, arm: '#1e40af', fore: '#facc15', hand: '#1e3a8a', leg: '#1e3a8a', shin: '#1e40af', boots: '#0b1a45' });
      const J = rig.joints;
      // 루비 쿼츠 바이저 + 적색 안광
      add(J.head, 'box', '#7f1d1d', { metal: 0.7, rough: 0.3 }, [0, 0.2, 0.16], [0.42, 0.2, 0.14]);
      add(J.head, 'box', '#ff5c5c', { em: '#ff5c5c', ei: 3.0, noShadow: true }, [0, 0.2, 0.24], [0.38, 0.09, 0.03]);
      add(J.head, 'box', '#3b2a1c', { metal: 0.1, rough: 0.7 }, [0, 0.33, -0.01], [0.32, 0.1, 0.3]);
      add(J.torso, 'box', '#facc15', { metal: 0.5, rough: 0.4 }, [0, 0.56, 0.1], [0.5, 0.07, 0.05]);
    } else if (heroId === 'storm') {
      rig = buildHumanoid({ body: P.body, accent: P.accent, dark: P.dark, glow: P.glow, eye: P.eye, bulk: 0.9, head: '#8a5a3c',
        bodyMetal: 0.25, bodyRough: 0.45, metal: 0.35, rough: 0.4, arm: '#e2e8f0', fore: '#0ea5e9', hand: '#e2e8f0', leg: '#1e293b', shin: '#e2e8f0', boots: '#0ea5e9' });
      const J = rig.joints;
      // 백발 + 황금 티아라 + 폭풍 고리
      add(J.head, 'sph', '#f8fafc', { metal: 0.1, rough: 0.65 }, [0, 0.33, -0.1], [0.44, 0.3, 0.42]);
      add(J.torso, 'box', '#e2e8f0', { metal: 0.3, rough: 0.5 }, [0, -0.06, -0.22], [0.72, 1.1, 0.06], [0.13, 0, 0]);
      add(J.head, 'cone', '#facc15', { em: '#9fe8ff', ei: 0.8, metal: 0.9, rough: 0.2 }, [0, 0.46, 0.06], [0.1, 0.12, 0.1]);
      add(J.torso, 'torThin', P.glow, { em: P.glow, ei: 1.8, op: 0.7, noShadow: true }, [0, 0.5, 0.24], [0.55, 0.55, 0.55], [Math.PI / 2, 0, 0]);
      add(J.handR, 'sph', '#9fe8ff', { em: '#9fe8ff', ei: 2.4, noShadow: true }, [0, -0.04, 0.05], [0.19, 0.19, 0.19]);
      add(J.handL, 'sph', '#9fe8ff', { em: '#9fe8ff', ei: 2.4, noShadow: true }, [0, -0.04, 0.05], [0.19, 0.19, 0.19]);
    } else if (heroId === 'jeangrey') {
      rig = buildHumanoid({ body: P.body, accent: P.accent, dark: P.dark, glow: P.glow, eye: P.eye, bulk: 0.9, head: '#f1c9a5',
        bodyMetal: 0.22, bodyRough: 0.45, metal: 0.3, rough: 0.4, arm: '#e11d48', fore: '#f97316', hand: '#ffd166', leg: '#9f1239', shin: '#e11d48', boots: '#4c0519' });
      const J = rig.joints;
      // 붉은 머리 + 불사조 후광 + 불꽃 깃
      add(J.head, 'sph', '#b91c1c', { metal: 0.1, rough: 0.6 }, [0, 0.34, -0.1], [0.44, 0.34, 0.4]);
      add(J.head, 'cone', '#f97316', { em: '#ffb347', ei: 1.6, op: 0.8, noShadow: true }, [-0.2, 0.46, 0], [0.14, 0.34, 0.14], [0, 0, 0.6]);
      add(J.head, 'cone', '#f97316', { em: '#ffb347', ei: 1.6, op: 0.8, noShadow: true }, [0.2, 0.46, 0], [0.14, 0.34, 0.14], [0, 0, -0.6]);
      const halo = pivot(rig.root, 0, 0.2, 0);
      add(halo, 'torThin', P.glow, { em: P.glow, ei: 2.2, op: 0.8, noShadow: true }, [0, 0, 0], [1.4, 1.4, 1.4], [Math.PI / 2, 0, 0]);
      rig.halo = halo; rig.hover = 0.12;
      add(J.torso, 'box', '#f97316', { em: '#ffb347', ei: 1.2, op: 0.85, noShadow: true }, [0, 0.44, 0.165], [0.16, 0.22, 0.05], [0, 0, Math.PI / 4]);
      add(J.handR, 'sph', '#ffb347', { em: '#ffb347', ei: 2.4, noShadow: true }, [0, -0.04, 0.05], [0.2, 0.2, 0.2]);
    }
    if (!rig) rig = buildHumanoid({ body: P.body, accent: P.accent, dark: P.dark, glow: P.glow, eye: P.eye, bulk: 1.0, shoulderPad: true });
    rig.kind = 'hero'; rig.heroId = heroId;
    rig.baseHipsY = rig.joints.hips.position.y;
    rig.rest = { y: rig.root.position.y };
    return rig;
  }

  /* =================================================================
   * 적 5종 + 엘리트
   * ================================================================= */
  function buildEnemyModel(type, opts) {
    opts = opts || {};
    const elite = !!opts.elite;
    let rig;
    const acc = elite ? '#ff5c5c' : null;
    if (type === 'trooper') {
      rig = buildHumanoid({ body: '#4b5563', accent: acc || '#ef4444', dark: '#1f2937', glow: '#ff6b6b', eye: '#ff5c5c', bulk: 0.95, shoulderPad: true, head: '#6b7280',
        bodyMetal: 0.55, bodyRough: 0.4, metal: 0.55, rough: 0.35, arm: '#374151', fore: '#1f2937', hand: '#111827', leg: '#1f2937', shin: '#374151', boots: '#111827' });
      const J = rig.joints;
      add(J.head, 'box', '#111827', { metal: 0.6, rough: 0.3 }, [0, 0.22, 0.04], [0.36, 0.16, 0.3]);
      add(J.head, 'box', '#ff5c5c', { em: '#ff5c5c', ei: 1.8, noShadow: true }, [0, 0.21, 0.2], [0.22, 0.04, 0.03]);
      const w = pivot(J.handR, 0, -0.06, 0.06);
      add(w, 'box', '#334155', { metal: 0.7, rough: 0.3 }, [0, 0, 0.32], [0.08, 0.1, 0.7]);
      add(w, 'box', '#ef4444', { em: '#ef4444', ei: 1.2, noShadow: true }, [0, 0.02, 0.5], [0.06, 0.05, 0.3]);
    } else if (type === 'gunner') {
      rig = buildHumanoid({ body: '#374151', accent: acc || '#f97316', dark: '#111827', glow: '#fb923c', eye: '#fb923c', bulk: 0.86, head: '#4b5563',
        bodyMetal: 0.5, bodyRough: 0.45, metal: 0.55, rough: 0.35, arm: '#1f2937', fore: '#374151', hand: '#111827', leg: '#1f2937', shin: '#374151', boots: '#0b1220' });
      const J = rig.joints;
      add(J.head, 'box', '#111827', { metal: 0.5, rough: 0.4 }, [0, 0.2, 0.06], [0.34, 0.18, 0.28]);
      add(J.head, 'box', '#fb923c', { em: '#fb923c', ei: 2.0, noShadow: true }, [0, 0.22, 0.2], [0.24, 0.05, 0.03]);
      add(J.elbowR, 'cyl', '#1f2937', { metal: 0.75, rough: 0.3 }, [0, -0.2, 0.34], [0.16, 0.62, 0.16], [Math.PI / 2, 0, 0]);
      add(J.elbowR, 'cyl', '#fb923c', { em: '#fb923c', ei: 1.4, noShadow: true }, [0, -0.2, 0.66], [0.1, 0.06, 0.1], [Math.PI / 2, 0, 0]);
    } else if (type === 'bulwark') {
      rig = buildHumanoid({ body: '#1f2937', accent: acc || '#fbbf24', dark: '#0b1220', glow: '#fbbf24', eye: '#fbbf24', bulk: 1.34, legLen: 0.96, shoulderPad: true, head: '#374151',
        bodyMetal: 0.68, bodyRough: 0.34, metal: 0.72, rough: 0.3, arm: '#111827', fore: '#1f2937', hand: '#0b1220', leg: '#111827', shin: '#1f2937', boots: '#0b1220' });
      const J = rig.joints;
      add(J.head, 'box', '#111827', { metal: 0.7, rough: 0.3 }, [0, 0.22, 0.04], [0.38, 0.2, 0.32]);
      add(J.head, 'box', '#fbbf24', { em: '#fbbf24', ei: 1.8, noShadow: true }, [0, 0.22, 0.2], [0.24, 0.04, 0.03]);
      const sh = pivot(J.elbowL, -0.05, -0.26, 0.24);
      add(sh, 'box', '#0f172a', { metal: 0.8, rough: 0.3 }, [0, 0, 0], [0.95, 1.3, 0.12]);
      add(sh, 'box', '#fbbf24', { metal: 0.8, rough: 0.25 }, [0, 0.56, 0.03], [1.0, 0.14, 0.14]);
      add(sh, 'box', '#fbbf24', { metal: 0.8, rough: 0.25 }, [0, -0.56, 0.03], [1.0, 0.14, 0.14]);
      add(sh, 'box', '#fbbf24', { em: '#fbbf24', ei: 1.4, noShadow: true }, [0, 0, 0.07], [0.3, 0.5, 0.04], [0, 0, Math.PI / 4]);
      rig.shield = sh;
    } else if (type === 'drone') {
      const root = new T.Group(); const J = {};
      const body = pivot(root, 0, 1.25, 0); J.torso = body; J.hips = body;
      add(body, 'sph', '#111827', { metal: 0.65, rough: 0.3 }, [0, 0, 0], [0.62, 0.44, 0.62]);
      add(body, 'sph', '#38bdf8', { em: '#38bdf8', ei: 2.2, noShadow: true }, [0, -0.02, 0.26], [0.2, 0.14, 0.12]);
      add(body, 'tor', '#374151', { metal: 0.8, rough: 0.3 }, [0, 0.05, 0], [0.8, 0.8, 0.8], [Math.PI / 2, 0, 0]);
      const rotors = [];
      [[-0.44, -0.3], [0.44, -0.3], [-0.44, 0.3], [0.44, 0.3]].forEach(function (p) {
        add(body, 'cyl', '#1f2937', { metal: 0.7, rough: 0.35 }, [p[0], 0.02, p[1]], [0.09, 0.42, 0.09], [0, 0, p[0] > 0 ? -0.7 : 0.7]);
        const r = pivot(body, p[0] * 1.35, 0.2, p[1] * 1.35);
        add(r, 'torThin', '#94a3b8', { metal: 0.8, rough: 0.3, op: 0.8, noShadow: true }, [0, 0, 0], [0.62, 0.62, 0.62], [Math.PI / 2, 0, 0]);
        rotors.push(r);
      });
      J.head = body;
      rig = { root: root, joints: J, bulk: 0.8, height: 1.6, glow: '#38bdf8', rotors: rotors, air: true, baseHipsY: 1.25 };
    } else if (type === 'sorcerer') {
      rig = buildHumanoid({ body: '#2e1065', accent: '#5b21b6', dark: '#1a0a3a', glow: '#c084fc', eye: '#c084fc', bulk: 0.9, head: '#2e1065',
        bodyMetal: 0.2, bodyRough: 0.6, metal: 0.25, rough: 0.55, arm: '#3b1a7a', fore: '#5b21b6', hand: '#c084fc', leg: '#1a0a3a', shin: '#2e1065', boots: '#1a0a3a' });
      const J = rig.joints;
      add(J.hips, 'cone', '#2e1065', { metal: 0.15, rough: 0.75 }, [0, -0.5, 0], [1.15, 1.05, 1.0]);
      add(J.head, 'sph', '#1a0a3a', { metal: 0.15, rough: 0.7 }, [0, 0.27, -0.04], [0.46, 0.4, 0.44]);
      add(J.head, 'box', '#c084fc', { em: '#c084fc', ei: 2.0, noShadow: true }, [0, 0.18, 0.16], [0.22, 0.05, 0.03]);
      const w = pivot(J.handR, 0, -0.06, 0.06);
      add(w, 'cyl', '#3b1a7a', { metal: 0.4, rough: 0.5 }, [0, 0.3, 0], [0.06, 1.5, 0.06]);
      add(w, 'sph', '#c084fc', { em: '#c084fc', ei: 2.4, noShadow: true }, [0, 1.1, 0], [0.22, 0.22, 0.22]);
      rig.weapon = w; rig.hover = 0.1;
    } else {
      rig = buildHumanoid({ body: '#4b5563', accent: '#ef4444', dark: '#1f2937', glow: '#ff6b6b', eye: '#ff5c5c', bulk: 0.95 });
    }
    if (elite && type !== 'drone') {
      rig.root.scale.setScalar((rig.isHulk ? 1 : 1.26));
      add(rig.joints.head, 'cone', '#ffb347', { em: '#ffb347', ei: 1.8, metal: 0.8, rough: 0.25, noShadow: true }, [0, 0.48, 0], [0.12, 0.34, 0.12]);
      add(rig.joints.torso, 'box', '#ffb347', { em: '#ffb347', ei: 1.2, noShadow: true }, [0, 0.44, 0.165], [0.28, 0.08, 0.04]);
    }
    if (elite && type === 'drone') rig.root.scale.setScalar(1.3);
    rig.kind = 'enemy'; rig.enemyType = type; rig.elite = elite;
    rig.baseHipsY = rig.joints.hips ? rig.joints.hips.position.y : 1.25;
    return rig;
  }

  /* =================================================================
   * 보스 (DESTROYER + 랜덤 보스 4종)
   * ================================================================= */
  function buildBossModel(bossId, cfg) {
    const id = bossId || 'destroyer';
    const pal = {
      destroyer:  { body: '#3a1f27', accent: '#ef4444', dark: '#140b10', glow: '#ff3b5c', eye: '#ff3b5c', core: '#ff3b5c' },
      mechaX:     { body: '#2b3448', accent: '#38bdf8', dark: '#0e1626', glow: '#38bdf8', eye: '#38bdf8', core: '#38bdf8' },
      shadowKing: { body: '#241436', accent: '#a855f7', dark: '#10081c', glow: '#a855f7', eye: '#e9d5ff', core: '#c084fc' },
      chaosMaster:{ body: '#3b1220', accent: '#f43f5e', dark: '#1a060d', glow: '#f43f5e', eye: '#fda4af', core: '#fb7185' },
      frostQueen: { body: '#16324a', accent: '#7dd3fc', dark: '#081826', glow: '#7dd3fc', eye: '#e0f2fe', core: '#bae6fd' },
      ultron:     { body: '#56627a', accent: '#cbd5e1', dark: '#1a1f2b', glow: '#ef4444', eye: '#ff4d4d', core: '#ef4444' },
      loki:       { body: '#1f3d66', accent: '#d4af37', dark: '#0d1a30', glow: '#22c55e', eye: '#bbf7d0', core: '#22c55e' },
      blackorder: { body: '#241a33', accent: '#a855f7', dark: '#0f0a1a', glow: '#a855f7', eye: '#e9d5ff', core: '#a855f7' },
      thanos:     { body: '#3b2a5c', accent: '#facc15', dark: '#180d2a', glow: '#facc15', eye: '#fef08a', core: '#facc15' },
      thanos_final: { body: '#4a1d6e', accent: '#f59e0b', dark: '#1c0a2e', glow: '#f59e0b', eye: '#fde68a', core: '#f59e0b' },
      final_threat: { body: '#3a1466', accent: '#fbbf24', dark: '#160828', glow: '#fbbf24', eye: '#fff2b0', core: '#fbbf24' },
      darkKnight: { body: '#18203a', accent: '#38bdf8', dark: '#080c18', glow: '#38bdf8', eye: '#bae6fd', core: '#38bdf8' },
      doom_prime: { body: '#1b3328', accent: '#86efac', dark: '#0a1712', glow: '#22c55e', eye: '#bbf7d0', core: '#22c55e' },
      kang: { body: '#12304a', accent: '#7dd3fc', dark: '#06131f', glow: '#38bdf8', eye: '#bae6fd', core: '#38bdf8' },
      celestial_omega: { body: '#3a2a6e', accent: '#fde68a', dark: '#170f30', glow: '#fbbf24', eye: '#fff7cc', core: '#fbbf24' }
    }[id] || { body: '#2b3448', accent: '#38bdf8', dark: '#0e1626', glow: '#38bdf8', eye: '#38bdf8', core: '#38bdf8' };
    if (cfg && cfg.bodyCol) pal.body = cfg.bodyCol;
    if (cfg && cfg.coreCol) { pal.core = cfg.coreCol; pal.accent = cfg.coreCol; pal.glow = cfg.coreCol; pal.eye = cfg.coreCol; }

    const rig = buildHumanoid({ body: pal.body, accent: pal.accent, dark: pal.dark, glow: pal.glow, eye: pal.eye, bulk: 1.75, legLen: 1.0, shoulderPad: true, head: '#2a2f3a',
      bodyMetal: 0.85, bodyRough: 0.28, metal: 0.86, rough: 0.24, arm: pal.body, fore: pal.accent, hand: pal.dark, leg: pal.dark, shin: pal.body, boots: pal.accent });
    const J = rig.joints;
    // 거대 흉갑 / 코어
    add(J.torso, 'box', pal.dark, { metal: 0.85, rough: 0.28 }, [0, 0.44, 0.05], [0.94, 0.56, 0.5]);
    add(J.torso, 'sph', pal.core, { em: pal.core, ei: 2.6, noShadow: true }, [0, 0.46, 0.3], [0.36, 0.36, 0.14]);
    add(J.torso, 'tor', '#cbd5e1', { metal: 0.95, rough: 0.18 }, [0, 0.46, 0.3], [0.46, 0.46, 0.46], [Math.PI / 2, 0, 0]);
    add(J.torso, 'box', pal.dark, { metal: 0.85, rough: 0.28 }, [-0.42, 0.62, 0], [0.38, 0.14, 0.5]);
    add(J.torso, 'box', pal.dark, { metal: 0.85, rough: 0.28 }, [0.42, 0.62, 0], [0.38, 0.14, 0.5]);
    // 머리 / 바이저
    add(J.head, 'box', pal.dark, { metal: 0.85, rough: 0.25 }, [0, 0.26, 0], [0.48, 0.3, 0.42]);
    add(J.head, 'box', pal.eye, { em: pal.eye, ei: 2.8, noShadow: true }, [0, 0.24, 0.22], [0.36, 0.06, 0.04]);
    add(J.head, 'cone', pal.accent, { metal: 0.9, rough: 0.22 }, [-0.2, 0.46, 0], [0.1, 0.28, 0.1], [0, 0, 0.35]);
    add(J.head, 'cone', pal.accent, { metal: 0.9, rough: 0.22 }, [0.2, 0.46, 0], [0.1, 0.28, 0.1], [0, 0, -0.35]);
    // 어깨 캐논
    add(J.shoulderL, 'box', pal.dark, { metal: 0.88, rough: 0.24 }, [0, 0.12, 0], [0.5, 0.36, 0.5]);
    add(J.shoulderR, 'box', pal.dark, { metal: 0.88, rough: 0.24 }, [0, 0.12, 0], [0.5, 0.36, 0.5]);
    add(J.shoulderL, 'cyl', pal.dark, { metal: 0.9, rough: 0.22 }, [-0.06, 0.3, 0.24], [0.24, 0.62, 0.24], [Math.PI / 2, 0, 0]);
    add(J.shoulderR, 'cyl', pal.dark, { metal: 0.9, rough: 0.22 }, [0.06, 0.3, 0.24], [0.24, 0.62, 0.24], [Math.PI / 2, 0, 0]);
    add(J.shoulderL, 'cyl', pal.core, { em: pal.core, ei: 1.8, noShadow: true }, [-0.06, 0.3, 0.55], [0.16, 0.06, 0.16], [Math.PI / 2, 0, 0]);
    add(J.shoulderR, 'cyl', pal.core, { em: pal.core, ei: 1.8, noShadow: true }, [0.06, 0.3, 0.55], [0.16, 0.06, 0.16], [Math.PI / 2, 0, 0]);
    // 거대 주먹
    add(J.handL, 'box', pal.dark, { metal: 0.88, rough: 0.24 }, [0, -0.08, 0], [0.34, 0.32, 0.34]);
    add(J.handR, 'box', pal.dark, { metal: 0.88, rough: 0.24 }, [0, -0.08, 0], [0.34, 0.32, 0.34]);
    // 등 추진기
    add(J.torso, 'cone', pal.core, { em: pal.core, ei: 1.8, op: 0.85, noShadow: true }, [-0.2, 0.3, -0.34], [0.16, 0.3, 0.16], [-0.6, 0, 0]);
    add(J.torso, 'cone', pal.core, { em: pal.core, ei: 1.8, op: 0.85, noShadow: true }, [0.2, 0.3, -0.34], [0.16, 0.3, 0.16], [-0.6, 0, 0]);
    if (id === 'shadowKing' || id === 'chaosMaster') {
      add(J.head, 'sph', pal.dark, { metal: 0.3, rough: 0.6 }, [0, 0.3, -0.05], [0.66, 0.6, 0.62]);
      add(J.torso, 'box', pal.dark, { metal: 0.3, rough: 0.6 }, [0, -0.1, -0.36], [1.1, 1.4, 0.08], [0.12, 0, 0]);
    }
    if (id === 'frostQueen') {
      for (let i = -2; i <= 2; i++) add(J.head, 'cone', pal.accent, { em: pal.accent, ei: 0.8, metal: 0.8, rough: 0.2 }, [i * 0.1, 0.46, 0], [0.07, 0.24, 0.07]);
    }
    // [INFINITY WAR] 빌런 보스 고유 실루엣
    if (id === 'loki') {
      // 긴 황금 뿔 투구
      add(J.head, 'cone', pal.accent, { em: pal.accent, ei: 1.1, metal: 0.9, rough: 0.2 }, [-0.26, 0.62, 0], [0.1, 0.54, 0.1], [0, 0, 0.55]);
      add(J.head, 'cone', pal.accent, { em: pal.accent, ei: 1.1, metal: 0.9, rough: 0.2 }, [0.26, 0.62, 0], [0.1, 0.54, 0.1], [0, 0, -0.55]);
      // 마법 망토
      add(J.torso, 'box', pal.dark, { metal: 0.3, rough: 0.6 }, [0, -0.2, -0.36], [1.18, 1.5, 0.08], [0.12, 0, 0]);
    }
    if (id === 'ultron') {
      // 울트론 — 은색 로봇 장갑 + 적색 코어
      add(J.torso, 'box', '#cbd5e1', { metal: 0.95, rough: 0.18 }, [0, 0.44, 0.05], [0.78, 0.4, 0.46]);
      add(J.head, 'sph', pal.body, { metal: 0.95, rough: 0.2 }, [0, 0.3, 0], [0.52, 0.44, 0.48]);
    }
    if (id === 'blackorder') {
      add(J.torso, 'box', pal.dark, { metal: 0.3, rough: 0.5 }, [-0.5, 0.66, 0], [0.5, 0.22, 0.6]);
      add(J.torso, 'box', pal.dark, { metal: 0.3, rough: 0.5 }, [0.5, 0.66, 0], [0.5, 0.22, 0.6]);
    }
    if (id === 'thanos' || id === 'thanos_final' || id === 'final_threat') {
      // 타노스 — 황금 건틀릿 (오른손) + 6보석 슬롯
      add(J.handR, 'box', pal.accent, { em: pal.accent, ei: 0.7, metal: 0.92, rough: 0.2 }, [0, 0.04, 0], [0.4, 0.36, 0.4]);
      const sCols = ['#a855f7', '#3b82f6', '#ef4444', '#22c55e', '#facc15', '#f97316'];
      for (let i = 0; i < 6; i++) {
        add(J.handR, 'sph', sCols[i], { em: sCols[i], ei: 2.4, noShadow: true }, [-0.16 + i * 0.064, 0.12, 0.22], [0.085, 0.085, 0.05]);
      }
    }
    /* ----- STAGE 6~8 · 챕터 6(코스믹 아레나) 보스 고유 실루엣 ----- */
    if (id === 'darkKnight') {
      add(J.head, 'cone', pal.accent, { metal: 0.9, rough: 0.2 }, [-0.22, 0.5, 0], [0.09, 0.36, 0.09], [0, 0, 0.5]);
      add(J.head, 'cone', pal.accent, { metal: 0.9, rough: 0.2 }, [0.22, 0.5, 0], [0.09, 0.36, 0.09], [0, 0, -0.5]);
      add(J.torso, 'box', pal.dark, { metal: 0.3, rough: 0.6 }, [0, -0.2, -0.36], [1.16, 1.5, 0.08], [0.12, 0, 0]);
      add(J.handR, 'box', pal.accent, { em: pal.accent, ei: 1.2, metal: 0.9, rough: 0.2 }, [0, 0.1, 0.1], [0.1, 1.3, 0.16]);
    }
    if (id === 'doom_prime') {
      // 후드 망토 + 철제 가면 + 코스믹 코어
      add(J.head, 'sph', pal.dark, { metal: 0.3, rough: 0.65 }, [0, 0.32, -0.04], [0.66, 0.62, 0.62]);
      add(J.head, 'box', pal.accent, { metal: 0.92, rough: 0.2 }, [0, 0.26, 0.2], [0.36, 0.26, 0.08]);
      add(J.torso, 'box', pal.dark, { metal: 0.3, rough: 0.6 }, [0, -0.2, -0.37], [1.26, 1.62, 0.08], [0.12, 0, 0]);
      add(J.torso, 'sph', pal.core, { em: pal.core, ei: 2.8, noShadow: true }, [0, 0.46, 0.28], [0.24, 0.24, 0.12]);
    }
    if (id === 'kang') {
      // 시간 군주의 뾰족 투구 + 청색 바이저 + 망토 + 시간 고리
      add(J.head, 'cone', pal.accent, { em: pal.accent, ei: 1.0, metal: 0.9, rough: 0.2 }, [0, 0.6, 0], [0.14, 0.36, 0.14]);
      add(J.head, 'box', pal.core, { em: pal.core, ei: 2.6, noShadow: true }, [0, 0.24, 0.22], [0.4, 0.08, 0.04]);
      add(J.torso, 'box', pal.dark, { metal: 0.3, rough: 0.55 }, [0, -0.22, -0.37], [1.22, 1.56, 0.08], [0.12, 0, 0]);
      add(J.torso, 'tor', pal.core, { em: pal.core, ei: 1.8, noShadow: true }, [0, 0.46, 0.3], [0.5, 0.5, 0.12], [Math.PI / 2, 0, 0]);
    }
    if (id === 'celestial_omega') {
      // 셀레스티얼 후광 고리 2겹 + 별 코어 + 어깨 광휘
      for (let i = 0; i < 2; i++) {
        add(J.head, 'tor', pal.accent, { em: pal.accent, ei: 2.0, noShadow: true }, [0, 0.44, -0.12 - i * 0.08], [0.78 + i * 0.24, 0.78 + i * 0.24, 0.05], [Math.PI / 2, 0, 0]);
      }
      add(J.torso, 'sph', pal.core, { em: pal.core, ei: 3.0, noShadow: true }, [0, 0.52, 0.26], [0.3, 0.3, 0.16]);
      add(J.shoulderL, 'sph', pal.accent, { em: pal.accent, ei: 1.6, noShadow: true }, [-0.1, 0.34, 0], [0.2, 0.2, 0.2]);
      add(J.shoulderR, 'sph', pal.accent, { em: pal.accent, ei: 1.6, noShadow: true }, [0.1, 0.34, 0], [0.2, 0.2, 0.2]);
    }
    if (id === 'final_doom') {
      // FINAL DOOM — 압도적 크기의 후드·가면·망토·어깨 갑판·코스믹 코어
      add(J.head, 'sph', pal.dark, { metal: 0.35, rough: 0.6 }, [0, 0.32, -0.05], [0.72, 0.66, 0.66]);
      add(J.head, 'box', pal.accent, { metal: 0.92, rough: 0.2 }, [0, 0.27, 0.21], [0.4, 0.28, 0.1]);
      add(J.head, 'box', pal.core, { em: pal.core, ei: 2.6, noShadow: true }, [0, 0.24, 0.26], [0.3, 0.05, 0.03]);
      add(J.head, 'cone', pal.accent, { metal: 0.9, rough: 0.22 }, [-0.26, 0.56, 0], [0.12, 0.42, 0.12], [0, 0, 0.5]);
      add(J.head, 'cone', pal.accent, { metal: 0.9, rough: 0.22 }, [0.26, 0.56, 0], [0.12, 0.42, 0.12], [0, 0, -0.5]);
      add(J.torso, 'box', pal.dark, { metal: 0.35, rough: 0.58 }, [0, -0.25, -0.4], [1.42, 1.82, 0.09], [0.12, 0, 0]);
      add(J.torso, 'box', pal.accent, { metal: 0.86, rough: 0.24 }, [-0.5, 0.76, 0], [0.46, 0.26, 0.5]);
      add(J.torso, 'box', pal.accent, { metal: 0.86, rough: 0.24 }, [0.5, 0.76, 0], [0.46, 0.26, 0.5]);
      add(J.torso, 'cone', pal.core, { em: pal.core, ei: 2.0, noShadow: true }, [-0.52, 0.94, 0], [0.1, 0.26, 0.1]);
      add(J.torso, 'cone', pal.core, { em: pal.core, ei: 2.0, noShadow: true }, [0.52, 0.94, 0], [0.1, 0.26, 0.1]);
      add(J.torso, 'sph', pal.core, { em: pal.core, ei: 3.0, noShadow: true }, [0, 0.46, 0.32], [0.34, 0.34, 0.14]);
      add(J.torso, 'tor', '#e2e8f0', { metal: 0.95, rough: 0.18 }, [0, 0.46, 0.32], [0.5, 0.5, 0.5], [Math.PI / 2, 0, 0]);
      // 양손 둠 건틀릿 + 차원 구체
      add(J.handL, 'box', pal.accent, { metal: 0.9, rough: 0.2 }, [0, -0.05, 0], [0.42, 0.36, 0.42]);
      add(J.handR, 'box', pal.accent, { metal: 0.9, rough: 0.2 }, [0, -0.05, 0], [0.42, 0.36, 0.42]);
      add(J.torso, 'tor', pal.core, { em: pal.core, ei: 1.6, op: 0.55, noShadow: true }, [0, 0.1, -0.3], [1.5, 1.5, 0.06], [Math.PI / 2, 0, 0]);
    }
    rig.root.scale.setScalar(2.15 * (id === 'final_doom' ? 1.34 : id === 'celestial_omega' ? 1.1 : id === 'kang' ? 1.07 : id === 'doom_prime' ? 1.06 : (id === 'thanos_final' || id === 'final_threat') ? 1.08 : (id === 'thanos' || id === 'blackorder') ? 1.04 : 1));
    rig.kind = 'boss'; rig.bossId = id; rig.isBoss = true;
    rig.baseHipsY = J.hips.position.y;
    return rig;
  }

  function buildBotModel() {
    const root = new T.Group();
    const body = pivot(root, 0, 0.9, 0);
    add(body, 'sph', '#1f6f4a', { metal: 0.8, rough: 0.25 }, [0, 0, 0], [0.45, 0.45, 0.45]);
    add(body, 'sph', '#7dffb0', { em: '#7dffb0', ei: 2.4, noShadow: true }, [0, 0, 0.2], [0.2, 0.2, 0.14]);
    add(body, 'tor', '#6d28d9', { metal: 0.9, rough: 0.2 }, [0, 0, 0], [0.7, 0.7, 0.7], [Math.PI / 2, 0, 0]);
    return { root: root, joints: { body: body, torso: body, hips: body }, kind: 'bot', height: 1.2, glow: '#7dffb0', baseHipsY: 0.9 };
  }

  function createRig(kind, id, opts) {
    opts = opts || {};
    if (kind === 'hero') return buildHeroModel(id);
    if (kind === 'enemy') return buildEnemyModel(id, opts);
    if (kind === 'boss') return buildBossModel(id, opts.cfg);
    if (kind === 'bot') return buildBotModel();
    return buildHeroModel('mymanman');
  }

  /* =================================================================
   * 절차 애니메이션
   * st = { anim, time, animT, animDur, moving, runSpeed, ultT, ultPhase, enraged, rageMode, guard, deadT, isActive }
   * ================================================================= */
  function animate(rig, st) {
    if (!rig || !rig.joints) return;
    const J = rig.joints;
    const t = st.time || 0;
    const anim = st.anim || 'IDLE';
    const isHulk = !!rig.isHulk;
    const isBoss = !!rig.isBoss;
    const animT = st.animT || 0, animDur = st.animDur || 0.4;
    const p = animDur > 0 ? Math.min(1, animT / animDur) : 0;
    const heroId = rig.heroId || rig.bossId || rig.enemyType || '';

    // --- 기준 포즈 리셋 ---
    let hipsY = rig.baseHipsY || 0.94;
    let lean = 0, twist = 0, headX = 0, headY = 0;
    let armLx = 0, armLz = 0.08, armRx = 0, armRz = -0.08;
    let elbL = -0.12, elbR = -0.12;
    let legLx = 0, legRx = 0, knL = 0, knR = 0;
    let bobY = 0;

    const idleSpeed = isHulk ? 1.15 : (rig.heroId === 'visionx' ? 1.9 : 1.6);
    const br = Math.sin(t * idleSpeed);

    if (anim === 'DEATH') {
      lean = -1.2 * Math.min(1, animT * 2.2);
      armLx = 0.6; armRx = 0.6; legLx = 0.3; legRx = -0.2;
      hipsY = (rig.baseHipsY || 0.94) * 0.55;
      applyPose(rig, { hipsY: hipsY, lean: lean, twist: 0, headX: 0.4, headY: 0, armLx: armLx, armLz: 0.9, armRx: armRx, armRz: -0.9, elbL: -0.3, elbR: -0.3, legLx: legLx, legRx: legRx, knL: 0.5, knR: 0.3, bobY: 0, rootTilt: -1.25 * Math.min(1, animT * 2.2) });
      return;
    }

    // 대기 / 걷기 / 달리기
    if (anim === 'IDLE' || anim === 'RUN' || anim === 'JUMP' || anim === 'GUARD') {
      bobY = br * (isHulk ? 0.03 : 0.018);
      armLz = 0.1 + br * 0.02; armRz = -0.1 - br * 0.02;
      legLx = 0; legRx = 0;
      if (anim === 'RUN' || anim === 'WALK') {
        const sp = st.runSpeed || 1;
        const w = (isHulk ? 6.2 : 10.5) * (0.75 + 0.25 * Math.min(1.4, sp));
        const cyc = t * w;
        const amp = isHulk ? 0.62 : 0.72;
        legLx = Math.sin(cyc) * amp; legRx = -Math.sin(cyc) * amp;
        knL = Math.max(0, Math.sin(cyc + 1.2)) * (isHulk ? 0.7 : 0.9);
        knR = Math.max(0, Math.sin(cyc + Math.PI + 1.2)) * (isHulk ? 0.7 : 0.9);
        armLx = -Math.sin(cyc) * amp * 0.8; armRx = Math.sin(cyc) * amp * 0.8;
        elbL = -0.45; elbR = -0.45;
        lean = isHulk ? 0.24 : 0.18;
        bobY = Math.abs(Math.sin(cyc)) * (isHulk ? 0.085 : 0.055);
        twist = Math.sin(cyc) * 0.08;
      }
      if (anim === 'JUMP') {
        legLx = -0.55; legRx = -0.45; knL = 1.0; knR = 0.95; armLx = -2.1; armRx = -2.1; armLz = 0.4; armRz = -0.4; lean = 0.1;
      }
      if (anim === 'GUARD' || st.guard) {
        armLx = -1.35; armLz = 0.15; elbL = -0.9; legLx = -0.25; legRx = 0.2; knL = 0.4; knR = 0.3; lean = 0.08;
      }
      // 고유 idle
      if (anim === 'IDLE') {
        if (rig.heroId === 'hulkman') {
          armLx = 0.06 + br * 0.05; armRx = 0.06 + br * 0.05; armLz = 0.42 + br * 0.05; armRz = -0.42 - br * 0.05; elbL = -0.35; elbR = -0.35;
          headX = 0.04 + br * 0.03; lean = 0.08 + br * 0.025;
        } else if (rig.heroId === 'thor') {
          armRx = -0.35 + br * 0.04; armRz = -0.24; elbR = -0.9; headX = 0.02;
        } else if (rig.heroId === 'doctorstrange') {
          armLx = -0.95 + br * 0.03; armLz = 0.32; elbL = -0.5; armRx = -0.95 + br * 0.03; armRz = -0.32; elbR = -0.5; headX = 0.03;
        } else if (rig.heroId === 'irondoom') {
          armRx = -0.22; armRz = -0.3; elbR = -0.7; headX = 0.06 + br * 0.03; armLz = 0.2;
        } else if (rig.heroId === 'visionx') {
          armLz = 0.32 + br * 0.06; armRz = -0.32 - br * 0.06; armLx = 0.08; armRx = 0.08;
        } else if (rig.heroId === 'captain') {
          armLx = -0.32; armLz = 0.28; elbL = -0.85; headX = 0.02;
        } else if (rig.heroId === 'mymanman') {
          armLz = 0.2 + br * 0.03; armRz = -0.2 - br * 0.03;
        } else if (rig.enemyType === 'sorcerer') {
          armRx = -0.55; armRz = -0.2; elbR = -0.65; armLx = -0.2; armLz = 0.3;
        } else if (rig.enemyType === 'drone') {
          bobY = Math.sin(t * 3.4) * 0.12;
        } else if (isBoss) {
          armLx = 0.18; armRx = 0.18; armLz = 0.42; armRz = -0.42; elbL = -0.4; elbR = -0.4; headX = 0.03 + br * 0.02; lean = 0.05;
        }
        if (st.rageMode) { bobY += Math.abs(Math.sin(t * 9)) * 0.02; armLz += 0.15; armRz -= 0.15; }
      }
    } else if (anim === 'ATTACK' || anim === 'SKILL') {
      // 공격: p 0..1 (windup→strike→recover)
      const big = anim === 'SKILL';
      if (rig.heroId === 'hulkman') {
        // 양손 내려찍기
        const wind = p < 0.32 ? p / 0.32 : p < 0.62 ? 1 - (p - 0.32) / 0.30 * 1.9 : -0.9 + (p - 0.62) / 0.38 * 0.9;
        armLx = -2.5 * Math.max(-0.6, wind); armRx = -2.5 * Math.max(-0.6, wind);
        armLz = 0.2; armRz = -0.2; elbL = -0.35; elbR = -0.35;
        lean = 0.08 + (p > 0.32 ? 0.42 : -0.12);
        hipsY = rig.baseHipsY - (p > 0.32 ? 0.2 : 0.02) + Math.max(0, (p - 0.32)) * 0.2;
        legLx = -0.35; legRx = 0.3; knL = 0.55; knR = 0.5;
      } else if (rig.heroId === 'doctorstrange') {
        // 양손 모션(모았다가) → 오렌지 마법 에너지 발사
        const wind = p < 0.3 ? p / 0.3 : p < 0.6 ? 1 : Math.max(0, 1 - (p - 0.6) / 0.25);
        const thrust = p >= 0.3 ? Math.min(1, (p - 0.3) / 0.25) : 0;
        armLx = -1.15 - thrust * 0.55; armLz = 0.42 - thrust * 0.32; elbL = -0.9 * wind - 0.1;
        armRx = -1.15 - thrust * 0.55; armRz = -0.42 + thrust * 0.32; elbR = -0.9 * wind - 0.1;
        twist = -0.12 * wind + 0.2 * thrust; lean = 0.05 + 0.08 * thrust; headX = 0.02;
        legLx = -0.22; legRx = 0.22; bobY = big ? 0.05 * Math.sin(p * Math.PI) : 0;
      } else if (rig.heroId === 'visionx' || rig.heroId === 'irondoom' || rig.heroId === 'mymanman' || rig.heroId === 'thor' || rig.heroId === 'captain') {
        const strike = p < 0.3 ? -0.7 * (p / 0.3) : p < 0.65 ? -1.65 : -1.65 + (p - 0.65) / 0.35 * 1.65;
        if (rig.heroId === 'thor') {
          armRx = p < 0.42 ? -2.7 * (p / 0.42) : p < 0.68 ? -2.7 + ((p - 0.42) / 0.26) * 3.1 : 0.4 - (p - 0.68) / 0.32 * 0.4;
          armRz = -0.1; elbR = -0.2; lean = p > 0.42 ? 0.3 : -0.1; twist = p > 0.42 ? 0.25 : -0.15;
          armLx = -0.3; armLz = 0.3; legLx = -0.25; legRx = 0.25;
        } else if (rig.heroId === 'captain') {
          armLx = strike; armLz = 0.15; elbL = -0.25; twist = p < 0.3 ? -0.25 : 0.3; lean = 0.12;
          armRx = -0.2; legLx = -0.3; legRx = 0.25; knL = 0.3;
        } else if (rig.heroId === 'irondoom') {
          armRx = strike - 0.2; armRz = -0.15; elbR = -0.25; armLx = strike * 0.5; armLz = 0.25; elbL = -0.3; twist = 0.12;
        } else {
          armRx = strike; armRz = -0.08; elbR = -0.1; armLx = strike * 0.75; armLz = 0.14; elbL = -0.25; lean = 0.05; headX = 0.02;
        }
        if (big) { bobY = 0.06 * Math.sin(p * Math.PI); lean += 0.06; }
      } else if (isBoss) {
        // 보스: 팔 강타
        armRx = p < 0.35 ? -2.4 * (p / 0.35) : p < 0.65 ? -2.4 + ((p - 0.35) / 0.3) * 2.9 : 0.5;
        armRz = -0.15; elbR = -0.3; lean = p > 0.35 ? 0.25 : -0.12; twist = p > 0.35 ? 0.25 : -0.2;
        armLx = -0.2; armLz = 0.3; legLx = -0.2; legRx = 0.2;
      } else if (rig.enemyType === 'gunner' || rig.enemyType === 'sorcerer') {
        armRx = -1.4; armRz = -0.05; elbR = -0.1; lean = 0.03; bobY = p < 0.4 ? 0 : 0.04;
      } else {
        // 근접 적: 한손 휘두르기
        armRx = p < 0.35 ? -1.9 * (p / 0.35) : p < 0.65 ? -1.9 + ((p - 0.35) / 0.3) * 2.6 : 0.7 - (p - 0.65) / 0.35 * 0.7;
        armRz = -0.1; elbR = -0.3; lean = p > 0.35 ? 0.22 : -0.08; twist = p > 0.35 ? 0.25 : -0.15;
        armLx = -0.3; armLz = 0.3; legLx = -0.25; legRx = 0.25;
      }
    } else if (anim === 'HIT') {
      lean = -0.36; headX = -0.25; armLx = -0.5; armRx = -0.5; armLz = 0.5; armRz = -0.5; legLx = 0.2; legRx = -0.15; twist = 0.12 * Math.sin(animT * 30);
    } else if (anim === 'DODGE') {
      lean = 0.55; legLx = -0.7; legRx = 0.5; knL = 0.9; knR = 0.7; armLx = 0.5; armRx = 0.5; armLz = 0.3; armRz = -0.3; hipsY = (rig.baseHipsY || 0.94) * 0.86; bobY = -0.05;
    } else if (anim === 'ULTIMATE') {
      const ut = st.ultT != null ? st.ultT : animT;
      const dur = st.ultDur || 2.2;
      const charge = Math.min(1, ut / 0.34);
      const after = Math.max(0, ut - 0.34);
      if (rig.heroId === 'hulkman') {
        // 도약 → 대지 강타 → 함성
        if (ut < 0.34) { hipsY = rig.baseHipsY - 0.22 * charge; armLx = 0.7 * charge; armRx = 0.7 * charge; armLz = 0.5; armRz = -0.5; lean = 0.35; legLx = -0.5; legRx = -0.5; knL = 1.0; knR = 1.0; }
        else if (ut < 1.0) { armLx = -2.8; armRx = -2.8; armLz = 0.12; armRz = -0.12; elbL = -0.3; elbR = -0.3; lean = -0.15; legLx = -0.5; legRx = -0.4; knL = 1.0; knR = 0.9; }
        else if (ut < 1.45) { const q = (ut - 1.0) / 0.45; armLx = 0.35; armRx = 0.35; armLz = 0.1; armRz = -0.1; elbL = -0.1; elbR = -0.1; lean = 0.55 * (1 - q * 0.3); hipsY = rig.baseHipsY - 0.24; legLx = -0.45; legRx = 0.35; knL = 0.85; knR = 0.75; }
        else { const q = (ut - 1.45) / Math.max(0.2, dur - 1.45); armLx = -0.3 - q * 0.9; armRx = -0.3 - q * 0.9; armLz = 0.5 + q * 0.4; armRz = -0.5 - q * 0.4; elbL = -0.2; elbR = -0.2; lean = -0.18 * q; headX = -0.25 * q; twist = Math.sin(ut * 26) * 0.04; }
      } else if (rig.heroId === 'doctorstrange') {
        // 아가모토의 눈: 양손을 모아 충전 → 양팔을 크게 벌려 시간 마법진 전개
        if (ut < 0.34) { armLx = -1.2 - charge * 0.3; armRx = -1.2 - charge * 0.3; armLz = 0.34; armRz = -0.34; elbL = -0.7; elbR = -0.7; headX = -0.18 * charge; lean = -0.08 * charge; legLx = -0.2; legRx = 0.2; }
        else { const q = Math.min(1, after / 0.5); armLx = -2.55; armRx = -2.55; armLz = 0.55 + Math.sin(ut * 5) * 0.08; armRz = -0.55 - Math.sin(ut * 5) * 0.08; elbL = -0.12; elbR = -0.12; headX = -0.26; lean = -0.12; bobY = 0.16 * q; twist = Math.sin(ut * 3) * 0.1; legLx = -0.15; legRx = 0.15; }
      } else if (rig.heroId === 'visionx') {
        // 이마 코어 / 양손 에너지 충전 → 거대 레이저 빔
        if (ut < 0.34) { armLx = -1.1 - charge * 0.3; armRx = -1.1 - charge * 0.3; armLz = 0.5 - charge * 0.35; armRz = -0.5 + charge * 0.35; elbL = -0.5; elbR = -0.5; headX = -0.22 * charge; lean = -0.12 * charge; }
        else { const q = Math.min(1, after / 0.5); armLx = -1.62; armRx = -1.62; armLz = 0.12; armRz = -0.12; elbL = -0.05; elbR = -0.05; headX = -0.12; lean = 0.1 * q; bobY = 0.12; legLx = -0.15; legRx = 0.15; }
      } else if (rig.heroId === 'irondoom') {
        // 룬 마법진 전개 → 융합 구체 → 광역 폭발
        if (ut < 0.34) { armLx = -1.3 - charge * 0.6; armRx = -1.3 - charge * 0.6; armLz = 0.35; armRz = -0.35; elbL = -0.4; elbR = -0.4; headX = -0.2 * charge; lean = -0.1 * charge; }
        else { const q = Math.min(1, after / 0.55); armLx = -2.45 - q * 0.3; armRx = -2.45 - q * 0.3; armLz = 0.22; armRz = -0.22; elbL = -0.15; elbR = -0.15; headX = -0.3; lean = -0.14; bobY = 0.16 * q; twist = Math.sin(ut * 4) * 0.1; }
      } else if (rig.heroId === 'mymanman') {
        if (ut < 0.34) { armLx = -0.5; armRx = -0.5; armLz = 0.5; armRz = -0.5; elbL = -1.1; elbR = -1.1; lean = -0.12; hipsY = rig.baseHipsY - 0.08 * charge; }
        else { armLx = -1.5; armRx = -1.5; armLz = 0.08; armRz = -0.08; elbL = -0.08; elbR = -0.08; lean = 0.14; legLx = -0.25; legRx = 0.25; bobY = 0.12; }
      } else if (rig.heroId === 'captain') {
        if (ut < 0.34) { armLx = -1.2; armLz = 0.3; elbL = -0.9; armRx = -0.3; twist = -0.3; legLx = -0.3; legRx = 0.3; }
        else { const sw = Math.sin(after * 10); armLx = -1.5 + sw * 0.3; armLz = 0.2; elbL = -0.2; armRx = -0.6 - sw * 0.4; twist = sw * 0.7; lean = 0.1; bobY = 0.08 + Math.abs(sw) * 0.05; legLx = -0.3; legRx = 0.3; knL = 0.4; }
      } else if (rig.heroId === 'thor') {
        if (ut < 0.34) { armRx = -2.9; armRz = -0.1; elbR = -0.2; armLx = -0.4; armLz = 0.3; lean = -0.15; }
        else { const q = (after % 0.3) / 0.3; armRx = -2.7 + q * 2.6; armRz = -0.1; elbR = -0.15; armLx = -0.4; armLz = 0.3; lean = 0.15 + q * 0.2; twist = 0.15 - q * 0.3; bobY = 0.1; }
      } else {
        armRx = -1.8; armLx = -1.2; lean = 0.1; bobY = 0.08;
      }
    }

    applyPose(rig, { hipsY: hipsY, lean: lean, twist: twist, headX: headX, headY: headY, armLx: armLx, armLz: armLz, armRx: armRx, armRz: armRz, elbL: elbL, elbR: elbR, legLx: legLx, legRx: legRx, knL: knL, knR: knR, bobY: bobY, rootTilt: 0 });

    // 부가 파츠 애니메이션
    if (rig.halo) { rig.halo.rotation.y = t * 1.2; rig.halo.position.y = 0.16 + Math.sin(t * 2) * 0.04; }
    if (rig.magicRings) {
      const actingRing = (anim === 'ATTACK' || anim === 'SKILL' || anim === 'ULTIMATE') ? 0.28 : 0;
      rig.magicRings.forEach(function (r, i) { r.rotation.z = t * (i ? -2.8 : 2.8); r.scale.setScalar(1 + Math.sin(t * 5 + i) * 0.07 + actingRing); });
    }
    if (rig.mysticHalo) { rig.mysticHalo.rotation.y = t * 1.4; rig.mysticHalo.position.y = 0.08 + Math.sin(t * 2.2) * 0.03; }
    if (rig.mysticOrbs) { rig.mysticOrbs.children.forEach(function (o, i) { const a = o.userData.a + t * 1.2; o.position.set(Math.cos(a) * 0.62, Math.sin(a * 2 + i) * 0.12, Math.sin(a) * 0.62); }); }
    if (rig.rotors) rig.rotors.forEach(function (r, i) { r.rotation.y = t * (40 + i * 3); });
    if (rig.flames) {
      const fl = 0.85 + Math.sin(t * 31) * 0.12;
      rig.joints.kneeL.children.forEach(function (c) { if (c.material && c.material.emissiveIntensity) c.scale.y = 0.24 * fl; });
    }
    if (rig.orb) {
      const pulse = 1 + Math.sin(t * 4) * 0.06 + (st.rageMode ? 0.12 : 0);
      rig.orb.scale.setScalar(pulse);
    }
    // 전체 발광 강도(분노 모드 / 피격)
    if (rig.glowMats) rig.glowMats.forEach(function (m) { m.emissiveIntensity = (rig.glowBase || 1.6) * (st.rageMode ? 1.7 : 1) + (st.hitFlash > 0 ? 1.5 : 0); });
  }

  function applyPose(rig, q) {
    const J = rig.joints;
    if (!J || !J.hips) return;
    if (J.hips) J.hips.position.y = q.hipsY + q.bobY;
    if (J.torso) { J.torso.rotation.x = q.lean; J.torso.rotation.y = q.twist; }
    if (J.head) { J.head.rotation.x = q.headX; J.head.rotation.y = q.headY; }
    if (J.armL || J.shoulderL) { const a = J.shoulderL || J.armL; a.rotation.x = q.armLx; a.rotation.z = q.armLz; }
    if (J.armR || J.shoulderR) { const a = J.shoulderR || J.armR; a.rotation.x = q.armRx; a.rotation.z = q.armRz; }
    if (J.elbowL) J.elbowL.rotation.x = q.elbL;
    if (J.elbowR) J.elbowR.rotation.x = q.elbR;
    if (J.legL) { J.legL.rotation.x = q.legLx; J.legL.rotation.z = 0; }
    if (J.legR) { J.legR.rotation.x = q.legRx; J.legR.rotation.z = 0; }
    if (J.kneeL) J.kneeL.rotation.x = q.knL;
    if (J.kneeR) J.kneeR.rotation.x = q.knR;
    if (rig.root) {
      rig.root.rotation.x = q.rootTilt || 0;
      if (rig.halo) { /* halo own anim */ }
    }
  }

  /* =================================================================
   * 영웅 선택 3D 미리보기 (THREE) — gl3d.js 가 우선 사용
   * ================================================================= */
  function mountPreview(canvas, opts) {
    opts = opts || {};
    // [v3.2] WebGL 미지원 기기에서는 THREE.WebGLRenderer 생성 전에 감지해 콘솔 에러 없이 2D 폴백으로 넘긴다
    try {
      const probe = document.createElement('canvas');
      const g = probe.getContext('webgl2') || probe.getContext('webgl') || probe.getContext('experimental-webgl');
      if (!g) return null;
    } catch (e) { return null; }
    let renderer;
    try {
      renderer = new T.WebGLRenderer({ canvas: canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
    } catch (e) { return null; }
    if (!renderer) return null;
    renderer.setClearColor(0x000000, 0);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    if ('outputColorSpace' in renderer) renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;

    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(40, 1, 0.1, 80);
    const camRig = new T.Group(); scene.add(camRig);
    const rim = new T.PointLight(0x66ccff, 30, 14); rim.position.set(-3, 2.5, -2); scene.add(rim);
    const key = new T.DirectionalLight(0xfff0dd, 2.4); key.position.set(3.5, 6, 4.5); key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024); key.shadow.camera.left = -4; key.shadow.camera.right = 4; key.shadow.camera.top = 4; key.shadow.camera.bottom = -4;
    scene.add(key); scene.add(key.target);
    const hemi = new T.HemisphereLight(0x88aaff, 0x221a2a, 0.65); scene.add(hemi);
    const front = new T.PointLight(0xffffff, 14, 12); front.position.set(0, 2, 4); scene.add(front);

    // 플랫폼
    const plat = new T.Mesh(new T.CylinderGeometry(1.5, 1.65, 0.14, 40), mat('#0c1526', { metal: 0.3, rough: 0.7 }));
    plat.position.y = -0.07; plat.receiveShadow = true; scene.add(plat);
    const glowRing = new T.Mesh(new T.TorusGeometry(1.42, 0.03, 8, 60), mat('#5fe6ff', { em: '#5fe6ff', ei: 1.4, metal: 0.4, rough: 0.3 }));
    glowRing.rotation.x = Math.PI / 2; glowRing.position.y = 0.02; scene.add(glowRing);

    const ctl = {
      canvas: canvas, heroId: opts.heroId || 'mymanman', tier: opts.tier || 0, quality: opts.quality || 'high',
      spin: -0.35, autoSpin: true, vel: 0, dragging: false, lastX: 0, time: 0, active: false, raf: null, webgl: true, lastTs: 0, W: 0, H: 0, three: true
    };
    let rig = null;
    function refresh() {
      if (rig) { scene.remove(rig.root); disposeRig(rig); }
      rig = createRig('hero', ctl.heroId);
      rig.root.position.y = 0.04 + (rig.hover || 0);
      scene.add(rig.root);
      const cfg = global.GAME_DATA && global.GAME_DATA.HEROES_DB[ctl.heroId];
      const gc = (cfg && cfg.glow) || '#7fe3ff';
      glowRing.material.color.set(gc); glowRing.material.emissive.set(gc);
      rim.color.set(gc);
      ctl.spin = -0.35; ctl.vel = 0;
    }
    ctl.resize = function () {
      const W = Math.max(120, canvas.clientWidth || opts.width || 320);
      const H = Math.max(120, canvas.clientHeight || opts.height || 320);
      const q = ctl.quality;
      const dpr = Math.min(global.devicePixelRatio || 1, q === 'high' ? 2 : q === 'medium' ? 1.5 : 1);
      renderer.setPixelRatio(dpr);
      renderer.setSize(W, H, false);
      camera.aspect = W / H; camera.updateProjectionMatrix();
      ctl.W = W; ctl.H = H;
    };
    ctl.render = function () {
      if (!ctl.W) ctl.resize();
      const aspect = ctl.W / Math.max(1, ctl.H);
      const isHulk = rig && rig.isHulk;
      const dist = (aspect < 0.9 ? 4.9 : 4.1) * (isHulk ? 1.42 : 1);
      camera.position.set(0, isHulk ? 1.85 : 1.3, dist);
      camera.lookAt(0, isHulk ? 1.38 : 1.02, 0);
      if (rig) {
        rig.root.rotation.y = ctl.spin;
        animate(rig, { anim: 'IDLE', time: ctl.time, animT: 0, animDur: 1, cageFail: false });
      }
      renderer.render(scene, camera);
    };
    function loop(ts) {
      if (!ctl.active) { ctl.raf = null; return; }
      ctl.raf = requestAnimationFrame(loop);
      if (!ctl.lastTs) ctl.lastTs = ts;
      let dt = (ts - ctl.lastTs) / 1000; ctl.lastTs = ts;
      if (dt > 0.06) dt = 0.06;
      ctl.time += dt;
      if (ctl.dragging) { ctl.spin += ctl.vel; ctl.vel *= 0.8; }
      else if (Math.abs(ctl.vel) > 0.0008) { ctl.spin += ctl.vel; ctl.vel *= 0.94; }
      else if (ctl.autoSpin) ctl.spin += dt * 0.55;
      ctl.render();
    }
    ctl.start = function () { if (ctl.active) return; ctl.active = true; ctl.lastTs = 0; ctl.resize(); if (!ctl.raf) ctl.raf = requestAnimationFrame(loop); };
    ctl.stop = function () { ctl.active = false; if (ctl.raf) { cancelAnimationFrame(ctl.raf); ctl.raf = null; } };
    ctl.setHero = function (id, tier) { ctl.heroId = id; ctl.tier = tier || 0; refresh(); if (ctl.active) ctl.render(); };
    ctl.setQuality = function (q) { ctl.quality = q || 'high'; renderer.shadowMap.enabled = ctl.quality !== 'low'; ctl.resize(); };
    ctl.resetView = function () { ctl.spin = -0.35; ctl.vel = 0; };
    ctl.dispose = function () { ctl.stop(); if (rig) { scene.remove(rig.root); disposeRig(rig); } try { renderer.dispose(); } catch (e) {} };

    canvas.style.touchAction = 'pan-y';
    canvas.addEventListener('pointerdown', function (ev) {
      if (!ctl.active) ctl.start();
      ctl.dragging = true; ctl.lastX = ev.clientX; ctl.vel = 0;
      try { canvas.setPointerCapture(ev.pointerId); } catch (e) {}
      ev.stopPropagation();
    });
    canvas.addEventListener('pointermove', function (ev) {
      if (!ctl.dragging) return;
      const dx = ev.clientX - ctl.lastX; ctl.lastX = ev.clientX;
      ctl.vel = dx * 0.012; ctl.spin += ctl.vel; ev.preventDefault();
    });
    function endDrag() { ctl.dragging = false; }
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);

    refresh();
    return ctl;
  }

  function disposeRig(rig) {
    if (!rig) return;
    rig.root.traverse(function (o) { /* 지오메트리/머티리얼은 공유 캐시이므로 해제하지 않음 */ });
  }

  global.Hero3D = {
    createRig: createRig, animate: animate, mountPreview: mountPreview, disposeRig: disposeRig,
    mat: mat, geo: geo, add: add, pivot: pivot, HERO_PALETTES: HERO_PALETTES, hoverOf: function (rig) { return rig && rig.hover ? rig.hover : 0; }
  };
})(window);
