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
      case 'octa': g = new T.OctahedronGeometry(0.5, 0); break;
      case 'ringFlat': g = new T.RingGeometry(0.62, 1, 40); break;
      case 'dodeca': g = new T.DodecahedronGeometry(0.5, 0); break;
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
    jeangrey:  { body: '#e11d48', accent: '#f97316', dark: '#4c0519', glow: '#ffb347', eye: '#fff1d6', metal: 0.25, rough: 0.45, bodyMetal: 0.2, bodyRough: 0.5 },
    /* ----- v5.0 EVENT HERO: SPIDER-MAN ----- */
    spiderman: { body: '#dc2626', accent: '#1d4ed8', dark: '#450a0a', glow: '#ff5c5c', eye: '#ffffff', metal: 0.18, rough: 0.42, bodyMetal: 0.14, bodyRough: 0.44 },
    /* ----- v7.12 NEW HERO: QUANTUM ANT (antman) — 은빛-크림슨 나노 곤충형 슈트 ----- */
    antman: { body: '#a31622', accent: '#9fb0c4', dark: '#3a0d12', glow: '#6ee7ff', eye: '#dffaff', metal: 0.72, rough: 0.3, bodyMetal: 0.72, bodyRough: 0.3 }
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

    // [v4.0] 입체감 강화 — 복부·흉갑 측판·등판·관절 캡·손가락·턱/눈썹 디테일
    add(torso, 'cyl', o.dark || o.body, bodyOpt, [0, 0.17, 0], [0.36 * b, 0.16, 0.24 * b]);
    add(torso, 'box', o.accent || o.body, accOpt, [-0.27 * b, 0.36, 0.01], [0.07, 0.28, 0.26 * b]);
    add(torso, 'box', o.accent || o.body, accOpt, [0.27 * b, 0.36, 0.01], [0.07, 0.28, 0.26 * b]);
    add(torso, 'box', o.dark || o.body, bodyOpt, [0, 0.42, -0.14 * b], [0.42 * b, 0.38, 0.06]);
    add(torso, 'cyl', o.accent || o.body, accOpt, [0, 0.60, 0], [0.28 * b, 0.06, 0.22 * b]);
    ['L', 'R'].forEach(function (s) {
      const sgn = s === 'L' ? -1 : 1;
      add(J['shoulder' + s], 'sph', o.dark || o.body, accOpt, [sgn * 0.02, -0.33, 0], [0.13 * b, 0.13 * b, 0.13 * b]);
      add(J['elbow' + s], 'sph', o.accent || o.body, accOpt, [0, 0, 0], [0.12 * b, 0.12 * b, 0.12 * b]);
      add(J['hand' + s], 'box', o.hand || o.dark || o.body, accOpt, [sgn * 0.02, -0.05, 0.03], [0.13 * b, 0.10 * b, 0.11 * b]);
      add(J['hand' + s], 'box', o.hand || o.dark || o.body, accOpt, [sgn * 0.08, -0.02, 0.05], [0.055 * b, 0.08 * b, 0.075 * b]);
      add(J['knee' + s], 'sph', o.accent || o.dark || o.body, accOpt, [0, 0, 0.02], [0.14 * b, 0.13 * b, 0.14 * b]);
      add(J['leg' + s], 'box', o.accent || o.dark || o.body, accOpt, [sgn * 0.01, -0.11, 0.07], [0.14 * b, 0.16, 0.06]);
    });
    // 목 / 머리
    add(torso, 'cyl', o.dark || o.body, bodyOpt, [0, 0.68, 0], [0.14, 0.12, 0.14]);
    const head = pivot(torso, 0, 0.72, 0); J.head = head;
    const headC = o.head || o.skin || o.body;
    add(head, 'sph', headC, bodyOpt, [0, 0.15, 0], [0.36, 0.38, 0.34]);
    add(head, 'box', headC, bodyOpt, [0, 0.07, 0.07], [0.22, 0.15, 0.20]);
    add(head, 'box', o.dark || headC, bodyOpt, [0, 0.20, 0.145], [0.25, 0.045, 0.04]);
    // 눈
    const eyeC = o.eye || o.glow || '#ffffff';
    add(head, 'sph', eyeC, { em: eyeC, ei: 1.6, metal: 0.1, rough: 0.2, noShadow: true }, [-0.075, 0.17, 0.155], [0.055, 0.045, 0.03]);
    add(head, 'sph', eyeC, { em: eyeC, ei: 1.6, metal: 0.1, rough: 0.2, noShadow: true }, [0.075, 0.17, 0.155], [0.055, 0.045, 0.03]);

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
      rig.hover = 0.1;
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
    } else if (heroId === 'spiderman') {
      // [v5.0] 스파이더맨 — 레드/블루 슈트 + 검은 웹 패턴 + 화이트 아이 렌즈 + 웹 슈터
      rig = buildHumanoid({ body: P.body, accent: P.accent, dark: P.dark, glow: P.glow, eye: P.eye, bulk: 0.94, head: '#dc2626',
        bodyMetal: 0.14, bodyRough: 0.42, metal: 0.18, rough: 0.4, arm: '#dc2626', fore: '#1d4ed8', hand: '#dc2626', leg: '#1d4ed8', shin: '#dc2626', boots: '#1d4ed8' });
      const J = rig.joints;
      // 검은 거미줄 패턴 (가슴·배)
      add(J.torso, 'box', '#111827', { metal: 0.1, rough: 0.6 }, [0, 0.44, 0.165], [0.3, 0.03, 0.02]);
      add(J.torso, 'box', '#111827', { metal: 0.1, rough: 0.6 }, [0, 0.34, 0.165], [0.36, 0.03, 0.02]);
      add(J.torso, 'box', '#111827', { metal: 0.1, rough: 0.6 }, [0, 0.24, 0.165], [0.3, 0.03, 0.02]);
      add(J.torso, 'box', '#111827', { metal: 0.1, rough: 0.6 }, [0, 0.42, 0.17], [0.035, 0.32, 0.02]);
      // 가슴 거미 엠블럼
      add(J.torso, 'sph', '#111827', { metal: 0.2, rough: 0.5 }, [0, 0.42, 0.18], [0.1, 0.13, 0.03]);
      // 마스크 — 화이트 아이 렌즈 2개 (검은 테두리)
      add(J.head, 'box', '#111827', { metal: 0.1, rough: 0.6 }, [-0.1, 0.19, 0.155], [0.14, 0.11, 0.03], [0, 0, -0.28]);
      add(J.head, 'box', '#111827', { metal: 0.1, rough: 0.6 }, [0.1, 0.19, 0.155], [0.14, 0.11, 0.03], [0, 0, 0.28]);
      add(J.head, 'box', '#ffffff', { em: '#ffffff', ei: 0.7, metal: 0.1, rough: 0.2, noShadow: true }, [-0.1, 0.19, 0.168], [0.1, 0.075, 0.02], [0, 0, -0.28]);
      add(J.head, 'box', '#ffffff', { em: '#ffffff', ei: 0.7, metal: 0.1, rough: 0.2, noShadow: true }, [0.1, 0.19, 0.168], [0.1, 0.075, 0.02], [0, 0, 0.28]);
      // 웹 슈터 밴드 (양 손목)
      add(J.elbowL, 'cyl', '#e5e7eb', { metal: 0.8, rough: 0.2 }, [0, -0.3, 0], [0.15, 0.05, 0.15]);
      add(J.elbowR, 'cyl', '#e5e7eb', { metal: 0.8, rough: 0.2 }, [0, -0.3, 0], [0.15, 0.05, 0.15]);
      add(J.handL, 'sph', '#ff5c5c', { em: '#ff5c5c', ei: 1.8, noShadow: true }, [0, -0.04, 0.09], [0.08, 0.08, 0.05]);
      add(J.handR, 'sph', '#ff5c5c', { em: '#ff5c5c', ei: 1.8, noShadow: true }, [0, -0.04, 0.09], [0.08, 0.08, 0.05]);
      // 허리 벨트
      add(J.hips, 'box', '#111827', { metal: 0.15, rough: 0.55 }, [0, 0.14, 0], [0.48, 0.06, 0.3]);
    } else if (heroId === 'antman') {
      // [v7.12] 퀀텀 앤트 — 은빛-크림슨 나노 곤충형 슈트 + 청록 양자 코어 + 안테나 + 크기 변환 가속기
      rig = buildHumanoid({ body: P.body, accent: P.accent, dark: P.dark, glow: P.glow, eye: P.eye, bulk: 0.97, head: '#9fb0c4',
        bodyMetal: 0.72, bodyRough: 0.3, metal: 0.62, rough: 0.3, arm: '#a31622', fore: '#9fb0c4', hand: '#9fb0c4', leg: '#3a0d12', shin: '#9fb0c4', boots: '#a31622' });
      const J = rig.joints;
      // 가슴 은빛 前갑 + 청록 양자 코어
      add(J.torso, 'box', '#9fb0c4', { metal: 0.82, rough: 0.28 }, [0, 0.42, 0.165], [0.4, 0.26, 0.03]);
      add(J.torso, 'sph', '#6ee7ff', { em: '#6ee7ff', ei: 2.4, metal: 0.1, rough: 0.2, noShadow: true }, [0, 0.44, 0.19], [0.14, 0.14, 0.06]);
      add(J.torso, 'torThin', '#6ee7ff', { em: '#6ee7ff', ei: 1.8, op: 0.85, noShadow: true }, [0, 0.44, 0.19], [0.3, 0.3, 0.3], [Math.PI / 2, 0, 0]);
      // 등판 나노 팩
      add(J.torso, 'box', '#9fb0c4', { metal: 0.82, rough: 0.28 }, [0, 0.42, -0.165], [0.34, 0.3, 0.07]);
      add(J.torso, 'box', '#6ee7ff', { em: '#6ee7ff', ei: 1.6, noShadow: true }, [0, 0.46, -0.205], [0.2, 0.06, 0.02]);
      // 곤충형 안테나 2개 + 청록 바이저
      add(J.head, 'cone', '#9fb0c4', { metal: 0.82, rough: 0.28 }, [-0.11, 0.36, 0], [0.05, 0.3, 0.05], [0, 0, 0.42]);
      add(J.head, 'cone', '#9fb0c4', { metal: 0.82, rough: 0.28 }, [0.11, 0.36, 0], [0.05, 0.3, 0.05], [0, 0, -0.42]);
      add(J.head, 'box', '#6ee7ff', { em: '#6ee7ff', ei: 2.0, metal: 0.1, rough: 0.2, noShadow: true }, [0, 0.19, 0.17], [0.25, 0.055, 0.03]);
      // 손목 크기 변환 가속기 링 + 발광 디스크
      ['L', 'R'].forEach(function (s) {
        add(J['elbow' + s], 'cyl', '#9fb0c4', { metal: 0.82, rough: 0.28 }, [0, -0.28, 0], [0.17, 0.07, 0.17]);
        add(J['elbow' + s], 'torThin', '#6ee7ff', { em: '#6ee7ff', ei: 2.0, op: 0.9, noShadow: true }, [0, -0.28, 0], [0.2, 0.2, 0.2], [Math.PI / 2, 0, 0]);
        add(J['hand' + s], 'sph', '#6ee7ff', { em: '#6ee7ff', ei: 2.2, noShadow: true }, [0, -0.04, 0.1], [0.075, 0.075, 0.05]);
      });
      add(J.hips, 'box', '#9fb0c4', { metal: 0.82, rough: 0.28 }, [0, 0.13, 0], [0.46, 0.07, 0.29]);
      add(J.hips, 'sph', '#6ee7ff', { em: '#6ee7ff', ei: 2.0, noShadow: true }, [0, 0.13, 0.16], [0.08, 0.06, 0.04]);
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
    // [v4.0] 일반 적 5종 실루엣·장비 디테일 강화
    if (type === 'trooper') {
      add(rig.joints.torso, 'box', '#111827', { metal: 0.7, rough: 0.3 }, [0, 0.34, 0.15], [0.36, 0.25, 0.06]);
      add(rig.joints.torso, 'box', '#991b1b', { metal: 0.45, rough: 0.4 }, [0, 0.13, 0.13], [0.38, 0.08, 0.04]);
      add(rig.joints.hips, 'box', '#111827', { metal: 0.55, rough: 0.4 }, [0.22, 0.02, 0.1], [0.12, 0.16, 0.14]);
      add(rig.joints.kneeL, 'box', '#6b7280', { metal: 0.65, rough: 0.35 }, [0, -0.12, 0.09], [0.15, 0.18, 0.08]);
      add(rig.joints.kneeR, 'box', '#6b7280', { metal: 0.65, rough: 0.35 }, [0, -0.12, 0.09], [0.15, 0.18, 0.08]);
    } else if (type === 'gunner') {
      add(rig.joints.torso, 'box', '#1f2937', { metal: 0.6, rough: 0.35 }, [0, 0.38, -0.18], [0.34, 0.32, 0.16]);
      add(rig.joints.torso, 'sph', '#fb923c', { em: '#fb923c', ei: 1.8, noShadow: true }, [0, 0.38, -0.28], [0.16, 0.16, 0.08]);
      add(rig.joints.shoulderR, 'box', '#374151', { metal: 0.7, rough: 0.3 }, [0.04, 0.12, 0], [0.26, 0.22, 0.28]);
      add(rig.joints.head, 'cone', '#fb923c', { em: '#fb923c', ei: 1.6, noShadow: true }, [0.14, 0.38, -0.02], [0.04, 0.32, 0.04], [0, 0, -0.16]);
      add(rig.joints.elbowR, 'box', '#0b1220', { metal: 0.75, rough: 0.3 }, [0, -0.28, 0.24], [0.17, 0.12, 0.34]);
    } else if (type === 'bulwark') {
      add(rig.joints.torso, 'box', '#374151', { metal: 0.72, rough: 0.3 }, [0, 0.42, 0.16], [0.58, 0.32, 0.08]);
      add(rig.joints.torso, 'cyl', '#fbbf24', { metal: 0.82, rough: 0.26 }, [0, 0.58, 0], [0.34, 0.1, 0.28]);
      if (rig.shield) {
        add(rig.shield, 'box', '#fbbf24', { metal: 0.82, rough: 0.24 }, [0, 0.5, 0.02], [0.8, 0.18, 0.18]);
        add(rig.shield, 'cone', '#fbbf24', { metal: 0.82, rough: 0.24 }, [0, 0.76, 0], [0.18, 0.3, 0.18]);
        add(rig.shield, 'box', '#111827', { metal: 0.7, rough: 0.35 }, [-0.33, -0.2, 0.07], [0.11, 0.55, 0.06]);
        add(rig.shield, 'box', '#111827', { metal: 0.7, rough: 0.35 }, [0.33, -0.2, 0.07], [0.11, 0.55, 0.06]);
      }
    } else if (type === 'drone') {
      add(rig.joints.torso, 'box', '#1f2937', { metal: 0.75, rough: 0.3 }, [0, -0.22, 0], [0.36, 0.16, 0.3]);
      add(rig.joints.torso, 'cyl', '#38bdf8', { em: '#38bdf8', ei: 1.6, noShadow: true }, [0.24, 0.04, 0.1], [0.09, 0.34, 0.09], [Math.PI / 2, 0, 0]);
      add(rig.joints.torso, 'box', '#0b1220', { metal: 0.7, rough: 0.35 }, [0, -0.3, 0], [0.22, 0.08, 0.18]);
      add(rig.joints.torso, 'sph', '#ff5c5c', { em: '#ff5c5c', ei: 1.6, noShadow: true }, [-0.2, 0.12, -0.18], [0.11, 0.11, 0.11]);
    } else if (type === 'sorcerer') {
      add(rig.joints.torso, 'box', '#5b21b6', { em: '#7c3aed', ei: 0.5, metal: 0.35, rough: 0.5 }, [0, 0.34, 0.16], [0.2, 0.26, 0.05]);
      add(rig.joints.hips, 'torThin', '#c084fc', { em: '#c084fc', ei: 1.6, op: 0.75, noShadow: true }, [0, 0.1, 0], [1.1, 1.1, 1.1], [Math.PI / 2, 0, 0]);
      const orbs = pivot(rig.joints.torso, 0, 0.42, 0.15);
      for (let i = 0; i < 3; i++) {
        const o = add(orbs, 'sph', '#c084fc', { em: '#c084fc', ei: 2.1, noShadow: true }, [Math.cos(i * 2.1) * 0.42, Math.sin(i * 1.7) * 0.12, Math.sin(i * 2.1) * 0.26], [0.13, 0.13, 0.13]);
        o.userData.a = i / 3 * Math.PI * 2;
      }
      rig.mysticOrbs = orbs;
      if (rig.weapon) add(rig.weapon, 'octa', '#e9d5ff', { em: '#e9d5ff', ei: 2.2, noShadow: true }, [0, 1.32, 0], [0.24, 0.32, 0.24]);
    }
    if (elite && type !== 'drone') {
      rig.root.scale.setScalar((rig.isHulk ? 1 : 1.26) * (opts.strongElite ? 1.08 : 1));
      add(rig.joints.head, 'cone', '#ffb347', { em: '#ffb347', ei: 1.8, metal: 0.8, rough: 0.25, noShadow: true }, [0, 0.48, 0], [0.12, 0.34, 0.12]);
      add(rig.joints.torso, 'box', '#ffb347', { em: '#ffb347', ei: 1.2, noShadow: true }, [0, 0.44, 0.165], [0.28, 0.08, 0.04]);
    }
    if (elite && type === 'drone') rig.root.scale.setScalar(1.3 * (opts.strongElite ? 1.08 : 1));
    rig.kind = 'enemy'; rig.enemyType = type; rig.elite = elite; rig.strongElite = !!opts.strongElite;
    rig.baseHipsY = rig.joints.hips ? rig.joints.hips.position.y : 1.25;
    return rig;
  }

  /* =================================================================
   * 보스 (DESTROYER + 랜덤 보스 4종)
   * ================================================================= */
  function buildBossModel(bossId, cfg) {
    const id = bossId || 'destroyer';
    const V4 = global.HEROES_V4;
    const prof = V4 ? V4.bossProfile(id, cfg || {}) : null;
    const archId = prof ? prof.archetype : 'mech';
    const arch = prof && V4.ARCHETYPES ? V4.ARCHETYPES[archId] : null;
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

    const isTitan = archId === 'titan', isSorc = archId === 'sorcerer', isAssn = archId === 'assassin', isBeast = archId === 'beast', isCosmic = archId === 'cosmic', isBrute = archId === 'brute';
    const rig = buildHumanoid({ body: pal.body, accent: pal.accent, dark: pal.dark, glow: pal.glow, eye: pal.eye, bulk: (arch && arch.bulk) || 1.75, legLen: isTitan ? 1.04 : isAssn ? 1.0 : 1.0, shoulderPad: true, head: isSorc || isAssn ? pal.dark : '#2a2f3a',
      bodyMetal: isBeast ? 0.45 : 0.85, bodyRough: isBeast ? 0.52 : 0.28, metal: 0.86, rough: 0.24, arm: pal.body, fore: pal.accent, hand: pal.dark, leg: pal.dark, shin: pal.body, boots: pal.accent });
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
    /* ================= v4.0: 아키타입별 독립 실루엣 + 시드 고유 특징 ================= */
    const feats = (prof && prof.features) ? prof.features.slice() : [];
    const applied = {};
    const PI = Math.PI;
    // --- 아키타입 기본 실루엣 ---
    if (archId === 'mech') {
      add(J.torso, 'box', pal.dark, { metal: 0.92, rough: 0.22 }, [0, 0.02, -0.3], [0.82, 0.34, 0.14]);
      add(J.torso, 'cyl', pal.accent, { metal: 0.9, rough: 0.2 }, [-0.52, 0.46, 0.08], [0.22, 0.3, 0.22]);
      add(J.torso, 'cyl', pal.accent, { metal: 0.9, rough: 0.2 }, [0.52, 0.46, 0.08], [0.22, 0.3, 0.22]);
      add(J.head, 'cyl', pal.accent, { metal: 0.9, rough: 0.2 }, [0.24, 0.44, 0], [0.05, 0.42, 0.05]);
      add(J.head, 'sph', pal.eye, { em: pal.eye, ei: 2.6, noShadow: true }, [0.24, 0.66, 0], [0.12, 0.12, 0.12]);
      add(J.hips, 'box', pal.dark, { metal: 0.86, rough: 0.28 }, [-0.3, -0.13, 0.16], [0.28, 0.44, 0.1]);
      add(J.hips, 'box', pal.dark, { metal: 0.86, rough: 0.28 }, [0.3, -0.13, 0.16], [0.28, 0.44, 0.1]);
      add(J.head, 'box', pal.core, { em: pal.core, ei: 2.0, noShadow: true }, [0, 0.24, 0.25], [0.44, 0.05, 0.03]);
      applied.shoulderCannons = 1; applied.backThrusters = 1; applied.visor = 1;
    } else if (archId === 'titan') {
      add(J.handL, 'box', pal.accent, { metal: 0.9, rough: 0.2 }, [0, -0.08, 0], [0.58, 0.48, 0.58]);
      add(J.handR, 'box', pal.accent, { metal: 0.9, rough: 0.2 }, [0, -0.08, 0], [0.58, 0.48, 0.58]);
      add(J.shoulderL, 'box', pal.accent, { metal: 0.88, rough: 0.22 }, [-0.12, 0.12, 0], [0.56, 0.32, 0.62]);
      add(J.shoulderR, 'box', pal.accent, { metal: 0.88, rough: 0.22 }, [0.12, 0.12, 0], [0.56, 0.32, 0.62]);
      add(J.torso, 'box', pal.accent, { metal: 0.86, rough: 0.24 }, [0, 0.62, 0], [0.78, 0.14, 0.58]);
      add(J.torso, 'tor', pal.accent, { metal: 0.95, rough: 0.18 }, [0, 0.46, 0.32], [0.54, 0.54, 0.5], [PI / 2, 0, 0]);
      add(J.head, 'cone', pal.accent, { metal: 0.9, rough: 0.2 }, [-0.2, 0.52, 0], [0.1, 0.38, 0.1], [0, 0, 0.38]);
      add(J.head, 'cone', pal.accent, { metal: 0.9, rough: 0.2 }, [0.2, 0.52, 0], [0.1, 0.38, 0.1], [0, 0, -0.38]);
      add(J.hips, 'box', pal.accent, { metal: 0.86, rough: 0.24 }, [0, 0.03, 0.16], [0.48, 0.16, 0.1]);
      applied.gauntlets = 1; applied.pauldrons = 1; applied.crown = 1;
    } else if (archId === 'sorcerer') {
      add(J.head, 'sph', pal.dark, { metal: 0.25, rough: 0.66 }, [0, 0.34, -0.06], [0.68, 0.64, 0.64]);
      add(J.head, 'cone', pal.dark, { metal: 0.22, rough: 0.68 }, [0, 0.66, -0.16], [0.48, 0.54, 0.42], [-0.28, 0, 0]);
      add(J.head, 'box', pal.accent, { metal: 0.85, rough: 0.25 }, [0, 0.23, 0.22], [0.34, 0.22, 0.06]);
      add(J.torso, 'box', pal.dark, { metal: 0.25, rough: 0.64 }, [0, -0.2, -0.36], [1.22, 1.62, 0.08], [0.12, 0, 0]);
      add(J.hips, 'cone', pal.dark, { metal: 0.22, rough: 0.7 }, [0, -0.44, 0], [1.24, 1.44, 1.06]);
      add(J.torso, 'torThin', pal.accent, { em: pal.accent, ei: 1.7, op: 0.72, noShadow: true }, [0, 0.46, 0.34], [0.62, 0.62, 0.62], [PI / 2, 0, 0]);
      const rings2 = [];
      for (let i = 0; i < 2; i++) {
        const rg = pivot(rig.root, 0, 2.0 + i * 0.34, -0.15);
        add(rg, 'torThin', pal.core, { em: pal.core, ei: 1.7, op: 0.66, noShadow: true }, [0, 0, 0], [1.8 + i * 0.5, 1.8 + i * 0.5, 0.4], [PI / 2, 0, 0]);
        rings2.push(rg);
      }
      rig.mysticRingsBoss = rings2;
      const orbs = pivot(rig.root, 0, 1.95, 0.2);
      for (let i = 0; i < 4; i++) {
        const o = add(orbs, 'sph', i % 2 ? '#ffffff' : pal.core, { em: i % 2 ? '#ffffff' : pal.core, ei: 2.2, noShadow: true }, [Math.cos(i * PI / 2) * 1.5, Math.sin(i * PI + 0.3) * 0.2, Math.sin(i * PI / 2) * 1.0], [0.22, 0.22, 0.22]);
        o.userData.a = i * PI / 2;
      }
      rig.cosmicOrbs = orbs;
      applied.hood = 1; applied.cloak = 1; applied.orbs = 1;
    } else if (archId === 'assassin') {
      add(J.head, 'sph', pal.dark, { metal: 0.3, rough: 0.55 }, [0, 0.33, -0.06], [0.58, 0.56, 0.58]);
      add(J.head, 'cone', pal.dark, { metal: 0.3, rough: 0.55 }, [0, 0.58, -0.16], [0.36, 0.42, 0.34], [-0.32, 0, 0]);
      add(J.head, 'box', pal.eye, { em: pal.eye, ei: 2.2, noShadow: true }, [0, 0.22, 0.2], [0.34, 0.05, 0.03]);
      add(J.torso, 'box', pal.dark, { metal: 0.45, rough: 0.5 }, [0, 0.05, -0.3], [0.9, 0.9, 0.06], [0.16, 0, 0]);
      add(J.handR, 'box', pal.core, { em: pal.core, ei: 1.8, metal: 0.85, rough: 0.22 }, [0, 0.16, 0.14], [0.1, 1.25, 0.16]);
      add(J.handL, 'box', pal.core, { em: pal.core, ei: 1.8, metal: 0.85, rough: 0.22 }, [0, 0.16, 0.14], [0.1, 1.25, 0.16]);
      add(J.shoulderL, 'cone', pal.accent, { metal: 0.8, rough: 0.25 }, [-0.14, 0.16, 0], [0.1, 0.34, 0.1], [0, 0, 0.75]);
      add(J.shoulderR, 'cone', pal.accent, { metal: 0.8, rough: 0.25 }, [0.14, 0.16, 0], [0.1, 0.34, 0.1], [0, 0, -0.75]);
      applied.hood = 1; applied.dualBlades = 1; applied.spikes = 1;
    } else if (archId === 'beast') {
      add(J.head, 'cone', pal.accent, { metal: 0.5, rough: 0.4 }, [-0.24, 0.5, 0], [0.13, 0.46, 0.13], [0, 0, 0.62]);
      add(J.head, 'cone', pal.accent, { metal: 0.5, rough: 0.4 }, [0.24, 0.5, 0], [0.13, 0.46, 0.13], [0, 0, -0.62]);
      add(J.handR, 'cone', pal.eye, { em: pal.eye, ei: 1.6, metal: 0.6, rough: 0.3 }, [0, -0.12, 0.16], [0.12, 0.58, 0.12], [1.25, 0, 0]);
      add(J.handL, 'cone', pal.eye, { em: pal.eye, ei: 1.6, metal: 0.6, rough: 0.3 }, [0, -0.12, 0.16], [0.12, 0.58, 0.12], [1.25, 0, 0]);
      for (let i = 0; i < 4; i++) add(J.torso, 'cone', pal.accent, { metal: 0.55, rough: 0.38 }, [0, 0.42 + i * 0.14, -0.3], [0.13, 0.3, 0.13], [-0.7, 0, 0]);
      let prevTail = pivot(J.hips, 0, -0.02, -0.24);
      for (let i = 0; i < 4; i++) {
        add(prevTail, 'cone', pal.dark, { metal: 0.35, rough: 0.5 }, [0, 0, -0.28 - i * 0.05], [0.24 - i * 0.04, 0.56 - i * 0.06, 0.24 - i * 0.04], [-1.05 - i * 0.14, 0, 0]);
        prevTail = pivot(prevTail, 0, 0, -0.34);
      }
      applied.horns = 1; applied.claws = 1; applied.tail = 1;
    } else if (archId === 'cosmic') {
      for (let i = 0; i < 3; i++) {
        add(J.head, 'torThin', i === 1 ? '#ffffff' : pal.core, { em: i === 1 ? '#ffffff' : pal.core, ei: 1.9, op: 0.7, noShadow: true }, [0, 0.42, -0.12 - i * 0.1], [0.82 + i * 0.28, 0.82 + i * 0.28, 0.06], [PI / 2, 0, 0]);
      }
      add(J.head, 'cone', pal.accent, { em: pal.accent, ei: 1.6, metal: 0.9, rough: 0.2 }, [0, 0.68, 0], [0.14, 0.36, 0.14]);
      add(J.torso, 'box', pal.dark, { metal: 0.35, rough: 0.55 }, [0, -0.18, -0.38], [1.32, 1.6, 0.08], [0.12, 0, 0]);
      add(J.torso, 'tor', pal.core, { em: pal.core, ei: 2.2, noShadow: true }, [0, 0.46, 0.31], [0.64, 0.64, 0.12], [PI / 2, 0, 0]);
      const shards = pivot(rig.root, 0, 2.1, 0);
      for (let i = 0; i < 6; i++) {
        const a = i / 6 * PI * 2;
        add(shards, 'octa', i % 2 ? '#ffffff' : pal.core, { em: i % 2 ? '#ffffff' : pal.core, ei: 2.2, noShadow: true }, [Math.cos(a) * 1.7, Math.sin(i * 1.4) * 0.34, Math.sin(a) * 1.0], [0.18, 0.28, 0.18], [0, a, 0]);
      }
      rig.cosmicOrbs = shards;
      applied.halo = 1; applied.crown = 1; applied.cloak = 1; applied.orbs = 1;
    } else if (archId === 'brute') {
      add(J.shoulderL, 'box', pal.dark, { metal: 0.85, rough: 0.28 }, [-0.14, 0.12, 0], [0.62, 0.36, 0.64]);
      add(J.shoulderR, 'box', pal.dark, { metal: 0.85, rough: 0.28 }, [0.14, 0.12, 0], [0.62, 0.36, 0.64]);
      add(J.shoulderL, 'cone', pal.accent, { metal: 0.85, rough: 0.25 }, [-0.16, 0.38, 0], [0.14, 0.38, 0.14], [0, 0, 0.32]);
      add(J.shoulderR, 'cone', pal.accent, { metal: 0.85, rough: 0.25 }, [0.16, 0.38, 0], [0.14, 0.38, 0.14], [0, 0, -0.32]);
      add(J.handL, 'box', pal.accent, { metal: 0.82, rough: 0.26 }, [0, -0.06, 0], [0.42, 0.36, 0.42]);
      add(J.handR, 'box', pal.accent, { metal: 0.82, rough: 0.26 }, [0, -0.06, 0], [0.42, 0.36, 0.42]);
      add(J.torso, 'cyl', pal.accent, { metal: 0.85, rough: 0.25 }, [0, 0.62, 0], [0.5, 0.12, 0.46]);
      applied.pauldrons = 1; applied.gauntlets = 1; applied.spikes = 1;
    }
    // --- 시드 고유 추가 특징 (보스마다 다른 조합) ---
    function addBossFeature(f) {
      if (applied[f]) return;
      if (f === 'crown') {
        for (let i = -2; i <= 2; i++) add(J.head, 'cone', pal.accent, { em: pal.accent, ei: 0.8, metal: 0.9, rough: 0.2 }, [i * 0.09, 0.46 + (2 - Math.abs(i)) * 0.025, 0], [0.07, 0.22 + (2 - Math.abs(i)) * 0.03, 0.07]);
      } else if (f === 'halo') {
        const hg = pivot(rig.root, 0, 2.72, -0.1);
        add(hg, 'tor', pal.core, { em: pal.core, ei: 2.2, op: 0.82, noShadow: true }, [0, 0, 0], [1.15, 1.15, 0.5], [PI / 2, 0, 0]);
        rig.bossHalo = hg;
      } else if (f === 'pauldrons') {
        add(J.shoulderL, 'box', pal.accent, { metal: 0.86, rough: 0.24 }, [-0.06, 0.16, 0], [0.42, 0.22, 0.5]);
        add(J.shoulderR, 'box', pal.accent, { metal: 0.86, rough: 0.24 }, [0.06, 0.16, 0], [0.42, 0.22, 0.5]);
      } else if (f === 'backCannons') {
        add(J.torso, 'cyl', pal.dark, { metal: 0.9, rough: 0.24 }, [-0.25, 0.56, -0.28], [0.18, 0.74, 0.18], [0.25, 0, 0.12]);
        add(J.torso, 'cyl', pal.dark, { metal: 0.9, rough: 0.24 }, [0.25, 0.56, -0.28], [0.18, 0.74, 0.18], [0.25, 0, -0.12]);
        add(J.torso, 'sph', pal.core, { em: pal.core, ei: 2.0, noShadow: true }, [-0.3, 0.9, -0.4], [0.14, 0.14, 0.14]);
        add(J.torso, 'sph', pal.core, { em: pal.core, ei: 2.0, noShadow: true }, [0.3, 0.9, -0.4], [0.14, 0.14, 0.14]);
      } else if (f === 'horns') {
        add(J.head, 'cone', pal.accent, { metal: 0.75, rough: 0.3 }, [-0.24, 0.5, 0], [0.12, 0.44, 0.12], [0, 0, 0.56]);
        add(J.head, 'cone', pal.accent, { metal: 0.75, rough: 0.3 }, [0.24, 0.5, 0], [0.12, 0.44, 0.12], [0, 0, -0.56]);
      } else if (f === 'tail') {
        add(J.hips, 'cone', pal.dark, { metal: 0.35, rough: 0.5 }, [0, -0.02, -0.34], [0.24, 0.72, 0.24], [-1.1, 0, 0]);
        add(J.hips, 'cone', pal.dark, { metal: 0.35, rough: 0.5 }, [0, -0.18, -0.7], [0.17, 0.56, 0.17], [-1.35, 0, 0]);
      } else if (f === 'cape') {
        add(J.torso, 'box', pal.dark, { metal: 0.22, rough: 0.7 }, [0, -0.22, -0.38], [1.28, 1.66, 0.07], [0.12, 0, 0]);
      } else if (f === 'orbs') {
        const ob = pivot(rig.root, 0, 2.0, 0.1);
        for (let i = 0; i < 3; i++) {
          add(ob, 'sph', i % 2 ? '#ffffff' : pal.core, { em: i % 2 ? '#ffffff' : pal.core, ei: 2.1, noShadow: true }, [Math.cos(i * PI * 2 / 3) * 1.35, Math.sin(i * 1.7) * 0.2, Math.sin(i * PI * 2 / 3) * 0.9], [0.2, 0.2, 0.2]);
        }
        if (!rig.cosmicOrbs) rig.cosmicOrbs = ob;
      } else if (f === 'wings') {
        add(J.torso, 'box', pal.accent, { em: pal.accent, ei: 0.5, metal: 0.7, rough: 0.3, op: 0.85 }, [-0.66, 0.5, -0.25], [0.12, 0.82, 0.58], [0.1, 0.28, 0.45]);
        add(J.torso, 'box', pal.accent, { em: pal.accent, ei: 0.5, metal: 0.7, rough: 0.3, op: 0.85 }, [0.66, 0.5, -0.25], [0.12, 0.82, 0.58], [0.1, -0.28, -0.45]);
      } else if (f === 'gauntlets') {
        add(J.handR, 'box', pal.accent, { metal: 0.9, rough: 0.2 }, [0, -0.06, 0], [0.44, 0.38, 0.44]);
        add(J.handL, 'box', pal.accent, { metal: 0.9, rough: 0.2 }, [0, -0.06, 0], [0.44, 0.38, 0.44]);
      } else if (f === 'visor') {
        add(J.head, 'box', pal.eye, { em: pal.eye, ei: 2.6, noShadow: true }, [0, 0.24, 0.235], [0.4, 0.06, 0.03]);
      } else if (f === 'spikes') {
        for (let i = 0; i < 3; i++) {
          add(J.shoulderL, 'cone', pal.accent, { metal: 0.82, rough: 0.25 }, [-0.12 - i * 0.05, 0.26, -0.14 + i * 0.16], [0.09, 0.26, 0.09], [0, 0, 0.5]);
          add(J.shoulderR, 'cone', pal.accent, { metal: 0.82, rough: 0.25 }, [0.12 + i * 0.05, 0.26, -0.14 + i * 0.16], [0.09, 0.26, 0.09], [0, 0, -0.5]);
        }
      } else if (f === 'dualBlades') {
        add(J.handR, 'box', pal.core, { em: pal.core, ei: 1.8, metal: 0.85, rough: 0.22 }, [0, 0.16, 0.14], [0.1, 1.25, 0.16]);
        add(J.handL, 'box', pal.core, { em: pal.core, ei: 1.8, metal: 0.85, rough: 0.22 }, [0, 0.16, 0.14], [0.1, 1.25, 0.16]);
      } else if (f === 'shoulderCannons') {
        add(J.shoulderL, 'cyl', pal.dark, { metal: 0.9, rough: 0.22 }, [-0.06, 0.3, 0.24], [0.24, 0.62, 0.24], [PI / 2, 0, 0]);
        add(J.shoulderR, 'cyl', pal.dark, { metal: 0.9, rough: 0.22 }, [0.06, 0.3, 0.24], [0.24, 0.62, 0.24], [PI / 2, 0, 0]);
      }
      applied[f] = 1;
    }
    feats.slice(0, 5).forEach(addBossFeature);

    // --- 페이즈 전환용 오라 링 (개별 머티리얼 — 공유 캐시 오염 방지) ---
    try {
      const amat = new T.MeshBasicMaterial({ color: new T.Color(pal.core), transparent: true, opacity: 0.5, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending }); amat.__fx = true;
      const amat2 = amat.clone(); amat2.opacity = 0.28; amat2.__fx = true;
      const ag = new T.Group(); ag.position.y = 0.03;
      const ar1 = new T.Mesh(geo('ringFlat'), amat); ar1.rotation.x = -PI / 2; ar1.scale.set(1.55, 1.55, 1); ag.add(ar1);
      const ar2 = new T.Mesh(geo('ringFlat'), amat2); ar2.rotation.x = -PI / 2; ar2.position.y = 0.03; ar2.scale.set(1.12, 1.12, 1); ag.add(ar2);
      rig.root.add(ag); rig.phaseAura = ag; rig.phaseAuraMat = amat; rig.phaseAuraMat2 = amat2;
    } catch (e) {}

    const idScale = id === 'final_doom' ? 1.34 : id === 'celestial_omega' ? 1.10 : id === 'kang' ? 1.07 : id === 'doom_prime' ? 1.06 : (id === 'thanos_final' || id === 'thanos' || id === 'final_threat') ? 1.08 : (id === 'thanos' || id === 'blackorder') ? 1.04 : (id === 'av_thanos_final' || id === 'f4_galactus' || id === 'xm_apocalypse') ? 1.10 : 1;
    const archScale = isTitan ? 1.07 : isCosmic ? 1.05 : isBeast ? 1.04 : isBrute ? 1.03 : isSorc ? 0.98 : isAssn ? 0.97 : 1;
    rig.root.scale.setScalar(2.15 * idScale * archScale);
    rig.kind = 'boss'; rig.bossId = id; rig.isBoss = true;
    rig.bossProfile = prof; rig.bossArchetype = archId; rig.bossFeatures = feats.slice(); rig.bossSeed = prof ? prof.modelSeed : 1;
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

  /* =================================================================
   * [v4.1] GLB MODEL RIG — .glb (GLTFLoader) 기반 실제 3D 모델 리그
   *  노드 이름이 관절(hips/torso/head/shoulderL...)과 일치 → 기존 animate() 그대로 구동
   *  GLB 미로드/실패 시 기존 절차 리그(createRigProc)로 자동 폴백
   * ================================================================= */
  const GLB_STATS = { glbRigs: 0, procRigs: 0, glbKinds: {}, lastHero: '', lastAnim: '', transitions: 0, animCounts: {}, animSeq: [] };
  const HERO_SIZE = { hulkman: 1.56, thing: 1.3, thor: 1.1, irondoom: 1.06, mymanman: 1.02, captain: 1.0, doctorstrange: 0.98, visionx: 0.98, mrfan: 1.0, invwoman: 0.94, torcho: 0.98, wolverine: 0.98, cyclops: 0.99, storm: 0.95, jeangrey: 0.95, spiderman: 0.97, antman: 0.98 };

  /* [v4.3] 외부 애니메이션 GLB 어댑터 — 관절명(hips/torso)이 없는 GLB(예: DESTROYER 30% 변이 메카)을
     원본 보스 실루엣 높이에 정규화하고 AnimationMixer 로 클립을 재생한다.
     기존 80개 GLB(hips/torso 관절 보유)는 종전 G.clone 경로를 그대로 탄다. */
  const EXT_TARGET_HEIGHT = 2.6; /* 원본 boss_destroyer 실측 로컬 높이(2.59 ≈ 월드 5.56 @ root 2.15배) */
  const EXT_FIT_CACHE = new WeakMap();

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

  function buildRigFromGLB(kind, id, opts) {
    opts = opts || {};
    const G = global.GLBModels;
    if (!G || !G.has(kind, id)) return null;
    const baseId = (kind === 'boss' && id === 'destroyer_mech') ? 'destroyer' : id;
    let scene = null, extAnim = null;
    try {
      const gltf0 = G.get(kind, id);
      let hasRigJoints = false;
      if (gltf0 && gltf0.scene) gltf0.scene.traverse(function (o) { if (o.name === 'hips' || o.name === 'torso') hasRigJoints = true; });
      if (!hasRigJoints && gltf0 && gltf0.scene && gltf0.animations && gltf0.animations.length) {
        const inner = new T.Group(); inner.name = 'EXT_MODEL_FIT';
        inner.add(gltf0.scene);
        inner.rotation.y = (opts.extYaw != null ? opts.extYaw : Math.PI);
        let fit = EXT_FIT_CACHE.get(gltf0);
        if (!fit) {
          inner.updateMatrixWorld(true);
          const bb = new T.Box3().setFromObject(inner), sz = new T.Vector3(), ctr = new T.Vector3();
          bb.getSize(sz); bb.getCenter(ctr);
          const kfit = EXT_TARGET_HEIGHT / Math.max(sz.y, 1e-4);
          fit = { kfit: kfit, x: -ctr.x * kfit, y: -bb.min.y * kfit, z: -ctr.z * kfit };
          EXT_FIT_CACHE.set(gltf0, fit);
        }
        inner.scale.setScalar(fit.kfit);
        inner.position.set(fit.x, fit.y, fit.z);
        const wrap = new T.Group(); wrap.name = 'EXT_RIG_ROOT'; wrap.add(inner);
        scene = wrap;
        extAnim = { gltf: gltf0, mixer: new T.AnimationMixer(gltf0.scene), actions: {}, cur: '', curAnim: '', lastT: -1, lastAnimT: -1, clips: (gltf0.animations || []) };
      } else {
        try { scene = G.clone(kind, id); } catch (e) { scene = null; }
      }
    } catch (eExt) { scene = null; }
    if (!scene) return null;
    const J = {};
    const named = {};
    scene.traverse(function (o) {
      const nm = o.name;
      if (!nm) return;
      named[nm] = o;
      if (nm === 'hips' || nm === 'torso' || nm === 'head' || nm === 'shoulderL' || nm === 'shoulderR' || nm === 'elbowL' || nm === 'elbowR' || nm === 'handL' || nm === 'handR' || nm === 'legL' || nm === 'legR' || nm === 'kneeL' || nm === 'kneeR') J[nm] = o;
    });
    if (!extAnim && (!J.hips || !J.torso)) return null;
    const rig = { root: scene, joints: J, fromGLB: true, glbKind: kind, glbId: id, hover: 0, glow: '#7fe3ff', height: 2.1, baseHipsY: (J.hips && J.hips.position.y) || 0.94 };
    if (extAnim) rig.extAnim = extAnim;
    if (named.shield) rig.shield = named.shield;
    if (named.weapon) rig.weapon = named.weapon;
    if (named.orb) rig.orb = named.orb;
    if (named.halo) rig.halo = named.halo;
    if (named.magicRingL && named.magicRingR) rig.magicRings = [named.magicRingL, named.magicRingR];
    if (named.mysticHalo) rig.mysticHalo = named.mysticHalo;
    if (named.mysticOrbs) rig.mysticOrbs = named.mysticOrbs;
    if (named.cosmicOrbs) rig.cosmicOrbs = named.cosmicOrbs;
    if (named.bossHalo) rig.bossHalo = named.bossHalo;
    if (named.board) rig.board = named.board;
    if (named.flameL && named.flameR) { rig.flames = true; rig.flameNodes = [named.flameL, named.flameR]; }
    const rotors = [];
    for (let i = 0; i < 6; i++) { if (named['rotor' + i]) rotors.push(named['rotor' + i]); }
    if (rotors.length) rig.rotors = rotors;
    const mrBoss = [];
    if (named.mysticRingBoss0) mrBoss.push(named.mysticRingBoss0);
    if (named.mysticRingBoss1) mrBoss.push(named.mysticRingBoss1);
    if (mrBoss.length) rig.mysticRingsBoss = mrBoss;

    if (kind === 'hero') {
      rig.kind = 'hero'; rig.heroId = id;
      const cfg = global.GAME_DATA && global.GAME_DATA.HEROES_DB && global.GAME_DATA.HEROES_DB[id];
      rig.glow = (cfg && cfg.glow) || '#7fe3ff';
      rig.sizeScale = HERO_SIZE[id] || 1;
      rig.root.scale.setScalar(rig.sizeScale);
      if (id === 'hulkman') rig.isHulk = true;
      if (id === 'visionx') rig.hover = 0.34;
      if (id === 'doctorstrange') rig.hover = 0.1;
      if (id === 'storm' || id === 'jeangrey') rig.hover = 0.12;
      if (id === 'torcho') rig.hover = 0.1;     // [v5.0] 쟈니 스톰 — 화염 비행 부양감
      if (id === 'spiderman') rig.hover = 0.04;
      if (id === 'antman') rig.hover = 0.02;
      rig.height = 2.1 * (rig.sizeScale || 1);
      GLB_STATS.lastHero = id;
    } else if (kind === 'enemy') {
      rig.kind = 'enemy'; rig.enemyType = id; rig.elite = !!opts.elite; rig.strongElite = !!opts.strongElite;
      rig.glow = '#ff6b6b';
      if (id === 'drone') rig.air = true;
      if (opts.elite) {
        rig.root.scale.setScalar((id === 'drone' ? 1.3 : 1.26) * (opts.strongElite ? 1.08 : 1));
        try {
          add(J.head || J.torso, 'cone', '#ffb347', { em: '#ffb347', ei: 1.8, metal: 0.8, rough: 0.25, noShadow: true }, [0, 0.48, 0], [0.12, 0.34, 0.12]);
          add(J.torso, 'box', '#ffb347', { em: '#ffb347', ei: 1.2, noShadow: true }, [0, 0.44, 0.165], [0.28, 0.08, 0.04]);
        } catch (e) {}
      }
    } else if (kind === 'boss') {
      rig.kind = 'boss'; rig.bossId = baseId; rig.isBoss = true;
      const V4 = global.HEROES_V4;
      const prof = V4 ? V4.bossProfile(baseId, opts.cfg || {}) : null;
      const archId = prof ? prof.archetype : 'mech';
      rig.bossProfile = prof; rig.bossArchetype = archId; rig.bossFeatures = prof ? prof.features.slice() : []; rig.bossSeed = prof ? prof.modelSeed : 1;
      rig.glow = (opts.cfg && opts.cfg.coreCol) || (prof && prof.coreCol) || '#ff5c7a';
      const isTitan = archId === 'titan', isSorc = archId === 'sorcerer', isAssn = archId === 'assassin', isBeast = archId === 'beast', isCosmic = archId === 'cosmic', isBrute = archId === 'brute';
      // [REBORN MAX] 최종/연출 보스 압도적 체격 강화 — 최종 보스일수록 일반 적 대비 거대한 스케일
      const idScale = baseId === 'final_doom' ? 1.5 : baseId === 'celestial_omega' ? 1.24 : baseId === 'kang' ? 1.12 : baseId === 'doom_prime' ? 1.12 : (baseId === 'thanos_final' || baseId === 'final_threat') ? 1.2 : baseId === 'thanos' ? 1.14 : baseId === 'blackorder' ? 1.04 : (baseId === 'av_thanos_final' || baseId === 'av_thanos' || baseId === 'f4_galactus' || baseId === 'xm_apocalypse') ? 1.22 : 1;
      const archScale = isTitan ? 1.07 : isCosmic ? 1.05 : isBeast ? 1.04 : isBrute ? 1.03 : isSorc ? 0.98 : isAssn ? 0.97 : 1;
      rig.root.scale.setScalar(2.15 * idScale * archScale);
      // 페이즈 전환용 오라 링 (런타임 생성 — 공유 캐시 오염 방지)
      try {
        const pcol = rig.glow || '#ff5c7a';
        const amat = new T.MeshBasicMaterial({ color: new T.Color(pcol), transparent: true, opacity: 0.5, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending }); amat.__fx = true;
        const amat2 = amat.clone(); amat2.opacity = 0.28; amat2.__fx = true;
        const ag = new T.Group(); ag.position.y = 0.03;
        const ar1 = new T.Mesh(geo('ringFlat'), amat); ar1.rotation.x = -Math.PI / 2; ar1.scale.set(1.55, 1.55, 1); ag.add(ar1);
        const ar2 = new T.Mesh(geo('ringFlat'), amat2); ar2.rotation.x = -Math.PI / 2; ar2.position.y = 0.03; ar2.scale.set(1.12, 1.12, 1); ag.add(ar2);
        rig.root.add(ag); rig.phaseAura = ag; rig.phaseAuraMat = amat; rig.phaseAuraMat2 = amat2;
      } catch (e) {}
    }
    /* [v7.14] GLB 리그 정적 파츠를 관절별·재질별 병합 — 73메시 리그를 대폭 축소(관절 회전은 그대로, 무기·방패·오라 등 동적 노드는 제외) */
    if (!extAnim) {
      try {
        const __skip = new Set();
        Object.keys(J).forEach(function (k) { __skip.add(J[k]); });
        ['shield', 'weapon', 'orb', 'halo', 'magicRings', 'mysticHalo', 'mysticOrbs', 'cosmicOrbs', 'bossHalo', 'board', 'flameNodes', 'rotors', 'mysticRingsBoss'].forEach(function (k) {
          const v = rig[k]; if (!v) return;
          if (Array.isArray(v)) v.forEach(function (o) { __skip.add(o); }); else __skip.add(v);
        });
        __skip.add(rig.root);
        Object.keys(J).forEach(function (k) {
          const j = J[k];
          mergeStaticMeshes(T, j, function (o) { return __skip.has(o); }, { namePrefix: 'rig' });
        });
        mergeStaticMeshes(T, rig.root, function (o) { return __skip.has(o); }, { namePrefix: 'rigroot' });
      } catch (eMerge) {}
      /* [v7.15 · P1] Low 품질 적 리그 컴팩트 — 관절당 1메시(정점 색)로 병합(적 1기 39~40 → 11 드로우) */
      if (kind === 'enemy' && opts.low) {
        try { compactRigLow(rig); } catch (eLow) {}
      }
    }
    return rig;
  }

  /* [v7.15 · P1] Low 품질 적 리그 컴팩트
     GLB 적 리그: 관절 13개(hips/torso/head/shoulder·elbow·hand×2/leg·knee×2) + 메시 39~40개.
     · 손(handL/R)·무기(weapon) 관절은 애니메이션되지 않으므로 팔꿈치(elbow)로 접는다.
     · 애니메이션 관절 11개마다 직속 서브트리 메시를 "정점 색"(원 재질 color, 발광 파츠는 emissive) 하나로 병합해 1메시=1드로우.
     → 적 1기 11 드로우(HEROES 전투 피크 386 → ~186, 목표 ≤200). High/Medium 리그와 원본 GLB 캐시는 건드리지 않는다. */
  let LOW_RIG_MAT = null;
  function lowRigMat() {
    if (LOW_RIG_MAT) return LOW_RIG_MAT;
    LOW_RIG_MAT = new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.55, roughness: 0.38 });
    LOW_RIG_MAT.name = 'hero_low_rig';
    return LOW_RIG_MAT;
  }
  function compactRigLow(rig) {
    const J = rig.joints || {};
    const keep = ['hips', 'torso', 'head', 'shoulderL', 'shoulderR', 'elbowL', 'elbowR', 'legL', 'legR', 'kneeL', 'kneeR'];
    const targets = [];
    for (let i = 0; i < keep.length; i++) { const o = J[keep[i]]; if (o) targets.push(o); }
    if (!targets.length) return 0;
    const tset = new Set(targets);
    rig.root.updateMatrixWorld(true);
    const mat = lowRigMat();
    let made = 0;
    for (let ti = 0; ti < targets.length; ti++) {
      const tj = targets[ti];
      const inv = new T.Matrix4().copy(tj.matrixWorld).invert();
      const meshes = [];
      (function walk(o) {
        for (let i = 0; i < o.children.length; i++) {
          const c = o.children[i];
          if (tset.has(c)) continue;   /* 다른 애니메이션 관절은 별도 메시로 유지 */
          if (c.isMesh && !c.isSkinnedMesh && c.geometry && c.geometry.attributes && c.geometry.attributes.position) meshes.push(c);
          walk(c);
        }
      })(tj);
      if (!meshes.length) continue;
      const parts = []; let total = 0;
      for (let i = 0; i < meshes.length; i++) {
        const o = meshes[i];
        let g;
        try { g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); } catch (e) { continue; }
        const m = new T.Matrix4().multiplyMatrices(inv, o.matrixWorld);
        g.applyMatrix4(m);
        const cnt = g.attributes.position.count;
        const col = new Float32Array(cnt * 3);
        const sm = Array.isArray(o.material) ? o.material[0] : o.material;
        let r = 0.5, gg = 0.5, b = 0.5;
        if (sm && sm.color) { r = sm.color.r; gg = sm.color.g; b = sm.color.b; }
        if (sm && sm.emissive && (sm.emissive.r + sm.emissive.g + sm.emissive.b) > 0.05 && (sm.emissiveIntensity || 0) > 0.25) {
          r = sm.emissive.r; gg = sm.emissive.g; b = sm.emissive.b;   /* 발광 파츠(눈·바이저·코어)는 발광색으로 */
        }
        for (let k = 0; k < cnt; k++) { col[k * 3] = r; col[k * 3 + 1] = gg; col[k * 3 + 2] = b; }
        parts.push({ g: g, col: col, cnt: cnt });
        total += cnt;
      }
      if (!parts.length) continue;
      const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), colAll = new Float32Array(total * 3);
      let off = 0;
      for (let i = 0; i < parts.length; i++) {
        const p = parts[i];
        pos.set(p.g.attributes.position.array.subarray(0, p.cnt * 3), off * 3);
        if (p.g.attributes.normal) nor.set(p.g.attributes.normal.array.subarray(0, p.cnt * 3), off * 3);
        colAll.set(p.col, off * 3);
        off += p.cnt;
        try { p.g.dispose(); } catch (e) {}
      }
      const ng = new T.BufferGeometry();
      ng.setAttribute('position', new T.BufferAttribute(pos, 3));
      ng.setAttribute('normal', new T.BufferAttribute(nor, 3));
      ng.setAttribute('color', new T.BufferAttribute(colAll, 3));
      ng.computeBoundingSphere();
      const mm = new T.Mesh(ng, mat);
      mm.castShadow = true; mm.receiveShadow = false;
      mm.name = 'lowrig_' + (tj.name || ti);
      mm.userData.mergedCount = parts.length;
      tj.add(mm);
      for (let i = 0; i < meshes.length; i++) { const o = meshes[i]; if (o.parent) o.parent.remove(o); }
      made++;
    }
    try {
      if (J.handL && J.handL.parent) J.handL.parent.remove(J.handL);
      if (J.handR && J.handR.parent) J.handR.parent.remove(J.handR);
    } catch (e) {}
    delete J.handL; delete J.handR;
    return made;
  }

  function createRig(kind, id, opts) {
    opts = opts || {};
    if (global.GLBModels && global.GLBModels.has(kind, id)) {
      const g = buildRigFromGLB(kind, id, opts);
      if (g) { GLB_STATS.glbRigs++; GLB_STATS.glbKinds[kind] = (GLB_STATS.glbKinds[kind] || 0) + 1; return g; }
    }
    GLB_STATS.procRigs++;
    return createRigProc(kind, id, opts);
  }

  function createRigProc(kind, id, opts) {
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
  const EXT_CLIP_MAP = { IDLE: ['idle'], RUN: ['run'], WALK: ['walk'], ATTACK: ['shoot_big', 'punch', 'kick', 'shoot_small'], SKILL: ['shoot_big', 'punch', 'kick'], ROAR: ['hello', 'shoot_big', 'yes'], HIT: ['hitrecieve_1', 'hitrecieve'], DEATH: ['death'], JUMP: ['jump'], GUARD: ['idle'] };
  function findExtClip(clips, keys) {
    for (let i = 0; i < keys.length; i++) for (let j = 0; j < clips.length; j++) {
      if (String(clips[j].name || '').toLowerCase().indexOf(keys[i]) >= 0) return clips[j];
    }
    return clips[0] || null;
  }
  function animateExt(rig, st) {
    const ex = rig.extAnim; if (!ex || !ex.mixer) return;
    const t = st.time || 0; if (ex.lastT < 0) ex.lastT = t;
    let dt = t - ex.lastT; if (dt < 0 || dt > 0.25) dt = 0.016; ex.lastT = t;
    const anim = String(st.anim || 'IDLE').toUpperCase();
    const clip = findExtClip(ex.clips, EXT_CLIP_MAP[anim] || EXT_CLIP_MAP.IDLE);
    if (!clip) return;
    const at = st.animT || 0;
    const restart = (ex.curAnim !== anim) || (at < ex.lastAnimT - 0.02);
    ex.lastAnimT = at;
    if (restart) {
      const prev = ex.actions[ex.cur];
      const act = ex.mixer.clipAction(clip);
      act.reset();
      if (anim === 'DEATH') { act.setLoop(T.LoopOnce, 1); act.clampWhenFinished = true; } else { act.setLoop(T.LoopRepeat, Infinity); act.clampWhenFinished = false; }
      act.fadeIn(0.12).play();
      if (prev && prev !== act) { try { prev.fadeOut(0.12); } catch (e) {} }
      ex.cur = clip.name; ex.curAnim = anim; ex.actions[clip.name] = act;
      GLB_STATS.lastExtClip = clip.name; GLB_STATS.extPlay = (GLB_STATS.extPlay || 0) + 1;
    }
    ex.mixer.update(dt);
  }

  function animate(rig, st) {
    if (!rig || !rig.joints) return;
    if (rig.extAnim) { animateExt(rig, st); return; }
    const J = rig.joints;
    const t = st.time || 0;
    const anim = String(st.anim || 'IDLE').toUpperCase();
    const isHulk = !!rig.isHulk;
    const isBoss = !!rig.isBoss;
    const animT = st.animT || 0, animDur = st.animDur || 0.4;
    const p = animDur > 0 ? Math.min(1, animT / animDur) : 0;
    const heroId = rig.heroId || rig.bossId || rig.enemyType || '';
    // [REBORN MAX] 애니메이션 상태 전환 추적 — IDLE→RUN→ATTACK→… 전환 횟수/시퀀스 계측
    if (rig._lastAnim !== anim) {
      GLB_STATS.transitions = (GLB_STATS.transitions || 0) + 1;
      GLB_STATS.animSeq = GLB_STATS.animSeq || [];
      GLB_STATS.animSeq.push(anim); if (GLB_STATS.animSeq.length > 48) GLB_STATS.animSeq.shift();
      rig._prevAnim = rig._lastAnim || '';
    }
    rig._lastAnim = anim; GLB_STATS.lastAnim = anim;
    GLB_STATS.animCounts = GLB_STATS.animCounts || {};
    GLB_STATS.animCounts[anim] = (GLB_STATS.animCounts[anim] || 0) + 1;

    // --- 기준 포즈 리셋 ---
    let hipsY = rig.baseHipsY || 0.94;
    let lean = 0, twist = 0, headX = 0, headY = 0;
    let armLx = 0, armLz = 0.08, armRx = 0, armRz = -0.08;
    let elbL = -0.12, elbR = -0.12;
    let legLx = 0, legRx = 0, knL = 0, knR = 0;
    let bobY = 0, rootTilt = 0, rootRoll = 0;

    const idleSpeed = isHulk ? 1.15 : (rig.heroId === 'visionx' ? 1.9 : 1.6);
    const br = Math.sin(t * idleSpeed);

    if (anim === 'DEATH') {
      const dk = Math.min(1, animT * 2.2);
      lean = -1.2 * dk;
      armLx = 0.6; armRx = 0.6; legLx = 0.3; legRx = -0.2;
      hipsY = (rig.baseHipsY || 0.94) * 0.55;
      rootTilt = -1.25 * dk; rootRoll = 0;
      if (rig.isBoss) {
        const arch = rig.bossArchetype || 'mech';
        if (arch === 'titan' || arch === 'brute') {
          rootTilt = 1.05 * dk; hipsY = (rig.baseHipsY || 0.94) * (1 - 0.24 * dk);
          armLx = 0.9 * dk; armRx = 0.9 * dk; armLz = 0.55; armRz = -0.55; legLx = -0.3; legRx = 0.25; knL = 0.75; knR = 0.65; headX = 0.35;
        } else if (arch === 'sorcerer' || arch === 'cosmic') {
          rootTilt = -0.5 * dk; rootRoll = Math.sin(animT * 7) * 0.08 * (1 - dk * 0.4);
          hipsY = (rig.baseHipsY || 0.94) + Math.sin(dk * Math.PI) * 0.4;
          armLx = -1.8 - dk * 1.0; armRx = -1.8 - dk * 1.0; armLz = 0.7; armRz = -0.7; elbL = -0.2; elbR = -0.2; lean = -0.25 * dk; headX = -0.35;
        } else if (arch === 'mech') {
          rootTilt = 0.82 * dk; rootRoll = Math.sin(animT * 24) * 0.09 * (1 - dk);
          armLx = -0.25; armRx = 0.45; armLz = 0.65; armRz = -0.75; headX = 0.22; lean = 0.3 * dk;
        } else if (arch === 'beast') {
          rootTilt = -1.18 * dk; rootRoll = Math.sin(animT * 11) * 0.12 * (1 - dk);
          armLx = -0.9; armRx = -1.0; legLx = 0.45; legRx = -0.35; headX = -0.3;
        } else {
          rootTilt = -1.1 * dk; rootRoll = Math.sin(animT * 14) * 0.1 * (1 - dk);
        }
      } else if (rig.enemyType === 'drone') {
        // 드론: 회전 추락
        rootTilt = 1.15 * dk; rootRoll = animT * 5.5; armLx = -0.5; armRx = 0.5; lean = 0.25;
      } else if (rig.enemyType === 'bulwark') {
        // 중장갑병: 앞으로 무너짐
        rootTilt = 1.3 * dk; hipsY = (rig.baseHipsY || 0.94) * 0.62; armLx = -0.4; armRx = -0.35; knL = 0.85; knR = 0.8; headX = 0.4;
      } else if (rig.enemyType === 'sorcerer') {
        // 술사: 공중으로 떠오르며 소멸
        rootTilt = -0.45 * dk; rootRoll = Math.sin(animT * 8) * 0.09; hipsY = (rig.baseHipsY || 0.94) + dk * 0.26; armLx = -1.5 * dk; armRx = -1.5 * dk; armLz = 0.55; armRz = -0.55;
      } else if (rig.enemyType === 'gunner') {
        rootTilt = -1.0 * dk; rootRoll = animT * 1.8 * dk; armLx = -0.4; armRx = -0.7; legLx = 0.35; legRx = -0.25;
      } else {
        rootTilt = -1.3 * dk; rootRoll = Math.sin(animT * 12) * 0.1 * (1 - dk);
      }
      applyPose(rig, { hipsY: hipsY, lean: lean, twist: 0, headX: 0.4, headY: 0, armLx: armLx, armLz: 0.9, armRx: armRx, armRz: -0.9, elbL: -0.3, elbR: -0.3, legLx: legLx, legRx: legRx, knL: 0.5, knR: 0.3, bobY: 0, rootTilt: rootTilt, rootRoll: rootRoll });
      return;
    }

    // 대기 / 걷기 / 달리기
    if (anim === 'IDLE' || anim === 'RUN' || anim === 'WALK' || anim === 'JUMP' || anim === 'GUARD') {
      bobY = br * (isHulk ? 0.03 : 0.018);
      armLz = 0.1 + br * 0.02; armRz = -0.1 - br * 0.02;
      legLx = 0; legRx = 0;
      if (anim === 'RUN' || anim === 'WALK') {
        const isWalk = anim === 'WALK';
        const sp = st.runSpeed || 1;
        const w = (isWalk ? (isHulk ? 4.5 : 6.6) : (isHulk ? 6.2 : 10.5)) * (0.75 + 0.25 * Math.min(1.4, sp));
        const cyc = t * w;
        const amp = isWalk ? (isHulk ? 0.42 : 0.48) : (isHulk ? 0.62 : 0.72);
        legLx = Math.sin(cyc) * amp; legRx = -Math.sin(cyc) * amp;
        knL = Math.max(0, Math.sin(cyc + 1.2)) * (isWalk ? 0.52 : (isHulk ? 0.7 : 0.9));
        knR = Math.max(0, Math.sin(cyc + Math.PI + 1.2)) * (isWalk ? 0.52 : (isHulk ? 0.7 : 0.9));
        armLx = -Math.sin(cyc) * amp * (isWalk ? 0.6 : 0.8); armRx = Math.sin(cyc) * amp * (isWalk ? 0.6 : 0.8);
        elbL = isWalk ? -0.28 : -0.45; elbR = isWalk ? -0.28 : -0.45;
        lean = isWalk ? (isHulk ? 0.12 : 0.08) : (isHulk ? 0.24 : 0.18);
        bobY = Math.abs(Math.sin(cyc)) * (isWalk ? 0.032 : (isHulk ? 0.085 : 0.055));
        twist = Math.sin(cyc) * (isWalk ? 0.04 : 0.08);
      }
      // [v4.1] 캐릭터별 전용 이동 모션 — 비행·무기·체형 특성 반영
      if ((anim === 'RUN' || anim === 'WALK') && rig.heroId) {
        const hid = rig.heroId; const _walk = anim === 'WALK';
        if (hid === 'mymanman') {
          lean = _walk ? 0.2 : 0.46; legLx = 0.34 + Math.sin(t * 5) * 0.05; legRx = 0.26 - Math.sin(t * 5) * 0.05; knL = 0.24; knR = 0.32;
          armLx = 0.8 + Math.sin(t * 9) * 0.06; armRx = 0.8 - Math.sin(t * 9) * 0.06; armLz = 0.34; armRz = -0.34; elbL = -0.25; elbR = -0.25;
          bobY = 0.05 + Math.sin(t * 7) * 0.025; twist = 0;
        } else if (hid === 'captain') {
          armLx = -1.15; armLz = 0.22; elbL = -0.95; armRx = Math.sin(t * (_walk ? 7 : 10.5)) * 0.6; armRz = -0.18; lean = 0.24;
        } else if (hid === 'thor') {
          armRx = 0.35 + Math.sin(t * (_walk ? 6.5 : 10)) * 0.22; armRz = -0.32; elbR = -0.28; armLx = -0.35 * Math.sin(t * (_walk ? 6.5 : 10)); armLz = 0.3; lean = _walk ? 0.1 : 0.24;
        } else if (hid === 'hulkman') {
          armLz = 0.42 + Math.sin(t * 6.2) * 0.06; armRz = -0.42 - Math.sin(t * 6.2) * 0.06; elbL = -0.38; elbR = -0.38;
        } else if (hid === 'doctorstrange' || hid === 'visionx' || hid === 'storm' || hid === 'jeangrey') {
          const spd = _walk ? 2.2 : 4.2; legLx = 0.16 + Math.sin(t * spd) * 0.04; legRx = 0.1 - Math.sin(t * spd) * 0.04; knL = 0.26; knR = 0.2;
          armLx = -0.85 + Math.sin(t * 3) * 0.05; armRx = -0.85 - Math.sin(t * 3) * 0.05; armLz = 0.34; armRz = -0.34; elbL = -0.35; elbR = -0.35;
          lean = hid === 'doctorstrange' ? 0.2 : 0.3; bobY = 0.06 + Math.sin(t * 3.2) * 0.03; twist = 0;
        } else if (hid === 'irondoom') {
          legLx = 0.18; legRx = 0.12; knL = 0.24; knR = 0.2; armRx = -0.75; armRz = -0.28; elbR = -0.5; armLx = -0.3; armLz = 0.3; lean = 0.26; bobY = 0.05 + Math.sin(t * 3.6) * 0.025;
        } else if (hid === 'mrfan') {
          armLx = -Math.sin(t * (_walk ? 5.6 : 8.8)) * 0.95; armRx = Math.sin(t * (_walk ? 5.6 : 8.8)) * 0.95; elbL = -0.2; elbR = -0.2; armLz = 0.28; armRz = -0.28; lean = 0.14;
        } else if (hid === 'invwoman') {
          armLx = -Math.sin(t * (_walk ? 7 : 11)) * 0.55; armRx = Math.sin(t * (_walk ? 7 : 11)) * 0.55; armLz = 0.36; armRz = -0.36; elbL = -0.4; elbR = -0.4; lean = 0.14; bobY = Math.abs(Math.sin(t * 7)) * 0.06;
        } else if (hid === 'torcho') {
          lean = 0.5; legLx = 0.42; legRx = 0.34; knL = 0.2; knR = 0.28; armLx = 0.85 + Math.sin(t * 14) * 0.08; armRx = 0.85 - Math.sin(t * 14) * 0.08; armLz = 0.42; armRz = -0.42; bobY = 0.07 + Math.sin(t * 11) * 0.03;
        } else if (hid === 'thing') {
          armLz = 0.36 + Math.sin(t * 6) * 0.05; armRz = -0.36 - Math.sin(t * 6) * 0.05; elbL = -0.5; elbR = -0.5; lean = 0.22; bobY = Math.abs(Math.sin(t * 6.6)) * 0.07;
        } else if (hid === 'wolverine') {
          lean = 0.38; armLx = -0.5 + Math.sin(t * 12) * 0.25; armRx = -0.5 - Math.sin(t * 12) * 0.25; armLz = 0.3; armRz = -0.3; elbL = -1.15; elbR = -1.15; hipsY = rig.baseHipsY - 0.07;
        } else if (hid === 'cyclops') {
          armLx = -0.5; armRx = -0.45; armLz = 0.25; armRz = -0.25; elbL = -0.85; elbR = -0.85; lean = 0.16;
        } else if (hid === 'spiderman') {
          // [v5.0] 거미줄 스윙 비행 — 몸을 앞으로 숙이고 양팔을 번갈아 뻗는 액션 런
          lean = 0.52; legLx = 0.5 + Math.sin(t * 9) * 0.1; legRx = 0.3 - Math.sin(t * 9) * 0.1; knL = 0.75; knR = 0.5;
          armLx = -1.2 + Math.sin(t * 11) * 0.65; armRx = -1.2 - Math.sin(t * 11) * 0.65; armLz = 0.22; armRz = -0.22; elbL = -0.3; elbR = -0.3;
          bobY = 0.08 + Math.sin(t * 8.5) * 0.05; twist = Math.sin(t * 9) * 0.12; hipsY = rig.baseHipsY - 0.06;
        }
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
        } else if (rig.heroId === 'mrfan') {
          armLx = -0.35 + br * 0.03; armRx = -0.35 + br * 0.03; armLz = 0.3; armRz = -0.3; elbL = -0.7; elbR = -0.7; twist = Math.sin(t * 0.7) * 0.05;
        } else if (rig.heroId === 'invwoman') {
          armLx = -0.45; armRx = -0.45; armLz = 0.38 + br * 0.04; armRz = -0.38 - br * 0.04; elbL = -0.55; elbR = -0.55; bobY += 0.02;
        } else if (rig.heroId === 'torcho') {
          armLx = -0.3 + br * 0.06; armRx = -0.3 + br * 0.06; armLz = 0.42; armRz = -0.42; elbL = -0.3; elbR = -0.3; bobY = Math.sin(t * 4.2) * 0.05;
        } else if (rig.heroId === 'thing') {
          armLx = 0.1; armRx = 0.1; armLz = 0.26 + br * 0.04; armRz = -0.26 - br * 0.04; elbL = -0.5; elbR = -0.5; lean = 0.1;
        } else if (rig.heroId === 'wolverine') {
          armLx = -0.3; armRx = -0.3; armLz = 0.3; armRz = -0.3; elbL = -0.95; elbR = -0.95; lean = 0.12; headX = 0.04 + br * 0.02;
        } else if (rig.heroId === 'cyclops') {
          armLx = 0.06; armRx = -0.55 + br * 0.03; armRz = 0.28; elbR = -1.25; headX = 0.02;
        } else if (rig.heroId === 'storm') {
          bobY = Math.sin(t * 2.2) * 0.05; armLx = -0.2; armRx = -0.2; armLz = 0.45 + br * 0.05; armRz = -0.45 - br * 0.05; elbL = -0.3; elbR = -0.3; headX = -0.05;
        } else if (rig.heroId === 'jeangrey') {
          bobY = Math.sin(t * 2.0) * 0.05; armLx = -0.15; armRx = -0.15; armLz = 0.55 + br * 0.05; armRz = -0.55 - br * 0.05; elbL = -0.25; elbR = -0.25; headX = -0.04;
        } else if (rig.heroId === 'spiderman') {
          // 웅크린 거미 자세 — 무게중심 낮게, 양손 바닥 가까이
          bobY = Math.sin(t * 3.1) * 0.03; hipsY = rig.baseHipsY - 0.12; lean = 0.3 + br * 0.03; headX = -0.12;
          armLx = -0.55 + br * 0.04; armRx = -0.55 + br * 0.04; armLz = 0.5; armRz = -0.5; elbL = -0.7; elbR = -0.7;
          legLx = -0.35; legRx = 0.25; knL = 0.85; knR = 0.7; twist = Math.sin(t * 1.3) * 0.07;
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
      const vk = String(st.variant || '').toLowerCase();
      if (vk === 'kick') {
        // [REBORN MAX] 콤보 2타 — 킥: 축발에 무게중심을 두고 골반→몸통→팔 반동 회전
        const cham = p < 0.26 ? (p / 0.26) : (p < 0.6 ? 1 : Math.max(0, 1 - (p - 0.6) / 0.4));
        const ext = p < 0.26 ? 0 : (p < 0.6 ? Math.min(1, (p - 0.26) / 0.2) : Math.max(0, 1 - (p - 0.6) / 0.4));
        const spin = heroId === 'wolverine' || heroId === 'jeangrey' || heroId === 'invwoman';
        const stomp = heroId === 'hulkman' || heroId === 'thing';
        const stretch = heroId === 'mrfan';
        legRx = -0.55 * cham - (spin ? 1.25 : (stomp ? 0.95 : 1.25)) * ext;
        knR = Math.max(0, 1.45 * cham - 1.35 * ext);
        legLx = 0.08 + 0.12 * ext; knL = 0.22 + 0.14 * ext + (stomp ? 0.2 : 0);
        hipsY = (rig.baseHipsY || 0.94) - 0.02 - 0.06 * ext + (spin ? 0.06 * ext : 0);
        lean = -0.1 - 0.16 * ext + (stomp ? 0.16 * ext : 0);
        twist = (spin ? 0.62 : 0.3) * ext;
        armLx = 0.42 - 0.25 * ext; armLz = 0.36 + 0.2 * ext; elbL = -0.55;
        armRx = 0.5 + 0.24 * ext; armRz = -0.42 - 0.24 * ext; elbR = -0.55;
        headY = -0.12 * ext; bobY = spin ? 0.04 * ext : 0;
        if (stretch) legRx = -0.5 * cham - 1.75 * ext;
        if (stomp) { armLx = 0.75; armRx = 0.75; armLz = 0.3; armRz = -0.3; }
      } else if (vk === 'heavy') {
        // [REBORN MAX] 콤보 3타(피니셔) — 하체를 깊게 내리고 어깨·허리 회전을 실어 화력 집중
        const wind = p < 0.42 ? p / 0.42 : 1;
        const slam = p >= 0.42 ? Math.min(1, (p - 0.42) / 0.16) : 0;
        const rec = p > 0.72 ? (p - 0.72) / 0.28 : 0;
        const smashK = slam * (1 - rec * 0.55);
        const blaster = heroId === 'mymanman' || heroId === 'visionx' || heroId === 'cyclops' || heroId === 'irondoom' || heroId === 'doctorstrange' || heroId === 'torcho' || heroId === 'storm' || heroId === 'jeangrey' || heroId === 'invwoman';
        const brutish = heroId === 'hulkman' || heroId === 'thing';
        if (brutish) {
          armLx = -2.7 * wind + smashK * 3.05; armRx = -2.7 * wind + smashK * 3.05;
          armLz = 0.26; armRz = -0.26; elbL = -0.22; elbR = -0.22;
          lean = -0.2 * wind + 0.5 * smashK; twist = 0.14 * smashK - 0.1 * wind;
          hipsY = (rig.baseHipsY || 0.94) - 0.04 - 0.2 * smashK; legLx = -0.34; legRx = 0.3; knL = 0.3 + 0.35 * smashK; knR = 0.3 + 0.3 * smashK; headX = 0.16 * smashK;
        } else if (blaster) {
          armLx = -0.9 - 1.05 * wind + 0.5 * smashK; armRx = -0.9 - 1.05 * wind + 0.5 * smashK;
          armLz = 0.18 - 0.1 * smashK; armRz = -0.18 + 0.1 * smashK; elbL = -0.85 * wind + 1.0 * smashK; elbR = -0.85 * wind + 1.0 * smashK;
          lean = -0.16 * wind + 0.24 * smashK; twist = 0.18 * wind - 0.3 * smashK;
          hipsY = (rig.baseHipsY || 0.94) - 0.1 * smashK; legLx = -0.26; legRx = 0.24; knL = 0.34 * smashK; knR = 0.3 * smashK; headX = 0.04;
        } else if (heroId === 'thor' || heroId === 'captain') {
          armRx = -2.9 * wind + smashK * 3.1; armLx = -1.0 * wind + smashK * 1.2;
          armLz = 0.24; armRz = -0.16; elbL = -0.3; elbR = -0.18;
          lean = -0.2 * wind + 0.42 * smashK; twist = -0.26 * wind + 0.4 * smashK;
          hipsY = (rig.baseHipsY || 0.94) - 0.14 * smashK; legLx = -0.32; legRx = 0.28; knL = 0.28 + 0.3 * smashK; knR = 0.28 + 0.25 * smashK;
        } else {
          armRx = -2.2 * wind + smashK * 3.0; armLx = -2.2 * wind + smashK * 2.4;
          armLz = 0.2; armRz = -0.2; elbL = -0.25; elbR = -0.25;
          lean = -0.14 * wind + 0.34 * smashK; twist = -0.3 * wind + 0.5 * smashK;
          hipsY = (rig.baseHipsY || 0.94) - 0.1 * smashK; legLx = -0.3; legRx = 0.26; knL = 0.3 + 0.25 * smashK; knR = 0.3;
        }
      } else if (rig.heroId === 'hulkman') {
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
      } else if (rig.heroId === 'mymanman') {
        // 리펄서 양손 트윈 블라스트
        const chg = p < 0.3 ? p / 0.3 : p < 0.62 ? 1 : Math.max(0, 1 - (p - 0.62) / 0.3);
        armLx = -1.0 - chg * 0.75; armRx = -1.0 - chg * 0.75; armLz = 0.2 - chg * 0.12; armRz = -0.2 + chg * 0.12; elbL = -0.35 * (1 - chg); elbR = -0.35 * (1 - chg);
        lean = 0.08 + (p > 0.3 ? 0.14 : -0.1); headX = 0.02; bobY = 0.06 + Math.sin(t * 30) * 0.012; legLx = -0.22; legRx = 0.26; knL = 0.25;
      } else if (rig.heroId === 'visionx' || rig.heroId === 'irondoom' || rig.heroId === 'thor' || rig.heroId === 'captain') {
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
      } else if (rig.heroId === 'mrfan') {
        // 고무 팔 스트라이크 — 몸을 뒤로 젖혔다가 팔을 길게 뻗음
        if (p < 0.34) { armRx = 0.5 * (p / 0.34); armLx = 0.25 * (p / 0.34); twist = -0.25 * (p / 0.34); lean = -0.12; }
        else { const th = Math.min(1, (p - 0.34) / 0.2); armRx = 0.5 - th * 2.05; armLx = 0.25 - th * 1.45; armRz = -0.06; armLz = 0.12; elbL = -0.05; elbR = -0.05; twist = -0.25 + th * 0.6; lean = -0.12 + th * 0.3; }
        legLx = -0.25; legRx = 0.22; knL = 0.3; bobY = big ? 0.05 * Math.sin(p * Math.PI) : 0;
      } else if (rig.heroId === 'invwoman') {
        // 포스 필드 볼트 — 앞으로 손바닥을 밀어냄
        const push = p < 0.35 ? p / 0.35 : Math.max(0, 1 - (p - 0.35) / 0.4);
        armRx = -1.25 - push * 0.35; armRz = 0.05 + push * 0.15; elbR = -0.55 * (1 - push); armLx = -0.45; armLz = 0.36; elbL = -0.45; lean = 0.1 + push * 0.16; twist = -0.2 + push * 0.3;
        bobY = 0.05 + push * 0.04; legLx = -0.15; legRx = 0.18;
      } else if (rig.heroId === 'torcho') {
        // 화염 방사 — 두 팔을 앞으로 뻗어 불꽃을 내뿜음
        const blast = p < 0.3 ? p / 0.3 : Math.max(0, 1 - (p - 0.3) / 0.45);
        armRx = -1.35 - blast * 0.3; armLx = -1.35 - blast * 0.3; armRz = -0.12 + blast * 0.1; armLz = 0.12 - blast * 0.1; elbL = -0.12; elbR = -0.12; lean = 0.06 + blast * 0.14; twist = Math.sin(t * 17) * 0.04; headX = 0.02; legLx = -0.12; legRx = 0.14;
      } else if (rig.heroId === 'thing') {
        // 락 피스트 — 묵직하게 들어올렸다 내리찍기
        const raise = p < 0.38 ? p / 0.38 : 0; const smash = p >= 0.38 ? Math.min(1, (p - 0.38) / 0.22) : 0;
        armRx = p < 0.38 ? -2.6 * raise : -2.6 + smash * 2.8; armLx = p < 0.38 ? -1.1 * raise : -1.1 + smash * 1.2; armRz = -0.18; armLz = 0.18; elbL = -0.3; elbR = -0.3;
        lean = p < 0.38 ? -0.14 : 0.34 * smash; hipsY = rig.baseHipsY - smash * 0.1; legLx = -0.3; legRx = 0.26; knL = 0.45; knR = 0.4;
      } else if (rig.heroId === 'wolverine') {
        // 아다만티움 클로 — 좌우 교차 연속 베기
        const sw = Math.sin(p * Math.PI * 2 - Math.PI / 2);
        armRx = -1.25 + sw * 0.75; armRz = -0.12; elbR = -0.35; armLx = -1.25 - sw * 0.75; armLz = 0.12; elbL = -0.35;
        twist = sw * 0.3; lean = 0.24; hipsY = rig.baseHipsY - 0.05; legLx = -0.25; legRx = 0.22; knL = 0.4;
      } else if (rig.heroId === 'cyclops') {
        // 옵틱 빔 — 바이저 손짓 후 상체로 발사
        if (p < 0.32) { armRx = -2.35 * (p / 0.32); armRz = 0.34; elbR = -1.15; lean = -0.08; }
        else { armRx = -1.5; armRz = 0.1; elbR = -0.35; lean = 0.14; }
        armLx = -0.25; armLz = 0.3; headX = -0.12; bobY = 0.03; legLx = -0.18; legRx = 0.2; knL = 0.25;
      } else if (rig.heroId === 'storm') {
        // 번개 소환 — 팔을 하늘로 올림
        const rise = p < 0.4 ? p / 0.4 : Math.max(0, 1 - (p - 0.4) / 0.45);
        armRx = -1.2 - rise * 1.1; armLx = -1.0 - rise * 0.8; armRz = -0.3; armLz = 0.3; elbL = -0.2; elbR = -0.2; headX = -0.24 * rise; lean = -0.1 * rise; bobY = 0.06 + rise * 0.08; legLx = -0.1; legRx = 0.1;
      } else if (rig.heroId === 'jeangrey') {
        // 염력 타격 — 손을 앞으로 내밀어 텔레키네틱 충격
        const push = p < 0.36 ? p / 0.36 : Math.max(0, 1 - (p - 0.36) / 0.4);
        armRx = -1.3 - push * 0.35; armLx = -1.2 - push * 0.25; armRz = -0.18; armLz = 0.18; elbL = -0.25; elbR = -0.25; lean = 0.06 + push * 0.12; bobY = 0.05 + push * 0.05; twist = -0.14 + push * 0.24; legLx = -0.1; legRx = 0.12;
      } else if (rig.heroId === 'spiderman') {
        // [v5.0] 웹 슈터 — 한 팔을 앞으로 뻗어 손목에서 거미줄을 발사, 반동으로 몸이 젖혀짐
        const th = p < 0.3 ? p / 0.3 : Math.max(0, 1 - (p - 0.3) / 0.45);
        const alt = Math.floor(t * 6) % 2 === 0;
        armRx = -1.45 - th * 0.12; armRz = -0.08; elbR = -0.1; armLx = -0.75 - th * 0.35; armLz = 0.3; elbL = -0.85;
        if (alt) { armLx = -1.45 - th * 0.12; armLz = 0.08; elbL = -0.1; armRx = -0.75 - th * 0.35; armRz = -0.3; elbR = -0.85; }
        lean = 0.14 + th * 0.16; twist = (alt ? 1 : -1) * (0.12 + th * 0.24); headX = 0.02; hipsY = rig.baseHipsY - 0.1;
        legLx = -0.36; legRx = 0.3; knL = 0.7; knR = 0.55; bobY = big ? 0.05 * Math.sin(p * Math.PI) : 0;
      } else if (isBoss) {
        const arch = rig.bossArchetype || 'mech';
        const wind = p < 0.36 ? p / 0.36 : p < 0.66 ? 1 : Math.max(0, 1 - (p - 0.66) / 0.34);
        const strike = p >= 0.36 ? Math.min(1, (p - 0.36) / 0.18) : 0;
        if (arch === 'titan' || arch === 'brute') {
          // 양주먹을 머리 위로 모았다가 대지 강타
          const up = wind * 1.0;
          armLx = -2.6 * up + strike * 2.9 * (p > 0.66 ? 0.45 : 1); armRx = -2.6 * up + strike * 2.9 * (p > 0.66 ? 0.45 : 1);
          armLz = 0.32; armRz = -0.32; elbL = -0.28; elbR = -0.28;
          lean = p < 0.36 ? -0.28 * wind : 0.42 * Math.sin(Math.min(1, (p - 0.36) / 0.3) * Math.PI * 0.5);
          twist = p >= 0.36 ? 0.12 : -0.14; hipsY = rig.baseHipsY - (p >= 0.36 ? 0.16 * strike : 0.03) + Math.max(0, (p - 0.66)) * 0.12;
          legLx = -0.3; legRx = 0.26; knL = 0.5; knR = 0.45; headX = 0.15 * strike;
        } else if (arch === 'mech') {
          // 양 어깨 캐논/양팔 거치 후 반동
          armLx = -1.55 * (0.3 + wind * 0.65) + strike * 0.22; armRx = -1.55 * (0.3 + wind * 0.65) + strike * 0.22;
          armLz = 0.16; armRz = -0.16; elbL = -0.32; elbR = -0.32;
          lean = p < 0.36 ? -0.16 * wind : 0.12 - 0.16 * Math.sin(Math.min(1, (p - 0.36) / 0.2) * Math.PI);
          headX = 0.02; twist = Math.sin(p * Math.PI * 2) * 0.04; bobY = p > 0.36 ? 0.04 * Math.sin(p * 15) : 0;
          legLx = -0.14; legRx = 0.14;
        } else if (arch === 'sorcerer' || arch === 'cosmic') {
          // 마력/우주 에너지 충전 — 양팔을 들어올리고 부유
          armLx = -1.1 - wind * 0.95; armRx = -1.1 - wind * 0.95; armLz = 0.38 + strike * 0.4; armRz = -0.38 - strike * 0.4;
          elbL = -0.45 * wind; elbR = -0.45 * wind; lean = -0.14 * wind + 0.14 * strike; headX = -0.22 * wind + 0.05;
          twist = Math.sin(p * Math.PI * 1.5) * 0.12; hipsY = rig.baseHipsY + 0.16 * wind; bobY = 0.05 * Math.sin(p * Math.PI * 2);
          legLx = -0.12; legRx = 0.12; knL = 0.16; knR = 0.16;
        } else if (arch === 'assassin' || arch === 'beast') {
          // 낮게 웅크렸다가 빠르게 베기/돌진
          const lunge = p >= 0.36 ? Math.sin(Math.min(1, (p - 0.36) / 0.3) * Math.PI) : 0;
          armRx = p < 0.36 ? -2.2 * wind : -2.2 + strike * 3.0; armRz = -0.14; elbR = -0.28;
          armLx = p < 0.36 ? 0.25 * wind : -0.75 - lunge * 0.7; armLz = 0.34; elbL = -0.45;
          lean = 0.25 * wind + 0.28 * lunge; twist = p < 0.36 ? -0.35 : 0.36; hipsY = rig.baseHipsY - 0.15 * wind - 0.06 * lunge;
          legLx = -0.42 * lunge; legRx = 0.32 * lunge; knL = 0.48 + 0.3 * lunge; knR = 0.5; headX = 0.06;
        } else {
          armRx = p < 0.35 ? -2.4 * (p / 0.35) : p < 0.65 ? -2.4 + ((p - 0.35) / 0.3) * 2.9 : 0.5;
          armRz = -0.15; elbR = -0.3; lean = p > 0.35 ? 0.25 : -0.12; twist = p > 0.35 ? 0.25 : -0.2;
          armLx = -0.2; armLz = 0.3; legLx = -0.2; legRx = 0.2;
        }
      } else if (rig.enemyType === 'gunner') {
        // 에너지 사수 — 양팔 캐논 조준 후 반동
        const rec = p > 0.38 ? Math.sin(Math.min(1, (p - 0.38) / 0.3) * Math.PI) : 0;
        armRx = -1.45 - rec * 0.22; armRz = -0.06; elbR = -0.12; armLx = -1.2; armLz = 0.18; elbL = -0.35;
        lean = 0.05 - rec * 0.16; headX = 0.02; bobY = rec * 0.03; legLx = -0.12; legRx = 0.14;
      } else if (rig.enemyType === 'sorcerer') {
        // 암흑 술사 — 지팡이를 들어올려 구체 집중
        const rise = p < 0.45 ? p / 0.45 : 1;
        armRx = -0.7 - 1.7 * rise; armRz = -0.2; elbR = -0.25; armLx = -0.4 - 0.8 * rise; armLz = 0.36; elbL = -0.55;
        lean = -0.14 * rise; headX = -0.18 * rise; hipsY = rig.baseHipsY + 0.12 * rise; bobY = 0.05 * Math.sin(p * Math.PI * 2); legLx = -0.08; legRx = 0.08;
      } else if (rig.enemyType === 'drone') {
        // 공중 드론 — 앞으로 기울며 폭탄 투하
        const dive = p < 0.4 ? p / 0.4 : Math.max(0, 1 - (p - 0.4) / 0.6);
        rootTilt = 0.38 * dive; bobY = -0.1 * dive; armLx = -0.3 * dive; armRx = 0.3 * dive;
      } else if (rig.enemyType === 'bulwark') {
        // 방패 중장갑병 — 방패 밀치기
        armLx = p < 0.36 ? -1.4 * (p / 0.36) : p < 0.68 ? -1.4 - ((p - 0.36) / 0.32) * 0.65 : -2.05 + (p - 0.68) / 0.32 * 2.05;
        armLz = 0.16; elbL = -0.2; twist = p > 0.36 ? 0.28 : -0.22; lean = p > 0.36 ? 0.24 : -0.08; legLx = -0.26; legRx = 0.22; knL = 0.34;
      } else {
        // 돌격 보병 — 개머리판/총검 휘두르기
        armRx = p < 0.35 ? -1.9 * (p / 0.35) : p < 0.65 ? -1.9 + ((p - 0.35) / 0.3) * 2.6 : 0.7 - (p - 0.65) / 0.35 * 0.7;
        armRz = -0.1; elbR = -0.3; lean = p > 0.35 ? 0.28 : -0.08; twist = p > 0.35 ? 0.3 : -0.18;
        armLx = -0.3; armLz = 0.3; legLx = -0.3; legRx = 0.26; knL = 0.3;
      }
    } else if (anim === 'JUMP_ATTACK') {
      // [REBORN MAX] 점프 공격·공중 콤보 1~2타 — 도약 후 내려찍는 자세
      const rise = Math.sin(Math.min(1, p) * Math.PI);
      lean = 0.18 + 0.22 * p; twist = -0.24 + 0.4 * p;
      armRx = -2.55 + p * 1.6; armLx = -1.7 + p * 0.8; armLz = 0.3; armRz = -0.26; elbL = -0.3; elbR = -0.2;
      legLx = -0.72 - 0.3 * p; legRx = -0.3 + 0.2 * p; knL = 1.05; knR = 0.75; hipsY = (rig.baseHipsY || 0.94) + 0.05 * rise; headX = 0.1;
      bobY = 0.04 * rise; rootTilt = 0.18 * p;
    } else if (anim === 'AIR_COMBO') {
      // [REBORN MAX] 공중 회전 피니셔 — 몸을 옆으로 돌려 회오리 킥
      const sp = Math.min(1, animT / Math.max(0.18, animDur || 0.34));
      rootRoll = Math.sin(sp * Math.PI * 2) * 0.42;
      hipsY = (rig.baseHipsY || 0.94) + 0.06; lean = 0.14; twist = sp * 1.0 - 0.5;
      legRx = -1.55; knR = 0.1; legLx = -0.28; knL = 0.7; armLx = 0.5; armLz = 0.6; armRx = -0.6; armRz = -0.5; elbL = -0.5; elbR = -0.4; headX = -0.1;
    } else if (anim === 'AIR_HIT') {
      // [REBORN MAX] 에어본(공중 피격) — 몸이 뒤로 젖혀지며 팔다리를 휘저으며 떠 있음
      const fl = Math.sin(t * 17) * 0.5 + 0.5;
      lean = -0.78 - 0.22 * fl; headX = -0.36; twist = Math.sin(t * 13) * 0.3;
      armLx = -1.5 - fl * 0.4; armRx = -1.25 + fl * 0.5; armLz = 0.7; armRz = -0.7; elbL = -0.4; elbR = -0.5;
      legLx = -0.65 + fl * 0.45; legRx = 0.35 - fl * 0.45; knL = 0.85; knR = 0.65;
      rootTilt = -0.5 - 0.28 * fl; rootRoll = Math.sin(t * 9) * 0.35; bobY = Math.sin(t * 11) * 0.04;
    } else if (anim === 'DOWN') {
      // [REBORN MAX] 넉다운(넘어짐) — 바닥에 쓰러졌다가 일어나는 모션
      const dk = Math.min(1, animT / 0.16);
      const rise = animDur > 0 ? Math.max(0, (animT - (animDur - 0.22)) / 0.22) : 0;
      const fall = 1 - rise;
      rootTilt = -1.48 * dk * fall + (1 - dk) * 0.6;
      hipsY = (rig.baseHipsY || 0.94) * (0.34 + 0.06 * Math.sin(animT * 22) * (1 - dk) + 0.4 * rise);
      rootRoll = 0.12 * Math.sin(animT * 16) * (1 - dk) * fall;
      lean = -0.15; headX = -0.25; armLx = -0.3; armRx = -0.3; armLz = 0.95; armRz = -0.95; elbL = -0.2; elbR = -0.2;
      legLx = -0.25 * fall; legRx = 0.18 * fall; knL = 0.35 + 0.4 * rise; knR = 0.3 + 0.3 * rise;
    } else if (anim === 'EVADE') {
      // [REBORN MAX] 적 회피 기동 — 낮게 몸을 숙여 옆으로 미끄러지는 사이드스텝
      const ed = st.evadeDir || 1;
      const ep = Math.sin(Math.min(1, animT / Math.max(0.14, animDur || 0.24)) * Math.PI);
      hipsY = (rig.baseHipsY || 0.94) * 0.78; lean = 0.34; twist = 0.34 * ed; rootRoll = 0.5 * ed * ep;
      legLx = -0.55 * ep; legRx = 0.42 * ep; knL = 0.8 * ep + 0.2; knR = 0.75 * ep + 0.2;
      armLx = 0.5; armRx = 0.4; armLz = 0.55 + 0.3 * ep; armRz = -0.55 - 0.3 * ep; elbL = -0.5; elbR = -0.5; headY = -0.2 * ed;
    } else if (anim === 'ROAR') {
      // [REBORN MAX] 보스 페이즈 전환 포효 — 가슴을 펴고 양팔을 벌려 포효
      const rp = Math.sin(Math.min(1, animT / Math.max(0.2, animDur || 0.8)) * Math.PI);
      lean = -0.3 * rp; headX = -0.45 * rp; hipsY = (rig.baseHipsY || 0.94) + 0.06 * rp;
      armLx = -0.6 - 0.9 * rp; armRx = -0.6 - 0.9 * rp; armLz = 0.5 + 0.7 * rp; armRz = -0.5 - 0.7 * rp; elbL = -0.35; elbR = -0.35;
      legLx = -0.2 * rp; legRx = 0.2 * rp; knL = 0.3 * rp; knR = 0.3 * rp;
      twist = Math.sin(t * 26) * 0.05 * rp; rootRoll = Math.sin(t * 22) * 0.02 * rp;
    } else if (anim === 'HIT') {
      const hk = Math.min(1, animT / 0.16);
      lean = -0.34 - 0.12 * Math.sin(hk * Math.PI); headX = -0.25; armLx = -0.5; armRx = -0.5; armLz = 0.5; armRz = -0.5; legLx = 0.2; legRx = -0.15; twist = 0.12 * Math.sin(animT * 30);
      rootRoll = 0.08 * Math.sin(hk * Math.PI);
    } else if (anim === 'KNOCKBACK') {
      // 강타 시 뒤로 날아가는 모션 — 몸을 뒤로 젖히고 팔다리를 펄럭이며 회전
      const kk = Math.min(1, animT / Math.max(0.2, animDur || 0.4));
      const air = Math.sin(Math.min(1, kk) * Math.PI);
      lean = -0.95 - air * 0.35; headX = -0.42; twist = Math.sin(animT * 19) * 0.18;
      armLx = -1.35 - air * 0.45; armRx = -1.15 - air * 0.5; armLz = 0.75 + air * 0.3; armRz = -0.7 - air * 0.25;
      elbL = -0.45; elbR = -0.4; legLx = -0.75 * air - 0.2; legRx = 0.42 * air + 0.1; knL = 0.7 + air * 0.4; knR = 0.45 + air * 0.3;
      rootTilt = -0.32 * air; rootRoll = Math.sin(kk * Math.PI) * 0.45;
      bobY = air * 0.06;
    } else if (anim === 'STUN') {
      // 기절 — 무릎이 꺾이고 상체가 축 처지며 좌우로 비틀거림
      const sway = Math.sin(t * 7.5);
      hipsY = (rig.baseHipsY || 0.94) * 0.84;
      bobY = -0.03 + Math.sin(t * 9) * 0.012;
      lean = 0.26; headX = 0.38; headY = sway * 0.14; twist = sway * 0.16;
      armLx = 0.3 + sway * 0.06; armRx = 0.26 - sway * 0.06; armLz = 0.26; armRz = -0.26; elbL = -0.5; elbR = -0.5;
      legLx = -0.2; legRx = 0.14; knL = 0.62; knR = 0.52; rootRoll = sway * 0.07;
    } else if (anim === 'DODGE') {
      // [REBORN MAX] 히어로별 회피 모션 — 중량급 사이드스텝 / 비행·위상 활공 / 근접 구르기
      const dk2 = Math.min(1, animT / Math.max(0.12, animDur || 0.26));
      const dp = Math.sin(dk2 * Math.PI);
      if (heroId === 'hulkman' || heroId === 'thing') {
        hipsY = (rig.baseHipsY || 0.94) * 0.9; lean = 0.32; rootRoll = 0.18 * dp; armLz = 0.5; armRz = -0.5; legLx = -0.4 * dp; legRx = 0.4 * dp; knL = 0.6 * dp; knR = 0.5 * dp;
      } else if (heroId === 'visionx' || heroId === 'doctorstrange' || heroId === 'storm' || heroId === 'jeangrey' || heroId === 'mymanman' || heroId === 'torcho') {
        lean = 0.72; hipsY = (rig.baseHipsY || 0.94) + 0.16 * dp; bobY = 0.08 * dp;
        armLx = 1.05; armRx = 1.05; armLz = 0.35; armRz = -0.35; elbL = -0.2; elbR = -0.2;
        legLx = 0.34; legRx = 0.22; knL = 0.18; knR = 0.24; twist = 0.2; headX = -0.22;
      } else if (heroId === 'spiderman') {
        // [v5.0] 스파이더맨 — 공중 회전 백플립 회피
        rootRoll = dp * 1.5; rootTilt = -0.25 * dp; hipsY = (rig.baseHipsY || 0.94) + 0.3 * dp; lean = 0.3 * dp; twist = dp * 0.6;
        armLx = -0.6 - dp * 0.9; armRx = -0.6 - dp * 0.9; armLz = 0.4; armRz = -0.4; elbL = -0.25; elbR = -0.25;
        legLx = -0.85 * dp; legRx = -0.5 * dp; knL = 1.2 * dp + 0.1; knR = 1.0 * dp + 0.1; headX = -0.15 * dp;
      } else {
        lean = 0.55 + 0.3 * dp; legLx = -0.9 * dp; legRx = 0.62 * dp; knL = 1.0 * dp + 0.2; knR = 0.8 * dp + 0.1;
        armLx = 0.5 + 0.3 * dp; armRx = 0.5 + 0.3 * dp; armLz = 0.3; armRz = -0.3; hipsY = (rig.baseHipsY || 0.94) * 0.8 - 0.05 * dp; bobY = -0.05 * dp; rootTilt = 0.3 * dp;
      }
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
      } else if (rig.heroId === 'mrfan') {
        // 고무 회오리 — 양팔을 길게 뻗어 회전
        if (ut < 0.34) { armLx = -1.2; armRx = -1.2; armLz = 0.36; armRz = -0.36; lean = -0.12; }
        else { twist = Math.sin(after * 13) * 0.7; armLx = -1.55; armRx = -1.55; armLz = 0.62 + Math.sin(after * 9) * 0.2; armRz = -0.62 - Math.sin(after * 9) * 0.2; elbL = -0.08; elbR = -0.08; bobY = 0.12; lean = 0.08; }
      } else if (rig.heroId === 'invwoman') {
        // 포스 필드 노바 — 양손을 모았다가 크게 확장
        if (ut < 0.34) { armLx = -1.15; armRx = -1.15; armLz = 0.2; armRz = -0.2; elbL = -0.9; elbR = -0.9; lean = -0.08; }
        else { const q = Math.min(1, after / 0.45); armLx = -1.45; armRx = -1.45; armLz = 0.3 + q * 0.6; armRz = -0.3 - q * 0.6; elbL = -0.15; elbR = -0.15; headX = -0.2; bobY = 0.16 * q; }
      } else if (rig.heroId === 'torcho') {
        // 슈퍼노바 — 몸을 불꽃처럼 펼치며 상승
        const q = Math.min(1, ut / 0.5);
        armLx = -1.3 - q * 0.9; armRx = -1.3 - q * 0.9; armLz = 0.45 + q * 0.4; armRz = -0.45 - q * 0.4; elbL = -0.1; elbR = -0.1;
        lean = -0.18 * q; headX = -0.25; bobY = 0.2 * Math.sin(Math.min(1, ut / 2) * Math.PI); twist = Math.sin(ut * 4) * 0.1; legLx = -0.12; legRx = 0.12;
      } else if (rig.heroId === 'thing') {
        // 클로버링 타임 — 양주먹 지면 연타
        const q = (after % 0.42) / 0.42;
        armLx = q < 0.45 ? -2.7 * (q / 0.45) : -2.7 + ((q - 0.45) / 0.55) * 2.9; armRx = armLx;
        armLz = 0.25; armRz = -0.25; elbL = -0.25; elbR = -0.25; lean = q > 0.45 ? 0.45 : -0.2; hipsY = rig.baseHipsY - (q > 0.45 ? 0.16 : 0.02); legLx = -0.32; legRx = 0.28; knL = 0.6; knR = 0.5;
      } else if (rig.heroId === 'wolverine') {
        // 광란의 연속 베기 — 좌우 팔 교차
        const sw = Math.sin(after * 22);
        armRx = -1.35 + sw * 0.9; armLx = -1.35 - sw * 0.9; armLz = 0.22; armRz = -0.22; elbL = -0.5; elbR = -0.5;
        twist = sw * 0.38; lean = 0.24; hipsY = rig.baseHipsY - 0.1; legLx = -0.35; legRx = 0.3; knL = 0.55; knR = 0.5;
      } else if (rig.heroId === 'cyclops') {
        // 옵틱 데바스테이션 — 바이저를 누르고 빔 발사 자세
        if (ut < 0.34) { armRx = -2.5; armRz = 0.32; elbR = -1.1; armLx = -0.3; armLz = 0.3; lean = -0.1; }
        else { armRx = -1.55; armRz = -0.04; elbR = -0.2; armLx = -0.3; armLz = 0.35; lean = 0.1; headX = -0.16; bobY = 0.05; legLx = -0.2; legRx = 0.22; }
      } else if (rig.heroId === 'storm') {
        // 템페스트 — 부양해 양팔을 벌리고 폭풍 집중
        const q = Math.min(1, ut / 0.5);
        armLx = -1.9 * q; armRx = -1.9 * q; armLz = 0.55 + q * 0.35; armRz = -0.55 - q * 0.35; elbL = -0.15; elbR = -0.15;
        headX = -0.28 * q; lean = -0.12 * q; bobY = 0.2 * Math.sin(Math.min(1, ut / 2) * Math.PI); twist = Math.sin(ut * 3.2) * 0.12; legLx = -0.12; legRx = 0.12;
      } else if (rig.heroId === 'jeangrey') {
        // 피닉스 포스 — 불사조 날개처럼 양팔을 펼쳐 부양
        const q = Math.min(1, ut / 0.55);
        armLx = -1.3; armRx = -1.3; armLz = 0.35 + q * 0.85; armRz = -0.35 - q * 0.85; elbL = -0.25; elbR = -0.25;
        headX = -0.24; lean = -0.14 * q; bobY = 0.24 * Math.sin(Math.min(1, ut / 2.1) * Math.PI); twist = Math.sin(ut * 3) * 0.12; legLx = -0.1; legRx = 0.1;
      } else if (rig.heroId === 'spiderman') {
        // [v5.0] 스파이더 스트라이크 — 한쪽 팔로 거미줄을 쏴 그네타기, 양팔 교차 발사
        const sw = Math.sin(after * 15);
        armRx = -2.2 + sw * 0.9; armRz = -0.12; elbR = -0.2; armLx = -2.2 - sw * 0.9; armLz = 0.12; elbL = -0.2;
        twist = sw * 0.5; lean = 0.34 + (ut < 0.34 ? -0.2 : 0.1); hipsY = rig.baseHipsY - 0.14;
        legLx = -0.55 + sw * 0.2; legRx = 0.45 - sw * 0.2; knL = 0.95; knR = 0.85; headX = -0.1; bobY = 0.1 + Math.abs(sw) * 0.08;
      } else {
        armRx = -1.8; armLx = -1.2; lean = 0.1; bobY = 0.08;
      }
    }

    applyPose(rig, { hipsY: hipsY, lean: lean, twist: twist, headX: headX, headY: headY, armLx: armLx, armLz: armLz, armRx: armRx, armRz: armRz, elbL: elbL, elbR: elbR, legLx: legLx, legRx: legRx, knL: knL, knR: knR, bobY: bobY, rootTilt: rootTilt, rootRoll: rootRoll });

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
      if (rig.flameNodes) {
        rig.flameNodes.forEach(function (c) { if (c && c.material && c.material.emissiveIntensity) c.scale.y = 0.24 * fl; });
      } else {
        rig.joints.kneeL.children.forEach(function (c) { if (c.material && c.material.emissiveIntensity) c.scale.y = 0.24 * fl; });
      }
    }
    if (rig.orb) {
      const pulse = 1 + Math.sin(t * 4) * 0.06 + (st.rageMode ? 0.12 : 0);
      rig.orb.scale.setScalar(pulse);
    }
    if (rig.cosmicOrbs) {
      rig.cosmicOrbs.rotation.y = t * 0.85;
      rig.cosmicOrbs.position.y = (rig.cosmicOrbs.position.y || 2.0) + Math.sin(t * 2.2) * 0.015;
    }
    if (rig.mysticRingsBoss) rig.mysticRingsBoss.forEach(function (r, i) { r.rotation.y = t * (i ? -0.7 : 0.55); r.rotation.z = Math.sin(t * 1.6 + i) * 0.16; });
    if (rig.bossHalo) { rig.bossHalo.rotation.y = t * 1.15; rig.bossHalo.position.y = 2.72 + Math.sin(t * 2.4) * 0.08; }
    // [v4.0] 보스 페이즈 오라 — 체력 단계가 오를수록 링이 커지고 밝아지며 색이 바뀐다
    if (rig.phaseAura) {
      const ph = st.bossPhase || 1;
      const rage = st.rageMode || st.enraged;
      const k = 1 + (ph - 1) * 0.16 + (rage ? 0.1 : 0);
      rig.phaseAura.rotation.y = t * (0.35 + ph * 0.14);
      rig.phaseAura.children.forEach(function (m, i) {
        m.rotation.z += (i ? -0.004 : 0.007) * (1 + ph * 0.25);
        const base = i ? 1.12 : 1.55;
        m.scale.set(base * k, base * k, 1);
        m.material.opacity = (i ? 0.24 : 0.42) * (0.78 + 0.22 * Math.sin(t * 3.5 + i * 1.6)) * (rage ? 1.35 : 1) * Math.min(1, 0.72 + ph * 0.12);
      });
      if (st.phaseColor) {
        if (rig._phaseCol !== st.phaseColor) {
          rig._phaseCol = st.phaseColor;
          if (rig.phaseAuraMat) rig.phaseAuraMat.color.set(st.phaseColor);
          if (rig.phaseAuraMat2) rig.phaseAuraMat2.color.set(st.phaseColor);
        }
      }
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
      rig.root.rotation.z = q.rootRoll || 0;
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
      /* [v7.14] probe 컨텍스트 즉시 반납 */
      if (g) { try { const lx = g.getExtension('WEBGL_lose_context'); if (lx) lx.loseContext(); } catch (e0) {} }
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
      if (global.GLBModels && !rig.fromGLB) {
        try { var pr = global.GLBModels.load('hero', ctl.heroId); if (pr && pr.catch) pr.catch(function () {}); } catch (e) {}
      }
    }
    let glbUnsub = null;
    if (global.GLBModels) {
      try {
        glbUnsub = global.GLBModels.onLoad(function (kind, id) {
          if (ctl.disposed) return;
          if (kind === 'hero' && id === ctl.heroId && rig && !rig.fromGLB) {
            refresh();
            if (ctl.active) ctl.render();
          }
        });
      } catch (e) {}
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
      if (ctl.disposed) return;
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
      if (!ctl.active || ctl.disposed) { ctl.raf = null; return; }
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
    ctl.start = function () { if (ctl.disposed || ctl.active) return; ctl.active = true; ctl.lastTs = 0; ctl.resize(); if (!ctl.raf) ctl.raf = requestAnimationFrame(loop); };
    ctl.stop = function () { ctl.active = false; if (ctl.raf) { cancelAnimationFrame(ctl.raf); ctl.raf = null; } };
    ctl.setHero = function (id, tier) { ctl.heroId = id; ctl.tier = tier || 0; refresh(); if (ctl.active) ctl.render(); };
    ctl.setQuality = function (q) { ctl.quality = q || 'high'; renderer.shadowMap.enabled = ctl.quality !== 'low'; ctl.resize(); };
    ctl.resetView = function () { ctl.spin = -0.35; ctl.vel = 0; };
    ctl.dispose = function () {
      ctl.disposed = true; ctl.stop();
      // [FREEZE/메모리] 미리보기 WebGL 컨텍스트·리스너 반환 — 전투 3D 와 동시 점유하던 컨텍스트/VRAM 해제
      try { if (glbUnsub && global.GLBModels && global.GLBModels.offLoad) global.GLBModels.offLoad(glbUnsub); } catch (e) {}
      glbUnsub = null;
      if (rig) { try { scene.remove(rig.root); } catch (e) {} disposeRig(rig); rig = null; }
      try { renderer.dispose(); } catch (e) {}
      try { if (renderer.forceContextLoss) renderer.forceContextLoss(); } catch (e) {}
    };

    canvas.style.touchAction = 'pan-y';
    canvas.addEventListener('pointerdown', function (ev) {
      if (ctl.disposed) return;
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
    mat: mat, geo: geo, add: add, pivot: pivot, HERO_PALETTES: HERO_PALETTES, hoverOf: function (rig) { return rig && rig.hover ? rig.hover : 0; },
    info: function () { return { glb: JSON.parse(JSON.stringify(GLB_STATS)), gsap: !!global.gsap, gltfLoader: !!(T && T.GLTFLoader) }; }
  };
})(window);
