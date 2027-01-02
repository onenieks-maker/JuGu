/*! ══════════════════════════════════════════════════════════════════════════
   JuGu Racing 3D — JGRFX · PC High 전용 3D FX 레이어 + 시간대/날씨 프리셋
   ──────────────────────────────────────────────────────────────────────────
   · PC High(데스크톱 WebGL High, 폭 ≥ 900px)에서만 동작한다. Low·Medium·모바일(≤768px)에서는
     아무 것도 그리지 않고 즉시 OFF(드로우콜 0). 기존 도로·텍스처·물리·트랙·난이도 완화·세이브 100% 보존.
   · 추가 효과(모두 High 전용, 총 +2 드로우콜):
       1) 반사 셰이더  — 도로 리본 위 Fresnel 반사 오버레이(+1 DC). 하늘·노을·태양 글로우를
          젖은 아스팔트 패턴(절차적 fbm)에 은은하게 비춘다. 기존 road 텍스처·PBR은 그대로 유지.
       2) 대기 산란   — 스카이 돔 재질만 해석적 Rayleigh/Mie 산란 셰이더로 교체(추가 DC 0).
          수평선 산란 밴드 + 태양 방향 Mie 헤이즈 + 구름 텍스처 합성.
       3) 입자        — 단일 Points 버퍼(+1 DC): 대기 부유 입자 + 고속 주행·드리프트 타이어 스모크·스파크.
   · 시간대/날씨 프리셋 3종: golden(골든아워 노을·기본) / night(야간 네온) / rain(우천 젖은 도로).
     스카이·조명·도로 반사 강도·빗방울 입자만 전환하며 물리·트랙·세이브는 건드리지 않는다.
   ══════════════════════════════════════════════════════════════════════════ */
