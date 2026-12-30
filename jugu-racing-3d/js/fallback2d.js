/* ══════════════════════════════════════════════════════════════════════════
   JuGu Racing 3D — 2D Canvas 폴백 렌더러
   ──────────────────────────────────────────────────────────────────────────
   WebGL 컨텍스트 복구 실패(Mini3D 1.6s 타임아웃) 또는 WebGL 미지원 기기에서
   게임을 끊지 않고 계속 플레이하기 위한 탑다운 2D 뷰. 물리·랩·AI·HUD 동일.
   ══════════════════════════════════════════════════════════════════════════ */
(function (root) {
  'use strict';
  var F = {
    active: false, canvas: null, ctx: null, w: 0, h: 0, dpr: 1, bounds: null, track: null, frame: 0
  };

  F.init = function (canvas) {
    F.canvas = canvas;
    F.ctx = canvas.getContext('2d');
    F.active = false;
  };
  F.setTrack = function (track) {
    F.track = track;
    var S = track.samples, minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
    for (var i = 0; i < S.length; i++) {
      minX = Math.min(minX, S[i].x); maxX = Math.max(maxX, S[i].x);
      minZ = Math.min(minZ, S[i].z); maxZ = Math.max(maxZ, S[i].z);
    }
    F.bounds = { minX: minX, maxX: maxX, minZ: minZ, maxZ: maxZ };
  };
  F.show = function () {
    if (!F.canvas) return;
    F.active = true;
    F.canvas.hidden = false;
    F.canvas.style.display = 'block';
    F.resize();
  };
  F.hide = function () {
    F.active = false;
    if (F.canvas) { F.canvas.hidden = true; F.canvas.style.display = 'none'; }
  };
  F.resize = function () {
    if (!F.canvas) return;
    var dpr = Math.min(root.devicePixelRatio || 1, 2);
    F.w = root.innerWidth; F.h = root.innerHeight; F.dpr = dpr;
    F.canvas.width = Math.round(F.w * dpr); F.canvas.height = Math.round(F.h * dpr);
  };
  F.map = function (x, z) {
    var b = F.bounds, pad = 36;
    var sx = (F.w - pad * 2) / Math.max(1, b.maxX - b.minX);
    var sz = (F.h - pad * 2 - 90) / Math.max(1, b.maxZ - b.minZ);
    var s = Math.min(sx, sz) * 0.9;
    var ox = F.w / 2 - (b.minX + b.maxX) / 2 * s;
    var oz = (F.h - 70) / 2 - (b.minZ + b.maxZ) / 2 * s + 16;
    return [x * s + ox, z * s + oz, s];
  };

  F.render = function (g) {
    if (!F.active || !F.ctx || !F.track) return;
    var ctx = F.ctx, tr = F.track, S = tr.samples, N = S.length;
    ctx.setTransform(F.dpr, 0, 0, F.dpr, 0, 0);
    ctx.fillStyle = '#0b0e16'; ctx.fillRect(0, 0, F.w, F.h);

    /* 도로 */
    var scale = F.map(0, 0)[2];
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.beginPath();
    for (var i = 0; i <= N; i++) {
      var p = S[i % N], m = F.map(p.x, p.z);
      if (i === 0) ctx.moveTo(m[0], m[1]); else ctx.lineTo(m[0], m[1]);
    }
    ctx.closePath();
    ctx.strokeStyle = (tr.def.env === 'rally') ? '#5a452c' : '#3b4048';
    ctx.lineWidth = Math.max(4, 2 * tr.def.halfW * scale);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1.5; ctx.setLineDash([6, 8]); ctx.stroke(); ctx.setLineDash([]);

    /* 시작선 */
    var s0 = S[0], m0 = F.map(s0.x, s0.z);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(m0[0] + s0.nx * tr.def.halfW * scale, m0[1] + s0.nz * tr.def.halfW * scale);
    ctx.lineTo(m0[0] - s0.nx * tr.def.halfW * scale, m0[1] - s0.nz * tr.def.halfW * scale);
    ctx.stroke();

    /* 차량 */
    var racers = g.racers || [];
    for (var j = 0; j < racers.length; j++) {
      var r = racers[j], v = r.veh, m2 = F.map(v.x, v.z);
      ctx.save();
      ctx.translate(m2[0], m2[1]);
      ctx.rotate(Math.atan2(Math.sin(v.yaw), Math.cos(v.yaw)) * -1);   /* 화면 z↓ 반전 */
      var L = (r.def.dims.len * scale), W = Math.max(5, r.def.dims.wid * scale);
      ctx.fillStyle = r.isPlayer ? '#ffd600' : (r.color || '#4fc3f7');
      ctx.strokeStyle = r.isPlayer ? '#000' : 'rgba(0,0,0,0.6)';
      ctx.lineWidth = 2;
      ctx.fillRect(-W / 2, -L / 2, W, L); ctx.strokeRect(-W / 2, -L / 2, W, L);
      ctx.restore();
      if (r.isPlayer) {
        ctx.fillStyle = '#ffd600'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('YOU', m2[0], m2[1] - L / 2 - 6);
      }
    }
    /* 안내 */
    ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.font = '12px sans-serif'; ctx.textAlign = 'left';
    ctx.fillText('2D FALLBACK MODE · ' + tr.def.name, 14, F.h - 16);
    F.frame++;
  };

  root.JGRFallback2D = F;
})(typeof window !== 'undefined' ? window : globalThis);
