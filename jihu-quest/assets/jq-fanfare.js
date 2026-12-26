/* 지후 퀘스트 — 레벨업 · 퀘스트 완료 팡파르 (Web Audio API)
   · 기존 오디오 엔진(window.__jqAudio)의 AudioContext/음소거(sfxVol·muted)를 그대로 존중
   · 레벨업 오버레이(.levelup) / '레벨 업!' 토스트, 홈 '오늘의 퀘스트 N/M 완료' 증가를 감지해 연주
   · 음소거(🔊 토글) 상태에서는 소리를 내지 않고 건너뜀 (diag에 skippedMuted 기록)
   · 외부 음원 파일 없이 신스로만 동작 (오프라인·미니앱 호환) */
(function () {
  'use strict';
  var lastLevelAt = 0, lastQuestAt = 0, lvSeen = false;
  var lastCompleteCount = null, lastClaimable = null;
  var scanTimer = null;
  var diag = { levelUp: 0, questComplete: 0, skippedMuted: 0, last: null, notes: 0 };

  function eng() { try { return window.__jqAudio || null; } catch (e) { return null; } }
  function isMuted() {
    var e = eng();
    if (!e) return false;
    return !!(e.muted || e.isMuted === true);
  }
  function sfxVol() {
    var e = eng();
    return (e && typeof e.sfxVol === 'number') ? Math.max(0, Math.min(1, e.sfxVol)) : 0.62;
  }
  function getCtx() {
    try {
      var e = eng();
      if (e && typeof e.ensureCtx === 'function') {
        var c = e.ensureCtx();
        if (c) { if (c.state === 'suspended') { try { c.resume(); } catch (x) { } } return c; }
      }
    } catch (err) { }
    try {
      if (!window.__jqFanfareCtx) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (AC) window.__jqFanfareCtx = new AC();
      }
      var c2 = window.__jqFanfareCtx;
      if (c2 && c2.state === 'suspended') { try { c2.resume(); } catch (x2) { } }
      return c2 || null;
    } catch (e2) { return null; }
  }

  function tone(c, freq, t0, dur, type, gain, slideTo) {
    try {
      var o = c.createOscillator(), g = c.createGain();
      o.type = type || 'triangle';
      o.frequency.setValueAtTime(freq, t0);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g).connect(c.destination);
      o.start(t0); o.stop(t0 + dur + 0.03);
      diag.notes++;
    } catch (e) { }
  }
  function shimmer(c, t0, dur, gain) {
    try {
      var sr = c.sampleRate, len = Math.floor(sr * dur), buf = c.createBuffer(1, len, sr), ch = buf.getChannelData(0);
      for (var i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.2);
      var src = c.createBufferSource(); src.buffer = buf;
      var bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 5200; bp.Q.value = 0.9;
      var g = c.createGain(); g.gain.value = gain;
      src.connect(bp).connect(g).connect(c.destination);
      src.start(t0);
    } catch (e) { }
  }

  /* 레벨업 팡파르 — 밝은 상승 아르페지오 + 메이저 코드 + 반짝임 (약 1.8초) */
  function levelUp(force) {
    var nowMs = Date.now();
    if (!force && nowMs - lastLevelAt < 3000) return false;
    lastLevelAt = nowMs;
    diag.levelUp++;
    if (isMuted()) { diag.skippedMuted++; diag.last = 'levelup:muted'; return false; }
    var c = getCtx(); if (!c) { diag.last = 'levelup:nocontext'; return false; }
    var t = c.currentTime + 0.02, v = sfxVol(), m = 0.42 * v;
    /* 도입: 빠른 상승 4음 (G5 A5 C6 D6) → 도약 (E6 G6 C7) */
    var lead = [[783.99, 0.00], [880.00, 0.09], [1046.50, 0.18], [1174.66, 0.27]];
    for (var i = 0; i < lead.length; i++) tone(c, lead[i][0], t + lead[i][1], 0.20, 'triangle', 0.55 * m);
    var rise = [[1318.51, 0.39], [1567.98, 0.49], [2093.00, 0.60]];
    for (var j = 0; j < rise.length; j++) tone(c, rise[j][0], t + rise[j][1], 0.24, 'sine', 0.62 * m);
    /* 도약 후 메이저 코드 (C6 E6 G6) 지속 + 옥타브 아래 받침 */
    var chordT = t + 0.62;
    tone(c, 1046.50, chordT, 1.15, 'triangle', 0.34 * m);
    tone(c, 1318.51, chordT, 1.15, 'triangle', 0.30 * m);
    tone(c, 1567.98, chordT, 1.15, 'sine', 0.30 * m);
    tone(c, 523.25, chordT, 1.15, 'sine', 0.28 * m);
    tone(c, 659.25, chordT, 1.15, 'sine', 0.18 * m);
    /* 반짝임: 높은 음 3연발 + 글리터 노이즈 */
    var spark = [[2093.00, 0.78], [2637.02, 0.86], [3135.96, 0.94], [4186.01, 1.02]];
    for (var k = 0; k < spark.length; k++) tone(c, spark[k][0], t + spark[k][1], 0.22, 'sine', 0.24 * m);
    shimmer(c, t + 0.62, 0.55, 0.05 * v);
    shimmer(c, t + 0.95, 0.45, 0.035 * v);
    diag.last = 'levelup';
    return true;
  }

  /* 퀘스트 완료 팡파르 — 경쾌한 5음 징글 + 짧은 코드 (약 1.2초) */
  function questComplete(force) {
    var nowMs = Date.now();
    if (!force && nowMs - lastQuestAt < 1200) return false;
    lastQuestAt = nowMs;
    diag.questComplete++;
    if (isMuted()) { diag.skippedMuted++; diag.last = 'quest:muted'; return false; }
    var c = getCtx(); if (!c) { diag.last = 'quest:nocontext'; return false; }
    var t = c.currentTime + 0.02, v = sfxVol(), m = 0.40 * v;
    var notes = [[783.99, 0.00], [1046.50, 0.10], [1318.51, 0.20], [1567.98, 0.30], [2093.00, 0.42]];
    for (var i = 0; i < notes.length; i++) tone(c, notes[i][0], t + notes[i][1], 0.22, 'triangle', 0.58 * m);
    /* 징글 후 밝은 마무리 코드 (C6 E6 G6) */
    tone(c, 1046.50, t + 0.56, 0.65, 'sine', 0.30 * m);
    tone(c, 1318.51, t + 0.56, 0.65, 'sine', 0.26 * m);
    tone(c, 1567.98, t + 0.56, 0.70, 'triangle', 0.28 * m);
    tone(c, 523.25, t + 0.56, 0.65, 'sine', 0.20 * m);
    tone(c, 3135.96, t + 0.78, 0.24, 'sine', 0.18 * m);
    shimmer(c, t + 0.56, 0.35, 0.035 * v);
    diag.last = 'quest';
    return true;
  }

  /* ---------- 이벤트 감지 (DOM 관찰) ---------- */
  function checkDom() {
    try {
      /* 1) 레벨업 오버레이 또는 '레벨 업!' 토스트 */
      var lv = document.querySelector('.levelup');
      var txt = '';
      if (!lv) {
        var main = document.querySelector('#root');
        txt = main ? (main.innerText || '') : '';
      }
      if (lv) { if (!lvSeen) { lvSeen = true; levelUp(); } }
      else { lvSeen = false; if (/레벨\s*업!\s*Lv\./.test(txt)) levelUp(); }

      /* 2) 오늘의 퀘스트 진행도 (N/4 완료 · K개 수령 가능) */
      if (txt) {
        var mc = txt.match(/(\d+)\s*\/\s*(\d+)\s*완료/);
        var cl = txt.match(/(\d+)\s*개\s*수령\s*가능/);
        if (mc) {
          var done = parseInt(mc[1], 10), total = parseInt(mc[2], 10);
          if (total >= 2 && lastCompleteCount !== null && done > lastCompleteCount) {
            questComplete();
          }
          lastCompleteCount = done;
        }
        if (cl) lastClaimable = parseInt(cl[1], 10);
      }
    } catch (e) { }
  }
  function scheduleScan() {
    if (scanTimer) return;
    scanTimer = setTimeout(function () { scanTimer = null; checkDom(); }, 120);
  }
  function startObserver() {
    try {
      var mo = new MutationObserver(scheduleScan);
      mo.observe(document.documentElement, { childList: true, subtree: true, characterData: true });
    } catch (e) { }
    setTimeout(checkDom, 1200);
    setTimeout(checkDom, 2600);
  }

  window.__jqFanfare = {
    levelUp: levelUp,
    questComplete: questComplete,
    sound: function (type) { return type === 'quest' ? questComplete() : levelUp(); },
    diag: function () {
      return {
        levelUp: diag.levelUp, questComplete: diag.questComplete, skippedMuted: diag.skippedMuted,
        last: diag.last, notes: diag.notes, muted: isMuted(), completeCount: lastCompleteCount, claimable: lastClaimable
      };
    },
    reset: function () { lastLevelAt = 0; lastQuestAt = 0; lastCompleteCount = null; lastClaimable = null; lvSeen = false; }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', startObserver);
  else startObserver();
})();
