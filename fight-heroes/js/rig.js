/* =====================================================================
 * JU:GU FIGHT HEROES : 대격돌 — HERO RIG & PROCEDURAL ANIMATION
 *  - HEROES GLB(관절 트리: hips/torso/shoulderL·R/elbowL·R/handL·R/legL·R/kneeL·R)를
 *    THREE.GLTFLoader로 읽어 파이터별로 복제.
 *  - AnimationMixer 클립이 없으므로 17개 상태의 절차적 애니메이션 상태 머신을
 *    관절 회전(오일러)으로 구동: Idle·Walk·Run·Jump·Light·Heavy·Special·Ultimate·
 *    Block·Dodge·Hit·Knockback·Knockdown·GetUp·Victory·Defeat·Tag.
 *  - 히트 플래시(emissive), 아웃라인(역법선 헐), 팀 링.
 * ===================================================================== */
(function (global) {
  'use strict';
  const FH = global.FH = global.FH || {};
  const T = global.THREE;

  const JOINTS = ['hips', 'torso', 'shoulderL', 'shoulderR', 'elbowL', 'elbowR', 'handL', 'handR', 'legL', 'legR', 'kneeL', 'kneeR'];
  const CACHE = {};      // id -> raw gltf scene
  const LOADING = {};
  const _v = new T.Vector3();
  const _b = new T.Box3();
  const lerp = function (a, b, k) { return a + (b - a) * k; };
  const clamp01 = function (x) { return x < 0 ? 0 : x > 1 ? 1 : x; };
  const smooth = function (x) { x = clamp01(x); return x * x * (3 - 2 * x); };

  /* ---------------- 로딩 ---------------- */
  function b64ToBuf(b64) {
    const bin = global.atob(b64);
    const len = bin.length;
    const arr = new Uint8Array(len);
    for (let i = 0; i < len; i++) arr[i] = bin.charCodeAt(i);
    return arr.buffer;
  }
  function loadHero(id) {
    if (CACHE[id]) return Promise.resolve(CACHE[id]);
    if (LOADING[id]) return LOADING[id];
    LOADING[id] = new Promise(function (resolve) {
      const hero = FH.DATA.HERO_MAP[id];
      const url = hero ? hero.model : ('assets/models/hero_' + id + '.glb');
      try {
        const loader = new T.GLTFLoader();
        const done = function (gltf) { CACHE[id] = gltf.scene || (gltf.scenes && gltf.scenes[0]); resolve(CACHE[id]); };
        const fail = function () { CACHE[id] = null; resolve(null); };
        const b64 = FH.GLB_B64 && FH.GLB_B64[id];
        if (b64) loader.parse(b64ToBuf(b64), '', done, fail);   // 내장 GLB(JS) 우선 — 미니앱 오프라인 대응
        else loader.load(url, done, null, fail);                 // 폴백: 외부 .glb 파일
      } catch (e) { CACHE[id] = null; resolve(null); }
    });
    return LOADING[id];
  }
  function preload(ids, onProgress) {
    let done = 0;
    const total = ids.length;
    return Promise.all(ids.map(function (id) {
      return loadHero(id).then(function (r) { done++; if (onProgress) onProgress(done, total); return r; });
    }));
  }

  /* ---------------- 포즈 델타 (단위 rad) ---------------- */
  // 관절 규약: 팔·다리(아래로 뻗음)는 X음수=앞, X양수=뒤. 무릎 X양수=접힘.
  //            상체(torso) X양수=앞으로 기울임, Y양수=오른쪽 트위스트, Z양수=왼쪽 기울임.
  function zeroPose() {
    return {
      hipsY: 0, hipsRX: 0, hipsRY: 0,
      torsoRX: 0, torsoRY: 0, torsoRZ: 0,
      shL: [0, 0, 0], shR: [0, 0, 0],
      elL: [0, 0, 0], elR: [0, 0, 0],
      haL: [0, 0, 0], haR: [0, 0, 0],
      lgL: [0, 0, 0], lgR: [0, 0, 0],
      knL: [0, 0, 0], knR: [0, 0, 0],
      tiltX: 0, tiltZ: 0, tiltY: 0
    };
  }
  function stancePose() {
    const p = zeroPose();
    p.hipsY = -0.045;
    p.torsoRX = 0.05; p.torsoRY = 0.10;
    p.shL = [-0.60, 0.10, -0.32]; p.shR = [-0.76, -0.10, 0.30];
    p.elL = [-1.18, 0, 0]; p.elR = [-1.36, 0, 0];
    p.lgL = [-0.16, 0, -0.04]; p.lgR = [0.14, 0, 0.04];
    p.knL = [0.28, 0, 0]; p.knR = [0.24, 0, 0];
    return p;
  }
  function blendPose(a, b, k) {
    k = clamp01(k);
    const out = zeroPose();
    out.hipsY = lerp(a.hipsY, b.hipsY, k); out.hipsRX = lerp(a.hipsRX, b.hipsRX, k); out.hipsRY = lerp(a.hipsRY, b.hipsRY, k);
    out.torsoRX = lerp(a.torsoRX, b.torsoRX, k); out.torsoRY = lerp(a.torsoRY, b.torsoRY, k); out.torsoRZ = lerp(a.torsoRZ, b.torsoRZ, k);
    out.tiltX = lerp(a.tiltX, b.tiltX, k); out.tiltZ = lerp(a.tiltZ, b.tiltZ, k); out.tiltY = lerp(a.tiltY, b.tiltY, k);
    ['shL', 'shR', 'elL', 'elR', 'haL', 'haR', 'lgL', 'lgR', 'knL', 'knR'].forEach(function (j) {
      out[j][0] = lerp(a[j][0], b[j][0], k); out[j][1] = lerp(a[j][1], b[j][1], k); out[j][2] = lerp(a[j][2], b[j][2], k);
    });
    return out;
  }

  /* ---------------- 상태별 포즈 ---------------- */
  function poseIdle(t) {
    const p = stancePose();
    const b = Math.sin(t * 2.6), b2 = Math.sin(t * 5.2);
    p.hipsY += b * 0.022;
    p.torsoRX += b * 0.022; p.torsoRY += b * 0.05;
    p.shL[0] += b * 0.06; p.shR[0] -= b * 0.06;
    p.elL[0] -= b * 0.05; p.elR[0] += b * 0.05;
    p.knL[0] += b2 * 0.02; p.knR[0] -= b2 * 0.02;
    return p;
  }

  function poseWalk(phase, run) {
    const p = stancePose();
    const s = Math.sin(phase), c = Math.cos(phase);
    const amp = run ? 0.95 : 0.62;
    p.hipsY = -0.03 + Math.abs(c) * (run ? 0.06 : 0.03);
    p.torsoRX = run ? 0.26 : 0.08; p.torsoRY = s * (run ? 0.14 : 0.08);
    p.lgL = [-0.05 + s * amp, 0, -0.03]; p.lgR = [-0.05 - s * amp, 0, 0.03];
    p.knL = [Math.max(0, s) * (run ? 1.25 : 0.85) + 0.14, 0, 0];
    p.knR = [Math.max(0, -s) * (run ? 1.25 : 0.85) + 0.14, 0, 0];
    if (run) {
      p.shL = [-0.55 - s * 0.85, 0.05, -0.22]; p.shR = [-0.55 + s * 0.85, -0.05, 0.22];
      p.elL = [-1.55, 0, 0]; p.elR = [-1.55, 0, 0];
    } else {
      p.shL = [-0.40 - s * 0.45, 0.08, -0.22]; p.shR = [-0.40 + s * 0.45, -0.08, 0.22];
      p.elL = [-1.0, 0, 0]; p.elR = [-1.0, 0, 0];
    }
    return p;
  }

  function poseJump(vy, t) {
    const p = stancePose();
    const up = vy > 0;
    p.torsoRX = up ? 0.10 : 0.22;
    p.shL = up ? [-0.5, 0.1, -0.9] : [-0.2, 0.1, -1.35];
    p.shR = up ? [-0.5, -0.1, 0.9] : [-0.2, -0.1, 1.35];
    p.elL = [-0.9, 0, 0]; p.elR = [-0.9, 0, 0];
    if (up) {
      p.lgL = [-0.70, 0, -0.05]; p.knL = [1.15, 0, 0];
      p.lgR = [-0.20, 0, 0.05]; p.knR = [0.65, 0, 0];
    } else {
      p.lgL = [-0.32, 0, -0.05]; p.knL = [0.5, 0, 0];
      p.lgR = [0.10, 0, 0.05]; p.knR = [0.35, 0, 0];
    }
    p.hipsY = 0;
    return p;
  }

  function attackEnv(t, move) {
    // t: 상태 경과 프레임, move: {startup, active, recovery}
    const s = move.startup || 1, a = move.active || 1, r = move.recovery || 1;
    let wind = 0, strike = 0;
    if (t < s) { wind = smooth(t / s); strike = 0; }
    else if (t < s + a) { wind = 0; strike = Math.min(1, (t - s + 1) / 1.6); }
    else { wind = 0; strike = 1 - smooth((t - s - a) / r); }
    return { wind: wind, strike: strike };
  }

  function poseLight(hero, t, move) {
    const st = stancePose();
    const e = attackEnv(t, move);
    if (hero.anim === 'shoot') {
      const w = zeroPose(); w.torsoRY = -0.35; w.torsoRX = 0.04;
      w.shL = [-0.55, 0.45, -0.25]; w.shR = [-0.60, -0.45, 0.25]; w.elL = [-1.7, 0, 0]; w.elR = [-1.7, 0, 0];
      const s2 = zeroPose(); s2.torsoRX = 0.14; s2.torsoRY = 0.16;
      s2.shL = [-1.52, 0.16, -0.10]; s2.shR = [-1.52, -0.16, 0.10]; s2.elL = [-0.08, 0, 0]; s2.elR = [-0.08, 0, 0];
      s2.lgL = [-0.22, 0, -0.04]; s2.lgR = [0.20, 0, 0.04]; s2.knL = [0.3, 0, 0]; s2.knR = [0.22, 0, 0];
      let p = blendPose(st, w, e.wind); return blendPose(p, s2, e.strike);
    }
    if (hero.anim === 'kick') {
      const w = zeroPose(); w.torsoRY = 0.45; w.torsoRX = 0.05;
      w.lgR = [-0.25, 0, 0.05]; w.knR = [0.75, 0, 0]; w.lgL = [0.05, 0, -0.04]; w.knL = [0.35, 0, 0];
      w.shL = [-0.5, 0.1, -0.7]; w.shR = [-0.5, -0.1, 0.7]; w.elL = [-1.2, 0, 0]; w.elR = [-1.2, 0, 0];
      const s2 = zeroPose(); s2.torsoRY = -0.5; s2.torsoRX = -0.08; s2.torsoRZ = 0.18;
      s2.lgR = [-1.55, 0, 0.05]; s2.knR = [0.08, 0, 0]; s2.lgL = [0.10, 0, -0.04]; s2.knL = [0.22, 0, 0];
      s2.shL = [-0.55, 0.1, -0.85]; s2.shR = [-0.35, -0.1, 0.6]; s2.elL = [-1.3, 0, 0]; s2.elR = [-1.0, 0, 0];
      let p = blendPose(st, w, e.wind); return blendPose(p, s2, e.strike);
    }
    // punch
    const w = zeroPose(); w.torsoRY = 0.34; w.torsoRX = 0.03;
    w.shR = [0.38, -0.15, 0.34]; w.elR = [-1.85, 0, 0]; w.shL = [-0.85, 0.2, -0.28]; w.elL = [-1.3, 0, 0];
    w.lgL = [-0.2, 0, -0.04]; w.lgR = [0.2, 0, 0.04]; w.knL = [0.32, 0, 0]; w.knR = [0.26, 0, 0];
    const s2 = zeroPose(); s2.torsoRY = -0.48; s2.torsoRX = 0.16;
    s2.shR = [-1.60, 0.02, 0.06]; s2.elR = [-0.10, 0, 0]; s2.shL = [-0.45, 0.2, -0.42]; s2.elL = [-1.5, 0, 0];
    s2.lgL = [-0.36, 0, -0.04]; s2.knL = [0.40, 0, 0]; s2.lgR = [0.30, 0, 0.04]; s2.knR = [0.18, 0, 0];
    let p = blendPose(st, w, e.wind); return blendPose(p, s2, e.strike);
  }

  function poseHeavy(hero, t, move) {
    const st = stancePose();
    const e = attackEnv(t, move);
    if (hero.anim === 'shoot') {
      const w = zeroPose(); w.torsoRY = -0.55; w.torsoRX = -0.06; w.hipsY = -0.10;
      w.shL = [-0.35, 0.6, -0.35]; w.shR = [-0.35, -0.6, 0.35]; w.elL = [-1.9, 0, 0]; w.elR = [-1.9, 0, 0];
      w.lgL = [-0.3, 0, -0.06]; w.knL = [0.55, 0, 0]; w.lgR = [0.25, 0, 0.06]; w.knR = [0.45, 0, 0];
      const s2 = zeroPose(); s2.torsoRX = 0.30; s2.torsoRY = 0.22; s2.hipsY = -0.08;
      s2.shL = [-1.58, 0.24, -0.16]; s2.shR = [-1.58, -0.24, 0.16]; s2.elL = [0.02, 0, 0]; s2.elR = [0.02, 0, 0];
      s2.lgL = [-0.5, 0, -0.06]; s2.knL = [0.5, 0, 0]; s2.lgR = [0.35, 0, 0.06]; s2.knR = [0.28, 0, 0];
      let p = blendPose(st, w, e.wind); return blendPose(p, s2, e.strike);
    }
    if (hero.anim === 'kick') {
      const w = zeroPose(); w.torsoRY = 0.6; w.hipsY = -0.1; w.torsoRX = 0.0;
      w.lgR = [-0.35, 0, 0.08]; w.knR = [1.0, 0, 0]; w.lgL = [0.05, 0, -0.05]; w.knL = [0.45, 0, 0];
      w.shL = [-0.6, 0.3, -0.8]; w.shR = [-0.2, -0.4, 0.9]; w.elL = [-1.4, 0, 0]; w.elR = [-1.2, 0, 0];
      const s2 = zeroPose(); s2.torsoRY = -0.85; s2.torsoRZ = 0.3; s2.torsoRX = -0.12; s2.hipsY = 0.04;
      s2.lgR = [-2.0, 0, 0.12]; s2.knR = [0.05, 0, 0]; s2.lgL = [0.15, 0, -0.05]; s2.knL = [0.16, 0, 0];
      s2.shL = [-0.4, 0.2, -1.1]; s2.shR = [-0.2, -0.2, 0.5]; s2.elL = [-1.5, 0, 0]; s2.elR = [-0.9, 0, 0];
      let p = blendPose(st, w, e.wind); return blendPose(p, s2, e.strike);
    }
    // overhead smash
    const w = zeroPose(); w.torsoRY = 0.55; w.torsoRX = -0.16; w.hipsY = -0.06;
    w.shR = [-2.85, -0.15, 0.24]; w.elR = [-0.95, 0, 0]; w.shL = [-1.1, 0.3, -0.3]; w.elL = [-1.4, 0, 0];
    w.lgL = [0.1, 0, -0.05]; w.knL = [0.28, 0, 0]; w.lgR = [-0.12, 0, 0.05]; w.knR = [0.32, 0, 0];
    const s2 = zeroPose(); s2.torsoRY = -0.4; s2.torsoRX = 0.5; s2.hipsY = -0.22;
    s2.shR = [-0.55, 0.05, 0.12]; s2.elR = [-0.22, 0, 0]; s2.shL = [-0.2, 0.25, -0.55]; s2.elL = [-1.25, 0, 0];
    s2.lgL = [-0.55, 0, -0.05]; s2.knL = [0.75, 0, 0]; s2.lgR = [0.35, 0, 0.05]; s2.knR = [0.55, 0, 0];
    let p = blendPose(st, w, e.wind); return blendPose(p, s2, e.strike);
  }

  function poseSpecial(hero, t, move) {
    const st = stancePose();
    const e = attackEnv(t, move);
    const mode = (hero.special && hero.special.anim) || 'dash';
    if (mode === 'beam') {
      const w = zeroPose(); w.torsoRY = -0.6; w.torsoRX = -0.08; w.hipsY = -0.14;
      w.shL = [-0.4, 0.7, -0.5]; w.shR = [-0.4, -0.7, 0.5]; w.elL = [-2.1, 0, 0]; w.elR = [-2.1, 0, 0];
      w.lgL = [-0.35, 0, -0.1]; w.knL = [0.75, 0, 0]; w.lgR = [0.3, 0, 0.1]; w.knR = [0.65, 0, 0];
      const s2 = zeroPose(); s2.torsoRX = 0.24; s2.torsoRY = 0.2; s2.hipsY = -0.10;
      s2.shL = [-1.55, 0.14, -0.16]; s2.shR = [-1.55, -0.14, 0.16]; s2.elL = [-0.04, 0, 0]; s2.elR = [-0.04, 0, 0];
      s2.lgL = [-0.55, 0, -0.1]; s2.knL = [0.6, 0, 0]; s2.lgR = [0.4, 0, 0.1]; s2.knR = [0.35, 0, 0];
      let p = blendPose(st, w, e.wind); return blendPose(p, s2, e.strike);
    }
    if (mode === 'aoe') {
      const w = zeroPose(); w.hipsY = 0.16; w.torsoRX = -0.18;
      w.shL = [-2.9, 0.2, -0.35]; w.shR = [-2.9, -0.2, 0.35]; w.elL = [-0.35, 0, 0]; w.elR = [-0.35, 0, 0];
      w.lgL = [-0.15, 0, -0.06]; w.knL = [0.3, 0, 0]; w.lgR = [0.15, 0, 0.06]; w.knR = [0.3, 0, 0];
      const s2 = zeroPose(); s2.hipsY = -0.30; s2.torsoRX = 0.62;
      s2.shL = [-0.35, 0.16, -0.35]; s2.shR = [-0.35, -0.16, 0.35]; s2.elL = [-0.15, 0, 0]; s2.elR = [-0.15, 0, 0];
      s2.lgL = [-0.7, 0, -0.12]; s2.knL = [1.05, 0, 0]; s2.lgR = [0.5, 0, 0.12]; s2.knR = [0.95, 0, 0];
      let p = blendPose(st, w, e.wind); return blendPose(p, s2, e.strike);
    }
    if (mode === 'projectile') {
      const w = zeroPose(); w.torsoRY = -0.5; w.torsoRX = -0.05; w.hipsY = -0.10;
      w.shR = [0.3, -0.4, 0.5]; w.elR = [-1.9, 0, 0]; w.shL = [-1.2, 0.3, -0.3]; w.elL = [-0.9, 0, 0];
      w.lgL = [0.15, 0, -0.05]; w.knL = [0.3, 0, 0]; w.lgR = [-0.15, 0, 0.05]; w.knR = [0.35, 0, 0];
      const s2 = zeroPose(); s2.torsoRY = -0.55; s2.torsoRX = 0.2; s2.hipsY = -0.06;
      s2.shR = [-1.6, 0.1, 0.1]; s2.elR = [-0.05, 0, 0]; s2.shL = [-0.6, 0.3, -0.55]; s2.elL = [-1.3, 0, 0];
      s2.lgL = [-0.45, 0, -0.05]; s2.knL = [0.55, 0, 0]; s2.lgR = [0.35, 0, 0.05]; s2.knR = [0.3, 0, 0];
      let p = blendPose(st, w, e.wind); return blendPose(p, s2, e.strike);
    }
    // dash
    const w = zeroPose(); w.hipsY = -0.24; w.torsoRX = 0.42; w.torsoRY = 0.3;
    w.shR = [0.5, -0.2, 0.4]; w.elR = [-1.7, 0, 0]; w.shL = [-0.9, 0.2, -0.4]; w.elL = [-1.5, 0, 0];
    w.lgL = [-0.75, 0, -0.05]; w.knL = [1.0, 0, 0]; w.lgR = [0.5, 0, 0.05]; w.knR = [0.9, 0, 0];
    const s2 = zeroPose(); s2.tiltX = 0.32; s2.hipsY = -0.12; s2.torsoRX = 0.25; s2.torsoRY = -0.55;
    s2.shR = [-1.62, 0.0, 0.05]; s2.elR = [-0.05, 0, 0]; s2.shL = [0.4, 0.2, -0.6]; s2.elL = [-1.2, 0, 0];
    s2.lgL = [-0.85, 0, -0.05]; s2.knL = [0.35, 0, 0]; s2.lgR = [0.7, 0, 0.05]; s2.knR = [0.5, 0, 0];
    let p = blendPose(st, w, e.wind); return blendPose(p, s2, e.strike);
  }

  function poseUltimate(hero, t, move) {
    const p = poseSpecial(hero, t, { startup: move.startup, active: move.active, recovery: move.recovery });
    // 궁극기 전용 과장: 차지 중 부양 + 몸을 더 크게
    const e = attackEnv(t, move);
    p.hipsY += e.wind * 0.22;
    p.torsoRX += e.wind * -0.10;
    p.tiltX += e.strike * 0.10;
    return p;
  }

  function poseBlock(t) {
    const p = stancePose();
    p.hipsY = -0.13; p.torsoRX = 0.14; p.torsoRY = 0.05;
    p.shL = [-1.22, 0.42, -0.16]; p.elL = [-1.78, 0, 0];
    p.shR = [-1.30, -0.42, 0.16]; p.elR = [-1.78, 0, 0];
    p.lgL = [-0.25, 0, -0.06]; p.knL = [0.5, 0, 0]; p.lgR = [0.2, 0, 0.06]; p.knR = [0.45, 0, 0];
    p.hipsY += Math.sin(t * 40) * 0.004;
    return p;
  }

  function poseDodge(t, dur) {
    const k = Math.sin(clamp01(t / Math.max(1, dur)) * Math.PI);
    const p = zeroPose();
    p.tiltX = -0.55 * k; p.hipsY = -0.16 * k;
    p.torsoRX = 0.22 * k; p.torsoRY = -0.3 * k;
    p.shL = [-0.5, 0.2, -0.55]; p.shR = [-0.5, -0.2, 0.55]; p.elL = [-1.7, 0, 0]; p.elR = [-1.7, 0, 0];
    p.lgL = [-0.5 * k, 0, -0.06]; p.knL = [0.9 * k, 0, 0]; p.lgR = [0.3 * k, 0, 0.06]; p.knR = [0.7 * k, 0, 0];
    return p;
  }

  function poseHit(t) {
    const k = Math.max(0, 1 - t / 14);
    const sh = Math.sin(t * 50) * 0.03 * k;
    const p = stancePose();
    p.torsoRX = -0.30 - k * 0.18; p.torsoRY = 0.22 * k; p.torsoRZ = sh;
    p.hipsY = -0.06; p.hipsRX = -0.1 * k;
    p.shL = [0.35 * k - 0.3, 0.2, -0.75 * k - 0.25]; p.elL = [-1.0, 0, 0];
    p.shR = [0.30 * k - 0.3, -0.2, 0.75 * k + 0.25]; p.elR = [-1.0, 0, 0];
    p.lgL = [-0.05, 0, -0.05]; p.knL = [0.35, 0, 0]; p.lgR = [0.25, 0, 0.05]; p.knR = [0.3, 0, 0];
    return p;
  }

  function poseKnockback(t) {
    const p = zeroPose();
    p.tiltX = -0.95; p.hipsY = -0.18;
    p.torsoRX = -0.22; p.torsoRY = 0.1 * Math.sin(t * 18);
    p.shL = [0.15, 0.2, -1.15]; p.shR = [0.15, -0.2, 1.15]; p.elL = [-0.5, 0, 0]; p.elR = [-0.5, 0, 0];
    p.lgL = [-0.75, 0, -0.1]; p.knL = [0.45, 0, 0]; p.lgR = [-0.45, 0, 0.1]; p.knR = [0.75, 0, 0];
    return p;
  }

  function poseKnockdown(t) {
    const p = zeroPose();
    p.tiltX = -1.5; p.hipsY = -0.62;
    p.torsoRX = 0.05;
    p.shL = [0.0, 0.1, -1.25]; p.shR = [0.0, -0.1, 1.25]; p.elL = [-0.35, 0, 0]; p.elR = [-0.35, 0, 0];
    p.lgL = [-0.25, 0, -0.2]; p.knL = [0.3, 0, 0]; p.lgR = [-0.45, 0, 0.25]; p.knR = [0.6, 0, 0];
    return p;
  }

  function poseGetup(t, dur) {
    const k = smooth(clamp01(t / Math.max(1, dur)));
    return blendPose(poseKnockdown(t), stancePose(), k);
  }

  function poseVictory(hero, t) {
    const p = stancePose();
    const b = Math.sin(t * 4.2);
    p.hipsY = -0.02 + b * 0.03; p.torsoRX = -0.06; p.torsoRY = 0.0;
    if (hero.anim === 'shoot') {
      p.shL = [-2.55 + b * 0.08, 0.15, -0.55]; p.shR = [-2.55 - b * 0.08, -0.15, 0.55];
      p.elL = [-0.35, 0, 0]; p.elR = [-0.35, 0, 0];
    } else if (hero.anim === 'kick') {
      p.shL = [-2.7 + b * 0.1, 0.2, -0.45]; p.shR = [-0.5, -0.2, 0.9]; p.elL = [-0.3, 0, 0]; p.elR = [-1.3, 0, 0];
    } else {
      p.shL = [-1.25 + b * 0.05, 0.25, -1.05]; p.shR = [-1.25 - b * 0.05, -0.25, 1.05];
      p.elL = [-1.95, 0, 0]; p.elR = [-1.95, 0, 0];
    }
    p.lgL = [-0.12, 0, -0.08]; p.lgR = [0.12, 0, 0.08]; p.knL = [0.22, 0, 0]; p.knR = [0.22, 0, 0];
    p.torsoRY = b * 0.06;
    return p;
  }

  function poseDefeat(t) {
    const p = zeroPose();
    p.hipsY = -0.58; p.torsoRX = 0.55; p.torsoRY = 0.08;
    p.lgL = [-0.45, 0, -0.1]; p.knL = [1.5, 0, 0]; p.lgR = [-0.45, 0, 0.1]; p.knR = [1.5, 0, 0];
    p.shL = [-0.12, 0.1, -0.2]; p.shR = [-0.12, -0.1, 0.2]; p.elL = [-0.3, 0, 0]; p.elR = [-0.3, 0, 0];
    p.hipsY += Math.sin(t * 2.2) * 0.01;
    return p;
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

  /* ---------------- Rig ---------------- */
  function Rig(hero, opts) {
    opts = opts || {};
    this.hero = hero;
    this.id = hero.id;
    this.group = new T.Group();
    this.group.name = 'fighter_' + hero.id;
    this.tilt = new T.Group();          // 기울기/체공용 피벗
    this.group.add(this.tilt);
    this.model = null;
    this.joints = {};
    this.mats = [];
    this.outlines = [];
    this.state = 'idle'; this.t = 0; this.dur = 0; this.move = null; this.data = {};
    this.phase = 0;
    this.flashT = 0; this.flashColor = new T.Color(0xffffff);
    this.outlineOn = false;
    this.alive = true;
    this.isPlayer = !!opts.isPlayer;
    this._build();
  }

  Rig.prototype._build = function () {
    const raw = CACHE[this.hero.id];
    const self = this;
    if (!raw) {
      // 폴백: 프로시저럴 캡슐 리그 (GLB 로드 실패 시에도 플레이 가능)
      const g = new T.Group();
      const bodyMat = new T.MeshStandardMaterial({ color: new T.Color(this.hero.colors.main), metalness: 0.4, roughness: 0.4, emissive: new T.Color(this.hero.colors.glow), emissiveIntensity: 0.15 });
      const make = function (name, w, h, d, y, z, color) {
        const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshStandardMaterial({ color: color || self.hero.colors.main, metalness: 0.4, roughness: 0.45, emissive: new T.Color(self.hero.colors.glow), emissiveIntensity: 0.12 }));
        m.position.set(0, y, z || 0); m.castShadow = true; g.add(m); return m;
      };
      const hipsG = new T.Group(); hipsG.position.y = 0.94; g.add(hipsG);
      make('tb', 0.5, 0.55, 0.3, 0.28, 0, this.hero.colors.main);
      g.add(new T.Mesh(new T.BoxGeometry(0.42, 0.6, 0.26), bodyMat)).position.set(0, 1.25, 0);
      const head = new T.Mesh(new T.SphereGeometry(0.18, 12, 10), bodyMat); head.position.set(0, 1.7, 0); g.add(head);
      this.model = g;
    } else {
      this.model = raw.clone(true);
      const __matShare = {};
      this.model.traverse(function (o) {
        if (o.isMesh) {
          /* [v7.14] 같은 원본 재질은 파이터 내에서 1개 클론으로 공유 → 정적 파츠 병합 가능(히트 플래시도 공유 재질에 일괄 적용) */
          const src = o.material;
          const mk = src && src.uuid ? src.uuid : null;
          let cl = mk ? __matShare[mk] : null;
          if (!cl) {
            cl = src.clone();
            if (mk) __matShare[mk] = cl;
            self.mats.push(cl);
          }
          o.material = cl;
          o.castShadow = true; o.receiveShadow = false;
          if (o.userData.baseEmissive === undefined) {
            o.userData.baseEmissive = cl.emissive ? cl.emissive.clone() : null;
            o.userData.baseEmissiveI = cl.emissiveIntensity || 1;
          }
        }
      });
    }
    // 높이 1.85m 정규화
    _b.setFromObject(this.model);
    const h = Math.max(0.5, _b.max.y - _b.min.y);
    const s = (1.85 / h) * (FH.DATA.TYPES[this.hero.type] ? FH.DATA.TYPES[this.hero.type].scale : 1);
    this.model.scale.setScalar(s);
    this.model.position.y = -_b.min.y * s;
    this.tilt.add(this.model);

    if (raw) {
      JOINTS.forEach(function (jn) {
        const o = self.model.getObjectByName(jn);
        if (o) {
          o.userData.baseRot = { x: o.rotation.x, y: o.rotation.y, z: o.rotation.z };
          self.joints[jn] = o;
        }
      });
    }

    // [v7.14] 정적 파츠를 관절(조인트)별·재질별로 병합 — 파츠 51개 → 대폭 감소, 관절 회전 애니메이션은 그대로
    try {
      const __jointSet = new Set();
      JOINTS.forEach(function (jn) {
        const j = self.joints[jn];
        if (j) { __jointSet.add(j); mergeStaticMeshes(T, j, null, { namePrefix: 'rig' }); }
      });
      mergeStaticMeshes(T, self.model, function (o) { return __jointSet.has(o) || o.userData.isOutline || o.userData.isShell; }, { namePrefix: 'rigroot' });
    } catch (eMerge) {}

    // 팀 링
    const ringCol = this.isPlayer ? 0x3df2ff : 0xff4a5a;
    const ringMat = new T.MeshBasicMaterial({ color: ringCol, transparent: true, opacity: 0.55, side: T.DoubleSide, depthWrite: false });
    const ring = new T.Mesh(new T.RingGeometry(0.62, 0.78, 36), ringMat);
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03;
    this.group.add(ring);
    this.ring = ring;
  };

  Rig.prototype.setOutline = function (on) {
    if (on === this.outlineOn) return;
    this.outlineOn = on;
    if (!this.model) return;
    const self = this;
    if (on) {
      const col = new T.Color(this.hero.colors.glow);
      const mat = new T.MeshBasicMaterial({ color: col, side: T.BackSide });
      this.model.traverse(function (o) {
        if (o.isMesh && !o.userData.isOutline && !o.userData.isShell) {
          const shell = new T.Mesh(o.geometry, mat);
          shell.scale.setScalar(1.045);
          shell.userData.isOutline = true;
          shell.frustumCulled = false;
          o.add(shell);
          self.outlines.push(shell);
        }
      });
    } else {
      this.outlines.forEach(function (sh) { if (sh.parent) sh.parent.remove(sh); });
      this.outlines.length = 0;
    }
  };

  Rig.prototype.setState = function (name, dur, move, data) {
    this.state = name; this.t = 0; this.dur = dur || 0; this.move = move || null; this.data = data || {};
    if (name === 'walk' || name === 'run') this.phase = 0;
  };

  Rig.prototype.flash = function (color, t) {
    this.flashT = t || 0.12;
    this.flashColor.set(color || 0xffffff);
  };

  Rig.prototype._apply = function (pose) {
    const J = this.joints;
    if (J.hips) { J.hips.rotation.x = J.hips.userData.baseRot.x + pose.hipsRX; J.hips.rotation.y = J.hips.userData.baseRot.y + pose.hipsRY; }
    if (J.torso) { J.torso.rotation.x = J.torso.userData.baseRot.x + pose.torsoRX; J.torso.rotation.y = J.torso.userData.baseRot.y + pose.torsoRY; J.torso.rotation.z = J.torso.userData.baseRot.z + pose.torsoRZ; }
    const setJ = function (j, arr) {
      if (!j) return;
      j.rotation.x = j.userData.baseRot.x + arr[0];
      j.rotation.y = j.userData.baseRot.y + arr[1];
      j.rotation.z = j.userData.baseRot.z + arr[2];
    };
    setJ(J.shoulderL, pose.shL); setJ(J.shoulderR, pose.shR);
    setJ(J.elbowL, pose.elL); setJ(J.elbowR, pose.elR);
    setJ(J.handL, pose.haL); setJ(J.handR, pose.haR);
    setJ(J.legL, pose.lgL); setJ(J.legR, pose.lgR);
    setJ(J.kneeL, pose.knL); setJ(J.kneeR, pose.knR);
    this.tilt.rotation.x = pose.tiltX;
    this.tilt.rotation.z = pose.tiltZ;
    this.tilt.rotation.y = pose.tiltY;
    // hipsY: 모델 전체를 아래로 내리는 대신 tilt 피벗 이동 + 다리를 접어 표현
    this.tilt.position.y = pose.hipsY;
  };

  Rig.prototype.update = function (dt, ctx) {
    ctx = ctx || {};
    this.t += dt;
    const hero = this.hero;
    let pose;
    switch (this.state) {
      case 'walk': this.phase = (ctx.phase !== undefined ? ctx.phase : this.phase + dt * 8.2); pose = poseWalk(this.phase, false); break;
      case 'run': this.phase = (ctx.phase !== undefined ? ctx.phase : this.phase + dt * 11.5); pose = poseWalk(this.phase, true); break;
      case 'jump': pose = poseJump(ctx.vy || 0, this.t); break;
      case 'light': pose = poseLight(hero, this.t * 60, this.move); break;
      case 'heavy': pose = poseHeavy(hero, this.t * 60, this.move); break;
      case 'special': pose = poseSpecial(hero, this.t * 60, this.move); break;
      case 'ultimate': pose = poseUltimate(hero, this.t * 60, this.move); break;
      case 'block': pose = poseBlock(this.t); break;
      case 'dodge': pose = poseDodge(this.t * 60, this.dur * 60); break;
      case 'hit': pose = poseHit(this.t * 60); break;
      case 'knockback': pose = poseKnockback(this.t * 60); break;
      case 'knockdown': case 'ko': pose = poseKnockdown(this.t * 60); break;
      case 'getup': pose = poseGetup(this.t * 60, this.dur * 60); break;
      case 'victory': pose = poseVictory(hero, this.t); break;
      case 'defeat': pose = poseDefeat(this.t); break;
      case 'tagIn': pose = poseDodge(this.t * 60, this.dur * 60); break;
      case 'idle': default: pose = poseIdle(this.t); break;
    }
    this._apply(pose);

    // 히트 플래시
    if (this.flashT > 0) {
      this.flashT -= dt;
      const k = Math.max(0, this.flashT / 0.12);
      for (let i = 0; i < this.mats.length; i++) {
        const m = this.mats[i];
        if (m.emissive) {
          if (m.userData.baseEmissive) m.emissive.copy(m.userData.baseEmissive).lerp(this.flashColor, k);
          m.emissiveIntensity = (m.userData.baseEmissiveI || 1) + k * 2.2;
        }
      }
    }
  };

  Rig.prototype.dispose = function () {
    if (this.group && this.group.parent) this.group.parent.remove(this.group);
    /* [v2.1] 리그별 복제 재질·팀 링·외곽선 재질 반납 (GLB 지오메트리·텍스처는 RigLib.CACHE 와 공유하므로 유지) */
    try {
      for (let i = 0; i < this.mats.length; i++) { try { this.mats[i].dispose(); } catch (e) {} }
      this.mats.length = 0;
      if (this.ring) { try { this.ring.geometry.dispose(); this.ring.material.dispose(); } catch (e) {} this.ring = null; }
      if (this.outlines && this.outlines.length) { try { this.outlines[0].material.dispose(); } catch (e) {} this.outlines.length = 0; }
      this.joints = {}; this.model = null;
    } catch (e) {}
  };

  FH.Rig = Rig;
  FH.RigLib = { loadHero: loadHero, preload: preload, CACHE: CACHE };
})(window);
