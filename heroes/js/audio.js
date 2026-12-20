/* =====================================================================
 * HEROES: RISE OF LEGENDS — AUDIO v3.0
 * 1) 오케스트라 BGM: assets/music/*.mp3 (HTMLAudioElement, 크로스페이드, 덕킹, 루프)
 *    + 카테고리/캐릭터 테마 + 사용자 Suno 업로드(IndexedDB) 연동
 *    + 파일 오류/미존재 시 기존 Web Audio 절차적 BGM으로 자동 폴백
 * 2) 10종 입체 효과음: Sub-bass 펀치 + 고음 어택 트랜지언트 (Web Audio)
 * ===================================================================== */
(function (global) {
  'use strict';

  const AC = global.AudioContext || global.webkitAudioContext;

  const BUILTIN = {
    main:      { file: 'assets/music/main.mp3',          title: 'TRACK 01 – HEROES MAIN THEME' },
    battle:    { file: 'assets/music/battle.mp3',        title: 'TRACK 02 – EPIC BATTLE' },
    boss:      { file: 'assets/music/boss.mp3',          title: 'TRACK 03 – BOSS RAID' },
    ultimate:  { file: 'assets/music/ultimate.mp3',      title: 'TRACK 04 – ULTIMATE SKILL' },
    victory:   { file: 'assets/music/victory.mp3',       title: 'TRACK 05 – VICTORY' },
    select:    { file: 'assets/music/select.mp3',        title: 'TRACK 06 – HERO SELECT' },
    hulkman:   { file: 'assets/music/char_hulkman.mp3',  title: 'CHARACTER – HULKMAN' },
    doctorstrange: { file: 'assets/music/char_doctorstrange.mp3', title: 'CHARACTER – DOCTOR STRANGE' },
    visionx:   { file: 'assets/music/char_visionx.mp3',  title: 'CHARACTER – VISION X' },
    irondoom:  { file: 'assets/music/char_irondoom.mp3', title: 'CHARACTER – IRON DOOM' },
    /* INFINITY WAR UPDATE — 스테이지별 빌런 보스 고유 BGM */
    iw_ultron:       { file: 'assets/music/iw_ultron.mp3',       title: 'INFINITY WAR – ULTRON (STAGE 1)' },
    iw_loki:         { file: 'assets/music/iw_loki.mp3',         title: 'INFINITY WAR – LOKI (STAGE 2)' },
    iw_blackorder:   { file: 'assets/music/iw_blackorder.mp3',   title: 'INFINITY WAR – BLACK ORDER (STAGE 3)' },
    iw_thanos:       { file: 'assets/music/iw_thanos.mp3',       title: 'INFINITY WAR – THANOS (STAGE 4)' },
    iw_thanos_final: { file: 'assets/music/iw_thanos_final.mp3', title: 'INFINITY WAR – THANOS FINAL (STAGE 5)' },
    iw_snap:         { file: 'assets/music/iw_snap.mp3',         title: 'INFINITY EVENT – THE FINAL SNAP' },
    /* STAGE 6~8 — 후속 스테이지 고유 BGM */
    iw_doom:         { file: 'assets/music/iw_doom.mp3',         title: 'INFINITY WAR – DOCTOR DOOM PRIME (STAGE 6)' },
    iw_kang:         { file: 'assets/music/iw_kang.mp3',         title: 'INFINITY WAR – KANG THE CONQUEROR (STAGE 7)' },
    iw_celestial:    { file: 'assets/music/iw_celestial.mp3',    title: 'INFINITY WAR – CELESTIAL OMEGA (STAGE 8)' }
  };
  const CAT_TO_PROC = { main: 'menu', select: 'select', battle: 'battle', boss: 'boss', ultimate: 'boss', victory: 'select' };
  const TRACK_TO_CAT = { menu: 'main', select: 'select', battle: 'battle', boss: 'boss', ultimate: 'ultimate', victory: 'victory' };
  const PREFS_KEY = 'heroes_rise_music_v2';

  function defaultPrefs() {
    return {
      map: { main: 'main', battle: 'battle', boss: 'boss', ultimate: 'ultimate', victory: 'victory', select: 'select' },
      characters: { hulkman: 'hulkman', doctorstrange: 'doctorstrange', visionx: 'visionx', irondoom: 'irondoom' }
    };
  }

  const AudioMgr = {
    ctx: null, master: null, bgmGain: null, sfxGain: null, noiseBuf: null,
    bgmOn: true, sfxOn: true, volume: 0.8, bgmVol: 0.55, sfxVol: 0.9,
    track: null,            // 절차적 트랙(폴백) 또는 현재 카테고리
    timer: null, step: 0, nextStepTime: 0, started: false,
    heroId: null,
    prefs: null,
    bgm: { players: null, active: 0, key: null, cat: null, title: '', src: '', volTimer: null, volLerp: [0, 0], targetLerp: [0, 0], fading: [false, false], usingFile: false, failed: {} },
    duckMul: 1, duckTarget: 1, duckTimer: null,
    previewAudio: null, previewId: null,
    _bossOverride: null,
    setBossTheme: function (trackId) { this._bossOverride = trackId || null; },

    unlock: function () {
      if (!AC) { this.ensureBgm(); return false; }
      try {
        if (!this.ctx) {
          this.ctx = new AC();
          this.master = this.ctx.createGain(); this.master.gain.value = this.volume; this.master.connect(this.ctx.destination);
          this.bgmGain = this.ctx.createGain(); this.bgmGain.gain.value = this.bgmOn ? this.bgmVol : 0; this.bgmGain.connect(this.master);
          this.sfxGain = this.ctx.createGain(); this.sfxGain.gain.value = this.sfxOn ? this.sfxVol : 0; this.sfxGain.connect(this.master);
          const sr = this.ctx.sampleRate;
          this.noiseBuf = this.ctx.createBuffer(1, sr, sr);
          const d = this.noiseBuf.getChannelData(0);
          for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        }
        if (this.ctx.state === 'suspended') this.ctx.resume().catch(function () {});
        this.started = true;
        if (this.track && !this.timer && this.bgm.usingFile === false && this._procPending) { this.startScheduler(); }
        return true;
      } catch (e) { return false; }
    },

    /* ---------------- 설정 ---------------- */
    applySettings: function (s) {
      if (!s) return;
      this.bgmOn = s.bgm !== false;
      this.sfxOn = s.sfx !== false;
      this.volume = typeof s.volume === 'number' ? Math.max(0, Math.min(1, s.volume)) : 0.8;
      this.bgmVol = typeof s.bgmVol === 'number' ? Math.max(0, Math.min(1, s.bgmVol)) : 0.55;
      this.sfxVol = typeof s.sfxVol === 'number' ? Math.max(0, Math.min(1, s.sfxVol)) : 0.9;
      if (this.master) this.master.gain.value = this.volume;
      if (this.bgmGain) this.bgmGain.gain.value = this.bgmOn ? this.bgmVol : 0;
      if (this.sfxGain) this.sfxGain.gain.value = this.sfxOn ? this.sfxVol : 0;
      this._syncBgmVolume();
    },

    /* ---------------- 음악 환경설정 (localStorage) ---------------- */
    loadPrefs: function () {
      try {
        const raw = JSON.parse(global.localStorage.getItem(PREFS_KEY) || 'null');
        const d = defaultPrefs();
        if (raw && typeof raw === 'object') {
          if (raw.map && typeof raw.map === 'object') Object.keys(d.map).forEach(function (k) { if (typeof raw.map[k] === 'string' && raw.map[k]) d.map[k] = raw.map[k]; });
          if (raw.characters && typeof raw.characters === 'object') {
            Object.keys(d.characters).forEach(function (k) { if (typeof raw.characters[k] === 'string') d.characters[k] = raw.characters[k]; });
            // [v3] 이전 캐릭터 테마 설정(blackhawk) → doctorstrange 승계
            if (typeof raw.characters.blackhawk === 'string' && !raw.characters.doctorstrange) d.characters.doctorstrange = raw.characters.blackhawk;
          }
        }
        this.prefs = d;
      } catch (e) { this.prefs = defaultPrefs(); }
      return this.prefs;
    },
    savePrefs: function () {
      try { global.localStorage.setItem(PREFS_KEY, JSON.stringify(this.prefs || defaultPrefs())); } catch (e) {}
    },
    getPrefs: function () { return this.prefs || this.loadPrefs(); },
    setCategoryTrack: function (cat, trackId) {
      const p = this.loadPrefs(); p.map[cat] = trackId; this.savePrefs(); this.reloadIfCurrent(cat);
    },
    setCharacterTheme: function (heroId, trackId) {
      const p = this.loadPrefs(); p.characters[heroId] = trackId || ''; this.savePrefs();
      if (this._currentCat === 'battle' && this.heroId) this.setTrack('battle', true);
    },
    setHeroTheme: function (heroId) {
      this.heroId = heroId;
    },
    reloadIfCurrent: function (cat) {
      if (this._currentCat !== cat) return;
      const name = { main: 'menu', select: 'select', battle: 'battle', boss: 'boss', ultimate: 'ultimate', victory: 'victory' }[cat] || 'menu';
      this.setTrack(name, true);
    },
    builtinInfo: function (id) { return BUILTIN[id] || null; },
    allBuiltin: function () { return BUILTIN; },

    /* ---------------- HTMLAudio BGM 엔진 ---------------- */
    ensureBgm: function () {
      if (this.bgm.players) return;
      this.bgm.players = [new global.Audio(), new global.Audio()];
      for (let i = 0; i < 2; i++) { const a = this.bgm.players[i]; a.preload = 'auto'; a.loop = true; a.volume = 0; }
      if (!this.prefs) this.loadPrefs();
      const self = this;
      if (!this.bgm.volTimer) {
        this.bgm.volTimer = setInterval(function () { self._tickVolumes(); }, 50);
      }
    },
    _effVol: function () { return Math.max(0, Math.min(1, this.volume * this.bgmVol * this.duckMul)); },
    _syncBgmVolume: function () {
      // 볼륨은 50ms 틱에서 lerp 적용
      if (!this.bgmOn) { this.duckTarget = this.duckTarget; }
    },
    _tickVolumes: function () {
      const target = this.bgmOn ? this._effVol() : 0;
      for (let i = 0; i < 2; i++) {
        const p = this.bgm.players[i];
        const isActive = i === this.bgm.active && !this.bgm.fading[i];
        const tgt = isActive ? target : 0;
        let v = p.volume;
        if (Math.abs(v - tgt) < 0.004) v = tgt; else v += (tgt - v) * 0.22;
        try { p.volume = Math.max(0, Math.min(1, v)); } catch (e) {}
        if (!isActive && v <= 0.005 && !p.paused) { try { p.pause(); } catch (e) {} if (this.bgm.fading[i]) { this.bgm.fading[i] = false; try { p.removeAttribute('src'); } catch (e) {} } }
      }
      // 덕킹 목표로 부드럽게 수렴
      if (Math.abs(this.duckMul - this.duckTarget) > 0.005) this.duckMul += (this.duckTarget - this.duckMul) * 0.18;
      else this.duckMul = this.duckTarget;
    },
    _resolveTrack: function (trackId) {
      // returns Promise<url|null>
      if (!trackId) return Promise.resolve(null);
      if (BUILTIN[trackId]) return Promise.resolve(BUILTIN[trackId].file);
      if (String(trackId).indexOf('user:') === 0 && global.MusicLib) {
        return global.MusicLib.getUrl(String(trackId).slice(5)).then(function (u) { return u || null; }).catch(function () { return null; });
      }
      return Promise.resolve(null);
    },
    trackTitle: function (id) {
      if (BUILTIN[id]) return BUILTIN[id].title;
      if (String(id || '').indexOf('user:') === 0) return 'SUNO 업로드 트랙';
      return id || '';
    },

    setTrack: function (name, force) {
      this.ensureBgm();
      if (!this.prefs) this.loadPrefs();
      const cat = TRACK_TO_CAT[name] || name || 'main';
      const prefs = this.prefs;
      let trackId = prefs.map[cat] || cat;
      if (cat === 'boss' && this._bossOverride) trackId = this._bossOverride;
      // 전투 음악: 지정된 캐릭터 테마가 있으면 우선
      if (cat === 'battle' && this.heroId) {
        const ch = prefs.characters[this.heroId];
        if (ch && ch !== 'none') trackId = ch;
      }
      const key = cat + ':' + trackId;
      this._currentCat = cat;
      if (!force && this.bgm.key === key && this.track) {
        this.track = name;
        return;
      }
      this.track = name;
      this.bgm.key = key; this.bgm.cat = cat;
      const self = this;

      // 절차적 폴백이 돌고 있었다면 중단
      if (!this.bgm.usingFile || this.bgm.fading[this.bgm.active]) {
        // 파일 재생 중이면 교체
      }
      if (this._procRunning) this.stopProcedural();

      if (!this.bgmOn) {
        // BGM OFF: 파일 재생 중지
        this._fadeOutActive();
        this.bgm.usingFile = false;
        return;
      }
      if (this.bgm.failed[trackId]) {
        this._fallbackProcedural(cat, name);
        return;
      }
      this._resolveTrack(trackId).then(function (url) {
        if (self.bgm.key !== key) return; // 그 사이 트랙 변경됨
        if (!url) { self._fallbackProcedural(cat, name); return; }
        self._playFile(url, trackId, name, cat);
      }).catch(function () { if (self.bgm.key === key) self._fallbackProcedural(cat, name); });
    },

    _playFile: function (url, trackId, name, cat) {
      const self = this;
      const nextIdx = 1 - this.bgm.active;
      const next = this.bgm.players[nextIdx];
      const prev = this.bgm.players[this.bgm.active];
      try {
        next.src = url;
        next.loop = true;
        next.currentTime = 0;
        next.volume = 0;
        next.onerror = function () {
          self.bgm.failed[trackId] = true;
          if (self.bgm.key === cat + ':' + trackId) self._fallbackProcedural(cat, name);
        };
        const pr = next.play();
        if (pr && pr.catch) pr.catch(function () { /* 자동재생 차단 시 unlock 후 재시도 */ self._pendingPlay = { url: url, trackId: trackId, name: name, cat: cat }; });
      } catch (e) { this._fallbackProcedural(cat, name); return; }
      // 이전 플레이어 페이드아웃
      this.bgm.fading[this.bgm.active] = true;
      this.bgm.fading[nextIdx] = false;
      this.bgm.active = nextIdx;
      this.bgm.usingFile = true;
      this.bgm.title = this.trackTitle(trackId);
      this.bgm.src = url;
      this._procRunning = false;
    },
    _fadeOutActive: function () {
      this.bgm.fading[this.bgm.active] = true;
    },
    _fallbackProcedural: function (cat, name) {
      if (this.bgm.volTimer) { /* 유지 */ }
      this.bgm.usingFile = false;
      this.bgm.title = 'Web Audio 기본 음악 (폴백)';
      this._fadeOutActive();
      const procName = CAT_TO_PROC[cat] || 'menu';
      this._procPending = true;
      this._procRunning = true;
      this._startProcedural(procName);
    },
    _startProcedural: function (procName) {
      this.track = procName; this.step = 0;
      if (this.timer) { clearInterval(this.timer); this.timer = null; }
      if (!this.ctx) return; // unlock 시 스케줄러 시작
      this.startScheduler();
    },
    stopProcedural: function () {
      if (this.timer) { clearInterval(this.timer); this.timer = null; }
      this._procRunning = false;
    },

    /* 덕킹: 궁극기·보스 경보 시 BGM 자동 감쇄 */
    duck: function (on, revertMs) {
      const self = this;
      if (this.duckTimer) { clearTimeout(this.duckTimer); this.duckTimer = null; }
      this.duckTarget = on ? 0.26 : 1;
      if (on && revertMs) {
        this.duckTimer = setTimeout(function () { self.duckTarget = 1; self.duckTimer = null; }, revertMs);
      }
    },

    /* 미리듣기 (음악 라이브러리 UI) */
    preview: function (src, id) {
      this.stopPreview();
      if (!src) return Promise.resolve(false);
      const a = new global.Audio();
      a.src = src; a.volume = Math.max(0.05, Math.min(1, this.volume * 0.85));
      a.loop = false;
      this.previewAudio = a; this.previewId = id || src;
      const self = this;
      a.onended = function () { if (self.previewAudio === a) { self.previewAudio = null; self.previewId = null; } };
      a.onerror = function () { if (self.previewAudio === a) { self.previewAudio = null; self.previewId = null; } };
      try { const p = a.play(); return p && p.then ? p.then(function () { return true; }).catch(function () { return false; }) : Promise.resolve(true); }
      catch (e) { return Promise.resolve(false); }
    },
    stopPreview: function () {
      if (this.previewAudio) { try { this.previewAudio.pause(); this.previewAudio.src = ''; } catch (e) {} this.previewAudio = null; this.previewId = null; }
    },
    isPreviewing: function (id) { return !!this.previewAudio && this.previewId === id; },
    nowPlaying: function () {
      return { track: this.track, cat: this.bgm.cat, key: this.bgm.key, title: this.bgm.title, usingFile: this.bgm.usingFile, duck: this.duckTarget < 1, vol: this._effVol() };
    },

    /* ---------------- 저수준 신호 ---------------- */
    tone: function (freq, dur, type, vol, slideTo, delay, dest) {
      if (!this.ctx || (!this.sfxOn && dest !== this.bgmGain)) return;
      try {
        const t0 = this.ctx.currentTime + (delay || 0);
        const osc = this.ctx.createOscillator(); const g = this.ctx.createGain();
        osc.type = type || 'sine';
        osc.frequency.setValueAtTime(Math.max(20, freq), t0);
        if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol || 0.1), t0 + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        osc.connect(g); g.connect(dest || this.sfxGain);
        osc.start(t0); osc.stop(t0 + dur + 0.02);
      } catch (e) {}
    },
    noise: function (dur, vol, filterFreq, delay, type, q, dest, sweepTo) {
      if (!this.ctx || (!this.sfxOn && dest !== this.bgmGain)) return;
      try {
        const t0 = this.ctx.currentTime + (delay || 0);
        const src = this.ctx.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
        const f = this.ctx.createBiquadFilter(); f.type = type || 'lowpass';
        f.frequency.setValueAtTime(filterFreq || 1200, t0);
        if (sweepTo) f.frequency.exponentialRampToValueAtTime(Math.max(30, sweepTo), t0 + dur);
        if (q) f.Q.value = q;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(Math.max(0.0002, vol || 0.1), t0);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        src.connect(f); f.connect(g); g.connect(dest || this.sfxGain);
        src.start(t0, Math.random() * 0.5); src.stop(t0 + dur + 0.02);
      } catch (e) {}
    },

    /* ---------------- 10종 입체 효과음 (Sub-bass + Attack transient) ---------------- */
    sfx10: {
      punch: function (A) { // 1. 주먹 타격음
        A.tone(120, 0.13, 'sine', 0.26, 42, 0); A.tone(230, 0.05, 'square', 0.06, 75, 0);
        A.noise(0.055, 0.18, 1700, 0, 'bandpass', 1.1); A.noise(0.02, 0.12, 5200, 0, 'highpass');
      },
      metalHit: function (A) { // 2. 금속 충돌음
        A.tone(95, 0.14, 'sine', 0.22, 48, 0);
        A.tone(1850, 0.18, 'triangle', 0.08, 1150, 0); A.tone(2740, 0.14, 'square', 0.035, 2200, 0.005);
        A.noise(0.06, 0.16, 5600, 0, 'highpass'); A.noise(0.14, 0.1, 2400, 0, 'bandpass', 2.4);
      },
      explode: function (A) { // 3. 폭발음
        A.noise(0.55, 0.32, 1100, 0, 'lowpass', 0.8, null, 70);
        A.tone(72, 0.55, 'sine', 0.28, 24, 0); A.noise(0.09, 0.2, 3600, 0, 'highpass');
        A.noise(0.3, 0.12, 520, 0.04, 'bandpass', 0.7, null, 140);
      },
      charge: function (A) { // 4. 에너지 충전음
        A.tone(140, 0.7, 'sawtooth', 0.1, 1250, 0); A.tone(280, 0.7, 'triangle', 0.08, 2500, 0);
        A.tone(560, 0.65, 'sine', 0.05, 3600, 0.05); A.noise(0.7, 0.07, 600, 0, 'bandpass', 3, null, 5200);
        A.tone(1900, 0.12, 'square', 0.05, 0, 0.66);
      },
      laser: function (A) { // 5. 레이저 발사음
        A.tone(2600, 0.34, 'sawtooth', 0.11, 300, 0); A.tone(1300, 0.3, 'square', 0.05, 180, 0);
        A.tone(5200, 0.2, 'sine', 0.045, 800, 0); A.noise(0.28, 0.1, 4200, 0, 'highpass');
      },
      groundBreak: function (A) { // 6. 지면 파괴음
        A.tone(64, 0.65, 'sine', 0.3, 20, 0); A.noise(0.6, 0.32, 700, 0, 'lowpass', 0.8, null, 60);
        for (let i = 0; i < 4; i++) { A.noise(0.07, 0.14, 1500 + i * 400, 0.03 + i * 0.065, 'bandpass', 1.4); A.tone(180 - i * 25, 0.06, 'square', 0.05, 60, 0.03 + i * 0.065); }
      },
      bossEnter: function (A) { // 7. 보스 등장음
        A.tone(55, 1.5, 'sawtooth', 0.26, 40, 0); A.tone(82.4, 1.3, 'square', 0.09, 61, 0.04); A.tone(110, 1.1, 'sawtooth', 0.08, 0, 0.1);
        A.noise(0.9, 0.18, 420, 0.05, 'lowpass'); A.noise(0.4, 0.12, 2200, 0.3, 'bandpass', 0.8);
        for (let i = 0; i < 3; i++) { A.tone(720, 0.2, 'sawtooth', 0.1, 540, 0.25 + i * 0.36); A.tone(528, 0.2, 'sawtooth', 0.075, 396, 0.27 + i * 0.36); }
        A.tone(41, 1.2, 'sine', 0.3, 28, 0.5);
      },
      ultCast: function (A) { // 8. 궁극기 발동음
        A.tone(120, 0.5, 'sawtooth', 0.18, 1100, 0); A.tone(240, 0.5, 'triangle', 0.1, 2200, 0);
        A.noise(0.5, 0.1, 500, 0, 'bandpass', 2.5, null, 4800);
        A.noise(0.9, 0.36, 1000, 0.42, 'lowpass', 0.8, null, 60);
        A.tone(60, 0.95, 'sine', 0.32, 22, 0.42); A.tone(523, 0.8, 'sawtooth', 0.08, 392, 0.42); A.tone(784, 0.8, 'sawtooth', 0.06, 587, 0.46);
        A.tone(110, 0.6, 'square', 0.08, 55, 0.42);
      },
      crit: function (A) { // 9. 크리티컬 효과음
        A.tone(1760, 0.09, 'triangle', 0.12, 0); A.tone(2637, 0.14, 'triangle', 0.09, 0, 0.03); A.tone(3520, 0.16, 'sine', 0.06, 0, 0.06);
        A.tone(130, 0.1, 'sine', 0.2, 50, 0); A.noise(0.05, 0.14, 6200, 0, 'highpass'); A.noise(0.12, 0.08, 2800, 0.02, 'bandpass', 1.6);
      },
      winFanfare: function (A) { // 10. 승리 효과음
        const notes = [523.25, 659.25, 783.99, 1046.5];
        notes.forEach(function (f, i) { A.tone(f, 0.26, 'sawtooth', 0.09, 0, i * 0.13); A.tone(f / 2, 0.28, 'triangle', 0.08, 0, i * 0.13); });
        A.tone(1046.5, 0.9, 'triangle', 0.11, 0, 0.55); A.tone(659.25, 0.9, 'sawtooth', 0.06, 0, 0.55); A.tone(783.99, 0.9, 'sawtooth', 0.06, 0, 0.55);
        A.tone(80, 0.3, 'sine', 0.2, 40, 0); A.tone(80, 0.3, 'sine', 0.2, 40, 0.26); A.tone(65, 0.7, 'sine', 0.24, 30, 0.52);
        A.noise(0.6, 0.08, 6000, 0.55, 'highpass');
      }
    },

    /* ---------------- 효과음 ---------------- */
    sfx: function (name) {
      if (!AC || !this.sfxOn) return;
      if (!this.ctx) { if (!this.unlock()) return; }
      if (!this.sfxOn) return;
      const S10 = this.sfx10;
      switch (name) {
        case 'click':      this.tone(700, 0.05, 'square', 0.045, 920); break;
        case 'confirm':    this.tone(520, 0.08, 'triangle', 0.08, 780); this.tone(780, 0.1, 'triangle', 0.06, 1040, 0.06); break;
        case 'back':       this.tone(500, 0.08, 'triangle', 0.06, 320); break;
        case 'error':      this.tone(200, 0.12, 'sawtooth', 0.07, 150); this.tone(150, 0.14, 'sawtooth', 0.06, 110, 0.08); break;
        case 'coin':       this.tone(1180, 0.07, 'square', 0.045); this.tone(1560, 0.12, 'square', 0.04, 0, 0.05); break;
        /* 10종 입체 효과음 (신규 명칭) */
        case 'punch':      S10.punch(this); break;
        case 'metalHit':   S10.metalHit(this); break;
        case 'explodeSfx': S10.explode(this); break;
        case 'chargeSfx':  S10.charge(this); break;
        case 'laserSfx':   S10.laser(this); break;
        case 'groundSfx':  S10.groundBreak(this); break;
        case 'bossEnter':  S10.bossEnter(this); break;
        case 'ultCastSfx': S10.ultCast(this); break;
        case 'critSfx':    S10.crit(this); break;
        case 'winFanfare': S10.winFanfare(this); break;
        /* 기존 명칭 → 입체 효과음 매핑 */
        case 'hit':        S10.punch(this); break;
        case 'heavy':      S10.metalHit(this); break;
        case 'shoot':      this.tone(880, 0.1, 'sawtooth', 0.055, 260); break;
        case 'beam':       S10.laser(this); break;
        case 'lightning':  this.noise(0.22, 0.16, 5200, 0, 'highpass'); this.tone(2400, 0.12, 'square', 0.04, 260, 0.02); this.tone(120, 0.22, 'sawtooth', 0.1, 48); break;
        case 'missile':    this.noise(0.3, 0.1, 1800, 0, 'bandpass', 0.8); this.tone(520, 0.25, 'sawtooth', 0.04, 180); break;
        case 'explosion':  S10.explode(this); break;
        case 'shield':     this.tone(420, 0.18, 'triangle', 0.1, 640); this.noise(0.12, 0.1, 3000, 0, 'bandpass', 2); break;
        case 'dodge':      this.noise(0.14, 0.09, 2600, 0, 'bandpass', 1.4); this.tone(660, 0.1, 'sine', 0.05, 1200); break;
        case 'swap':       this.tone(440, 0.1, 'square', 0.06, 880); this.tone(880, 0.14, 'triangle', 0.07, 1320, 0.08); break;
        case 'ult':        S10.ultCast(this); break;
        case 'ultReady':   this.tone(660, 0.1, 'triangle', 0.07); this.tone(880, 0.1, 'triangle', 0.07, 0, 0.1); this.tone(1320, 0.22, 'triangle', 0.09, 0, 0.2); this.tone(1760, 0.3, 'sine', 0.06, 0, 0.3); break;
        case 'hurt':       this.tone(220, 0.12, 'sawtooth', 0.1, 90); this.noise(0.1, 0.12, 900, 0, 'lowpass'); break;
        case 'enemyDown':  this.noise(0.22, 0.18, 1400, 0, 'lowpass'); this.tone(300, 0.18, 'square', 0.06, 70); break;
        case 'bossAlarm':  for (let i = 0; i < 3; i++) { this.tone(740, 0.24, 'sawtooth', 0.09, 620, i * 0.34); this.tone(554, 0.24, 'sawtooth', 0.07, 466, i * 0.34 + 0.02); } break;
        case 'bossDown':   this.noise(1.6, 0.34, 500, 0, 'lowpass'); this.tone(140, 1.4, 'sawtooth', 0.2, 28); this.noise(0.7, 0.22, 1200, 0.25, 'lowpass'); this.tone(90, 0.8, 'sawtooth', 0.16, 24, 0.5); break;
        case 'victory':    S10.winFanfare(this); break;
        case 'defeat':     this.tone(392, 0.25, 'triangle', 0.1, 330); this.tone(330, 0.25, 'triangle', 0.1, 262, 0.25); this.tone(262, 0.6, 'triangle', 0.1, 196, 0.5); break;
        case 'levelup':    this.tone(523, 0.1, 'square', 0.06); this.tone(659, 0.1, 'square', 0.06, 0, 0.09); this.tone(784, 0.1, 'square', 0.06, 0, 0.18); this.tone(1046, 0.3, 'square', 0.07, 0, 0.27); break;
        case 'enhance':    this.tone(660, 0.07, 'square', 0.06, 990); this.noise(0.07, 0.08, 5000, 0, 'highpass'); break;
        case 'equip':      this.tone(500, 0.06, 'triangle', 0.07, 700); this.tone(700, 0.1, 'triangle', 0.06, 0, 0.05); break;
        case 'evolve':     this.tone(392, 0.2, 'triangle', 0.1, 523); this.tone(523, 0.2, 'triangle', 0.1, 659, 0.15); this.tone(659, 0.2, 'triangle', 0.1, 784, 0.3); this.tone(1046, 0.6, 'triangle', 0.12, 0, 0.45); this.noise(0.6, 0.08, 4200, 0.1, 'highpass'); break;
        /* ---- v2 ---- */
        case 'select':     this.tone(660, 0.08, 'triangle', 0.08, 880); this.tone(990, 0.14, 'triangle', 0.07, 1320, 0.07); this.noise(0.1, 0.05, 4200, 0, 'highpass'); break;
        case 'hulkSwing':  this.noise(0.16, 0.16, 500, 0, 'lowpass'); this.tone(110, 0.16, 'sawtooth', 0.12, 48); break;
        case 'hulkSlam':   S10.groundBreak(this); break;
        case 'hulkRoar':   this.tone(130, 0.5, 'sawtooth', 0.16, 62); this.tone(96, 0.55, 'square', 0.08, 44, 0.04); this.noise(0.45, 0.18, 700, 0, 'lowpass'); break;
        case 'ultHulk':    S10.ultCast(this); break;
        case 'dsBolt':     this.tone(760, 0.1, 'sine', 0.06, 420); this.noise(0.07, 0.05, 3200, 0, 'bandpass', 2.2); break;
        case 'dsCharge':   this.tone(180, 0.32, 'sine', 0.1, 720); this.noise(0.3, 0.07, 2600, 0, 'bandpass', 2.4); this.tone(360, 0.28, 'triangle', 0.05, 1080, 0.04); break;
        case 'dsBlast':    this.tone(520, 0.24, 'sawtooth', 0.08, 140); this.noise(0.2, 0.1, 1800, 0, 'bandpass', 1.2); this.tone(960, 0.14, 'triangle', 0.06, 320, 0.02); break;
        case 'dsBlastHit': this.tone(110, 0.3, 'sine', 0.2, 46); this.noise(0.24, 0.16, 900, 0, 'lowpass'); this.tone(420, 0.1, 'square', 0.05, 120, 0.02); break;
        case 'dsPortal':   this.tone(660, 0.26, 'sine', 0.08, 220); this.tone(330, 0.26, 'triangle', 0.07, 990, 0.04); this.noise(0.26, 0.07, 3600, 0, 'bandpass', 1.8); break;
        case 'dsPortalMove': this.tone(990, 0.14, 'triangle', 0.07, 440); this.noise(0.14, 0.1, 4200, 0, 'highpass'); this.tone(220, 0.2, 'sine', 0.08, 110, 0.03); break;
        case 'dsShield':   this.tone(392, 0.36, 'sine', 0.1, 588); this.tone(784, 0.3, 'triangle', 0.05, 1175, 0.06); this.noise(0.2, 0.06, 3200, 0, 'bandpass', 2.5); break;
        case 'dsShieldBreak': this.noise(0.26, 0.17, 5200, 0, 'highpass'); this.tone(1320, 0.12, 'triangle', 0.06, 640); this.tone(880, 0.1, 'triangle', 0.05, 440, 0.04); break;
        case 'dsHit':      this.tone(100, 0.2, 'sine', 0.16, 42); this.noise(0.12, 0.1, 700, 0, 'lowpass'); break;
        case 'dsUlt':      S10.ultCast(this); this.tone(196, 1.0, 'sine', 0.14, 246); this.tone(294, 1.0, 'triangle', 0.1, 392, 0.12); this.tone(392, 1.2, 'sine', 0.09, 587, 0.25); this.noise(0.9, 0.18, 2400, 0.1, 'bandpass', 0.7); this.tone(70, 0.9, 'sawtooth', 0.16, 34, 0.3); break;
        case 'dsUltPulse': this.tone(90, 0.36, 'sine', 0.17, 40); this.noise(0.3, 0.14, 500, 0, 'lowpass'); this.tone(880, 0.2, 'triangle', 0.05, 1320, 0.03); break;
        case 'visionShot': this.tone(1320, 0.09, 'sine', 0.07, 660); this.tone(2640, 0.06, 'triangle', 0.03, 1320); break;
        case 'visionBeam': S10.laser(this); break;
        case 'visionUlt':  S10.charge(this); this.tone(400, 0.8, 'sine', 0.12, 2400); this.noise(0.7, 0.18, 3600, 0.1, 'bandpass', 0.7); this.tone(90, 0.7, 'sawtooth', 0.16, 40, 0.2); break;
        case 'doomBolt':   this.tone(330, 0.14, 'square', 0.07, 180); this.noise(0.1, 0.07, 1400, 0, 'bandpass', 1.2); break;
        case 'doomCast':   this.tone(220, 0.3, 'sawtooth', 0.09, 330); this.tone(440, 0.3, 'triangle', 0.06, 220, 0.08); this.noise(0.3, 0.08, 1100, 0, 'bandpass', 1.6); break;
        case 'doomSummon': this.tone(880, 0.08, 'square', 0.06); this.tone(1320, 0.08, 'square', 0.05, 0, 0.07); this.tone(660, 0.14, 'sawtooth', 0.07, 220, 0.14); break;
        case 'doomUlt':    S10.ultCast(this); break;
        case 'rageBurst':  this.tone(120, 0.6, 'sawtooth', 0.18, 70); this.noise(0.5, 0.24, 800, 0, 'lowpass'); this.tone(240, 0.3, 'square', 0.08, 120, 0.1); break;
        case 'rareDrop':   this.tone(1046, 0.08, 'triangle', 0.08); this.tone(1318, 0.08, 'triangle', 0.08, 0, 0.08); this.tone(1568, 0.08, 'triangle', 0.08, 0, 0.16); this.tone(2093, 0.3, 'triangle', 0.09, 0, 0.24); break;
        case 'bossIntrude': for (let i = 0; i < 2; i++) { this.tone(620, 0.2, 'sawtooth', 0.1, 480, i * 0.26); } this.tone(120, 0.4, 'sawtooth', 0.14, 50, 0.1); break;
        case 'eventCombo': this.tone(660, 0.07, 'square', 0.06); this.tone(880, 0.07, 'square', 0.06, 0, 0.06); this.tone(1320, 0.16, 'square', 0.07, 0, 0.12); break;
        case 'mission':    this.tone(880, 0.1, 'triangle', 0.08); this.tone(1175, 0.18, 'triangle', 0.08, 0, 0.08); break;
        case 'achievement': this.tone(523, 0.12, 'triangle', 0.09); this.tone(784, 0.12, 'triangle', 0.09, 0, 0.1); this.tone(1046, 0.12, 'triangle', 0.09, 0, 0.2); this.tone(1568, 0.4, 'triangle', 0.1, 0, 0.3); break;
        case 'hurtHulk':   this.tone(120, 0.18, 'sawtooth', 0.14, 60); this.noise(0.14, 0.16, 600, 0, 'lowpass'); break;
        case 'hurtStrange': this.tone(300, 0.12, 'triangle', 0.09, 150); this.noise(0.1, 0.08, 1400, 0, 'bandpass', 1.4); break;
        case 'hurtVision': this.tone(760, 0.14, 'sine', 0.08, 320); this.noise(0.12, 0.08, 3600, 0, 'highpass'); break;
        case 'hurtDoom':   this.tone(240, 0.16, 'square', 0.09, 110); this.noise(0.12, 0.1, 1100, 0, 'bandpass', 1.2); break;
        /* 이벤트 전용 */
        case 'meteorAlarm': this.tone(620, 0.22, 'sawtooth', 0.1, 420); this.tone(620, 0.22, 'sawtooth', 0.1, 420, 0.3); this.noise(0.6, 0.2, 300, 0.1, 'lowpass', 0.7, null, 60); this.tone(70, 0.6, 'sine', 0.24, 26, 0.1); break;
        case 'massiveWave': this.tone(180, 0.5, 'sawtooth', 0.14, 90); this.tone(360, 0.4, 'square', 0.07, 180, 0.1); this.noise(0.5, 0.18, 900, 0, 'bandpass', 1.2); break;
        case 'legendary':  [1046, 1318, 1568, 2093, 2637].forEach(function (f, i) { this.tone(f, 0.22, 'triangle', 0.09, 0, i * 0.09); }, this); this.noise(0.7, 0.1, 5200, 0.2, 'highpass'); this.tone(65, 0.5, 'sine', 0.2, 32, 0); break;
        case 'survivalAlert': this.tone(880, 0.12, 'square', 0.08); this.tone(880, 0.12, 'square', 0.08, 0, 0.16); this.tone(1175, 0.2, 'square', 0.08, 0, 0.32); break;
        case 'supportBeep': this.tone(990, 0.08, 'triangle', 0.07); this.tone(1320, 0.1, 'triangle', 0.07, 0, 0.07); break;
        /* INFINITY WAR UPDATE */
        case 'stoneRise':  this.tone(220, 0.6, 'sine', 0.1, 660); this.tone(440, 0.5, 'triangle', 0.07, 990, 0.12); this.noise(0.5, 0.06, 4800, 0, 'highpass'); break;
        case 'stoneGet':   [523, 659, 784, 1046, 1318, 1568].forEach(function (f, i) { this.tone(f, 0.26, 'triangle', 0.1, 0, i * 0.08); }, this); this.noise(0.8, 0.12, 5600, 0.1, 'highpass'); this.tone(65, 0.7, 'sine', 0.22, 30, 0.05); break;
        case 'stoneCast':  this.tone(320, 0.34, 'sawtooth', 0.11, 880); this.tone(660, 0.3, 'triangle', 0.09, 1320, 0.06); this.noise(0.4, 0.14, 2400, 0, 'bandpass', 0.8); break;
        case 'bossPhase2': this.tone(110, 0.8, 'sawtooth', 0.2, 44); this.tone(220, 0.6, 'square', 0.1, 82, 0.08); this.noise(0.7, 0.2, 900, 0, 'lowpass'); this.tone(740, 0.3, 'sawtooth', 0.08, 500, 0.1); break;
        case 'timeStop':   this.tone(880, 0.4, 'sine', 0.1, 220); this.tone(440, 0.4, 'triangle', 0.07, 110, 0.08); this.noise(0.5, 0.08, 1400, 0, 'bandpass', 2.0); break;
        case 'snap':       this.noise(1.4, 0.3, 500, 0, 'lowpass'); this.tone(90, 1.4, 'sawtooth', 0.22, 24); this.noise(0.6, 0.26, 6200, 0.05, 'highpass'); [1046, 1318, 1568, 2093].forEach(function (f, i) { this.tone(f, 0.5, 'triangle', 0.08, 0, 0.1 + i * 0.07); }, this); break;
      }
    },

    /* ---------------- 절차적 BGM (폴백) ---------------- */
    TRACKS: {
      menu: { bpm: 86, root: 110, bass: [0, -1, -1, -1, -5, -1, -1, -1, 3, -1, -1, -1, -2, -1, -1, -1], lead: [12, -1, 15, -1, 17, -1, 15, -1, 12, -1, 10, -1, 7, -1, 10, -1], pad: true, drums: [1, 0, 0, 0, 2, 0, 0, 0, 1, 0, 0, 0, 2, 0, 0, 0] },
      battle: { bpm: 132, root: 98, bass: [0, 0, 12, 0, 0, 0, 12, 0, 3, 3, 15, 3, -2, -2, 10, -2], lead: [12, -1, -1, 15, -1, 17, -1, -1, 12, -1, -1, 15, 19, -1, 17, -1], pad: false, drums: [1, 2, 0, 2, 1, 2, 0, 2, 1, 2, 0, 2, 1, 2, 3, 2] },
      boss: { bpm: 152, root: 87.3, bass: [0, 0, 0, 12, 0, 0, 13, 0, 0, 0, 0, 12, 3, 3, 15, 3], lead: [12, 12, -1, 15, 12, -1, 18, -1, 12, 12, -1, 17, 15, -1, 12, -1], pad: true, drums: [1, 2, 0, 2, 1, 2, 0, 2, 1, 2, 0, 2, 1, 2, 3, 2] },
      select: { bpm: 98, root: 123.5, bass: [0, -1, -1, -1, 4, -1, -1, -1, 5, -1, -1, -1, 2, -1, -1, -1], lead: [12, 19, 24, -1, 17, 21, 24, -1, 12, 19, 24, 26, 24, 19, 17, -1], pad: true, drums: [1, 0, 2, 0, 1, 0, 2, 0, 1, 0, 2, 0, 1, 0, 2, 0] }
    },
    startScheduler: function () {
      if (!this.ctx || !this.track || this.timer) return;
      const tr = this.TRACKS[this.track];
      if (!tr) return;
      this.nextStepTime = this.ctx.currentTime + 0.08; this.step = 0;
      const self = this;
      this.timer = setInterval(function () { self.schedule(); }, 25);
    },
    schedule: function () {
      if (!this.ctx || !this.track) return;
      const tr = this.TRACKS[this.track]; if (!tr) return;
      const stepDur = 60 / tr.bpm / 4;
      while (this.nextStepTime < this.ctx.currentTime + 0.12) {
        this.playStep(tr, this.step, this.nextStepTime, stepDur);
        this.step = (this.step + 1) % 16; this.nextStepTime += stepDur;
      }
    },
    playStep: function (tr, step, t, stepDur) {
      if (!this.bgmOn || !this.ctx || this.bgm.usingFile) return;
      const self = this;
      const noteFreq = function (semi) { return tr.root * Math.pow(2, semi / 12); };
      const dest = this.bgmGain;
      function bgTone(freq, dur, type, vol, slide) {
        try {
          const osc = self.ctx.createOscillator(); const g = self.ctx.createGain();
          osc.type = type; osc.frequency.setValueAtTime(freq, t);
          if (slide) osc.frequency.exponentialRampToValueAtTime(slide, t + dur);
          g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
          osc.connect(g); g.connect(dest); osc.start(t); osc.stop(t + dur + 0.02);
        } catch (e) {}
      }
      function bgNoise(dur, vol, freq, type) {
        try {
          const src = self.ctx.createBufferSource(); src.buffer = self.noiseBuf; src.loop = true;
          const f = self.ctx.createBiquadFilter(); f.type = type || 'lowpass'; f.frequency.value = freq;
          const g = self.ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
          src.connect(f); f.connect(g); g.connect(dest); src.start(t, Math.random() * 0.4); src.stop(t + dur + 0.02);
        } catch (e) {}
      }
      const b = tr.bass[step]; if (b >= 0) bgTone(noteFreq(b) / 2, stepDur * 1.6, 'triangle', 0.10);
      const l = tr.lead[step]; if (l >= 0) bgTone(noteFreq(l), stepDur * 1.1, 'square', 0.028);
      if (tr.pad && step % 8 === 0) bgTone(noteFreq(tr.bass[step] >= 0 ? tr.bass[step] : 0) * 2, stepDur * 8, 'sine', 0.035);
      const d = tr.drums[step % tr.drums.length];
      if (d === 1) bgTone(120, 0.12, 'sine', 0.16, 42);
      else if (d === 2) bgNoise(0.08, 0.07, 2800, 'bandpass');
      else if (d === 3) bgNoise(0.16, 0.10, 900, 'lowpass');
    }
  };

  AudioMgr.loadPrefs();
  global.GameAudio = AudioMgr;
})(window);
