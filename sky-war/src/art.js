/* HEROES: SKY WAR — art.js : 절차적 2D 캔버스 아트 (배경 텍스처 5종 · 구름 · 글로우 스프라이트)
 *  - 외부 이미지 없음. WebGL(Three.js) 텍스처와 2D 폴백 배경이 같은 캔버스를 공유한다.
 *  - 원경/근경 레이어는 가로·세로 타일 반복이 가능하도록 가장자리 랩 드로우 + 상하 페이드를 적용한다. */
(function () {
  'use strict';
  var SW = window.SW;

  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function cnv(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

  var Art = SW.Art = {};
  var cache = {};

  /* ---------- 글로우 스프라이트 (탄환·파티클·아이템) ---------- */
  Art.glow = function (color) {
    var key = 'g:' + color;
    if (cache[key]) return cache[key];
    var S = 64, c = cnv(S, S), x = c.getContext('2d');
    var g = x.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    g.addColorStop(0, 'rgba(255,255,255,0.98)');
    g.addColorStop(0.2, hexA(color, 0.92));
    g.addColorStop(0.5, hexA(color, 0.4));
    g.addColorStop(1, hexA(color, 0));
    x.fillStyle = g; x.beginPath(); x.arc(S / 2, S / 2, S / 2, 0, SW.TAU); x.fill();
    cache[key] = c;
    return c;
  };

  function hexToRgb(hex) {
    var h = hex.replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function hexA(hex, a) { var c = hexToRgb(hex); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }
  Art.hexA = hexA;
  Art.hexToRgb = hexToRgb;

  /* ---------- 구름 텍스처 (256×128) ---------- */
  Art.cloud = function () {
    if (cache.cloud) return cache.cloud;
    var W = 256, H = 128, c = cnv(W, H), x = c.getContext('2d'), r = rng(4242);
    for (var i = 0; i < 16; i++) {
      var cx = 30 + r() * (W - 60), cy = 40 + r() * (H - 70), rad = 26 + r() * 44;
      var g = x.createRadialGradient(cx, cy, 0, cx, cy, rad);
      g.addColorStop(0, 'rgba(255,255,255,' + (0.22 + r() * 0.22).toFixed(2) + ')');
      g.addColorStop(0.6, 'rgba(255,255,255,' + (0.08 + r() * 0.08).toFixed(2) + ')');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g; x.beginPath(); x.arc(cx, cy, rad, 0, SW.TAU); x.fill();
    }
    cache.cloud = c;
    return c;
  };

  /* ---------- 하늘 그라디언트 ---------- */
  function drawSky(t) {
    var c = cnv(96, 384), x = c.getContext('2d');
    var g = x.createLinearGradient(0, 0, 0, 384);
    g.addColorStop(0, t.sky[0]); g.addColorStop(0.40, t.sky[1]); g.addColorStop(0.72, t.sky[2]); g.addColorStop(1, t.sky[3]);
    x.fillStyle = g; x.fillRect(0, 0, 96, 384);
    if (t.star) {
      var r = rng(700 + t.key.length * 37);
      for (var i = 0; i < 130; i++) {
        var sx = r() * 96, sy = r() * 250, a = 0.2 + r() * 0.75, s = r() < 0.86 ? 1 : 2;
        x.fillStyle = 'rgba(255,255,255,' + a.toFixed(2) + ')';
        x.fillRect(sx, sy, s, s);
      }
    }
    var hg = x.createRadialGradient(48, 356, 6, 48, 356, 120);
    hg.addColorStop(0, 'rgba(255,255,255,0.30)'); hg.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = hg; x.fillRect(0, 220, 96, 164);
    return c;
  }

  /* ---------- 타일 경계 페이드 (세로 반복 이음매 제거) ---------- */
  function fadeEdges(ctx, W, H, top0, bot0) {
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    var g1 = ctx.createLinearGradient(0, 0, 0, H * top0);
    g1.addColorStop(0, 'rgba(0,0,0,1)'); g1.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g1; ctx.fillRect(0, 0, W, H * top0 + 1);
    var g2 = ctx.createLinearGradient(0, H * bot0, 0, H);
    g2.addColorStop(0, 'rgba(0,0,0,0)'); g2.addColorStop(1, 'rgba(0,0,0,1)');
    ctx.fillStyle = g2; ctx.fillRect(0, H * bot0, W, H - H * bot0 + 1);
    ctx.restore();
  }
  /* 좌우 랩 드로우: x 위치에 그리는 것을 x-W, x, x+W 세 번 호출 */
  function wrapX(W, fn) { fn(-W); fn(0); fn(W); }

  /* ---------- 원경 레이어 (512×512, 가로·세로 타일) ---------- */
  function drawFar(t) {
    var W = 512, H = 512, c = cnv(W, H), x = c.getContext('2d'), r = rng(1000 + t.key.length * 91);
    x.clearRect(0, 0, W, H);
    if (t.key === 'metro') {
      var baseY = H * 0.96;
      for (var bx = -24; bx < W + 24;) {
        var bw = 24 + r() * 46, bh = 70 + r() * 190, top = baseY - bh;
        var cols = [];
        for (var wv = top + 10; wv < baseY - 4; wv += 9) for (var wu = 4; wu < bw - 5; wu += 7) if (r() < 0.32) cols.push([wu, wv, 0.35 + r() * 0.55]);
        var roof = r() < 0.3 ? (18 + r() * 30) : 0;
        (function (bx0, bw0, bh0, top0, cols0, roof0) {
          wrapX(W, function (dx) {
            var px = bx0 + dx;
            x.fillStyle = 'rgba(14,32,70,0.96)'; x.fillRect(px, top0, bw0, H - top0);
            if (roof0) x.fillRect(px + bw0 * 0.48, top0 - roof0, 3, roof0 + 2);
            for (var k = 0; k < cols0.length; k++) { x.fillStyle = 'rgba(255,196,96,' + cols0[k][2].toFixed(2) + ')'; x.fillRect(px + cols0[k][0], cols0[k][1], 3, 4); }
          });
        })(bx, bw, bh, top, cols, roof);
        bx += bw + 2 + r() * 10;
      }
      fadeEdges(x, W, H, 0.05, 0.80);
    } else if (t.key === 'valley') {
      for (var layer = 0; layer < 2; layer++) {
        var yb = H * (0.70 + layer * 0.14);
        var p1 = r() * 6, p2 = r() * 6, p3 = r() * 6, p4 = r() * 6;
        var amp = layer === 0 ? 46 : 30;
        x.fillStyle = layer === 0 ? 'rgba(18,66,52,0.88)' : 'rgba(10,44,34,0.96)';
        x.beginPath(); x.moveTo(0, H + 2);
        for (var px = 0; px <= W; px += 8) {
          var a = px / W * SW.TAU;
          var yy = yb - amp * (0.52 * Math.sin(a * 3 + p1) + 0.3 * Math.sin(a * 7 + p2) + 0.18 * Math.sin(a * 13 + p3) + 0.1 * Math.sin(a * 23 + p4));
          x.lineTo(px, yy);
        }
        x.lineTo(W, H + 2); x.closePath(); x.fill();
      }
      var mg = x.createLinearGradient(0, H * 0.5, 0, H * 0.85);
      mg.addColorStop(0, 'rgba(190,255,220,0)'); mg.addColorStop(0.5, 'rgba(190,255,220,0.18)'); mg.addColorStop(1, 'rgba(190,255,220,0)');
      x.fillStyle = mg; x.fillRect(0, H * 0.5, W, H * 0.35);
      fadeEdges(x, W, H, 0.12, 0.86);
    } else if (t.key === 'orbital') {
      x.strokeStyle = 'rgba(110,180,255,0.20)'; x.lineWidth = 2;
      for (var gy = 0; gy < H; gy += 64) { x.beginPath(); x.moveTo(0, gy); x.lineTo(W, gy); x.stroke(); }
      for (var gx = 0; gx < W; gx += 64) { x.beginPath(); x.moveTo(gx, 0); x.lineTo(gx, H); x.stroke(); }
      for (var k = 0; k < 28; k++) {
        var nx = r() * W, ny = r() * H, nw = 6 + r() * 26, nh = 3 + r() * 8, lit = r() < 0.7;
        wrapX(W, function (dx) {
          x.fillStyle = 'rgba(30,58,104,0.92)'; x.fillRect(nx + dx, ny, nw, nh);
          if (lit) { x.fillStyle = 'rgba(127,216,255,0.9)'; x.fillRect(nx + dx + nw - 2, ny + 1, 2, 2); }
        });
      }
      var pg = x.createLinearGradient(0, H * 0.82, 0, H);
      pg.addColorStop(0, 'rgba(80,170,255,0)'); pg.addColorStop(0.6, 'rgba(80,170,255,0.22)'); pg.addColorStop(1, 'rgba(30,90,170,0.35)');
      x.fillStyle = pg; x.fillRect(0, H * 0.82, W, H * 0.18);
      fadeEdges(x, W, H, 0.06, 0.94);
    } else if (t.key === 'aether') {
      for (var cb = 0; cb < 9; cb++) {
        var cxx = r() * W, cyy = r() * H, rr = 60 + r() * 90;
        wrapX(W, function (dx) {
          var g2 = x.createRadialGradient(cxx + dx, cyy, 0, cxx + dx, cyy, rr);
          g2.addColorStop(0, 'rgba(255,240,255,0.20)'); g2.addColorStop(1, 'rgba(255,240,255,0)');
          x.fillStyle = g2; x.beginPath(); x.arc(cxx + dx, cyy, rr, 0, SW.TAU); x.fill();
        });
      }
      for (var isl = 0; isl < 8; isl++) {
        var ix = 40 + r() * (W - 80), iy = 60 + r() * (H - 160), iw = 46 + r() * 70, ih = 22 + r() * 18, sp = 14 + r() * 16, spire = r() < 0.6;
        wrapX(W, function (dx) {
          var px = ix + dx;
          x.fillStyle = 'rgba(46,28,86,0.92)';
          x.beginPath(); x.moveTo(px - iw / 2, iy); x.lineTo(px + iw / 2, iy); x.lineTo(px + iw * 0.28, iy + ih); x.lineTo(px - iw * 0.24, iy + ih * 0.86); x.closePath(); x.fill();
          if (spire) { x.fillStyle = 'rgba(255,220,140,0.9)'; x.fillRect(px - 2, iy - sp, 4, sp + 2); }
          x.fillStyle = 'rgba(200,166,255,0.55)'; x.beginPath(); x.ellipse(px, iy - 6, iw * 0.42, 5, 0, 0, SW.TAU); x.fill();
        });
      }
      fadeEdges(x, W, H, 0.05, 0.93);
    } else { /* infinity */
      for (var nb = 0; nb < 12; nb++) {
        var nx2 = r() * W, ny2 = r() * H, nr = 50 + r() * 130, col = r() < 0.5 ? '150,80,255' : '255,180,70';
        wrapX(W, function (dx) {
          var g3 = x.createRadialGradient(nx2 + dx, ny2, 0, nx2 + dx, ny2, nr);
          g3.addColorStop(0, 'rgba(' + col + ',0.22)'); g3.addColorStop(1, 'rgba(' + col + ',0)');
          x.fillStyle = g3; x.beginPath(); x.arc(nx2 + dx, ny2, nr, 0, SW.TAU); x.fill();
        });
      }
      for (var sh = 0; sh < 10; sh++) {
        var sx2 = r() * W, sy2 = r() * H, sw = 30 + r() * 70;
        wrapX(W, function (dx) {
          var px = sx2 + dx;
          x.fillStyle = 'rgba(30,14,54,0.9)';
          x.beginPath(); x.moveTo(px, sy2); x.lineTo(px + sw, sy2 + sw * 0.16); x.lineTo(px + sw * 0.7, sy2 + sw * 0.26); x.lineTo(px + sw * 0.3, sy2 + sw * 0.2); x.closePath(); x.fill();
          x.fillStyle = 'rgba(255,210,90,0.85)'; x.fillRect(px + sw * 0.25, sy2 + sw * 0.1, 3, 3);
        });
      }
      for (var st = 0; st < 70; st++) { x.fillStyle = 'rgba(255,255,255,' + (0.25 + r() * 0.6).toFixed(2) + ')'; x.fillRect(r() * W, r() * H, 1.6, 1.6); }
      fadeEdges(x, W, H, 0.05, 0.94);
    }
    return c;
  }

  /* ---------- 근경 레이어 (512×512, 가로·세로 타일) ---------- */
  function drawNear(t) {
    var W = 512, H = 512, c = cnv(W, H), x = c.getContext('2d'), r = rng(2000 + t.key.length * 57);
    x.clearRect(0, 0, W, H);
    if (t.key === 'metro') {
      var baseY = H * 0.98;
      for (var bx = -40; bx < W + 40;) {
        var bw = 44 + r() * 70, bh = 110 + r() * 220, top = baseY - bh;
        var cols = [];
        for (var wv = top + 14; wv < baseY - 6; wv += 12) for (var wu = 5; wu < bw - 7; wu += 9) if (r() < 0.3) cols.push([wu, wv, 0.4 + r() * 0.5]);
        var ant = r() < 0.5 ? (26 + r() * 30) : 0;
        (function (bx0, bw0, top0, cols0, ant0) {
          wrapX(W, function (dx) {
            var px = bx0 + dx;
            x.fillStyle = 'rgba(7,14,32,0.97)'; x.fillRect(px, top0, bw0, H - top0);
            x.fillStyle = 'rgba(22,44,84,0.97)'; x.fillRect(px, top0, bw0, 5);
            if (ant0) {
              x.fillStyle = 'rgba(7,14,32,0.97)'; x.fillRect(px + bw0 * 0.44, top0 - ant0, 5, ant0 + 2);
              x.fillStyle = 'rgba(255,70,70,0.95)'; x.fillRect(px + bw0 * 0.44 - 1, top0 - ant0 - 2, 7, 4);
            }
            for (var k = 0; k < cols0.length; k++) { x.fillStyle = 'rgba(255,210,120,' + cols0[k][2].toFixed(2) + ')'; x.fillRect(px + cols0[k][0], cols0[k][1], 4, 5); }
          });
        })(bx, bw, top, cols, ant);
        bx += bw + 6 + r() * 22;
      }
      fadeEdges(x, W, H, 0.06, 0.84);
    } else if (t.key === 'valley') {
      for (var k = 0; k < 80; k++) {
        var cx = r() * W, cy = H * 0.80 + r() * H * 0.2, rad = 12 + r() * 26, hi = r() < 0.25;
        wrapX(W, function (dx) {
          x.fillStyle = 'rgba(6,30,22,0.95)'; x.beginPath(); x.arc(cx + dx, cy, rad, 0, SW.TAU); x.fill();
          if (hi) { x.fillStyle = 'rgba(143,209,106,0.5)'; x.beginPath(); x.arc(cx + dx - rad * 0.3, cy - rad * 0.35, rad * 0.4, 0, SW.TAU); x.fill(); }
        });
      }
      var rg = x.createLinearGradient(0, H * 0.82, 0, H);
      rg.addColorStop(0, 'rgba(120,255,200,0)'); rg.addColorStop(0.6, 'rgba(120,255,200,0.2)'); rg.addColorStop(1, 'rgba(20,60,44,0.6)');
      x.fillStyle = rg; x.fillRect(0, H * 0.82, W, H * 0.18);
      fadeEdges(x, W, H, 0.2, 0.88);
    } else if (t.key === 'orbital') {
      for (var s = 0; s < 5; s++) {
        var sx = 30 + r() * (W - 120), sy = 30 + r() * (H - 120), sw = 90 + r() * 150, sh = 14 + r() * 20;
        var lights = []; for (var l = 0; l < 6; l++) lights.push([8 + r() * (sw - 16), l % 2 ? 'rgba(127,216,255,0.95)' : 'rgba(255,120,140,0.9)']);
        wrapX(W, function (dx) {
          var px = sx + dx;
          x.fillStyle = 'rgba(16,30,58,0.96)'; x.fillRect(px, sy, sw, sh);
          x.fillStyle = 'rgba(44,70,120,0.95)'; x.fillRect(px + sw * 0.1, sy - 8, sw * 0.8, 8);
          x.strokeStyle = 'rgba(60,100,160,0.7)'; x.lineWidth = 2;
          x.beginPath(); x.moveTo(px, sy + sh); x.lineTo(px + sw * 0.35, sy + sh + 30); x.stroke();
          x.beginPath(); x.moveTo(px + sw, sy + sh); x.lineTo(px + sw * 0.68, sy + sh + 30); x.stroke();
          for (var q = 0; q < lights.length; q++) { x.fillStyle = lights[q][1]; x.fillRect(px + lights[q][0], sy + sh - 5, 4, 3); }
        });
      }
      fadeEdges(x, W, H, 0.08, 0.92);
    } else if (t.key === 'aether') {
      for (var p = 0; p < 6; p++) {
        var px0 = 20 + r() * (W - 60), pw = 16 + r() * 18, ph = 120 + r() * 200, py = H - ph + 20;
        var isle = r() < 0.6;
        wrapX(W, function (dx) {
          var px = px0 + dx;
          x.fillStyle = 'rgba(36,22,70,0.96)'; x.fillRect(px, py, pw, ph);
          x.fillStyle = 'rgba(255,214,130,0.9)'; x.fillRect(px - 6, py - 8, pw + 12, 9);
          x.fillStyle = 'rgba(200,166,255,0.6)'; x.fillRect(px + pw * 0.3, py + 24, pw * 0.4, 3); x.fillRect(px + pw * 0.3, py + 44, pw * 0.4, 3);
          if (isle) { x.strokeStyle = 'rgba(255,226,176,0.35)'; x.lineWidth = 3; x.beginPath(); x.ellipse(px + pw / 2, py - 26, 26, 7, 0, 0, SW.TAU); x.stroke(); }
        });
      }
      fadeEdges(x, W, H, 0.08, 0.9);
    } else {
      for (var a = 0; a < 22; a++) {
        var ax = r() * W, ay = r() * H, ar = 8 + r() * 24;
        var pts = []; for (var v = 0; v < 7; v++) { var an = v / 7 * SW.TAU, rd = ar * (0.65 + r() * 0.5); pts.push([Math.cos(an) * rd, Math.sin(an) * rd]); }
        wrapX(W, function (dx) {
          x.fillStyle = 'rgba(22,10,40,0.96)';
          x.beginPath();
          for (var q = 0; q < pts.length; q++) { if (q === 0) x.moveTo(ax + dx + pts[q][0], ay + pts[q][1]); else x.lineTo(ax + dx + pts[q][0], ay + pts[q][1]); }
          x.closePath(); x.fill();
          x.fillStyle = 'rgba(255,190,80,0.55)'; x.beginPath(); x.arc(ax + dx, ay, ar * 0.3, 0, SW.TAU); x.fill();
        });
      }
      fadeEdges(x, W, H, 0.08, 0.9);
    }
    return c;
  }

  /* ---------- 테마 아트 묶음 ---------- */
  Art.theme = function (i) {
    var key = 'theme:' + i;
    if (cache[key]) return cache[key];
    var t = SW.THEMES[i] || SW.THEMES[0];
    var o = { t: t, sky: drawSky(t), far: drawFar(t), near: drawNear(t), cloud: Art.cloud() };
    cache[key] = o;
    return o;
  };
})();
