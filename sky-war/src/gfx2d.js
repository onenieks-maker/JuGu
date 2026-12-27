/* HEROES: SKY WAR — gfx2d.js : 2D Canvas 오버레이(탄환·파티클·빔·아이템·플로터) + WebGL 손실 시 전체 2D 폴백 렌더러 */
(function () {
  'use strict';
  var SW = window.SW;
  var TAU = Math.PI * 2;

  var g2 = SW.g2 = {
    cv: null, ctx: null, w: 0, h: 0, dpr: 1, ok: false,
    farOff: 0, nearOff: 0, clouds: null, t: 0, fbTheme: -1
  };

  g2.init = function (canvas) {
    try {
      g2.cv = canvas;
      g2.ctx = canvas.getContext('2d');
      g2.clouds = [];
      for (var i = 0; i < 9; i++) g2.clouds.push({ x: Math.random(), y: Math.random(), w: 0.24 + Math.random() * 0.3, sp: 0.02 + Math.random() * 0.05 });
      g2.ok = !!g2.ctx;
    } catch (e) { g2.ok = false; }
    g2.resize();
    return g2.ok;
  };

  g2.resize = function () {
    if (!g2.cv) return;
    var v = SW.view;
    g2.w = v.w; g2.h = v.h; g2.dpr = v.dpr;
    g2.cv.width = Math.max(1, Math.round(v.w * v.dpr));
    g2.cv.height = Math.max(1, Math.round(v.h * v.dpr));
  };

  function isFallback() { return !(SW.g3 && SW.g3.mode === '3d'); }

  /* ============================================================
   *  메인 드로우
   * ============================================================ */
  g2.draw = function (G, dt) {
    if (!g2.ok) return;
    var ctx = g2.ctx, v = SW.view, s = v.scale, w = g2.w, h = g2.h;
    ctx.setTransform(g2.dpr, 0, 0, g2.dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    g2.t += dt;
    var fb = isFallback();
    var cx = w / 2, cy = h / 2;

    /* 셰이크 */
    if (G && G.shake > 0.03) {
      var t = SW.now();
      ctx.translate(Math.sin(t * 0.087) * G.shake * 0.32 * s, Math.cos(t * 0.103) * G.shake * 0.32 * s);
    }
    /* 미세 진동 — 필살기·전술·지원 발동 순간 아주 짧고 작은 떨림(v0.5.2 1.2~2.1px, 120~220ms) */
    if (G && G.tremor && G.tremor.t > 0) {
      var tr = G.tremor, tk = Math.max(0, tr.t / tr.dur), amp = tr.amp * tk, tt = SW.now();
      ctx.translate(Math.sin(tt * 0.12) * amp, Math.cos(tt * 0.14) * amp);
    }

    if (fb) drawFallbackBG(ctx, dt, G);
    if (!G || !G.active) { drawFlash(ctx, w, h, G); return; }

    if (fb) drawFallbackShips(ctx, G, s, cx, cy);

    drawShocks(ctx, G, s, cx, cy);
    drawBeams(ctx, G, s, cx, cy);
    drawChains(ctx, G, s, cx, cy);
    drawAuras(ctx, G, s, cx, cy);
    drawPBullets(ctx, G, s, cx, cy);
    drawEBullets(ctx, G, s, cx, cy);
    drawItems(ctx, G, s, cx, cy);
    drawParticles(ctx, G, s, cx, cy);
    drawFloaters(ctx, G, s, cx, cy);
    drawSpeedLines(ctx, G, w, h);   /* [v0.7.0 Phase 2] 보스 등장·부스트·필살 중 속도감 */

    if (G.slowT > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      var gr = ctx.createRadialGradient(cx, cy, h * 0.25, cx, cy, h * 0.75);
      gr.addColorStop(0, 'rgba(80,160,255,0)');
      gr.addColorStop(1, 'rgba(60,130,255,0.22)');
      ctx.fillStyle = gr; ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
    drawFlash(ctx, w, h, G);
  };

  /* [v0.7.0 Phase 2] 속도선 — 보스 등장 연출·부스트·필살기 중 위로 흐르는 스트리크 (Low 품질은 절반) */
  function drawSpeedLines(ctx, G, w, h) {
    var p = G.player;
    if (!p) return;
    if (!(G.mode === 'bossIn' || p.boostT > 0 || p.ultOn)) return;
    var t = SW.now() / 1000;
    var n = (SW.quality === 'low') ? 8 : 16;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (var i = 0; i < n; i++) {
      var x = (((i * 137) % 100) / 100) * w;
      var len = 34 + ((i * 53) % 70);
      var sp = 520 + (i % 5) * 110;
      var y = ((t * sp + i * 173) % (h + 140)) - 70;
      ctx.strokeStyle = 'rgba(190,225,255,' + (0.14 + (i % 3) * 0.06).toFixed(2) + ')';
      ctx.lineWidth = 1 + (i % 3) * 0.4;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + len); ctx.stroke();
    }
    ctx.restore();
  }

  function drawFlash(ctx, w, h, G) {
    if (!G || !(G.flash > 0.01)) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = 'rgba(255,255,255,' + Math.min(0.75, G.flash * 0.6).toFixed(3) + ')';
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  /* ============================================================
   *  탄환 — 플레이어
   * ============================================================ */
  function drawPBullets(ctx, G, s, cx, cy) {
    var arr = G.pbullets, i, b, img;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (i = 0; i < arr.length; i++) {
      b = arr[i];
      var px = cx + b.x * s, py = cy - b.y * s, r = Math.max(1.2, b.r * s);
      img = SW.Art.glow(b.color);
      switch (b.kind) {
        case 'bolt': {
          var ang = Math.atan2(-b.vy, b.vx);
          ctx.save(); ctx.translate(px, py); ctx.rotate(ang - Math.PI / 2);
          ctx.drawImage(img, -r * 1.8, -r * 4.4, r * 3.6, r * 8.8);
          ctx.fillStyle = 'rgba(255,255,255,0.97)';
          ctx.beginPath(); ctx.ellipse(0, 0, r * 0.62, r * 2.3, 0, 0, TAU); ctx.fill();
          ctx.restore();
          break;
        }
        case 'disc': {
          ctx.drawImage(img, px - r * 2.1, py - r * 2.1, r * 4.2, r * 4.2);
          ctx.strokeStyle = b.color; ctx.lineWidth = Math.max(1.2, r * 0.4);
          ctx.beginPath(); ctx.arc(px, py, r * 1.1, 0, TAU); ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,0.95)';
          ctx.beginPath(); ctx.arc(px, py, r * 0.55, 0, TAU); ctx.fill();
          break;
        }
        case 'arc': {
          ctx.drawImage(img, px - r * 2.8, py - r * 2.8, r * 5.6, r * 5.6);
          ctx.fillStyle = 'rgba(255,255,255,0.97)';
          ctx.beginPath(); ctx.arc(px, py, r * 0.68, 0, TAU); ctx.fill();
          ctx.strokeStyle = 'rgba(160,240,255,0.9)'; ctx.lineWidth = Math.max(1, r * 0.22);
          ctx.beginPath(); ctx.arc(px, py, r * 1.3 + Math.sin(g2.t * 30 + i) * r * 0.15, 0, TAU); ctx.stroke();
          break;
        }
        case 'kinetic': {
          var a2 = Math.atan2(-b.vy, b.vx);
          ctx.save(); ctx.translate(px, py); ctx.rotate(a2 - Math.PI / 2);
          ctx.drawImage(img, -r * 1.5, -r * 4.8, r * 3.0, r * 9.6);
          ctx.fillStyle = 'rgba(255,255,255,0.97)';
          ctx.fillRect(-r * 0.26, -r * 2.4, r * 0.52, r * 4.8);
          ctx.restore();
          break;
        }
        case 'shell': {
          ctx.drawImage(img, px - r * 2.8, py - r * 2.8, r * 5.6, r * 5.6);
          ctx.fillStyle = 'rgba(255,244,214,0.97)';
          ctx.beginPath(); ctx.arc(px, py, r * 0.8, 0, TAU); ctx.fill();
          ctx.strokeStyle = 'rgba(255,190,90,0.92)'; ctx.lineWidth = Math.max(1.2, r * 0.28);
          ctx.beginPath(); ctx.arc(px, py, r * 1.25, 0, TAU); ctx.stroke();
          break;
        }
        case 'missile': case 'rocket': {
          ctx.drawImage(img, px - r * 3.0, py - r * 3.0, r * 6.0, r * 6.0);
          ctx.fillStyle = 'rgba(255,255,255,0.95)';
          ctx.beginPath(); ctx.arc(px, py, r * 0.5, 0, TAU); ctx.fill();
          break;
        }
        default: {
          ctx.drawImage(img, px - r * 2.5, py - r * 2.5, r * 5, r * 5);
          ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(px, py, r * 0.5, 0, TAU); ctx.fill();
        }
      }
    }
    ctx.restore();
  }

  /* ============================================================
   *  탄환 — 적 (어두운 외곽선 + 발광 코어로 가독성 확보)
   * ============================================================ */
  function drawEBullets(ctx, G, s, cx, cy) {
    var arr = G.ebullets, i, b, img;
    /* 1패스: 어두운 테두리 (source-over) */
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = 'rgba(4,6,14,0.5)';
    for (i = 0; i < arr.length; i++) {
      b = arr[i];
      if (b.kind === 'lance') continue;
      var px = cx + b.x * s, py = cy - b.y * s, r = b.r * s;
      ctx.beginPath(); ctx.arc(px, py, r * 1.42, 0, TAU); ctx.fill();
    }
    ctx.restore();
    /* 2패스: 발광 */
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (i = 0; i < arr.length; i++) {
      b = arr[i];
      var px2 = cx + b.x * s, py2 = cy - b.y * s, r2 = Math.max(1.2, b.r * s);
      img = SW.Art.glow(b.color);
      if (b.kind === 'lance') {
        var ang = Math.atan2(-b.vy, b.vx);
        ctx.save(); ctx.translate(px2, py2); ctx.rotate(ang - Math.PI / 2);
        ctx.drawImage(img, -r2 * 2.2, -r2 * 9, r2 * 4.4, r2 * 18);
        ctx.fillStyle = 'rgba(255,255,255,0.95)';
        ctx.beginPath(); ctx.ellipse(0, 0, r2 * 0.42, r2 * 3.2, 0, 0, TAU); ctx.fill();
        ctx.restore();
      } else if (b.kind === 'shard') {
        var a3 = Math.atan2(-b.vy, b.vx);
        ctx.save(); ctx.translate(px2, py2); ctx.rotate(a3 - Math.PI / 2);
        ctx.drawImage(img, -r2 * 2.4, -r2 * 2.4, r2 * 4.8, r2 * 4.8);
        ctx.fillStyle = 'rgba(255,255,255,0.95)';
        ctx.beginPath(); ctx.moveTo(0, -r2 * 1.7); ctx.lineTo(r2 * 0.9, 0); ctx.lineTo(0, r2 * 1.7); ctx.lineTo(-r2 * 0.9, 0); ctx.closePath(); ctx.fill();
        ctx.restore();
      } else {
        var big = b.kind === 'big';
        var gr = r2 * (big ? 4.0 : 3.0);
        ctx.drawImage(img, px2 - gr, py2 - gr, gr * 2, gr * 2);
        ctx.fillStyle = 'rgba(255,255,255,0.95)';
        ctx.beginPath(); ctx.arc(px2, py2, r2 * 0.66, 0, TAU); ctx.fill();
        if (b.kind === 'orbH' || big) {
          ctx.strokeStyle = b.color; ctx.lineWidth = Math.max(1, r2 * 0.26);
          ctx.beginPath(); ctx.arc(px2, py2, r2 * 1.5, g2.t * 4, g2.t * 4 + 4.4); ctx.stroke();
        }
      }
    }
    ctx.restore();
  }

  /* ============================================================
   *  파티클 · 링 · 섬광
   * ============================================================ */
  function drawParticles(ctx, G, s, cx, cy) {
    var arr = G.parts, i, p;
    ctx.save();
    /* 비발광(연기) 먼저 */
    for (i = 0; i < arr.length; i++) {
      p = arr[i]; if (p.kind !== 'smoke') continue;
      var k = p.life / p.max;
      var px = cx + p.x * s, py = cy - p.y * s, r = p.size * (1.35 - k * 0.55) * s;
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = Math.max(0, k * 0.42);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(px, py, Math.max(0.5, r), 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'lighter';
    for (i = 0; i < arr.length; i++) {
      p = arr[i]; if (p.kind === 'smoke') continue;
      var k2 = p.life / p.max;
      var x = cx + p.x * s, y = cy - p.y * s;
      switch (p.kind) {
        case 'spark': {
          ctx.globalAlpha = Math.max(0, k2);
          ctx.strokeStyle = p.color;
          ctx.lineWidth = Math.max(1, p.size * s * 0.55);
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - p.vx * s * 0.035, y + p.vy * s * 0.035); ctx.stroke();
          break;
        }
        case 'ring': {
          var rr = (p.size + (1 - k2) * (p.grow || 6)) * s;
          ctx.globalAlpha = Math.max(0, k2 * 0.9);
          ctx.strokeStyle = p.color; ctx.lineWidth = Math.max(1, k2 * 2.6 * s * 0.35);
          ctx.beginPath(); ctx.arc(x, y, rr, 0, TAU); ctx.stroke();
          break;
        }
        case 'flare': {
          var img = SW.Art.glow(p.color), sz = p.size * s * (1.3 - k2 * 0.6) * 2.2;
          ctx.globalAlpha = Math.max(0, k2);
          ctx.drawImage(img, x - sz, y - sz, sz * 2, sz * 2);
          break;
        }
        case 'shard': {
          ctx.globalAlpha = Math.max(0, k2);
          ctx.fillStyle = p.color;
          ctx.save(); ctx.translate(x, y); ctx.rotate(p.rot || 0);
          ctx.fillRect(-p.size * s * 0.5, -p.size * s * 0.22, p.size * s, p.size * s * 0.44);
          ctx.restore();
          break;
        }
        default: { /* trail */
          ctx.globalAlpha = Math.max(0, k2 * 0.75);
          var sz2 = p.size * s * 1.6;
          var img2 = SW.Art.glow(p.color);
          ctx.drawImage(img2, x - sz2, y - sz2, sz2 * 2, sz2 * 2);
        }
      }
    }
    ctx.restore();
  }

  function drawChains(ctx, G, s, cx, cy) {
    var arr = G.chains || [], i, j;
    if (!arr.length) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (i = 0; i < arr.length; i++) {
      var c = arr[i], k = c.life / c.max;
      ctx.globalAlpha = Math.max(0, k);
      var pts = c.pts;
      /* 외곽(굵고 반투명) → 코어(가늘고 흰색) 2패스 */
      for (var pass = 0; pass < 2; pass++) {
        ctx.strokeStyle = pass === 0 ? c.color : '#ffffff';
        ctx.lineWidth = (pass === 0 ? (c.w || 1.2) * 3.0 : (c.w || 1.2)) * s * 0.45;
        ctx.beginPath();
        for (j = 0; j < pts.length; j++) {
          var x = cx + pts[j][0] * s, y = cy - pts[j][1] * s;
          if (j === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawShocks(ctx, G, s, cx, cy) {
    var arr = G.shocks || [], i;
    if (!arr.length) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (i = 0; i < arr.length; i++) {
      var w = arr[i], k = 1 - w.t / w.dur;
      if (k <= 0) continue;
      var x = cx + w.x * s, y = cy - w.y * s, rr = w.r * s;
      ctx.globalAlpha = Math.max(0, Math.min(1, k * 1.2));
      ctx.strokeStyle = w.color; ctx.lineWidth = Math.max(1.5, (2 + k * 3.4) * s * 0.3);
      ctx.beginPath(); ctx.arc(x, y, rr, 0, TAU); ctx.stroke();
      ctx.globalAlpha *= 0.4;
      ctx.lineWidth = Math.max(1, k * 8 * s * 0.2);
      ctx.beginPath(); ctx.arc(x, y, rr * 0.94, 0, TAU); ctx.stroke();
    }
    ctx.restore();
  }

  function drawBeams(ctx, G, s, cx, cy) {
    var arr = G.beams || [], i;
    if (!arr.length) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (i = 0; i < arr.length; i++) {
      var b = arr[i];
      if (b.k === 'pbeam') {
        var px = cx + b.x * s, wpx = b.w * s;
        var py = cy - b.y * s;
        var bh = b.full ? g2.h : py;
        var gy = b.full ? cy : py;
        var flick = 1 + Math.sin(g2.t * 50) * 0.08;
        var gr = ctx.createLinearGradient(px - wpx * 0.75 * flick, 0, px + wpx * 0.75 * flick, 0);
        gr.addColorStop(0, 'rgba(120,220,255,0)');
        gr.addColorStop(0.22, b.color);
        gr.addColorStop(0.5, 'rgba(255,255,255,0.95)');
        gr.addColorStop(0.78, b.color);
        gr.addColorStop(1, 'rgba(120,220,255,0)');
        ctx.globalAlpha = 0.92;
        ctx.fillStyle = gr;
        ctx.fillRect(px - wpx * 0.75 * flick, 0, wpx * 1.5 * flick, bh);
        ctx.fillStyle = 'rgba(255,255,255,0.95)';
        ctx.fillRect(px - wpx * 0.11, 0, wpx * 0.22, bh);
        ctx.globalAlpha = 0.7;
        var rr = wpx * 0.42 * flick;
        var img = SW.Art.glow(b.color);
        ctx.drawImage(img, px - rr, gy - rr, rr * 2, rr * 2);
      } else if (b.k === 'bbeam') {
        var ox = cx + b.x * s, oy = cy - b.y * s;
        var len = (b.len || 150) * s;
        ctx.save(); ctx.translate(ox, oy); ctx.rotate(b.ang);   // 로컬 +X 가 빔 방향
        if (b.phase === 'tele') {
          ctx.globalAlpha = 0.45 + 0.35 * Math.sin(g2.t * 28);
          ctx.strokeStyle = b.color; ctx.lineWidth = Math.max(1.5, 0.35 * s);
          ctx.setLineDash([s * 1.2, s * 0.8]);
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(len, 0); ctx.stroke();
          ctx.setLineDash([]);
        } else {
          var ww = b.w * s * (1 + Math.sin(g2.t * 44) * 0.1);
          var g2d = ctx.createLinearGradient(0, -ww, 0, ww);
          g2d.addColorStop(0, 'rgba(255,255,255,0)');
          g2d.addColorStop(0.25, b.color);
          g2d.addColorStop(0.5, 'rgba(255,255,255,0.96)');
          g2d.addColorStop(0.75, b.color);
          g2d.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.globalAlpha = 0.95;
          ctx.fillStyle = g2d;
          ctx.fillRect(0, -ww, len, ww * 2);
          var gr0 = SW.Art.glow(b.color), rr0 = ww * 1.7;
          ctx.drawImage(gr0, -rr0, -rr0, rr0 * 2, rr0 * 2);
        }
        ctx.restore();
      }
    }
    ctx.restore();
  }

  /* ============================================================
   *  아이템 · 플로팅 텍스트
   * ============================================================ */
  /* ============================================================
   *  플레이어 지원 버프 오라 (가드 돔 · 아이언 월 · 애프터버너)
   * ============================================================ */
  function drawAuras(ctx, G, s, cx, cy) {
    var p = G.player; if (!p || !p.alive) return;
    var px = cx + p.x * s, py = cy - p.y * s;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    if (p.guardT > 0) {
      var col = G.ship.id === 'vibra' ? '#b06bff' : '#7fe0ff';
      ctx.globalAlpha = 0.55 * (0.72 + 0.28 * Math.sin(g2.t * 8));
      ctx.strokeStyle = col; ctx.lineWidth = Math.max(1.5, s * 0.28);
      ctx.beginPath(); ctx.arc(px, py, 8.0 * s, 0, TAU); ctx.stroke();
      ctx.globalAlpha = 0.16; ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(px, py, 8.0 * s, 0, TAU); ctx.fill();
    }
    if (p.fortT > 0) {
      ctx.globalAlpha = 0.5;
      ctx.strokeStyle = '#ffb347'; ctx.lineWidth = Math.max(1.5, s * 0.26);
      ctx.beginPath(); ctx.arc(px, py, 6.4 * s, 0, TAU); ctx.stroke();
    }
    if (p.boostT > 0) {
      ctx.globalAlpha = 0.42 + 0.2 * Math.sin(g2.t * 16);
      ctx.strokeStyle = '#7dff8a'; ctx.lineWidth = Math.max(1.5, s * 0.22);
      ctx.beginPath(); ctx.arc(px, py, 4.2 * s, 0, TAU); ctx.stroke();
    }
    ctx.restore();
  }

  function drawItems(ctx, G, s, cx, cy) {
    var arr = G.items, i;
    for (i = 0; i < arr.length; i++) {
      var it = arr[i], def = SW.ITEMS[it.kind];
      var x = cx + it.x * s, y = cy - it.y * s;
      var pulse = 1 + Math.sin(g2.t * 6 + i) * 0.12;
      var r = 1.55 * s * pulse;
      var img = SW.Art.glow(def.color);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.85;
      ctx.drawImage(img, x - r * 2.4, y - r * 2.4, r * 4.8, r * 4.8);
      ctx.restore();
      /* 육각형 배지 */
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(g2.t * 0.8 + i);
      ctx.beginPath();
      for (var k = 0; k < 6; k++) { var a = k * TAU / 6; var px = Math.cos(a) * r, py = Math.sin(a) * r; if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); }
      ctx.closePath();
      ctx.fillStyle = 'rgba(8,12,24,0.88)'; ctx.fill();
      ctx.lineWidth = Math.max(1.4, s * 0.22); ctx.strokeStyle = def.color; ctx.stroke();
      ctx.restore();
      ctx.save();
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 ' + Math.round(1.75 * s) + 'px "Barlow Condensed","Pretendard",sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(it.kind, x, y + s * 0.08);
      ctx.restore();
    }
  }

  function drawFloaters(ctx, G, s, cx, cy) {
    var arr = G.floaters, i;
    if (!arr.length) return;
    ctx.save();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (i = 0; i < arr.length; i++) {
      var f = arr[i], k = f.t / f.max;
      var x = cx + f.x * s, y = cy - (f.y + k * 4.5) * s;
      var alpha = k < 0.15 ? k / 0.15 : (1 - k) / 0.7;
      if (alpha < 0) alpha = 0;
      ctx.globalAlpha = Math.min(1, alpha);
      ctx.font = '700 ' + Math.round((f.size || 3.0) * s) + 'px "Barlow Condensed","Pretendard",sans-serif';
      ctx.lineWidth = Math.max(2, s * 0.34); ctx.strokeStyle = 'rgba(0,0,0,0.72)';
      ctx.strokeText(f.text, x, y);
      ctx.fillStyle = f.color || '#ffffff';
      ctx.fillText(f.text, x, y);
    }
    ctx.restore();
  }

  /* ============================================================
   *  2D 폴백 배경 (같은 절차적 텍스처를 패럴랙스로 스크롤)
   * ============================================================ */
  function drawFallbackBG(ctx, dt, G) {
    var w = g2.w, h = g2.h;
    var themeIdx = (G && G.stage) ? G.stage.theme : (SW.g3 ? SW.g3.themeIdx : 0);
    var art = SW.Art.theme(themeIdx), th = art.t;
    // 하늘 그라디언트
    var gr = ctx.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, th.sky[0]); gr.addColorStop(0.42, th.sky[1]); gr.addColorStop(0.74, th.sky[2]); gr.addColorStop(1, th.sky[3]);
    ctx.fillStyle = gr; ctx.fillRect(0, 0, w, h);
    // 별
    if (th.star) {
      ctx.save();
      for (var i = 0; i < 70; i++) {
        var sx = ((i * 7919) % 1000) / 1000 * w;
        var sy = ((((i * 104729) % 1000) / 1000) * h + g2.t * (18 + (i % 5) * 9)) % h;
        ctx.globalAlpha = 0.35 + ((i * 13) % 7) / 10;
        ctx.fillStyle = '#fff'; ctx.fillRect(sx, sy, 1.6, 1.6);
      }
      ctx.restore();
    }
    var move = (G && G.paused) ? 0.1 : 1;
    g2.farOff += dt * 26 * move; g2.nearOff += dt * 70 * move;
    // 원경 (1타일 = 화면 높이 × 1.7)
    var tileF = h * 1.7;
    drawTile(ctx, art.far, w, tileF, g2.farOff % tileF, 0.95);
    var tileN = h * 1.5;
    drawTile(ctx, art.near, w, tileN, g2.nearOff % tileN, 1);
    // 구름
    var ct = art.cloud;
    ctx.save();
    for (var c = 0; c < g2.clouds.length; c++) {
      var cl = g2.clouds[c];
      cl.y += dt * cl.sp * move; if (cl.y > 1.25) { cl.y = -0.35; cl.x = Math.random(); }
      var cw = cl.w * w, chh = cw * 0.5;
      var cxp = cl.x * w, cyp = cl.y * h;
      ctx.globalAlpha = 0.42;
      ctx.drawImage(ct, cxp - cw / 2, cyp - chh / 2, cw, chh);
    }
    ctx.restore();
  }
  function drawTile(ctx, img, w, tileH, off, alpha) {
    var h = g2.h;
    ctx.save();
    ctx.globalAlpha = alpha;
    var y = (off % tileH) - tileH;   // 아래로 흐름 (기체가 위로 비행)
    for (var yy = y; yy < h; yy += tileH) {
      if (yy + tileH <= 0) continue;
      ctx.drawImage(img, 0, 0, img.width, img.height, 0, yy, w, tileH);
    }
    ctx.restore();
  }

  /* ============================================================
   *  2D 폴백 기체 실루엣
   * ============================================================ */
  var BOSS_COL = [
    ['#6d4d96', '#c07bff', '#ff8a4d'], ['#86a154', '#ffb14a', '#b6ff6a'], ['#c9d2e0', '#7fd8ff', '#ff6b8a'],
    ['#b9d8f2', '#9fe6ff', '#ffe2a0'], ['#46327a', '#ffd24a', '#b06bff']
  ];

  function drawFallbackShips(ctx, G, s, cx, cy) {
    var i, p = G.player;
    /* 보스 */
    if (G.boss && !G.boss.gone) {
      var b = G.boss, bx = cx + b.x * s, by = cy - b.y * s;
      var chIdx = (b.def && b.def.chapter != null) ? b.def.chapter : Math.floor((b.stageIdx || 0) / 10);
      var col = BOSS_COL[((chIdx % 5) + 5) % 5] || BOSS_COL[0];
      var rx = b.rx * s, ry = b.ry * s;
      ctx.save();
      ctx.translate(bx, by);
      ctx.fillStyle = col[0]; ctx.strokeStyle = col[1]; ctx.lineWidth = Math.max(1.5, s * 0.3);
      roundRect(ctx, -rx, -ry, rx * 2, ry * 2, ry * 0.5); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; roundRect(ctx, -rx * 0.62, -ry * 0.2, rx * 1.24, ry * 0.9, ry * 0.3); ctx.fill();
      // 포드
      ctx.fillStyle = col[0];
      ctx.fillRect(-rx * 0.95, ry * 0.35, rx * 0.42, ry * 0.62); ctx.fillRect(rx * 0.53, ry * 0.35, rx * 0.42, ry * 0.62);
      ctx.fillRect(-rx * 0.3, ry * 0.75, rx * 0.6, ry * 0.35);
      // 코어
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      var gi = SW.Art.glow(col[1]); ctx.drawImage(gi, -ry * 1.6, -ry * 0.9, ry * 3.2, ry * 3.2);
      ctx.restore();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, ry * 0.25, ry * 0.36, 0, TAU); ctx.fill();
      ctx.restore();
    }
    /* 적 */
    for (i = 0; i < G.enemies.length; i++) {
      var e = G.enemies[i], ex = cx + e.x * s, ey = cy - e.y * s, r = e.def.r * s * (1 + Math.max(0, e.hitT) * 1.5);
      ctx.save(); ctx.translate(ex, ey);
      var col2 = e.def.color, acc2 = e.def.glow;
      ctx.fillStyle = col2; ctx.strokeStyle = acc2; ctx.lineWidth = Math.max(1, s * 0.18);
      switch (e.def.shape) {
        case 'arrow':
          ctx.beginPath(); ctx.moveTo(0, r * 1.1); ctx.lineTo(r * 0.9, -r * 0.7); ctx.lineTo(0, -r * 0.3); ctx.lineTo(-r * 0.9, -r * 0.7); ctx.closePath(); ctx.fill(); ctx.stroke();
          break;
        case 'wing':
          ctx.beginPath(); ctx.ellipse(0, 0, r * 0.55, r * 0.95, 0, 0, TAU); ctx.fill();
          ctx.beginPath(); ctx.moveTo(r * 0.3, -r * 0.3); ctx.lineTo(r * 1.5, -r * 0.7); ctx.lineTo(r * 1.3, r * 0.35); ctx.lineTo(r * 0.3, r * 0.5); ctx.closePath(); ctx.fill();
          ctx.beginPath(); ctx.moveTo(-r * 0.3, -r * 0.3); ctx.lineTo(-r * 1.5, -r * 0.7); ctx.lineTo(-r * 1.3, r * 0.35); ctx.lineTo(-r * 0.3, r * 0.5); ctx.closePath(); ctx.fill();
          break;
        case 'block':
          ctx.fillRect(-r * 0.85, -r * 0.7, r * 1.7, r * 1.4); ctx.fillRect(-r * 1.5, -r * 0.45, r * 0.6, r * 1.15); ctx.fillRect(r * 0.9, -r * 0.45, r * 0.6, r * 1.15);
          ctx.strokeRect(-r * 0.85, -r * 0.7, r * 1.7, r * 1.4);
          break;
        case 'obelisk':
          ctx.beginPath(); ctx.moveTo(0, r * 1.1); ctx.lineTo(r * 0.55, r * 0.55); ctx.lineTo(r * 0.55, -r * 0.8); ctx.lineTo(-r * 0.55, -r * 0.8); ctx.lineTo(-r * 0.55, r * 0.55); ctx.closePath(); ctx.fill(); ctx.stroke();
          break;
        case 'ring':
          ctx.beginPath(); ctx.arc(0, 0, r * 0.7, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(0, 0, r * 1.05, 0, TAU); ctx.stroke();
          break;
        case 'needle':
          ctx.beginPath(); ctx.moveTo(0, r * 1.7); ctx.lineTo(r * 0.42, 0); ctx.lineTo(r * 0.42, -r * 1.4); ctx.lineTo(-r * 0.42, -r * 1.4); ctx.lineTo(-r * 0.42, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
          break;
        default:
          ctx.beginPath(); ctx.arc(0, 0, r * 0.95, 0, TAU); ctx.fill(); ctx.stroke();
      }
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(0, r * 0.35, Math.max(1, r * 0.24), 0, TAU); ctx.fill();
      ctx.restore();
    }
    /* 윙맨 */
    for (i = 0; i < (G.wings || []).length; i++) {
      var wg = G.wings[i], wx = cx + wg.x * s, wy = cy - wg.y * s;
      ctx.save(); ctx.translate(wx, wy); ctx.rotate(-wg.bank);
      ctx.fillStyle = G.ship.color; ctx.strokeStyle = G.ship.glow; ctx.lineWidth = Math.max(1, s * 0.16);
      ctx.beginPath(); ctx.moveTo(0, s * 1.6); ctx.lineTo(s * 1.5, -s * 0.9); ctx.lineTo(0, -s * 0.3); ctx.lineTo(-s * 1.5, -s * 0.9); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    /* 지원 드론 편대 — 소형 다이아몬드 드론 4기 */
    for (i = 0; i < (G.drones || []).length; i++) {
      var dn = G.drones[i], dx = cx + dn.x * s, dy = cy - dn.y * s;
      var dcol = dn.color || G.ship.glow;
      ctx.save(); ctx.translate(dx, dy); ctx.rotate(-(dn.bank || 0));
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.8;
      var dgl = SW.Art.glow(dcol); ctx.drawImage(dgl, -s * 2.4, -s * 2.4, s * 4.8, s * 4.8);
      ctx.restore();
      ctx.fillStyle = '#16202e'; ctx.strokeStyle = dcol; ctx.lineWidth = Math.max(1, s * 0.18);
      ctx.beginPath(); ctx.moveTo(0, s * 1.5); ctx.lineTo(s * 1.05, 0); ctx.lineTo(s * 0.55, -s * 1.15); ctx.lineTo(-s * 0.55, -s * 1.15); ctx.lineTo(-s * 1.05, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(0, 0, Math.max(1.2, s * 0.34), 0, TAU); ctx.fill();
      ctx.restore();
    }
    /* 플레이어 */
    if (p) {
      var blink = p.inv > 0 && !p.ultOn && !(p.guardT > 0) && Math.floor(g2.t * 18) % 2 === 0;
      if (!blink) {
        var px = cx + p.x * s, py = cy - p.y * s;
        ctx.save(); ctx.translate(px, py); ctx.rotate(-p.bank);
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        var fl = SW.Art.glow(G.ship.glow);
        ctx.drawImage(fl, -s * 2.2, s * 0.4, s * 4.4, s * 6.2);
        ctx.restore();
        ctx.fillStyle = G.ship.color; ctx.strokeStyle = G.ship.glow; ctx.lineWidth = Math.max(1.2, s * 0.22);
        ctx.beginPath();
        ctx.moveTo(0, s * 3.4); ctx.lineTo(s * 0.9, s * 0.6); ctx.lineTo(s * 3.1, -s * 1.1); ctx.lineTo(s * 2.5, -s * 2.0); ctx.lineTo(s * 0.7, -s * 1.6);
        ctx.lineTo(0, -s * 2.4); ctx.lineTo(-s * 0.7, -s * 1.6); ctx.lineTo(-s * 2.5, -s * 2.0); ctx.lineTo(-s * 3.1, -s * 1.1); ctx.lineTo(-s * 0.9, s * 0.6); ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.ellipse(0, s * 0.2, s * 0.42, s * 0.95, 0, 0, TAU); ctx.fill();
        ctx.restore();
      }
      if (p.shield > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.55 + Math.sin(g2.t * 5) * 0.1;
        ctx.strokeStyle = '#7fe0ff'; ctx.lineWidth = Math.max(1.5, s * 0.3);
        ctx.beginPath(); ctx.arc(cx + p.x * s, cy - p.y * s, 5.9 * s, 0, TAU); ctx.stroke();
        ctx.restore();
      }
    }
  }

  function roundRect(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
  }
})();
