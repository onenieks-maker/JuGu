/* =====================================================================
 * JU:GU FIGHT HEROES : 대격돌 — AUDIO
 *  - BGM / 아나운서 / 히어로 보이스: mp3 파일 (assets/audio) — HTMLAudio
 *      · Suno 신규 생성 3곡 (menu/fight/tag)
 *      · HEROES 기존 BGM (battle·boss·select·ultimate·victory) / 보이스 16종 재활용
 *      · R2D 앨범 수록곡 'CHAOS'(t1_14_chaos) 재활용
 *      · speech 아나운서 클립 (Ready / Round / Fight / K.O. / Perfect / Win / Lose / Tag / Finish)
 *  - 타격·가드·회피·궁극기 등 효과음: Web Audio 실시간 합성
 * ===================================================================== */
(function (global) {
  'use strict';
  const FH = global.FH = global.FH || {};
  const BASE = 'assets/audio/';

  const S = {
    ctx: null, master: null, comp: null, unlocked: false,
    bgmVol: 0.55, sfxVol: 0.8, annOn: true, muted: false,
    bgmEl: null, bgmName: null, pendingBgm: null, fadeTimer: null,
    pools: {}, noiseBuf: null
  };

  function AC() {
    if (S.ctx) return S.ctx;
    if (!global.AudioContext && !global.webkitAudioContext) return null;
    try {
      S.ctx = new (global.AudioContext || global.webkitAudioContext)();
      S.comp = S.ctx.createDynamicsCompressor();
      S.comp.threshold.value = -14; S.comp.knee.value = 22; S.comp.ratio.value = 8;
      S.master = S.ctx.createGain(); S.master.gain.value = 1;
      S.master.connect(S.comp); S.comp.connect(S.ctx.destination);
    } catch (e) { S.ctx = null; }
    return S.ctx;
  }

  function unlock() {
    if (S.unlocked) return;
    S.unlocked = true;
    const c = AC();
    if (c && c.state === 'suspended') { try { c.resume(); } catch (e) {} }
    if (S.pendingBgm) { const n = S.pendingBgm; S.pendingBgm = null; playBgm(n, true); }
  }

  /* ---------------- 합성 헬퍼 ---------------- */
  function env(g, t, a, d, peak, sustain) {
    g.gain.cancelScheduledValues(t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d + (sustain || 0));
  }
  function tone(o) {
    const c = AC(); if (!c) return;
    const t = c.currentTime + (o.delay || 0);
    const osc = c.createOscillator(); const g = c.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(Math.max(20, o.freq), t);
    if (o.freqEnd) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.freqEnd), t + (o.dur || 0.15));
    env(g, t, o.attack || 0.004, (o.dur || 0.15), (o.vol || 0.3) * S.sfxVol * (S.muted ? 0 : 1), 0);
    if (o.filter) {
      const f = c.createBiquadFilter(); f.type = o.filter; f.frequency.value = o.filterFreq || 800; f.Q.value = o.q || 1;
      osc.connect(f); f.connect(g);
    } else osc.connect(g);
    g.connect(S.master || c.destination);
    osc.start(t); osc.stop(t + (o.dur || 0.15) + 0.08);
  }
  function noise(o) {
    const c = AC(); if (!c) return;
    if (!S.noiseBuf) {
      const len = Math.floor(c.sampleRate * 1.2);
      S.noiseBuf = c.createBuffer(1, len, c.sampleRate);
      const d = S.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    const t = c.currentTime + (o.delay || 0);
    const src = c.createBufferSource(); src.buffer = S.noiseBuf; src.loop = true;
    const f = c.createBiquadFilter(); f.type = o.filter || 'bandpass';
    f.frequency.setValueAtTime(o.freq || 1200, t);
    if (o.freqEnd) f.frequency.exponentialRampToValueAtTime(Math.max(30, o.freqEnd), t + (o.dur || 0.1));
    f.Q.value = o.q || 0.8;
    const g = c.createGain();
    env(g, t, o.attack || 0.003, (o.dur || 0.1), (o.vol || 0.3) * S.sfxVol * (S.muted ? 0 : 1), 0);
    src.connect(f); f.connect(g); g.connect(S.master || c.destination);
    src.start(t); src.stop(t + (o.dur || 0.1) + 0.1);
  }

  /* ---------------- 효과음 ---------------- */
  const SFX = {
    ui: function () { tone({ freq: 880, freqEnd: 1320, type: 'sine', dur: 0.07, vol: 0.18 }); },
    hover: function () { tone({ freq: 660, type: 'triangle', dur: 0.04, vol: 0.10 }); },
    select: function () { tone({ freq: 523, type: 'triangle', dur: 0.09, vol: 0.24 }); tone({ freq: 784, type: 'triangle', dur: 0.14, vol: 0.22, delay: 0.06 }); },
    back: function () { tone({ freq: 440, freqEnd: 220, type: 'triangle', dur: 0.1, vol: 0.18 }); },
    whoosh: function () { noise({ dur: 0.12, vol: 0.22, filter: 'bandpass', freq: 600, freqEnd: 2400, q: 1.2 }); },
    swing: function () { noise({ dur: 0.09, vol: 0.24, filter: 'bandpass', freq: 900, freqEnd: 3200, q: 1.6 }); },
    hit_light: function () {
      noise({ dur: 0.06, vol: 0.42, filter: 'bandpass', freq: 1700, freqEnd: 700, q: 0.9 });
      tone({ freq: 190, freqEnd: 60, type: 'sine', dur: 0.1, vol: 0.5 });
    },
    hit_heavy: function () {
      noise({ dur: 0.13, vol: 0.55, filter: 'lowpass', freq: 2600, freqEnd: 380, q: 0.8 });
      tone({ freq: 150, freqEnd: 38, type: 'sine', dur: 0.24, vol: 0.75 });
      tone({ freq: 320, freqEnd: 90, type: 'square', dur: 0.09, vol: 0.12 });
    },
    hit_special: function () {
      noise({ dur: 0.22, vol: 0.55, filter: 'bandpass', freq: 2200, freqEnd: 300, q: 0.7 });
      tone({ freq: 240, freqEnd: 40, type: 'sawtooth', dur: 0.3, vol: 0.42, filter: 'lowpass', filterFreq: 900 });
      tone({ freq: 90, freqEnd: 30, type: 'sine', dur: 0.34, vol: 0.65 });
    },
    hit_ult: function () {
      noise({ dur: 0.55, vol: 0.66, filter: 'lowpass', freq: 5200, freqEnd: 180, q: 0.6 });
      tone({ freq: 110, freqEnd: 24, type: 'sine', dur: 0.85, vol: 0.9 });
      tone({ freq: 440, freqEnd: 55, type: 'sawtooth', dur: 0.5, vol: 0.22, filter: 'lowpass', filterFreq: 1400 });
      noise({ dur: 0.2, vol: 0.4, filter: 'highpass', freq: 4000, delay: 0.02 });
    },
    block: function () {
      noise({ dur: 0.07, vol: 0.4, filter: 'highpass', freq: 2200 });
      tone({ freq: 1500, freqEnd: 900, type: 'square', dur: 0.07, vol: 0.14 });
      tone({ freq: 210, freqEnd: 120, type: 'sine', dur: 0.1, vol: 0.34 });
    },
    dodge: function () { noise({ dur: 0.16, vol: 0.24, filter: 'bandpass', freq: 400, freqEnd: 2600, q: 1.4 }); },
    jump: function () { tone({ freq: 280, freqEnd: 620, type: 'sine', dur: 0.12, vol: 0.18 }); },
    ko: function () {
      tone({ freq: 95, freqEnd: 22, type: 'sine', dur: 1.1, vol: 0.95 });
      noise({ dur: 0.8, vol: 0.5, filter: 'lowpass', freq: 3000, freqEnd: 120, q: 0.5 });
      tone({ freq: 660, freqEnd: 330, type: 'triangle', dur: 0.5, vol: 0.2, delay: 0.05 });
    },
    charge: function () { tone({ freq: 140, freqEnd: 1400, type: 'sawtooth', dur: 0.65, vol: 0.26, filter: 'lowpass', filterFreq: 1800 }); noise({ dur: 0.65, vol: 0.2, filter: 'bandpass', freq: 300, freqEnd: 3000, q: 2 }); },
    blast: function () { noise({ dur: 0.4, vol: 0.5, filter: 'bandpass', freq: 3200, freqEnd: 240, q: 0.7 }); tone({ freq: 520, freqEnd: 70, type: 'sawtooth', dur: 0.4, vol: 0.26, filter: 'lowpass', filterFreq: 1600 }); },
    tag: function () { noise({ dur: 0.25, vol: 0.28, filter: 'bandpass', freq: 500, freqEnd: 3800, q: 1.5 }); tone({ freq: 880, freqEnd: 1760, type: 'triangle', dur: 0.2, vol: 0.18, delay: 0.05 }); },
    gauge: function () { tone({ freq: 1046, type: 'triangle', dur: 0.12, vol: 0.2 }); tone({ freq: 1568, type: 'triangle', dur: 0.22, vol: 0.2, delay: 0.09 }); },
    counter: function () { tone({ freq: 1320, type: 'square', dur: 0.06, vol: 0.12 }); },
    bell: function () { tone({ freq: 660, type: 'triangle', dur: 0.9, vol: 0.3 }); tone({ freq: 990, type: 'sine', dur: 0.7, vol: 0.18 }); },
    victory: function () { [523, 659, 784, 1046].forEach(function (f, i) { tone({ freq: f, type: 'triangle', dur: 0.28, vol: 0.24, delay: i * 0.11 }); }); },
    defeat: function () { [392, 330, 262].forEach(function (f, i) { tone({ freq: f, type: 'sine', dur: 0.4, vol: 0.22, delay: i * 0.18 }); }); }
  };

  function sfx(name) {
    if (S.muted) return;
    unlock();
    const fn = SFX[name];
    if (fn) { try { fn(); } catch (e) {} }
  }

  /* ---------------- 파일 재생 (BGM / 아나운서 / 보이스) ---------------- */
  function filePlay(name, vol, loop) {
    try {
      const a = new global.Audio(BASE + name + '.mp3');
      a.volume = Math.max(0, Math.min(1, vol));
      a.loop = !!loop;
      a.preload = 'auto';
      a.play().catch(function () {});
      return a;
    } catch (e) { return null; }
  }

  function fadeTo(el, target, ms, stopAfter) {
    if (!el) return;
    const start = el.volume, t0 = performance.now();
    function step() {
      const k = Math.min(1, (performance.now() - t0) / ms);
      try { el.volume = Math.max(0, Math.min(1, start + (target - start) * k)); } catch (e) {}
      if (k < 1) requestAnimationFrame(step);
      else if (stopAfter) { try { el.pause(); } catch (e) {} }
    }
    step();
  }

  function playBgm(name, force) {
    if (!name) return;
    if (S.bgmName === name && S.bgmEl && !force) return;
    if (!S.unlocked) { S.pendingBgm = name; return; }
    if (S.bgmEl) { const old = S.bgmEl; fadeTo(old, 0, 220, true); }
    S.bgmName = name;
    const el = new global.Audio(BASE + name + '.mp3');
    el.loop = true; el.preload = 'auto'; el.volume = 0.0001;
    S.bgmEl = el;
    const p = el.play();
    if (p && p.catch) p.catch(function () {});
    fadeTo(el, S.bgmVol * (S.muted ? 0 : 1), 450, false);
  }
  function stopBgm() {
    if (S.bgmEl) fadeTo(S.bgmEl, 0, 200, true);
    S.bgmEl = null; S.bgmName = null;
  }
  function setBgmVol(v) {
    S.bgmVol = v;
    if (S.bgmEl) S.bgmEl.volume = v * (S.muted ? 0 : 1);
  }
  function setVolumes(o) {
    if (o.sfx !== undefined) S.sfxVol = o.sfx;
    if (o.bgm !== undefined) setBgmVol(o.bgm);
    if (o.announcer !== undefined) S.annOn = !!o.announcer;
  }
  function announce(name) {
    if (!S.annOn || S.muted) return;
    unlock();
    filePlay('ann_' + name, Math.min(1, 0.95 * S.sfxVol + 0.05), false);
  }
  function voice(id) {
    if (S.muted || !id) return;
    unlock();
    filePlay('voice/' + id, Math.min(1, 0.9 * S.sfxVol + 0.05), false);
  }
  function playSting(name, vol) {
    unlock();
    filePlay(name, vol === undefined ? S.bgmVol : vol, false);
  }

  // 첫 사용자 제스처에서 오디오 잠금 해제
  ['pointerdown', 'keydown', 'touchstart'].forEach(function (ev) {
    global.addEventListener(ev, unlock, { passive: true });
  });

  FH.Audio = {
    sfx: sfx, playBgm: playBgm, stopBgm: stopBgm, setBgmVol: setBgmVol, setVolumes: setVolumes,
    announce: announce, voice: voice, playSting: playSting, unlock: unlock,
    state: function () { return { unlocked: S.unlocked, bgm: S.bgmName, bgmVol: S.bgmVol, sfxVol: S.sfxVol, annOn: S.annOn, ctx: !!S.ctx }; },
    _S: S
  };
})(window);
