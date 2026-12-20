/* =====================================================================
 * HEROES: RISE OF LEGENDS — v4.0 COMBAT & BALANCE CORE
 *  - 보스 난이도 단계화(early 70% / mid 70·40% / late·final 70·40·15%)
 *  - 보스별 아키타입·고유 패턴 풀·전용 필살기·상징 공격 프로필
 *  - 스테이지별 난이도 커브(HP 뻥튀기 금지: 이동속도·공격빈도·패턴·정예·협동)
 *  - 플레이어 성장과 무관한 고정 스테이지/보스 밸런스(레벨 스케일링 없음)
 *  - 기존 저장 데이터·보상·진행도·도감·스토리 데이터는 일절 변경하지 않는다.
 * ===================================================================== */
(function (global) {
  'use strict';

  const D = global.GAME_DATA;
  if (!D) return;

  const VERSION = '4.0';

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function hashStr(s) {
    let h = 2166136261 >>> 0;
    s = String(s || 'heroes');
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul ? Math.imul(h, 16777619) >>> 0 : ((h * 16777619) >>> 0);
    }
    return h >>> 0;
  }
  function uniq(arr) {
    const out = [];
    (arr || []).forEach(function (k) { if (k && out.indexOf(k) < 0) out.push(k); });
    return out;
  }

  /* ---------------- 패턴 이름 ---------------- */
  const PAT_NAMES = {
    laser: '전방 레이저', fist: '강력한 주먹 강타', missiles: '미사일 폭격', charge: '돌진 공격',
    slam: '광역 지면 강타', summon: '군단 소환', widelaser: '광역 레이저', teleport: '순간이동 폭격',
    clones: '분신술', magic: '마법 폭격', timeStop: '시간 정지', reverse: '패턴 역전',
    rewind: '시간 회귀', stoneBlast: '보석 에너지 폭격', ultimate: '궁극의 필살기'
  };
  const PAT_KR = PAT_NAMES;

  /* ---------------- 난이도 등급 ---------------- */
  // cuts: 체력 비율 이하가 되는 순간 다음 페이즈로 전환 (phaseCount = cuts.length + 1)
  const TIERS = {
    early: {
      id: 'early', label: 'EARLY', kr: '초반', cuts: [0.70], phasePatternLimits: [2, 3],
      bossSpeed: [1.0, 1.12], coopBase: 0
    },
    mid: {
      id: 'mid', label: 'MID', kr: '중반', cuts: [0.70, 0.40], phasePatternLimits: [3, 4, 4],
      bossSpeed: [1.0, 1.10, 1.22], coopBase: 0.35
    },
    late: {
      id: 'late', label: 'LATE', kr: '후반', cuts: [0.70, 0.40, 0.15], phasePatternLimits: [3, 4, 5, 5],
      bossSpeed: [1.0, 1.10, 1.24, 1.40], coopBase: 0.8
    },
    final: {
      id: 'final', label: 'FINAL', kr: '최종', cuts: [0.70, 0.40, 0.15], phasePatternLimits: [4, 4, 5, 5],
      bossSpeed: [1.0, 1.14, 1.30, 1.50], coopBase: 1.0
    }
  };

  const FINAL_BOSS_IDS = {
    final_doom: 1, final_threat: 1, thanos_final: 1, av_thanos_final: 1, doom_prime: 1,
    celestial_omega: 1, f4_galactus: 1, xm_apocalypse: 1
  };
  const SPECIAL_ULT_IDS = {
    destroyer: 1, thanos: 1, av_thanos: 1, thanos_final: 1, av_thanos_final: 1,
    final_threat: 1, doom_prime: 1, final_doom: 1, kang: 1, celestial_omega: 1,
    f4_galactus: 1, xm_apocalypse: 1, galaxyDevourer: 1, omegaZero: 1, plasmaGiant: 1
  };

  /* ---------------- 보스 아키타입 ---------------- */
  const ARCHETYPES = {
    mech: {
      label: 'MECH', kr: '기계 병기', bulk: 1.86,
      pools: ['laser', 'missiles', 'widelaser', 'slam', 'charge', 'fist'],
      signature: ['missiles', 'laser', 'widelaser', 'slam', 'charge'],
      bgm: 'boss', features: ['shoulderCannons', 'backThrusters', 'visor']
    },
    titan: {
      label: 'TITAN', kr: '거대 전사', bulk: 2.05,
      pools: ['fist', 'slam', 'charge', 'stoneBlast', 'missiles', 'widelaser'],
      signature: ['slam', 'fist', 'charge', 'stoneBlast'],
      bgm: 'iw_thanos', features: ['gauntlets', 'pauldrons', 'crown']
    },
    sorcerer: {
      label: 'SORCERER', kr: '마법 군주', bulk: 1.58,
      pools: ['magic', 'teleport', 'clones', 'widelaser', 'laser', 'stoneBlast'],
      signature: ['magic', 'clones', 'teleport', 'stoneBlast', 'widelaser'],
      bgm: 'iw_loki', features: ['hood', 'cloak', 'orbs']
    },
    assassin: {
      label: 'ASSASSIN', kr: '암살자', bulk: 1.52,
      pools: ['charge', 'teleport', 'laser', 'fist', 'clones', 'missiles'],
      signature: ['teleport', 'charge', 'laser', 'clones'],
      bgm: 'iw_kang', features: ['hood', 'dualBlades', 'spikes']
    },
    beast: {
      label: 'BEAST', kr: '괴수', bulk: 1.96,
      pools: ['slam', 'charge', 'fist', 'missiles', 'summon', 'widelaser'],
      signature: ['slam', 'charge', 'summon', 'fist'],
      bgm: 'boss', features: ['horns', 'claws', 'tail']
    },
    cosmic: {
      label: 'COSMIC', kr: '우주 존재', bulk: 1.80,
      pools: ['stoneBlast', 'widelaser', 'timeStop', 'slam', 'magic', 'missiveGuard'],
      signature: ['stoneBlast', 'widelaser', 'timeStop', 'slam'],
      bgm: 'iw_celestial', features: ['halo', 'orbs', 'floatingShards']
    },
    brute: {
      label: 'BRUTE', kr: '중무장 병기', bulk: 1.94,
      pools: ['fist', 'slam', 'charge', 'missiles', 'laser', 'widelaser'],
      signature: ['slam', 'charge', 'fist', 'widelaser'],
      bgm: 'boss', features: ['pauldrons', 'spikes', 'gauntlets']
    }
  };
  // 오타성 예방: cosmic 기본 풀에 존재하지 않는 키가 섞이지 않도록 정리
  ARCHETYPES.cosmic.pools = ['stoneBlast', 'widelaser', 'timeStop', 'slam', 'magic', 'missiles'];
  ARCHETYPES.cosmic.signature = ['stoneBlast', 'widelaser', 'timeStop', 'slam'];
  ARCHETYPES.cosmic.features = ['halo', 'orbs', 'crown'];

  const ARCH_KEYWORDS = [
    ['cosmic', ['celestial', 'galaxy', 'plasma', 'silver', 'surfer', 'galactus', 'omega_', 'omegazero', 'omega', 'star']],
    ['sorcerer', ['doom', 'loki', 'shadow', 'chaos', 'frost', 'strange', 'dormammu', 'mysterio', 'nightmare', 'hela', 'magneto', 'stoneguard']],
    ['titan', ['thanos', 'hulk', 'juggernaut', 'obsidian', 'apocalypse', 'titan', 'blackorder', 'ronan', 'skrull']],
    ['assassin', ['glaive', 'proxima', 'mystique', 'hydra', 'redskull', 'fleetadmiral', 'superskrull']],
    ['beast', ['moleman', 'annihilus', 'dragon', 'beast', 'night']],
    ['mech', ['destroyer', 'mecha', 'machine', 'sentinel', 'ultron', 'iron', 'robot', 'prime', 'f4_', 'av_']]
  ];

  function inferArchetype(id, cfg) {
    const hay = String(id || '').toLowerCase() + ' ' + String((cfg && (cfg.name || cfg.kor)) || '').toLowerCase();
    for (let i = 0; i < ARCH_KEYWORDS.length; i++) {
      const k = ARCH_KEYWORDS[i];
      for (let j = 0; j < k[1].length; j++) if (hay.indexOf(k[1][j]) >= 0) return k[0];
    }
    const keys = ['mech', 'titan', 'sorcerer', 'assassin', 'beast', 'cosmic', 'brute'];
    return keys[hashStr(id || 'boss') % keys.length];
  }

  function tierForChapter(ch, num, bossId) {
    if (bossId && FINAL_BOSS_IDS[bossId]) return 'final';
    ch = ch || 1;
    if (ch <= 10) return 'early';
    if (ch <= 25) return 'mid';
    return 'late';
  }
  function tierForInfinity(num, bossId) {
    if (bossId && FINAL_BOSS_IDS[bossId]) return 'final';
    num = num || 1;
    if (num <= 2) return 'mid';
    if (num <= 5) return 'late';
    return 'final';
  }

  const BOSS_BGM = {
    ultron: 'iw_ultron', av_ultron: 'iw_ultron', av_ultron2: 'iw_ultron',
    loki: 'iw_loki', av_loki: 'iw_loki',
    blackorder: 'iw_blackorder', av_blackorder: 'iw_blackorder',
    thanos: 'iw_thanos', av_thanos: 'iw_thanos',
    thanos_final: 'iw_thanos_final', av_thanos_final: 'iw_thanos_final',
    final_threat: 'iw_snap', final_doom: 'iw_snap', omegaZero: 'iw_snap',
    doom_prime: 'iw_doom', kang: 'iw_kang', celestial_omega: 'iw_celestial'
  };

  const ULT_TITLES = ['FINAL JUDGMENT', 'COSMIC OBLIVION', 'ANNIHILATION NOVA', 'ABSOLUTE DOMINION', 'EXTINCTION EDGE', 'ETERNAL RECKONING', 'ZERO HOUR', 'RAGNAROK PROTOCOL'];

  /* ---------------- 보스 프로필 ---------------- */
  const PROFILE_CACHE = {};
  function bossProfile(id, cfg, opts) {
    opts = opts || {};
    cfg = cfg || {};
    const bossId = id || cfg.id || 'destroyer';
    let tierId = opts.tier;
    if (!tierId) {
      if (opts.mode === 'infinity') tierId = tierForInfinity(opts.num || cfg.num || cfg.chapter || 1, bossId);
      else if (opts.mode === 'doomsday') tierId = 'final';
      else tierId = tierForChapter(opts.chapter || cfg.chapter || 1, opts.num || 10, bossId);
    }
    const tier = TIERS[tierId] || TIERS.mid;
    const key = bossId + '|' + tier.id + '|' + (opts.chapter || '') + '|' + (opts.num || '');
    if (PROFILE_CACHE[key]) return PROFILE_CACHE[key];

    const archId = inferArchetype(bossId, cfg);
    const arch = ARCHETYPES[archId] || ARCHETYPES.mech;
    const seed = hashStr(bossId);
    const cuts = tier.cuts.slice();
    const phaseCount = cuts.length + 1;
    const rawPools = cfg.patternPools || {};
    const sigPool = arch.signature;
    const signature = sigPool[seed % sigPool.length];
    const isFinal = tier.id === 'final';
    const specialUlt = !!SPECIAL_ULT_IDS[bossId];

    const phasePools = {};
    for (let p = 1; p <= phaseCount; p++) {
      let arr;
      if (rawPools[p] && rawPools[p].length) arr = rawPools[p].slice();
      else {
        // 지정 풀이 없는 페이즈: 직전 풀을 확장하고 아키타입 상징기를 더한다
        const prev = rawPools[p - 1] || rawPools[1];
        arr = prev && prev.length ? prev.slice() : arch.pools.slice();
        if (p >= 2 && arr.indexOf(signature) < 0) arr.push(signature);
      }
      arr = uniq(arr);
      // 후반 페이즈마다 보스 고유 상징 패턴을 반드시 포함
      if (p >= 2 && arr.indexOf(signature) < 0) arr.push(signature);
      // 최종 페이즈에는 전용 필살기(ultimate) 포함 (후반·최종 등급 또는 특수 보스)
      const wantUlt = p === phaseCount && (tier.id === 'late' || isFinal || specialUlt);
      if (wantUlt) { arr = arr.filter(function (k) { return k !== 'ultimate'; }); arr.push('ultimate'); }
      const lim = (tier.phasePatternLimits[p - 1] || 4);
      if (arr.length > lim) {
        const must = [];
        if (arr.indexOf(signature) >= 0 && p >= 2) must.push(signature);
        if (wantUlt) must.push('ultimate');
        const rest = arr.filter(function (k) { return must.indexOf(k) < 0; });
        arr = rest.slice(0, Math.max(1, lim - must.length)).concat(must);
      }
      if (!arr.length) arr = ['fist', 'laser'];
      phasePools[p] = arr;
    }

    const phases = [];
    for (let p = 1; p <= phaseCount; p++) {
      const src = cfg.phases && cfg.phases[p - 1];
      const pool = phasePools[p];
      if (src) {
        phases.push({ name: src.name || ('PHASE ' + p), desc: src.desc || pool.map(function (k) { return PAT_NAMES[k] || k; }).join(' · '), color: src.color || cfg.coreCol || '#ff5c7a' });
      } else {
        const names = ['기본 공세', '패턴 강화', '광역 폭격', '최후의 폭주'];
        const cols = [cfg.coreCol || arch.color || '#ff5c7a', cfg.accentCol || '#ffb347', '#f43f5e', '#ffffff'];
        phases.push({
          name: 'PHASE ' + p + ' — ' + names[Math.min(3, p - 1)],
          desc: pool.map(function (k) { return PAT_NAMES[k] || k; }).join(' · '),
          color: cols[Math.min(3, p - 1)]
        });
      }
    }

    // 아키타입 + 시드 기반 고유 실루엣 특징(중복 없는 조합)
    const extraPool = ['horns', 'crown', 'pauldrons', 'backCannons', 'halo', 'tail', 'cape', 'orbs', 'wings', 'gauntlets', 'visor', 'spikes', 'dualBlades', 'shoulderCannons'];
    const feats = arch.features.slice();
    let bits = seed;
    for (let i = 0; i < 3; i++) {
      const pick = extraPool[(bits >>> (i * 3)) % extraPool.length];
      if (feats.indexOf(pick) < 0) feats.push(pick);
      bits = (bits * 1103515245 + 12345) >>> 0;
    }

    const ultTitle = ULT_TITLES[seed % ULT_TITLES.length];
    const profile = {
      id: bossId, archetype: archId, archetypeLabel: arch.label, archetypeKr: arch.kr, arch: arch,
      tier: tier.id, tierLabel: tier.label, tierKr: tier.kr, tierDef: tier,
      cuts: cuts, phaseCount: phaseCount, phases: phases, phasePools: phasePools,
      signaturePattern: signature, signatureName: PAT_NAMES[signature] || signature,
      ultimatePattern: 'ultimate', ultimateName: (cfg.name || bossId) + ' — ' + ultTitle,
      specialUlt: specialUlt || isFinal || tier.id === 'late', specialEvent: isFinal || tier.id === 'late',
      bossSpeed: tier.bossSpeed.slice(), patternLimits: tier.phasePatternLimits.slice(),
      bgm: BOSS_BGM[bossId] || arch.bgm || 'boss',
      modelSeed: seed, features: feats,
      coreCol: cfg.coreCol || (archId === 'mech' ? '#ff5c7a' : archId === 'titan' ? '#facc15' : archId === 'sorcerer' ? '#a855f7' : archId === 'cosmic' ? '#fde047' : '#38bdf8'),
      bodyCol: cfg.bodyCol || '#2b3448', accentCol: cfg.accentCol || cfg.coreCol || '#38bdf8'
    };
    PROFILE_CACHE[key] = profile;
    return profile;
  }

  function phaseIndexForHp(profile, frac, prevPhase) {
    const cuts = (profile && profile.cuts) || [0.70];
    let target = 1;
    for (let i = 0; i < cuts.length; i++) if (frac <= cuts[i]) target = i + 2;
    // 한 번의 큰 피해로 여러 페이즈를 건너뛰지 않도록 한 단계씩 전환
    if (prevPhase && target > prevPhase + 1) target = prevPhase + 1;
    return clamp(target, 1, cuts.length + 1);
  }
  function cutForPhase(profile, phase) {
    // phase n(2..) 도달 기준 체력 비율 = cuts[n-2]
    if (!profile || !profile.cuts) return null;
    return phase >= 2 ? profile.cuts[Math.min(profile.cuts.length - 1, phase - 2)] : null;
  }

  /* ---------------- 스테이지 / 모드 밸런스 ---------------- */
  // 모든 수치는 스테이지 번호와 난이도 등급만으로 결정된다.
  // 플레이어 레벨/공격력/보유 영웅 수에 비례해 적 능력치를 올리는 레벨 스케일링은 사용하지 않는다.
  function stageBalance(stage, mode, opts) {
    opts = opts || {};
    mode = mode || 'stage';
    const ch = (stage && stage.chapter) || 1;
    const num = (stage && stage.num) || 1;

    if (mode === 'doomsday') {
      const DS = (D.UNIVERSE && D.UNIVERSE.DOOMSDAY) || {};
      return {
        mode: 'doomsday', prog: 1, tier: 'final', tierLabel: 'FINAL', tierKr: '최종',
        enemyHpScale: 1, enemyAtkScale: 1, spdMul: 1.1, atkRateMul: 1.05, telegraphMul: 0.88,
        extraEnemies: 0, eliteChance: 0, strongEliteChance: 0, coopInterval: 14, aiLevel: 3,
        bossHpTarget: DS.baseHp || 2400000, bossAtkMul: null,
        bossTier: 'final', bossCuts: [0.70, 0.40, 0.15],
        label: 'FINAL · DOOMSDAY'
      };
    }

    if (mode === 'infinity') {
      const isFinal = stage && stage.final;
      const n = isFinal ? 9 : (num || 1);
      const bossId = stage && stage.boss ? stage.boss.type : (stage && stage.bossId);
      const tierId = isFinal ? 'final' : (n <= 2 ? 'mid' : n <= 5 ? 'late' : 'final');
      const tier = TIERS[tierId];
      // [v4.0] 인피니티 워 8단계+파이널 — 캠페인 후반과 같은 고정 난이도 곡선(플레이어 레벨 비례 없음)
      //          기존 데이터의 hpScale(0.62~2.08)은 초반 영웅 기준이라 레벨 100 성장 후에는 너무 쉽게 끝나는 문제를 보정.
      const scaleAdj = 0.9 + 0.1 * ((stage && stage.scale != null) ? stage.scale : 1);
      const enemyHpScale = (5.0 + 2.9 * n + 0.36 * n * n) * scaleAdj;
      const enemyAtkScale = (8.5 + 2.75 * n + 0.12 * n * n) * scaleAdj;
      const bossHpTarget = 70000 + 36000 * n + 14000 * n * n;
      const bossAtkMul = 6 + 12 * n + 3.4 * n * n;
      return {
        mode: 'infinity', prog: clamp((n - 1) / 8, 0, 1), tier: tierId, tierLabel: tier.label, tierKr: tier.kr,
        enemyHpScale: Math.round(enemyHpScale * 1000) / 1000,
        enemyAtkScale: Math.round(enemyAtkScale * 1000) / 1000,
        spdMul: Math.round((1 + 0.045 * n + (tierId === 'final' ? 0.04 : 0)) * 1000) / 1000,
        atkRateMul: Math.round((1 + 0.04 * n + (tierId === 'final' ? 0.04 : 0)) * 1000) / 1000,
        telegraphMul: Math.round(clamp(1.08 - 0.03 * n, 0.82, 1.05) * 1000) / 1000,
        extraEnemies: n <= 1 ? 0 : n <= 4 ? 1 : 2,
        eliteChance: n <= 2 ? 0.08 : n <= 5 ? 0.30 : 0.55,
        strongEliteChance: n >= 6 ? 0.30 : 0,
        coopInterval: Math.round(Math.max(10, 28 - 2.2 * n)), aiLevel: clamp(Math.floor((n + 1) / 2), 1, 3),
        bossHpTarget: Math.round(bossHpTarget), bossAtkMul: Math.round(bossAtkMul * 1000) / 1000,
        bossTier: tierId, bossCuts: tier.cuts.slice(),
        label: tier.label + ' · INFINITY ' + n
      };
    }

    if (mode === 'boss') {
      const clears = opts.clearCount || 0;
      const tierId = clears >= 3 ? 'late' : clears >= 1 ? 'mid' : 'early';
      const tier = TIERS[tierId];
      return {
        mode: 'boss', prog: clamp(clears / 6, 0, 1), tier: tierId, tierLabel: tier.label, tierKr: tier.kr,
        enemyHpScale: 1, enemyAtkScale: 1, spdMul: 1 + 0.04 * clears, atkRateMul: 1 + 0.035 * clears, telegraphMul: 1,
        extraEnemies: 0, eliteChance: 0, strongEliteChance: 0, coopInterval: 0, aiLevel: clears >= 1 ? 1 : 0,
        bossHpTarget: null, bossAtkMul: null,
        bossTier: tierId, bossCuts: tier.cuts.slice(),
        label: tier.label + ' · BOSS CHALLENGE'
      };
    }

    if (mode === 'wave') {
      return {
        mode: 'wave', prog: 0.5, tier: 'mid', tierLabel: 'MID', tierKr: '중반',
        enemyHpScale: 1, enemyAtkScale: 1, spdMul: 1.05, atkRateMul: 1.04, telegraphMul: 1,
        extraEnemies: 0, eliteChance: 0.10, strongEliteChance: 0, coopInterval: 16, aiLevel: 2,
        bossHpTarget: null, bossAtkMul: null, label: 'WAVE'
      };
    }

    // ---- 캠페인 스테이지 (PART 1~3, 40 CHAPTERS) ----
    const prog = clamp(((ch - 1) * 10 + (num - 1)) / 399, 0, 1);
    const bossType = stage && stage.boss ? stage.boss.type : null;
    const tierId = tierForChapter(ch, num, bossType);
    const tier = TIERS[tierId];

    // 완만한 S자형 HP/ATK 커브 (스테이지 번호만의 함수):
    //  - 초반(1~10챕터): 레벨이 3→68로 빠르게 오르는 구간을 따라 적 HP/ATK도 함께 상승
    //  - 중·후반(11~40챕터): 레벨 100 이후에도 장비·무기·스킬·진화 성장을 따라가되 HP 뻥튀기는 억제
    //  - 초반 끝(10-10)과 중반 시작이 끊기지 않도록 두 구간을 연속으로 연결
    const EARLY_END = 0.2481; // 10-10 진행도
    let enemyHpScale, enemyAtkScale;
    if (prog <= EARLY_END) {
      const k = Math.max(0, prog / EARLY_END);
      enemyHpScale = 1 + 8 * Math.pow(k, 1.65);
      enemyAtkScale = 1 + 12 * Math.pow(k, 1.55);
    } else {
      const k = (prog + 0.02) / (EARLY_END + 0.02);
      enemyHpScale = 9 * Math.pow(k, 1.32);
      enemyAtkScale = 13 * Math.pow(k, 0.78);
    }
    enemyHpScale += (num - 1) * 0.04 * (1 + prog * 1.5);
    enemyAtkScale += (num - 1) * 0.015 * (1 + prog);

    // 중반부터 이동속도·공격빈도·패턴 다양성, 후반부터 다수 적·정예·협동 강화
    const spdMul = 1 + 0.34 * prog + (tierId === 'mid' ? 0.04 : tierId === 'late' ? 0.08 : tierId === 'final' ? 0.12 : 0);
    const atkRateMul = 1 + 0.30 * prog + (tierId === 'mid' ? 0.04 : tierId === 'late' ? 0.08 : tierId === 'final' ? 0.12 : 0);
    const telegraphMul = clamp(1.18 - 0.30 * prog - (tierId === 'final' ? 0.04 : 0), 0.82, 1.2);
    const extraEnemies = tierId === 'early' ? 0 : tierId === 'mid' ? (prog >= 0.36 ? 1 : 0) : tierId === 'late' ? (prog >= 0.80 ? 2 : 1) : 2;
    const eliteChance = tierId === 'early' ? 0 : tierId === 'mid'
      ? clamp(0.06 + (prog - 0.27) * 1.15, 0, 0.32)
      : clamp(0.36 + (prog - 0.65) * 1.20, 0, 0.65);
    const strongEliteChance = tierId === 'late' ? clamp((prog - 0.68) * 0.9, 0, 0.28) : tierId === 'final' ? 0.35 : 0;
    const coopInterval = tierId === 'early' ? 0
      : tierId === 'mid' ? clamp(28 - 20 * ((prog - 0.27) / 0.35), 18, 28)
      : clamp(18 - 8 * ((prog - 0.65) / 0.33), 10, 18);
    const aiLevel = tierId === 'early' ? 0 : tierId === 'mid' ? 1 : tierId === 'late' ? 2 : 3;

    // 보스: 절대 목표 체력(11-10 14k → 20-10 약 38만 → 30-10 약 75만 → 40-10 약 121만)
    //       후반 보스 공격력은 영웅 방어력 성장을 뚫고 긴장감을 유지하도록 별도 보스 커브 적용
    const bossHpTarget = 12000 + 1250000 * Math.pow(prog, 1.65);
    const bossAtkMul = 1 + 0.5 * enemyAtkScale + 480 * Math.pow(prog, 2.7);

    return {
      mode: 'stage', prog: prog, chapter: ch, num: num,
      tier: tierId, tierLabel: tier.label, tierKr: tier.kr,
      enemyHpScale: Math.round(enemyHpScale * 1000) / 1000,
      enemyAtkScale: Math.round(enemyAtkScale * 1000) / 1000,
      spdMul: Math.round(spdMul * 1000) / 1000,
      atkRateMul: Math.round(atkRateMul * 1000) / 1000,
      telegraphMul: Math.round(telegraphMul * 1000) / 1000,
      extraEnemies: extraEnemies, eliteChance: Math.round(eliteChance * 1000) / 1000,
      strongEliteChance: Math.round(strongEliteChance * 1000) / 1000,
      coopInterval: Math.round(coopInterval), aiLevel: aiLevel,
      bossHpTarget: Math.round(bossHpTarget), bossAtkMul: Math.round(bossAtkMul * 1000) / 1000,
      bossTier: tierId, bossCuts: tier.cuts.slice(),
      label: tier.label + ' · CH.' + ch + '-' + num
    };
  }

  /* ---------------- 일반 적 AI/행동 프로필 ---------------- */
  const ENEMY_AI = {
    trooper: { role: 'melee', label: '돌격 보병', speedClass: 'fast', approach: 'march', combos: [1, 1, 2, 3] },
    gunner: { role: 'ranged', label: '에너지 사수', speedClass: 'mid', approach: 'strafe', combos: [1, 1, 2, 3] },
    bulwark: { role: 'shield', label: '방패 중장갑병', speedClass: 'slow', approach: 'advance', combos: [1, 1, 1, 2] },
    drone: { role: 'drone', label: '공중 드론', speedClass: 'fast', approach: 'orbit', combos: [1, 1, 2, 2] },
    sorcerer: { role: 'caster', label: '암흑 술사', speedClass: 'slow', approach: 'kite', combos: [1, 2, 2, 3] }
  };
  function enemyProfile(type, aiLevel, tier) {
    const b = ENEMY_AI[type] || { role: 'melee', combos: [1, 1, 1, 1] };
    aiLevel = clamp(aiLevel || 0, 0, 3);
    return {
      type: type, role: b.role, label: b.label, approach: b.approach,
      comboCount: b.combos[aiLevel] || 1,
      enrageAt: 0.36,
      enrageSpeed: 1 + 0.10 + aiLevel * 0.05,
      enrageRate: 1 + 0.08 + aiLevel * 0.06,
      strafe: aiLevel >= 1,
      burst: aiLevel >= 2 && (type === 'gunner' || type === 'drone' || type === 'sorcerer'),
      shockSlam: aiLevel >= 2 && (type === 'bulwark' || type === 'trooper'),
      teleportDodge: aiLevel >= 3 && type === 'sorcerer'
    };
  }

  global.HEROES_V4 = {
    VERSION: VERSION,
    TIERS: TIERS,
    ARCHETYPES: ARCHETYPES,
    PAT_NAMES: PAT_NAMES, PAT_KR: PAT_KR,
    FINAL_BOSS_IDS: FINAL_BOSS_IDS, SPECIAL_ULT_IDS: SPECIAL_ULT_IDS,
    hashStr: hashStr,
    inferArchetype: inferArchetype,
    tierForChapter: tierForChapter,
    tierForInfinity: tierForInfinity,
    bossProfile: bossProfile,
    phaseIndexForHp: phaseIndexForHp,
    cutForPhase: cutForPhase,
    stageBalance: stageBalance,
    enemyProfile: enemyProfile,
    enemyProfiles: ENEMY_AI
  };
})(window);
