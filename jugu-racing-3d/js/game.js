/* ══════════════════════════════════════════════════════════════════════════
   JuGu Racing 3D — 메인 런타임 (PHASE 6~10)
   ──────────────────────────────────────────────────────────────────────────
   · 모드 6종(그랑프리·타임어택·드리프트·랠리·프리 드라이브·AI 대전)
   · 차량 13종 / 트랙 5종 / AI 난이도 3단 / 세이브(localStorage)
   · 카메라 4종(3인칭 추적·범퍼·콕핏·리플레이) + 속도 FOV + 모션 블러 패스
   · 파티클(타이어 연기·먼지·물보라·비), Web Audio 절차 사운드
   · Mini3D Runtime 연동(자동 품질·컨텍스트 복구·2D 폴백) · HUD/터치/키보드
   ══════════════════════════════════════════════════════════════════════════ */
(function (root) {
  'use strict';
  var THREE = root.THREE;
  var P = root.JGRPhysics, Cars = root.JGRCars, Tracks = root.JGRTracks, AI = root.JGRAI, Audio = root.JGRAudio, FB = root.JGRFallback2D;
  var SAVE_KEY = 'jugu.racing3d.save.v1';
  var $ = function (id) { return document.getElementById(id); };
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }

  var MODES = [
    { id: 'grandprix', name: '그랑프리', ico: '🏆', desc: 'AI 5대와 3랩 경쟁', ai: 5, laps: 3, kind: 'race' },
    { id: 'timeattack', name: '타임어택', ico: '⏱️', desc: '혼자 달려 최고 랩타임 도전', ai: 0, laps: 3, kind: 'time' },
    { id: 'drift', name: '드리프트', ico: '💨', desc: '2랩 동안 드리프트 점수 획득', ai: 0, laps: 2, kind: 'drift' },
    { id: 'rally', name: '랠리', ico: '🏁', desc: '오프로드 트랙 2랩 · AI 3대', ai: 3, laps: 2, kind: 'race', track: 'offroad-rally' },
    { id: 'free', name: '프리 드라이브', ico: '🛣️', desc: '시간 제한 없는 자유 주행', ai: 0, laps: 0, kind: 'free' },
    { id: 'duel', name: 'AI 대전', ico: '⚔️', desc: '1:1 대결 — 난이도 선택', ai: 1, laps: 2, kind: 'race' }
  ];
  function modeById(id) { for (var i = 0; i < MODES.length; i++) if (MODES[i].id === id) return MODES[i]; return MODES[0]; }
  function presetOfTrack() { return (G.weather && G.weather.preset) || (G.save && G.save.settings && G.save.settings.weather) || 'golden'; }

  /* ── 레이스 보이스 (TTS MP3 · 음소거/사운드 설정 연동 · 자동재생 차단 가드) ── */
  var VOICE_CUES = { count3: './assets/voice/three.mp3', count2: './assets/voice/two.mp3', count1: './assets/voice/one.mp3', go: './assets/voice/go.mp3', final: './assets/voice/final.mp3', finish: './assets/voice/finish.mp3' };
  var VOICE = { el: {}, last: '', played: 0, blocked: 0, primed: false, err: '' };
  function voiceAllowed() { try { return !!(G.save && G.save.settings.sound) && !(Audio && Audio.muted); } catch (e) { return false; } }
  function primeVoice() {
    if (VOICE.primed || !voiceAllowed()) return;
    try {
      VOICE.primed = true;
      var el = new root.Audio(VOICE_CUES.go); el.preload = 'auto'; el.muted = true;
      var p = el.play();
      if (p && p.then) p.then(function () { try { el.pause(); el.currentTime = 0; el.muted = false; } catch (e) {} }).catch(function () { el.muted = false; });
      else { try { el.pause(); el.muted = false; } catch (e) {} }
      VOICE.el.go = el;
    } catch (e) {}
  }
  function playVoice(name) {
    if (!VOICE_CUES[name] || !voiceAllowed()) return false;
    try {
      var el = VOICE.el[name];
      if (!el) { el = new root.Audio(VOICE_CUES[name]); el.preload = 'auto'; VOICE.el[name] = el; }
      try { el.pause(); el.currentTime = 0; } catch (e0) {}
      el.muted = false; el.volume = 0.85;
      var p = el.play();
      VOICE.last = name; VOICE.played++;
      if (p && p.catch) p.catch(function (e) { VOICE.blocked++; VOICE.err = 'autoplay-blocked:' + name; });
      return true;
    } catch (e) { VOICE.err = String(e && e.message || e).slice(0, 80); return false; }
  }

  /* ── 세이브 ──────────────────────────────────────────────────────────── */
  function defaultSave() {
    return {
      v: 1, credits: 3000,
      unlocked: ['spark-rs', 'coupe-gt', 'sedan-e', 'suv-titan', 'rally-gravel', 'hatch-turbo', 'meshy-gt'],
      records: { bestLap: {}, topSpeed: 0, bestDrift: 0, wins: 0, races: 0, driftBest: {} },
      settings: { quality: 'auto', motionBlur: true, sound: true, manual: false, difficulty: 'medium', camera: 'chase', assist: true, weather: 'golden' },
      selected: { carId: 'spark-rs', trackId: 'city-circuit', mode: 'grandprix', colorIdx: 0, driverId: 'luna' }
    };
  }
  function loadSave() {
    try {
      var raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return defaultSave();
      var s = JSON.parse(raw), d = defaultSave();
      if (!s || typeof s !== 'object') return d;
      s.credits = Number(s.credits) || 0;
      s.unlocked = Array.isArray(s.unlocked) ? s.unlocked.filter(function (id) { return !!Cars.get(id) && Cars.get(id).id === id; }) : d.unlocked;
      for (var i = 0; i < d.unlocked.length; i++) if (s.unlocked.indexOf(d.unlocked[i]) < 0) s.unlocked.push(d.unlocked[i]);
      s.records = Object.assign({}, d.records, s.records || {});
      s.settings = Object.assign({}, d.settings, s.settings || {});
      if (s.settings.assist == null) s.settings.assist = true;
      s.selected = Object.assign({}, d.selected, s.selected || {});
      if (!Cars.get(s.selected.carId) || Cars.get(s.selected.carId).id !== s.selected.carId) s.selected.carId = d.selected.carId;
      if (!Tracks.get(s.selected.trackId) || Tracks.get(s.selected.trackId).id !== s.selected.trackId) s.selected.trackId = d.selected.trackId;
      if (!modeById(s.selected.mode) || modeById(s.selected.mode).id !== s.selected.mode) s.selected.mode = d.selected.mode;
      if (s.unlocked.indexOf(s.selected.carId) < 0) s.selected.carId = d.selected.carId;
      if (root.JGRDrivers && root.JGRDrivers.get) { var _dv = root.JGRDrivers.get(s.selected.driverId); if (!_dv || _dv.id !== s.selected.driverId) s.selected.driverId = d.selected.driverId; }
      else s.selected.driverId = d.selected.driverId;
      return s;
    } catch (e) { return defaultSave(); }
  }
  function saveGame() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(G.save)); } catch (e) {} }

  /* ── 게임 상태 ───────────────────────────────────────────────────────── */
  var G = {
    state: 'boot', renderMode: 'webgl', quality: 'high', budget: { dprCap: 2, particles: 500 },
    save: null, setup: null,
    renderer: null, rawRender: null, scene: null, camera: null, mini3d: null,
    track: null, world: null, racers: [], player: null,
    wheels: null, wheelDummy: null, wheelCap: 0,
    sun: null, hemi: null, rim: null, fill: null, rimBase: 0.6, fillBase: 0.3, envTex: null, fog: null,
    post: null, motion: false,
    particles: null, rain: null,
    camMode: 0, camKeys: ['chase', 'bumper', 'cockpit', 'replay'], camNames: ['추적', '범퍼', '콕핏', '리플레이'],
    camPos: new THREE.Vector3(), camLook: new THREE.Vector3(), camInit: false, camOrbit: 0, shake: 0,
    raceTime: 0, countdownT: 0, cdShown: -1, paused: false, stateTimer: 0,
    input: { left: false, right: false, up: false, down: false, hb: false, steer: 0, throttle: 0, brake: 0, handbrake: 0 },
    keys: {},
    hudT: 0, mapT: 0, fps: 0, fpsAcc: 0, fpsFrames: 0, lastT: 0, rafId: 0,
    msgT: 0, hudCache: {}, result: null, finishPending: 0,
    minimap: { ctx: null, path: null, scale: 1, ox: 0, oz: 0, w: 244 },
    crashCooldown: 0
  };
  root.__JUGU_RACING__ = G;

  /* ── 로비 UI ─────────────────────────────────────────────────────────── */
  function setupFromSave() {
    var s = G.save, mode = modeById(s.selected.mode);
    var trackId = mode.track ? mode.track : s.selected.trackId;
    if (mode.track === 'offroad-rally') trackId = 'offroad-rally';
    G.setup = {
      mode: mode.id, trackId: trackId, carId: s.selected.carId, colorIdx: s.selected.colorIdx || 0,
      difficulty: s.settings.difficulty || 'medium', manual: !!s.settings.manual, laps: mode.laps || 0
    };
  }
  function creditsText(n) { return '₡ ' + Number(n || 0).toLocaleString('ko-KR'); }
  function driverDef() {
    var id = (G.save && G.save.selected && G.save.selected.driverId) || 'luna';
    if (root.JGRDrivers && root.JGRDrivers.get) return root.JGRDrivers.get(id);
    return { id: 'luna', name: '루나', role: '스트리트 튜너', tag: '밸런스' };
  }
  function driverPortrait(id) { return './assets/drivers/' + id + '.webp'; }
  /* 드라이버 포트레이트 부드러운 페이드 교체(스테이지 카드·HUD) */
  function fadeSwapImg(img, src, alt) {
    if (!img) return;
    if (alt != null) img.alt = alt;
    if (img.getAttribute('src') === src) return;
    img.style.transition = 'opacity .16s ease';
    var tok = (img.__fadeTok || 0) + 1; img.__fadeTok = tok;
    img.style.opacity = '0';
    var done = function () { if (img.__fadeTok !== tok) return; requestAnimationFrame(function () { if (img.__fadeTok === tok) img.style.opacity = '1'; }); };
    img.onload = done;
    img.setAttribute('src', src);
    try { if (img.decode) img.decode().then(done).catch(function () { }); } catch (eD) { }
    if (img.complete && img.naturalWidth > 0) setTimeout(done, 24);
  }

  function renderLobby() {
    setupFromSave();
    var st = G.setup, mode = modeById(st.mode), track = Tracks.get(st.trackId), car = Cars.get(st.carId);
    $('credits').textContent = creditsText(G.save.credits);

    /* 모드 */
    $('modeGrid').innerHTML = MODES.map(function (m) {
      return '<button type="button" class="card-btn mode-card' + (m.id === st.mode ? ' on' : '') + '" data-mode="' + m.id + '">' +
        '<div class="ico">' + m.ico + '</div><div><div class="t">' + m.name + '</div><div class="s">' + m.desc + '</div></div></button>';
    }).join('');
    Array.prototype.forEach.call($('modeGrid').children, function (b) {
      b.addEventListener('click', function () { G.save.selected.mode = b.getAttribute('data-mode'); saveGame(); Audio.click(); renderLobby(); });
    });

    /* 트랙 (레이스 탭) */
    $('trackQuick').innerHTML = Tracks.DEFS.map(function (t) {
      var rec = G.save.records.bestLap[t.id];
      return '<button type="button" class="card-btn' + (t.id === st.trackId ? ' on' : '') + '" data-track="' + t.id + '">' +
        '<div class="t">' + t.name + '</div><div class="s">' + t.sub + '</div>' +
        '<div class="s" style="color:var(--gold);margin-top:4px">' + (rec ? 'BEST ' + fmtT(rec) : '기록 없음') + '</div>' +
        (st.mode === 'rally' && t.id !== 'offroad-rally' ? '<div class="badge env">랠리 모드는 오프로드 고정</div>' : '') + '</button>';
    }).join('');
    Array.prototype.forEach.call($('trackQuick').children, function (b) {
      b.addEventListener('click', function () {
        if (modeById(G.setup.mode).track) { toastLobby('랠리 모드는 오프로드 랠리 트랙 고정입니다'); return; }
        G.save.selected.trackId = b.getAttribute('data-track'); saveGame(); Audio.click(); renderLobby();
      });
    });

    /* 내 차량 요약 */
    var owned = G.save.unlocked.indexOf(car.id) >= 0;
    $('carQuick').innerHTML =
      '<div class="car-card on">' +
        '<div class="row1"><div><div class="nm">' + car.name + ' <span class="cat">· ' + car.cat + '</span></div>' +
        '<div style="margin-top:4px"><span class="badge ' + car.driveType.toLowerCase() + '">' + car.driveType + '</span> ' +
        '<span class="badge env">' + car.powerHp + ' hp</span> <span class="badge env">' + car.mass + ' kg</span></div></div>' +
        '<div class="swatch" style="background:' + car.colors[st.colorIdx % car.colors.length] + '"></div></div>' +
        statBars(car) +
        '<div class="color-row">' + car.colors.map(function (c, i) {
          return '<button type="button" class="color-dot' + (i === st.colorIdx ? ' on' : '') + '" data-ci="' + i + '" style="background:' + c + '" aria-label="색상 ' + (i + 1) + '"></button>';
        }).join('') + '</div>' +
      '</div>';
    Array.prototype.forEach.call($('carQuick').querySelectorAll('.color-dot'), function (b) {
      b.addEventListener('click', function () { G.save.selected.colorIdx = Number(b.getAttribute('data-ci')); saveGame(); renderLobby(); });
    });

    /* 설정 반영 */
    segSet('diffSeg', st.difficulty);
    segSet('transSeg', st.manual ? 'manual' : 'auto');
    $('soundToggle').classList.toggle('on', !!G.save.settings.sound);
    if ($('presetSeg')) segSet('presetSeg', (G.save.settings.weather && root.JGRFX && root.JGRFX.PRESETS[G.save.settings.weather]) ? G.save.settings.weather : 'golden');
    $('startSub').textContent = mode.name + ' · ' + track.name + ' · ' + car.name + (mode.laps ? ' · ' + mode.laps + '랩' : '');
    renderGarage(); renderTrackList(); renderRecords();
    segSet('qualitySeg', G.save.settings.quality || 'auto');
    $('motionToggle').classList.toggle('on', !!G.save.settings.motionBlur);
    var at = $('assistToggle'); if (at) at.classList.toggle('on', G.save.settings.assist !== false);
    /* 3D 쇼룸 스테이지 · 드라이버 카드 동기화 */
    updateStage(car, st);
    syncShowroom(car, st);
  }
  function updateStage(car, st) {
    var drv = driverDef();
    var sc = $('stageCar'), sp = $('stageSpec'), di = $('stageDriverImg'), dn = $('stageDriverName'), drl = $('stageDriverRole'), hint = $('stageHint');
    if (sc) sc.textContent = car.name + ' · ' + car.cat;
    if (sp) sp.textContent = car.driveType + ' · ' + car.powerHp + ' hp · ' + car.mass + ' kg';
    if (di) fadeSwapImg(di, driverPortrait(drv.id), drv.name);
    if (dn) dn.textContent = drv.name;
    if (drl) drl.textContent = drv.role + ' · ' + (drv.tag || '');
    if (hint) hint.textContent = (G.showroom ? '3D HYPER GARAGE' : 'SHOWROOM') + ' · ' + String(G.quality || '').toUpperCase();
  }
  function syncShowroom(car, st) {
    var stage = $('showStage');
    if (G.renderMode !== 'webgl' || !G.renderer || !root.JGRShowroom || !root.THREE) {
      if (stage) stage.classList.add('no3d');
      return;
    }
    if (!G.showroom) {
      try { G.showroom = root.JGRShowroom.create(root.THREE, G.renderer, { stageEl: stage, quality: G.quality }); }
      catch (eS) { G.showroom = null; try { console.warn('[racing] showroom 생성 실패', eS && eS.message); } catch (eS2) {} }
    }
    if (!G.showroom) { if (stage) stage.classList.add('no3d'); return; }
    if (stage) stage.classList.remove('no3d');
    var drv = driverDef();
    var ci = (st.colorIdx || 0) % car.colors.length;
    try {
      G.showroom.setQuality(G.quality || 'high');
      G.showroom.show({ def: car, colorHex: car.colors[ci], style: Cars.colorStyle ? Cars.colorStyle(car, ci) : null, driverId: drv.id });
      G.showroom.resize();
    } catch (eSh) { try { console.warn('[racing] showroom 갱신 실패', eSh && eSh.message); } catch (eSh2) {} }
    var hint = $('stageHint');
    if (hint) hint.textContent = '3D HYPER GARAGE · ' + String(G.quality || '').toUpperCase();
  }
  function statBars(car) {
    var p = clamp(car.powerHp / 700, 0.05, 1), w = clamp(1 - (car.mass - 900) / 1400, 0.1, 1), g = clamp((car.tire.grip * (car.muR != null ? 1 : 1)) - 0.7, 0.1, 0.5) * 2;
    return '<div class="stat-row"><span>출력</span><div class="bar gold"><i style="width:' + Math.round(p * 100) + '%"></i></div></div>' +
           '<div class="stat-row"><span>중량</span><div class="bar"><i style="width:' + Math.round(w * 100) + '%"></i></div></div>' +
           '<div class="stat-row"><span>그립</span><div class="bar"><i style="width:' + Math.round(g * 100) + '%"></i></div></div>';
  }
  function segSet(id, v) {
    var el = $(id); if (!el) return;
    Array.prototype.forEach.call(el.querySelectorAll('button'), function (b) { b.classList.toggle('on', b.getAttribute('data-v') === v); });
  }
  function renderGarage() {
    var st = G.setup;
    renderDrivers();
    $('garageGrid').innerHTML = Cars.DEFS.map(function (c) {
      var owned = G.save.unlocked.indexOf(c.id) >= 0;
      var on = c.id === st.carId;
      var canBuy = !owned && G.save.credits >= c.price;
      return '<div class="car-card' + (on ? ' on' : '') + (owned ? '' : ' locked') + '" data-car="' + c.id + '">' +
        '<div class="row1"><div><div class="nm">' + c.name + '</div><div class="cat">' + c.cat + '</div></div>' +
        '<div class="swatch" style="background:' + c.colors[0] + '"></div></div>' +
        '<div><span class="badge ' + c.driveType.toLowerCase() + '">' + c.driveType + '</span> <span class="badge env">' + c.powerHp + ' hp</span> <span class="badge env">' + c.mass + ' kg</span></div>' +
        statBars(c) +
        '<div class="foot">' + (owned ? '<span class="price owned">보유 중' + (on ? ' · 선택됨' : '') + '</span><button type="button" class="mini-btn' + (on ? '' : ' gold') + '" data-pick="' + c.id + '">' + (on ? '선택됨' : '선택') + '</button>'
          : '<span class="price">₡ ' + c.price.toLocaleString('ko-KR') + '</span><button type="button" class="mini-btn' + (canBuy ? ' gold' : '') + '" data-buy="' + c.id + '"' + (canBuy ? '' : ' disabled') + '>' + (canBuy ? '해금' : '크레딧 부족') + '</button>') +
        '</div></div>';
    }).join('');
    Array.prototype.forEach.call($('garageGrid').querySelectorAll('[data-pick]'), function (b) {
      b.addEventListener('click', function () {
        G.save.selected.carId = b.getAttribute('data-pick'); G.save.selected.colorIdx = 0; saveGame(); Audio.click(); renderLobby();
      });
    });
    Array.prototype.forEach.call($('garageGrid').querySelectorAll('[data-buy]'), function (b) {
      b.addEventListener('click', function () {
        var c = Cars.get(b.getAttribute('data-buy'));
        if (!c || G.save.credits < c.price || G.save.unlocked.indexOf(c.id) >= 0) return;
        G.save.credits -= c.price; G.save.unlocked.push(c.id); G.save.selected.carId = c.id; G.save.selected.colorIdx = 0; saveGame();
        Audio.beep(1040, 0.16, 0.25); renderLobby();
      });
    });
  }
  function renderDrivers() {
    var grid = $('driverGrid'); if (!grid) return;
    var cur = driverDef().id;
    var list = (root.JGRDrivers && root.JGRDrivers.DEFS) || [];
    grid.innerHTML = list.map(function (d) {
      return '<button type="button" class="driver-card' + (d.id === cur ? ' on' : '') + '" data-driver="' + d.id + '" aria-pressed="' + (d.id === cur ? 'true' : 'false') + '" style="--dacc:' + (d.accent || '#5b7cff') + ';--dacc2:' + (d.accent2 || '#cfe2ff') + '">' +
        '<span class="dc-photo"><img src="' + driverPortrait(d.id) + '" alt="' + d.name + '" loading="lazy" width="480" height="640"></span>' +
        '<span class="dc-tag">' + (d.tag || '') + '</span><span class="dc-pick" aria-hidden="true">✓</span>' +
        '<span class="dc-name">' + d.name + '</span><span class="dc-role">' + d.role + '</span></button>';
    }).join('');
    Array.prototype.forEach.call(grid.querySelectorAll('.driver-card'), function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-driver');
        if (driverDef().id === id) return;
        G.save.selected.driverId = id; saveGame();
        try { Audio.click(); Audio.beep(880 + Math.random() * 120, 0.08, 0.12); } catch (eA) {}
        renderLobby();
      });
    });
  }
  function renderTrackList() {
    var st = G.setup;
    $('trackList').innerHTML = Tracks.DEFS.map(function (t) {
      var rec = G.save.records.bestLap[t.id];
      return '<div class="track-card' + (t.id === st.trackId ? ' on' : '') + '" data-track="' + t.id + '">' +
        '<div class="tt"><div><div class="tn">' + t.name + '</div><div class="ts">' + t.sub + '</div></div><span class="badge env">' + (t.env === 'city' ? '도심' : t.env === 'mountain' ? '산악' : t.env === 'coast' ? '해안' : t.env === 'neon' ? '야간·비' : '오프로드') + '</span></div>' +
        '<div class="td">' + t.desc + '</div>' +
        '<div class="tr">' + (rec ? '내 최고 랩 ' + fmtT(rec) : '아직 기록 없음') + ' · 노면 μ ' + t.mu + ' · 도로 폭 ' + (t.halfW * 2).toFixed(0) + 'm</div></div>';
    }).join('');
    Array.prototype.forEach.call($('trackList').querySelectorAll('.track-card'), function (c) {
      c.addEventListener('click', function () {
        if (modeById(G.setup.mode).track && G.setup.mode === 'rally') { toastLobby('랠리 모드는 오프로드 랠리 트랙 고정입니다'); return; }
        G.save.selected.trackId = c.getAttribute('data-track'); saveGame(); Audio.click(); renderLobby();
      });
    });
  }
  function renderRecords() {
    var r = G.save.records;
    var bestLapRows = Object.keys(r.bestLap || {}).map(function (tid) {
      return '<div class="rec-item"><span>' + Tracks.get(tid).name + '</span><b>' + fmtT(r.bestLap[tid]) + '</b></div>';
    }).join('') || '<div class="hint">아직 랩타임 기록이 없습니다. 타임어택·그랑프리에 참가해 보세요.</div>';
    $('recordsBody').innerHTML =
      '<div class="rec-item"><span>보유 크레딧</span><b>' + creditsText(G.save.credits) + '</b></div>' +
      '<div class="rec-item"><span>총 레이스 / 우승</span><b>' + (r.races || 0) + ' / ' + (r.wins || 0) + '</b></div>' +
      '<div class="rec-item"><span>최고 속도</span><b>' + Math.round(r.topSpeed || 0) + ' km/h</b></div>' +
      '<div class="rec-item"><span>최고 드리프트 점수</span><b>' + Math.round(r.bestDrift || 0).toLocaleString('ko-KR') + '</b></div>' +
      '<div class="sec-title" style="margin-top:12px">트랙별 최고 랩타임</div>' + bestLapRows;
  }
  function toastLobby(msg) { Audio.click(); if (G.state === 'lobby') { var el = $('startSub'); if (el) { el.textContent = msg; setTimeout(function () { if (G.state === 'lobby') renderLobby(); }, 1400); } } }

  /* ── 3D 초기화 ───────────────────────────────────────────────────────── */
  function bootRenderer() {
    var canvas = $('gl');
    try {
      var dev = null; try { dev = root.Mini3D && root.Mini3D.detectDevice ? root.Mini3D.detectDevice() : null; } catch (e0) {}
      var aa = !(dev && (dev.softGL || dev.mobile || dev.lowEnd));
      var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: aa, alpha: false, powerPreference: 'high-performance' });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      G.renderer = renderer;
      G.rawRender = renderer.render.bind(renderer);
      G.renderMode = 'webgl';
      /* [High 전용 리얼리티] 도장·카본·아스팔트 PBR 마이크로 디테일 + 환경 반사 부스트 + 쿨 림 라이트 + 차량 접지 AO (High 전용) */
      try { if (root.JGRH) G.reality = root.JGRH.attach(renderer, { THREE: THREE, isHigh: function () { return G.quality === 'high' && G.renderMode === 'webgl'; }, exposure: 1.14, env: { mode: 'off' }, rim: { color: 0xa9d4ff, intensity: 0.6, pos: [-40, 55, -70] }, envBoost: 1.25 }); } catch (eRH) { }
    } catch (e) {
      console.warn('[racing] WebGL 불가 → 2D 폴백 모드', e && e.message);
      G.renderer = null; G.renderMode = '2d';
    }
    FB.init($('gl2d'));
    if (G.renderMode === '2d') { $('gl').style.display = 'none'; }
    initMini3D();
    initPost();
  }
  function initMini3D() {
    try {
      var M = root.Mini3D;
      if (!M || !G.renderer) return;
      M.init({ profile: 'racing', quality: 'auto', fallback: '2d' });
      G.mini3d = M.attach({
        id: 'jugu-racing-3d', canvas: G.renderer.domElement, renderer: G.renderer, scene: null, camera: null,
        applyQuality: function (q, budget) { G.quality = q; G.budget = budget || G.budget; applyQuality(); },
        fallback: function (reason) { switchTo2D(reason); },
        onContextRestored: function () {
          if (G.renderMode === '2d' || !G.renderer) return false;
          try { if (G.renderer.resetState) G.renderer.resetState(); } catch (e0) {}
          try { if (G.showroom && G.showroom.onRestore) G.showroom.onRestore(); } catch (e1) {}
          applyQuality();
          return true;
        },
        restore: function () { return G.renderMode !== '2d' && !!G.renderer; },
        disposeResources: function () {}
      });
    } catch (e) { G.mini3d = null; }
  }
  function applyQuality() {
    var q = G.quality, b = G.budget || {};
    if (G.renderMode === 'webgl' && G.renderer) {
      var cap = b.dprCap || 1.5;
      if (q === 'high' && cap < 2) cap = 2;   /* High: devicePixelRatio 최대 2까지 반영(고화질 선명도) */
      var dpr = Math.min(root.devicePixelRatio || 1, cap);
      try {
        G.renderer.setPixelRatio(dpr);
        G.renderer.setSize(root.innerWidth, root.innerHeight, false);
      } catch (e) {}
      if (G.sun) {
        var shadow = q !== 'low';
        G.sun.castShadow = shadow;
        if (G.sun.shadow) {
          var sz = q === 'high' ? 2048 : 1024;
          if (G.sun.shadow.mapSize.x !== sz) { G.sun.shadow.mapSize.set(sz, sz); if (G.sun.shadow.map) { G.sun.shadow.map.dispose(); G.sun.shadow.map = null; } }
          G.sun.shadow.camera.near = 1; G.sun.shadow.camera.far = 180;
          var sc = q === 'high' ? 55 : 42;
          G.sun.shadow.camera.left = -sc; G.sun.shadow.camera.right = sc; G.sun.shadow.camera.top = sc; G.sun.shadow.camera.bottom = -sc;
          G.sun.shadow.camera.updateProjectionMatrix();
          G.sun.shadow.bias = -0.0008;
        }
      }
      if (G.camera) { G.camera.aspect = root.innerWidth / root.innerHeight; G.camera.updateProjectionMatrix(); }
      if (G.rim) G.rim.intensity = (G.rimBase || 0.6) * (q === 'low' ? 0.62 : (q === 'medium' ? 0.85 : 1));
      if (G.fill) G.fill.intensity = (G.fillBase || 0.3) * (q === 'low' ? 0.6 : 1);
      if (G.post) resizePost();
    }
    if (FB.active) FB.resize();
    try { if (G.showroom) { G.showroom.setQuality(q); G.showroom.resize(); } } catch (eSh) {}
    /* [2027-01-02 JGRFX] High + 데스크톱(≥900px)에서만 반사·대기산란·입자 ON, Low/Medium/모바일은 OFF */
    try { if (G.fx) G.fx.setHigh(q === 'high' && G.renderMode === 'webgl' && ((root.innerWidth || 0) >= 900)); } catch (eFxq) {}
    var pq = $('pauseQos');
    if (pq) pq.textContent = '현재: ' + (root.Mini3D ? root.Mini3D.getMetrics().qualityLabel : q) + ' · ' + Math.round(G.fps) + ' fps · ' + (G.renderMode === 'webgl' ? '3D' : '2D');
  }
  /* 모션 블러 포스트 패스 (High 품질 + 설정 ON) */
  function initPost() {
    if (!G.renderer) return;
    try {
      var rt = new THREE.WebGLRenderTarget(2, 2, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true, stencilBuffer: false });
      var postScene = new THREE.Scene();
      var postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      var mat = new THREE.ShaderMaterial({
        uniforms: {
          tDiffuse: { value: rt.texture }, uStrength: { value: 0 }, uGrade: { value: 0 }, uVig: { value: 0 },
          uShadowTint: { value: new THREE.Vector3(1, 1, 1) }, uHighTint: { value: new THREE.Vector3(1, 1, 1) },
          uSat: { value: 1 }, uContrast: { value: 1 }
        },
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
        fragmentShader: [
          'uniform sampler2D tDiffuse; uniform float uStrength; uniform float uGrade; uniform float uVig;',
          'uniform vec3 uShadowTint; uniform vec3 uHighTint; uniform float uSat; uniform float uContrast; varying vec2 vUv;',
          'vec3 toSRGB(vec3 c){ return pow(max(c, 0.0), vec3(1.0/2.2)); }',
          'void main(){',
          '  vec4 base = texture2D(tDiffuse, vUv);',
          '  vec2 dir = vUv - 0.5;',
          '  vec3 acc = base.rgb; float wsum = 1.0;',
          '  if (uStrength > 0.0005) {',
          '    for (int i = 1; i <= 5; i++) {',
          '      float f = float(i) / 5.0;',
          '      vec2 uv = vUv - dir * (uStrength * f * (0.35 + length(dir) * 1.6));',
          '      float w = 1.0 - f * 0.55;',
          '      acc += texture2D(tDiffuse, clamp(uv, 0.001, 0.999)).rgb * w; wsum += w;',
          '    }',
          '  }',
          '  vec3 c = acc / wsum;',
          '  if (uGrade > 0.001) {',
          '    c = max(c, 0.0);',
          '    float l = dot(c, vec3(0.2126, 0.7152, 0.0722));',
          '    c *= mix(uShadowTint, uHighTint, smoothstep(0.05, 0.80, l));',
          '    c = (c - 0.18) * uContrast + 0.18;',
          '    float l2 = dot(c, vec3(0.2126, 0.7152, 0.0722));',
          '    c = mix(vec3(l2), c, uSat);',
          '    float vig = smoothstep(0.28, 0.86, length(dir)) * uVig;',
          '    c *= (1.0 - vig * 0.52);',
          '  }',
          '  gl_FragColor = vec4(toSRGB(clamp(c, 0.0, 1.0)), 1.0);',
          '}'
        ].join('\n'),
        depthTest: false, depthWrite: false
      });
      var quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
      postScene.add(quad);
      G.post = { rt: rt, scene: postScene, cam: postCam, mat: mat, quad: quad };
      resizePost();
    } catch (e) { G.post = null; }
  }
  function resizePost() {
    if (!G.post || !G.renderer) return;
    var size = G.renderer.getDrawingBufferSize(new THREE.Vector2());
    G.post.rt.setSize(Math.max(2, size.x), Math.max(2, size.y));
  }

  /* ── 2D 폴백 전환 ────────────────────────────────────────────────────── */
  function switchTo2D(reason) {
    if (G.renderMode === '2d' && FB.active) return;
    G.renderMode = '2d';
    try { if (G.renderer) G.renderer.setAnimationLoop(null); } catch (e) {}
    var gl = $('gl'); if (gl) gl.style.display = 'none';
    if (G.track) FB.setTrack(G.track);
    FB.show();
    document.documentElement.dataset.render = '2d';
    centerMsg('3D 복구 실패 → 2D 모드로 계속 (' + (reason || 'fallback') + ')', 3000, true);
  }
  function restore3D() {
    if (G.renderMode !== '2d' || !G.renderer) return false;
    G.renderMode = 'webgl';
    FB.hide();
    var gl = $('gl'); if (gl) gl.style.display = 'block';
    try { G.renderer.resetState(); } catch (e) {}
    applyQuality();
    document.documentElement.dataset.render = 'webgl';
    try { root.Mini3D && root.Mini3D.clearFallback && root.Mini3D.clearFallback(); } catch (e) {}
    return true;
  }

  /* ── 레이스 구성 ─────────────────────────────────────────────────────── */
  function disposeRace() {
    if (G.fx) { try { G.fx.dispose(); } catch (eFx0) {} G.fx = null; }
    if (G.scene) {
      if (G.track) { try { G.scene.remove(G.track.group); G.track.dispose(); } catch (e) {} }
      G.racers.forEach(function (r) { try { G.scene.remove(r.car.lod); Cars.disposeCar(r.car); } catch (e) {} });
      if (G.wheels) { try { G.scene.remove(G.wheels); } catch (e) {} }
      if (G.particles) { try { G.scene.remove(G.particles.points); } catch (e) {} }
      if (G.rain) { try { G.scene.remove(G.rain.points); } catch (e) {} }
      if (G.envTex) { try { G.envTex.dispose(); } catch (e) {} }
    }
    G.track = null; G.world = null; G.racers = []; G.player = null; G.wheels = null;
    G.particles = null; G.rain = null; G.sun = null; G.hemi = null; G.envTex = null; G.fog = null;
    G.weather = null;
    G.rim = null; G.fill = null;
    G.scene = null; G.camera = null; G.minimap.path = null;
  }
  /* 2026-12-31 매끈화: 뾰족한 흰 줄무늬 패널(강도 6.0) 대신 부드러운 그라데이션 소프트박스 →
     차체 곡면 하이라이트가 자연스럽게 흐르는 PMREM 스튜디오 환경맵 */
  function makeEnvMap(sky) {
    try {
      var pmrem = new THREE.PMREMGenerator(G.renderer);
      var envScene = new THREE.Scene();
      var W = 1024, H = 512;
      var c = document.createElement('canvas'); c.width = W; c.height = H;
      var ctx = c.getContext('2d');
      var day = !sky.night;
      var gr = ctx.createLinearGradient(0, 0, 0, H);
      gr.addColorStop(0, sky.top); gr.addColorStop(0.40, sky.horizon); gr.addColorStop(0.52, sky.night ? '#1a1836' : sky.bottom); gr.addColorStop(1, sky.night ? '#05050c' : sky.bottom);
      ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
      /* 반사 베이스를 살짝 어둡게 → 도장 색이 하늘 반사로 파스텔처럼 뜨지 않고 깊게 유지 */
      ctx.fillStyle = 'rgba(0,0,0,' + (day ? 0.42 : 0.30) + ')'; ctx.fillRect(0, 0, W, H);
      function rgb(hex) {
        if (hex && hex.charAt(0) === '#') {
          if (hex.length === 4) hex = '#' + hex.charAt(1) + hex.charAt(1) + hex.charAt(2) + hex.charAt(2) + hex.charAt(3) + hex.charAt(3);
          return [parseInt(hex.substr(1, 2), 16), parseInt(hex.substr(3, 2), 16), parseInt(hex.substr(5, 2), 16)];
        }
        return [255, 255, 255];
      }
      function softbox(u, v, rx, ry, hex, alpha) {
        var p = rgb(hex);
        ctx.save();
        ctx.translate(u * W, v * H);
        ctx.scale(rx * W, ry * H);
        var rg = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
        rg.addColorStop(0, 'rgba(' + p[0] + ',' + p[1] + ',' + p[2] + ',' + alpha + ')');
        rg.addColorStop(0.45, 'rgba(' + p[0] + ',' + p[1] + ',' + p[2] + ',' + (alpha * 0.55).toFixed(3) + ')');
        rg.addColorStop(1, 'rgba(' + p[0] + ',' + p[1] + ',' + p[2] + ',0)');
        ctx.fillStyle = rg;
        ctx.beginPath(); ctx.arc(0, 0, 1, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      if (day) {
        softbox(0.50, 0.10, 0.42, 0.10, sky.sun, 0.95);
        softbox(0.14, 0.20, 0.22, 0.08, '#ffffff', 0.55);
        softbox(0.86, 0.20, 0.22, 0.08, '#ffffff', 0.50);
        softbox(0.24, 0.42, 0.20, 0.12, '#eaf4ff', 0.62);
        softbox(0.76, 0.42, 0.20, 0.12, '#dce8ff', 0.55);
        softbox(0.62, 0.30, 0.09, 0.14, sky.sun, 0.85);
      } else {
        softbox(0.50, 0.12, 0.34, 0.08, '#7a5cff', 0.55);
        softbox(0.20, 0.40, 0.20, 0.12, '#ff3fd2', 0.60);
        softbox(0.78, 0.40, 0.20, 0.12, '#3d7bff', 0.60);
        softbox(0.50, 0.46, 0.06, 0.14, '#ffb347', 0.55);
        softbox(0.32, 0.25, 0.14, 0.08, '#58e0ff', 0.35);
      }
      var t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
      var envMat = new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide });
      envMat.color.setScalar(day ? 1.00 : 1.40);
      var sph = new THREE.Mesh(new THREE.SphereGeometry(40, 32, 20), envMat);
      envScene.add(sph);
      var tex = pmrem.fromScene(envScene, 0.02, 0.1, 80).texture;
      pmrem.dispose();
      t.dispose(); sph.geometry.dispose(); sph.material.dispose();
      return tex;
    } catch (e) { return null; }
  }

  function startRace() {
    if (G.state === 'loading') return;
    Audio.init(); if (G.save.settings.sound) Audio.resume();
    setupFromSave();
    try { if (G.showroom) G.showroom.hide(); } catch (eH) {}
    var mode = modeById(G.setup.mode);
    if (mode.track) G.setup.trackId = mode.track;
    G.state = 'loading';
    $('lobby').hidden = true; $('pauseOverlay').hidden = true; $('resultOverlay').hidden = true; $('hud').hidden = true; $('loading').hidden = false;
    $('loadingSub').textContent = Tracks.get(G.setup.trackId).name + ' · ' + Cars.get(G.setup.carId).name + ' 준비 중…';
    G.raceToken = (G.raceToken || 0) + 1;
    var tk = G.raceToken, started = false;
    function tryStart() {
      if (started || G.state !== 'loading' || G.raceToken !== tk) return;
      var bOK = true; try { bOK = Tracks.buildingsInfo ? Tracks.buildingsInfo().done : true; } catch (e0) {}
      if (!Cars.modelsDone() || !bOK) { setTimeout(tryStart, 70); return; }
      started = true; setTimeout(buildRace, 20);
    }
    setTimeout(tryStart, 30);
    /* 최대 대기 4초 후에는 로드된 것만으로 시작(폴백) */
    setTimeout(function () { if (!started && G.state === 'loading' && G.raceToken === tk) { started = true; buildRace(); } }, 4000);
  }

  function buildRace() {
    try {
      disposeRace();
      var setup = G.setup, mode = modeById(setup.mode);
      var def = Tracks.get(setup.trackId);
      /* [2027-01-02 프리셋] 시간대·날씨 3단(골든아워 노을 기본 / 야간 네온 / 우천 젖은 도로) — 스카이·조명·반사·빗방울만 전환, 물리는 그대로 */
      var presetId = (G.save.settings.weather && root.JGRFX && root.JGRFX.PRESETS[G.save.settings.weather]) ? G.save.settings.weather : 'golden';
      var resolved = root.JGRFX ? root.JGRFX.resolveSky(def, presetId) : { sky: def.sky, refl: 0.44, rain: def.env === 'neon' ? 1 : 0 };
      var sky = resolved.sky;
      var track = Tracks.build(THREE, Object.assign({}, def, { sky: sky }));
      G.track = track;
      G.weather = { preset: presetId, refl: resolved.refl, rain: resolved.rain };
      FB.setTrack(track);

      var scene = new THREE.Scene();
      G.scene = scene;
      scene.background = new THREE.Color(sky.bottom);
      scene.fog = new THREE.FogExp2(new THREE.Color(sky.fog).getHex(), sky.fogDensity);
      G.fog = scene.fog;

      var hemi = new THREE.HemisphereLight(new THREE.Color(sky.hemiSky).getHex(), new THREE.Color(sky.hemiGround).getHex(), sky.hemiI * 0.56);
      scene.add(hemi); G.hemi = hemi;
      /* [2027-01-01 골든아워] 따뜻한 태양 방향광 + 쿨 스카이 헴리 + 반대편 쿨 림/필 라이트 */
      var sun = new THREE.DirectionalLight(new THREE.Color(sky.sun).getHex(), sky.sunI * 0.82);
      sun.position.set(sky.sunDir[0] * 80, sky.sunDir[1] * 80, sky.sunDir[2] * 80);
      sun.castShadow = true;
      scene.add(sun); scene.add(sun.target);
      G.sun = sun;
      var rim = new THREE.DirectionalLight(new THREE.Color(sky.rim || '#8fb6ff').getHex(), sky.rimI != null ? sky.rimI : 0.6);
      rim.position.set(-sky.sunDir[0] * 70, 48, -sky.sunDir[2] * 70);
      scene.add(rim); G.rim = rim; G.rimBase = rim.intensity;
      var fill = new THREE.DirectionalLight(new THREE.Color(sky.hemiSky).getHex(), sky.night ? 0.16 : 0.30);
      fill.position.set(sky.sunDir[2] * 42, 30, -sky.sunDir[0] * 42);
      scene.add(fill); G.fill = fill; G.fillBase = fill.intensity;

      G.envTex = makeEnvMap(sky);
      if (G.envTex) scene.environment = G.envTex;

      scene.add(track.group);

      var cam = new THREE.PerspectiveCamera(62, root.innerWidth / root.innerHeight, 0.25, 2600);
      G.camera = cam;

      /* 월드 + 차량 */
      var world = new P.World(track.physicsTrack);
      G.world = world;
      var aiCount = mode.ai || 0;
      var playerPerf = Cars.get(setup.carId).powerHp / Cars.get(setup.carId).mass;

      /* AI 차량 선택(플레이어 제외, 5대까지) */
      var pool = Cars.DEFS.filter(function (c) { return c.id !== setup.carId && !c.aiExclude; });
      var aiCars = [];
      for (var i = 0; i < aiCount; i++) aiCars.push(pool[(i * 3 + 2) % pool.length]);

      for (var k = 0; k < aiCount; k++) {
        var ad = aiCars[k];
        var racer = createRacer(ad, false, k);
        var perf = ad.powerHp / ad.mass;
        var bal = clamp(playerPerf / perf, 0.88, 1.12);
        racer.driver = new AI.Driver(racer.veh, track, {
          difficulty: setup.difficulty, skill: bal,
          resetToTrack: function (v) { resetVehicleToTrack(v); }
        });
        racer.driver.vehicle = racer;
      }
      /* 플레이어: 마지막 그리드 슬롯(추월 재미) */
      var player = createRacer(Cars.get(setup.carId), true, aiCount);
      G.player = player;
      /* 드라이버 HUD 표시 */
      try {
        var _drv = driverDef();
        var _hdi = $('hudDriverImg'), _hdn = $('hudDriverName');
        if (_hdi) fadeSwapImg(_hdi, driverPortrait(_drv.id), _drv.name);
        if (_hdn) _hdn.textContent = _drv.name;
      } catch (eHd) {}

      /* 공용 휠 InstancedMesh (24개) */
      buildWheels(G.racers.length);
      buildParticles(def, resolved.rain, presetId);
      /* [2027-01-02 JGRFX] PC High 전용 반사·대기산란·입자 레이어 (Low·모바일 자동 OFF) */
      try {
        if (G.fx) { try { G.fx.dispose(); } catch (eFd) {} G.fx = null; }
        if (root.JGRFX) G.fx = root.JGRFX.create(THREE, G, { track: track, sky: sky, preset: presetId, refl: resolved.refl });
      } catch (eFx) { G.fx = null; }

      G.raceTime = 0; G.finishPending = 0; G.countdownT = 3.9; G.cdShown = -1; G.paused = false; G.result = null;
      G.camMode = 0; if (G.save.settings.camera && G.camKeys.indexOf(G.save.settings.camera) >= 0) G.camMode = G.camKeys.indexOf(G.save.settings.camera);
      G.camInit = false; G.shake = 0; G.crashCooldown = 0;
      G.input.left = G.input.right = G.input.up = G.input.down = G.input.hb = false;

      /* 미니맵 준비 */
      setupMinimap();

      $('loading').hidden = true;
      $('hud').hidden = false;
      $('gl').style.display = G.renderMode === '2d' ? 'none' : 'block';
      if (G.renderMode === '2d') FB.show();
      applyQuality();
      /* 초기 카메라 */
      updateCamera(0.016, true);
      G.state = 'countdown';
      G.lastT = performance.now();
      document.documentElement.dataset.render = G.renderMode;
      showCockpit(G.camKeys[G.camMode] === 'cockpit');
    } catch (e) {
      console.error('[racing] buildRace 실패', e);
      $('loading').hidden = true; $('lobby').hidden = false; G.state = 'lobby';
      toastLobby('레이스 준비 중 오류: ' + (e && e.message));
    }
  }

  function createRacer(def, isPlayer, slot) {
    var spec = Cars.physicsSpec(def);
    if (isPlayer && G.setup && G.setup.manual) spec.autoTransmission = false;
    if (G.save.settings.assist === false) { spec.esc = 0; spec.tcs = 0; }
    var veh = new P.Vehicle(spec, G.track.physicsTrack);
    var grid = G.track.grid[slot % G.track.grid.length];
    veh.reset(grid.x, grid.z, grid.yaw, grid.s);
    veh.trackIdx = grid.idx; veh.d = grid.d;
    /* 플레이어 전용 코너 안정화·벽 충돌 완화(opt-in — AI·물리 단위테스트는 기본값 유지) */
    if (isPlayer) { veh.playerGripK = 1.11; veh.playerWallEase = true; }
    var colorHex = isPlayer ? def.colors[(G.setup.colorIdx || 0) % def.colors.length] : def.colors[(slot * 2) % def.colors.length];
    var colorCi = isPlayer ? (G.setup.colorIdx || 0) % def.colors.length : (slot * 2) % def.colors.length;
    var car = Cars.buildCar(THREE, def, colorHex, { style: Cars.colorStyle ? Cars.colorStyle(def, colorCi) : null });
    car.lod.position.set(grid.x, grid.y, grid.z);
    car.lod.rotation.order = 'YXZ';
    car.lod.rotation.y = grid.yaw;
    G.scene.add(car.lod);
    try { var __rc = root.JGRH && root.JGRH.active(); if (__rc) __rc.ao(car.lod, 1.15, 0.06, 0.62, 2.35); } catch (eAo) { }
    var r = {
      def: def, veh: veh, car: car, isPlayer: !!isPlayer, color: colorHex, name: isPlayer ? 'YOU' : def.name,
      driver: null, prevS: grid.s, gridS: grid.s, raceDist: 0, started: false, lap: 1, lapsDone: 0,
      lapTimes: [], bestLap: 0, lapStart: 0, finished: false, finishTime: 0, position: slot + 1,
      wrongWayT: 0, wrongWay: false, driftScore: 0, driftCombo: 0, driftT: 0, topSpeed: 0, driftActive: false,
      prevWallHit: 0, prevCarHit: 0, y: grid.y, driftBank: 0
    };
    G.racers.push(r);
    G.world.add(veh);
    return r;
  }

  function buildWheels(count) {
    if (G.wheels) { try { G.scene.remove(G.wheels); } catch (e) {} G.wheels = null; }
    var geo = new THREE.CylinderGeometry(1, 1, 1, 16, 1);
    geo.rotateZ(Math.PI / 2);   /* 축을 X로 */
    /* 림 텍스처(캡) */
    var c = document.createElement('canvas'); c.width = c.height = 64;
    var ctx = c.getContext('2d');
    ctx.fillStyle = '#0d0e11'; ctx.fillRect(0, 0, 64, 64);
    ctx.strokeStyle = '#c9ced8'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(32, 32, 26, 0, 6.3); ctx.stroke();
    ctx.strokeStyle = '#9aa2b1'; ctx.lineWidth = 3;
    for (var i = 0; i < 5; i++) { var a = i / 5 * Math.PI * 2; ctx.beginPath(); ctx.moveTo(32, 32); ctx.lineTo(32 + Math.cos(a) * 24, 32 + Math.sin(a) * 24); ctx.stroke(); }
    ctx.fillStyle = '#e8ecf3'; ctx.beginPath(); ctx.arc(32, 32, 6, 0, 6.3); ctx.fill();
    var rimTex = new THREE.CanvasTexture(c); rimTex.colorSpace = THREE.SRGBColorSpace;
    var tireMat = new THREE.MeshStandardMaterial({ color: 0x121316, roughness: 0.88, metalness: 0.05 });
    var rimMat = new THREE.MeshStandardMaterial({ map: rimTex, roughness: 0.35, metalness: 0.75 });
    var mats = [tireMat, rimMat, rimMat];
    var mesh = new THREE.InstancedMesh(geo, mats, Math.max(4, count * 4));
    mesh.frustumCulled = false;
    mesh.castShadow = false;
    mesh.count = count * 4;
    G.wheels = mesh;
    G.wheelCap = count * 4;
    G.scene.add(mesh);
  }

  /* ── 파티클 (연기·먼지·물보라·비) ─────────────────────────────────────── */
  var _puffTex = null;
  function makePuffTexture() {
    if (_puffTex) return _puffTex;
    var c = document.createElement('canvas'); c.width = c.height = 64;
    var ctx = c.getContext('2d');
    var g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(0.5, 'rgba(255,255,255,0.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
    var t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; _puffTex = t; return t;
  }
  function buildParticles(def, rainOn, presetId) {
    var puffTex = makePuffTexture();
    if (G.particles) { try { G.scene.remove(G.particles.points); } catch (e) {} }
    var cap = 500;
    var pos = new Float32Array(cap * 3), col = new Float32Array(cap * 3);
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setDrawRange(0, 0);
    var mat = new THREE.PointsMaterial({ size: 1.15, map: makePuffTexture(), vertexColors: true, transparent: true, opacity: 0.8, depthWrite: false, sizeAttenuation: true });
    var points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    G.scene.add(points);
    G.particles = { points: points, geo: geo, pos: pos, col: col, mat: mat, list: [], cap: cap, max: 500 };

    /* 비 — 야간 네온 트랙(기존) 또는 우천 프리셋 */
    setupRain(rainOn ? 1 : 0, presetId === 'rain');
  }
  function setupRain(on, heavy) {
    if (G.rain) { try { if (G.scene) G.scene.remove(G.rain.points); } catch (e) {} G.rain = null; }
    if (!on || !G.scene) return;
    var puffTex = makePuffTexture();
    var rc = heavy ? 560 : 420, rpos = new Float32Array(rc * 3);
    for (var i = 0; i < rc; i++) { rpos[i * 3] = (Math.random() - 0.5) * 60; rpos[i * 3 + 1] = Math.random() * 26; rpos[i * 3 + 2] = (Math.random() - 0.5) * 60; }
    var rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(rpos, 3));
    var rm = new THREE.PointsMaterial({ color: heavy ? 0xbcd6f2 : 0x9fd8ff, size: heavy ? 0.19 : 0.16, map: puffTex, transparent: true, opacity: heavy ? 0.68 : 0.55, depthWrite: false, sizeAttenuation: true, blending: THREE.AdditiveBlending });
    var rp = new THREE.Points(rg, rm); rp.frustumCulled = false; G.scene.add(rp);
    G.rain = { points: rp, geo: rg, pos: rpos, count: rc, mat: rm, heavy: !!heavy };
  }
  function spawnParticle(x, y, z, vx, vy, vz, r, g, b, life) {
    var P_ = G.particles; if (!P_) return;
    if (P_.list.length >= P_.max) return;
    P_.list.push({ x: x, y: y, z: z, vx: vx, vy: vy, vz: vz, r: r, g: g, b: b, life: life, max: life });
  }
  function updateParticles(dt) {
    var P_ = G.particles; if (!P_) return;
    var budget = (G.budget && G.budget.particles) || 250;
    P_.max = Math.max(40, Math.min(P_.cap, budget));
    var alive = 0, list = P_.list;
    for (var i = list.length - 1; i >= 0; i--) {
      var p = list[i];
      p.life -= dt;
      if (p.life <= 0) { list.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      p.vy += 0.6 * dt; p.vx *= (1 - 0.9 * dt); p.vz *= (1 - 0.9 * dt);
    }
    for (var j = 0; j < list.length && alive < P_.cap; j++) {
      var q = list[j], f = Math.max(0, q.life / q.max);
      P_.pos[alive * 3] = q.x; P_.pos[alive * 3 + 1] = q.y; P_.pos[alive * 3 + 2] = q.z;
      P_.col[alive * 3] = q.r * f; P_.col[alive * 3 + 1] = q.g * f; P_.col[alive * 3 + 2] = q.b * f;
      alive++;
    }
    P_.geo.setDrawRange(0, alive);
    P_.geo.attributes.position.needsUpdate = true; P_.geo.attributes.color.needsUpdate = true;

    /* 비 갱신 */
    if (G.rain && G.player) {
      var rp = G.rain.pos, n = G.rain.count, cam = G.camera.position;
      var active = Math.min(n, Math.round(n * Math.min(1, budget / 250 + 0.3)));
      var fallV = G.rain.heavy ? 44 : 34;
      for (var k = 0; k < active; k++) {
        rp[k * 3 + 1] -= fallV * dt;
        rp[k * 3] -= (G.rain.heavy ? 11 : 8) * dt;
        if (rp[k * 3 + 1] < cam.y - 6) {
          rp[k * 3] = cam.x + (Math.random() - 0.5) * 60;
          rp[k * 3 + 1] = cam.y + 16 + Math.random() * 8;
          rp[k * 3 + 2] = cam.z + (Math.random() - 0.5) * 60;
        }
      }
      G.rain.geo.attributes.position.needsUpdate = true;
      G.rain.geo.setDrawRange(0, active);
    }
  }

  /* ── 미니맵 ───────────────────────────────────────────────────────────── */
  function setupMinimap() {
    var cv = $('minimap'); if (!cv) return;
    var S = G.track.samples;
    var minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
    for (var i = 0; i < S.length; i++) { minX = Math.min(minX, S[i].x); maxX = Math.max(maxX, S[i].x); minZ = Math.min(minZ, S[i].z); maxZ = Math.max(maxZ, S[i].z); }
    var W = cv.width, pad = 22;
    var scale = Math.min((W - pad * 2) / Math.max(1, maxX - minX), (W - pad * 2) / Math.max(1, maxZ - minZ));
    var ox = W / 2 - (minX + maxX) / 2 * scale, oz = W / 2 - (minZ + maxZ) / 2 * scale;
    G.minimap = { ctx: cv.getContext('2d'), path: S, scale: scale, ox: ox, oz: oz, w: W, halfW: G.track.def.halfW };
  }
  function drawMinimap() {
    var mm = G.minimap; if (!mm.ctx || !mm.path) return;
    var ctx = mm.ctx, W = mm.w, S = mm.path;
    ctx.clearRect(0, 0, W, W);
    ctx.save();
    ctx.beginPath(); ctx.arc(W / 2, W / 2, W / 2 - 2, 0, 6.3); ctx.clip();
    ctx.fillStyle = 'rgba(8,12,22,0.55)'; ctx.fillRect(0, 0, W, W);
    /* 도로 */
    ctx.beginPath();
    for (var i = 0; i <= S.length; i++) {
      var p = S[i % S.length], x = p.x * mm.scale + mm.ox, y = p.z * mm.scale + mm.oz;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.strokeStyle = 'rgba(160,185,235,0.35)'; ctx.lineWidth = Math.max(4, mm.halfW * mm.scale * 2); ctx.lineJoin = 'round'; ctx.stroke();
    ctx.strokeStyle = 'rgba(220,235,255,0.55)'; ctx.lineWidth = 1.5; ctx.stroke();
    /* 시작선 */
    var s0 = S[0]; var sx = s0.x * mm.scale + mm.ox, sy = s0.z * mm.scale + mm.oz;
    ctx.strokeStyle = '#ffc233'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + s0.nx * 7, sy + s0.nz * 7); ctx.stroke();
    /* 차량 */
    for (var j = 0; j < G.racers.length; j++) {
      var r = G.racers[j], v = r.veh;
      var cx = v.x * mm.scale + mm.ox, cy = v.z * mm.scale + mm.oz;
      ctx.beginPath();
      if (r.isPlayer) {
        ctx.fillStyle = '#ffd600'; ctx.arc(cx, cy, 7, 0, 6.3); ctx.fill();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke();
        /* 방향 삼각형 */
        var fx = Math.sin(v.yaw), fz = Math.cos(v.yaw);
        ctx.beginPath(); ctx.moveTo(cx + fx * 12, cy + fz * 12); ctx.lineTo(cx - fz * 4 + fx * 5, cy + fx * 4 + fz * 5); ctx.lineTo(cx + fz * 4 + fx * 5, cy - fx * 4 + fz * 5); ctx.closePath();
        ctx.fillStyle = '#ffd600'; ctx.fill();
      } else {
        ctx.fillStyle = r.color; ctx.arc(cx, cy, 4.5, 0, 6.3); ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.lineWidth = 1; ctx.stroke();
      }
    }
    ctx.restore();
  }

  /* ── 입력 ─────────────────────────────────────────────────────────────── */
  function bindInput() {
    document.addEventListener('keydown', function (e) {
      var k = e.key;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].indexOf(k) >= 0) e.preventDefault();
      if (e.repeat) return;
      if (k === 'ArrowUp' || k === 'w' || k === 'W') G.input.up = true;
      else if (k === 'ArrowDown' || k === 's' || k === 'S') G.input.down = true;
      else if (k === 'ArrowLeft' || k === 'a' || k === 'A') G.input.left = true;
      else if (k === 'ArrowRight' || k === 'd' || k === 'D') G.input.right = true;
      else if (k === ' ') G.input.hb = true;
      else if (k === 'c' || k === 'C') { if (G.state === 'racing' || G.state === 'countdown') cycleCamera(); }
      else if (k === 'p' || k === 'P' || k === 'Escape') { if (G.state === 'racing' || G.state === 'countdown') togglePause(); else if (G.paused) togglePause(); }
      else if (k === 'm' || k === 'M') toggleSound();
      else if (k === 'r' || k === 'R') { if (G.player && (G.state === 'racing' || G.state === 'countdown')) { resetVehicleToTrack(G.player.veh); centerMsg('트랙으로 복귀', 1200, false); } }
      else if (k === 'e' || k === 'E' || k === 'Shift') { if (G.player && G.state === 'racing') G.player.veh.requestShift(1); }
      else if (k === 'q' || k === 'Q' || k === 'Control') { if (G.player && G.state === 'racing') G.player.veh.requestShift(-1); }
    }, { passive: false });
    document.addEventListener('keyup', function (e) {
      var k = e.key;
      if (k === 'ArrowUp' || k === 'w' || k === 'W') G.input.up = false;
      else if (k === 'ArrowDown' || k === 's' || k === 'S') G.input.down = false;
      else if (k === 'ArrowLeft' || k === 'a' || k === 'A') G.input.left = false;
      else if (k === 'ArrowRight' || k === 'd' || k === 'D') G.input.right = false;
      else if (k === ' ') G.input.hb = false;
    });
    window.addEventListener('blur', function () { G.input.left = G.input.right = G.input.up = G.input.down = G.input.hb = false; });

    function hold(id, prop) {
      var el = $(id); if (!el) return;
      var on = function (e) { e.preventDefault(); G.input[prop] = true; el.classList.add('hold'); try { el.setPointerCapture && e.pointerId != null && el.setPointerCapture(e.pointerId); } catch (er) {} Audio.init(); };
      var off = function (e) { G.input[prop] = false; el.classList.remove('hold'); };
      el.addEventListener('pointerdown', on);
      el.addEventListener('pointerup', off); el.addEventListener('pointercancel', off); el.addEventListener('lostpointercapture', off);
      el.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    }
    hold('btnLeft', 'left'); hold('btnRight', 'right'); hold('btnGas', 'up'); hold('btnBrake', 'down'); hold('btnHandbrake', 'hb');
    function tap(id, fn) {
      var el = $(id); if (!el) return;
      el.addEventListener('pointerdown', function (e) { e.preventDefault(); Audio.init(); fn(); });
      el.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    }
    tap('btnGearUp', function () { if (G.player && G.player.veh.spec.autoTransmission === false) G.player.veh.requestShift(1); else manualHint(); });
    tap('btnGearDown', function () { if (G.player && G.player.veh.spec.autoTransmission === false) G.player.veh.requestShift(-1); else manualHint(); });
    tap('btnCam', function () { cycleCamera(); });
    tap('btnMute', function () { toggleSound(); });
    tap('btnPause', function () { togglePause(); });

    /* 로비 탭 */
    Array.prototype.forEach.call(document.querySelectorAll('.tab-btn'), function (b) {
      b.addEventListener('click', function () {
        var tab = b.getAttribute('data-tab');
        Array.prototype.forEach.call(document.querySelectorAll('.tab-btn'), function (x) { x.classList.toggle('on', x === b); });
        Array.prototype.forEach.call(document.querySelectorAll('.tab-panel'), function (p) { p.classList.toggle('on', p.id === 'panel-' + tab); });
        if (G.state === 'lobby') {
          if (tab === 'garage') renderGarage();
          else if (tab === 'track') renderTrackList();
          else if (tab === 'settings') { renderRecords(); segSet('qualitySeg', G.save.settings.quality || 'auto'); $('motionToggle').classList.toggle('on', !!G.save.settings.motionBlur); if ($('presetSeg')) segSet('presetSeg', (G.save.settings.weather && root.JGRFX && root.JGRFX.PRESETS[G.save.settings.weather]) ? G.save.settings.weather : 'golden'); var at2 = $('assistToggle'); if (at2) at2.classList.toggle('on', G.save.settings.assist !== false); }
          else if (tab === 'race') renderLobby();
        }
        $('panels').scrollTop = 0; Audio.click();
      });
    });
    /* 스테이지 드라이버 변경 → 차고 탭의 드라이버 섹션으로 */
    var sdb = $('stageDriverBtn');
    if (sdb) sdb.addEventListener('click', function () {
      var gb = document.querySelector('.tab-btn[data-tab="garage"]');
      if (gb) gb.click();
      try { $('panels').scrollTop = 0; } catch (e0) {}
      Audio.click();
    });
    $('startBtn').addEventListener('click', function () { Audio.init(); Audio.click(); primeVoice(); startRace(); });

    /* 세그먼트/토글 */
    function seg(id, fn) {
      var el = $(id); if (!el) return;
      Array.prototype.forEach.call(el.querySelectorAll('button'), function (b) {
        b.addEventListener('click', function () { fn(b.getAttribute('data-v')); Audio.click(); });
      });
    }
    seg('diffSeg', function (v) { G.save.settings.difficulty = v; saveGame(); renderLobby(); });
    seg('transSeg', function (v) { G.save.settings.manual = v === 'manual'; saveGame(); renderLobby(); });
    seg('qualitySeg', function (v) { G.save.settings.quality = v; saveGame(); applyQualitySetting(v); renderLobby(); });
    seg('pauseQualitySeg', function (v) { G.save.settings.quality = v; saveGame(); applyQualitySetting(v); segSet('pauseQualitySeg', v); });
    $('soundToggle').addEventListener('click', function () { G.save.settings.sound = !G.save.settings.sound; saveGame(); applySoundSetting(); renderLobby(); });
    $('motionToggle').addEventListener('click', function () { G.save.settings.motionBlur = !G.save.settings.motionBlur; saveGame(); renderLobby(); });
    seg('presetSeg', function (v) { applyWeatherPreset(v); });
    var assistEl = $('assistToggle'); if (assistEl) assistEl.addEventListener('click', function () { G.save.settings.assist = (G.save.settings.assist === false); saveGame(); Audio.click(); renderLobby(); });
    $('resetSaveBtn').addEventListener('click', function () {
      if (!root.confirm || root.confirm('세이브 데이터(크레딧·해금·기록)를 모두 초기화할까요?')) {
        G.save = defaultSave(); saveGame(); renderLobby();
      }
    });

    /* 일시정지/결과 버튼 */
    $('btnResume').addEventListener('click', function () { togglePause(); });
    $('btnRestart').addEventListener('click', function () { $('pauseOverlay').hidden = true; G.paused = false; startRace(); });
    $('btnResetCar').addEventListener('click', function () { if (G.player) { resetVehicleToTrack(G.player.veh); } togglePause(); });
    $('btnCamPause').addEventListener('click', function () { cycleCamera(); });
    $('btnQuit').addEventListener('click', function () { $('pauseOverlay').hidden = true; G.paused = false; quitToLobby(); });
    $('btnRetry').addEventListener('click', function () { $('resultOverlay').hidden = true; startRace(); });
    $('btnLobby').addEventListener('click', function () { $('resultOverlay').hidden = true; quitToLobby(); });

    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', function () { setTimeout(onResize, 260); });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden && (G.state === 'racing' || G.state === 'countdown') && !G.paused) togglePause();
    });
    document.addEventListener('pointerdown', function () { Audio.init(); }, { once: true });
  }
  /* 시간대·날씨 프리셋 실시간 적용(로비 선택 → 다음 레이스 / 레이스 중 API 호출 시 즉시) */
  function applyWeatherPreset(id) {
    if (!root.JGRFX || !root.JGRFX.PRESETS[id]) return false;
    G.save.settings.weather = id; saveGame();
    if ($('presetSeg')) segSet('presetSeg', id);
    if (G.state === 'lobby') { renderLobby(); return true; }
    if (!G.track || !G.scene) return true;
    var def = Tracks.get(G.setup ? G.setup.trackId : 'city-circuit');
    var resolved = root.JGRFX.resolveSky(def, id);
    var sky = resolved.sky;
    G.weather = { preset: id, refl: resolved.refl, rain: resolved.rain };
    G.track.def.sky = sky; G.track.sky = sky;
    G.scene.background = new THREE.Color(sky.bottom);
    if (G.fog) { G.fog.color.set(sky.fog); G.fog.density = sky.fogDensity; }
    if (G.hemi) { G.hemi.color.set(sky.hemiSky); G.hemi.groundColor.set(sky.hemiGround); G.hemi.intensity = sky.hemiI * 0.56; }
    if (G.sun) { G.sun.color.set(sky.sun); G.sun.intensity = sky.sunI * 0.82; }
    if (G.rim) { G.rim.color.set(sky.rim || '#8fb6ff'); G.rim.intensity = (sky.rimI != null ? sky.rimI : 0.6); G.rimBase = G.rim.intensity; }
    if (G.fill) { G.fill.color.set(sky.hemiSky); G.fill.intensity = sky.night ? 0.16 : 0.30; G.fillBase = G.fill.intensity; }
    if (G.envTex) { try { G.envTex.dispose(); } catch (e0) {} }
    G.envTex = makeEnvMap(sky); if (G.envTex) G.scene.environment = G.envTex;
    try {
      var nt = null, oldMap = G.track.skyMat ? G.track.skyMat.map : null;
      if (G.track.skyMat) {
        nt = Tracks.makeSkyTexture(THREE, sky);
        G.track.skyMat.map = nt; G.track.skyMat.needsUpdate = true;
      }
      if (G.fx) G.fx.setSky(sky, id, resolved.refl, nt);
      if (oldMap && nt && oldMap !== nt && oldMap.dispose) { try { oldMap.dispose(); } catch (e1) {} }
    } catch (e2) {}
    setupRain(resolved.rain ? 1 : 0, id === 'rain');
    applyQuality();
    return true;
  }
  function manualHint() { centerMsg('수동 변속 모드에서만 기어를 바꿀 수 있습니다 (설정→변속 방식)', 1400, false); }
  function onResize() {
    if (G.renderMode === 'webgl' && G.renderer) {
      var dpr = G.renderer.getPixelRatio();
      G.renderer.setSize(root.innerWidth, root.innerHeight, false);
      if (G.camera) { G.camera.aspect = root.innerWidth / root.innerHeight; G.camera.updateProjectionMatrix(); }
      resizePost();
      try { if (G.showroom) G.showroom.resize(); } catch (eSh) {}
    }
    if (FB.active) FB.resize();
    try { resizeSpeedLines(); } catch (eSL0) {}
  }
  function applyQualitySetting(v) {
    try { if (root.Mini3D) root.Mini3D.setQuality(v); } catch (e) {}
    if (v === 'auto') { G.quality = root.Mini3D ? root.Mini3D.getMetrics().quality : 'high'; } else G.quality = v;
    applyQuality();
  }
  function applySoundSetting() {
    try {
      Audio.setMuted(!G.save.settings.sound);
      var b = $('btnMute'); if (b) b.textContent = G.save.settings.sound ? '🔊' : '🔇';
    } catch (e) {}
  }
  function toggleSound() {
    G.save.settings.sound = !G.save.settings.sound; saveGame(); applySoundSetting();
    if (G.state === 'lobby') renderLobby();
    centerMsg(G.save.settings.sound ? '사운드 켜짐' : '음소거', 900, false);
  }
  function cycleCamera() {
    G.camMode = (G.camMode + 1) % 4;
    G.save.settings.camera = G.camKeys[G.camMode]; saveGame();
    centerMsg('카메라: ' + G.camNames[G.camMode], 900, false);
    showCockpit(G.camKeys[G.camMode] === 'cockpit');
  }
  function showCockpit(on) {
    var cf = $('cockpitFrame'); if (cf) cf.classList.toggle('on', !!on);
    /* 콕핏에서는 외부 차체 숨김 */
    if (G.player && G.player.car) G.player.car.lod.visible = !on;
  }
  function resetVehicleToTrack(v) {
    if (!G.track) return;
    var s = v.s, idx = Math.floor(s / G.track.ds) % G.track.count;
    var p = G.track.samples[idx];
    v.x = p.x; v.z = p.z; v.yaw = Math.atan2(p.tx, p.tz);
    v.vx = 8; v.vy = 0; v.omega = 0; v.steer = 0; v.gear = 1; v.rpm = v.spec.idleRpm; v.trackIdx = idx; v.d = 0;
    if (G.player && G.player.veh === v) G.camInit = false;
  }

  /* ── 토글 일시정지 ────────────────────────────────────────────────────── */
  function togglePause() {
    if (G.state !== 'racing' && G.state !== 'countdown') return;
    G.paused = !G.paused;
    $('pauseOverlay').hidden = !G.paused;
    if (G.paused) {
      Audio.silenceEngine();
      $('pauseSub').textContent = modeById(G.setup.mode).name + ' · ' + Tracks.get(G.setup.trackId).name + ' · ' + (root.Mini3D ? root.Mini3D.getMetrics().qualityLabel : G.quality) + ' 품질';
      segSet('pauseQualitySeg', G.save.settings.quality || 'auto');
      applyQuality();
      G.lastT = performance.now();
    } else { Audio.resume(); G.lastT = performance.now(); }
  }

  /* ── 결과 ─────────────────────────────────────────────────────────────── */
  function finishRacer(r) {
    if (r.finished) return;
    r.finished = true; r.finishTime = G.raceTime;
    if (r.isPlayer) {
      if (modeById(G.setup.mode).kind === 'free') return;
      G.state = 'finished'; G.finishPending = 1.0;
      Audio.beep(1320, 0.35, 0.3);
      playVoice('finish'); centerMsg('FINISH!', 1300, false);
    }
  }
  function showResults() {
    var mode = modeById(G.setup.mode), track = G.track, player = G.player;
    if (!player) return;
    var order = ranked();
    var me = order.indexOf(player) + 1;
    var base = 0, bonus = 0, title = '', sub = '';
    var kind = mode.kind;
    if (kind === 'race') {
      var tbl = { grandprix: [3000, 2000, 1500, 900, 600, 400], duel: [1800, 700], rally: [2200, 1400, 800, 500] }[mode.id] || [1000, 600, 400];
      base = tbl[me - 1] != null ? tbl[me - 1] : 300;
      if (me === 1) { G.save.records.wins = (G.save.records.wins || 0) + 1; }
      title = me === 1 ? '🏆 우승!' : (me + '위 완주');
      sub = mode.name + ' · ' + track.def.name + ' · ' + track.def.laps + '랩 · ' + driverDef().name;
    } else if (kind === 'time') {
      base = 900;
      var avg = track.racing.avgLap || 40;
      if (player.bestLap > 0 && player.bestLap <= avg * 1.18) { bonus = 1500; title = '🥇 골드 랩!'; }
      else if (player.bestLap > 0 && player.bestLap <= avg * 1.30) { bonus = 800; title = '🥈 실버 랩!'; }
      else if (player.bestLap > 0 && player.bestLap <= avg * 1.45) { bonus = 300; title = '🥉 브론즈 랩!'; }
      else title = '⏱️ 타임어택 완료';
      sub = '기준 랩 ' + fmtT(avg) + ' · ' + track.def.name;
    } else if (kind === 'drift') {
      base = 600 + Math.round(player.driftScore / 12);
      title = '💨 드리프트 완료';
      sub = '점수 ' + Math.round(player.driftScore).toLocaleString('ko-KR') + ' · ' + track.def.name;
    }
    if (kind !== 'free') G.save.records.races = (G.save.records.races || 0) + 1;
    /* 기록 갱신 */
    if (player.bestLap > 0) {
      var prev = G.save.records.bestLap[track.def.id];
      if (!prev || player.bestLap < prev) G.save.records.bestLap[track.def.id] = Math.round(player.bestLap * 100) / 100;
    }
    if (player.topSpeed > (G.save.records.topSpeed || 0)) G.save.records.topSpeed = Math.round(player.topSpeed);
    if (player.driftScore > (G.save.records.bestDrift || 0)) G.save.records.bestDrift = Math.round(player.driftScore);
    var earn = base + bonus + Math.round(player.driftScore / 25);
    G.save.credits = (G.save.credits || 0) + earn;
    saveGame();
    G.result = { earn: earn, pos: me };

    var rows = order.map(function (r, i) {
      var nm = r.isPlayer ? 'YOU (' + r.def.name + ')' : r.def.name + ' (AI)';
      var gap = r.finished ? fmtT(r.finishTime) : ('+' + (player.raceDist - r.raceDist).toFixed(0) + 'm');
      return '<tr class="' + (r.isPlayer ? 'me' : '') + '"><td>' + (i + 1) + '</td><td>' + nm + '</td><td>' + (r.finished ? fmtT(r.finishTime) : '-') + '</td><td>' + fmtT(r.bestLap) + '</td></tr>';
    }).join('');

    var podium = (kind === 'race' && me <= 3) || (kind === 'time' && bonus > 0);
    var podiumWin = (kind === 'race' && me === 1) || (kind === 'time' && bonus === 1500);
    $('resultBody').innerHTML =
      '<h2>JuGu Racing 3D</h2>' +
      (podium ? '<div class="result-podium' + (podiumWin ? ' win' : '') + '" role="img" aria-label="포디움 트로피"></div>' : '') +
      '<div class="result-hero"><div class="result-pos">' + (kind === 'race' ? me + '위' : '완료') + '</div><div><div class="rt">' + title + '</div><div class="rs">' + sub + '</div></div></div>' +
      '<div class="res-grid">' +
        '<div class="res-item gold"><div class="k">최고 랩타임</div><div class="v">' + fmtT(player.bestLap) + '</div></div>' +
        '<div class="res-item"><div class="k">최고 속도</div><div class="v">' + Math.round(player.topSpeed) + ' km/h</div></div>' +
        '<div class="res-item"><div class="k">드리프트 점수</div><div class="v">' + Math.round(player.driftScore).toLocaleString('ko-KR') + '</div></div>' +
        '<div class="res-item"><div class="k">획득 크레딧</div><div class="v">+₡ ' + earn.toLocaleString('ko-KR') + '</div></div>' +
        '<div class="res-item full"><div class="k">총 레이스 시간 · 랩</div><div class="v">' + fmtT(player.finishTime) + ' · ' + player.lapTimes.map(function (t) { return fmtT(t); }).join(' / ') + '</div></div>' +
      '</div>' +
      (G.racers.length > 1 ? '<table class="res-table"><thead><tr><th>#</th><th>드라이버</th><th>완주</th><th>베스트 랩</th></tr></thead><tbody>' + rows + '</tbody></table>' : '');
    $('resultOverlay').hidden = false;
    $('hud').hidden = true;
    showCockpit(false);
  }

  function quitToLobby() {
    disposeRace();
    if (G.rain) G.rain = null;
    $('hud').hidden = true; $('pauseOverlay').hidden = true; $('resultOverlay').hidden = true; $('loading').hidden = true;
    $('lobby').hidden = false;
    try { resetSpeedLines(); } catch (eSL) {}
    var gl = $('gl'); if (gl) gl.style.display = 'none';
    FB.hide();
    FB.active = false;
    document.documentElement.dataset.render = 'lobby';
    G.state = 'lobby'; G.paused = false;
    Audio.silenceEngine();
    renderLobby();
  }

  /* ── 랭킹 ─────────────────────────────────────────────────────────────── */
  function ranked() {
    return G.racers.slice().sort(function (a, b) {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.raceDist - a.raceDist;
    });
  }

  /* ── 러버밴딩: 플레이어-AI 진행도(그리드 오프셋 + 누적 주행거리) 격차로 AI 속도 배율 보정 ── */
  function updateRubberBand(r, dt) {
    var drv = r.driver, p = G.player;
    if (!drv || !p || !p.veh || typeof AI.rubberTarget !== 'function') return;
    var gap = ((p.gridS || 0) + p.raceDist) - ((r.gridS || 0) + r.raceDist);   /* + 이면 플레이어가 앞섬 */
    var target = AI.rubberTarget(drv.diffKey || 'medium', gap);
    var k = clamp(dt * ((AI.RUBBER && AI.RUBBER.rate) || 0.9), 0, 1);
    var cur = Number(drv.rubber);
    if (!isFinite(cur)) cur = 1;
    drv.rubber = cur + (target - cur) * k;
  }

  /* ── 레이스 업데이트 ──────────────────────────────────────────────────── */
  function updateRace(dt) {
    var mode = modeById(G.setup.mode), player = G.player, i, r;
    if (!player) return;
    var totalLaps = mode.laps || 0;

    /* 카운트다운 */
    if (G.state === 'countdown') {
      G.countdownT -= dt;
      var n = Math.ceil(G.countdownT - 0.9);   /* 3,2,1 */
      var cd = $('countdown');
      if (n >= 1 && n <= 3 && n !== G.cdShown) {
        G.cdShown = n; cd.textContent = String(n); cd.classList.remove('go'); Audio.beep(760, 0.14, 0.28);
        playVoice('count' + n);
      } else if (G.countdownT <= 0.9 && G.cdShown !== 0) {
        G.cdShown = 0; cd.textContent = 'GO!'; cd.classList.add('go'); Audio.beep(1320, 0.4, 0.32);
        playVoice('go');
        G.state = 'racing'; G.raceTime = 0;
        G.racers.forEach(function (rc) { rc.prevS = rc.veh.s; rc.veh.frozen = false; });
        setTimeout(function () { if (G.state === 'racing') { cd.textContent = ''; } }, 900);
      }
      /* 카운트다운 중: 제자리 고정(frozen) — 플레이어 스로틀은 공회전으로 반영 */
      for (i = 0; i < G.racers.length; i++) {
        var rv = G.racers[i].veh; rv.frozen = true;
        if (G.racers[i].isPlayer) rv.setInput({ throttle: G.input.up ? 1 : (G.input.throttle || 0), brake: 0, steer: 0 });
        else rv.setInput({ throttle: 0, brake: 0, steer: 0 });
      }
      G.world.update(dt);
    } else {
      /* 플레이어 입력 */
      for (i = 0; i < G.racers.length; i++) G.racers[i].veh.frozen = false;
      if (!player.finished || G.state === 'racing') {
        var steerIn = (G.input.left ? 1 : 0) - (G.input.right ? 1 : 0);
        var thr = G.input.up ? 1 : (G.input.throttle || 0);
        var brk = G.input.down ? 1 : (G.input.brake || 0);
        var hb = G.input.hb ? 1 : (G.input.handbrake || 0);
        if (G.state === 'finished') { thr = 0; brk = 1; hb = 0; steerIn = 0; }
        player.veh.setInput({ throttle: thr, brake: brk, steer: steerIn, handbrake: hb });
      }
      /* AI (러버밴딩은 실제 플레이어 주행 중일 때만 — attachPlayerDriver 데모 드라이버에는 미적용) */
      var rbOn = (G.state === 'racing' && player && player.veh && !player.driver);
      for (i = 0; i < G.racers.length; i++) {
        r = G.racers[i];
        if (r.driver) {
          if (!r.isPlayer && rbOn) updateRubberBand(r, dt);
          if (r.finished) r.veh.setInput({ throttle: 0.15, brake: 0.25, steer: r.driver ? 0 : 0 });
          else r.driver.update(dt, G.world.vehicles, G.raceTime);
        }
      }
      G.world.update(dt);
      if (G.state === 'racing') G.raceTime += dt;
    }

    /* 월드 → 시각·기록 갱신 */
    var L = G.track.length, ds = G.track.ds, N = G.track.count, S = G.track.samples;
    if (G.wheels) {
      var dummy = G.wheelDummy || (G.wheelDummy = new THREE.Object3D());
      dummy.rotation.order = 'YXZ';
      var wi = 0;
    }
    for (i = 0; i < G.racers.length; i++) {
      r = G.racers[i];
      var v = r.veh;
      /* 노면 높이 보간 */
      var si = ((v.trackIdx % N) + N) % N;
      var sp = S[si], sp2 = S[(si + 1) % N];
      var frac = clamp((v.s - sp.s) / (ds || 1), 0, 1);
      r.y = lerp(sp.y, sp2.y, frac);
      /* 서스펜션 */
      var sus = v.sus;
      var lod = r.car.lod;
      lod.position.set(v.x, r.y + clamp(sus.heave, -0.12, 0.12), v.z);
      lod.rotation.y = v.yaw;
      lod.rotation.x = clamp(-sus.pitch, -0.09, 0.09);
      lod.rotation.z = clamp(sus.roll, -0.1, 0.1);
      if (r.isPlayer && G.camKeys[G.camMode] === 'cockpit') lod.visible = false; else lod.visible = true;
      /* 브레이크등·헤드라이트 */
      r.car.tailMat.emissiveIntensity = v.brake > 0.1 ? 2.8 : (G.track.def.sky.night ? 1.1 : 0.55);
      r.car.headMat.emissiveIntensity = G.track.def.sky.night ? 2.4 : 0.85;
      /* 휠: GLB 분리 휠 노드는 직접 회전·조향, 절차적 차량은 공용 InstancedMesh.
         [v3.0.0 · Low TRI/DC 예산] Low 품질은 GLB 휠 노드를 숨기고 공용 InstancedMesh 휠로 통일한다(휠 회전·조향 동일). */
      var hideWheels = (r.isPlayer && G.camKeys[G.camMode] === 'cockpit');
      var glbWheels = (r.car.glb && r.car.wheels && r.car.wheels.length);
      var lowInstWheels = (G.quality === 'low');
      /* Meshy GT 처럼 바퀴가 바디 메시에 포함된 GLB — 품질과 무관하게 공용 Instanced 휠을 항상 숨김(이중 바퀴 방지) */
      if (r.car.embeddedWheels) hideWheels = true;
      if (glbWheels) {
        var gwList = r.car.wheels;
        for (var gw = 0; gw < gwList.length; gw++) {
          var wn = gwList[gw];
          if (wn.wheel) { wn.wheel.rotation.x = v.wheelAngle; wn.wheel.visible = !lowInstWheels; }
          if (wn.steer) wn.steer.rotation.y = v.steer;
        }
      }
      if (G.wheels) {
        var dummy = G.wheelDummy;
        var wl = r.car.wheelLocal, wr = r.car.wheelRadius;
        var cy = Math.cos(v.yaw), sy = Math.sin(v.yaw);
        hideWheels = hideWheels || (glbWheels && !lowInstWheels);
        for (var w = 0; w < 4; w++) {
          var loc = wl[w];
          var wy = loc.y + (sus.wheel[w] || 0) * 0.35;
          var lx = loc.x, lz = loc.z;
          /* 로컬→월드 (월드x = lx*cos+lz*sin, 월드z = -lx*sin+lz*cos) */
          var wxp = v.x + lx * cy + lz * sy;
          var wzp = v.z - lx * sy + lz * cy;
          dummy.position.set(wxp, r.y + wy, wzp);
          dummy.rotation.set(v.wheelAngle, v.yaw + (loc.steer ? v.steer : 0), 0);
          dummy.scale.set(hideWheels ? 0.0001 : 0.26 * (r.def.dims.wid / 1.9), hideWheels ? 0.0001 : wr, hideWheels ? 0.0001 : wr);
          dummy.updateMatrix();
          G.wheels.setMatrixAt(i * 4 + w, dummy.matrix);
        }
      }

      /* 진행도·랩 */
      if (G.state === 'racing' || G.state === 'finished' || G.state === 'countdown') {
        if (v.trackIdx >= 0) {
          var diff = v.s - r.prevS;
          if (diff < -L / 2) diff += L; else if (diff > L / 2) diff -= L;
          if (G.state !== 'countdown') r.raceDist += diff;
          var crossed = (diff > 0 && r.prevS > L * 0.70 && v.s < L * 0.30);
          if (crossed && G.state === 'racing' && !r.finished) {
            if (!r.started) { r.started = true; r.lap = 1; r.lapStart = G.raceTime; }
            else {
              var lt = G.raceTime - r.lapStart;
              if (lt > 2) {
                r.lapTimes.push(lt);
                if (!r.bestLap || lt < r.bestLap) r.bestLap = lt;
              }
              r.lapStart = G.raceTime; r.lapsDone++; r.lap = r.lapsDone + 1;
              if (totalLaps > 0 && r.lapsDone >= totalLaps) finishRacer(r);
              else if (r.isPlayer && totalLaps > 0) {
                Audio.beep(1040, 0.12, 0.2);
                if (r.lap === totalLaps) { playVoice('final'); centerMsg('FINAL LAP!', 1600, false); }
              }
            }
          }
          r.prevS = v.s;
        }
      }
      /* 드리프트 점수 */
      if (G.state === 'racing' && v.slipAngle > 0.19 && v.speedKmh > 28 && v.onRoad) {
        r.driftT = 0.9; r.driftActive = true;
        r.driftCombo = Math.min(3.2, r.driftCombo + dt * 0.9);
        r.driftScore += v.speedKmh * v.slipAngle * dt * 1.15 * r.driftCombo;
      } else if (r.driftActive) {
        r.driftT -= dt;
        if (r.driftT <= 0) { r.driftActive = false; r.driftCombo = 0; }
      }
      /* 최고속도 */
      if (v.speedKmh > r.topSpeed) r.topSpeed = v.speedKmh;
      /* 역주행 */
      var tangDir = Math.sin(v.yaw) * sp.tx + Math.cos(v.yaw) * sp.tz;
      if (G.state === 'racing' && tangDir < -0.35 && v.speedKmh > 12) r.wrongWayT += dt; else r.wrongWayT = Math.max(0, r.wrongWayT - dt * 2);
      r.wrongWay = r.wrongWayT > 1.0;

      /* 충돌 사운드(플레이어) */
      if (r.isPlayer) {
        if (v.wallHit > 0 && r.prevWallHit <= 0) { Audio.crash(0.75); G.shake = 0.5; }
        else if (v.carHit > 0 && r.prevCarHit <= 0) { Audio.crash(0.6); G.shake = 0.35; }
        r.prevWallHit = v.wallHit; r.prevCarHit = v.carHit;
      }
    }
    if (G.wheels) G.wheels.instanceMatrix.needsUpdate = true;

    /* 랭킹 */
    var order = ranked();
    for (i = 0; i < order.length; i++) order[i].position = i + 1;

    /* 입자 스폰 */
    spawnEffects(dt);
    updateParticles(dt);

    /* 사운드 */
    if (!G.paused && G.save.settings.sound) {
      var pv = player.veh;
      Audio.update(pv.rpm, pv.throttle, pv.speedKmh, pv.skid, pv.offRoad, pv.gear);
      var mb = $('btnMute'); if (mb) mb.textContent = G.save.settings.sound ? '🔊' : '🔇';
    }
    /* [2027-01-02 JGRFX] High 전용 반사·대기산란·입자 업데이트 */
    if (G.fx) { try { G.fx.update(dt, G); } catch (eFx) {} }

    /* 완료 대기 → 결과 */
    if (G.state === 'finished') {
      if (G.finishPending > 0) {
        G.finishPending -= dt;
        if (G.finishPending <= 0) { showResults(); return; }
      }
    }
  }

  function spawnEffects(dt) {
    if (!G.particles) return;
    var budget = Math.max(40, Math.min(G.particles.cap, (G.budget && G.budget.particles) || 250));
    if (G.particles.list.length > budget * 0.92) return;
    var def = G.track.def;
    for (var i = 0; i < G.racers.length; i++) {
      var r = G.racers[i], v = r.veh;
      if (v.speedKmh < 12) continue;
      var skid = v.skid, off = v.offRoad;
      var strong = (skid > 0.4) || (off && v.speedKmh > 25) || (def.env === 'neon' && v.speedKmh > 35);
      if (!strong) continue;
      if (Math.random() > (r.isPlayer ? 0.75 : 0.3)) continue;
      /* 뒷바퀴 위치 */
      var sy = Math.sin(v.yaw), cy = Math.cos(v.yaw);
      var side = Math.random() > 0.5 ? 1 : -1;
      var lx = side * r.car.wheelLocal[2].x, lz = r.car.wheelLocal[2].z;
      var px = v.x + lx * cy + lz * sy, pz = v.z - lx * sy + lz * cy;
      var py = r.y + 0.15;
      var col;
      if (def.env === 'rally' || off) col = [0.62, 0.5, 0.36];        /* 먼지 */
      else if (def.env === 'neon') col = [0.62, 0.72, 0.85];          /* 물보라 */
      else col = [0.85, 0.86, 0.9];                                    /* 타이어 연기 */
      var back = 0.6 * v.vx;
      spawnParticle(px + (Math.random() - 0.5) * 0.3, py, pz + (Math.random() - 0.5) * 0.3,
        -sy * back * 0.25 + (Math.random() - 0.5) * 1.5, 0.5 + Math.random() * 0.8, -cy * back * 0.25 + (Math.random() - 0.5) * 1.5,
        col[0], col[1], col[2], 0.55 + Math.random() * 0.45);
    }
    /* [2027-01-01 속도감] 부스트 스파크(고속 가감속 시 배기에서 튀는 오렌지 스파크) + 고속 주행 시 뒷바퀴 먼지 엷은 잔상 */
    for (var i2 = 0; i2 < G.racers.length; i2++) {
      var r2 = G.racers[i2]; if (!r2.isPlayer) continue;
      var v2 = r2.veh; if (v2.speedKmh < 55) break;
      var sy2 = Math.sin(v2.yaw), cy2 = Math.cos(v2.yaw);
      var budget2 = Math.max(40, Math.min(G.particles.cap, (G.budget && G.budget.particles) || 250));
      if (G.particles.list.length > budget2 * 0.86) break;
      if (v2.throttle > 0.7 && Math.random() < (G.quality === 'low' ? 0.14 : (G.quality === 'medium' ? 0.26 : 0.42))) {
        var bx = v2.x - sy2 * (2.15 + Math.random() * 0.25), bz = v2.z - cy2 * (2.15 + Math.random() * 0.25);
        spawnParticle(bx + (Math.random() - 0.5) * 0.5, r2.y + 0.16 + Math.random() * 0.1, bz + (Math.random() - 0.5) * 0.5,
          -sy2 * (2 + Math.random() * 3) + (Math.random() - 0.5) * 2.4, 0.35 + Math.random() * 1.5, -cy2 * (2 + Math.random() * 3) + (Math.random() - 0.5) * 2.4,
          1.0, 0.5 + Math.random() * 0.26, 0.12, 0.2 + Math.random() * 0.24);
      }
      if (v2.speedKmh > 125 && def.env !== 'neon' && Math.random() < (G.quality === 'low' ? 0.08 : 0.18)) {
        var side2 = Math.random() > 0.5 ? 1 : -1;
        var lx2 = side2 * r2.car.wheelLocal[2].x, lz2 = r2.car.wheelLocal[2].z;
        var wx2 = v2.x + lx2 * cy2 + lz2 * sy2, wz2 = v2.z - lx2 * sy2 + lz2 * cy2;
        spawnParticle(wx2, r2.y + 0.1 + Math.random() * 0.12, wz2,
          -sy2 * 1.6 + (Math.random() - 0.5) * 0.9, 0.3 + Math.random() * 0.5, -cy2 * 1.6 + (Math.random() - 0.5) * 0.9,
          0.72, 0.68, 0.62, 0.3 + Math.random() * 0.22);
      }
    }
  }

  /* ── 스피드 라인 (가장자리 절제된 방사형 스트릭 · 2D 캠버스 오버레이) ──────── */
  var _sl = { cvs: null, ctx: null, w: 0, h: 0, t: 0, alpha: 0 };
  function ensureSpeedLines() {
    if (_sl.cvs) return;
    _sl.cvs = $('speedLines'); if (!_sl.cvs) return;
    _sl.ctx = _sl.cvs.getContext('2d');
  }
  function resizeSpeedLines() {
    ensureSpeedLines(); if (!_sl.cvs) return;
    var sc = 0.6;   /* 내부 해상도 60% — GPU 부담 최소 */
    _sl.w = Math.max(1, Math.round(root.innerWidth * sc)); _sl.h = Math.max(1, Math.round(root.innerHeight * sc));
    _sl.cvs.width = _sl.w; _sl.cvs.height = _sl.h;
  }
  function resetSpeedLines() {
    _sl.alpha = 0; _sl.t = 0;
    if (_sl.ctx) _sl.ctx.clearRect(0, 0, _sl.w, _sl.h);
    if (_sl.cvs) _sl.cvs.style.opacity = '0';
  }
  function drawSpeedLines(kmh, dt) {
    ensureSpeedLines(); if (!_sl.ctx) return;
    /* [2027-01-02] High: 120km/h+ 에서 속도 비례로 강해지는 방사형 스피드 라인 */
    var target = (G.quality === 'high') ? clamp((kmh - 118) / 140, 0, 1) : clamp((kmh - 110) / 150, 0, 1);
    if (G.quality === 'low') target *= 0.5;
    _sl.alpha += (target - _sl.alpha) * Math.min(1, dt * 6);
    if (_sl.alpha < 0.02) { if (_sl.cvs.style.opacity !== '0') _sl.cvs.style.opacity = '0'; _sl.t = 0; return; }
    if (!_sl.w) resizeSpeedLines();
    _sl.cvs.style.opacity = String(Math.min(1, _sl.alpha).toFixed(3));
    _sl.t += dt;
    var ctx = _sl.ctx, w = _sl.w, h = _sl.h, cx = w / 2, cy = h * 0.46;
    ctx.clearRect(0, 0, w, h);
    var n = G.quality === 'low' ? 10 : (G.quality === 'medium' ? 18 : 26);
    ctx.lineCap = 'round';
    var tick = Math.floor(_sl.t * 16);
    for (var i = 0; i < n; i++) {
      var sd = i * 12.9898 + tick * 4.13;
      var r1 = Math.abs((Math.sin(sd * 1.37) * 43758.5453) % 1);
      var r2 = Math.abs((Math.sin(sd * 2.71) * 12543.21) % 1);
      var ang = r1 * Math.PI * 2;
      var rad = 0.62 + r2 * 0.34;
      var len = (0.05 + r1 * 0.16) * _sl.alpha;
      var ca = Math.cos(ang), sa = Math.sin(ang);
      var x0 = cx + ca * rad * w * 0.5, y0 = cy + sa * rad * h * 0.54;
      var x1 = cx + ca * (rad + len) * w * 0.5, y1 = cy + sa * (rad + len) * h * 0.54;
      var a = (0.08 + 0.26 * r2) * _sl.alpha;
      ctx.strokeStyle = 'rgba(255,244,226,' + a.toFixed(3) + ')';
      ctx.lineWidth = 0.9 + r1 * 2.0;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    }
  }

  /* ── 카메라 ───────────────────────────────────────────────────────────── */
  function updateCamera(dt, snap) {
    var player = G.player; if (!player || !G.camera) return;
    var v = player.veh, cam = G.camera;
    var y = player.y;
    var sy = Math.sin(v.yaw), cy = Math.cos(v.yaw);
    var kmh = v.speedKmh;
    var mode = G.camKeys[G.camMode];
    var tx, ty, tz, lx, ly, lz, fovT = 62;
    if (mode === 'chase') {
      var dist = 6.6 + kmh * 0.006, h = 2.55 + kmh * 0.002;
      tx = v.x - sy * dist; ty = y + h; tz = v.z - cy * dist;
      lx = v.x + sy * 5.5; ly = y + 1.0; lz = v.z + cy * 5.5;
      fovT = 60 + clamp(kmh / 260, 0, 1) * 20;
    } else if (mode === 'bumper') {
      tx = v.x + sy * 1.75; ty = y + 0.78; tz = v.z + cy * 1.75;
      lx = v.x + sy * 22; ly = y + 0.9; lz = v.z + cy * 22;
      fovT = 68 + clamp(kmh / 260, 0, 1) * 18;
    } else if (mode === 'cockpit') {
      var cd = 0.20;
      tx = v.x + sy * cd; ty = y + 1.08 - clamp(v.sus.pitch, -0.1, 0.1) * 0.6; tz = v.z + cy * cd;
      lx = v.x + sy * 20; ly = ty + 0.15; lz = v.z + cy * 20;
      fovT = 72 + clamp(kmh / 260, 0, 1) * 14;
      /* 콕핏: 요에 맞춰 차체 롤 반영 */
      lx = v.x + Math.sin(v.yaw - v.steer * 0.25) * 20; lz = v.z + Math.cos(v.yaw - v.steer * 0.25) * 20;
    } else { /* replay */
      G.camOrbit += dt * 0.35;
      var rad = 10.5, ang = v.yaw + Math.PI + G.camOrbit * 0.5 + 0.9;
      tx = v.x + Math.sin(ang) * rad; ty = y + 3.6 + Math.sin(G.camOrbit * 0.7) * 1.2; tz = v.z + Math.cos(ang) * rad;
      lx = v.x; ly = y + 0.8; lz = v.z;
      fovT = 52;
    }
    var kPos = snap || !G.camInit ? 1 : clamp(dt * (mode === 'chase' ? 7.5 : 16), 0, 1);
    if (G.camInit && mode !== 'replay') {
      G.camPos.x = lerp(G.camPos.x, tx, kPos); G.camPos.y = lerp(G.camPos.y, ty, kPos); G.camPos.z = lerp(G.camPos.z, tz, kPos);
    } else {
      if (mode === 'replay' && G.camInit) { G.camPos.x = lerp(G.camPos.x, tx, clamp(dt * 3.5, 0, 1)); G.camPos.y = lerp(G.camPos.y, ty, clamp(dt * 3.5, 0, 1)); G.camPos.z = lerp(G.camPos.z, tz, clamp(dt * 3.5, 0, 1)); }
      else { G.camPos.set(tx, ty, tz); }
    }
    if (mode === 'cockpit' || mode === 'bumper') { G.camPos.set(tx, ty, tz); }
    G.camInit = true;
    /* 충격 흔들림 */
    var sh = 0;
    if (G.shake > 0) { G.shake = Math.max(0, G.shake - dt * 1.8); sh = G.shake * 0.12; }
    cam.position.set(G.camPos.x + (Math.random() - 0.5) * sh, G.camPos.y + (Math.random() - 0.5) * sh, G.camPos.z);
    /* [2027-01-01 속도감] 고속 주행 미세 카메라 진동 — 속도²에 비례, Low는 약하게 */
    if (kmh > 45 && mode !== 'replay' && !snap) {
      var kf = clamp((kmh - 45) / 205, 0, 1);
      var vib = kf * kf * (G.quality === 'low' ? 0.010 : (G.quality === 'high' ? 0.034 : 0.020));
      if (vib > 0.0005) {
        var tv = (G.raceTime || 0) * 41;
        cam.position.x += Math.sin(tv * 1.13) * vib;
        cam.position.y += Math.sin(tv * 1.71 + 1.3) * vib * 0.75;
        cam.position.z += Math.cos(tv * 0.93 + 0.4) * vib * 0.4;
      }
    }
    G.camLook.set(lx, ly, lz);
    cam.up.set(0, 1, 0);
    cam.lookAt(G.camLook);
    cam.fov = snap ? fovT : lerp(cam.fov, fovT, clamp(dt * 4, 0, 1));
    cam.updateProjectionMatrix();

    /* 태양/그림자 카메라 추적 */
    if (G.sun && G.track) {
      var sd = G.track.def.sky.sunDir;
      G.sun.target.position.set(v.x, y, v.z);
      G.sun.position.set(v.x + sd[0] * 90, y + sd[1] * 90, v.z + sd[2] * 90);
      G.sun.target.updateMatrixWorld();
    }
  }

  /* ── HUD ──────────────────────────────────────────────────────────────── */
  function fmtT(t) {
    if (!t || t <= 0 || !isFinite(t)) return '--:--.--';
    var m = Math.floor(t / 60), s = t - m * 60;
    return (m > 0 ? m + ':' + (s < 10 ? '0' : '') : '') + s.toFixed(2);
  }
  function fmtTimer(t) {
    if (t < 0) t = 0;
    var m = Math.floor(t / 60), s = t - m * 60;
    return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s.toFixed(2);
  }
  function centerMsg(msg, dur, warn) {
    var el = $('centerMsg'); if (!el) return;
    el.textContent = msg; el.classList.toggle('warn', !!warn); el.classList.add('on');
    G.msgT = (dur || 1500) / 1000;
  }
  function updateHUD(dt) {
    var player = G.player; if (!player) return;
    var v = player.veh, mode = modeById(G.setup.mode);
    /* 메시지 타이머 */
    if (G.msgT > 0) { G.msgT -= dt; if (G.msgT <= 0) $('centerMsg').classList.remove('on'); }
    /* 프레임 스로틀(2차) */
    G.hudT -= dt;
    if (G.hudT > 0) return;
    G.hudT = 0.05;

    $('speedVal').textContent = Math.round(v.speedKmh);
    $('gearVal').textContent = v.gear < 0 ? 'R' : v.gear;
    var rf = clamp((v.rpm - v.spec.idleRpm) / (v.spec.redlineRpm - v.spec.idleRpm), 0, 1);
    $('rpmArc').setAttribute('stroke-dasharray', (212 * rf).toFixed(1) + ' 300');
    $('rpmFill').style.width = Math.round(rf * 100) + '%';

    var totalLaps = mode.laps || 0;
    var lapNow = clamp(player.lapsDone + 1, 1, totalLaps || 99);
    $('lapVal').textContent = totalLaps ? (lapNow + '/' + totalLaps) : 'FREE';
    if (G.racers.length > 1) {
      $('posBox').style.display = '';
      $('posVal').textContent = player.position + '/' + G.racers.length;
    } else $('posBox').style.display = 'none';
    $('timer').textContent = fmtTimer(G.raceTime);
    $('bestLap').textContent = (player.bestLap ? 'BEST ' + fmtT(player.bestLap) : 'BEST --:--.--');
    var db = $('driftBox');
    if (player.driftScore > 0.5 || mode.kind === 'drift') {
      db.classList.add('on');
      $('driftVal').textContent = Math.round(player.driftScore).toLocaleString('ko-KR');
      $('driftCombo').textContent = player.driftActive ? ('COMBO ×' + (1 + Math.round(player.driftCombo * 10) / 10)) : '';
    } else db.classList.remove('on');
    if (player.wrongWay) centerMsg('⚠ 역주행 — 반대 방향입니다', 300, true);
    else if (G.msgT <= 0) $('centerMsg').classList.remove('on');

    /* 미니맵 (탭당 1회) */
    G.mapT -= 0.05;
    if (G.mapT <= 0) { G.mapT = 0.1; drawMinimap(); }
  }

  /* ── 렌더 ─────────────────────────────────────────────────────────────── */
  function renderFrame(dt) {
    if (G.state === 'lobby' || G.state === 'boot' || !G.scene) return;
    if (G.renderMode === '2d') {
      FB.render(G);
      return;
    }
    if (!G.renderer || !G.camera) return;
    /* [2027-01-02 JGRFX] High 전용 경량 모션블러(120km/h+ 방사형, 최대 5탭 1패스) + ACES 영화 색감 그레이드 */
    var usePost = !!(G.post && G.quality === 'high' && G.renderMode === 'webgl' && G.player);
    if (usePost) {
      var kmh = G.player.veh.speedKmh;
      var spd = clamp((kmh - 112) / 150, 0, 1);
      var strength = (G.save.settings.motionBlur ? spd * spd * 0.085 + spd * 0.012 : 0);
      var u = G.post.mat.uniforms;
      u.uStrength.value = strength;
      u.uGrade.value = 1.0;
      u.uVig.value = (G.quality === 'high' ? 0.55 : 0) + spd * 0.55;   /* 고속 비네트 */
      var gr = (root.JGRFX && root.JGRFX.grade(presetOfTrack())) || { sh: [1, 1, 1], hi: [1, 1, 1], sat: 1, con: 1 };
      u.uShadowTint.value.set(gr.sh[0], gr.sh[1], gr.sh[2]);
      u.uHighTint.value.set(gr.hi[0], gr.hi[1], gr.hi[2]);
      u.uSat.value = gr.sat; u.uContrast.value = gr.con;
      G.renderer.setRenderTarget(G.post.rt);
      G.renderer.render(G.scene, G.camera);
      G.renderer.setRenderTarget(null);
      G.rawRender(G.post.scene, G.post.cam);
      return;
    }
    G.renderer.render(G.scene, G.camera);
  }

  /* ── 메인 루프 ────────────────────────────────────────────────────────── */
  function frame(now) {
    G.rafId = requestAnimationFrame(frame);
    var rawDt = (now - G.lastT) / 1000;
    G.lastT = now;
    if (!(rawDt > 0)) rawDt = 0.016;
    var dt = Math.min(rawDt, 0.3);

    /* FPS 계측(실제 벽시계 기준) */
    G.fpsAcc += rawDt; G.fpsFrames++;
    if (G.fpsAcc >= 0.5) { G.fps = G.fpsFrames / G.fpsAcc; G.fpsAcc = 0; G.fpsFrames = 0; }

    if (G.state === 'lobby' || G.state === 'boot') {
      /* 로비: 3D 개러지 쇼룸만 스테이지 영역에 렌더 */
      if (G.showroom && G.renderMode === 'webgl' && G.renderer && !document.hidden) {
        try { G.showroom.render(now, dt); } catch (eSr) {}
      }
      return;
    }
    if (G.state === 'racing' || G.state === 'countdown' || G.state === 'finished') {
      if (!G.paused) {
        updateRace(dt);
        if (G.state !== 'finished' || G.result) updateCamera(dt, false);
        if (G.state === 'racing' || G.state === 'countdown' || G.state === 'finished') updateHUD(dt);
      }
      if (G.player) drawSpeedLines(G.player.veh.speedKmh, dt);
      renderFrame(dt);
    }
  }

  /* ── 부팅 ─────────────────────────────────────────────────────────────── */
  function boot() {
    G.save = loadSave();
    G.setup = null;
    G.save.settings.manual = !!G.save.settings.manual;
    bootRenderer();
    bindInput();
    applySoundSetting();
    document.documentElement.dataset.render = 'lobby';
    G.state = 'lobby';
    G.lastT = performance.now();
    renderLobby();
    /* 터치 기기 클래스 */
    try {
      var touch = ('ontouchstart' in root) || (navigator.maxTouchPoints > 0) || root.innerWidth <= 820;
      document.body.classList.toggle('touch', touch); document.body.classList.toggle('no-touch', !touch);
    } catch (e) {}
    /* 저장된 품질 설정 적용 */
    try { if (root.Mini3D && G.save.settings.quality !== 'auto') root.Mini3D.setQuality(G.save.settings.quality); } catch (e) {}
    if (root.Mini3D) { try { G.quality = root.Mini3D.getMetrics().quality; G.budget = root.Mini3D.getMetrics().budget; } catch (e) {} }
    /* CC0 GLB 차량 모델 백그라운드 로드(실패·file:// 시 절차적 모델 자동 폴백) */
    try { if (G.renderMode === 'webgl') Cars.loadModels(THREE, './models/cars/', function (st) { try { console.log('[racing] CC0 GLB 차량 모델', st.ok + '/' + st.total, '로드'); } catch (e) {} if (G.state === 'lobby') { try { renderLobby(); } catch (eR) {} } }); } catch (eL) {}
    try { if (G.renderMode === 'webgl') Tracks.loadBuildings(THREE, './models/buildings/', function (st) { try { console.log('[racing] CC0 GLB 건물 모델', st.ok + '/' + st.total, '로드'); } catch (e) {} }); } catch (eB) {}
    G.rafId = requestAnimationFrame(frame);
    /* 대기 중 숨겨진 로딩 제거 */
    $('loading').hidden = true;
  }

  /* 디버그/QA API */
  G.api = {
    startRace: startRace, quitToLobby: quitToLobby, togglePause: togglePause, cycleCamera: cycleCamera,
    forceFallback2D: function () { switchTo2D('qa-forced'); },
    restore3D: restore3D,
    resetCar: function () { if (G.player) resetVehicleToTrack(G.player.veh); },
    attachPlayerDriver: function (diff, skill) {
      if (!G.player || !G.track) return false;
      G.player.driver = new AI.Driver(G.player.veh, G.track, { difficulty: diff || 'hard', skill: skill || 1.0, resetToTrack: function (v) { resetVehicleToTrack(v); } });
      return true;
    },
    detachPlayerDriver: function () { if (G.player) G.player.driver = null; },
    /* 렌더 없이 레이스 로직을 고정 dt 로 빠르게 시뮬레이션(QA·회귀 테스트용) */
    simulate: function (secs, dt) {
      dt = dt || 1 / 60; var n = Math.max(0, Math.round(secs / dt));
      for (var i = 0; i < n; i++) {
        if (G.state === 'racing' || G.state === 'countdown' || G.state === 'finished') updateRace(dt);
        else break;
      }
      return G.api.getInfo();
    },
    setSetup: function (o) { Object.assign(G.setup || {}, o); if (o.mode) G.save.selected.mode = o.mode; if (o.trackId) G.save.selected.trackId = o.trackId; if (o.carId) G.save.selected.carId = o.carId; saveGame(); },
    getInfo: function () {
      var m = null; try { m = root.Mini3D ? root.Mini3D.getMetrics() : null; } catch (e) {}
      var info = { state: G.state, paused: G.paused, renderMode: G.renderMode, quality: G.quality, budget: G.budget, fps: Math.round(G.fps * 10) / 10,
        weather: presetOfTrack(), fx: G.fx ? G.fx.state() : null, voice: { last: VOICE.last, played: VOICE.played, blocked: VOICE.blocked, err: VOICE.err },
        mode: G.setup ? G.setup.mode : null, trackId: G.setup ? G.setup.trackId : null, carId: G.setup ? G.setup.carId : null,
        camMode: G.camKeys[G.camMode], camName: G.camNames[G.camMode], raceTime: G.raceTime, countdownT: G.countdownT,
        renderer: G.renderer ? { calls: G.renderer.info.render.calls, triangles: G.renderer.info.render.triangles, geometries: G.renderer.info.memory.geometries, textures: G.renderer.info.memory.textures, pixelRatio: G.renderer.getPixelRatio(), size: [G.renderer.domElement.width, G.renderer.domElement.height] } : null,
        mini3d: m, models: Cars.modelsInfo ? Cars.modelsInfo() : null, buildings: Tracks.buildingsInfo ? Tracks.buildingsInfo() : null,
        racers: G.racers.map(function (r) {
          return { name: r.name, def: r.def.id, isPlayer: r.isPlayer, x: Math.round(r.veh.x * 100) / 100, z: Math.round(r.veh.z * 100) / 100, y: Math.round(r.y * 100) / 100,
            s: Math.round(r.veh.s * 10) / 10, d: Math.round(r.veh.d * 100) / 100, speedKmh: Math.round(r.veh.speedKmh * 10) / 10, gear: r.veh.gear, rpm: Math.round(r.veh.rpm),
            lap: r.lap, lapsDone: r.lapsDone, lapTimes: r.lapTimes, bestLap: r.bestLap, position: r.position, raceDist: Math.round(r.raceDist * 10) / 10,
            finished: r.finished, finishTime: r.finishTime, topSpeed: Math.round(r.topSpeed * 10) / 10, driftScore: Math.round(r.driftScore),
            slipAngle: Math.round(r.veh.slipAngle * 1000) / 1000, offRoad: r.veh.offRoad, onRoad: r.veh.onRoad, wallHit: r.veh.wallHit > 0, carHit: r.veh.carHit > 0,
            wrongWay: r.wrongWay, hasDriver: !!r.driver, glb: !!r.car.glb, escActive: !!r.veh.escActive, escTorque: Math.round(r.veh.escTorque || 0), tcsCut: Math.round((r.veh.tcsCut || 0) * 100) / 100 };
        })
      };
      return info;
    },
    getShowroom: function () { try { return G.showroom ? G.showroom.state() : null; } catch (e) { return null; } },
    getFx: function () { try { return G.fx ? G.fx.state() : null; } catch (e) { return null; } },
    setWeather: function (id) { return applyWeatherPreset(id); },
    getVoice: function () { return { last: VOICE.last, played: VOICE.played, blocked: VOICE.blocked, primed: VOICE.primed, err: VOICE.err, allowed: voiceAllowed() }; },
    playVoice: function (n) { return playVoice(n); },
    selectDriver: function (id) {
      var d = root.JGRDrivers ? root.JGRDrivers.get(id) : null;
      if (!d || d.id !== id) return false;
      G.save.selected.driverId = id; saveGame(); if (G.state === 'lobby') renderLobby(); return true;
    }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})(typeof window !== 'undefined' ? window : globalThis);
