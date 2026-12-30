/* ══════════════════════════════════════════════════════════════════════════
   JuGu Racing 3D — 오디오 (Web Audio 절차적 사운드, 외부 파일 0)
   ──────────────────────────────────────────────────────────────────────────
   · 엔진: 톱니/구형파 2발진기 + 로우패스 — RPM·스로틀 연동 (음높이·필터·게인)
   · 타이어 스키드: 화이트노이즈 루프 → 밴드패스, 슬립 강도 연동
   · 충돌: 노이즈 버스트 + 저역 쿵
   · 카운트다운 비프 / GO / UI 클릭
   · 최초 사용자 조작 시 unlock(resume), 음소거 토글
   ══════════════════════════════════════════════════════════════════════════ */
(function (root) {
  'use strict';
  function Sound() {
    this.ctx = null; this.ready = false; this.muted = false;
    this.master = null; this.engine = null; this.skid = null; this.noiseBuf = null;
    this.volume = 0.7;
  }
  Sound.prototype.init = function () {
    if (this.ready) { this.resume(); return; }
    try {
      var AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return;
      var ctx = new AC();
      this.ctx = ctx;
      this.master = ctx.createGain();
      this.master.gain.value = this.muted ? 0 : this.volume;
      this.master.connect(ctx.destination);

      /* 노이즈 버퍼(2초) */
      var len = Math.floor(ctx.sampleRate * 2);
      var buf = ctx.createBuffer(1, len, ctx.sampleRate);
      var d = buf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;

      /* 엔진: osc1(톱니) + osc2(구형, 1.5배) → lowpass → gain */
      var g = ctx.createGain(); g.gain.value = 0;
      var filt = ctx.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 600; filt.Q.value = 1.1;
      var o1 = ctx.createOscillator(); o1.type = 'sawtooth'; o1.frequency.value = 60;
      var o2 = ctx.createOscillator(); o2.type = 'square'; o2.frequency.value = 90;
      var g2 = ctx.createGain(); g2.gain.value = 0.45;
      o1.connect(filt); o2.connect(g2); g2.connect(filt); filt.connect(g); g.connect(this.master);
      o1.start(); o2.start();
      this.engine = { o1: o1, o2: o2, filt: filt, gain: g };

      /* 스키드: 노이즈 → bandpass → gain */
      var ns = ctx.createBufferSource(); ns.buffer = buf; ns.loop = true;
      var sf = ctx.createBiquadFilter(); sf.type = 'bandpass'; sf.frequency.value = 1700; sf.Q.value = 0.9;
      var sg = ctx.createGain(); sg.gain.value = 0;
      ns.connect(sf); sf.connect(sg); sg.connect(this.master); ns.start();
      this.skid = { gain: sg, filt: sf };
      this.ready = true;
    } catch (e) { this.ready = false; }
  };
  Sound.prototype.resume = function () {
    try { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); } catch (e) {}
  };
  Sound.prototype.setMuted = function (m) {
    this.muted = !!m;
    try { if (this.master) this.master.gain.value = this.muted ? 0 : this.volume; } catch (e) {}
  };
  Sound.prototype.setVolume = function (v) {
    this.volume = Math.max(0, Math.min(1, v));
    try { if (this.master && !this.muted) this.master.gain.value = this.volume; } catch (e) {}
  };
  /* 매 프레임: rpm(0..redline), throttle 0..1, speed, skid 0..1, offRoad */
  Sound.prototype.update = function (rpm, throttle, speed, skid, offRoad) {
    if (!this.ready || !this.ctx || this.ctx.state !== 'running') return;
    try {
      var t = this.ctx.currentTime;
      /* 엔진 음높이: 4기통 기준 rpm/60*2 → 2배음 가산 */
      var base = Math.max(28, Math.min(420, rpm / 60 * 1.9));
      var vib = 1 + Math.sin(t * 31) * 0.004;
      this.engine.o1.frequency.setTargetAtTime(base * vib, t, 0.03);
      this.engine.o2.frequency.setTargetAtTime(base * 1.5 * vib, t, 0.03);
      this.engine.filt.frequency.setTargetAtTime(320 + throttle * 1500 + rpm * 0.22, t, 0.05);
      var load = 0.10 + throttle * 0.24 + Math.min(0.12, speed / 400);
      this.engine.gain.gain.setTargetAtTime(load, t, 0.05);

      var sk = Math.max(0, Math.min(1, skid));
      this.skid.gain.gain.setTargetAtTime(sk * 0.22 * (offRoad ? 0.7 : 1), t, 0.04);
      this.skid.filt.frequency.setTargetAtTime(offRoad ? 700 : 1700, t, 0.1);
    } catch (e) {}
  };
  Sound.prototype.silenceEngine = function () {
    if (!this.ready) return;
    try {
      var t = this.ctx.currentTime;
      this.engine.gain.gain.setTargetAtTime(0.0001, t, 0.08);
      this.skid.gain.gain.setTargetAtTime(0.0001, t, 0.08);
    } catch (e) {}
  };
  Sound.prototype.crash = function (strength) {
    if (!this.ready || this.ctx.state !== 'running' || this.muted) return;
    try {
      var ctx = this.ctx, t = ctx.currentTime;
      var s = Math.max(0.15, Math.min(1, strength || 0.5));
      var src = ctx.createBufferSource(); src.buffer = this.noiseBuf;
      src.playbackRate.value = 0.7 + Math.random() * 0.4;
      var f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900 + s * 1800;
      var g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.5 * s, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28 + s * 0.2);
      src.connect(f); f.connect(g); g.connect(this.master);
      src.start(t); src.stop(t + 0.6);
      var osc = ctx.createOscillator(); osc.type = 'sine'; osc.frequency.setValueAtTime(110, t); osc.frequency.exponentialRampToValueAtTime(45, t + 0.2);
      var og = ctx.createGain(); og.gain.setValueAtTime(0.35 * s, t); og.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
      osc.connect(og); og.connect(this.master); osc.start(t); osc.stop(t + 0.3);
    } catch (e) {}
  };
  Sound.prototype.beep = function (freq, dur, vol) {
    if (!this.ready || this.ctx.state !== 'running' || this.muted) return;
    try {
      var ctx = this.ctx, t = ctx.currentTime;
      var o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = freq || 880;
      var g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol || 0.3, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + (dur || 0.14));
      o.connect(g); g.connect(this.master); o.start(t); o.stop(t + (dur || 0.14) + 0.03);
    } catch (e) {}
  };
  Sound.prototype.click = function () { this.beep(660, 0.05, 0.12); };

  root.JGRAudio = new Sound();
})(typeof window !== 'undefined' ? window : globalThis);
