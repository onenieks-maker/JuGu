/* =====================================================================
 * HEROES: RISE OF LEGENDS — SAVE / PROGRESSION (v2.0)
 * localStorage 영구 저장 + 스탯 계산 + 성장(레벨/진화/스킬/장비/무기/특성)
 * + 일일 미션 + 업적 + JSON 백업/복원 — Phase 1(v1) 저장 데이터 호환 마이그레이션
 * ===================================================================== */
(function (global) {
  'use strict';

  const D = global.GAME_DATA;
  // [v3] 3-프로필 저장 슬롯: 지후 = 기존 키(heroes_rise_save_v1, 100% 그대로 승계) / 아빠·게스트 = 독립 슬롯
  const SAVE_VERSION = 3;
  // [v3.1 INFINITY WAR] 지후 · 아빠 프로필은 v3 스키마 업그레이드 시 1스테이지부터 새로 시작하도록 초기화(보석 0개)
  const RESET_PROFILES_V3 = { jihu: true, dad: true };
  const SAVE_KEY = 'heroes_rise_save_v1';
  const CORRUPT_KEY = 'heroes_rise_corrupt_backup';
  const ACTIVE_PROFILE_KEY = 'heroes_rise_active_profile';
  const PROFILES = [
    { id: 'jihu',  name: '지후',   badge: '👤 지후',   avatar: '지', color: '#ff3b5c', key: SAVE_KEY },
    { id: 'dad',   name: '아빠',   badge: '👤 아빠',   avatar: '아', color: '#38bdf8', key: 'heroes_rise_profile_dad_v1' },
    { id: 'guest', name: '게스트', badge: '👤 게스트', avatar: '게', color: '#4ade80', key: 'heroes_rise_profile_guest_v1' }
  ];
  let activeProfileId = null;
  // [v7.2] 숨김 개발자 샌드박스(코드 0001) — ON 동안 state 는 메모리 복제본, localStorage 쓰기 전면 차단
  let sandboxOn = false;
  let sandboxRealState = null;
  let sandboxRealProfileId = null;
  function findProfile(id) {
    for (let i = 0; i < PROFILES.length; i++) if (PROFILES[i].id === id) return PROFILES[i];
    return PROFILES[0];
  }
  function currentProfile() { return findProfile(activeProfileId); }
  function currentKey() { return currentProfile().key; }

  function V2() { return D.V2 || { WEAPONS_DB: {}, WEAPON_CRAFT_COST: [{ gold: 0, core: 0 }, { gold: 1500, core: 2 }, { gold: 4500, core: 5 }, { gold: 12000, core: 10 }], WEAPON_ENH_MAX: 20, TALENTS_DB: {}, MISSION_POOL: [], ACHIEVEMENTS: [], RANDOM_BOSSES: {} }; }

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function num(v, d) { return (typeof v === 'number' && isFinite(v)) ? v : d; }
  function int(v, d) { v = Math.floor(num(v, d)); return isFinite(v) ? v : d; }
  function pad2(n) { return n < 10 ? '0' + n : '' + n; }
  function todayStr() { const d = new Date(); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }

  function defaultWeapons() {
    const o = {};
    D.PLAYABLE_HERO_IDS.forEach(function (id) { o[id] = { owned: [true, false, false, false], tier: 0, enh: 0 }; });
    return o;
  }
  function defaultTalents() {
    const o = {};
    D.PLAYABLE_HERO_IDS.forEach(function (id) { o[id] = { nodes: {} }; });
    return o;
  }

  function defaults() {
    const heroes = {}, shards = {};
    D.PLAYABLE_HERO_IDS.forEach(function (id) {
      heroes[id] = { owned: true, level: 1, exp: 0, evolution: 1, skillLv: [1, 1, 1, 1, 1] };
      shards[id] = 10;
    });
    // [v3.2 UNIVERSE] 판타스틱 4 · X-MEN 신규 영웅은 파트 개방 시 순차 합류(기본 잠김)
    if (D.UNIVERSE && D.UNIVERSE.NEW_HERO_IDS) {
      D.UNIVERSE.NEW_HERO_IDS.forEach(function (id) { if (heroes[id]) heroes[id].owned = false; });
    }
    return {
      game: 'HEROES_ROL', version: SAVE_VERSION,
      createdAt: Date.now(), updatedAt: Date.now(),
      currencies: { gold: 3200, evoStone: 6, skillCore: 5 },
      shards: shards,
      heroes: heroes,
      team: ['mymanman', 'captain', 'thor'],
      items: [], nextUid: 1,
      progress: {
        unlockedStage: 1, cleared: {}, bossClears: 0, bestWave: 0, bestBossTime: null,
        totalKills: 0, totalBattles: 0, totalUltimates: 0, totalGoldEarned: 0,
        maxCombo: 0, randomBossKills: 0, totalDodges: 0
      },
      weapons: defaultWeapons(),
      talents: defaultTalents(),
      missions: { date: '', list: [] },
      achievements: { unlocked: {}, claimed: {} },
      settings: {
        quality: 'high', bgm: true, sfx: true, voice: true, volume: 0.8, bgmVol: 0.55, sfxVol: 0.9,
        vibrate: true, autoAim: true, autoAdvance: true, autoAttack: false, render3d: true, battleCam: 'wide', shake: true
      },
      infinity: { cleared: {}, stones: {}, eventSeen: false, eventCleared: false, eventClearedAt: null, totalStoneGrants: 0 },
      // [v3.2 UNIVERSE] 4부작 캠페인 진행(추가 필드) — 기존 progress.cleared 를 그대로 쓰고 DOOMSDAY 기록만 보관
      universe: { doomsday: { cleared: false, clearedAt: null, count: 0, bestTime: null, bestCycles: null }, heroesJoined: {} },
      v2Seen: false
    };
  }

  /* ---------------- v3.2 UNIVERSE 캠페인 도우미 ---------------- */
  function uniCfg() { return D.UNIVERSE || null; }
  function isNewHeroId(id) { const U = uniCfg(); return !!(U && U.NEW_HERO_IDS && U.NEW_HERO_IDS.indexOf(id) >= 0); }
  function chapterCompleteIn(cleared, chId) {
    const ch = D.CHAPTERS_DB[chId - 1];
    if (!ch || !Array.isArray(ch.stages) || !ch.stages.length) return false;
    for (let i = 0; i < ch.stages.length; i++) if (!cleared[ch.stages[i].id]) return false;
    return true;
  }
  function partRange(partNum) {
    const U = uniCfg();
    if (!U) return [1, 6];
    if (partNum === 1) return [1, 30];
    if (partNum === 2) return [31, 35];
    if (partNum === 3) return [36, 40];
    return [41, 40];
  }
  function partUnlockedIn(cleared, partNum) {
    if (partNum <= 1) return true;
    if (partNum === 2) return chapterCompleteIn(cleared, 30);
    if (partNum === 3) return chapterCompleteIn(cleared, 35);
    if (partNum === 4) return chapterCompleteIn(cleared, 40);
    return false;
  }
  function syncUniverseUnlocks(s) {
    const U = uniCfg(); if (!U || !s || !s.progress) return;
    const cleared = s.progress.cleared || {};
    if (!s.universe || typeof s.universe !== 'object') s.universe = { doomsday: { cleared: false, clearedAt: null, count: 0, bestTime: null, bestCycles: null }, heroesJoined: {} };
    if (!s.universe.doomsday) s.universe.doomsday = { cleared: false, clearedAt: null, count: 0, bestTime: null, bestCycles: null };
    if (!s.universe.heroesJoined) s.universe.heroesJoined = {};
    U.NEW_HERO_IDS.forEach(function (id) {
      const part = U.HERO_UNLOCK_PART[id] || 0;
      if (part && partUnlockedIn(cleared, part) && s.heroes[id]) s.heroes[id].owned = true;
    });
  }
  function isChapterComplete(chId) { return !!(state && chapterCompleteIn(state.progress.cleared || {}, parseInt(chId, 10))); }
  function isPartUnlocked(partNum) {
    if (!state) return partNum <= 1;
    if (partNum <= 1) return true;
    if (sandboxOn) return partNum <= 4;
    return partUnlockedIn(state.progress.cleared || {}, partNum);
  }
  function partProgress(partNum) {
    const r = partRange(partNum); const cleared = (state && state.progress.cleared) || {};
    let done = 0, total = 0;
    for (let ch = r[0]; ch <= r[1]; ch++) {
      const c = D.CHAPTERS_DB[ch - 1]; if (!c || !c.stages) continue;
      c.stages.forEach(function (st) { total++; if (cleared[st.id]) done++; });
    }
    return { done: done, total: total, pct: total ? Math.round(done / total * 100) : 0 };
  }
  function partLockReason(partNum) {
    const U = uniCfg(); const p = U && U.PART_BY_NUM && U.PART_BY_NUM[partNum];
    const prev = { 2: 'PART 1 (CHAPTER 30)', 3: 'PART 2 (CHAPTER 35)', 4: 'PART 3 (CHAPTER 40)' }[partNum] || '';
    const prog = partProgress(partNum - 1);
    return '🔒 PART ' + partNum + ' 개방 조건 — ' + prev + ' 클리어 필요 (현재 PART ' + (partNum - 1) + ' ' + prog.done + '/' + prog.total + ')';
  }
  function doomsdayLockReason() {
    if (!state) return '🔒 PART 1~3 클리어 필요';
    const parts = [];
    [1, 2, 3].forEach(function (n) {
      if (partUnlockedIn(state.progress.cleared || {}, n + 1)) return;
      const pr = partProgress(n);
      parts.push('PART ' + n + ' ' + (chapterCompleteIn(state.progress.cleared || {}, partRange(n)[1]) ? '완료' : ('미완료 ' + pr.done + '/' + pr.total)));
    });
    if (!parts.length) return '';
    return '🔒 ' + parts.join(' · ') + ' — PART 1~3의 모든 챕터를 클리어하면 개방';
  }
  function isDoomsdayUnlocked() { return sandboxOn ? true : isPartUnlocked(4); }
  function isHeroUnlocked(id) {
    if (sandboxOn) return true;
    if (!isNewHeroId(id)) return true;
    const U = uniCfg(); const part = U.HERO_UNLOCK_PART[id] || 0;
    return part ? isPartUnlocked(part) : false;
  }
  function universeRoster() {
    // [v3.2] DOOMSDAY 합동 공격 참전 영웅 — 보유 중인 모든 캠페인 영웅의 현재 육성 스탯
    if (!state) return [];
    const out = [];
    D.PLAYABLE_HERO_IDS.forEach(function (id) {
      const hs = state.heroes[id]; const cfg = D.HEROES_DB[id];
      if (!hs || !hs.owned || !cfg) return;
      const stats = heroStats(id);
      if (!stats) return;
      out.push({ id: id, name: cfg.name, atk: stats.atk, hp: stats.maxHp, level: hs.level || 1, color: cfg.color || '#7fd8ff', glow: cfg.glow || '#9fe8ff', group: cfg.group || 'avengers' });
    });
    return out;
  }
  function ensureUniverse() {
    if (!state.universe || typeof state.universe !== 'object') state.universe = { doomsday: { cleared: false, clearedAt: null, count: 0, bestTime: null, bestCycles: null }, heroesJoined: {} };
    if (!state.universe.doomsday) state.universe.doomsday = { cleared: false, clearedAt: null, count: 0, bestTime: null, bestCycles: null };
    if (!state.universe.heroesJoined) state.universe.heroesJoined = {};
    return state.universe;
  }

  let state = null;
  let lastLoadInfo = null;

  /* ---------------- [v7.2] HIDDEN DEV SANDBOX (code 0001) ----------------
   * 샌드박스가 켜져 있는 동안 state 는 실제 세이브의 메모리 복제본만 가리키고,
   * save()/commit() 는 localStorage 의 실제 세이브 키에 아무것도 쓰지 않는다.
   * 종료하면 원래 state 참조와 프로필로 즉시 되돌린다. */
  function sbClone(o) { try { return JSON.parse(JSON.stringify(o)); } catch (e) { return null; } }
  function sbHero(id) {
    if (!state || !state.heroes) return null;
    if (!state.heroes[id]) state.heroes[id] = { owned: true, level: 1, exp: 0, evolution: 1, skillLv: [1, 1, 1, 1, 1] };
    if (state.shards && state.shards[id] == null) state.shards[id] = 0;
    return state.heroes[id];
  }
  const sandbox = {
    isOn: function () { return sandboxOn; },
    enter: function () {
      if (sandboxOn) return true;
      if (!state) return false;
      const clone = sbClone(state);
      if (!clone) return false;
      sandboxRealState = state;
      sandboxRealProfileId = activeProfileId;
      state = clone;
      sandboxOn = true;
      return true;
    },
    exit: function () {
      if (!sandboxOn) return false;
      if (sandboxRealState) state = sandboxRealState;
      if (sandboxRealProfileId) activeProfileId = sandboxRealProfileId;
      sandboxRealState = null; sandboxRealProfileId = null;
      sandboxOn = false;
      return true;
    },
    unlockAllHeroes: function () {
      if (!state) return 0;
      let n = 0;
      D.PLAYABLE_HERO_IDS.forEach(function (id) {
        const h = sbHero(id); if (!h) return;
        h.owned = true;
        if (state.shards) state.shards[id] = Math.max(state.shards[id] || 0, 999);
        n++;
      });
      if (state.universe) {
        if (!state.universe.heroesJoined) state.universe.heroesJoined = {};
        D.PLAYABLE_HERO_IDS.forEach(function (id) { state.universe.heroesJoined[id] = true; });
      }
      return n;
    },
    setHero: function (id, opts) {
      if (!state || !state.heroes || !D.HEROES_DB || !D.HEROES_DB[id]) return false;
      const h = sbHero(id); if (!h) return false;
      opts = opts || {};
      if (opts.owned != null) h.owned = !!opts.owned;
      if (opts.level != null) h.level = clamp(int(opts.level, h.level || 1), 1, D.LEVEL_MAX || 100);
      if (opts.evolution != null) h.evolution = clamp(int(opts.evolution, h.evolution || 1), 1, 4);
      if (opts.exp != null) h.exp = Math.max(0, int(opts.exp, 0));
      if (Array.isArray(opts.skillLv)) h.skillLv = opts.skillLv.slice(0, 5).map(function (v) { return clamp(int(v, 1), 1, D.SKILL_MAX_LV || 10); });
      return true;
    },
    setAllLevel: function (lv) {
      if (!state || !state.heroes) return 0; let n = 0;
      D.PLAYABLE_HERO_IDS.forEach(function (id) { const h = sbHero(id); if (!h) return; h.owned = true; h.level = clamp(int(lv, 1), 1, D.LEVEL_MAX || 100); n++; });
      return n;
    },
    setAllEvolution: function (evo) {
      if (!state || !state.heroes) return 0; let n = 0;
      D.PLAYABLE_HERO_IDS.forEach(function (id) { const h = sbHero(id); if (!h) return; h.owned = true; h.evolution = clamp(int(evo, 1), 1, 4); n++; });
      return n;
    },
    summary: function () {
      if (!state) return null;
      return {
        active: sandboxOn, profile: activeProfileId, gold: state.currencies ? state.currencies.gold : 0,
        team: state.team ? state.team.slice() : [],
        owned: D.PLAYABLE_HERO_IDS.filter(function (id) { return state.heroes && state.heroes[id] && state.heroes[id].owned; }).length
      };
    }
  };

  /* ---------------- 아이템 ---------------- */
  function rarityInfo(r) { return D.RARITIES[r] || D.RARITIES.common; }

  function itemBaseValue(slot, rarity, lvl) {
    const r = rarityInfo(rarity);
    switch (slot) {
      case 'weapon':    return Math.round((11 + lvl * 3.3) * r.mult);
      case 'accessory': return Math.round((7 + lvl * 2.1) * r.mult);
      case 'armor':     return Math.round((58 + lvl * 21) * r.mult);
      case 'helmet':    return Math.round((5 + lvl * 1.8) * r.mult);
      case 'gloves':    return Math.round((1.6 + lvl * 0.16) * r.mult * 10) / 10;
      case 'shoes':     return Math.round((6 + lvl * 1.15) * r.mult);
    }
    return 0;
  }

  function itemStatValue(item) {
    const base = itemBaseValue(item.slot, item.rarity, item.lvl);
    return base * (1 + item.enh * 0.08);
  }

  function itemDisplayName(item) {
    const order = rarityInfo(item.rarity).order;
    const idx = Math.min(4, order);
    return D.ITEM_NAMES[item.slot][idx] + ' +' + item.enh;
  }

  function itemStatText(item) {
    const slot = D.SLOT_MAP[item.slot];
    const v = itemStatValue(item);
    const val = slot.stat === 'crit' ? (Math.round(v * 10) / 10) + '%' : '+' + Math.round(v);
    return D.STAT_LABEL[slot.stat] + ' ' + val;
  }

  function makeItem(slot, rarity, lvl, enh) {
    if (!D.SLOT_MAP[slot]) slot = 'weapon';
    if (!D.RARITIES[rarity]) rarity = 'common';
    lvl = clamp(int(lvl, 1), 1, 100);
    enh = clamp(int(enh, 0), 0, 20);
    const item = {
      uid: state ? state.nextUid++ : 0,
      slot: slot, rarity: rarity, lvl: lvl, enh: enh, equippedBy: null
    };
    if (state) state.items.push(item);
    return item;
  }

  function enhanceCost(item) {
    const ro = rarityInfo(item.rarity).order + 1;
    return Math.round((45 + item.lvl * 14) * ro * Math.pow(item.enh + 1, 1.35));
  }

  function rollDropRarity(stageNum, bonus) {
    stageNum = stageNum || 1;
    const w = {
      common:    Math.max(3, 46 - stageNum * 2.6),
      uncommon:  30,
      rare:      14 + stageNum * 1.3,
      epic:      5 + stageNum * 1.1,
      legendary: 0.8 + stageNum * 0.5,
      mythic:    0.08 + stageNum * 0.12
    };
    if (bonus) { w.epic += 18; w.legendary += 8; w.mythic += 2; }
    let total = 0;
    D.RARITY_LIST.forEach(function (r) { total += w[r] || 0; });
    let roll = Math.random() * total;
    for (let i = 0; i < D.RARITY_LIST.length; i++) {
      roll -= w[D.RARITY_LIST[i]] || 0;
      if (roll <= 0) return D.RARITY_LIST[i];
    }
    return 'common';
  }

  function rollDrop(stageNum, bonus) {
    const slots = D.SLOTS;
    const slot = slots[Math.floor(Math.random() * slots.length)].id;
    const rarity = rollDropRarity(stageNum, bonus);
    const lvl = clamp(stageNum + Math.floor(Math.random() * 3) * 2, 1, 100);
    return makeItem(slot, rarity, lvl, 0);
  }

  /* ---------------- 일일 미션 생성 ---------------- */
  function genDaily(dateStr) {
    const pool = V2().MISSION_POOL;
    const list = [];
    if (!pool || !pool.length) return list;
    let h = 2166136261;
    for (let i = 0; i < dateStr.length; i++) { h ^= dateStr.charCodeAt(i); h = (h * 16777619) >>> 0; }
    const used = {};
    let guard = 0;
    while (list.length < Math.min(3, pool.length) && guard < 40) {
      const idx = (h + list.length * 7 + guard * 3) % pool.length;
      guard++;
      if (used[idx]) continue;
      used[idx] = true;
      const m = pool[idx];
      list.push({ id: m.id, progress: 0, claimed: false });
    }
    return list;
  }

  function ensureDaily(target) {
    const s = target || state;
    if (!s) return [];
    const today = todayStr();
    if (!s.missions || s.missions.date !== today || !Array.isArray(s.missions.list) || !s.missions.list.length) {
      s.missions = { date: today, list: genDaily(today) };
    }
    return s.missions.list;
  }

  function missionDef(id) {
    return (V2().MISSION_POOL || []).find(function (m) { return m.id === id; });
  }

  function dailyMissionStatus() {
    const list = ensureDaily();
    return list.map(function (m) {
      const def = missionDef(m.id);
      return {
        id: m.id, progress: m.progress || 0, claimed: !!m.claimed,
        def: def, target: def ? def.target : 1, name: def ? def.name : m.id, reward: def ? def.reward : {},
        done: def ? (m.progress || 0) >= def.target : false
      };
    });
  }

  function trackMission(key, amount, isMax) {
    if (!state) return;
    const list = ensureDaily();
    list.forEach(function (m) {
      const def = missionDef(m.id);
      if (!def || def.key !== key || m.claimed) return;
      if (isMax) m.progress = Math.max(m.progress || 0, amount);
      else m.progress = Math.min(def.target, (m.progress || 0) + (amount || 0));
      if (m.progress >= def.target && !m.claimed) m.justDone = true;
    });
  }

  function claimMission(id) {
    if (!state) return { ok: false, msg: '데이터가 없습니다.' };
    const list = ensureDaily();
    const m = list.find(function (x) { return x.id === id; });
    const def = missionDef(id);
    if (!m || !def) return { ok: false, msg: '미션을 찾을 수 없습니다.' };
    if (m.claimed) return { ok: false, msg: '이미 수령한 보상입니다.' };
    if ((m.progress || 0) < def.target) return { ok: false, msg: '아직 미션을 완료하지 않았습니다.' };
    m.claimed = true;
    grantReward(def.reward);
    save();
    return { ok: true, msg: '일일 미션 보상 수령! ' + rewardText(def.reward), reward: def.reward };
  }

  function rewardText(r) {
    const a = [];
    if (r.gold) a.push('🪙 ' + r.gold.toLocaleString());
    if (r.evo) a.push('🔮 ' + r.evo);
    if (r.core) a.push('⬡ ' + r.core);
    return a.join(' · ');
  }
  function grantReward(r) {
    if (!r) return;
    if (r.gold) { state.currencies.gold += r.gold; state.progress.totalGoldEarned += r.gold; }
    if (r.evo) state.currencies.evoStone += r.evo;
    if (r.core) state.currencies.skillCore += r.core;
  }

  /* ---------------- 업적 ---------------- */
  function checkAchievements() {
    if (!state) return [];
    const newly = [];
    (V2().ACHIEVEMENTS || []).forEach(function (a) {
      if (state.achievements.unlocked[a.id]) return;
      let pass = false;
      try { pass = !!a.test(state); } catch (e) { pass = false; }
      if (pass) { state.achievements.unlocked[a.id] = true; newly.push(a); }
    });
    if (newly.length) save();
    return newly;
  }

  function achievementStatus() {
    return (V2().ACHIEVEMENTS || []).map(function (a) {
      return { def: a, unlocked: !!state.achievements.unlocked[a.id], claimed: !!state.achievements.claimed[a.id] };
    });
  }

  function claimAchievement(id) {
    const a = (V2().ACHIEVEMENTS || []).find(function (x) { return x.id === id; });
    if (!a) return { ok: false, msg: '업적을 찾을 수 없습니다.' };
    if (!state.achievements.unlocked[id]) return { ok: false, msg: '아직 달성하지 못한 업적입니다.' };
    if (state.achievements.claimed[id]) return { ok: false, msg: '이미 보상을 받았습니다.' };
    state.achievements.claimed[id] = true;
    grantReward(a.reward);
    save();
    return { ok: true, msg: '업적 보상 수령! ' + rewardText(a.reward), reward: a.reward };
  }

  /* ---------------- 전용 무기 ---------------- */
  function weaponCfg(heroId, tier) {
    const db = V2().WEAPONS_DB[heroId];
    return db ? db[tier] : null;
  }
  function ensureWeapon(heroId) {
    if (!state.weapons) state.weapons = defaultWeapons();
    if (!state.weapons[heroId]) state.weapons[heroId] = { owned: [true, false, false, false], tier: 0, enh: 0 };
    return state.weapons[heroId];
  }
  function weaponStats(heroId) {
    const w = ensureWeapon(heroId);
    const cfg = V2().WEAPONS_DB[heroId];
    if (!cfg) return { tier: 0, enh: 0, name: '무기 없음', rarity: 'rare', dmgMul: 1, atkSpdMul: 1, rangeMul: 1, desc: '' };
    const c = cfg[w.tier] || cfg[0];
    const enhMul = 1 + (w.enh || 0) * 0.02;
    return {
      tier: w.tier, enh: w.enh || 0, name: c.name, rarity: c.rarity, desc: c.desc,
      baseDmg: c.dmgMul, dmgMul: c.dmgMul * enhMul, atkSpdMul: c.atkSpdMul, rangeMul: c.rangeMul,
      color: (D.RARITIES[c.rarity] || D.RARITIES.rare).color, owned: w.owned.slice()
    };
  }
  function weaponEnhanceCost(heroId) {
    const w = ensureWeapon(heroId);
    return Math.round((140 + w.tier * 220) * Math.pow((w.enh || 0) + 1, 1.38));
  }
  function enhanceWeapon(heroId) {
    const w = ensureWeapon(heroId);
    if ((w.enh || 0) >= V2().WEAPON_ENH_MAX) return { ok: false, msg: '이미 최대 강화입니다.' };
    const cost = weaponEnhanceCost(heroId);
    if (state.currencies.gold < cost) return { ok: false, msg: '골드가 부족합니다. (필요 ' + cost.toLocaleString() + ')' };
    state.currencies.gold -= cost;
    w.enh = (w.enh || 0) + 1;
    save();
    return { ok: true, msg: weaponStats(heroId).name + ' 강화 +' + w.enh + ' 성공!', enh: w.enh, achievements: checkAchievements() };
  }
  function craftWeapon(heroId, tier) {
    const w = ensureWeapon(heroId);
    if (tier < 1 || tier > 3) return { ok: false, msg: '제작할 수 없는 등급입니다.' };
    if (w.owned[tier]) return { ok: false, msg: '이미 보유한 무기입니다.' };
    if (!w.owned[tier - 1]) return { ok: false, msg: '이전 등급 무기를 먼저 보유해야 합니다.' };
    const cost = V2().WEAPON_CRAFT_COST[tier] || { gold: 0, core: 0 };
    if (state.currencies.gold < cost.gold) return { ok: false, msg: '골드가 부족합니다. (필요 ' + cost.gold.toLocaleString() + ')' };
    if (state.currencies.skillCore < cost.core) return { ok: false, msg: '스킬 코어가 부족합니다. (필요 ' + cost.core + '개)' };
    state.currencies.gold -= cost.gold;
    state.currencies.skillCore -= cost.core;
    w.owned[tier] = true; w.tier = tier; w.enh = 0;
    save();
    const cfg = weaponCfg(heroId, tier);
    return { ok: true, msg: cfg.name + ' 제작 완료! (' + (D.RARITIES[cfg.rarity] || {}).name + ')', tier: tier };
  }
  function equipWeapon(heroId, tier) {
    const w = ensureWeapon(heroId);
    if (!w.owned[tier]) return { ok: false, msg: '아직 보유하지 않은 무기입니다.' };
    w.tier = tier;
    save();
    return { ok: true, msg: weaponStats(heroId).name + ' 장착!' };
  }

  /* ---------------- 특성 ---------------- */
  function ensureTalent(heroId) {
    if (!state.talents) state.talents = defaultTalents();
    if (!state.talents[heroId]) state.talents[heroId] = { nodes: {} };
    return state.talents[heroId];
  }
  function talentList(heroId) {
    return (V2().TALENTS_DB[heroId] || []).map(function (t) { return Object.assign({}, t); });
  }
  function talentPoints(heroId) {
    const hs = state.heroes[heroId];
    const lvl = hs ? hs.level : 1;
    const total = 2 + Math.floor(lvl / 5);
    const t = ensureTalent(heroId);
    const spent = Object.keys(t.nodes || {}).length;
    return { total: total, spent: spent, avail: Math.max(0, total - spent) };
  }
  function talentNodes(heroId) {
    const t = ensureTalent(heroId);
    return talentList(heroId).map(function (n) {
      return Object.assign(n, { unlocked: !!t.nodes[n.id], canUnlock: false });
    });
  }
  function talentEffects(heroId) {
    const t = ensureTalent(heroId);
    const out = {};
    talentList(heroId).forEach(function (n) {
      if (!t.nodes[n.id]) return;
      for (const k in (n.effect || {})) out[k] = (out[k] || 0) + n.effect[k];
    });
    return out;
  }
  function unlockTalent(heroId, nodeId) {
    const nodes = talentNodes(heroId);
    const node = nodes.find(function (n) { return n.id === nodeId; });
    if (!node) return { ok: false, msg: '특성을 찾을 수 없습니다.' };
    if (node.unlocked) return { ok: false, msg: '이미 해금된 특성입니다.' };
    if (node.req) {
      const reqNode = ensureTalent(heroId).nodes[node.req];
      if (!reqNode) return { ok: false, msg: '선행 특성을 먼저 해금해야 합니다.' };
    }
    const tp = talentPoints(heroId);
    if (tp.avail <= 0) return { ok: false, msg: '특성 포인트가 부족합니다. (영웅 레벨 5마다 +1)' };
    ensureTalent(heroId).nodes[nodeId] = true;
    save();
    return { ok: true, msg: node.name + ' 특성 해금! (' + node.desc + ')', achievements: checkAchievements() };
  }
  function resetTalents(heroId) {
    ensureTalent(heroId).nodes = {};
    save();
    return { ok: true, msg: '특성을 초기화했습니다. (포인트 반환)' };
  }

  /* ---------------- 저장 / 불러오기 ---------------- */
  function sanitize(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    if (raw.game && raw.game !== 'HEROES_ROL') return null;
    if (!raw.heroes || typeof raw.heroes !== 'object') return null;
    if (!raw.currencies && !raw.team) return null;

    // [v3] BLACK HAWK → DOCTOR STRANGE 저장 데이터 자동 마이그레이션
    // 레벨·경험치·진화·스킬·조각·전용무기·특성·장비 장착·팀 편성·선택 영웅을 그대로 승계한다.
    if (raw.heroes.blackhawk) {
      if (!raw.heroes.doctorstrange) raw.heroes.doctorstrange = raw.heroes.blackhawk;
      delete raw.heroes.blackhawk;
    }
    if (raw.shards && typeof raw.shards === 'object' && raw.shards.blackhawk != null) {
      raw.shards.doctorstrange = Math.max(num(raw.shards.doctorstrange, 0), num(raw.shards.blackhawk, 0));
      delete raw.shards.blackhawk;
    }
    if (Array.isArray(raw.team)) raw.team = raw.team.map(function (id) { return id === 'blackhawk' ? 'doctorstrange' : id; });
    if (raw.weapons && typeof raw.weapons === 'object' && raw.weapons.blackhawk) {
      if (!raw.weapons.doctorstrange) raw.weapons.doctorstrange = raw.weapons.blackhawk;
      delete raw.weapons.blackhawk;
    }
    if (raw.talents && typeof raw.talents === 'object' && raw.talents.blackhawk) {
      if (!raw.talents.doctorstrange) raw.talents.doctorstrange = raw.talents.blackhawk;
      delete raw.talents.blackhawk;
    }
    if (Array.isArray(raw.items)) raw.items.forEach(function (it) { if (it && it.equippedBy === 'blackhawk') it.equippedBy = 'doctorstrange'; });
    if (raw.selectedHero === 'blackhawk') raw.selectedHero = 'doctorstrange';
    if (raw.codex && typeof raw.codex === 'object') {
      if (raw.codex.blackhawk && !raw.codex.doctorstrange) raw.codex.doctorstrange = raw.codex.blackhawk;
      delete raw.codex.blackhawk;
    }

    const s = defaults();
    s.createdAt = num(raw.createdAt, s.createdAt);
    s.updatedAt = Date.now();
    s.version = SAVE_VERSION;

    // 재화
    if (raw.currencies && typeof raw.currencies === 'object') {
      s.currencies.gold = clamp(int(raw.currencies.gold, s.currencies.gold), 0, 999999999);
      s.currencies.evoStone = clamp(int(raw.currencies.evoStone, s.currencies.evoStone), 0, 999999);
      s.currencies.skillCore = clamp(int(raw.currencies.skillCore, s.currencies.skillCore), 0, 999999);
    }
    // 조각
    if (raw.shards && typeof raw.shards === 'object') {
      D.PLAYABLE_HERO_IDS.forEach(function (id) { s.shards[id] = clamp(int(raw.shards[id], s.shards[id]), 0, 999999); });
    }
    // 영웅 (v1의 3인 스킬 4개 배열 → 5개로 확장 마이그레이션)
    D.PLAYABLE_HERO_IDS.forEach(function (id) {
      const src = raw.heroes[id];
      const h = s.heroes[id];
      if (src && typeof src === 'object') {
        h.owned = src.owned !== false;
        h.level = clamp(int(src.level, 1), 1, D.LEVEL_MAX);
        h.exp = clamp(int(src.exp, 0), 0, 999999);
        h.evolution = clamp(int(src.evolution, 1), 1, 4);
        if (Array.isArray(src.skillLv)) {
          for (let i = 0; i < 5; i++) {
            const v = src.skillLv[i];
            h.skillLv[i] = clamp(int(v != null ? v : 1, 1), 1, D.SKILL_MAX_LV);
          }
        }
      }
    });
    // 팀
    if (Array.isArray(raw.team)) {
      const seen = {};
      const team = [];
      raw.team.forEach(function (id) {
        if (typeof id === 'string' && s.heroes[id] && !seen[id]) { seen[id] = true; team.push(id); }
      });
      D.PLAYABLE_HERO_IDS.forEach(function (id) { if (team.length < 3 && !seen[id]) { seen[id] = true; team.push(id); } });
      s.team = team.slice(0, 3);
    }
    // 아이템
    if (Array.isArray(raw.items)) {
      const usedUid = {};
      let maxUid = 0;
      raw.items.slice(0, 300).forEach(function (it) {
        if (!it || typeof it !== 'object') return;
        if (!D.SLOT_MAP[it.slot] || !D.RARITIES[it.rarity]) return;
        let uid = int(it.uid, 0);
        while (uid <= 0 || usedUid[uid]) uid = ++maxUid + 1000;
        usedUid[uid] = true;
        if (uid > maxUid) maxUid = uid;
        let eq = null;
        if (typeof it.equippedBy === 'string' && s.heroes[it.equippedBy] && D.SLOT_MAP[it.slot]) eq = it.equippedBy;
        s.items.push({
          uid: uid, slot: it.slot, rarity: it.rarity,
          lvl: clamp(int(it.lvl, 1), 1, 100),
          enh: clamp(int(it.enh, 0), 0, 20),
          equippedBy: eq
        });
      });
      const seenSlot = {};
      s.items.forEach(function (it) {
        if (it.equippedBy) {
          const key = it.equippedBy + ':' + it.slot;
          if (seenSlot[key]) it.equippedBy = null; else seenSlot[key] = true;
        }
      });
      s.nextUid = Math.max(int(raw.nextUid, 1), maxUid + 1);
    }
    // 진행
    if (raw.progress && typeof raw.progress === 'object') {
      const p = raw.progress;
      s.progress.unlockedStage = clamp(int(p.unlockedStage, 1), 1, 10);
      s.progress.bossClears = clamp(int(p.bossClears, 0), 0, 99999);
      s.progress.bestWave = clamp(int(p.bestWave, 0), 0, 99999);
      s.progress.bestBossTime = (typeof p.bestBossTime === 'number' && isFinite(p.bestBossTime)) ? p.bestBossTime : null;
      s.progress.totalKills = clamp(int(p.totalKills, 0), 0, 9999999);
      s.progress.totalBattles = clamp(int(p.totalBattles, 0), 0, 9999999);
      s.progress.totalUltimates = clamp(int(p.totalUltimates, 0), 0, 9999999);
      s.progress.totalGoldEarned = clamp(int(p.totalGoldEarned, 0), 0, 999999999);
      s.progress.maxCombo = clamp(int(p.maxCombo, 0), 0, 999999);
      s.progress.randomBossKills = clamp(int(p.randomBossKills, 0), 0, 99999);
      s.progress.totalDodges = clamp(int(p.totalDodges, 0), 0, 999999);
      if (p.cleared && typeof p.cleared === 'object') {
        // 챕터 1~6 전체 60스테이지(추가 챕터 포함 스키마 전역) 클리어 기록 보존
        Object.keys(D.STAGES_DB).forEach(function (sid) {
          const c = p.cleared[sid];
          if (c && typeof c === 'object') {
            s.progress.cleared[sid] = {
              count: clamp(int(c.count, 1), 1, 99999),
              bestTime: (typeof c.bestTime === 'number' && isFinite(c.bestTime)) ? c.bestTime : null
            };
          }
        });
      }
      // 챕터 1 해금 스테이지(레거시 필드) — 클리어 기록 기준으로도 보정
      s.progress.unlockedStage = Math.max(clamp(int(p.unlockedStage, 1), 1, 10), ch1UnlockedFromCleared(s.progress.cleared));
    }
    // 전용 무기
    if (raw.weapons && typeof raw.weapons === 'object') {
      D.PLAYABLE_HERO_IDS.forEach(function (id) {
        const rw = raw.weapons[id];
        if (!rw || typeof rw !== 'object') return;
        const owned = [true, false, false, false];
        if (Array.isArray(rw.owned)) { for (let i = 1; i < 4; i++) owned[i] = rw.owned[i] === true; }
        // 앞 등급 누락 보정
        for (let i = 1; i < 4; i++) if (owned[i]) owned[i - 1] = true;
        let tier = clamp(int(rw.tier, 0), 0, 3);
        if (!owned[tier]) tier = owned.lastIndexOf(true);
        s.weapons[id] = { owned: owned, tier: Math.max(0, tier), enh: clamp(int(rw.enh, 0), 0, V2().WEAPON_ENH_MAX) };
      });
    }
    // 특성
    if (raw.talents && typeof raw.talents === 'object') {
      const valid = {};
      D.PLAYABLE_HERO_IDS.forEach(function (id) { valid[id] = (V2().TALENTS_DB[id] || []).map(function (n) { return n.id; }); });
      D.PLAYABLE_HERO_IDS.forEach(function (id) {
        const rt = raw.talents[id];
        if (!rt || typeof rt !== 'object' || !rt.nodes || typeof rt.nodes !== 'object') return;
        valid[id].forEach(function (nid) {
          if (rt.nodes[nid] === true) {
            // 선행 조건 검증
            const def = (V2().TALENTS_DB[id] || []).find(function (n) { return n.id === nid; });
            if (def && def.req && !rt.nodes[def.req]) return;
            s.talents[id].nodes[nid] = true;
          }
        });
      });
    }
    // 일일 미션 (날짜가 다르면 새로 생성)
    if (raw.missions && typeof raw.missions === 'object' && raw.missions.date === todayStr() && Array.isArray(raw.missions.list)) {
      s.missions.date = todayStr();
      const pool = V2().MISSION_POOL || [];
      raw.missions.list.slice(0, 5).forEach(function (m) {
        if (!m || typeof m !== 'object') return;
        const def = pool.find(function (p) { return p.id === m.id; });
        if (!def) return;
        if (s.missions.list.some(function (x) { return x.id === m.id; })) return;
        s.missions.list.push({ id: m.id, progress: clamp(int(m.progress, 0), 0, def.target), claimed: m.claimed === true });
      });
    }
    if (!s.missions.list.length) s.missions = { date: todayStr(), list: genDaily(todayStr()) };
    // 업적
    if (raw.achievements && typeof raw.achievements === 'object') {
      const ids = (V2().ACHIEVEMENTS || []).map(function (a) { return a.id; });
      if (raw.achievements.unlocked && typeof raw.achievements.unlocked === 'object') {
        ids.forEach(function (id) { if (raw.achievements.unlocked[id] === true) s.achievements.unlocked[id] = true; });
      }
      if (raw.achievements.claimed && typeof raw.achievements.claimed === 'object') {
        ids.forEach(function (id) { if (raw.achievements.claimed[id] === true && s.achievements.unlocked[id]) s.achievements.claimed[id] = true; });
      }
    }
    // 설정
    if (raw.settings && typeof raw.settings === 'object') {
      const st = raw.settings;
      s.settings.quality = ['high', 'medium', 'low'].indexOf(st.quality) >= 0 ? st.quality : 'high';
      s.settings.bgm = st.bgm !== false;
      s.settings.sfx = st.sfx !== false;
      s.settings.voice = st.voice !== false;   // [VOICE] 필살기 음성 (기존 저장값에 없으면 ON)
      s.settings.volume = clamp(num(st.volume, 0.8), 0, 1);
      s.settings.bgmVol = clamp(num(st.bgmVol, 0.55), 0, 1);
      s.settings.sfxVol = clamp(num(st.sfxVol, 0.9), 0, 1);
      s.settings.vibrate = st.vibrate !== false;
      s.settings.autoAim = st.autoAim !== false;
      s.settings.autoAdvance = st.autoAdvance !== false;
      s.settings.autoAttack = st.autoAttack === true;
      s.settings.render3d = st.render3d !== false;
      s.settings.battleCam = st.battleCam === 'normal' ? 'normal' : 'wide';
      s.settings.shake = st.shake !== false;   // [Phase 2] 카메라 흔들림 설정(기존 저장값에 없으면 ON)
    }
    s.v2Seen = raw.v2Seen === true;
    // [v3.1 INFINITY WAR] 인피니티 워 진행 + 보석 컬렉션/인벤토리
    const IW = (D.INFINITY && D.INFINITY.STAGES) ? D.INFINITY : null;
    if (raw.infinity && typeof raw.infinity === 'object' && IW) {
      const ri = raw.infinity;
      if (ri.cleared && typeof ri.cleared === 'object') {
        IW.STAGES.forEach(function (st) {
          const c = ri.cleared[st.id];
          if (c && typeof c === 'object') {
            s.infinity.cleared[st.id] = {
              count: clamp(int(c.count, 1), 1, 99999),
              bestTime: (typeof c.bestTime === 'number' && isFinite(c.bestTime)) ? c.bestTime : null
            };
          }
        });
      }
      if (ri.stones && typeof ri.stones === 'object') {
        IW.STONE_ORDER.forEach(function (sid) {
          const st = ri.stones[sid];
          if (st && st.owned === true) {
            s.infinity.stones[sid] = { owned: true, obtainedAt: num(st.obtainedAt, Date.now()), stage: int(st.stage, IW.STONES[sid].rewardStage || 0) };
          }
        });
      }
      s.infinity.eventSeen = ri.eventSeen === true;
      s.infinity.eventCleared = ri.eventCleared === true;
      s.infinity.eventClearedAt = (typeof ri.eventClearedAt === 'number' && isFinite(ri.eventClearedAt)) ? ri.eventClearedAt : null;
      s.infinity.totalStoneGrants = clamp(int(ri.totalStoneGrants, 0), 0, 999);
    }
    // [v3.2 UNIVERSE] DOOMSDAY 기록(추가 필드) 보존 — 없으면 기본값
    if (raw.universe && typeof raw.universe === 'object') {
      const ru = raw.universe;
      if (ru.doomsday && typeof ru.doomsday === 'object') {
        const rd = ru.doomsday;
        s.universe.doomsday = {
          cleared: rd.cleared === true,
          clearedAt: (typeof rd.clearedAt === 'number' && isFinite(rd.clearedAt)) ? rd.clearedAt : null,
          count: clamp(int(rd.count, 0), 0, 99999),
          bestTime: (typeof rd.bestTime === 'number' && isFinite(rd.bestTime)) ? rd.bestTime : null,
          bestCycles: (typeof rd.bestCycles === 'number' && isFinite(rd.bestCycles)) ? rd.bestCycles : null
        };
      }
      if (ru.heroesJoined && typeof ru.heroesJoined === 'object') {
        D.PLAYABLE_HERO_IDS.forEach(function (id) { if (ru.heroesJoined[id] === true) s.universe.heroesJoined[id] = true; });
      }
    }
    // 파트 개방 상태에 따른 신규 영웅 합류(보유 처리) — 기존 7영웅·육성 데이터는 건드리지 않는다.
    syncUniverseUnlocks(s);
    return s;
  }

  function freshDefault() {
    state = defaults();
    // [v5.0] PART 1 합류 영웅(스파이더맨·울버린·쟈니 스톰)은 새 세이브에서도 바로 보유
    syncUniverseUnlocks(state);
    const w = makeItem('weapon', 'common', 1, 0);
    const a = makeItem('armor', 'uncommon', 2, 1);
    const hl = makeItem('helmet', 'rare', 1, 0);
    return { weapon: w, armor: a, helmet: hl };
  }

  function load() {
    if (sandboxOn) return lastLoadInfo || { fresh: false, recovered: false, migrated: false, message: '', profile: currentProfile() };
    let info = { fresh: true, recovered: false, migrated: false, message: '' };
    // 활성 프로필 결정 (최초 1회: 저장된 활성 프로필, 없으면 '지후' → 기존 heroes_rise_save_v1 그대로 승계)
    if (!activeProfileId) {
      let savedId = null;
      try { savedId = global.localStorage.getItem(ACTIVE_PROFILE_KEY); } catch (e) {}
      activeProfileId = findProfile(savedId).id;
    }
    try {
      const raw = global.localStorage.getItem(currentKey());
      if (raw) {
        let parsed = null;
        try { parsed = JSON.parse(raw); } catch (e) { parsed = null; }
        // [v3.1] 지후·아빠 프로필: v3(INFINITY WAR) 스키마 완전 초기화 — 1스테이지부터 새로 시작 · 보석 0개
        if (parsed && typeof parsed === 'object' && int(parsed.version, 0) < SAVE_VERSION && RESET_PROFILES_V3[currentProfile().id]) {
          try { global.localStorage.setItem('heroes_rise_v2_reset_backup_' + currentProfile().id, raw); } catch (e) {}
          freshDefault();
          info = { fresh: true, recovered: false, migrated: false, resetV3: true, message: 'INFINITY WAR 업데이트 — ' + currentProfile().name + ' 프로필이 초기화되었습니다.' };
          save();
        } else {
        const clean = parsed ? sanitize(parsed) : null;
        if (clean) {
          state = clean;
          state.nextUid = Math.max(state.nextUid, 1 + state.items.reduce(function (m, it) { return Math.max(m, it.uid); }, 0));
          info = { fresh: false, recovered: false, migrated: parsed.version !== SAVE_VERSION, message: '' };
        } else {
          try { global.localStorage.setItem(CORRUPT_KEY, String(raw).slice(0, 50000)); } catch (e) {}
          freshDefault();
          info = { fresh: true, recovered: true, message: '저장 데이터가 손상되어 기본 데이터로 복구했습니다.' };
          save();
        }
        }
      } else {
        freshDefault();
        info = { fresh: true, recovered: false, message: '' };
        save();
      }
    } catch (e) {
      freshDefault();
      info = { fresh: true, recovered: true, message: '저장소에 접근할 수 없어 임시 데이터로 시작합니다.' };
    }
    info.profile = currentProfile();
    lastLoadInfo = info;
    return info;
  }

  function save() {
    if (!state) return false;
    state.updatedAt = Date.now();
    if (sandboxOn) return true;   // [v7.2 SANDBOX] 메모리 복제본 전용 — localStorage 실제 세이브 키 쓰기 금지
    try {
      global.localStorage.setItem(currentKey(), JSON.stringify(state));
      return true;
    } catch (e) {
      if (global.UI && global.UI.toast) global.UI.toast('저장 실패: 저장 공간이 부족합니다.', 'error');
      return false;
    }
  }

  function commit() { return save(); }

  /* ---------------- 프로필 (지후 · 아빠 · 게스트) ---------------- */
  function switchProfile(id) {
    if (sandboxOn) return { ok: false, msg: '샌드박스 모드에서는 프로필을 전환할 수 없습니다. (메모리 복제본 전용)' };
    const target = PROFILES.find(function (p) { return p.id === id; });
    if (!target) return { ok: false, msg: '프로필을 찾을 수 없습니다.' };
    if (target.id === activeProfileId) return { ok: true, changed: false, profile: target, info: lastLoadInfo };
    save(); // 현재 프로필 저장 후 전환
    activeProfileId = target.id;
    try { global.localStorage.setItem(ACTIVE_PROFILE_KEY, target.id); } catch (e) {}
    const info = load();
    return { ok: true, changed: true, profile: target, info: info };
  }

  function summarizeState(st) {
    if (!st || !st.progress) return { exists: false, gold: 0, cleared: 0, chapters: 0, levelSum: 0 };
    const cleared = st.progress.cleared || {};
    let n = 0;
    Object.keys(D.STAGES_DB).forEach(function (id) { if (cleared[id]) n++; });
    let chapters = 1;
    for (let ch = 2; ch <= (D.PLAYABLE_CHAPTER_MAX || 6); ch++) {
      const prev = D.CHAPTERS_DB[ch - 2];
      const ok = prev && prev.stages && prev.stages.every(function (s) { return !!cleared[s.id]; });
      if (ok) chapters = ch; else break;
    }
    let lv = 0;
    D.PLAYABLE_HERO_IDS.forEach(function (id) { lv += (st.heroes[id] && st.heroes[id].level) || 1; });
    return { exists: true, gold: st.currencies ? st.currencies.gold : 0, cleared: n, chapters: chapters, levelSum: lv };
  }

  function profileSummaries() {
    return PROFILES.map(function (p) {
      let st = null;
      if (p.id === activeProfileId && state) st = state;
      else {
        try {
          const raw = global.localStorage.getItem(p.key);
          if (raw) st = sanitize(JSON.parse(raw));
        } catch (e) { st = null; }
      }
      const sum = summarizeState(st);
      return {
        id: p.id, name: p.name, badge: p.badge, avatar: p.avatar, color: p.color, key: p.key,
        active: p.id === activeProfileId, hasData: sum.exists,
        gold: sum.gold, cleared: sum.cleared, chapters: sum.chapters, levelSum: sum.levelSum
      };
    });
  }

  /* ---------------- 순번 해금 규칙 ----------------
   * · 챕터 1은 처음부터 개방. 스테이지는 앞 번호 클리어 시 다음 번호 개방.
   * · 챕터 N(2~6)은 이전 챕터의 보스전(N-1-10)을 포함한 1~10 스테이지를 모두 클리어해야 개방.
   * ----------------------------------------------------------------- */
  function ch1UnlockedFromCleared(cleared) {
    let u = 1;
    for (let i = 1; i <= 9; i++) if (cleared && cleared['1-' + i]) u = Math.max(u, i + 1);
    return clamp(u, 1, 10);
  }
  function isChapterUnlocked(chId) {
    chId = parseInt(chId, 10);
    if (!state || !chId || chId < 1) return false;
    if (sandboxOn) return !!D.CHAPTERS_DB[chId - 1];
    if (chId <= 1) return true;
    const ch = D.CHAPTERS_DB[chId - 1];
    if (!ch || ch.locked || chId > (D.PLAYABLE_CHAPTER_MAX || 6)) return false;
    const prev = D.CHAPTERS_DB[chId - 2];
    if (!prev || !Array.isArray(prev.stages) || !prev.stages.length) return false;
    return prev.stages.every(function (st) { return !!state.progress.cleared[st.id]; });
  }
  function isStageUnlocked(stageId) {
    const stg = D.STAGES_DB[stageId];
    if (!stg || !state) return false;
    if (sandboxOn) return true;
    if (!isChapterUnlocked(stg.chapter)) return false;
    if (stg.num <= 1) return true;
    return !!state.progress.cleared[stg.chapter + '-' + (stg.num - 1)];
  }
  function chapterClearedCount(chId) {
    const ch = D.CHAPTERS_DB[chId - 1];
    if (!ch || !state) return 0;
    let n = 0;
    ch.stages.forEach(function (st) { if (state.progress.cleared[st.id]) n++; });
    return n;
  }
  function totalCleared() {
    if (!state) return 0;
    let n = 0;
    Object.keys(D.STAGES_DB).forEach(function (id) { if (state.progress.cleared[id]) n++; });
    return n;
  }
  function nextStageId(stageId) {
    const stg = D.STAGES_DB[stageId];
    if (!stg) return null;
    if (stg.num < 10) return stg.chapter + '-' + (stg.num + 1);
    const nxt = stg.chapter + 1;
    if (nxt > (D.PLAYABLE_CHAPTER_MAX || 6)) return null;
    return nxt + '-1';
  }

  /* ---------------- INFINITY WAR: 보석 · 스테이지 · 최종 이벤트 ---------------- */
  function infinityData() { return D.INFINITY || null; }
  function ensureInf() {
    if (!state.infinity || typeof state.infinity !== 'object') state.infinity = { cleared: {}, stones: {}, eventSeen: false, eventCleared: false, eventClearedAt: null, totalStoneGrants: 0 };
    if (!state.infinity.stones) state.infinity.stones = {};
    if (!state.infinity.cleared) state.infinity.cleared = {};
    return state.infinity;
  }
  function hasStone(id) {
    if (!state) return false;
    const inf = ensureInf();
    return !!(inf.stones[id] && inf.stones[id].owned === true);
  }
  function ownedStoneIds() {
    const IW = infinityData();
    const order = IW ? IW.STONE_ORDER : ['power', 'space', 'reality', 'time', 'mind', 'soul'];
    return order.filter(function (id) { return hasStone(id); });
  }
  function stonesCount() { return ownedStoneIds().length; }
  // 영구 자동 등록 — 이미 보유 중이면 중복 등록하지 않는다.
  function grantStone(id) {
    const IW = infinityData();
    if (!state || !IW || !IW.STONES[id]) return { ok: false, added: false, duplicate: false, msg: '알 수 없는 보석입니다.' };
    const inf = ensureInf();
    if (inf.stones[id] && inf.stones[id].owned === true) {
      return { ok: true, added: false, duplicate: true, stone: IW.STONES[id], count: stonesCount(), msg: IW.STONES[id].name + ' — 이미 보유 중 (중복 등록 방지)' };
    }
    inf.stones[id] = { owned: true, obtainedAt: Date.now(), stage: IW.STONES[id].rewardStage || 0 };
    inf.totalStoneGrants = (inf.totalStoneGrants || 0) + 1;
    save();
    return { ok: true, added: true, duplicate: false, stone: IW.STONES[id], count: stonesCount(), msg: IW.STONES[id].name + ' 획득!' };
  }
  function infinityStageCleared(id) {
    if (!state) return false;
    return !!(ensureInf().cleared[id]);
  }
  function isInfinityStageUnlocked(id) {
    const IW = infinityData();
    if (!IW || !IW.STAGE_MAP[id]) return false;
    if (sandboxOn) return true;
    if (id === 'iw-final') return isFinalSnapUnlocked();
    const num = IW.STAGE_MAP[id].num || 1;
    if (num <= 1) return true;
    // 단계별 순차 개방: STAGE N은 이전 STAGE 1~N-1을 모두 클리어해야 1개씩 열린다.
    // (STAGE 5 클리어 → STAGE 6 → STAGE 6 클리어 → STAGE 7 → STAGE 7 클리어 → STAGE 8)
    for (let n = 1; n < num; n++) {
      if (!infinityStageCleared('iw-' + n)) return false;
    }
    return true;
  }
  function isFinalSnapUnlocked() {
    const IW = infinityData();
    if (!IW || !state) return false;
    if (sandboxOn) return true;
    return infinityStageCleared('iw-5') && stonesCount() >= IW.STONE_ORDER.length;
  }
  function finalSnapLockReason() {
    const IW = infinityData();
    if (!IW) return '인피니티 워 데이터가 없습니다.';
    const s5 = infinityStageCleared('iw-5');
    const cnt = stonesCount();
    const miss = IW.STONE_ORDER.filter(function (id) { return !hasStone(id); }).map(function (id) { return IW.STONES[id].name; });
    const parts = [];
    if (!s5) parts.push('STAGE 5 클리어 필요');
    if (cnt < 6) parts.push('인피니티 보석 ' + cnt + '/6 수집 필요' + (miss.length ? ' (' + miss.join(', ') + ')' : ''));
    return parts.join(' · ');
  }

  /* ---------------- 스탯 계산 ---------------- */
  function heroCfg(id) { return D.HEROES_DB[id]; }
  function heroProg(id) { return state.heroes[id]; }

  function teamHeroes() {
    return state.team.map(function (id) { return D.HEROES_DB[id]; }).filter(Boolean);
  }

  function synergyStatus() {
    const heroes = teamHeroes();
    return D.SYNERGIES.map(function (rule) {
      let active = false;
      try { active = rule.cond(heroes); } catch (e) { active = false; }
      return { rule: rule, active: active };
    });
  }

  function synergyBonus() {
    const bonus = { atkPct: 0, hpPct: 0, defPct: 0, atkSpdPct: 0, critPct: 0 };
    synergyStatus().forEach(function (s) {
      if (!s.active) return;
      const b = s.rule.bonus || {};
      for (const k in bonus) if (b[k]) bonus[k] += b[k];
    });
    return bonus;
  }

  function skillMult(heroId, idx, slvOverride) {
    const slv = slvOverride != null ? slvOverride : (state.heroes[heroId] ? state.heroes[heroId].skillLv[idx] || 1 : 1);
    if (idx === 0) return 1 + (slv - 1) * 0.06;
    return 1 + (slv - 1) * 0.12;
  }

  function passiveEffects(heroId) {
    const h = D.HEROES_DB[heroId];
    const out = {};
    if (!h || !h.passives) return out;
    h.passives.forEach(function (p) {
      for (const k in (p.effect || {})) out[k] = (out[k] || 0) + p.effect[k];
    });
    return out;
  }

  function heroStats(heroId) {
    const h = heroCfg(heroId);
    const hs = state.heroes[heroId];
    if (!h || !hs || !hs.owned) return null;
    const lvl = hs.level, evo = hs.evolution;
    const evoMult = 1 + 0.18 * (evo - 1);
    // [v7.12] 레벨 1~200 확장 + 공격력 성장 폭 완만화 — 레벨당 공격력 성장 ×0.5
    //   Lv.100 ≈ 기존 Lv.60 수준, Lv.200 이 기존 Lv.100 수준 → +20% 난이도와 균형(원샷 원킬 방지)
    const ATK_GROWTH_SCALE = 0.5;
    const base = {
      hp: h.base.hp + h.growth.hp * (lvl - 1),
      atk: h.base.atk + h.growth.atk * ATK_GROWTH_SCALE * (lvl - 1),
      def: h.base.def + h.growth.def * (lvl - 1),
      spd: h.base.spd,
      atkSpd: h.base.atkSpd,
      crit: h.base.crit
    };
    const eq = { atk: 0, hp: 0, def: 0, crit: 0, spd: 0 };
    state.items.forEach(function (it) {
      if (it.equippedBy !== heroId) return;
      const slot = D.SLOT_MAP[it.slot];
      if (!slot) return;
      eq[slot.stat] = (eq[slot.stat] || 0) + itemStatValue(it);
    });
    const inTeam = state.team.indexOf(heroId) >= 0;
    const syn = inTeam ? synergyBonus() : { atkPct: 0, hpPct: 0, defPct: 0, atkSpdPct: 0, critPct: 0 };
    const tal = talentEffects(heroId);
    const pas = passiveEffects(heroId);
    const wpn = weaponStats(heroId);

    const atkPct = syn.atkPct + (tal.atkPct || 0);
    const hpPct = syn.hpPct + (tal.hpPct || 0) + (pas.hpPct || 0);
    const defPct = syn.defPct + (tal.defPct || 0);
    const atkSpdPct = syn.atkSpdPct + (tal.atkSpdPct || 0);
    const critAdd = (syn.critPct || 0) / 100 + (tal.critPct || 0) / 100 + (pas.crit || 0);

    const hp = Math.round((base.hp * evoMult + eq.hp) * (1 + hpPct / 100));
    const atk = Math.round((base.atk * evoMult + eq.atk) * (1 + atkPct / 100) * wpn.dmgMul);
    const def = Math.round((base.def * evoMult + eq.def) * (1 + defPct / 100));
    const crit = clamp(base.crit + eq.crit / 100 + critAdd, 0, 0.9);
    const atkSpd = base.atkSpd * (1 + atkSpdPct / 100) * wpn.atkSpdMul;
    const spd = base.spd + eq.spd;
    const defRange = { mymanman: 520, captain: 178, thor: 205, hulkman: 195, doctorstrange: 560, visionx: 520, irondoom: 480 }[heroId] || (h.base.range || 240);
    const range = Math.round(defRange * wpn.rangeMul);
    const skillMults = [0, 1, 2, 3, 4].map(function (i) { return Math.round(skillMult(heroId, i) * 100) / 100; });
    const power = Math.round(atk * 2.4 + hp * 0.32 + def * 3.2 + crit * 500 + atkSpd * 120);
    const mods = {
      dmgTaken: (pas.dmgTaken || 0) + (tal.dmgTaken || 0),
      skillPct: tal.skillPct || 0,
      ultRegen: (pas.ultRegen || 0) + (tal.ultRegen || 0),
      cdr: tal.cdr || 0,
      dodgeCd: pas.dodgeCd || 0,
      elemDmg: pas.elemDmg || 0,
      counter: pas.counter || 0,
      ultInvuln: pas.ultInvuln || 0
    };
    return {
      heroId: heroId, level: lvl, evolution: evo,
      hp: hp, maxHp: hp, atk: atk, def: def, crit: crit, atkSpd: atkSpd, spd: Math.round(spd),
      range: range, skillMults: skillMults, power: power,
      equipment: eq, synergy: syn, weapon: wpn, talent: tal, mods: mods
    };
  }

  function teamPower() {
    return state.team.reduce(function (sum, id) { const s = heroStats(id); return sum + (s ? s.power : 0); }, 0);
  }

  /* ---------------- 성장 액션 ---------------- */
  // [v7.12] Lv.1~200 전 구간 대응 — 비용/경험치 곡선은 200까지 매끄럽게 연장(고레벨 구간 완만 보정)
  function levelUpCost(level) { return Math.round(70 * Math.pow(level, 1.28) * (level > 100 ? 0.72 : 1)); }
  function expNeed(level) { return Math.round((90 + level * 50) * (level > 100 ? 0.72 : 1)); }

  function levelUp(heroId) {
    const hs = state.heroes[heroId];
    if (!hs) return { ok: false, msg: '영웅을 찾을 수 없습니다.' };
    if (hs.level >= D.LEVEL_MAX) return { ok: false, msg: '이미 최고 레벨(' + D.LEVEL_MAX + ')입니다.' };
    const cost = levelUpCost(hs.level);
    if (state.currencies.gold < cost) return { ok: false, msg: '골드가 부족합니다. (필요 ' + cost.toLocaleString() + ')' };
    state.currencies.gold -= cost;
    hs.level += 1;
    save();
    return { ok: true, msg: D.HEROES_DB[heroId].name + ' Lv.' + hs.level + ' 달성!', level: hs.level, cost: cost };
  }

  function evolve(heroId) {
    const hs = state.heroes[heroId];
    if (!hs) return { ok: false, msg: '영웅을 찾을 수 없습니다.' };
    if (hs.evolution >= 4) return { ok: false, msg: '이미 궁극 형태(4단계)입니다.' };
    const next = hs.evolution + 1;
    const cost = D.EVOLUTION_COST[next];
    if (state.currencies.gold < cost.gold) return { ok: false, msg: '골드가 부족합니다. (필요 ' + cost.gold.toLocaleString() + ')' };
    if (state.currencies.evoStone < cost.evo) return { ok: false, msg: '진화석이 부족합니다. (필요 ' + cost.evo + '개)' };
    if (state.shards[heroId] < cost.shards) return { ok: false, msg: '영웅 조각이 부족합니다. (필요 ' + cost.shards + '개)' };
    state.currencies.gold -= cost.gold;
    state.currencies.evoStone -= cost.evo;
    state.shards[heroId] -= cost.shards;
    hs.evolution = next;
    save();
    return { ok: true, msg: D.HEROES_DB[heroId].name + ' → ' + D.EVOLUTION_NAMES[next] + ' 진화!', evolution: next };
  }

  function skillUpgradeCost(heroId, idx) {
    const hs = state.heroes[heroId];
    const slv = hs ? (hs.skillLv[idx] || 1) : 1;
    const typeMul = idx === 3 ? 2.0 : idx === 0 ? 0.8 : 1.0;
    return { gold: Math.round(140 * Math.pow(slv, 1.65) * typeMul), core: idx === 0 ? 0 : 1 };
  }

  function upgradeSkill(heroId, idx) {
    const hs = state.heroes[heroId];
    if (!hs || idx < 0 || idx > 4) return { ok: false, msg: '스킬을 찾을 수 없습니다.' };
    if ((hs.skillLv[idx] || 1) >= D.SKILL_MAX_LV) return { ok: false, msg: '스킬이 최대 레벨(10)입니다.' };
    const cost = skillUpgradeCost(heroId, idx);
    if (state.currencies.gold < cost.gold) return { ok: false, msg: '골드가 부족합니다. (필요 ' + cost.gold.toLocaleString() + ')' };
    if (state.currencies.skillCore < cost.core) return { ok: false, msg: '스킬 코어가 부족합니다. (필요 ' + cost.core + '개)' };
    state.currencies.gold -= cost.gold;
    state.currencies.skillCore -= cost.core;
    hs.skillLv[idx] = (hs.skillLv[idx] || 1) + 1;
    save();
    return { ok: true, msg: D.HEROES_DB[heroId].skills[idx].name + ' Lv.' + hs.skillLv[idx] + ' 달성!', level: hs.skillLv[idx] };
  }

  function equipItem(uid, heroId) {
    const item = state.items.find(function (it) { return it.uid === uid; });
    if (!item) return { ok: false, msg: '장비를 찾을 수 없습니다.' };
    if (!state.heroes[heroId]) return { ok: false, msg: '영웅을 찾을 수 없습니다.' };
    let prev = null;
    state.items.forEach(function (it) {
      if (it.equippedBy === heroId && it.slot === item.slot) { it.equippedBy = null; prev = it; }
    });
    item.equippedBy = heroId;
    save();
    return { ok: true, msg: D.HEROES_DB[heroId].name + '에게 ' + itemDisplayName(item) + ' 장착!', prev: prev ? itemDisplayName(prev) : null };
  }

  function unequipItem(uid) {
    const item = state.items.find(function (it) { return it.uid === uid; });
    if (!item) return { ok: false, msg: '장비를 찾을 수 없습니다.' };
    if (!item.equippedBy) return { ok: false, msg: '이미 장착 해제된 장비입니다.' };
    item.equippedBy = null;
    save();
    return { ok: true, msg: itemDisplayName(item) + ' 장착 해제' };
  }

  function enhanceItem(uid) {
    const item = state.items.find(function (it) { return it.uid === uid; });
    if (!item) return { ok: false, msg: '장비를 찾을 수 없습니다.' };
    if (item.enh >= 20) return { ok: false, msg: '이미 최대 강화(+20)입니다.' };
    const cost = enhanceCost(item);
    if (state.currencies.gold < cost) return { ok: false, msg: '골드가 부족합니다. (필요 ' + cost.toLocaleString() + ')' };
    state.currencies.gold -= cost;
    item.enh += 1;
    save();
    return { ok: true, msg: itemDisplayName(item) + ' 강화 성공!', enh: item.enh, cost: cost };
  }

  /* ---------------- 전투 보상 적용 ---------------- */
  function gainExp(heroId, amount) {
    const hs = state.heroes[heroId];
    const h = D.HEROES_DB[heroId];
    if (!hs || !h || !hs.owned) return [];
    const ups = [];
    hs.exp += amount;
    let guard = 0;
    while (hs.level < D.LEVEL_MAX && hs.exp >= expNeed(hs.level) && guard < 300) {
      hs.exp -= expNeed(hs.level);
      hs.level += 1;
      ups.push({ id: heroId, name: h.name, level: hs.level });
      guard++;
    }
    if (hs.level >= D.LEVEL_MAX) hs.exp = 0;
    return ups;
  }

  // rw: { mode, stageId, victory, time, kills, maxCombo, wave, ultimates, gold, exp, evo, core, shards, items:[{slot,rarity,lvl}], bossKills, randomBossKills, bossHits, skillsUsed, rareDrop }
  function applyBattleRewards(rw) {
    const out = {
      gold: rw.gold || 0, exp: rw.exp || 0, evo: rw.evo || 0, core: rw.core || 0, shards: rw.shards || 0,
      items: [], levelUps: [], unlockedStageId: null, unlockedChapter: null, firstClear: false, newBest: null, message: '',
      achievements: [], missionsDone: [], rareDrop: !!rw.rareDrop
    };
    const p = state.progress;
    p.totalBattles += 1;
    p.totalKills += rw.kills || 0;
    p.maxCombo = Math.max(p.maxCombo || 0, rw.maxCombo || 0);
    p.totalDodges = (p.totalDodges || 0) + (rw.dodges || 0);
    if (rw.randomBossKills) p.randomBossKills = (p.randomBossKills || 0) + rw.randomBossKills;

    if (rw.mode === 'stage' && rw.victory) {
      const parts = String(rw.stageId).split('-');
      const chNum = parseInt(parts[0], 10) || 1;
      const num = parseInt(parts[1], 10) || 1;
      const U = uniCfg();
      const joinedBefore = {}; D.PLAYABLE_HERO_IDS.forEach(function (id) { joinedBefore[id] = !!(state.heroes[id] && state.heroes[id].owned); });
      const partBefore = {}; [2, 3, 4].forEach(function (n) { partBefore[n] = partUnlockedIn(state.progress.cleared || {}, n); });
      // 순번 해금 알림 판정 — 클리어 기록 반영 직전 상태 기준
      const nextSame = num < 10 ? (chNum + '-' + (num + 1)) : ((chNum + 1) + '-1');
      const nextSameStage = D.STAGES_DB[nextSame];
      const nextPlayable = !!nextSameStage && !nextSameStage.locked && nextSameStage.chapter <= (D.PLAYABLE_CHAPTER_MAX || 6);
      const wasNextUnlocked = nextPlayable ? isStageUnlocked(nextSame) : false;
      const wasNextChapterOpen = (num === 10) ? isChapterUnlocked(chNum + 1) : true;

      const prevRec = p.cleared[rw.stageId];
      out.firstClear = !prevRec;
      p.cleared[rw.stageId] = {
        count: (prevRec ? prevRec.count : 0) + 1,
        bestTime: prevRec && prevRec.bestTime != null ? Math.min(prevRec.bestTime, rw.time || 999) : (rw.time || null)
      };
      p.unlockedStage = Math.max(clamp(int(p.unlockedStage, 1), 1, 10), ch1UnlockedFromCleared(p.cleared));
      if (nextPlayable && !wasNextUnlocked && isStageUnlocked(nextSame)) {
        out.unlockedStageId = nextSame;
        if (nextSameStage.num === 1) out.unlockedChapter = nextSameStage.chapter;
      }
      if (num === 10) {
        const nxtCh = chNum + 1;
        if (nxtCh <= (D.PLAYABLE_CHAPTER_MAX || 6) && !wasNextChapterOpen && isChapterUnlocked(nxtCh)) out.unlockedChapter = nxtCh;
      }
      // [v3.2 UNIVERSE] 챕터 보스(10스테이지) 첫 클리어 — 인피니티 스톤·스톤 능력 순차 해금 + 파트 개방/영웅 합류
      if (U) {
        if (num === 10 && out.firstClear && U.STONE_CHAPTERS[chNum]) {
          const sid = U.STONE_CHAPTERS[chNum];
          const sr = grantStone(sid);
          out.stoneReward = { id: sid, added: !!sr.added, duplicate: !!sr.duplicate };
        }
        if (num === 10) {
          ensureUniverse();
          syncUniverseUnlocks(state);
          const joined = [];
          D.PLAYABLE_HERO_IDS.forEach(function (id) {
            if (!joinedBefore[id] && state.heroes[id] && state.heroes[id].owned) {
              state.universe.heroesJoined[id] = true;
              const cfg = D.HEROES_DB[id];
              joined.push({ id: id, name: cfg ? cfg.name : id, group: (cfg && cfg.group) || 'avengers' });
            }
          });
          if (joined.length) out.joinedHeroes = joined;
          [2, 3, 4].forEach(function (n) {
            if (!partBefore[n] && partUnlockedIn(state.progress.cleared || {}, n)) {
              out.partUnlocked = n;
              if (n === 4) out.doomsdayOpened = true;
            }
          });
        }
      }
    }
    if (rw.mode === 'boss' && rw.victory) {
      p.bossClears += 1;
      if (p.bestBossTime == null || (rw.time || 999) < p.bestBossTime) { p.bestBossTime = rw.time || null; out.newBest = '보스 최단 시간'; }
    }
    if (rw.mode === 'infinity') {
      const inf = ensureInf();
      if (rw.victory) {
        const prevRec = inf.cleared[rw.stageId];
        out.firstClear = !prevRec;
        inf.cleared[rw.stageId] = {
          count: (prevRec ? prevRec.count : 0) + 1,
          bestTime: prevRec && prevRec.bestTime != null ? Math.min(prevRec.bestTime, rw.time || 999) : (rw.time || null)
        };
        p.bossClears += 1;
        if (rw.finalSnapCleared) {
          inf.eventCleared = true;
          inf.eventClearedAt = Date.now();
          out.eventCleared = true;
        }
        // 다음 인피니티 스테이지 개방 알림 (첫 클리어 시 1회)
        const IW = infinityData();
        if (out.firstClear && IW && rw.stageId && rw.stageId.indexOf('iw-') === 0 && rw.stageId !== 'iw-final') {
          const num = parseInt(rw.stageId.slice(3), 10) || 0;
          const nxtId = 'iw-' + (num + 1);
          if (IW.STAGE_MAP[nxtId] && !inf.cleared[nxtId]) out.unlockedInfinity = nxtId;
          if (num === 5 && stonesCount() >= 6) out.finalSnapOpened = true;
        }
      }
      out.gold = rw.gold || 0; out.exp = rw.exp || 0;
      out.evo = rw.victory ? (rw.evo || 0) : 0;
      out.core = rw.victory ? (rw.core || 0) : 0;
      out.shards = rw.victory ? (rw.shards || 0) : 0;
    }
    if (rw.mode === 'doomsday') {
      out.gold = rw.gold || 0; out.exp = rw.exp || 0;
      out.evo = rw.victory ? (rw.evo || 0) : 0; out.core = rw.victory ? (rw.core || 0) : 0; out.shards = rw.victory ? (rw.shards || 0) : 0;
      if (rw.victory) {
        const u = ensureUniverse();
        const d = u.doomsday;
        d.count = (d.count || 0) + 1;
        d.cleared = true;
        if (d.clearedAt == null) d.clearedAt = Date.now();
        if (rw.dsTime != null && (d.bestTime == null || rw.dsTime < d.bestTime)) d.bestTime = rw.dsTime;
        if (rw.dsCycles != null && (d.bestCycles == null || rw.dsCycles < d.bestCycles)) d.bestCycles = rw.dsCycles;
        p.bossClears += 1;
        out.doomsdayCleared = true; out.campaignComplete = true;
        out.dsCycles = rw.dsCycles != null ? rw.dsCycles : null;
        out.dsTime = rw.dsTime != null ? rw.dsTime : null;
      }
    }
    if (rw.mode === 'wave') {
      if ((rw.wave || 0) > p.bestWave) { p.bestWave = rw.wave || 0; out.newBest = '무한 웨이브 최고 기록'; }
      out.gold = rw.gold || 0; out.exp = rw.exp || 0; out.evo = rw.evo || 0; out.core = rw.core || 0; out.shards = rw.shards || 0;
    }
    if (!rw.victory && rw.mode !== 'wave') {
      out.gold = rw.gold || 0; out.exp = rw.exp || 0; out.evo = 0; out.core = 0; out.shards = 0;
    }

    state.currencies.gold += out.gold;
    state.currencies.evoStone += out.evo;
    state.currencies.skillCore += out.core;
    p.totalGoldEarned += out.gold;
    p.totalUltimates += rw.ultimates || 0;

    if (out.exp > 0) {
      state.team.forEach(function (id) {
        const ups = gainExp(id, out.exp);
        ups.forEach(function (u) { out.levelUps.push(u); });
      });
    }
    if (out.shards > 0) {
      D.PLAYABLE_HERO_IDS.forEach(function (id) { state.shards[id] += out.shards; });
    }
    if (Array.isArray(rw.items)) {
      rw.items.forEach(function (spec) {
        const item = makeItem(spec.slot, spec.rarity, spec.lvl, spec.enh || 0);
        out.items.push(item);
      });
    }

    // 일일 미션 진행
    ensureDaily();
    trackMission('battles', 1);
    trackMission('kills', rw.kills || 0);
    trackMission('ults', rw.ultimates || 0);
    trackMission('stageClear', (rw.mode === 'stage' && rw.victory) ? 1 : 0);
    trackMission('combo', rw.maxCombo || 0, true);
    trackMission('bossHits', rw.bossHits || 0);
    trackMission('randomBoss', rw.randomBossKills || 0);
    trackMission('skills', rw.skillsUsed || 0);
    out.missionsDone = dailyMissionStatus().filter(function (m) { return m.done && !m.claimed; }).map(function (m) { return { id: m.id, name: m.name }; });

    // 업적
    out.achievements = checkAchievements().map(function (a) { return { id: a.id, name: a.name, desc: a.desc, reward: a.reward }; });

    save();
    return out;
  }

  /* ---------------- JSON 백업 / 복원 ---------------- */
  function exportJSON() {
    return JSON.stringify(state, null, 2);
  }

  function importJSON(text) {
    let parsed = null;
    const raw = (text || '').trim();
    if (!raw) return { ok: false, msg: '복원할 JSON 내용이 비어 있습니다.' };
    try { parsed = JSON.parse(raw); }
    catch (e) { return { ok: false, msg: 'JSON 형식이 올바르지 않습니다. 파일이 손상되었을 수 있습니다.' }; }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return { ok: false, msg: '백업 데이터 형식이 아닙니다.' };
    if (parsed.game && parsed.game !== 'HEROES_ROL') return { ok: false, msg: 'HEROES: RISE OF LEGENDS 백업 파일이 아닙니다.' };
    if (!parsed.heroes || typeof parsed.heroes !== 'object' || !parsed.currencies) return { ok: false, msg: '필수 항목(영웅/재화)이 없는 백업 파일입니다.' };
    const clean = sanitize(parsed);
    if (!clean) return { ok: false, msg: '백업 데이터를 해석할 수 없습니다. (손상된 데이터)' };
    clean.createdAt = state ? state.createdAt : clean.createdAt;
    state = clean;
    state.nextUid = Math.max(state.nextUid, 1 + state.items.reduce(function (m, it) { return Math.max(m, it.uid); }, 0));
    save();
    return { ok: true, msg: '백업 데이터 복원 완료! (장비 ' + state.items.length + '개 · 클리어 스테이지 ' + totalCleared() + '/' + ((D.PLAYABLE_CHAPTER_MAX || 6) * 10) + ')', state: state };
  }

  function resetAll() {
    freshDefault();
    save();
    return state;
  }

  global.GameSave = {
    SAVE_KEY: SAVE_KEY,
    sandbox: sandbox,
    get state() { return state; },
    get loadInfo() { return lastLoadInfo; },
    get profile() { return currentProfile(); },
    profiles: PROFILES,
    profileSummaries: profileSummaries,
    switchProfile: switchProfile,
    isChapterUnlocked: isChapterUnlocked,
    isStageUnlocked: isStageUnlocked,
    chapterClearedCount: chapterClearedCount,
    totalCleared: totalCleared,
    nextStageId: nextStageId,
    defaults: defaults, load: load, save: save, commit: commit, sanitize: sanitize,
    rarityInfo: rarityInfo, itemBaseValue: itemBaseValue, itemStatValue: itemStatValue,
    itemDisplayName: itemDisplayName, itemStatText: itemStatText, makeItem: makeItem,
    enhanceCost: enhanceCost, rollDropRarity: rollDropRarity, rollDrop: rollDrop,
    heroStats: heroStats, synergyStatus: synergyStatus, synergyBonus: synergyBonus,
    teamPower: teamPower, skillMult: skillMult, passiveEffects: passiveEffects,
    levelUpCost: levelUpCost, expNeed: expNeed, levelUp: levelUp, evolve: evolve,
    skillUpgradeCost: skillUpgradeCost, upgradeSkill: upgradeSkill,
    equipItem: equipItem, unequipItem: unequipItem, enhanceItem: enhanceItem,
    gainExp: gainExp, applyBattleRewards: applyBattleRewards,
    exportJSON: exportJSON, importJSON: importJSON, resetAll: resetAll,
    // [v3.2 UNIVERSE] 4부작 캠페인
    isPartUnlocked: isPartUnlocked, partProgress: partProgress, partLockReason: partLockReason,
    isChapterComplete: isChapterComplete, isHeroUnlocked: isHeroUnlocked, isNewHeroId: isNewHeroId,
    isDoomsdayUnlocked: isDoomsdayUnlocked, doomsdayLockReason: doomsdayLockReason,
    universeRoster: universeRoster, syncUniverseUnlocks: function () { syncUniverseUnlocks(state); },
    get universe() { return state ? ensureUniverse() : null; },
    // INFINITY WAR
    SAVE_VERSION: SAVE_VERSION,
    hasStone: hasStone, ownedStoneIds: ownedStoneIds, stonesCount: stonesCount, grantStone: grantStone,
    isInfinityStageUnlocked: isInfinityStageUnlocked, isFinalSnapUnlocked: isFinalSnapUnlocked, finalSnapLockReason: finalSnapLockReason,
    infinityStageCleared: infinityStageCleared, ensureInfinity: ensureInf,
    get infinity() { return state ? ensureInf() : null; },
    // v2
    weaponCfg: weaponCfg, weaponStats: weaponStats, weaponEnhanceCost: weaponEnhanceCost,
    enhanceWeapon: enhanceWeapon, craftWeapon: craftWeapon, equipWeapon: equipWeapon,
    talentList: talentList, talentPoints: talentPoints, talentNodes: talentNodes, talentEffects: talentEffects,
    unlockTalent: unlockTalent, resetTalents: resetTalents,
    ensureDaily: ensureDaily, dailyMissionStatus: dailyMissionStatus, claimMission: claimMission,
    trackMission: trackMission, missionDef: missionDef,
    checkAchievements: checkAchievements, achievementStatus: achievementStatus, claimAchievement: claimAchievement,
    todayStr: todayStr, rewardText: rewardText, grantReward: grantReward
  };
})(window);
