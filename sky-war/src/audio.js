/* HEROES: SKY WAR — audio.js : Web Audio 아케이드 SFX 합성기 (외부 음원 없음 · 5단계 Suno BGM 교체 예정) */
(function () {
  'use strict';
  var SW = window.SW;

  var A = SW.audio = {
    ctx: null, master: null, noiseBuf: null, on: true, ready: false,
    vol: 0.5, last: {}, log: [], _logOn: false
  };

  A.init = function () {
    if (A.ctx) { A.resume(); return A.ctx; }
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      A.ctx = new AC();
      A.master = A.ctx.createGain();
      A.master.gain.value = A.on ? A.vol : 0;
      A.master.connect(A.ctx.destination);
      // 2초 백색 소음 버퍼
      var len = Math.floor(A.ctx.sampleRate * 2);
      A.noiseBuf = A.ctx.createBuffer(1, len, A.ctx.sampleRate);
      var d = A.noiseBuf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      A.ready = true;
    } catch (e) { A.ctx = null; A.ready = false; }
    if (A.ctx && A.ctx.state === 'suspended') { try { A.ctx.resume(); } catch (e1) { } }
    return A.ctx;
  };

  A.resume = function () {
    try { if (A.ctx && A.ctx.state === 'suspended') A.ctx.resume(); } catch (e) { }
  };

  A.setEnabled = function (on) {
    A.on = !!on;
    if (A.master) { try { A.master.gain.value = A.on ? A.vol : 0; } catch (e) { } }
  };

  function tone(type, f0, f1, dur, vol, delay) {
    var c = A.ctx, t = c.currentTime + (delay || 0);
    var o = c.createOscillator(), g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(Math.max(20, f0), t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + Math.min(0.012, dur * 0.3));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(A.master);
    o.start(t); o.stop(t + dur + 0.03);
  }

  function noise(dur, vol, f0, f1, q, delay, ftype) {
    var c = A.ctx, t = c.currentTime + (delay || 0);
    var src = c.createBufferSource(); src.buffer = A.noiseBuf;
    var flt = c.createBiquadFilter();
    flt.type = ftype || 'lowpass';
    flt.frequency.setValueAtTime(Math.max(40, f0), t);
    flt.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + dur);
    flt.Q.value = q || 0.8;
    var g = c.createGain();
    g.gain.setValueAtTime(Math.max(0.0002, vol), t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(flt); flt.connect(g); g.connect(A.master);
    src.start(t, Math.random() * 1.4, dur + 0.06);
  }

  /* 이름 → 합성 레시피 (throttle: 같은 소리 최소 간격 초) */
  var S = {
    shoot_arc: { th: 0.07, f: function () { tone('square', 900, 430, 0.06, 0.045); } },
    shoot_aegis: { th: 0.09, f: function () { tone('triangle', 640, 380, 0.1, 0.06); } },
    shoot_storm: { th: 0.1, f: function () { tone('sawtooth', 250, 105, 0.13, 0.05); noise(0.09, 0.04, 1200, 300, 1); } },
    shoot_vibra: { th: 0.055, f: function () { tone('square', 1300, 900, 0.028, 0.026); } },
    shoot_titan: { th: 0.12, f: function () { tone('square', 165, 68, 0.12, 0.07); noise(0.1, 0.06, 900, 180, 1); } },
    shot_aux: { th: 0.09, f: function () { tone('triangle', 760, 520, 0.05, 0.03); } },
    missile: { th: 0.15, f: function () { noise(0.22, 0.05, 2400, 500, 2, 0, 'bandpass'); } },
    hit: { th: 0.04, f: function () { noise(0.045, 0.05, 3400, 1300, 1.2); } },
    explode_s: { th: 0.05, f: function () { noise(0.28, 0.18, 1900, 120, 0.7); tone('triangle', 160, 48, 0.2, 0.08); } },
    explode_b: { th: 0.08, f: function () { noise(0.7, 0.28, 1500, 60, 0.8); tone('sine', 110, 34, 0.5, 0.14); } },
    explode_boss: { th: 0.1, f: function () { noise(1.3, 0.36, 1200, 40, 0.8); tone('sawtooth', 92, 26, 1.0, 0.13); } },
    pickup: { th: 0.05, f: function () { tone('square', 660, 660, 0.06, 0.06); tone('square', 990, 990, 0.09, 0.06, 0.06); } },
    weapon: { th: 0.1, f: function () { tone('square', 523, 523, 0.07, 0.06); tone('square', 784, 784, 0.07, 0.06, 0.07); tone('square', 1046, 1046, 0.14, 0.06, 0.14); } },
    shield: { th: 0.1, f: function () { tone('triangle', 520, 1040, 0.2, 0.07); } },
    shield_break: { th: 0.1, f: function () { tone('triangle', 1400, 480, 0.26, 0.09); noise(0.22, 0.07, 4200, 800, 2, 0, 'bandpass'); } },
    damage: { th: 0.12, f: function () { tone('sawtooth', 230, 58, 0.26, 0.13); noise(0.16, 0.08, 700, 100, 1); } },
    ult: { th: 0.3, f: function () { tone('sawtooth', 110, 1300, 0.45, 0.11); noise(0.9, 0.22, 300, 2400, 1.2, 0.05, 'highpass'); tone('sine', 70, 30, 0.7, 0.2, 0.3); } },
    ult_ready: { th: 0.5, f: function () { tone('triangle', 880, 1320, 0.16, 0.07); tone('triangle', 1320, 1760, 0.2, 0.06, 0.16); } },
    spec_tac: { th: 0.18, f: function () { tone('sawtooth', 420, 980, 0.2, 0.085); noise(0.24, 0.11, 900, 3200, 1.4, 0, 'bandpass'); tone('square', 640, 1280, 0.14, 0.045, 0.05); } },
    spec_sup: { th: 0.18, f: function () { tone('triangle', 520, 780, 0.22, 0.075); tone('sine', 260, 130, 0.34, 0.1, 0.04); noise(0.3, 0.05, 400, 1600, 1, 0, 'highpass'); } },
    cinematic: { th: 0.6, f: function () { tone('sawtooth', 90, 1400, 0.9, 0.12); tone('square', 180, 2200, 0.7, 0.05, 0.1); noise(1.4, 0.26, 200, 5200, 1.2, 0.05, 'highpass'); tone('sine', 60, 26, 1.1, 0.22, 0.55); noise(0.9, 0.2, 1400, 60, 0.8, 0.6); } },
    boss_warn: { th: 1.0, f: function () { tone('square', 440, 440, 0.2, 0.06); tone('square', 349, 349, 0.2, 0.06, 0.26); tone('square', 440, 440, 0.2, 0.06, 0.52); tone('square', 349, 349, 0.24, 0.06, 0.78); } },
    stage_clear: { th: 1.0, f: function () { [523, 659, 784, 1046, 1318].forEach(function (f, i) { tone('triangle', f, f, 0.2, 0.09, i * 0.11); }); } },
    gameover: { th: 1.0, f: function () { tone('sawtooth', 320, 70, 0.9, 0.12); tone('square', 160, 50, 0.7, 0.08, 0.25); } },
    unlock: { th: 0.5, f: function () { [659, 880, 1174, 1568].forEach(function (f, i) { tone('square', f, f, 0.14, 0.06, i * 0.09); }); } },
    ui: { th: 0.03, f: function () { tone('triangle', 700, 880, 0.04, 0.05); } },
    ui_back: { th: 0.03, f: function () { tone('triangle', 600, 420, 0.06, 0.05); } },
    phase: { th: 0.4, f: function () { tone('sawtooth', 180, 720, 0.5, 0.1); noise(0.5, 0.15, 300, 2000, 1, 0, 'highpass'); } },
    /* [v0.7.0 Phase 2] 타격감·전환 Web Audio SFX 보강 (기존 Suno BGM 4곡은 그대로) */
    hit_heavy: { th: 0.06, f: function () { noise(0.12, 0.16, 2600, 300, 1.1); tone('square', 220, 70, 0.12, 0.09); tone('triangle', 520, 240, 0.06, 0.05, 0.01); } },
    boss_in: { th: 1.0, f: function () { tone('sawtooth', 58, 44, 1.1, 0.16); tone('square', 116, 92, 0.9, 0.06, 0.1); noise(1.0, 0.16, 120, 900, 1.4, 0, 'highpass'); } },
    stage_start: { th: 0.5, f: function () { [392, 523, 659, 880].forEach(function (f, i) { tone('triangle', f, f, 0.16, 0.07, i * 0.07); }); noise(0.35, 0.05, 400, 3000, 1, 0, 'highpass'); } }
  };

  A.sfx = function (name) {
    if (A._logOn) { A.log.push(name); if (A.log.length > 200) A.log.shift(); }
    if (!A.on || !A.ctx) return;
    if (A.ctx.state === 'suspended') { try { A.ctx.resume(); } catch (e0) { } }
    var s = S[name]; if (!s) return;
    var now = SW.now() / 1000;
    if (A.last[name] && now - A.last[name] < s.th) return;
    A.last[name] = now;
    try { s.f(); } catch (e) { }
  };

  A.names = function () { return Object.keys(S); };

  /* ============================================================
   *  BGM — Suno v6.1 상황별 4곡 (타이틀 · 일반전 · 보스전 · 최종전)
   *   · <audio> 크로스페이드 · 중복 재생 방지 · 첫 터치 이후 재생 ·
   *     visibilitychange 정지/복귀 · SFX 토글과 별개의 BGM 토글
   *   [v0.8.1 · 2026-12-29] 모바일 실기(안드로이드 크롬·WebView)에서 게임 중 BGM 이
   *     멈추지 않도록 재생 복구 계층을 보강했다.
   *     (1) 문서 어디를 처음 만져도(캡처 단계) AudioContext·<audio> 잠금 해제
   *     (2) play() 가 NotAllowedError/AbortError 로 거부되면 다음 제스처·타이머에서 자동 재시도
   *     (3) 0.5초 감시자(watchdog) — 원하는 곡이 멈춰 있으면 스스로 다시 재생
   *     (4) 일시정지/백그라운드 복귀는 재생 위치를 유지하고 이어서 재생
   *     (5) 페이드 종료 시 '지금 원하는 곡'은 절대 멈추지 않음, 볼륨 0 고착 복구
   * ============================================================ */
  A.BGM_SRC = {
    title: 'audio/bgm_title.mp3', battle: 'audio/bgm_battle.mp3',
    boss: 'audio/bgm_boss.mp3', 'final': 'audio/bgm_final.mp3'
  };
  A.BGM_LABEL = { title: '타이틀', battle: '일반전', boss: '보스전', 'final': '최종전' };
  A.BGM_VOL = 0.55;
  var bgm = A.bgm = {
    on: true, key: '', want: '', el: null, els: {}, playing: false,
    pausedByGame: false, hiddenPaused: false, lastErr: '', attached: false,
    blocked: false, tries: 0, okCount: 0, lastTry: 0, lastErrAt: 0, retryT: null, watchdog: null, pending: null
  };

  function nowMs() { return (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now(); }

  var fades = [], fadeTick = null;
  function ensureTicker() {
    if (fadeTick) return;
    fadeTick = setInterval(function () {
      if (!fades.length) { clearInterval(fadeTick); fadeTick = null; return; }
      for (var i = fades.length - 1; i >= 0; i--) {
        var f = fades[i]; f.t += 0.04;
        var k = Math.min(1, f.t / f.dur);
        try { f.el.volume = Math.max(0, Math.min(1, f.from + (f.to - f.from) * k)); } catch (e) { }
        if (k >= 1) {
          fades.splice(i, 1);
          if (f.stop) {
            /* 'pause' = 위치 유지 일시정지 / 그 외(stop) = 지금 원하는 곡이 아닐 때만 정지+처음으로 */
            if (f.stop === 'pause') {
              try { f.el.pause(); } catch (e1) { }
            } else if (bgm.el !== f.el || !bgm.want || bgm.pausedByGame || bgm.hiddenPaused) {
              try { f.el.pause(); f.el.currentTime = 0; } catch (e2) { }
            }
          }
        }
      }
    }, 40);
  }
  function fadeAdd(el, to, dur, stop) {
    for (var i = fades.length - 1; i >= 0; i--) if (fades[i].el === el) fades.splice(i, 1);
    fades.push({ el: el, from: el.volume, to: to, t: 0, dur: dur || 0.5, stop: stop || false });
    ensureTicker();
  }
  function bgmEl(key) {
    var el = bgm.els[key]; if (el) return el;
    if (typeof Audio === 'undefined') return null;
    try {
      el = new Audio(A.BGM_SRC[key]);
      el.loop = true; el.preload = 'auto'; el.volume = 0;
      try { el.setAttribute('playsinline', ''); el.setAttribute('webkit-playsinline', ''); } catch (e0) { }
      el.addEventListener('error', function () {
        bgm.lastErr = 'load-error:' + key; bgm.lastErrAt = nowMs();
        /* 로딩 실패(일시적 네트워크·디코더 오류) → 한 번 다시 불러오기 */
        if (!bgm.errRetry || bgm.errRetry[key] !== 1) { bgm.errRetry = bgm.errRetry || {}; bgm.errRetry[key] = 1; try { el.load(); } catch (e) { } }
      });
      el.addEventListener('playing', function () { if (bgm.el === el) { bgm.blocked = false; bgm.playing = true; bgm.lastErr = ''; } });
      el.addEventListener('pause', function () { if (bgm.el === el) bgm.playing = false; });
      bgm.els[key] = el;
    } catch (e) { bgm.lastErr = String(e && e.message || e); el = null; }
    return el;
  }
  A.bgmSrc = function (key) { return A.BGM_SRC[key] || ''; };

  function onPlaying(el) {
    if (bgm.el !== el) return;
    bgm.playing = true; bgm.blocked = false; bgm.lastErr = ''; bgm.okCount++;
    try { if (el.volume <= 0.001) fadeAdd(el, A.BGM_VOL, 0.35, false); } catch (e) { }
  }
  function scheduleRetry(el, ms) {
    if (bgm.retryT) return;
    bgm.retryT = setTimeout(function () {
      bgm.retryT = null;
      try {
        if (typeof document !== 'undefined' && document.hidden) return;
        if (!bgm.on || !bgm.want || bgm.pausedByGame || bgm.hiddenPaused) return;
        if (!bgm.el || bgm.el !== el || !el.paused) return;
        tryPlay(el);
      } catch (e) { }
    }, ms || 250);
  }
  /* 모든 <audio>.play() 는 이 함수로 — 거부되어도 상태를 기록하고 다음 기회에 스스로 다시 시도 */
  function tryPlay(el) {
    if (!el) return;
    if (bgm.pending && bgm.pending.el === el && !el.paused) return;
    bgm.lastTry = nowMs(); bgm.tries++;
    var p;
    try { p = el.play(); }
    catch (e) { bgm.lastErr = String(e && e.message || e); bgm.lastErrAt = nowMs(); bgm.blocked = true; scheduleRetry(el, 300); return; }
    if (!p || typeof p.then !== 'function') { onPlaying(el); return; }
    var rec = { el: el, p: p };
    bgm.pending = rec;
    p.then(function () {
      if (bgm.pending === rec) bgm.pending = null;
      onPlaying(el);
    }, function (err) {
      if (bgm.pending === rec) bgm.pending = null;
      var name = (err && err.name) || String(err);
      bgm.lastErr = name; bgm.lastErrAt = nowMs();
      if (name === 'NotAllowedError') {
        /* 자동재생 차단 — 다음 사용자 제스처(onGesture) 또는 감시자가 재시도 */
        bgm.blocked = true;
      } else if (name === 'AbortError') {
        scheduleRetry(el, 120);           /* 로딩/일시정지 경합으로 중단됨 → 곧 다시 */
      } else if (name !== 'NotSupportedError') {
        scheduleRetry(el, 500);
      }
    });
  }

  function ensureWatchdog() {
    if (bgm.watchdog) return;
    bgm.watchdog = setInterval(function () {
      try {
        if (!bgm.on || !bgm.want) return;
        if (bgm.pausedByGame || bgm.hiddenPaused) return;
        if (typeof document !== 'undefined' && document.hidden) return;
        var el = bgm.el; if (!el) return;
        if (!el.paused) {
          /* 재생 중인데 볼륨이 0에 고착(페이드 중단·초기화 등) → 끌어올린다 */
          if (el.volume <= 0.001 && !fades.length) fadeAdd(el, A.BGM_VOL, 0.3, false);
          return;
        }
        if (bgm.pending && bgm.pending.el === el) return;
        if (nowMs() - bgm.lastTry < 900) return;     /* 과도한 재시도 방지 */
        tryPlay(el);
      } catch (e) { }
    }, 500);
  }

  /* 상황별 재생 — 같은 곡이 이미 재생 중이면 아무 일도 하지 않는다(중복 재생 방지) */
  A.playBgm = function (key) {
    if (!A.BGM_SRC[key]) return;
    bgm.want = key;
    if (!bgm.on) return;
    if (bgm.key === key && bgm.el && !bgm.el.paused) return;
    var el = bgmEl(key); if (!el) return;
    var old = bgm.el;
    if (old && old !== el) fadeAdd(old, 0, 0.45, 'stop');
    bgm.key = key; bgm.el = el; bgm.pausedByGame = false;
    ensureWatchdog();
    if (bgm.hiddenPaused) return;
    if (old !== el) { try { el.volume = 0; } catch (e) { } }
    tryPlay(el);
    fadeAdd(el, A.BGM_VOL, 0.5, false);
  };

  A.stopBgm = function (dur) {
    bgm.want = ''; bgm.key = '';
    if (bgm.el) { fadeAdd(bgm.el, 0, dur || 0.4, 'stop'); }
    bgm.el = null; bgm.playing = false;
  };

  /* 일시정지 — 위치를 유지한 채 페이드아웃 후 멈춘다(재개 시 이어서 재생) */
  A.pauseBgm = function () {
    bgm.pausedByGame = true;
    if (bgm.el) {
      if (!bgm.el.paused) fadeAdd(bgm.el, 0, 0.2, 'pause');
      else { try { if (bgm.el.volume > 0 && bgm.el.currentTime > 0) fadeAdd(bgm.el, 0, 0.2, 'pause'); } catch (e) { } }
    }
  };

  A.resumeBgm = function () {
    bgm.pausedByGame = false;
    if (!bgm.on || !bgm.want) return;
    var el = bgm.el || bgmEl(bgm.want); if (!el) return;
    bgm.el = el; bgm.key = bgm.want;
    ensureWatchdog();
    if (bgm.hiddenPaused) return;
    if (el.paused) tryPlay(el);
    fadeAdd(el, A.BGM_VOL, 0.35, false);
  };

  A.setBgmEnabled = function (on) {
    bgm.on = !!on;
    if (bgm.on) {
      if (bgm.want) {
        var el = bgm.el || bgmEl(bgm.want);
        if (el) {
          bgm.el = el; bgm.key = bgm.want;
          if (!bgm.hiddenPaused && !bgm.pausedByGame) {
            ensureWatchdog();
            if (el.paused) tryPlay(el);
            fadeAdd(el, A.BGM_VOL, 0.35, false);
          }
        }
      }
    } else if (bgm.el) {
      fadeAdd(bgm.el, 0, 0.2, 'pause');
    }
  };

  /* 첫 사용자 터치/키 입력: AudioContext + 보류 중인 BGM 재생 (재생 중이어도 볼륨 0 고착은 복구) */
  A.onGesture = function () {
    A.init();
    A.resume();
    if (!bgm.on || !bgm.want) return;
    var el = bgm.el || bgmEl(bgm.want);
    if (!el) return;
    bgm.el = el; bgm.key = bgm.want;
    ensureWatchdog();
    if (bgm.hiddenPaused || bgm.pausedByGame) return;
    if (el.paused) {
      tryPlay(el);
      fadeAdd(el, A.BGM_VOL, 0.5, false);
    } else if (el.volume <= 0.001 && !fades.length) {
      fadeAdd(el, A.BGM_VOL, 0.3, false);
    }
  };

  A.attach = function () {
    if (bgm.attached || typeof document === 'undefined') return;
    bgm.attached = true;
    /* 어느 버튼을 누르든(캡처 단계) 그 제스처 안에서 잠금 해제 — 첫 터치가 출격 버튼이 아니어도 된다 */
    var unlock = function () { try { A.onGesture(); } catch (e) { } };
    ['pointerdown', 'touchstart', 'touchend', 'mousedown', 'keydown', 'click'].forEach(function (ev) {
      try { window.addEventListener(ev, unlock, { capture: true, passive: true }); }
      catch (e) { window.addEventListener(ev, unlock, true); }
    });
    ensureWatchdog();
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        if (bgm.el && !bgm.el.paused) { bgm.hiddenPaused = true; try { bgm.el.pause(); } catch (e) { } }
      } else if (bgm.hiddenPaused) {
        bgm.hiddenPaused = false;
        if (bgm.on && bgm.want && !bgm.pausedByGame) {
          var el = bgm.el || bgmEl(bgm.want); bgm.el = el; bgm.key = bgm.want;
          if (el) { if (el.paused) tryPlay(el); fadeAdd(el, A.BGM_VOL, 0.25, false); }
        }
      }
    });
  };

  A.bgmState = function () {
    var el = bgm.el;
    return {
      on: bgm.on, want: bgm.want, key: bgm.key,
      playing: !!(el && !el.paused), t: el ? +el.currentTime.toFixed(2) : 0,
      dur: el && isFinite(el.duration) ? +el.duration.toFixed(1) : 0,
      vol: el ? +el.volume.toFixed(2) : 0, src: el ? el.src : '',
      pausedByGame: bgm.pausedByGame, hiddenPaused: bgm.hiddenPaused,
      lastErr: bgm.lastErr, blocked: bgm.blocked, tries: bgm.tries, okCount: bgm.okCount,
      loaded: Object.keys(bgm.els)
    };
  };
})();
