/* T-Log 여행 BGM 토글 — JuGu의 「너와 나」 (Loop · 부드러운 페이드 · localStorage 상태 기억)
   · 첫 사용자 클릭/터치 시 부드럽게 페이드인 재생 (브라우저 자동재생 정책 대응)
   · 헤더/사이드바와 겹치지 않는 위치: 모바일은 상단바 오른쪽 메뉴 버튼 왼쪽, PC는 우측 상단
   · 상태 키: tlog.bgm.v1  ('0' = OFF, 그 외 = ON) */
(function () {
  'use strict';
  var KEY = 'tlog.bgm.v1';
  var SRC = './assets/tlog-bgm-neowa.mp3';
  var VOLUME = 0.22;
  var FADE_MS = 700;
  var audio = null, btn = null, ico = null, lbl = null;
  var muted = false, armed = false, fadeTimer = null, resumeOnVisible = false;

  function storeGet() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function storeSet(v) { try { localStorage.setItem(KEY, v); } catch (e) { } }
  function now() { return (window.performance && performance.now) ? performance.now() : Date.now(); }

  function ensureAudio() {
    if (audio) return audio;
    try {
      audio = new Audio();
      audio.src = SRC;
      audio.loop = true;
      audio.preload = 'none';
      audio.volume = 0;
      audio.setAttribute('playsinline', '');
      audio.addEventListener('error', function () { setDiag('error'); });
    } catch (e) { audio = null; }
    return audio;
  }

  function stopFade() { if (fadeTimer) { clearInterval(fadeTimer); fadeTimer = null; } }

  function fadeTo(target, done) {
    stopFade();
    if (!audio) return;
    var from = 0;
    try { from = audio.volume; } catch (e) { }
    var t0 = now();
    fadeTimer = setInterval(function () {
      var k = Math.min(1, (now() - t0) / FADE_MS);
      var v = from + (target - from) * k;
      try { audio.volume = Math.max(0, Math.min(1, v)); } catch (e) { }
      if (k >= 1) { stopFade(); if (done) done(); }
    }, 40);
  }

  function setDiag(kind) {
    try {
      if (!window.__tlogBgm) return;
      window.__tlogBgm.last = kind;
      window.__tlogBgm.events = (window.__tlogBgm.events || 0) + 1;
    } catch (e) { }
  }

  function armGesture() {
    if (armed) return;
    armed = true;
    document.addEventListener('pointerdown', onGesture, true);
    document.addEventListener('touchstart', onGesture, true);
    document.addEventListener('keydown', onGesture, true);
  }
  function disarmGesture() {
    if (!armed) return;
    armed = false;
    document.removeEventListener('pointerdown', onGesture, true);
    document.removeEventListener('touchstart', onGesture, true);
    document.removeEventListener('keydown', onGesture, true);
  }
  function onGesture(ev) {
    if (ev && ev.target && ev.target.closest && ev.target.closest('#tlog-bgm')) return;
    if (muted || document.hidden) { disarmGesture(); return; }
    play();
  }

  function play() {
    if (muted || document.hidden) return;
    var a = ensureAudio();
    if (!a) return;
    try { a.preload = 'auto'; } catch (e) { }
    if (!a.paused && a.currentTime > 0) { disarmGesture(); return; }
    stopFade();
    try { a.volume = 0; } catch (e) { }
    var p = null;
    try { p = a.play(); } catch (e) { p = null; }
    if (p && typeof p.then === 'function') {
      p.then(function () {
        if (muted) { try { a.pause(); } catch (e) { } return; }
        fadeTo(VOLUME); disarmGesture(); setDiag('play');
      }).catch(function () { armGesture(); setDiag('blocked'); });
    } else {
      fadeTo(VOLUME); disarmGesture(); setDiag('play');
    }
  }

  function pause() {
    stopFade();
    if (!audio) return;
    var a = audio;
    fadeTo(0, function () { try { a.pause(); } catch (e) { } });
    setDiag('pause');
  }

  function setButton() {
    if (!btn) return;
    btn.setAttribute('aria-pressed', muted ? 'false' : 'true');
    btn.setAttribute('aria-label', muted ? '여행 배경음악 꺼짐 — 누르면 켜기' : '여행 배경음악 켜짐 — 누르면 끄기');
    btn.classList.toggle('is-off', muted);
    if (ico) ico.textContent = muted ? '🔇' : '🎵';
    if (lbl) lbl.textContent = muted ? 'OFF' : 'BGM';
  }

  function setMuted(next, persist) {
    muted = !!next;
    if (persist) storeSet(muted ? '0' : '1');
    setButton();
    if (muted) { disarmGesture(); pause(); }
    else { play(); }
  }

  function toggle() { setMuted(!muted, true); }

  function injectStyle() {
    if (document.getElementById('tlog-bgm-style')) return;
    var st = document.createElement('style');
    st.id = 'tlog-bgm-style';
    st.textContent = [
      '#tlog-bgm{position:fixed;top:16px;right:22px;z-index:880;display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:36px;padding:0 13px;border-radius:999px;',
      'border:1px solid rgba(196,120,76,.34);background:rgba(255,251,244,.9);color:#5a3524;font:700 12.5px/1 Pretendard,"Apple SD Gothic Neo","Malgun Gothic",sans-serif;letter-spacing:.01em;',
      'box-shadow:0 4px 14px rgba(90,53,36,.12);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);cursor:pointer;touch-action:manipulation;transition:background .15s,border-color .15s,color .15s,transform .12s;white-space:nowrap;}',
      '#tlog-bgm .tlog-bgm-ico{font-size:13px;line-height:1;}',
      '#tlog-bgm:hover{background:#fff;border-color:#c4784c;}',
      '#tlog-bgm:active{transform:scale(.97);}',
      '#tlog-bgm:focus-visible{outline:2px solid #c4784c;outline-offset:2px;}',
      '#tlog-bgm.is-off{color:#8b7a6f;border-color:rgba(139,122,111,.32);background:rgba(250,246,240,.9);}',
      '@media (max-width:720px){#tlog-bgm{top:9px;right:56px;min-height:40px;padding:0 11px;font-size:11.5px;z-index:820;gap:4px;}',
      '#tlog-bgm .tlog-bgm-ico{font-size:12px;}}',
      '@media (prefers-reduced-motion:reduce){#tlog-bgm{transition:none;}}'
    ].join('');
    (document.head || document.documentElement).appendChild(st);
  }

  function injectButton() {
    if (document.getElementById('tlog-bgm')) return;
    btn = document.createElement('button');
    btn.id = 'tlog-bgm';
    btn.type = 'button';
    btn.setAttribute('aria-pressed', 'true');
    btn.title = '여행 배경음악 켜기 / 끄기 — JuGu 「너와 나」';
    ico = document.createElement('span'); ico.className = 'tlog-bgm-ico'; ico.setAttribute('aria-hidden', 'true'); ico.textContent = '🎵';
    lbl = document.createElement('span'); lbl.className = 'tlog-bgm-label'; lbl.textContent = 'BGM';
    btn.appendChild(ico); btn.appendChild(lbl);
    btn.addEventListener('click', function (ev) { ev.stopPropagation(); toggle(); });
    document.body.appendChild(btn);
    setButton();
  }

  function init() {
    var v = storeGet();
    muted = (v === '0');           /* 기본 ON — 첫 터치/클릭 때 부드럽게 시작 */
    injectStyle();
    injectButton();
    setButton();
    if (!muted) armGesture();
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        if (audio && !audio.paused) { resumeOnVisible = true; stopFade(); try { audio.pause(); } catch (e) { } }
      } else if (resumeOnVisible) {
        resumeOnVisible = false;
        if (!muted) play();
      }
    });
    window.__tlogBgm = {
      get muted() { return muted; },
      get playing() { return !!(audio && !audio.paused); },
      get volume() { return audio ? +(+audio.volume).toFixed(3) : 0; },
      get src() { return audio ? (audio.currentSrc || audio.src) : ''; },
      setMuted: setMuted,
      toggle: toggle,
      play: play,
      pause: pause,
      state: function () {
        return {
          muted: muted, armed: armed, src: audio ? (audio.currentSrc || audio.src) : SRC,
          paused: audio ? audio.paused : true, currentTime: audio ? +audio.currentTime.toFixed(2) : 0,
          duration: audio ? (isFinite(audio.duration) ? +audio.duration.toFixed(1) : null) : null,
          readyState: audio ? audio.readyState : 0, loop: audio ? audio.loop : true,
          volume: audio ? +(+audio.volume).toFixed(3) : 0, stored: storeGet()
        };
      },
      last: null, events: 0
    };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
