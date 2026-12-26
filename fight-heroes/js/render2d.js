/* =====================================================================
 * JU:GU FIGHT HEROES : 대격돌 — 2.5D CANVAS FALLBACK RENDERER (v2.1)
 *  - WebGL을 사용할 수 없는 기기(WebView·구형 GPU·소프트웨어 차단)에서도
 *    전투 로직·카메라·UI·오디오는 그대로 두고, 그리기만 Canvas 2D 로 대체한다.
 *  - THREE.WebGLRenderer 와 같은 최소 인터페이스(setSize/setPixelRatio/render/dispose,
 *    shadowMap·toneMapping·outputColorSpace)를 제공해 game.js 수정을 최소화한다.
 *  - 실제 THREE.PerspectiveCamera 로 월드 좌표를 투영해 "2.5D 원근" 을 재현:
 *    바닥 그리드 · 영웅 실루엣(상태별 자세) · 투사체 · 지면 장판 · 타격 FX.
 * ===================================================================== */
(function (global) {
  'use strict';
  const FH = global.FH = global.FH || {};
  const T = global.THREE;

  function hex(c) { return '#' + ('000000' + ((c >>> 0) & 0xffffff).toString(16)).slice(-6); }
  function parseHex(s) {
    if (typeof s === 'number') return s >>> 0;
    if (typeof s !== 'string') return 0x888888;
    const m = /^#?([0-9a-f]{6})$/i.exec(s.trim());
    return m ? parseInt(m[1], 16) : 0x888888;
  }
  function rgba(c, a) {
    const n = typeof c === 'number' ? c : parseHex(c);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  }
  function shade(c, f) {
    const n = typeof c === 'number' ? c : parseHex(c);
    let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    if (f >= 0) { r += (255 - r) * f; g += (255 - g) * f; b += (255 - b) * f; }
    else { r *= 1 + f; g *= 1 + f; b *= 1 + f; }
    return 'rgb(' + Math.round(r) + ',' + Math.round(g) + ',' + Math.round(b) + ')';
  }

  function Render2D(opts) {
    opts = opts || {};
    this.canvas = opts.canvas;
    this.domElement = this.canvas;
    this.ctx = this.canvas && this.canvas.getContext ? this.canvas.getContext('2d') : null;
    this.pr = 1; this.W = 1; this.H = 1;
    this.shadowMap = { enabled: true, type: 0 };
    this.outputColorSpace = null;
    this.toneMapping = 0; this.toneMappingExposure = 1;
    this.info = { render: { calls: 0 }, memory: { geometries: 0, textures: 0 } };
    this.game = null;
    this.mode = '2.5d';
    this.frames = 0;
    this._t = 0;
    this._v = T ? new T.Vector3() : null;
    this._v2 = T ? new T.Vector3() : null;
    this._v3 = T ? new T.Vector3() : null;
    this._s = { x: 0, y: 0, front: false, z: 0 };
  }

  Render2D.prototype.setPixelRatio = function (pr) {
    this.pr = Math.max(1, Math.min(Number(pr) || 1, 2));
    this._applySize();
  };
  Render2D.prototype.setSize = function (w, h) {
    this.W = Math.max(1, Math.round(w)); this.H = Math.max(1, Math.round(h));
    this._applySize();
  };
  Render2D.prototype._applySize = function () {
    if (!this.canvas) return;
    const w = Math.max(1, Math.round(this.W * this.pr)), h = Math.max(1, Math.round(this.H * this.pr));
    if (this.canvas.width !== w) this.canvas.width = w;
    if (this.canvas.height !== h) this.canvas.height = h;
  };
  Render2D.prototype.dispose = function () {
    this.game = null; this.ctx = null;
    if (this.canvas) {
      try { const c = this.canvas.getContext('2d'); if (c) c.clearRect(0, 0, this.canvas.width, this.canvas.height); } catch (e) {}
    }
  };

  /* ---------------- projection ---------------- */
  Render2D.prototype._proj = function (v, cam, out) {
    out = out || this._s;
    const p = this._v.copy(v).project(cam);
    out.x = (p.x * 0.5 + 0.5) * this.W;
    out.y = (-p.y * 0.5 + 0.5) * this.H;
    // view-space z < 0 → 카메라 앞
    const view = this._v2.copy(v).applyMatrix4(cam.matrixWorldInverse);
    out.front = view.z < -0.05;
    out.z = p.z;
    return out;
  };
  Render2D.prototype._projXYZ = function (x, y, z, cam, out) {
    return this._proj(this._v3.set(x, y, z), cam, out || this._s);
  };

  /* ---------------- background ---------------- */
  Render2D.prototype._backdrop = function (x, W, H, sky, fog, accent) {
    const g = x.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, hex(sky));
    g.addColorStop(0.5, hex(fog));
    g.addColorStop(0.56, shade(fog, 0.06));
    g.addColorStop(1, shade(fog, -0.35));
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    const cy = H * 0.5;
    const rg = x.createRadialGradient(W * 0.5, cy, 0, W * 0.5, cy, Math.max(W, H) * 0.62);
    rg.addColorStop(0, rgba(accent, 0.26));
    rg.addColorStop(0.35, rgba(accent, 0.08));
    rg.addColorStop(1, rgba(accent, 0));
    x.fillStyle = rg; x.fillRect(0, 0, W, H);
  };

  /* ---------------- floor (perspective rings + spokes) ---------------- */
  Render2D.prototype._floor = function (x, cam, def, W, H, opts) {
    opts = opts || {};
    const R = def.radius || 9.5;
    const accent = def.accent || '#3df2ff';
    const floorCol = def.floor || 0x101828;
    const s0 = { x: 0, y: 0, front: false, z: 0 }, s1 = { x: 0, y: 0, front: false, z: 0 };
    // 바닥 디스크
    x.beginPath();
    let started = false;
    for (let i = 0; i <= 56; i++) {
      const a = i / 56 * Math.PI * 2;
      this._projXYZ(Math.cos(a) * R, 0.01, Math.sin(a) * R, cam, s0);
      if (!s0.front) { started = false; continue; }
      if (!started) { x.moveTo(s0.x, s0.y); started = true; } else x.lineTo(s0.x, s0.y);
    }
    x.closePath();
    x.fillStyle = rgba(floorCol, 0.55); x.fill();
    x.lineWidth = 1.5; x.strokeStyle = rgba(accent, 0.5); x.stroke();
    // 동심원
    for (let ri = 1; ri <= 3; ri++) {
      const rr = R * ri / 4;
      x.beginPath(); started = false;
      for (let i = 0; i <= 56; i++) {
        const a = i / 56 * Math.PI * 2;
        this._projXYZ(Math.cos(a) * rr, 0.02, Math.sin(a) * rr, cam, s0);
        if (!s0.front) { started = false; continue; }
        if (!started) { x.moveTo(s0.x, s0.y); started = true; } else x.lineTo(s0.x, s0.y);
      }
      x.strokeStyle = rgba(accent, 0.16); x.lineWidth = 1; x.stroke();
    }
    // 방사선
    x.strokeStyle = rgba(accent, 0.13); x.lineWidth = 1;
    for (let k = 0; k < 12; k++) {
      const a = k / 12 * Math.PI * 2;
      this._projXYZ(0, 0.02, 0, cam, s0);
      this._projXYZ(Math.cos(a) * R, 0.02, Math.sin(a) * R, cam, s1);
      if (s0.front && s1.front) { x.beginPath(); x.moveTo(s0.x, s0.y); x.lineTo(s1.x, s1.y); x.stroke(); }
    }
    if (opts.cardinals) {
      // 타이틀/프리뷰용 중앙 링 강조
      x.strokeStyle = rgba(accent, 0.5); x.lineWidth = 2;
      x.beginPath(); started = false;
      for (let i = 0; i <= 48; i++) {
        const a = i / 48 * Math.PI * 2;
        this._projXYZ(Math.cos(a) * 2.2, 0.03, Math.sin(a) * 2.2, cam, s0);
        if (!s0.front) { started = false; continue; }
        if (!started) { x.moveTo(s0.x, s0.y); started = true; } else x.lineTo(s0.x, s0.y);
      }
      x.stroke();
    }
  };

  /* ---------------- hero silhouette ---------------- */
  Render2D.prototype._hero = function (x, cx, feetY, ph, hero, dir, opt) {
    opt = opt || {};
    const col = (hero && hero.colors) || { main: '#4aa8ff', accent: '#ffd166', glow: '#9fd0ff' };
    const main = col.main || '#4aa8ff', accent = col.accent || '#ffd166', glow = col.glow || '#9fd0ff';
    const st = opt.state || 'idle';
    const t = this._t;
    const w = ph * 0.46;
    const lean = (st === 'hit' ? -0.08 : st === 'block' ? 0.02 : st === 'dodge' ? -0.12 : 0);
    const bob = (st === 'idle' ? Math.sin(t * 2.3 + (opt.seed || 0)) * 0.006 : 0) * ph;
    const hipY = feetY - ph * 0.46 + bob;
    const shoulderY = feetY - ph * 0.79 + bob + lean * ph;
    const headY = feetY - ph * 0.90 + bob + lean * ph;
    const legSwing = (st === 'walk' ? Math.sin(t * 9) * 0.06 : st === 'run' ? Math.sin(t * 14) * 0.11 : 0) * ph;
    const atk = (st === 'light' || st === 'heavy' || st === 'special' || st === 'ultimate');
    const armExt = atk ? ph * (st === 'ultimate' ? 0.44 : st === 'heavy' ? 0.36 : st === 'special' ? 0.34 : 0.28) : 0;
    const crouch = (st === 'block' ? 0.05 : st === 'getup' || st === 'knockdown' ? 0.30 : 0) * ph;

    // 그림자 + 팀 링
    x.save();
    x.beginPath(); x.ellipse(cx, feetY + ph * 0.015, ph * 0.27, ph * 0.075, 0, 0, Math.PI * 2);
    x.fillStyle = 'rgba(0,0,0,0.42)'; x.fill();
    x.lineWidth = Math.max(1.5, ph * 0.012);
    x.strokeStyle = rgba(opt.teamColor || glow, 0.85);
    x.beginPath(); x.ellipse(cx, feetY + ph * 0.015, ph * 0.30, ph * 0.085, 0, 0, Math.PI * 2); x.stroke();
    x.restore();

    x.save();
    // 기울기
    if (st === 'knockdown' || st === 'ko') { x.translate(cx, feetY); x.rotate(dir * 0.9); x.translate(-cx, -feetY); }

    // 다리
    const legW = Math.max(2.2, ph * 0.070);
    x.lineCap = 'round'; x.lineWidth = legW; x.strokeStyle = shade(main, -0.45);
    x.beginPath(); x.moveTo(cx - w * 0.16, hipY - crouch); x.lineTo(cx - w * 0.20 + legSwing, feetY); x.stroke();
    x.beginPath(); x.moveTo(cx + w * 0.16, hipY - crouch); x.lineTo(cx + w * 0.20 - legSwing, feetY); x.stroke();
    // 발
    x.lineWidth = legW * 0.9; x.strokeStyle = shade(accent, -0.3);
    x.beginPath(); x.moveTo(cx - w * 0.20 + legSwing, feetY); x.lineTo(cx - w * 0.20 + legSwing + dir * ph * 0.075, feetY); x.stroke();
    x.beginPath(); x.moveTo(cx + w * 0.20 - legSwing, feetY); x.lineTo(cx + w * 0.20 - legSwing + dir * ph * 0.075, feetY); x.stroke();

    // 몸통
    const torso = x.createLinearGradient(cx - w * 0.5, shoulderY, cx + w * 0.5, hipY);
    torso.addColorStop(0, shade(main, 0.18)); torso.addColorStop(0.55, main); torso.addColorStop(1, shade(main, -0.35));
    x.fillStyle = torso;
    x.beginPath();
    x.moveTo(cx - w * 0.42, shoulderY - crouch);
    x.quadraticCurveTo(cx, shoulderY - ph * 0.055 - crouch, cx + w * 0.42, shoulderY - crouch);
    x.lineTo(cx + w * 0.30, hipY - crouch);
    x.lineTo(cx - w * 0.30, hipY - crouch);
    x.closePath(); x.fill();
    // 흉갑 포인트
    x.fillStyle = rgba(accent, 0.92);
    x.beginPath();
    x.moveTo(cx - w * 0.20, shoulderY - ph * 0.01 - crouch);
    x.lineTo(cx + w * 0.20, shoulderY - ph * 0.01 - crouch);
    x.lineTo(cx + w * 0.12, shoulderY + ph * 0.085 - crouch);
    x.lineTo(cx - w * 0.12, shoulderY + ph * 0.085 - crouch);
    x.closePath(); x.fill();

    // 팔 (뒤쪽 → 앞쪽)
    const shY = shoulderY + ph * 0.03 - crouch;
    const armW = Math.max(2.0, ph * 0.062);
    x.lineWidth = armW; x.strokeStyle = shade(main, -0.2);
    // 뒤팔
    x.beginPath(); x.moveTo(cx - dir * w * 0.36, shY); x.lineTo(cx - dir * w * 0.52, hipY + ph * 0.02 - crouch); x.stroke();
    // 앞팔
    const fhX = cx + dir * (w * 0.36 + armExt);
    const fhY = st === 'block' ? shY + ph * 0.02 : atk ? shY - ph * 0.02 : hipY - ph * 0.02 - crouch;
    x.beginPath(); x.moveTo(cx + dir * w * 0.36, shY); x.lineTo(fhX, fhY); x.stroke();
    // 장갑/발사광
    x.fillStyle = shade(glow, 0.15);
    x.beginPath(); x.arc(fhX, fhY, Math.max(2.2, ph * 0.055), 0, Math.PI * 2); x.fill();
    if (atk) {
      const sl = x.createRadialGradient(fhX, fhY, 0, fhX, fhY, ph * 0.30);
      sl.addColorStop(0, rgba(glow, 0.85)); sl.addColorStop(0.35, rgba(glow, 0.35)); sl.addColorStop(1, rgba(glow, 0));
      x.fillStyle = sl; x.beginPath(); x.arc(fhX, fhY, ph * 0.30, 0, Math.PI * 2); x.fill();
      // 타격 궤적 호
      x.lineWidth = Math.max(2, ph * 0.045); x.strokeStyle = rgba(glow, 0.75);
      x.beginPath(); x.arc(cx, shY + ph * 0.02, ph * (st === 'ultimate' ? 0.42 : 0.30), dir > 0 ? -0.9 : Math.PI - 0.9, dir > 0 ? 0.5 : Math.PI + 0.5); x.stroke();
    }
    if (st === 'block') {
      x.lineWidth = Math.max(2, ph * 0.035); x.strokeStyle = rgba(accent, 0.8);
      x.beginPath(); x.arc(cx, shY + ph * 0.04, ph * 0.24, dir > 0 ? -0.9 : Math.PI - 0.9, dir > 0 ? 0.9 : Math.PI + 0.9); x.stroke();
    }

    // 머리
    x.fillStyle = shade(main, 0.08);
    x.beginPath(); x.arc(cx, headY, ph * 0.085, 0, Math.PI * 2); x.fill();
    x.fillStyle = accent;
    x.beginPath(); x.arc(cx, headY - ph * 0.02, ph * 0.075, Math.PI * 1.03, Math.PI * 1.97); x.fill();
    // 눈(마스크 슬릿)
    x.strokeStyle = rgba(glow, 0.95); x.lineWidth = Math.max(1.4, ph * 0.022);
    x.beginPath(); x.moveTo(cx + dir * ph * 0.01, headY); x.lineTo(cx + dir * ph * 0.07, headY - ph * 0.005); x.stroke();

    // 피격 플래시
    if (opt.flash > 0) {
      x.globalCompositeOperation = 'lighter';
      x.fillStyle = 'rgba(255,255,255,' + Math.min(0.5, opt.flash * 0.6).toFixed(2) + ')';
      x.beginPath(); x.ellipse(cx, feetY - ph * 0.52, ph * 0.24, ph * 0.44, 0, 0, Math.PI * 2); x.fill();
      x.globalCompositeOperation = 'source-over';
    }
    x.restore();
  };

  /* ---------------- FX items (spark / ring / beam …) ---------------- */
  Render2D.prototype._fx = function (x, cam, fx, W, H) {
    if (!fx || !fx.items || !fx.items.length) return;
    const s = { x: 0, y: 0, front: false, z: 0 };
    for (let i = 0; i < fx.items.length; i++) {
      const it = fx.items[i];
      if (!it) continue;
      const obj = it.g || it.m || it.mesh; if (!obj || obj.visible === false) continue;
      const life = it.life || 0.4;
      const k = Math.max(0, Math.min(1, 1 - (it.t || 0) / life));
      if (k <= 0) continue;
      this._proj(obj.position, cam, s);
      if (!s.front) continue;
      const kind = it.kind || 'spark';
      const base = Math.max(W, H) / 900;
      if (kind === 'groundRing' || kind === 'pulse' || kind === 'afterimage') {
        const rr = Math.max(6, (it.radius || it.R || 1) * 60 * base);
        x.lineWidth = Math.max(1.5, 5 * base);
        x.strokeStyle = rgba(kind === 'groundRing' ? 0xffd9a0 : 0x9fe8ff, 0.55 * k);
        x.beginPath(); x.ellipse(s.x, s.y, rr * (1.2 - k * 0.4), rr * 0.34 * (1.2 - k * 0.4), 0, 0, Math.PI * 2); x.stroke();
      } else if (kind === 'beam') {
        const rr = Math.max(8, (it.width || 0.5) * 90 * base);
        const gr = x.createRadialGradient(s.x, s.y, 0, s.x, s.y, rr);
        gr.addColorStop(0, rgba(0xbfeaff, 0.8 * k)); gr.addColorStop(0.5, rgba(0x5fd6ff, 0.35 * k)); gr.addColorStop(1, rgba(0x5fd6ff, 0));
        x.fillStyle = gr; x.beginPath(); x.arc(s.x, s.y, rr, 0, Math.PI * 2); x.fill();
      } else {
        const rr = Math.max(5, (it.size || 1) * 26 * base) * (0.5 + k * 0.8);
        const gr = x.createRadialGradient(s.x, s.y, 0, s.x, s.y, rr);
        gr.addColorStop(0, 'rgba(255,255,255,' + (0.85 * k).toFixed(2) + ')');
        gr.addColorStop(0.4, 'rgba(255,220,160,' + (0.45 * k).toFixed(2) + ')');
        gr.addColorStop(1, 'rgba(255,180,90,0)');
        x.fillStyle = gr; x.beginPath(); x.arc(s.x, s.y, rr, 0, Math.PI * 2); x.fill();
      }
    }
  };

  /* ---------------- battle scene ---------------- */
  Render2D.prototype._drawBattle = function (x, b, cam, W, H) {
    const def = (b.arena && b.arena.def) || FH.DATA.ARENA_MAP[b.arenaId] || FH.DATA.ARENAS[0];
    this._backdrop(x, W, H, def.sky, def.fog, def.accent);
    this._floor(x, cam, def, W, H, {});
    const s = { x: 0, y: 0, front: false, z: 0 };
    const sH = { x: 0, y: 0, front: false, z: 0 };
    const sF = { x: 0, y: 0, front: false, z: 0 };

    // 지면 장판
    if (b.fields && b.fields.length) {
      for (let i = 0; i < b.fields.length; i++) {
        const f = b.fields[i]; if (!f) continue;
        this._projXYZ(f.x, 0.03, f.z, cam, s);
        if (!s.front) continue;
        const rr = Math.max(10, f.radius * 62 * (Math.max(W, H) / 900));
        x.strokeStyle = f.side === 'player' ? 'rgba(110,200,255,0.45)' : 'rgba(255,110,110,0.45)';
        x.lineWidth = 2; x.beginPath(); x.ellipse(s.x, s.y, rr * 1.25, rr * 0.4, 0, 0, Math.PI * 2); x.stroke();
      }
    }

    // 파이터 — 원경(cpu) → 근경(player) 순
    const order = ['cpu', 'player'];
    for (let oi = 0; oi < order.length; oi++) {
      const team = b.teams[order[oi]]; if (!team) continue;
      for (let i = 0; i < team.members.length; i++) {
        const m = team.members[i];
        if (!m || !m.alive) continue;
        if (m.rig && m.rig.group && m.rig.group.visible === false) continue;
        this._projXYZ(m.pos.x, m.y || 0, m.pos.z, cam, s);
        if (!s.front) continue;
        this._projXYZ(m.pos.x, (m.y || 0) + 1.9, m.pos.z, cam, sH);
        const ph = Math.max(14, s.y - sH.y);
        this._projXYZ(m.pos.x + Math.sin(m.facing) * 0.8, (m.y || 0) + 0.9, m.pos.z + Math.cos(m.facing) * 0.8, cam, sF);
        const dir = sF.x >= s.x ? 1 : -1;
        const st = (m.rig && m.rig.state) || 'idle';
        const inv = (m.invuln > 0 && st === 'dodge');
        let flash = m.hitstunF > 0 ? 0.55 : (m.blockstun > 0 ? 0.3 : 0);
        x.save();
        if (inv) x.globalAlpha = 0.55;
        this._hero(x, s.x, s.y, ph, m.hero, dir, {
          state: st,
          teamColor: order[oi] === 'player' ? '#5fb8ff' : '#ff6b6b',
          flash: flash,
          seed: i * 1.7 + (order[oi] === 'player' ? 0 : 2.1)
        });
        x.restore();
      }
    }

    // 투사체
    if (b.projectiles && b.projectiles.length) {
      for (let i = 0; i < b.projectiles.length; i++) {
        const p = b.projectiles[i]; if (!p) continue;
        this._proj(p.pos, cam, s);
        if (!s.front) continue;
        this._proj(p.pos.clone().add(new T.Vector3(0, 0.4, 0)), cam, sH);
        const r = Math.max(5, Math.abs(s.y - sH.y) * 1.1);
        const col = (p.owner && p.owner.hero && p.owner.hero.colors && p.owner.hero.colors.glow) || '#9fd0ff';
        const gr = x.createRadialGradient(s.x, s.y, 0, s.x, s.y, r * 1.8);
        gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.35, rgba(col, 0.9)); gr.addColorStop(1, rgba(col, 0));
        x.fillStyle = gr; x.beginPath(); x.arc(s.x, s.y, r * 1.8, 0, Math.PI * 2); x.fill();
      }
    }

    // FX (spark·groundRing·beam)
    this._fx(x, cam, b.fx, W, H);

    // KO/결과 무대 어둡게
    if (b.state === 'matchEnd' || b.state === 'ko') {
      const vg = x.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.30, W / 2, H / 2, Math.max(W, H) * 0.72);
      vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.55)');
      x.fillStyle = vg; x.fillRect(0, 0, W, H);
    }
  };

  /* ---------------- title / preview / arena select ---------------- */
  Render2D.prototype._drawStage = function (x, scene, cam, W, H, rigs, def, opts) {
    opts = opts || {};
    this._backdrop(x, W, H, def ? def.sky : 0x050810, def ? def.fog : 0x070c1c, def ? def.accent : '#3df2ff');
    if (def) this._floor(x, cam, def, W, H, { cardinals: !opts.noCardinals });
    const s = { x: 0, y: 0, front: false, z: 0 }, sH = { x: 0, y: 0, front: false, z: 0 };
    for (let i = 0; i < rigs.length; i++) {
      const rig = rigs[i]; if (!rig || !rig.group) continue;
      if (rig.group.visible === false) continue;
      const wx = rig.group.position.x, wz = rig.group.position.z;
      this._projXYZ(wx, 0, wz, cam, s); if (!s.front) continue;
      this._projXYZ(wx, 1.9, wz, cam, sH);
      const ph = Math.max(14, s.y - sH.y);
      const hero = rig.hero || rig.def || (rig.group && rig.group.userData && rig.group.userData.hero) || null;
      this._hero(x, s.x, s.y, ph, hero || { colors: { main: '#3b82f6', accent: '#fbbf24', glow: '#93c5fd' } }, opts.dirByRig ? (rig.group.position.x > 0 ? 1 : -1) : 1, { state: rig.state || 'idle', seed: i, teamColor: opts.teamColor });
    }
    this._fx(x, cam, opts.fx, W, H);
  };

  /* ---------------- main render ---------------- */
  Render2D.prototype.render = function (scene, camera) {
    const x = this.ctx;
    if (!x || !camera || !this.W) return;
    this.frames++;
    this._t = (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000;
    const W = this.W, H = this.H;
    x.setTransform(this.pr, 0, 0, this.pr, 0, 0);
    x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
    const g = this.game || FH._gameRef || null;
    // 카메라 행렬 최신화 (three renderer 가 해 주던 일)
    try { camera.updateMatrixWorld(); camera.matrixWorldInverse.copy(camera.matrixWorld).invert(); } catch (e) {}
    x.clearRect(0, 0, W, H);
    try {
      if (g && g.battle && scene === g.battle.scene) {
        this._drawBattle(x, g.battle, camera, W, H);
      } else if (g && g.title && scene === g.title.scene) {
        const def = FH.DATA.ARENA_MAP.neo;
        const rigs = g.title.rig ? [g.title.rig] : [];
        this._drawStage(x, scene, camera, W, H, rigs, def, { dirByRig: false, teamColor: '#5fb8ff' });
      } else if (g && g.preview && scene === g.preview.scene) {
        const rigs = g.preview.rig ? [g.preview.rig] : [];
        this._drawStage(x, scene, camera, W, H, rigs, null, { dirByRig: false, fx: g.previewFX, teamColor: '#5fb8ff' });
      } else if (g && g.arenaView && scene === g.arenaView.scene) {
        const def = FH.DATA.ARENA_MAP[g.arenaView.arenaId] || FH.DATA.ARENAS[0];
        this._drawStage(x, scene, camera, W, H, g.arenaView.rigs || [], def, { dirByRig: true, teamColor: '#5fb8ff' });
      } else {
        // settings 등 — 배경 씬 재사용
        const def = FH.DATA.ARENA_MAP.neo;
        this._drawStage(x, scene, camera, W, H, g && g.title && g.title.rig ? [g.title.rig] : [], def, { noCardinals: true });
      }
    } catch (e) {
      // 2D 렌더 예외가 게임 루프를 멈추지 않게 (첫 1회만 기록)
      if (!this._errShown && global.console && console.warn) { this._errShown = true; console.warn('Render2D draw error', e && e.message); }
    }
    // 비네팅
    this.info.render.calls = 1;
  };

  FH.Render2D = Render2D;

  /* WebGL 사용 가능 여부 — 실제 컨텍스트를 만들지 않고 1회 프로브 후 즉시 해제 */
  FH.probeWebGL = function () {
    try {
      const c = document.createElement('canvas');
      const gl = c.getContext('webgl2') || c.getContext('webgl') || c.getContext('experimental-webgl');
      if (!gl) return false;
      try { const ext = gl.getExtension('WEBGL_lose_context'); if (ext) ext.loseContext(); } catch (e) {}
      return true;
    } catch (e) { return false; }
  };
})(window);
