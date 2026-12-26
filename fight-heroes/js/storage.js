/* =====================================================================
 * JU:GU FIGHT HEROES : 대격돌 — STORAGE (fight_heroes_v1_* 전용)
 *  - 기존 HEROES 저장 키(heroes_rise_v2_* 등)는 절대 읽거나 쓰지 않는다.
 * ===================================================================== */
(function (global) {
  'use strict';
  const FH = global.FH = global.FH || {};
  const D = FH.DATA;

  function read(key, fallback) {
    try {
      const raw = global.localStorage.getItem(key);
      if (!raw) return fallback;
      const v = JSON.parse(raw);
      return (v === null || v === undefined) ? fallback : v;
    } catch (e) { return fallback; }
  }
  function write(key, value) {
    try { global.localStorage.setItem(key, JSON.stringify(value)); return true; } catch (e) { return false; }
  }

  const Store = {
    getSettings: function () {
      const saved = read(D.STORE_KEYS.settings, {});
      const out = Object.assign({}, D.DEFAULT_SETTINGS);
      Object.keys(saved || {}).forEach(function (k) { if (k in out) out[k] = saved[k]; });
      if (!D.AI_DIFF[out.difficulty]) out.difficulty = 'NORMAL';
      if (out.rounds !== 1 && out.rounds !== 3) out.rounds = 3;
      if (['LOW', 'MED', 'HIGH'].indexOf(out.quality) < 0) out.quality = 'HIGH';
      out.bgm = Math.max(0, Math.min(1, Number(out.bgm) || 0));
      out.sfx = Math.max(0, Math.min(1, Number(out.sfx) || 0));
      return out;
    },
    saveSettings: function (s) {
      write(D.STORE_KEYS.settings, s);
      return s;
    },
    getStats: function () {
      return Object.assign({
        wins: 0, losses: 0, matches: 0, tagWins: 0, bestCombo: 0, fastestKO: 0,
        plays: {}, favHero: null, favArena: 'neo'
      }, read(D.STORE_KEYS.stats, {}));
    },
    saveStats: function (st) { write(D.STORE_KEYS.stats, st); return st; },
    recordMatch: function (r) {
      const st = this.getStats();
      st.matches += 1;
      if (r.win) st.wins += 1; else st.losses += 1;
      if (r.win && r.mode === '3v3') st.tagWins += 1;
      if (r.bestCombo > st.bestCombo) st.bestCombo = r.bestCombo;
      if (r.win && r.time > 0 && (st.fastestKO === 0 || r.time < st.fastestKO)) st.fastestKO = Math.round(r.time * 10) / 10;
      if (r.heroId) {
        st.plays = st.plays || {};
        st.plays[r.heroId] = (st.plays[r.heroId] || 0) + 1;
        st.favHero = r.heroId;
      }
      if (r.arenaId) st.favArena = r.arenaId;
      return this.saveStats(st);
    },
    getLast: function () {
      return Object.assign({ hero: 'mymanman', arena: 'neo', team: null, mode: '1v1' }, read(D.STORE_KEYS.last, {}));
    },
    saveLast: function (l) { write(D.STORE_KEYS.last, l); },
    _read: read, _write: write
  };

  FH.Store = Store;
})(window);
