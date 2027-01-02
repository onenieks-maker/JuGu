/*! ══════════════════════════════════════════════════════════════════════════
   삼국지: 천하무쌍 — 오호대장군(五虎大將軍) 결성 이벤트 레이어 v1.1 (6초 시네마틱 인트로 영상 연동)
   (tk-five-tigers.js · 스타일: assets/tk-five-tigers.css)
   ──────────────────────────────────────────────────────────────────────────
   · 기존 번들(index-*.js)·rtk11-engine.js·스토리 엔진·게임 세이브는 수정하지 않는다.
     게임 세이브는 읽기만 한다(IndexedDB 읽기 0 · localStorage 사본/React 상태 관찰만).
   · 이벤트 기록은 별도 키 tkd-five-tigers-v1 에만 저장(구 세이브 100% 보존).
   · 구성
     1) 결성 진행도 X/5 — 좌측 고정 칩 · 홈 이벤트 배너 · 도감 리본 · 업적/칭호(번들 등록)
     2) 5인 보유 시 자동 1회 결성 컷신 + 언제든 다시보기/미리보기(패널)
     3) 결성 시너지(전투 엔진 window.__tkdBattle.engine 에 실제 수치 연결 · 중복 적용 방지)
     4) 도감 카드 五虎 배지 · 전투 오호 표식 · 전투 로그/컷인
   · 외부 CDN 0건(초상은 기존 assets/generals/*.webp 5장 재사용 · 새 이미지 0).
   ══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  if (window.FIVE_TIGERS) return;

  var VERSION = '1.1.0';
  var STORE_KEY = 'tkd-five-tigers-v1';
  var SAVE_KEYS = ['tkd-save-backup-v1', 'slot-1'];
  /* ── 6초 시네마틱 인트로 영상(0원 자체 제작: 기존 AIReel 초상 5장 + 자체 합성 오디오) ──
     · 1280×720 · 30fps · 6.2s · H.264/AAC · 1.27MiB — three-kingdoms/assets/tk-five-tigers-intro.mp4
     · Pickle 미니앱(폴더에 mp4 업로드 불가)에서는 페이지에 내장된 data URI(window.__TKD_MEDIA_DATA__)를 사용
     · 로드 실패/재생 차단/시간 초과 시 기존 5인 점등 컷신으로 자동 폴백 */
  var VIDEO_SRC = './assets/tk-five-tigers-intro.mp4';
  var VIDEO_DATA_KEY = 'assets/tk-five-tigers-intro.mp4';
  var VIDEO_TIMEOUT_MS = 4000;
  var VIDEO_VOLUME = 0.4;

  /* ── [2027-01-02] ElevenLabs 보이스 레이어 (관우 · 컷신 내레이터) ────────────
     · Voice: elevenlabs.io (ElevenLabs Free 플랜 음성 — 출처 표기)
     · 관우   assets/audio/vo_guanyu_eleven.mp3   "오호대장군의 이름으로, 단칼에 결판을 내리라!" (3.32초)
         → 관우 출전(전투 시작) · 오호대장군 결성 컷신 최종 시트 · 관우 전법/필살 컷인
     · 내레이터 assets/audio/vo_cutscene_eleven.mp3 "마침내 다섯 호랑이가 한자리에 모였으니, 천하가 진동하리라!" (4.60초)
         → 오호대장군 결성 컷신 시작 (컷신 영상은 무음 자동재생 · 영상 소리를 켜면 내레이터 정지)
     · 게임 오디오 설정(tkd-audio-v1: sound · voiceVolume) 연동 · 단일 채널 1회 재생 · 재생 중 BGM 자동 덕킹
     · 기존 효과음·장수 보이스 샘플(vo_ult1/2 · vo_cry1/2)과 겹치지 않도록 재생 직전 기존 보이스를 정지한다. */
  var VOICE_SOURCES = {
    guanyu: './assets/audio/vo_guanyu_eleven.mp3',
    cutscene: './assets/audio/vo_cutscene_eleven.mp3'
  };
  var VOICE_CREDIT = 'elevenlabs.io';
  var VOICE_GAP = { guanyu: 2500, cutscene: 1200 };
  var voice = { el: null, key: '', src: '', playing: false, pending: '', startedAt: 0, watchdog: 0, last: null, count: 0, blocked: 0 };

  /* ── 1. 오호대장군 5인 (실제 번들 장수 ID·초상 경로와 1:1) ─────────────── */
  var TIGERS = [
    { id: 'guanyu',     name: '관우', hanja: '關羽', epithet: '五虎之首 · 武聖',   quote: '오호의 이름은 하루에 새겨지지 않는다.',        art: './assets/generals/guanyu.webp' },
    { id: 'zhangfei',   name: '장비', hanja: '張飛', epithet: '萬人之敵',          quote: '장비의 창은 오늘도 하늘을 찌른다!',            art: './assets/generals/zhangfei.webp' },
    { id: 'zhaoyun',    name: '조운', hanja: '趙雲', epithet: '一身是膽',          quote: '조운은 끝까지 주군 곁에 있겠다.',              art: './assets/generals/zhaoyun.webp' },
    { id: 'machao',     name: '마초', hanja: '馬超', epithet: '錦馬超',            quote: '서량의 철기 — 오호의 이름으로 달린다.',        art: './assets/generals/machao.webp' },
    { id: 'huangzhong', name: '황충', hanja: '黃忠', epithet: '老當益壯',          quote: '노장의 활은 아직 졌다고 말하지 않았다.',        art: './assets/generals/huangzhong.webp' }
  ];
  var TIGER_IDS = TIGERS.map(function (t) { return t.id; });
  var TIGER_BY_ID = {};
  for (var ti = 0; ti < TIGERS.length; ti++) TIGER_BY_ID[TIGERS[ti].id] = TIGERS[ti];

  /* ── 2. 시너지 수치 (한 곳에서만 정의 · 중복 적용 방지) ───────────────────
     기존 번들의 인연 '오호대장군'(2인 이상 출전 · 공격 +10% · 최대 체력 +8%)은 그대로 두고,
     '결성(5인 보유)' 전용 추가분만 이 레이어가 적용한다.
       · 결성 상시        : 아군 전원 공격 +4%
       · 오호 2인 출전     : 오호 장수 치명타 +3%p · 전법·필살 피해 +4%
       · 오호 3인 출전     : 오호 장수 공격 +4% 추가(결성 상시와 곱연산 → 총 ×1.0816)
                            · 치명타 +5%p(2인 +3%를 대체) · 전법·필살 피해 +8%      */
  var SYNERGY = {
    allAttackPct: 0.04,
    tier2: { critPct: 0.03, skillPct: 0.04 },
    tier3: { critPct: 0.05, skillPct: 0.08, tigerAttackPct: 0.04 }
  };

  /* ── 3. 이벤트 상태(별도 키) ─────────────────────────────────────────── */
  function freshState() { return { v: 1, formed: false, formedAt: 0, autoPlayed: false, plays: 0, skipped: false }; }
  var state = freshState();
  function loadState() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (!raw) return freshState();
      var o = JSON.parse(raw);
      if (!o || typeof o !== 'object') return freshState();
      var s = freshState();
      s.formed = !!o.formed; s.formedAt = Number(o.formedAt) || 0; s.autoPlayed = !!o.autoPlayed; s.plays = Math.max(0, Number(o.plays) || 0); s.skipped = !!o.skipped;
      return s;
    } catch (e) { return freshState(); }
  }
  function saveState() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* 저장 불가 환경 무해 */ }
  }
  state = loadState();

  /* ── 4. 유틸 ─────────────────────────────────────────────────────────── */
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function prefersReduced() {
    try { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; }
  }
  function pct(x) { return Math.round(x * 1000) / 10 + '%'; }

  /* ── 4-b. ElevenLabs 보이스 재생 (단일 채널 · 게임 설정 연동 · BGM 덕킹) ── */
  function audioSettings() {
    try { if (window.__tkdAudio && window.__tkdAudio.settings) return window.__tkdAudio.settings; } catch (e0) { }
    try { var raw = localStorage.getItem('tkd-audio-v1'); if (raw) return JSON.parse(raw); } catch (e1) { }
    return null;
  }
  function voiceAllowed() {
    var s = audioSettings();
    if (s) {
      if (s.sound === false) return false;
      if (typeof s.voiceVolume === 'number' && s.voiceVolume <= 0) return false;
    }
    return true;
  }
  function voiceLevel() {
    var s = audioSettings();
    var v = (s && typeof s.voiceVolume === 'number') ? s.voiceVolume : 80;
    return Math.max(0, Math.min(1, v / 100)) * 0.95;
  }
  var duckEl = null, duckPrev = 0;
  function duckBgmOn() {
    try {
      var A = window.__tkdAudio; if (!A || !A.active || !A.els) return;
      var el = A.els[A.active]; if (!el || duckEl) return;
      duckEl = el; duckPrev = el.volume;
      el.volume = Math.max(0, Math.min(1, duckPrev * 0.30));
    } catch (e0) { }
  }
  function duckBgmOff() {
    try {
      if (!duckEl) return;
      var A = window.__tkdAudio;
      if (A && A.els && A.els[A.active] === duckEl && typeof A.targetVolume === 'function') duckEl.volume = A.targetVolume();
      else duckEl.volume = duckPrev;
    } catch (e0) { }
    duckEl = null;
  }
  function clearVoiceWatchdog() { if (voice.watchdog) { try { clearTimeout(voice.watchdog); } catch (e0) { } voice.watchdog = 0; } }
  function endVoice(reason) {
    clearVoiceWatchdog();
    var was = voice.key;
    voice.playing = false;
    duckBgmOff();
    if (was) voice.last = { key: was, at: Date.now(), status: reason || 'ended' };
  }
  function armVoiceWatchdog(key) {
    clearVoiceWatchdog();
    var ms = 9000;
    try { var a = voice.el, d = a && a.duration; if (isFinite(d) && d > 0) ms = Math.max(1500, d * 1000 + 1200); } catch (e0) { }
    voice.watchdog = setTimeout(function () { if (voice.playing && voice.key === key) endVoice('timeout'); }, ms);
  }
  function silenceLegacyVoices() {
    /* 기존 __tkdAudio.voice() 샘플(vo_ult1/2 · vo_cry1/2)과 겹치지 않게 재생 중인 것을 정지 */
    try {
      var A = window.__tkdAudio; if (!A || !A.voices) return;
      for (var i = 0; i < A.voices.length; i++) { try { if (!A.voices[i].paused) { A.voices[i].pause(); A.voices[i].currentTime = 0; } } catch (e0) { } }
    } catch (e1) { }
  }
  function playVoice(key, opts) {
    opts = opts || {};
    if (!VOICE_SOURCES[key]) return false;
    if (!voiceAllowed()) return false;
    var now = Date.now();
    var gap = (typeof opts.gapMs === 'number') ? opts.gapMs : (VOICE_GAP[key] || 1500);
    if (!opts.force && voice.key === key && (now - voice.startedAt) < gap) return false;
    var el = voice.el;
    if (!el) {
      try { el = new Audio(); el.preload = 'auto'; el.setAttribute('playsinline', 'true'); el.style.display = 'none'; voice.el = el; } catch (e1) { return false; }
    }
    silenceLegacyVoices();
    try { if (!el.paused) el.pause(); } catch (e2) { }
    try { el.currentTime = 0; } catch (e3) { }
    var src = VOICE_SOURCES[key];
    if (voice.src !== src) { voice.src = src; el.src = src; }
    voice.key = key; voice.startedAt = now; voice.playing = false; voice.pending = '';
    try { el.volume = voiceLevel(); } catch (e4) { }
    clearVoiceWatchdog();
    el.onended = function () { if (voice.key === key) endVoice('ended'); };
    el.onerror = function () { if (voice.key === key) endVoice('error'); };
    duckBgmOn();
    var pr = null;
    try { pr = el.play(); } catch (e5) { endVoice('throw'); return false; }
    if (pr && typeof pr.then === 'function') {
      pr.then(function () {
        if (voice.key !== key) return;
        voice.playing = true; voice.pending = ''; voice.count += 1;
        armVoiceWatchdog(key);
      }).catch(function () {
        /* 자동재생 차단 → 다음 사용자 클릭/키 입력에서 재시도 */
        if (voice.key !== key) return;
        voice.playing = false; voice.pending = key; voice.blocked += 1;
        duckBgmOff();
      });
    } else {
      voice.playing = true; voice.count += 1;
      armVoiceWatchdog(key);
    }
    return true;
  }
  function stopVoice(reason) {
    clearVoiceWatchdog();
    voice.playing = false; voice.pending = '';
    if (voice.el) { try { voice.el.pause(); } catch (e0) { } try { voice.el.currentTime = 0; } catch (e1) { } }
    duckBgmOff();
    if (voice.key) voice.last = { key: voice.key, at: Date.now(), status: reason || 'stopped' };
  }
  function retryPendingVoice() {
    if (!voice.pending) return;
    var k = voice.pending; voice.pending = '';
    playVoice(k, { force: true });
  }

  /* ── 5. 게임 세이브 읽기(읽기 전용) ──────────────────────────────────── */
  function readStoredSave() {
    try {
      for (var i = 0; i < SAVE_KEYS.length; i++) {
        var raw = localStorage.getItem(SAVE_KEYS[i]);
        if (!raw) continue;
        var s = JSON.parse(raw);
        if (s && typeof s === 'object' && s.owned && typeof s.owned === 'object') return s;
      }
    } catch (e) { /* 손상된 사본 무시 */ }
    return null;
  }
  /* React 상태(React 18 fiber)에서 현재 세이브 객체를 읽기만 한다 — 저장 직전(250ms 지연) 값까지 실시간 반영 */
  function readLiveSave() {
    try {
      var el = document.querySelector('[data-testid="save-status"], [data-testid="start-game"], [data-testid="battle-exit"], [data-testid="codex-back"], [data-testid="open-team-builder"], [data-testid="mode-story"], [data-testid="home-title"]');
      if (!el) return null;
      var key = null;
      try { key = Object.keys(el).find(function (k) { return k.indexOf('__reactFiber$') === 0; }); } catch (e0) { key = null; }
      if (!key) return null;
      var f = el[key], hops = 0;
      while (f && hops < 60) {
        var hk = f.memoizedState, i = 0;
        while (hk && i < 40) {
          var ms = hk.memoizedState;
          if (ms && typeof ms === 'object' && ms.owned && typeof ms.owned === 'object' && typeof ms.gold === 'number' && ms.story && typeof ms.story === 'object') return ms;
          hk = hk.next; i++;
        }
        f = f.return; hops++;
      }
    } catch (e) { /* fiber 접근 불가 시 저장 사본 사용 */ }
    return null;
  }
  function ownedCountOf(save) {
    if (!save || !save.owned) return 0;
    var n = 0;
    for (var i = 0; i < TIGER_IDS.length; i++) if (save.owned[TIGER_IDS[i]]) n++;
    return n;
  }
  function pickSave() {
    var live = readLiveSave(), stored = readStoredSave();
    if (live && stored && ownedCountOf(stored) > ownedCountOf(live)) return stored; /* 로드 직후 기본값 과도기 보정 */
    return live || stored;
  }

  var view = { count: 0, owned: [], missing: TIGERS.slice(), save: null, roster: [] };
  function refreshView() {
    var s = pickSave();
    var owned = [], missing = [];
    for (var i = 0; i < TIGERS.length; i++) {
      if (s && s.owned && s.owned[TIGERS[i].id]) owned.push(TIGERS[i]); else missing.push(TIGERS[i]);
    }
    view = { count: owned.length, owned: owned, missing: missing, save: s || null, roster: (s && Array.isArray(s.roster)) ? s.roster.slice(0, 3) : [] };
    return view;
  }
  function formedNow() { return !!state.formed && view.count >= TIGERS.length; }
  function deployedTigersNow() {
    var n = 0;
    for (var i = 0; i < view.roster.length; i++) if (TIGER_IDS.indexOf(view.roster[i]) >= 0) n++;
    return Math.min(3, n);
  }
  function synergyFor(formed, ownedCount, deployed) {
    var ok = !!formed && ownedCount >= 5;
    var tier = ok ? Math.min(3, Math.max(0, deployed || 0)) : 0;
    var out = {
      active: ok, tier: tier,
      allAttackPct: ok ? SYNERGY.allAttackPct : 0,
      tigerAttackMult: 1, tigerAttackPct: 0,
      critPct: ok && tier >= 3 ? SYNERGY.tier3.critPct : (ok && tier >= 2 ? SYNERGY.tier2.critPct : 0),
      skillPct: ok && tier >= 3 ? SYNERGY.tier3.skillPct : (ok && tier >= 2 ? SYNERGY.tier2.skillPct : 0)
    };
    if (ok) {
      var m = 1 + SYNERGY.allAttackPct;
      if (tier >= 3) m *= 1 + SYNERGY.tier3.tigerAttackPct;
      out.tigerAttackMult = Math.round(m * 10000) / 10000;
      out.tigerAttackPct = Math.round((m - 1) * 1000) / 10 / 100;
      out.tigerAttackPctDisplay = Math.round((m - 1) * 10000) / 100; /* % 단위 */
    }
    return out;
  }

  /* ── 6. 좌측 고정 버튼 (진행도 X/5 · 결성 상태) ──────────────────────── */
  var btnEl = null, bannerEl = null, ribbonEl = null, panelEl = null, lastUIKey = '';
  function ensureBtn() {
    if (btnEl && document.body.contains(btnEl)) return btnEl;
    btnEl = document.getElementById('tkd-ft-btn');
    if (!btnEl) {
      btnEl = document.createElement('button');
      btnEl.type = 'button'; btnEl.id = 'tkd-ft-btn';
      btnEl.innerHTML = '<span class="tkd-ftb-seal">虎</span><span class="tkd-ftb-label">오호</span><span class="tkd-ftb-count">0/5</span>';
      btnEl.addEventListener('click', function (ev) { ev.preventDefault(); ev.stopPropagation(); openPanel(); });
      document.body.appendChild(btnEl);
    }
    return btnEl;
  }
  function updateBtn(inBattle) {
    ensureBtn();
    if (inBattle) { btnEl.classList.add('tkd-ft-hidden'); return; }
    btnEl.classList.remove('tkd-ft-hidden');
    var ok = formedNow();
    btnEl.classList.toggle('is-formed', ok);
    var label = btnEl.querySelector('.tkd-ftb-label');
    var cnt = btnEl.querySelector('.tkd-ftb-count');
    if (label) label.textContent = ok ? '오호결성' : '오호';
    if (cnt) cnt.textContent = ok ? '5/5' : view.count + '/5';
    btnEl.setAttribute('aria-label', '오호대장군 이벤트 — 결성 진행도 ' + view.count + '/5' + (ok ? ' · 결성 완료' : ''));
    btnEl.title = '오호대장군(五虎大將軍) 결성 진행도 ' + view.count + ' / 5' + (ok ? ' · 결성 완료' : '');
  }

  /* ── 7. 홈 화면 이벤트 배너 ──────────────────────────────────────────── */
  var HOME_HTML_KEY = '';
  function updateHomeBanner() {
    var anchor = document.querySelector('[data-testid="open-team-builder"]');
    var sec = anchor && anchor.closest ? anchor.closest('section') : null;
    if (!sec || !sec.parentElement) { bannerEl = null; return; }
    if (bannerEl && !document.body.contains(bannerEl)) bannerEl = null;
    if (!bannerEl) {
      bannerEl = document.createElement('button');
      bannerEl.type = 'button'; bannerEl.id = 'tkd-ft-home';
      bannerEl.addEventListener('click', function (ev) { ev.preventDefault(); ev.stopPropagation(); openPanel(); });
      try { sec.parentElement.insertBefore(bannerEl, sec.nextSibling); } catch (e) { bannerEl = null; return; }
      HOME_HTML_KEY = ''; /* 새로 붙일 때는 내용을 다시 채운다 */
    }
    var ok = formedNow();
    var key = view.count + '|' + (ok ? 1 : 0) + '|' + view.owned.map(function (t) { return t.id; }).join(',');
    if (key === HOME_HTML_KEY) return;
    HOME_HTML_KEY = key;
    bannerEl.classList.toggle('is-formed', ok);
    var sub;
    if (ok) sub = '칭호 「오호대장군」 · 오호 전열 시너지 해금 — 결성 컷신 다시보기';
    else if (view.count === 0) sub = '관우·장비·조운·마초·황충 — 다섯 장수를 모으면 결성 컷신이 열립니다.';
    else sub = '보유: ' + view.owned.map(function (t) { return t.name; }).join('·') + '　·　남은 장수: ' + view.missing.map(function (t) { return t.name; }).join(', ');
    bannerEl.innerHTML =
      '<span class="tkd-fth-seal">虎</span>' +
      '<span class="tkd-fth-body">' +
        '<span class="tkd-fth-kicker">SPECIAL EVENT · 五虎大將軍</span>' +
        '<span class="tkd-fth-title">' + (ok ? '오호대장군 결성 완료' : '오호대장군 결성') + '<span class="tkd-fth-count">' + (ok ? '5 / 5' : '진행도 ' + view.count + ' / 5') + '</span></span>' +
        '<span class="tkd-fth-bar"><i style="width:' + Math.round(view.count / TIGERS.length * 100) + '%"></i></span>' +
        '<span class="tkd-fth-sub">' + esc(sub) + '</span>' +
      '</span>' +
      '<span class="tkd-fth-go">' + (ok ? '다시보기 ▸' : '이벤트 ▸') + '</span>';
  }

  /* ── 8. 도감 진행도 리본 · 카드 배지 ─────────────────────────────────── */
  var RIBBON_KEY = '';
  function updateCodexRibbon() {
    var back = document.querySelector('[data-testid="codex-back"]');
    var header = back && back.closest ? back.closest('header') : null;
    if (!header || !header.parentElement) { ribbonEl = null; return; }
    if (ribbonEl && !document.body.contains(ribbonEl)) ribbonEl = null;
    if (!ribbonEl) {
      ribbonEl = document.createElement('div');
      ribbonEl.id = 'tkd-ft-codex'; ribbonEl.setAttribute('role', 'button'); ribbonEl.setAttribute('tabindex', '0');
      ribbonEl.addEventListener('click', function (ev) { ev.preventDefault(); ev.stopPropagation(); openPanel(); });
      ribbonEl.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); openPanel(); } });
      try { header.parentElement.insertBefore(ribbonEl, header.nextSibling); } catch (e) { ribbonEl = null; return; }
      RIBBON_KEY = ''; /* 새로 붙일 때는 내용을 다시 채운다 */
    }
    var ok = formedNow();
    var key = view.count + '|' + (ok ? 1 : 0);
    if (key === RIBBON_KEY) return;
    RIBBON_KEY = key;
    ribbonEl.classList.toggle('is-formed', ok);
    var chips = '';
    for (var i = 0; i < TIGERS.length; i++) {
      var on = !!(view.save && view.save.owned && view.save.owned[TIGERS[i].id]);
      chips += '<span class="' + (on ? 'is-on' : '') + '">' + esc(TIGERS[i].name) + '</span>';
    }
    ribbonEl.innerHTML =
      '<span class="tkd-ftc2-seal">虎</span>' +
      '<span class="tkd-ftc2-body">' +
        '<span class="tkd-ftc2-t">五虎大將軍 · 오호대장군 결성 진행도 <b>' + view.count + ' / 5</b>' + (ok ? ' · 결성 완료' : '') + '</span>' +
        '<span class="tkd-ftc2-names">' + chips + '</span>' +
      '</span>' +
      '<span class="tkd-ftc2-go">이벤트 ▸</span>';
  }
  function updateCodexBadges() {
    var cards = document.querySelectorAll('[data-testid^="codex-card-"]');
    for (var i = 0; i < cards.length; i++) {
      var c = cards[i];
      var id = c.getAttribute('data-testid').slice(11);
      if (!TIGER_BY_ID[id]) continue;
      if (c.querySelector(':scope > .tkd-ft-cardbadge')) continue;
      var b = document.createElement('span');
      b.className = 'tkd-ft-cardbadge'; b.textContent = '虎';
      b.title = '오호대장군 — ' + TIGER_BY_ID[id].name + ' (' + TIGER_BY_ID[id].hanja + ')';
      b.setAttribute('aria-hidden', 'true');
      c.appendChild(b);
    }
  }

  /* ── 9. 이벤트 패널 ──────────────────────────────────────────────────── */
  var PANEL_KEY = '';
  function buildPanel() {
    panelEl = document.createElement('div');
    panelEl.id = 'tkd-ft-panel'; panelEl.className = 'tkd-ft-hidden';
    panelEl.setAttribute('role', 'dialog'); panelEl.setAttribute('aria-modal', 'true'); panelEl.setAttribute('aria-label', '오호대장군 결성 이벤트');
    panelEl.innerHTML =
      '<div class="tkd-ftp-box">' +
        '<div class="tkd-ftp-head">' +
          '<div><small>SPECIAL EVENT · 五虎大將軍</small><h3>오호대장군 결성<span>五虎大將軍</span></h3></div>' +
          '<button type="button" class="tkd-ftp-close" aria-label="닫기">✕</button>' +
        '</div>' +
        '<div class="tkd-ftp-scroll">' +
          '<div class="tkd-ftp-prog">' +
            '<div class="tkd-ftp-prog-l"><span>결성 조건 진행도</span><b id="tkd-ftp-num">0 / 5</b></div>' +
            '<div class="tkd-ftp-bar"><i id="tkd-ftp-fill" style="width:0%"></i></div>' +
            '<div class="tkd-ftp-state" id="tkd-ftp-state"></div>' +
          '</div>' +
          '<div class="tkd-ftp-cards" id="tkd-ftp-cards"></div>' +
          '<p class="tkd-ftp-desc">관우(關羽)·장비(張飛)·조운(趙雲)·마초(馬超)·황충(黃忠) — 촉한을 대표하는 다섯 호랑이. 다섯 장수를 모두 보유하면 <b>‘오호대장군’ 결성</b>이 발동하고, 전용 컷신과 칭호·시너지가 열립니다.</p>' +
          '<div class="tkd-ftp-syn" id="tkd-ftp-syn">' +
            '<div class="tkd-ftp-syn-t">오호대장군 결성 시너지 <small id="tkd-ftp-syn-chip">결성 시 해금</small></div>' +
            '<div class="tkd-ftp-tier" data-tier="0"><span class="tkd-ftt-req"><b>결성 상시</b>5인 보유</span><span class="tkd-ftt-fx">아군 전원 공격 +4%</span></div>' +
            '<div class="tkd-ftp-tier" data-tier="2"><span class="tkd-ftt-req"><b>2인 출전</b>오호 2인</span><span class="tkd-ftt-fx">오호 장수 치명타 +3%p · 전법·필살 피해 +4%</span></div>' +
            '<div class="tkd-ftp-tier" data-tier="3"><span class="tkd-ftt-req"><b>3인 출전</b>오호 3인</span><span class="tkd-ftt-fx">오호 장수 공격 +8.16% · 치명타 +5%p · 전법·필살 피해 +8%</span></div>' +
            '<p class="tkd-ftp-note">기존 인연 ‘오호대장군’(2인 이상 출전 · 공격 +10% · 최대 체력 +8%)은 그대로 유지되며, 위 시너지는 결성 이후에만 더해집니다. 전투당 1회만 적용(중복 없음).</p>' +
          '</div>' +
          '<p class="tkd-ftp-note">보유는 게임 세이브를 읽기만 해서 판정하며, 이벤트 기록은 별도 키 <b>tkd-five-tigers-v1</b>에만 저장됩니다. 장수는 상점·영입과 스테이지 해금으로 모을 수 있습니다.</p>' +
        '</div>' +
        '<div class="tkd-ftp-foot">' +
          '<button type="button" class="tkd-ftp-play" id="tkd-ftp-play">▶ 결성 컷신 미리보기 (체험)</button>' +
          '<div class="tkd-ftp-footnote">다섯 장수를 모두 보유하면 자동으로 결성 시네마틱(6초)이 1회 재생됩니다 · 언제든 다시보기·소리 토글·건너뛰기</div>' +
          '<div class="tkd-ftp-credit">Voice: ' + VOICE_CREDIT + '</div>' +
        '</div>' +
      '</div>';
    panelEl.addEventListener('click', function (ev) { ev.preventDefault(); ev.stopPropagation(); if (ev.target === panelEl) closePanel(); });
    panelEl.querySelector('.tkd-ftp-close').addEventListener('click', function (ev) { ev.preventDefault(); ev.stopPropagation(); closePanel(); });
    panelEl.querySelector('#tkd-ftp-play').addEventListener('click', function (ev) {
      ev.preventDefault(); ev.stopPropagation();
      var ok = formedNow();
      closePanel();
      openCutscene({ replay: ok, preview: !ok });
    });
    document.body.appendChild(panelEl);
  }
  function renderPanel(force) {
    if (!panelEl || panelEl.classList.contains('tkd-ft-hidden')) return;
    var ok = formedNow(), dep = deployedTigersNow();
    var key = view.count + '|' + (ok ? 1 : 0) + '|' + dep;
    if (!force && key === PANEL_KEY) return;
    PANEL_KEY = key;
    var num = panelEl.querySelector('#tkd-ftp-num'); if (num) num.textContent = view.count + ' / 5';
    var fill = panelEl.querySelector('#tkd-ftp-fill'); if (fill) fill.style.width = Math.round(view.count / TIGERS.length * 100) + '%';
    var st = panelEl.querySelector('#tkd-ftp-state');
    if (st) {
      st.classList.toggle('is-formed', ok);
      if (ok) st.textContent = '결성 완료 — 칭호 「오호대장군」 · 컷신 다시보기 가능 · ' + (dep >= 2 ? '오호 ' + dep + '인 출전 시너지 발동' : '오호 2인 이상 출전 시 추가 시너지 발동');
      else if (state.formed) st.textContent = '결성 기록 있음 — 현재 보유 ' + view.count + ' / 5 (5인 보유 시 시너지 활성)';
      else if (view.count === 0) st.textContent = '미결성 — 다섯 장수를 모두 모으면 자동으로 결성됩니다';
      else st.textContent = '미결성 — ' + view.missing.map(function (t) { return t.name; }).join(', ') + ' 보유 필요 (' + view.count + ' / 5)';
    }
    var cards = panelEl.querySelector('#tkd-ftp-cards');
    if (cards) {
      var h = '';
      for (var i = 0; i < TIGERS.length; i++) {
        var t = TIGERS[i], on = !!(view.save && view.save.owned && view.save.owned[t.id]);
        h += '<div class="tkd-ftp-card ' + (on ? 'is-on' : 'is-off') + '" data-id="' + t.id + '">' +
          '<div class="tkd-ftpc-art">' +
            '<img src="' + t.art + '" alt="' + esc(t.name) + '" draggable="false" loading="lazy">' +
            (on ? '<span class="tkd-ftpc-mark">虎</span>' : '<span class="tkd-ftpc-lock">미보유</span>') +
          '</div>' +
          '<div class="tkd-ftpc-name">' + esc(t.name) + '<small>' + esc(t.hanja) + ' · ' + esc(on ? '보유' : '미보유') + '</small></div>' +
        '</div>';
      }
      cards.innerHTML = h;
    }
    var syn = panelEl.querySelector('#tkd-ftp-syn');
    if (syn) {
      syn.classList.toggle('is-off', !ok);
      var chip = panelEl.querySelector('#tkd-ftp-syn-chip');
      if (chip) chip.textContent = ok ? '활성' : '결성 시 해금';
      var tiers = syn.querySelectorAll('.tkd-ftp-tier');
      for (var k = 0; k < tiers.length; k++) {
        var tr = Number(tiers[k].getAttribute('data-tier'));
        var onT = ok && (tr === 0 || dep >= tr);
        tiers[k].classList.toggle('is-on', onT);
      }
    }
    var play = panelEl.querySelector('#tkd-ftp-play');
    if (play) {
      play.classList.toggle('is-preview', !ok);
      play.textContent = ok ? '▶ 결성 컷신 다시보기' : '▶ 결성 컷신 미리보기 (체험)';
    }
  }
  function openPanel() {
    if (cut.el) return;
    if (!panelEl || !document.body.contains(panelEl)) buildPanel();
    PANEL_KEY = '';
    refreshView();
    panelEl.classList.remove('tkd-ft-hidden');
    renderPanel(true);
    try { panelEl.querySelector('.tkd-ftp-close').focus({ preventScroll: true }); } catch (e) { }
  }
  function closePanel() {
    if (panelEl) panelEl.classList.add('tkd-ft-hidden');
  }
  function isPanelOpen() { return !!(panelEl && !panelEl.classList.contains('tkd-ft-hidden')); }

  /* ── 10. 결성 컷신 ───────────────────────────────────────────────────── */
  var cut = { el: null, step: -1, timer: 0, final: false, skipped: false, mode: 'auto', count: 0,
    videoEl: null, videoMode: false, videoReady: false, videoFailed: false, videoTimer: 0, sound: false };
  function cardHtml(t, i) {
    return '<div class="tkd-ftc-card" data-id="' + t.id + '" data-i="' + i + '">' +
      '<div class="tkd-ftc-frame">' +
        '<img src="' + t.art + '" alt="' + esc(t.name) + ' 초상" draggable="false">' +
        '<span class="tkd-ftc-shine" aria-hidden="true"></span>' +
        '<span class="tkd-ftc-tiger" aria-hidden="true">虎</span>' +
      '</div>' +
      '<div class="tkd-ftc-meta">' +
        '<div class="tkd-ftc-name">' + esc(t.name) + '<small>' + esc(t.hanja) + '</small></div>' +
        '<div class="tkd-ftc-epi">' + esc(t.epithet) + '</div>' +
      '</div>' +
    '</div>';
  }
  function openCutscene(opts) {
    opts = opts || {};
    if (cut.el) return;
    closePanel();
    var reduced = prefersReduced();
    var cardsHtml = '';
    for (var i = 0; i < TIGERS.length; i++) cardsHtml += cardHtml(TIGERS[i], i);
    var dots = '';
    for (var j = 0; j < TIGERS.length; j++) dots += '<i></i>';
    var medals = '';
    for (var mm = 0; mm < TIGERS.length; mm++) medals += '<span class="tkd-ftc-medal"><img src="' + TIGERS[mm].art + '" alt="' + esc(TIGERS[mm].name) + '" draggable="false"><b>' + esc(TIGERS[mm].name) + '</b></span>';
    var embers = '';
    if (!reduced) {
      for (var k = 0; k < 16; k++) {
        var x = Math.round((k * 61 + 7) % 100), d = (k * 0.47 % 5).toFixed(2), tm = (4.6 + (k % 5) * 0.9).toFixed(2), sz = 3 + (k % 3), dx = ((k % 2 ? 1 : -1) * (14 + (k * 7) % 30));
        embers += '<i style="--x:' + x + '%;--d:' + d + 's;--t:' + tm + 's;--s:' + sz + 'px;--dx:' + dx + 'px"></i>';
      }
    }
    var root = document.createElement('div');
    root.id = 'tkd-ft-cut';
    root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', '오호대장군 결성 컷신');
    root.innerHTML =
      '<div class="tkd-ftc-ink" aria-hidden="true"></div>' +
      '<div class="tkd-ftc-rays" aria-hidden="true"></div>' +
      '<div class="tkd-ftc-wm" aria-hidden="true">虎</div>' +
      '<div class="tkd-ftc-embers" aria-hidden="true">' + embers + '</div>' +
      '<div class="tkd-ftc-top">' +
        '<div class="tkd-ftc-kicker">특별 이벤트 <b>五虎大將軍</b></div>' +
        '<div class="tkd-ftc-topbtns">' +
          '<button type="button" class="tkd-ftc-snd" data-act="sound" aria-pressed="false" aria-label="소리 켜기">🔇 소리 켜기</button>' +
          '<button type="button" class="tkd-ftc-skip" data-act="skip">건너뛰기 <kbd>Esc</kbd></button>' +
        '</div>' +
      '</div>' +
      '<div class="tkd-ftc-video" id="tkd-ftc-video" aria-hidden="true">' +
        '<div class="tkd-ftc-vframe"><video id="tkd-ftc-video-el" playsinline webkit-playsinline preload="auto" muted tabindex="-1" disablepictureinpicture></video></div>' +
      '</div>' +
      '<div class="tkd-ftc-stage">' +
        '<div class="tkd-ftc-head">' +
          '<div class="tkd-ftc-crest"><span class="tkd-ftc-crest-seal">虎</span><span class="tkd-ftc-crest-tx">五虎大將軍</span></div>' +
          '<div class="tkd-ftc-sub">촉한의 다섯 호랑이 — 관우 · 장비 · 조운 · 마초 · 황충</div>' +
        '</div>' +
        '<div class="tkd-ftc-cards">' + cardsHtml + '</div>' +
        '<div class="tkd-ftc-quote" id="tkd-ftc-quote" aria-live="polite"></div>' +
        '<div class="tkd-ftc-steps" aria-hidden="true">' + dots + '</div>' +
      '</div>' +
      '<div class="tkd-ftc-final">' +
        '<div class="tkd-ftc-final-kicker">五 虎 大 將 軍</div>' +
        '<div class="tkd-ftc-title">오호대장군 결성!</div>' +
        '<div class="tkd-ftc-title-hanja">五虎大將軍</div>' +
        '<div class="tkd-ftc-medals">' + medals + '</div>' +
        '<div class="tkd-ftc-stamp">五虎</div>' +
        '<div class="tkd-ftc-award">' +
          '<div class="tkd-ftc-award-l">칭호 <b>「오호대장군」</b> 획득 · 도감 배지 <b>五虎</b> 등록</div>' +
          '<div class="tkd-ftc-award-s">결성 시너지 해금 —<br>결성 상시 · 아군 전원 공격 +4%<br>오호 2인 출전 · 오호 치명타 +3%p · 전법·필살 피해 +4%<br>오호 3인 출전 · 오호 공격 +8.16% · 치명타 +5%p · 전법·필살 피해 +8%</div>' +
        '</div>' +
        '<button type="button" class="tkd-ftc-done" data-act="done">닫기</button>' +
      '</div>' +
      '<div class="tkd-ftc-credit" aria-hidden="true">Voice: ' + VOICE_CREDIT + '</div>' +
      '<div class="tkd-ftc-foot" id="tkd-ftc-foot">클릭 또는 Enter — 다음 · Esc — 건너뛰기</div>';
    document.body.appendChild(root);
    cut.el = root; cut.step = -1; cut.final = false; cut.skipped = false; cut.count = 0;
    cut.mode = opts.auto ? 'auto' : (opts.replay ? 'replay' : 'preview');
    root.addEventListener('click', onCutClick);
    var skipBtn = root.querySelector('.tkd-ftc-skip');
    if (skipBtn) skipBtn.addEventListener('click', function (ev) { ev.preventDefault(); ev.stopPropagation(); if (cut.final) closeCut(); else finishCut(); });
    var doneBtn = root.querySelector('.tkd-ftc-done');
    if (doneBtn) doneBtn.addEventListener('click', function (ev) { ev.preventDefault(); ev.stopPropagation(); closeCut(); });
    document.addEventListener('keydown', onCutKey, true);
    var sndBtn = root.querySelector('.tkd-ftc-snd');
    if (sndBtn) sndBtn.addEventListener('click', function (ev) { ev.preventDefault(); ev.stopPropagation(); toggleCutSound(); });
    if (reduced) finishCut();
    else {
      /* [2027-01-02] 컷신 내레이터(ElevenLabs) — 영상은 무음 자동재생이라 겹치지 않는다.
         영상 소리를 켜면 toggleCutSound 가 내레이터를 멈추고, 영상 종료·폴백 뒤 최종 시트에서 관우 보이스가 이어진다. */
      playVoice('cutscene', { gapMs: 1200 });
      if (opts.noVideo) { root.classList.add('is-fallback'); nextStep(); }
      else { root.classList.add('is-vwait'); startIntroVideo(); }
    }
  }

  /* ── 10-b. 시네마틱 인트로 영상 재생 · 소리 토글 · 폴백 ──────────────── */
  function videoSrc() {
    try {
      var tbl = window.__TKD_MEDIA_DATA__;
      if (tbl && typeof tbl === 'object' && tbl[VIDEO_DATA_KEY]) return tbl[VIDEO_DATA_KEY];
    } catch (e) { }
    return VIDEO_SRC;
  }
  function setSoundLabel(on) {
    if (!cut.el) return;
    var b = cut.el.querySelector('.tkd-ftc-snd');
    if (!b) return;
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    b.setAttribute('aria-label', on ? '소리 끄기' : '소리 켜기');
    b.innerHTML = on ? '🔊 소리 켜짐' : '🔇 소리 켜기';
    b.classList.toggle('is-on', !!on);
  }
  function cutFoot(text) { if (!cut.el) return; var f = cut.el.querySelector('#tkd-ftc-foot'); if (f) f.textContent = text; }
  function toggleCutSound() {
    if (!cut.el || !cut.videoEl) return;
    cut.sound = !cut.sound;
    try { cut.videoEl.muted = !cut.sound; cut.videoEl.volume = VIDEO_VOLUME; } catch (e) { }
    if (cut.sound && voice.key === 'cutscene') stopVoice('video-sound-on');   /* 영상 사운드와 내레이터 겹침 방지 */
    setSoundLabel(cut.sound);
    if (cut.videoMode && !cut.final) cutFoot((cut.sound ? '🔊 소리 켜짐 · 볼륨 ' + Math.round(VIDEO_VOLUME * 100) + '%' : '🔇 무음') + ' · 건너뛰기 — Esc');
    if (cut.sound && cut.videoEl.paused && !cut.final && !cut.videoEl.ended) { try { var p = cut.videoEl.play(); if (p && p.catch) p.catch(function () { }); } catch (e1) { } }
  }
  function startIntroVideo() {
    if (!cut.el) return;
    var v = cut.el.querySelector('#tkd-ftc-video-el');
    if (!v) { videoFallback(); return; }
    cut.videoEl = v; cut.videoMode = false; cut.videoReady = false; cut.videoFailed = false; cut.sound = false;
    v.muted = true; v.volume = VIDEO_VOLUME;
    v.addEventListener('playing', onVideoPlaying);
    v.addEventListener('timeupdate', onVideoPlaying);
    v.addEventListener('ended', onVideoEnded);
    v.addEventListener('error', onVideoError);
    try { v.src = videoSrc(); v.load(); } catch (e) { }
    var p = null;
    try { p = v.play(); } catch (e1) { p = null; }
    if (p && typeof p.catch === 'function') p.catch(function () { /* 자동재생 차단 → 타임아웃 폴백이 처리 */ });
    clearTimeout(cut.videoTimer);
    cut.videoTimer = setTimeout(function () { if (cut.el && !cut.videoReady && !cut.final) videoFallback(); }, VIDEO_TIMEOUT_MS);
    cutFoot('시네마틱 인트로 준비 중… · Esc — 건너뛰기');
  }
  function onVideoPlaying() {
    if (!cut.el || !cut.videoEl || cut.final) return;
    var v = cut.videoEl;
    if (cut.videoMode) return;
    if (!(v.currentTime > 0.01 || (v.readyState >= 2 && !v.paused))) return;
    cut.videoReady = true;
    clearTimeout(cut.videoTimer);
    cut.videoMode = true;
    cut.el.classList.remove('is-vwait');
    cut.el.classList.add('is-video');
    setSoundLabel(!!cut.sound);
    cutFoot('🔇 무음 · 소리 켜기 가능 · 건너뛰기 — Esc');
  }
  function onVideoEnded() {
    if (!cut.el || !cut.videoEl || cut.final) return;
    if (!cut.videoMode) onVideoPlaying();
    finishCut();
  }
  function onVideoError() {
    if (!cut.el || cut.final) return;
    videoFallback();
  }
  function videoFallback() {
    if (!cut.el || cut.final) return;
    clearTimeout(cut.videoTimer);
    var wasMode = cut.videoMode;
    cut.videoFailed = true; cut.videoMode = false; cut.videoReady = false;
    cut.el.classList.remove('is-vwait', 'is-video');
    var v = cut.videoEl || cut.el.querySelector('#tkd-ftc-video-el');
    if (v) { try { v.pause(); } catch (e) { } try { v.removeAttribute('src'); v.load(); } catch (e1) { } }
    cut.videoEl = null;
    if (wasMode) {
      /* 영상 도중 오류 → 남은 모션 없이 기존 최종 시트로 */
      if (cut.step < TIGERS.length - 1) cut.skipped = true;
      finishCut();
    } else if (cut.step < 0 && !cut.final) {
      cutFoot('클릭 또는 Enter — 다음 · Esc — 건너뛰기');
      if (voice.key !== 'cutscene') playVoice('cutscene', { gapMs: 300 });   /* 영상 로드 실패 → 폴백 컷신에서도 내레이터 */
      nextStep();
    }
  }
  function setQuote(text, who) {
    if (!cut.el) return;
    var q = cut.el.querySelector('#tkd-ftc-quote');
    if (!q) return;
    q.classList.remove('is-in');
    q.innerHTML = '“' + esc(text) + '”<span class="tkd-ftc-who">— ' + esc(who) + '</span>';
    /* 애니메이션 재시작 */
    void q.offsetWidth;
    if (!prefersReduced()) q.classList.add('is-in');
  }
  function nextStep() {
    if (!cut.el || cut.final) return;
    clearTimeout(cut.timer);
    cut.step += 1;
    if (cut.step < TIGERS.length) {
      var t = TIGERS[cut.step];
      var card = cut.el.querySelector('.tkd-ftc-card[data-id="' + t.id + '"]');
      if (card) card.classList.add('is-lit');
      var dots = cut.el.querySelectorAll('.tkd-ftc-steps i');
      if (dots[cut.step]) dots[cut.step].classList.add('is-on');
      setQuote(t.quote, t.name + ' ' + t.hanja);
      cut.count += 1;
      cut.timer = setTimeout(nextStep, 1150);
    } else {
      finishCut();
    }
  }
  function finishCut() {
    if (!cut.el) return;
    clearTimeout(cut.timer);
    clearTimeout(cut.videoTimer);
    var videoNaturalEnd = !!(cut.videoMode && cut.videoEl && cut.videoEl.ended);
    if (cut.videoEl && cut.videoMode && !cut.final) { try { cut.videoEl.pause(); } catch (e) { } }
    if (!videoNaturalEnd && cut.step < TIGERS.length - 1 && !prefersReduced()) cut.skipped = true;
    var cards = cut.el.querySelectorAll('.tkd-ftc-card');
    for (var i = 0; i < cards.length; i++) cards[i].classList.add('is-lit');
    var dots = cut.el.querySelectorAll('.tkd-ftc-steps i');
    for (var j = 0; j < dots.length; j++) dots[j].classList.add('is-on');
    cut.step = TIGERS.length;
    cut.final = true;
    cut.el.classList.add('is-final');
    var skip = cut.el.querySelector('.tkd-ftc-skip');
    if (skip) skip.innerHTML = '닫기 <kbd>Esc</kbd>';
    var foot = cut.el.querySelector('#tkd-ftc-foot');
    if (foot) foot.textContent = cut.mode === 'preview' ? '미리보기 — 실제 결성 기록과 시너지에는 영향이 없습니다 · 클릭 또는 Enter — 닫기' : '클릭 또는 Enter — 닫기';
    try { var dn = cut.el.querySelector('.tkd-ftc-done'); if (dn) dn.focus({ preventScroll: true }); } catch (e) { }
    /* [2027-01-02] 결성 선언 — 관우 보이스(ElevenLabs). 내레이터가 아직 재생 중이면 단일 채널이 자연스럽게 교체한다. */
    if (!prefersReduced()) playVoice('guanyu', { gapMs: 1500 });
  }
  function closeCut() {
    if (!cut.el) return;
    stopVoice('cutscene-close');
    clearTimeout(cut.timer);
    clearTimeout(cut.videoTimer);
    document.removeEventListener('keydown', onCutKey, true);
    if (cut.videoEl) { try { cut.videoEl.pause(); } catch (e0) { } try { cut.videoEl.removeAttribute('src'); cut.videoEl.load(); } catch (e1) { } }
    cut.videoEl = null; cut.videoMode = false; cut.videoReady = false; cut.videoTimer = 0; cut.sound = false;
    var el = cut.el;
    cut.el = null;
    try { el.remove(); } catch (e) { }
    state.plays = (state.plays || 0) + 1;
    if (cut.skipped) state.skipped = true;
    saveState();
    cut.final = false; cut.step = -1;
    refreshView();
  }
  function onCutClick(ev) {
    if (!cut.el) return;
    var t = ev.target;
    if (t && t.closest && t.closest('.tkd-ftc-skip, .tkd-ftc-done, .tkd-ftc-snd')) return;
    if (cut.videoMode && !cut.final) return;   /* 시네마틱 재생 중 클릭은 건너뛰지 않음 — 건너뛰기 버튼·Esc만 */
    ev.preventDefault(); ev.stopPropagation();
    if (cut.final) closeCut(); else nextStep();
  }
  function onCutKey(ev) {
    if (!cut.el) {
      if (ev.key === 'Escape' && isPanelOpen()) { ev.preventDefault(); ev.stopPropagation(); closePanel(); }
      return;
    }
    if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); if (cut.final) closeCut(); else finishCut(); }
    else if (ev.key === 'Enter' || ev.key === ' ' || ev.key === 'ArrowRight') { ev.preventDefault(); ev.stopPropagation(); if (cut.final) closeCut(); else if (cut.videoMode) finishCut(); else nextStep(); }
  }
  function hasVisibleDialog() {
    var dlgs = document.querySelectorAll('[role="dialog"]');
    for (var i = 0; i < dlgs.length; i++) {
      var d = dlgs[i];
      if (d.id === 'tkd-ft-cut' || d.id === 'tkd-ft-panel') continue;
      try {
        var cs = window.getComputedStyle(d);
        if (cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0') continue;
      } catch (e0) { }
      if (d.offsetWidth === 0 && d.offsetHeight === 0) continue; /* 숨겨 둔 스토리 컷신(#jgs-cut.jgs-hidden) 제외 */
      return true;
    }
    return false;
  }
  function canAutoCutscene() {
    if (cut.el || isPanelOpen()) return false;
    if (document.visibilityState === 'hidden') return false;
    if (document.querySelector('[data-testid="battle-exit"]')) return false;        /* 전투 중 아님 */
    if (document.querySelector('[data-testid="start-game"]')) return false;         /* 타이틀 화면(전장으로 누르기 전)에서는 띄우지 않음 */
    if (!document.querySelector('[data-testid="open-team-builder"]')) return false; /* 홈(출전 진형) 화면에서만 자동 재생 — 로딩/다른 화면과 겹침 방지 */
    if (hasVisibleDialog()) return false;                                            /* 다른 모달(편성·도감 상세·영입 등) 아님 */
    try {
      if (window.JuGuStory && typeof window.JuGuStory.state === 'function') {
        var jst = window.JuGuStory.state();
        if (jst && jst.seen && jst.seen.indexOf('sc_intro') < 0) return false;          /* 첫 프롤로그 컷신과 겹치지 않게 */
      }
    } catch (e3) { }
    if (window.JuGuStory && typeof window.JuGuStory.isOpen === 'function' && window.JuGuStory.isOpen()) return false; /* 스토리 컷신/로그 아님 */
    if (document.getElementById('rtk-cutin')) return false;                          /* 전투 컷인 아님 */
    var camp = document.getElementById('tkd-camp-panel');
    if (camp && !camp.classList.contains('tkd-hidden')) return false;
    return true;
  }

  /* ── 11. 전투 시너지 (window.__tkdBattle.engine) ──────────────────────── */
  var bt = { engine: null, info: null };
  function synergySummary(info) {
    var s = '아군 전원 공격 +' + pct(SYNERGY.allAttackPct);
    if (info.tier >= 2) s += ' · 오호 ' + info.tier + '인 출전: 오호 장수 치명타 +' + (info.critPct * 100) + '%p · 전법·필살 피해 +' + Math.round(info.skillPct * 100) + '%';
    if (info.tier >= 3) s += ' · 오호 공격 +' + info.tigerAtkPctDisplay + '%';
    if (info.tier < 2) s += ' · 오호 2인 이상 출전 시 추가 시너지';
    return s;
  }
  function attachBattle(engine) {
    if (!engine) return;
    if (engine.__fiveTigers) { bt.info = engine.__fiveTigers; return; }
    refreshView();
    var ok = formedNow();
    var info = {
      active: !!ok, formed: !!state.formed, ownedCount: view.count, tier: 0,
      allAttackPct: 0, critPct: 0, skillPct: 0, tigerAttackMult: 1, tigerAtkPctDisplay: 0,
      units: [], skillLog: [], skillMult: 1, wrapped: false, at: Date.now()
    };
    if (ok) {
      var tigers = [], i;
      for (i = 0; i < engine.player.length; i++) if (TIGER_BY_ID[engine.player[i].id]) tigers.push(engine.player[i]);
      var tier = Math.min(3, tigers.length);
      var syn = synergyFor(true, 5, tier);
      info.tier = tier;
      info.allAttackPct = syn.allAttackPct;
      info.critPct = syn.critPct;
      info.skillPct = syn.skillPct;
      info.tigerAttackMult = syn.tigerAttackMult;
      info.tigerAtkPctDisplay = syn.tigerAttackPctDisplay || 0;
      for (i = 0; i < engine.player.length; i++) {
        var u = engine.player[i];
        var isTiger = !!TIGER_BY_ID[u.id];
        var baseAtk = u.attack, baseCrit = u.critRate;
        var mult = 1 + syn.allAttackPct;
        if (isTiger && tier >= 3) mult *= 1 + SYNERGY.tier3.tigerAttackPct;
        u.attack = Math.round(baseAtk * mult);
        if (isTiger && tier >= 2) u.critRate = clamp(baseCrit + syn.critPct, 0, 0.95);
        info.units.push({ id: u.id, name: u.name, side: u.side, tiger: isTiger, baseAttack: baseAtk, attack: u.attack, attackMult: Math.round(mult * 10000) / 10000, baseCrit: Math.round(baseCrit * 10000) / 10000, crit: Math.round(u.critRate * 10000) / 10000 });
      }
      /* 전법·필살 피해 보정 — 실행 직전에 공격/전략공격을 곱했다가 직후 원복(rtk11 레이어의 pre/postBuff와 충돌 없음) */
      if (tier >= 2 && info.skillPct > 0) {
        var inner = engine.executeAction;
        info.skillMult = 1 + info.skillPct;
        engine.executeAction = function (unit, action) {
          if (unit && unit.side === 'PLAYER' && TIGER_BY_ID[unit.id] && action && (action.kind === 'SKILL' || action.kind === 'ULTIMATE')) {
            var a0 = unit.attack, m0 = unit.magicAttack, k = 1 + info.skillPct;
            var a1 = Math.round(a0 * k), m1 = Math.round(m0 * k);
            try { info.skillLog.push({ kind: action.kind, id: unit.id, before: a0, boosted: a1, beforeMagic: m0, boostedMagic: m1, mult: Math.round(k * 1000) / 1000 }); } catch (e0) { }
            unit.attack = a1; unit.magicAttack = m1;
            try { return inner.call(engine, unit, action); } finally { unit.attack = a0; unit.magicAttack = m0; }
          }
          return inner.call(engine, unit, action);
        };
        info.wrapped = true;
      }
      try { engine.logLine('【五虎大將軍】 오호대장군 결성 시너지 — ' + synergySummary(info)); } catch (e1) { }
      try {
        if (window.RTK11 && typeof window.RTK11.cutin === 'function') {
          var shortSub = tier >= 3 ? '아군 공격 +4% · 오호 치명타 +5%p · 전법·필살 +8%' : (tier >= 2 ? '아군 공격 +4% · 오호 치명타 +3%p · 전법·필살 +4%' : '아군 전원 공격 +4%');
          window.RTK11.cutin({ kind: '결성', seal: '虎', name: '오호대장군', unit: { id: 'guanyu', name: '관우', data: { hanja: '五虎大將軍' } }, sub: '시너지 — ' + shortSub, ms: 1500, tone: 'skill' });
        }
      } catch (e2) { }
    }
    engine.__fiveTigers = info;
    bt.info = info;
    /* [2027-01-02] 관우 출전 보이스(ElevenLabs) — 관우가 출전 명단에 있으면 전투 시작 시 1회 */
    try {
      var guanyuOut = false;
      for (var gi = 0; gi < engine.player.length; gi++) if (engine.player[gi] && engine.player[gi].id === 'guanyu') { guanyuOut = true; break; }
      if (guanyuOut) {
        var engRef = engine;
        setTimeout(function () {
          try { if (bt.engine === engRef && window.__tkdBattle && window.__tkdBattle.engine === engRef) playVoice('guanyu', { gapMs: 3000 }); } catch (eG0) { }
        }, 900);
      }
    } catch (eG) { }
  }
  function updateBattleMarks() {
    /* 전투 HUD — 시너지가 활성일 때 출전 오호 장수 카드에 虎 표식 */
    if (!bt.info || !bt.info.active) return;
    for (var i = 0; i < TIGERS.length; i++) {
      var id = TIGERS[i].id;
      var anchor = document.querySelector('[data-unit-anchor="' + id + '"]');
      if (!anchor) continue;
      if (anchor.querySelector(':scope > .tkd-ft-mark')) continue;
      var m = document.createElement('span');
      m.className = 'tkd-ft-mark'; m.textContent = '虎';
      m.title = '오호대장군 시너지 — ' + TIGERS[i].name;
      m.setAttribute('aria-hidden', 'true');
      anchor.appendChild(m);
    }
  }
  function cleanupBattleMarks() {
    var ms = document.querySelectorAll('.tkd-ft-mark');
    for (var i = 0; i < ms.length; i++) { try { ms[i].remove(); } catch (e) { } }
  }
  function battleTick() {
    var t = window.__tkdBattle;
    if (t && t.engine) {
      if (bt.engine !== t.engine) { bt.engine = t.engine; attachBattle(t.engine); }
      updateBattleMarks();
    } else if (bt.engine) {
      bt.engine = null; bt.info = null; cleanupBattleMarks();
    }
  }

  /* ── 12. 메인 루프 ───────────────────────────────────────────────────── */
  function checkFormation() {
    if (view.count >= TIGERS.length && !state.formed) {
      state.formed = true; state.formedAt = Date.now();
      if (!state.autoPlayed && (cut.el || isPanelOpen())) state.autoPlayed = false;
      saveState();
    }
  }
  function tick() {
    try {
      if (!document.body) return;
      refreshView();
      checkFormation();
      if (state.formed && !state.autoPlayed && view.count >= TIGERS.length && canAutoCutscene()) {
        state.autoPlayed = true; saveState();
        openCutscene({ auto: true });
      }
      var inBattle = !!document.querySelector('[data-testid="battle-exit"]');
      updateBtn(inBattle);
      if (!inBattle) { updateHomeBanner(); updateCodexRibbon(); updateCodexBadges(); }
      else { HOME_HTML_KEY = ''; RIBBON_KEY = ''; }
      if (isPanelOpen()) renderPanel(false);
      battleTick();
    } catch (err) {
      try { console.warn('[FIVE_TIGERS] tick', err); } catch (e) { }
    }
  }

  /* ── 13. 공개 API (QA·디버그 겸용) ───────────────────────────────────── */
  window.FIVE_TIGERS = {
    version: VERSION,
    STORE_KEY: STORE_KEY,
    TIGERS: TIGERS,
    SYNERGY: SYNERGY,
    synergyFor: synergyFor,
    state: function () {
      refreshView();
      var ok = formedNow(), dep = deployedTigersNow();
      return {
        formed: !!state.formed, formedAt: state.formedAt || 0, autoPlayed: !!state.autoPlayed, plays: state.plays || 0, skipped: !!state.skipped,
        formedNow: ok, ownedCount: view.count, owned: view.owned.map(function (t) { return t.id; }), missing: view.missing.map(function (t) { return t.id; }),
        roster: view.roster.slice(), deployedTigers: dep, synergy: synergyFor(!!state.formed, view.count, dep)
      };
    },
    refresh: function () { refreshView(); return view.count; },
    openPanel: openPanel, closePanel: closePanel, isPanelOpen: isPanelOpen,
    openCutscene: openCutscene, replay: function () { openCutscene({ replay: true }); }, preview: function () { openCutscene({ preview: true }); },
    closeCutscene: closeCut, isCutOpen: function () { return !!cut.el; },
    cutState: function () {
      if (!cut.el) return null;
      var out = { mode: cut.mode, step: cut.step, final: cut.final, skipped: cut.skipped, lit: cut.el.querySelectorAll('.tkd-ftc-card.is-lit').length,
        videoMode: !!cut.videoMode, videoFailed: !!cut.videoFailed, sound: !!cut.sound, cls: cut.el.className,
        voice: { key: voice.key || null, playing: !!voice.playing, pending: voice.pending || null } };
      if (cut.videoEl) {
        var v = cut.videoEl;
        out.video = { t: Math.round(v.currentTime * 1000) / 1000, dur: v.duration || 0, paused: v.paused, ended: v.ended, muted: v.muted,
          volume: Math.round(v.volume * 100) / 100, readyState: v.readyState, w: v.videoWidth, h: v.videoHeight,
          srcKind: (v.currentSrc || '').indexOf('data:') === 0 ? 'data-uri' : 'file' };
      }
      return out;
    },
    VIDEO: { src: VIDEO_SRC, dataKey: VIDEO_DATA_KEY, volume: VIDEO_VOLUME, timeoutMs: VIDEO_TIMEOUT_MS },
    advance: function () { if (cut.el && !cut.final) { if (cut.videoMode) finishCut(); else nextStep(); } else if (cut.el) closeCut(); },
    getBattle: function () { return bt.info ? JSON.parse(JSON.stringify(bt.info)) : null; },
    /* [2027-01-02] 관우 전법·필살 컷인 → 보이스 (rtk11-engine.js 컷인에서 호출) */
    onUnitTactic: function (unitId, kind) {
      if (unitId === 'guanyu' && (kind === '전법' || kind === '필살')) playVoice('guanyu', { gapMs: 300 });
    },
    voice: {
      play: playVoice, stop: stopVoice, sources: VOICE_SOURCES, credit: VOICE_CREDIT,
      state: function () {
        var el = voice.el;
        return {
          key: voice.key || null, playing: !!voice.playing, pending: voice.pending || null, count: voice.count, blocked: voice.blocked,
          src: voice.src || null, allowed: voiceAllowed(), volume: voiceLevel(), last: voice.last || null,
          el: el ? { paused: !!el.paused, currentTime: Math.round((el.currentTime || 0) * 100) / 100, duration: el.duration || 0, readyState: el.readyState, volume: Math.round((el.volume || 0) * 100) / 100, srcKind: (el.currentSrc || el.src || '').indexOf('data:') === 0 ? 'data-uri' : 'file' } : null
        };
      }
    },
    resetStore: function () { state = freshState(); saveState(); }
  };

  /* ── 14. 시작 ────────────────────────────────────────────────────────── */
  function start() {
    refreshView();
    checkFormation();
    tick();
    setInterval(tick, 350);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) tick(); });
    /* 자동재생 차단으로 보류된 보이스는 다음 사용자 입력(클릭·터치·키)에서 재시도 */
    window.addEventListener('pointerdown', retryPendingVoice, true);
    window.addEventListener('keydown', retryPendingVoice, true);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
