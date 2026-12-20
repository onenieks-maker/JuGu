/* =====================================================================
 * HEROES: RISE OF LEGENDS — BATTLE ENGINE (Canvas 2.5D)
 * 3 영웅 실시간 교체 · 5 적 AI · DESTROYER 4단계 보스 · 2.5D 패럴랙스 · Web Audio
 * ===================================================================== */
(function (global) {
  'use strict';

  const DATA = global.GAME_DATA;
  const Save = global.GameSave;
  const A = global.GameAudio;
  const V4 = global.HEROES_V4 || null;

  const DEPTH_W = 420; // depth 1.0 = 420 world px (floor depth scale)
  const B = {
    active: false, raf: null, lastT: 0, paused: false,
    phase: 'idle', mode: 'stage', stageId: null, stage: null,
    time: 0, hitstop: 0, timeScale: 1, timeScaleT: 0,
    W: 1280, H: 800, dpr: 1, narrow: false, quality: 'high',
    floorBackY: 420, floorFrontY: 690, zoomBase: 1,
    cam: { x: 0, z: 0, Z: 1, zoomMul: 1, zoomTarget: 1, shake: 0, sx: 0, sy: 0, focusX: 140 },
    worldLen: 3500, gateLockX: null,
    heroes: [], activeIdx: 0, swapCd: 0, pendingSwitch: 0,
    ult: 0, ultAnim: null, ultUsed: 0, combo: 0, comboT: 0, maxCombo: 0,
    enemies: [], boss: null, projectiles: [], areas: [], particles: [], dmgTexts: [], effects: [], queue: [],
    waves: [], nextWaveIdx: 0, bossSpawned: false, bossAt: 0,
    infWave: 0, infTimer: 0, infScale: 1,
    introT: 0, isBossIntro: false, victoryT: 0, bannerT: 0, phaseToastT: 0, cutinT: 0, flashA: 0, flashColor: '#fff',
    autoAdvance: true, autoAttack: false, holdAttack: false,
    keys: {}, wDownT: 0, joy: { active: false, id: null, x: 0, y: 0 },
    uid: 0, kills: 0, damageDealt: 0, startTimeReal: 0,
    stats: { basics: 0, actives: 0, specials: 0, dodges: 0, swaps: 0, supports: 0, ults: 0, hits: 0, bossPhases: 0, telegraphs: 0, coopAttacks: 0, bossSpecials: 0, bossUltimates: 0 },
    resultShown: false, sfxLast: {},
    // ===== v2.0 확장 =====
    bots: [], randBossT: 26, randBossCount: 0, bonusGold: 0, comboMilestones: {}, rareDrop: false, rareDropFx: 0,
    vibLast: 0, vibSupported: (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function'),
    ultChainCount: 0, lastUltEndT: -99, skillsUsed: 0, bossHits: 0, randomBossKills: 0, doomIntroT: 0,
    // ===== v3.0 CINEMATIC OVERHAUL =====
    use3d: false, ev: null, evBannerT: 0, killStreak: 0, killStreakT: 0, ultReadyNotified: false,
    legendaryDrop: false, edgeT: 0, ultKills: 0, slowmoT: 0, waveRewardArmed: false,
    finalBoss: false, bossRaid: false, lastRealDt: 0.016,
    // ===== v3.1 INFINITY WAR UPDATE =====
    iwTheme: null, iwFinal: false, iwCut: null, iwStats: null, stoneCd: {},
    enemyFreeze: 0, enemyWeaken: 0, heroTimeSlow: 0, heroReverseT: 0, rewindFx: 0, iwStatusT: 0,
    iwFinalPending: false, iwFinalStarted: false,
    // ===== v3.2 UNIVERSE / DOOMSDAY =====
    ds: null,
    // ===== v4.0 COMBAT & BALANCE =====
    diff: null, coop: null, coopT: 8, bossDeathT: 0, bossDefeatDelay: 2.3
  };

  let canvas, ctx, imgBg = null, imgBoss = null;
  const el = {};

  function $(id) { return document.getElementById(id); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function rnd1(n) { const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); }
  function sgn(v) { return v < 0 ? -1 : 1; }
  function nowMs() { return performance.now(); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function playSfx(name, gap) {
    const t = nowMs();
    if (gap && B.sfxLast[name] && t - B.sfxLast[name] < gap) return;
    B.sfxLast[name] = t;
    if (A) A.sfx(name);
  }

  /* ---- v2: 5단계 차등 진동 + 미지원 기기 대체 연출 ---- */
  // 0:일반 1:강공격 2:크리티컬 3:궁극기 4:보스 처치
  // 0:일반 1:연속 콤보 2:강공격 3:크리티컬 4:필살기 5:보스 처치
  const VIB_PATTERNS = [[8], [14, 10, 12], [24, 14, 24], [34, 20, 40], [55, 30, 90, 30, 140], [80, 50, 160, 50, 240, 60, 320]];
  const VIB_LABELS = ['일반', '연속 콤보', '강공격', '크리티컬', '필살기', '보스 처치'];
  function vibrate(tier, gapMs) {
    if (!B.active) return;
    const st = Save.state;
    if (st && st.settings && st.settings.vibrate === false) return;
    const t = nowMs();
    if (gapMs && t - B.vibLast < gapMs) return;
    B.vibLast = t;
    if (navigator && typeof navigator.vibrate === 'function') {
      try { navigator.vibrate(VIB_PATTERNS[tier] || VIB_PATTERNS[0]); B.vibSupported = true; return; } catch (e) {}
    }
    B.vibSupported = false;
    // PC·미지원 기기: 화면 흔들림 · 엣지 플래시 · 화면 플래시로 시각 충격 대체
    addShake(2 + tier * 2.5);
    if (tier >= 2) edgeFlash(tier >= 5 ? '#ffe066' : '#ffffff', 0.35 + tier * 0.12);
    if (tier >= 3) flashScreen(tier >= 5 ? '#ffe066' : '#ffffff', 0.18 + tier * 0.04);
  }

  /* ===================== 초기화 ===================== */
  function init() {
    canvas = $('battle-canvas');
    ctx = canvas.getContext('2d');
    const ids = ['hud-mode-tag', 'hud-stage-name', 'hud-progress-fill', 'hud-progress-label', 'hud-gold-val',
      'hud-teamhp-fill', 'hud-teamhp-lag', 'hud-teamhp-text', 'boss-bar', 'boss-name', 'boss-phase-label',
      'boss-hp-fill', 'boss-hp', 'hud-combo', 'hud-combo-num', 'hud-wave', 'hud-banner', 'hud-phase-toast',
      'swap-bar', 'btn-pause', 'btn-dodge', 'btn-auto-adv', 'btn-auto-atk', 'btn-cam-view', 'joystick', 'joy-knob',
      'btn-ult', 'btn-active', 'btn-special', 'btn-attack', 'ult-gauge', 'active-cd', 'special-cd', 'ult-cd',
      'lbl-active', 'lbl-special', 'lbl-basic', 'dodge-cd', 'ult-cutin', 'cutin-img', 'cutin-name', 'cutin-sub',
      'boss-intro', 'battle-overlay', 'battle-flash', 'boss-intro-img', 'btn-skill3', 'skill3-cd', 'lbl-skill3',
      'hud-hero-gauge', 'hg-label', 'hg-fill', 'hg-val', 'hg-pips', 'boss-intro-name', 'boss-intro-sub', 'cutin-empty',
      'battle3d-canvas', 'dmg-layer', 'battle-edge', 'battle-vignette', 'hud-event-banner', 'heb-sub', 'heb-title',
      'hud-rage-chip', 'rage-chip-t', 'hud-survival-chip', 'survival-chip-t', 'hud-support-chip', 'support-chip-t',
      'hud-killstreak', 'event-blackout', 'eb-tag', 'eb-title', 'eb-sub',
      'hud-stones', 'hud-iw-status', 'hw-phase', 'stone-bar', 'stone-cut', 'sc-space', 'sc-stars', 'sc-stage',
      'sc-orb', 'sc-orb-core', 'sc-orb-ico', 'sc-halo', 'sc-cap-sub', 'sc-cap-title', 'stone-get-notify',
      'sgn-tag', 'sgn-stone', 'sgn-name', 'sgn-sub', 'sgn-count', 'iw-status-overlay', 'iw-status-text',
      'btn-union', 'union-gauge', 'union-cd', 'hud-ds-cycle'];
    ids.forEach(function (id) { el[id] = $(id); });
    if (global.Battle3D) { try { global.Battle3D.init(); } catch (e) {} }
    imgBg = new Image(); imgBg.src = 'assets/bg_city.jpg';
    imgBoss = new Image(); imgBoss.src = 'assets/boss_destroyer.jpg';

    window.addEventListener('resize', function () { if (B.active) resize(); });
    window.addEventListener('orientationchange', function () { setTimeout(function () { if (B.active) resize(); }, 200); });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden && B.active && !B.paused && (B.phase === 'fight' || B.phase === 'intro')) pause(true);
    });
    bindInput();
    bindButtons();
  }

  function resize() {
    const W = window.innerWidth || 1280;
    const H = window.innerHeight || 800;
    B.W = W; B.H = H;
    const q = (Save.state && Save.state.settings.quality) || 'high';
    B.quality = q;
    const cap = q === 'high' ? 2 : q === 'medium' ? 1.5 : 1;
    B.dpr = Math.min(window.devicePixelRatio || 1, cap);
    canvas.width = Math.round(W * B.dpr);
    canvas.height = Math.round(H * B.dpr);
    ctx.setTransform(B.dpr, 0, 0, B.dpr, 0, 0);
    const narrow = W < 700;
    B.narrow = narrow;
    B.floorBackY = Math.round(H * (narrow ? 0.43 : 0.52));
    B.floorFrontY = Math.round(H * (narrow ? 0.655 : 0.86));
    B.zoomBase = narrow ? clamp(W / 620, 0.58, 1) : (W < 1000 ? W / 900 : 1);
    B.cam.Z = B.zoomBase * B.cam.zoomMul;
    if (global.Battle3D && global.Battle3D.available()) { try { global.Battle3D.resize(W, H, window.devicePixelRatio || 1); } catch (e) {} }
  }

  /* ===================== 시작 / 종료 ===================== */
  function start(opts) {
    const st = Save.state;
    stopLoopOnly();
    B.mode = opts.mode || 'stage';
    B.stageId = opts.stageId || null;
    const IW = (DATA.INFINITY && DATA.INFINITY.STAGE_MAP) ? DATA.INFINITY : null;
    B.stage = B.mode === 'stage' ? DATA.STAGES_DB[B.stageId] : (B.mode === 'infinity' ? ((IW && IW.STAGE_MAP[B.stageId]) || (IW && IW.FINAL) || null) : (B.mode === 'doomsday' ? ((DATA.UNIVERSE && DATA.UNIVERSE.DOOMSDAY) || null) : null));
    B.chapter = (B.stage && B.stage.chapter) ? B.stage.chapter : 1;
    B.iwTheme = (B.stage && B.stage.theme && DATA.CHAPTER_THEMES && DATA.CHAPTER_THEMES[B.stage.theme]) ? B.stage.theme : null;
    B.iwFinal = B.mode === 'infinity' && B.stageId === 'iw-final';
    // [v4.0] 스테이지별 난이도 커브 — 플레이어 스탯과 무관한 고정 밸런스
    B.diff = V4 ? V4.stageBalance(B.stage, B.mode, { clearCount: (st && st.progress && st.progress.bossClears) || 0 }) : null;
    B.coop = null; B.coopT = (B.diff && B.diff.coopInterval) || 0; B.bossDeathT = 0; B.bossDefeatDelay = 2.3;
    // 단계별 순차 개방 강제: 잠긴 스테이지는 직접 호출로도 진입할 수 없다.
    if (B.mode === 'infinity' && B.stage) {
      const iwAllowed = B.iwFinal ? Save.isFinalSnapUnlocked() : Save.isInfinityStageUnlocked(B.stageId);
      if (!iwAllowed) {
        if (global.UI && global.UI.toast) global.UI.toast(B.iwFinal ? ('🔒 ' + Save.finalSnapLockReason()) : ('🔒 STAGE ' + ((B.stage.num || 1) - 1) + '를 먼저 클리어하세요.'), 'error');
        B.active = false; return false;
      }
    }
    if (B.mode === 'stage' && B.stage && !Save.isStageUnlocked(B.stageId)) {
      if (global.UI && global.UI.toast) global.UI.toast('🔒 이전 스테이지를 먼저 클리어하세요.', 'error');
      B.active = false; return false;
    }
    // [v3.2] PART 4 DOOMSDAY — PART 1~3 완료 후 개방 (잠금 시 사유 표시, 직접 호출도 차단)
    if (B.mode === 'doomsday') {
      if (!B.stage) { B.active = false; return false; }
      if (!(Save.isDoomsdayUnlocked && Save.isDoomsdayUnlocked())) {
        if (global.UI && global.UI.toast) global.UI.toast((Save.doomsdayLockReason && Save.doomsdayLockReason()) || '🔒 PART 1~3을 완료하면 개방됩니다.', 'error');
        B.active = false; return false;
      }
    }
    B.active = true; B.paused = false; B.resultShown = false;
    B.time = 0; B.hitstop = 0; B.timeScale = 1; B.timeScaleT = 0;
    B.enemies = []; B.boss = null; B.projectiles = []; B.areas = []; B.particles = []; B.dmgTexts = []; B.effects = []; B.queue = [];
    B.ult = 0; B.ultAnim = null; B.ultUsed = 0; B.combo = 0; B.comboT = 0; B.maxCombo = 0;
    B.swapCd = 0; B.pendingSwitch = 0; B.kills = 0; B.damageDealt = 0;
    B.waves = []; B.nextWaveIdx = 0; B.bossSpawned = false; B.bossAt = 0; B.gateLockX = null;
    B.infWave = 0; B.infTimer = 1.0; B.infScale = 1;
    B.introT = 0; B.isBossIntro = false; B.victoryT = 0; B.bannerT = 0; B.phaseToastT = 0; B.cutinT = 0; B.flashA = 0;
    B.stats = { basics: 0, actives: 0, specials: 0, dodges: 0, swaps: 0, supports: 0, ults: 0, hits: 0, bossPhases: 0, telegraphs: 0, coopAttacks: 0, bossSpecials: 0, bossUltimates: 0, bossPhaseHistory: [], bossPatterns: {} };
    B.bots = []; B.randBossT = 26; B.randBossCount = 0; B.bonusGold = 0; B.comboMilestones = {}; B.rareDrop = false; B.rareDropFx = 0;
    B.ultChainCount = 0; B.lastUltEndT = -99; B.skillsUsed = 0; B.bossHits = 0; B.randomBossKills = 0; B.doomIntroT = 0;
    B.uid = 0; B.startTimeReal = nowMs();
    B.ev = makeEvState(); B.evBannerT = 0; B.killStreak = 0; B.killStreakT = 0; B.ultReadyNotified = false;
    B.legendaryDrop = false; B.edgeT = 0; B.ultKills = 0; B.slowmoT = 0; B.waveRewardArmed = false;
    B.finalBoss = false; B.bossRaid = false;
    B.coop = null; B.coopT = (B.diff && B.diff.coopInterval) || 0; B.bossDeathT = 0; B.bossDefeatDelay = 2.3;
    B.iwCut = null; B.iwFinalPending = false; B.iwFinalStarted = false;
    B.ds = null;
    B.iwStats = { stoneCasts: {}, summon: 0, wideLaser: 0, teleport: 0, clones: 0, magic: 0, timeStop: 0, reverse: 0, rewind: 0, stoneBlast: 0, ultimate: 0, phase2: 0, stones: [] };
    B.stoneCd = {}; B.enemyFreeze = 0; B.enemyWeaken = 0; B.heroTimeSlow = 0; B.heroReverseT = 0; B.rewindFx = 0;
    if (el['stone-cut']) { el['stone-cut'].classList.add('hidden'); el['stone-cut'].className = 'stone-cut hidden'; }
    if (el['stone-get-notify']) el['stone-get-notify'].classList.remove('show');
    if (el['iw-status-overlay']) el['iw-status-overlay'].classList.remove('on');
    if (el['btn-union']) el['btn-union'].classList.toggle('show', B.mode === 'doomsday');
    if (el['hud-ds-cycle']) { el['hud-ds-cycle'].classList.toggle('hidden', B.mode !== 'doomsday'); el['hud-ds-cycle'].textContent = ''; }
    if (el['stone-bar']) el['stone-bar'].innerHTML = '';
    if (el['hud-stones']) el['hud-stones'].innerHTML = '';
    if (el['hw-phase']) el['hw-phase'].textContent = '';
    B.autoAdvance = (B.mode === 'stage' || B.mode === 'boss') ? st.settings.autoAdvance !== false : false;
    B.autoAttack = st.settings.autoAttack === true;
    B.keys = {}; B.holdAttack = false; B.joy.active = false; B.joy.x = 0; B.joy.y = 0;
    B.cam = { x: 0, z: 0, Z: B.cam ? B.cam.Z : 1, zoomMul: 1, zoomTarget: 1, shake: 0, sx: 0, sy: 0, focusX: 140 };

    if (global.UI) global.UI.showScreen('battle');
    // v3: Three.js 3D 전투 렌더러 활성화 (WebGL/THREE 미지원 또는 설정 OFF 시 기존 2D 폴백 유지)
    B.use3d = !!(global.Battle3D && global.Battle3D.available() && !(st.settings && st.settings.render3d === false));
    if (el['battle3d-canvas'] && canvas) {
      el['battle3d-canvas'].style.display = B.use3d ? 'block' : 'none';
      canvas.style.display = B.use3d ? 'none' : 'block';
    }
    if (B.use3d) { try { if (global.Battle3D.setUserQuality) global.Battle3D.setUserQuality(st.settings.quality || 'high'); else global.Battle3D.quality = st.settings.quality || 'high'; global.Battle3D.reset(); } catch (e) {} }
    ['hud-event-banner', 'event-blackout', 'battle-edge', 'hud-killstreak', 'hud-rage-chip', 'hud-survival-chip', 'hud-support-chip'].forEach(function (id) { if (el[id]) { el[id].classList.remove('show'); el[id].classList.remove('on'); if (/chip/.test(id)) el[id].classList.add('hidden'); } });
    if (el['btn-ult']) el['btn-ult'].classList.remove('pulse');
    resize();
    el['battle-overlay'].classList.add('hidden');
    el['battle-overlay'].innerHTML = '';
    el['boss-intro'].classList.add('hidden');
    el['ult-cutin'].classList.add('hidden');
    el['boss-bar'].classList.add('hidden');
    el['hud-wave'].classList.add('hidden');
    el['hud-combo'].classList.remove('show');
    el['hud-banner'].classList.remove('show');
    el['hud-phase-toast'].classList.remove('show');
    el['battle-flash'].style.opacity = '0';
    el['boss-hp'].classList.remove('enraged');
    if (el['hud-hero-gauge']) el['hud-hero-gauge'].classList.add('hidden');
    if (el['ult-cutin']) { el['ult-cutin'].classList.remove('hidden'); el['ult-cutin'].classList.add('hidden'); }

    // 모드별 월드
    if (B.mode === 'stage') {
      B.worldLen = B.stage.worldLen;
      B.waves = B.stage.waves.map(function (w) { return { at: w.at, enemies: w.enemies.map(function (e) { return { type: e.type, elite: !!e.elite, midBoss: !!e.midBoss }; }) }; });
      B.bossAt = B.stage.boss ? B.stage.boss.at : 0;
      B.autoAdvance = st.settings.autoAdvance !== false;
    } else if (B.mode === 'boss') {
      B.worldLen = 1150;
      B.autoAdvance = st.settings.autoAdvance !== false;
    } else if (B.mode === 'infinity') {
      B.worldLen = B.stage.worldLen;
      B.waves = B.stage.waves.map(function (w) { return { at: w.at, enemies: w.enemies.map(function (e) { return { type: e.type, elite: !!e.elite, midBoss: !!e.midBoss }; }) }; });
      B.bossAt = B.stage.boss ? B.stage.boss.at : 0;
      B.autoAdvance = st.settings.autoAdvance !== false;
    } else if (B.mode === 'doomsday') {
      B.worldLen = 1500;
      B.waves = [];
      B.bossAt = 0;
      B.autoAdvance = false;
    } else {
      B.worldLen = 1500;
    }

    buildHeroes();
    if (A) A.setHeroTheme(B.heroes[B.activeIdx] ? B.heroes[B.activeIdx].id : null);
    refreshSwapBar();
    updateSkillLabels();
    el['btn-auto-adv'].textContent = '자동 전진 ' + (B.autoAdvance ? 'ON' : 'OFF');
    el['btn-auto-adv'].classList.toggle('on', B.autoAdvance);
    el['btn-auto-atk'].textContent = '자동 공격 ' + (B.autoAttack ? 'ON' : 'OFF');
    el['btn-auto-atk'].classList.toggle('on', B.autoAttack);
    syncCamChip();

    // HUD 타이틀
    if (B.mode === 'stage') {
      el['hud-mode-tag'].textContent = 'CH.' + (B.stage ? B.stage.chapter : 1);
      el['hud-stage-name'].textContent = B.stageId + ' ' + B.stage.name;
      el['hud-gold-val'].textContent = '0';
    } else if (B.mode === 'infinity') {
      el['hud-mode-tag'].textContent = B.iwFinal ? 'FINAL EVENT' : ('STAGE ' + B.stage.num);
      el['hud-stage-name'].textContent = (B.stage.title || B.stage.name || '');
      el['hud-gold-val'].textContent = '0';
    } else if (B.mode === 'boss') {
      el['hud-mode-tag'].textContent = 'BOSS';
      el['hud-stage-name'].textContent = '보스 도전 · DESTROYER Lv.' + (1 + st.progress.bossClears);
      el['hud-gold-val'].textContent = '0';
    } else if (B.mode === 'doomsday') {
      el['hud-mode-tag'].textContent = 'DOOMSDAY';
      el['hud-stage-name'].textContent = 'FINAL DOOM — 최후의 결전';
      el['hud-gold-val'].textContent = '0';
    } else {
      el['hud-mode-tag'].textContent = 'WAVE';
      el['hud-stage-name'].textContent = '무한 웨이브';
      el['hud-gold-val'].textContent = '0';
    }
    el['hud-progress-fill'].style.width = '0%';
    el['hud-progress-label'].textContent = '0%';

    // 보스 인트로 or 스테이지 시작 배너
    B.phase = 'intro';
    if (B.mode === 'boss') {
      spawnBoss(1 + st.progress.bossClears * 0.25, 1 + st.progress.bossClears * 0.1);
      beginBossIntro();
    } else if (B.mode === 'stage') {
      B.introT = 1.15;
      showBanner('STAGE ' + B.stageId, B.stage.name, 1.15);
      if (A) A.setTrack('battle');
    } else if (B.mode === 'infinity') {
      B.introT = 1.45;
      showBanner(B.iwFinal ? 'THE FINAL SNAP' : ('STAGE ' + B.stage.num), B.stage.title || B.stage.name, 1.45);
      if (A) {
        if (B.iwFinal) {
          A.setBossTheme('iw_snap'); A.setTrack('boss', true);
        } else {
          A.setBossTheme(null); A.setTrack('battle', true);
        }
      }
    } else if (B.mode === 'doomsday') {
      B.introT = 1.6;
      showBanner('DOOMSDAY — FINAL EVENT', 'FINAL DOOM — 최후의 둠 강림', 1.6);
      initDoomsday();
    } else {
      B.introT = 1.15;
      showBanner('INFINITE WAVE', '살아남아 최고 기록을 세워라', 1.15);
      if (A) A.setTrack('battle');
    }
    if (A) A.unlock();
    if (B.mode === 'boss' && A) { A.setBossTheme(null); A.setTrack('boss'); }
    if (A) A.applySettings(st.settings);
    refreshStoneUI();

    // v2: 아이언 둠 선봉 등장 연출 (위압적 강림)
    const leadHero = B.heroes[0];
    if (leadHero && leadHero.id === 'irondoom' && B.mode !== 'boss' && B.mode !== 'doomsday') {
      B.introT = Math.max(B.introT || 0, 1.9);
      showBanner('IRON DOOM', '마력 기계 군주 강림', 1.9);
      flashScreen('#7dffb0', 0.28); addShake(12); playSfx('doomCast');
      addEffect({ kind: 'ring', x: leadHero.x, depth: leadHero.depth, z: 0, r: 240, life: 0.9, color: '#7dffb0', big: true });
      addEffect({ kind: 'magicCircle', x: leadHero.x, depth: leadHero.depth, z: 4, r: 150, life: 1.3, color: '#7dffb0' });
      spawnSparks(leadHero.x, leadHero.depth, 40, '#7dffb0', 20, 320);
    }
    vibrate(2);

    B.lastT = 0;
    if (!B.raf) B.raf = requestAnimationFrame(frame);
  }

  function stopLoopOnly() {
    if (B.raf) { cancelAnimationFrame(B.raf); B.raf = null; }
  }

  function stop() {
    stopLoopOnly();
    B.active = false; B.paused = false; B.phase = 'idle';
    B.ultAnim = null;
    B.iwCut = null;
    if (el['stone-cut']) { el['stone-cut'].classList.add('hidden'); el['stone-cut'].className = 'stone-cut hidden'; }
    if (el['stone-get-notify']) el['stone-get-notify'].classList.remove('show');
    if (el['iw-status-overlay']) el['iw-status-overlay'].classList.remove('on');
    if (el['ult-cutin']) el['ult-cutin'].classList.add('hidden');
    if (el['boss-intro']) el['boss-intro'].classList.add('hidden');
    if (A) { A.duck(false); A.setBossTheme(null); A.setTrack('menu'); }
  }

  function buildHeroes() {
    const st = Save.state;
    B.heroes = [];
    for (let i = 0; i < 3; i++) {
      const id = st.team[i];
      const cfg = DATA.HEROES_DB[id];
      const stats = Save.heroStats(id);
      const hs = st.heroes[id];
      if (!cfg || !stats) {
        B.heroes.push({ id: id, cfg: { id: id, name: '빈 슬롯', skills: [{ cd: 0.5, mult: 1 }, { cd: 5, mult: 1 }, { cd: 9, mult: 1 }, { mult: 1 }], art: '', color: '#555' }, stats: { hp: 1, maxHp: 1, atk: 1, def: 1, crit: 0, atkSpd: 1, spd: 0, skillMults: [1, 1, 1, 1] }, hp: 1, maxHp: 1, alive: false, x: 140, depth: 0.55, facing: 1, z: 0, anim: 'DEATH', animT: 0, animDur: 1, atkCd: 0, activeCd: 0, specialCd: 0, dodgeCd: 0, invuln: 0, hitFlash: 0, guardT: 0, guardArmed: false, evo: 1, dodgeT: 0, launchT: 0 });
        continue;
      }
      B.heroes.push({
        id: id, cfg: cfg, stats: stats, hp: stats.maxHp, maxHp: stats.maxHp,
        x: B.mode === 'wave' ? 230 : (B.mode === 'boss' ? 210 : 140), depth: 0.55, facing: 1, z: 0,
        anim: 'IDLE', animT: 0, animDur: 0, alive: true,
        atkCd: 0, activeCd: 0, specialCd: 0, skill3Cd: 0, dodgeCd: 0, invuln: 0, hitFlash: 0,
        guardT: 0, guardArmed: false, guardMult: 1, dodgeT: 0, dodgeVX: 0, dodgeVD: 0,
        evo: hs ? hs.evolution : 1, supportPending: 0, launcher: 0, hitCount: 0,
        // v2 per-hero runtime
        rage: 0, enrageT: 0, arrowMode: 0, hitStreak: 0, streakT: 0,
        shield: 0, shieldT: 0, shieldMax: 0, phaseT: 0, phaseEmp: 0, mana: 100, burstLock: 0
      });
    }
    B.activeIdx = 0;
    // 첫 영웅이 죽은 경우 대비
    if (!B.heroes[0].alive) B.activeIdx = Math.max(0, B.heroes.findIndex(function (h) { return h.alive; }));
  }

  function refreshSwapBar() {
    const bar = el['swap-bar'];
    bar.innerHTML = '';
    B.heroes.forEach(function (h, i) {
      const btn = document.createElement('button');
      btn.className = 'swap-btn';
      btn.dataset.idx = String(i);
      btn.setAttribute('aria-label', h.cfg.name + ' 교체');
      btn.innerHTML = '<span class="sb-thumb">' + (h.cfg.art ? '<img src="' + h.cfg.art + '" alt="" loading="lazy">' : '<span class="sb-fallback" style="background:linear-gradient(160deg,' + (h.cfg.color || '#1e3a8a') + ',' + (h.cfg.color2 || '#0b1220') + ')">' + esc(String(h.cfg.name || '').slice(0, 1)) + '</span>') + '</span>' +
        '<span class="sb-info"><span class="sb-top"><span class="sb-key">' + (i + 1) + '</span><span class="sb-name">' + h.cfg.name + '</span></span>' +
        '<span class="sb-hp"><i></i></span></span>' +
        '<span class="sb-cd"></span>';
      btn.addEventListener('pointerdown', function (ev) { ev.preventDefault(); trySwap(i); });
      bar.appendChild(btn);
    });
  }

  function syncCamChip() {
    const b = el['btn-cam-view'];
    if (!b) return;
    const wide = !(Save.state && Save.state.settings && Save.state.settings.battleCam === 'normal');
    b.textContent = wide ? '시야 와이드' : '시야 기본';
    b.classList.toggle('on', wide);
  }

  function updateSkillLabels() {
    const h = B.heroes[B.activeIdx];
    if (!h) return;
    const short = h.cfg.shortLabels || {
      mymanman: ['공격', '리펄서 빔', '미사일', '노바 펄스', '유니빔'],
      captain: ['공격', '부메랑', '반격', '쉴드 러시', '실드스톰'],
      thor: ['공격', '해머', '낙뢰', '회오리', '썬더폴'],
      hulkman: ['분노 주먹', '지면 강타', '광역 충격파', '분노 폭발', '타이탄 스매시'],
      doctorstrange: ['비전탄', '블래스트', '실드', '포탈', '아가모토'],
      visionx: ['빔탄', '관통 빔', '보호막', '위상 전환', '오비탈 노바'],
      irondoom: ['에너지탄', '둠 마법진', '둠 봇', '마력 보호막', '둠스데이']
    }[h.id] || ['공격', '액티브', '특수', '스킬3', '궁극기'];
    el['lbl-basic'].textContent = short[0];
    el['lbl-active'].textContent = short[1];
    el['lbl-special'].textContent = short[2];
    if (el['lbl-skill3']) el['lbl-skill3'].textContent = short[3];
    // 궁극기 버튼 이름도 영웅별로
    const ultBtn = el['btn-ult']; if (ultBtn) { const nm = ultBtn.querySelector('.cb-name'); if (nm) nm.textContent = short[4] || '궁극기'; }
  }

  /* ===================== 입력 ===================== */
  function bindInput() {
    document.addEventListener('keydown', function (e) {
      if (!B.active || B.paused || B.phase === 'result') return;
      const code = e.code;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyS'].indexOf(code) >= 0) e.preventDefault();
      if (e.repeat) return;
      B.keys[code] = true;
      if (code === 'KeyW') { B.wDownT = nowMs(); return; }
      if (code === 'KeyJ') { B.keys[code] = true; tryBasic(); return; }
      if (code === 'KeyK') { tryActive(); return; }
      if (code === 'KeyL') { trySpecial(); return; }
      if (code === 'KeyU') { trySkill3(); return; }
      if (code === 'KeyR') { tryUlt(); return; }
      if (code === 'Space') { tryDodge(); return; }
      if (code === 'KeyQ' || code === 'Digit1') { trySwap(0); return; }
      if (code === 'KeyE' || code === 'Digit3') { trySwap(2); return; }
      if (code === 'Digit2') { trySwap(1); return; }
    });
    document.addEventListener('keyup', function (e) {
      B.keys[e.code] = false;
      if (e.code === 'KeyW') {
        const held = nowMs() - B.wDownT;
        if (held < 170) trySwap(1); // W 짧게 탭 → 영웅 2 교체, 길게 누르면 위 이동
      }
    });
    window.addEventListener('blur', function () { B.keys = {}; B.holdAttack = false; });

    // 조이스틱
    const joy = el['joystick'], knob = el['joy-knob'];
    function joyUpdate(ev) {
      const r = joy.getBoundingClientRect();
      let dx = ev.clientX - (r.left + r.width / 2);
      let dy = ev.clientY - (r.top + r.height / 2);
      const max = r.width * 0.36;
      const len = Math.hypot(dx, dy);
      if (len > max) { dx = dx / len * max; dy = dy / len * max; }
      B.joy.x = dx / max; B.joy.y = dy / max;
      knob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
    }
    joy.addEventListener('pointerdown', function (ev) {
      ev.preventDefault();
      B.joy.active = true; B.joy.id = ev.pointerId;
      try { joy.setPointerCapture(ev.pointerId); } catch (e) {}
      joyUpdate(ev);
    });
    joy.addEventListener('pointermove', function (ev) {
      if (!B.joy.active || ev.pointerId !== B.joy.id) return;
      ev.preventDefault(); joyUpdate(ev);
    });
    function joyEnd(ev) {
      if (ev.pointerId !== B.joy.id && B.joy.id != null) return;
      B.joy.active = false; B.joy.id = null; B.joy.x = 0; B.joy.y = 0;
      knob.style.transform = 'translate(0px,0px)';
    }
    joy.addEventListener('pointerup', joyEnd);
    joy.addEventListener('pointercancel', joyEnd);
  }

  function bindButtons() {
    function tapBtn(id, fn, opts) {
      const b = el[id];
      if (!b) return;
      b.addEventListener('pointerdown', function (ev) {
        ev.preventDefault();
        b.classList.add('pressed');
        if (opts && opts.hold) B.holdAttack = true;
        fn(ev);
      });
      ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (n) {
        b.addEventListener(n, function () {
          b.classList.remove('pressed');
          if (opts && opts.hold) B.holdAttack = false;
        });
      });
    }
    tapBtn('btn-attack', function () { tryBasic(); }, { hold: true });
    tapBtn('btn-active', function () { tryActive(); });
    tapBtn('btn-special', function () { trySpecial(); });
    tapBtn('btn-ult', function () { tryUlt(); });
    tapBtn('btn-dodge', function () { tryDodge(); });
    tapBtn('btn-skill3', function () { trySkill3(); });
    tapBtn('btn-union', function () { tryUnion(); });
    if (el['hud-hero-gauge']) {
      el['hud-hero-gauge'].addEventListener('pointerdown', function (ev) {
        ev.preventDefault();
      });
    }
    el['btn-pause'].addEventListener('click', function () { pause(false); });
    el['btn-auto-adv'].addEventListener('click', function () {
      B.autoAdvance = !B.autoAdvance;
      el['btn-auto-adv'].textContent = '자동 전진 ' + (B.autoAdvance ? 'ON' : 'OFF');
      el['btn-auto-adv'].classList.toggle('on', B.autoAdvance);
      if (Save.state) { Save.state.settings.autoAdvance = B.autoAdvance; Save.commit(); }
      playSfx('click');
    });
    el['btn-auto-atk'].addEventListener('click', function () {
      B.autoAttack = !B.autoAttack;
      el['btn-auto-atk'].textContent = '자동 공격 ' + (B.autoAttack ? 'ON' : 'OFF');
      el['btn-auto-atk'].classList.toggle('on', B.autoAttack);
      if (Save.state) { Save.state.settings.autoAttack = B.autoAttack; Save.commit(); }
      playSfx('click');
    });
    if (el['btn-cam-view']) el['btn-cam-view'].addEventListener('click', function () {
      if (!Save.state) return;
      Save.state.settings.battleCam = Save.state.settings.battleCam === 'normal' ? 'wide' : 'normal';
      Save.commit(); syncCamChip(); playSfx('click');
      if (global.UI && UI.toast) UI.toast('전투 카메라 시야: ' + (Save.state.settings.battleCam === 'wide' ? '와이드' : '기본'), 'ok');
    });
  }

  /* ===================== 유틸 (좌표/스폰) ===================== */
  function activeHero() { return B.heroes[B.activeIdx]; }
  function floorY(depth) { return B.floorBackY + depth * (B.floorFrontY - B.floorBackY); }
  function worldToScreen(x, depth, zAlt) {
    const Z = B.cam.Z;
    return {
      x: (x - B.cam.x) * Z,
      y: floorY(depth) - (zAlt || 0) * Z,
      s: Z * (0.78 + depth * 0.36)
    };
  }
  function enemyRadius(e) {
    if (e.isBoss) return 140;
    if (e.type === 'bulwark') return 34;
    if (e.air) return 24;
    return 26;
  }
  function inCircle(tx, td, cx, cd, r) {
    const dx = tx - cx, dy = (td - cd) * DEPTH_W * 0.72;
    return dx * dx + dy * dy <= r * r;
  }
  function addShake(v) { B.cam.shake = Math.min(40, Math.max(B.cam.shake, v)); }
  function flashScreen(color, a) { B.flashColor = color || '#fff'; B.flashA = Math.max(B.flashA, a || 0.5); el['battle-flash'].style.background = B.flashColor; }

  function addParticle(p) {
    const cap = B.quality === 'high' ? 340 : B.quality === 'medium' ? 190 : 90;
    if (B.particles.length >= cap) return;
    B.particles.push(p);
  }
  function spawnSparks(x, depth, z, color, n, speed, opts) {
    opts = opts || {};
    const mul = B.quality === 'high' ? 1 : B.quality === 'medium' ? 0.65 : 0.35;
    n = Math.max(1, Math.round(n * mul));
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = (speed || 160) * (0.35 + Math.random() * 0.85);
      addParticle({
        x: x + rand(-8, 8), depth: depth + rand(-0.03, 0.03), z: (z || 50) + rand(-14, 14),
        vx: Math.cos(a) * v, vz: Math.sin(a) * v * 0.8 + (opts.up || 40), g: opts.g != null ? opts.g : 320,
        life: 0.28 + Math.random() * 0.4, maxLife: 0.68,
        size: (opts.size || 2.6) * (0.6 + Math.random() * 0.8),
        color: color || '#ffd166', add: true, streak: opts.streak !== false
      });
    }
  }
  function spawnSmoke(x, depth, color, n) {
    const mul = B.quality === 'high' ? 1 : B.quality === 'medium' ? 0.6 : 0.3;
    n = Math.max(1, Math.round(n * mul));
    for (let i = 0; i < n; i++) {
      addParticle({
        x: x + rand(-20, 20), depth: depth + rand(-0.04, 0.04), z: rand(10, 70),
        vx: rand(-30, 30), vz: rand(30, 80), g: -10, life: rand(0.4, 0.9), maxLife: 0.9,
        size: rand(5, 12), color: color || 'rgba(120,140,170,0.5)', add: false, streak: false
      });
    }
  }
  function addDmgText(x, depth, z, text, color, crit, size) {
    if (B.dmgTexts.length > 48) B.dmgTexts.shift();
    B.dmgTexts.push({ x: x + rand(-10, 10), depth: depth, z: z || 70, text: String(text), color: color || '#fff', crit: !!crit, size: size || (crit ? 26 : 17), life: crit ? 0.95 : 0.72, maxLife: crit ? 0.95 : 0.72, vy: crit ? 120 : 90 });
  }
  function addEffect(fx) {
    if (B.effects.length > 90) B.effects.shift();
    fx.life = fx.life != null ? fx.life : 0.4;
    fx.maxLife = fx.life;
    B.effects.push(fx);
  }
  function schedule(delay, fn) { B.queue.push({ t: B.time + delay, fn: fn }); }

  function showBanner(text, sub, dur) {
    el['hud-banner'].innerHTML = (sub ? '<small>' + sub + '</small>' : '') + text;
    el['hud-banner'].classList.add('show');
    B.bannerT = dur || 1.1;
  }
  function showPhaseToast(html) {
    el['hud-phase-toast'].innerHTML = html;
    el['hud-phase-toast'].classList.add('show');
    B.phaseToastT = 1.5;
  }

  /* ===================== 영웅 행동 ===================== */
  function canAct(h) {
    return h && h.alive && B.phase === 'fight' && !B.ultAnim && h.dodgeT <= 0 && h.guardT <= 0;
  }
  function moveInput() {
    let mx = 0, md = 0;
    const k = B.keys;
    if (k['KeyA'] || k['ArrowLeft']) mx -= 1;
    if (k['KeyD'] || k['ArrowRight']) mx += 1;
    if (k['KeyS'] || k['ArrowDown']) md += 1;
    if (k['KeyW'] && (nowMs() - B.wDownT) > 160) md -= 1;
    if (B.joy.active) { mx += B.joy.x; md += B.joy.y; }
    if (B.heroReverseT > 0) { mx = -mx; md = -md; } // 타노스 '공격 패턴 역전' — 조작 반전
    return { x: clamp(mx, -1, 1), d: clamp(md, -1, 1) };
  }

  function aimAtEnemy(range) {
    const h = activeHero();
    let best = null, bd = 1e9;
    for (let i = 0; i < B.enemies.length; i++) {
      const e = B.enemies[i];
      if (e.dead) continue;
      const dx = e.x - h.x;
      if (Math.abs(dx) > range) continue;
      if (Math.abs(e.depth - h.depth) > 0.34 && !e.isBoss) continue;
      const score = Math.abs(dx) + Math.abs(e.depth - h.depth) * 300;
      if (score < bd) { bd = score; best = e; }
    }
    return best;
  }

  function tryBasic() {
    const h = activeHero();
    if (!canAct(h) || h.atkCd > 0) return;
    h.atkCd = Math.max(0.14, h.cfg.skills[0].cd / ((h.stats.atkSpd * (h.enrageT > 0 ? 1.3 : 1)) / h.cfg.base.atkSpd));
    const s = h.stats;
    const mult = s.skillMults[0] * h.cfg.skills[0].mult;
    const range = s.range || 220;
    const autoAim = !Save.state || Save.state.settings.autoAim !== false;
    const tgt = aimAtEnemy(range);
    if (tgt && (autoAim || h.id !== 'doctorstrange')) h.facing = sgn(tgt.x - h.x);
    h.anim = 'ATTACK'; h.animT = 0; h.animDur = h.id === 'thor' ? 0.44 : (h.id === 'doctorstrange' ? 0.25 : 0.3);
    B.stats.basics++;
    const dir = h.facing;
    if (isUniHero(h.id)) { uniBasic(h); return; }
    if (h.id === 'mymanman') {
      B.projectiles.push({
        kind: 'arc', x: h.x + 44 * dir, depth: h.depth, y: 66, vx: 1180 * dir, vd: 0, radius: 26,
        dmg: s.atk * mult, life: 0.55, pierce: 1, hitSet: {}, owner: 'player', src: 'basic',
        color: '#5fe6ff', kb: 70, stun: 0, hitstop: 0.025
      });
      addEffect({ kind: 'muzzle', x: h.x + 50 * dir, depth: h.depth, z: 66, dir: dir, life: 0.12, color: '#9ff3ff' });
      playSfx('shoot', 45);
    } else if (h.id === 'captain') {
      let hitAny = false;
      for (let i = 0; i < B.enemies.length; i++) {
        const e = B.enemies[i];
        if (e.dead) continue;
        const dx = e.x - h.x;
        const dd = Math.abs(e.depth - h.depth);
        if (dx * dir >= -36 && Math.abs(dx) <= range + 2 + enemyRadius(e) * 0.3 && dd <= 0.3) {
          damageEnemy(e, s.atk * mult, { src: 'basic', kb: 210, stun: 0.12, hitstop: 0.035, shake: 4, color: '#cfe6ff' });
          hitAny = true;
        }
      }
      addEffect({ kind: 'slash', x: h.x + 46 * dir, depth: h.depth, z: 62, dir: dir, r: 128, life: 0.22, color: '#9fd0ff' });
      if (hitAny) playSfx('hit', 50); else playSfx('dodge', 60);
    } else if (h.id === 'thor') {
      let hitAny = false;
      for (let i = 0; i < B.enemies.length; i++) {
        const e = B.enemies[i];
        if (e.dead) continue;
        const dx = e.x - h.x;
        const dd = Math.abs(e.depth - h.depth);
        if (dx * dir >= -46 && Math.abs(dx) <= range + 7 + enemyRadius(e) * 0.3 && dd <= 0.34) {
          damageEnemy(e, s.atk * mult, { src: 'basic', kb: 260, stun: 0.3, hitstop: 0.06, shake: 6, launch: 0.25, color: '#bfefff', lightning: true });
          hitAny = true;
        }
      }
      const ix = h.x + 86 * dir;
      addEffect({ kind: 'impact', x: ix, depth: h.depth, z: 20, r: 112, life: 0.32, color: '#8fe8ff' });
      addEffect({ kind: 'bolt', x: ix, depth: h.depth, z: 0, r: 60, life: 0.18, color: '#bfefff', big: false });
      spawnSparks(ix, h.depth, 30, '#bfefff', 10, 240, { streak: true });
      if (hitAny) playSfx('heavy', 70); else playSfx('dodge', 70);
    } else if (h.id === 'hulkman') {
      // 헐크맨: 광범위 근접 주먹
      let hitAny = false;
      for (let i = 0; i < B.enemies.length; i++) {
        const e = B.enemies[i];
        if (e.dead) continue;
        const dx = e.x - h.x, dd = Math.abs(e.depth - h.depth);
        if (dx * dir >= -34 && Math.abs(dx) <= range + 14 + enemyRadius(e) * 0.4 && dd <= 0.34) {
          damageEnemy(e, s.atk * mult, { src: 'basic', kb: 230, stun: 0.12, hitstop: 0.045, shake: 7, color: '#9dff7a' });
          hitAny = true;
        }
      }
      const ix = h.x + 84 * dir;
      addEffect({ kind: 'impact', x: ix, depth: h.depth, z: 16, r: 108, life: 0.28, color: '#9dff7a' });
      addEffect({ kind: 'slash', x: ix - 8 * dir, depth: h.depth, z: 58, dir: dir, r: 120, life: 0.2, color: '#b9ff9a' });
      spawnSparks(ix, h.depth, 34, '#9dff7a', hitAny ? 10 : 4, 230);
      if (h.enrageT > 0) {
        // 분노 폭발 중: 주먹에 충격파 동반
        for (let i = 0; i < B.enemies.length; i++) {
          const e = B.enemies[i];
          if (e.dead) continue;
          const dx = e.x - h.x;
          if (dx * dir > range + 10 && Math.abs(dx) <= 285 && Math.abs(e.depth - h.depth) <= 0.34) {
            damageEnemy(e, s.atk * mult * 0.42, { src: 'basic', kb: 140, hitstop: 0.02, shake: 3, color: '#ffb347' });
          }
        }
        addEffect({ kind: 'ring', x: ix, depth: h.depth, z: 0, r: 190, life: 0.3, color: '#ffb347', big: false });
        addShake(5);
      }
      playSfx('hulkSwing', 40);
      h.slamSeq = (h.slamSeq || 0) + 1;
      if (h.slamSeq % 4 === 0) {
        // v3: 헐크맨 전용 양손/지면 강타 피니셔
        addEffect({ kind: 'cracks', x: ix, depth: h.depth, z: 2, r: 150, life: 0.9, color: '#9dff7a' });
        addEffect({ kind: 'ring', x: ix, depth: h.depth, z: 0, r: 170, life: 0.4, color: '#b9ff9a', big: false });
        addEffect({ kind: 'impact', x: ix, depth: h.depth, z: 10, r: 140, life: 0.3, color: '#9dff7a' });
        addShake(9); edgeFlash('#9dff7a', 0.6); playSfx('groundSfx', 120); vibrate(2, 120);
        spawnSparks(ix, h.depth, 16, '#b9ff9a', 12, 300, { up: 120 });
        spawnSmoke(ix, h.depth, 'rgba(120,140,110,0.5)', 4);
        addDmgText(ix, h.depth, 120, '양손 강타!', '#b9ff9a', false, 15);
      }
      if (hitAny) playSfx('hulkSlam', 90);
    } else if (h.id === 'doctorstrange') {
      // 닥터 스트레인지: 양손 마법진에서 비전 에너지탄 발사 (최대 2명 관통)
      B.projectiles.push({
        kind: 'mystic', x: h.x + 46 * dir, depth: h.depth, y: 66, vx: 1140 * dir, vd: 0, radius: 22,
        dmg: s.atk * mult, life: 0.6, pierce: 2, hitSet: {}, owner: 'player', src: 'basic',
        color: '#ff9a3d', kb: 70, stun: 0, hitstop: 0.022, shake: 2
      });
      addEffect({ kind: 'muzzle', x: h.x + 50 * dir, depth: h.depth, z: 64, dir: dir, life: 0.12, color: '#ffb347' });
      addEffect({ kind: 'magicCircle', x: h.x + 52 * dir, depth: h.depth, z: 64, r: 34, life: 0.16, color: '#ff9a3d' });
      playSfx('dsBolt', 35);
    } else if (h.id === 'visionx') {
      const emp = h.phaseEmp > 0;
      B.projectiles.push({
        kind: 'vision', x: h.x + 44 * dir, depth: h.depth, y: 66, vx: 1300 * dir, vd: 0, radius: 24,
        dmg: s.atk * mult * (emp ? 1.4 : 1), life: 0.55, pierce: emp ? 3 : 2, hitSet: {}, owner: 'player', src: 'basic',
        color: '#7df9ff', kb: 70, stun: 0, hitstop: 0.025, shake: 2
      });
      addEffect({ kind: 'muzzle', x: h.x + 50 * dir, depth: h.depth, z: 66, dir: dir, life: 0.12, color: '#bff9ff' });
      playSfx('visionShot', 45);
    } else {
      // irondoom: 에너지탄 (마력 비례 추가 피해)
      const manaBonus = 1 + (h.mana || 0) * 0.0025;
      B.projectiles.push({
        kind: 'doomorb', x: h.x + 44 * dir, depth: h.depth, y: 66, vx: 880 * dir, vd: 0, radius: 26,
        dmg: s.atk * mult * manaBonus, life: 1.05, pierce: 1, hitSet: {}, owner: 'player', src: 'basic',
        color: '#7dffb0', kb: 90, stun: 0, hitstop: 0.03, shake: 3, explosionColor: '#3ddc84'
      });
      addEffect({ kind: 'muzzle', x: h.x + 50 * dir, depth: h.depth, z: 66, dir: dir, life: 0.14, color: '#7dffb0' });
      spawnSparks(h.x + 52 * dir, h.depth, 64, '#7dffb0', 5, 130);
      playSfx('doomBolt', 45);
    }
  }

  function tryActive() {
    const h = activeHero();
    if (!canAct(h) || h.activeCd > 0) return;
    const s = h.stats;
    const cdr = 1 - Math.min(0.4, (s.mods && s.mods.cdr) || 0);
    h.activeCd = h.cfg.skills[1].cd * cdr;
    const skMul = 1 + ((s.mods && s.mods.skillPct) || 0) / 100;
    const elemMul = (h.id === 'thor') ? 1 + ((s.mods && s.mods.elemDmg) || 0) / 100 : 1;
    const mult = s.skillMults[1] * h.cfg.skills[1].mult * skMul * elemMul;
    const tgt = aimAtEnemy(h.id === 'captain' ? 560 : 640);
    if (tgt) h.facing = sgn(tgt.x - h.x);
    const dir = h.facing;
    h.anim = 'SKILL'; h.animT = 0; h.animDur = 0.55;
    B.stats.actives++; B.skillsUsed++;
    if (isUniHero(h.id)) { uniActive(h, mult, dir, tgt); return; }
    if (h.id === 'mymanman') {
      const range = 640;
      for (let i = 0; i < B.enemies.length; i++) {
        const e = B.enemies[i];
        if (e.dead) continue;
        const dx = (e.x - h.x) * dir;
        if (dx >= -30 && dx <= range + enemyRadius(e) * 0.5 && Math.abs(e.depth - h.depth) <= 0.28) {
          damageEnemy(e, s.atk * mult, { src: 'skill', kb: 140, hitstop: 0.05, shake: 8, color: '#9ff3ff' });
        }
      }
      addEffect({ kind: 'beam', x: h.x + 40 * dir, depth: h.depth, z: 64, dir: dir, len: range, w: 64, life: 0.42, color: '#5fe6ff', big: false });
      spawnSparks(h.x + 220 * dir, h.depth, 60, '#9ff3ff', 14, 260);
      flashScreen('#7ff0ff', 0.16);
      playSfx('beam', 100); addShake(9); vibrate(2);
    } else if (h.id === 'captain') {
      B.projectiles.push({
        kind: 'shield', x: h.x + 46 * dir, depth: h.depth, y: 62, vx: 760 * dir, vd: 0, radius: 36,
        dmg: s.atk * mult, life: 1.15, pierce: 5, hitSet: {}, owner: 'player', src: 'skill',
        color: '#dbe9ff', kb: 90, hitstop: 0.035, boomerang: { outT: 0.42, total: 1.15, ownerHero: h, bounces: 0 }, spin: 0
      });
      playSfx('shield', 80); addShake(4); vibrate(2);
    } else if (h.id === 'thor') {
      B.projectiles.push({
        kind: 'hammer', x: h.x + 46 * dir, depth: h.depth, y: 70, vx: 980 * dir, vd: 0, radius: 38,
        dmg: s.atk * mult, life: 0.68, pierce: 99, hitSet: {}, owner: 'player', src: 'skill',
        color: '#bfefff', kb: 160, stun: 0.35, hitstop: 0.05, lightning: true, chain: true, spin: 0
      });
      playSfx('lightning', 70); addShake(7); flashScreen('#9fe8ff', 0.1); vibrate(2);
    } else if (h.id === 'hulkman') {
      // 지면 강타
      const cx = clamp(h.x + 128 * dir, 40, B.worldLen - 40);
      for (let i = 0; i < B.enemies.length; i++) {
        const e = B.enemies[i];
        if (e.dead) continue;
        if (inCircle(e.x, e.depth, cx, h.depth, 215 + enemyRadius(e) * 0.35)) {
          damageEnemy(e, s.atk * mult, { src: 'skill', kb: 280, launch: 0.75, stun: 0.4, hitstop: 0.08, shake: 14, color: '#9dff7a' });
        }
      }
      addEffect({ kind: 'impact', x: cx, depth: h.depth, z: 12, r: 210, life: 0.36, color: '#9dff7a' });
      addEffect({ kind: 'ring', x: cx, depth: h.depth, z: 0, r: 240, life: 0.42, color: '#b9ff9a', big: true });
      addEffect({ kind: 'cracks', x: cx, depth: h.depth, z: 2, r: 190, life: 0.9, color: '#9dff7a' });
      spawnSparks(cx, h.depth, 18, '#b9ff9a', 18, 330, { up: 120 });
      spawnSmoke(cx, h.depth, 'rgba(120,140,110,0.5)', 6);
      flashScreen('#d9ffb0', 0.14); addShake(14); vibrate(2); playSfx('hulkSlam');
      h.rage = Math.min(100, h.rage + 14);
    } else if (h.id === 'doctorstrange') {
      // MYSTIC BLAST: 양손 모션 후 강력한 오렌지색 마법 에너지 발사 → 적중 시 폭발·충격파·넉백
      B.projectiles.push({
        kind: 'mystic', x: h.x + 48 * dir, depth: h.depth, y: 66, vx: 1000 * dir, vd: 0, radius: 32,
        dmg: s.atk * mult, life: 0.95, pierce: 1, hitSet: {}, owner: 'player', src: 'skill',
        color: '#ff9a3d', explode: true, aoe: 160, explosionColor: '#ff8a3d', kb: 240, stun: 0.25, hitstop: 0.06, shake: 10
      });
      addEffect({ kind: 'charge', x: h.x + 30 * dir, depth: h.depth, z: 64, life: 0.22, color: '#ffb347' });
      addEffect({ kind: 'muzzle', x: h.x + 54 * dir, depth: h.depth, z: 64, dir: dir, life: 0.16, color: '#ffb347' });
      addEffect({ kind: 'magicCircle', x: h.x + 56 * dir, depth: h.depth, z: 64, r: 58, life: 0.26, color: '#ff9a3d' });
      spawnSparks(h.x + 56 * dir, h.depth, 64, '#ffb347', 12, 260);
      playSfx('dsCharge', 60); playSfx('dsBlast', 70); vibrate(2);
    } else if (h.id === 'visionx') {
      // 관통 에너지 빔
      const range2 = 780;
      for (let i = 0; i < B.enemies.length; i++) {
        const e = B.enemies[i];
        if (e.dead) continue;
        const dx = (e.x - h.x) * dir;
        if (dx >= -30 && dx <= range2 + enemyRadius(e) * 0.5 && Math.abs(e.depth - h.depth) <= 0.3) {
          damageEnemy(e, s.atk * mult, { src: 'skill', kb: 150, hitstop: 0.05, shake: 8, color: '#7df9ff' });
        }
      }
      addEffect({ kind: 'beam', x: h.x + 40 * dir, depth: h.depth, z: 64, dir: dir, len: range2, w: 84, life: 0.46, color: '#7df9ff', big: false });
      spawnSparks(h.x + 240 * dir, h.depth, 62, '#bff9ff', 16, 280);
      flashScreen('#9ff3ff', 0.18);
      playSfx('visionBeam', 90); addShake(10); vibrate(2);
    } else {
      // irondoom: 둠 마법진
      const manaB = 1 + (h.mana || 0) * 0.0025;
      const tx = tgt ? tgt.x : clamp(h.x + 300 * dir, 60, B.worldLen - 60);
      const td = tgt ? tgt.depth : h.depth;
      const ax = clamp(tx, 40, B.worldLen - 40), ad = clamp(td, 0.2, 0.88);
      addArea({
        shape: 'circle', x: ax, depth: ad, r: 175, delay: 0.42, dmg: s.atk * mult * manaB / 4, owner: 'player', src: 'skill',
        ticks: 4, interval: 0.32, color: '#7dffb0', stun: 0.15, kb: 40, hitstop: 0.03, shake: 5, telegraph: 'rune',
        onTrigger: function (px, pd) {
          addEffect({ kind: 'magicCircle', x: px, depth: pd, z: 4, r: 175, life: 0.36, color: '#7dffb0' });
          spawnSparks(px, pd, 30, '#7dffb0', 8, 210);
          playSfx('doomCast', 120);
        }
      });
      addEffect({ kind: 'magicCircle', x: ax, depth: ad, z: 4, r: 175, life: 0.42, color: '#7dffb0' });
      playSfx('doomCast', 70); vibrate(2);
    }
  }

  function trySpecial() {
    const h = activeHero();
    if (!canAct(h) || h.specialCd > 0) return;
    const s = h.stats;
    const cdr = 1 - Math.min(0.4, (s.mods && s.mods.cdr) || 0);
    h.specialCd = h.cfg.skills[2].cd * cdr;
    const skMul = 1 + ((s.mods && s.mods.skillPct) || 0) / 100;
    const elemMul = (h.id === 'thor') ? 1 + ((s.mods && s.mods.elemDmg) || 0) / 100 : 1;
    const mult = s.skillMults[2] * h.cfg.skills[2].mult * skMul * elemMul;
    const tgt = aimAtEnemy(640);
    if (tgt) h.facing = sgn(tgt.x - h.x);
    h.anim = 'SKILL'; h.animT = 0; h.animDur = 0.7;
    B.stats.specials++; B.skillsUsed++;
    if (isUniHero(h.id)) { uniSpecial(h, mult, tgt); return; }
    if (h.id === 'mymanman') {
      for (let i = 0; i < 6; i++) {
        schedule(i * 0.085, function () {
          const hero = B.heroes[B.activeIdx];
          if (!B.active || B.phase !== 'fight') return;
          const alive = B.enemies.filter(function (e) { return !e.dead; });
          const t = alive.length ? alive[Math.floor(Math.random() * alive.length)] : null;
          const sx0 = hero.x + rand(-60, 60);
          B.projectiles.push({
            kind: 'missile', x: sx0, depth: hero.depth, y: 190 + rand(0, 40), vx: 0, vd: 0, radius: 26,
            dmg: s.atk * mult * 0.19, life: 2.2, pierce: 1, hitSet: {}, owner: 'player', src: 'skill',
            color: '#ffd166', homing: true, target: t, speed: 560, aoe: 95, kb: 120, hitstop: 0.03, shake: 4, explosionColor: '#ffb347', trail: []
          });
          playSfx('missile', 60);
        });
      }
      addShake(4);
    } else if (h.id === 'captain') {
      h.guardT = 1.0; h.guardArmed = true; h.guardMult = mult;
      h.anim = 'SKILL'; h.animDur = 1.0;
      addEffect({ kind: 'guard', x: h.x, depth: h.depth, z: 60, life: 1.0, follow: h, color: '#9fd0ff' });
      playSfx('shield', 60);
    } else if (h.id === 'thor') {
      const targets = B.enemies.filter(function (e) { return !e.dead; });
      for (let i = 0; i < 5; i++) {
        (function (idx) {
          const pick = targets.length ? targets[idx % targets.length] : null;
          let tx, td;
          if (pick) { tx = pick.x + rand(-40, 40); td = pick.depth; }
          else { tx = h.x + h.facing * (140 + idx * 90); td = h.depth + rand(-0.15, 0.15); }
          addArea({
            shape: 'circle', x: clamp(tx, 40, B.worldLen - 40), depth: clamp(td, 0.18, 0.9), r: 130,
            delay: 0.5 + idx * 0.08, dmg: s.atk * mult / 5, owner: 'player', src: 'skill',
            color: '#7fdcff', launch: 0.8, kb: 120, hitstop: 0.04, shake: 8, telegraph: 'bolt',
            onTrigger: function (ax, ad) { addEffect({ kind: 'bolt', x: ax, depth: ad, z: 0, r: 130, life: 0.3, color: '#bfefff', big: true }); spawnSparks(ax, ad, 30, '#bfefff', 12, 260); playSfx('lightning', 50); }
          });
        })(i);
      }
      playSfx('lightning', 60);
    } else if (h.id === 'hulkman') {
      // 광역 충격파 (360도)
      for (let i = 0; i < B.enemies.length; i++) {
        const e = B.enemies[i];
        if (e.dead) continue;
        if (inCircle(e.x, e.depth, h.x, h.depth, 300 + enemyRadius(e) * 0.35)) {
          damageEnemy(e, s.atk * mult, { src: 'skill', kb: 420, launch: 0.5, stun: 0.35, hitstop: 0.09, shake: 16, color: '#ffb347' });
        }
      }
      addEffect({ kind: 'ring', x: h.x, depth: h.depth, z: 0, r: 330, life: 0.5, color: '#b9ff9a', big: true });
      addEffect({ kind: 'impact', x: h.x, depth: h.depth, z: 24, r: 260, life: 0.4, color: '#9dff7a' });
      addEffect({ kind: 'cracks', x: h.x, depth: h.depth, z: 2, r: 230, life: 0.8, color: '#9dff7a' });
      spawnSparks(h.x, h.depth, 44, '#b9ff9a', 24, 420);
      addShake(16); flashScreen('#d9ffb0', 0.2); vibrate(2);
      playSfx('hulkRoar'); playSfx('hulkSlam', 120);
      h.rage = Math.min(100, h.rage + 18);
    } else if (h.id === 'doctorstrange') {
      // MYSTIC SHIELD: 원형 3D 마법진 방어막 — 일정 시간 적 공격 차단, 파괴/종료 시 마법 파편 폭발
      const smax = Math.round((s.atk * mult * 0.72) + s.maxHp * 0.14);
      h.shieldMax = smax; h.shield = smax; h.shieldT = 5.5;
      h.animDur = 0.6;
      addEffect({ kind: 'guard', x: h.x, depth: h.depth, z: 60, life: 5.5, follow: h, color: '#ff9a3d' });
      addEffect({ kind: 'magicCircle', x: h.x, depth: h.depth, z: 3, r: 120, life: 0.55, color: '#ffb347' });
      addEffect({ kind: 'ring', x: h.x, depth: h.depth, z: 0, r: 140, life: 0.36, color: '#ffb347', big: false });
      addDmgText(h.x, h.depth, 140, 'MYSTIC SHIELD ' + smax, '#ffb347', false, 13);
      spawnSparks(h.x, h.depth, 60, '#ffb347', 12, 200);
      playSfx('dsShield', 60); vibrate(2);
    } else if (h.id === 'visionx') {
      // 에너지 보호막
      const smax = Math.round((s.atk * mult * 0.72) + s.maxHp * 0.12);
      h.shieldMax = smax; h.shield = smax; h.shieldT = 5.0;
      h.animDur = 0.6;
      addEffect({ kind: 'guard', x: h.x, depth: h.depth, z: 60, life: 5.0, follow: h, color: '#7df9ff' });
      addDmgText(h.x, h.depth, 140, '에너지 보호막 ' + smax, '#7df9ff', false, 13);
      spawnSparks(h.x, h.depth, 60, '#7df9ff', 12, 180);
      playSfx('shield', 60); vibrate(2);
    } else {
      // irondoom: 둠 봇 소환 + 마력 보호막
      const botDmg = s.atk * mult * 0.5;
      spawnDoomBot(clamp(h.x - 70, 40, B.worldLen - 60), clamp(h.depth - 0.12, 0.2, 0.86), botDmg, 10);
      spawnDoomBot(clamp(h.x - 70, 40, B.worldLen - 60), clamp(h.depth + 0.12, 0.2, 0.86), botDmg, 10);
      const smax = Math.round(s.atk * mult * 0.6);
      h.shieldMax = Math.max(h.shieldMax, smax); h.shield = Math.max(h.shield, smax); h.shieldT = Math.max(h.shieldT, 4.5);
      addEffect({ kind: 'guard', x: h.x, depth: h.depth, z: 60, life: 4.5, follow: h, color: '#7dffb0' });
      addDmgText(h.x, h.depth, 140, '둠 봇 2기 소환!', '#7dffb0', false, 14);
      playSfx('doomSummon', 80); vibrate(2);
    }
  }

  /* ---- v2: 둠 봇 / 보호막 폭발 ---- */
  function spawnDoomBot(x, depth, dmg, dur) {
    B.bots.push({ id: ++B.uid, x: x, depth: depth, t: dur || 10, cd: 0.35, dmg: dmg, animT: 0 });
    addEffect({ kind: 'spawn', x: x, depth: depth, z: 30, life: 0.4, color: '#7dffb0' });
    addEffect({ kind: 'magicCircle', x: x, depth: depth, z: 3, r: 70, life: 0.45, color: '#7dffb0' });
  }
  function novaBurst(h, dmg, radius, color) {
    if (!h) return;
    for (let i = 0; i < B.enemies.length; i++) {
      const e = B.enemies[i];
      if (e.dead) continue;
      if (inCircle(e.x, e.depth, h.x, h.depth, radius + enemyRadius(e) * 0.3)) {
        damageEnemy(e, dmg, { src: 'skill', kb: 220, launch: 0.35, stun: 0.3, hitstop: 0.05, shake: 10, color: color || '#7df9ff' });
      }
    }
    addEffect({ kind: 'ring', x: h.x, depth: h.depth, z: 0, r: radius, life: 0.45, color: color || '#7df9ff', big: true });
    addEffect({ kind: 'impact', x: h.x, depth: h.depth, z: 30, r: radius * 0.7, life: 0.34, color: color || '#7df9ff' });
    spawnSparks(h.x, h.depth, 50, color || '#7df9ff', 16, 320);
    addShake(12); flashScreen(color || '#7df9ff', 0.18); playSfx('explosion', 100);
    addDmgText(h.x, h.depth, 150, '보호막 폭발!', color || '#7df9ff', true, 16);
  }

  /* ===================== v2: 스킬3(U) / 분노 폭발 ===================== */

  function triggerHulkBurst(h, free) {
    if (!h || h.id !== 'hulkman') return false;
    if (!free) {
      if (h.rage < 50) { addDmgText(h.x, h.depth, 140, '분노 부족', '#ffb3b3', false, 12); playSfx('error', 200); return false; }
      h.rage = Math.max(0, h.rage - 50);
    } else { h.rage = 0; }
    h.enrageT = 8; h.burstLock = 1.0;
    const s = h.stats;
    const dmg = s.atk * s.skillMults[4] * h.cfg.skills[4].mult * (1 + ((s.mods && s.mods.skillPct) || 0) / 100) * (free ? 0.7 : 1);
    for (let i = 0; i < B.enemies.length; i++) {
      const e = B.enemies[i];
      if (e.dead) continue;
      if (inCircle(e.x, e.depth, h.x, h.depth, 270 + enemyRadius(e) * 0.35)) {
        damageEnemy(e, dmg, { src: 'skill', kb: 340, stun: 1.0, launch: 0.4, hitstop: 0.1, shake: 16, color: '#ffb347' });
      }
    }
    addEffect({ kind: 'ring', x: h.x, depth: h.depth, z: 0, r: 300, life: 0.55, color: '#ff8a3d', big: true });
    addEffect({ kind: 'impact', x: h.x, depth: h.depth, z: 40, r: 220, life: 0.45, color: '#ffb347' });
    addEffect({ kind: 'cracks', x: h.x, depth: h.depth, z: 2, r: 200, life: 0.9, color: '#ffb347' });
    spawnSparks(h.x, h.depth, 50, '#ffb347', 26, 420);
    flashScreen('#ffb347', 0.24); addShake(18); vibrate(3);
    playSfx('rageBurst'); playSfx('hulkRoar', 200);
    showBanner('분노 폭발!', '8초간 공격력 · 공격속도 · 이동속도 폭증', 1.0);
    addDmgText(h.x, h.depth, 170, 'RAGE BURST!', '#ffd166', true, 20);
    return true;
  }

  function trySkill3() {
    const h = activeHero();
    if (!canAct(h) || h.skill3Cd > 0) return;
    const s = h.stats;
    const sk = h.cfg.skills[4];
    if (!sk) return;
    const cdr = 1 - Math.min(0.4, (s.mods && s.mods.cdr) || 0);
    const skMul = 1 + ((s.mods && s.mods.skillPct) || 0) / 100;
    const elemMul = (h.id === 'thor') ? 1 + ((s.mods && s.mods.elemDmg) || 0) / 100 : 1;
    const mult = s.skillMults[4] * sk.mult * skMul * elemMul;
    const tgt = aimAtEnemy(640);
    if (tgt) h.facing = sgn(tgt.x - h.x);
    const dir = h.facing;

    if (h.id === 'hulkman') {
      if (!triggerHulkBurst(h, false)) return;
      h.skill3Cd = sk.cd * cdr;
      B.stats.specials++; B.skillsUsed++;
      return;
    }
    h.skill3Cd = sk.cd * cdr;
    B.stats.specials++; B.skillsUsed++;
    h.anim = 'SKILL'; h.animT = 0; h.animDur = 0.6;
    if (isUniHero(h.id)) { uniSkill3(h, mult, dir, tgt); return; }
    if (h.id === 'mymanman') {
      for (let i = 0; i < B.enemies.length; i++) { const e = B.enemies[i]; if (e.dead) continue; if (inCircle(e.x, e.depth, h.x, h.depth, 320 + enemyRadius(e) * 0.35)) damageEnemy(e, s.atk * mult, { src: 'skill', kb: 240, launch: 0.6, hitstop: 0.06, shake: 12, color: '#5fe6ff' }); }
      addEffect({ kind: 'ring', x: h.x, depth: h.depth, z: 0, r: 340, life: 0.45, color: '#5fe6ff', big: true });
      addEffect({ kind: 'impact', x: h.x, depth: h.depth, z: 30, r: 240, life: 0.35, color: '#7ff0ff' });
      spawnSparks(h.x, h.depth, 50, '#9ff3ff', 20, 360); flashScreen('#9ff3ff', 0.18); addShake(11); vibrate(2); playSfx('beam', 90);
    } else if (h.id === 'captain') {
      const startX = h.x;
      h.invuln = Math.max(h.invuln, 0.35);
      for (let i = 0; i < B.enemies.length; i++) {
        const e = B.enemies[i]; if (e.dead) continue;
        const dx = (e.x - h.x) * dir;
        if (dx >= -40 && dx <= 340 + enemyRadius(e) * 0.4 && Math.abs(e.depth - h.depth) <= 0.34) {
          damageEnemy(e, s.atk * mult, { src: 'skill', kb: 320, stun: 0.7, hitstop: 0.07, shake: 12, color: '#9fd0ff' });
        }
      }
      let nx = clamp(h.x + 300 * dir, 50, B.worldLen - 70);
      if (B.gateLockX != null) nx = Math.min(nx, B.gateLockX);
      h.x = nx;
      addEffect({ kind: 'dash', x: startX, depth: h.depth, z: 40, dir: dir, life: 0.32, color: '#9fd0ff' });
      addEffect({ kind: 'slash', x: startX + 170 * dir, depth: h.depth, z: 62, dir: dir, r: 180, life: 0.26, color: '#dbe9ff' });
      addEffect({ kind: 'ring', x: startX + 150 * dir, depth: h.depth, z: 0, r: 150, life: 0.3, color: '#9fd0ff', big: false });
      spawnSparks(startX + 100 * dir, h.depth, 50, '#dbe9ff', 14, 280);
      addShake(10); vibrate(2); playSfx('shield', 70); playSfx('heavy', 120);
    } else if (h.id === 'thor') {
      const ax = clamp(h.x + 150 * dir, 40, B.worldLen - 40);
      addArea({
        shape: 'circle', x: ax, depth: h.depth, r: 190, delay: 0.15, dmg: s.atk * mult / 3, owner: 'player', src: 'skill',
        ticks: 3, interval: 0.24, color: '#7fdcff', launch: 0.35, kb: 100, hitstop: 0.03, shake: 8, telegraph: 'bolt',
        onTrigger: function (px, pd) { addEffect({ kind: 'bolt', x: px, depth: pd, z: 0, r: 170, life: 0.26, color: '#bfefff', big: false }); addEffect({ kind: 'ring', x: px, depth: pd, z: 0, r: 190, life: 0.28, color: '#9fe8ff', big: false }); spawnSparks(px, pd, 30, '#bfefff', 10, 240); playSfx('lightning', 60); }
      });
      addShake(9); flashScreen('#9fe8ff', 0.12); vibrate(2); playSfx('lightning', 60);
    } else if (h.id === 'doctorstrange') {
      // PORTAL STRIKE: 원형 포털 생성 후 적 측면/후방으로 순간이동 + 공간 왜곡 폭발
      const startX = h.x, startD = h.depth;
      addEffect({ kind: 'portal', x: startX, depth: startD, z: 42, life: 0.5, color: '#ff9a3d' });
      addEffect({ kind: 'ring', x: startX, depth: startD, z: 0, r: 120, life: 0.3, color: '#b06cff', big: false });
      let nx, nd;
      if (tgt) {
        const side = (Math.random() < 0.5 ? -1 : 1);
        nx = clamp(tgt.x + side * 130, 50, B.worldLen - 70);
        if (B.gateLockX != null) nx = Math.min(nx, B.gateLockX);
        nd = clamp(tgt.depth + (Math.random() < 0.5 ? -0.09 : 0.09), 0.2, 0.88);
      } else {
        nx = clamp(h.x + 300 * dir, 50, B.worldLen - 70);
        if (B.gateLockX != null) nx = Math.min(nx, B.gateLockX);
        nd = h.depth;
      }
      h.x = nx; h.depth = nd; h.facing = tgt ? sgn(tgt.x - h.x) : dir;
      h.invuln = Math.max(h.invuln, 0.6);
      addEffect({ kind: 'dash', x: startX, depth: startD, z: 40, dir: sgn(nx - startX) || dir, life: 0.3, color: '#b06cff' });
      addEffect({ kind: 'portal', x: nx, depth: nd, z: 42, life: 0.55, color: '#ff9a3d' });
      addEffect({ kind: 'magicCircle', x: nx, depth: nd, z: 3, r: 150, life: 0.6, color: '#b06cff' });
      addEffect({ kind: 'ring', x: nx, depth: nd, z: 0, r: 190, life: 0.42, color: '#ff9a3d', big: true });
      addEffect({ kind: 'impact', x: nx, depth: nd, z: 24, r: 150, life: 0.34, color: '#ffb347' });
      for (let i = 0; i < B.enemies.length; i++) {
        const e = B.enemies[i];
        if (e.dead) continue;
        if (inCircle(e.x, e.depth, nx, nd, 195 + enemyRadius(e) * 0.35)) {
          damageEnemy(e, s.atk * mult, { src: 'skill', kb: 280, stun: 0.35, launch: 0.45, hitstop: 0.07, shake: 13, color: '#ff9a3d' });
        }
      }
      spawnSparks(nx, nd, 50, '#ffb347', 18, 340);
      spawnSparks(nx, nd, 50, '#b06cff', 10, 260);
      addDmgText(h.x, h.depth, 150, 'PORTAL STRIKE!', '#ffb347', true, 16);
      flashScreen('#b06cff', 0.16); addShake(11); vibrate(2);
      playSfx('dsPortal', 70); playSfx('dsPortalMove', 90); playSfx('dsHit', 130);
    } else if (h.id === 'visionx') {
      let nx = clamp(h.x + 280 * dir, 50, B.worldLen - 70);
      if (B.gateLockX != null) nx = Math.min(nx, B.gateLockX);
      addEffect({ kind: 'dash', x: h.x, depth: h.depth, z: 50, dir: dir, life: 0.34, color: '#7df9ff' });
      addEffect({ kind: 'spawn', x: h.x, depth: h.depth, z: 40, life: 0.4, color: '#7df9ff' });
      h.x = nx;
      addEffect({ kind: 'spawn', x: h.x, depth: h.depth, z: 40, life: 0.4, color: '#7df9ff' });
      addEffect({ kind: 'ring', x: h.x, depth: h.depth, z: 0, r: 130, life: 0.32, color: '#7df9ff', big: false });
      h.invuln = Math.max(h.invuln, 1.0); h.phaseT = 0.55; h.phaseEmp = 3.0;
      addDmgText(h.x, h.depth, 150, 'PHASE SHIFT!', '#7df9ff', true, 16);
      playSfx('dodge', 30); playSfx('visionShot', 80); flashScreen('#7df9ff', 0.14); vibrate(2);
    } else {
      if ((h.mana || 0) < 30 && (h.shieldT || 0) <= 0) { addDmgText(h.x, h.depth, 140, '마력 부족', '#ffb3b3', false, 12); playSfx('error', 200); h.skill3Cd = 0; return; }
      h.mana = Math.max(0, (h.mana || 0) - 30);
      const smax = Math.round((s.atk * mult) + s.maxHp * 0.16);
      h.shieldMax = Math.max(h.shieldMax || 0, smax); h.shield = Math.max(h.shield || 0, smax); h.shieldT = 6.0;
      addEffect({ kind: 'guard', x: h.x, depth: h.depth, z: 60, life: 6.0, follow: h, color: '#7dffb0' });
      addEffect({ kind: 'magicCircle', x: h.x, depth: h.depth, z: 3, r: 90, life: 0.5, color: '#7dffb0' });
      addDmgText(h.x, h.depth, 140, '마력 보호막 ' + smax, '#7dffb0', false, 14);
      spawnSparks(h.x, h.depth, 60, '#7dffb0', 12, 220);
      playSfx('shield', 60); playSfx('doomCast', 120); vibrate(2);
    }
  }

  function triggerCounter(h) {
    if (!h.guardArmed) return;
    h.guardArmed = false; h.guardT = 0;
    const s = h.stats;
    const dmg = s.atk * h.guardMult;
    for (let i = 0; i < B.enemies.length; i++) {
      const e = B.enemies[i];
      if (e.dead) continue;
      if (inCircle(e.x, e.depth, h.x, h.depth, 290 + enemyRadius(e) * 0.5)) {
        damageEnemy(e, dmg, { src: 'skill', kb: 380, launch: 0.9, hitstop: 0.07, shake: 10, color: '#ffd166' });
      }
    }
    addEffect({ kind: 'ring', x: h.x, depth: h.depth, z: 0, r: 290, life: 0.45, color: '#ffd166', big: true });
    addEffect({ kind: 'impact', x: h.x, depth: h.depth, z: 40, r: 200, life: 0.35, color: '#9fd0ff' });
    spawnSparks(h.x, h.depth, 50, '#ffd166', 22, 360);
    addShake(13); flashScreen('#ffe6a0', 0.22);
    playSfx('heavy'); playSfx('shield');
    addDmgText(h.x, h.depth, 130, 'COUNTER!', '#ffd166', true, 22);
  }

  function tryDodge() {
    const h = activeHero();
    if (!canAct(h) || h.dodgeCd > 0) return;
    const mv = moveInput();
    let dx = mv.x, dd = mv.d;
    if (Math.abs(dx) < 0.2 && Math.abs(dd) < 0.2) dx = h.facing;
    const len = Math.hypot(dx, dd * 0.6) || 1;
    const spd = 175 / 0.2;
    h.dodgeT = 0.2; h.dodgeVX = (dx / len) * spd; h.dodgeVD = (dd / len) * 0.2 / 0.2;
    const dcdMod = 1 + Math.max(-0.6, ((h.stats.mods && h.stats.mods.dodgeCd) || 0));
    h.dodgeCd = 1.25 * dcdMod;
    h.invuln = Math.max(h.invuln, 0.32 + (h.id === 'visionx' ? 0.12 : 0));
    h.anim = 'DODGE'; h.animT = 0; h.animDur = 0.26;
    h.facing = sgn(dx || h.facing);
    B.stats.dodges++;
    addEffect({ kind: 'dash', x: h.x, depth: h.depth, z: 40, dir: sgn(dx), life: 0.25, color: '#9fd0ff' });
    spawnSparks(h.x, h.depth, 15, 'rgba(190,220,255,0.7)', 6, 120, { streak: false });
    playSfx('dodge', 50);
  }

  function trySwap(idx) {
    if (!B.active || B.phase === 'result') return;
    if (idx === B.activeIdx) return;
    if (B.ultAnim) return;
    if (B.swapCd > 0) { addDmgText(activeHero().x, activeHero().depth, 130, '교체 대기', '#9fd9ff', false, 12); return; }
    const cur = activeHero();
    const tgt = B.heroes[idx];
    if (!tgt || !tgt.alive) return;
    tgt.x = cur.x; tgt.depth = cur.depth; tgt.facing = cur.facing;
    tgt.z = 130; tgt.anim = 'JUMP'; tgt.animT = 0; tgt.animDur = 0.34;
    tgt.invuln = Math.max(tgt.invuln, 0.4);
    tgt.dodgeT = 0; tgt.guardT = 0; tgt.guardArmed = false;
    B.activeIdx = idx;
    B.swapCd = 2.5;
    B.stats.swaps++;
    addEffect({ kind: 'ring', x: tgt.x, depth: tgt.depth, z: 0, r: 120, life: 0.32, color: tgt.cfg.glow || '#9fd0ff', big: false });
    addDmgText(tgt.x, tgt.depth, 150, 'SWAP!', tgt.cfg.glow || '#9fd0ff', false, 15);
    playSfx('swap');
    // v2: 아이언 둠 교체 등장 시 위압 연출
    if (tgt.id === 'irondoom') {
      addEffect({ kind: 'magicCircle', x: tgt.x, depth: tgt.depth, z: 4, r: 150, life: 0.6, color: '#7dffb0' });
      addEffect({ kind: 'ring', x: tgt.x, depth: tgt.depth, z: 0, r: 210, life: 0.45, color: '#7dffb0', big: true });
      flashScreen('#7dffb0', 0.18); addShake(10); playSfx('doomCast', 80);
    }
    updateSkillLabels();
    if (A && B.mode !== 'boss' && !(B.boss && !B.boss.dead)) { A.setHeroTheme(tgt.id); A.setTrack('battle', true); }
    // 지원 공격 (착지 후)
    tgt.supportPending = 0.3;
  }

  function doSupportAttack(h) {
    if (!B.active || B.phase !== 'fight') return;
    const alive = B.enemies.filter(function (e) { return !e.dead; });
    if (!alive.length) return;
    B.stats.supports++;
    const s = h.stats;
    addDmgText(h.x, h.depth, 170, h.cfg.support.name, '#ffd166', false, 13);
    if (isUniHero(h.id)) { uniSupport(h); return; }
    if (h.id === 'mymanman') {
      for (let i = 0; i < 3; i++) {
        (function (k) {
          schedule(k * 0.07, function () {
            const t = alive[Math.min(alive.length - 1, k % alive.length)];
            if (!t || t.dead) return;
            B.projectiles.push({
              kind: 'missile', x: h.x + (k - 1) * 30, depth: h.depth, y: 170, vx: 0, vd: 0, radius: 24,
              dmg: s.atk * 0.8, life: 2.0, pierce: 1, hitSet: {}, owner: 'player', src: 'support',
              color: '#ffd166', homing: true, target: t, speed: 640, aoe: 85, kb: 90, hitstop: 0.025, shake: 3, explosionColor: '#ffb347', trail: []
            });
          });
        })(i);
      }
      playSfx('missile', 60);
    } else if (h.id === 'captain') {
      B.projectiles.push({
        kind: 'shield', x: h.x + 40 * h.facing, depth: h.depth, y: 62, vx: 820 * h.facing, vd: 0, radius: 34,
        dmg: s.atk * 0.78, life: 1.0, pierce: 3, hitSet: {}, owner: 'player', src: 'support',
        color: '#dbe9ff', kb: 100, hitstop: 0.03, boomerang: { outT: 0.36, total: 1.0, ownerHero: h, bounces: 0 }, spin: 0
      });
      playSfx('shield', 70);
    } else if (h.id === 'thor') {
      alive.slice(0, 2).forEach(function (t, k) {
        addArea({
          shape: 'circle', x: t.x, depth: t.depth, r: 100 + enemyRadius(t) * 0.3, delay: 0.12 + k * 0.18,
          dmg: s.atk * 1.15, owner: 'player', src: 'support', color: '#7fdcff', launch: 0.5, kb: 120,
          hitstop: 0.03, shake: 6, telegraph: 'bolt',
          onTrigger: function (ax, ad) { addEffect({ kind: 'bolt', x: ax, depth: ad, z: 0, r: 100, life: 0.24, color: '#bfefff', big: false }); spawnSparks(ax, ad, 25, '#bfefff', 8, 220); }
        });
      });
      playSfx('lightning', 60);
    } else if (h.id === 'hulkman') {
      // 분노의 착지
      for (let i = 0; i < B.enemies.length; i++) {
        const e = B.enemies[i];
        if (e.dead) continue;
        if (inCircle(e.x, e.depth, h.x, h.depth, 240 + enemyRadius(e) * 0.35)) {
          damageEnemy(e, s.atk * 1.1, { src: 'support', kb: 280, launch: 0.55, stun: 0.3, hitstop: 0.06, shake: 12, color: '#9dff7a' });
        }
      }
      addEffect({ kind: 'ring', x: h.x, depth: h.depth, z: 0, r: 250, life: 0.42, color: '#b9ff9a', big: true });
      addEffect({ kind: 'impact', x: h.x, depth: h.depth, z: 16, r: 200, life: 0.34, color: '#9dff7a' });
      addEffect({ kind: 'cracks', x: h.x, depth: h.depth, z: 2, r: 190, life: 0.8, color: '#9dff7a' });
      addShake(12); playSfx('hulkSlam', 60); h.rage = Math.min(100, (h.rage || 0) + 16);
    } else if (h.id === 'doctorstrange') {
      // 아가모토 레이: 교체 등장 시 적 위치에 비전 마법진 폭발
      alive.slice(0, 3).forEach(function (t, k) {
        addArea({
          shape: 'circle', x: t.x, depth: t.depth, r: 80 + enemyRadius(t) * 0.3, delay: 0.1 + k * 0.08,
          dmg: s.atk * 0.8, owner: 'player', src: 'support', color: '#ff9a3d', launch: 0.3, kb: 100,
          hitstop: 0.03, shake: 4, telegraph: 'rune',
          onTrigger: function (ax, ad) { addEffect({ kind: 'magicCircle', x: ax, depth: ad, z: 3, r: 80, life: 0.3, color: '#ff9a3d' }); addEffect({ kind: 'explosion', x: ax, depth: ad, z: 24, r: 70, life: 0.28, color: '#ffb347' }); spawnSparks(ax, ad, 20, '#ffb347', 8, 220); }
        });
      });
      playSfx('dsBlast', 50);
    } else if (h.id === 'visionx') {
      // 오비탈 레이
      const dir2 = h.facing, len = 520;
      for (let i = 0; i < B.enemies.length; i++) {
        const e = B.enemies[i];
        if (e.dead) continue;
        const dx = (e.x - h.x) * dir2;
        if (dx >= -20 && dx <= len + enemyRadius(e) * 0.5 && Math.abs(e.depth - h.depth) <= 0.3) {
          damageEnemy(e, s.atk * 1.2, { src: 'support', kb: 140, hitstop: 0.04, shake: 6, color: '#7df9ff' });
        }
      }
      addEffect({ kind: 'beam', x: h.x + 36 * dir2, depth: h.depth, z: 64, dir: dir2, len: len, w: 52, life: 0.36, color: '#7df9ff', big: false });
      playSfx('visionBeam', 80);
    } else {
      // irondoom: 둠 봇 강림
      spawnDoomBot(clamp(h.x + 66 * h.facing, 40, B.worldLen - 60), h.depth, s.atk * 0.9, 8);
      for (let i = 0; i < B.enemies.length; i++) {
        const e = B.enemies[i];
        if (e.dead) continue;
        if (inCircle(e.x, e.depth, h.x + 120 * h.facing, h.depth, 210 + enemyRadius(e) * 0.3)) {
          damageEnemy(e, s.atk * 1.1, { src: 'support', kb: 200, launch: 0.3, hitstop: 0.04, shake: 8, color: '#7dffb0' });
        }
      }
      addEffect({ kind: 'explosion', x: h.x + 120 * h.facing, depth: h.depth, z: 24, r: 150, life: 0.36, color: '#7dffb0' });
      addEffect({ kind: 'magicCircle', x: h.x + 120 * h.facing, depth: h.depth, z: 4, r: 150, life: 0.45, color: '#7dffb0' });
      playSfx('doomSummon', 80);
    }
  }

  function tryUlt() {
    const h = activeHero();
    if (!canAct(h)) return;
    if (B.ult < 100) { addDmgText(h.x, h.depth, 140, '게이지 부족', '#9fd9ff', false, 12); playSfx('error', 200); return; }
    if (B.ultAnim) return;
    B.ult = 0; B.ultUsed++; B.stats.ults++; B.skillsUsed++;
    const s = h.stats;
    const skMul = 1 + ((s.mods && s.mods.skillPct) || 0) / 100;
    const elemMul = (h.id === 'thor') ? 1 + ((s.mods && s.mods.elemDmg) || 0) / 100 : 1;
    let manaB = 1;
    if (h.id === 'irondoom') { manaB = 1 + (h.mana || 0) * 0.0025; h.mana = 0; }
    // 궁극기 연속 발동 이벤트
    if (B.time - B.lastUltEndT <= 12 && B.time > 1) B.ultChainCount = Math.min(5, (B.ultChainCount || 0) + 1); else B.ultChainCount = 0;
    const chainMul = 1 + B.ultChainCount * 0.15;
    const mult = s.skillMults[3] * h.cfg.skills[3].mult * skMul * elemMul * manaB * chainMul;
    const ultInvuln = 2.6 + ((s.mods && s.mods.ultInvuln) || 0) * 3;
    h.invuln = Math.max(h.invuln, ultInvuln);
    h.anim = 'ULTIMATE'; h.animT = 0; h.animDur = 2.2;
    h.facing = (function () { const t = aimAtEnemy(900); return t ? sgn(t.x - h.x) : h.facing; })();
    const durHero = h.id === 'hulkman' || h.id === 'irondoom' ? 2.1 : 2.25;
    B.ultAnim = { heroId: h.id, t: 0, dur: durHero, fired: false, pulses: 0, nextPulse: 0.32, mult: mult, dir: h.facing, chain: B.ultChainCount };
    B.ultKills = 0; B.ultReadyNotified = false;
    if (el['btn-ult']) el['btn-ult'].classList.remove('pulse');
    // ② 짧은 슬로모션 + ③ 3D 클로즈업 카메라 줌인 + ⑤ 플래시·파티클 + ⑥ 강한 화면 흔들림
    B.timeScale = 0.24; B.timeScaleT = 0.6;
    B.cam.zoomTarget = 1.3;
    const glowC = h.cfg.glow || '#ffe066';
    // 필사기 발동 시 화면 암전 → 섬광 → 강한 전장 타격감
    flashScreen('#000000', 0.64); schedule(0.15, function () { flashScreen('#ffffff', 0.32); }); edgeFlash(glowC, 1); addShake(18); vibrate(4);
    addEffect({ kind: 'charge', x: h.x, depth: h.depth, z: 0, life: 0.34, color: glowC });
    addEffect({ kind: 'ring', x: h.x, depth: h.depth, z: 0, r: 230, life: 0.5, color: glowC, big: true });
    spawnSparks(h.x, h.depth, 60, glowC, 26, 360, { up: 160 });
    // ④ 고유 에너지 충전 사운드 → 발동음 → 폭발음
    playSfx('chargeSfx');
    const ultSfx = { mymanman: 'beam', captain: 'shield', thor: 'lightning', hulkman: 'ultHulk', doctorstrange: 'dsUlt', visionx: 'visionUlt', irondoom: 'doomUlt' };
    schedule(0.2, function () { playSfx(ultSfx[h.id] || 'ult'); });
    schedule(0.36, function () { playSfx('ultCastSfx', 10); playSfx('explodeSfx', 30); });
    // 필살기 클라이맥스 음악 + 덕킹(효과음 우선)
    if (A) { A.duck(true); A.setTrack('ultimate', true); }
    evBanner('ULTIMATE', h.cfg.skills[3].name + ' — ' + h.cfg.name, glowC, 1.5);
    if (h.id === 'hulkman') schedule(0.1, function () { playSfx('hulkRoar', 0); });
    if (h.id === 'irondoom') { addEffect({ kind: 'magicCircle', x: h.x, depth: h.depth, z: 3, r: 220, life: 0.9, color: '#7dffb0' }); }
    if (h.id === 'doctorstrange') {
      // EYE OF AGAMOTTO: 화면 순간 암전 → 초록 시간 에너지 + 오렌지 마법진 결합
      flashScreen('#000000', 0.68);
      schedule(0.18, function () { flashScreen('#39ff88', 0.34); });
      schedule(0.28, function () { flashScreen('#ff9a3d', 0.22); });
      addEffect({ kind: 'magicCircle', x: h.x, depth: h.depth, z: 4, r: 300, life: 1.7, color: '#ff9a3d' });
      addEffect({ kind: 'magicCircle', x: h.x, depth: h.depth, z: 5, r: 210, life: 1.7, color: '#3dff9a' });
      addEffect({ kind: 'core', x: h.x, depth: h.depth, z: 70, r: 130, life: 0.6, color: '#3dff9a' });
    }
    if (h.id === 'visionx') { addEffect({ kind: 'charge', x: h.x + 20 * h.facing, depth: h.depth, z: 70, life: 0.4, color: '#7df9ff' }); }
    if (B.ultChainCount >= 1) {
      showPhaseToast('<small>ULTIMATE CHAIN x' + (B.ultChainCount + 1) + '</small>연속 궁극기! 위력 +' + (B.ultChainCount * 15) + '%');
      evBanner('ULTIMATE CHAIN ×' + (B.ultChainCount + 1), '연속 궁극기! 위력 +' + (B.ultChainCount * 15) + '%', '#ffd166', 1.8);
      playSfx('eventCombo', 100);
      B.bonusGold += 100 * B.ultChainCount;
      if (B.ev) B.ev.totalTriggered.ultChain = (B.ev.totalTriggered.ultChain || 0) + 1;
    }
    // 컷인
    const cutin = el['ult-cutin'];
    if (h.cfg.art) { el['cutin-img'].style.display = ''; el['cutin-img'].src = h.cfg.art; if (el['cutin-empty']) el['cutin-empty'].style.display = 'none'; }
    else {
      el['cutin-img'].style.display = 'none';
      if (el['cutin-empty']) { el['cutin-empty'].style.display = 'block'; el['cutin-empty'].textContent = String(h.cfg.name || '').slice(0, 1); el['cutin-empty'].style.background = 'radial-gradient(circle at 50% 40%, ' + (h.cfg.glow || '#7fe3ff') + '55, ' + (h.cfg.color || '#1e3a8a') + ' 60%, #05080f 100%)'; }
    }
    el['cutin-sub'].textContent = 'ULTIMATE — ' + h.cfg.name;
    el['cutin-name'].textContent = h.cfg.skills[3].name;
    cutin.classList.remove('hidden');
    B.cutinT = B.use3d ? 0.62 : 1.15; // 3D 모드에서는 짧게: 3D 클로즈업 카메라 연출을 가리지 않음
    if (Save.state) Save.state.progress.totalUltimates++;
  }

  function executeUltPulse(u) {
    const h = activeHero();
    const s = h.stats;
    const dir = u.dir;
    if (isUniHero(u.heroId)) { executeUniUltPulse(u); return; }
    if (u.heroId === 'mymanman') {
      // single huge beam
      let hitAny = false;
      for (let i = 0; i < B.enemies.length; i++) {
        const e = B.enemies[i];
        if (e.dead) continue;
        const dx = (e.x - h.x) * dir;
        if (dx >= -50 && dx <= 1600 && Math.abs(e.depth - h.depth) <= 0.36) {
          damageEnemy(e, s.atk * u.mult, { src: 'ult', ignoreShield: true, kb: 220, hitstop: 0.15, shake: 22, color: '#9ff3ff' });
          hitAny = true;
        }
      }
      addEffect({ kind: 'beam', x: h.x + 46 * dir, depth: h.depth, z: 66, dir: dir, len: 1700, w: 200, life: 1.15, color: '#7ff0ff', big: true });
      spawnSparks(h.x + 200 * dir, h.depth, 70, '#bff6ff', 30, 420);
      flashScreen('#bff6ff', 0.36); edgeFlash('#7ff0ff', 1);
      addShake(22);
      playSfx('beam');
      playSfx('explosion', 120);
    } else if (u.heroId === 'captain') {
      // 4 shockwave pulses
      const raw = s.atk * u.mult / 4;
      for (let i = 0; i < B.enemies.length; i++) {
        const e = B.enemies[i];
        if (e.dead) continue;
        if (inCircle(e.x, e.depth, h.x, h.depth, 540 + enemyRadius(e) * 0.6)) {
          damageEnemy(e, raw, { src: 'ult', ignoreShield: true, kb: 240, launch: u.pulses >= 3 ? 0.9 : 0.35, hitstop: 0.06, shake: 14, color: '#ffd166' });
        }
      }
      addEffect({ kind: 'ring', x: h.x, depth: h.depth, z: 0, r: 520, life: 0.42, color: '#ffd166', big: true });
      addEffect({ kind: 'ultShield', x: h.x, depth: h.depth, z: 70, life: 0.5, color: '#9fd0ff' });
      spawnSparks(h.x, h.depth, 60, '#ffd166', 20, 420);
      addShake(14); flashScreen('#ffe6a0', 0.2);
      playSfx('heavy'); playSfx('shield', 100);
    } else if (u.heroId === 'thor') {
      // thor: lightning strikes over 1.2s
      const alive = B.enemies.filter(function (e) { return !e.dead; });
      const rx = h.x + dir * 180;
      for (let i = 0; i < 4; i++) {
        (function (k) {
          const pick = alive.length ? alive[(u.pulses * 4 + k) % alive.length] : null;
          const tx = pick ? pick.x + rand(-50, 50) : rx + rand(-260, 320);
          const td = pick ? pick.depth : clamp(h.depth + rand(-0.25, 0.25), 0.2, 0.88);
          addArea({
            shape: 'circle', x: clamp(tx, 30, B.worldLen - 30), depth: td, r: 150,
            delay: 0.16, dmg: s.atk * u.mult / 12, owner: 'player', src: 'ult', ignoreShield: true,
            color: '#9fe8ff', launch: 0.55, kb: 140, hitstop: 0.04, shake: 16, telegraph: 'bolt',
            onTrigger: function (ax, ad) {
              addEffect({ kind: 'bolt', x: ax, depth: ad, z: 0, r: 150, life: 0.3, color: '#d8f6ff', big: true });
              spawnSparks(ax, ad, 30, '#d8f6ff', 14, 320);
              flashScreen('#bfefff', 0.3);
              playSfx('lightning', 40);
            }
          });
        })(i);
      }
      addShake(12);
    } else if (u.heroId === 'hulkman') {
      // 타이탄 스매시: 메인 강타 + 연쇄 지면 폭발
      const share = u.pulses === 0 ? 0.55 : 0.225;
      const R = u.pulses === 0 ? 560 : (u.pulses === 1 ? 330 : 210);
      for (let i = 0; i < B.enemies.length; i++) {
        const e = B.enemies[i];
        if (e.dead) continue;
        if (inCircle(e.x, e.depth, h.x, h.depth, R + enemyRadius(e) * 0.4)) {
          damageEnemy(e, s.atk * u.mult * share, { src: 'ult', ignoreShield: true, kb: u.pulses === 0 ? 420 : 300, launch: u.pulses === 0 ? 1.3 : 0.65, stun: 0.5, hitstop: u.pulses === 0 ? 0.14 : 0.06, shake: u.pulses === 0 ? 26 : 12, color: '#ffd166' });
        }
      }
      addEffect({ kind: 'ring', x: h.x, depth: h.depth, z: 0, r: R, life: 0.5, color: u.pulses === 0 ? '#ffe066' : '#ffb347', big: true });
      addEffect({ kind: 'impact', x: h.x, depth: h.depth, z: 20, r: R * 0.72, life: 0.42, color: '#ffd166' });
      addEffect({ kind: 'cracks', x: h.x, depth: h.depth, z: 2, r: R * 0.68, life: 1.2, color: '#ffb347' });
      if (u.pulses === 0) {
        // 헐크맨 3단계 필살기: ① 대지 강타 ② 거대 지면 균열+광역 충격파 ③ 에어본+착지 크레이터 잔상
        addEffect({ kind: 'crater', x: h.x, depth: h.depth, z: 0, r: 240, life: 3.4, color: '#ffb347' });
        addEffect({ kind: 'ring', x: h.x, depth: h.depth, z: 0, r: 640, life: 0.75, color: '#ffe066', big: true });
        addEffect({ kind: 'ring', x: h.x, depth: h.depth, z: 0, r: 460, life: 0.55, color: '#ffb347', big: true });
        addDmgText(h.x, h.depth, 200, 'TITAN SMASH!', '#ffe066', true, 26);
        playSfx('groundSfx'); edgeFlash('#ffe066', 1); vibrate(4);
      }
      // 연쇄 지면 폭발 지점
      for (let k = 0; k < 3; k++) {
        const ax2 = clamp(h.x + rand(-R * 0.6, R * 0.6), 40, B.worldLen - 40);
        const ad2 = clamp(h.depth + rand(-0.3, 0.3), 0.2, 0.88);
        addEffect({ kind: 'explosion', x: ax2, depth: ad2, z: 20, r: 90 + u.pulses * 20, life: 0.4, color: '#ffb347' });
        spawnSparks(ax2, ad2, 30, '#ffd166', 10, 320, { up: 140 });
      }
      spawnSmoke(h.x, h.depth, 'rgba(150,130,100,0.5)', 10);
      spawnSparks(h.x, h.depth, 40, '#ffe066', u.pulses === 0 ? 34 : 16, 460, { up: 120 });
      flashScreen('#ffe066', u.pulses === 0 ? 0.36 : 0.16);
      addShake(u.pulses === 0 ? 26 : 12);
      playSfx('hulkSlam', 60); if (u.pulses === 0) playSfx('explosion', 100);
    } else if (u.heroId === 'doctorstrange') {
      // EYE OF AGAMOTTO: 4펄스 — 거대 다중 회전 마법진 + 초록 시간 에너지 + 오렌지 마법진 결합 광역 폭발
      const R = 430 + u.pulses * 130;
      for (let i = 0; i < B.enemies.length; i++) {
        const e = B.enemies[i];
        if (e.dead) continue;
        if (inCircle(e.x, e.depth, h.x, h.depth, R + enemyRadius(e) * 0.4)) {
          damageEnemy(e, s.atk * u.mult / 4, { src: 'ult', ignoreShield: true, kb: 240, launch: u.pulses === 3 ? 0.85 : 0.35, stun: 0.5, hitstop: 0.07, shake: 20, color: u.pulses % 2 ? '#3dff9a' : '#ff9a3d' });
        }
      }
      addEffect({ kind: 'ring', x: h.x, depth: h.depth, z: 0, r: R, life: 0.5, color: '#ff9a3d', big: true });
      addEffect({ kind: 'ring', x: h.x, depth: h.depth, z: 0, r: R * 0.72, life: 0.44, color: '#3dff9a', big: true });
      addEffect({ kind: 'magicCircle', x: h.x, depth: h.depth, z: 4, r: 250 + u.pulses * 40, life: 0.62, color: u.pulses % 2 ? '#3dff9a' : '#ff9a3d' });
      addEffect({ kind: 'impact', x: h.x, depth: h.depth, z: 34, r: R * 0.72, life: 0.4, color: '#3dff9a' });
      spawnSparks(h.x, h.depth, 55, u.pulses % 2 ? '#3dff9a' : '#ffb347', 26, 460);
      flashScreen(u.pulses === 0 ? '#39ff88' : (u.pulses % 2 ? '#3dff9a' : '#ffb347'), 0.26);
      addShake(22); edgeFlash('#3dff9a', 0.8);
      playSfx('dsUltPulse', 40); playSfx('explosion', 90);
      if (u.pulses === 0) {
        // ① 화면 암전 + 거대 다중 3D 회전 마법진 ② 초록 시간 에너지 + 오렌지 마법진 결합 ③ 광역 폭발·화려한 파동
        addEffect({ kind: 'magicCircle', x: h.x, depth: h.depth, z: 5, r: 380, life: 1.4, color: '#3dff9a' });
        addEffect({ kind: 'magicCircle', x: h.x, depth: h.depth, z: 6, r: 290, life: 1.4, color: '#ff9a3d' });
        addEffect({ kind: 'explosion', x: h.x, depth: h.depth, z: 60, r: 280, life: 0.62, color: '#3dff9a' });
        addEffect({ kind: 'explosion', x: h.x, depth: h.depth, z: 60, r: 190, life: 0.5, color: '#ff9a3d' });
        addEffect({ kind: 'charge', x: h.x, depth: h.depth, z: 70, life: 0.5, color: '#3dff9a' });
        addDmgText(h.x, h.depth, 200, 'EYE OF AGAMOTTO!', '#3dff9a', true, 26);
        edgeFlash('#3dff9a', 1); vibrate(4); addShake(34);
      }
    } else if (u.heroId === 'visionx') {
      // 오비탈 노바: 4연속 확장형 에너지 폭발
      const R = 300 + u.pulses * 110;
      for (let i = 0; i < B.enemies.length; i++) {
        const e = B.enemies[i];
        if (e.dead) continue;
        if (inCircle(e.x, e.depth, h.x, h.depth, R + enemyRadius(e) * 0.4)) {
          damageEnemy(e, s.atk * u.mult / 4, { src: 'ult', ignoreShield: true, kb: 220, launch: 0.45, stun: 0.3, hitstop: 0.06, shake: 18, color: '#7df9ff' });
        }
      }
      addEffect({ kind: 'ring', x: h.x, depth: h.depth, z: 0, r: R, life: 0.44, color: '#7df9ff', big: true });
      addEffect({ kind: 'impact', x: h.x, depth: h.depth, z: 34, r: R * 0.75, life: 0.38, color: '#bff9ff' });
      spawnSparks(h.x, h.depth, 50, '#bff9ff', 22, 420);
      flashScreen('#9ff3ff', 0.24); addShake(18);
      playSfx('visionBeam', 80);
      if (u.pulses === 0) {
        // 비전 X 3단계: ① 이마 코어/양손 충전 ② 화면 관통 거대 3D 레이저 빔 ③ 후속 오비탈 폭발
        addEffect({ kind: 'beam', x: h.x + 40 * dir, depth: h.depth, z: 66, dir: dir, len: 1500, w: 230, life: 1.0, color: '#7df9ff', big: true });
        addEffect({ kind: 'charge', x: h.x, depth: h.depth, z: 70, life: 0.4, color: '#7df9ff' });
        playSfx('laserSfx'); edgeFlash('#7df9ff', 1);
      }
      addEffect({ kind: 'orbit', x: h.x, depth: h.depth, z: 0, r: 180 + u.pulses * 50, life: 0.42, color: '#7df9ff' });
      addEffect({ kind: 'orbit', x: h.x, depth: h.depth, z: 0, r: 150 + u.pulses * 40, life: 0.42, color: '#bff9ff' });
    } else if (u.heroId === 'irondoom') {
      // 둠스데이 노바: 대규모 에너지 폭발
      const R = 640;
      for (let i = 0; i < B.enemies.length; i++) {
        const e = B.enemies[i];
        if (e.dead) continue;
        if (inCircle(e.x, e.depth, h.x, h.depth, R + enemyRadius(e) * 0.5)) {
          damageEnemy(e, s.atk * u.mult / 4, { src: 'ult', ignoreShield: true, kb: 240, launch: 0.4, stun: 0.6, hitstop: 0.07, shake: 22, color: '#7dffb0' });
        }
      }
      addEffect({ kind: 'magicCircle', x: h.x, depth: h.depth, z: 4, r: 300 + u.pulses * 40, life: 0.7, color: '#7dffb0' });
      if (u.pulses === 0) {
        // 아이언 둠 3단계: ① 3D 룬 마법진 전개 ② 기계·아케인 에너지 융합 구체 ③ 광역 에너지 폭발
        addEffect({ kind: 'core', x: h.x, depth: h.depth, z: 0, r: 190, life: 0.7, color: '#7dffb0' });
        addEffect({ kind: 'magicCircle', x: h.x, depth: h.depth, z: 4, r: 360, life: 1.0, color: '#a855f7' });
        addDmgText(h.x, h.depth, 190, 'DOOMSDAY NOVA!', '#7dffb0', true, 24);
        playSfx('doomSummon'); edgeFlash('#7dffb0', 1);
      }
      addEffect({ kind: 'ring', x: h.x, depth: h.depth, z: 0, r: R * (0.6 + u.pulses * 0.15), life: 0.5, color: '#7dffb0', big: true });
      addEffect({ kind: 'impact', x: h.x, depth: h.depth, z: 40, r: 360, life: 0.42, color: '#7dffb0' });
      for (let k = 0; k < 4; k++) {
        const ax2 = clamp(h.x + rand(-360, 360), 40, B.worldLen - 40);
        const ad2 = clamp(h.depth + rand(-0.32, 0.32), 0.2, 0.88);
        addEffect({ kind: 'explosion', x: ax2, depth: ad2, z: 24, r: 120, life: 0.42, color: k % 2 ? '#7dffb0' : '#a855f7' });
        spawnSparks(ax2, ad2, 30, '#7dffb0', 12, 360);
      }
      spawnSparks(h.x, h.depth, 50, '#7dffb0', 28, 480);
      flashScreen('#7dffb0', 0.3); addShake(24);
      playSfx('doomUlt', 100);
    }
  }

  /* =================================================================
   * v3.2 UNIVERSE — 신규 영웅 8종 전투 구현 (판타스틱 4 · X-MEN)
   * ================================================================= */
  function isUniHero(id) {
    const U = DATA.UNIVERSE;
    return !!(U && U.NEW_HERO_IDS && U.NEW_HERO_IDS.indexOf(id) >= 0);
  }

  function uniBasic(h) {
    const s = h.stats; const mult = s.skillMults[0] * h.cfg.skills[0].mult;
    const range = s.range || 240;
    const dir = h.facing;
    const atk = s.atk;
    if (h.id === 'mrfan') {
      let hitAny = false;
      for (let i = 0; i < B.enemies.length; i++) {
        const e = B.enemies[i]; if (e.dead) continue;
        const dx = (e.x - h.x) * dir, dd = Math.abs(e.depth - h.depth);
        if (dx >= -30 && dx <= range + 40 + enemyRadius(e) * 0.3 && dd <= 0.3) {
          damageEnemy(e, atk * mult, { src: 'basic', kb: 120, stun: 0.06, hitstop: 0.03, shake: 3, color: '#7fd8ff' });
          hitAny = true;
        }
      }
      addEffect({ kind: 'beam', x: h.x + 20 * dir, depth: h.depth, z: 64, dir: dir, len: Math.min(range + 60, 420), w: 22, life: 0.16, color: '#7fd8ff', big: false });
      addEffect({ kind: 'impact', x: clamp(h.x + (range + 20) * dir, 40, B.worldLen - 40), depth: h.depth, z: 20, r: 60, life: 0.18, color: '#bfe9ff' });
      if (hitAny) playSfx('heavy', 70); else playSfx('dodge', 70);
    } else if (h.id === 'invwoman') {
      B.projectiles.push({ kind: 'vision', x: h.x + 44 * dir, depth: h.depth, y: 66, vx: 1180 * dir, vd: 0, radius: 24, dmg: atk * mult, life: 0.6, pierce: 2, hitSet: {}, owner: 'player', src: 'basic', color: '#bfe9ff', kb: 60, stun: 0, hitstop: 0.02, shake: 2 });
      addEffect({ kind: 'muzzle', x: h.x + 50 * dir, depth: h.depth, z: 66, dir: dir, life: 0.12, color: '#bfe9ff' });
      playSfx('shoot', 45);
    } else if (h.id === 'torcho') {
      B.projectiles.push({ kind: 'doomorb', x: h.x + 44 * dir, depth: h.depth, y: 64, vx: 1150 * dir, vd: 0, radius: 26, dmg: atk * mult, life: 0.6, pierce: 1, hitSet: {}, owner: 'player', src: 'basic', color: '#ffb347', kb: 70, stun: 0, hitstop: 0.03, shake: 3, explosionColor: '#ff7a3d' });
      addEffect({ kind: 'muzzle', x: h.x + 50 * dir, depth: h.depth, z: 64, dir: dir, life: 0.12, color: '#ffd166' });
      spawnSparks(h.x + 52 * dir, h.depth, 62, '#ffb347', 5, 150);
      playSfx('dsBolt', 40);
    } else if (h.id === 'thing') {
      let hitAny = false;
      for (let i = 0; i < B.enemies.length; i++) {
        const e = B.enemies[i]; if (e.dead) continue;
        const dx = (e.x - h.x) * dir, dd = Math.abs(e.depth - h.depth);
        if (dx >= -34 && dx <= range + 26 + enemyRadius(e) * 0.4 && dd <= 0.34) { damageEnemy(e, atk * mult, { src: 'basic', kb: 250, stun: 0.14, hitstop: 0.05, shake: 8, color: '#ffb347' }); hitAny = true; }
      }
      const ix = h.x + 86 * dir;
      addEffect({ kind: 'impact', x: ix, depth: h.depth, z: 14, r: 96, life: 0.26, color: '#ffb347' });
      spawnSparks(ix, h.depth, 30, '#ffb347', hitAny ? 10 : 4, 240);
      playSfx('hulkSwing', 50);
    } else if (h.id === 'wolverine') {
      let hitAny = false;
      for (let i = 0; i < B.enemies.length; i++) {
        const e = B.enemies[i]; if (e.dead) continue;
        const dx = (e.x - h.x) * dir, dd = Math.abs(e.depth - h.depth);
        if (dx >= -30 && dx <= range + 22 + enemyRadius(e) * 0.3 && dd <= 0.32) { damageEnemy(e, atk * mult, { src: 'basic', kb: 90, hitstop: 0.022, shake: 3, color: '#ffe066' }); hitAny = true; }
      }
      addEffect({ kind: 'slash', x: h.x + 46 * dir, depth: h.depth, z: 60, dir: dir, r: 96, life: 0.16, color: '#ffe066' });
      h.slashSeq = (h.slashSeq || 0) + 1;
      if (h.slashSeq % 3 === 0) addEffect({ kind: 'slash', x: h.x + 58 * dir, depth: h.depth, z: 64, dir: dir, r: 112, life: 0.18, color: '#fff9c4' });
      playSfx(hitAny ? 'hit' : 'dodge', 45);
    } else if (h.id === 'cyclops') {
      const len = range;
      for (let i = 0; i < B.enemies.length; i++) {
        const e = B.enemies[i]; if (e.dead) continue;
        const dx = (e.x - h.x) * dir;
        if (dx >= -20 && dx <= len + enemyRadius(e) * 0.4 && Math.abs(e.depth - h.depth) <= 0.26) damageEnemy(e, atk * mult, { src: 'basic', kb: 60, hitstop: 0.02, shake: 2, color: '#ff5c5c' });
      }
      addEffect({ kind: 'beam', x: h.x + 34 * dir, depth: h.depth, z: 70, dir: dir, len: len, w: 22, life: 0.16, color: '#ff5c5c', big: false });
      playSfx('visionShot', 55);
    } else if (h.id === 'storm') {
      B.projectiles.push({ kind: 'vision', x: h.x + 44 * dir, depth: h.depth, y: 68, vx: 1120 * dir, vd: 0, radius: 24, dmg: atk * mult, life: 0.6, pierce: 1, hitSet: {}, owner: 'player', src: 'basic', color: '#9fe8ff', kb: 60, stun: 0.12, hitstop: 0.025, shake: 2, lightning: true });
      addEffect({ kind: 'muzzle', x: h.x + 50 * dir, depth: h.depth, z: 66, dir: dir, life: 0.12, color: '#d8f6ff' });
      playSfx('lightning', 70);
    } else {
      B.projectiles.push({ kind: 'mystic', x: h.x + 46 * dir, depth: h.depth, y: 66, vx: 1160 * dir, vd: 0, radius: 24, dmg: atk * mult, life: 0.6, pierce: 2, hitSet: {}, owner: 'player', src: 'basic', color: '#ffb347', kb: 70, stun: 0, hitstop: 0.024, shake: 2 });
      addEffect({ kind: 'muzzle', x: h.x + 50 * dir, depth: h.depth, z: 66, dir: dir, life: 0.12, color: '#ffb347' });
      addEffect({ kind: 'magicCircle', x: h.x + 52 * dir, depth: h.depth, z: 64, r: 30, life: 0.16, color: '#ff9a3d' });
      playSfx('dsBolt', 40);
    }
  }

  function uniActive(h, mult, dir, tgt) {
    const s = h.stats, atk = s.atk;
    const fx = tgt ? tgt.x : clamp(h.x + 280 * dir, 60, B.worldLen - 60);
    const fd = tgt ? tgt.depth : h.depth;
    if (h.id === 'mrfan') {
      for (let k = 0; k < 3; k++) {
        (function (kk) {
          schedule(kk * 0.1, function () {
            if (!B.active || B.phase !== 'fight') return;
            const hero = activeHero();
            for (let i = 0; i < B.enemies.length; i++) {
              const e = B.enemies[i]; if (e.dead) continue;
              const dx = (e.x - hero.x) * dir;
              if (dx >= -30 && dx <= 440 + enemyRadius(e) * 0.4 && Math.abs(e.depth - hero.depth) <= 0.3) {
                damageEnemy(e, atk * mult / 3, { src: 'skill', kb: kk === 2 ? 240 : 60, stun: kk === 2 ? 0.4 : 0, hitstop: 0.035, shake: kk === 2 ? 9 : 4, color: '#7fd8ff' });
              }
            }
            addEffect({ kind: 'beam', x: hero.x + 20 * dir, depth: hero.depth, z: 64, dir: dir, len: 440, w: 34, life: 0.18, color: kk % 2 ? '#bfe9ff' : '#7fd8ff', big: false });
            spawnSparks(hero.x + 240 * dir, hero.depth, 58, '#bfe9ff', 8, 220);
          });
        })(k);
      }
      addShake(7); playSfx('heavy', 70); vibrate(2);
    } else if (h.id === 'invwoman') {
      for (let i = 0; i < B.enemies.length; i++) {
        const e = B.enemies[i]; if (e.dead) continue;
        const dx = (e.x - h.x) * dir;
        if (dx >= -40 && dx <= 420 + enemyRadius(e) * 0.4 && Math.abs(e.depth - h.depth) <= 0.34) {
          damageEnemy(e, atk * mult, { src: 'skill', kb: 320, stun: 0.8, hitstop: 0.05, shake: 9, color: '#bfe9ff' });
        }
      }
      addEffect({ kind: 'beam', x: h.x + 20 * dir, depth: h.depth, z: 60, dir: dir, len: 420, w: 88, life: 0.36, color: '#bfe9ff', big: false });
      addEffect({ kind: 'ring', x: h.x + 120 * dir, depth: h.depth, z: 0, r: 200, life: 0.36, color: '#a5f3fc', big: false });
      flashScreen('#bfe9ff', 0.14); addShake(8); playSfx('shield', 70); vibrate(2);
    } else if (h.id === 'torcho') {
      for (let i = 0; i < 5; i++) {
        B.projectiles.push({ kind: 'doomorb', x: h.x + 42 * dir, depth: clamp(h.depth + (i - 2) * 0.06, 0.2, 0.86), y: 62, vx: 980 * dir, vd: (i - 2) * 26, radius: 24, dmg: atk * mult / 4, life: 0.7, pierce: 1, hitSet: {}, owner: 'player', src: 'skill', color: '#ffb347', kb: 90, hitstop: 0.025, shake: 4, explosionColor: '#ff7a3d' });
      }
      addEffect({ kind: 'muzzle', x: h.x + 52 * dir, depth: h.depth, z: 64, dir: dir, life: 0.16, color: '#ffd166' });
      spawnSparks(h.x + 60 * dir, h.depth, 62, '#ffb347', 12, 240);
      addShake(6); playSfx('dsBlast', 80); vibrate(2);
    } else if (h.id === 'thing') {
      const cx = clamp(h.x + 120 * dir, 40, B.worldLen - 40);
      for (let i = 0; i < B.enemies.length; i++) {
        const e = B.enemies[i]; if (e.dead) continue;
        if (inCircle(e.x, e.depth, cx, h.depth, 200 + enemyRadius(e) * 0.35)) damageEnemy(e, atk * mult, { src: 'skill', kb: 300, launch: 0.85, stun: 0.45, hitstop: 0.08, shake: 15, color: '#ffb347' });
      }
      addEffect({ kind: 'impact', x: cx, depth: h.depth, z: 12, r: 200, life: 0.34, color: '#ffb347' });
      addEffect({ kind: 'ring', x: cx, depth: h.depth, z: 0, r: 220, life: 0.42, color: '#f59e0b', big: true });
      addEffect({ kind: 'cracks', x: cx, depth: h.depth, z: 2, r: 180, life: 0.9, color: '#ffb347' });
      spawnSparks(cx, h.depth, 18, '#ffd166', 16, 320, { up: 120 });
      flashScreen('#ffe0a0', 0.14); addShake(15); playSfx('hulkSlam'); vibrate(2);
    } else if (h.id === 'wolverine') {
      const startX = h.x;
      h.invuln = Math.max(h.invuln, 0.3);
      for (let i = 0; i < B.enemies.length; i++) {
        const e = B.enemies[i]; if (e.dead) continue;
        const dx = (e.x - h.x) * dir;
        if (dx >= -40 && dx <= 360 + enemyRadius(e) * 0.4 && Math.abs(e.depth - h.depth) <= 0.34) damageEnemy(e, atk * mult, { src: 'skill', kb: 280, stun: 0.35, hitstop: 0.06, shake: 11, color: '#ffe066' });
      }
      let nx = clamp(h.x + 320 * dir, 50, B.worldLen - 70);
      if (B.gateLockX != null) nx = Math.min(nx, B.gateLockX);
      h.x = nx;
      addEffect({ kind: 'dash', x: startX, depth: h.depth, z: 40, dir: dir, life: 0.3, color: '#ffe066' });
      addEffect({ kind: 'slash', x: startX + 170 * dir, depth: h.depth, z: 62, dir: dir, r: 170, life: 0.24, color: '#fff9c4' });
      addEffect({ kind: 'slash', x: startX + 240 * dir, depth: h.depth, z: 66, dir: dir, r: 130, life: 0.28, color: '#ffe066' });
      spawnSparks(startX + 120 * dir, h.depth, 50, '#fff9c4', 16, 300);
      addShake(10); vibrate(2); playSfx('heavy', 60);
    } else if (h.id === 'cyclops') {
      const targets = B.enemies.filter(function (e) { return !e.dead; }).sort(function (a, b) { return Math.abs(a.x - h.x) - Math.abs(b.x - h.x); }).slice(0, 5);
      if (targets.length) {
        targets.forEach(function (e, i) {
          schedule(i * 0.08, function () {
            if (!B.active || B.phase !== 'fight' || e.dead) return;
            const hero = activeHero();
            const d2 = sgn(e.x - hero.x) || 1;
            addEffect({ kind: 'beam', x: hero.x + 30 * d2, depth: hero.depth, z: 68, dir: d2, len: Math.abs(e.x - hero.x) + 30, w: 28, life: 0.2, color: '#ff5c5c', big: false });
            addEffect({ kind: 'impact', x: e.x, depth: e.depth, z: 30, r: 90, life: 0.24, color: '#ffb347' });
            damageEnemy(e, atk * mult / Math.max(1, targets.length), { src: 'skill', kb: 70, hitstop: 0.03, shake: 5, color: '#ff5c5c' });
          });
        });
        playSfx('beam', 80);
      } else {
        addEffect({ kind: 'beam', x: h.x + 30 * dir, depth: h.depth, z: 68, dir: dir, len: 620, w: 30, life: 0.26, color: '#ff5c5c', big: false });
        playSfx('beam', 80);
      }
      addShake(7); vibrate(2);
    } else if (h.id === 'storm') {
      const targets = B.enemies.filter(function (e) { return !e.dead; }).slice(0, 5);
      const hits = targets.length ? targets : [null, null, null];
      hits.forEach(function (e, i) {
        const tx = e ? e.x + rand(-30, 30) : clamp(h.x + h.facing * (150 + i * 80), 40, B.worldLen - 40);
        const td = e ? e.depth : h.depth;
        addArea({
          shape: 'circle', x: clamp(tx, 40, B.worldLen - 40), depth: clamp(td, 0.18, 0.9), r: 120, delay: 0.25 + i * 0.1,
          dmg: atk * mult / hits.length, owner: 'player', src: 'skill', color: '#9fe8ff', stun: 0.35, kb: 100, hitstop: 0.035, shake: 7, telegraph: 'bolt',
          onTrigger: function (ax, ad) { addEffect({ kind: 'bolt', x: ax, depth: ad, z: 0, r: 120, life: 0.28, color: '#d8f6ff', big: true }); spawnSparks(ax, ad, 26, '#d8f6ff', 10, 260); playSfx('lightning', 50); }
        });
      });
      playSfx('lightning', 60); vibrate(2);
    } else {
      const ax = clamp(fx, 40, B.worldLen - 40), ad = clamp(fd, 0.2, 0.88);
      addArea({
        shape: 'circle', x: ax, depth: ad, r: 160, delay: 0.3, dmg: atk * mult / 4, owner: 'player', src: 'skill', ticks: 4, interval: 0.28,
        color: '#ffb347', stun: 0.2, kb: 30, hitstop: 0.03, shake: 6, telegraph: 'rune',
        onTrigger: function (px, pd) { addEffect({ kind: 'magicCircle', x: px, depth: pd, z: 4, r: 160, life: 0.32, color: '#ff9a3d' }); addEffect({ kind: 'ring', x: px, depth: pd, z: 0, r: 150, life: 0.3, color: '#ffb347', big: false }); spawnSparks(px, pd, 26, '#ffb347', 8, 220); playSfx('dsBolt', 90); }
      });
      addEffect({ kind: 'magicCircle', x: ax, depth: ad, z: 4, r: 160, life: 0.4, color: '#ff9a3d' });
      playSfx('doomCast', 70); vibrate(2);
    }
  }

  function uniSpecial(h, mult, tgt) {
    const s = h.stats, atk = s.atk;
    const dir = h.facing;
    const giveShield = function (amt, sec, color) {
      const smax = Math.round(amt);
      h.shieldMax = Math.max(h.shieldMax || 0, smax); h.shield = Math.max(h.shield || 0, smax); h.shieldT = Math.max(h.shieldT || 0, sec);
      addEffect({ kind: 'guard', x: h.x, depth: h.depth, z: 60, life: sec, follow: h, color: color });
      spawnSparks(h.x, h.depth, 60, color, 12, 200);
      playSfx('shield', 60); vibrate(2);
    };
    if (h.id === 'mrfan') {
      giveShield(atk * mult * 0.72 + s.maxHp * 0.12, 5.5, '#7fd8ff');
      addEffect({ kind: 'guard', x: h.x, depth: h.depth, z: 60, life: 4.5, follow: h, color: '#7fd8ff' });
      addDmgText(h.x, h.depth, 140, '고무 돔 가드!', '#7fd8ff', false, 14);
      addEffect({ kind: 'ring', x: h.x, depth: h.depth, z: 0, r: 150, life: 0.36, color: '#bfe9ff', big: false });
    } else if (h.id === 'invwoman') {
      const smax = Math.round(atk * mult * 0.70 + s.maxHp * 0.14);
      B.heroes.forEach(function (x) {
        if (!x || !x.alive) return;
        x.shieldMax = Math.max(x.shieldMax || 0, smax); x.shield = Math.max(x.shield || 0, smax); x.shieldT = Math.max(x.shieldT || 0, 5.5);
        addEffect({ kind: 'guard', x: x.x, depth: x.depth, z: 60, life: 5.5, follow: x, color: '#bfe9ff' });
      });
      addEffect({ kind: 'magicCircle', x: h.x, depth: h.depth, z: 3, r: 170, life: 0.55, color: '#bfe9ff' });
      addDmgText(h.x, h.depth, 140, 'INVISIBLE BARRIER ' + smax, '#bfe9ff', false, 13);
      spawnSparks(h.x, h.depth, 60, '#bfe9ff', 12, 200);
      playSfx('dsShield', 60); vibrate(2);
    } else if (h.id === 'torcho') {
      for (let i = 0; i < 4; i++) {
        const ax = clamp(h.x + (150 + i * 120) * dir, 40, B.worldLen - 40);
        addArea({
          shape: 'circle', x: ax, depth: h.depth, r: 120, delay: 0.25 + i * 0.12, dmg: atk * mult / 4, owner: 'player', src: 'skill', ticks: 3, interval: 0.3,
          color: '#ff9a3d', stun: 0.1, kb: 40, hitstop: 0.025, shake: 5, telegraph: 'rune',
          onTrigger: function (px, pd) { addEffect({ kind: 'explosion', x: px, depth: pd, z: 24, r: 110, life: 0.3, color: '#ff9a3d' }); addEffect({ kind: 'magicCircle', x: px, depth: pd, z: 3, r: 110, life: 0.3, color: '#ffb347' }); spawnSparks(px, pd, 24, '#ffb347', 8, 220); playSfx('explosion', 120); }
        });
      }
      playSfx('dsBlast', 80); vibrate(2);
    } else if (h.id === 'thing') {
      giveShield(atk * mult * 0.72 + s.maxHp * 0.16, 6.0, '#ffb347');
      addDmgText(h.x, h.depth, 140, 'ROCK ARMOR ' + Math.round(h.shield), '#ffb347', false, 13);
      addEffect({ kind: 'ring', x: h.x, depth: h.depth, z: 0, r: 170, life: 0.4, color: '#f59e0b', big: false });
    } else if (h.id === 'wolverine') {
      const heal = Math.round(s.maxHp * 0.4 + atk * mult * 0.5);
      h.hp = Math.min(s.maxHp, h.hp + heal);
      h.invuln = Math.max(h.invuln, 1.2);
      addEffect({ kind: 'ring', x: h.x, depth: h.depth, z: 0, r: 120, life: 0.6, color: '#ffe066', big: false });
      addEffect({ kind: 'magicCircle', x: h.x, depth: h.depth, z: 3, r: 110, life: 0.5, color: '#7dffb0' });
      addDmgText(h.x, h.depth, 150, 'HEALING FACTOR +' + heal, '#7dffb0', true, 16);
      spawnSparks(h.x, h.depth, 60, '#7dffb0', 16, 240, { up: 120 });
      flashScreen('#b8ffda', 0.14); playSfx('evolve', 80); vibrate(2);
    } else if (h.id === 'cyclops') {
      const len = 900;
      for (let i = 0; i < B.enemies.length; i++) {
        const e = B.enemies[i]; if (e.dead) continue;
        const dx = (e.x - h.x) * dir;
        if (dx >= -30 && dx <= len + enemyRadius(e) * 0.5 && Math.abs(e.depth - h.depth) <= 0.36) damageEnemy(e, atk * mult, { src: 'skill', kb: 220, stun: 0.25, hitstop: 0.06, shake: 12, color: '#ff5c5c' });
      }
      addEffect({ kind: 'beam', x: h.x + 40 * dir, depth: h.depth, z: 66, dir: dir, len: len, w: 132, life: 0.5, color: '#ff5c5c', big: false });
      spawnSparks(h.x + 260 * dir, h.depth, 62, '#ffb347', 16, 320);
      flashScreen('#ff6b6b', 0.18); addShake(12); playSfx('beam', 90); vibrate(2);
    } else if (h.id === 'storm') {
      const cx = clamp(h.x + 200 * dir, 60, B.worldLen - 60);
      addArea({
        shape: 'circle', x: cx, depth: h.depth, r: 230, delay: 0.3, dmg: atk * mult / 5, owner: 'player', src: 'skill', ticks: 5, interval: 0.3,
        color: '#9fe8ff', stun: 0.45, kb: 30, hitstop: 0.03, shake: 7, telegraph: 'bolt',
        onTrigger: function (px, pd) { addEffect({ kind: 'ring', x: px, depth: pd, z: 0, r: 220, life: 0.34, color: '#d8f6ff', big: true }); addEffect({ kind: 'bolt', x: px, depth: pd, z: 0, r: 160, life: 0.24, color: '#d8f6ff', big: false }); spawnSparks(px, pd, 30, '#d8f6ff', 10, 240); playSfx('lightning', 80); }
      });
      addEffect({ kind: 'magicCircle', x: cx, depth: h.depth, z: 3, r: 230, life: 0.6, color: '#9fe8ff' });
      flashScreen('#bfefff', 0.14); playSfx('timeStop', 120); vibrate(2);
    } else {
      giveShield(atk * mult * 0.72 + s.maxHp * 0.13, 5.5, '#ffb347');
      addDmgText(h.x, h.depth, 140, 'TELEKINETIC BARRIER ' + Math.round(h.shield), '#ffb347', false, 13);
      addEffect({ kind: 'magicCircle', x: h.x, depth: h.depth, z: 3, r: 130, life: 0.55, color: '#ff9a3d' });
      playSfx('dsShield', 60); vibrate(2);
    }
  }

  function uniSkill3(h, mult, dir, tgt) {
    const s = h.stats, atk = s.atk;
    const fx = tgt ? tgt.x : clamp(h.x + 260 * dir, 60, B.worldLen - 60);
    const fd = tgt ? tgt.depth : h.depth;
    if (h.id === 'mrfan') {
      const ax = clamp(fx, 40, B.worldLen - 40), ad = clamp(fd, 0.2, 0.88);
      for (let i = 0; i < B.enemies.length; i++) {
        const e = B.enemies[i]; if (e.dead) continue;
        if (inCircle(e.x, e.depth, ax, ad, 230 + enemyRadius(e) * 0.35)) {
          damageEnemy(e, atk * mult, { src: 'skill', kb: 0, stun: 1.2, launch: 0.5, hitstop: 0.07, shake: 12, color: '#7fd8ff' });
        }
      }
      addEffect({ kind: 'ring', x: ax, depth: ad, z: 0, r: 230, life: 0.44, color: '#7fd8ff', big: true });
      addEffect({ kind: 'impact', x: ax, depth: ad, z: 24, r: 170, life: 0.36, color: '#bfe9ff' });
      addDmgText(ax, ad, 160, 'FANTASTIC BIND!', '#7fd8ff', true, 18);
      spawnSparks(ax, ad, 40, '#bfe9ff', 16, 300);
      playSfx('heavy', 80); addShake(11); vibrate(2);
    } else if (h.id === 'invwoman') {
      const startX = h.x, startD = h.depth;
      addEffect({ kind: 'spawn', x: startX, depth: startD, z: 40, life: 0.34, color: '#bfe9ff' });
      let nx, nd;
      if (tgt) { nx = clamp(tgt.x + (Math.random() < 0.5 ? -120 : 120), 50, B.worldLen - 70); nd = clamp(tgt.depth, 0.2, 0.88); }
      else { nx = clamp(h.x + 300 * dir, 50, B.worldLen - 70); nd = h.depth; }
      if (B.gateLockX != null) nx = Math.min(nx, B.gateLockX);
      h.x = nx; h.depth = nd; h.facing = tgt ? sgn(tgt.x - h.x) : dir;
      h.invuln = Math.max(h.invuln, 0.9);
      addEffect({ kind: 'dash', x: startX, depth: startD, z: 40, dir: sgn(nx - startX) || dir, life: 0.28, color: '#bfe9ff' });
      addEffect({ kind: 'spawn', x: nx, depth: nd, z: 40, life: 0.36, color: '#bfe9ff' });
      addEffect({ kind: 'ring', x: nx, depth: nd, z: 0, r: 170, life: 0.36, color: '#bfe9ff', big: false });
      for (let i = 0; i < B.enemies.length; i++) {
        const e = B.enemies[i]; if (e.dead) continue;
        if (inCircle(e.x, e.depth, nx, nd, 190 + enemyRadius(e) * 0.35)) damageEnemy(e, atk * mult, { src: 'skill', kb: 220, stun: 0.4, hitstop: 0.06, shake: 10, color: '#bfe9ff' });
      }
      addDmgText(h.x, h.depth, 150, 'INVISIBLE STRIKE!', '#bfe9ff', true, 16);
      spawnSparks(nx, nd, 44, '#bfe9ff', 16, 280);
      flashScreen('#bfe9ff', 0.16); addShake(9); playSfx('dodge', 40); playSfx('dsHit', 90); vibrate(2);
    } else if (h.id === 'torcho') {
      const startX = h.x;
      h.invuln = Math.max(h.invuln, 0.3);
      let nx = clamp(h.x + 320 * dir, 50, B.worldLen - 70);
      if (B.gateLockX != null) nx = Math.min(nx, B.gateLockX);
      for (let i = 0; i < B.enemies.length; i++) {
        const e = B.enemies[i]; if (e.dead) continue;
        const lo = Math.min(startX, nx) - 40, hi = Math.max(startX, nx) + 60;
        if (e.x >= lo && e.x <= hi && Math.abs(e.depth - h.depth) <= 0.34) damageEnemy(e, atk * mult, { src: 'skill', kb: 200, stun: 0.3, hitstop: 0.06, shake: 10, color: '#ffb347' });
      }
      h.x = nx;
      addEffect({ kind: 'dash', x: startX, depth: h.depth, z: 46, dir: dir, life: 0.32, color: '#ffb347' });
      for (let k = 0; k < 4; k++) addEffect({ kind: 'explosion', x: startX + (nx - startX) * (k + 0.5) / 4, depth: h.depth, z: 30, r: 84, life: 0.32, color: k % 2 ? '#ffb347' : '#ff7a3d' });
      spawnSparks(nx, h.depth, 52, '#ffb347', 18, 320);
      addDmgText(nx, h.depth, 150, 'FLAME DASH!', '#ffb347', true, 16);
      flashScreen('#ffb347', 0.16); addShake(10); playSfx('dashFire', 80); vibrate(2);
    } else if (h.id === 'thing') {
      const R = 340;
      for (let i = 0; i < B.enemies.length; i++) {
        const e = B.enemies[i]; if (e.dead) continue;
        if (inCircle(e.x, e.depth, h.x, h.depth, R + enemyRadius(e) * 0.35)) damageEnemy(e, atk * mult, { src: 'skill', kb: 300, stun: 1.1, launch: 0.4, hitstop: 0.09, shake: 17, color: '#ffb347' });
      }
      addEffect({ kind: 'ring', x: h.x, depth: h.depth, z: 0, r: R, life: 0.5, color: '#f59e0b', big: true });
      addEffect({ kind: 'impact', x: h.x, depth: h.depth, z: 20, r: 250, life: 0.4, color: '#ffb347' });
      addEffect({ kind: 'cracks', x: h.x, depth: h.depth, z: 2, r: 260, life: 0.9, color: '#ffb347' });
      spawnSparks(h.x, h.depth, 40, '#ffd166', 22, 400, { up: 120 });
      addDmgText(h.x, h.depth, 160, 'EARTHQUAKE STOMP!', '#ffb347', true, 18);
      flashScreen('#ffe0a0', 0.18); addShake(18); playSfx('hulkSlam'); vibrate(2);
    } else if (h.id === 'wolverine') {
      for (let k = 0; k < 2; k++) {
        (function (kk) {
          schedule(kk * 0.16, function () {
            if (!B.active || B.phase !== 'fight') return;
            const hero = activeHero();
            for (let i = 0; i < B.enemies.length; i++) {
              const e = B.enemies[i]; if (e.dead) continue;
              if (inCircle(e.x, e.depth, hero.x, hero.depth, 250 + enemyRadius(e) * 0.35)) damageEnemy(e, atk * mult / 2, { src: 'skill', kb: 160, hitstop: 0.04, shake: 8, color: '#ffe066' });
            }
            addEffect({ kind: 'slash', x: hero.x, depth: hero.depth, z: 62, dir: hero.facing, r: 220, life: 0.2, color: kk % 2 ? '#fff9c4' : '#ffe066' });
            addEffect({ kind: 'ring', x: hero.x, depth: hero.depth, z: 0, r: 240, life: 0.28, color: '#ffe066', big: false });
            spawnSparks(hero.x, hero.depth, 46, '#fff9c4', 16, 320);
            playSfx('slash', 60);
          });
        })(k);
      }
      addShake(10); vibrate(2);
    } else if (h.id === 'cyclops') {
      const len = 800;
      for (let i = 0; i < B.enemies.length; i++) {
        const e = B.enemies[i]; if (e.dead) continue;
        const dx = (e.x - h.x) * dir;
        if (dx >= -30 && dx <= len + enemyRadius(e) * 0.5 && Math.abs(e.depth - h.depth) <= 0.3) damageEnemy(e, atk * mult, { src: 'skill', kb: 180, hitstop: 0.06, shake: 11, color: '#ff5c5c' });
      }
      addEffect({ kind: 'beam', x: h.x + 40 * dir, depth: h.depth, z: 66, dir: dir, len: len, w: 78, life: 0.46, color: '#ff5c5c', big: false });
      addEffect({ kind: 'impact', x: clamp(h.x + 420 * dir, 40, B.worldLen - 40), depth: h.depth, z: 40, r: 120, life: 0.3, color: '#ffb347' });
      spawnSparks(h.x + 220 * dir, h.depth, 62, '#ffb347', 14, 280);
      flashScreen('#ff6b6b', 0.16); addShake(11); playSfx('visionBeam', 90); vibrate(2);
    } else if (h.id === 'storm') {
      const startX = h.x;
      h.invuln = Math.max(h.invuln, 0.3);
      let nx = clamp(h.x + 340 * dir, 50, B.worldLen - 70);
      if (B.gateLockX != null) nx = Math.min(nx, B.gateLockX);
      for (let i = 0; i < B.enemies.length; i++) {
        const e = B.enemies[i]; if (e.dead) continue;
        const lo = Math.min(startX, nx) - 40, hi = Math.max(startX, nx) + 70;
        if (e.x >= lo && e.x <= hi && Math.abs(e.depth - h.depth) <= 0.34) damageEnemy(e, atk * mult, { src: 'skill', kb: 220, stun: 0.3, hitstop: 0.06, shake: 10, color: '#9fe8ff' });
      }
      h.x = nx;
      addEffect({ kind: 'dash', x: startX, depth: h.depth, z: 46, dir: dir, life: 0.32, color: '#9fe8ff' });
      addEffect({ kind: 'ring', x: nx, depth: h.depth, z: 0, r: 200, life: 0.36, color: '#d8f6ff', big: false });
      spawnSparks(nx, h.depth, 50, '#d8f6ff', 18, 320);
      addDmgText(nx, h.depth, 150, 'WIND DASH!', '#9fe8ff', true, 16);
      flashScreen('#bfefff', 0.14); addShake(9); playSfx('dodge', 40); playSfx('lightning', 80); vibrate(2);
    } else {
      const heal = Math.round(s.maxHp * 0.3);
      h.hp = Math.min(s.maxHp, h.hp + heal);
      for (let i = 0; i < B.enemies.length; i++) {
        const e = B.enemies[i]; if (e.dead) continue;
        if (inCircle(e.x, e.depth, h.x, h.depth, 300 + enemyRadius(e) * 0.35)) damageEnemy(e, atk * mult, { src: 'skill', kb: 200, launch: 0.4, stun: 0.3, hitstop: 0.07, shake: 13, color: '#ffb347' });
      }
      addEffect({ kind: 'ring', x: h.x, depth: h.depth, z: 0, r: 320, life: 0.5, color: '#ffb347', big: true });
      addEffect({ kind: 'impact', x: h.x, depth: h.depth, z: 30, r: 220, life: 0.4, color: '#ff9a3d' });
      addEffect({ kind: 'magicCircle', x: h.x, depth: h.depth, z: 3, r: 200, life: 0.6, color: '#ff9a3d' });
      spawnSparks(h.x, h.depth, 50, '#ffb347', 22, 380, { up: 140 });
      addDmgText(h.x, h.depth, 160, 'PHOENIX REBIRTH +' + heal, '#ffb347', true, 17);
      flashScreen('#ffb347', 0.2); addShake(12); playSfx('dsUltPulse', 90); vibrate(2);
    }
  }

  function executeUniUltPulse(u) {
    const h = activeHero();
    const s = h.stats, atk = s.atk, dir = u.dir;
    const total = u.heroId === 'storm' ? 3 : 4;
    const share = 1 / total;
    const hitAll = function (R, opts) {
      for (let i = 0; i < B.enemies.length; i++) {
        const e = B.enemies[i]; if (e.dead) continue;
        if (inCircle(e.x, e.depth, h.x, h.depth, R + enemyRadius(e) * 0.45)) damageEnemy(e, atk * u.mult * share, Object.assign({ src: 'ult', ignoreShield: true, kb: 200, hitstop: 0.05, shake: 16, color: '#ffb347' }, opts || {}));
      }
    };
    if (u.heroId === 'mrfan') {
      hitAll(520, { launch: u.pulses === total - 1 ? 0.8 : 0.3, color: '#7fd8ff' });
      addEffect({ kind: 'orbit', x: h.x, depth: h.depth, z: 0, r: 220 + u.pulses * 60, life: 0.4, color: '#7fd8ff' });
      addEffect({ kind: 'ring', x: h.x, depth: h.depth, z: 0, r: 520, life: 0.44, color: '#bfe9ff', big: true });
      spawnSparks(h.x, h.depth, 55, '#bfe9ff', 22, 420);
      flashScreen('#bfe9ff', 0.2); addShake(18); playSfx('heavy', 60);
      if (u.pulses === 0) addDmgText(h.x, h.depth, 200, 'ELASTIC TORNADO!', '#7fd8ff', true, 24);
    } else if (u.heroId === 'invwoman') {
      hitAll(540, { stun: 0.4, launch: 0.35, color: '#bfe9ff' });
      addEffect({ kind: 'ring', x: h.x, depth: h.depth, z: 0, r: 540, life: 0.46, color: '#bfe9ff', big: true });
      addEffect({ kind: 'ring', x: h.x, depth: h.depth, z: 0, r: 380, life: 0.4, color: '#a5f3fc', big: true });
      addEffect({ kind: 'impact', x: h.x, depth: h.depth, z: 34, r: 300, life: 0.4, color: '#bfe9ff' });
      spawnSparks(h.x, h.depth, 55, '#bfe9ff', 24, 440);
      flashScreen('#dff6ff', 0.24); addShake(16); playSfx('shield', 60); playSfx('explosion', 110);
      if (u.pulses === 0) addDmgText(h.x, h.depth, 200, 'FORCE FIELD NOVA!', '#bfe9ff', true, 24);
    } else if (u.heroId === 'torcho') {
      hitAll(620, { color: '#ffb347' });
      for (let k = 0; k < 3; k++) {
        const ax = clamp(h.x + rand(-360, 380) * dir, 40, B.worldLen - 40);
        const ad = clamp(h.depth + rand(-0.28, 0.28), 0.2, 0.88);
        addEffect({ kind: 'explosion', x: ax, depth: ad, z: 40, r: 150, life: 0.42, color: k % 2 ? '#ffb347' : '#ff7a3d' });
        addEffect({ kind: 'ring', x: ax, depth: ad, z: 0, r: 190, life: 0.4, color: '#ffd166', big: false });
        spawnSparks(ax, ad, 34, '#ffd166', 12, 300);
      }
      addEffect({ kind: 'ring', x: h.x, depth: h.depth, z: 0, r: 500, life: 0.44, color: '#ffb347', big: true });
      flashScreen('#ffb347', 0.28); addShake(22); playSfx('explosion', 80); playSfx('dsBlast', 100);
      if (u.pulses === 0) addDmgText(h.x, h.depth, 200, 'SUPERNOVA!', '#ffd166', true, 26);
    } else if (u.heroId === 'thing') {
      const R = u.pulses === 0 ? 520 : 360;
      hitAll(R, { launch: u.pulses === 0 ? 1.1 : 0.5, stun: 0.5, color: '#ffb347' });
      addEffect({ kind: 'ring', x: h.x, depth: h.depth, z: 0, r: R, life: 0.5, color: '#ffb347', big: true });
      addEffect({ kind: 'impact', x: h.x, depth: h.depth, z: 20, r: R * 0.7, life: 0.4, color: '#ffd166' });
      addEffect({ kind: 'cracks', x: h.x, depth: h.depth, z: 2, r: R * 0.62, life: 1.1, color: '#ffb347' });
      spawnSparks(h.x, h.depth, 40, '#ffd166', 18, 420, { up: 140 });
      flashScreen('#ffe0a0', 0.26); addShake(24); playSfx('hulkSlam', 60);
      if (u.pulses === 0) addDmgText(h.x, h.depth, 200, 'CLOBBERING TIME!', '#ffd166', true, 26);
    } else if (u.heroId === 'wolverine') {
      hitAll(420, { color: '#ffe066' });
      addEffect({ kind: 'slash', x: h.x + 40 * dir, depth: h.depth, z: 62, dir: dir, r: 260, life: 0.22, color: '#ffe066' });
      addEffect({ kind: 'slash', x: h.x - 40 * dir, depth: h.depth, z: 66, dir: -dir, r: 260, life: 0.22, color: '#fff9c4' });
      addEffect({ kind: 'ring', x: h.x, depth: h.depth, z: 0, r: 420, life: 0.4, color: '#ffe066', big: true });
      spawnSparks(h.x, h.depth, 50, '#fff9c4', 22, 420, { streak: true });
      flashScreen('#fff2a0', 0.22); addShake(16); playSfx('slash', 50); playSfx('heavy', 90);
      if (u.pulses === 0) addDmgText(h.x, h.depth, 200, 'FERAL RAMPAGE!', '#ffe066', true, 24);
    } else if (u.heroId === 'cyclops') {
      const len = 1600, w = 110 + u.pulses * 60;
      for (let i = 0; i < B.enemies.length; i++) {
        const e = B.enemies[i]; if (e.dead) continue;
        const dx = (e.x - h.x) * dir;
        if (dx >= -40 && dx <= len && Math.abs(e.depth - h.depth) <= 0.4) damageEnemy(e, atk * u.mult * share, { src: 'ult', ignoreShield: true, kb: 200, hitstop: 0.08, shake: 18, color: '#ff5c5c' });
      }
      addEffect({ kind: 'beam', x: h.x + 40 * dir, depth: h.depth, z: 66, dir: dir, len: len, w: w, life: 0.6, color: '#ff5c5c', big: true });
      spawnSparks(h.x + 240 * dir, h.depth, 66, '#ffb347', 24, 420);
      flashScreen('#ff6b6b', 0.3); addShake(20); playSfx('visionBeam', 60); playSfx('explosion', 120);
      if (u.pulses === 0) addDmgText(h.x, h.depth, 200, 'OPTIC DEVASTATION!', '#ff5c5c', true, 24);
    } else if (u.heroId === 'storm') {
      const alive = B.enemies.filter(function (e) { return !e.dead; });
      for (let i = 0; i < 4; i++) {
        (function (k) {
          const pick = alive.length ? alive[(u.pulses * 4 + k) % alive.length] : null;
          const tx = pick ? pick.x + rand(-50, 50) : clamp(h.x + dir * (220 + rand(-220, 220)), 40, B.worldLen - 40);
          const td = pick ? pick.depth : clamp(h.depth + rand(-0.25, 0.25), 0.2, 0.88);
          addArea({
            shape: 'circle', x: clamp(tx, 30, B.worldLen - 30), depth: td, r: 145, delay: 0.14, dmg: atk * u.mult / 12, owner: 'player', src: 'ult', ignoreShield: true,
            color: '#9fe8ff', stun: 0.35, launch: 0.45, kb: 120, hitstop: 0.04, shake: 14, telegraph: 'bolt',
            onTrigger: function (ax, ad) { addEffect({ kind: 'bolt', x: ax, depth: ad, z: 0, r: 145, life: 0.3, color: '#d8f6ff', big: true }); addEffect({ kind: 'ring', x: ax, depth: ad, z: 0, r: 150, life: 0.3, color: '#9fe8ff', big: false }); spawnSparks(ax, ad, 30, '#d8f6ff', 12, 320); flashScreen('#bfefff', 0.2); playSfx('lightning', 40); }
          });
        })(i);
      }
      addShake(12);
      if (u.pulses === 0) addDmgText(h.x, h.depth, 200, 'TEMPEST!', '#9fe8ff', true, 24);
    } else {
      hitAll(500 + u.pulses * 60, { color: u.pulses % 2 ? '#ff9a3d' : '#ffb347', launch: u.pulses === total - 1 ? 0.8 : 0.3, stun: 0.3 });
      addEffect({ kind: 'ring', x: h.x, depth: h.depth, z: 0, r: 500 + u.pulses * 60, life: 0.44, color: u.pulses % 2 ? '#ff9a3d' : '#ffb347', big: true });
      addEffect({ kind: 'magicCircle', x: h.x, depth: h.depth, z: 4, r: 240 + u.pulses * 30, life: 0.54, color: '#ff9a3d' });
      addEffect({ kind: 'impact', x: h.x, depth: h.depth, z: 34, r: 260, life: 0.38, color: '#ffd166' });
      spawnSparks(h.x, h.depth, 56, u.pulses % 2 ? '#ff9a3d' : '#ffd166', 24, 460, { up: 120 });
      flashScreen(u.pulses % 2 ? '#ff9a3d' : '#ffb347', 0.26); addShake(20); playSfx('explosion', 90); playSfx('dsUltPulse', 120);
      if (u.pulses === 0) addDmgText(h.x, h.depth, 200, 'PHOENIX FORCE!', '#ffb347', true, 26);
    }
  }

  function uniSupport(h) {
    const s = h.stats, atk = s.atk, dir = h.facing;
    const alive = B.enemies.filter(function (e) { return !e.dead; });
    if (!alive.length) return;
    if (h.id === 'mrfan') {
      for (let i = 0; i < B.enemies.length; i++) { const e = B.enemies[i]; if (e.dead) continue; const dx = (e.x - h.x) * dir; if (dx >= -20 && dx <= 420 && Math.abs(e.depth - h.depth) <= 0.3) damageEnemy(e, atk * 0.95, { src: 'support', kb: 160, hitstop: 0.03, shake: 6, color: '#7fd8ff' }); }
      addEffect({ kind: 'beam', x: h.x + 20 * dir, depth: h.depth, z: 64, dir: dir, len: 420, w: 30, life: 0.24, color: '#7fd8ff', big: false });
      playSfx('heavy', 70);
    } else if (h.id === 'invwoman') {
      for (let i = 0; i < B.enemies.length; i++) { const e = B.enemies[i]; if (e.dead) continue; const dx = (e.x - h.x) * dir; if (dx >= -30 && dx <= 320 && Math.abs(e.depth - h.depth) <= 0.32) damageEnemy(e, atk * 0.85, { src: 'support', kb: 280, stun: 0.5, hitstop: 0.03, shake: 6, color: '#bfe9ff' }); }
      addEffect({ kind: 'ring', x: h.x + 110 * dir, depth: h.depth, z: 0, r: 200, life: 0.36, color: '#bfe9ff', big: false });
      addEffect({ kind: 'beam', x: h.x + 20 * dir, depth: h.depth, z: 60, dir: dir, len: 300, w: 60, life: 0.28, color: '#bfe9ff', big: false });
      playSfx('shield', 70);
    } else if (h.id === 'torcho') {
      alive.slice(0, 3).forEach(function (t, k) {
        addArea({ shape: 'circle', x: clamp(t.x, 40, B.worldLen - 40), depth: t.depth, r: 100 + enemyRadius(t) * 0.3, delay: 0.1 + k * 0.1, dmg: atk * 0.62, owner: 'player', src: 'support', color: '#ffb347', stun: 0.15, kb: 80, hitstop: 0.025, shake: 5, telegraph: 'rune', onTrigger: function (ax, ad) { addEffect({ kind: 'explosion', x: ax, depth: ad, z: 24, r: 100, life: 0.3, color: '#ff9a3d' }); spawnSparks(ax, ad, 20, '#ffd166', 8, 240); playSfx('explosion', 120); } });
      });
      playSfx('dsBlast', 80);
    } else if (h.id === 'thing') {
      for (let i = 0; i < B.enemies.length; i++) { const e = B.enemies[i]; if (e.dead) continue; if (inCircle(e.x, e.depth, h.x, h.depth, 240 + enemyRadius(e) * 0.35)) damageEnemy(e, atk * 1.05, { src: 'support', kb: 280, launch: 0.55, stun: 0.3, hitstop: 0.06, shake: 12, color: '#ffb347' }); }
      addEffect({ kind: 'ring', x: h.x, depth: h.depth, z: 0, r: 250, life: 0.42, color: '#ffb347', big: true });
      addEffect({ kind: 'impact', x: h.x, depth: h.depth, z: 16, r: 200, life: 0.34, color: '#ffd166' });
      addEffect({ kind: 'cracks', x: h.x, depth: h.depth, z: 2, r: 190, life: 0.8, color: '#ffb347' });
      addShake(12); playSfx('hulkSlam', 60);
    } else if (h.id === 'wolverine') {
      for (let k = 0; k < 3; k++) {
        (function (kk) {
          schedule(kk * 0.08, function () {
            if (!B.active || B.phase !== 'fight') return;
            const hero = activeHero();
            for (let i = 0; i < B.enemies.length; i++) { const e = B.enemies[i]; if (e.dead) continue; const dx = (e.x - hero.x) * dir; if (dx >= -20 && dx <= 300 + enemyRadius(e) * 0.3 && Math.abs(e.depth - hero.depth) <= 0.32) damageEnemy(e, atk * 0.4, { src: 'support', kb: 80, hitstop: 0.025, shake: 4, color: '#ffe066' }); }
            addEffect({ kind: 'slash', x: hero.x + 46 * dir, depth: hero.depth, z: 60, dir: dir, r: 150, life: 0.18, color: '#fff9c4' });
          });
        })(k);
      }
      playSfx('slash', 50);
    } else if (h.id === 'cyclops') {
      for (let k = 0; k < 2; k++) {
        (function (kk) {
          schedule(kk * 0.1, function () {
            if (!B.active || B.phase !== 'fight') return;
            const hero = activeHero();
            const len = 520;
            for (let i = 0; i < B.enemies.length; i++) { const e = B.enemies[i]; if (e.dead) continue; const dx = (e.x - hero.x) * dir; if (dx >= -20 && dx <= len + enemyRadius(e) * 0.4 && Math.abs(e.depth - hero.depth) <= 0.28) damageEnemy(e, atk * 0.62, { src: 'support', kb: 100, hitstop: 0.03, shake: 5, color: '#ff5c5c' }); }
            addEffect({ kind: 'beam', x: hero.x + 34 * dir, depth: hero.depth, z: 68, dir: dir, len: len, w: 34, life: 0.24, color: '#ff5c5c', big: false });
          });
        })(k);
      }
      playSfx('beam', 80);
    } else if (h.id === 'storm') {
      alive.slice(0, 3).forEach(function (t, k) {
        addArea({ shape: 'circle', x: clamp(t.x, 40, B.worldLen - 40), depth: t.depth, r: 105 + enemyRadius(t) * 0.3, delay: 0.1 + k * 0.12, dmg: atk * 0.72, owner: 'player', src: 'support', color: '#9fe8ff', stun: 0.3, kb: 100, hitstop: 0.03, shake: 6, telegraph: 'bolt', onTrigger: function (ax, ad) { addEffect({ kind: 'bolt', x: ax, depth: ad, z: 0, r: 105, life: 0.26, color: '#d8f6ff', big: true }); spawnSparks(ax, ad, 22, '#d8f6ff', 8, 240); playSfx('lightning', 60); } });
      });
    } else {
      alive.slice(0, 3).forEach(function (t, k) {
        addArea({ shape: 'circle', x: clamp(t.x, 40, B.worldLen - 40), depth: t.depth, r: 85 + enemyRadius(t) * 0.3, delay: 0.1 + k * 0.08, dmg: atk * 0.8, owner: 'player', src: 'support', color: '#ffb347', stun: 0.35, kb: 90, hitstop: 0.03, shake: 5, telegraph: 'rune', onTrigger: function (ax, ad) { addEffect({ kind: 'magicCircle', x: ax, depth: ad, z: 3, r: 90, life: 0.32, color: '#ff9a3d' }); addEffect({ kind: 'explosion', x: ax, depth: ad, z: 26, r: 80, life: 0.28, color: '#ffb347' }); spawnSparks(ax, ad, 20, '#ffb347', 8, 240); playSfx('dsBlast', 60); } });
      });
    }
  }

  /* =================================================================
   * v3.2 UNIVERSE — PART 4. DOOMSDAY · FINAL DOOM
   *   - 전 영웅 참전(합동 공격) · 3페이즈 외형/패턴 변화 · 페이즈별 공략 요소
   *   - 일반 플레이 기준 주요 공격 사이클(합동 공격 주기) 7~8회 클리어 밸런스
   * ================================================================= */
  function calcDoomsdayHp() {
    // [v4.0] DOOMSDAY 고정 체력 — 예전처럼 플레이어 로스터 공격력에 비례해 보스 체력을 올리지 않는다.
    //        (레벨 스케일링 제거 → 영웅/장비/스킬을 성장시킬수록 처치 시간이 실제로 줄어든다)
    const U = DATA.UNIVERSE; const DS = U.DOOMSDAY;
    const win = DS.jointChargeSec || 15;
    let rotSum = 0, critSum = 0, nHero = 0;
    B.heroes.forEach(function (h) {
      if (!h || !h.stats || !h.cfg || !h.cfg.skills) return;
      const s = h.stats, sk = h.cfg.skills, sm = s.skillMults || [];
      const baseSpd = (h.cfg.base && h.cfg.base.atkSpd) || s.atkSpd || 1;
      const atkIv = Math.max(0.14, (sk[0].cd || 0.5) / Math.max(0.1, (s.atkSpd || 1) / baseSpd));
      const basics = Math.floor(win / atkIv);
      let rot = s.atk * (sm[0] || 1) * (sk[0].mult || 1) * basics;
      if (sk[1]) rot += s.atk * (sm[1] || 1) * (sk[1].mult || 1) * Math.max(1, Math.ceil(win / Math.max(1, sk[1].cd || 5)));
      if (sk[2]) rot += s.atk * (sm[2] || 1) * (sk[2].mult || 1) * Math.max(1, Math.ceil(win / Math.max(1, sk[2].cd || 9)));
      if (sk[4]) rot += s.atk * (sm[4] || 1) * (sk[4].mult || 1) * Math.max(1, Math.ceil(win / Math.max(1, sk[4].cd || 8)));
      if (sk[3]) rot += s.atk * (sm[3] || 1) * (sk[3].mult || 1) * 1.0;
      rotSum += rot; critSum += (s.crit || 0); nHero++;
    });
    const avgRot = nHero ? (rotSum / nHero) : 0;
    const avgCrit = nHero ? (critSum / nHero) : 0;
    let union = 0;
    (B.heroes || []).forEach(function (h) { if (h && h.stats) union += h.stats.atk * 1.8; });
    (B.ds && B.ds.roster ? B.ds.roster : []).forEach(function (m) { union += (m.atk || 0) * 2.2; });
    const cycle = avgRot * (1 + avgCrit * 0.75) + union * 1.1;
    B.ds.cycleDamage = Math.round(cycle);
    B.ds.breakdown = { avgRot: Math.round(avgRot), avgCrit: Math.round(avgCrit * 100) / 100, union: Math.round(union) };
    const fixed = Math.max(5000, Math.round(DS.baseHp || 2400000));
    B.ds.plannedCycles = cycle > 0 ? Math.round((fixed / Math.max(1, cycle)) * 10) / 10 : null;
    return fixed;
  }

  function initDoomsday() {
    const U = DATA.UNIVERSE; const DS = U.DOOMSDAY;
    const teamSet = {}; B.heroes.forEach(function (h) { if (h) teamSet[h.id] = true; });
    const all = Save.universeRoster ? Save.universeRoster() : [];
    const roster = all.filter(function (m) { return !teamSet[m.id]; });
    B.ds = { cycles: 0, joint: 0, jointCount: 0, roster: roster, total: roster.length + 3, endingStarted: false, phaseLog: [] };
    const hp = calcDoomsdayHp();
    const boss = spawnBoss(1, 1, DS.boss.type);
    boss.maxHp = hp; boss.hp = hp;
    // 재도전 시 이전 페이즈의 색·크기 변경이 누적되지 않도록 1페이즈 외형으로 초기화
    const dsp0 = (boss.cfg.dsPhases && boss.cfg.dsPhases[0]) || {};
    if (dsp0.coreCol) boss.cfg.coreCol = dsp0.coreCol;
    if (dsp0.bodyCol) boss.cfg.bodyCol = dsp0.bodyCol;
    if (dsp0.accentCol) boss.cfg.accentCol = dsp0.accentCol;
    if (dsp0.scale) boss.cfg.scale = dsp0.scale;
    boss.phase = 1; boss.phaseCount = 4; boss.phase2 = false; boss.enraged = false;
    boss.dsPhase = 1; boss.dsArmorBreak = false; boss.dsArmorT = 0; boss.dsBarrier = 0; boss.dsStaggerT = 0; boss.dsBarrierCd = 0; boss.dsOmegaCd = 8;
    if (el['hud-ds-cycle']) el['hud-ds-cycle'].textContent = 'CYCLE 0 · JOINT 0% · 참전 ' + B.ds.total + '명';
    showPhaseToast('<small>DOOMSDAY — FINAL EVENT</small>FINAL DOOM — 최후의 결전 (고정 체력 · 70/40/15% 4페이즈)');
    beginBossIntro();
  }

  function updateDoomsday(dt) {
    const ds = B.ds; if (!ds) return;
    const boss = B.boss; const U = DATA.UNIVERSE; const DS = U.DOOMSDAY;
    ds.joint = Math.min(100, ds.joint + dt * (100 / (DS.jointChargeSec || 15)));
    if (boss && !boss.dead) {
      if (boss.dsStaggerT > 0) boss.dsStaggerT = Math.max(0, boss.dsStaggerT - dt);
      if (boss.dsArmorBreak && boss.dsArmorT > 0) {
        boss.dsArmorT -= dt;
        if (boss.dsArmorT <= 0) { boss.dsArmorBreak = false; addDmgText(boss.x, boss.depth, 210, '둠 아머 재생성', '#7dffb0', false, 16); }
      }
      if (boss.dsPhase === 2) {
        boss.dsBarrierCd = (boss.dsBarrierCd == null ? 8 : boss.dsBarrierCd) - dt;
        if (boss.dsBarrierCd <= 0 && (boss.dsBarrier || 0) <= 0) {
          boss.dsBarrierCd = 18;
          boss.dsBarrier = Math.round(boss.maxHp * ((boss.cfg.dsBarrierMul) || 0.08));
          showPhaseToast('<small>PHASE 2 — 코스믹 둠</small>코스믹 배리어 전개! 합동 공격·스톤 능력으로 파괴하라');
          addEffect({ kind: 'ring', x: boss.x, depth: boss.depth, z: 0, r: 260, life: 0.6, color: '#c084fc', big: true });
          playSfx('shield', 120);
        }
      }
      if (boss.dsPhase === 4) {
        // 최종 페이즈: 오메가 붕괴 장판이 주기적으로 전장을 압박한다.
        boss.dsOmegaCd = (boss.dsOmegaCd == null ? 8 : boss.dsOmegaCd) - dt;
        if (boss.dsOmegaCd <= 0) {
          boss.dsOmegaCd = 7.5;
          const h = activeHero();
          if (h) {
            showPhaseToast('<small>PHASE 4 — 오메가 최후의 발악</small>오메가 붕괴! 연속 광역 폭격을 피하라');
            for (let i = 0; i < 3; i++) {
              const ox = clamp(h.x + (i - 1) * 150 + rand(-40, 40), 50, B.worldLen - 50);
              const od = clamp(h.depth + (i === 1 ? 0 : (i - 1) * 0.18), 0.2, 0.88);
              addArea({ shape: 'circle', x: ox, depth: od, r: 120, delay: 1.1 + i * 0.18, dmg: boss.atk * 1.15, owner: 'boss', kb: 160, color: i % 2 ? '#ff5c7a' : '#ffffff' });
              addEffect({ kind: 'warning', x: ox, depth: od, z: 0, life: 1.1 + i * 0.18, color: '#ff5c7a' });
            }
            addShake(10); flashScreen('#ff5c7a', 0.18); playSfx('bossAlarm', 350);
          }
        }
      }
    }
  }

  function doomsdayJointEffect(boss) {
    if (!boss || !boss.cfg || !boss.cfg.dsBoss) return;
    const dsPhase = boss.dsPhase || 1;
    if (dsPhase === 1) {
      if (!boss.dsArmorBreak) {
        boss.dsArmorBreak = true; boss.dsArmorT = 14;
        showPhaseToast('<small>PHASE 1 — 둠 아머 파괴</small>14초간 둠 아머 무력화 — 지금 총공세!');
        evBanner('ARMOR BREAK', '둠 아머 파괴! 14초간 방어 무력화', '#7dffb0', 1.8);
        addEffect({ kind: 'charge', x: boss.x, depth: boss.depth, z: 0, life: 0.5, color: '#7dffb0' });
      } else boss.dsArmorT = 14;
    } else if (dsPhase === 2) {
      if (boss.dsBarrier > 0) {
        boss.dsBarrier = 0; boss.dsBarrierCd = 18;
        showPhaseToast('<small>PHASE 2 — 코스믹 배리어 붕괴</small>배리어 파괴! 지금이 공격 찬스!');
        evBanner('BARRIER BREAK', '코스믹 배리어 붕괴!', '#c084fc', 1.8);
        addEffect({ kind: 'ring', x: boss.x, depth: boss.depth, z: 0, r: 320, life: 0.6, color: '#c084fc', big: true });
      }
      boss.dsStaggerT = Math.max(boss.dsStaggerT || 0, 4);
    } else if (dsPhase === 3) {
      boss.dsStaggerT = Math.max(boss.dsStaggerT || 0, 8);
      showPhaseToast('<small>PHASE 3 — 파이널 폼</small>스태거! 8초간 받는 피해 +30%');
      evBanner('STAGGER', 'FINAL DOOM 스태거 — 8초간 피해 +30%', '#ff5c7a', 1.8);
    } else if (dsPhase === 4) {
      boss.dsStaggerT = Math.max(boss.dsStaggerT || 0, 7);
      showPhaseToast('<small>PHASE 4 — 오메가 최후의 발악</small>스태거! 7초간 받는 피해 +30% — 최후의 일격!');
      evBanner('OMEGA STAGGER', 'FINAL DOOM 오메가 스태거 — 7초간 피해 +30%', '#ffffff', 1.8);
    }
  }

  function doomsdayStoneSynergy(id) {
    if (B.mode !== 'doomsday' || !B.boss || B.boss.dead || !B.boss.cfg || !B.boss.cfg.dsBoss) return;
    const boss = B.boss;
    if (boss.dsPhase === 2 && boss.dsBarrier > 0) {
      boss.dsBarrier = 0; boss.dsBarrierCd = 18;
      showPhaseToast('<small>PHASE 2 — 코스믹 배리어 붕괴</small>인피니티 스톤 능력으로 배리어를 무너뜨렸다!');
      evBanner('STONE BREAK', '스톤 능력으로 코스믹 배리어 붕괴!', '#c084fc', 1.6);
    }
    if (boss.dsPhase === 1 && !boss.dsArmorBreak) {
      boss.dsArmorBreak = true; boss.dsArmorT = 10;
      showPhaseToast('<small>PHASE 1 — 둠 아머 균열</small>스톤 능력으로 아머에 균열! 10초간 방어 무력화');
    }
  }

  function doomsdayPhaseChange(boss, phase) {
    const cfg = boss.cfg;
    const dsp = (cfg.dsPhases && cfg.dsPhases[phase - 1]) || {};
    boss.dsPhase = phase; boss.phase = phase; boss.phase2 = phase >= 2; boss.enraged = phase >= 3;
    boss.dsArmorBreak = false; boss.dsArmorT = 0; boss.dsStaggerT = 0; boss.dsBarrierCd = phase === 2 ? 5 : 0;
    boss.dsBarrier = phase === 2 ? Math.round(boss.maxHp * ((cfg.dsBarrierMul) || 0.08)) : 0;
    boss.dsOmegaCd = phase === 4 ? 6 : 8;
    if (dsp.coreCol) cfg.coreCol = dsp.coreCol;
    if (dsp.bodyCol) cfg.bodyCol = dsp.bodyCol;
    if (dsp.accentCol) cfg.accentCol = dsp.accentCol;
    if (dsp.scale) cfg.scale = dsp.scale;
    if (dsp.scale3d && cfg.scale3d != null) cfg.scale3d = dsp.scale3d;
    if (global.Battle3D && global.Battle3D.refreshEnemy) { try { global.Battle3D.refreshEnemy(boss.id); } catch (e) {} }
    const pinfo = (cfg.phases && cfg.phases[phase - 1]) || { name: 'PHASE ' + phase, desc: '', color: '#7dffb0' };
    const pc = pinfo.color || '#7dffb0';
    if (el['boss-phase-label']) el['boss-phase-label'].textContent = 'PHASE ' + phase + ' / 4';
    addShake(phase >= 4 ? 34 : 28); flashScreen(pc, 0.45); vibrate(5); edgeFlash(pc, 1);
    for (let r = 0; r < 3; r++) addEffect({ kind: 'ring', x: boss.x, depth: boss.depth, z: 0, r: 280 + r * 170, life: 0.6 + r * 0.2, color: r === 1 ? '#ffffff' : pc, big: true });
    addEffect({ kind: 'explosion', x: boss.x, depth: boss.depth, z: 110, r: 300, life: 0.65, color: pc });
    addEffect({ kind: 'charge', x: boss.x, depth: boss.depth, z: 0, life: 0.9, color: pc });
    addEffect({ kind: 'ring', x: boss.x, depth: boss.depth, z: 0, r: 520, life: 0.9, color: '#ffffff', big: true });
    spawnSparks(boss.x, boss.depth, 150, pc, 56, 600, { up: 240 });
    playSfx('bossPhase2'); playSfx('bossAlarm', 260);
    B.timeScale = 0.38; B.timeScaleT = 0.4; B.hitstop = Math.max(B.hitstop, 0.08);
    const boMs2 = phase >= 4 ? 1800 : 1400;
    showBlackout(phase >= 4 ? 'OMEGA' : 'WARNING', 'PHASE ' + phase + ' / 4 — ' + pinfo.name, pinfo.desc, boMs2);
    if (B.ds) B.ds.phaseLog.push(phase);
    const dRef = boss, dphase = phase, dname = cfg.name || 'FINAL DOOM', dn = pinfo.name, dd = pinfo.desc, dcol = pc;
    setTimeout(function () {
      if (!B.active || B.boss !== dRef || dRef.dead || (dRef.dsPhase || 1) !== dphase) return;
      showPhaseToast('<small>' + dn + '</small>' + dd);
      showBanner('PHASE ' + dphase + ' 전환!', dname + ' — ' + dn, 2.1);
      evBanner('FINAL DOOM — PHASE ' + dphase, dn + ' — ' + dd, dcol, 2.4);
      addDmgText(dRef.x, dRef.depth, 240, 'PHASE ' + dphase + ' — ' + dn, dcol, true, 24);
    }, Math.max(600, boMs2 - 300));
    // 페이즈 전환 직후 구 공격 장판 정리 + 상징적 전환 공격 예고
    B.areas = B.areas.filter(function (ar) { return ar.owner === 'player'; });
    if (phase === 3 || phase === 4) {
      const h = activeHero();
      const tx = h ? h.x : boss.x - 300, td = h ? h.depth : 0.55;
      addArea({ shape: 'circle', x: clamp(tx, 50, B.worldLen - 50), depth: clamp(td, 0.2, 0.88), r: phase === 4 ? 250 : 200, delay: 1.25, dmg: boss.atk * (phase === 4 ? 1.9 : 1.55), owner: 'boss', kb: 240, color: pc });
      addEffect({ kind: 'warning', x: clamp(tx, 50, B.worldLen - 50), depth: clamp(td, 0.2, 0.88), z: 0, life: 1.25, color: pc });
      if (phase === 4) {
        addArea({ shape: 'rect', x: B.worldLen * 0.5, depth: 0.55, w: 900, hd: 0.42, delay: 1.55, dmg: boss.atk * 1.45, owner: 'boss', kb: 260, color: '#ffffff' });
        addEffect({ kind: 'warning', x: B.worldLen * 0.5, depth: 0.55, z: 0, life: 1.55, color: '#ffffff' });
        if (B.ev) B.ev.totalTriggered.bossSpecial = (B.ev.totalTriggered.bossSpecial || 0) + 1;
      }
    }
  }

  function tryUnion(auto) {
    if (B.mode !== 'doomsday' || !B.active || B.phase !== 'fight' || !B.ds) return false;
    const boss = B.boss;
    if (!boss || boss.dead) return false;
    if (B.ds.joint < 100) {
      if (!auto) { playSfx('error', 200); const hv = activeHero(); if (hv) addDmgText(hv.x, hv.depth, 150, '합동 게이지 충전 중', '#b8ffda', false, 13); }
      return false;
    }
    const ds = B.ds;
    ds.joint = 0; ds.cycles += 1; ds.jointCount += 1;
    const cyc = ds.cycles;
    showBanner('ALL HEROES ASSEMBLE', '합동 공격 — 참전 영웅 ' + ds.total + '명 총공세! (CYCLE ' + cyc + ')', 1.7);
    evBanner('JOINT ATTACK — CYCLE ' + cyc, '전 영웅 합동 공격!', '#7dffb0', 2.0);
    showPhaseToast('<small>DOOMSDAY CYCLE ' + cyc + '</small>합동 공격 — 어벤져스 · 판타스틱 4 · X-MEN 총공세!');
    flashScreen('#7dffb0', 0.32); edgeFlash('#7dffb0', 1); addShake(22); vibrate(4);
    playSfx('ultCastSfx'); playSfx('explodeSfx', 90);
    B.heroes.forEach(function (h, i) {
      if (!h || !h.alive || !h.stats) return;
      schedule(0.06 + i * 0.09, function () {
        if (!B.active || B.phase !== 'fight' || !B.boss || B.boss.dead) return;
        const col = h.cfg.glow || '#9fe8ff';
        addEffect({ kind: 'ring', x: clamp(B.boss.x + rand(-90, 90), 40, B.worldLen - 40), depth: B.boss.depth, z: 0, r: 150, life: 0.4, color: col, big: false });
        damageEnemy(B.boss, h.stats.atk * 1.8, { src: 'union', ult: true, ignoreShield: true, color: col, hitstop: 0.03, shake: 6 });
      });
    });
    const roster = ds.roster || [];
    roster.forEach(function (m, i) {
      schedule(0.18 + i * 0.06, function () {
        if (!B.active || B.phase !== 'fight' || !B.boss || B.boss.dead) return;
        const bx = clamp(B.boss.x + rand(-120, 120), 60, B.worldLen - 60);
        const bd = clamp(B.boss.depth + rand(-0.16, 0.16), 0.22, 0.86);
        addEffect({ kind: 'explosion', x: bx, depth: bd, z: rand(60, 140), r: 90, life: 0.34, color: m.glow });
        if (i % 2 === 0) addEffect({ kind: 'beam', x: clamp(B.boss.x - 420, 40, B.worldLen - 40), depth: bd, z: 64, dir: 1, len: 520, w: 26, life: 0.26, color: m.glow, big: false });
        damageEnemy(B.boss, (m.atk || 0) * 2.2, { src: 'union', ult: true, ignoreShield: true, color: m.glow, hitstop: 0.015, shake: 3 });
      });
    });
    doomsdayJointEffect(boss);
    return true;
  }

  function onDoomsdayBossDefeated(e) {
    B.phase = 'bossDeath'; B.timeScale = 0.18; B.victoryT = 3.1;
    B.isBossIntro = false;
    endBossIntroOverlay();
    bossDefeatCinematic(e, (e.cfg && e.cfg.coreCol) || '#7dffb0', 1.5);
    B.enemies.forEach(function (en) { if (en !== e && !en.dead) { en.dead = true; en.deadT = 0; } });
    B.projectiles = B.projectiles.filter(function (p) { return p.owner === 'player'; });
    B.areas = B.areas.filter(function (ar) { return ar.owner === 'player'; });
    playSfx('bossDown'); playSfx('explodeSfx', 150); playSfx('winFanfare', 650);
    addShake(34); flashScreen('#ffffff', 0.92); vibrate(5); edgeFlash('#7dffb0', 1);
    B.legendaryDrop = true; B.ultKills = 0;
    el['boss-hp-fill'].style.width = '0%';
    showBanner('FINAL DOOM DOWN', 'DOOMSDAY — 최후의 결전 종료', 2.4);
    evBanner('FINAL DOOM DEFEATED', '모든 차원의 종말이 막혔다!', '#7dffb0', 2.8);
    showPhaseToast('<small>DOOMSDAY — FINAL EVENT</small>👑 FINAL DOOM 격파! CYCLE ' + (B.ds ? B.ds.cycles : 0));
    for (let k = 0; k < 8; k++) {
      const bx = e.x + rand(-220, 220), bd = e.depth + rand(-0.14, 0.14);
      addEffect({ kind: 'explosion', x: bx, depth: bd, z: rand(60, 260), r: rand(180, 320), life: 0.78, color: k % 2 ? '#7dffb0' : '#c084fc' });
      addEffect({ kind: 'ring', x: bx, depth: bd, z: 0, r: 380, life: 0.85, color: k % 3 === 0 ? '#ffffff' : '#7dffb0', big: true });
    }
    addEffect({ kind: 'crater', x: e.x, depth: e.depth, z: 0, r: 220, life: 2.8, color: '#7dffb0' });
    addEffect({ kind: 'impact', x: e.x, depth: e.depth, z: 20, r: 320, life: 0.6, color: '#b8ffda' });
    addEffect({ kind: 'legendaryDrop', x: e.x, depth: e.depth, z: 0, r: 150, life: 2.2, color: '#7dffb0' });
    spawnSparks(e.x, e.depth, 140, '#b8ffda', 64, 640, { up: 220 });
    if (B.ev) B.ev.totalTriggered.bossVictory = (B.ev.totalTriggered.bossVictory || 0) + 1;
    if (A) { A.duck(false); A.setBossTheme(null); A.setTrack('victory', true); }
  }

  function finishDoomsday() {
    if (B.resultShown) return { ok: true, already: true };
    B.resultShown = true; B.phase = 'result';
    const rw = buildRewards(true);
    rw.doomsdayCleared = true; rw.dsCycles = B.ds ? B.ds.cycles : 0; rw.dsTime = (typeof elapsedSec === 'function') ? elapsedSec() : 0;
    const res = Save.applyBattleRewards(rw);
    showResult(true, res, rw);
    return { ok: true, res: res, rw: rw };
  }

  /* ===================== 적 / 보스 ===================== */
  function spawnEnemy(type, opts) {
    const cfg = DATA.ENEMIES_DB[type];
    if (!cfg) return null;
    opts = opts || {};
    const diff = B.diff || {};
    const aiLevel = opts.aiLevel != null ? opts.aiLevel : (diff.aiLevel || 0);
    const ai = V4 ? V4.enemyProfile(type, aiLevel, diff.tier) : { role: cfg.behavior, comboCount: 1, enrageAt: 0.36, enrageSpeed: 1.15, enrageRate: 1.12, strafe: false, burst: false, shockSlam: false };
    const hpScale = opts.hpScale != null ? opts.hpScale : 1;
    const atkScale = opts.atkScale != null ? opts.atkScale : 1;
    const spdMul = opts.spdMul != null ? opts.spdMul : (diff.spdMul != null ? diff.spdMul : 1);
    const atkRateMul = opts.atkRateMul != null ? opts.atkRateMul : (diff.atkRateMul != null ? diff.atkRateMul : 1);
    const elite = !!opts.elite;
    const strongElite = !!opts.strongElite || (elite && opts.strongElite);
    const e = {
      id: ++B.uid, type: type, cfg: cfg, x: opts.x || 600, depth: opts.depth != null ? opts.depth : rand(0.28, 0.82),
      z: cfg.air ? 95 : 0, facing: -1, anim: 'IDLE', animT: 0,
      hp: Math.round(cfg.hp * hpScale * (elite ? 2.8 : 1) * (strongElite ? 1.35 : 1)), maxHp: 0,
      atk: cfg.atk * atkScale * (elite ? 1.4 : 1) * (strongElite ? 1.22 : 1), def: cfg.def,
      spd: cfg.spd * (elite ? 0.9 : 1) * (strongElite ? 0.96 : 1) * spdMul, air: !!cfg.air, elite: elite, strongElite: strongElite || elite && aiLevel >= 2, midBoss: !!opts.midBoss || elite,
      attackCd: rand(0.4, 1.2), atkIv: Math.max(0.45, cfg.attackCd / Math.max(0.5, atkRateMul)), windup: 0, windupDur: 0, windupKind: null, hitFlash: 0, knockV: 0, stun: 0,
      launchT: 0, launchDur: 0, dead: false, deadT: 0, spawnT: 0.35, teleCd: 2, alive: true, isBoss: false,
      actionT: 0, patternIdx: 0, charge: null, enraged: false, chargeDir: 0, bob: rnd1(B.uid * 3.7) * 6,
      smashT: 0,
      // v4.0: 7종 모션 상태머신 · AI · 협동 공격 · 텔레그래프
      ai: ai, aiLevel: aiLevel, motion7: 'Idle', motionT: 0, telegraph: null, coord: null,
      comboLeft: Math.max(0, (ai.comboCount || 1) - 1), comboGap: 0, enrage: false, hitT: 0, knockT: 0, knockDir: 0,
      wallBounced: false, prevX: opts.x || 600, strafeDir: Math.random() < 0.5 ? -1 : 1, dirFlipT: rand(1.2, 2.8)
    };
    e.maxHp = e.hp;
    e.baseAtk = e.atk;
    B.enemies.push(e);
    addEffect({ kind: 'spawn', x: e.x, depth: e.depth, z: e.air ? 80 : 0, life: 0.4, color: strongElite ? '#ffd166' : (elite ? '#ff6b6b' : '#ff3b5c') });
    return e;
  }

  /* ---- v4.0 적 텔레그래프/공격 상태 ---- */
  function enemyTelegraph(e, kind, dir, aimX, aimD, dur) {
    const d = Math.max(0.2, dir || e.facing || -1);
    let tg;
    if (kind === 'melee') tg = { shape: 'rect', x: e.x + d * 62, depth: e.depth, w: 132, hd: 0.26, dir: d };
    else if (kind === 'bash') tg = { shape: 'rect', x: e.x + d * 88, depth: e.depth, w: 190, hd: 0.28, dir: d };
    else if (kind === 'shoot' || kind === 'orb') tg = { shape: 'rect', x: e.x + d * 185, depth: (e.depth + aimD) / 2, w: 370, hd: 0.16, dir: d };
    else if (kind === 'bomb') tg = { shape: 'circle', x: clamp(aimX, 40, B.worldLen - 40), depth: clamp(aimD, 0.18, 0.88), r: 86, dir: d };
    else if (kind === 'darkAoe') tg = { shape: 'circle', x: clamp(aimX, 40, B.worldLen - 40), depth: clamp(aimD, 0.18, 0.88), r: 104, dir: d };
    else if (kind === 'slam') tg = { shape: 'circle', x: e.x + d * 70, depth: e.depth, r: 155, dir: d };
    else if (kind === 'shock') tg = { shape: 'circle', x: e.x, depth: e.depth, r: 150, dir: d };
    else tg = { shape: 'circle', x: e.x + d * 60, depth: e.depth, r: 70, dir: d };
    tg.kind = kind; tg.t = dur; tg.dur = dur; tg.x0 = e.x; tg.depth0 = e.depth;
    e.telegraph = tg;
  }

  function startEnemyWindup(e, kind, dur) {
    const h = activeHero();
    const dx = h ? h.x - e.x : (e.facing || 1);
    const dir = dx >= 0 ? 1 : -1;
    const tm = (B.diff && B.diff.telegraphMul) || 1;
    const d = Math.max(0.24, dur * tm);
    e.facing = dir; e.windup = d; e.windupDur = d; e.windupKind = kind; e.anim = 'ATTACK'; e.animT = 0; e.animDur = d; e.motion7 = 'Attack';
    enemyTelegraph(e, kind, dir, h ? h.x : e.x + dir * 200, h ? h.depth : e.depth, d);
    return d;
  }

  function spawnBoss(hpMul, atkMul, bossId, random) {
    const iwCfg = bossId && DATA.INFINITY && DATA.INFINITY.BOSSES ? DATA.INFINITY.BOSSES[bossId] : null;
    const rb = bossId && DATA.V2 && DATA.V2.RANDOM_BOSSES && DATA.V2.RANDOM_BOSSES[bossId];
    const db = bossId && DATA.BOSSES_DB ? DATA.BOSSES_DB[bossId] : null;
    // 챕터 2~5 최종 보스: RANDOM_BOSSES의 전투 스펙을 쓰되 난입(random)이 아닌 스테이지 보스로 취급
    const cfg = iwCfg || rb || (db && db.hp != null ? db : null) || DATA.BOSSES_DB.destroyer;
    const isRandom = !!random;
    const hero = activeHero() || B.heroes[0];
    let bx;
    if (isRandom) bx = clamp((hero ? hero.x : 140) + 500, 320, Math.max(360, B.worldLen - 140));
    else bx = B.mode === 'boss' ? 880 : B.worldLen - 330;

    // [v4.0] 보스별 단계화 프로필 — 난이도 등급/페이즈 컷/패턴 풀/전용 필살기
    const diff = B.diff || {};
    const profTier = isRandom ? (diff.tier || 'mid') : (diff.bossTier || null);
    const profile = V4 ? V4.bossProfile(cfg.id || bossId || 'destroyer', cfg, {
      tier: profTier, mode: B.mode, chapter: B.chapter, num: (B.stage && B.stage.num) || 1
    }) : null;
    let effHpMul = hpMul || 1, effAtkMul = atkMul || 1;
    if (!isRandom && (B.mode === 'stage' || B.mode === 'infinity') && diff.bossHpTarget && cfg.hp) {
      // 스테이지/인피니티 보스는 진행도 기반 목표 체력 절대값으로 환산(단순 HP 뻥튀기 방지·플레이어 스탯 비례 없음)
      effHpMul = diff.bossHpTarget / cfg.hp;
      effAtkMul = diff.bossAtkMul || atkMul || 1;
    }
    const boss = {
      id: ++B.uid, type: cfg.id || 'destroyer', cfg: cfg, isBoss: true, random: isRandom, x: bx, homeX: bx, depth: 0.55,
      z: 0, facing: -1, anim: 'IDLE', animT: 0, animDur: 0.5,
      hp: Math.round(cfg.hp * effHpMul), maxHp: 0,
      atk: cfg.atk * effAtkMul, def: cfg.def, spd: 0, air: false, elite: false, midBoss: false,
      attackCd: 0, windup: 0, hitFlash: 0, knockV: 0, stun: 0, launchT: 0, launchDur: 0,
      dead: false, deadT: 0, spawnT: 0.2, alive: true, phase: 1, actionT: 1.5, patternIdx: 0,
      charge: null, enraged: false, smashT: 0, intro: true, subjugateT: 0, rewindCd: 0, reverseT: 0, phase2: false,
      profile: profile, phaseCount: profile ? profile.phaseCount : 4, cuts: profile ? profile.cuts : [0.70, 0.40, 0.10],
      lastPattern: null, lastPatternName: '', phaseChangedAt: 0, bossSpeed: 1,
      motion7: 'Idle', telegraph: null, strongElite: false
    };
    boss.maxHp = boss.hp;
    boss.baseAtk = boss.atk;
    B.enemies.push(boss);
    B.boss = boss;
    setBossMarks(profile);
    if (hero) { /* 카메라 보정 */ }
    return boss;
  }

  // 보스 HP바의 페이즈 전환 마커를 프로필 컷(70% / 70·40% / 70·40·15%)에 맞춘다.
  function setBossMarks(profile) {
    const hp = el['boss-hp']; if (!hp) return;
    const cuts = (profile && profile.cuts) || [0.70];
    hp.querySelectorAll('.mark').forEach(function (m, i) {
      if (i < cuts.length) { m.style.display = 'block'; m.style.left = (cuts[i] * 100) + '%'; }
      else m.style.display = 'none';
    });
  }

  function spawnRandomBoss() {
    const rb = DATA.V2 && DATA.V2.RANDOM_BOSSES;
    if (!rb) return null;
    const keys = Object.keys(rb);
    if (!keys.length) return null;
    const id = keys[Math.floor(Math.random() * keys.length)];
    const diff = B.diff || {};
    const stageScale = B.mode === 'stage' ? (diff.enemyHpScale != null ? diff.enemyHpScale : (B.stage ? B.stage.scale : 1)) : 1;
    const waveScale = B.mode === 'wave' ? (1 + B.infWave * 0.12) : 1;
    const hpMul = 0.55 * stageScale * waveScale;
    const atkMul = 0.85 * (diff.enemyAtkScale != null ? diff.enemyAtkScale : (B.stage ? (B.stage.atkScale || 1) : 1)) * waveScale;
    const boss = spawnBoss(hpMul, atkMul, id, true);
    boss.raid = true; B.bossRaid = true; B.randBossCount++;
    showBanner('⚠ ' + boss.cfg.name + ' 난입!', '랜덤 보스 출현 — ' + (boss.cfg.kor || ''), 1.6);
    showPhaseToast('<small>BOSS RAID</small>' + boss.cfg.name + ' 난입!');
    evBanner('BOSS RAID', boss.cfg.name + ' 난입! — ' + (boss.cfg.kor || ''), '#ff3b5c', 2.2);
    showBlackout('WARNING', 'BOSS RAID', boss.cfg.name + ' — ' + (boss.cfg.kor || ''), 1500);
    flashScreen('#ff3b5c', 0.25); addShake(16); vibrate(3); edgeFlash('#ff3b5c', 1);
    playSfx('bossIntrude'); playSfx('bossAlarm', 200); playSfx('bossEnter', 120);
    if (el['boss-name']) el['boss-name'].textContent = boss.cfg.name;
    if (el['boss-bar']) { el['boss-bar'].classList.remove('hidden'); const tag = el['boss-bar'].querySelector('.boss-tag'); if (tag) tag.textContent = 'BOSS RAID'; }
    addEffect({ kind: 'ring', x: boss.x, depth: boss.depth, z: 0, r: 420, life: 0.7, color: '#ff3b5c', big: true });
    addEffect({ kind: 'charge', x: boss.x, depth: boss.depth, z: 0, life: 0.6, color: '#ff3b5c' });
    if (B.ev) B.ev.totalTriggered.bossRaid = (B.ev.totalTriggered.bossRaid || 0) + 1;
    if (A) { A.duck(true, 3200); A.setTrack('boss', true); }
    return boss;
  }

  function beginBossIntro() {
    B.phase = 'intro'; B.isBossIntro = true; B.introT = 2.7; B.timeScale = 1;
    if (B.ultAnim) { B.ultAnim = null; B.cam.zoomTarget = 1; if (el['ult-cutin']) el['ult-cutin'].classList.add('hidden'); }
    el['boss-intro'].classList.remove('hidden');
    el['boss-bar'].classList.add('hidden');
    el['hud-wave'].classList.add('hidden');
    if (B.boss) {
      const nm = B.boss.cfg.name || 'BOSS';
      if (el['boss-intro-name']) el['boss-intro-name'].textContent = nm;
      if (el['boss-intro-sub']) el['boss-intro-sub'].textContent = (B.boss.cfg.kor || '') + (B.boss.random ? ' — 난입!' : ' 접근 중');
      if (el['boss-intro-img']) el['boss-intro-img'].style.display = (B.boss.random || !B.boss.cfg.art) ? 'none' : '';
      if (el['boss-name']) el['boss-name'].textContent = nm;
    }
    var ctl = document.getElementById('battle-controls');
    if (ctl) { ctl.style.opacity = '0'; ctl.style.pointerEvents = 'none'; }
    B.cam.zoomTarget = 1.06;
    B.finalBoss = true;
    if (A) {
      const isIwBoss = B.boss && B.boss.cfg && B.boss.cfg.iw;
      const profBgm = B.boss && B.boss.profile && B.boss.profile.bgm;
      const bgm = (isIwBoss ? (((DATA.INFINITY.THEMES[B.stage && B.stage.theme]) || {}).bgm) : null) || profBgm || 'boss';
      // [v4.0] 스테이지 최종 보스도 아키타입/보스별 전용 BGM으로 전환
      A.setBossTheme(bgm);
      A.setTrack('boss', true); A.duck(true, 2600);
    }
    playSfx('bossAlarm'); playSfx('bossEnter', 200);
    addShake(14); vibrate(4); edgeFlash('#ff3b5c', 1);
    if (B.boss) {
      B.boss.actionT = 1.2;
      const nm2 = B.boss.cfg.name || 'BOSS';
      evBanner('FINAL BOSS', nm2 + ' — ' + (B.boss.cfg.kor || '최종 결전'), '#ff3b5c', 2.6);
      showBlackout('WARNING', 'FINAL BOSS', nm2 + ' — ' + (B.boss.cfg.kor || '') + ' 강림', 1900);
      addEffect({ kind: 'ring', x: B.boss.x, depth: B.boss.depth, z: 0, r: 460, life: 0.9, color: '#ff3b5c', big: true });
      addEffect({ kind: 'charge', x: B.boss.x, depth: B.boss.depth, z: 0, life: 0.7, color: '#ff3b5c' });
      if (el['boss-bar']) { const tag = el['boss-bar'].querySelector('.boss-tag'); if (tag) tag.textContent = 'BOSS'; }
      if (B.ev) B.ev.totalTriggered.finalBoss = (B.ev.totalTriggered.finalBoss || 0) + 1;
      // [INFINITY WAR] 빌런 보스 등장 연출 — 강한 화면 흔들림 · 이름 · 고유 BGM
      if (B.boss.cfg.iw) {
        const ic = B.boss.cfg.coreCol || '#ff3b5c';
        B.introT = 3.0;
        if (el['boss-intro-name']) el['boss-intro-name'].textContent = B.boss.cfg.name;
        if (el['boss-intro-sub']) el['boss-intro-sub'].textContent = (B.boss.cfg.eng || 'BOSS') + ' — ' + (B.boss.cfg.kor || '');
        if (el['boss-intro-img']) el['boss-intro-img'].style.display = 'none';
        if (el['boss-name']) el['boss-name'].textContent = B.boss.cfg.name;
        addShake(30); vibrate(5); flashScreen(ic, 0.4); edgeFlash(ic, 1);
        showBanner('WARNING', (B.boss.cfg.eng || 'BOSS') + ' — ' + (B.boss.cfg.kor || ''), 2.8);
        showBlackout('WARNING', B.boss.cfg.eng || 'BOSS', B.boss.cfg.name + ' — ' + (B.boss.cfg.kor || '강림'), 2300);
        evBanner('WARNING — ' + (B.boss.cfg.eng || 'BOSS'), B.boss.cfg.name + ' — ' + (B.boss.cfg.kor || '최종 결전'), ic, 2.8);
        for (let r = 0; r < 3; r++) addEffect({ kind: 'ring', x: B.boss.x, depth: B.boss.depth, z: 0, r: 300 + r * 160, life: 0.7 + r * 0.18, color: ic, big: true });
        addEffect({ kind: 'impact', x: B.boss.x, depth: B.boss.depth, z: 20, r: 240, life: 0.5, color: ic });
        spawnSparks(B.boss.x, B.boss.depth, 120, ic, 36, 520, { up: 220 });
      }
    }
  }

  function endBossIntroOverlay() {
    el['boss-intro'].classList.add('hidden');
    el['boss-bar'].classList.remove('hidden');
    var ctl = document.getElementById('battle-controls');
    if (ctl) { ctl.style.opacity = ''; ctl.style.pointerEvents = ''; }
    B.cam.zoomTarget = 1;
    if (A) A.duck(false);
    if (B.boss) {
      el['boss-name'].textContent = B.boss.cfg.name || 'DESTROYER';
      el['boss-phase-label'].textContent = 'PHASE ' + B.boss.phase;
      el['boss-hp-fill'].style.width = clamp(B.boss.hp / B.boss.maxHp, 0, 1) * 100 + '%';
    }
  }

  function spawnWave(w) {
    const hero = activeHero();
    const baseX = hero ? hero.x : 140;
    const diff = B.diff || {};
    const hpScaleBase = diff.enemyHpScale != null ? diff.enemyHpScale : (B.stage ? (B.stage.scale || 1) : 1);
    const atkScaleBase = diff.enemyAtkScale != null ? diff.enemyAtkScale : (B.stage ? (B.stage.atkScale || 1) : 1);
    B.gateLockX = Math.min(B.worldLen - 120, baseX + 470);
    const list = w.enemies.slice();
    const pool = w.enemies.map(function (s) { return s.type; });
    // [v4.0] 중반 이후 추가 병력 — 후반일수록 다수 적이 함께 밀려온다
    const extra = Math.min(2, diff.extraEnemies || 0);
    for (let x = 0; x < extra && list.length < 12; x++) {
      list.push({ type: pool[Math.floor(Math.random() * pool.length)] || 'trooper', elite: false, midBoss: false });
    }
    // [v4.0] 후반 정예 출현 확률 — 기존 정예가 없는 웨이브에도 확률적으로 강화 정예 추가
    let hasElite = list.some(function (s) { return s.elite; });
    const eliteChance = diff.eliteChance || 0;
    let strongChance = diff.strongEliteChance || 0;
    if (!hasElite && B.nextWaveIdx > 0 && Math.random() < eliteChance && list.length < 12) {
      list.push({ type: pool[Math.floor(Math.random() * pool.length)] || 'gunner', elite: true, midBoss: true, strongElite: Math.random() < strongChance });
      hasElite = true;
    } else if (hasElite && strongChance > 0 && Math.random() < strongChance) {
      list.forEach(function (s) { if (s.elite && Math.random() < strongChance) s.strongElite = true; });
    }
    list.forEach(function (spec, i) {
      const cfg = DATA.ENEMIES_DB[spec.type];
      if (!cfg) return;
      let ex = baseX + 380 + (i * 74) % 330 + rand(-20, 20);
      if (spec.elite) ex = B.gateLockX - 40;
      ex = clamp(ex, baseX + 250, B.worldLen - 90);
      let ed = rand(0.24, 0.84);
      if (spec.elite) ed = 0.55;
      spawnEnemy(spec.type, {
        x: ex, depth: ed, elite: !!spec.elite, midBoss: !!spec.midBoss, strongElite: !!spec.strongElite,
        hpScale: hpScaleBase * (1 + B.nextWaveIdx * 0.015),
        atkScale: atkScaleBase,
        spdMul: diff.spdMul != null ? diff.spdMul : 1,
        atkRateMul: diff.atkRateMul != null ? diff.atkRateMul : 1,
        aiLevel: diff.aiLevel != null ? diff.aiLevel : 0
      });
    });
    if (list.some(function (s) { return s.elite; })) {
      showBanner('MID BOSS', '정예 적 출현', 0.9);
    }
    B.waveRewardArmed = true;
  }

  function spawnInfWave() {
    B.infWave++;
    const n = Math.min(9, 2 + Math.floor(B.infWave * 0.75));
    const pool = ['trooper', 'gunner', 'drone'];
    if (B.infWave >= 2) pool.push('bulwark');
    if (B.infWave >= 3) pool.push('sorcerer');
    const hero = activeHero();
    const baseX = hero ? hero.x : 230;
    for (let i = 0; i < n; i++) {
      const type = pool[Math.floor(Math.random() * pool.length)];
      const ex = clamp(baseX + 300 + Math.random() * 190 + (i % 3) * 46, 200, B.worldLen - 70);
      const elite = (B.infWave % 5 === 0) && i === 0;
      spawnEnemy(type, {
        x: ex, depth: rand(0.24, 0.84), elite: elite, midBoss: elite,
        hpScale: 1 + B.infWave * 0.17, atkScale: 1 + B.infWave * 0.065
      });
    }
    el['hud-wave'].classList.remove('hidden');
    el['hud-wave'].textContent = 'WAVE ' + B.infWave;
    showBanner('WAVE ' + B.infWave, B.infWave > 1 ? '적이 더 강해진다' : '무한 웨이브 시작', 0.8);
    B.waveRewardArmed = true;
  }

  /* ===================== 피해 처리 ===================== */
  function damageEnemy(e, dmg, opts) {
    opts = opts || {};
    if (!e || e.dead || e.hp <= 0) return 0;
    const h = activeHero();
    const s = h ? h.stats : { crit: 0 };
    // v3: RAGE MODE 이벤트 — 제한 시간 공격력 극대화 버프
    if (B.ev && B.ev.rageT > 0) dmg *= 1.6;
    // v2 패시브: 헐크맨 분노의 힘(체력이 낮을수록 공격력 상승) + 분노 폭발
    if (h && h.id === 'hulkman') {
      const missing = Math.max(0, 1 - h.hp / h.maxHp);
      dmg *= 1 + missing * 0.5;
      if (h.enrageT > 0) dmg *= 1.3;
    }
    // v2 패시브: 닥터 스트레인지 연속 명중
    if (h && h.id === 'doctorstrange' && opts.src !== 'support' && opts.src !== 'ult') {
      dmg *= 1 + Math.min(0.30, (h.hitStreak || 0) * 0.02);
    }
    // v2 패시브: 아이언 둠 마력 코어 스킬 증폭은 스킬 측에서, 여기서는 기본 추가 없음
    let critChance = (s.crit || 0);
    if (h && h.id === 'doctorstrange' && Math.abs(e.x - h.x) > 250) critChance += 0.10;
    let crit = Math.random() < critChance;
    let d = dmg * (crit ? 1.75 : 1);
    let shieldBlock = false;
    if (e.type === 'bulwark' && !opts.ignoreShield && !e.stun && e.launchT <= 0) {
      if (opts.src === 'basic') { d *= 0.35; shieldBlock = true; }
      else if (opts.src === 'skill' || opts.src === 'support') { d *= 0.65; shieldBlock = true; }
    }
    if (e.air && opts.src === 'basic' && h && (h.id === 'captain' || h.id === 'thor')) d *= 0.6;
    // [v3.2] DOOMSDAY — FINAL DOOM 페이즈별 방어(둠 아머 · 코스믹 배리어 · 스태거)
    if (e.isBoss && e.cfg && e.cfg.dsBoss) {
      if (e.dsPhase === 1 && !e.dsArmorBreak) d *= (e.cfg.dsArmor != null ? e.cfg.dsArmor : 0.5);
      else if (e.dsPhase === 2 && e.dsBarrier > 0) d *= 0.6;
      if (e.dsStaggerT > 0) d *= (e.cfg.dsStaggerMul || 1.3);
    }
    d = Math.max(1, Math.round(d));
    // [v4.0] 보스는 남은 페이즈를 건너뛰고 한 방에 죽지 않는다 — 임계 체력에서 페이즈 전환을 먼저 겪는다
    if (e.isBoss && e.phase < (e.phaseCount || 1) && e.hp - d <= 0) d = Math.max(1, e.hp - 1);
    e.hp -= d;
    if (e.isBoss && e.cfg && e.cfg.dsBoss && e.dsPhase === 2 && e.dsBarrier > 0) {
      e.dsBarrier = Math.max(0, e.dsBarrier - d);
      if (e.dsBarrier <= 0) {
        e.dsBarrierCd = 18;
        addDmgText(e.x, e.depth, 230, '코스믹 배리어 붕괴!', '#c084fc', true, 18);
        evBanner('BARRIER BREAK', '코스믹 배리어 붕괴 — 총공세!', '#c084fc', 1.4);
        playSfx('shield', 90);
      }
    }
    e.hitFlash = 0.14;
    // [v4.0] 타격 방향 넉백 상태 + 강타 시 충격파/바닥 충돌 이펙트
    if (!e.isBoss && (opts.kb >= 150 || opts.launch || opts.shake >= 10 || opts.src === 'ult')) {
      const hd = sgn(e.x - (h ? h.x : e.x) || 1);
      e.knockT = Math.max(e.knockT || 0, opts.launch ? 0.44 : 0.34);
      e.knockDir = hd; e.wallBounced = false; e.hitT = 0.18;
      e.windup = 0; e.windupKind = null; e.telegraph = null; e.comboGap = 0;
      addEffect({ kind: 'ring', x: e.x, depth: e.depth, z: 0, r: 86 + enemyRadius(e) * 0.7, life: 0.28, color: opts.color || '#ffd166', big: false });
      spawnSmoke(e.x, e.depth, 'rgba(120,110,100,0.42)', 2);
    } else if (!e.isBoss && (crit || opts.src === 'skill' || opts.src === 'support')) {
      e.hitT = Math.max(e.hitT || 0, 0.12);
    }
    B.damageDealt += d;
    B.stats.hits++;
    B.combo++; B.comboT = 2.4; if (B.combo > B.maxCombo) B.maxCombo = B.combo;
    if (!opts.ult) B.ult = Math.min(100, B.ult + Math.min(2.4, 0.5 + d * 0.0012));
    // v2: 연속 명중 / 분노 축적 / 보스 명중 카운트
    if (h && h.id === 'doctorstrange' && opts.src !== 'support') { h.hitStreak = (h.hitStreak || 0) + 1; h.streakT = 1.6; }
    if (h && h.id === 'hulkman' && h.enrageT <= 0) h.rage = Math.min(100, (h.rage || 0) + (opts.src === 'basic' ? 4 : 7));
    if (e.isBoss) B.bossHits++;
    const zText = e.isBoss ? 150 : (e.air ? 120 : 74);
    addDmgText(e.x, e.depth, zText, crit ? d + '!' : String(d), crit ? '#ffe066' : (opts.color || '#ffffff'), crit, crit ? 26 : (opts.src === 'ult' ? 22 : 17));
    if (shieldBlock) addDmgText(e.x, e.depth, zText + 26, '방패', '#9fd9ff', false, 11);
    if (e.isBoss) {
      // 보스는 넉백/기절 면역
    } else {
      if (opts.kb) e.knockV += opts.kb * sgn(e.x - (h ? h.x : e.x) || 1);
      if (opts.stun) e.stun = Math.max(e.stun, opts.stun);
      if (opts.launch) { e.launchDur = opts.launch; e.launchT = opts.launch; e.stun = Math.max(e.stun, 0.2); }
    }
    const hz = e.isBoss ? 120 : (e.air ? 95 : 56);
    if (opts.lightning) spawnSparks(e.x, e.depth, hz, '#bfefff', 8, 240);
    else spawnSparks(e.x, e.depth, hz, opts.color || '#ffd166', crit ? 9 : 5, 200);
    B.hitstop = Math.max(B.hitstop, opts.hitstop || (crit ? 0.045 : 0.026));
    addShake(opts.shake || 2.2);
    if (crit) { flashScreen('#ffffff', 0.12); edgeFlash('#ffe066', 0.85); playSfx('critSfx', 40); }
    else if ((opts.shake || 0) >= 9) { edgeFlash(opts.color || '#ffffff', 0.65); playSfx('metalHit', 50); }
    else if (opts.src === 'basic') { playSfx('punch', 45); }
    vibrate(crit ? 3 : ((opts.shake || 0) >= 9 ? 2 : (B.combo >= 5 ? 1 : 0)), crit ? 90 : 55);
    if (e.hp <= 0) {
      e.hp = 0;
      if (opts.src === 'ult' || opts.src === 'event') B.ultKills++;
      onEnemyDefeated(e);
      // v3: 다수 적 동시 타격 연쇄 폭발 (강공격/필살기 처치 시 주변 적으로 연쇄)
      if (!opts.chain && (opts.src === 'ult' || opts.src === 'skill' || opts.src === 'event') && !e.isBoss) {
        let chain = 0;
        const list = B.enemies.slice();
        for (let i = 0; i < list.length && chain < 2; i++) {
          const o = list[i];
          if (o === e || o.dead || o.hp <= 0) continue;
          if (Math.abs(o.x - e.x) <= 190 && Math.abs(o.depth - e.depth) <= 0.22) {
            chain++;
            addEffect({ kind: 'explosion', x: o.x, depth: o.depth, z: 40, r: 80, life: 0.3, color: opts.color || '#ffb347' });
            damageEnemy(o, Math.max(1, Math.round(d * 0.28)), { src: 'chain', chain: true, kb: 80, hitstop: 0.012, shake: 2, color: '#ffd166' });
          }
        }
      }
    }
    return d;
  }

  function comboMilestoneCheck() {
    const ms = [10, 25, 50, 100];
    for (let i = 0; i < ms.length; i++) {
      if (B.combo >= ms[i] && !B.comboMilestones[ms[i]]) {
        B.comboMilestones[ms[i]] = true;
        const bonus = [120, 320, 650, 1500][i];
        B.bonusGold += bonus;
        B.ult = Math.min(100, B.ult + 15);
        showPhaseToast('<small>KILL STREAK ×' + ms[i] + '</small>연속 처치 콤보! 🪙 +' + bonus);
        evBanner('KILL STREAK ×' + ms[i], '연속 처치 콤보! 🪙 +' + bonus + ' · 궁극기 +15%', '#ffe066', 1.8);
        playSfx('eventCombo', 100); playSfx('mission', 150);
        flashScreen('#ffe066', 0.16); addShake(8); vibrate(1); /* combo */
        if (B.ev) B.ev.totalTriggered.combo = (B.ev.totalTriggered.combo || 0) + 1;
      }
    }
  }

  function onEnemyDefeated(e) {
    if (e.dead) return;
    e.dead = true; e.deadT = 0;
    B.kills++;
    B.killStreak++; B.killStreakT = 3.0;
    if (B.ev && B.ev.support) {
      B.ev.support.got++;
      if (B.ev.support.got >= B.ev.support.need) supportRequestComplete();
    }
    B.ult = Math.min(100, B.ult + (e.isBoss ? 0 : 5));
    if (e.isBoss) {
      onBossDefeated(e);
      return;
    }
    const z = e.air ? 90 : 50;
    addEffect({ kind: 'explosion', x: e.x, depth: e.depth, z: z, r: e.elite ? 130 : 60, life: e.elite ? 0.5 : 0.32, color: e.elite ? '#ffb347' : '#ff8a5c' });
    spawnSparks(e.x, e.depth, z, '#ffb347', e.elite ? 24 : 10, 260);
    spawnSmoke(e.x, e.depth, 'rgba(90,100,120,0.45)', e.elite ? 8 : 3);
    playSfx('enemyDown', 60);
    // v2: 처치 파편
    for (let k = 0; k < 5; k++) {
      addParticle({ x: e.x, depth: e.depth, z: z + rand(-10, 20), vx: rand(-180, 180), vz: rand(80, 260), g: 480, life: rand(0.35, 0.7), maxLife: 0.7, size: rand(2, 4.5), color: e.elite ? '#ffd166' : '#ff9c6b', add: true, streak: true });
    }
    comboMilestoneCheck();
    // v3: 엘리트 처치 시 희귀/전설 아이템 드롭 이벤트
    if (e.elite && !B.legendaryDrop && Math.random() < 0.16) {
      triggerLegendaryDrop(e);
    } else if (e.elite && !B.rareDrop && Math.random() < 0.35) {
      B.rareDrop = true; B.rareDropFx = 1.2;
      addEffect({ kind: 'rareDrop', x: e.x, depth: e.depth, z: 30, r: 90, life: 0.9, color: '#ffd166' });
      evBanner('RARE ITEM DROP', '희귀 아이템 획득 — 희귀 등급 이상 장비 드롭', '#ffd166', 1.5);
      playSfx('rareDrop');
      if (B.ev) B.ev.totalTriggered.rare = (B.ev.totalTriggered.rare || 0) + 1;
    }
    if (e.elite) { addShake(8); addDmgText(e.x, e.depth, 120, 'MID BOSS 격파!', '#ffd166', true, 18); playSfx('explosion', 120); }
    // v3: 적 처치 슬로모션 (엘리트 격파 시 뚜렷하게, 일반 적은 5킬마다 짧게)
    if (!B.ultAnim) {
      if (e.elite) { B.timeScale = 0.42; B.timeScaleT = 0.28; }
      else if (B.kills % 5 === 0) { B.timeScale = 0.68; B.timeScaleT = 0.09; }
    }
  }

  // [v4.0] 보스 전용 처치 연출 — 마지막 타격 슬로모션 + 파편/에너지 소멸 + 대형 충격파
  function bossDefeatCinematic(e, color, scaleMul) {
    if (!e) return;
    const col = color || (e.cfg && e.cfg.coreCol) || '#ffd166';
    const big = scaleMul || 1;
    B.bossDeathT = 0;
    B.timeScale = 0.20; B.timeScaleT = 1.25;
    B.hitstop = Math.max(B.hitstop, 0.12);
    addEffect({ kind: 'energyCollapse', x: e.x, depth: e.depth, z: 80, r: 260 * big, life: 1.25, color: col });
    addEffect({ kind: 'bossDebris', x: e.x, depth: e.depth, z: 90, r: 240 * big, life: 1.5, color: col, count: 26 });
    for (let k = 0; k < 5; k++) {
      const bx = e.x + rand(-190, 190) * big, bd = clamp(e.depth + rand(-0.14, 0.14), 0.2, 0.88);
      addEffect({ kind: 'explosion', x: bx, depth: bd, z: rand(50, 230), r: rand(150, 260) * big, life: 0.72 + k * 0.08, color: k % 2 ? col : '#ffffff' });
    }
    for (let r = 0; r < 3; r++) addEffect({ kind: 'ring', x: e.x, depth: e.depth, z: 0, r: (360 + r * 170) * big, life: 0.7 + r * 0.18, color: r === 1 ? '#ffffff' : col, big: true });
    addEffect({ kind: 'cracks', x: e.x, depth: e.depth, z: 2, r: 200 * big, life: 2.4, color: col });
    addEffect({ kind: 'crater', x: e.x, depth: e.depth, z: 0, r: 190 * big, life: 3.0, color: col });
  }

  function onBossDefeated(e) {
    if (e.random) { onRandomBossDefeated(e); return; }
    if (B.mode === 'infinity') { onInfinityBossDefeated(e); return; }
    if (B.mode === 'doomsday') { onDoomsdayBossDefeated(e); return; }
    B.phase = 'bossDeath'; B.victoryT = 2.8; B.timeScale = 0.20;
    B.isBossIntro = false;
    endBossIntroOverlay();
    bossDefeatCinematic(e, (e.cfg && e.cfg.coreCol) || '#ffd166', 1);
    B.enemies.forEach(function (en) { if (en !== e && !en.dead) { en.dead = true; en.deadT = 0; } });
    B.projectiles = B.projectiles.filter(function (p) { return p.owner === 'player'; });
    B.areas = B.areas.filter(function (ar) { return ar.owner === 'player'; });
    playSfx('bossDown'); playSfx('explodeSfx', 150); playSfx('winFanfare', 650);
    addShake(28); flashScreen('#ffffff', 0.85); vibrate(5); edgeFlash('#ffe066', 1);
    B.bonusGold += 1500 * (B.chapter || 1);
    B.legendaryDrop = true; B.ultKills = 0;
    el['boss-hp-fill'].style.width = '0%';
    showBanner((e.cfg ? e.cfg.name : 'DESTROYER') + ' DOWN', 'BOSS DEFEATED', 2.2);
    evBanner('BOSS DEFEATED', (e.cfg ? e.cfg.name : 'DESTROYER') + ' 격파! 전설 장비 확정 드롭', '#ffd166', 2.4);
    showPhaseToast('<small>BOSS VICTORY CEREMONY</small>💀 BOSS DEFEATED — ' + (e.cfg ? e.cfg.name : 'DESTROYER'));
    for (let k = 0; k < 3; k++) {
      const bx = e.x + rand(-160, 160), bd = e.depth + rand(-0.12, 0.12);
      addEffect({ kind: 'explosion', x: bx, depth: bd, z: rand(60, 200), r: rand(160, 240), life: 0.7, color: k % 2 ? '#ffd166' : '#ff7a3d' });
      addEffect({ kind: 'ring', x: bx, depth: bd, z: 0, r: 340, life: 0.8, color: '#ffd166', big: true });
    }
    addEffect({ kind: 'legendaryDrop', x: e.x, depth: e.depth, z: 0, r: 130, life: 2.2, color: '#ffb020' });
    spawnSparks(e.x, e.depth, 120, '#ffd166', 48, 520);
    if (B.ev) B.ev.totalTriggered.bossVictory = (B.ev.totalTriggered.bossVictory || 0) + 1;
    if (A) { A.duck(false); A.setTrack('victory', true); }
  }

  /* =================================================================
   * INFINITY WAR — 빌런 보스 격파 · 보석 획득 컷신 · 최종 결전
   * ================================================================= */
  function onInfinityBossDefeated(e) {
    B.phase = 'bossDeath'; B.timeScale = 0.20; B.victoryT = 2.8;
    B.isBossIntro = false;
    endBossIntroOverlay();
    bossDefeatCinematic(e, (e.cfg && e.cfg.coreCol) || '#ffd166', B.iwFinal ? 1.35 : 1.15);
    B.enemies.forEach(function (en) { if (en !== e && !en.dead) { en.dead = true; en.deadT = 0; } });
    B.projectiles = B.projectiles.filter(function (p) { return p.owner === 'player'; });
    B.areas = B.areas.filter(function (ar) { return ar.owner === 'player'; });
    playSfx('bossDown'); playSfx('explodeSfx', 150); playSfx('winFanfare', 650);
    addShake(32); flashScreen('#ffffff', 0.9); vibrate(5); edgeFlash('#ffe066', 1);
    B.bonusGold += 600 * (B.chapter || 1);
    B.legendaryDrop = true; B.ultKills = 0;
    el['boss-hp-fill'].style.width = '0%';
    const bname = (e.cfg ? e.cfg.name : 'BOSS');
    showBanner(bname + ' DOWN', 'BOSS DEFEATED', 2.2);
    evBanner('BOSS DEFEATED', bname + ' 격파!', '#ffd166', 2.4);
    showPhaseToast('<small>BOSS VICTORY CEREMONY</small>💀 ' + bname + ' 격파!');
    // 최종 처치 대규모 폭발 + 잔상
    for (let k = 0; k < 6; k++) {
      const bx = e.x + rand(-200, 200), bd = e.depth + rand(-0.14, 0.14);
      addEffect({ kind: 'explosion', x: bx, depth: bd, z: rand(60, 240), r: rand(170, 300), life: 0.75, color: k % 2 ? '#ffd166' : '#ff7a3d' });
      addEffect({ kind: 'ring', x: bx, depth: bd, z: 0, r: 380, life: 0.85, color: k % 3 === 0 ? '#ffffff' : '#ffd166', big: true });
    }
    addEffect({ kind: 'crater', x: e.x, depth: e.depth, z: 0, r: 200, life: 2.6, color: '#ff7a3d' });
    addEffect({ kind: 'impact', x: e.x, depth: e.depth, z: 20, r: 300, life: 0.6, color: '#ffe066' });
    addEffect({ kind: 'legendaryDrop', x: e.x, depth: e.depth, z: 0, r: 150, life: 2.2, color: '#ffb020' });
    // 잔상(afterimage) 파티클
    for (let k = 0; k < 18; k++) {
      addParticle({ x: e.x + rand(-70, 70), depth: e.depth + rand(-0.05, 0.05), z: rand(30, 220), vx: rand(-90, 90), vz: rand(40, 160), g: 80, life: rand(0.4, 0.9), maxLife: 0.9, size: rand(4, 9), color: k % 3 === 0 ? '#ffffff' : '#ffd166', add: true, streak: true });
    }
    spawnSparks(e.x, e.depth, 130, '#ffe066', 64, 620, { up: 200 });
    if (B.ev) B.ev.totalTriggered.bossVictory = (B.ev.totalTriggered.bossVictory || 0) + 1;
    if (A) {
      A.duck(false);
      A.setBossTheme(B.iwFinal ? null : null);
      A.setTrack('victory', true);
    }
    if (B.iwFinal) {
      B.iwFinalPending = true; B.iwFinalStarted = false;
      B.victoryT = 2.3;
      evBanner('FINAL BOSS DEFEATED', 'THE FINAL SNAP — 6개의 인피니티 보석이 하나로 결합한다', '#fbbf24', 2.8);
      return;
    }
    const stones = (B.stage && B.stage.rewardsList) ? B.stage.rewardsList.slice() : [];
    startStoneCutscene(stones);
  }

  /* ---- 보석 획득 컷신 (보스 사망 → 공중 부유 → 플레이어 흡수 → 중앙 대형 알림 → 영구 등록) ---- */
  function startStoneCutscene(stoneIds) {
    const list = (stoneIds || []).filter(function (id) { return DATA.INFINITY && DATA.INFINITY.STONES[id]; });
    if (!list.length) { B.victoryT = 2.3; return; }
    B.iwCut = { stones: list, idx: -1, t: 0, phase: '', per: 2.5, lead: 0.85, done: false, results: [], seen: {} };
    B.victoryT = B.iwCut.lead + list.length * B.iwCut.per + 0.45;
  }

  function applyStoneCutPhase(c, sid, phase) {
    const S = DATA.INFINITY.STONES[sid];
    if (!S || !el['stone-cut']) return;
    if (c.phase === phase && c.idx === c._uiIdx && c._uiSid === sid) return;
    c.phase = phase; c._uiIdx = c.idx; c._uiSid = sid;
    const cut = el['stone-cut'];
    cut.classList.remove('hidden');
    cut.className = 'stone-cut on phase-' + phase;
    cut.style.setProperty('--sc', S.color);
    cut.style.setProperty('--sc-glow', S.glow);
    cut.style.setProperty('--sc-rgb', S.rgb);
    if (el['sc-orb-core']) el['sc-orb-core'].style.background = 'radial-gradient(circle at 35% 30%, #fff 0%, ' + S.glow + ' 28%, ' + S.color + ' 62%, ' + S.dark + ' 100%)';
    if (el['sc-orb-ico']) { el['sc-orb-ico'].textContent = S.icon; el['sc-orb-ico'].style.color = '#ffffff'; }
    if (el['sc-cap-sub']) el['sc-cap-sub'].textContent = S.name + ' · ' + S.kor;
    if (phase === 'rise') {
      if (el['sc-cap-title']) el['sc-cap-title'].textContent = '보석이 공중으로 떠오른다…';
      playSfx('stoneRise'); addShake(8);
      addEffect({ kind: 'ring', x: activeHero() ? activeHero().x : 140, depth: 0.55, z: 0, r: 220, life: 0.8, color: S.color, big: true });
      addDmgText(activeHero() ? activeHero().x : 140, 0.55, 170, S.name + ' 등장!', S.glow, true, 22);
    } else if (phase === 'absorb') {
      if (el['sc-cap-title']) el['sc-cap-title'].textContent = '영웅이 보석을 흡수한다…';
      // 영웅 화면 위치로 흡수 궤적 설정
      const h = activeHero() || B.heroes[0];
      let tx = (window.innerWidth || 1280) * 0.32, ty = (window.innerHeight || 800) * 0.62;
      try { const p = worldToScreen(h ? h.x : 140, h ? h.depth : 0.55, 70); tx = clamp(p.x, 40, (window.innerWidth || 1280) - 40); ty = clamp(p.y, 80, (window.innerHeight || 800) - 80); } catch (e) {}
      cut.style.setProperty('--tx', (tx - (window.innerWidth || 1280) / 2) + 'px');
      cut.style.setProperty('--ty', (ty - (window.innerHeight || 800) / 2) + 'px');
      playSfx('chargeSfx');
      spawnSparks(h ? h.x : 140, h ? h.depth : 0.55, 90, S.color, 18, 320, { up: 120 });
    } else if (phase === 'notify') {
      const res = Save.grantStone ? Save.grantStone(sid) : { added: false, duplicate: true };
      c.results.push({ id: sid, added: !!res.added, duplicate: !!res.duplicate });
      if (B.iwStats) B.iwStats.stones.push({ id: sid, added: !!res.added, duplicate: !!res.duplicate });
      const added = !!res.added;
      cut.classList.toggle('dup', !added);
      if (el['sgn-tag']) el['sgn-tag'].textContent = added ? 'INFINITY STONE ACQUIRED' : 'ALREADY OWNED';
      if (el['sgn-stone']) { el['sgn-stone'].textContent = S.icon; el['sgn-stone'].style.background = 'radial-gradient(circle at 35% 30%, #fff 0%, ' + S.glow + ' 28%, ' + S.color + ' 62%, ' + S.dark + ' 100%)'; }
      if (el['sgn-name']) { el['sgn-name'].textContent = S.name; el['sgn-name'].style.color = S.glow; }
      if (el['sgn-sub']) el['sgn-sub'].textContent = added ? (S.kor + ' 획득! · 컬렉션·인벤토리에 영구 등록') : (S.kor + ' 이미 보유 중 · 중복 등록 방지');
      if (el['sgn-count']) el['sgn-count'].textContent = (Save.stonesCount ? Save.stonesCount() : 0) + ' / 6';
      if (el['sc-cap-title']) el['sc-cap-title'].textContent = added ? S.name + ' 획득!' : S.name + ' — 이미 보유 중';
      const n = el['stone-get-notify'];
      if (n) { n.classList.remove('show'); void n.offsetWidth; n.classList.add('show'); }
      // 흡수·등록 연출 — 화면 진동 + 효과음 + 섬광
      flashScreen(S.color, added ? 0.42 : 0.2); addShake(added ? 22 : 10); edgeFlash(S.color, 1);
      playSfx(added ? 'stoneGet' : 'confirm');
      try { if (navigator && typeof navigator.vibrate === 'function') { const st = Save.state; if (!st || !st.settings || st.settings.vibrate !== false) navigator.vibrate(added ? [45, 30, 90, 30, 180] : [30, 40, 30]); } } catch (e) {}
      const h = activeHero() || B.heroes[0];
      if (h && added) {
        addEffect({ kind: 'ring', x: h.x, depth: h.depth, z: 0, r: 260, life: 0.8, color: S.color, big: true });
        addEffect({ kind: 'ring', x: h.x, depth: h.depth, z: 0, r: 160, life: 0.6, color: S.glow, big: true });
        spawnSparks(h.x, h.depth, 80, S.color, 28, 440, { up: 180 });
      }
      refreshStoneUI();
    }
  }

  function hideStoneCutUI() {
    if (el['stone-cut']) { el['stone-cut'].classList.add('hidden'); el['stone-cut'].className = 'stone-cut hidden'; }
    if (el['stone-get-notify']) el['stone-get-notify'].classList.remove('show');
  }

  function updateStoneCutscene(realDt) {
    const c = B.iwCut; if (!c) return;
    c.t += realDt;
    const tIn = c.t - c.lead;
    if (tIn < 0) return;
    const idx = Math.floor(tIn / c.per);
    if (idx >= c.stones.length) {
      if (!c.done) { c.done = true; hideStoneCutUI(); }
      return;
    }
    if (c.idx !== idx) { c.idx = idx; c.phase = ''; }
    const local = tIn - idx * c.per;
    const ph = local < 0.8 ? 'rise' : local < 1.5 ? 'absorb' : 'notify';
    applyStoneCutPhase(c, c.stones[idx], ph);
  }

  /* ---- HUD/보석 스킬바 렌더 ---- */
  function refreshStoneUI() {
    const IW = DATA.INFINITY; if (!IW) return;
    const order = IW.STONE_ORDER;
    // 전투 HUD 6보석 수집 현황
    const hud = el['hud-stones'];
    if (hud) {
      let html = '';
      order.forEach(function (id) {
        const S = IW.STONES[id]; const own = Save.hasStone ? Save.hasStone(id) : false;
        html += '<span class="hs-gem ' + (own ? 'owned' : 'locked') + '" data-stone="' + id + '" title="' + S.name + (own ? ' — 획득' : ' — 미획득') + '" style="--c:' + S.color + ';--cg:' + S.glow + ';--cr:' + S.rgb + '"><i>' + S.icon + '</i></span>';
      });
      if (hud._html !== html || !hud.children.length) { hud._html = html; hud.innerHTML = html; }
    }
    // 보석 능력 버튼 6종
    const bar = el['stone-bar'];
    if (bar) {
      if (!bar.children.length) {
        order.forEach(function (id) {
          const S = IW.STONES[id];
          const b = document.createElement('button');
          b.className = 'stone-btn'; b.type = 'button'; b.dataset.stone = id;
          b.setAttribute('aria-label', S.name + ' 능력 — ' + S.ability);
          b.innerHTML = '<span class="stb-ico" style="color:' + S.glow + '">' + S.icon + '</span><span class="stb-name">' + S.kor.replace(' 스톤', '') + '</span><span class="stb-cd"></span>';
          b.addEventListener('pointerdown', function (ev) { ev.preventDefault(); tryStone(id); });
          bar.appendChild(b);
        });
      }
      for (let i = 0; i < order.length; i++) {
        const id = order[i]; const b = bar.children[i]; if (!b) continue;
        const S = IW.STONES[id]; const own = Save.hasStone ? Save.hasStone(id) : false;
        const cd = (B.stoneCd && B.stoneCd[id]) || 0;
        b.classList.toggle('locked', !own);
        b.classList.toggle('cooling', own && cd > 0.05);
        b.classList.toggle('ready', own && cd <= 0.05);
        b.style.setProperty('--c', S.color); b.style.setProperty('--cg', S.glow); b.style.setProperty('--cr', S.rgb);
        const cel = b.querySelector('.stb-cd');
        if (cel) cel.textContent = !own ? '🔒' : (cd > 0.05 ? Math.ceil(cd) + 's' : '');
      }
    }
    if (global.InfinityUI && global.InfinityUI.refreshStones) { try { global.InfinityUI.refreshStones(); } catch (e) {} }
  }

  /* ---- 보석별 이벤트 능력 (전투 중 실제 발동) ---- */
  function tryStone(id) {
    const IW = DATA.INFINITY; if (!IW || !IW.STONES[id]) return false;
    if (!B.active || B.phase !== 'fight') return false;
    if (!Save.hasStone || !Save.hasStone(id)) { playSfx('error', 200); if (global.UI && UI.toast) UI.toast(IW.STONES[id].name + ' — 아직 획득하지 못한 보석입니다.', 'error'); return false; }
    const cd = (B.stoneCd && B.stoneCd[id]) || 0;
    if (cd > 0.05) { playSfx('error', 200); return false; }
    const S = IW.STONES[id];
    const h = activeHero(); if (!h) return false;
    B.stoneCd[id] = S.cd;
    if (B.iwStats) B.iwStats.stoneCasts[id] = (B.iwStats.stoneCasts[id] || 0) + 1;
    const atk = h.stats.atk;
    const live = B.enemies.filter(function (e) { return !e.dead && e.hp > 0; });
    playSfx('stoneCast'); flashScreen(S.color, 0.3); edgeFlash(S.color, 0.9); addShake(14); vibrate(4);
    evBanner(S.name + ' — ' + S.abilityName, S.ability, S.color, 2.0);
    addEffect({ kind: 'ring', x: h.x, depth: h.depth, z: 0, r: 260, life: 0.6, color: S.color, big: true });
    if (id === 'power') {
      // 전 화면 강력한 공격
      const dmg = atk * 7.0;
      live.slice().forEach(function (e) {
        addEffect({ kind: 'explosion', x: e.x, depth: e.depth, z: 80, r: e.isBoss ? 240 : 130, life: 0.45, color: S.color });
        damageEnemy(e, dmg, { src: 'event', ignoreShield: true, color: S.color, hitstop: 0.05, shake: 10 });
      });
      for (let k = 0; k < 7; k++) {
        const bx = h.x + 120 + k * 130;
        addEffect({ kind: 'lightning', x1: bx, d1: 0.2 + (k % 3) * 0.3, x2: bx, d2: 0.8, z1: 260, z2: 60, life: 0.3, color: S.glow });
      }
      flashScreen('#ffffff', 0.55); addShake(26); addDmgText(h.x, h.depth, 170, 'POWER NOVA!', S.glow, true, 24);
      showPhaseToast('<small>POWER STONE</small>전 화면 강력한 공격 — 파워 노바!');
      playSfx('explodeSfx');
    } else if (id === 'space') {
      // 적 순간이동 및 광역 타격
      const hx = h.x, hd = h.depth;
      const cx = clamp(hx + 250, 120, B.worldLen - 140);
      let moved = 0;
      live.forEach(function (e, i) {
        if (e.isBoss) {
          damageEnemy(e, atk * 3.4, { src: 'event', color: S.color, hitstop: 0.04, shake: 8 });
          return;
        }
        addEffect({ kind: 'spawn', x: e.x, depth: e.depth, z: 30, life: 0.3, color: S.color });
        e.x = clamp(cx + ((i % 3) - 1) * 78 + rand(-16, 16), 60, B.worldLen - 60);
        e.depth = clamp(hd + ((i % 3) - 1) * 0.11, 0.22, 0.86);
        addEffect({ kind: 'spawn', x: e.x, depth: e.depth, z: 30, life: 0.35, color: S.glow });
        moved++;
      });
      addEffect({ kind: 'ring', x: cx, depth: hd, z: 0, r: 230, life: 0.6, color: S.color, big: true });
      addEffect({ kind: 'explosion', x: cx, depth: hd, z: 40, r: 200, life: 0.45, color: S.glow });
      live.slice().forEach(function (e) {
        if (e.isBoss) return;
        damageEnemy(e, atk * 3.8, { src: 'event', stun: 1.3, launch: 0.4, color: S.color, hitstop: 0.03, shake: 6 });
      });
      spawnSparks(cx, hd, 90, S.glow, 30, 480, { up: 140 });
      flashScreen(S.color, 0.4); addShake(20);
      showPhaseToast('<small>SPACE STONE</small>적 순간이동 · 광역 타격 — 스페이스 리프트! (' + moved + '기 이동)');
      playSfx('dsPortalMove'); playSfx('explodeSfx', 80);
    } else if (id === 'reality') {
      // 적 공격 패턴 변화 (약화·혼란)
      B.enemyWeaken = Math.max(B.enemyWeaken || 0, 10);
      live.forEach(function (e) {
        addEffect({ kind: 'ring', x: e.x, depth: e.depth, z: 0, r: e.isBoss ? 240 : 110, life: 0.5, color: S.color, big: !!e.isBoss });
        if (!e.isBoss) e.stun = Math.max(e.stun, 1.0);
        if (e.baseAtk) e.atk = e.baseAtk * 0.5;
        addDmgText(e.x, e.depth, 130, '약화·혼란', S.glow, false, 14);
      });
      if (B.boss) { B.boss.enraged = false; }
      flashScreen(S.color, 0.35); addShake(12);
      showPhaseToast('<small>REALITY STONE</small>적 공격 패턴 변화 — 약화·혼란 10초!');
      playSfx('dsShield');
    } else if (id === 'time') {
      // 일정 시간 적 정지
      B.enemyFreeze = Math.max(B.enemyFreeze || 0, 5.0);
      live.forEach(function (e) {
        addEffect({ kind: 'ring', x: e.x, depth: e.depth, z: 0, r: e.isBoss ? 240 : 100, life: 0.5, color: S.color, big: !!e.isBoss });
        addDmgText(e.x, e.depth, 130, '시간 정지', S.glow, false, 14);
      });
      flashScreen(S.color, 0.4); addShake(10);
      showPhaseToast('<small>TIME STONE</small>적 정지 5초 — 타임 스톱!');
      playSfx('timeStop');
    } else if (id === 'mind') {
      // 적 전체 제압
      live.forEach(function (e) {
        if (e.isBoss) {
          e.subjugateT = Math.max(e.subjugateT || 0, 4.5); e.charge = null;
          addEffect({ kind: 'ring', x: e.x, depth: e.depth, z: 0, r: 260, life: 0.7, color: S.color, big: true });
          addDmgText(e.x, e.depth, 160, '제압!', S.glow, true, 22);
        } else {
          e.stun = Math.max(e.stun, 6.0); e.windup = 0; e.windupKind = null;
          addEffect({ kind: 'ring', x: e.x, depth: e.depth, z: 0, r: 110, life: 0.5, color: S.color, big: false });
          addDmgText(e.x, e.depth, 130, '제압', S.glow, false, 14);
        }
      });
      flashScreen(S.color, 0.38); addShake(16);
      showPhaseToast('<small>MIND STONE</small>적 전체 제압 — 마인드 컨트롤!');
      playSfx('dsUltPulse');
    } else if (id === 'soul') {
      // 체력 회복 및 부활
      let revived = 0, healed = 0;
      B.heroes.forEach(function (x) {
        if (!x) return;
        const wasDead = !x.alive;
        if (!x.alive) {
          x.alive = true; x.hp = Math.round(x.maxHp * 0.5); x.anim = 'IDLE'; x.animT = 0; x.animDur = 0; x.invuln = Math.max(x.invuln || 0, 1.8); x.hitFlash = 0;
          revived++; healed++;
        } else if (x.hp < x.maxHp) {
          x.hp = Math.min(x.maxHp, Math.round(x.hp + x.maxHp * 0.6)); healed++;
        }
        addEffect({ kind: 'guard', x: x.x, depth: x.depth, z: 40, life: 1.6, follow: x, color: S.color });
        addEffect({ kind: 'ring', x: x.x, depth: x.depth, z: 0, r: 170, life: 0.6, color: S.glow, big: false });
        if (x.alive) addDmgText(x.x, x.depth, 150, wasDead ? '부활!' : '소울 힐', S.glow, true, 18);
      });
      if (B.activeIdx == null || !B.heroes[B.activeIdx] || !B.heroes[B.activeIdx].alive) {
        const nx = B.heroes.findIndex(function (x) { return x.alive; });
        if (nx >= 0) { B.activeIdx = nx; B.pendingSwitch = 0; updateSkillLabels(); }
      }
      B.pendingSwitch = 0;
      if (B.phase === 'defeat') { B.phase = 'fight'; B.victoryT = 0; }
      flashScreen(S.color, 0.4); addShake(12);
      showPhaseToast('<small>SOUL STONE</small>체력 회복 및 부활 — 소울 리바이브! (회복 ' + healed + ' · 부활 ' + revived + ')');
      playSfx('evolve');
    }
    doomsdayStoneSynergy(id);
    refreshStoneUI();
    return true;
  }

  function onRandomBossDefeated(e) {
    e.dead = true; e.deadT = 0;
    B.randomBossKills = (B.randomBossKills || 0) + 1;
    addEffect({ kind: 'explosion', x: e.x, depth: e.depth, z: 80, r: 260, life: 0.7, color: '#ffd166' });
    spawnSparks(e.x, e.depth, 100, '#ffd166', 40, 460);
    spawnSmoke(e.x, e.depth, 'rgba(80,70,60,0.5)', 10);
    addShake(26); flashScreen('#ffe066', 0.6); vibrate(5);
    playSfx('bossDown', 100); playSfx('explosion', 120);
    showBanner(e.cfg.name + ' 격파!', 'BOSS RAID CLEAR · 🪙 +1,000', 1.8);
    evBanner('BOSS RAID CLEAR', e.cfg.name + ' 격파! 전설 장비 드롭 · 🪙 +1,000', '#ffd166', 2.2);
    playSfx('winFanfare', 300);
    B.bonusGold += 1000;
    B.ult = Math.min(100, B.ult + 30);
    B.bossRaid = false;
    addDmgText(e.x, e.depth, 200, 'BOSS RAID CLEAR!', '#ffd166', true, 22);
    triggerLegendaryDrop(e);
    if (B.boss === e) B.boss = null;
    if (el['boss-bar']) { el['boss-bar'].classList.add('hidden'); const tag = el['boss-bar'].querySelector('.boss-tag'); if (tag) tag.textContent = 'BOSS'; }
    if (A) {
      A.duck(false);
      if (B.mode === 'boss') A.setTrack('boss', true);
      else { const hNow = activeHero(); if (hNow) A.setHeroTheme(hNow.id); A.setTrack('battle', true); }
    }
  }

  function damageHero(rawDmg, opts) {
    opts = opts || {};
    if (B.phase !== 'fight') return;
    const h = activeHero();
    if (!h || !h.alive) return;
    if (h.invuln > 0 || h.dodgeT > 0 || (B.ultAnim && B.ultAnim.heroId === h.id)) {
      if (B.time - (B._lastMiss || -9) > 0.35) { B._lastMiss = B.time; addDmgText(h.x, h.depth, 96, 'MISS', '#9fd9ff', false, 12); }
      return;
    }
    let dmg = rawDmg * (100 / (100 + h.stats.def * 0.9));
    if (h.guardT > 0) { dmg *= 0.2; triggerCounter(h); }
    // v2: 재질/패시브 받는 피해 감소
    const dmgTaken = Math.min(0.6, Math.max(0, -((h.stats.mods && h.stats.mods.dmgTaken) || 0)));
    if (dmgTaken > 0) dmg *= (1 - dmgTaken);
    dmg = Math.max(1, Math.round(dmg));
    // v2: 에너지/마력 보호막 흡수
    if (h.shield > 0) {
      const absorbed = Math.min(h.shield, dmg);
      h.shield -= absorbed; dmg -= absorbed;
      addDmgText(h.x, h.depth, 124, '보호막 -' + absorbed, h.id === 'irondoom' ? '#7dffb0' : (h.id === 'doctorstrange' ? '#ffb347' : '#7df9ff'), false, 12);
      spawnSparks(h.x, h.depth, 62, h.id === 'irondoom' ? '#7dffb0' : (h.id === 'doctorstrange' ? '#ffb347' : '#7df9ff'), 5, 160);
      if (h.shield <= 0) {
        h.shield = 0; h.shieldT = 0; h.shieldMax = 0;
        const s2 = h.stats;
        const bdmg = h.id === 'irondoom' ? s2.atk * s2.skillMults[4] * 0.9 : (h.id === 'doctorstrange' ? s2.atk * s2.skillMults[2] * (h.cfg.skills[2].mult || 1.8) * 0.65 : s2.atk * s2.skillMults[1] * 1.4);
        const bcol = h.id === 'irondoom' ? '#7dffb0' : (h.id === 'doctorstrange' ? '#ff9a3d' : '#7df9ff');
        if (h.id === 'doctorstrange') playSfx('dsShieldBreak', 60);
        novaBurst(h, bdmg, 215, bcol);
      }
      if (dmg <= 0) { playSfx('shield', 60); return; }
    }
    // v2: 헐크맨 피격 시 분노 축적
    if (h.id === 'hulkman' && h.enrageT <= 0) h.rage = Math.min(100, (h.rage || 0) + 9);
    h.hp -= dmg; h.hitFlash = 0.2; h.invuln = Math.max(h.invuln, 0.35);
    vibrate(1, 60);
    h.anim = 'HIT'; h.animT = 0; h.animDur = 0.26;
    // v3: 체력 비율별 피격 반응 — 50% 미만 주의, 25% 미만 위험(강한 플린치 + 붉은 엣지)
    const hpFrac = Math.max(0, h.hp) / Math.max(1, h.maxHp);
    if (hpFrac < 0.25) {
      h.animDur = 0.4; h.hitFlash = 0.34; addShake(10); addShake(6); edgeFlash('#ff3b5c', 0.95); flashScreen('#ff3b5c', 0.14);
      B.hitstop = Math.max(B.hitstop, 0.05);
    } else if (hpFrac < 0.5) {
      h.animDur = 0.32; addShake(4); edgeFlash('#ff6b81', 0.5);
    }
    B.ult = Math.min(100, B.ult + 2.5);
    addDmgText(h.x, h.depth, 100, '-' + dmg, '#ff6b81', false, 17);
    spawnSparks(h.x, h.depth, 60, '#ff6b81', 6, 190);
    addShake(6);
    const hurtSfx = { hulkman: 'hurtHulk', doctorstrange: 'hurtStrange', visionx: 'hurtVision', irondoom: 'hurtDoom' }[h.id] || 'hurt';
    playSfx(hurtSfx, 60);
    if (opts.kb) { h.x = clamp(h.x + sgn(h.x - (opts.fromX != null ? opts.fromX : h.x - 1)) * opts.kb, 50, B.worldLen - 70); }
    if (h.hp <= 0) {
      h.hp = 0; h.alive = false; h.anim = 'DEATH'; h.animT = 0; h.animDur = 1.0;
      spawnSparks(h.x, h.depth, 50, '#ff6b81', 16, 280);
      playSfx('defeat', 500);
      // 다음 생존 영웅 확인
      const next = B.heroes.findIndex(function (x) { return x.alive && x !== h; });
      if (next >= 0) { B.pendingSwitch = 0.85; }
      else { triggerDefeat(); }
    }
  }

  function triggerDefeat() {
    if (B.phase === 'defeat' || B.phase === 'result') return;
    B.phase = 'defeat'; B.victoryT = 1.15; B.timeScale = 0.5;
    if (B.ultAnim) { B.ultAnim = null; B.cam.zoomTarget = 1; if (el['ult-cutin']) el['ult-cutin'].classList.add('hidden'); }
    flashScreen('#ff3b5c', 0.35);
  }

  /* ===================== 텔레그래프 / 장판 ===================== */
  function addArea(area) {
    area.t = 0; area.triggered = false; area.post = 0; area.id = ++B.uid;
    if (area.ticks == null) area.ticks = 1;
    if (area.interval == null) area.interval = 0;
    if (area.owner !== 'player') B.stats.telegraphs++;
    B.areas.push(area);
    return area;
  }

  function areaHits(area, x, d) {
    if (area.shape === 'circle') return inCircle(x, d, area.x, area.depth, area.r);
    if (area.shape === 'rect') {
      return Math.abs(x - area.x) <= area.w / 2 && Math.abs(d - area.depth) <= area.hd / 2;
    }
    return false;
  }

  function triggerArea(area) {
    area.triggered = true;
    if (area.owner === 'player') {
      const hitList = B.enemies.filter(function (e) { return !e.dead && areaHits(area, e.x, e.depth); });
      hitList.forEach(function (e) {
        damageEnemy(e, area.dmg, { src: area.src || 'skill', ignoreShield: !!area.ignoreShield, kb: area.kb, launch: area.launch, stun: area.stun, hitstop: area.hitstop, shake: area.shake || 2, color: area.color, lightning: area.telegraph === 'bolt', ult: area.src === 'ult' });
      });
      if (area.explosionColor !== false) {
        addEffect({ kind: 'explosion', x: area.x, depth: area.depth, z: 24, r: area.r || 80, life: 0.32, color: area.color || '#ffd166' });
      }
    } else {
      const hero = activeHero();
      if (hero && hero.alive && area.dmg > 0 && areaHits(area, hero.x, hero.depth)) {
        damageHero(area.dmg, { kb: area.kb || 0, fromX: area.x });
      }
      if (area.dmg > 0 || area.owner === 'boss') {
        const ac = area.color || '#ff5c7a';
        const rr = area.r || Math.max(70, (area.w || 140) / 2);
        addEffect({ kind: 'explosion', x: area.x, depth: area.depth, z: 24, r: rr, life: 0.38, color: ac });
        addEffect({ kind: 'ring', x: area.x, depth: area.depth, z: 0, r: rr * 1.45, life: 0.36, color: ac, big: area.owner === 'boss' });
        if (area.owner === 'boss') {
          addEffect({ kind: 'cracks', x: area.x, depth: area.depth, z: 2, r: Math.min(220, rr * 0.85), life: 0.9, color: ac });
          addEffect({ kind: 'impact', x: area.x, depth: area.depth, z: 20, r: rr * 0.7, life: 0.32, color: '#ffffff' });
        }
        spawnSparks(area.x, area.depth, 20, area.color || '#ff8a5c', area.owner === 'boss' ? 16 : 8, 280);
        spawnSmoke(area.x, area.depth, 'rgba(90,80,70,0.45)', area.owner === 'boss' ? 4 : 2);
        addShake(area.owner === 'boss' ? 12 : 5);
        playSfx('explosion', 90);
      }
    }
    if (typeof area.onTrigger === 'function') { try { area.onTrigger(area.x, area.depth, area); } catch (e) {} }
  }

  /* ===================== 보스 패턴 ===================== */
  function bossInterval(phase) { return phase === 1 ? 2.35 : phase === 2 ? 2.05 : phase === 3 ? 1.7 : 1.2; }

  function chooseBossPattern(boss, phase) {
    const profile = boss.profile || (V4 ? V4.bossProfile(boss.type, boss.cfg, { tier: (B.diff && B.diff.bossTier) || 'mid', mode: B.mode, chapter: B.chapter, num: (B.stage && B.stage.num) || 1 }) : null);
    const fallbackPools = {
      1: ['laser', 'fist'], 2: ['missiles', 'charge', 'laser'],
      3: ['slam', 'laser', 'fist', 'missiles'], 4: ['laser', 'missiles', 'slam', 'charge', 'fist']
    };
    const customPool = boss.cfg && boss.cfg.patternPools && boss.cfg.patternPools[phase];
    let pool = (profile && profile.phasePools && profile.phasePools[phase]) || customPool || fallbackPools[Math.min(4, phase)] || fallbackPools[1];
    if (!pool || !pool.length) pool = fallbackPools[1];
    if (boss._patternOverride) { pool = [boss._patternOverride]; boss._patternOverride = null; boss.patternIdx = 0; }
    const colMain = (boss.cfg && boss.cfg.coreCol) || (profile && profile.coreCol) || '#ff3b5c';
    let kind = pool[boss.patternIdx % pool.length];
    boss.patternIdx++;
    if (kind === 'rewind' && boss.rewindCd > 0) {
      kind = pool[(boss.patternIdx + 1) % pool.length];
      if (kind === 'rewind') kind = 'widelaser';
    }
    boss.lastPattern = kind;
    boss.lastPatternName = ((profile && kind === profile.signaturePattern) ? '★ ' : '') + ((V4 && V4.PAT_NAMES[kind]) || kind);
    if (!B.stats.bossPatterns) B.stats.bossPatterns = {};
    B.stats.bossPatterns[kind] = (B.stats.bossPatterns[kind] || 0) + 1;
    boss.anim = 'ATTACK'; boss.animT = 0; boss.animDur = 0.72;
    const h = activeHero();
    // 후반/최종 보스: 영웅 무리·주변까지 노리는 복합 공격(단일 패턴 반복 방지)
    const tier = profile ? profile.tier : 'mid';
    const amp = (boss.enraged ? 1.15 : 1) * (tier === 'final' ? 1.06 : 1);
    const dmgMul = (boss.enraged ? 1.15 : 1) * (tier === 'final' ? 1.05 : 1);
    const atk = boss.atk * dmgMul;
    const fx = h ? h.x : boss.x - 300;
    const fd = h ? h.depth : 0.55;
    boss.smashT = 0.45;
    // 보스 공격 이름을 짧게 표시해 패턴을 읽을 수 있게 한다
    if (boss.lastPatternName) addDmgText(boss.x, boss.depth, 212, boss.lastPatternName, colMain, kind === 'ultimate' || !!(profile && kind === profile.signaturePattern), kind === 'ultimate' ? 22 : 15);
    if (kind === 'laser') {
      addArea({
        shape: 'rect', x: boss.x - 360, depth: boss.depth, w: 720, hd: 0.34, delay: 1.15,
        dmg: atk * 1.5 * amp, owner: 'boss', kb: 120, color: colMain
      });
      addEffect({ kind: 'warning', x: boss.x - 200, depth: boss.depth, life: 1.15, color: colMain });
      playSfx('beam', 200);
    } else if (kind === 'fist') {
      addArea({ shape: 'circle', x: clamp(fx, 40, B.worldLen - 40), depth: fd, r: 125 * amp, delay: 0.95, dmg: atk * 1.85 * amp, owner: 'boss', kb: 240, color: colMain });
      addShake(5);
    } else if (kind === 'missiles') {
      const n = 5;
      for (let i = 0; i < n; i++) {
        const mx = clamp(fx + rand(-260, 260), 60, B.worldLen - 60);
        const md = clamp(fd + rand(-0.36, 0.3), 0.2, 0.88);
        addArea({ shape: 'circle', x: mx, depth: md, r: 94 * amp, delay: 1.25 + i * 0.09, dmg: atk * 1.35 * amp, owner: 'boss', kb: 100, color: '#ff8a3d' });
      }
      playSfx('missile', 90);
    } else if (kind === 'charge') {
      addArea({
        shape: 'rect', x: boss.x - 380, depth: boss.depth, w: 700, hd: 0.42, delay: 1.2,
        dmg: atk * 2.0 * amp, owner: 'boss', kb: 320, color: colMain, chargeTrigger: true
      });
      boss.charge = { t: 0, dur: 0.95, hit: false, started: false, damage: atk * 2.0 * amp };
      playSfx('bossAlarm', 400);
    } else if (kind === 'slam') {
      addArea({ shape: 'circle', x: clamp(fx, 40, B.worldLen - 40), depth: fd, r: 245 * amp, delay: 1.0, dmg: atk * 2.2 * amp, owner: 'boss', kb: 220, color: '#ffb347' });
      addEffect({ kind: 'warning', x: fx, depth: fd, life: 1.0, color: '#ffb347' });
      addShake(6);
    } else if (kind === 'summon') {
      // 울트론 — 기계 군단 소환
      const n = phase === 2 ? 4 : 3;
      const types = ['drone', 'gunner', 'trooper', 'drone'];
      const sc = (B.diff && B.diff.enemyHpScale != null) ? B.diff.enemyHpScale : (B.stage ? (B.stage.scale || 1) : 1);
      const as = (B.diff && B.diff.enemyAtkScale != null) ? B.diff.enemyAtkScale : (B.stage ? (B.stage.atkScale || 1) : 1);
      for (let i = 0; i < n; i++) {
        if (B.enemies.filter(function (x) { return !x.dead && !x.isBoss; }).length >= 9) break;
        const sx = clamp(boss.x - rand(90, 300) - i * 26, 60, B.worldLen - 80);
        const sd = clamp(boss.depth + rand(-0.3, 0.3), 0.25, 0.85);
        addEffect({ kind: 'spawn', x: sx, depth: sd, z: 30, life: 0.45, color: colMain });
        const e = spawnEnemy(types[i % types.length], { x: sx, depth: sd, hpScale: sc * 0.85, atkScale: as * 0.8 });
        if (e) { e.spawnT = 0.45; addEffect({ kind: 'magicCircle', x: sx, depth: sd, z: 3, r: 90, life: 0.7, color: colMain }); }
      }
      addEffect({ kind: 'ring', x: boss.x, depth: boss.depth, z: 0, r: 300, life: 0.6, color: colMain, big: true });
      addDmgText(boss.x, boss.depth, 200, '기계 군단 소환!', colMain, true, 20);
      showPhaseToast('<small>ULTRON</small>기계 군단 소환 — ' + n + '기 투입!');
      playSfx('doomSummon', 100);
      if (B.iwStats) B.iwStats.summon += 1;
    } else if (kind === 'widelaser') {
      // 광역 레이저 — 넓은 빔 예고 후 발사
      const cx = clamp(fx + rand(-120, 140), 560, Math.max(560, B.worldLen - 560));
      addArea({ shape: 'rect', x: cx, depth: fd, w: 1120, hd: 0.30, delay: 1.2, dmg: atk * 1.7 * amp, owner: 'boss', kb: 140, color: colMain });
      addArea({ shape: 'rect', x: clamp(cx + (phase === 2 ? 120 : -90), 560, Math.max(560, B.worldLen - 560)), depth: clamp(fd + (fd > 0.55 ? -0.3 : 0.3), 0.22, 0.86), w: 1120, hd: 0.22, delay: 1.55, dmg: atk * 1.5 * amp, owner: 'boss', kb: 140, color: '#ffb347' });
      addEffect({ kind: 'warning', x: cx - 380, depth: fd, life: 1.2, color: colMain });
      addEffect({ kind: 'warning', x: cx + 380, depth: fd, life: 1.2, color: colMain });
      addEffect({ kind: 'charge', x: boss.x, depth: boss.depth, z: 0, life: 0.9, color: colMain });
      addDmgText(boss.x, boss.depth, 210, '광역 레이저!!', colMain, true, 22);
      addShake(8);
      playSfx('beam', 150);
      if (B.iwStats) B.iwStats.wideLaser += 1;
    } else if (kind === 'teleport') {
      // 로키 — 순간이동 후 마법 폭격
      const oldX = boss.x, oldD = boss.depth;
      const side = Math.random() < 0.5 ? -1 : 1;
      boss.x = clamp(fx + side * rand(200, 320), 140, B.worldLen - 120);
      boss.depth = clamp(rand(0.32, 0.78), 0.25, 0.85);
      boss.homeX = boss.x;
      addEffect({ kind: 'spawn', x: oldX, depth: oldD, z: 40, life: 0.4, color: colMain });
      addEffect({ kind: 'magicCircle', x: oldX, depth: oldD, z: 4, r: 130, life: 0.7, color: colMain });
      addEffect({ kind: 'spawn', x: boss.x, depth: boss.depth, z: 40, life: 0.4, color: colMain });
      addEffect({ kind: 'magicCircle', x: boss.x, depth: boss.depth, z: 4, r: 150, life: 0.8, color: '#facc15' });
      addArea({ shape: 'circle', x: clamp(fx, 40, B.worldLen - 40), depth: fd, r: 150 * amp, delay: 1.05, dmg: atk * 1.7 * amp, owner: 'boss', kb: 160, color: colMain });
      addDmgText(boss.x, boss.depth, 200, '순간이동!', colMain, false, 18);
      playSfx('dsPortal', 80);
      if (B.iwStats) B.iwStats.teleport += 1;
    } else if (kind === 'clones') {
      // 로키 — 분신술 (환영 분신 소환 + 본체 순간이동)
      const sc = (B.diff && B.diff.enemyHpScale != null) ? B.diff.enemyHpScale : (B.stage ? (B.stage.scale || 1) : 1);
      const as = (B.diff && B.diff.enemyAtkScale != null) ? B.diff.enemyAtkScale : (B.stage ? (B.stage.atkScale || 1) : 1);
      let made = 0;
      for (let i = 0; i < 2; i++) {
        if (B.enemies.filter(function (x) { return !x.dead && !x.isBoss; }).length >= 8) break;
        const sx = clamp(fx + rand(140, 380) + i * 90, 80, B.worldLen - 80);
        const sd = clamp(rand(0.3, 0.82), 0.25, 0.85);
        addEffect({ kind: 'magicCircle', x: sx, depth: sd, z: 4, r: 110, life: 0.9, color: colMain });
        addEffect({ kind: 'spawn', x: sx, depth: sd, z: 30, life: 0.45, color: '#facc15' });
        const e = spawnEnemy('sorcerer', { x: sx, depth: sd, hpScale: sc * 0.5, atkScale: as * 0.75 });
        if (e) { e.spawnT = 0.45; e.isClone = true; made++; }
      }
      const oldX = boss.x;
      boss.x = clamp(fx + (Math.random() < 0.5 ? -1 : 1) * rand(220, 300), 140, B.worldLen - 120);
      boss.homeX = boss.x;
      addEffect({ kind: 'spawn', x: oldX, depth: boss.depth, z: 40, life: 0.4, color: colMain });
      addEffect({ kind: 'spawn', x: boss.x, depth: boss.depth, z: 40, life: 0.4, color: colMain });
      addDmgText(boss.x, boss.depth, 210, '분신술!', '#facc15', true, 20);
      showPhaseToast('<small>LOKI</small>분신술 — 환영 분신 ' + made + '기!');
      playSfx('dsPortalMove', 80); playSfx('doomCast', 120);
      if (B.iwStats) B.iwStats.clones += 1;
    } else if (kind === 'magic') {
      // 로키 — 마법 공격 (연속 마법진 + 마법탄)
      const n = phase === 2 ? 5 : 4;
      for (let i = 0; i < n; i++) {
        const mx = clamp(fx + rand(-230, 260), 60, B.worldLen - 60);
        const md = clamp(fd + rand(-0.3, 0.3), 0.22, 0.86);
        addArea({ shape: 'circle', x: mx, depth: md, r: 105 * amp, delay: 0.9 + i * 0.13, dmg: atk * 1.4 * amp, owner: 'boss', kb: 110, color: i % 2 ? '#facc15' : colMain });
      }
      for (let i = 0; i < 2; i++) {
        const dx = fx - boss.x, dd = fd - boss.depth;
        const dist = Math.hypot(dx, dd * DEPTH_W) || 1;
        const spd = 330;
        B.projectiles.push({ kind: 'orb', x: boss.x, depth: boss.depth, y: 86, vx: dx / dist * spd, vd: (dd * DEPTH_W) / dist * spd / DEPTH_W, radius: 24, dmg: atk * 1.1, life: 3.2, owner: 'enemy', color: '#22c55e' });
      }
      addEffect({ kind: 'magicCircle', x: boss.x, depth: boss.depth, z: 4, r: 160, life: 1.0, color: '#facc15' });
      playSfx('dsBolt', 80); playSfx('dsBlast', 160);
      if (B.iwStats) B.iwStats.magic += 1;
    } else if (kind === 'timeStop') {
      // 타노스 — 시간 정지
      B.heroTimeSlow = Math.max(B.heroTimeSlow || 0, 2.6);
      B.iwStatusT = Math.max(B.iwStatusT || 0, 2.6);
      addEffect({ kind: 'ring', x: boss.x, depth: boss.depth, z: 0, r: 520, life: 0.9, color: '#22c55e', big: true });
      addEffect({ kind: 'magicCircle', x: boss.x, depth: boss.depth, z: 4, r: 240, life: 1.4, color: '#22c55e' });
      addArea({ shape: 'circle', x: clamp(fx, 40, B.worldLen - 40), depth: fd, r: 170 * amp, delay: 1.45, dmg: atk * 1.9 * amp, owner: 'boss', kb: 180, color: '#22c55e' });
      flashScreen('#22c55e', 0.26); addShake(12);
      showBanner('TIME STOP', '시간이 정지했다 — 영웅의 움직임이 느려진다!', 1.8);
      evBanner('TIME STOP', '타노스의 시간 정지 — 2.6초간 영웅 둔화', '#22c55e', 2.0);
      showPhaseToast('<small>TIME STOP</small>시간 정지! 영웅의 움직임이 느려진다');
      playSfx('timeStop');
      if (B.iwStats) B.iwStats.timeStop += 1;
    } else if (kind === 'reverse') {
      // 타노스 — 공격 패턴 역전 (반대편으로 이동 + 조작 반전 + 역공)
      const oldX = boss.x;
      const awaySide = boss.x > fx ? 1 : -1;
      boss.x = clamp(fx - awaySide * rand(200, 300), 140, B.worldLen - 120);
      if (Math.abs(boss.x - fx) < 150) boss.x = clamp(fx + awaySide * 280, 140, B.worldLen - 120);
      boss.homeX = boss.x;
      B.heroReverseT = Math.max(B.heroReverseT || 0, 3.2);
      boss.reverseT = 3.0;
      addEffect({ kind: 'spawn', x: oldX, depth: boss.depth, z: 40, life: 0.4, color: '#f97316' });
      addEffect({ kind: 'ring', x: boss.x, depth: boss.depth, z: 0, r: 340, life: 0.8, color: '#f97316', big: true });
      addArea({ shape: 'rect', x: clamp(fx, 300, B.worldLen - 300), depth: fd, w: 620, hd: 0.32, delay: 1.1, dmg: atk * 1.8 * amp, owner: 'boss', kb: 200, color: '#f97316' });
      addArea({ shape: 'circle', x: clamp(fx + (boss.x > fx ? 140 : -140), 40, B.worldLen - 40), depth: fd, r: 150 * amp, delay: 1.35, dmg: atk * 1.6 * amp, owner: 'boss', kb: 180, color: '#f97316' });
      flashScreen('#f97316', 0.28); addShake(14);
      showBanner('PATTERN REVERSAL', '공격 패턴 역전 — 조작이 반전된다!', 1.8);
      evBanner('PATTERN REVERSAL', '타노스의 공격 패턴 역전 — 3.2초간 조작 반전', '#f97316', 2.0);
      playSfx('bossAlarm', 200);
      if (B.iwStats) B.iwStats.reverse += 1;
    } else if (kind === 'rewind') {
      // 타노스 — 시간 회귀 연출 (체력 일부 회복 + 시계 역회전 이펙트)
      boss.rewindCd = 14;
      const heal = Math.round(boss.maxHp * 0.05);
      boss.hp = Math.min(boss.maxHp, boss.hp + heal);
      B.rewindFx = 1.5;
      addEffect({ kind: 'ring', x: boss.x, depth: boss.depth, z: 0, r: 280, life: 0.9, color: '#22c55e', big: true });
      addEffect({ kind: 'ring', x: boss.x, depth: boss.depth, z: 0, r: 160, life: 1.1, color: '#bbf7d0', big: false });
      addEffect({ kind: 'magicCircle', x: boss.x, depth: boss.depth, z: 4, r: 200, life: 1.3, color: '#22c55e' });
      addDmgText(boss.x, boss.depth, 230, 'TIME REWIND +' + heal, '#22c55e', true, 20);
      showBanner('TIME REWIND', '시간이 되감긴다… 타노스 체력 +' + heal, 1.8);
      evBanner('TIME REWIND', '시간 회귀 — 타노스가 시간을 되돌려 체력을 회복!', '#22c55e', 2.0);
      playSfx('timeStop'); playSfx('evolve', 200);
      if (B.iwStats) B.iwStats.rewind += 1;
    } else if (kind === 'stoneBlast') {
      // 타노스 최종 — 보석 에너지 공격 (6보석 색 에너지 폭격)
      const order = DATA.INFINITY ? DATA.INFINITY.STONE_ORDER : ['power', 'space', 'reality', 'time', 'mind', 'soul'];
      const n = phase === 2 ? 6 : 4;
      for (let i = 0; i < n; i++) {
        const sid = order[i % order.length];
        const SS = DATA.INFINITY.STONES[sid];
        const mx = clamp(fx + rand(-280, 320) + (i - n / 2) * 42, 80, B.worldLen - 80);
        const md = clamp(fd + rand(-0.26, 0.26), 0.22, 0.86);
        addArea({ shape: 'circle', x: mx, depth: md, r: 108 * amp, delay: 0.95 + i * 0.11, dmg: atk * 1.45 * amp, owner: 'boss', kb: 130, color: SS.color });
        addEffect({ kind: 'ring', x: mx, depth: md, z: 0, r: 60, life: 0.9, color: SS.glow, big: false });
      }
      addEffect({ kind: 'ring', x: boss.x, depth: boss.depth, z: 0, r: 360, life: 0.8, color: colMain, big: true });
      addEffect({ kind: 'charge', x: boss.x, depth: boss.depth, z: 0, life: 0.8, color: colMain });
      addDmgText(boss.x, boss.depth, 230, '보석 에너지 공격!!', colMain, true, 22);
      addShake(10);
      playSfx('dsBlast', 100); playSfx('snap', 300);
      if (B.iwStats) B.iwStats.stoneBlast += 1;
    } else if (kind === 'ultimate') {
      // 보스 전용 필살기 — 암전 경고 + 대형 연속 폭격 + 충격파
      const ucol = colMain || '#f43f5e';
      const uname = (profile && profile.ultimateName) || ((boss.cfg.name || 'BOSS') + ' — FINAL JUDGMENT');
      showBlackout('WARNING', 'ULTIMATE', uname, 1600);
      evBanner('ULTIMATE — ' + uname, (boss.cfg.name || 'BOSS') + ' 전용 필살기!!', ucol, 2.5);
      showBanner('ULTIMATE', (boss.cfg.name || 'BOSS') + ' 필살기 발동!', 1.7);
      flashScreen('#000000', 0.55); addShake(22); vibrate(5); edgeFlash(ucol, 1);
      for (let r = 0; r < 3; r++) addEffect({ kind: 'ring', x: boss.x, depth: boss.depth, z: 0, r: 260 + r * 140, life: 0.55 + r * 0.16, color: r === 1 ? '#ffffff' : ucol, big: true });
      addEffect({ kind: 'charge', x: boss.x, depth: boss.depth, z: 0, life: 0.85, color: ucol });
      spawnSparks(boss.x, boss.depth, 110, ucol, 32, 440, { up: 180 });
      playSfx('bossPhase2'); playSfx('snap', 200);
      const cx = clamp(fx, 140, B.worldLen - 140);
      addArea({ shape: 'circle', x: cx, depth: fd, r: 330 * amp, delay: 1.75, dmg: atk * 2.7 * amp, owner: 'boss', kb: 320, color: ucol });
      addEffect({ kind: 'warning', x: cx, depth: fd, life: 1.75, color: ucol });
      addEffect({ kind: 'magicCircle', x: cx, depth: fd, z: 4, r: 250, life: 1.7, color: ucol });
      for (let i = 0; i < 4; i++) {
        (function (k) {
          schedule(0.25 + k * 0.28, function () {
            const mx = clamp(cx + rand(-280, 280), 80, B.worldLen - 80);
            const md = clamp(fd + rand(-0.26, 0.26), 0.22, 0.86);
            addArea({ shape: 'circle', x: mx, depth: md, r: 150 * amp, delay: 0.95, dmg: atk * 1.7 * amp, owner: 'boss', kb: 220, color: '#f97316' });
            addEffect({ kind: 'explosion', x: mx, depth: md, z: 30, r: 100, life: 0.35, color: '#fbbf24' });
            addEffect({ kind: 'ring', x: mx, depth: md, z: 0, r: 190, life: 0.32, color: ucol, big: false });
            spawnSparks(mx, md, 40, '#ffd166', 14, 340);
            addShake(8); playSfx('explodeSfx', 80);
          });
        })(i);
      }
      B.stats.bossUltimates = (B.stats.bossUltimates || 0) + 1;
      if (B.iwStats) B.iwStats.ultimate += 1;
    }
  }

  function bossBaseInterval(profile, phase) {
    if (profile && profile.id === 'final_doom') return phase === 1 ? 2.5 : phase === 2 ? 2.1 : phase === 3 ? 1.65 : 1.25;
    const t = profile ? profile.tier : 'mid';
    if (t === 'early') return phase === 1 ? 2.5 : 2.0;
    if (t === 'mid') return phase === 1 ? 2.5 : phase === 2 ? 2.15 : 1.8;
    return phase === 1 ? 2.6 : phase === 2 ? 2.25 : phase === 3 ? 1.85 : 1.45;
  }

  function triggerBossSpecialEvent(boss, phase, profile) {
    if (!boss || !profile || (boss.cfg && boss.cfg.dsBoss)) return;
    if (!profile.specialEvent && !profile.specialUlt) return;
    if (phase < 3 && !(profile.tier === 'final' && phase >= 2)) return;
    if (!boss._specialPhases) boss._specialPhases = {};
    if (boss._specialPhases[phase]) return;
    boss._specialPhases[phase] = 1;
    const h = activeHero(); if (!h) return;
    const col = (profile.phases[phase - 1] && profile.phases[phase - 1].color) || profile.coreCol || '#ff5c7a';
    B.stats.bossSpecials = (B.stats.bossSpecials || 0) + 1;
    evBanner('BOSS OVERDRIVE', profile.ultimateName, col, 2.3);
    showPhaseToast('<small>BOSS SPECIAL — ' + (profile.archetypeLabel || 'BOSS') + '</small>' + profile.ultimateName);
    showBanner('OVERDRIVE', profile.ultimateName, 1.6);
    flashScreen(col, 0.3); edgeFlash(col, 1); addShake(18); vibrate(4);
    playSfx('bossAlarm', 200); playSfx('snap', 250);
    const n = profile.tier === 'final' ? 4 : 3;
    for (let i = 0; i < n; i++) {
      schedule(0.08 + i * 0.16, function () {
        if (!B.active || B.phase !== 'fight' || !B.boss || B.boss.dead) return;
        const hh = activeHero(); if (!hh) return;
        const ax = clamp(hh.x + (i - (n - 1) / 2) * 105 + rand(-36, 36), 50, B.worldLen - 50);
        const ad = clamp(hh.depth + rand(-0.2, 0.2), 0.2, 0.88);
        addArea({ shape: 'circle', x: ax, depth: ad, r: 112, delay: 1.05, dmg: boss.atk * (profile.tier === 'final' ? 1.38 : 1.25), owner: 'boss', kb: 170, color: col });
        addEffect({ kind: 'warning', x: ax, depth: ad, z: 0, life: 1.05, color: col });
        addEffect({ kind: 'ring', x: boss.x, depth: boss.depth, z: 0, r: 160 + i * 50, life: 0.4, color: col, big: false });
      });
    }
  }

  function enterBossPhase(boss, phase, profile) {
    const pinfo = (profile.phases && profile.phases[phase - 1]) || { name: 'PHASE ' + phase, desc: '', color: '#ff3b5c' };
    boss.phase = phase; boss.actionT = 1.75; boss.patternIdx = 0; boss.charge = null;
    boss.phase2 = phase >= 2;
    const enragePhase = profile.tier === 'early' ? 2 : profile.tier === 'mid' ? 3 : 3;
    boss.enraged = phase >= enragePhase;
    B.stats.bossPhases++;
    if (!B.stats.bossPhaseHistory) B.stats.bossPhaseHistory = [];
    B.stats.bossPhaseHistory.push({ phase: phase, hp: Math.round((boss.hp / boss.maxHp) * 1000) / 1000, name: pinfo.name });
    if (el['boss-phase-label']) el['boss-phase-label'].textContent = 'PHASE ' + phase + ' / ' + profile.phaseCount;
    if (boss.cfg && boss.cfg.iw && B.iwStats && phase >= 2) B.iwStats.phase2 += 1;
    const icol = pinfo.color || profile.coreCol || '#ff3b5c';
    // 페이즈 전환 연출 — 슬로모션·충격파·화면 흔들림·전용 배너/암전
    B.timeScale = 0.38; B.timeScaleT = 0.36; B.hitstop = Math.max(B.hitstop, 0.06);
    addShake(phase >= profile.phaseCount ? 30 : 24); flashScreen(icol, 0.42); vibrate(5); edgeFlash(icol, 1);
    for (let r = 0; r < 3; r++) addEffect({ kind: 'ring', x: boss.x, depth: boss.depth, z: 0, r: 300 + r * 160, life: 0.65 + r * 0.18, color: r === 1 ? '#ffffff' : icol, big: true });
    addEffect({ kind: 'explosion', x: boss.x, depth: boss.depth, z: 110, r: 290, life: 0.62, color: icol });
    addEffect({ kind: 'charge', x: boss.x, depth: boss.depth, z: 0, life: 0.8, color: icol });
    spawnSparks(boss.x, boss.depth, 135, icol, 46, 560, { up: 220 });
    playSfx('bossPhase2'); playSfx('bossAlarm', 260);
    // 암전 → 페이즈 토스트가 겹치지 않도록 암전 종료 후 순차적으로 표시
    const boMs = profile.tier === 'final' ? 1600 : 1200;
    showBlackout('WARNING', 'PHASE ' + phase + ' / ' + profile.phaseCount, (boss.cfg.name || 'BOSS') + ' — ' + pinfo.name, boMs);
    const pname = boss.cfg.name || 'BOSS', pdesc = pinfo.desc, pnameLine = pinfo.name, pphase = phase, pcol = icol, pcount = profile.phaseCount, ptier = profile.tierLabel || '';
    const bRef = boss;
    setTimeout(function () {
      if (!B.active || B.boss !== bRef || bRef.dead || bRef.phase !== pphase) return;
      showPhaseToast('<small>' + pnameLine + '</small>' + pdesc);
      evBanner('BOSS PHASE ' + pphase + ' — ' + ptier, pname + ' · ' + pnameLine, pcol, 2.2);
      addDmgText(bRef.x, bRef.depth, 235, 'PHASE ' + pphase + ' — ' + pnameLine, pcol, true, 23);
    }, Math.max(500, boMs - 250));
    if (boss.enraged) el['boss-hp'].classList.add('enraged');
    // 이전 페이즈의 적 장판·투사체 정리(공정한 전환)
    B.areas = B.areas.filter(function (ar) { return ar.owner === 'player'; });
    B.projectiles = B.projectiles.filter(function (p) { return p.owner === 'player'; });
    if (A) { A.setBossTheme(profile.bgm || 'boss'); A.setTrack('boss', true); }
    triggerBossSpecialEvent(boss, phase, profile);
  }

  function updateBoss(boss, dt) {
    if (boss.dead) { boss.deadT += dt; return; }
    if (B.phase !== 'fight') return;
    if (boss.hitFlash > 0) boss.hitFlash -= dt;
    if (boss.spawnT > 0) { boss.spawnT -= dt; }
    boss.animT = (boss.animT || 0) + dt;
    if (boss.anim === 'ATTACK' && boss.animT > (boss.animDur || 0.72)) { boss.anim = 'IDLE'; boss.animT = 0; }
    if (boss.rewindCd > 0) boss.rewindCd = Math.max(0, boss.rewindCd - dt);
    if (boss.reverseT > 0) boss.reverseT = Math.max(0, boss.reverseT - dt);
    // 마인드 스톤 '제압' — 보스 행동 봉쇄
    if (boss.subjugateT > 0) { boss.subjugateT -= dt; if (boss.charge) boss.charge = null; return; }
    // 타임 스톤 '적 정지' — 보스 완전 정지
    if (B.enemyFreeze > 0) return;
    // v2: 아이언 둠 '위압' 패시브 — 주변 적 공격력 -15% / 격노한 보스 +12%
    const ahb = activeHero();
    const phaseDmg = boss.enraged ? 1.12 : 1;
    boss.atk = (boss.baseAtk || boss.atk) * phaseDmg * ((ahb && ahb.id === 'irondoom' && Math.abs(ahb.x - boss.x) < 280) ? 0.85 : 1) * (B.enemyWeaken > 0 ? 0.5 : 1);
    const frac = boss.hp / boss.maxHp;
    const isDs = !!(boss.cfg && boss.cfg.dsBoss);
    const profile = boss.profile || (V4 ? V4.bossProfile(boss.type, boss.cfg, { tier: (B.diff && B.diff.bossTier) || 'mid', mode: B.mode, chapter: B.chapter, num: (B.stage && B.stage.num) || 1 }) : null);
    if (!boss.profile && profile) boss.profile = profile;
    const cuts = (profile && profile.cuts) || [0.70, 0.40, 0.10];
    let targetPhase = 1;
    for (let i = 0; i < cuts.length; i++) if (frac <= cuts[i]) targetPhase = i + 2;
    targetPhase = Math.max(1, Math.min(targetPhase, cuts.length + 1));
    if (targetPhase > boss.phase) {
      // 한 번의 큰 피해로 여러 페이즈를 건너뛰지 않도록 다음 컷에서 한 단계씩 전환
      if (targetPhase > boss.phase + 1) {
        const nextCut = cuts[Math.min(cuts.length - 1, boss.phase - 1)];
        boss.hp = Math.max(1, Math.min(boss.maxHp, Math.round(boss.maxHp * nextCut) + 1));
      }
      const nextPhase = boss.phase + 1;
      if (isDs) {
        // DOOMSDAY: 70/40/15% 4페이즈 — 외형·에너지·공격패턴·전용 전환 이벤트
        B.stats.bossPhases++;
        if (!B.stats.bossPhaseHistory) B.stats.bossPhaseHistory = [];
        const dpp = (profile && profile.phases && profile.phases[nextPhase - 1]) || { name: 'PHASE ' + nextPhase };
        B.stats.bossPhaseHistory.push({ phase: nextPhase, hp: Math.round((boss.hp / boss.maxHp) * 1000) / 1000, name: dpp.name });
        doomsdayPhaseChange(boss, nextPhase);
      } else if (profile) {
        enterBossPhase(boss, nextPhase, profile);
      }
      if (Save.state) Save.state.progress.bossSeen = 1;
      return;
    }
    const phase = boss.phase || 1;
    // 차지 돌진 처리
    if (boss.charge) {
      const c = boss.charge;
      c.t += dt;
      if (!c.started) {
        c.started = true;
      } else if (c.t > 1.2) {
        const p = (c.t - 1.2) / c.dur;
        const h = activeHero();
        if (p < 0.42) {
          const k = Math.min(1, p / 0.42);
          boss.x = boss.homeX - 520 * k;
          boss.facing = -1;
          addShake(8);
          if (h && !c.hit && Math.abs(h.x - boss.x) < 170 && Math.abs(h.depth - boss.depth) < 0.32) {
            c.hit = true;
            damageHero(c.damage, { kb: 300, fromX: boss.x });
          }
          if (Math.random() < 0.4) addEffect({ kind: 'dust', x: boss.x, depth: boss.depth, z: 0, r: 80, life: 0.3, color: profile ? profile.coreCol : '#ff5c7a' });
        } else if (p < 1) {
          const k = (p - 0.42) / 0.58;
          boss.x = boss.homeX - 520 * (1 - k);
        } else {
          boss.x = boss.homeX; boss.charge = null;
          addEffect({ kind: 'ring', x: boss.x, depth: boss.depth, z: 0, r: 220, life: 0.35, color: profile ? profile.coreCol : '#ff5c7a', big: false });
          addShake(6);
        }
      } else {
        // 돌진 준비 중에는 공격 스케줄 멈춤
        return;
      }
      if (boss.charge) return;
    }
    const speedMul = profile && profile.bossSpeed ? (profile.bossSpeed[Math.min(profile.bossSpeed.length - 1, phase - 1)] || 1) : (phase === 3 ? 1.25 : phase === 4 ? 1.5 : 1);
    boss.bossSpeed = speedMul;
    boss.actionT -= dt * speedMul * (B.enemyWeaken > 0 ? 0.55 : 1);
    if (boss.actionT <= 0 && !boss.charge) {
      chooseBossPattern(boss, phase);
      const baseIv = bossBaseInterval(profile, phase);
      boss.actionT = Math.max(1.15, baseIv + rand(-0.15, 0.15)) * (B.enemyWeaken > 0 ? 1.8 : 1);
    }
  }

  /* ===================== 업데이트 ===================== */
  function updateHero(h, dt) {
    // 쿨다운
    h.atkCd = Math.max(0, h.atkCd - dt);
    h.activeCd = Math.max(0, h.activeCd - dt);
    h.specialCd = Math.max(0, h.specialCd - dt);
    h.skill3Cd = Math.max(0, (h.skill3Cd || 0) - dt);
    h.dodgeCd = Math.max(0, h.dodgeCd - dt);
    h.invuln = Math.max(0, h.invuln - dt);
    h.hitFlash = Math.max(0, h.hitFlash - dt);
    h.animT += dt;
    if (h.animDur > 0 && h.animT >= h.animDur) {
      if (h.anim !== 'DEATH') { h.anim = 'IDLE'; h.animDur = 0; h.animT = 0; }
    }
    if (!h.alive) return;

    // ===== v2: 영웅별 패시브·게이지 갱신 =====
    if (h.burstLock > 0) h.burstLock = Math.max(0, h.burstLock - dt);
    if (h.enrageT > 0) {
      h.enrageT -= dt;
      if (h.enrageT <= 0) { h.enrageT = 0; addDmgText(h.x, h.depth, 150, '분노 진정', '#9fd9ff', false, 12); }
    }
    if (h.id === 'hulkman') {
      if (h.rage >= 100 && h.enrageT <= 0 && h.burstLock <= 0 && B.phase === 'fight') triggerHulkBurst(h, true);
      else if (h.enrageT <= 0 && h.anim !== 'ATTACK' && h.rage > 0) h.rage = Math.max(0, h.rage - 0.35 * dt);
    }
    if (h.streakT > 0) { h.streakT -= dt; if (h.streakT <= 0) h.hitStreak = 0; }
    if (h.phaseEmp > 0) h.phaseEmp = Math.max(0, h.phaseEmp - dt);
    if (h.phaseT > 0) h.phaseT = Math.max(0, h.phaseT - dt);
    if (h.shieldT > 0) {
      h.shieldT -= dt;
      if (h.shieldT <= 0) {
        h.shieldT = 0;
        if (h.shield > 0) {
          h.shield = 0; h.shieldMax = 0;
          const s2 = h.stats;
          const bdm2 = h.id === 'irondoom' ? s2.atk * s2.skillMults[4] * 0.8 : (h.id === 'doctorstrange' ? s2.atk * s2.skillMults[2] * (h.cfg.skills[2].mult || 1.8) * 0.55 : s2.atk * s2.skillMults[1] * 1.2);
          const bc2 = h.id === 'irondoom' ? '#7dffb0' : (h.id === 'doctorstrange' ? '#ff9a3d' : '#7df9ff');
          if (h.id === 'doctorstrange') playSfx('dsShieldBreak', 60);
          novaBurst(h, bdm2, 200, bc2);
        }
      }
    }
    if (h.id === 'irondoom') h.mana = Math.min(100, (h.mana == null ? 100 : h.mana) + 5 * dt);

    // 지원 공격 대기
    if (h.supportPending > 0) {
      h.supportPending -= dt;
      if (h.supportPending <= 0) { h.supportPending = 0; doSupportAttack(h); }
    }
    // 가드 종료
    if (h.guardT > 0) {
      h.guardT -= dt;
      if (h.guardT <= 0) { if (h.guardArmed) triggerCounter(h); else { h.guardT = 0; } }
    }
    // 점프 착지 (교체 등장)
    if (h.z > 0 && h.anim === 'JUMP') {
      h.z = Math.max(0, h.z - 380 * dt);
      if (h.z <= 0) {
        h.z = 0; addEffect({ kind: 'impact', x: h.x, depth: h.depth, z: 10, r: 70, life: 0.25, color: h.cfg.glow || '#9fd0ff' });
        if (h.id === 'hulkman') hulkLandingShock(h); // v3: 헐크맨 점프 착지 충격파
      }
    }
    // 회피 대시
    if (h.dodgeT > 0) {
      h.dodgeT -= dt;
      h.x = clamp(h.x + h.dodgeVX * dt, 50, B.worldLen - 70);
      h.depth = clamp(h.depth + h.dodgeVD * dt, 0.16, 0.9);
      if (h.dodgeT <= 0) { h.anim = 'IDLE'; h.animT = 0; }
      return;
    }

    // 이동 입력
    const mv = moveInput();
    let mx = mv.x, md = mv.d;
    const combatNear = B.enemies.some(function (e) { return !e.dead && Math.abs(e.x - h.x) < 350 && !e.isBoss; });
    const bossNear = B.boss && !B.boss.dead && Math.abs(B.boss.x - h.x) < 340;
    if (B.autoAdvance && B.phase === 'fight' && (B.mode === 'stage' || B.mode === 'boss' || B.mode === 'infinity')) {
      if (!combatNear && !bossNear && !(B.boss && !B.boss.dead && B.boss.x - h.x < 300)) {
        if (mx < 0.35) mx = 0.85;
      }
    }
    if (h.guardT > 0) { mx *= 0.2; md *= 0.2; }
    if (B.ultAnim && B.ultAnim.heroId === h.id) { mx = 0; md = 0; }
    if (mx !== 0 || md !== 0) {
      const spd = h.stats.spd * ((h.id === 'hulkman' && h.enrageT > 0) ? 1.2 : 1);
      h.x = clamp(h.x + mx * spd * dt, 50, B.worldLen - 70);
      h.depth = clamp(h.depth + md * 0.52 * dt, 0.16, 0.9);
      if (mx > 0.2) h.facing = 1; else if (mx < -0.2) h.facing = -1;
      if ((h.anim === 'IDLE') && (Math.abs(mx) > 0.1 || Math.abs(md) > 0.1)) { h.anim = 'RUN'; h.animT = 0; h.animDur = 0; }
    } else if (h.anim === 'RUN') { h.anim = 'IDLE'; h.animT = 0; }
    // 게이트 잠금
    if (B.gateLockX != null && B.phase === 'fight') h.x = Math.min(h.x, B.gateLockX);
    if (B.boss && !B.boss.dead && B.boss.x > h.x + 160) h.x = Math.min(h.x, B.boss.x - 150);

    // 자동/홀드 기본 공격
    if ((B.autoAttack || B.holdAttack || B.keys['KeyJ']) && canAct(h) && h.atkCd <= 0) {
      const autoRange = h.stats.range > 300 ? Math.min(h.stats.range, 560) : ((h.stats.range || 185) + 14);
      const t = aimAtEnemy(autoRange);
      if (B.autoAttack && !t && !B.holdAttack && !B.keys['KeyJ']) { /* 자동 공격은 대상 있을 때만 */ }
      else tryBasic();
    }
  }

  function updateEnemy(e, dt) {
    if (e.dead) { e.deadT += dt; e.motion7 = 'Death'; e.anim = 'DEATH'; return; }
    if (e.isBoss) { updateBoss(e, dt); return; }
    const h = activeHero();
    if (!h) return;
    e.animT += dt; e.motionT = (e.motionT || 0) + dt;
    // 타임 스톤: 적 정지 — 이동·공격·예고 정지
    if (B.enemyFreeze > 0) { if (e.hitFlash > 0) e.hitFlash -= dt; e.motion7 = 'Stun'; return; }
    // v2: 아이언 둠 '위압' 패시브 — 주변 적 공격력 -15%
    if (e.baseAtk) e.atk = e.baseAtk * ((B.enemyWeaken > 0) ? 0.5 : 1) * ((h.id === 'irondoom' && Math.abs(h.x - e.x) < 220 && Math.abs(h.depth - e.depth) < 0.3) ? 0.85 : 1);
    if (e.hitFlash > 0) e.hitFlash -= dt;
    if (e.spawnT > 0) { e.spawnT -= dt; e.motion7 = 'Idle'; }
    if (e.hitT > 0) e.hitT = Math.max(0, e.hitT - dt);
    if (e.knockT > 0) e.knockT = Math.max(0, e.knockT - dt);
    if (e.comboGap > 0) e.comboGap = Math.max(0, e.comboGap - dt);
    if (e.stun > 0) { e.stun -= dt; e.telegraph = null; e.windup = 0; e.windupKind = null; e.anim = 'IDLE'; e.motion7 = 'Stun'; if (e.stun <= 0) { e.anim = 'IDLE'; e.motion7 = 'Idle'; } return; }
    // 넉백(강타 시 날아감) — 이동보다 우선하며 벽/바닥 충돌 이펙트를 낸다
    if (e.knockT > 0) {
      const dir = e.knockV >= 0 ? 1 : -1;
      e.x = clamp(e.x + e.knockV * dt, 30, B.worldLen - 40);
      e.knockV *= Math.exp(-5.5 * dt);
      e.anim = 'HIT'; e.motion7 = 'Knockback'; e.telegraph = null;
      if (!e.wallBounced && (e.x <= 31 || e.x >= B.worldLen - 41) && Math.abs(e.knockV) > 80) {
        e.wallBounced = true; e.stun = Math.max(e.stun, 0.4); e.knockT = 0;
        addEffect({ kind: 'impact', x: e.x + dir * 12, depth: e.depth, z: 40, r: 90, life: 0.34, color: '#ffd166' });
        addEffect({ kind: 'cracks', x: e.x, depth: e.depth, z: 2, r: 85, life: 0.7, color: '#ffb347' });
        spawnSparks(e.x, e.depth, 46, '#ffd166', 12, 260, { up: 100 });
        addDmgText(e.x, e.depth, 108, 'WALL CRASH!', '#ffd166', true, 15);
        addShake(7); playSfx('metalHit', 80);
      }
      if (e.knockT <= 0 && e.stun <= 0) { e.motion7 = 'Idle'; e.anim = 'IDLE'; }
      return;
    }
    // 에어본 (공중으로 날아갔다 낙하)
    if (e.launchT > 0) {
      e.launchT -= dt;
      const p = 1 - Math.max(0, e.launchT) / e.launchDur;
      e.z = (e.air ? 95 : 0) + Math.sin(Math.PI * p) * 125;
      e.anim = 'HIT'; e.motion7 = 'Knockback';
      if (e.launchT <= 0) {
        e.z = e.air ? 95 : 0; e.stun = Math.max(e.stun, 0.28);
        addEffect({ kind: 'impact', x: e.x, depth: e.depth, z: 12, r: 84, life: 0.3, color: '#ffb347' });
        addEffect({ kind: 'cracks', x: e.x, depth: e.depth, z: 2, r: 76, life: 0.65, color: '#ffb347' });
        spawnSparks(e.x, e.depth, 18, '#ffd166', 8, 220, { up: 100 });
        addShake(4); playSfx('groundSfx', 90);
        e.motion7 = 'Stun'; e.anim = 'IDLE';
      }
      return;
    }
    // 약한 피격 경직(뒤로 밀림) — 강타 넉백과 구분되는 Hit 모션
    if (e.hitT > 0 && !e.elite && e.windup <= 0 && !(e.coord && B.coop && B.coop.t > 0)) {
      e.motion7 = 'Hit'; e.anim = 'HIT';
      if (Math.abs(e.knockV) > 1) { e.x = clamp(e.x + e.knockV * dt, 30, B.worldLen - 40); e.knockV *= Math.exp(-8 * dt); }
      return;
    }
    if (Math.abs(e.knockV) > 1) {
      e.x = clamp(e.x + e.knockV * dt, 30, B.worldLen - 40);
      e.knockV *= Math.exp(-8 * dt);
    } else e.knockV = 0;
    if (e.air) e.z = 95 + Math.sin(B.time * 3 + e.id) * 9;
    if (e.spawnT > 0) return;

    // 협동 공격 실행 중 — 개별 AI를 잠시 멈추고 예비 동작을 취한다
    if (e.coord && B.coop && B.coop.t > 0) {
      e.facing = h.x < e.x ? -1 : 1;
      e.anim = 'ATTACK'; e.animT = 0.12; e.motion7 = 'Attack';
      e.windup = 0; e.telegraph = null;
      return;
    }

    // 체력 36% 이하 — 격노(행동 변화): 이동속도·공격빈도 증가, 발광/경고 연출
    const ai = e.ai || (e.ai = (V4 ? V4.enemyProfile(e.type, e.aiLevel || 0, B.diff && B.diff.tier) : { enrageAt: 0.36, enrageSpeed: 1.15, enrageRate: 1.12 }));
    if (!e.enrage && e.hp > 0 && e.hp / e.maxHp <= (ai.enrageAt || 0.36)) {
      e.enrage = true; e.enraged = true;
      e.spd *= (ai.enrageSpeed || 1.15);
      e.atkIv = Math.max(0.42, e.atkIv / (ai.enrageRate || 1.12));
      addEffect({ kind: 'ring', x: e.x, depth: e.depth, z: 0, r: 90, life: 0.36, color: '#ff5c5c', big: false });
      addDmgText(e.x, e.depth, 114, e.elite ? '정예 격노!' : '격노!', '#ff8a8a', false, 13);
      spawnSparks(e.x, e.depth, 50, '#ff6b6b', e.elite ? 12 : 6, 220);
      playSfx('bossAlarm', 500);
    }

    e.facing = h.x < e.x ? -1 : 1;
    const dx = h.x - e.x, adx = Math.abs(dx), dd = h.depth - e.depth;
    const cfg = e.cfg;
    if (e.attackCd > 0) e.attackCd -= dt;
    if (e.teleCd > 0) e.teleCd -= dt;

    // 공격 예고(텔레그래프) — 공격 방향·범위 표시 후 발동
    if (e.windup > 0) {
      e.windup -= dt;
      if (e.telegraph) e.telegraph.t = Math.max(0, e.windup);
      e.anim = 'ATTACK'; e.motion7 = 'Attack';
      if (e.windup <= 0) { e.telegraph = null; e.windup = 0; execEnemyAttack(e, h); }
      return;
    }
    // 다단 콤보 후속 공격
    if (e.comboGap <= 0 && e.comboLeft > 0 && e.attackCd <= 0.12) {
      e.comboLeft -= 1;
      let ck = e.lastAttackKind || 'melee';
      if (ck === 'bash') ck = Math.random() < 0.5 ? 'slam' : 'bash';
      else if (ck === 'orb' || ck === 'darkAoe') ck = Math.random() < 0.55 ? 'orb' : 'darkAoe';
      else if (ck === 'bomb') ck = 'bomb';
      else if (ck === 'shoot') ck = 'shoot';
      startEnemyWindup(e, ck, ck === 'slam' ? 0.52 : 0.28);
      return;
    }

    const spd = e.spd;
    const canMove = spd > 1;
    const be = cfg.behavior;
    const clampMin = 30, clampMax = B.worldLen - 40;
    e.motion7 = 'Idle';
    if (be === 'melee') {
      if (canMove && (adx > cfg.range * 0.85 || Math.abs(dd) > 0.1)) {
        const vx = sgn(dx) * Math.min(1, adx / 60);
        e.x = clamp(e.x + vx * spd * dt, clampMin, clampMax);
        e.depth = clamp(e.depth + sgn(dd) * Math.min(1, Math.abs(dd) * 5) * 0.42 * dt, 0.16, 0.9);
        e.anim = 'RUN'; e.motion7 = 'Walk';
      } else if (e.attackCd <= 0 && e.comboGap <= 0 && adx <= cfg.range * 1.15 && Math.abs(dd) <= 0.36) {
        startEnemyWindup(e, 'melee', 0.34);
      } else e.anim = 'IDLE';
    } else if (be === 'ranged') {
      const want = 300;
      if (canMove && adx < want - 70) { e.x = clamp(e.x + sgn(dx) * spd * 0.72 * dt, clampMin, clampMax); e.anim = 'RUN'; e.motion7 = 'Walk'; }
      else if (canMove && adx > want + 70) { e.x = clamp(e.x + sgn(dx) * spd * dt, clampMin, clampMax); e.anim = 'RUN'; e.motion7 = 'Walk'; }
      else e.anim = 'IDLE';
      // 중반 이후 사수는 사선을 유지하며 좌우(깊이)로 스트레이프
      e.dirFlipT -= dt; if (e.dirFlipT <= 0) { e.dirFlipT = rand(1.2, 2.8); e.strafeDir = -e.strafeDir; }
      if (canMove) {
        if (ai.strafe) e.depth = clamp(e.depth + e.strafeDir * 0.18 * dt, 0.18, 0.88);
        else e.depth = clamp(e.depth + sgn(dd) * 0.3 * dt, 0.18, 0.88);
      }
      if (e.attackCd <= 0 && adx < 560) startEnemyWindup(e, 'shoot', 0.4);
    } else if (be === 'shield') {
      if (canMove && adx > 100) {
        e.x = clamp(e.x + sgn(dx) * spd * dt, clampMin, clampMax);
        e.depth = clamp(e.depth + sgn(dd) * 0.36 * dt, 0.18, 0.88);
        e.anim = 'RUN'; e.motion7 = 'Walk';
      } else e.anim = 'IDLE';
      if (e.attackCd <= 0 && adx <= 140 && e.comboGap <= 0) startEnemyWindup(e, 'bash', 0.62);
    } else if (be === 'drone') {
      const want = 250;
      const dir = adx < want - 50 ? -1 : adx > want + 50 ? 1 : 0;
      if (canMove) {
        e.x = clamp(e.x + sgn(dx) * dir * spd * 0.5 * dt, clampMin, clampMax);
        // 선회 궤도 — 깊이축을 사인파로 오가며 공중에서 돈다
        e.depth = clamp(0.55 + Math.sin(B.time * 0.9 + e.id * 1.7) * 0.28, 0.2, 0.86);
        if (dir !== 0) { e.anim = 'RUN'; e.motion7 = 'Walk'; }
      }
      if (e.attackCd <= 0 && e.comboGap <= 0) startEnemyWindup(e, 'bomb', 0.45);
    } else if (be === 'caster') {
      const want = 330;
      if (canMove && adx < 150 && e.teleCd <= 0) {
        e.teleCd = 4.5;
        addEffect({ kind: 'spawn', x: e.x, depth: e.depth, z: 30, life: 0.35, color: '#c084fc' });
        e.x = clamp(e.x - sgn(dx) * 250, clampMin, clampMax);
        e.depth = clamp(rand(0.22, 0.85), 0.18, 0.88);
        addEffect({ kind: 'spawn', x: e.x, depth: e.depth, z: 30, life: 0.35, color: '#c084fc' });
      } else if (canMove && adx < want - 70) { e.x = clamp(e.x + sgn(dx) * spd * dt, clampMin, clampMax); e.anim = 'RUN'; e.motion7 = 'Walk'; }
      else if (canMove && adx > want + 90) { e.x = clamp(e.x + sgn(dx) * spd * dt, clampMin, clampMax); e.anim = 'RUN'; e.motion7 = 'Walk'; }
      if (canMove) e.depth = clamp(e.depth + sgn(dd) * 0.28 * dt, 0.2, 0.86);
      if (e.attackCd <= 0 && e.comboGap <= 0) {
        let ck = Math.random() < 0.55 ? 'orb' : 'darkAoe';
        if (e.aiLevel >= 2 && e.lastAttackKind && e.lastAttackKind !== ck && Math.random() < 0.5) ck = e.lastAttackKind === 'orb' ? 'darkAoe' : 'orb';
        startEnemyWindup(e, ck, 0.5);
      }
      if (e.anim !== 'RUN') e.anim = 'IDLE';
    }
    // 중간보스(정예) 추가 패턴: 주기적 지면 강타(예고 원 표시 후 광역 피해)
    if (e.elite) {
      e.actionT -= dt;
      if (e.actionT <= 0 && e.windup <= 0 && e.comboGap <= 0) {
        e.actionT = e.strongElite ? 4.0 : 5.4;
        startEnemyWindup(e, 'shock', 0.58);
      }
    }
  }

  function execEnemyAttack(e, h) {
    if (!e || e.dead || e.windupKind == null) return;
    const kind = e.windupKind;
    e.windupKind = null; e.lastAttackKind = kind;
    const dx = h.x - e.x, adx = Math.abs(dx), dd = h.depth - e.depth;
    // 기본 콤보 잔여 횟수 예약
    if (e.comboLeft > 0) e.comboGap = kind === 'bash' || kind === 'slam' || kind === 'shock' ? 0.36 : 0.22;
    // 리얼리티 스톤: 혼란 — 적이 같은 편을 공격한다
    if (B.enemyWeaken > 0 && Math.random() < 0.5) {
      let ally = null, ad = 1e9;
      for (let i = 0; i < B.enemies.length; i++) {
        const o = B.enemies[i];
        if (o === e || o.dead || o.hp <= 0) continue;
        const dist = Math.abs(o.x - e.x) + Math.abs(o.depth - e.depth) * 200;
        if (dist < ad) { ad = dist; ally = o; }
      }
      e.attackCd = e.atkIv * 1.4;
      if (ally) {
        addEffect({ kind: 'slash', x: ally.x, depth: ally.depth, z: 52, dir: e.facing, r: 84, life: 0.18, color: '#ef4444' });
        addDmgText(ally.x, ally.depth, 120, '혼란!', '#fca5a5', false, 14);
        damageEnemy(ally, Math.max(1, e.atk * 1.1), { src: 'event', color: '#ef4444', hitstop: 0.02, shake: 3 });
        playSfx('metalHit', 80);
      }
      return;
    }
    if (kind === 'melee') {
      e.attackCd = e.atkIv;
      if (adx <= 108 && Math.abs(dd) <= 0.3) damageHero(e.atk, { kb: 90, fromX: e.x });
      addEffect({ kind: 'slash', x: e.x + e.facing * 44, depth: e.depth, z: 52, dir: e.facing, r: 82, life: 0.18, color: '#ff8a8a' });
      // 강타 콤보/후반 근접수: 마지막 타격에 충격파
      if (e.comboLeft <= 0 && (e.enrage || e.strongElite)) {
        addEffect({ kind: 'ring', x: e.x + e.facing * 50, depth: e.depth, z: 0, r: 130, life: 0.3, color: '#ff8a5c', big: false });
        addShake(4);
      }
    } else if (kind === 'shoot') {
      e.attackCd = e.atkIv;
      const dist = Math.hypot(dx, dd * DEPTH_W) || 1;
      const spd = 430;
      const shots = e.ai && e.ai.burst && e.comboLeft > 0 ? 2 : 1;
      for (let s = 0; s < shots; s++) {
        const off = shots > 1 ? (s - (shots - 1) / 2) * 0.11 : 0;
        const vx = dx / dist * spd, vd = (dd * DEPTH_W) / dist * spd / DEPTH_W;
        const a = Math.atan2(vd, vx) + off * 0.22;
        B.projectiles.push({
          kind: 'ebolt', x: e.x, depth: e.depth, y: 58, vx: Math.cos(a) * spd, vd: Math.sin(a) * spd / DEPTH_W * 1.8,
          radius: 18, dmg: e.atk * 0.92, life: 2.4, owner: 'enemy', color: '#ff8a3d'
        });
      }
      addEffect({ kind: 'muzzle', x: e.x + e.facing * 26, depth: e.depth, z: 58, life: 0.14, color: '#ff8a3d' });
      playSfx('shoot', 90);
    } else if (kind === 'bash') {
      e.attackCd = e.atkIv;
      if (adx <= 155 && Math.abs(dd) <= 0.32) damageHero(e.atk * 1.28, { kb: 170, fromX: e.x });
      addEffect({ kind: 'ring', x: e.x + e.facing * 70, depth: e.depth, z: 0, r: 150, life: 0.32, color: '#fbbf24', big: false });
      addEffect({ kind: 'impact', x: e.x + e.facing * 70, depth: e.depth, z: 16, r: 110, life: 0.28, color: '#fbbf24' });
      spawnSparks(e.x + e.facing * 70, e.depth, 40, '#fbbf24', 8, 220);
      addShake(4);
    } else if (kind === 'bomb') {
      e.attackCd = e.atkIv;
      addArea({ shape: 'circle', x: clamp(h.x, 40, B.worldLen - 40), depth: h.depth, r: 86, delay: 0.78, dmg: e.atk, owner: 'enemy', kb: 90, color: '#38bdf8' });
      if (e.ai && e.ai.burst && e.comboLeft > 0) {
        addArea({ shape: 'circle', x: clamp(h.x + (e.facing || 1) * 80, 40, B.worldLen - 40), depth: clamp(h.depth + 0.14, 0.2, 0.88), r: 70, delay: 1.02, dmg: e.atk * 0.85, owner: 'enemy', kb: 90, color: '#38bdf8' });
      }
      playSfx('missile', 120);
    } else if (kind === 'orb') {
      e.attackCd = e.atkIv;
      const dist = Math.hypot(dx, dd * DEPTH_W) || 1;
      const spd = 270;
      B.projectiles.push({
        kind: 'orb', x: e.x, depth: e.depth, y: 62, vx: dx / dist * spd, vd: (dd * DEPTH_W) / dist * spd / DEPTH_W,
        radius: 22, dmg: e.atk, life: 3.0, owner: 'enemy', color: '#c084fc'
      });
      addEffect({ kind: 'muzzle', x: e.x + e.facing * 22, depth: e.depth, z: 62, life: 0.16, color: '#c084fc' });
      playSfx('shoot', 120);
    } else if (kind === 'darkAoe') {
      e.attackCd = e.atkIv;
      addArea({ shape: 'circle', x: clamp(h.x, 40, B.worldLen - 40), depth: h.depth, r: 104, delay: 1.0, dmg: e.atk * 1.45, owner: 'enemy', kb: 110, color: '#c084fc' });
      addEffect({ kind: 'magicCircle', x: clamp(h.x, 40, B.worldLen - 40), depth: h.depth, z: 3, r: 100, life: 0.95, color: '#c084fc' });
      playSfx('dsBolt', 140);
    } else if (kind === 'slam' || kind === 'shock') {
      e.attackCd = e.atkIv;
      const cx = kind === 'shock' ? e.x : clamp(e.x + e.facing * 70, 40, B.worldLen - 40);
      const R = kind === 'shock' ? (e.strongElite ? 175 : 150) : 160;
      addArea({ shape: 'circle', x: cx, depth: e.depth, r: R, delay: 0.14, dmg: e.atk * (kind === 'shock' ? 1.35 : 1.15), owner: 'enemy', kb: 190, color: '#ffb347' });
      addEffect({ kind: 'ring', x: cx, depth: e.depth, z: 0, r: R, life: 0.38, color: '#ffb347', big: false });
      addEffect({ kind: 'impact', x: cx, depth: e.depth, z: 16, r: R * 0.8, life: 0.32, color: '#ffd166' });
      addEffect({ kind: 'cracks', x: cx, depth: e.depth, z: 2, r: R * 0.72, life: 0.7, color: '#ffb347' });
      spawnSparks(cx, e.depth, 24, '#ffd166', e.strongElite ? 16 : 9, 280, { up: 100 });
      addShake(kind === 'shock' ? 10 : 7); playSfx('groundSfx', 80); playSfx('hulkSlam', 160);
    }
  }

  /* ---- v4.0 다수 적 협동 공격 패턴 ---- */
  function triggerCoopAttack(force) {
    if (!B.active || B.phase !== 'fight') return false;
    if (B.coop && B.coop.t > 0) return false;
    if (!force && !(B.diff && B.diff.coopInterval)) return false;
    const h = activeHero(); if (!h) return false;
    const units = B.enemies.filter(function (e) { return !e.dead && !e.isBoss && e.spawnT <= 0 && e.stun <= 0 && !e.coord; }).slice(0, 6);
    if (units.length < (force ? 1 : 3)) return false;
    const ranged = units.filter(function (e) { return e.type === 'gunner' || e.type === 'drone' || e.type === 'sorcerer'; });
    const kind = ranged.length >= 2 ? (units.length >= 4 ? 'crossfire' : 'barrage') : 'pincer';
    const dur = 1.2;
    const dir = h.x >= 380 ? -1 : 1;
    B.coop = { t: dur, dur: dur, kind: kind, units: units, dir: dir, x: h.x, depth: h.depth, done: false };
    units.forEach(function (e) {
      e.coord = { kind: kind, dir: h.x < e.x ? -1 : 1, t: dur };
      e.attackCd = Math.max(e.attackCd, dur + 0.4);
      if (kind === 'pincer') {
        // 좌우 협공: 영웅 양쪽으로 자리잡으며 방향 표시
        const side = e.x >= h.x ? 1 : -1;
        e.telegraph = { shape: 'rect', kind: 'coop', x: e.x + (h.x - e.x) * 0.28, depth: e.depth, w: 180, hd: 0.24, dir: -side, t: dur, dur: dur };
      } else {
        const dx = h.x - e.x, d = Math.abs(dx) || 1;
        e.telegraph = { shape: 'rect', kind: 'coop', x: e.x + (h.x - e.x) * 0.5, depth: (e.depth + h.depth) / 2, w: Math.min(620, Math.abs(h.x - e.x) + 80), hd: 0.18, dir: dx >= 0 ? 1 : -1, t: dur, dur: dur };
      }
    });
    const label = kind === 'crossfire' ? 'CROSSFIRE' : (kind === 'barrage' ? 'BARRAGE' : 'PINCER');
    evBanner('CO-OP ATTACK — ' + label, '적 ' + units.length + '기가 협동 공격을 준비한다!', '#ff8a3d', 1.8);
    showPhaseToast('<small>CO-OP ATTACK</small>협동 공격 — ' + units.length + '기 동시 포격!');
    addShake(5); playSfx('bossAlarm', 300);
    if (B.ev) B.ev.totalTriggered.coop = (B.ev.totalTriggered.coop || 0) + 1;
    B.stats.coopAttacks = (B.stats.coopAttacks || 0) + 1;
    return true;
  }

  function updateCoopAttack(dt) {
    if (!B.coop) return;
    const c = B.coop;
    c.t -= dt;
    if (c.t > 0) return;
    // 실행: 각 적의 위치에서 동시 공격
    const h = activeHero();
    const cx = h ? h.x : c.x, cd = h ? h.depth : c.depth;
    if (c.kind === 'pincer') {
      const sides = [cx - 120, cx + 120];
      sides.forEach(function (sx) {
        sx = clamp(sx, 50, B.worldLen - 50);
        addArea({ shape: 'circle', x: sx, depth: cd, r: 105, delay: 0.34, dmg: 0, owner: 'enemy', color: '#ff8a3d' });
        addEffect({ kind: 'slash', x: sx, depth: cd, z: 56, dir: sx < cx ? 1 : -1, r: 120, life: 0.28, color: '#ff8a3d' });
      });
      addArea({ shape: 'rect', x: cx, depth: cd, w: 240, hd: 0.3, delay: 0.3, dmg: Math.max(10, (c.units[0] ? c.units[0].atk : 20) * 1.15), owner: 'enemy', kb: 210, color: '#ff8a3d' });
      c.units.forEach(function (e) { if (!e.dead) { e.x = clamp(cx + (e.x >= cx ? 105 : -105), 40, B.worldLen - 40); e.depth = clamp(cd + rand(-.08, .08), .2, .88); e.facing = e.x > cx ? -1 : 1; } });
    } else if (c.kind === 'crossfire') {
      c.units.forEach(function (e, i) {
        if (e.dead) return;
        const dx = cx - e.x, dd2 = cd - e.depth, dist = Math.hypot(dx, dd2 * DEPTH_W) || 1;
        const spd = 420; const ang = Math.atan2(dd2 * DEPTH_W, dx);
        B.projectiles.push({ kind: 'ebolt', x: e.x, depth: e.depth, y: 58, vx: Math.cos(ang) * spd, vd: Math.sin(ang) * spd / DEPTH_W, radius: 18, dmg: e.atk * 0.85, life: 2.6, owner: 'enemy', color: '#ff8a3d' });
        if (i % 2 === 0) addArea({ shape: 'circle', x: clamp(cx + (i - 1) * 70, 40, B.worldLen - 40), depth: cd, r: 76, delay: 0.55, dmg: e.atk * 0.9, owner: 'enemy', kb: 120, color: '#ff8a3d' });
        addEffect({ kind: 'muzzle', x: e.x + e.facing * 20, depth: e.depth, z: 58, life: 0.2, color: '#ff8a3d' });
      });
    } else {
      c.units.forEach(function (e, i) {
        if (e.dead) return;
        const mx = clamp(cx + (i - (c.units.length - 1) / 2) * 76 + rand(-24, 24), 50, B.worldLen - 50);
        const md = clamp(cd + rand(-0.22, 0.22), 0.2, 0.88);
        addArea({ shape: 'circle', x: mx, depth: md, r: 86, delay: 0.75 + i * 0.06, dmg: e.atk * 0.95, owner: 'enemy', kb: 120, color: '#ff8a3d' });
      });
    }
    addEffect({ kind: 'warning', x: cx, depth: cd, z: 0, life: 0.45, color: '#ff8a3d' });
    addShake(8); playSfx('explosion', 100);
    c.units.forEach(function (e) { e.coord = null; e.windup = 0; e.windupKind = null; e.telegraph = null; });
    B.coop = null;
    if (B.diff && B.diff.coopInterval) B.coopT = B.diff.coopInterval * rand(0.85, 1.2);
  }

  function updateProjectiles(dt) {
    const h = activeHero();
    for (let i = B.projectiles.length - 1; i >= 0; i--) {
      const p = B.projectiles[i];
      // 타임 스톤 '적 정지' — 적 투사체도 함께 정지
      if (B.enemyFreeze > 0 && p.owner === 'enemy') continue;
      p.life -= dt;
      if (p.spin != null) p.spin += dt * 16;
      if (p.kind === 'missile') {
        // 유도 미사일
        const tgt = (p.target && !p.target.dead) ? p.target : B.enemies.find(function (e) { return !e.dead; });
        if (tgt) {
          const tx = tgt.x, td = tgt.depth, ty = tgt.isBoss ? 80 : 55;
          const ddx = tx - p.x, ddz = ty - p.y, ddd = (td - p.depth) * DEPTH_W;
          const dist = Math.hypot(ddx, ddz, ddd) || 1;
          const sp = p.speed || 560;
          const step = Math.min(dist, sp * dt);
          p.x += ddx / dist * step; p.y += ddz / dist * step; p.depth += (ddd / dist * step) / DEPTH_W;
          if (dist <= step + 12) { missileExplode(p, tgt); B.projectiles.splice(i, 1); continue; }
        } else {
          p.x += 240 * dt; p.y -= 120 * dt;
          if (p.life <= 0) { missileExplode(p, null); B.projectiles.splice(i, 1); continue; }
        }
        if (p.life <= 0) { missileExplode(p, null); B.projectiles.splice(i, 1); }
        continue;
      }
      if (p.kind === 'shield' && p.boomerang) {
        const bm = p.boomerang;
        bm.total -= dt;
        if (bm.outT > 0) {
          bm.outT -= dt;
          p.x += p.vx * dt; p.depth = clamp(p.depth + (p.vd || 0) * dt, 0.18, 0.88);
        } else {
          // 복귀 또는 다음 타깃 추적
          const next = B.enemies.find(function (e) { return !e.dead && !p.hitSet[e.id] && Math.abs(e.x - p.x) < 380; });
          const home = next || (bm.ownerHero || h);
          const hx = home.x, hd = home.depth, hy = next ? 55 : 60;
          const ddx = hx - p.x, ddz = hy - p.y, ddd = (hd - p.depth) * DEPTH_W;
          const dist = Math.hypot(ddx, ddz, ddd) || 1;
          const sp = 780;
          const step = Math.min(dist, sp * dt);
          p.x += ddx / dist * step; p.y += ddz / dist * step; p.depth += (ddd / dist * step) / DEPTH_W;
          if (!next && dist < 30) { B.projectiles.splice(i, 1); continue; }
        }
        if (bm.total <= 0) { B.projectiles.splice(i, 1); continue; }
      } else if (p.kind === 'arc' || p.kind === 'hammer') {
        p.x += p.vx * dt;
        p.depth = clamp(p.depth + (p.vd || 0) * dt, 0.16, 0.9);
        if (p.kind === 'arc') p.y = 66;
      } else if (p.owner === 'enemy') {
        p.x += p.vx * dt;
        p.depth = clamp(p.depth + (p.vd || 0) * dt, 0.14, 0.92);
      }
      if (p.life <= 0 || p.x < -100 || p.x > B.worldLen + 200) { B.projectiles.splice(i, 1); continue; }

      // 충돌 판정
      if (p.owner === 'player') {
        for (let j = 0; j < B.enemies.length; j++) {
          const e = B.enemies[j];
          if (e.dead) continue;
          if (p.hitSet[e.id]) continue;
          const er = enemyRadius(e) * (e.isBoss ? 1 : 0.85);
          const dz = (p.y || 50) - (e.air ? 95 : (e.isBoss ? 90 : 45));
          const airOk = !e.air || Math.abs(dz) < 90;
          if (!airOk) continue;
          const hit = Math.hypot(p.x - e.x, (p.depth - e.depth) * DEPTH_W * 0.72, dz * 0.6) <= p.radius + er;
          if (!hit) continue;
          if (p.kind === 'missile') { missileExplode(p, e); B.projectiles.splice(i, 1); j = 999; break; }
          damageEnemy(e, p.dmg, { src: p.src || 'basic', kb: p.kb || 0, stun: p.stun || 0, hitstop: p.hitstop || 0.02, shake: p.shake || 2, color: p.color, lightning: !!p.lightning, melee: false });
          p.hitSet[e.id] = true;
          if (p.explode && p.aoe) {
            // 폭발형 마법 투사체(MYSTIC BLAST 등): 적중 시 폭발·충격파·넉백
            const ex = e.x, ed = e.depth;
            addEffect({ kind: 'explosion', x: ex, depth: ed, z: 34, r: p.aoe, life: 0.4, color: p.explosionColor || '#ff8a3d' });
            addEffect({ kind: 'ring', x: ex, depth: ed, z: 0, r: p.aoe * 1.25, life: 0.4, color: '#ffb347', big: true });
            addEffect({ kind: 'impact', x: ex, depth: ed, z: 26, r: p.aoe * 0.8, life: 0.34, color: '#ffd166' });
            spawnSparks(ex, ed, 42, p.explosionColor || '#ffb347', 18, 360);
            for (let k2 = 0; k2 < B.enemies.length; k2++) {
              const o = B.enemies[k2];
              if (o === e || o.dead) continue;
              if (inCircle(o.x, o.depth, ex, ed, p.aoe + enemyRadius(o) * 0.4)) {
                damageEnemy(o, p.dmg * 0.55, { src: p.src || 'skill', kb: p.kb || 120, stun: 0.15, hitstop: 0.025, shake: 4, color: p.explosionColor || '#ffb347' });
              }
            }
            addShake(p.shake || 8); playSfx('dsBlastHit', 80);
            B.projectiles.splice(i, 1); j = 999; break;
          }
          if (p.kind === 'hammer') {
            addEffect({ kind: 'bolt', x: e.x, depth: e.depth, z: 0, r: 70, life: 0.2, color: '#bfefff', big: false });
            if (p.chain) {
              // 연쇄 번개 (최대 2)
              const others = B.enemies.filter(function (o) { return !o.dead && o !== e && Math.abs(o.x - e.x) < 200; }).slice(0, 2);
              others.forEach(function (o) { addEffect({ kind: 'chain', x1: e.x, d1: e.depth, x2: o.x, d2: o.depth, z1: 60, z2: 60, life: 0.2, color: '#bfefff' }); damageEnemy(o, p.dmg * 0.3, { src: 'skill', kb: 60, hitstop: 0.015, shake: 1, color: p.color, lightning: true }); });
            }
          } else if (p.kind === 'shield') {
            addEffect({ kind: 'impact', x: e.x, depth: e.depth, z: 55, r: 46, life: 0.2, color: '#dbe9ff' });
          }
          spawnSparks(e.x, e.depth, e.isBoss ? 100 : 55, p.color || '#ffd166', 6, 170);
          if (p.pierce != null) p.pierce--;
          if (p.pierce != null && p.pierce <= 0 && !p.boomerang) { B.projectiles.splice(i, 1); j = 999; break; }
          if (j === 999) break;
        }
      } else {
        if (h && h.alive && Math.abs(p.x - h.x) <= p.radius + 28 && Math.abs(p.depth - h.depth) <= 0.16 && Math.abs((p.y || 55) - 60) < 80) {
          damageHero(p.dmg, { kb: 60, fromX: p.x });
          spawnSparks(p.x, p.depth, 55, p.color || '#ff8a3d', 7, 160);
          B.projectiles.splice(i, 1);
        }
      }
    }
  }

  function missileExplode(p, directTarget) {
    const r = p.aoe || 90;
    const hitSet = {};
    if (directTarget) hitSet[directTarget.id] = true;
    B.enemies.forEach(function (e) {
      if (e.dead) return;
      if (hitSet[e.id] || inCircle(e.x, e.depth, p.x, p.depth, r + enemyRadius(e) * 0.4)) {
        if (hitSet[e.id]) return; // 직접 타격은 아래에서 별도
      }
    });
    if (directTarget && !directTarget.dead) {
      damageEnemy(directTarget, p.dmg, { src: p.src || 'skill', kb: p.kb || 100, hitstop: p.hitstop || 0.03, shake: p.shake || 4, color: p.color });
      hitSet[directTarget.id] = true;
    }
    B.enemies.forEach(function (e) {
      if (e.dead || hitSet[e.id]) return;
      if (inCircle(e.x, e.depth, p.x, p.depth, r)) {
        damageEnemy(e, p.dmg * 0.55, { src: p.src || 'skill', kb: p.kb || 80, hitstop: 0.015, shake: 2, color: p.color });
      }
    });
    addEffect({ kind: 'explosion', x: p.x, depth: p.depth, z: 30, r: r, life: 0.34, color: p.explosionColor || '#ffb347' });
    spawnSparks(p.x, p.depth, 40, p.explosionColor || '#ffb347', 14, 300);
    spawnSmoke(p.x, p.depth, 'rgba(80,70,60,0.5)', 4);
    addShake(p.shake || 5);
    playSfx('explosion', 70);
  }

  function updateAreas(dt) {
    for (let i = B.areas.length - 1; i >= 0; i--) {
      const a = B.areas[i];
      // 타임 스톤 '적 정지' — 적/보스 텔레그래프도 정지
      if (B.enemyFreeze > 0 && a.owner !== 'player') continue;
      a.t += dt;
      if (!a.triggered) {
        if (a.t >= a.delay) {
          if (a.shape === 'rect' && a.chargeTrigger && B.boss) { /* 돌진 피해는 charge 로직이 처리 */ a.triggered = true; }
          else {
            triggerArea(a);
            a.doneTicks = (a.doneTicks || 0) + 1;
            if (a.ticks > 1 && a.doneTicks < a.ticks) { a.triggered = false; a.t = a.delay - a.interval; }
            else a.triggered = true;
          }
        }
      } else {
        a.post += dt;
        if (a.post > 0.4) B.areas.splice(i, 1);
      }
    }
  }

  function updateBots(dt) {
    for (let i = B.bots.length - 1; i >= 0; i--) {
      const b = B.bots[i];
      b.t -= dt; b.animT += dt;
      if (b.t <= 0) {
        addEffect({ kind: 'explosion', x: b.x, depth: b.depth, z: 30, r: 70, life: 0.3, color: '#7dffb0' });
        spawnSparks(b.x, b.depth, 30, '#7dffb0', 8, 200);
        B.bots.splice(i, 1); continue;
      }
      let tgt = null, bd = 1e9;
      for (let j = 0; j < B.enemies.length; j++) {
        const e = B.enemies[j]; if (e.dead) continue;
        const d = Math.abs(e.x - b.x) + Math.abs(e.depth - b.depth) * 200;
        if (d < bd) { bd = d; tgt = e; }
      }
      if (!tgt) continue;
      const dx = tgt.x - b.x;
      if (Math.abs(dx) > 250) b.x = clamp(b.x + sgn(dx) * 190 * dt, 30, B.worldLen - 50);
      if (Math.abs(tgt.depth - b.depth) > 0.03) b.depth = clamp(b.depth + sgn(tgt.depth - b.depth) * 0.32 * dt, 0.16, 0.9);
      b.cd -= dt;
      if (b.cd <= 0 && Math.abs(dx) < 640) {
        b.cd = 0.8;
        addEffect({ kind: 'chain', x1: b.x, d1: b.depth, x2: tgt.x, d2: tgt.depth, z1: 48, z2: 52, life: 0.18, color: '#7dffb0' });
        damageEnemy(tgt, b.dmg, { src: 'skill', kb: 40, hitstop: 0.02, shake: 2, color: '#7dffb0' });
        playSfx('doomBolt', 100);
      }
    }
  }

  function updateFx(dt) {
    for (let i = B.effects.length - 1; i >= 0; i--) {
      const fx = B.effects[i];
      fx.life -= dt;
      if (fx.life <= 0) B.effects.splice(i, 1);
    }
    for (let i = B.particles.length - 1; i >= 0; i--) {
      const p = B.particles[i];
      p.life -= dt;
      if (p.life <= 0) { B.particles.splice(i, 1); continue; }
      p.x += p.vx * dt; p.z += p.vz * dt; p.vz -= p.g * dt;
      if (p.z < 0) { p.z = 0; p.vz = 0; p.vx *= 0.6; }
      p.depth = clamp(p.depth + (p.vd || 0) * dt, 0.1, 0.95);
    }
    for (let i = B.dmgTexts.length - 1; i >= 0; i--) {
      const d = B.dmgTexts[i];
      d.life -= dt; d.z += d.vy * dt; d.vy *= Math.exp(-2.4 * dt);
      if (d.life <= 0) B.dmgTexts.splice(i, 1);
    }
    /* flashA / edgeT 는 frame()에서 realDt 기준으로 감쇠 (히트스톱·저프레임에서도 일정 시간 유지) */
  }

  function updateCamera(dt) {
    const h = activeHero();
    const Z = B.zoomBase * B.cam.zoomMul;
    B.cam.Z = Z;
    let focus = h ? h.x : 140;
    if (B.boss && !B.boss.dead && B.phase === 'fight') {
      // 모바일에서 보스가 화면 밖이면 약간 당김
      const maxX = Math.max(0, B.worldLen - B.W / Z);
      if (B.boss.x - focus > B.W / Z * 0.62) focus = B.boss.x - B.W / Z * 0.66;
    }
    const targetX = clamp(focus - (B.W * 0.36) / Z, 0, Math.max(0, B.worldLen - B.W / Z));
    B.cam.x += (targetX - B.cam.x) * Math.min(1, dt * 9);
    if (Math.abs(B.cam.x - targetX) < 0.5) B.cam.x = targetX;
    B.cam.zoomMul += (B.cam.zoomTarget - B.cam.zoomMul) * Math.min(1, dt * 5);
    if (B.cam.shake > 0) {
      B.cam.shake = Math.max(0, B.cam.shake - dt * 46);
      B.cam.sx = rand(-1, 1) * B.cam.shake;
      B.cam.sy = rand(-1, 1) * B.cam.shake * 0.7;
    } else { B.cam.sx = 0; B.cam.sy = 0; }
  }

  function tick(dt, realDt) {
    B.time += dt;
    // 큐 처리
    for (let i = B.queue.length - 1; i >= 0; i--) {
      if (B.time >= B.queue[i].t) { const fn = B.queue[i].fn; B.queue.splice(i, 1); try { fn(); } catch (e) {} }
    }
    if (B.timeScaleT > 0) { B.timeScaleT -= realDt; if (B.timeScaleT <= 0) B.timeScale = 1; }

    // 페이즈 전환 처리
    if (B.phase === 'intro') {
      B.introT -= realDt;
      if (B.bannerT > 0) { B.bannerT -= realDt; if (B.bannerT <= 0) el['hud-banner'].classList.remove('show'); }
      if (B.introT <= 0) {
        B.phase = 'fight';
        if (B.isBossIntro) {
          B.isBossIntro = false;
          endBossIntroOverlay();
          if (B.boss) B.boss.actionT = 1.3;
          showBanner('BOSS FIGHT', (B.boss && B.boss.cfg && B.boss.cfg.name) || 'DESTROYER', 0.9);
        }
      }
      updateCamera(dt * 0.5);
      updateFx(dt);
      return;
    }

    // HUD 문자열 타이머(배너/토스트/컷인)는 frame()에서 실시간으로 처리

    if (B.phase === 'fight') {
      B.swapCd = Math.max(0, B.swapCd - dt);
      // [INFINITY WAR] 보석 쿨다운·상태 타이머
      if (B.stoneCd) { for (const sk in B.stoneCd) { if (B.stoneCd[sk] > 0) B.stoneCd[sk] = Math.max(0, B.stoneCd[sk] - dt); } }
      if (B.enemyFreeze > 0) B.enemyFreeze = Math.max(0, B.enemyFreeze - dt);
      if (B.enemyWeaken > 0) B.enemyWeaken = Math.max(0, B.enemyWeaken - dt);
      if (B.heroTimeSlow > 0) B.heroTimeSlow = Math.max(0, B.heroTimeSlow - dt);
      if (B.heroReverseT > 0) B.heroReverseT = Math.max(0, B.heroReverseT - dt);
      if (B.rewindFx > 0) B.rewindFx = Math.max(0, B.rewindFx - dt);
      if (B.iwStatusT > 0) B.iwStatusT = Math.max(0, B.iwStatusT - dt);
      // 콤보 타이머
      if (B.comboT > 0) { B.comboT -= dt; if (B.comboT <= 0) B.combo = 0; }
      if (B.killStreakT > 0) { B.killStreakT -= dt; if (B.killStreakT <= 0) B.killStreak = 0; }
      // v3: 16종 전투 이벤트 스케줄러
      if (B.ev) evTick(dt, realDt);
      // [v4.0] 다수 적 협동 공격 스케줄러 (중반 이후)
      if (B.coop) updateCoopAttack(dt);
      else if (B.diff && B.diff.coopInterval > 0 && (B.mode === 'stage' || B.mode === 'infinity')) {
        B.coopT -= dt;
        if (B.coopT <= 0) {
          if (!triggerCoopAttack(false)) B.coopT = Math.max(3.5, B.diff.coopInterval * 0.35);
        }
      }
      // 궁극기 패시브 충전 (v2: 궁극기 충전 속도 보너스 반영)
      const actH0 = activeHero();
      const ultReg = 1 + ((actH0 && actH0.stats.mods && actH0.stats.mods.ultRegen) || 0);
      B.ult = Math.min(100, B.ult + 0.8 * dt * ultReg);

      // 영웅
      const act = activeHero();
      for (let i = 0; i < 3; i++) {
        const h = B.heroes[i];
        if (h === act) updateHero(h, (B.heroTimeSlow > 0 ? dt * 0.38 : dt));
        else {
          h.atkCd = Math.max(0, h.atkCd - dt);
          h.activeCd = Math.max(0, h.activeCd - dt);
          h.specialCd = Math.max(0, h.specialCd - dt);
          h.dodgeCd = Math.max(0, h.dodgeCd - dt);
          if (h.alive && h.hp < h.maxHp) h.hp = Math.min(h.maxHp, h.hp + h.maxHp * 0.004 * dt);
          if (h.animT < 1) h.animT += dt;
        }
      }
      // 사망 후 자동 교체
      if (!act.alive) {
        if (B.pendingSwitch > 0) {
          B.pendingSwitch -= dt;
          if (B.pendingSwitch <= 0) {
            const next = B.heroes.findIndex(function (x) { return x.alive; });
            if (next >= 0) {
              const nx = B.heroes[next]; nx.x = act.x; nx.depth = act.depth; nx.facing = act.facing;
              nx.invuln = Math.max(nx.invuln, 1.2); nx.anim = 'IDLE'; nx.animT = 0;
              B.activeIdx = next; B.swapCd = 1.0;
              addDmgText(nx.x, nx.depth, 140, nx.cfg.name + ' 투입!', nx.cfg.glow, false, 14);
              updateSkillLabels();
            }
          }
        }
      }
      // 궁극기 연출 진행
      if (B.ultAnim) {
        const u = B.ultAnim;
        u.t += realDt;
        if (!u.fired && u.t >= 0.34) {
          u.fired = true;
          executeUltPulse(u);
        }
        // 캡틴: 4연속 펄스
        if (u.heroId === 'captain' && u.fired && u.pulses < 3) {
          if (u.t >= u.nextPulse) { u.pulses++; executeUltPulse(u); u.nextPulse += 0.24; }
        }
        // 쏘르: 12연타 낙뢰 (4×3 웨이브)
        if (u.heroId === 'thor' && u.fired) {
          if (u.pulses < 3 && u.t >= u.nextPulse) { u.pulses++; executeUltPulse(u); u.nextPulse += 0.3; }
        }
        if (u.heroId === 'mymanman' && u.fired && u.pulses < 6) {
          if (u.t >= u.nextPulse) { u.pulses++; spawnSparks(activeHero().x + (u.dir * (300 + u.pulses * 180)), activeHero().depth, 60, '#bff6ff', 12, 260); u.nextPulse += 0.08; }
        }
        // v2 신규 영웅 연속 펄스
        if (u.heroId === 'hulkman' && u.fired && u.pulses < 2) {
          if (u.t >= u.nextPulse) { u.pulses++; executeUltPulse(u); u.nextPulse += 0.32; }
        }
        if (u.heroId === 'doctorstrange' && u.fired && u.pulses < 3) {
          if (u.t >= u.nextPulse) { u.pulses++; executeUltPulse(u); u.nextPulse += 0.3; }
        }
        if (u.heroId === 'visionx' && u.fired && u.pulses < 3) {
          if (u.t >= u.nextPulse) { u.pulses++; executeUltPulse(u); u.nextPulse += 0.22; }
        }
        if (u.heroId === 'irondoom' && u.fired && u.pulses < 3) {
          if (u.t >= u.nextPulse) { u.pulses++; executeUltPulse(u); u.nextPulse += 0.28; }
        }
        if (isUniHero(u.heroId) && u.fired) {
          const cfgU = DATA.HEROES_DB[u.heroId];
          const maxP = (cfgU && cfgU.ultPulses ? cfgU.ultPulses : 4) - 1;
          if (u.pulses < maxP && u.t >= u.nextPulse) { u.pulses++; executeUltPulse(u); u.nextPulse += 0.26; }
        }
        if (u.t >= u.dur) {
          B.ultAnim = null; B.cam.zoomTarget = 1; B.timeScale = 1; B.lastUltEndT = B.time;
          const h = activeHero(); if (h) { h.anim = 'IDLE'; h.animDur = 0; }
          el['ult-cutin'].classList.add('hidden');
          // ⑨ 처치 시 전용 피니시 연출
          if (B.ultKills > 0 && h) {
            addEffect({ kind: 'explosion', x: h.x, depth: h.depth, z: 60, r: 220, life: 0.55, color: '#ffd166' });
            addEffect({ kind: 'ring', x: h.x, depth: h.depth, z: 0, r: 340, life: 0.7, color: '#ffd166', big: true });
            addEffect({ kind: 'cracks', x: h.x, depth: h.depth, z: 2, r: 200, life: 1.0, color: '#ffd166' });
            flashScreen('#ffe066', 0.35); addShake(14); vibrate(3); edgeFlash('#ffe066', 1); playSfx('explosion', 80);
            evBanner('FINISH!', '필살기 피니시 — ' + B.ultKills + '킬 · 🪙 +' + (150 * B.ultKills), '#ffd166', 1.6);
            B.bonusGold += 150 * B.ultKills;
            spawnSparks(h.x, h.depth, 70, '#ffe066', 30, 460);
            if (B.ev) B.ev.totalTriggered.finish = (B.ev.totalTriggered.finish || 0) + 1;
          }
          // 필살기 종료 후 전투/보스 음악 복귀
          if (A) {
            A.duck(false);
            if (B.boss && !B.boss.dead) A.setTrack('boss', true);
            else { if (h) A.setHeroTheme(h.id); A.setTrack('battle', true); }
          }
        }
      }

      // 적 업데이트
      for (let i = B.enemies.length - 1; i >= 0; i--) {
        const e = B.enemies[i];
        updateEnemy(e, dt);
        if (e.dead && e.deadT > 0.55 && (!e.isBoss || e.random)) B.enemies.splice(i, 1);
      }
      updateBots(dt);
      updateProjectiles(dt);
      updateAreas(dt);

      // v2: 랜덤 보스 난입 이벤트 (스테이지 · 무한 웨이브)
      if (B.mode === 'stage' || B.mode === 'wave') {
        B.randBossT -= dt;
        if (B.randBossT <= 0) {
          B.randBossT = 32 + Math.random() * 14;
          const nearFinalBoss = B.mode === 'stage' && B.stage && B.stage.boss && B.nextWaveIdx >= B.waves.length;
          if (!B.boss && !nearFinalBoss && (B.kills >= 2 || B.infWave >= 1)) spawnRandomBoss();
        }
      }
      if (B.rareDropFx > 0) B.rareDropFx = Math.max(0, B.rareDropFx - dt);

      // 모드별 진행
      if (B.mode === 'stage' || B.mode === 'infinity') {
        const h = activeHero();
        const prog = h ? h.x / B.worldLen : 0;
        if (B.nextWaveIdx < B.waves.length) {
          if (prog >= B.waves[B.nextWaveIdx].at) {
            spawnWave(B.waves[B.nextWaveIdx]);
            B.nextWaveIdx++;
            showBanner('WAVE ' + B.nextWaveIdx, '', 0.65);
          }
        } else if (B.stage.boss && !B.bossSpawned && prog >= B.bossAt && !(B.boss && !B.boss.dead)) {
          B.bossSpawned = true;
          spawnBoss(B.stage.boss.hpMul || 1, B.stage.boss.atkMul || 1, B.stage.boss.type);
          beginBossIntro();
        } else {
          // 마지막 웨이브 처리 후 진행
          const alive = B.enemies.some(function (e) { return !e.dead; });
          if (!alive) {
            if (B.gateLockX != null) B.gateLockX = null;
            if (!B.stage.boss) {
              // 스테이지 클리어
              startVictory('STAGE CLEAR', B.stageId + ' ' + B.stage.name);
            }
          }
        }
        // 웨이브 클리어 시 게이트 해제
        if (B.gateLockX != null) {
          const curAlive = B.enemies.some(function (e) { return !e.dead && !e.isBoss; });
          if (!curAlive) B.gateLockX = null;
        }
        // v3: 웨이브 종료 후 보상 연출
        if (B.waveRewardArmed) {
          const anyAliveW = B.enemies.some(function (e) { return !e.dead; });
          if (!anyAliveW) { B.waveRewardArmed = false; waveRewardEvent(); }
        }
      } else if (B.mode === 'wave') {
        B.infScale += dt * 0.01;
        B.infTimer -= dt;
        const aliveCount = B.enemies.reduce(function (n, e) { return n + (e.dead ? 0 : 1); }, 0);
        if (B.infTimer <= 0 && aliveCount < 9 && B.infWave < 999) {
          spawnInfWave();
          B.infTimer = aliveCount > 0 ? 3.0 : 1.6;
        }
        if (B.waveRewardArmed && aliveCount === 0 && B.infWave > 0) { B.waveRewardArmed = false; waveRewardEvent(); }
      } else if (B.mode === 'doomsday') {
        updateDoomsday(dt);
      }
    } else if (B.phase === 'victory' || B.phase === 'bossDeath' || B.phase === 'defeat') {
      B.victoryT -= realDt;
      if (B.phase === 'bossDeath') {
        B.bossDeathT = (B.bossDeathT || 0) + realDt;
        if (B.iwCut) updateStoneCutscene(realDt);
        // 연속 폭발 + 보스 전용 붕괴 파편
        if (B.boss) {
          if (Math.random() < 0.55) {
            const bx = B.boss.x + rand(-150, 150), bd = clamp(B.boss.depth + rand(-0.12, 0.12), 0.2, 0.88);
            const bc = (B.boss.profile && B.boss.profile.coreCol) || '#ffb347';
            addEffect({ kind: 'explosion', x: bx, depth: bd, z: rand(40, 230), r: rand(55, 125), life: 0.36, color: Math.random() < 0.5 ? '#ffb347' : bc });
            spawnSparks(bx, bd, rand(60, 210), '#ffb347', 10, 300);
            if (Math.random() < 0.3) addEffect({ kind: 'bossDebris', x: bx, depth: bd, z: rand(50, 150), r: 110, life: 1.0, color: bc, count: 8 });
          }
          B.boss.x += rand(-3, 3);
        }
        addShake(B.bossDeathT < 0.7 ? 16 : 9);
      }
      // 잔여 시각효과/파티클 계속
      for (let i = B.enemies.length - 1; i >= 0; i--) {
        const e = B.enemies[i];
        if (e.dead) { e.deadT += dt; if (e.deadT > 0.55 && (!e.isBoss || e.random)) B.enemies.splice(i, 1); }
      }
      updateFx(dt);
      updateCamera(dt);
      if (B.victoryT <= 0) {
        if (B.phase === 'defeat') finishDefeat();
        else if (B.phase === 'bossDeath' && B.mode === 'doomsday') {
          if (!B.ds || !B.ds.endingStarted) {
            if (B.ds) B.ds.endingStarted = true;
            B.phase = 'finale';
            if (global.UniverseUI && global.UniverseUI.playEnding) global.UniverseUI.playEnding(function () { finishDoomsday(); });
            else finishDoomsday();
          }
        }
        else if (B.phase === 'bossDeath' && B.mode === 'infinity' && B.iwFinalPending) {
          if (!B.iwFinalStarted) {
            B.iwFinalStarted = true; B.phase = 'finale';
            if (B.iwCut) { B.iwCut = null; hideStoneCutUI(); }
            if (global.InfinityUI && global.InfinityUI.playFinalUltimate) global.InfinityUI.playFinalUltimate();
            else finishFinalSnapEvent();
          }
        } else {
          if (B.iwCut) { B.iwCut = null; hideStoneCutUI(); }
          finishVictory();
        }
      }
      return;
    }

    updateFx(dt);
    updateCamera(dt);
  }

  function startVictory(title, sub) {
    if (B.phase !== 'fight') return;
    B.phase = 'victory'; B.victoryT = 1.6; B.timeScale = 1;
    // 궁극기 중 스테이지 클리어 시: 궁극기 연출을 정리해 카메라가 승리 와이드 구도(finish)로 넘어가게 함
    if (B.ultAnim) { B.ultAnim = null; B.cam.zoomTarget = 1; if (el['ult-cutin']) el['ult-cutin'].classList.add('hidden'); }
    showBanner(title, sub || '', 1.5);
    // VICTORY CEREMONY: 승리 연출 + 보상 세레모니
    evBanner('VICTORY CEREMONY', (title || 'VICTORY') + (sub ? ' — ' + sub : ''), '#ffe066', 2.2);
    playSfx('victory'); playSfx('winFanfare', 200);
    flashScreen('#ffe6a0', 0.28); edgeFlash('#ffe066', 0.9);
    addShake(8); vibrate(3);
    const hv = activeHero();
    if (hv) {
      addEffect({ kind: 'ring', x: hv.x, depth: hv.depth, z: 0, r: 300, life: 0.8, color: '#ffe066', big: true });
      addEffect({ kind: 'legendaryDrop', x: hv.x, depth: hv.depth, z: 0, r: 90, life: 1.4, color: '#ffe066' });
      spawnSparks(hv.x, hv.depth, 70, '#ffe066', 30, 420, { up: 200 });
    }
    if (B.ev) B.ev.totalTriggered.victoryCeremony = (B.ev.totalTriggered.victoryCeremony || 0) + 1;
    if (A) { A.duck(false); A.setTrack('victory', true); }
    if (B.gateLockX != null) B.gateLockX = null;
  }

  /* ===================== 결과 ===================== */
  function elapsedSec() { return Math.max(1, Math.round((nowMs() - B.startTimeReal) / 1000)); }

  function rollItemSpec(stageNum, bonus) {
    const slot = DATA.SLOTS[Math.floor(Math.random() * DATA.SLOTS.length)].id;
    const rarity = Save.rollDropRarity(stageNum, bonus);
    const lvl = clamp(stageNum + Math.floor(Math.random() * 3) * 2, 1, 100);
    return { slot: slot, rarity: rarity, lvl: lvl };
  }

  function buildRewards(victory) {
    const st = Save.state;
    const rw = {
      mode: B.mode, stageId: B.stageId, victory: victory, time: elapsedSec(), kills: B.kills, maxCombo: B.maxCombo, wave: B.infWave,
      ultimates: B.ultUsed, dodges: B.stats.dodges, bossHits: B.bossHits, skillsUsed: B.skillsUsed,
      randomBossKills: B.randomBossKills, rareDrop: B.rareDrop,
      gold: 0, exp: 0, evo: 0, core: 0, shards: 0, items: []
    };
    if (B.mode === 'stage') {
      const num = B.stage.num;
      const chIdx = B.stage.chapter || 1;
      const absNum = (chIdx - 1) * 10 + num; // 챕터를 넘어 이어지는 절대 스테이지 번호(1~60)
      const first = !st.progress.cleared[B.stageId];
      if (victory) {
        rw.gold = B.stage.rewards.gold + (first ? Math.round((120 + num * 25) * (1 + (chIdx - 1) * 0.8)) : 0);
        rw.exp = B.stage.rewards.exp;
        rw.evo = first ? B.stage.rewards.evo : (num >= 5 ? Math.max(1, chIdx - 1) : 0);
        rw.core = B.stage.rewards.core;
        rw.shards = B.stage.rewards.shards;
        if (!first) { rw.gold = Math.round(rw.gold * 0.6); rw.exp = Math.round(rw.exp * 0.65); }
        rw.items.push(rollItemSpec(absNum, num >= 5 || chIdx > 1));
        if (first && (num === 5 || num === 10)) rw.items.push(rollItemSpec(absNum + 2, true));
      } else {
        rw.gold = 25 + absNum * 8; rw.exp = 35;
      }
    } else if (B.mode === 'boss') {
      if (victory) {
        const n = st.progress.bossClears;
        rw.gold = 520 + n * 160; rw.exp = 280 + n * 30; rw.evo = 3; rw.core = 2; rw.shards = 4;
        rw.items.push(rollItemSpec(10 + n, true));
        rw.items.push(rollItemSpec(8 + n, false));
      } else { rw.gold = 60; rw.exp = 60; }
    } else if (B.mode === 'doomsday') {
      const DS = (DATA.UNIVERSE && DATA.UNIVERSE.DOOMSDAY) || { rewards: { gold: 50000, exp: 12000, evo: 40, core: 30, shards: 50 } };
      const rb = DS.rewards;
      if (victory) {
        rw.gold = rb.gold; rw.exp = rb.exp; rw.evo = rb.evo; rw.core = rb.core; rw.shards = rb.shards;
        rw.items.push({ slot: DATA.SLOTS[Math.floor(Math.random() * DATA.SLOTS.length)].id, rarity: 'mythic', lvl: 90, enh: 0 });
        rw.items.push({ slot: 'accessory', rarity: 'mythic', lvl: 95, enh: 2 });
        rw.dsCycles = B.ds ? B.ds.cycles : 0; rw.dsTime = elapsedSec();
        rw.dsJoints = B.ds ? B.ds.jointCount : 0; rw.dsPhases = B.ds ? B.ds.phaseLog.slice() : [];
      } else {
        rw.gold = Math.round(rb.gold * 0.1); rw.exp = Math.round(rb.exp * 0.15);
      }
    } else if (B.mode === 'infinity') {
      const stg = B.stage || {};
      const rwBase = stg.rewards || { gold: 600, exp: 240, evo: 2, core: 1, shards: 4 };
      const inf = st.progress ? (st.infinity || null) : null;
      const first = !(inf && inf.cleared && inf.cleared[B.stageId]);
      if (victory) {
        rw.gold = Math.round(rwBase.gold * (first ? 1 : 0.5));
        rw.exp = Math.round(rwBase.exp * (first ? 1 : 0.6));
        rw.evo = rwBase.evo || 0; rw.core = rwBase.core || 0; rw.shards = rwBase.shards || 0;
        // 스테이지별 보상 장비 1종 (고유 등급)
        rw.items.push({ slot: DATA.SLOTS[Math.floor(Math.random() * DATA.SLOTS.length)].id, rarity: stg.itemRarity || 'rare', lvl: clamp(stg.itemLvl || 8, 1, 100), enh: 0 });
        if (first) rw.items.push({ slot: 'accessory', rarity: (stg.itemRarity || 'rare'), lvl: clamp((stg.itemLvl || 8) + 2, 1, 100), enh: 1 });
        rw.stones = (stg.rewardsList || []).slice();
        rw.iwResults = (B.iwStats && B.iwStats.stones) ? B.iwStats.stones.slice() : [];
        if (B.iwFinal) { rw.finalSnapCleared = true; rw.stones = []; rw.iwResults = []; }
      } else {
        rw.gold = Math.round(rwBase.gold * 0.15); rw.exp = Math.round(rwBase.exp * 0.2);
      }
    } else {
      const w = Math.max(0, B.infWave - (victory ? 0 : 0));
      rw.gold = 70 + w * 55; rw.exp = 40 + w * 17; rw.evo = Math.floor(w / 5); rw.core = Math.floor(w / 3); rw.shards = Math.floor(w / 2);
      if (w >= 5) rw.items.push(rollItemSpec(Math.min(15, 2 + w), w % 10 === 0));
      if (w >= 12) rw.items.push(rollItemSpec(Math.min(20, w), true));
    }
    // v2: 콤보·궁극기 연쇄·랜덤 보스 보너스 골드
    if (B.bonusGold) rw.gold += (victory || B.mode === 'wave') ? B.bonusGold : Math.round(B.bonusGold * 0.5);
    // v3: LEGENDARY DROP 이벤트 — 전설 등급 장비 확정 지급
    if (B.legendaryDrop) {
      const slotL = DATA.SLOTS[Math.floor(Math.random() * DATA.SLOTS.length)].id;
      rw.items.push({ slot: slotL, rarity: 'legendary', lvl: clamp((B.stage ? ((B.stage.chapter || 1) - 1) * 10 + B.stage.num : 8) + 4 + Math.floor(Math.random() * 4), 1, 100) });
    }
    // v2: 희귀 아이템 드롭 연출분 실제 지급
    if (B.rareDrop) {
      const roll = Math.random();
      const rarity = roll < 0.10 ? 'mythic' : roll < 0.45 ? 'legendary' : 'epic';
      const slot = DATA.SLOTS[Math.floor(Math.random() * DATA.SLOTS.length)].id;
      rw.items.push({ slot: slot, rarity: rarity, lvl: clamp((B.stage ? ((B.stage.chapter || 1) - 1) * 10 + B.stage.num : 5) + 2 + Math.floor(Math.random() * 4), 1, 100) });
    }
    return rw;
  }

  function finishVictory() {
    if (B.resultShown) return;
    B.resultShown = true;
    B.phase = 'result';
    const rw = buildRewards(true);
    const res = Save.applyBattleRewards(rw);
    showResult(true, res, rw);
  }

  // INFINITY EVENT — THE FINAL SNAP 최종 결전 완료 처리 (InfinityUI 엔딩 컷신에서 호출)
  function finishFinalSnapEvent() {
    if (B.resultShown) return { ok: true, already: true };
    B.resultShown = true;
    B.phase = 'result';
    const rw = buildRewards(true);
    rw.finalSnapCleared = true;
    const res = Save.applyBattleRewards(rw);
    return { ok: true, res: res, rw: rw };
  }

  function finishDefeat() {
    if (B.resultShown) return;
    B.resultShown = true;
    B.phase = 'result';
    const rw = buildRewards(B.mode === 'wave');
    const res = Save.applyBattleRewards(rw);
    showResult(B.mode === 'wave', res, rw);
  }

  function showResult(win, res, rw) {
    const st = Save.state;
    const overlay = el['battle-overlay'];
    const timeStr = elapsedSec() + '초';
    let title = win ? 'VICTORY' : 'DEFEAT';
    let sub = '';
    if (B.mode === 'stage') { sub = (win ? '스테이지 클리어 — ' : '작전 실패 — ') + B.stageId + ' ' + B.stage.name; }
    else if (B.mode === 'infinity') { sub = (win ? (B.iwFinal ? 'THE FINAL SNAP — 최종 결전 완료' : ('STAGE ' + B.stage.num + ' 클리어 — ')) : '작전 실패 — ') + (B.stage.title || B.stage.name || ''); }
    else if (B.mode === 'boss') { sub = win ? 'DESTROYER 격파!' : '보스 도전 실패'; }
    else if (B.mode === 'doomsday') { sub = win ? 'DOOMSDAY — 최후의 결전 완료 · FINAL DOOM 격파!' : '작전 실패 — FINAL DOOM'; }
    else { title = 'WAVE ' + B.infWave; sub = '무한 웨이브 종료'; }

    let html = '';
    html += '<div class="result-panel ' + (win ? 'win' : 'lose') + '">';
    html += '<div class="result-title ' + (win ? 'win' : 'lose') + '">' + title + '</div>';
    html += '<div class="result-sub">' + sub + '</div>';
    if (win) html += '<div class="victory-ceremony-badge">🏆 VICTORY CEREMONY · 보상 세레모니' + (B.legendaryDrop ? ' · ⭐ LEGENDARY DROP' : '') + '</div>';
    if (B.mode === 'boss' && win) html += '<div class="boss-result-badge">💀 BOSS DEFEATED — DESTROYER</div>';
    if (B.mode === 'infinity' && win) html += '<div class="boss-result-badge iw">💎 ' + ((B.stage.boss && DATA.INFINITY.BOSSES[B.stage.boss.type]) ? DATA.INFINITY.BOSSES[B.stage.boss.type].name : 'BOSS') + ' 격파 — ' + (B.stage.title || '') + '</div>';
    if (B.mode === 'doomsday' && win) html += '<div class="boss-result-badge" style="border-color:rgba(125,255,176,.6);color:#b8ffda;background:rgba(125,255,176,.12)">👑 FINAL DOOM 격파 — CYCLE ' + (rw.dsCycles || 0) + ' · ' + timeStr + '</div>';
    html += '<div class="result-stats">';
    html += '<div class="result-stat"><span>처치 수</span><b>' + rw.kills + '</b></div>';
    html += '<div class="result-stat"><span>최대 콤보</span><b>' + rw.maxCombo + '</b></div>';
    html += '<div class="result-stat"><span>' + (B.mode === 'wave' ? '도달 웨이브' : '소요 시간') + '</span><b>' + (B.mode === 'wave' ? B.infWave : timeStr) + '</b></div>';
    html += '</div>';

    // 보상
    html += '<div class="result-sec"><h4>획득 보상</h4><div class="reward-grid">';
    html += '<div class="reward-cell"><span>🪙 골드</span><b>+' + res.gold.toLocaleString() + '</b></div>';
    html += '<div class="reward-cell"><span>✨ 경험치 (전원)</span><b>+' + res.exp + '</b></div>';
    if (res.evo) html += '<div class="reward-cell"><span>🔮 진화석</span><b>+' + res.evo + '</b></div>';
    if (res.core) html += '<div class="reward-cell"><span>⬡ 스킬 코어</span><b>+' + res.core + '</b></div>';
    if (res.shards) html += '<div class="reward-cell"><span>🧩 영웅 조각 (각)</span><b>+' + res.shards + '</b></div>';
    html += '</div></div>';

    // [INFINITY WAR] 획득한 인피니티 보석
    if (B.mode === 'infinity' && win && rw.iwResults && rw.iwResults.length) {
      html += '<div class="result-sec"><h4>인피니티 보석</h4><div class="stone-result-row">';
      rw.iwResults.forEach(function (r) {
        const SS = DATA.INFINITY.STONES[r.id]; if (!SS) return;
        html += '<div class="stone-result ' + (r.added ? 'new' : 'dup') + '" style="--c:' + SS.color + ';--cg:' + SS.glow + ';--cr:' + SS.rgb + '">' +
          '<span class="sr-ico">' + SS.icon + '</span><div class="sr-txt"><b>' + SS.name + '</b><small>' + (r.added ? '✨ ' + SS.kor + ' 획득 — 컬렉션·인벤토리 영구 등록' : '이미 보유 중 — 중복 등록 방지') + '</small></div></div>';
      });
      html += '</div></div>';
    }

    if (res.items && res.items.length) {
      html += '<div class="result-sec"><h4>획득 장비</h4>';
      res.items.forEach(function (it) {
        const r = DATA.RARITIES[it.rarity];
        html += '<div class="reward-item"><span style="width:30px;height:30px;border-radius:8px;display:grid;place-items:center;background:rgba(255,255,255,.07);font-size:15px">' + DATA.SLOT_MAP[it.slot].icon + '</span>' +
          '<div><div class="ri-name" style="color:' + r.color + '">' + Save.itemDisplayName(it) + '</div><div class="ri-stat">' + DATA.SLOT_MAP[it.slot].name + ' · ' + Save.itemStatText(it) + '</div></div>' +
          '<span class="ri-new">NEW</span></div>';
      });
      html += '</div>';
    }

    if (res.levelUps && res.levelUps.length) {
      html += '<div class="result-sec"><h4>레벨 업!</h4><div class="levelup-list">';
      res.levelUps.forEach(function (u) { html += '<span class="levelup-chip">' + u.name + ' → Lv.' + u.level + '</span>'; });
      html += '</div></div>';
    }
    if (res.unlockedChapter) html += '<div class="unlock-note">🔓 CHAPTER ' + res.unlockedChapter + ' 개방! — 스테이지 ' + res.unlockedChapter + '-1 도전 가능</div>';
    if (res.unlockedStageId) html += '<div class="unlock-note">🔓 스테이지 ' + res.unlockedStageId + ' 해금!</div>';
    if (res.unlockedInfinity) html += '<div class="unlock-note iw">💎 STAGE ' + res.unlockedInfinity.replace('iw-', '') + ' 개방! — 인피니티 워에서 도전 가능</div>';
    if (res.stoneReward && res.stoneReward.id && DATA.INFINITY && DATA.INFINITY.STONES[res.stoneReward.id]) { const SS = DATA.INFINITY.STONES[res.stoneReward.id]; html += '<div class="unlock-note iw">💎 ' + SS.name + ' ' + (res.stoneReward.added ? '획득! — 스톤 능력 「' + SS.abilityName + '」 해금' : '이미 보유 중') + '</div>'; }
    if (res.joinedHeroes && res.joinedHeroes.length) html += '<div class="unlock-note iw">🦸 신규 영웅 합류 — ' + res.joinedHeroes.map(function (h) { return h.name; }).join(' · ') + '</div>';
    if (res.partUnlocked) { const PP = DATA.UNIVERSE && DATA.UNIVERSE.PART_BY_NUM && DATA.UNIVERSE.PART_BY_NUM[res.partUnlocked]; html += '<div class="unlock-note iw">🌌 ' + (PP ? (PP.title + ' · ' + PP.subtitle + ' 개방! — ' + PP.name) : ('PART ' + res.partUnlocked + ' 개방!')) + '</div>'; }
    if (res.doomsdayOpened) html += '<div class="unlock-note iw">👑 PART 4 DOOMSDAY — FINAL EVENT 개방! 전 영웅이 집결하라!</div>';
    if (res.doomsdayCleared) html += '<div class="unlock-note iw">🏆 HEROES UNIVERSE CAMPAIGN COMPLETE — DOOMSDAY 클리어! (CYCLE ' + (res.dsCycles != null ? res.dsCycles : '-') + ')</div>';
    if (res.finalSnapOpened) html += '<div class="unlock-note iw">🌌 INFINITY EVENT — THE FINAL SNAP 개방! 6보석이 모두 모였다!</div>';
    if (res.eventCleared) html += '<div class="unlock-note iw">🏆 INFINITY EVENT COMPLETE — THE FINAL SNAP 클리어!</div>';
    if (res.newBest) html += '<div class="unlock-note">🏆 신기록! ' + res.newBest + '</div>';
    if (res.rareDrop) html += '<div class="unlock-note rare">✨ 희귀 아이템 드롭! 희귀 등급 이상 장비 획득</div>';
    if (rw.randomBossKills) html += '<div class="unlock-note">⚔ 랜덤 보스 ' + rw.randomBossKills + '기 격파 보너스 포함!</div>';
    if (res.missionsDone && res.missionsDone.length) {
      html += '<div class="result-sec"><h4>일일 미션 완료</h4><div class="levelup-list">';
      res.missionsDone.forEach(function (m) { html += '<span class="levelup-chip mission-chip">📋 ' + m.name + ' — 보상 수령 가능</span>'; });
      html += '</div></div>';
    }
    if (res.achievements && res.achievements.length) {
      html += '<div class="result-sec"><h4>업적 달성!</h4><div class="levelup-list">';
      res.achievements.forEach(function (a) { html += '<span class="levelup-chip ach-chip">🏆 ' + a.name + ' — ' + a.desc + '</span>'; });
      html += '</div></div>';
    }
    if (!win && B.mode !== 'wave') html += '<div class="result-sub" style="margin-top:8px">장비 강화·레벨업 후 다시 도전해 보세요.</div>';

    html += '<div class="result-actions">';
    if (win && B.mode === 'stage') {
      const nextId = Save.nextStageId(B.stageId);
      const canNext = !!nextId && Save.isStageUnlocked(nextId);
      if (canNext) html += '<button class="btn primary" data-r="next">다음 스테이지 (' + nextId + ') ▶</button>';
    }
    if (win && B.mode === 'infinity' && !B.iwFinal) {
      const num = B.stage.num || 0;
      const nxt = 'iw-' + (num + 1);
      if (DATA.INFINITY.STAGE_MAP[nxt] && Save.isInfinityStageUnlocked && Save.isInfinityStageUnlocked(nxt)) {
        html += '<button class="btn primary" data-r="next">다음 스테이지 (STAGE ' + (num + 1) + ') ▶</button>';
      }
    }
    if (B.mode === 'infinity' && win && !B.iwFinal && Save.isFinalSnapUnlocked && Save.isFinalSnapUnlocked()) {
      html += '<button class="btn gold iw-finalsnap" data-r="finalsnap">🌌 INFINITY EVENT — THE FINAL SNAP ▶</button>';
    }
    html += '<button class="btn ghost" data-r="retry">다시 도전</button>';
    html += '<button class="btn ghost" data-r="menu">메인 메뉴</button>';
    html += '</div></div>';

    overlay.innerHTML = html;
    overlay.classList.remove('hidden');
    overlay.querySelectorAll('[data-r]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        playSfx('confirm');
        const r = btn.dataset.r;
        overlay.classList.add('hidden');
        overlay.innerHTML = '';
        if (r === 'next') {
          if (B.mode === 'infinity') {
            const nid = 'iw-' + ((B.stage.num || 0) + 1);
            if (DATA.INFINITY.STAGE_MAP[nid] && Save.isInfinityStageUnlocked(nid)) start({ mode: 'infinity', stageId: nid });
            else { stop(); if (global.UI) { global.UI.showScreen('infinity'); } }
          } else {
            const nid = Save.nextStageId(B.stageId);
            if (nid && Save.isStageUnlocked(nid) && DATA.STAGES_DB[nid]) start({ mode: 'stage', stageId: nid });
            else { stop(); if (global.UI) { global.UI.showScreen('menu'); global.UI.refresh(); } }
          }
        } else if (r === 'retry') {
          start({ mode: B.mode, stageId: B.stageId });
        } else if (r === 'finalsnap') {
          const mode = B.mode, sid = B.stageId;
          stop();
          if (global.UI) global.UI.showScreen('infinity');
          if (global.InfinityUI && global.InfinityUI.startFinalEvent) setTimeout(function () { global.InfinityUI.startFinalEvent(); }, 60);
        } else {
          stop();
          if (global.UI) { global.UI.showScreen(B.mode === 'infinity' ? 'infinity' : 'menu'); global.UI.refresh(); }
        }
      });
    });
    playSfx(win ? 'victory' : 'defeat');
    if (res.achievements && res.achievements.length) setTimeout(function () { playSfx('achievement'); }, 500);
    else if (res.missionsDone && res.missionsDone.length) setTimeout(function () { playSfx('mission'); }, 500);
  }

  function pause(auto) {
    if (!B.active || B.paused || B.phase === 'result' || B.phase === 'victory' || B.phase === 'defeat' || B.phase === 'bossDeath') {
      if (!auto) return;
    }
    if (!B.active || B.phase === 'result') return;
    B.paused = true;
    B.keys = {}; B.holdAttack = false; B.joy.active = false; B.joy.x = 0; B.joy.y = 0;
    if (el['joy-knob']) el['joy-knob'].style.transform = 'translate(0px,0px)';
    const overlay = el['battle-overlay'];
    overlay.innerHTML = '<div class="result-panel pause-panel"><h3>일시정지</h3>' +
      '<p class="muted">' + (B.mode === 'doomsday' ? 'DOOMSDAY — FINAL DOOM' : (B.stage ? B.stageId + ' ' + B.stage.name : (B.mode === 'boss' ? '보스 도전 — DESTROYER' : '무한 웨이브'))) + '</p>' +
      '<button class="btn primary" data-p="resume">계속하기</button>' +
      '<button class="btn ghost" data-p="restart">다시 시작</button>' +
      '<button class="btn danger" data-p="quit">전투 포기 (메인 메뉴)</button></div>';
    overlay.classList.remove('hidden');
    overlay.querySelectorAll('[data-p]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        playSfx('click');
        const p = btn.dataset.p;
        overlay.classList.add('hidden'); overlay.innerHTML = '';
        if (p === 'resume') { B.paused = false; B.lastT = 0; }
        else if (p === 'restart') { B.paused = false; start({ mode: B.mode, stageId: B.stageId }); }
        else { B.paused = false; stop(); if (global.UI) { global.UI.showScreen('menu'); global.UI.refresh(); } }
      });
    });
    playSfx('click');
  }

  function resume() { if (B.paused) { B.paused = false; el['battle-overlay'].classList.add('hidden'); el['battle-overlay'].innerHTML = ''; B.lastT = 0; } }

  /* ===================== 메인 루프 ===================== */
  function frame(now) {
    if (!B.active) { B.raf = null; return; }
    B.raf = requestAnimationFrame(frame);
    if (!B.lastT) B.lastT = now;
    let realDt = (now - B.lastT) / 1000;
    B.lastT = now;
    if (!isFinite(realDt) || realDt <= 0) realDt = 0.016;
    if (realDt > 0.05) realDt = 0.05;
    B.lastRealDt = realDt;
    // HUD 배너·컷인 실시간 타이머 (히트스톱 중에도 흐름)
    if (B.bannerT > 0) { B.bannerT -= realDt; if (B.bannerT <= 0) el['hud-banner'].classList.remove('show'); }
    if (B.phaseToastT > 0) { B.phaseToastT -= realDt; if (B.phaseToastT <= 0) el['hud-phase-toast'].classList.remove('show'); }
    if (B.cutinT > 0) { B.cutinT -= realDt; if (B.cutinT <= 0) el['ult-cutin'].classList.add('hidden'); }
    if (B.evBannerT > 0) { B.evBannerT -= realDt; if (B.evBannerT <= 0 && el['hud-event-banner']) el['hud-event-banner'].classList.remove('show'); }
    if (B.flashA > 0) { B.flashA = Math.max(0, B.flashA - realDt * 2.4); el['battle-flash'].style.opacity = String(Math.min(0.85, B.flashA)); }
    if (B.edgeT > 0) { B.edgeT -= realDt; if (B.edgeT <= 0 && el['battle-edge']) el['battle-edge'].classList.remove('on'); }
    if (B.paused) { render(); return; }
    if (B.hitstop > 0) {
      B.hitstop -= realDt;
      // 히트스톱 중에도 카메라 흔들림/플래시는 갱신
      if (B.cam.shake > 0) { B.cam.shake = Math.max(0, B.cam.shake - realDt * 46); B.cam.sx = rand(-1, 1) * B.cam.shake; B.cam.sy = rand(-1, 1) * B.cam.shake * 0.7; }
      if (B.flashA > 0) { B.flashA = Math.max(0, B.flashA - realDt * 2.2); el['battle-flash'].style.opacity = String(Math.min(0.9, B.flashA)); }
      render(); updateHUD();
      return;
    }
    const dt = realDt * B.timeScale;
    tick(dt, realDt);
    render();
    updateHUD();
  }

  /* ===================== HUD ===================== */
  const _hudCache = {};
  function setText(node, v) { if (!node) return; if (node._v !== v) { node._v = v; node.textContent = v; } }
  function setWidth(node, pct) { const v = Math.round(pct * 10) / 10; if (!node) return; if (node._w !== v) { node._w = v; node.style.width = v + '%'; } }
  function setClass(node, cls, on) { if (!node) return; if (node.classList.contains(cls) !== !!on) node.classList.toggle(cls, !!on); }

  function updateHUD() {
    const h = activeHero();
    if (!h) return;
    if (Save.state) {
      const g = Save.state.currencies.gold;
      setText(el['hud-gold-val'], String(g).replace(/\B(?=(\d{3})+(?!\d))/g, ','));
    }
    // 진행률
    let prog = 0;
    if (B.mode === 'stage' || B.mode === 'infinity') prog = clamp((h.x || 0) / B.worldLen, 0, 1);
    else if (B.mode === 'wave') prog = 0;
    else prog = 1;
    setWidth(el['hud-progress-fill'], prog * 100);
    setText(el['hud-progress-label'], B.mode === 'boss' ? 'BOSS' : B.mode === 'doomsday' ? 'FINAL' : B.mode === 'wave' ? '∞' : Math.round(prog * 100) + '%');
    if (B.mode === 'doomsday' && B.ds) {
      setWidth(el['union-gauge'], B.ds.joint);
      const uReady = B.ds.joint >= 99.5 && B.phase === 'fight';
      setClass(el['btn-union'], 'ready', uReady);
      setText(el['union-cd'], uReady ? '' : Math.floor(B.ds.joint) + '%');
      setClass(el['union-cd'], 'show', !uReady);
      if (el['hud-ds-cycle']) {
        const cycTxt = 'CYCLE ' + (B.ds.cycles || 0) + ' · JOINT ' + Math.floor(B.ds.joint) + '% · 참전 ' + B.ds.total + '명';
        if (el['hud-ds-cycle'].textContent !== cycTxt) el['hud-ds-cycle'].textContent = cycTxt;
      }
    }

    // 팀 체력
    let hp = 0, mx = 0;
    B.heroes.forEach(function (x) { hp += Math.max(0, x.hp); mx += x.maxHp; });
    const pct = mx > 0 ? clamp(hp / mx, 0, 1) : 0;
    setWidth(el['hud-teamhp-fill'], pct * 100);
    setWidth(el['hud-teamhp-lag'], pct * 100);
    setText(el['hud-teamhp-text'], Math.round(hp) + ' / ' + Math.round(mx));
    setClass(el['hud-teamhp-fill'], 'low', pct < 0.3);

    // 보스
    if (B.boss && (!B.boss.dead || B.phase === 'bossDeath')) {
      setClass(el['boss-bar'], 'hidden', B.phase === 'intro');
      const bp = clamp(B.boss.hp / B.boss.maxHp, 0, 1);
      setWidth(el['boss-hp-fill'], bp * 100);
      setText(el['boss-name'], (B.boss.cfg.name || 'DESTROYER') + (B.boss.random ? ' · 난입' : '') + ((B.boss.cfg.iw && B.boss.phase2) ? ' · 2차 페이즈 변신' : (B.boss.enraged ? ' · 광폭화' : '')));
      setText(el['boss-phase-label'], 'PHASE ' + B.boss.phase + ' / ' + (B.boss.phaseCount || ((B.boss.cuts && B.boss.cuts.length) ? B.boss.cuts.length + 1 : 4)));
    } else if (B.phase !== 'intro') {
      setClass(el['boss-bar'], 'hidden', true);
    }

    // 스킬 버튼 쿨다운
    setText(el['active-cd'], h.activeCd > 0.05 ? h.activeCd.toFixed(1) : '');
    setClass(el['active-cd'], 'show', h.activeCd > 0.05);
    setText(el['special-cd'], h.specialCd > 0.05 ? h.specialCd.toFixed(1) : '');
    setClass(el['special-cd'], 'show', h.specialCd > 0.05);
    if (el['skill3-cd']) { setText(el['skill3-cd'], h.skill3Cd > 0.05 ? h.skill3Cd.toFixed(1) : ''); setClass(el['skill3-cd'], 'show', h.skill3Cd > 0.05); }
    setText(el['dodge-cd'], h.dodgeCd > 0.05 ? h.dodgeCd.toFixed(1) : '');
    setClass(el['dodge-cd'], 'show', h.dodgeCd > 0.05);
    // v2: 영웅별 차별화 HUD 게이지
    updateHeroGauge(h);

    // 궁극기 게이지
    setWidth(el['ult-gauge'], B.ult);
    const ready = B.ult >= 99.5 && !B.ultAnim && h.alive;
    setClass(el['btn-ult'], 'ready', ready);
    if (B.ultAnim) { setText(el['ult-cd'], '시전'); setClass(el['ult-cd'], 'show', true); }
    else if (ready) { setText(el['ult-cd'], ''); setClass(el['ult-cd'], 'show', false); }
    else { setText(el['ult-cd'], Math.floor(B.ult) + '%'); setClass(el['ult-cd'], 'show', true); }

    // 콤보
    if (B.combo >= 2 && B.comboT > 0) {
      setClass(el['hud-combo'], 'show', true);
      setText(el['hud-combo-num'], B.combo);
    } else setClass(el['hud-combo'], 'show', false);

    // v3: 이벤트 상태 칩 · 킬스트릭 · 필살기 충전 완료 펄스
    const ev = B.ev;
    if (ev) {
      setClass(el['hud-rage-chip'], 'hidden', !(ev.rageT > 0));
      if (ev.rageT > 0) setText(el['rage-chip-t'], ev.rageT.toFixed(1) + 's');
      setClass(el['hud-survival-chip'], 'hidden', !ev.survival);
      if (ev.survival) setText(el['survival-chip-t'], Math.max(0, ev.survival.t).toFixed(1) + 's');
      setClass(el['hud-support-chip'], 'hidden', !ev.support);
      if (ev.support) setText(el['support-chip-t'], ev.support.got + '/' + ev.support.need + ' · ' + Math.max(0, ev.support.t).toFixed(0) + 's');
    }
    if (B.killStreak >= 3 && B.killStreakT > 0) { setClass(el['hud-killstreak'], 'show', true); setText(el['hud-killstreak'], 'KILL STREAK ×' + B.killStreak); }
    else setClass(el['hud-killstreak'], 'show', false);
    setClass(el['btn-ult'], 'pulse', ready);

    // 교체 바
    const btns = el['swap-bar'].children;
    for (let i = 0; i < btns.length; i++) {
      const btn = btns[i], bh = B.heroes[i];
      if (!bh) continue;
      setClass(btn, 'active', i === B.activeIdx);
      setClass(btn, 'dead', !bh.alive);
      const hpPct = clamp(bh.hp / bh.maxHp, 0, 1) * 100;
      const bar = btn.querySelector('.sb-hp i');
      if (bar && bar._w !== Math.round(hpPct)) { bar.style.width = hpPct + '%'; bar._w = Math.round(hpPct); bar.style.background = hpPct < 30 ? '#ff5c7a' : hpPct < 60 ? '#ffd166' : '#4ade80'; }
      const cdEl = btn.querySelector('.sb-cd');
      if (cdEl) {
        const showCd = i !== B.activeIdx && B.swapCd > 0.05;
        setClass(cdEl, 'show', showCd);
        if (showCd) setText(cdEl, B.swapCd.toFixed(1));
      }
    }
    const hc = h.activeCd, hs = h.specialCd;
    setClass(el['btn-active'], 'cooling', hc > 0.05);
    updateStoneBarUI();
    updateIwStatusUI();
  }

  function updateStoneBarUI() {
    const bar = el['stone-bar']; if (!bar) return;
    const IW = DATA.INFINITY; if (!IW) return;
    for (let i = 0; i < bar.children.length; i++) {
      const b = bar.children[i]; const id = b.dataset.stone; if (!id) continue;
      const own = Save.hasStone ? Save.hasStone(id) : false;
      const cd = (B.stoneCd && B.stoneCd[id]) || 0;
      const cls = 'stone-btn' + (own ? (cd > 0.05 ? ' cooling' : ' ready') : ' locked');
      if (b._cls !== cls) { b._cls = cls; b.className = cls; }
      const cel = b.querySelector('.stb-cd');
      if (cel) { const txt = !own ? '🔒' : (cd > 0.05 ? Math.ceil(cd) + 's' : ''); if (cel._t !== txt) { cel._t = txt; cel.textContent = txt; } }
    }
  }

  function updateIwStatusUI() {
    const box = el['hud-iw-status']; if (!box) return;
    const parts = [];
    if (B.enemyFreeze > 0) parts.push('<span class="iws-chip freeze">⏸ 적 정지 ' + B.enemyFreeze.toFixed(1) + 's</span>');
    if (B.enemyWeaken > 0) parts.push('<span class="iws-chip weaken">🌀 약화·혼란 ' + B.enemyWeaken.toFixed(1) + 's</span>');
    if (B.heroTimeSlow > 0) parts.push('<span class="iws-chip slow">⏳ 시간 정지 ' + B.heroTimeSlow.toFixed(1) + 's</span>');
    if (B.heroReverseT > 0) parts.push('<span class="iws-chip reverse">↔ 패턴 역전 ' + B.heroReverseT.toFixed(1) + 's</span>');
    if (B.boss && !B.boss.dead && B.boss.subjugateT > 0) parts.push('<span class="iws-chip mind">◆ 제압 ' + B.boss.subjugateT.toFixed(1) + 's</span>');
    const html = parts.join('');
    if (box._html !== html) { box._html = html; box.innerHTML = html; }
    const ov = el['iw-status-overlay'];
    if (ov) {
      const on = B.heroTimeSlow > 0 || B.enemyFreeze > 0 || B.heroReverseT > 0;
      setClass(ov, 'on', on);
      if (on) setText(el['iw-status-text'], B.heroTimeSlow > 0 ? 'TIME STOP — 시간 정지' : (B.enemyFreeze > 0 ? 'TIME FREEZE — 적 정지' : 'PATTERN REVERSAL — 패턴 역전'));
    }
  }

  function updateHeroGauge(h) {
    const box = el['hud-hero-gauge'];
    if (!box) return;
    const gt = h.cfg.gaugeType || 'ult';
    if (gt === 'ult') { setClass(box, 'hidden', true); return; }
    setClass(box, 'hidden', false);
    const clsMap = { rage: 'g-rage', arrow: 'g-arrow', mystic: 'g-arrow', shield: 'g-shield', mana: 'g-mana' };
    Object.keys(clsMap).forEach(function (k) { box.classList.toggle(clsMap[k], gt === k); });
    if (gt === 'rage') {
      setWidth(el['hg-fill'], h.enrageT > 0 ? 100 : clamp((h.rage || 0) / 100, 0, 1) * 100);
      setText(el['hg-label'], h.enrageT > 0 ? '분노 폭발! ' + h.enrageT.toFixed(1) + 's' : '분노 게이지 · 분노 폭발');
      setText(el['hg-val'], h.enrageT > 0 ? 'MAX' : Math.floor(h.rage || 0) + '%');
      setClass(el['hg-fill'], 'enraged', h.enrageT > 0);
      if (el['hg-pips']) el['hg-pips'].innerHTML = '';
    } else if (gt === 'arrow') {
      const names = ['일반', '폭발', '전기', '다중'];
      setText(el['hg-label'], '화살 모드: ' + names[h.arrowMode || 0] + ' · 탭 전환');
      setText(el['hg-val'], '연속 x' + (h.hitStreak || 0));
      setWidth(el['hg-fill'], Math.min(100, (h.hitStreak || 0) / 15 * 100));
      setClass(el['hg-fill'], 'enraged', false);
      if (el['hg-pips']) {
        const html = [0, 1, 2, 3].map(function (i) { return '<i class="' + (i === (h.arrowMode || 0) ? 'on' : '') + '"></i>'; }).join('');
        if (el['hg-pips']._html !== html) { el['hg-pips']._html = html; el['hg-pips'].innerHTML = html; }
      }
    } else if (gt === 'mystic') {
      // 닥터 스트레인지: 미스틱 실드가 있으면 보호막 게이지, 없으면 비전 집중(연속 명중) 게이지
      const streak = h.hitStreak || 0;
      if (h.shield > 0) {
        setText(el['hg-label'], '미스틱 실드 (적 공격 차단)');
        setText(el['hg-val'], Math.round(h.shield));
        setWidth(el['hg-fill'], clamp(h.shield / (h.shieldMax || 1), 0, 1) * 100);
        setClass(el['hg-fill'], 'enraged', true);
      } else {
        setText(el['hg-label'], '비전 집중 — 연속 명중 피해 증가');
        setText(el['hg-val'], '연속 x' + streak);
        setWidth(el['hg-fill'], Math.min(100, streak / 15 * 100));
        setClass(el['hg-fill'], 'enraged', false);
      }
      if (el['hg-pips']) el['hg-pips'].innerHTML = '';
    } else if (gt === 'shield') {
      const max = h.shieldMax || 1;
      setText(el['hg-label'], (h.phaseEmp > 0 ? '위상 강화 +40% · ' : '') + '에너지 보호막');
      setText(el['hg-val'], h.shield > 0 ? Math.round(h.shield) : (h.shieldT > 0 ? '0' : '대기'));
      setWidth(el['hg-fill'], h.shield > 0 ? clamp(h.shield / max, 0, 1) * 100 : 0);
      setClass(el['hg-fill'], 'enraged', false);
      if (el['hg-pips']) el['hg-pips'].innerHTML = '';
    } else if (gt === 'mana') {
      const m = clamp(h.mana == null ? 100 : h.mana, 0, 100);
      setWidth(el['hg-fill'], m);
      setText(el['hg-label'], '마력 (스킬 피해 +' + Math.round(m * 0.25) + '%)' + (h.shield > 0 ? ' · 보호막 ' + Math.round(h.shield) : ''));
      setText(el['hg-val'], Math.round(m) + '%');
      setClass(el['hg-fill'], 'enraged', false);
      if (el['hg-pips']) el['hg-pips'].innerHTML = '';
    }
  }

  /* ===================== 렌더링 ===================== */
  function render() {
    // v3: Three.js 3D 전투 캔버스(WebGL) 우선 — 실패 시 아래 2D 캔버스 폴백 유지
    if (B.use3d && global.Battle3D) {
      try {
        if (global.Battle3D.render(B, B.lastRealDt || 0.016)) return;
      } catch (e) {
        B.use3d = false;
        if (el['battle3d-canvas']) el['battle3d-canvas'].style.display = 'none';
        if (canvas) canvas.style.display = 'block';
      }
    }
    if (!ctx) return;
    const W = B.W, H = B.H;
    ctx.save();
    ctx.translate(B.cam.sx || 0, B.cam.sy || 0);
    drawBackground(ctx);

    // 1) 바닥 데칼(텔레그래프) + 그림자
    drawAreas(ctx, true);
    drawShadows(ctx);

    // 2) 정렬된 엔티티 (깊이순)
    const list = [];
    for (let i = 0; i < B.enemies.length; i++) {
      const e = B.enemies[i];
      if (e.isBoss) continue;
      list.push({ kind: 'enemy', e: e, depth: e.depth });
    }
    if (B.boss && (!B.boss.dead || B.boss.deadT < 2.5)) list.push({ kind: 'boss', e: B.boss, depth: B.boss.depth });
    for (let i = 0; i < B.bots.length; i++) list.push({ kind: 'bot', b: B.bots[i], depth: B.bots[i].depth });
    const h = activeHero();
    if (h) list.push({ kind: 'hero', h: h, depth: h.depth + 0.02 });
    list.sort(function (a, b) { return a.depth - b.depth; });

    for (let i = 0; i < list.length; i++) {
      const it = list[i];
      if (it.kind === 'hero') drawHero(ctx, it.h);
      else if (it.kind === 'boss') drawBoss(ctx, it.e);
      else if (it.kind === 'bot') drawBot(ctx, it.b);
      else drawEnemy(ctx, it.e);
    }

    // 2.5) v2: 3D 조명 — 영웅 주변 동적 스포트라이트
    if (h && h.alive) {
      const hp = worldToScreen(h.x, h.depth, 0);
      const sr = (h.id === 'irondoom' || h.id === 'hulkman' ? 210 : 180) * hp.s;
      const sg = ctx.createRadialGradient(hp.x, hp.y, 4, hp.x, hp.y, sr);
      sg.addColorStop(0, hexA(h.cfg.glow || '#7fe3ff', 0.20)); sg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = sg;
      ctx.beginPath(); ctx.ellipse(hp.x, hp.y, sr, sr * 0.34, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // 3) 장판 이펙트(트리거 후) + 투사체 + 이펙트 + 데미지 숫자 + 파티클
    drawAreas(ctx, false);
    drawProjectiles(ctx);
    drawEffects(ctx);
    drawParticles(ctx);
    drawDmgTexts(ctx);
    ctx.restore();

    // 4) 화면 후처리 (저체력 경고 비네트)
    drawOverlay(ctx);
  }

  function chapterTheme() {
    const TH = DATA.CHAPTER_THEMES || {};
    if (B.iwTheme && TH[B.iwTheme]) return TH[B.iwTheme];
    return TH[B.chapter] || TH[1] || {
      sky: ['#050916', '#141a38', '#3d1f3a', '#6a2f2a'], moonRGB: '255,90,60', moonSolid: 'rgba(255,150,120,0.5)',
      skyFar: '#0b1228', winFar: 'rgba(255,190,120,0.35)', skyMid: '#111a30', winMid: 'rgba(255,210,120,0.55)',
      skyNear: '#0a0f1d', winNear: 'rgba(120,200,255,0.45)', floor: ['#232b3d', '#151b2b', '#070a12'],
      horizonRGB: '255,90,70', grid: 'rgba(110,190,255,0.10)', refl: ['rgba(90,160,255,0.10)', 'rgba(255,120,80,0.05)'],
      beamRGB: '255,130,90', beamA: 0.10, fg: '#03060d', fgWin: 'rgba(255,170,90,0.22)',
      bgTint: 'rgba(5,9,18,0.34)', bgFadeRGB: '6,10,20'
    };
  }

  function drawBackground(c) {
    const W = B.W, H = B.H, camX = B.cam.x, Z = B.cam.Z;
    const th = chapterTheme();
    // 스카이 (챕터별 분위기 테마)
    let g = c.createLinearGradient(0, 0, 0, B.floorBackY + 40);
    g.addColorStop(0, th.sky[0]);
    g.addColorStop(0.5, th.sky[1]);
    g.addColorStop(0.82, th.sky[2]);
    g.addColorStop(1, th.sky[3]);
    c.fillStyle = g; c.fillRect(-40, -40, W + 80, B.floorBackY + 80);

    // 먼 스카이라인 (시드 절차)
    drawSkyline(c, camX * Z * 0.12, B.floorBackY + 6, th.skyFar, 3.1, 70, 150, th.winFar, 0.65);
    // 달/광원 (챕터별 색조)
    const mx = W * 0.78 - camX * Z * 0.02, my = B.floorBackY * 0.34;
    let rg = c.createRadialGradient(mx, my, 0, mx, my, 120);
    rg.addColorStop(0, 'rgba(' + th.moonRGB + ',0.5)'); rg.addColorStop(0.4, 'rgba(' + th.moonRGB + ',0.16)'); rg.addColorStop(1, 'rgba(' + th.moonRGB + ',0)');
    c.fillStyle = rg; c.fillRect(mx - 140, my - 140, 280, 280);
    c.fillStyle = th.moonSolid; c.beginPath(); c.arc(mx, my, 30, 0, Math.PI * 2); c.fill();

    // 배경 아트(원경) 패럴랙스 + 챕터별 색조 오버레이
    if (imgBg && imgBg.complete && imgBg.naturalWidth) {
      const ih = Math.max(H * 0.62, B.floorBackY * 1.42);
      const iw = ih * imgBg.naturalWidth / imgBg.naturalHeight;
      const off = -((camX * Z * 0.3) % iw);
      const top = B.floorBackY + 14 - ih;
      for (let x = off - iw; x < W + iw; x += iw) {
        c.drawImage(imgBg, x, top, iw, ih);
      }
      const fade = c.createLinearGradient(0, B.floorBackY - 70, 0, B.floorBackY + 20);
      fade.addColorStop(0, 'rgba(' + th.bgFadeRGB + ',0)'); fade.addColorStop(1, 'rgba(' + th.bgFadeRGB + ',0.92)');
      c.fillStyle = fade; c.fillRect(-20, B.floorBackY - 70, W + 40, 100);
      c.fillStyle = th.bgTint; c.fillRect(-20, top, W + 40, ih);
    }

    // 중경 빌딩
    drawSkyline(c, camX * Z * 0.52, B.floorBackY + 10, th.skyMid, 17.7, 110, 230, th.winMid, 0.8);
    drawSkyline(c, camX * Z * 0.75, B.floorBackY + 12, th.skyNear, 41.3, 48, 120, th.winNear, 0.7);
    // [INFINITY WAR] 스테이지별 배경 특수 연출
    if (th.iwFx) drawInfinityBackdrop(c, th, camX, Z);

    // 바닥 (2.5D 원근 그리드)
    const fb = B.floorBackY, ff = B.floorFrontY;
    let fg = c.createLinearGradient(0, fb, 0, H);
    fg.addColorStop(0, th.floor[0]); fg.addColorStop(0.35, th.floor[1]); fg.addColorStop(1, th.floor[2]);
    c.fillStyle = fg; c.fillRect(-40, fb, W + 80, H - fb + 40);
    // 지평선 발광
    let hg = c.createLinearGradient(0, fb - 8, 0, fb + 42);
    hg.addColorStop(0, 'rgba(' + th.horizonRGB + ',0.22)'); hg.addColorStop(1, 'rgba(' + th.horizonRGB + ',0)');
    c.fillStyle = hg; c.fillRect(-20, fb - 8, W + 40, 52);

    // 원근 격자: 소실점
    const vpx = W * 0.5, vpy = fb - (ff - fb) * 0.55;
    c.save();
    c.beginPath(); c.rect(0, fb, W, H - fb + 20); c.clip();
    c.strokeStyle = th.grid; c.lineWidth = 1;
    // 세로 방향선
    const shift = -((camX * Z) % (150 * Z));
    for (let k = -16; k <= 16; k++) {
      const bx = W * 0.5 + shift + k * 150 * Z;
      c.beginPath(); c.moveTo(vpx, vpy); c.lineTo(bx, H + 30); c.stroke();
    }
    // 가로 방향선 (소실점 기준 투영)
    for (let j = 1; j <= 9; j++) {
      const t = j / 9;
      const yy = fb + (ff - fb + 40) * Math.pow(t, 1.7);
      c.globalAlpha = 0.09 * (0.5 + t);
      c.beginPath(); c.moveTo(0, yy); c.lineTo(W, yy); c.stroke();
    }
    c.globalAlpha = 1;
    // 웻 아스팔트 반사광
    let refl = c.createLinearGradient(0, fb, 0, ff);
    refl.addColorStop(0, th.refl[0]); refl.addColorStop(0.5, th.refl[1]); refl.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = refl; c.fillRect(0, fb, W, ff - fb);
    c.restore();

    // 도로 위 오브젝트(월드 좌표)
    drawStreetProps(c);

    // 바닥 경계 커브
    c.fillStyle = 'rgba(140,190,255,0.14)'; c.fillRect(-10, fb - 2, W + 20, 2);
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(-10, ff + 2, W + 20, 2);

    // v2: 3D 조명 — 달빛 광선(볼류메트릭) + 전경 실루엣 패럴랙스
    if (B.quality !== 'low') {
      c.save();
      c.globalCompositeOperation = 'lighter';
      for (let j = 0; j < 3; j++) {
        const bx = mx + (j - 1) * 46;
        const gg = c.createLinearGradient(bx, my, bx + (j - 1) * 140, H);
        gg.addColorStop(0, 'rgba(' + th.beamRGB + ',' + th.beamA + ')'); gg.addColorStop(1, 'rgba(' + th.beamRGB + ',0)');
        c.fillStyle = gg;
        c.beginPath(); c.moveTo(bx - 14, my); c.lineTo(bx + 14, my); c.lineTo(bx + 110 + j * 40, H); c.lineTo(bx - 60 + j * 30, H); c.closePath(); c.fill();
      }
      c.restore();
    }
    c.save();
    c.globalAlpha = 0.92;
    drawSkyline(c, camX * Z * 1.42, H + 26, th.fg, 77.1, 26, 84, th.fgWin, 0.9);
    c.restore();
  }

  function drawInfinityBackdrop(c, th, camX, Z) {
    const W = B.W, H = B.H, fb = B.floorBackY, t = B.time || 0;
    c.save();
    if (th.iwFx === 'ruins') {
      // 폐허가 된 미래 도시 — 무너진 타워 실루엣 + 잿불
      for (let k = 0; k < 6; k++) {
        const bx = ((k * 230 - camX * Z * 0.42) % (W + 300) + W + 300) % (W + 300) - 150;
        c.fillStyle = 'rgba(18,12,10,0.72)';
        c.beginPath(); c.moveTo(bx, fb + 4); c.lineTo(bx + 4, fb - 120 - (k % 3) * 42); c.lineTo(bx + 44, fb - 150 - (k % 2) * 30); c.lineTo(bx + 70, fb - 80); c.lineTo(bx + 96, fb - 100); c.lineTo(bx + 104, fb + 4); c.closePath(); c.fill();
        c.fillStyle = 'rgba(255,120,50,' + (0.25 + 0.15 * Math.sin(t * 2 + k)) + ')';
        c.fillRect(bx + 30, fb - 60, 4, 4); c.fillRect(bx + 58, fb - 96, 4, 4);
      }
      for (let k = 0; k < 12; k++) {
        const ex = ((k * 137 + t * 12) % (W + 80)) - 40, ey = fb - 60 - ((k * 53 + t * 26) % 160);
        c.fillStyle = 'rgba(255,150,70,' + (0.35 * (1 - (ey - (fb - 200)) / 200)) + ')';
        c.fillRect(ex, ey, 2.5, 5);
      }
    } else if (th.iwFx === 'alien') {
      // 외계 문명 · 차원 공간 — 거대한 차원 포탈 + 쌍성
      const px = W * 0.7 - camX * Z * 0.03, py = fb * 0.45;
      for (let r = 0; r < 3; r++) {
        c.strokeStyle = 'rgba(80,255,190,' + (0.35 - r * 0.09) + ')'; c.lineWidth = 6 - r * 1.5;
        c.beginPath(); c.ellipse(px, py, 110 + r * 26, 60 + r * 16, t * 0.12 + r * 0.5, 0, Math.PI * 2); c.stroke();
      }
      let rg = c.createRadialGradient(px, py, 4, px, py, 120); rg.addColorStop(0, 'rgba(120,255,210,0.5)'); rg.addColorStop(0.5, 'rgba(60,140,255,0.2)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = rg; c.beginPath(); c.ellipse(px, py, 130, 76, 0, 0, Math.PI * 2); c.fill();
      const mx2 = (px + W * 0.22) % W, my2 = py * 0.55;
      c.fillStyle = 'rgba(240,220,140,0.55)'; c.beginPath(); c.arc(mx2, my2, 16, 0, Math.PI * 2); c.fill();
    } else if (th.iwFx === 'spacewar') {
      // 우주 전쟁터 — 전함 편대와 폭발 섬광
      for (let k = 0; k < 5; k++) {
        const sx = ((k * 300 - camX * Z * 0.16 + t * 14) % (W + 360) + W + 360) % (W + 360) - 180, sy = fb * 0.32 + (k % 3) * 34;
        c.fillStyle = 'rgba(30,40,70,0.85)'; c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx + 120, sy - 8); c.lineTo(sx + 150, sy + 4); c.lineTo(sx + 110, sy + 14); c.lineTo(sx - 10, sy + 10); c.closePath(); c.fill();
        c.fillStyle = 'rgba(255,150,70,' + (0.6 + 0.3 * Math.sin(t * 5 + k)) + ')'; c.fillRect(sx + 30, sy + 10, 22, 3);
      }
      for (let k = 0; k < 6; k++) {
        const fx2 = ((k * 211 + t * 8) % (W + 40)) - 20, fy2 = fb * 0.2 + (k * 37) % (fb * 0.5);
        c.fillStyle = 'rgba(255,180,90,' + (0.2 + 0.35 * Math.abs(Math.sin(t * 3 + k * 2))) + ')';
        c.beginPath(); c.arc(fx2, fy2, 3 + (k % 3) * 2, 0, Math.PI * 2); c.fill();
      }
    } else if (th.iwFx === 'collapse') {
      // 붕괴하는 우주 공간 — 갈라진 균열과 부유 파편
      for (let k = 0; k < 8; k++) {
        const rx = ((k * 173 - camX * Z * 0.2) % (W + 100) + W + 100) % (W + 100) - 50, ry = fb * 0.15 + (k * 41) % (fb * 0.75);
        c.strokeStyle = 'rgba(232,121,249,' + (0.28 + 0.2 * Math.sin(t * 3 + k)) + ')'; c.lineWidth = 2;
        c.beginPath(); c.moveTo(rx, ry); c.lineTo(rx + 40 + (k % 3) * 12, ry + 26); c.lineTo(rx + 22, ry + 58); c.lineTo(rx + 70, ry + 96); c.stroke();
        c.fillStyle = 'rgba(250,204,21,0.5)'; c.fillRect(rx + 18, ry + 50, 4, 4);
      }
    } else if (th.iwFx === 'multiverse') {
      // 무너지는 멀티버스 — 초록빛 차원 균열과 부유하는 차원 파편
      for (let k = 0; k < 7; k++) {
        const rx = ((k * 197 - camX * Z * 0.2) % (W + 140) + W + 140) % (W + 140) - 70, ry = fb * 0.12 + ((k * 47) % Math.round(fb * 0.72));
        c.strokeStyle = 'rgba(52,211,153,' + (0.3 + 0.22 * Math.sin(t * 2.6 + k)) + ')'; c.lineWidth = 2.2;
        c.beginPath(); c.moveTo(rx, ry); c.lineTo(rx + 34, ry + 22); c.lineTo(rx + 12, ry + 50); c.lineTo(rx + 56, ry + 88); c.stroke();
        c.fillStyle = 'rgba(134,239,172,0.6)'; c.fillRect(rx + 8, ry + 46, 4, 4);
      }
      for (let k = 0; k < 8; k++) {
        const sx = ((k * 151 - camX * Z * 0.12 + t * 6) % (W + 80) + W + 80) % (W + 80) - 40, sy = fb * 0.2 + ((k * 31) % Math.round(fb * 0.6));
        c.fillStyle = 'rgba(52,211,153,0.28)'; c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx + 22, sy + 6); c.lineTo(sx + 10, sy + 20); c.closePath(); c.fill();
      }
    } else if (th.iwFx === 'chrono') {
      // 시간의 요새 크로노스 — 거대한 시계 태엽 고리와 흐르는 빛줄기
      const px = W * 0.72 - camX * Z * 0.02, py = fb * 0.36;
      for (let r = 0; r < 3; r++) {
        c.strokeStyle = 'rgba(56,189,248,' + (0.4 - r * 0.1) + ')'; c.lineWidth = 5 - r * 1.4;
        c.beginPath(); c.arc(px, py, 80 + r * 30, 0, Math.PI * 2); c.stroke();
        for (let h = 0; h < 12; h++) {
          const a = h * Math.PI / 6 + t * (r % 2 ? -0.25 : 0.25);
          c.beginPath(); c.moveTo(px + Math.cos(a) * (68 + r * 30), py + Math.sin(a) * (68 + r * 30)); c.lineTo(px + Math.cos(a) * (82 + r * 30), py + Math.sin(a) * (82 + r * 30)); c.stroke();
        }
      }
      c.strokeStyle = 'rgba(250,204,21,0.7)'; c.lineWidth = 3;
      c.beginPath(); c.moveTo(px, py); c.lineTo(px + Math.cos(t * 0.8) * 58, py + Math.sin(t * 0.8) * 58); c.stroke();
      c.beginPath(); c.moveTo(px, py); c.lineTo(px + Math.cos(t * 1.9 + 1.2) * 44, py + Math.sin(t * 1.9 + 1.2) * 44); c.stroke();
      let tg = c.createRadialGradient(px, py, 4, px, py, 130); tg.addColorStop(0, 'rgba(125,211,252,0.5)'); tg.addColorStop(0.6, 'rgba(56,189,248,0.18)'); tg.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = tg; c.beginPath(); c.arc(px, py, 130, 0, Math.PI * 2); c.fill();
    } else if (th.iwFx === 'celestial') {
      // 셀레스티얼 성역 — 황금 후광 고리와 별의 잔향
      const px = W * 0.72 - camX * Z * 0.02, py = fb * 0.34;
      for (let r = 0; r < 3; r++) {
        c.strokeStyle = 'rgba(255,224,110,' + (0.42 - r * 0.1) + ')'; c.lineWidth = 4 - r;
        c.beginPath(); c.ellipse(px, py, 90 + r * 34, 42 + r * 16, 0.28 * (r - 1) + t * 0.05, 0, Math.PI * 2); c.stroke();
      }
      let pg = c.createRadialGradient(px, py, 4, px, py, 140); pg.addColorStop(0, 'rgba(255,245,190,0.95)'); pg.addColorStop(0.4, 'rgba(253,224,71,0.6)'); pg.addColorStop(0.8, 'rgba(200,120,255,0.25)'); pg.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = pg; c.beginPath(); c.arc(px, py, 140, 0, Math.PI * 2); c.fill();
      for (let k = 0; k < 10; k++) {
        const a = t * 0.3 + k * Math.PI / 5, sx2 = px + Math.cos(a) * 165, sy2 = py + Math.sin(a) * 80;
        c.fillStyle = 'rgba(255,240,170,' + (0.4 + 0.35 * Math.sin(t * 2 + k)) + ')';
        c.beginPath(); c.arc(sx2, sy2, 3.4, 0, Math.PI * 2); c.fill();
      }
    } else {
      // 최종 결전지 / THE FINAL SNAP — 거대한 황금 행성과 에너지 후광
      const px = W * 0.74 - camX * Z * 0.02, py = fb * 0.34;
      let pg = c.createRadialGradient(px - 30, py - 30, 8, px, py, 150);
      pg.addColorStop(0, 'rgba(255,240,170,0.95)'); pg.addColorStop(0.35, 'rgba(251,191,36,0.75)'); pg.addColorStop(0.75, 'rgba(180,60,200,0.35)'); pg.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = pg; c.beginPath(); c.arc(px, py, 150, 0, Math.PI * 2); c.fill();
      c.strokeStyle = 'rgba(255,220,130,' + (0.3 + 0.2 * Math.sin(t * 2)) + ')'; c.lineWidth = 3;
      c.beginPath(); c.ellipse(px, py, 210, 46, -0.35, 0, Math.PI * 2); c.stroke();
      for (let k = 0; k < 6; k++) {
        const a = t * 0.4 + k * Math.PI / 3;
        c.fillStyle = 'rgba(255,220,140,0.55)';
        c.beginPath(); c.arc(px + Math.cos(a) * 170, py + Math.sin(a) * 34, 3.2, 0, Math.PI * 2); c.fill();
      }
    }
    c.restore();
  }

  function drawSkyline(c, offset, baseY, color, seed, minH, maxH, litColor, alpha) {
    const W = B.W;
    const step = 74;
    const start = Math.floor(offset / step) - 1;
    const count = Math.ceil(W / step) + 3;
    c.save(); c.globalAlpha = alpha;
    for (let i = start; i < start + count; i++) {
      const r1 = rnd1(i * 1.7 + seed), r2 = rnd1(i * 3.3 + seed * 2), r3 = rnd1(i * 5.9 + seed * 3);
      const bw = 46 + r1 * 42;
      const bh = minH + r2 * (maxH - minH);
      const bx = i * step - offset;
      c.fillStyle = color;
      c.fillRect(bx, baseY - bh, bw, bh + 6);
      // 옥상 실루엣
      if (r3 > 0.62) c.fillRect(bx + bw * 0.3, baseY - bh - 12 - r3 * 12, bw * 0.3, 16);
      // 창문
      c.fillStyle = litColor;
      for (let wy = baseY - bh + 10; wy < baseY - 10; wy += 15) {
        for (let wx = bx + 5; wx < bx + bw - 8; wx += 11) {
          if (rnd1(wx * 0.37 + wy * 1.31 + i) > 0.66) c.fillRect(wx, wy, 4, 6);
        }
      }
    }
    c.restore();
  }

  function drawStreetProps(c) {
    const startX = Math.floor(B.cam.x / 460) * 460;
    for (let wx = startX - 460; wx < B.cam.x + B.W / B.cam.Z + 500; wx += 460) {
      if (wx < 0) continue;
      const r = rnd1(wx * 0.013 + 7.7);
      const p = worldToScreen(wx, 0.985, 0);
      const s = p.s;
      // 가로등
      c.save();
      c.strokeStyle = 'rgba(10,14,24,0.9)'; c.lineWidth = 4 * s;
      c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x, p.y - 150 * s); c.lineTo(p.x + 34 * s, p.y - 150 * s); c.stroke();
      c.fillStyle = 'rgba(255,200,130,0.85)';
      c.beginPath(); c.arc(p.x + 34 * s, p.y - 146 * s, 5 * s, 0, Math.PI * 2); c.fill();
      const lg = c.createRadialGradient(p.x + 34 * s, p.y - 146 * s, 0, p.x + 34 * s, p.y - 146 * s, 62 * s);
      lg.addColorStop(0, 'rgba(255,190,110,0.25)'); lg.addColorStop(1, 'rgba(255,190,110,0)');
      c.fillStyle = lg; c.beginPath(); c.arc(p.x + 34 * s, p.y - 146 * s, 62 * s, 0, Math.PI * 2); c.fill();
      c.restore();
      // 잔해/폐차 실루엣 (바닥 깊이쪽)
      if (r > 0.35) {
        const q = worldToScreen(wx + 130, 0.94, 0);
        const qs = q.s;
        c.save();
        c.fillStyle = 'rgba(8,11,20,0.92)';
        if (r > 0.66) {
          // 폐차
          c.beginPath(); c.roundRect(q.x - 44 * qs, q.y - 30 * qs, 88 * qs, 24 * qs, 8 * qs); c.fill();
          c.beginPath(); c.roundRect(q.x - 26 * qs, q.y - 46 * qs, 46 * qs, 20 * qs, 6 * qs); c.fill();
          c.fillStyle = 'rgba(255,120,70,0.5)';
          c.fillRect(q.x - 40 * qs, q.y - 16 * qs, 8 * qs, 4 * qs); c.fillRect(q.x + 30 * qs, q.y - 16 * qs, 8 * qs, 4 * qs);
        } else {
          // 잔해 더미
          c.beginPath(); c.moveTo(q.x - 34 * qs, q.y); c.lineTo(q.x - 10 * qs, q.y - 24 * qs); c.lineTo(q.x + 6 * qs, q.y - 10 * qs); c.lineTo(q.x + 28 * qs, q.y - 26 * qs); c.lineTo(q.x + 40 * qs, q.y); c.closePath(); c.fill();
        }
        c.restore();
      }
    }
  }

  /* ---- 캐릭터 그리기: 공통 헬퍼 ---- */
  function limb(c, x1, y1, x2, y2, w, color, outline) {
    c.lineCap = 'round';
    c.strokeStyle = outline || 'rgba(2,4,10,0.72)';
    c.lineWidth = w + 3.2;
    c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
    c.strokeStyle = color; c.lineWidth = w;
    c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
  }
  function glowCircle(c, x, y, r, color, inner) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, inner || '#ffffff');
    g.addColorStop(0.35, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  }
  function drawStar(c, x, y, r, color) {
    c.fillStyle = color; c.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5;
      const rr = i % 2 === 0 ? r : r * 0.45;
      const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
      if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
    }
    c.closePath(); c.fill();
  }
  function drawShadowEntity(c, x, depth, radius, alpha) {
    const p = worldToScreen(x, depth, 0);
    c.save(); c.fillStyle = 'rgba(0,0,0,' + (alpha || 0.42) + ')';
    c.beginPath(); c.ellipse(p.x, p.y + 3, radius * p.s, radius * p.s * 0.32, 0, 0, Math.PI * 2); c.fill();
    c.restore();
  }
  function drawShadows(c) {
    for (let i = 0; i < B.enemies.length; i++) {
      const e = B.enemies[i];
      if (e.dead && e.deadT > 0.3) continue;
      drawShadowEntity(c, e.x, e.depth, e.isBoss ? 150 : (e.type === 'bulwark' ? 44 : e.air ? 22 : 34), e.isBoss ? 0.55 : 0.4);
    }
    const h = activeHero();
    if (h && h.alive) drawShadowEntity(c, h.x, h.depth, 34, 0.42);
  }

  function drawHero(c, h) {
    const cfg = h.cfg;
    const hoverZ = (h.id === 'visionx' ? 22 + Math.sin(B.time * 2.2) * 5 : 0);
    const p = worldToScreen(h.x, h.depth, (h.z || 0) + hoverZ);
    const s = p.s;
    c.save();
    c.translate(p.x, p.y);
    c.scale(s * h.facing, s);
    const anim = h.anim, t = h.animT;
    const dur = h.animDur || 0.3;
    const ph = dur > 0 ? Math.min(1, t / dur) : 0;

    if (anim === 'DEATH') {
      const k = Math.min(1, t / 0.45);
      c.rotate(-k * 1.3);
      c.globalAlpha = Math.max(0.25, 1 - Math.max(0, t - 0.3) * 0.5);
    }
    if (h.invuln > 0 && h.dodgeT <= 0 && h.hitFlash <= 0 && h.anim !== 'ULTIMATE' && B.phase === 'fight') {
      c.globalAlpha = 0.72 + 0.22 * Math.sin(t * 46);
    }

    // 진화 오라 (뒤)
    drawEvoAura(c, h, t);

    // 포즈 계산
    let lean = 0, drop = 0, ext = 0, swing = 0, armRaise = 0;
    if (anim === 'RUN') { swing = Math.sin(t * 13); drop = -Math.abs(Math.cos(t * 13)) * 2.4; lean = 0.1; }
    else if (anim === 'IDLE') { drop = Math.sin(t * 2.6) * 1.2; }
    else if (anim === 'ATTACK') { const e = Math.sin(ph * Math.PI); ext = e; lean = 0.07 * e; armRaise = cfg.id === 'thor' ? Math.sin(Math.min(1, ph * 1.5) * Math.PI) : 0; }
    else if (anim === 'SKILL') { const e = Math.sin(Math.min(1, ph * 1.1) * Math.PI); ext = e; lean = -0.04 * e; armRaise = cfg.id === 'thor' ? Math.sin(Math.min(1, ph * 1.5) * Math.PI) : 0; }
    else if (anim === 'HIT') { lean = -0.18 * Math.sin(ph * Math.PI); }
    else if (anim === 'DODGE') { lean = 0.34; drop = 4; }
    else if (anim === 'JUMP') { lean = 0.12; }
    else if (anim === 'ULTIMATE') { ext = 0.55 + 0.35 * Math.sin(t * 18); lean = -0.05; armRaise = cfg.id === 'thor' ? 0.8 : 0; }

    c.translate(0, drop);
    if (anim === 'DODGE') c.translate(-6, 0);
    c.rotate(-lean * (anim === 'HIT' ? -1 : 1));

    // 색 계열
    const C = cfg.color, C2 = cfg.color2, G = cfg.glow || '#7fe3ff';
    const dark = shade(C, -0.45), darker = shade(C, -0.65);

    // 뒤팔
    const shF = { x: 8, y: -84 }, shB = { x: -5, y: -84 };
    let handF = { x: 16 + swing * 12, y: -58 - Math.abs(swing) * 3 };
    let handB = { x: -9 - swing * 12, y: -58 - Math.abs(swing) * 3 };
    if (anim === 'ATTACK' || anim === 'SKILL' || anim === 'ULTIMATE') {
      if (cfg.id === 'mymanman') { handF = { x: 16 + 28 * ext, y: -70 + 8 * ext }; handB = { x: -6 + 8 * ext, y: -62 }; }
      else if (cfg.id === 'captain') { handF = { x: 14 + 26 * ext, y: -66 }; handB = { x: -4 + 10 * ext, y: -62 - 6 * ext }; }
      else if (cfg.id === 'hulkman') { handF = { x: 18 + 30 * ext, y: -62 + 6 * ext }; handB = { x: -8 + 14 * ext, y: -58 }; }
      else if (cfg.id === 'doctorstrange') { handF = { x: 18 + 22 * ext, y: -70 - 4 * ext }; handB = { x: -2 + 16 * ext, y: -66 - 2 * ext }; }
      else if (cfg.id === 'visionx') { handF = { x: 16 + 28 * ext, y: -72 - 8 * ext }; handB = { x: -6 + 6 * ext, y: -66 }; }
      else if (cfg.id === 'irondoom') { handF = { x: 14 + 18 * ext, y: -74 - 14 * ext }; handB = { x: -6 + 8 * ext, y: -64 }; }
      else { handF = { x: 10 + 10 * ext, y: -72 - 30 * armRaise + 14 * (1 - armRaise) * ext }; handB = { x: -4 + 6 * ext, y: -68 - 18 * armRaise }; }
    }
    if (anim === 'JUMP') { handF = { x: 20, y: -78 }; handB = { x: -12, y: -70 }; }
    if (anim === 'DODGE') { handF = { x: 22, y: -60 }; handB = { x: -14, y: -64 }; }

    // 다리
    let aF, aB;
    if (anim === 'RUN') { aF = swing * 0.68; aB = -swing * 0.68; }
    else if (anim === 'ATTACK' && cfg.id === 'captain') { aF = 0.42 * ext; aB = -0.3 * ext; }
    else if (anim === 'DODGE') { aF = 0.85; aB = -0.5; }
    else if (anim === 'JUMP') { aF = 0.45; aB = -0.3; }
    else { aF = 0.06; aB = -0.06; }
    function leg(hipX, ang, col, footCol) {
      const hip = { x: hipX, y: -44 };
      const k = { x: hip.x + Math.sin(ang) * 23, y: hip.y + Math.cos(ang) * 23 };
      const f = { x: k.x + Math.sin(ang * 0.45) * 23, y: k.y + Math.cos(ang * 0.45) * 23 };
      limb(c, hip.x, hip.y, k.x, k.y, 9, col);
      limb(c, k.x, k.y, f.x, f.y, 8, shade(col, 0.08));
      // 부츠
      c.fillStyle = footCol || C2;
      c.beginPath(); c.ellipse(f.x + 3, f.y + 1, 8, 4.5, 0, 0, Math.PI * 2); c.fill();
      return f;
    }
    // 뒤 다리
    leg(-4, aB, darker);
    // 망토 (쏘르)
    if (cfg.id === 'thor') {
      c.fillStyle = '#b71c1c';
      c.beginPath();
      c.moveTo(-4, -86);
      c.quadraticCurveTo(-34 - Math.sin(t * 5) * 6, -58, -30 - Math.sin(t * 4.4) * 8, -16);
      c.lineTo(-12, -26);
      c.quadraticCurveTo(-8, -56, 6, -82);
      c.closePath(); c.fill();
      c.fillStyle = 'rgba(0,0,0,0.25)'; c.beginPath(); c.moveTo(-4, -86); c.quadraticCurveTo(-24, -58, -24, -22); c.lineTo(-12, -26); c.quadraticCurveTo(-8, -56, 6, -82); c.closePath(); c.fill();
    }
    if (cfg.id === 'doctorstrange') {
      // 붉은 마법 망토 (높은 깃 + 펄럭이는 자락)
      c.fillStyle = '#b71c1c';
      c.beginPath();
      c.moveTo(-2, -88);
      c.quadraticCurveTo(-42 - Math.sin(t * 5) * 8, -60, -38 - Math.sin(t * 4.2) * 10, -12);
      c.lineTo(-12, -24);
      c.quadraticCurveTo(-8, -56, 8, -84);
      c.closePath(); c.fill();
      c.fillStyle = 'rgba(0,0,0,0.28)';
      c.beginPath(); c.moveTo(-2, -88); c.quadraticCurveTo(-28, -58, -28, -18); c.lineTo(-12, -24); c.quadraticCurveTo(-8, -56, 8, -84); c.closePath(); c.fill();
      c.fillStyle = '#d32f2f';
      c.beginPath(); c.moveTo(-10, -88); c.lineTo(-22, -104); c.lineTo(-2, -94); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(8, -88); c.lineTo(20, -102); c.lineTo(2, -94); c.closePath(); c.fill();
    }
    if (cfg.id === 'captain') {
      // 어깨 뒤 방패 끈? 간단한 등 장식
    }
    if (cfg.id === 'visionx' || cfg.id === 'irondoom') {
      const cc = cfg.id === 'visionx' ? '#b91c5c' : '#3b1a7a';
      c.fillStyle = cc;
      c.beginPath();
      c.moveTo(-4, -86);
      c.quadraticCurveTo(-32 - Math.sin(t * 5) * 5, -58, -28 - Math.sin(t * 4.2) * 7, -18);
      c.lineTo(-10, -28);
      c.quadraticCurveTo(-8, -56, 6, -82);
      c.closePath(); c.fill();
      c.fillStyle = 'rgba(0,0,0,0.28)'; c.beginPath(); c.moveTo(-4, -86); c.quadraticCurveTo(-23, -58, -22, -24); c.lineTo(-10, -28); c.quadraticCurveTo(-8, -56, 6, -82); c.closePath(); c.fill();
    }
    if (cfg.id === 'hulkman') {
      // 거대한 등/어깨 실루엣
      c.fillStyle = shade(C, -0.25);
      c.beginPath(); c.arc(-10, -80, 11, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.arc(14, -80, 11, 0, Math.PI * 2); c.fill();
    }

    // 뒤팔
    limb(c, shB.x, shB.y, (shB.x + handB.x) / 2 - 2, (shB.y + handB.y) / 2 + 4, 8.5, darker);
    limb(c, (shB.x + handB.x) / 2 - 2, (shB.y + handB.y) / 2 + 4, handB.x, handB.y, 7.5, dark);
    c.fillStyle = shade(C2, -0.25); c.beginPath(); c.arc(handB.x, handB.y, 5, 0, Math.PI * 2); c.fill();

    // 몸통 (아머)
    const hipY = -44, neckY = -84;
    limb(c, 0, hipY, 1, neckY, 19, C);
    // 가슴 플레이트
    const tg = c.createLinearGradient(-12, -88, 14, -48);
    tg.addColorStop(0, shade(C, 0.32)); tg.addColorStop(0.55, C); tg.addColorStop(1, dark);
    c.fillStyle = tg;
    c.beginPath(); c.moveTo(-11, -86); c.lineTo(12, -86); c.lineTo(10, -56); c.lineTo(-8, -52); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(2,4,10,0.6)'; c.lineWidth = 1.6; c.stroke();
    // 벨트
    c.fillStyle = C2; c.fillRect(-9, -50, 19, 5);
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(-9, -47, 19, 1.5);

    // 가슴 엠블럼
    if (cfg.id === 'mymanman') {
      glowCircle(c, 2, -71, 12, 'rgba(95,230,255,0.85)', '#ffffff');
      c.fillStyle = '#d9fbff'; c.beginPath(); c.arc(2, -71, 4.2, 0, Math.PI * 2); c.fill();
      c.strokeStyle = 'rgba(10,40,60,0.8)'; c.lineWidth = 1.4; c.beginPath(); c.arc(2, -71, 5.5, 0, Math.PI * 2); c.stroke();
      // 금색 가슴 장식
      c.fillStyle = C2; c.fillRect(-9, -82, 20, 4); c.fillRect(-7, -80, 4, 8); c.fillRect(7, -80, 4, 8);
    } else if (cfg.id === 'captain') {
      drawStar(c, 1, -70, 8.5, '#ffffff');
      c.fillStyle = 'rgba(255,255,255,0.85)'; c.fillRect(-7, -60, 15, 2); c.fillStyle = '#e53935'; c.fillRect(-7, -57, 15, 1.8);
    } else if (cfg.id === 'thor') {
      // thor: 원형 아머 링
      c.strokeStyle = C2; c.lineWidth = 2.4; c.beginPath(); c.arc(1, -70, 9, 0, Math.PI * 2); c.stroke();
      c.fillStyle = 'rgba(180,210,240,0.5)'; c.beginPath(); c.arc(1, -70, 6, 0, Math.PI * 2); c.fill();
      c.fillStyle = C2; c.beginPath(); c.arc(1, -70, 2.4, 0, Math.PI * 2); c.fill();
    } else if (cfg.id === 'hulkman') {
      // 근육 음영
      c.fillStyle = 'rgba(15,60,30,0.5)'; c.fillRect(-8, -76, 18, 2); c.fillRect(-8, -64, 18, 2);
      c.fillStyle = 'rgba(120,220,140,0.35)'; c.beginPath(); c.ellipse(0, -72, 7, 4, 0, 0, Math.PI * 2); c.fill();
      if (h.enrageT > 0) glowCircle(c, 1, -70, 20, 'rgba(255,140,60,0.65)', '#fff');
    } else if (cfg.id === 'doctorstrange') {
      // 아가모토의 눈 (오렌지 마법진 + 초록 보석)
      c.strokeStyle = '#ff9a3d'; c.lineWidth = 2.2; c.beginPath(); c.arc(1, -70, 7.5, 0, Math.PI * 2); c.stroke();
      c.strokeStyle = 'rgba(255,209,102,0.7)'; c.lineWidth = 1.2; c.beginPath(); c.arc(1, -70, 5, 0, Math.PI * 2); c.stroke();
      glowCircle(c, 1, -70, 10, 'rgba(61,255,154,0.75)', '#eafff2');
      c.fillStyle = '#3dff9a'; c.beginPath(); c.arc(1, -70, 2.6, 0, Math.PI * 2); c.fill();
    } else if (cfg.id === 'visionx') {
      c.save(); c.translate(1, -70); c.rotate(Math.PI / 4); c.fillStyle = '#7df9ff'; c.fillRect(-5, -5, 10, 10); c.restore();
      glowCircle(c, 1, -70, 14, 'rgba(125,249,255,0.7)', '#ffffff');
    } else if (cfg.id === 'irondoom') {
      glowCircle(c, 1, -70, 14, 'rgba(125,255,176,0.8)', '#ffffff');
      c.fillStyle = '#0d2c22'; c.beginPath(); c.arc(1, -70, 4, 0, Math.PI * 2); c.fill();
    }

    // 벨트/허벅지
    c.fillStyle = dark; c.beginPath(); c.ellipse(0, -43, 11, 6, 0, 0, Math.PI * 2); c.fill();

    // 앞 다리
    leg(5, aF, C);

    // 머리
    const hx = 2, hy = -100;
    // 목
    c.fillStyle = dark; c.fillRect(-3, -90, 8, 7);
    // 헬멧 베이스
    c.fillStyle = C2 === '#ffca28' ? C : shade(C, 0.12);
    c.beginPath(); c.arc(hx, hy, 11.5, 0, Math.PI * 2); c.fill();
    c.strokeStyle = 'rgba(2,4,10,0.65)'; c.lineWidth = 1.6; c.stroke();
    if (cfg.id === 'mymanman') {
      // 금색 마스크 + 시안 아이
      c.fillStyle = C2; c.beginPath(); c.arc(hx + 1, hy + 1, 8.6, -1.25, 1.35); c.lineTo(hx + 2, hy + 7); c.closePath(); c.fill();
      c.fillStyle = G; c.fillRect(hx + 2, hy - 3, 8, 2.6);
      c.fillStyle = '#ff5c5c'; c.fillRect(-6, hy - 11, 8, 3);
    } else if (cfg.id === 'captain') {
      // 날개 + 흰 별
      c.fillStyle = '#dbe9ff';
      c.beginPath(); c.moveTo(hx - 8, hy - 6); c.lineTo(hx - 17, hy - 14); c.lineTo(hx - 9, hy - 1); c.closePath(); c.fill();
      c.fillStyle = '#f5f8ff'; c.beginPath(); c.arc(hx + 2, hy - 1, 7.2, -1.2, 1.2); c.lineTo(hx + 3, hy + 3); c.closePath(); c.fill();
      drawStar(c, hx + 2, hy - 4, 3.4, '#1e56d6');
      c.fillStyle = '#c62828'; c.fillRect(hx - 8, hy + 2, 4, 5);
    } else if (cfg.id === 'thor') {
      // thor: 은빛 헬멧 + 날개 + 수염
      c.fillStyle = '#c7d3e3';
      c.beginPath(); c.moveTo(hx - 8, hy - 5); c.lineTo(hx - 16, hy - 13); c.lineTo(hx - 9, hy - 1); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(hx - 4, hy - 9); c.lineTo(hx - 11, hy - 17); c.lineTo(hx - 1, hy - 11); c.closePath(); c.fill();
      c.fillStyle = G; c.fillRect(hx + 1, hy - 3, 8, 2.4);
      c.fillStyle = '#e2b24a'; // 수염
      c.beginPath(); c.moveTo(hx - 3, hy + 5); c.quadraticCurveTo(hx + 4, hy + 13, hx + 9, hy + 3); c.quadraticCurveTo(hx + 3, hy + 7, hx - 3, hy + 5); c.fill();
    } else if (cfg.id === 'hulkman') {
      // 검은 머리 + 사나운 눈썹
      c.fillStyle = '#15181d'; c.beginPath(); c.arc(hx, hy - 3, 11, Math.PI * 1.08, Math.PI * 1.92); c.lineTo(hx + 9, hy - 5); c.lineTo(hx - 9, hy - 5); c.closePath(); c.fill();
      c.fillStyle = G; c.fillRect(hx + 1, hy - 2, 7, 2.2);
      c.strokeStyle = '#0d2a16'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(hx - 1, hy - 5); c.lineTo(hx + 8, hy - 2); c.stroke();
      c.beginPath(); c.moveTo(hx - 1, hy + 5); c.lineTo(hx + 7, hy + 5); c.stroke();
    } else if (cfg.id === 'doctorstrange') {
      // 검은 머리 + 백발 관자 + 콧수염·염소 수염
      c.fillStyle = '#1d1612'; c.beginPath(); c.arc(hx, hy - 3, 11.8, Math.PI * 0.96, Math.PI * 2.04); c.lineTo(hx + 10, hy - 3); c.lineTo(hx - 10, hy - 3); c.closePath(); c.fill();
      c.fillStyle = '#c9c9c9'; c.fillRect(hx - 11, hy - 4, 3, 7); c.fillRect(hx + 8, hy - 4, 3, 7);
      c.fillStyle = G; c.fillRect(hx + 1, hy - 2, 8, 2.4);
      c.fillStyle = '#1d1612'; c.fillRect(hx - 4, hy + 6, 12, 2.2);
      c.beginPath(); c.moveTo(hx + 2, hy + 8); c.lineTo(hx + 8, hy + 15); c.lineTo(hx + 12, hy + 8); c.closePath(); c.fill();
    } else if (cfg.id === 'visionx') {
      c.fillStyle = '#eab308'; c.beginPath(); c.moveTo(hx, hy - 17); c.lineTo(hx + 4, hy - 10); c.lineTo(hx, hy - 6); c.lineTo(hx - 4, hy - 10); c.closePath(); c.fill();
      c.fillStyle = G; c.fillRect(hx + 1, hy - 3, 8, 2.6);
      c.fillStyle = 'rgba(125,249,255,0.35)'; c.fillRect(hx - 6, hy + 3, 14, 2);
    } else if (cfg.id === 'irondoom') {
      // 강철 마스크 + 왕관 뿔 + 녹색 안광
      c.fillStyle = '#9aa8b8'; c.beginPath(); c.roundRect(hx - 8, hy - 4, 18, 12, 3); c.fill();
      c.strokeStyle = 'rgba(2,4,10,0.6)'; c.lineWidth = 1.4; c.stroke();
      c.fillStyle = G; c.fillRect(hx + 2, hy - 2, 6, 2.6);
      c.fillStyle = '#0d2c22'; c.fillRect(hx - 3, hy + 4, 9, 1.6);
      c.fillStyle = '#c9d6e6';
      c.beginPath(); c.moveTo(hx - 9, hy - 8); c.lineTo(hx - 12, hy - 19); c.lineTo(hx - 4, hy - 10); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(hx + 9, hy - 8); c.lineTo(hx + 12, hy - 19); c.lineTo(hx + 4, hy - 10); c.closePath(); c.fill();
      glowCircle(c, hx + 4, hy - 1, 9, 'rgba(125,255,176,0.55)', '#ffffff');
    }

    // 앞팔
    const elbowF = { x: (shF.x + handF.x) / 2 + 2, y: (shF.y + handF.y) / 2 + 4 };
    limb(c, shF.x, shF.y, elbowF.x, elbowF.y, 9, C);
    limb(c, elbowF.x, elbowF.y, handF.x, handF.y, 8, shade(C, 0.1));
    // 어깨 패드
    c.fillStyle = C2; c.beginPath(); c.arc(shF.x, shF.y - 1, 6.5, 0, Math.PI * 2); c.fill();
    c.strokeStyle = 'rgba(2,4,10,0.6)'; c.lineWidth = 1.4; c.stroke();
    // 손
    c.fillStyle = shade(C2, 0.1); c.beginPath(); c.arc(handF.x, handF.y, 5.2, 0, Math.PI * 2); c.fill();

    // 무기/장비
    if (cfg.id === 'mymanman') {
      // 리펄서 발광
      const glowR = (anim === 'ATTACK' || anim === 'SKILL' || anim === 'ULTIMATE') ? 11 + 8 * Math.max(ext, 0.4) : 6;
      glowCircle(c, handF.x + 2, handF.y, glowR, 'rgba(95,230,255,0.9)', '#ffffff');
      // 추진 부츠 (비행 잔불)
      if (anim === 'RUN' || anim === 'IDLE' || anim === 'JUMP') {
        c.fillStyle = 'rgba(120,235,255,0.75)';
        c.beginPath(); c.moveTo(-9, -6); c.lineTo(-4, -1); c.lineTo(-1, -7); c.closePath(); c.fill();
      }
      // 어깨 포드
      c.fillStyle = dark; c.beginPath(); c.roundRect(-13, -90, 7, 14, 3); c.fill();
    } else if (cfg.id === 'captain') {
      // 방패
      let sx, sy;
      if (anim === 'ATTACK' || anim === 'SKILL') { sx = handF.x + 6; sy = handF.y - 2; }
      else { sx = handF.x + 4; sy = handF.y - 2; }
      drawCaptainShield(c, sx, sy, 17.5, anim === 'ATTACK' ? ext * 1.3 : 0.15, anim === 'ATTACK' || anim === 'SKILL');
    } else if (cfg.id === 'thor') {
      // 묠니르 해머
      let hx2, hy2, ang;
      if (anim === 'ATTACK' || anim === 'SKILL') {
        // 내려치기: 앞으로 회전
        ang = -1.4 + ph * 2.6;
        hx2 = handF.x + Math.sin(ang) * 22; hy2 = handF.y + 4 - Math.cos(ang) * 22;
      } else if (anim === 'ULTIMATE') {
        hx2 = handF.x + 4; hy2 = handF.y - 34; ang = 0.2 * Math.sin(t * 20);
      } else {
        hx2 = handF.x + 6; hy2 = handF.y + 16; ang = 0.25;
      }
      c.save(); c.translate(hx2, hy2); c.rotate(ang);
      // 자루
      c.strokeStyle = '#5b3a1e'; c.lineWidth = 3.6; c.lineCap = 'round';
      c.beginPath(); c.moveTo(0, 10); c.lineTo(0, -10); c.stroke();
      // 망치 머리
      c.fillStyle = '#c9d6e6'; c.beginPath(); c.roundRect(-12, -24, 24, 16, 4); c.fill();
      c.strokeStyle = 'rgba(2,4,10,0.6)'; c.lineWidth = 1.4; c.stroke();
      c.fillStyle = '#8fa6c4'; c.fillRect(-12, -18, 24, 3);
      // 번개 아크
      if (anim === 'ATTACK' || anim === 'SKILL' || anim === 'ULTIMATE') {
        c.strokeStyle = '#bfefff'; c.lineWidth = 1.8;
        c.beginPath(); c.moveTo(-10, -24); c.lineTo(-16, -32); c.lineTo(-8, -30); c.lineTo(-13, -39); c.stroke();
        c.beginPath(); c.moveTo(11, -20); c.lineTo(18, -27); c.lineTo(11, -26); c.lineTo(17, -35); c.stroke();
        glowCircle(c, 0, -16, 24, 'rgba(127,220,255,0.55)', 'rgba(255,255,255,0.8)');
      }
      c.restore();
    } else if (cfg.id === 'hulkman') {
      // 거대 주먹 + 분노 오라
      if (h.enrageT > 0) glowCircle(c, 0, -62, 46, 'rgba(255,120,50,0.55)', 'rgba(255,220,150,0.6)');
      c.fillStyle = '#34b45a'; c.beginPath(); c.arc(handF.x, handF.y, 10.5, 0, Math.PI * 2); c.fill();
      c.strokeStyle = 'rgba(2,4,10,0.55)'; c.lineWidth = 1.4; c.stroke();
      if (anim === 'ATTACK' || anim === 'SKILL' || anim === 'ULTIMATE') glowCircle(c, handF.x + 4, handF.y, 18, 'rgba(157,255,122,0.55)', 'rgba(255,255,255,0.7)');
    } else if (cfg.id === 'doctorstrange') {
      // 양손 끝 오렌지색 회전 마법진 (3D는 hero3d.js, 2D 폴백 표현)
      const spin2 = B.time * 3.2;
      const drawMysticCircle = function (cx, cy, rad, k) {
        c.save(); c.translate(cx, cy); c.scale(1, 0.55); c.rotate(spin2 * (k % 2 ? -1 : 1));
        c.strokeStyle = 'rgba(255,154,61,0.95)'; c.lineWidth = 2.2; c.beginPath(); c.arc(0, 0, rad, 0, Math.PI * 2); c.stroke();
        c.strokeStyle = 'rgba(255,209,102,0.85)'; c.lineWidth = 1.5; c.beginPath(); c.arc(0, 0, rad * 0.62, 0, Math.PI * 2); c.stroke();
        for (let i = 0; i < 4; i++) { const a1 = i / 4 * Math.PI * 2; c.beginPath(); c.moveTo(Math.cos(a1) * rad * 0.62, Math.sin(a1) * rad * 0.62); c.lineTo(Math.cos(a1 + Math.PI / 4) * rad, Math.sin(a1 + Math.PI / 4) * rad); c.stroke(); }
        c.restore();
        glowCircle(c, cx, cy, rad * 0.9, 'rgba(255,154,61,0.5)', 'rgba(255,243,196,0.9)');
      };
      const acting = anim === 'ATTACK' || anim === 'SKILL' || anim === 'ULTIMATE';
      drawMysticCircle(handB.x - 2, handB.y, acting ? 12 + 6 * Math.max(ext, 0.4) : 8, 0);
      drawMysticCircle(handF.x + 4, handF.y, acting ? 15 + 9 * Math.max(ext, 0.4) : 10, 1);
    } else if (cfg.id === 'visionx') {
      // 손바닥 에너지
      const vg = (anim === 'ATTACK' || anim === 'SKILL' || anim === 'ULTIMATE') ? 12 + 9 * Math.max(ext, 0.4) : 6;
      glowCircle(c, handF.x + 3, handF.y, vg, 'rgba(125,249,255,0.9)', '#ffffff');
      if (h.phaseEmp > 0) { c.strokeStyle = 'rgba(125,249,255,' + (0.5 + 0.3 * Math.sin(t * 20)) + ')'; c.lineWidth = 2; c.beginPath(); c.arc(0, -56, 34, 0, Math.PI * 2); c.stroke(); }
      // 부양 추진 링
      c.strokeStyle = 'rgba(125,249,255,0.5)'; c.lineWidth = 1.6;
      c.beginPath(); c.ellipse(0, -8, 20 + Math.sin(t * 3) * 3, 6, 0, 0, Math.PI * 2); c.stroke();
    } else if (cfg.id === 'irondoom') {
      // 마력 지팡이
      const sx3 = handF.x + 12, sy3 = handF.y - 8;
      c.strokeStyle = '#2a3344'; c.lineWidth = 3.6; c.lineCap = 'round';
      c.beginPath(); c.moveTo(sx3, sy3 + 34); c.lineTo(sx3, sy3 - 24); c.stroke();
      c.strokeStyle = '#c9d6e6'; c.lineWidth = 2;
      c.beginPath(); c.arc(sx3, sy3 - 28, 7, 0, Math.PI * 2); c.stroke();
      glowCircle(c, sx3, sy3 - 28, (anim === 'ATTACK' || anim === 'SKILL' || anim === 'ULTIMATE') ? 20 : 12, 'rgba(125,255,176,0.95)', '#eafff2');
    }

    // 가드 실드 버블
    if (h.guardT > 0) {
      c.save();
      c.strokeStyle = 'rgba(159,208,255,' + (0.6 + 0.3 * Math.sin(t * 20)) + ')'; c.lineWidth = 3;
      c.beginPath(); c.arc(6, -64, 36, 0, Math.PI * 2); c.stroke();
      c.fillStyle = 'rgba(120,190,255,0.15)'; c.fill();
      drawCaptainShield(c, 30, -64, 22, 0.5, false);
      c.restore();
    }

    // v2: 에너지/마력 보호막 버블
    if (h.shield > 0) {
      c.save();
      const sc = h.id === 'irondoom' ? '125,255,176' : (h.id === 'doctorstrange' ? '255,154,61' : '125,249,255');
      c.strokeStyle = 'rgba(' + sc + ',' + (0.55 + 0.3 * Math.sin(t * 18)) + ')'; c.lineWidth = 3;
      c.beginPath(); c.arc(4, -62, 38, 0, Math.PI * 2); c.stroke();
      c.fillStyle = 'rgba(' + sc + ',0.12)'; c.fill();
      c.restore();
    }

    // 피격 화이트 플래시 (부드러운 글로우)
    if (h.hitFlash > 0) {
      const fa = Math.min(0.62, h.hitFlash * 3.2);
      const fg = c.createRadialGradient(0, -58, 4, 0, -58, 48);
      fg.addColorStop(0, 'rgba(255,255,255,' + fa + ')');
      fg.addColorStop(0.5, 'rgba(255,190,190,' + (fa * 0.42) + ')');
      fg.addColorStop(1, 'rgba(255,120,120,0)');
      c.globalCompositeOperation = 'lighter';
      c.fillStyle = fg;
      c.beginPath(); c.arc(0, -58, 48, 0, Math.PI * 2); c.fill();
      c.globalCompositeOperation = 'source-over';
      c.globalAlpha = 1;
    }
    c.restore();
  }

  function drawCaptainShield(c, x, y, r, rot, flying) {
    c.save();
    c.translate(x, y); c.rotate(rot || 0);
    // 외곽
    c.fillStyle = '#e53935'; c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.fill();
    c.strokeStyle = 'rgba(2,4,10,0.7)'; c.lineWidth = 1.8; c.stroke();
    c.fillStyle = '#f5f7fb'; c.beginPath(); c.arc(0, 0, r * 0.76, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#1e56d6'; c.beginPath(); c.arc(0, 0, r * 0.52, 0, Math.PI * 2); c.fill();
    drawStar(c, 0, 0, r * 0.38, '#ffffff');
    c.fillStyle = 'rgba(255,255,255,0.35)'; c.beginPath(); c.ellipse(-r * 0.3, -r * 0.35, r * 0.34, r * 0.18, -0.6, 0, Math.PI * 2); c.fill();
    if (flying) {
      c.strokeStyle = 'rgba(219,233,255,0.65)'; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, r + 4, 0.2, 1.8); c.stroke();
    }
    c.restore();
  }

  function drawEvoAura(c, h, t) {
    const evo = h.evo || 1;
    if (evo < 2) return;
    const col = evo === 2 ? 'rgba(95,230,255,0.5)' : evo === 3 ? 'rgba(167,139,250,0.6)' : 'rgba(255,209,102,0.7)';
    const r = evo === 2 ? 40 : evo === 3 ? 48 : 58;
    c.save();
    const g = c.createRadialGradient(0, -56, 6, 0, -56, r);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.7, col.replace(/0\.\d+\)/, '0.16)')); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.beginPath(); c.arc(0, -56, r, 0, Math.PI * 2); c.fill();
    c.strokeStyle = col; c.lineWidth = evo >= 4 ? 2.4 : 1.5;
    c.beginPath(); c.ellipse(0, -6, r * 0.72, r * 0.22, 0, 0, Math.PI * 2); c.stroke();
    if (evo >= 3) {
      c.globalAlpha = 0.7;
      c.beginPath(); c.ellipse(0, -6, r * 0.5, r * 0.15, 0, 0, Math.PI * 2); c.stroke();
    }
    if (evo >= 4) {
      for (let i = 0; i < 4; i++) {
        const a = t * 1.6 + i * Math.PI / 2;
        const px = Math.cos(a) * 24, py = -60 + Math.sin(a) * 8;
        glowCircle(c, px, py, 6, 'rgba(255,220,120,0.9)', '#fff');
      }
    }
    c.restore();
  }

  function drawEnemy(c, e) {
    const cfg = e.cfg;
    if (e.dead && e.deadT > 0.5) return;
    const p = worldToScreen(e.x, e.depth, e.z || 0);
    const s = p.s * (cfg.scale || 1) * (e.elite ? 1.16 : 1);
    c.save();
    c.translate(p.x, p.y);
    const deadK = e.dead ? Math.min(1, e.deadT / 0.45) : 0;
    if (e.dead) { c.globalAlpha = Math.max(0, 1 - deadK); c.translate(0, deadK * 18); c.rotate(deadK * 0.6); }
    c.scale(s * e.facing, s); // e.facing=-1 이면 오른쪽(영웅 방향)을 향하도록 뒤집힘
    // 스폰 페이드
    if (e.spawnT > 0) c.globalAlpha *= clamp(1 - e.spawnT / 0.35, 0.15, 1);
    const anim = e.anim, t = e.animT || 0;
    const wind = e.windup > 0 ? 1 : 0;
    const walk = anim === 'RUN' ? Math.sin(t * 11 + e.id) : 0;
    const bob = Math.sin(B.time * 3 + e.id) * (e.air ? 3 : 1);
    const flash = wind > 0 ? (0.5 + 0.5 * Math.sin(B.time * 30)) : 0;

    if (e.elite) {
      // 정예 오라
      const g = c.createRadialGradient(0, -50, 6, 0, -50, 60);
      g.addColorStop(0, 'rgba(255,90,60,0.25)'); g.addColorStop(0.7, 'rgba(255,60,50,0.3)'); g.addColorStop(1, 'rgba(255,60,50,0)');
      c.fillStyle = g; c.beginPath(); c.arc(0, -50, 60, 0, Math.PI * 2); c.fill();
    }

    if (cfg.behavior === 'drone') {
      // 공중 드론
      c.translate(0, -8 + bob);
      // 로터
      c.strokeStyle = 'rgba(160,220,255,0.55)'; c.lineWidth = 2.4;
      for (let i = -1; i <= 1; i += 2) {
        const rx = i * 24;
        c.beginPath(); c.moveTo(rx - 12 * Math.cos(t * 30 + i), -14); c.lineTo(rx + 12 * Math.cos(t * 30 + i), -14); c.stroke();
        c.strokeStyle = 'rgba(10,16,28,0.9)'; c.lineWidth = 2.2;
        c.beginPath(); c.moveTo(rx, -12); c.lineTo(rx * 0.55, -2); c.stroke();
        c.strokeStyle = 'rgba(160,220,255,0.55)'; c.lineWidth = 2.4;
      }
      // 바디
      c.fillStyle = '#1b2233'; c.beginPath(); c.ellipse(0, 0, 19, 12, 0, 0, Math.PI * 2); c.fill();
      c.strokeStyle = 'rgba(2,4,10,0.8)'; c.lineWidth = 1.6; c.stroke();
      c.fillStyle = '#38bdf8'; c.beginPath(); c.arc(-7, 0, 4.2, 0, Math.PI * 2); c.fill();
      glowCircle(c, -7, 0, 12, 'rgba(56,189,248,0.8)', '#fff');
      // 폭탄 랙
      c.fillStyle = '#0c1018'; c.fillRect(-4, 10, 12, 6);
      if (wind) { c.fillStyle = 'rgba(255,80,60,' + flash + ')'; c.beginPath(); c.arc(2, 14, 6, 0, Math.PI * 2); c.fill(); }
    } else if (cfg.behavior === 'caster') {
      // 암흑 술사
      c.translate(0, bob * 2);
      // 로브
      const g = c.createLinearGradient(0, -96, 0, 0);
      g.addColorStop(0, '#4c1d95'); g.addColorStop(1, '#1a0a33');
      c.fillStyle = g;
      c.beginPath(); c.moveTo(-22, 0); c.quadraticCurveTo(-16, -64, -10, -84); c.quadraticCurveTo(0, -100, 10, -84); c.quadraticCurveTo(16, -64, 22 + walk * 3, 0); c.closePath(); c.fill();
      c.strokeStyle = 'rgba(2,4,10,0.75)'; c.lineWidth = 1.6; c.stroke();
      // 후드
      c.fillStyle = '#3b0f7a'; c.beginPath(); c.arc(2, -88, 15, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#0a0414'; c.beginPath(); c.ellipse(3, -86, 10, 10, 0, 0, Math.PI * 2); c.fill();
      // 눈
      c.fillStyle = '#c084fc'; c.beginPath(); c.arc(0, -88, 2.4, 0, Math.PI * 2); c.fill(); c.beginPath(); c.arc(7, -88, 2.4, 0, Math.PI * 2); c.fill();
      glowCircle(c, 3, -88, 14, 'rgba(192,132,252,0.55)', 'rgba(255,255,255,0.7)');
      // 장식 벨트
      c.fillStyle = '#c084fc'; c.fillRect(-14, -48, 30, 3); c.fillStyle = 'rgba(192,132,252,0.5)'; c.fillRect(-5, -62, 3, 18); c.fillRect(6, -62, 3, 18);
      // 손 (마법 광원)
      const hx = 20 + (wind ? 8 : 0), hy = -58 - (wind ? 12 : 0);
      glowCircle(c, hx, hy, wind ? 20 : 11, 'rgba(192,132,252,0.9)', '#fff');
      if (wind) {
        c.strokeStyle = 'rgba(192,132,252,' + (0.5 + flash * 0.5) + ')'; c.lineWidth = 2;
        c.beginPath(); c.arc(hx, hy, 14 + flash * 4, 0, Math.PI * 2); c.stroke();
      }
    } else if (cfg.behavior === 'shield') {
      // 방패 중장갑병
      c.translate(0, bob * 0.5);
      limb(c, -7, -36, -10 + walk * 6, -2, 11, '#111827');
      limb(c, 6, -36, 9 - walk * 6, -2, 11, '#1f2937');
      // 몸통
      limb(c, 0, -34, 0, -66, 26, '#1f2937');
      c.fillStyle = '#2d3748'; c.beginPath(); c.roundRect(-16, -72, 32, 26, 6); c.fill();
      c.fillStyle = '#fbbf24'; c.fillRect(-14, -58, 28, 3);
      // 어깨
      c.fillStyle = '#111827'; c.beginPath(); c.arc(-14, -68, 9, 0, Math.PI * 2); c.fill(); c.beginPath(); c.arc(14, -68, 9, 0, Math.PI * 2); c.fill();
      // 헬멧
      c.fillStyle = '#1f2937'; c.beginPath(); c.arc(0, -82, 11, 0, Math.PI * 2); c.fill();
      c.strokeStyle = 'rgba(2,4,10,0.8)'; c.lineWidth = 1.6; c.stroke();
      c.fillStyle = '#fbbf24'; c.fillRect(1, -85, 8, 3);
      // 대형 방패
      const sx = 22 + (wind ? 12 : 0);
      c.fillStyle = '#374151'; c.beginPath(); c.roundRect(sx - 8, -86, 20, 82, 5); c.fill();
      c.strokeStyle = '#fbbf24'; c.lineWidth = 2.4; c.stroke();
      c.fillStyle = '#fbbf24'; c.beginPath(); c.moveTo(sx + 2, -70); c.lineTo(sx + 10, -56); c.lineTo(sx + 2, -42); c.lineTo(sx - 6, -56); c.closePath(); c.fill();
      if (e.hitFlash > 0) { c.fillStyle = 'rgba(255,255,255,' + Math.min(0.7, e.hitFlash * 4) + ')'; c.beginPath(); c.roundRect(sx - 8, -86, 20, 82, 5); c.fill(); }
    } else if (cfg.behavior === 'ranged') {
      // 원거리 에너지 사수
      c.translate(0, bob * 0.5);
      limb(c, -5, -36, -8 + walk * 6, -2, 8, '#111827');
      limb(c, 5, -36, 8 - walk * 6, -2, 8, '#374151');
      limb(c, 0, -36, 0, -64, 20, '#374151');
      c.fillStyle = '#4b5563'; c.beginPath(); c.roundRect(-11, -70, 22, 22, 5); c.fill();
      c.fillStyle = '#f97316'; c.fillRect(-3, -60, 8, 3);
      // 헤드
      c.fillStyle = '#1f2937'; c.beginPath(); c.arc(1, -80, 10, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#f97316'; c.fillRect(2, -82, 7, 3);
      glowCircle(c, 5, -81, 8, 'rgba(249,115,22,0.7)', '#fff');
      // 팔 캐논
      const cx = 14 + (wind ? 4 : 0), cy = -58 - (wind ? 4 : 0);
      limb(c, 8, -64, cx, cy, 8, '#374151');
      c.fillStyle = '#1f2937'; c.beginPath(); c.roundRect(cx - 2, cy - 7, 22, 14, 4); c.fill();
      c.fillStyle = wind ? '#ffe0b0' : '#f97316'; c.beginPath(); c.arc(cx + 20, cy, 4 + (wind ? flash * 3 : 0), 0, Math.PI * 2); c.fill();
      glowCircle(c, cx + 20, cy, wind ? 18 : 8, 'rgba(249,115,22,0.8)', '#fff');
    } else {
      // 돌격 보병 (melee) + 엘리트 공용
      c.translate(0, bob * 0.5);
      limb(c, -6, -38, -9 + walk * 7, -2, 9, '#1f2937');
      limb(c, 6, -38, 9 - walk * 7, -2, 9, '#374151');
      limb(c, 0, -38, 0, -68, 22, '#374151');
      c.fillStyle = '#4b5563'; c.beginPath(); c.roundRect(-12, -74, 24, 24, 5); c.fill();
      c.strokeStyle = 'rgba(2,4,10,0.7)'; c.lineWidth = 1.5; c.stroke();
      // 붉은 가슴 라이트
      c.fillStyle = '#ef4444'; c.fillRect(-5, -64, 9, 3);
      // 헬멧
      c.fillStyle = '#1f2937'; c.beginPath(); c.arc(1, -85, 10.5, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#ef4444'; c.fillRect(3, -87, 8, 3);
      glowCircle(c, 6, -86, 8, 'rgba(239,68,68,0.65)', '#fff');
      // 소총/팔
      const gx = 16 + (wind ? 8 : 0), gy = -58 - (wind ? 6 : 0);
      limb(c, 7, -66, gx, gy, 8, '#4b5563');
      c.strokeStyle = '#111827'; c.lineWidth = 5; c.lineCap = 'butt';
      c.beginPath(); c.moveTo(gx - 4, gy + 4); c.lineTo(gx + 22, gy - 2); c.stroke();
      c.fillStyle = '#ef4444'; c.fillRect(gx + 18, gy - 5, 4, 4);
      if (e.elite) {
        // 정예 왕관
        c.fillStyle = '#fbbf24';
        c.beginPath(); c.moveTo(-8, -94); c.lineTo(-5, -104); c.lineTo(0, -97); c.lineTo(5, -105); c.lineTo(9, -94); c.closePath(); c.fill();
      }
    }

    // 피격 플래시 (부드러운 글로우)
    if (e.hitFlash > 0 && !e.dead) {
      const ea = Math.min(0.6, e.hitFlash * 3.2);
      const eg = c.createRadialGradient(0, -52, 4, 0, -52, 46);
      eg.addColorStop(0, 'rgba(255,255,255,' + ea + ')');
      eg.addColorStop(0.5, 'rgba(255,220,200,' + (ea * 0.4) + ')');
      eg.addColorStop(1, 'rgba(255,160,120,0)');
      c.globalCompositeOperation = 'lighter';
      c.fillStyle = eg;
      c.beginPath(); c.arc(0, -52, 46, 0, Math.PI * 2); c.fill();
      c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
    }
    // 기절 표시
    if (e.stun > 0.35 && !e.dead) {
      c.globalAlpha = 0.9; c.fillStyle = '#ffe066'; c.font = 'bold 16px Pretendard';
      c.fillText('★', -6 + Math.sin(B.time * 8) * 5, -108); c.globalAlpha = 1;
    }
    c.restore();
    // 엘리트 체력 미니바
    if (e.elite && !e.dead) {
      const bw = 64 * p.s, bx = p.x - bw / 2, by = p.y - (e.air ? 70 : 118) * p.s - 12;
      c.fillStyle = 'rgba(0,0,0,0.6)'; c.fillRect(bx, by, bw, 6);
      c.fillStyle = '#ff6b6b'; c.fillRect(bx, by, bw * clamp(e.hp / e.maxHp, 0, 1), 6);
      c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 1; c.strokeRect(bx, by, bw, 6);
      c.fillStyle = '#ffd9a0'; c.font = 'bold 11px Pretendard'; c.textAlign = 'center';
      c.fillText('MID BOSS', p.x, by - 4); c.textAlign = 'left';
    }
  }

  function drawBot(c, b) {
    const p = worldToScreen(b.x, b.depth, 46 + Math.sin(b.animT * 4 + b.id) * 4);
    const s = p.s * 0.8;
    c.save(); c.translate(p.x, p.y);
    glowCircle(c, 0, 0, 26 * s, 'rgba(125,255,176,0.3)', 'rgba(255,255,255,0.15)');
    c.scale(s, s);
    c.fillStyle = '#1a5b3d'; c.beginPath(); c.roundRect(-16, -14, 32, 26, 7); c.fill();
    c.strokeStyle = 'rgba(2,4,10,0.8)'; c.lineWidth = 2; c.stroke();
    c.fillStyle = '#6d28d9'; c.fillRect(-18, -12, 5, 22); c.fillRect(13, -12, 5, 22);
    glowCircle(c, 0, 0, 10, 'rgba(125,255,176,0.95)', '#fff');
    c.strokeStyle = '#c9d6e6'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(-8, 12); c.lineTo(-12, 20); c.stroke();
    c.beginPath(); c.moveTo(8, 12); c.lineTo(12, 20); c.stroke();
    c.restore();
  }

  function drawBoss(c, e) {
    const p = worldToScreen(e.x, e.depth, 0);
    const isIwBoss = !!(e.cfg && e.cfg.iw);
    const ph2 = isIwBoss && e.phase2;
    const s = p.s * 1.12 * ((e.cfg && e.cfg.scale) || 1) * (ph2 ? 1.14 : 1); // 거대 스케일 (+2차 페이즈 변신 거대화)
    c.save();
    c.translate(p.x, p.y);
    c.scale(s, s);
    const t = B.time;
    const deadK = e.dead ? Math.min(1, e.deadT / 1.6) : 0;
    if (e.dead) { c.globalAlpha = Math.max(0.1, 1 - deadK * 0.8); c.translate(deadK * 20, deadK * 30); c.rotate(deadK * 0.18); }
    if (e.spawnT > 0) c.globalAlpha *= 0.6 + 0.4 * (1 - e.spawnT / 0.2);
    const ph = e.phase || 1;
    const rbCore = (e.cfg && e.cfg.coreCol) || null;
    const coreCol = rbCore ? (ph === 4 ? '#ffffff' : rbCore) : (ph === 1 ? '#ff3b5c' : ph === 2 ? '#ff8a3d' : ph === 3 ? '#ffd166' : '#ffffff');
    const rbBody = (e.cfg && e.cfg.bodyCol) || null;
    const dark = rbBody ? shade(rbBody, -0.4) : '#1b2130', mid = rbBody || '#2c3548', light = rbBody ? shade(rbBody, 0.28) : '#48546e';
    const bob = Math.sin(t * 1.6) * 3;
    const smash = e.smashT > 0 ? Math.sin(Math.min(1, e.smashT / 0.45) * Math.PI) : 0;

    // 적색 오라
    const ag = c.createRadialGradient(0, -150, 30, 0, -150, 300);
    ag.addColorStop(0, 'rgba(255,59,92,0.0)'); ag.addColorStop(0.72, ph === 4 ? 'rgba(255,60,80,0.34)' : 'rgba(255,59,92,0.16)'); ag.addColorStop(1, 'rgba(255,59,92,0)');
    c.fillStyle = ag; c.beginPath(); c.arc(0, -150, 300, 0, Math.PI * 2); c.fill();

    c.translate(0, bob);

    // 다리 (2개)
    function bossLeg(lx, col) {
      c.fillStyle = col;
      c.beginPath(); c.roundRect(lx - 34, -118, 66, 70, 12); c.fill();
      c.strokeStyle = 'rgba(2,4,10,0.85)'; c.lineWidth = 4; c.stroke();
      // 발
      c.fillStyle = mid; c.beginPath(); c.roundRect(lx - 48, -56, 92, 58, 14); c.fill(); c.stroke();
      // 관절
      c.fillStyle = light; c.beginPath(); c.arc(lx - 2, -92, 16, 0, Math.PI * 2); c.fill();
      c.fillStyle = coreCol; c.beginPath(); c.arc(lx - 2, -92, 6, 0, Math.PI * 2); c.fill();
    }
    bossLeg(-52, '#161b27');
    bossLeg(56, '#1f2636');

    // 몸통 (거대 흉갑)
    const tg = c.createLinearGradient(-120, -300, 110, -100);
    tg.addColorStop(0, '#3c4760'); tg.addColorStop(0.5, '#232b3d'); tg.addColorStop(1, '#0e131e');
    c.fillStyle = tg;
    c.beginPath();
    c.moveTo(-118, -262); c.lineTo(86, -278); c.lineTo(112, -150); c.lineTo(76, -104); c.lineTo(-76, -110); c.lineTo(-112, -160);
    c.closePath(); c.fill();
    c.strokeStyle = 'rgba(2,4,10,0.9)'; c.lineWidth = 5; c.stroke();
    // 흉갑 패널 라인
    c.strokeStyle = 'rgba(140,170,220,0.28)'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(-100, -220); c.lineTo(84, -234); c.stroke();
    c.beginPath(); c.moveTo(-86, -150); c.lineTo(84, -160); c.stroke();
    // 코어 (약점)
    const pulse = 0.72 + 0.28 * Math.sin(t * (ph === 4 ? 14 : 5));
    glowCircle(c, -8, -196, 86 * (ph === 4 ? 1.12 : 1), coreCol, '#ffffff');
    c.fillStyle = coreCol; c.beginPath(); c.arc(-8, -196, 28, 0, Math.PI * 2); c.fill();
    c.strokeStyle = 'rgba(2,4,10,0.85)'; c.lineWidth = 5; c.stroke();
    c.fillStyle = 'rgba(255,255,255,' + (0.55 * pulse) + ')'; c.beginPath(); c.arc(-12, -202, 10, 0, Math.PI * 2); c.fill();
    // 코어 링
    c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 3; c.beginPath(); c.arc(-8, -196, 40, 0, Math.PI * 2); c.stroke();

    // 어깨 캐논 (양쪽)
    function shoulder(sx, sy, flip) {
      c.save(); c.translate(sx, sy); c.scale(flip, 1);
      c.fillStyle = '#222a3a'; c.beginPath(); c.roundRect(-44, -46, 96, 62, 12); c.fill();
      c.strokeStyle = 'rgba(2,4,10,0.85)'; c.lineWidth = 4.5; c.stroke();
      // 배럴
      c.fillStyle = '#10141f'; c.beginPath(); c.roundRect(-70, -24, 50, 20, 6); c.fill(); c.stroke();
      c.fillStyle = coreCol; c.beginPath(); c.arc(-66, -14, 7, 0, Math.PI * 2); c.fill();
      if (e.smashT > 0) glowCircle(c, -66, -14, 30, coreCol, '#ffffff');
      // 스파이크
      c.fillStyle = light; c.beginPath(); c.moveTo(-10, -46); c.lineTo(6, -70); c.lineTo(20, -46); c.closePath(); c.fill();
      c.restore();
    }
    shoulder(-120, -246, 1);
    shoulder(108, -260, -1);

    // 팔 + 거대 주먹
    const armSwing = e.smashT > 0 ? -smash * 0.5 : 0;
    function bossArm(ax, ay, col, side) {
      c.save(); c.translate(ax, ay); c.rotate(armSwing * side);
      c.fillStyle = col; c.beginPath(); c.roundRect(-30, 0, 62, 96, 18); c.fill();
      c.strokeStyle = 'rgba(2,4,10,0.85)'; c.lineWidth = 4.5; c.stroke();
      // 주먹
      c.fillStyle = '#2a3348'; c.beginPath(); c.roundRect(-40, 82, 84, 74, 18); c.fill(); c.stroke();
      c.fillStyle = light; c.fillRect(-30, 96, 64, 8); c.fillRect(-30, 116, 64, 8);
      c.fillStyle = coreCol; c.beginPath(); c.arc(2, 128, 9, 0, Math.PI * 2); c.fill();
      c.restore();
    }
    bossArm(-128, -196, '#232b3d', -1);
    bossArm(100, -206, '#2c3548', 1);

    // 헤드
    c.fillStyle = '#1a2030'; c.beginPath(); c.roundRect(-34, -330, 86, 54, 12); c.fill();
    c.strokeStyle = 'rgba(2,4,10,0.9)'; c.lineWidth = 4.5; c.stroke();
    // 바이저
    c.fillStyle = coreCol; c.beginPath(); c.roundRect(-24, -312, 68, 14, 5); c.fill();
    glowCircle(c, 6, -305, 46, coreCol, '#ffffff');
    // 뿔/안테나
    c.fillStyle = light; c.beginPath(); c.moveTo(-34, -330); c.lineTo(-54, -366); c.lineTo(-16, -332); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(50, -332); c.lineTo(70, -366); c.lineTo(32, -334); c.closePath(); c.fill();

    // 피격 플래시
    if (e.hitFlash > 0 && !e.dead) {
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha = Math.min(0.55, e.hitFlash * 2.6);
      c.fillStyle = '#ffffff';
      c.beginPath(); c.ellipse(-8, -190, 150, 170, 0, 0, Math.PI * 2); c.fill();
      c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
    }
    // 광폭화 화염 파티클 표현(오라 링)
    if (ph === 4 && !e.dead) {
      c.strokeStyle = 'rgba(255,120,120,' + (0.3 + 0.25 * Math.sin(t * 16)) + ')'; c.lineWidth = 5;
      c.beginPath(); c.ellipse(0, -160, 210, 236, 0, 0, Math.PI * 2); c.stroke();
    }
    // [INFINITY WAR] 2차 페이즈 변신 오라
    if (ph2 && !e.dead) {
      c.save(); c.globalCompositeOperation = 'lighter';
      const ag2 = c.createRadialGradient(0, -170, 30, 0, -170, 290);
      ag2.addColorStop(0, 'rgba(255,255,255,0)'); ag2.addColorStop(0.6, hexA(coreCol, 0.22 + 0.12 * Math.sin(t * 10))); ag2.addColorStop(1, hexA(coreCol, 0));
      c.fillStyle = ag2; c.beginPath(); c.ellipse(0, -170, 250, 280, 0, 0, Math.PI * 2); c.fill();
      c.strokeStyle = hexA('#ffffff', 0.28 + 0.2 * Math.sin(t * 8)); c.lineWidth = 4;
      c.beginPath(); c.ellipse(0, -165, 220, 250, 0, 0, Math.PI * 2); c.stroke();
      c.restore();
    }
    c.restore();
  }

  /* ---- 텔레그래프/장판 ---- */
  function drawAreas(c, floorOnly) {
    if (!floorOnly) return;
    for (let i = 0; i < B.areas.length; i++) {
      const a = B.areas[i];
      const prog = a.triggered ? 1 : clamp(a.t / a.delay, 0, 1);
      const col = a.color || '#ff3b5c';
      const fadeK = a.triggered ? Math.max(0, 1 - (a.post || 0) / 0.4) : 1;
      if (fadeK <= 0.01) continue;
      c.save(); c.globalAlpha = fadeK;
      {
        if (a.shape === 'circle') {
          const p = worldToScreen(a.x, a.depth, 0);
          const rx = a.r * B.cam.Z * (0.78 + a.depth * 0.36) * 0.98;
          const ry = rx * 0.36;
          c.save();
          // 바닥 원
          c.fillStyle = hexA(col, 0.10 + 0.16 * prog);
          c.beginPath(); c.ellipse(p.x, p.y, rx, ry, 0, 0, Math.PI * 2); c.fill();
          c.strokeStyle = hexA(col, 0.75); c.lineWidth = 2.4;
          c.setLineDash([10, 6]); c.lineDashOffset = -B.time * 40;
          c.beginPath(); c.ellipse(p.x, p.y, rx, ry, 0, 0, Math.PI * 2); c.stroke();
          c.setLineDash([]);
          // 채워지는 내부
          c.fillStyle = hexA(col, 0.28);
          c.beginPath(); c.ellipse(p.x, p.y, rx * prog, ry * prog, 0, 0, Math.PI * 2); c.fill();
          c.strokeStyle = hexA(col, 0.95); c.lineWidth = 2;
          c.beginPath(); c.ellipse(p.x, p.y, rx * prog, ry * prog, 0, 0, Math.PI * 2); c.stroke();
          if (a.owner !== 'player') {
            // 경고 아이콘
            c.fillStyle = hexA(col, 0.85); c.font = 'bold ' + Math.max(14, Math.round(rx * 0.26)) + 'px Pretendard'; c.textAlign = 'center';
            c.fillText('!', p.x, p.y + Math.max(14, rx * 0.26) * 0.34);
            c.textAlign = 'left';
          } else if (a.telegraph === 'bolt') {
            c.fillStyle = hexA(col, 0.8); c.font = 'bold ' + Math.max(13, Math.round(rx * 0.22)) + 'px Pretendard'; c.textAlign = 'center';
            c.fillText('⚡', p.x, p.y + 6); c.textAlign = 'left';
          }
          c.restore();
        } else if (a.shape === 'rect') {
          const z = B.cam.Z;
          const x1 = (a.x - a.w / 2 - B.cam.x) * z;
          const x2 = (a.x + a.w / 2 - B.cam.x) * z;
          const y1 = floorY(a.depth - a.hd / 2);
          const y2 = floorY(a.depth + a.hd / 2);
          const sx = Math.min(x1, x2), sw = Math.abs(x2 - x1);
          const sy = Math.min(y1, y2), sh = Math.abs(y2 - y1);
          c.save();
          c.fillStyle = hexA(col, 0.12 + 0.16 * prog);
          c.fillRect(sx, sy, sw, sh);
          c.strokeStyle = hexA(col, 0.85); c.lineWidth = 2.4;
          c.setLineDash([12, 7]); c.lineDashOffset = -B.time * 50;
          c.strokeRect(sx, sy, sw, sh);
          c.setLineDash([]);
          // 진행 바
          c.fillStyle = hexA(col, 0.3);
          c.fillRect(sx, sy, sw * prog, sh);
          // 화살표 흐름
          c.fillStyle = hexA(col, 0.8);
          for (let k = 0; k < 6; k++) {
            const ax = sx + sw * (0.15 + k * 0.14) + (B.time * 30 % 40) - 20;
            if (ax < sx + 6 || ax > sx + sw - 6) continue;
            const ay = sy + sh / 2;
            const dirRight = a.owner !== 'player' ? 1 : 1; // 보스는 왼쪽에서 오른쪽? 단순 화살촉
            c.beginPath(); c.moveTo(ax - 6, ay - 5); c.lineTo(ax + 6, ay); c.lineTo(ax - 6, ay + 5); c.closePath(); c.fill();
          }
          c.restore();
        }
      }
      c.restore();
    }
  }

  function hexA(hex, a) {
    if (hex.indexOf('rgba') === 0) return hex;
    const h = hex.replace('#', '');
    const r = parseInt(h.substring(0, 2), 16), g = parseInt(h.substring(2, 4), 16), b = parseInt(h.substring(4, 6), 16);
    return 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';
  }
  function shade(hex, amt) {
    // 색 밝기 조절 (amt -1..1)
    let c = hex.replace('#', '');
    if (c.length === 3) c = c[0] + c[0] + c[1] + c[1] + c[2] + c[2];
    let r = parseInt(c.substring(0, 2), 16), g = parseInt(c.substring(2, 4), 16), b = parseInt(c.substring(4, 6), 16);
    if (amt >= 0) { r = r + (255 - r) * amt; g = g + (255 - g) * amt; b = b + (255 - b) * amt; }
    else { r = r * (1 + amt); g = g * (1 + amt); b = b * (1 + amt); }
    return 'rgb(' + Math.round(r) + ',' + Math.round(g) + ',' + Math.round(b) + ')';
  }

  /* ---- 투사체 ---- */
  function drawProjectiles(c) {
    for (let i = 0; i < B.projectiles.length; i++) {
      const p = B.projectiles[i];
      const pos = worldToScreen(p.x, p.depth, p.y || 55);
      const s = pos.s;
      c.save();
      if (p.kind === 'arc') {
        // 트레일
        const gx = pos.x - (p.vx > 0 ? 1 : -1) * 22 * s;
        const grd = c.createLinearGradient(gx, pos.y, pos.x, pos.y);
        grd.addColorStop(0, 'rgba(95,230,255,0)'); grd.addColorStop(1, 'rgba(95,230,255,0.7)');
        c.strokeStyle = grd; c.lineWidth = 8 * s; c.lineCap = 'round';
        c.beginPath(); c.moveTo(gx, pos.y); c.lineTo(pos.x, pos.y); c.stroke();
        glowCircle(c, pos.x, pos.y, 20 * s, 'rgba(95,230,255,0.9)', '#ffffff');
        c.fillStyle = '#eaffff'; c.beginPath(); c.arc(pos.x, pos.y, 5 * s, 0, Math.PI * 2); c.fill();
      } else if (p.kind === 'shield') {
        c.translate(pos.x, pos.y);
        drawCaptainShield(c, 0, 0, 20 * s, p.spin || 0, true);
        glowCircle(c, 0, 0, 30 * s, 'rgba(159,208,255,0.45)', 'rgba(255,255,255,0.4)');
      } else if (p.kind === 'hammer') {
        c.translate(pos.x, pos.y); c.rotate(p.spin || 0); c.scale(s, s);
        c.strokeStyle = '#5b3a1e'; c.lineWidth = 3.6; c.lineCap = 'round';
        c.beginPath(); c.moveTo(0, 12); c.lineTo(0, -12); c.stroke();
        c.fillStyle = '#c9d6e6'; c.beginPath(); c.roundRect(-13, -26, 26, 17, 4); c.fill();
        c.strokeStyle = 'rgba(2,4,10,0.7)'; c.lineWidth = 1.6; c.stroke();
        glowCircle(c, 0, -18, 28, 'rgba(127,220,255,0.75)', 'rgba(255,255,255,0.8)');
        c.strokeStyle = '#bfefff'; c.lineWidth = 2;
        c.beginPath(); c.moveTo(-12, -26); c.lineTo(-20, -36); c.lineTo(-10, -33); c.stroke();
        c.beginPath(); c.moveTo(12, -24); c.lineTo(20, -33); c.lineTo(11, -32); c.stroke();
      } else if (p.kind === 'missile') {
        c.translate(pos.x, pos.y); c.scale(s, s);
        // 연기 트레일
        c.fillStyle = 'rgba(255,170,80,0.55)';
        c.beginPath(); c.arc(-2, 8, 6, 0, Math.PI * 2); c.fill();
        c.fillStyle = 'rgba(255,220,150,0.8)'; c.beginPath(); c.arc(0, 10, 3.4, 0, Math.PI * 2); c.fill();
        c.rotate(Math.PI / 2);
        c.fillStyle = '#e2e8f0'; c.beginPath(); c.roundRect(-4, -10, 8, 16, 3); c.fill();
        c.fillStyle = '#ff3b5c'; c.beginPath(); c.moveTo(-4, -10); c.lineTo(0, -17); c.lineTo(4, -10); c.closePath(); c.fill();
        glowCircle(c, 0, 8, 12, 'rgba(255,190,90,0.9)', '#fff');
      } else if (p.kind === 'arrow') {
        const dir = p.vx >= 0 ? 1 : -1;
        const acol = p.color || '#ffe9a8';
        const gx = pos.x - dir * 34 * s;
        const grd = c.createLinearGradient(gx, pos.y, pos.x, pos.y);
        grd.addColorStop(0, hexA(acol, 0)); grd.addColorStop(1, hexA(acol, 0.85));
        c.strokeStyle = grd; c.lineWidth = 3.4 * s; c.lineCap = 'round';
        c.beginPath(); c.moveTo(gx, pos.y); c.lineTo(pos.x, pos.y); c.stroke();
        c.save(); c.translate(pos.x, pos.y); c.scale(s * dir, s);
        c.strokeStyle = '#c9a86a'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(-16, 0); c.lineTo(10, 0); c.stroke();
        c.fillStyle = acol; c.beginPath(); c.moveTo(16, 0); c.lineTo(8, -4); c.lineTo(8, 4); c.closePath(); c.fill();
        c.restore();
        if (p.explode) glowCircle(c, pos.x, pos.y, 20 * s, 'rgba(255,140,60,0.7)', '#fff');
        else if (p.chainN) glowCircle(c, pos.x, pos.y, 18 * s, 'rgba(159,232,255,0.8)', '#fff');
        else glowCircle(c, pos.x, pos.y, 12 * s, hexA(acol, 0.5), '#fff');
      } else if (p.kind === 'mystic') {
        const mdir = p.vx >= 0 ? 1 : -1;
        const mcol = p.color || '#ff9a3d';
        const gx = pos.x - mdir * 40 * s;
        const grd = c.createLinearGradient(gx, pos.y, pos.x, pos.y);
        grd.addColorStop(0, hexA(mcol, 0)); grd.addColorStop(1, hexA(mcol, 0.85));
        c.strokeStyle = grd; c.lineWidth = (p.radius > 26 ? 9 : 6) * s; c.lineCap = 'round';
        c.beginPath(); c.moveTo(gx, pos.y); c.lineTo(pos.x, pos.y); c.stroke();
        glowCircle(c, pos.x, pos.y, (p.radius + 8) * s, hexA(mcol, 0.9), '#fff6e0');
        c.fillStyle = '#fff3c4'; c.beginPath(); c.arc(pos.x, pos.y, (p.radius > 26 ? 7 : 4.6) * s, 0, Math.PI * 2); c.fill();
        c.strokeStyle = 'rgba(255,209,102,0.9)'; c.lineWidth = 2 * s;
        c.save(); c.translate(pos.x, pos.y); c.scale(1, 0.55); c.rotate(B.time * 7 * mdir);
        c.beginPath(); c.arc(0, 0, (p.radius + 6) * s, 0, Math.PI * 2); c.stroke();
        c.restore();
      } else if (p.kind === 'vision') {
        const dir = p.vx >= 0 ? 1 : -1;
        const gx = pos.x - dir * 36 * s;
        const grd = c.createLinearGradient(gx, pos.y, pos.x, pos.y);
        grd.addColorStop(0, 'rgba(125,249,255,0)'); grd.addColorStop(1, 'rgba(125,249,255,0.8)');
        c.strokeStyle = grd; c.lineWidth = 7 * s; c.lineCap = 'round';
        c.beginPath(); c.moveTo(gx, pos.y); c.lineTo(pos.x, pos.y); c.stroke();
        glowCircle(c, pos.x, pos.y, 18 * s, 'rgba(125,249,255,0.9)', '#ffffff');
        c.fillStyle = '#eaffff'; c.beginPath(); c.arc(pos.x, pos.y, 4.4 * s, 0, Math.PI * 2); c.fill();
      } else if (p.kind === 'doomorb') {
        glowCircle(c, pos.x, pos.y, 22 * s, 'rgba(125,255,176,0.9)', '#eafff2');
        c.fillStyle = '#0d2c22'; c.beginPath(); c.arc(pos.x, pos.y, 5 * s, 0, Math.PI * 2); c.fill();
        c.strokeStyle = 'rgba(125,255,176,0.6)'; c.lineWidth = 2.4 * s;
        c.beginPath(); c.arc(pos.x, pos.y, 11 * s, B.time * 6, B.time * 6 + 2.4); c.stroke();
      } else if (p.kind === 'ebolt') {
        glowCircle(c, pos.x, pos.y, 20 * s, 'rgba(255,138,61,0.9)', '#fff6e0');
        c.fillStyle = '#fff1d6'; c.beginPath(); c.arc(pos.x, pos.y, 5 * s, 0, Math.PI * 2); c.fill();
        c.strokeStyle = 'rgba(255,138,61,0.5)'; c.lineWidth = 3 * s;
        c.beginPath(); c.moveTo(pos.x - p.vx * 0.03 * s, pos.y); c.lineTo(pos.x, pos.y); c.stroke();
      } else if (p.kind === 'orb') {
        glowCircle(c, pos.x, pos.y, 26 * s, 'rgba(192,132,252,0.9)', '#f5eaff');
        c.fillStyle = '#f0e0ff'; c.beginPath(); c.arc(pos.x, pos.y, 6 * s, 0, Math.PI * 2); c.fill();
      }
      c.restore();
    }
  }

  /* ---- 이펙트 ---- */
  function drawEffects(c) {
    const Z = B.cam.Z;
    for (let i = 0; i < B.effects.length; i++) {
      const fx = B.effects[i];
      const k = clamp(fx.life / fx.maxLife, 0, 1);
      const a = 1 - k; // 0 → 1 진행
      const pos = worldToScreen(fx.x, fx.depth, fx.z || 0);
      const s = pos.s;
      c.save();
      if (fx.kind === 'ring') {
        const R = fx.r * s * (0.25 + 0.75 * a) * (0.78 + fx.depth * 0.36) / 0.98;
        c.globalAlpha = k;
        c.strokeStyle = fx.color; c.lineWidth = (fx.big ? 10 : 5) * k * s + 1.5;
        c.beginPath(); c.ellipse(pos.x, pos.y, R, R * 0.36, 0, 0, Math.PI * 2); c.stroke();
        c.globalAlpha = k * 0.4;
        c.beginPath(); c.ellipse(pos.x, pos.y, R * 0.72, R * 0.26, 0, 0, Math.PI * 2); c.stroke();
      } else if (fx.kind === 'slash') {
        const dir = fx.dir || 1;
        c.globalAlpha = k;
        c.strokeStyle = fx.color; c.lineWidth = 7 * s * k + 1;
        c.lineCap = 'round';
        c.beginPath();
        c.arc(pos.x, pos.y - 4 * s, fx.r * s * 0.82, dir > 0 ? -1.15 + a * 0.7 : Math.PI - 0.7 - a * 0.7, dir > 0 ? 0.5 + a * 0.7 : Math.PI + 1.15 - a * 0.7, dir < 0);
        c.stroke();
        c.globalAlpha = k * 0.55; c.strokeStyle = '#ffffff'; c.lineWidth = 2.5 * s;
        c.stroke();
      } else if (fx.kind === 'beam') {
        const dir = fx.dir || 1;
        const x0 = pos.x, x1 = pos.x + dir * fx.len * Z;
        const y = pos.y;
        const w = fx.w * s * (fx.big ? (0.65 + 0.35 * Math.sin(a * Math.PI)) : (0.5 + 0.5 * Math.sin(Math.min(1, a * 1.6) * Math.PI)));
        const alpha = k > 0.25 ? 1 : k / 0.25;
        c.globalAlpha = alpha;
        // 외곽 글로우
        const g = c.createLinearGradient(0, y - w, 0, y + w);
        g.addColorStop(0, hexA(fx.color, 0)); g.addColorStop(0.5, hexA(fx.color, 0.85)); g.addColorStop(1, hexA(fx.color, 0));
        c.fillStyle = g;
        const bx = Math.min(x0, x1);
        c.fillRect(bx, y - w, Math.abs(x1 - x0), w * 2);
        // 흰 코어
        c.fillStyle = 'rgba(255,255,255,' + (0.95 * alpha) + ')';
        c.fillRect(bx, y - w * 0.32, Math.abs(x1 - x0), w * 0.64);
        // 발사 지점 링
        c.strokeStyle = '#ffffff'; c.lineWidth = 4 * s * k;
        c.beginPath(); c.ellipse(x0, y, w * 0.7, w * 1.5, 0, 0, Math.PI * 2); c.stroke();
        if (fx.big) {
          // 흐르는 에너지 링
          c.strokeStyle = 'rgba(255,255,255,0.45)'; c.lineWidth = 2.5 * s;
          for (let j = 0; j < 5; j++) {
            const rx = x0 + ((B.time * 1400 + j * 220) % Math.abs(x1 - x0)) * dir;
            if ((dir > 0 && rx > x1) || (dir < 0 && rx < x1)) continue;
            c.beginPath(); c.ellipse(rx, y, w * 0.36, w * 0.8, 0, 0, Math.PI * 2); c.stroke();
          }
        }
      } else if (fx.kind === 'muzzle') {
        const p2 = worldToScreen(fx.x, fx.depth, fx.z || 60);
        glowCircle(c, p2.x, p2.y, 26 * p2.s * (0.6 + a), fx.color || '#9ff3ff', '#ffffff');
      } else if (fx.kind === 'impact') {
        const R = fx.r * s * (0.4 + 0.6 * a);
        c.globalAlpha = k;
        const g = c.createRadialGradient(pos.x, pos.y - 20 * s, 0, pos.x, pos.y - 20 * s, R);
        g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(0.35, hexA(fx.color, 0.65)); g.addColorStop(1, hexA(fx.color, 0));
        c.fillStyle = g;
        c.beginPath(); c.arc(pos.x, pos.y - 20 * s, R, 0, Math.PI * 2); c.fill();
        c.strokeStyle = hexA(fx.color, 0.8); c.lineWidth = 3 * s * k;
        c.beginPath(); c.ellipse(pos.x, pos.y, R * 0.9, R * 0.32, 0, 0, Math.PI * 2); c.stroke();
      } else if (fx.kind === 'bolt') {
        // 하늘에서 내리꽂히는 번개
        const p2 = worldToScreen(fx.x, fx.depth, 0);
        c.globalAlpha = Math.max(0, k * 1.2);
        const topY = -20, botY = p2.y - 6;
        const x = p2.x;
        const jag = fx.big ? 34 : 22;
        for (let pass = 0; pass < 2; pass++) {
          c.strokeStyle = pass === 0 ? hexA(fx.color, 0.5) : '#ffffff';
          c.lineWidth = (pass === 0 ? (fx.big ? 16 : 8) : (fx.big ? 5 : 3)) * s * (0.6 + 0.4 * k);
          c.lineJoin = 'round'; c.lineCap = 'round';
          c.beginPath();
          const steps = 7;
          c.moveTo(x + (Math.random() - 0.5) * 16, topY);
          for (let j = 1; j <= steps; j++) {
            const yy = topY + (botY - topY) * j / steps;
            const xx = x + (j === steps ? 0 : (Math.random() - 0.5) * jag * (j % 2 ? 1.2 : 0.5));
            c.lineTo(xx, yy);
          }
          c.stroke();
        }
        // 착지 섬광
        const R = (fx.r || 100) * s * (0.4 + 0.6 * a);
        glowCircle(c, p2.x, p2.y, R, hexA(fx.color, 0.75), 'rgba(255,255,255,0.95)');
        c.strokeStyle = hexA(fx.color, 0.9); c.lineWidth = 3;
        c.beginPath(); c.ellipse(p2.x, p2.y, R * 0.9 * a, R * 0.32 * a, 0, 0, Math.PI * 2); c.stroke();
      } else if (fx.kind === 'chain') {
        const p1 = worldToScreen(fx.x1, fx.d1, fx.z1 || 55);
        const p2 = worldToScreen(fx.x2, fx.d2, fx.z2 || 55);
        c.globalAlpha = k; c.strokeStyle = fx.color || '#bfefff'; c.lineWidth = 3.4; c.lineJoin = 'round';
        c.beginPath(); c.moveTo(p1.x, p1.y);
        const mx = (p1.x + p2.x) / 2 + (Math.random() - 0.5) * 30, my = (p1.y + p2.y) / 2 - 24;
        c.quadraticCurveTo(mx, my, p2.x, p2.y); c.stroke();
        c.strokeStyle = '#ffffff'; c.lineWidth = 1.4; c.stroke();
      } else if (fx.kind === 'explosion') {
        const R = fx.r * s * (0.45 + 0.75 * a);
        c.globalAlpha = Math.max(0, k * 1.1);
        const g = c.createRadialGradient(pos.x, pos.y - 12 * s, 0, pos.x, pos.y - 12 * s, R);
        g.addColorStop(0, 'rgba(255,255,230,0.95)');
        g.addColorStop(0.3, hexA(fx.color || '#ffb347', 0.8));
        g.addColorStop(0.7, hexA(fx.color || '#ffb347', 0.35));
        g.addColorStop(1, hexA(fx.color || '#ffb347', 0));
        c.fillStyle = g;
        c.beginPath(); c.arc(pos.x, pos.y - 12 * s, R, 0, Math.PI * 2); c.fill();
        c.strokeStyle = hexA(fx.color || '#ffb347', 0.8); c.lineWidth = 3 * s * k;
        c.beginPath(); c.ellipse(pos.x, pos.y, R * 0.95, R * 0.34, 0, 0, Math.PI * 2); c.stroke();
      } else if (fx.kind === 'spawn') {
        const R = 44 * s * (0.6 + 0.6 * a);
        c.globalAlpha = k * 0.85;
        c.strokeStyle = fx.color || '#ff3b5c'; c.lineWidth = 3.4;
        c.beginPath(); c.ellipse(pos.x, pos.y, R, R * 0.36, 0, 0, Math.PI * 2); c.stroke();
        c.beginPath(); c.ellipse(pos.x, pos.y, R * 0.55, R * 0.2, 0, 0, Math.PI * 2); c.stroke();
      } else if (fx.kind === 'guard') {
        const h = activeHero();
        if (h) {
          const p2 = worldToScreen(h.x, h.depth, 62);
          c.globalAlpha = 0.35 + 0.35 * Math.sin(B.time * 22);
          c.strokeStyle = fx.color || '#9fd0ff'; c.lineWidth = 4;
          c.beginPath(); c.arc(p2.x, p2.y, 46 * p2.s, 0, Math.PI * 2); c.stroke();
          c.fillStyle = 'rgba(120,190,255,0.12)'; c.fill();
        }
      } else if (fx.kind === 'dash') {
        c.globalAlpha = k * 0.6;
        c.fillStyle = fx.color || '#9fd0ff';
        c.beginPath(); c.ellipse(pos.x - (fx.dir || 1) * 30 * s * a, pos.y - 40 * s, 18 * s * (1 - a * 0.4), 40 * s, 0, 0, Math.PI * 2); c.fill();
      } else if (fx.kind === 'ultShield') {
        const h = activeHero();
        if (h) {
          const p2 = worldToScreen(h.x, h.depth, 64);
          for (let j = 0; j < 3; j++) {
            const ang = B.time * 9 + j * Math.PI * 2 / 3;
            const shx = p2.x + Math.cos(ang) * 90 * p2.s, shy = p2.y + Math.sin(ang) * 30 * p2.s;
            drawCaptainShield(c, shx, shy, 22 * p2.s * (0.8 + 0.2 * k), ang, true);
          }
        }
      } else if (fx.kind === 'cracks') {
        const R = fx.r * s;
        c.globalAlpha = Math.min(1, k * 1.6);
        c.strokeStyle = hexA(fx.color || '#ffb347', 0.85);
        c.lineWidth = 3.4 * s * (0.5 + 0.5 * k);
        const seedBase = Math.floor(fx.x + fx.depth * 100);
        for (let j = 0; j < 7; j++) {
          const ang = (j / 7) * Math.PI * 2 + rnd1(seedBase + j) * 0.6;
          let px = pos.x, py = pos.y;
          c.beginPath(); c.moveTo(px, py);
          const len = R * (0.45 + rnd1(seedBase + j * 3.1) * 0.55);
          for (let seg = 1; seg <= 4; seg++) {
            const kk = seg / 4;
            const jitter = (rnd1(seedBase + j * 7 + seg) - 0.5) * 0.5;
            px = pos.x + Math.cos(ang + jitter) * len * kk;
            py = pos.y + Math.sin(ang + jitter) * len * kk * 0.36;
            c.lineTo(px, py);
          }
          c.stroke();
        }
        glowCircle(c, pos.x, pos.y, R * 0.5, hexA(fx.color || '#ffb347', 0.35), hexA(fx.color || '#ffb347', 0.5));
      } else if (fx.kind === 'magicCircle') {
        const R = fx.r * s;
        c.globalAlpha = Math.min(1, k * 1.8);
        c.save(); c.translate(pos.x, pos.y); c.scale(1, 0.38);
        c.strokeStyle = fx.color || '#7dffb0'; c.lineWidth = 3.2 * s;
        c.beginPath(); c.arc(0, 0, R, 0, Math.PI * 2); c.stroke();
        c.lineWidth = 2 * s; c.beginPath(); c.arc(0, 0, R * 0.72, 0, Math.PI * 2); c.stroke();
        c.beginPath(); c.arc(0, 0, R * 0.4, 0, Math.PI * 2); c.stroke();
        c.beginPath();
        for (let j = 0; j < 6; j++) {
          const a1 = B.time * 1.5 + j * Math.PI / 3;
          const a2 = B.time * 1.5 + (j + 2) * Math.PI / 3;
          c.moveTo(Math.cos(a1) * R * 0.72, Math.sin(a1) * R * 0.72);
          c.lineTo(Math.cos(a2) * R * 0.72, Math.sin(a2) * R * 0.72);
        }
        c.stroke();
        c.fillStyle = hexA(fx.color || '#7dffb0', 0.12); c.beginPath(); c.arc(0, 0, R, 0, Math.PI * 2); c.fill();
        c.restore();
      } else if (fx.kind === 'portal') {
        const R = (fx.r || 46) * s * (0.55 + 0.45 * a);
        c.globalAlpha = Math.min(1, k * 1.6);
        c.save(); c.translate(pos.x, pos.y); c.scale(1, 1.25); c.rotate(B.time * 2.4);
        const pg = c.createRadialGradient(0, 0, R * 0.1, 0, 0, R);
        pg.addColorStop(0, 'rgba(255,243,196,0.75)'); pg.addColorStop(0.45, hexA(fx.color || '#ff9a3d', 0.6)); pg.addColorStop(1, 'rgba(120,40,220,0.0)');
        c.fillStyle = pg; c.beginPath(); c.arc(0, 0, R, 0, Math.PI * 2); c.fill();
        c.strokeStyle = fx.color || '#ff9a3d'; c.lineWidth = 4 * s; c.beginPath(); c.arc(0, 0, R, 0, Math.PI * 2); c.stroke();
        c.strokeStyle = '#b06cff'; c.lineWidth = 2.4 * s; c.beginPath(); c.arc(0, 0, R * 0.72, 0, Math.PI * 2); c.stroke();
        c.setLineDash([6 * s, 5 * s]); c.strokeStyle = 'rgba(255,209,102,0.9)'; c.beginPath(); c.arc(0, 0, R * 0.88, 0, Math.PI * 2); c.stroke(); c.setLineDash([]);
        c.restore();
      } else if (fx.kind === 'arrowRain') {
        const R = (fx.r || 100) * s * (0.5 + 0.5 * a);
        const topY = -20;
        c.globalAlpha = Math.max(0, k * 1.4);
        for (let j = 0; j < 5; j++) {
          const axp = pos.x + (rnd1(j * 3.7 + fx.x) - 0.5) * R * 1.2;
          const tipY = pos.y - 4 - a * 10;
          c.strokeStyle = '#ffe9a8'; c.lineWidth = 2.6 * s;
          c.beginPath(); c.moveTo(axp + 20, topY); c.lineTo(axp, tipY); c.stroke();
          c.fillStyle = fx.color || '#ffd166';
          c.beginPath(); c.moveTo(axp, tipY + 6 * s); c.lineTo(axp - 4 * s, tipY - 6 * s); c.lineTo(axp + 4 * s, tipY - 6 * s); c.closePath(); c.fill();
        }
        glowCircle(c, pos.x, pos.y, R * 0.75, hexA(fx.color || '#ffd166', 0.5), '#fff');
      } else if (fx.kind === 'rareDrop' || fx.kind === 'legendaryDrop') {
        const R = (fx.r || 90) * s * (0.6 + 0.6 * a);
        const y2 = pos.y - a * 160 * s;
        const g = c.createLinearGradient(pos.x, y2 + R, pos.x, y2 - R * 2.2);
        g.addColorStop(0, hexA(fx.color || '#ffd166', 0.75)); g.addColorStop(1, hexA(fx.color || '#ffd166', 0));
        c.fillStyle = g; c.fillRect(pos.x - R * 0.35, y2 - R * 2.2, R * 0.7, R * 3.2);
        glowCircle(c, pos.x, y2, R * 0.7, hexA(fx.color || '#ffd166', 0.9), '#ffffff');
        drawStar(c, pos.x, y2, 16 * s * (0.8 + 0.4 * Math.sin(B.time * 10)), '#ffffff');
      } else if (fx.kind === 'meteor') {
        const yF = pos.y - (1 - a) * B.H * 0.85;
        c.globalAlpha = k * 0.85; c.strokeStyle = '#ff7a2d'; c.lineWidth = 8 * s;
        c.beginPath(); c.moveTo(pos.x + 70 * s, yF - 220 * s); c.lineTo(pos.x, yF); c.stroke();
        glowCircle(c, pos.x, yF, 34 * s, hexA('#ff7a2d', 0.9), '#fff3c4');
        c.globalAlpha = 0.45 + 0.35 * Math.sin(B.time * 18);
        c.strokeStyle = '#ff3b5c'; c.lineWidth = 3;
        c.beginPath(); c.ellipse(pos.x, pos.y, fx.r * s, fx.r * s * 0.36, 0, 0, Math.PI * 2); c.stroke();
      } else if (fx.kind === 'charge' || fx.kind === 'core' || fx.kind === 'orbit' || fx.kind === 'ultShield' || fx.kind === 'crater') {
        const R = (fx.r || 90) * s * (0.4 + 0.7 * a);
        c.globalAlpha = Math.min(1, k * 1.2);
        glowCircle(c, pos.x, pos.y - (fx.kind === 'core' ? 50 * s : 16 * s), R, hexA(fx.color || '#ffd166', 0.55), hexA(fx.color || '#ffd166', 0.9));
        c.strokeStyle = fx.color || '#ffd166'; c.lineWidth = 3 * s;
        c.beginPath(); c.ellipse(pos.x, pos.y, R * 1.15, R * 0.4, 0, 0, Math.PI * 2); c.stroke();
      } else if (fx.kind === 'warning') {
        c.globalAlpha = 0.5 + 0.4 * Math.sin(B.time * 30);
        c.fillStyle = hexA(fx.color || '#ff3b5c', 0.9);
        c.font = 'bold ' + Math.round(18 * s) + 'px Pretendard';
        c.textAlign = 'center';
        c.fillText('⚠', pos.x, pos.y - 12);
        c.textAlign = 'left';
      }
      c.restore();
    }
  }

  /* ---- 파티클 / 데미지 숫자 ---- */
  function drawParticles(c) {
    for (let i = 0; i < B.particles.length; i++) {
      const p = B.particles[i];
      const pos = worldToScreen(p.x, p.depth, p.z);
      const s = B.cam.Z * (0.8 + p.depth * 0.34);
      const lifeK = clamp(p.life / p.maxLife, 0, 1);
      c.save();
      if (p.add) c.globalCompositeOperation = 'lighter';
      c.globalAlpha = Math.min(1, lifeK * 1.6);
      c.fillStyle = p.color;
      if (p.streak) {
        const vx = p.vx * 0.028, vz = (p.vz || 0) * 0.028;
        c.strokeStyle = p.color; c.lineWidth = Math.max(1.2, p.size * s * 0.85); c.lineCap = 'round';
        c.beginPath(); c.moveTo(pos.x, pos.y); c.lineTo(pos.x - vx * s, pos.y + vz * s); c.stroke();
      } else {
        c.beginPath(); c.arc(pos.x, pos.y, Math.max(0.8, p.size * s * (0.4 + 0.6 * lifeK)), 0, Math.PI * 2); c.fill();
      }
      c.restore();
    }
  }

  function drawDmgTexts(c) {
    c.save();
    c.textAlign = 'center';
    for (let i = 0; i < B.dmgTexts.length; i++) {
      const d = B.dmgTexts[i];
      const pos = worldToScreen(d.x, d.depth, d.z);
      const k = clamp(d.life / d.maxLife, 0, 1);
      const size = Math.max(10, d.size * (0.85 + 0.3 * (1 - k)) * (B.narrow ? 1.05 : 1.1));
      c.globalAlpha = Mathmin(1, k * 1.8);
      c.font = '800 ' + size + 'px "Barlow Condensed", Pretendard, sans-serif';
      c.lineWidth = Math.max(2.5, size * 0.2);
      c.strokeStyle = 'rgba(4,6,12,0.85)';
      c.strokeText(d.text, pos.x, pos.y);
      c.fillStyle = d.color;
      c.fillText(d.text, pos.x, pos.y);
    }
    c.restore();
  }
  function Mathmin(a, b) { return Math.min(a, b); }

  function drawOverlay(c) {
    const W = B.W, H = B.H;
    // 저체력 경고 비네트
    let hp = 0, mx = 0;
    B.heroes.forEach(function (x) { hp += Math.max(0, x.hp); mx += x.maxHp; });
    const pct = mx ? hp / mx : 1;
    if (pct < 0.3 && B.phase === 'fight') {
      const a = 0.22 + 0.12 * Math.sin(B.time * 6);
      const g = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.72);
      g.addColorStop(0, 'rgba(255,30,60,0)'); g.addColorStop(1, 'rgba(255,30,60,' + a + ')');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
    }
    // 상시 비네트
    const vg = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.45, W / 2, H / 2, Math.max(W, H) * 0.78);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.42)');
    c.fillStyle = vg; c.fillRect(0, 0, W, H);
  }


  /* =====================================================================
   * v3.0 전투 이벤트 시스템 (16종)
   * 랜덤 보스/BOSS RAID · 보스 페이즈 · MASSIVE WAVE · 긴급 지원 · 생존 미션 ·
   * KILL STREAK(10/25/50/100) · ULTIMATE READY · RARE/LEGENDARY DROP ·
   * 보스 처치 · 웨이브 보상 · METEOR IMPACT · RAGE MODE · ULTIMATE CHAIN ·
   * FINAL BOSS · VICTORY CEREMONY · 필살기 FINISH
   * ===================================================================== */
  function makeEvState() {
    return {
      meteorT: 15, massiveT: 24, supportT: 20, survivalT: 34, rageStartT: 44,
      rageT: 0, survival: null, support: null, totalTriggered: {}
    };
  }

  function evBanner(title, sub, color, dur) {
    if (!el['hud-event-banner']) return;
    if (el['heb-title']) el['heb-title'].textContent = title || '';
    if (el['heb-sub']) el['heb-sub'].textContent = sub || '';
    const b = el['hud-event-banner'];
    b.style.setProperty('--evc', color || '#ffd166');
    b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
    B.evBannerT = dur || 1.6;
    if (B.ev) B.ev.lastBanner = title || '';
  }

  function showBlackout(tag, title, sub, ms) {
    const bo = el['event-blackout']; if (!bo) return;
    if (el['eb-tag']) el['eb-tag'].textContent = tag || 'WARNING';
    if (el['eb-title']) el['eb-title'].textContent = title || '';
    if (el['eb-sub']) el['eb-sub'].textContent = sub || '';
    bo.classList.remove('out'); bo.classList.add('show');
    if (B._boHide) clearTimeout(B._boHide);
    if (B._boOut) clearTimeout(B._boOut);
    const dur = ms || 1500;
    B._boOut = setTimeout(function () { bo.classList.add('out'); }, Math.max(200, dur - 350));
    B._boHide = setTimeout(function () { bo.classList.remove('show'); bo.classList.remove('out'); }, dur);
  }

  function edgeFlash(color, strength) {
    if (!el['battle-edge']) return;
    const c = color || '#ffffff';
    const st = Math.min(1, strength != null ? strength : 0.6);
    el['battle-edge'].style.boxShadow = 'inset 0 0 120px 30px ' + hexA(c, 0.72 * st) + ', inset 0 0 26px 6px ' + hexA('#ffffff', 0.32 * st);
    el['battle-edge'].classList.add('on');
    B.edgeT = Math.max(B.edgeT || 0, 0.3);
  }

  function evTick(dt, realDt) {
    const ev = B.ev; if (!ev) return;
    if (B.phase !== 'fight') return;
    const h = activeHero(); if (!h) return;

    // RAGE MODE 카운트다운
    if (ev.rageT > 0) {
      ev.rageT = Math.max(0, ev.rageT - dt);
      if (ev.rageT === 0) addDmgText(h.x, h.depth, 160, 'RAGE MODE 종료', '#ffb347', false, 13);
    }
    // 제한 시간 생존 미션
    if (ev.survival) {
      ev.survival.t -= dt;
      if (ev.survival.t <= 0) {
        const bonus = ev.survival.bonus || 600;
        ev.survival = null; B.bonusGold += bonus; B.ult = Math.min(100, B.ult + 20);
        evBanner('SURVIVAL CLEAR!', '생존 미션 완료 · 🪙 +' + bonus + ' · 궁극기 +20%', '#4ade80', 1.9);
        playSfx('victory'); playSfx('mission', 200); flashScreen('#4ade80', 0.15); vibrate(2);
        addEffect({ kind: 'ring', x: h.x, depth: h.depth, z: 0, r: 280, life: 0.6, color: '#4ade80', big: true });
        ev.totalTriggered.survivalClear = (ev.totalTriggered.survivalClear || 0) + 1;
      }
    }
    // 긴급 지원 요청 판정
    if (ev.support) {
      ev.support.t -= dt;
      if (ev.support.t <= 0) {
        if (ev.support.got >= ev.support.need) supportRequestComplete();
        else {
          ev.support = null;
          evBanner('긴급 지원 실패', '제한 시간 내 지원 목표 미달성', '#9fd9ff', 1.4);
          playSfx('error', 200);
        }
      }
    }
    // 정기 이벤트 타이머
    ev.meteorT -= dt; ev.massiveT -= dt; ev.supportT -= dt; ev.survivalT -= dt; ev.rageStartT -= dt;
    if (ev.meteorT <= 0) { ev.meteorT = 34 + Math.random() * 14; triggerMeteorImpact(); }
    if (ev.massiveT <= 0) { ev.massiveT = 32 + Math.random() * 16; triggerMassiveWave(); }
    if (!ev.support && ev.supportT <= 0) { ev.supportT = 44 + Math.random() * 14; triggerSupportRequest(); }
    if (!ev.survival && ev.survivalT <= 0) { ev.survivalT = 58 + Math.random() * 16; triggerSurvivalMission(); }
    if (ev.rageT <= 0 && ev.rageStartT <= 0) { ev.rageStartT = 62 + Math.random() * 16; triggerRageMode(); }

    // 필살기 게이지 100% 도달 알림
    if (B.ult >= 100 && !B.ultAnim && !B.ultReadyNotified && h.alive) {
      B.ultReadyNotified = true;
      evBanner('ULTIMATE READY', h.cfg.name + ' · ' + h.cfg.skills[3].name + ' 발동 가능 (R)', '#ffe066', 1.7);
      playSfx('ultReady'); flashScreen('#ffe066', 0.12); addShake(4); vibrate(1, 50); edgeFlash('#ffe066', 0.6);
      addEffect({ kind: 'ring', x: h.x, depth: h.depth, z: 0, r: 180, life: 0.5, color: '#ffe066', big: false });
      ev.totalTriggered.ultReady = (ev.totalTriggered.ultReady || 0) + 1;
    }
    if (B.ult < 90 && !B.ultAnim) B.ultReadyNotified = false;
  }

  function triggerMeteorImpact() {
    const h = activeHero(); if (!h || !B.ev) return;
    const ev = B.ev;
    ev.totalTriggered.meteor = (ev.totalTriggered.meteor || 0) + 1;
    evBanner('METEOR IMPACT', '운석 낙하 경보! 광역 충격파가 전장을 강타합니다', '#ff7a2d', 2.1);
    showBlackout('WARNING', 'METEOR IMPACT', '운석이 전장에 낙하합니다', 900);
    playSfx('meteorAlarm'); flashScreen('#ff7a2d', 0.2); addShake(10); vibrate(2); edgeFlash('#ff7a2d', 0.8);
    const n = 5;
    const baseDmg = Math.max(40, (h.stats ? h.stats.atk : 100) * 2.6);
    for (let k = 0; k < n; k++) {
      (function (idx) {
        const alive = B.enemies.filter(function (e) { return !e.dead; });
        let tx = h.x + rand(180, 720), td = clamp(rand(0.25, 0.85), 0.2, 0.88);
        if (alive.length) { const pick = alive[idx % alive.length]; tx = pick.x + rand(-40, 40); td = clamp(pick.depth + rand(-0.08, 0.08), 0.2, 0.88); }
        tx = clamp(tx, 70, B.worldLen - 70);
        const delay = 0.9 + idx * 0.22;
        addEffect({ kind: 'meteor', x: tx, depth: td, z: 0, r: 150, life: delay, color: '#ff7a2d' });
        addArea({
          shape: 'circle', x: tx, depth: td, r: 150, delay: delay, dmg: baseDmg, owner: 'player', src: 'event',
          color: '#ff7a2d', telegraph: 'meteor', kb: 240, launch: 0.6, stun: 0.45, hitstop: 0.05, shake: 16,
          onTrigger: function (ax, ad) {
            addEffect({ kind: 'explosion', x: ax, depth: ad, z: 40, r: 170, life: 0.5, color: '#ff7a2d' });
            addEffect({ kind: 'ring', x: ax, depth: ad, z: 0, r: 260, life: 0.5, color: '#ffb347', big: true });
            addEffect({ kind: 'crater', x: ax, depth: ad, z: 0, r: 130, life: 2.4, color: '#ff7a2d' });
            spawnSparks(ax, ad, 50, '#ffb347', 22, 420, { up: 160 });
            spawnSmoke(ax, ad, 'rgba(120,90,70,0.5)', 6);
            flashScreen('#ffb347', 0.22); addShake(16); vibrate(2); edgeFlash('#ff7a2d', 0.9);
            playSfx('groundSfx'); playSfx('explodeSfx', 90);
          }
        });
      })(k);
    }
  }

  function triggerMassiveWave() {
    const h = activeHero(); if (!h || !B.ev) return;
    const ev = B.ev;
    ev.totalTriggered.massive = (ev.totalTriggered.massive || 0) + 1;
    evBanner('MASSIVE WAVE', '거대 적군 침공! 정예 병력이 돌진합니다', '#ff3b5c', 2.1);
    showBlackout('WARNING', 'MASSIVE WAVE', '대규모 적군 출현', 950);
    playSfx('massiveWave'); playSfx('bossAlarm', 300); flashScreen('#ff3b5c', 0.22); addShake(12); vibrate(2); edgeFlash('#ff3b5c', 0.9);
    const baseX = h.x;
    const pool = ['trooper', 'bulwark', 'gunner', 'trooper', 'drone', 'sorcerer', 'trooper'];
    for (let i = 0; i < pool.length; i++) {
      const type = pool[i];
      const ex = clamp(baseX + 360 + (i % 4) * 80 + rand(-16, 16), baseX + 240, B.worldLen - 80);
      const elite = i < 2 && (type === 'bulwark' || type === 'trooper');
      const mh = (B.diff && B.diff.enemyHpScale != null) ? B.diff.enemyHpScale : (B.stage ? B.stage.scale : 1);
      const ma = (B.diff && B.diff.enemyAtkScale != null) ? B.diff.enemyAtkScale : (B.stage ? (B.stage.atkScale || 1) : 1);
      const e = spawnEnemy(type, {
        x: ex, depth: rand(0.26, 0.84), elite: elite, midBoss: elite,
        hpScale: mh * 1.15, atkScale: ma * 1.08,
        spdMul: (B.diff && B.diff.spdMul) || 1, atkRateMul: (B.diff && B.diff.atkRateMul) || 1, aiLevel: (B.diff && B.diff.aiLevel) || 1
      });
      if (e) { e.chargeWave = true; e.spd *= 1.22; e.windup = 0; e.attackCd = 0.4; }
    }
    B.gateLockX = Math.min(B.worldLen - 120, baseX + 480);
  }

  function triggerSupportRequest() {
    const ev = B.ev; if (!ev) return;
    const need = 5;
    ev.support = { need: need, got: 0, t: 14, bonus: 400 };
    ev.totalTriggered.support = (ev.totalTriggered.support || 0) + 1;
    evBanner('긴급 지원 요청', '14초 안에 적 ' + need + '명 처치 시 아군 버프 + 보상', '#38bdf8', 2.1);
    playSfx('supportBeep'); playSfx('mission', 220);
    const h = activeHero();
    if (h) addDmgText(h.x, h.depth, 150, '긴급 지원 요청!', '#38bdf8', false, 15);
  }

  function supportRequestComplete() {
    const ev = B.ev; if (!ev || !ev.support) return;
    const bonus = ev.support.bonus || 400;
    ev.support = null; B.bonusGold += bonus; B.ult = Math.min(100, B.ult + 25);
    const h = activeHero();
    if (h) {
      h.hp = Math.min(h.maxHp, h.hp + h.maxHp * 0.2);
      addEffect({ kind: 'guard', x: h.x, depth: h.depth, z: 60, life: 2.4, follow: h, color: '#4ade80' });
      addDmgText(h.x, h.depth, 160, '지원 완료!', '#4ade80', true, 20);
    }
    evBanner('지원 완료!', '아군 버프: 체력 +20% · 궁극기 +25% · 🪙 +' + bonus, '#4ade80', 2.0);
    playSfx('victory'); flashScreen('#4ade80', 0.16); vibrate(2);
    ev.totalTriggered.supportClear = (ev.totalTriggered.supportClear || 0) + 1;
  }

  function triggerSurvivalMission() {
    const ev = B.ev; if (!ev) return;
    const dur = 15, bonus = 600;
    ev.survival = { t: dur, bonus: bonus };
    ev.totalTriggered.survival = (ev.totalTriggered.survival || 0) + 1;
    evBanner('SURVIVAL MISSION', dur + '초간 생존하라! 클리어 보너스 🪙 +' + bonus, '#4ade80', 2.1);
    playSfx('survivalAlert');
  }

  function triggerRageMode() {
    const ev = B.ev; if (!ev) return;
    const h = activeHero(); if (!h) return;
    ev.rageT = 10;
    ev.totalTriggered.rage = (ev.totalTriggered.rage || 0) + 1;
    evBanner('RAGE MODE', '10초간 공격력 ×1.6 — 붉은 황금 오라 폭주!', '#ffb347', 2.0);
    playSfx('rageBurst'); flashScreen('#ff7a2d', 0.25); addShake(10); vibrate(3); edgeFlash('#ffb347', 0.9);
    addEffect({ kind: 'ring', x: h.x, depth: h.depth, z: 0, r: 260, life: 0.5, color: '#ffb347', big: true });
    addEffect({ kind: 'charge', x: h.x, depth: h.depth, z: 0, life: 0.5, color: '#ffd166' });
    addDmgText(h.x, h.depth, 160, 'RAGE MODE!', '#ffd166', true, 22);
  }

  function triggerLegendaryDrop(e) {
    if (!B.ev) return;
    B.legendaryDrop = true;
    const h = activeHero();
    const x = e && e.x != null ? e.x : (h ? h.x : 140), d = e && e.depth != null ? e.depth : (h ? h.depth : 0.55);
    B.ev.totalTriggered.legendary = (B.ev.totalTriggered.legendary || 0) + 1;
    evBanner('LEGENDARY DROP', '전설 장비 획득! 전투 결과에 전설 등급 장비 확정 지급', '#ffb020', 2.3);
    addEffect({ kind: 'legendaryDrop', x: x, depth: d, z: 0, r: 110, life: 1.8, color: '#ffb020' });
    addEffect({ kind: 'ring', x: x, depth: d, z: 0, r: 200, life: 0.7, color: '#ffd166', big: true });
    showPhaseToast('<small>LEGENDARY DROP</small>전설 장비가 드롭되었습니다!');
    playSfx('legendary'); flashScreen('#ffd166', 0.3); addShake(10); vibrate(3); edgeFlash('#ffb020', 1);
    spawnSparks(x, d, 60, '#ffd166', 26, 380, { up: 200 });
  }

  function waveRewardEvent() {
    const bonus = 60 + 20 * Math.max(1, B.nextWaveIdx) + (B.mode === 'wave' ? B.infWave * 15 : 0);
    B.bonusGold += bonus;
    const h = activeHero();
    if (h) {
      addEffect({ kind: 'rareDrop', x: h.x, depth: h.depth, z: 0, r: 80, life: 0.9, color: '#ffd166' });
      addDmgText(h.x, h.depth, 150, 'WAVE 보상 +' + bonus, '#ffd166', true, 16);
    }
    evBanner('WAVE CLEAR', '웨이브 종료 보상 🪙 +' + bonus, '#ffd166', 1.5);
    playSfx('coin'); playSfx('mission', 220);
    if (B.ev) B.ev.totalTriggered.waveReward = (B.ev.totalTriggered.waveReward || 0) + 1;
  }

  function hulkLandingShock(h) {
    if (!h) return;
    const s = h.stats;
    for (let i = 0; i < B.enemies.length; i++) {
      const e = B.enemies[i];
      if (e.dead) continue;
      if (inCircle(e.x, e.depth, h.x, h.depth, 240 + enemyRadius(e) * 0.35)) {
        damageEnemy(e, s.atk * 0.85, { src: 'skill', kb: 280, launch: 0.6, stun: 0.35, hitstop: 0.06, shake: 12, color: '#9dff7a' });
      }
    }
    addEffect({ kind: 'ring', x: h.x, depth: h.depth, z: 0, r: 250, life: 0.45, color: '#b9ff9a', big: true });
    addEffect({ kind: 'cracks', x: h.x, depth: h.depth, z: 2, r: 200, life: 1.0, color: '#9dff7a' });
    addEffect({ kind: 'impact', x: h.x, depth: h.depth, z: 12, r: 210, life: 0.34, color: '#9dff7a' });
    addShake(13); flashScreen('#d9ffb0', 0.14); vibrate(2); edgeFlash('#9dff7a', 0.65);
    playSfx('groundSfx'); playSfx('hulkSlam', 120);
    addDmgText(h.x, h.depth, 150, '착지 충격파!', '#b9ff9a', true, 18);
  }

  /* ===================== 디버그 / 테스트 훅 ===================== */
  const debug = {
    getRef: function () { return B; },
    skipIntro: function () {
      if (B.phase === 'intro') { B.introT = 0.001; }
    },
        finishIntroNow: function () {
      if (B.phase === 'intro') {
        B.introT = 0;
        B.phase = 'fight';
        if (B.isBossIntro) { B.isBossIntro = false; endBossIntroOverlay(); if (B.boss) B.boss.actionT = 1.3; }
      }
    },
    setBossHpPct: function (pct) { if (B.boss) { B.boss.hp = Math.max(1, Math.round(B.boss.maxHp * pct)); } },
    killEnemies: function (includeBoss) {
      B.enemies.slice().forEach(function (e) {
        if (e.dead) return;
        if (e.isBoss && !includeBoss) return;
        e.hp = 0; onEnemyDefeated(e);
      });
    },
    addUlt: function (v) { B.ult = clamp(B.ult + v, 0, 100); },
    spawnWaveNow: function () {
      if ((B.mode === 'stage' || B.mode === 'infinity') && B.nextWaveIdx < B.waves.length) { spawnWave(B.waves[B.nextWaveIdx]); B.nextWaveIdx++; }
    },
    forceStageProgress: function (frac) {
      if (B.mode === 'stage' || B.mode === 'infinity') { const h = activeHero(); if (h) h.x = clamp(B.worldLen * frac, 50, B.worldLen - 70); }
    },
    triggerBoss: function () {
      if ((B.mode === 'stage' || B.mode === 'infinity') && !B.bossSpawned) {
        B.bossSpawned = true;
        const sb = B.stage && B.stage.boss;
        spawnBoss(sb ? (sb.hpMul || 1) : 1, sb ? (sb.atkMul || 1) : 1, sb ? sb.type : null);
        beginBossIntro();
      }
    },
    forceVictory: function () { if (B.phase === 'fight') startVictory('STAGE CLEAR', 'DEBUG'); },
    hurtHero: function (dmg) { damageHero(dmg, {}); },
    hurtAll: function (dmg) {
      if (!B.active) return;
      const h = activeHero();
      if (h) { h.invuln = 0; h.hp = Math.max(0, h.hp - dmg); if (h.hp <= 0) { h.hp = 0; h.alive = false; h.anim = 'DEATH'; h.animT = 0; const next = B.heroes.findIndex(function (x) { return x.alive; }); if (next >= 0) B.pendingSwitch = 0.1; else triggerDefeat(); } }
    },
    clearHeroes: function () {
      if (!B.active) return;
      B.heroes.forEach(function (h) { h.hp = 0; h.alive = false; h.anim = 'DEATH'; h.animT = 0; });
      triggerDefeat();
    },
    setInfWave: function (n) { B.infWave = n; B.infTimer = 0.05; },
    // ===== v2 테스트 훅 =====
    setRage: function (v) { const h = activeHero(); if (h) h.rage = clamp(v, 0, 100); },
    setArrowMode: function (i) { const h = activeHero(); if (h) { h.arrowMode = clamp(i, 0, 3); updateSkillLabels(); } },
    setMana: function (v) { const h = activeHero(); if (h) h.mana = clamp(v, 0, 100); },
    setShield: function (v) { const h = activeHero(); if (h) { h.shield = v; h.shieldT = v > 0 ? 5 : 0; h.shieldMax = Math.max(h.shieldMax || 0, v); } },
    setSkill3Cd: function (v) { const h = activeHero(); if (h) h.skill3Cd = v; },
    spawnRandomBoss: function (id) { return id ? spawnBoss(0.4, 0.8, id, true) : spawnRandomBoss(); },
    triggerRageBurst: function () { const h = activeHero(); return h ? triggerHulkBurst(h, false) : false; },
    setMaxCombo: function (v) { B.combo = v; B.comboT = 2.4; if (v > B.maxCombo) B.maxCombo = v; },
    setDoomBots: function (n) { const h = activeHero(); if (h) for (let i = 0; i < n; i++) spawnDoomBot(h.x + 50, h.depth, h.stats.atk * 0.9, 10); },
    skipIntroNow: function () { B.introT = 0.001; },
    // ===== v3 테스트 훅 =====
    triggerEvent: function (name) {
      if (!B.active) return false;
      switch (name) {
        case 'bossRaid': { const b = spawnRandomBoss(); return b ? b.cfg.name : true; }
        case 'meteor': triggerMeteorImpact(); return true;
        case 'massiveWave': triggerMassiveWave(); return true;
        case 'rageMode': triggerRageMode(); return true;
        case 'support': triggerSupportRequest(); return true;
        case 'survival': triggerSurvivalMission(); return true;
        case 'legendary': { const h = activeHero(); triggerLegendaryDrop(h ? { x: h.x + 90, depth: h.depth } : null); return true; }
        case 'ultChain': B.ultChainCount = 2; return true;
        case 'finalBoss': if (!B.bossSpawned) {
          B.bossSpawned = true;
          const sbF = B.stage && B.stage.boss;
          spawnBoss(sbF ? (sbF.hpMul || 1) : 1, sbF ? (sbF.atkMul || 1) : 1, sbF ? sbF.type : null);
          beginBossIntro();
        } return true;
        case 'victoryCeremony': if (B.phase === 'fight') startVictory('STAGE CLEAR', 'DEBUG'); return true;
        case 'waveReward': waveRewardEvent(); return true;
        case 'phase': if (B.boss) B.boss.hp = Math.max(1, Math.round(B.boss.maxHp * 0.65)); return true;
        case 'combo': B.comboMilestones = {}; B.combo = 24; B.comboT = 4; B.killStreak = 24; B.killStreakT = 4; comboMilestoneCheck(); return true;
        case 'ultReady': B.ult = 100; B.ultReadyNotified = false; return true;
        case 'hulkLand': hulkLandingShock(activeHero()); return true;
      }
      return false;
    },
    getEvents: function () { return B.ev ? JSON.parse(JSON.stringify(B.ev)) : null; },
    getUltInfo: function () { return B.ultAnim ? { heroId: B.ultAnim.heroId, t: B.ultAnim.t, pulses: B.ultAnim.pulses, fired: B.ultAnim.fired, kills: B.ultKills } : null; },
    setHero: function (idx) { trySwap(idx); return true; },
    setUltFull: function () { B.ult = 100; },
    spawnElite: function (type) { const h = activeHero(); return spawnEnemy(type || 'bulwark', { x: (h ? h.x : 140) + 260, depth: h ? h.depth : 0.55, elite: true, midBoss: true }); },
    battle3d: function () { return global.Battle3D ? global.Battle3D.getInfo() : null; },
    // ===== v4.0 COMBAT & BALANCE 테스트 훅 =====
    getDiff: function () { return B.diff ? JSON.parse(JSON.stringify(B.diff)) : null; },
    getBossProfile: function () { return B.boss && B.boss.profile ? JSON.parse(JSON.stringify({ id: B.boss.profile.id, archetype: B.boss.profile.archetype, tier: B.boss.profile.tier, cuts: B.boss.profile.cuts, phaseCount: B.boss.profile.phaseCount, phases: B.boss.profile.phases, phasePools: B.boss.profile.phasePools, signature: B.boss.profile.signaturePattern, ultimateName: B.boss.profile.ultimateName, features: B.boss.profile.features, bgm: B.boss.profile.bgm })) : null; },
    forceBossHp: function (pct) { if (B.boss) { B.boss.hp = Math.max(1, Math.round(B.boss.maxHp * pct)); } return true; },
    forceBossPhase: function (n) { if (!B.boss || !B.boss.profile) return false; const cuts = B.boss.profile.cuts; const idx = Math.max(0, Math.min(cuts.length - 1, n - 2)); B.boss.hp = Math.max(1, Math.floor(B.boss.maxHp * cuts[idx]) - 1); return true; },
    towerBossHp: function () { if (B.boss) { B.boss.hp = B.boss.maxHp; } return true; },
    damageEnemyById: function (id, dmg, opts) { const e = B.enemies.find(function (x) { return x.id === id; }); if (!e || e.dead) return 0; return damageEnemy(e, dmg, opts || {}); },
    setEnemyStun: function (id, t) { const e = B.enemies.find(function (x) { return x.id === id; }); if (!e) return false; e.stun = t == null ? 0.8 : t; e.windup = 0; e.telegraph = null; return true; },
    spawnDummy: function (type, opts) { const h = activeHero(); opts = opts || {}; return spawnEnemy(type || 'trooper', { x: opts.x != null ? opts.x : (h ? h.x + 230 : 500), depth: opts.depth != null ? opts.depth : (h ? h.depth : 0.55), hpScale: 1, atkScale: 0.05, spdMul: 1, atkRateMul: 1, aiLevel: 0 }).id; },
    triggerCoop: function () { return triggerCoopAttack(true); },
    getCoop: function () { return B.coop ? { t: B.coop.t, kind: B.coop.kind, units: B.coop.units.length } : null; },
    v4Info: function () {
      return JSON.parse(JSON.stringify({
        version: V4 ? V4.VERSION : null, diff: B.diff, phase: B.phase, mode: B.mode, stageId: B.stageId,
        boss: B.boss ? { id: B.boss.type, name: B.boss.cfg && B.boss.cfg.name, hp: B.boss.hp, maxHp: B.boss.maxHp, phase: B.boss.phase, phaseCount: B.boss.phaseCount, dsPhase: B.boss.dsPhase || 1, cuts: B.boss.cuts, enraged: !!B.boss.enraged, lastPattern: B.boss.lastPattern, lastPatternName: B.boss.lastPatternName, archetype: B.boss.profile && B.boss.profile.archetype, tier: B.boss.profile && B.boss.profile.tier, dead: !!B.boss.dead } : null,
        stats: B.stats, coop: B.coop ? { kind: B.coop.kind, t: B.coop.t, units: B.coop.units.length } : null, coopT: B.coopT,
        enemies: B.enemies.filter(function (e) { return !e.dead; }).map(function (e) { return { id: e.id, type: e.type, motion7: e.motion7, hp: e.hp, maxHp: e.maxHp, enraged: !!e.enrage, elite: !!e.elite, strongElite: !!e.strongElite, windup: e.windup, hasTelegraph: !!e.telegraph, x: e.x, depth: e.depth }; }),
        timeScale: B.timeScale, hitstop: B.hitstop, victoryT: B.victoryT
      }));
    },
    // ===== v3.1 INFINITY WAR 테스트 훅 =====
    castStone: function (id) { return tryStone(id); },
    killBoss: function () { if (B.boss && !B.boss.dead) { B.boss.hp = 0; onEnemyDefeated(B.boss); return true; } return false; },
    damageBossPct: function (pct) { if (B.boss) { B.boss.hp = Math.max(1, Math.round(B.boss.maxHp * pct)); } },
    triggerBossPattern: function (kind) {
      if (!B.boss || B.boss.dead) return false;
      B.boss._patternOverride = kind;
      B.boss.patternIdx = 0;
      chooseBossPattern(B.boss, B.boss.phase || 1);
      B.boss.actionT = 1.6;
      return true;
    },
    skipCut: function () {
      if (B.iwCut) {
        const c = B.iwCut;
        c.stones.forEach(function (sid) {
          const done = c.results.some(function (r) { return r.id === sid; });
          if (done) return;
          const res = Save.grantStone ? Save.grantStone(sid) : { added: false, duplicate: true };
          const entry = { id: sid, added: !!res.added, duplicate: !!res.duplicate };
          c.results.push(entry);
          if (B.iwStats && B.iwStats.stones) B.iwStats.stones.push(entry);
        });
        c.done = true; hideStoneCutUI(); B.iwCut = null; refreshStoneUI();
        B.victoryT = 0.02;
      }
      return true;
    },
    setBossPhase2: function () { if (B.boss) { B.boss.hp = Math.max(1, Math.round(B.boss.maxHp * 0.28)); } return true; },
    // ===== v3.2 UNIVERSE / DOOMSDAY 테스트 훅 =====
    union: function () { return tryUnion(); },
    setJoint: function (v) { if (B.ds) B.ds.joint = clamp(v, 0, 100); return true; },
    skipEnding: function () {
      if (global.UniverseUI && global.UniverseUI.skipEnding) { const okk = global.UniverseUI.skipEnding(); if (okk) return true; }
      if (B.phase === 'finale') { finishDoomsday(); return true; }
      return false;
    },
    dsInfo: function () {
      const boss = B.boss;
      return JSON.parse(JSON.stringify({
        mode: B.mode, phase: B.phase, cycles: B.ds ? B.ds.cycles : 0, joint: B.ds ? B.ds.joint : 0,
        jointCount: B.ds ? B.ds.jointCount : 0, total: B.ds ? B.ds.total : 0, roster: B.ds ? B.ds.roster.map(function (m) { return m.name; }) : [],
        boss: boss ? { name: boss.cfg && boss.cfg.name, hp: boss.hp, maxHp: boss.maxHp, phase: boss.phase, dsPhase: boss.dsPhase || 1, armorBreak: !!boss.dsArmorBreak, armorT: boss.dsArmorT || 0, barrier: boss.dsBarrier || 0, stagger: boss.dsStaggerT || 0, scale: boss.cfg && boss.cfg.scale, coreCol: boss.cfg && boss.cfg.coreCol, dead: !!boss.dead } : null,
        endingStarted: B.ds ? !!B.ds.endingStarted : false, resultShown: !!B.resultShown,
        unionBtnVisible: el['btn-union'] ? el['btn-union'].classList.contains('show') : false,
        stageTheme: B.iwTheme, hudTag: el['hud-mode-tag'] ? el['hud-mode-tag'].textContent : '', hudName: el['hud-stage-name'] ? el['hud-stage-name'].textContent : '',
        bgm: A && A.nowPlaying ? A.nowPlaying() : null
      }));
    },
    doomsdayStart: function () { return start({ mode: 'doomsday', stageId: 'doomsday' }); },
    forceBossHp: function (pct) { if (B.boss) { B.boss.hp = Math.max(1, Math.round(B.boss.maxHp * pct)); } return true; },
    bossHpPct: function () { return B.boss ? Math.round(B.boss.hp / B.boss.maxHp * 1000) / 10 : 0; },
    refreshUnionBtn: function () { if (el['btn-union']) el['btn-union'].classList.toggle('show', B.mode === 'doomsday'); return true; },
    iwInfo: function () {
      return JSON.parse(JSON.stringify({
        mode: B.mode, stageId: B.stageId, iwTheme: B.iwTheme, iwFinal: B.iwFinal, phase: B.phase,
        iwCut: B.iwCut ? { idx: B.iwCut.idx, phase: B.iwCut.phase, t: B.iwCut.t, stones: B.iwCut.stones, results: B.iwCut.results, done: B.iwCut.done } : null,
        iwStats: B.iwStats, stoneCd: B.stoneCd, enemyFreeze: B.enemyFreeze, enemyWeaken: B.enemyWeaken, heroTimeSlow: B.heroTimeSlow, heroReverseT: B.heroReverseT, rewindFx: B.rewindFx,
        boss: B.boss ? { name: B.boss.cfg && B.boss.cfg.name, id: B.boss.type, hp: B.boss.hp, maxHp: B.boss.maxHp, phase: B.boss.phase, phase2: !!B.boss.phase2, enraged: !!B.boss.enraged, subjugateT: B.boss.subjugateT, x: B.boss.x, depth: B.boss.depth, dead: B.boss.dead } : null,
        bgm: A && A.nowPlaying ? A.nowPlaying() : null,
        hudTag: el['hud-mode-tag'] ? el['hud-mode-tag'].textContent : '', hudName: el['hud-stage-name'] ? el['hud-stage-name'].textContent : ''
      }));
    }
  };

  init();

  global.GameBattle = {
    start: start, stop: stop, pause: pause, resume: resume,
    castStone: tryStone, finishFinalSnap: finishFinalSnapEvent, refreshStoneUI: refreshStoneUI,
    tryUnion: tryUnion, finishDoomsday: finishDoomsday,
    debug: debug,
    get state() { return B; },
    isActive: function () { return B.active; }
  };
})(window);
