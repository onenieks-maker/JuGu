/* =====================================================================
 * JU:GU FIGHT HEROES : 대격돌 — VISUAL FX
 *  - 타격 스파크(플래시 + 파티클 버스트), 충격파 링, 빔, 낙뢰, 궁극기 폭발
 *  - 모두 THREE 오브젝트 풀 없이 수명(life) 기반으로 갱신·제거
 * ===================================================================== */
(function (global) {
  'use strict';
  const FH = global.FH = global.FH || {};
  const T = global.THREE;

  function FX(scene) {
    this.scene = scene;
    this.items = [];
    this.camera = null;
  }

  FX.prototype._mat = function (color, opacity, additive) {
    return new T.MeshBasicMaterial({
      color: new T.Color(color), transparent: true, opacity: opacity === undefined ? 1 : opacity,
      blending: additive === false ? T.NormalBlending : T.AdditiveBlending, depthWrite: false, side: T.DoubleSide
    });
  };

  /* ---------------- 타격 스파크 ---------------- */
  FX.prototype.spark = function (pos, color, size) {
    color = color || 0xffffff; size = size || 1;
    const g = new T.Group();
    g.position.copy(pos);
    // 코어 플래시
    const core = new T.Mesh(new T.IcosahedronGeometry(0.28 * size, 1), this._mat(color, 0.95));
    g.add(core);
    // 링 (빌보드)
    const ring = new T.Mesh(new T.RingGeometry(0.45, 0.62, 28), this._mat(0xffffff, 0.8));
    g.add(ring);
    // 파티클 버스트
    const N = Math.round(16 + 12 * size);
    const posArr = new Float32Array(N * 3);
    const vel = [];
    for (let i = 0; i < N; i++) {
      const a = Math.random() * Math.PI * 2, b = (Math.random() - 0.5) * Math.PI;
      const sp = (3.5 + Math.random() * 5.5) * size;
      vel.push(new T.Vector3(Math.cos(a) * Math.cos(b) * sp, Math.sin(b) * sp + 1.5, Math.sin(a) * Math.cos(b) * sp));
    }
    const pg = new T.BufferGeometry();
    pg.setAttribute('position', new T.BufferAttribute(posArr, 3));
    const pm = new T.PointsMaterial({ color: new T.Color(color), size: 0.14 * size, transparent: true, opacity: 1, blending: T.AdditiveBlending, depthWrite: false, sizeAttenuation: true });
    const pts = new T.Points(pg, pm);
    g.add(pts);
    this.scene.add(g);
    this.items.push({ kind: 'spark', g: g, core: core, ring: ring, pts: pts, vel: vel, t: 0, life: 0.42, size: size });
  };

  /* ---------------- 지면 충격파 링 ---------------- */
  FX.prototype.groundRing = function (pos, color, radius, dur, delay) {
    color = color || 0xffffff; radius = radius || 3; dur = dur || 0.45;
    const m = new T.Mesh(new T.RingGeometry(0.55, 0.72, 44), this._mat(color, 0.9));
    m.rotation.x = -Math.PI / 2;
    m.position.set(pos.x, 0.06, pos.z);
    this.scene.add(m);
    const it = { kind: 'groundRing', g: m, t: 0, life: dur, radius: radius };
    if (delay) { it.delay = delay; m.visible = false; }
    this.items.push(it);
  };

  /* ---------------- Impact Engine 2.0 — 이중·지연 확산 충격파 링 ---------------- */
  FX.prototype.shockPair = function (pos, color, radius, dur) {
    color = color || 0xffffff; radius = radius || 3; dur = dur || 0.45;
    this.groundRing(pos, color, radius, dur, 0);
    this.groundRing(pos, 0xffffff, radius * 0.78, dur * 0.8, 0.05);
    this.groundRing(pos, color, radius * 1.4, dur * 1.15, 0.08);
  };

  /* ---------------- 빔 ---------------- */
  FX.prototype.beam = function (from, to, color, width, dur) {
    color = color || 0x66e6ff; width = width || 0.6; dur = dur || 0.35;
    const dir = new T.Vector3().subVectors(to, from);
    const len = dir.length();
    const g = new T.Group();
    const coreMat = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, blending: T.AdditiveBlending, depthWrite: false });
    const glowMat = this._mat(color, 0.75);
    const core = new T.Mesh(new T.CylinderGeometry(width * 0.28, width * 0.28, len, 10, 1, true), coreMat);
    const glow = new T.Mesh(new T.CylinderGeometry(width * 0.72, width * 0.72, len, 12, 1, true), glowMat);
    g.add(glow); g.add(core);
    g.position.copy(from).addScaledVector(dir, 0.5);
    g.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir.clone().normalize());
    this.scene.add(g);
    // 발사 지점 플래시
    const fl = new T.Mesh(new T.SphereGeometry(width * 0.9, 12, 10), this._mat(color, 0.8));
    fl.position.copy(from);
    this.scene.add(fl);
    this.items.push({ kind: 'beam', g: g, fl: fl, core: core, glow: glow, coreMat: coreMat, glowMat: glowMat, flMat: fl.material, t: 0, life: dur, width: width });
  };

  /* ---------------- 낙뢰 ---------------- */
  FX.prototype.lightning = function (pos, color, delay) {
    color = color || 0x9fe8ff;
    const g = new T.Group();
    const segs = 9;
    const pts = [];
    for (let i = 0; i <= segs; i++) {
      const k = i / segs;
      pts.push(new T.Vector3(pos.x + (i === 0 || i === segs ? 0 : (Math.random() - 0.5) * 1.3), 12 * (1 - k) + pos.y, pos.z + (i === 0 || i === segs ? 0 : (Math.random() - 0.5) * 1.3)));
    }
    const geo = new T.BufferGeometry().setFromPoints(pts);
    const line = new T.Line(geo, new T.LineBasicMaterial({ color: new T.Color(color), transparent: true, opacity: 1, blending: T.AdditiveBlending, depthWrite: false }));
    g.add(line);
    const fl = new T.Mesh(new T.SphereGeometry(0.55, 12, 10), this._mat(color, 0.85));
    fl.position.set(pos.x, 0.4, pos.z);
    g.add(fl);
    this.scene.add(g);
    this.items.push({ kind: 'lightning', g: g, line: line, fl: fl, t: 0, life: 0.32, delay: delay || 0 });
    if (delay) g.visible = false;
  };

  /* ---------------- 구체(투사체 트레일 등) ---------------- */
  FX.prototype.pulse = function (pos, color, radius, dur) {
    const m = new T.Mesh(new T.SphereGeometry(radius || 1, 16, 12), this._mat(color, 0.7));
    m.position.copy(pos);
    this.scene.add(m);
    this.items.push({ kind: 'pulse', g: m, t: 0, life: dur || 0.4, R: radius || 1 });
  };

  FX.prototype.afterimage = function (pos, color, dur) {
    // 잔상: 지면 링 2겹
    const m = new T.Mesh(new T.CircleGeometry(0.5, 20), this._mat(color || 0x66e6ff, 0.35));
    m.rotation.x = -Math.PI / 2; m.position.set(pos.x, 0.05, pos.z);
    this.scene.add(m);
    this.items.push({ kind: 'afterimage', g: m, t: 0, life: dur || 0.28, R: 1 });
  };

  FX.prototype.update = function (dt) {
    const items = this.items;
    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i];
      if (it.delay > 0) { it.delay -= dt; if (it.delay <= 0 && it.g) it.g.visible = true; continue; }
      it.t += dt;
      const k = Math.min(1, it.t / it.life);
      if (it.kind === 'spark') {
        const s = it.size;
        it.core.scale.setScalar((0.4 + k * 1.9) * s);
        it.core.material.opacity = (1 - k) * 0.95;
        it.ring.scale.setScalar((0.5 + k * 2.6) * s);
        it.ring.material.opacity = (1 - k) * 0.8;
        if (this.camera) { it.ring.quaternion.copy(this.camera.quaternion); it.ring.rotateZ(k * 1.5); }
        const arr = it.pts.geometry.attributes.position.array;
        for (let p = 0; p < it.vel.length; p++) {
          const v = it.vel[p];
          arr[p * 3] += v.x * dt; arr[p * 3 + 1] += v.y * dt; arr[p * 3 + 2] += v.z * dt;
          v.y -= 12 * dt; v.multiplyScalar(1 - 1.6 * dt);
        }
        it.pts.geometry.attributes.position.needsUpdate = true;
        it.pts.material.opacity = Math.max(0, 1 - k * 1.25);
        it.pts.material.size = 0.14 * s * (1 - k * 0.5);
      } else if (it.kind === 'groundRing') {
        const r = 0.5 + (it.radius) * k;
        it.g.scale.set(r, r, r);
        it.g.material.opacity = (1 - k) * 0.9;
      } else if (it.kind === 'beam') {
        const w = it.width * (k < 0.15 ? (0.4 + k / 0.15 * 0.9) : (1.25 - k * 0.5));
        it.core.scale.set(w / it.width, 1, w / it.width);
        it.glow.scale.set((w * 1.5) / it.width, 1, (w * 1.5) / it.width);
        it.coreMat.opacity = (1 - k) * 0.95;
        it.glowMat.opacity = (1 - k) * 0.7;
        it.flMat.opacity = (1 - k) * 0.8;
        it.fl.scale.setScalar(1 + k * 0.8);
      } else if (it.kind === 'lightning') {
        it.line.material.opacity = (1 - k) * (0.7 + 0.3 * Math.sin(it.t * 90));
        it.fl.material.opacity = (1 - k) * 0.85;
        it.fl.scale.setScalar(0.7 + k * 1.3);
      } else if (it.kind === 'pulse') {
        it.g.scale.setScalar(0.5 + k * (it.R * 2.2));
        it.g.material.opacity = (1 - k) * 0.7;
      } else if (it.kind === 'afterimage') {
        it.g.scale.setScalar(1 + k * 1.6);
        it.g.material.opacity = (1 - k) * 0.35;
      }
      if (k >= 1) {
        /* [v2.2] 빔·낙뢰 등 Group형 이펙트의 자식 지오메트리(glow 실린더·낙뢰 라인)와
         *  scene에 직접 붙는 발사 플래시(it.fl)까지 전부 반납 — 경기 중 누적 누수 수정 */
        const roots = [it.g, it.fl];
        for (let ri = 0; ri < roots.length; ri++) {
          const root = roots[ri]; if (!root) continue;
          try { if (root.parent) root.parent.remove(root); } catch (e) {}
          try {
            root.traverse(function (o) {
              if (o.geometry) { try { o.geometry.dispose(); } catch (e) {} }
              const ms = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []);
              ms.forEach(function (m) { try { m.dispose(); } catch (e) {} });
            });
          } catch (e) {}
        }
        items.splice(i, 1);
      }
    }
  };

  FX.prototype.clear = function () {
    /* [v2.1] 반납 누락 수정 — 진행 중이던 이펙트의 지오메트리·재질도 dispose (장면 전환 시 GPU 누수 방지) */
    this.items.forEach(function (it) {
      try {
        /* [v2.2] it.fl(빔 발사 플래시)은 Group 밖(scene 직속)이라 따로 반납 */
        const roots = [it.g || it.m, it.fl];
        roots.forEach(function (root) {
          if (!root) return;
          if (root.parent) root.parent.remove(root);
          if (!root.traverse) return;
          root.traverse(function (o) {
            if (o.geometry) { try { o.geometry.dispose(); } catch (e) {} }
            const ms = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []);
            ms.forEach(function (m) { try { m.dispose(); } catch (e) {} });
          });
        });
      } catch (e) {}
    });
    this.items.length = 0;
  };

  FH.FX = FX;
})(window);
