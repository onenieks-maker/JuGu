/* =====================================================================
 * JU:GU FIGHT HEROES : 대격돌 — GAME DATA
 *  - 16 heroes (reuses HEROES roster: GLB model, portrait, voice) · 4 archetypes
 *  - Frame data / hit-feel / 3v3 tag values: ChatGPT design consultation
 *    (전투 밸런스 권장 수치, 60fps 기준) 반영 후 구현에 맞게 미세 조정.
 *  - 저장 키는 기존 HEROES 와 완전히 분리(fight_heroes_v1_*)
 * ===================================================================== */
(function (global) {
  'use strict';
  const FH = global.FH = global.FH || {};

  /* ---------------- 아키타입 (ChatGPT 협의: BALANCE=1.0 기준) ---------------- */
  const TYPES = {
    POWER:   { id: 'POWER',   ko: '파워',   en: 'POWER',   color: '#ff6a3d', hpMult: 1.30, atkMult: 1.25, spdMult: 0.85, scale: 1.10, desc: '높은 체력과 강력한 한 방. 대형 충격파와 강한 넉백.' },
    SPEED:   { id: 'SPEED',   ko: '스피드', en: 'SPEED',   color: '#3ddc97', hpMult: 0.80, atkMult: 0.85, spdMult: 1.30, scale: 0.95, desc: '빠른 연속 공격과 회피. 잔상과 연속 타격.' },
    TECH:    { id: 'TECH',    ko: '테크',   en: 'TECH',    color: '#4aa8ff', hpMult: 0.90, atkMult: 1.00, spdMult: 1.05, scale: 1.00, desc: '기술 중심 원거리 견제. 빔·유도탄·공간 왜곡.' },
    BALANCE: { id: 'BALANCE', ko: '밸런스', en: 'BALANCE', color: '#ffd166', hpMult: 1.00, atkMult: 1.00, spdMult: 1.00, scale: 1.02, desc: '공격과 방어의 균형. 화려한 연속 콤보.' }
  };

  /* ---------------- 전투 상수 (60fps 고정 시뮬레이션) ---------------- */
  const COMBAT = {
    FPS: 60,
    ROUND_TIME: 60,              // 초
    COMBO_SCALE: [1.0, 0.88, 0.78, 0.68, 0.60, 0.52], // 1타 100% → 6타+ 52%
    COMBO_RESET_F: 60,           // 콤보 종료 후 1초
    GETUP_INVULN_F: 30,
    ULT_MAX: 100,
    // 적중 게이지: 근접(약6·강10·특수12) > 원거리(약3·강5·특수6). 피격 4, 초당 1.2
    ULT_GAIN: { light: 6, heavy: 10, special: 12, lightRanged: 3, heavyRanged: 5, specialRanged: 6, taken: 4, passivePerSec: 1.2 },
    ULT_MIN_RANGE: 8.0,          // 궁극기 발동 가능 거리
    BODY_RADIUS: 0.55,
    HIT_HEIGHT: 1.9,
    AIR_HIT_HEIGHT: 2.6,
    PROJ_HIT_H: 0.95,            // 투사체 수직 판정(±m). 점프(정점 1.77m)로 지상 투사체 회피 가능
    // 약공격 (근접 기준 — 18F, 적중 시 후딜 8F 캔슬로 약→약→약 진콤보)
    LIGHT:   { startup: 5,  active: 4, recovery: 9,  mult: 1.00, hitstun: 18, hitstop: 45,  shake: 0.08, knockback: 0.28, range: 1.85, angle: 110, aoe: false, cancelF: 8 }, /* [Phase 2 근접 개편] 넉백 0.35→0.28 · 리치 1.75→1.85 */
    // 강공격 (근접)
    HEAVY:   { startup: 12, active: 6, recovery: 18, mult: 2.20, hitstun: 20, hitstop: 90,  shake: 0.20, knockback: 0.85, range: 2.35, angle: 120, aoe: false }, /* [Phase 2 근접 개편] 넉백 1.20→0.85 · 리치 2.25→2.35 */
    // 특수기 (근접 cd 480F=8s / 원거리 cd 660F=11s)
    SPECIAL: { startup: 18, active: 8, recovery: 24, cd: 480, cdRanged: 660, mult: 3.40, hitstun: 28, hitstop: 120, shake: 0.30, knockback: 1.30, range: 3.6, angle: 150, aoe: false }, /* [Phase 2 근접 개편] 넉백 1.80→1.30 */
    // 원거리 일반 공격 — 근접보다 느리고 배율이 낮음(거리·과열·감쇠로 억제)
    RANGED: {
      light: { startup: 6,  active: 4, recovery: 12, mult: 0.85, speed: 20, radius: 0.34, life: 0.42, y: 1.18, range: 8.4,  falloffStart: 3.5, falloffMin: 0.65, gauge: 3 },
      heavy: { startup: 14, active: 6, recovery: 20, mult: 1.60, speed: 17, radius: 0.52, life: 0.56, y: 1.18, range: 9.52, falloffStart: 3.5, falloffMin: 0.65, gauge: 5 },
      proj:  { speed: 15, radius: 0.92, life: 0.80, y: 1.25, falloffStart: 3.5, falloffMin: 0.70, gauge: 6 }
    },
    // 과열 — 원거리 연사 억제(약 1·강 1.5 누적, 5 도달 시 1.5초 발사 잠금, 미사격 시 0.8초당 1 냉각)
    HEAT: { max: 5, lightGain: 1, heavyGain: 1.5, lockF: 90, coolF: 48 },
    // 회피 — 무적 14F · 쿨 42F · 2.7m · 후딜 10F · 직후 21F 반격 보정 +15%
    DODGE:   { startup: 2, invuln: 14, recovery: 10, cd: 42, dist: 2.7, counterF: 21, counterMult: 1.15 }, /* [Phase 2 근접 개편] 회피 프레임·거리는 기존 계약(14F/42F/2.7m) 유지 */
    // 방어 — 가드 게이지 100. 투사체 90% 경감(칩 10%), 근접 75% 경감(칩 25%). 가드 소모·브레이크
    BLOCK:   {
      startup: 2, release: 8, angle: 100, blockstun: 8,
      reduceProj: 0.10, reduceMelee: 0.25, minChip: 1,
      guardMax: 100, regenPerSec: 14,
      costRanged: { light: 4, heavy: 8, special: 16 },
      costMelee:  { light: 8, heavy: 16, special: 24 },
      guardBreakF: 50, guardBreakRecover: 0.60,
      pierceReduce: 0.50, pierceCostMult: 2
    },
    // 점프 — 정점 1.77m, 공중 조작 60%, 공중 방어 불가
    JUMP: { vy: 8.2, gravity: 19, airControl: 0.60, doubleVy: 6.16 },
    // 점프 홀드 — 호버(비행형)·활공(일반) : 점프 버튼을 누르고 있으면 중력이 줄어 체공·수평 비행, 최대 체공 시간 제한으로 무한 체공 방지
    HOVER: {
      fly:   { max: 2.4, capUp: 2.2, gravMul: 0.08, sink: -0.10, maxFall: -0.6, airControl: 1.15, airAccel: 11 },
      glide: { max: 1.6, capUp: 1.3, gravMul: 0.40, sink: -2.00, maxFall: -2.6, airControl: 0.80, airAccel: 6 }
    },
    // 궁극기
    ULTIMATE:{ startup: 36, active: 8, recovery: 26, mult: 6.5, hitstop: 180, shake: 0.50, knockback: 2.4, range: 4.6, angle: 360, hitstun: 34 }, /* [Phase 2 근접 개편] 넉백 3.0→2.4 */
    // 3 VS 3 태그 (ChatGPT 협의 수치)
    TAG: {
      INVULN_F: 24,          // 교체 무적 0.4초
      SWAP_CD_F: 300,        // 교체 쿨다운 5초
      ASSIST_CD_F: 480,      // 어시스트 쿨다운 8초
      ASSIST_DMG_RATIO: 0.35,// 기본 공격력의 35%
      ASSIST_WINDOW_F: 30,   // 공격 적중 후 0.5초 이내 입력
      ASSIST_STAY: 1.2,      // 체류 1.2초
      BENCH_REGEN_DELAY_F: 180, // 3초 대기 후
      BENCH_REGEN_PER_SEC: 0.01, // 초당 최대 HP 1%
      BENCH_REGEN_CAP: 0.20, // 회복 상한 최대 HP 20%
      LAST_SURVIVOR_ATK: 1.10 // 최종 생존자 공격력 +10%
    }
  };

  /* ---------------- CPU AI 난이도 ---------------- */
  const AI_DIFF = {
    EASY:   { id: 'EASY',   ko: '쉬움',   reactF: 28, attackGapF: 95, blockChance: 0.15, dodgeChance: 0.06, heavyChance: 0.22, specialChance: 0.10, ultChance: 0.35, strafeChance: 0.15, punishChance: 0.15, projReact: 0.30, jumpChance: 0.10, rushDodge: 0.10 },
    NORMAL: { id: 'NORMAL', ko: '보통',   reactF: 17, attackGapF: 58, blockChance: 0.36, dodgeChance: 0.18, heavyChance: 0.30, specialChance: 0.18, ultChance: 0.60, strafeChance: 0.28, punishChance: 0.45, projReact: 0.60, jumpChance: 0.22, rushDodge: 0.35 },
    HARD:   { id: 'HARD',   ko: '어려움', reactF: 9,  attackGapF: 32, blockChance: 0.58, dodgeChance: 0.36, heavyChance: 0.36, specialChance: 0.26, ultChance: 0.85, strafeChance: 0.38, punishChance: 0.75, projReact: 0.88, jumpChance: 0.30, rushDodge: 0.70 }
  };

  /* ---------------- 히어로 16 ---------------- */
  // 비행형 영웅(점프 홀드 시 호버·수평 비행 유지력 우수) — 나머지는 짧은 활공·낙하 감속
  const HOVER_FLY_IDS = ['mymanman', 'thor', 'doctorstrange', 'visionx', 'torcho', 'storm', 'jeangrey'];
  // 원본 HEROES DB 능력치(hp·atk·def·spd)에 아키타입 배율 → 영웅별 보정(mods, ChatGPT 협의 V2.0) 적용.
  function mk(id, o) {
    const t = TYPES[o.type];
    const m = o.mods || {};
    const ranged = o.style === 'ranged';
    return {
      id: id,
      name: o.name, title: o.title, en: o.en || o.name,
      type: o.type, element: o.element, rarity: o.rarity,
      desc: o.desc,
      role: o.role || t.ko,           // 캐릭터 선택 카드 한 줄 역할 요약
      trait: o.trait || { key: '', name: '', desc: '' },
      style: o.style,                 // 'melee' | 'ranged'
      hoverClass: HOVER_FLY_IDS.indexOf(id) >= 0 ? 'fly' : 'glide',
      anim: o.anim || 'punch',        // 기본 공격 모션: punch | kick | shoot
      colors: o.colors,
      base: o.base,
      mods: { hp: m.hp || 1, atk: m.atk || 1, spd: m.spd || 1 },
      specialCd: o.specialCd || (ranged ? COMBAT.SPECIAL.cdRanged : COMBAT.SPECIAL.cd),
      stats: {
        hp: Math.round(o.base.hp * t.hpMult * (m.hp || 1) / 10) * 10,
        atk: Math.round(o.base.atk * t.atkMult * (m.atk || 1)),
        def: o.base.def,
        spd: Math.round((o.base.spd / 100) * t.spdMult * (m.spd || 1) * 100) / 100,
        reach: o.reach || 1.0
      },
      light: o.light, heavy: o.heavy, special: o.special, ultimate: o.ultimate,
      // 영웅별 필살기 2~3종(궁극 버튼 발동 시 직전과 겹치지 않게 랜덤). ultimate 는 첫 번째(대표) 필살기와 호환 유지
      ultimates: (o.ultimates && o.ultimates.length) ? o.ultimates : (o.ultimate ? [o.ultimate] : []),
      assist: o.assist,
      model: 'assets/models/hero_' + id + '.glb',
      portrait: 'assets/portraits/hero_' + id + '.jpg',
      voice: 'assets/audio/voice/' + id + '.mp3'
    };
  }

  const HEROES = [
    mk('mymanman', {
      role: '기동 원거리 · 공중 견제',
      trait: { key: 'doubleJump', name: '아크 비행', desc: '공중에서 한 번 더 점프(2단 점프)하고 공중 방향 전환을 자유롭게 한다.' },
      mods: { hp: 1.0, atk: 0.95, spd: 1.03 },
      name: '아이언맨', en: 'IRON MAN', title: '아크 하이브리드', type: 'TECH', element: '아크', rarity: '신화',
      desc: '아크 리액터를 심장에 품은 비행형 하이브리드 영웅. 에너지탄과 리펄서 빔으로 중거리를 지배한다.',
      style: 'ranged', anim: 'shoot',
      colors: { main: '#e53935', accent: '#ffca28', glow: '#5fe6ff' },
      base: { hp: 1100, atk: 128, def: 64, spd: 265 },
      light: { name: '아크 에너지 샷', en: 'ARC SHOT', kind: 'bolt' },
      heavy: { name: '리펄서 블래스트', en: 'REPULSOR BLAST', kind: 'bolt' },
      special: { name: '리펄서 빔', en: 'REPULSOR BEAM', desc: '전방으로 관통하는 고출력 빔을 발사한다.', kind: 'beam', anim: 'beam', range: 9.0 },
      ultimate: { name: '유니빔 오버드라이브', en: 'UNIBEAM OVERDRIVE', desc: '아크 리액터를 개방해 화면을 가로지르는 거대 빔을 발사한다.', kind: 'beam' },
      ultimates: [
        { id: 'my_unibeam', name: '유니빔 오버드라이브', en: 'UNIBEAM OVERDRIVE', desc: '아크 리액터를 개방해 화면을 가로지르는 거대 빔을 발사한다.', kind: 'beam', mult: 6.5, range: 13, color: '#5fe6ff' },
        { id: 'my_arcnova', name: '아크 노바 버스트', en: 'ARC NOVA BURST', desc: '아크 리액터를 과부하시켜 주변을 노란 아크 충격파로 태운다.', kind: 'aoe', mult: 6.4, range: 5.0, color: '#ffca28' },
        { id: 'my_repulsor_barrage', name: '리펄서 배럴 스톰', en: 'REPULSOR BARRAGE STORM', desc: '양손 리펄서에서 에너지탄을 6연발 난사한다.', kind: 'barrage', mult: 6.5, hits: 6, range: 5.0, color: '#5fe6ff' }
      ],
      assist: { name: '리펄서 일제사격', desc: '교체 등장 시 리펄서 빔을 쏘아낸다.' }
    }),
    mk('captain', {
      role: '방패 탱커 · 반격',
      trait: { key: 'shield', name: '방패 반사', desc: '방어 중 원거리 투사체를 70% 확률로 반사한다. 가드 게이지 최대치 +20%.' },
      mods: { hp: 1.05, atk: 0.97, spd: 1.0 },
      name: '캡틴 아메리카', en: 'CAPTAIN AMERICA', title: '인디스트럭터블 가디언', type: 'POWER', element: '물리', rarity: '전설',
      desc: '불굴의 신념으로 최전선을 지키는 방패의 수호자. 충격파로 적을 밀어내고 띄운다.',
      style: 'melee', anim: 'punch', reach: 1.1,
      colors: { main: '#1e56d6', accent: '#e53935', glow: '#9fd0ff' },
      base: { hp: 1450, atk: 108, def: 92, spd: 245 },
      light: { name: '방패 타격', en: 'SHIELD BASH', kind: 'melee' },
      heavy: { name: '방패 강타', en: 'SHIELD SLAM', kind: 'melee' },
      special: { name: '방어 반격 쇼크웨이브', en: 'SHOCKWAVE', desc: '돌진 후 충격파로 전방을 휩쓸어 띄워버린다.', kind: 'dash', anim: 'dash', dist: 2.6, range: 3.4, angle: 200 },
      ultimate: { name: '어셈블 실드 스톰', en: 'ASSEMBLE STORM', desc: '에너지 방패 회오리를 방출해 주변을 충격파로 휩쓴다.', kind: 'aoe' },
      ultimates: [
        { id: 'cp_shieldstorm', name: '어셈블 실드 스톰', en: 'ASSEMBLE STORM', desc: '에너지 방패 회오리를 방출해 주변을 충격파로 휩쓴다.', kind: 'aoe', mult: 6.5, range: 5.2, color: '#9fd0ff' },
        { id: 'cp_vibranium_charge', name: '비브라늄 차지', en: 'VIBRANIUM CHARGE', desc: '방패를 앞세우고 돌진해 경로의 적을 모조리 날려버린다.', kind: 'dash', mult: 6.7, dist: 5.2, color: '#e53935' },
        { id: 'cp_liberty_slam', name: '리버티 해머 슬램', en: 'LIBERTY HAMMER SLAM', desc: '방패로 대지를 내리쳐 거대한 충격파를 일으킨다.', kind: 'slam', mult: 7.1, range: 4.3, color: '#ffd166' }
      ],
      assist: { name: '실드 토스', desc: '교체 등장 시 회전 방패를 던진다.' }
    }),
    mk('thor', {
      role: '고화력 돌진 · 광역',
      trait: { key: 'thunder', name: '번개 강타', desc: '특수기 적중 시 주변 2.5m를 감전시켜 1초간 이동속도 -20%. 강타·특수 중 약공격 슈퍼아머.' },
      mods: { hp: 1.03, atk: 1.08, spd: 0.95 },
      name: '토르', en: 'THOR', title: '천둥의 폭풍신', type: 'POWER', element: '번개', rarity: '신화',
      desc: '폭풍과 번개를 부르는 천둥의 신. 느리지만 강력한 망치와 낙뢰로 전장을 초토화한다.',
      style: 'melee', anim: 'punch', reach: 1.15,
      colors: { main: '#8fa6c4', accent: '#c62828', glow: '#7fdcff' },
      base: { hp: 1020, atk: 142, def: 58, spd: 240 },
      light: { name: '번개 망치 강타', en: 'MJOLNIR STRIKE', kind: 'melee' },
      heavy: { name: '썬더 해머', en: 'THUNDER HAMMER', kind: 'melee' },
      special: { name: '천둥 낙뢰', en: 'CHAIN LIGHTNING', desc: '5개의 낙뢰를 유도해 주변을 공중으로 띄운다.', kind: 'aoe', anim: 'aoe', radius: 3.6 },
      ultimate: { name: '라그나로크 썬더폴', en: 'RAGNAROK THUNDERFALL', desc: '폭풍을 소환해 전장 전체에 12연속 낙뢰를 퍼붓는다.', kind: 'aoe' },
      ultimates: [
        { id: 'th_thunderfall', name: '라그나로크 썬더폴', en: 'RAGNAROK THUNDERFALL', desc: '폭풍을 소환해 전장 전체에 12연속 낙뢰를 퍼붓는다.', kind: 'aoe', mult: 6.5, range: 5.2, color: '#7fdcff' },
        { id: 'th_mjolnir_breaker', name: '묠니르 브레이커', en: 'MJOLNIR BREAKER', desc: '묠니르를 휘둘러 돌진하며 길을 가로막은 적을 분쇄한다.', kind: 'dash', mult: 6.8, dist: 5.2, color: '#c62828' },
        { id: 'th_bifrost_lance', name: '바이프로스트 랜스', en: 'BIFROST LANCE', desc: '무지개 다리를 열어 전장을 가로지르는 뇌광을 쏟아낸다.', kind: 'beam', mult: 6.1, range: 13, color: '#bfe9ff' }
      ],
      assist: { name: '천둥 소환', desc: '교체 등장 시 적 위치에 낙뢰를 떨어뜨린다.' }
    }),
    mk('hulkman', {
      role: '초고체력 · 슈퍼아머',
      trait: { key: 'rage', name: '분노', desc: 'HP 35% 이하에서 공격력 +15%. 8초마다 1회 경직을 무시하는 슈퍼아머가 발동한다.' },
      specialCd: 360,   /* [Phase 2 근접 개편] 돌진 접근기 쿨 8s→6s */
      mods: { hp: 1.1, atk: 1.03, spd: 0.97 },   /* 이동속도 0.92→0.97 — 근접 붙기 용이 */
      name: '헐크', en: 'HULK', title: '분노의 타이탄', type: 'POWER', element: '물리', rarity: '전설',
      desc: '분노가 강해질수록 거대해지는 괴력의 근접 탱커. 최고의 체력으로 전장을 갈아엎는다.',
      style: 'melee', anim: 'punch', reach: 1.22,   /* 리치 1.15→1.22 */
      colors: { main: '#2e9e4f', accent: '#7c3aed', glow: '#9dff7a' },
      base: { hp: 1680, atk: 122, def: 88, spd: 238 },
      light: { name: '헐크 스매시', en: 'HULK SMASH', kind: 'melee' },
      heavy: { name: '분노의 주먹', en: 'RAGE FIST', kind: 'melee' },
      special: { name: '타이탄 돌진', en: 'TITAN CHARGE', desc: '몸을 던져 돌진하며 경로의 적을 짓밟는다.', kind: 'dash', anim: 'dash', dist: 4.2, range: 2.8, angle: 170 },
      ultimate: { name: '월드 브레이커', en: 'WORLD BREAKER', desc: '대지를 내리쳐 거대한 충격파를 일으킨다.', kind: 'aoe' },
      ultimates: [
        { id: 'hk_worldbreaker', name: '월드 브레이커', en: 'WORLD BREAKER', desc: '대지를 내리쳐 거대한 충격파를 일으킨다.', kind: 'slam', mult: 6.5, range: 5.2, color: '#9dff7a' },
        { id: 'hk_earthquake', name: '헐크 스매시 어스퀘이크', en: 'HULK SMASH EARTHQUAKE', desc: '양 주먹을 내리쳐 광역 지진파를 일으킨다.', kind: 'aoe', mult: 6.4, range: 5.4, color: '#7c3aed' },
        { id: 'hk_thunderclap_barrage', name: '썬더클랩 배럴', en: 'THUNDERCLAP BARRAGE', desc: '박수를 연타해 5번의 충격파를 연속 방출한다.', kind: 'barrage', mult: 6.3, hits: 5, range: 4.6, color: '#9dff7a' }
      ],
      assist: { name: '분노의 강타', desc: '교체 등장 시 지면을 내리친다.' }
    }),
    mk('doctorstrange', {
      role: '제어 · 시간 감속',
      trait: { key: 'timeSlow', name: '시간 감속', desc: '특수기 적중 시 적의 이동·공격 속도를 25% 감소시킨다(1.5초).' },
      mods: { hp: 0.95, atk: 0.97, spd: 1.0 },
      name: '닥터 스트레인지', en: 'DOCTOR STRANGE', title: '타임 소서러', type: 'TECH', element: '마법', rarity: '영웅',
      desc: '붉은 마법 망토를 두른 차원 마법사. 비전 마법진으로 마법탄과 폭발을 퍼붓는다.',
      style: 'ranged', anim: 'shoot',
      colors: { main: '#1d3f73', accent: '#b71c1c', glow: '#ff9a3d' },
      base: { hp: 980, atk: 136, def: 52, spd: 258 },
      light: { name: '비전 볼트', en: 'VISION BOLT', kind: 'bolt' },
      heavy: { name: '미스틱 버스트', en: 'MYSTIC BURST', kind: 'bolt' },
      special: { name: '차원 균열', en: 'DIMENSIONAL RIFT', desc: '전방에 차원 균열을 열어 관통 마법 빔을 쏜다.', kind: 'beam', anim: 'beam', range: 9.5 },
      ultimate: { name: '아가모토의 눈', en: 'EYE OF AGAMOTTO', desc: '시간을 멈추고 차원 폭발로 적을 소멸시킨다.', kind: 'aoe' },
      ultimates: [
        { id: 'ds_agamotto', name: '아가모토의 눈', en: 'EYE OF AGAMOTTO', desc: '시간을 멈추고 차원 폭발로 적을 소멸시킨다.', kind: 'aoe', mult: 6.5, range: 5.2, color: '#ff9a3d' },
        { id: 'ds_crimson_beam', name: '크림슨 밴드 빔', en: 'CRIMSON BANDS BEAM', desc: '붉은 뱀의 차원 빔으로 전장을 가른다.', kind: 'beam', mult: 6.1, range: 13, color: '#b71c1c' },
        { id: 'ds_mirror_slam', name: '미러 디멘션 슬램', en: 'MIRROR DIMENSION SLAM', desc: '차원을 뒤집어 적을 충격파 속에 가둔다.', kind: 'slam', mult: 7.0, range: 4.4, color: '#ffd166' }
      ],
      assist: { name: '미러 디멘션', desc: '교체 등장 시 마법진에서 비전탄을 퍼붓는다.' }
    }),
    mk('visionx', {
      role: '정밀 빔 · 가드 관통',
      trait: { key: 'focusBeam', name: '집중 빔', desc: '일반 공격이 방어 중인 적에게 피해의 50%를 관통시키고 가드 소모를 2배로 만든다.' },
      mods: { hp: 1.0, atk: 1.03, spd: 1.0 },
      name: '비전', en: 'VISION', title: '위상의 에너지 존재', type: 'TECH', element: '빛', rarity: '전설',
      desc: '공중을 떠다니며 관통 에너지 빔과 위상 전환으로 공격을 흘려보낸다.',
      style: 'ranged', anim: 'shoot',
      colors: { main: '#0ea5a5', accent: '#b91c5c', glow: '#7df9ff' },
      base: { hp: 1050, atk: 146, def: 56, spd: 272 },
      light: { name: '에너지 볼트', en: 'SOLAR BOLT', kind: 'bolt' },
      heavy: { name: '위상 빔', en: 'PHASE BEAM', kind: 'bolt' },
      special: { name: '관통 솔라 빔', en: 'SOLAR LANCE', desc: '전방을 꿰뚫는 고열 에너지 빔을 발사한다.', kind: 'beam', anim: 'beam', range: 10.0 },
      ultimate: { name: '위상 소멸', en: 'PHASE ANNIHILATION', desc: '위상을 해방해 거대한 에너지 빔으로 적을 소멸시킨다.', kind: 'beam' },
      ultimates: [
        { id: 'vx_phase_annihilation', name: '위상 소멸', en: 'PHASE ANNIHILATION', desc: '위상을 해방해 거대한 에너지 빔으로 적을 소멸시킨다.', kind: 'beam', mult: 6.5, range: 13, color: '#7df9ff' },
        { id: 'vx_solar_nova', name: '솔라 노바', en: 'SOLAR NOVA', desc: '태양석을 폭발시켜 주변을 고열로 태운다.', kind: 'aoe', mult: 6.5, range: 5.0, color: '#b91c5c' },
        { id: 'vx_density_barrage', name: '밀도 배럴', en: 'DENSITY BARRAGE', desc: '밀도를 조작한 에너지탄을 6연발 발사한다.', kind: 'barrage', mult: 6.4, hits: 6, range: 5.0, color: '#7df9ff' }
      ],
      assist: { name: '오비탈 레이', desc: '교체 등장 시 전방으로 관통 빔을 쏜다.' }
    }),
    mk('irondoom', {
      role: '중화력 · 착탄 폭발',
      trait: { key: 'explode', name: '착탄 폭발', desc: '강공격 착탄 시 반경 1.8m 폭발을 일으켜 중심 피해의 50%를 추가로 입힌다.' },
      mods: { hp: 1.05, atk: 1.05, spd: 0.95 },
      name: '닥터 둠', en: 'DOCTOR DOOM', title: '마력 기계 군주', type: 'TECH', element: '마법', rarity: '신화',
      desc: '마법과 기계를 융합한 위압적인 군주. 에너지탄과 둠 마법진으로 전장을 지배한다.',
      style: 'ranged', anim: 'shoot',
      colors: { main: '#1f6f4a', accent: '#6d28d9', glow: '#7dffb0' },
      base: { hp: 1120, atk: 152, def: 70, spd: 232 },
      light: { name: '둠 에너지탄', en: 'DOOM BOLT', kind: 'bolt' },
      heavy: { name: '마력 캐논', en: 'ARCANE CANNON', kind: 'bolt' },
      special: { name: '둠 마법진', en: 'DOOM SIGIL', desc: '거대한 마력 구체를 발사해 폭발시킨다.', kind: 'projectile', anim: 'projectile', range: 10.0 },
      ultimate: { name: '둠스데이 디바이스', en: 'DOOMSDAY DEVICE', desc: '둠 마법진을 개방해 전장을 소멸시킨다.', kind: 'aoe' },
      ultimates: [
        { id: 'id_doomsday', name: '둠스데이 디바이스', en: 'DOOMSDAY DEVICE', desc: '둠 마법진을 개방해 전장을 소멸시킨다.', kind: 'aoe', mult: 6.5, range: 5.2, color: '#7dffb0' },
        { id: 'id_infernal_beam', name: '인퍼널 빔', en: 'INFERNAL BEAM', desc: '가면의 눈에서 지옥의 빔을 발사한다.', kind: 'beam', mult: 6.2, range: 13, color: '#6d28d9' },
        { id: 'id_metal_slam', name: '메탈 슬램', en: 'METAL SLAM', desc: '갑주로 대지를 찍어 충격파를 일으킨다.', kind: 'slam', mult: 7.0, range: 4.6, color: '#7dffb0' }
      ],
      assist: { name: '둠 봇 소환', desc: '교체 등장 시 둠 봇이 에너지탄을 발사한다.' }
    }),
    mk('mrfan', {
      role: '장거리 근접 · 탄 상쇄',
      trait: { key: 'stretch', name: '확장 리치', desc: '기본 근접 사거리 +35%. 약공격 판정 중 전방의 일반 투사체를 쳐서 상쇄한다.' },
      mods: { hp: 1.05, atk: 1.0, spd: 0.97 },
      name: '미스터 판타스틱', en: 'MR. FANTASTIC', title: '고무 몸체의 천재', type: 'BALANCE', element: '물리', rarity: '전설',
      desc: '고무처럼 늘어나는 몸으로 긴 사거리의 펀치를 날리는 천재 과학자.',
      style: 'melee', anim: 'punch', reach: 1.45,
      colors: { main: '#1f6fd6', accent: '#4fc3f7', glow: '#7fd8ff' },
      base: { hp: 1250, atk: 132, def: 66, spd: 252 },
      light: { name: '고무 펀치', en: 'STRETCH PUNCH', kind: 'melee' },
      heavy: { name: '스트레치 스매시', en: 'STRETCH SMASH', kind: 'melee' },
      special: { name: '리드미컬 러시', en: 'ELASTIC RUSH', desc: '고무 팔을 늘려 돌진하며 연속 타격을 퍼붓는다.', kind: 'dash', anim: 'dash', dist: 3.0, range: 3.6, angle: 160 },
      ultimate: { name: '판타스틱 노바', en: 'FANTASTIC NOVA', desc: '몸을 거대하게 부풀려 주변을 압사시킨다.', kind: 'aoe' },
      ultimates: [
        { id: 'mf_fantastic_nova', name: '판타스틱 노바', en: 'FANTASTIC NOVA', desc: '몸을 거대하게 부풀려 주변을 압사시킨다.', kind: 'aoe', mult: 6.5, range: 5.2, color: '#7fd8ff' },
        { id: 'mf_elastic_barrage', name: '엘라스틱 배럴', en: 'ELASTIC BARRAGE', desc: '고무 팔을 6번 연속으로 늘려 난타한다.', kind: 'barrage', mult: 6.4, hits: 6, range: 5.0, color: '#4fc3f7' },
        { id: 'mf_stretch_lash', name: '스트레치 래시', en: 'STRETCH LASH', desc: '몸을 늘려 돌진하며 스치기만 해도 적을 날린다.', kind: 'dash', mult: 6.6, dist: 5.0, color: '#7fd8ff' }
      ],
      assist: { name: '고무 랩', desc: '교체 등장 시 늘어난 팔로 적을 후려친다.' }
    }),
    mk('invwoman', {
      role: '방어형 원거리 · 생존',
      trait: { key: 'guardWalk', name: '방어 이동', desc: '방어 중에도 이동속도의 45%로 걸을 수 있다.' },
      mods: { hp: 1.0, atk: 0.92, spd: 1.03 },
      name: '인비저블 우먼', en: 'INVISIBLE WOMAN', title: '투명한 힘의 수호자', type: 'SPEED', element: '빛', rarity: '전설',
      desc: '포스 필드를 다루는 수호자. 빠른 포스 볼트로 원거리에서 적을 몰아붙인다.',
      style: 'ranged', anim: 'shoot',
      colors: { main: '#3b82f6', accent: '#a5f3fc', glow: '#bfe9ff' },
      base: { hp: 1080, atk: 140, def: 58, spd: 262 },
      light: { name: '포스 볼트', en: 'FORCE BOLT', kind: 'bolt' },
      heavy: { name: '임팩트 웨이브', en: 'IMPACT WAVE', kind: 'bolt' },
      special: { name: '포스 푸시', en: 'FORCE PUSH', desc: '거대한 포스 필드를 발사해 적을 밀쳐낸다.', kind: 'projectile', anim: 'projectile', range: 10.0 },
      ultimate: { name: '인비저블 노바', en: 'INVISIBLE NOVA', desc: '포스 필드를 폭발시켜 주변을 쓸어버린다.', kind: 'aoe' },
      ultimates: [
        { id: 'iw_invisible_nova', name: '인비저블 노바', en: 'INVISIBLE NOVA', desc: '포스 필드를 폭발시켜 주변을 쓸어버린다.', kind: 'aoe', mult: 6.5, range: 5.2, color: '#bfe9ff' },
        { id: 'iw_force_lance', name: '포스 랜스', en: 'FORCE LANCE', desc: '포스 필드를 창처럼 압축해 발사한다.', kind: 'beam', mult: 6.1, range: 13, color: '#a5f3fc' },
        { id: 'iw_force_shock_slam', name: '포스 쇼크 슬램', en: 'FORCE SHOCK SLAM', desc: '보이지 않는 힘으로 대지를 내려친다.', kind: 'slam', mult: 7.0, range: 4.6, color: '#bfe9ff' }
      ],
      assist: { name: '포스 배리어', desc: '교체 등장 시 포스 필드를 방출한다.' }
    }),
    mk('torcho', {
      role: '돌진 화염 · 지속 피해',
      trait: { key: 'flameDash', name: '화염 대시', desc: '특수기 대시 경로에 1.5초 잔불을 남겨, 닿은 적에게 초당 공격력의 15% 피해를 준다.' },
      mods: { hp: 0.95, atk: 1.03, spd: 1.05 },
      name: '휴먼 토치', en: 'HUMAN TORCH', title: '타오르는 항성', type: 'SPEED', element: '화염', rarity: '영웅',
      desc: '온몸이 불타는 비행형 영웅. 빠른 화염탄과 플레임 대시로 적을 태운다.',
      style: 'ranged', anim: 'shoot',
      colors: { main: '#f97316', accent: '#facc15', glow: '#ffb347' },
      base: { hp: 1000, atk: 150, def: 50, spd: 270 },
      light: { name: '파이어 팅', en: 'FIRE TING', kind: 'bolt' },
      heavy: { name: '파이어 볼', en: 'FIRE BALL', kind: 'bolt' },
      special: { name: '플레임 대시', en: 'FLAME DASH', desc: '불길을 두르고 돌진해 적을 태워버린다.', kind: 'dash', anim: 'dash', dist: 3.4, range: 2.2, angle: 130 },
      ultimate: { name: '초신성 프로미넌스', en: 'SUPERNOVA PROMINENCE', desc: '초신성처럼 폭발해 주변을 불바다로 만든다.', kind: 'aoe' },
      ultimates: [
        { id: 'tc_supernova', name: '초신성 프로미넌스', en: 'SUPERNOVA PROMINENCE', desc: '초신성처럼 폭발해 주변을 불바다로 만든다.', kind: 'aoe', mult: 6.5, range: 5.2, color: '#ffb347' },
        { id: 'tc_flame_lash', name: '플레임 래시', en: 'FLAME LASH', desc: '불길을 두르고 돌진해 지나가는 모든 적을 태운다.', kind: 'dash', mult: 6.7, dist: 5.2, color: '#ff7a2c' },
        { id: 'tc_fireball_barrage', name: '파이어볼 배럴', en: 'FIREBALL BARRAGE', desc: '화염구를 6연발로 퍼붓는다.', kind: 'barrage', mult: 6.4, hits: 6, range: 5.0, color: '#facc15' }
      ],
      assist: { name: '화염 폭격', desc: '교체 등장 시 화염탄을 퍼붓는다.' }
    }),
    mk('thing', {
      role: '중장갑 · 넉백 저항',
      trait: { key: 'rockBody', name: '암석 방어', desc: '넉백 60% 감소, 강공격 피격 시 경직 30% 감소. 강타·특수 중 약공격 슈퍼아머.' },
      specialCd: 360,   /* [Phase 2 근접 개편] 돌진 접근기 쿨 8s→6s */
      mods: { hp: 1.12, atk: 1.05, spd: 0.95 },   /* 이동속도 0.9→0.95 */
      name: '더 씽', en: 'THE THING', title: '바위의 수호자', type: 'POWER', element: '물리', rarity: '영웅',
      desc: '바위 같은 육체로 모든 공격을 버텨내는 수호자. 주먹 한 방이 지면을 울린다.',
      style: 'melee', anim: 'punch', reach: 1.18,   /* 리치 1.1→1.18 */
      colors: { main: '#d97706', accent: '#f59e0b', glow: '#ffb347' },
      base: { hp: 1750, atk: 128, def: 94, spd: 236 },
      light: { name: '바위 주먹', en: 'ROCK FIST', kind: 'melee' },
      heavy: { name: '어스 쿵', en: 'GROUND POUND', kind: 'melee' },
      special: { name: '클로버 돌진', en: 'CLOBBERIN TIME', desc: '돌진해 경로의 적을 강타한다.', kind: 'dash', anim: 'dash', dist: 3.8, range: 2.8, angle: 170 },
      ultimate: { name: '베놈 스매시', en: 'VENOM SMASH', desc: '대지를 갈라 놓는 강력한 내려치기.', kind: 'aoe' },
      ultimates: [
        { id: 'tg_venom_smash', name: '베놈 스매시', en: 'VENOM SMASH', desc: '대지를 갈라 놓는 강력한 내려치기.', kind: 'slam', mult: 6.5, range: 5.2, color: '#ffb347' },
        { id: 'tg_rock_slide', name: '록 슬라이드', en: 'ROCK SLIDE', desc: '암석 몸으로 미끄러지듯 돌진해 적을 짓밟는다.', kind: 'dash', mult: 6.7, dist: 5.0, color: '#f59e0b' },
        { id: 'tg_earthquake', name: '어스퀘이크', en: 'EARTHQUAKE', desc: '주먹으로 대지를 갈라 광역 충격파를 일으킨다.', kind: 'aoe', mult: 6.4, range: 5.4, color: '#ffb347' }
      ],
      assist: { name: '지진 강타', desc: '교체 등장 시 지면을 강타한다.' }
    }),
    mk('wolverine', {
      role: '고속 연타 · 출혈',
      trait: { key: 'bleed', name: '출혈·재생', desc: '적중 시 3초간 초당 대상 최대 HP 0.5% 출혈(지속시간 갱신). 자신은 초당 최대 HP 0.4% 회복.' },
      mods: { hp: 1.0, atk: 1.03, spd: 1.03 },
      name: '울버린', en: 'WOLVERINE', title: '아다만티움 발톱', type: 'SPEED', element: '물리', rarity: '전설',
      desc: '아다만티움 발톱을 지닌 최강의 격투가. 순간적으로 파고들어 연속 베기를 날린다.',
      style: 'melee', anim: 'punch', reach: 1.0,
      colors: { main: '#eab308', accent: '#1d4ed8', glow: '#ffe066' },
      base: { hp: 1320, atk: 146, def: 68, spd: 282 },
      light: { name: '아다만티움 슬래시', en: 'ADAMANTIUM SLASH', kind: 'melee' },
      heavy: { name: '버서커 크로스', en: 'BERSERKER CROSS', kind: 'melee' },
      special: { name: '버서커 대시', en: 'BERSERKER DASH', desc: '광속으로 파고들어 발톱을 난도질한다.', kind: 'dash', anim: 'dash', dist: 4.0, range: 2.0, angle: 130 },
      ultimate: { name: '피닉스 램페이지', en: 'PHOENIX RAMPAGE', desc: '적에게 돌진해 아다만티움 발톱을 퍼붓는다.', kind: 'dash' },
      ultimates: [
        { id: 'wv_phoenix_rampage', name: '피닉스 램페이지', en: 'PHOENIX RAMPAGE', desc: '적에게 돌진해 아다만티움 발톱을 퍼붓는다.', kind: 'dash', mult: 6.5, dist: 4.5, color: '#ffe066' },
        { id: 'wv_adamantium_barrage', name: '아다만티움 배럴', en: 'ADAMANTIUM BARRAGE', desc: '아다만티움 발톱을 7연타로 난도질한다.', kind: 'barrage', mult: 6.5, hits: 7, range: 4.4, color: '#ffe066' },
        { id: 'wv_berserker_nova', name: '버서커 노바', en: 'BERSERKER NOVA', desc: '분노를 폭발시켜 주변을 발톱 폭풍으로 휩쓴다.', kind: 'aoe', mult: 6.3, range: 4.8, color: '#ff5c5c' }
      ],
      assist: { name: '클로우 러시', desc: '교체 등장 시 발톱을 휘두르며 돌진한다.' }
    }),
    mk('cyclops', {
      role: '직선 빔 · 저격',
      trait: { key: 'pierceBeam', name: '관통 빔', desc: '특수기 직선 빔이 방어 경감을 50%만 적용받고 가드 소모가 2배다.' },
      mods: { hp: 1.0, atk: 1.02, spd: 0.97 },
      name: '사이클롭스', en: 'CYCLOPS', title: '루비 빔 사수', type: 'BALANCE', element: '빛', rarity: '영웅',
      desc: '루비 콰츠 안경에서 쏘아내는 강력한 옵틱 빔 사수. 중거리 견제에 최적화되어 있다.',
      style: 'ranged', anim: 'shoot',
      colors: { main: '#dc2626', accent: '#facc15', glow: '#ff5c5c' },
      base: { hp: 1040, atk: 148, def: 56, spd: 258 },
      light: { name: '옵틱 샷', en: 'OPTIC SHOT', kind: 'bolt' },
      heavy: { name: '옵틱 블래스트', en: 'OPTIC BLAST', kind: 'bolt' },
      special: { name: '메가 옵틱 빔', en: 'MEGA OPTIC BEAM', desc: '가장 강력한 옵틱 빔을 전방으로 발사한다.', kind: 'beam', anim: 'beam', range: 10.5 },
      ultimate: { name: '피닉스 포스 빔', en: 'PHOENIX FORCE BEAM', desc: '광활한 루비 빔으로 전장을 가로지른다.', kind: 'beam' },
      ultimates: [
        { id: 'cy_phoenix_beam', name: '피닉스 포스 빔', en: 'PHOENIX FORCE BEAM', desc: '광활한 루비 빔으로 전장을 가로지른다.', kind: 'beam', mult: 6.5, range: 13, color: '#ff5c5c' },
        { id: 'cy_ruby_nova', name: '루비 노바', en: 'RUBY NOVA', desc: '두 눈에서 광폭 에너지를 폭발시켜 주변을 태운다.', kind: 'aoe', mult: 6.4, range: 5.0, color: '#facc15' },
        { id: 'cy_optic_barrage', name: '옵틱 배럴', en: 'OPTIC BARRAGE', desc: '연속 광선을 6연발 발사한다.', kind: 'barrage', mult: 6.4, hits: 6, range: 5.2, color: '#ff5c5c' }
      ],
      assist: { name: '옵틱 서포트', desc: '교체 등장 시 옵틱 빔을 쏜다.' }
    }),
    mk('storm', {
      role: '광역 폭풍 · 이동 방해',
      trait: { key: 'stormSlow', name: '광역 폭풍', desc: '특수기 적중 시 반경 3.5m 내 적의 이동속도를 25% 낮춘다(2초).' },
      mods: { hp: 1.0, atk: 1.0, spd: 0.97 },
      name: '스톰', en: 'STORM', title: '폭풍의 여신', type: 'BALANCE', element: '번개', rarity: '영웅',
      desc: '폭풍과 번개를 다루는 여신. 낙뢰와 폭풍으로 넓은 범위를 공격한다.',
      style: 'ranged', anim: 'shoot',
      colors: { main: '#0ea5e9', accent: '#e2e8f0', glow: '#9fe8ff' },
      base: { hp: 1020, atk: 144, def: 54, spd: 268 },
      light: { name: '라이트닝 볼트', en: 'LIGHTNING BOLT', kind: 'bolt' },
      heavy: { name: '썬더 스트라이크', en: 'THUNDER STRIKE', kind: 'bolt' },
      special: { name: '템페스트', en: 'TEMPEST', desc: '주변에 폭풍 낙뢰를 퍼붓는다.', kind: 'aoe', anim: 'aoe', radius: 4.0 },
      ultimate: { name: '아이 오브 스톰', en: 'EYE OF THE STORM', desc: '거대한 폭풍을 소환해 전장을 휩쓴다.', kind: 'aoe' },
      ultimates: [
        { id: 'st_eye_of_storm', name: '아이 오브 스톰', en: 'EYE OF THE STORM', desc: '거대한 폭풍을 소환해 전장을 휩쓴다.', kind: 'aoe', mult: 6.5, range: 5.2, color: '#9fe8ff' },
        { id: 'st_cyclone_lash', name: '사이클론 래시', en: 'CYCLONE LASH', desc: '폭풍이 되어 돌진해 적을 휘몰아친다.', kind: 'dash', mult: 6.6, dist: 5.0, color: '#e2e8f0' },
        { id: 'st_lightning_barrage', name: '번개 배럴', en: 'LIGHTNING BARRAGE', desc: '하늘에서 번개를 7연속으로 낙하시킨다.', kind: 'barrage', mult: 6.4, hits: 7, range: 5.0, color: '#9fe8ff' }
      ],
      assist: { name: '윈드 커터', desc: '교체 등장 시 회오리를 일으킨다.' }
    }),
    mk('jeangrey', {
      role: '광역 제어 · 투사체 차단',
      trait: { key: 'psionicWard', name: '염동력 장막', desc: '10초마다 반경 3m 내 적 투사체를 지우는 장막이 1초간 펼쳐지고, 특수기 발동 시에도 주변 투사체를 제거한다.' },
      mods: { hp: 1.05, atk: 1.03, spd: 0.95 },
      name: '진 그레이', en: 'JEAN GREY', title: '불사조의 화신', type: 'BALANCE', element: '화염', rarity: '전설',
      desc: '불사조의 힘을 깨운 텔레파시. 염력 폭발과 불사조의 불꽃으로 적을 압도한다.',
      style: 'ranged', anim: 'shoot',
      colors: { main: '#e11d48', accent: '#f97316', glow: '#ffb347' },
      base: { hp: 1060, atk: 152, def: 56, spd: 260 },
      light: { name: '텔레키네틱 샷', en: 'TELEKINETIC SHOT', kind: 'bolt' },
      heavy: { name: '사이오닉 블래스트', en: 'PSIONIC BLAST', kind: 'bolt' },
      special: { name: '사이오닉 버스트', en: 'PSIONIC BURST', desc: '염력 폭발로 주변을 밀쳐낸다.', kind: 'aoe', anim: 'aoe', radius: 3.6 },
      ultimate: { name: '불사조의 화신', en: 'PHOENIX AVATAR', desc: '불사조의 날개를 펼쳐 전장을 불꽃으로 태운다.', kind: 'aoe' },
      ultimates: [
        { id: 'jg_phoenix_avatar', name: '불사조의 화신', en: 'PHOENIX AVATAR', desc: '불사조의 날개를 펼쳐 전장을 불꽃으로 태운다.', kind: 'aoe', mult: 6.5, range: 5.2, color: '#ffb347' },
        { id: 'jg_psionic_lance', name: '사이오닉 랜스', en: 'PSIONIC LANCE', desc: '염동력 창을 일직선으로 사출한다.', kind: 'beam', mult: 6.1, range: 13, color: '#ff5c8a' },
        { id: 'jg_telekinetic_slam', name: '텔레키네틱 슬램', en: 'TELEKINETIC SLAM', desc: '염동력으로 적을 땅에 내리꽂는다.', kind: 'slam', mult: 7.0, range: 4.6, color: '#f97316' }
      ],
      assist: { name: '텔레키네틱 크러시', desc: '교체 등장 시 염력으로 적을 짓누른다.' }
    }),
    mk('spiderman', {
      role: '고기동 · 거미줄 구속',
      trait: { key: 'webBind', name: '거미줄 구속', desc: '특수기 적중 시 0.7초 속박하고, 회피 쿨타임이 30% 짧다.' },
      mods: { hp: 0.98, atk: 1.0, spd: 1.05 },
      name: '스파이더맨', en: 'SPIDER-MAN', title: '거미줄 스윙 히어로', type: 'SPEED', element: '물리', rarity: '영웅',
      desc: '거미줄과 스파이더 센스로 무장한 최고의 민첩성. 가장 빠른 몸놀림으로 적을 농락한다.',
      style: 'melee', anim: 'kick', reach: 1.05,
      colors: { main: '#dc2626', accent: '#1d4ed8', glow: '#ff5c5c' },
      base: { hp: 1120, atk: 148, def: 62, spd: 300 },
      light: { name: '웹 펀치', en: 'WEB PUNCH', kind: 'melee' },
      heavy: { name: '스윙 킥', en: 'SWING KICK', kind: 'melee' },
      special: { name: '웹 스윙 대시', en: 'WEB SWING DASH', desc: '거미줄을 타고 단숨에 파고들어 강하게 걷어찬다.', kind: 'dash', anim: 'dash', dist: 4.2, range: 2.2, angle: 130 },
      ultimate: { name: '스파이더 스톰', en: 'SPIDER STORM', desc: '거미줄로 적을 묶고 폭풍 같은 연타를 퍼붓는다.', kind: 'dash' },
      ultimates: [
        { id: 'sm_spider_storm', name: '스파이더 스톰', en: 'SPIDER STORM', desc: '거미줄로 적을 묶고 폭풍 같은 연타를 퍼붓는다.', kind: 'dash', mult: 6.5, dist: 4.5, color: '#ff5c5c' },
        { id: 'sm_web_slam', name: '웹 슬램', en: 'WEB SLAM', desc: '거미줄로 끌어내려 대지에 내리친다.', kind: 'slam', mult: 7.0, range: 4.4, color: '#1d4ed8' },
        { id: 'sm_web_barrage', name: '웹 배럴', en: 'WEB BARRAGE', desc: '거미줄 펀치를 6연타 퍼붓는다.', kind: 'barrage', mult: 6.3, hits: 6, range: 4.8, color: '#ffe066' }
      ],
      assist: { name: '웹 샷', desc: '교체 등장 시 거미줄을 발사해 적을 끌어온다.' }
    })
  ];

  const HERO_MAP = {};
  HEROES.forEach(function (h) { HERO_MAP[h.id] = h; });

  /* ---------------- 경기장 4종 ---------------- */
  const ARENAS = [
    { id: 'neo',    name: 'NEO CITY',         ko: '네오 시티',       desc: '네온이 번쩍이는 미래형 도시의 밤. 빗줄기와 홀로그램이 전장을 감싼다.', bgm: 'bgm_fight_suno', sky: 0x050a1c, fog: 0x0a1430, floor: 0x0c1428, accent: '#3df2ff', accent2: '#ff3df2', radius: 9.5, camRadius: 11.4 },
    { id: 'titan',  name: 'TITAN COLOSSEUM',  ko: '타이탄 콜로세움', desc: '거대한 고대 결투장. 횃불과 석주가 서 있는 모래 원형 경기장.', bgm: 'bgm_titan_suno', sky: 0x1a1226, fog: 0x241a30, floor: 0x6b5a44, accent: '#ffb347', accent2: '#ff5a3c', radius: 9.5, camRadius: 10.4 },
    { id: 'hell',   name: 'HELL ARENA',       ko: '헬 아레나',       desc: '용암이 흐르는 화산 지대. 검붉은 재와 화염이 솟구친다.', bgm: 'bgm_hell_suno', sky: 0x120404, fog: 0x2a0806, floor: 0x1c0d0a, accent: '#ff4a1c', accent2: '#ffbe3c', radius: 9.5, camRadius: 10.0 },
    { id: 'infinity', name: 'INFINITY ZONE',  ko: '인피니티 존',     desc: '별과 성운이 흐르는 우주 전투장. 부유하는 에너지 고리가 회전한다.', bgm: 'bgm_infinity_suno', sky: 0x080320, fog: 0x140a3a, floor: 0x161042, accent: '#9a6bff', accent2: '#3df2ff', radius: 9.5, camRadius: 12.0 }
  ];
  const ARENA_MAP = {};
  ARENAS.forEach(function (a) { ARENA_MAP[a.id] = a; });

  /* ---------------- 저장 키 (기존 HEROES 와 완전 분리) ---------------- */
  const STORE_PREFIX = 'fight_heroes_v1_';
  const STORE_KEYS = {
    settings: STORE_PREFIX + 'settings',
    stats: STORE_PREFIX + 'stats',
    last: STORE_PREFIX + 'last',
    seen: STORE_PREFIX + 'seen'
  };

  const DEFAULT_SETTINGS = {
    difficulty: 'NORMAL', rounds: 3, quality: 'HIGH', bgm: 0.55, sfx: 0.8, announcer: true, shadows: true, shake: true
  };

  // 필살기 종류 메타(연출·판정 유형)
  const ULT_KINDS = {
    beam: { ko: '관통 빔', en: 'BEAM' }, aoe: { ko: '광역 폭발', en: 'AOE' },
    dash: { ko: '돌진 강타', en: 'DASH' }, slam: { ko: '대지 강타', en: 'SLAM' }, barrage: { ko: '연속 난타', en: 'BARRAGE' }
  };
  function ultList(hero) { return (hero && hero.ultimates && hero.ultimates.length) ? hero.ultimates : (hero && hero.ultimate ? [hero.ultimate] : []); }

  FH.DATA = {
    TYPES: TYPES, COMBAT: COMBAT, AI_DIFF: AI_DIFF, ULT_KINDS: ULT_KINDS, ultList: ultList,
    HEROES: HEROES, HERO_MAP: HERO_MAP, ARENAS: ARENAS, ARENA_MAP: ARENA_MAP,
    STORE_PREFIX: STORE_PREFIX, STORE_KEYS: STORE_KEYS, DEFAULT_SETTINGS: DEFAULT_SETTINGS
  };
})(window);