(function (global) {
  'use strict';
  if (global.JGRFX && global.JGRFX.__jgrfx) return;
  var VERSION = '1.0.0';

  /* ── 시간대/날씨 프리셋 ─────────────────────────────────────────────── */
  var PRESETS = {
    golden: {
      id: 'golden', name: '골든아워 노을', native: true, refl: 0.44, rain: 0,
      dust: [1.0, 0.82, 0.60], speed: [255, 238, 214], grade: { sh: [0.94, 1.0, 1.06], hi: [1.06, 1.0, 0.94], sat: 1.10, con: 1.05 }
    },
    night: {
      id: 'night', name: '야간 네온', native: false, refl: 0.62, rain: 0,
      sky: {
        top: '#05030f', horizon: '#2f1a78', bottom: '#0c0a24', fog: '#140c30', fogDensity: 0.00145,
        sun: '#a9b8ff', sunI: 1.9, hemiSky: '#7a6bff', hemiGround: '#2a1a3a', hemiI: 1.1,
        sunDir: [0.30, 0.70, 0.40], night: true, rim: '#8f7bff', rimI: 0.5, sunDisc: 0,
        cloud: { hi: '#3b2f78', lo: '#181240', amt: 0.55 }
      },
      dust: [0.66, 0.62, 1.0], speed: [190, 225, 255], grade: { sh: [0.92, 0.98, 1.14], hi: [1.08, 0.97, 1.08], sat: 1.16, con: 1.07 }
    },
    rain: {
      id: 'rain', name: '우천 젖은 도로', native: false, refl: 0.96, rain: 1,
      sky: {
        top: '#14223a', horizon: '#8ea3bb', bottom: '#c3cdd8', fog: '#93a5b9', fogDensity: 0.0015,
        sun: '#d7e0ee', sunI: 1.45, hemiSky: '#a9c2e6', hemiGround: '#46505c', hemiI: 0.98,
        sunDir: [0.38, 0.34, 0.44], night: false, rim: '#9fb8ff', rimI: 0.58, sunDisc: 0,
        cloud: { hi: '#eef2f8', lo: '#728296', amt: 1.0 }
      },
      dust: [0.78, 0.86, 0.96], speed: [226, 236, 250], grade: { sh: [0.93, 0.99, 1.10], hi: [1.02, 1.02, 1.03], sat: 0.94, con: 1.08 }
    }
  };
  var PRESET_ORDER = ['golden', 'night', 'rain'];
  function getPreset(id) { return PRESETS[id] || PRESETS.golden; }

  /* 트랙 def + 프리셋 → 실제 적용 스카이/반사/비 값 */
  function resolveSky(def, presetId) {
    var p = getPreset(presetId);
    var native = def && def.sky ? def.sky : PRESETS.golden.sky;
    var base = {
      top: native.top, horizon: native.horizon, bottom: native.bottom, fog: native.fog, fogDensity: native.fogDensity,
      sun: native.sun, sunI: native.sunI, hemiSky: native.hemiSky, hemiGround: native.hemiGround, hemiI: native.hemiI,
      sunDir: native.sunDir, night: !!native.night, rim: native.rim, rimI: native.rimI, rimBase: native.rimI,
      cloud: native.cloud || null, sunDisc: native.sunDisc != null ? native.sunDisc : 0
    };
    var sky;
    if (p.native) {
      sky = base;                                            /* 골든아워 기본 = 트랙 고유 하늘(신규 트랙도 동일) */
    } else {
      var ps = p.sky;
      sky = {};
      for (var k in base) sky[k] = base[k];
      for (var k2 in ps) sky[k2] = ps[k2];
      if (!ps.cloud) sky.cloud = base.cloud || null;
    }
    var env = def && def.env;
    var refl = p.refl;
    if (p.native) refl = (env === 'neon') ? 0.58 : (env === 'rally' ? 0.22 : 0.42);
    else if (env === 'rally') refl *= 0.62;
    var rain = p.rain ? 1 : ((p.native && env === 'neon') ? 1 : 0);
    return { sky: sky, refl: refl, rain: rain, preset: p, env: env };
  }

  /* hex → [0..1] sRGB 벡터(셰이더 직접 출력용) */
  function hexVec(hex) {
    var s = String(hex || '#ffffff').replace('#', '');
    if (s.length === 3) s = s.charAt(0) + s.charAt(0) + s.charAt(1) + s.charAt(1) + s.charAt(2) + s.charAt(2);
    return [(parseInt(s.substr(0, 2), 16) || 0) / 255, (parseInt(s.substr(2, 2), 16) || 0) / 255, (parseInt(s.substr(4, 2), 16) || 0) / 255];
  }

  /* ── 1) 반사 셰이더 (도로 프레넬 오버레이) ──────────────────────────── */
  var REFL_VS = [
    'varying vec3 vW; varying vec3 vN; varying vec2 vUv;',
    'void main(){',
    '  vUv = uv;',
    '  vec4 wp = modelMatrix * vec4(position, 1.0);',
    '  vW = wp.xyz;',
    '  vN = normalize((modelMatrix * vec4(normal, 0.0)).xyz);',
    '  gl_Position = projectionMatrix * viewMatrix * wp;',
    '}'
  ].join('\n');
  var REFL_FS = [
    'uniform vec3 uTop; uniform vec3 uHorizon; uniform vec3 uBottom; uniform vec3 uSun; uniform vec3 uSunDir;',
    'uniform float uStrength; uniform float uTime; uniform float uNight;',
    'varying vec3 vW; varying vec3 vN; varying vec2 vUv;',
    'float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
    'float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);',
    '  float a = h21(i), b = h21(i + vec2(1.0, 0.0)), c = h21(i + vec2(0.0, 1.0)), d = h21(i + vec2(1.0, 1.0));',
    '  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y); }',
    'float fbm2(vec2 p){ return 0.55 * vn(p) + 0.30 * vn(p * 2.07 + vec2(3.1, 1.7)) + 0.15 * vn(p * 4.13 + vec2(7.7, 2.3)); }',
    'void main(){',
    '  vec3 N = normalize(vN);',
    '  vec3 V = normalize(cameraPosition - vW);',
    '  float ndv = clamp(dot(N, V), 0.0, 1.0);',
    '  float fres = pow(1.0 - ndv, 4.0);',
    '  vec3 R = reflect(-V, N);',
    '  float ry = R.y;',
    '  vec3 sky = mix(uBottom, uHorizon, smoothstep(-0.28, 0.10, ry));',
    '  sky = mix(sky, uTop, smoothstep(0.05, 0.62, ry));',
    '  vec3 sd = normalize(uSunDir);',
    '  float sdot = max(dot(R, sd), 0.0);',
    '  vec3 glare = uSun * (pow(sdot, 90.0) * 1.5 + pow(sdot, 10.0) * 0.30 + pow(sdot, 3.0) * 0.06);',
    '  float p = fbm2(vec2(vUv.x * 7.0, vUv.y * 0.85)) * 0.72 + fbm2(vec2(vUv.x * 21.0 + 4.0, vUv.y * 2.1 + 1.3)) * 0.28;',
    '  float wet = smoothstep(0.30, 0.76, p);',
    '  float edge = 0.70 + 0.30 * smoothstep(0.0, 0.16, vUv.x) * smoothstep(1.0, 0.84, vUv.x);',
    '  float k = (0.08 + 0.92 * fres) * (0.30 + 0.70 * wet) * edge * uStrength;',
    '  k *= 0.86 + 0.14 * sin(uTime * 1.6 + vUv.y * 2.2 + vUv.x * 5.0);',
    '  vec3 col = sky * 0.92 + glare;',
    '  col += uNight * vec3(0.26, 0.10, 0.42) * smoothstep(0.55, 1.0, 1.0 - abs(vUv.x - 0.5) * 2.0) * 0.55;',
    '  col += uNight * vec3(0.10, 0.26, 0.42) * pow(smoothstep(0.25, 0.0, abs(vUv.x - 0.25)), 2.0) * 0.35;',
    '  gl_FragColor = vec4(col * k, 1.0);',
    '}'
  ].join('\n');

  /* ── 2) 대기 산란 스카이 돔 셰이더 ──────────────────────────────────── */
  var SKY_VS = [
    'varying vec2 vUv; varying vec3 vDir;',
    'void main(){',
    '  vUv = uv;',
    '  vec4 wp = modelMatrix * vec4(position, 1.0);',
    '  vDir = normalize(wp.xyz - cameraPosition);',
    '  gl_Position = projectionMatrix * viewMatrix * wp;',
    '}'
  ].join('\n');
  var SKY_FS = [
    'uniform sampler2D uMap; uniform vec3 uTop; uniform vec3 uHorizon; uniform vec3 uSun; uniform vec3 uSunDir;',
    'uniform float uHaze; uniform float uNight;',
    'varying vec2 vUv; varying vec3 vDir;',
    'void main(){',
    '  vec3 d = normalize(vDir);',
    '  vec3 base = texture2D(uMap, vUv).rgb;',
    '  float sd = max(dot(d, normalize(uSunDir)), 0.0);',
    '  float horizonBand = exp(-abs(d.y) * 8.0);',
    '  vec3 rayleigh = mix(uHorizon, uTop, smoothstep(0.0, 0.6, d.y));',
    '  vec3 mie = uSun * (pow(sd, 10.0) * 0.014 + pow(sd, 64.0) * 0.045 + pow(sd, 300.0) * 0.10) * uHaze;',
    '  vec3 col = base;',
    '  col += base * rayleigh * 0.035 * uHaze;',
    '  col += mie;',
    '  col += uHorizon * horizonBand * 0.018 * uHaze;',
    '  col += uTop * 0.006 * (1.0 - uNight) * smoothstep(0.15, 0.9, d.y);',
    '  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);',
    '}'
  ].join('\n');

  /* ── 3) 단일 Points 파티클 (대기 입자·스모크·스파크) ────────────────── */
  var PT_VS = [
    'attribute float aSize; attribute float aAlpha; attribute vec3 aColor;',
    'uniform float uScale;',
    'varying vec3 vC; varying float vA;',
    'void main(){',
    '  vC = aColor; vA = aAlpha;',
    '  vec4 mv = modelViewMatrix * vec4(position, 1.0);',
    '  float sz = aSize * uScale / max(0.6, -mv.z);',
    '  gl_PointSize = clamp(sz, 1.0, 110.0);',
    '  gl_Position = projectionMatrix * mv;',
    '}'
  ].join('\n');
  var PT_FS = [
    'varying vec3 vC; varying float vA;',
    'void main(){',
    '  vec2 q = gl_PointCoord - vec2(0.5);',
    '  float r = length(q);',
    '  if (r > 0.5) discard;',
    '  float f = smoothstep(0.5, 0.0, r);',
    '  f = f * f * (3.0 - 2.0 * f);',
    '  gl_FragColor = vec4(vC, f * vA);',
    '}'
  ].join('\n');

  var MAXP = 420;

  function create(THREE, G, opts) {
    opts = opts || {};
    var track = opts.track;
    var sky = opts.sky || (track && track.def && track.def.sky) || {};
    var presetId = opts.preset || 'golden';
    var reflStrength = opts.refl != null ? opts.refl : 0.44;
    var ctl = {
      version: VERSION, createdAt: (global.performance && performance.now()) || 0,
      on: false, high: false, preset: presetId, reflStrength: reflStrength, draws: 0,
      reflMat: null, reflMesh: null, scatterMat: null, skyDome: null, skyMatOrig: null,
      points: null, pGeo: null, pPos: null, pCol: null, pSize: null, pAlpha: null, pMat: null,
      pool: [], ring: 0, time: 0, dustAcc: 0, smokeAcc: 0, sparkAcc: 0, lastWallHit: 0,
      stats: { alive: 0, dust: 0, smoke: 0, sparks: 0, frames: 0 }, err: ''
    };

    function isHighFx() {
      try {
        if (!G || G.quality !== 'high' || G.renderMode !== 'webgl') return false;
        if ((global.innerWidth || 0) < 900) return false;   /* 모바일·좁은 창 자동 OFF */
        return true;
      } catch (e) { return false; }
    }

    function setColorVec(v, hex) { var c = hexVec(hex); v.set(c[0], c[1], c[2]); }

    /* ── 반사 오버레이 ── */
    try {
      if (track && track.road && track.road.geometry) {
        var rm = new THREE.ShaderMaterial({
          uniforms: {
            uTop: { value: new THREE.Vector3() }, uHorizon: { value: new THREE.Vector3() }, uBottom: { value: new THREE.Vector3() },
            uSun: { value: new THREE.Vector3() }, uSunDir: { value: new THREE.Vector3(0.46, 0.30, 0.38) },
            uStrength: { value: reflStrength }, uTime: { value: 0 }, uNight: { value: 0 }
          },
          vertexShader: REFL_VS, fragmentShader: REFL_FS,
          transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
          polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
        });
        rm.__fx = true; rm.__fxName = 'roadReflection';
        var rmesh = new THREE.Mesh(track.road.geometry, rm);
        rmesh.position.y = 0.028; rmesh.renderOrder = 2; rmesh.name = '__jgrfx_reflection'; rmesh.frustumCulled = false;
        track.group.add(rmesh);
        ctl.reflMat = rm; ctl.reflMesh = rmesh; rmesh.visible = false;
      }
    } catch (eR) { ctl.err = 'refl:' + String(eR && eR.message || eR).slice(0, 80); }

    /* ── 스카이 산란 셰이더 (돔 재질 교체) ── */
    try {
      if (track && track.skyDome && track.skyMat) {
        ctl.skyDome = track.skyDome; ctl.skyMatOrig = track.skyMat;
        var sm = new THREE.ShaderMaterial({
          uniforms: {
            uMap: { value: track.skyMat.map || null },
            uTop: { value: new THREE.Vector3() }, uHorizon: { value: new THREE.Vector3() }, uBottom: { value: new THREE.Vector3() },
            uSun: { value: new THREE.Vector3() }, uSunDir: { value: new THREE.Vector3(0.46, 0.30, 0.38) },
            uHaze: { value: 1.0 }, uNight: { value: 0 }
          },
          vertexShader: SKY_VS, fragmentShader: SKY_FS,
          side: THREE.BackSide, depthWrite: false, fog: false
        });
        sm.__fx = true; sm.__fxName = 'atmoScatter';
        ctl.scatterMat = sm;
      }
    } catch (eS) { ctl.err = 'sky:' + String(eS && eS.message || eS).slice(0, 80); }

    /* ── 파티클 버퍼 (1 드로우콜) ── */
    try {
      var geo = new THREE.BufferGeometry();
      var pos = new Float32Array(MAXP * 3), col = new Float32Array(MAXP * 3), siz = new Float32Array(MAXP), alp = new Float32Array(MAXP);
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
      geo.setAttribute('aSize', new THREE.BufferAttribute(siz, 1));
      geo.setAttribute('aAlpha', new THREE.BufferAttribute(alp, 1));
      geo.setDrawRange(0, 0);
      var pmat = new THREE.ShaderMaterial({
        uniforms: { uScale: { value: 420 } },
        vertexShader: PT_VS, fragmentShader: PT_FS,
        transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending, fog: false
      });
      pmat.__fx = true; pmat.__fxName = 'fxParticles';
      var pts = new THREE.Points(geo, pmat);
      pts.frustumCulled = false; pts.renderOrder = 4; pts.name = '__jgrfx_particles'; pts.visible = false;
      if (G.scene) G.scene.add(pts);
      ctl.points = pts; ctl.pGeo = geo; ctl.pPos = pos; ctl.pCol = col; ctl.pSize = siz; ctl.pAlpha = alp; ctl.pMat = pmat;
      for (var i = 0; i < MAXP; i++) ctl.pool.push({ alive: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, max: 1, s0: 0.1, s1: 0.1, r: 1, g: 1, b: 1, a: 0.4, drag: 0.8, grav: 0 });
    } catch (eP) { ctl.err = 'pts:' + String(eP && eP.message || eP).slice(0, 80); }

    function setSky(sk, pid, refl, mapTex) {
      if (sk) sky = sk;
      if (pid) presetId = pid;
      if (refl != null) reflStrength = refl;
      if (mapTex && ctl.scatterMat) { ctl.scatterMat.uniforms.uMap.value = mapTex; }
      ctl.preset = presetId; ctl.reflStrength = reflStrength;
      var sunDir = sky.sunDir || [0.46, 0.30, 0.38];
      var dl = Math.sqrt(sunDir[0] * sunDir[0] + sunDir[1] * sunDir[1] + sunDir[2] * sunDir[2]) || 1;
      var nx = sunDir[0] / dl, ny = sunDir[1] / dl, nz = sunDir[2] / dl;
      if (ctl.reflMat) {
        var u = ctl.reflMat.uniforms;
        setColorVec(u.uTop.value, sky.top); setColorVec(u.uHorizon.value, sky.horizon); setColorVec(u.uBottom.value, sky.bottom);
        setColorVec(u.uSun.value, sky.sun);
        u.uSunDir.value.set(nx, ny, nz); u.uStrength.value = reflStrength; u.uNight.value = sky.night ? 1 : 0;
      }
      if (ctl.scatterMat) {
        var su = ctl.scatterMat.uniforms;
        su.uMap.value = (ctl.skyMatOrig && ctl.skyMatOrig.map) || su.uMap.value;
        var topC = new THREE.Color(sky.top), horC = new THREE.Color(sky.horizon), botC = new THREE.Color(sky.bottom), sunC = new THREE.Color(sky.sun || '#ffe0b0');
        su.uTop.value.set(topC.r, topC.g, topC.b); su.uHorizon.value.set(horC.r, horC.g, horC.b);
        su.uBottom.value.set(botC.r, botC.g, botC.b); su.uSun.value.set(sunC.r, sunC.g, sunC.b);
        su.uSunDir.value.set(nx, ny, nz); su.uNight.value = sky.night ? 1 : 0;
        su.uHaze.value = presetId === 'rain' ? 1.35 : (presetId === 'night' ? 0.8 : 1.0);
      }
    }
    setSky(sky, presetId, reflStrength);

    function spawn(kind, x, y, z, vx, vy, vz, life, s0, s1, r, g, b, a0, drag, grav) {
      var p = null; var pool = ctl.pool, n = pool.length;
      for (var t = 0; t < n; t++) { var q = pool[(ctl.ring + t) % n]; if (!q.alive) { p = q; ctl.ring = (ctl.ring + t + 1) % n; break; } }
      if (!p) { p = pool[ctl.ring % n]; ctl.ring = (ctl.ring + 1) % n; }
      p.alive = true; p.kind = kind;
      p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz;
      p.life = p.max = life; p.s0 = s0; p.s1 = s1; p.r = r; p.g = g; p.b = b; p.a0 = a0; p.drag = drag; p.grav = grav || 0;
    }
    ctl.spawn = spawn;

    function emit(dt, gm) {
      var player = gm.player; if (!player) return;
      var v = player.veh, pr = getPreset(presetId);
      var cam = gm.camera; if (!cam) return;
      var tint = pr.dust || [1.0, 0.85, 0.65];
      var night = !!sky.night, rain = presetId === 'rain';

      /* 1) 대기 부유 입자 — 카메라 전방에 천천히 떠다니는 미립자 */
      var dustRate = rain ? 16 : (night ? 26 : 24);
      ctl.dustAcc += dt * dustRate;
      var camFwdX = -Math.sin(cam.rotation.y) * 0, camFwdZ = 0;
      var sy = Math.sin(v.yaw), cy = Math.cos(v.yaw);
      while (ctl.dustAcc >= 1) {
        ctl.dustAcc -= 1;
        var ahead = 4 + Math.random() * 26, side = (Math.random() - 0.5) * 24;
        var dx = v.x + sy * ahead - cy * side, dz = v.z + cy * ahead + sy * side;
        var dy = 0.25 + Math.random() * (rain ? 4.2 : 5.2);
        var tw = 0.7 + Math.random() * 0.6;
        spawn('dust', dx, dy, dz, (Math.random() - 0.5) * 0.5 - sy * 0.6, 0.08 + Math.random() * 0.22, (Math.random() - 0.5) * 0.5 - cy * 0.6,
          2.0 + Math.random() * 2.4, 0.06 + Math.random() * 0.07, 0.05 + Math.random() * 0.06,
          tint[0] * tw, tint[1] * tw, tint[2] * tw, rain ? 0.20 : 0.30, 0.35, 0);
      }

      /* 2) 타이어 스모크·스파크 — 고속 주행(90km/h+)·드리프트 */
      var kmh = v.speedKmh || 0;
      var slip = v.slipAngle || 0;
      var drifting = slip > 0.18 && kmh > 32;
      var fast = kmh > 90 && (v.throttle || 0) > 0.35;
      if (!drifting && !fast) return;
      var sy2 = Math.sin(v.yaw), cy2 = Math.cos(v.yaw);
      var wl = player.car && player.car.wheelLocal ? player.car.wheelLocal : null;
      var sideX = wl ? Math.abs(wl[2].x) : 0.82, backZ = wl ? wl[2].z : -1.45;

      /* 스모크(물보라) */
      ctl.smokeAcc += dt * (drifting ? 30 : 13);
      var smokeCol = rain ? [0.72, 0.80, 0.90] : (night ? [0.46, 0.50, 0.68] : [0.80, 0.80, 0.82]);
      while (ctl.smokeAcc >= 1) {
        ctl.smokeAcc -= 1;
        var sd = Math.random() > 0.5 ? 1 : -1;
        var lx = sd * sideX, lz = backZ;
        var px = v.x + lx * cy2 + lz * sy2, pz = v.z - lx * sy2 + lz * cy2;
        spawn('smoke', px + (Math.random() - 0.5) * 0.25, player.y + 0.12 + Math.random() * 0.15, pz + (Math.random() - 0.5) * 0.25,
          -sy2 * (1.4 + Math.random() * 1.6) + (Math.random() - 0.5) * 1.2, 0.35 + Math.random() * 0.9, -cy2 * (1.4 + Math.random() * 1.6) + (Math.random() - 0.5) * 1.2,
          drifting ? (0.5 + Math.random() * 0.45) : (0.35 + Math.random() * 0.3),
          rain ? 0.28 : 0.34, rain ? 0.95 : 0.9,
          smokeCol[0], smokeCol[1], smokeCol[2], rain ? 0.30 : (night ? 0.18 : 0.24), 0.9, -0.15);
      }

      /* 스파크 — 드리프트·고속(115km/h+) */
      if (drifting || kmh > 115) {
        ctl.sparkAcc += dt * (drifting ? 34 : 14);
        while (ctl.sparkAcc >= 1) {
          ctl.sparkAcc -= 1;
          var sd2 = Math.random() > 0.5 ? 1 : -1;
          var lx2 = sd2 * sideX, lz2 = backZ + 0.15;
          var sx = v.x + lx2 * cy2 + lz2 * sy2, sz = v.z - lx2 * sy2 + lz2 * cy2;
          var hot = Math.random();
          spawn('spark', sx, player.y + 0.06 + Math.random() * 0.1, sz,
            -sy2 * (3.5 + Math.random() * 5.5) + (Math.random() - 0.5) * 3.2, 0.7 + Math.random() * 2.2, -cy2 * (3.5 + Math.random() * 5.5) + (Math.random() - 0.5) * 3.2,
            0.22 + Math.random() * 0.30, 0.07 + Math.random() * 0.07, 0.03,
            1.0, 0.42 + hot * 0.42, 0.10 + (night ? 0.22 * (1 - hot) : 0), 0.95, 0.5, -7.5);
        }
      }
    }

    function update(dt, gm) {
      if (!ctl.points) return;
      var hi = isHighFx();
      if (ctl.on !== hi) setHigh(hi);
      if (!hi) return;
      ctl.time += dt; ctl.stats.frames++;
      if (ctl.reflMat) { ctl.reflMat.uniforms.uTime.value = ctl.time; }
      if (gm && gm.track && gm.track.def) emit(dt, gm);

      var pos = ctl.pPos, col = ctl.pCol, siz = ctl.pSize, alp = ctl.pAlpha;
      var pool = ctl.pool, alive = 0, cDust = 0, cSmoke = 0, cSpark = 0;
      for (var i = 0; i < pool.length; i++) {
        var p = pool[i]; if (!p.alive) continue;
        p.life -= dt;
        if (p.life <= 0) { p.alive = false; continue; }
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        if (p.grav) p.vy += p.grav * dt;
        var dr = Math.max(0, 1 - p.drag * dt); p.vx *= dr; p.vz *= dr;
        var k = 1 - p.life / p.max;                      /* 0 → 1 */
        var sz = p.s0 + (p.s1 - p.s0) * k;
        var fadeIn = Math.min(1, p.life / p.max * 6.0);  /* 끝날 때 자연 소멸 */
        var fadeOut = Math.min(1, (p.max - p.life) * 8.0);
        var a = p.a0 * fadeIn * fadeOut;
        if (p.kind === 'smoke') a *= (1 - k * 0.55);
        if (alive < MAXP) {
          pos[alive * 3] = p.x; pos[alive * 3 + 1] = p.y; pos[alive * 3 + 2] = p.z;
          col[alive * 3] = p.r; col[alive * 3 + 1] = p.g; col[alive * 3 + 2] = p.b;
          siz[alive] = sz; alp[alive] = a;
          alive++;
          if (p.kind === 'dust') cDust++; else if (p.kind === 'smoke') cSmoke++; else cSpark++;
        }
      }
      ctl.pGeo.setDrawRange(0, alive);
      if (alive > 0) {
        ctl.pGeo.attributes.position.needsUpdate = true;
        ctl.pGeo.attributes.aColor.needsUpdate = true;
        ctl.pGeo.attributes.aSize.needsUpdate = true;
        ctl.pGeo.attributes.aAlpha.needsUpdate = true;
      }
      ctl.stats.alive = alive; ctl.stats.dust = cDust; ctl.stats.smoke = cSmoke; ctl.stats.sparks = cSpark;
      if (G.renderer && G.renderer.domElement && ctl.pMat) {
        ctl.pMat.uniforms.uScale.value = G.renderer.domElement.height * 0.62;
      }
    }

    function setHigh(hi) {
      ctl.high = !!hi; ctl.on = !!hi;
      if (ctl.reflMesh) ctl.reflMesh.visible = ctl.on;
      if (ctl.points) ctl.points.visible = ctl.on;
      if (ctl.skyDome) {
        try { ctl.skyDome.material = ctl.on && ctl.scatterMat ? ctl.scatterMat : ctl.skyMatOrig; } catch (e) {}
      }
      if (!ctl.on) ctl.stats.alive = 0;
    }
    ctl.setHigh = setHigh;
    ctl.setSky = setSky;
    ctl.update = update;
    ctl.isHighFx = isHighFx;
    ctl.state = function () {
      return {
        version: VERSION, on: ctl.on, preset: presetId, reflStrength: reflStrength,
        reflection: !!(ctl.reflMesh && ctl.reflMesh.visible), scatter: !!(ctl.skyDome && ctl.skyDome.material === ctl.scatterMat),
        particles: ctl.stats.alive, dust: ctl.stats.dust, smoke: ctl.stats.smoke, sparks: ctl.stats.sparks,
        frames: ctl.stats.frames, extraDraws: ctl.on ? 2 : 0, err: ctl.err
      };
    };
    ctl.dispose = function () {
      try { if (ctl.reflMesh && ctl.reflMesh.parent) ctl.reflMesh.parent.remove(ctl.reflMesh); } catch (e1) {}
      try { if (ctl.reflMat) ctl.reflMat.dispose(); } catch (e2) {}
      try { if (ctl.skyDome) ctl.skyDome.material = ctl.skyMatOrig; } catch (e3) {}
      try { if (ctl.scatterMat) ctl.scatterMat.dispose(); } catch (e4) {}
      try { if (ctl.points && ctl.points.parent) ctl.points.parent.remove(ctl.points); } catch (e5) {}
      try { if (ctl.pGeo) ctl.pGeo.dispose(); if (ctl.pMat) ctl.pMat.dispose(); } catch (e6) {}
      ctl.points = null; ctl.reflMesh = null; ctl.scatterMat = null; ctl.reflMat = null;
    };
    return ctl;
  }

  global.JGRFX = {
    __jgrfx: true, version: VERSION,
    PRESETS: PRESETS, ORDER: PRESET_ORDER, getPreset: getPreset, resolveSky: resolveSky,
    grade: function (id) { return getPreset(id).grade; },
    create: create
  };
})(typeof window !== 'undefined' ? window : this);
