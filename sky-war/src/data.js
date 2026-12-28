/* HEROES: SKY WAR — data.js : 기체 5종(필살기 3종) · 적 15종 · 200스테이지(20전선 × 10 · 5구간) · 테마 · 스토리 5편 */
(function () {
  'use strict';
  var SW = window.SW;

  /* ============================================================
   *  플레이어 기체 5종 (오리지널 코드네임 — 상표/저작권 침해 없음)
   *  필살기 3종 — 세 버튼의 역할을 완전히 분리한다.
   *   · [0] 전술(TAC, 쿨다운): 전술 EMP(적탄 전체 소거 + 적 사격 봉쇄) + 슬로우 모션 + 정밀 유도 미사일 일제 사격
   *   · [1] 지원(SUP, 쿨다운): 드론 편대 4기 소환(지속 편대 사격) + HULL 일부 회복 + 방어막 전개
   *   · [2] 초필살기 오버드라이브(ULT, 게이지 100%): 기체별 시그니처 대형 궁극기 (5% 초레어 3D 시네마틱 유지)
   * ============================================================ */
  SW.SHIPS = [
    {
      id: 'arc', code: 'ARC-01', alias: '', name: '아크 스트라이커', role: '에너지 빔 · 유도 미사일',
      model: 'arc', color: '#ff4b3e', accent: '#ffc24a', glow: '#7fe9ff',
      hp: 100, speed: 62, fireEvery: 0.11, startMissiles: 1, startShield: 0,
      stats: { atk: 4, rate: 3, hull: 3, spd: 4, ult: 4 },
      mainName: '트윈 펄스 캐논', subName: '스마트 마이크로 미사일', ultName: '오버드라이브 비전',
      desc: '균형형 선도기. 빠른 에너지 펄스와 유도 미사일로 모든 전선에 대응한다.',
      ultDesc: '2.8초간 화면을 가로지르는 초대형 궤도 레이저가 좌우로 스윕한다. 닿는 적과 적탄을 모두 소거한다.',
      specials: [
        { slot: 1, role: 'TAC', kind: 'tac_emp', name: '전술 EMP · 프리시전 살보', cd: 9, color: '#ffc24a', desc: '전술 EMP로 적탄을 전부 소거하고 적 사격을 봉쇄, 1.4초 슬로우 모션. 10발의 정밀 유도 미사일이 적을 추격한다.' },
        { slot: 2, role: 'SUP', kind: 'sup_drone', name: '지원 편대 · 스트라이크 윙', cd: 14, color: '#7dff8a', desc: '스트라이크 편대기 4기를 9초간 소환해 편대 사격한다. HULL +20 · 방어막 +1.' }
      ],
      unlock: {}, unlockText: '기본 지급'
    },
    {
      id: 'aegis', code: 'AEGIS-02', alias: '', name: '이지스 실드윙', role: '원형 방패 탄막 · 방어막',
      model: 'aegis', color: '#3d7dff', accent: '#d9e3f2', glow: '#7fe0ff',
      hp: 115, speed: 56, fireEvery: 0.13, startMissiles: 0, startShield: 1,
      stats: { atk: 3, rate: 2, hull: 4, spd: 3, ult: 4 },
      mainName: '실드 디스크 팬', subName: '리턴 실드', ultName: '이지스 노바',
      desc: '원형 실드를 부채꼴로 발사한다. 방어막이 적탄을 소거하고 한 번의 피격을 막는다.',
      ultDesc: '3중 확산 방패 충격파 + 2.4초간 전화면 플라즈마 폭격. 4.4초간 무적 방어막.',
      specials: [
        { slot: 1, role: 'TAC', kind: 'tac_emp', name: '전술 EMP · 디스크 살보', cd: 10, color: '#7fe0ff', desc: '전술 EMP로 적탄을 전부 소거하고 적 사격을 2초 봉쇄, 1.4초 슬로우 모션. 8발의 유도 실드 디스크가 적을 추격한다.' },
        { slot: 2, role: 'SUP', kind: 'sup_drone', name: '지원 편대 · 이지스 가디언', cd: 15, color: '#9feaff', desc: '가디언 드론 4기를 9초간 소환해 편대 사격한다. HULL +25 · 방어막 +1 · 3초 가디언 필드.' }
      ],
      unlock: { stage: 0, score: 15000 }, unlockText: 'STAGE 01 클리어 또는 누적 15,000점'
    },
    {
      id: 'storm', code: 'STORM-03', alias: 'MJOLNIR-X', name: '스톰 브레이커', role: '연쇄 번개 · 광역',
      model: 'storm', color: '#cfd8e4', accent: '#ffcc4d', glow: '#8ff0ff',
      hp: 95, speed: 60, fireEvery: 0.17, startMissiles: 0, startShield: 0,
      stats: { atk: 5, rate: 2, hull: 2, spd: 3, ult: 5 },
      mainName: '아크 해머 캐논', subName: '체인 썬더', ultName: '묠니르 폭풍',
      desc: '느리지만 무거운 번개탄이 적을 관통해 주변 적에게 연쇄 번개를 튕긴다.',
      ultDesc: '2.8초간 적과 보스를 추격하는 22연속 연쇄 낙뢰 폭풍을 내리꽂는다.',
      specials: [
        { slot: 1, role: 'TAC', kind: 'tac_emp', name: '전술 EMP · 체인 살보', cd: 9, color: '#8ff0ff', desc: '전술 EMP로 적탄을 전부 소거하고 적 사격을 2.2초 봉쇄, 1.4초 슬로우 모션. 8발의 유도 번개가 연쇄로 튕긴다.' },
        { slot: 2, role: 'SUP', kind: 'sup_drone', name: '지원 편대 · 테슬라 드론', cd: 16, color: '#c8fbff', desc: '테슬라 드론 4기를 8초간 소환해 연쇄 번개를 쏜다. HULL +18 · 방어막 +1.' }
      ],
      unlock: { stage: 1, score: 45000 }, unlockText: 'STAGE 02 클리어 또는 누적 45,000점'
    },
    {
      id: 'vibra', code: 'VIBRA-04', alias: '', name: '팬서 인터셉터', role: '고속 연사 · 충격파',
      model: 'vibra', color: '#8a5cff', accent: '#39f3c8', glow: '#b06bff',
      hp: 90, speed: 72, fireEvery: 0.062, startMissiles: 0, startShield: 0,
      stats: { atk: 3, rate: 5, hull: 2, spd: 5, ult: 4 },
      mainName: '비브라늄 게틀링', subName: '소닉 쇼크웨이브', ultName: '팬서 러시',
      desc: '최고 속도의 스텔스 기체. 가공할 연사력과 주기적인 충격파로 적탄을 쓸어낸다.',
      ultDesc: '3.2초간 시간이 느려지고 초고속 분신이 적을 연쇄 참격한다. 연사 속도 2배.',
      specials: [
        { slot: 1, role: 'TAC', kind: 'tac_emp', name: '전술 EMP · 소닉 살보', cd: 8, color: '#39f3c8', desc: '전술 EMP로 적탄을 전부 소거하고 적 사격을 봉쇄, 1.9초 슬로우 모션. 12발의 유도 소닉 다트가 적을 추격한다.' },
        { slot: 2, role: 'SUP', kind: 'sup_drone', name: '지원 편대 · 팬텀 드론', cd: 14, color: '#b06bff', desc: '팬텀 드론 4기를 8초간 소환해 고속 편대 사격한다. HULL +18 · 방어막 +1.' }
      ],
      unlock: { stage: 2, score: 90000 }, unlockText: 'STAGE 03 클리어 또는 누적 90,000점'
    },
    {
      id: 'titan', code: 'TITAN-05', alias: '', name: '타이탄 헤비', role: '광역 충격파 · 중장갑 파괴',
      model: 'titan', color: '#6d8a4e', accent: '#e8b23a', glow: '#ffb347',
      hp: 135, speed: 52, fireEvery: 0.21, startMissiles: 0, startShield: 0,
      stats: { atk: 5, rate: 1, hull: 5, spd: 2, ult: 5 },
      mainName: '헤비 모탈 캐논', subName: '트윈 로켓 포드', ultName: '타이탄 브레이커',
      desc: '중장갑 돌격함. 포탄이 폭발해 주변까지 피해를 주며 중장갑·보스에게 추가 피해를 준다.',
      ultDesc: '방어막을 두르고 3연속 중력파 충격으로 적을 끌어당겨 파괴한다. 중장갑에 1.6배.',
      specials: [
        { slot: 1, role: 'TAC', kind: 'tac_emp', name: '전술 EMP · 중포 살보', cd: 11, color: '#ffb347', desc: '전술 EMP로 적탄을 전부 소거하고 적 사격을 봉쇄, 1.2초 슬로우 모션. 6발의 중형 유도 로켓이 폭발한다.' },
        { slot: 2, role: 'SUP', kind: 'sup_drone', name: '지원 편대 · 리페어 크루저', cd: 16, color: '#ffd27a', desc: '리페어 드론 4기를 10초간 소환해 중화기 편대 사격한다. HULL +30 · 방어막 +1 · 2.5초 피해 65% 감소.' }
      ],
      unlock: { stage: 3, score: 160000 }, unlockText: 'STAGE 04 클리어 또는 누적 160,000점'
    }
  ];
  SW.shipById = function (id) {
    for (var i = 0; i < SW.SHIPS.length; i++) if (SW.SHIPS[i].id === id) return SW.SHIPS[i];
    return SW.SHIPS[0];
  };

  /* ============================================================
   *  적 유닛 15종 (전선별 3종)
   *  shape: arrow | wing | block | obelisk | ring | needle | orb
   *
   *  [v0.8.0 테마 HP 정규화] 200스테이지에서 5개 테마가 4차 원정으로 순환할 때
   *  테마마다 기본 HP 가 달라(EHP/기 15.5 / 28 / 24 / 35 / 50) 5테마 전선(41~50, 91~100,
   *  141~150, 191~200)마다 난이도가 3.2배씩 치솟던 계단을 제거했다.
   *  테마 0(METRO) 의 EHP/기 기준(≈15.5)으로 테마 1~4 의 기본 HP 를 정규화해
   *  스테이지 HP 배율(hpMul) 하나로 1~200 전 구간이 매끄럽게 오르도록 했다.
   *  (테마별 개성 — 탄속·사격 패턴·기동·유도탄 — 은 그대로 유지)
   * ============================================================ */
  SW.ENEMIES = {
    /* --- 전선 1 : METRO SKYLINE (VEX 침공 편대) --- */
    vex_dart: {
      name: 'VEX 다트', hp: 11, r: 1.6, score: 120, speed: 15, shape: 'arrow', size: 1.0,
      color: '#ff5a3c', accent: '#ffd166', glow: '#ff9d4d', drop: 0.05,
      fire: { every: 2.6, k: 'fwd', speed: 27, dmg: 9, r: 0.55, color: '#ff8a4d' }
    },
    vex_wasp: {
      name: 'VEX 와스프', hp: 20, r: 1.9, score: 180, speed: 11, shape: 'wing', size: 1.05,
      color: '#b6ff4a', accent: '#2c3a16', glow: '#e9ff7a', drop: 0.08,
      fire: { every: 2.0, k: 'fan', n: 3, arc: 20, speed: 24, dmg: 9, r: 0.55, color: '#ffe14a' }
    },
    hive_carrier: {
      name: '하이브 캐리어', hp: 85, r: 3.4, score: 600, speed: 6, shape: 'block', size: 1.6,
      color: '#7b4fa8', accent: '#c07bff', glow: '#c07bff', drop: 0.6,
      fire: { every: 2.8, k: 'ring', n: 10, speed: 18, dmg: 10, r: 0.6, color: '#c07bff' }
    },

    /* --- 전선 2 : VERDANT VALLEY (돌격 군단) — HP 정규화 ×0.55 --- */
    raptor: {
      name: '랩터 윙', hp: 12, r: 1.7, score: 150, speed: 16, shape: 'arrow', size: 1.05,
      color: '#3fd08a', accent: '#0f3b28', glow: '#8dffbf', drop: 0.06,
      fire: { every: 2.8, k: 'aim', n: 1, speed: 30, dmg: 10, r: 0.55, color: '#b6ff6a' }
    },
    totem_turret: {
      name: '토템 터렛', hp: 25, r: 2.6, score: 280, speed: 12, shape: 'obelisk', size: 1.25,
      color: '#8fd16a', accent: '#e0b24a', glow: '#d6ff6a', drop: 0.12,
      fire: { every: 0.17, k: 'spiral', arms: 1, spin: 0.62, speed: 21, dmg: 10, r: 0.6, color: '#b6ff6a' }
    },
    brute_glider: {
      name: '브루트 글라이더', hp: 61, r: 3.6, score: 700, speed: 6, shape: 'block', size: 1.75,
      color: '#6f7a3f', accent: '#ffb14a', glow: '#ffb14a', drop: 0.55, armor: true,
      fire: { every: 2.2, k: 'fan', n: 5, arc: 54, speed: 22, dmg: 11, r: 0.65, color: '#ffb14a' }
    },

    /* --- 전선 3 : ORBITAL FORTRESS (드론 함대) — HP 정규화 ×0.65 --- */
    sentinel: {
      name: '센티널 드론', hp: 10, r: 1.6, score: 140, speed: 14, shape: 'ring', size: 1.0,
      color: '#3d7d9c', accent: '#7fd8ff', glow: '#7fd8ff', drop: 0.06,
      fire: { every: 2.2, k: 'fan', n: 2, arc: 10, speed: 29, dmg: 10, r: 0.55, color: '#7fd8ff' }
    },
    arc_lancer: {
      name: '아크 랜서', hp: 18, r: 1.8, score: 220, speed: 13, shape: 'needle', size: 1.1,
      color: '#a8324f', accent: '#ff6b8a', glow: '#ff5c8a', drop: 0.1,
      fire: { every: 1.9, k: 'aim', n: 1, speed: 46, dmg: 12, r: 0.5, color: '#ff5c8a', shape: 'lance' }
    },
    omega_relay: {
      name: '오메가 릴레이', hp: 59, r: 3.2, score: 650, speed: 6, shape: 'orb', size: 1.6,
      color: '#8a6a1e', accent: '#ffd24a', glow: '#ffd24a', drop: 0.6,
      fire: { every: 2.6, k: 'ring', n: 12, speed: 19, dmg: 10, r: 0.6, color: '#ffd24a' }
    },

    /* --- 전선 4 : AETHER TEMPLE (발키리·서리 함대) — HP 정규화 ×0.44 --- */
    frost_valkyrie: {
      name: '프로스트 발키리', hp: 13, r: 1.8, score: 200, speed: 13, shape: 'wing', size: 1.1,
      color: '#5a8fb8', accent: '#e8f6ff', glow: '#9fe6ff', drop: 0.08,
      fire: { every: 2.0, k: 'fan', n: 5, arc: 44, speed: 23, dmg: 10, r: 0.55, color: '#9fe6ff' }
    },
    rune_warden: {
      name: '룬 워든', hp: 26, r: 2.4, score: 320, speed: 8, shape: 'obelisk', size: 1.3,
      color: '#6a5a9c', accent: '#c8a6ff', glow: '#c8a6ff', drop: 0.45, armor: true,
      fire: { every: 2.8, k: 'orb', n: 2, speed: 14, dmg: 12, r: 0.8, color: '#c8a6ff', homing: 0.8 }
    },
    dawn_spear: {
      name: '던 스피어', hp: 16, r: 1.9, score: 260, speed: 15, shape: 'needle', size: 1.15,
      color: '#b89040', accent: '#ffe2a0', glow: '#ffe2a0', drop: 0.1,
      fire: { every: 2.1, k: 'fan', n: 3, arc: 16, speed: 31, dmg: 11, r: 0.55, color: '#ffe2a0' }
    },

    /* --- 전선 5 : INFINITY FRONT (타이탄 전함 호위) — HP 정규화 ×0.30 --- */
    void_wraith: {
      name: '보이드 레이스', hp: 13, r: 1.9, score: 260, speed: 14, shape: 'wing', size: 1.15,
      color: '#4a2f7a', accent: '#d18aff', glow: '#d18aff', drop: 0.08,
      fire: { every: 1.8, k: 'fan', n: 4, arc: 42, speed: 25, dmg: 11, r: 0.55, color: '#d18aff' }
    },
    colossus: {
      name: '콜로서스 터렛', hp: 42, r: 3.8, score: 800, speed: 6, shape: 'block', size: 1.9,
      color: '#5e5340', accent: '#ffd24a', glow: '#ffd24a', drop: 0.6, armor: true,
      fire: { every: 2.1, k: 'ring', n: 14, speed: 20, dmg: 11, r: 0.65, color: '#ffd24a' }
    },
    void_wing: {
      name: '보이드 윙', hp: 18, r: 2.2, score: 360, speed: 11, shape: 'orb', size: 1.4,
      color: '#7a5a20', accent: '#ffcf5a', glow: '#ffcf5a', drop: 0.25,
      fire: { every: 2.5, k: 'orb', n: 2, speed: 15, dmg: 12, r: 0.8, color: '#ffcf5a', homing: 0.75 }
    }
  };

  /* ============================================================
   *  보스 공격 패턴 헬퍼
   * ============================================================ */
  function atk(o) { o.cd = o.cd != null ? o.cd : 0.7; return o; }
  var A = {
    fan: function (n, arc, speed, dmg, r, color, interval, dur) {
      return atk({ k: 'fan', n: n, arc: arc, speed: speed, dmg: dmg, r: r, color: color, interval: interval, dur: dur });
    },
    ring: function (n, speed, dmg, r, color, interval, dur, rot) {
      return atk({ k: 'ring', n: n, speed: speed, dmg: dmg, r: r, color: color, interval: interval, dur: dur, rot: rot || 12 });
    },
    spiral: function (arms, spin, speed, dmg, r, color, interval, dur) {
      return atk({ k: 'spiral', arms: arms, spin: spin, speed: speed, dmg: dmg, r: r, color: color, interval: interval, dur: dur });
    },
    aimRapid: function (n, spread, speed, dmg, r, color, interval, dur) {
      return atk({ k: 'aimRapid', n: n, spread: spread, speed: speed, dmg: dmg, r: r, color: color, interval: interval, dur: dur });
    },
    wall: function (speed, gap, dmg, r, color, interval, dur) {
      return atk({ k: 'wall', speed: speed, gap: gap, dmg: dmg, r: r, color: color, interval: interval, dur: dur });
    },
    orbs: function (n, speed, homing, dmg, r, color, interval, dur) {
      return atk({ k: 'orbs', n: n, speed: speed, homing: homing, dmg: dmg, r: r, color: color, interval: interval, dur: dur });
    },
    beam: function (a0, a1, w, dmg, tele, fire, cd) {
      return atk({ k: 'beam', a0: a0, a1: a1, w: w, dmg: dmg, tele: tele, fire: fire, dur: tele + fire, cd: cd });
    },
    summon: function (e, n, dur) {
      return atk({ k: 'summon', e: e, n: n, dur: dur || 0.9, cd: 0.6 });
    },
    /* [v0.8.0] 트윈 터렛 — 보스 좌우 포탑에서 플레이어를 향해 두 줄기 동시 사격 */
    twin: function (n, spread, offset, speed, dmg, r, color, interval, dur) {
      return atk({ k: 'twin', n: n, spread: spread, offset: offset, speed: speed, dmg: dmg, r: r, color: color, interval: interval, dur: dur });
    },
    /* [v0.8.0] 미사일 포드 — 좌우 포드에서 곡사로 발사되는 유도 미사일 */
    missiles: function (n, speed, homing, dmg, r, color, interval, dur, offset) {
      return atk({ k: 'missiles', n: n, speed: speed, homing: homing, dmg: dmg, r: r, color: color, interval: interval, dur: dur, offset: offset == null ? 7 : offset });
    }
  };

  /* ============================================================
   *  5개 테마 전선 기본형 — 200스테이지(20전선 = 5테마 × 4차 원정) 생성기의 원본 데이터
   * ============================================================ */
  var CHAPTERS = [
    {
      idx: 0, code: 'METRO SKYLINE', name: '메트로 상공', tag: '외계 침공 편대 — VEX RAID', theme: 0,
      bgm: 'Sky War — Metro Overdrive (오케스트라 메탈)', clearBonus: 5000,
      roles: { a: 'vex_dart', b: 'vex_wasp', c: 'hive_carrier' },
      names: ['메트로 외곽', '한강 상공', '고층 빌딩가', '도심 고가', '환승역 상공', '강변 공업지대', '항만 상공', '외곽 방공선', '도심 중심가', '메트로 상공'],
      midBoss: { code: 'HIVE WARDEN VEX-02', name: '하이브 워든', short: '하이브 워든' },
      guardBoss: { code: 'VEX GUARDIAN', name: 'VEX 가디언', short: 'VEX 가디언' },
      waves: [
        [1.2, 'v', 'a', 5], [3.6, 'sine', 'a', 5, { delay: 0.24 }], [6.0, 'line', 'b', 3], [8.4, 'stream', 'a', 6, { gap: 0.26 }],
        [10.8, 'v', 'a', 7], [12.6, 'hover', 'b', 3, { y: 30 }], [15.0, 'side', 'a', 6], [17.4, 'stream', 'b', 4, { gap: 0.45 }],
        [19.8, 'v', 'a', 7], [21.6, 'hover', 'c', 1, { y: 33, hold: 9 }], [23.6, 'sine', 'b', 4, { delay: 0.32 }],
        [25.8, 'line', 'a', 7], [28.0, 'hover', 'b', 4, { y: 28 }], [30.2, 'stream', 'a', 8, { gap: 0.2 }],
        [32.4, 'hover', 'c', 2, { y: 32, hold: 8 }], [35.0, 'v', 'a', 9], [37.2, 'stream', 'b', 5, { gap: 0.36 }]
      ],
      extras: [['v', 'a', 6], ['side', 'a', 6], ['sine', 'b', 3, { delay: 0.3 }], ['stream', 'a', 7, { gap: 0.2 }], ['hover', 'c', 1, { y: 32, hold: 8 }]],
      boss: {
        code: 'HIVE MOTHERSHIP VEX-01', name: '하이브 마더십 VEX-01', short: '하이브 마더십', hp: 5000, rx: 13, ry: 6.5, r: 11, score: 15000,
        attacks: [
          A.fan(5, 46, 22, 10, 0.6, '#ff7a45', 0.75, 4.2),
          A.summon('vex_dart', 4, 0.9),
          A.ring(12, 19, 10, 0.6, '#c07bff', 1.05, 4.0, 15),
          A.aimRapid(2, 8, 30, 9, 0.5, '#ffd166', 0.16, 2.6)
        ],
        attacks2: [
          A.spiral(2, 2.6, 20, 10, 0.6, '#ff7a45', 0.075, 4.5),
          A.ring(16, 20, 10, 0.6, '#c07bff', 0.9, 4.0, 13),
          A.fan(7, 64, 24, 10, 0.6, '#ffd166', 0.6, 4.0),
          A.summon('vex_wasp', 3, 0.8),
          A.aimRapid(3, 10, 32, 9, 0.5, '#ff5a3c', 0.14, 2.4)
        ]
      }
    },
    {
      idx: 1, code: 'VERDANT VALLEY', name: '정글 요새 계곡', tag: '돌격 군단 — BRUTE LEGION', theme: 1,
      bgm: 'Sky War — Verdant Siege (일렉트로닉 메탈)', clearBonus: 6500,
      roles: { a: 'raptor', b: 'totem_turret', c: 'brute_glider' },
      names: ['계곡 입구', '협곡 협로', '고목림 상공', '폭포 지대', '고대 토템 유적', '안개 늪지', '절벽 요새', '계곡 깊숙이', '요새 성채', '정글 요새 계곡'],
      midBoss: { code: 'BRUTE CAPTAIN', name: '브루트 캡틴', short: '브루트 캡틴' },
      guardBoss: { code: 'JUNGLE SENTINEL', name: '정글 센티넬', short: '정글 센티넬' },
      waves: [
        [1.2, 'v', 'a', 5], [3.4, 'stream', 'a', 6, { gap: 0.24 }], [5.6, 'hover', 'b', 2, { y: 31 }], [8.0, 'line', 'a', 6],
        [10.2, 'side', 'a', 6], [12.2, 'hover', 'c', 1, { y: 32 }], [14.4, 'dive', 'a', 5, { gap: 0.22 }],
        [16.8, 'hover', 'b', 3, { y: 29 }], [19.2, 'v', 'a', 7], [21.2, 'dive', 'a', 5, { gap: 0.2 }],
        [23.2, 'hover', 'c', 1, { y: 32 }], [25.2, 'stream', 'a', 8, { gap: 0.18 }], [27.6, 'hover', 'b', 3, { y: 28 }],
        [29.8, 'side', 'a', 7], [31.8, 'dive', 'a', 6, { gap: 0.18 }], [33.8, 'hover', 'c', 2, { y: 31 }],
        [36.0, 'v', 'a', 9], [38.2, 'stream', 'a', 8, { gap: 0.16 }]
      ],
      extras: [['dive', 'a', 6, { gap: 0.18 }], ['hover', 'b', 2, { y: 30 }], ['v', 'a', 6], ['stream', 'a', 8, { gap: 0.16 }], ['hover', 'c', 1, { y: 31 }]],
      boss: {
        code: 'IRONMAUL WARLORD', name: '아이언몰 워로드', short: '아이언몰 워로드', hp: 5700, rx: 13, ry: 6.8, r: 11, score: 21000,
        attacks: [
          A.wall(21, 3.0, 11, 0.65, '#ffb14a', 1.35, 4.2),
          A.fan(7, 60, 23, 11, 0.65, '#b6ff6a', 0.65, 4.0),
          A.aimRapid(3, 12, 32, 10, 0.55, '#ff8a3c', 0.15, 2.6),
          A.summon('raptor', 4, 0.9)
        ],
        attacks2: [
          A.ring(16, 21, 11, 0.65, '#b6ff6a', 0.85, 4.2, 14),
          A.spiral(2, -2.9, 21, 11, 0.65, '#ffb14a', 0.07, 4.2),
          A.wall(23, 2.8, 11, 0.65, '#ff8a3c', 1.15, 4.2),
          A.fan(9, 72, 24, 11, 0.65, '#ffd166', 0.55, 3.8),
          A.summon('raptor', 5, 0.8)
        ]
      }
    },
    {
      idx: 2, code: 'ORBITAL FORTRESS', name: '궤도 요새', tag: '드론 함대 — DRONE ARMADA', theme: 2,
      bgm: 'Sky War — Orbital Siege (묵직한 오케스트라)', clearBonus: 8000,
      roles: { a: 'sentinel', b: 'arc_lancer', c: 'omega_relay' },
      names: ['궤도 외곽', '위성 궤도', '태양광 패널 벨트', '정박 도크', '통신 중계 위성', '요새 외벽', '방어 고리', '내부 격납고', '코어 접근로', '궤도 요새'],
      midBoss: { code: 'OMEGA OBSERVER', name: '오메가 옵저버', short: '오메가 옵저버' },
      guardBoss: { code: 'DRONE COMMANDER', name: '드론 커맨더', short: '드론 커맨더' },
      waves: [
        [1.2, 'v', 'a', 6], [3.4, 'line', 'b', 3], [5.6, 'sine', 'a', 6, { delay: 0.2 }], [8.0, 'stream', 'b', 5, { gap: 0.4 }],
        [10.2, 'hover', 'c', 1, { y: 32 }], [12.4, 'side', 'a', 7], [14.6, 'line', 'b', 4], [16.8, 'v', 'a', 8],
        [18.8, 'hover', 'c', 1, { y: 30 }], [20.8, 'stream', 'a', 9, { gap: 0.18 }], [23.0, 'sine', 'b', 5, { delay: 0.3 }],
        [25.2, 'hover', 'c', 2, { y: 32 }], [27.4, 'side', 'a', 8], [29.6, 'line', 'b', 5], [31.8, 'stream', 'a', 9, { gap: 0.16 }],
        [34.0, 'hover', 'c', 2, { y: 30 }], [36.2, 'v', 'a', 9], [38.4, 'line', 'b', 5]
      ],
      extras: [['line', 'b', 4], ['sine', 'a', 6, { delay: 0.2 }], ['side', 'a', 7], ['stream', 'b', 4, { gap: 0.35 }], ['hover', 'c', 1, { y: 31 }]],
      boss: {
        code: 'OMEGA CORE', name: '오메가 코어', short: '오메가 코어', hp: 6300, rx: 11, ry: 9, r: 10, score: 28000,
        attacks: [
          A.ring(16, 20, 11, 0.65, '#7fd8ff', 0.95, 4.2, 12),
          A.beam(38, -38, 2.4, 16, 1.0, 1.9, 0.9),
          A.orbs(2, 13, 0.75, 12, 0.85, '#ffd24a', 1.5, 4.0),
          A.aimRapid(4, 14, 30, 10, 0.55, '#ff6b8a', 0.15, 2.8)
        ],
        attacks2: [
          A.spiral(3, 3.1, 21, 11, 0.65, '#7fd8ff', 0.07, 4.6),
          A.ring(20, 22, 11, 0.65, '#ff6b8a', 0.8, 4.2, 11),
          A.beam(-42, 42, 2.6, 18, 0.9, 2.0, 0.8),
          A.summon('arc_lancer', 3, 0.9),
          A.wall(24, 3.0, 11, 0.65, '#ffd24a', 1.2, 4.0)
        ]
      }
    },
    {
      idx: 3, code: 'AETHER TEMPLE', name: '천공 신전', tag: '발키리·서리 함대 — FROST VALKYRIE', theme: 3,
      bgm: 'Sky War — Aether Storm (오케스트라 합창 메탈)', clearBonus: 10000,
      roles: { a: 'frost_valkyrie', b: 'rune_warden', c: 'dawn_spear' },
      names: ['구름 계단', '천공 회랑', '폭풍 구역', '번개 탑', '빛의 신전 입구', '오로라 정원', '서리 성소', '대신전 뜰', '천공 제단', '천공 신전'],
      midBoss: { code: 'FROST HIGH PRIEST', name: '프로스트 하이프리스트', short: '프로스트 하이프리스트' },
      guardBoss: { code: 'VALKYRIE CAPTAIN', name: '발키리 캡틴', short: '발키리 캡틴' },
      waves: [
        [1.2, 'v', 'a', 5], [3.4, 'sine', 'a', 6, { delay: 0.22 }], [5.6, 'hover', 'b', 2, { y: 31 }], [8.0, 'dive', 'c', 4, { gap: 0.26 }],
        [10.2, 'line', 'a', 6], [12.4, 'hover', 'b', 2, { y: 29 }], [14.6, 'side', 'a', 6], [16.8, 'dive', 'c', 5, { gap: 0.22 }],
        [19.0, 'v', 'a', 8], [21.2, 'hover', 'b', 3, { y: 31 }], [23.4, 'stream', 'a', 8, { gap: 0.18 }], [25.6, 'dive', 'c', 5, { gap: 0.2 }],
        [27.8, 'hover', 'b', 3, { y: 28 }], [30.0, 'line', 'a', 8], [32.2, 'stream', 'c', 6, { gap: 0.35 }], [34.4, 'hover', 'b', 4, { y: 30 }],
        [36.6, 'v', 'a', 9], [38.8, 'dive', 'c', 6, { gap: 0.18 }]
      ],
      extras: [['dive', 'c', 4, { gap: 0.22 }], ['hover', 'b', 2, { y: 30 }], ['v', 'a', 6], ['sine', 'a', 6, { delay: 0.2 }], ['stream', 'c', 4, { gap: 0.32 }]],
      boss: {
        code: 'AETHER GENERAL FROST', name: '천공 장군 프로스트', short: '천공 장군 프로스트', hp: 6700, rx: 13, ry: 7.2, r: 11, score: 36000,
        attacks: [
          A.orbs(3, 14, 0.8, 12, 0.9, '#c8a6ff', 1.5, 4.2),
          A.fan(7, 58, 24, 11, 0.6, '#9fe6ff', 0.6, 4.2),
          A.ring(18, 21, 11, 0.65, '#bfe9ff', 0.85, 4.2, 14),
          A.summon('frost_valkyrie', 3, 0.9)
        ],
        attacks2: [
          A.spiral(3, -3.3, 22, 11, 0.65, '#bfe9ff', 0.065, 4.8),
          A.beam(44, -44, 2.6, 17, 0.9, 2.0, 0.8),
          A.orbs(4, 15, 0.85, 12, 0.9, '#c8a6ff', 1.3, 4.2),
          A.ring(22, 22, 11, 0.65, '#ffe2a0', 0.75, 4.4, 12),
          A.fan(9, 76, 25, 11, 0.6, '#9fe6ff', 0.5, 4.0)
        ]
      }
    },
    {
      idx: 4, code: 'INFINITY FRONT', name: '인피니티 우주 전장', tag: '초대형 타이탄 전함 — TITAN LEVIATHAN', theme: 4,
      bgm: 'Sky War — Infinity War (대규모 전쟁 시네마틱)', clearBonus: 15000,
      roles: { a: 'void_wraith', b: 'colossus', c: 'void_wing' },
      names: ['균열 최외곽', '성운 지대', '유성 벨트', '전함 잔해', '보이드 게이트', '함대 집결지', '타이탄 호위선', '최후의 방어선', '리바이어던 외곽', '인피니티 우주 전장'],
      midBoss: { code: 'LEVIATHAN HERALD', name: '리바이어던 헤럴드', short: '리바이어던 헤럴드' },
      guardBoss: { code: 'VOID CRUISER', name: '보이드 크루저', short: '보이드 크루저' },
      waves: [
        [1.2, 'v', 'a', 5], [3.4, 'sine', 'a', 6, { delay: 0.2 }], [5.6, 'hover', 'c', 2, { y: 31 }], [7.8, 'line', 'a', 7],
        [10.0, 'hover', 'b', 1, { y: 33 }], [12.2, 'side', 'a', 7], [14.4, 'stream', 'c', 4, { gap: 0.4 }], [16.6, 'v', 'a', 8],
        [18.8, 'hover', 'b', 1, { y: 31 }], [21.0, 'dive', 'a', 6, { gap: 0.16 }], [23.2, 'hover', 'c', 3, { y: 30 }],
        [25.4, 'line', 'a', 8], [27.6, 'hover', 'b', 2, { y: 32 }], [29.8, 'stream', 'a', 9, { gap: 0.15 }],
        [32.0, 'sine', 'c', 4, { delay: 0.3 }], [34.2, 'v', 'a', 9], [36.4, 'hover', 'b', 2, { y: 30 }],
        [38.6, 'line', 'a', 9], [40.8, 'stream', 'a', 8, { gap: 0.14 }]
      ],
      extras: [['hover', 'b', 1, { y: 32 }], ['dive', 'a', 6, { gap: 0.15 }], ['sine', 'c', 3, { delay: 0.28 }], ['line', 'a', 8], ['hover', 'c', 2, { y: 30 }]],
      boss: {
        code: 'TITAN LEVIATHAN', name: '타이탄 리바이어던', short: '타이탄 리바이어던', hp: 6500, rx: 17, ry: 9, r: 13, score: 50000,
        attacks: [
          A.wall(23, 3.2, 12, 0.7, '#ffd24a', 1.1, 4.4),
          A.fan(9, 70, 25, 12, 0.65, '#d18aff', 0.55, 4.2),
          A.aimRapid(5, 16, 33, 11, 0.55, '#ffcf5a', 0.14, 3.0),
          A.ring(20, 22, 12, 0.7, '#b06bff', 0.85, 4.4, 13),
          A.summon('void_wraith', 4, 0.9)
        ],
        attacks2: [
          A.spiral(4, 2.9, 23, 12, 0.7, '#ffd24a', 0.06, 5.2),
          A.beam(46, -46, 2.8, 18, 0.9, 2.1, 0.7),
          A.ring(24, 24, 12, 0.7, '#d18aff', 0.7, 4.6, 11),
          A.wall(25, 3.0, 12, 0.7, '#ffcf5a', 1.0, 4.4),
          A.orbs(4, 16, 0.85, 13, 0.9, '#b06bff', 1.25, 4.2),
          A.fan(11, 84, 26, 12, 0.65, '#ffd24a', 0.5, 4.2)
        ]
      }
    }
  ];

  /* ============================================================
   *  200스테이지 생성기 — 1~200 순차 난이도 상승 곡선 (v0.6.0)
   *   20전선 × 10스테이지 = 200 (5개 테마 전선이 4차 원정으로 순환)
   *   · 5개 난이도 구간(등급): 입문 1~20 · 성장 21~50 · 숙련 51~100 · 고난도 101~150 · 마스터 151~200
   *   · 적 HP·탄속·이동·사격 간격·피해·웨이브 수/길이/수량·보스 HP·탄속·간격·피해가 i(0~199)에 따라 매 단계 상승
   *   · 보스 편성: 5단위(중간보스) · 10단위(챕터 보스) + 구간이 올라갈수록 정예 수호기(ELITE)·중간보스 비율 증가
   *   · 50 · 100 · 150 · 200 스테이지 = 마일스톤 보스 (챕터 보스 HP ×1.15 · 격파 점수 ×1.25 · 전용 명칭)
   *   · v0.5.2 — SW.DIFF_SCALE = 1.20: 시작(1스테이지)·50스테이지 앵커가 v0.5.2 값과 정확히 같다
   * ============================================================ */
  SW.STAGE_COUNT = 200;
  SW.STAGE_PER_CHAPTER = 10;
  SW.THEME_COUNT = 5;
  SW.CHAPTER_COUNT = 20;
  SW.DIFF_SCALE = 1.20;             /* v0.5.2 난이도 +20% — 기존 배율 유지 */
  SW.DMG_CAP_PCT = 0.28;            /* [v0.8.0] 단발 최대 피해 = 함체의 28% (원샷·2발 격추 금지) */
  SW.ROMAN = ['I', 'II', 'III', 'IV'];

  /* 5개 난이도 구간(등급) — from/to 는 1-based 스테이지 번호, cFrom/cTo 는 전선(챕터) 인덱스 */
  SW.BANDS = [
    { id: 'rookie',  en: 'ROOKIE',  name: '입문',   from: 1,   to: 20,  cFrom: 0,  cTo: 1,  color: '#7dff8a' },
    { id: 'veteran', en: 'VETERAN', name: '성장',   from: 21,  to: 50,  cFrom: 2,  cTo: 4,  color: '#5fd8ff' },
    { id: 'elite',   en: 'ELITE',   name: '숙련',   from: 51,  to: 100, cFrom: 5,  cTo: 9,  color: '#c8a6ff' },
    { id: 'ace',     en: 'ACE',     name: '고난도', from: 101, to: 150, cFrom: 10, cTo: 14, color: '#ffb14a' },
    { id: 'master',  en: 'MASTER',  name: '마스터', from: 151, to: 200, cFrom: 15, cTo: 19, color: '#ff5c7a' }
  ];
  SW.bandIndexOfStage = function (si) {
    var s = (si || 0) + 1;
    for (var b = 0; b < SW.BANDS.length; b++) if (s <= SW.BANDS[b].to) return b;
    return SW.BANDS.length - 1;
  };
  SW.bandOfStage = function (si) { return SW.BANDS[SW.bandIndexOfStage(si)]; };
  SW.bandIndexOfChapter = function (c) {
    for (var b = 0; b < SW.BANDS.length; b++) if (c >= SW.BANDS[b].cFrom && c <= SW.BANDS[b].cTo) return b;
    return SW.BANDS.length - 1;
  };
  SW.bandOfChapter = function (c) { return SW.BANDS[SW.bandIndexOfChapter(c)]; };

  SW.CHAPTERS = [];
  SW.STAGES = [];

  function pad2(n) { return n < 10 ? '0' + n : String(n); }

  function roundTo(v, d) { var p = Math.pow(10, d); return Math.round(v * p) / p; }

  /* 구간 앵커(스테이지 인덱스 0 / 19 / 49 / 99 / 149 / 199) 사이를 t^1.15 곡선으로 연결 —
     구간 안에서 완만하게 시작해 점점 가속하며, 앵커 지점에서는 정확히 그 값이다. */
  var A_IDX = [0, 19, 49, 99, 149, 199];
  function curve6(vals) {
    return function (i) {
      if (i <= 0) return vals[0];
      if (i >= 199) return vals[5];
      for (var k = 0; k < 5; k++) {
        if (i <= A_IDX[k + 1]) {
          var t = (i - A_IDX[k]) / (A_IDX[k + 1] - A_IDX[k]);
          return vals[k] + (vals[k + 1] - vals[k]) * Math.pow(t, 1.15);
        }
      }
      return vals[5];
    };
  }
  function curvePts(pts, i) {           /* pts: [[i, v], ...] i 오름차순 — 구간 선형 보간 */
    if (i <= pts[0][0]) return pts[0][1];
    var n = pts.length;
    if (i >= pts[n - 1][0]) return pts[n - 1][1];
    for (var k = 0; k < n - 1; k++) {
      if (i <= pts[k + 1][0]) {
        var t = (i - pts[k][0]) / (pts[k + 1][0] - pts[k][0]);
        return pts[k][1] + (pts[k + 1][1] - pts[k][1]) * t;
      }
    }
    return pts[n - 1][1];
  }

  var D = SW.DIFF_SCALE;
  /* ============================================================
   *  [v0.8.0] 1~200스테이지 밸런스 — 4페이즈 목표 곡선
   *   P1 입문·손맛 (01~40)   : 적 HP ×1.20→≈3.5 · 탄속 ×1.20→≈1.43 · 적 수 100→≈250 — 진입 장벽 없이 처치감 위주
   *   P2 성장·탄막 (41~100)  : 적 HP →×5.80 · 탄속 →×1.58 · 사격 간격 0.69→0.585 — 무기 Lv 업그레이드와 탄막 회피가 맞물림
   *   P3 고난도·전략 (101~150): 적 HP →×6.75 · 탄속 →×1.68 — 필살기 3종·EMP 활용이 필요
   *   P4 마스터·도전 (151~200): 적 HP →×7.60 · 탄속 →×1.78 · 피해 →×1.60 · 보스 피해 →×1.63
   *        단발 최대 피해는 함체의 34% 상한 → 원샷·2발 격추 없음 (game.js hitPlayer)
   *  앵커: i=0(01)·19(20)·49(50)·99(100)·149(150)·199(200) — 구간 사이 t^1.15 보간(curve6)
   *  테마 0~4 기본 HP 는 SW.ENEMIES 에서 EHP/기 ≈15.5 로 정규화해 hpMul 하나로 전 구간이 매끄럽게 오른다.
   * ============================================================ */
  var CV_HP    = curve6([1.00 * D, 2.4167 * D, 3.7083 * D, 4.8333 * D, 5.625 * D, 6.3333 * D]);  /* 적 HP 1.20 → 2.90 → 4.45 → 5.80 → 6.75 → 7.60 */
  var CV_SPD   = curve6([1.00 * D, 1.0833 * D, 1.2167 * D, 1.3167 * D, 1.40 * D, 1.4833 * D]);    /* 적 탄속 1.20 → 1.30 → 1.46 → 1.58 → 1.68 → 1.78 */
  var CV_RATE  = curve6([1 / D, 0.745, 0.645, 0.585, 0.545, 0.515]);                               /* 사격 간격 0.833 → 0.745 → 0.645 → 0.585 → 0.545 → 0.515 */
  var CV_DMG   = curve6([1.00 * D, 1.0667 * D, 1.15 * D, 1.225 * D, 1.2833 * D, 1.3333 * D]);      /* 적 피해 1.20 → 1.28 → 1.38 → 1.47 → 1.54 → 1.60 */
  var CV_MV    = curve6([1.00, 1.04, 1.12, 1.20, 1.27, 1.33]);                                     /* 적 이동 1.00 → 1.04 → 1.12 → 1.20 → 1.27 → 1.33 */
  var CV_BOOST = curve6([1.00 * D, 1.35 * D, 2.40 * D, 2.55 * D, 2.692 * D, 2.833 * D]);           /* 웨이브 수량 배율(호환 유지) */
  var CV_GAP   = curve6([1 / D, 0.848 / D, 0.624 / D, 0.48, 0.45, 0.42]);                          /* 편대 간격 0.833 → 0.52 → 0.48 → 0.45 → 0.42 */
  var CV_LEN   = curve6([32.0, 40.0, 49.0, 55.0, 60.5, 66.0]);                                     /* 스테이지 길이(초) */
  var CV_DROP  = curve6([1.00, 1.05, 1.12, 1.25, 1.38, 1.50]);                                     /* 아이템 드롭 확률 배율 */
  var CV_BONUS = curve6([1750, 7995, 27675, 52000, 84000, 125000]);                                /* 클리어 보너스 */
  var CV_WAVES = curve6([17, 20, 25, 29, 32, 36]);                                                 /* 웨이브 수 목표 */
  var CV_ENEMY = curve6([100, 160, 285, 355, 415, 470]);                                           /* 스테이지 적 수 총량 목표 */
  var CV_BSM   = curve6([1.00 * D, 1.0667 * D, 1.1667 * D, 1.2667 * D, 1.35 * D, 1.4333 * D]);     /* 보스 탄속 1.20 → 1.28 → 1.40 → 1.52 → 1.62 → 1.72 */
  var CV_BRM   = curve6([1 / D, 1 / (1.095 * D), 1 / (1.252 * D), 0.60, 0.56, 0.53]);              /* 보스 발사 간격 0.833 → 0.761 → 0.666 → 0.60 → 0.56 → 0.53 */
  var CV_BDM   = curve6([1.00 * D, 1.0583 * D, 1.15 * D, 1.2333 * D, 1.30 * D, 1.3583 * D]);       /* 보스 피해 1.20 → 1.27 → 1.38 → 1.48 → 1.56 → 1.63 */

  /* 보스 HP·격파 점수 글로벌 추세 (i ≥ 50) — 테마가 순환해도 챕터 보스 HP 가 매 챕터 단조 증가하도록
     글로벌 추세 곡선으로 이어 간다. 마일스톤(50·100·150·200)은 추세 ×1.15, 다음 구간 추세는 그 이상에서 시작.
     [v0.8.0] 챕터 보스 HP: 8,970(10) → 13,988(20) → 19,618(30) → 25,475(40) → 33,144(50★) → ... →
     41,860(100★) → ... → 51,750(150★) → ... → 63,480(200★) — 전 구간 완만한 보스 TTK(풀킷 기준 15s→106s). */
  var CH_BASE_HP = [[49, 28822], [59, 33300], [69, 34000], [79, 34700], [89, 35400], [99, 36400], [109, 42000], [119, 42800], [129, 43600], [139, 44400], [149, 45000], [159, 52000], [169, 52800], [179, 53600], [189, 54400], [199, 55200]];
  var CH_BASE_SC = [[49, 99000], [59, 124000], [99, 140000], [109, 175500], [149, 200000], [159, 250500], [199, 280000]];
  var MILESTONE_HP = 1.15, MILESTONE_SC = 1.25;
  /* 보스 종류별 배율 (50스테이지 이전 v0.5.2 비율과 이어지는 값) */
  var MID_HP_K = 0.5864, ELITE_HP_K = 0.4265, GUARD_HP_K = 0.2773;
  var MID_SC_K = 0.64, ELITE_SC_K = 0.46, GUARD_SC_K = 0.36;

  /* 구간별 보스 편성 — tier(0~9) → kind. 구간이 올라갈수록 정예 수호기·중간보스 비율이 늘어난다. */
  var BOSS_CADENCE = [
    { 4: 'mid', 9: 'chapter' },                                                          /* 입문   ROOKIE  : 2/10 (20%) */
    { 2: 'elite', 4: 'mid', 9: 'chapter' },                                              /* 성장   VETERAN : 3/10 (30%) */
    { 2: 'elite', 4: 'mid', 7: 'elite', 9: 'chapter' },                                  /* 숙련   ELITE   : 4/10 (40%) */
    { 2: 'elite', 4: 'mid', 5: 'elite', 7: 'elite', 9: 'chapter' },                      /* 고난도 ACE     : 5/10 (50%) */
    { 2: 'elite', 4: 'mid', 5: 'elite', 7: 'mid', 8: 'elite', 9: 'chapter' }             /* 마스터 MASTER  : 6/10 (60%) */
  ];

  function cloneAtk(a, sm, rm, dm) {
    var o = {};
    for (var k in a) o[k] = a[k];
    if (o.speed != null) o.speed = roundTo(o.speed * sm, 2);
    if (o.interval != null) o.interval = roundTo(o.interval * rm, 3);
    /* [v0.8.0] 스파이럴 탄막 폭주 상한 — 고스테이지에서 사격 간격이 0.03s 까지 떨어져 1초당 130발이 쏟아지던 것을
       최소 0.075s(4-arm 기준 53발/s) 로 막아 원샷 없는 탄막 회피를 가능하게 한다 */
    if (o.k === 'spiral' && o.interval != null && o.interval < 0.075) o.interval = 0.075;
    if (o.dmg != null) o.dmg = Math.max(1, Math.round(o.dmg * dm));
    if (o.rot != null) o.rot = roundTo(o.rot * sm, 2);
    if (o.spin != null) o.spin = roundTo(o.spin * sm, 2);
    return o;
  }
  function cloneAtkList(list, sm, rm, dm) {
    var out = [];
    for (var i = 0; i < list.length; i++) out.push(cloneAtk(list[i], sm, rm, dm));
    return out;
  }

  function bossSuffix(loop) { return loop > 1 ? ' MK-' + SW.ROMAN[loop - 1] : ''; }
  function kindLabel(kind, milestone) {
    if (kind === 'chapter') return milestone ? '마일스톤 보스' : '챕터 보스';
    if (kind === 'mid') return '중간보스';
    if (kind === 'elite') return '정예 수호기';
    return '전초 구역';
  }

  /* ============================================================
   *  [v0.8.0] 보스 기체 아키타입 — 모델 키별 3D 실루엣·비행 모션·탄막 패턴
   *   · guard0~4  (수호기 · 경량 호위기)
   *   · elite0~4  (정예 수호기)
   *   · mid0~4    (중간보스 — 트윈 터렛·미사일 포드·스파이럴·빔 등 기체별 시그니처)
   *   · over0~3   (마일스톤 50/100/150/200 오버로드 — 전용 탄막)
   *   · ch0~4     (챕터 보스 — CHAPTERS[theme].boss 의 attacks/attacks2 사용, 모션만 여기서 지정)
   *  motion: weave(좌우 완사) | strafe(빠른 횡이동) | figure8(8자 궤적) | hover(제자리 부유) |
   *          lunge(주기적 전진 돌진) | orbit(원궤도)
   * ============================================================ */
  var CH_MOTION = ['weave', 'strafe', 'orbit', 'hover', 'figure8'];
  var OVER_MOTION = ['strafe', 'hover', 'figure8', 'weave'];
  var BOSS_GLOW = ['#c07bff', '#b6ff6a', '#7fd8ff', '#9fe6ff', '#ffd24a'];
  var OVER_GLOW = ['#ffd24a', '#7fd8ff', '#9fe6ff', '#ffb14a'];

  var BOSS_ARCH = {
    /* ---------------- 수호기 GUARD (경량 호위기 · 3+3 패턴) ---------------- */
    guard0: {
      glow: '#c07bff', motion: 'weave',
      attacks: [
        A.fan(3, 30, 20, 9, 0.55, '#ff8a4d', 0.85, 3.4),
        A.ring(8, 18, 9, 0.55, '#c07bff', 1.15, 3.2, 16),
        A.aimRapid(2, 6, 26, 8, 0.5, '#ffd166', 0.2, 2.2)
      ],
      attacks2: [
        A.fan(5, 44, 22, 9, 0.55, '#ff8a4d', 0.7, 3.6),
        A.ring(10, 19, 9, 0.55, '#ffd166', 1.0, 3.4, 14),
        A.spiral(2, 2.4, 19, 9, 0.55, '#c07bff', 0.1, 3.4)
      ]
    },
    guard1: {
      glow: '#b6ff6a', motion: 'strafe',
      attacks: [
        A.twin(1, 4, 4.0, 21, 9, 0.55, '#b6ff6a', 0.6, 3.4),
        A.fan(3, 36, 20, 9, 0.55, '#ffb14a', 0.8, 3.2),
        A.aimRapid(2, 8, 25, 9, 0.5, '#ffd166', 0.2, 2.2)
      ],
      attacks2: [
        A.twin(1, 5, 4.2, 23, 10, 0.55, '#b6ff6a', 0.5, 3.6),
        A.ring(10, 19, 9, 0.55, '#ffb14a', 0.95, 3.2, 15),
        A.fan(5, 52, 21, 9, 0.55, '#b6ff6a', 0.65, 3.4)
      ]
    },
    guard2: {
      glow: '#7fd8ff', motion: 'hover',
      attacks: [
        A.ring(10, 18, 9, 0.55, '#7fd8ff', 1.05, 3.2, 12),
        A.aimRapid(3, 10, 27, 9, 0.5, '#ff6b8a', 0.18, 2.4),
        A.missiles(2, 13, 0.7, 9, 0.8, '#ffd24a', 1.3, 3.2, 5)
      ],
      attacks2: [
        A.ring(12, 19, 9, 0.55, '#7fd8ff', 0.9, 3.4, 13),
        A.spiral(2, 2.6, 19, 9, 0.55, '#ff6b8a', 0.1, 3.4),
        A.missiles(3, 14, 0.75, 10, 0.8, '#ffd24a', 1.15, 3.4, 5)
      ]
    },
    guard3: {
      glow: '#9fe6ff', motion: 'hover',
      attacks: [
        A.fan(5, 40, 21, 9, 0.55, '#9fe6ff', 0.7, 3.4),
        A.orbs(2, 13, 0.75, 9, 0.8, '#c8a6ff', 1.5, 3.2),
        A.twin(1, 3, 4.0, 22, 9, 0.5, '#ffe2a0', 0.55, 3.0)
      ],
      attacks2: [
        A.fan(7, 52, 22, 10, 0.55, '#9fe6ff', 0.6, 3.6),
        A.ring(12, 19, 9, 0.55, '#bfe9ff', 0.95, 3.4, 14),
        A.orbs(3, 14, 0.8, 10, 0.8, '#c8a6ff', 1.3, 3.4)
      ]
    },
    guard4: {
      glow: '#ffd24a', motion: 'weave',
      attacks: [
        A.twin(1, 4, 4.4, 22, 10, 0.55, '#ffd24a', 0.55, 3.4),
        A.ring(10, 19, 9, 0.55, '#d18aff', 1.0, 3.2, 13),
        A.wall(19, 3.2, 9, 0.6, '#ffcf5a', 1.5, 3.2)
      ],
      attacks2: [
        A.twin(2, 8, 4.4, 23, 10, 0.55, '#ffd24a', 0.5, 3.6),
        A.missiles(3, 14, 0.75, 10, 0.8, '#b06bff', 1.2, 3.4, 5),
        A.ring(12, 20, 10, 0.55, '#d18aff', 0.9, 3.4, 14)
      ]
    },

    /* ---------------- 정예 수호기 ELITE (4+4 패턴) ---------------- */
    elite0: {
      glow: '#ff8a4d', motion: 'strafe',
      attacks: [
        A.twin(2, 6, 4.8, 23, 10, 0.55, '#ff8a4d', 0.55, 3.6),
        A.fan(5, 46, 22, 10, 0.55, '#ffd166', 0.7, 3.4),
        A.ring(12, 20, 10, 0.55, '#c07bff', 1.0, 3.6, 15),
        A.summon('vex_wasp', 3, 0.8)
      ],
      attacks2: [
        A.twin(2, 8, 5.0, 24, 10, 0.55, '#ff8a4d', 0.45, 3.8),
        A.spiral(2, 2.9, 20, 10, 0.55, '#c07bff', 0.08, 3.8),
        A.fan(7, 60, 23, 10, 0.55, '#ffd166', 0.6, 3.6),
        A.aimRapid(3, 10, 30, 9, 0.5, '#ff5a3c', 0.15, 2.6)
      ]
    },
    elite1: {
      glow: '#b6ff6a', motion: 'hover',
      attacks: [
        A.twin(1, 5, 5.5, 24, 11, 0.6, '#b6ff6a', 0.5, 3.6),
        A.wall(21, 3.0, 10, 0.6, '#ffb14a', 1.35, 3.6),
        A.fan(5, 48, 22, 10, 0.55, '#ffb14a', 0.65, 3.4),
        A.missiles(2, 14, 0.7, 10, 0.8, '#ffd166', 1.3, 3.4, 6)
      ],
      attacks2: [
        A.twin(2, 8, 5.5, 25, 11, 0.6, '#b6ff6a', 0.45, 3.8),
        A.ring(14, 21, 10, 0.55, '#ffb14a', 0.9, 3.8, 14),
        A.spiral(2, -2.8, 21, 10, 0.55, '#b6ff6a', 0.08, 3.8),
        A.missiles(3, 15, 0.78, 11, 0.8, '#ffd166', 1.15, 3.6, 6)
      ]
    },
    elite2: {
      glow: '#7fd8ff', motion: 'orbit',
      attacks: [
        A.ring(14, 20, 10, 0.55, '#7fd8ff', 0.95, 3.8, 12),
        A.spiral(2, 2.8, 20, 10, 0.55, '#ff6b8a', 0.08, 3.6),
        A.aimRapid(4, 12, 30, 10, 0.55, '#ff6b8a', 0.15, 2.8),
        A.missiles(2, 14, 0.75, 10, 0.8, '#ffd24a', 1.3, 3.4, 6)
      ],
      attacks2: [
        A.ring(16, 21, 10, 0.55, '#7fd8ff', 0.85, 4.0, 11),
        A.spiral(3, 3.0, 21, 10, 0.55, '#ff6b8a', 0.07, 4.0),
        A.missiles(3, 15, 0.8, 11, 0.8, '#ffd24a', 1.1, 3.8, 6),
        A.wall(22, 3.0, 10, 0.6, '#ffd24a', 1.2, 3.6)
      ]
    },
    elite3: {
      glow: '#9fe6ff', motion: 'weave',
      attacks: [
        A.fan(7, 54, 23, 10, 0.55, '#9fe6ff', 0.6, 3.6),
        A.twin(1, 4, 5.2, 24, 10, 0.55, '#ffe2a0', 0.5, 3.4),
        A.orbs(3, 14, 0.8, 10, 0.85, '#c8a6ff', 1.4, 3.6),
        A.ring(14, 21, 10, 0.55, '#bfe9ff', 0.95, 3.6, 14)
      ],
      attacks2: [
        A.fan(9, 66, 24, 11, 0.55, '#9fe6ff', 0.5, 3.8),
        A.spiral(3, -3.0, 21, 10, 0.55, '#bfe9ff', 0.075, 4.0),
        A.twin(2, 8, 5.2, 25, 11, 0.55, '#ffe2a0', 0.45, 3.6),
        A.orbs(4, 15, 0.82, 10, 0.85, '#c8a6ff', 1.25, 3.8)
      ]
    },
    elite4: {
      glow: '#ffd24a', motion: 'strafe',
      attacks: [
        A.wall(22, 3.2, 11, 0.6, '#ffd24a', 1.2, 3.8),
        A.twin(2, 8, 5.5, 24, 11, 0.55, '#ffd24a', 0.5, 3.6),
        A.fan(7, 58, 24, 11, 0.55, '#d18aff', 0.55, 3.6),
        A.ring(14, 21, 11, 0.6, '#b06bff', 0.95, 3.8, 13)
      ],
      attacks2: [
        A.spiral(3, 2.9, 22, 11, 0.6, '#ffd24a', 0.07, 4.2),
        A.wall(24, 3.0, 11, 0.6, '#ffcf5a', 1.05, 3.8),
        A.twin(2, 8, 5.5, 25, 11, 0.55, '#ffd24a', 0.42, 3.8),
        A.orbs(4, 15, 0.82, 11, 0.85, '#b06bff', 1.2, 3.8)
      ]
    },

    /* ---------------- 중간보스 MID (4+4/5 시그니처 패턴) ---------------- */
    mid0: { /* HIVE WARDEN — 집게(pincer) 돌진 */
      glow: '#c07bff', motion: 'lunge',
      attacks: [
        A.twin(2, 10, 5.5, 22, 11, 0.55, '#ff8a4d', 0.55, 3.6),
        A.fan(6, 54, 22, 11, 0.6, '#ff7a45', 0.65, 3.6),
        A.summon('vex_wasp', 3, 0.8),
        A.ring(12, 20, 10, 0.55, '#c07bff', 1.0, 3.6, 15)
      ],
      attacks2: [
        A.twin(2, 12, 5.5, 23, 11, 0.55, '#ff8a4d', 0.45, 3.8),
        A.spiral(2, 2.9, 20, 11, 0.55, '#c07bff', 0.075, 3.8),
        A.fan(8, 68, 23, 11, 0.6, '#ffd166', 0.55, 3.8),
        A.summon('vex_dart', 4, 0.75)
      ]
    },
    mid1: { /* BRUTE CAPTAIN — 램 돌격 · 트윈 주포 + 미사일 포드 */
      glow: '#ffb14a', motion: 'strafe',
      attacks: [
        A.twin(1, 5, 7.0, 23, 12, 0.6, '#ffb14a', 0.5, 3.8),
        A.wall(21, 3.0, 11, 0.6, '#ffb14a', 1.35, 3.8),
        A.fan(5, 50, 22, 11, 0.55, '#b6ff6a', 0.65, 3.6),
        A.missiles(2, 15, 0.7, 11, 0.85, '#ffd166', 1.3, 3.6, 7)
      ],
      attacks2: [
        A.twin(2, 9, 7.2, 24, 12, 0.6, '#ffb14a', 0.42, 3.8),
        A.wall(23, 2.8, 11, 0.6, '#ff8a3c', 1.15, 3.8),
        A.ring(16, 21, 11, 0.6, '#b6ff6a', 0.85, 3.8, 14),
        A.missiles(3, 16, 0.75, 12, 0.85, '#ffd166', 1.1, 3.8, 7),
        A.fan(7, 62, 23, 11, 0.55, '#ffd166', 0.55, 3.6)
      ]
    },
    mid2: { /* OMEGA OBSERVER — 감시안 · 빔 스윕 + 미사일 */
      glow: '#7fd8ff', motion: 'figure8',
      attacks: [
        A.ring(14, 20, 10, 0.55, '#7fd8ff', 0.95, 3.8, 12),
        A.beam(36, -36, 2.4, 14, 1.0, 1.8, 0.9),
        A.orbs(2, 13, 0.75, 11, 0.85, '#ffd24a', 1.5, 3.8),
        A.missiles(2, 14, 0.72, 10, 0.8, '#ff6b8a', 1.3, 3.4, 6)
      ],
      attacks2: [
        A.spiral(3, 3.0, 21, 10, 0.55, '#7fd8ff', 0.07, 4.2),
        A.ring(18, 22, 11, 0.6, '#ff6b8a', 0.8, 4.0, 11),
        A.beam(-40, 40, 2.6, 15, 0.9, 1.9, 0.8),
        A.missiles(3, 15, 0.78, 11, 0.85, '#ffd24a', 1.1, 3.6, 6),
        A.aimRapid(4, 12, 30, 10, 0.55, '#ff6b8a', 0.15, 2.8)
      ]
    },
    mid3: { /* FROST HIGH PRIEST — 신탁 · 유도 오브 + 빔 */
      glow: '#9fe6ff', motion: 'hover',
      attacks: [
        A.orbs(3, 14, 0.8, 11, 0.85, '#c8a6ff', 1.4, 3.8),
        A.fan(7, 58, 23, 11, 0.55, '#9fe6ff', 0.6, 3.8),
        A.ring(14, 21, 11, 0.6, '#bfe9ff', 0.9, 3.8, 14),
        A.twin(1, 4, 5.0, 24, 10, 0.55, '#ffe2a0', 0.5, 3.4)
      ],
      attacks2: [
        A.spiral(3, -3.1, 22, 11, 0.6, '#bfe9ff', 0.07, 4.4),
        A.beam(42, -42, 2.6, 16, 0.9, 2.0, 0.8),
        A.orbs(4, 15, 0.84, 12, 0.85, '#c8a6ff', 1.25, 3.8),
        A.ring(18, 22, 11, 0.6, '#ffe2a0', 0.8, 4.0, 12),
        A.fan(9, 70, 24, 11, 0.55, '#9fe6ff', 0.5, 3.8)
      ]
    },
    mid4: { /* LEVIATHAN HERALD — 화살촉 전함 · 미사일 포드 */
      glow: '#ffd24a', motion: 'weave',
      attacks: [
        A.wall(22, 3.2, 12, 0.6, '#ffd24a', 1.15, 3.8),
        A.missiles(3, 15, 0.78, 11, 0.85, '#b06bff', 1.2, 3.8, 7),
        A.twin(2, 8, 6.0, 24, 11, 0.55, '#ffd24a', 0.5, 3.6),
        A.ring(14, 21, 11, 0.6, '#d18aff', 0.9, 3.8, 13)
      ],
      attacks2: [
        A.spiral(4, 2.8, 22, 11, 0.6, '#ffd24a', 0.065, 4.4),
        A.wall(24, 3.0, 12, 0.6, '#ffcf5a', 1.0, 3.8),
        A.missiles(4, 16, 0.8, 12, 0.85, '#b06bff', 1.05, 3.8, 7),
        A.twin(2, 9, 6.2, 25, 11, 0.55, '#ffd24a', 0.42, 3.8),
        A.fan(9, 70, 24, 11, 0.55, '#d18aff', 0.5, 3.8)
      ]
    },

    /* ---------------- 마일스톤 오버로드 OVERLORD I~IV (50/100/150/200) ---------------- */
    over0: { /* OVERLORD I — 초중량 노급함 · 트윈 주포 + 미사일 포드 */
      glow: '#ffd24a', motion: 'strafe',
      attacks: [
        A.twin(2, 10, 7.5, 24, 12, 0.6, '#ffd24a', 0.45, 4.0),
        A.wall(23, 3.0, 12, 0.6, '#ffcf5a', 1.1, 4.0),
        A.fan(9, 70, 24, 12, 0.55, '#d18aff', 0.5, 4.0),
        A.missiles(3, 16, 0.8, 12, 0.85, '#b06bff', 1.15, 4.0, 8),
        A.ring(18, 22, 12, 0.6, '#ffd24a', 0.85, 4.0, 13)
      ],
      attacks2: [
        A.spiral(4, 2.9, 23, 12, 0.6, '#ffd24a', 0.06, 4.8),
        A.twin(2, 12, 7.5, 25, 12, 0.6, '#ffd24a', 0.38, 4.0),
        A.beam(44, -44, 2.8, 16, 0.9, 2.0, 0.8),
        A.ring(22, 24, 12, 0.6, '#d18aff', 0.72, 4.4, 11),
        A.missiles(4, 17, 0.82, 13, 0.85, '#b06bff', 1.0, 4.2, 8),
        A.fan(11, 80, 25, 12, 0.55, '#ffcf5a', 0.45, 4.0)
      ]
    },
    over1: { /* OVERLORD II — 회전 성채(시타델) · 반전 링 + 빔 */
      glow: '#7fd8ff', motion: 'hover',
      attacks: [
        A.ring(20, 22, 12, 0.6, '#7fd8ff', 0.8, 4.2, 11),
        A.spiral(3, 3.1, 22, 12, 0.6, '#bfe9ff', 0.065, 4.4),
        A.beam(40, -40, 2.6, 16, 0.9, 2.0, 0.8),
        A.orbs(4, 15, 0.82, 12, 0.85, '#c8a6ff', 1.25, 4.0),
        A.missiles(3, 16, 0.8, 12, 0.85, '#ffd24a', 1.1, 4.0, 8)
      ],
      attacks2: [
        A.ring(24, 24, 12, 0.6, '#bfe9ff', 0.68, 4.6, 10),
        A.spiral(4, -3.0, 23, 12, 0.6, '#7fd8ff', 0.058, 4.8),
        A.beam(-46, 46, 2.8, 17, 0.85, 2.1, 0.75),
        A.orbs(5, 16, 0.85, 12, 0.85, '#c8a6ff', 1.15, 4.2),
        A.missiles(4, 17, 0.82, 13, 0.85, '#ffd24a', 0.95, 4.2, 8),
        A.aimRapid(5, 16, 31, 11, 0.55, '#ff6b8a', 0.12, 3.0)
      ]
    },
    over2: { /* OVERLORD III — 대천사 세라프 · 거대 날개 + 스파이럴 */
      glow: '#9fe6ff', motion: 'figure8',
      attacks: [
        A.fan(9, 72, 24, 12, 0.55, '#9fe6ff', 0.5, 4.2),
        A.twin(2, 10, 7.5, 25, 12, 0.6, '#ffe2a0', 0.42, 4.0),
        A.spiral(3, -3.2, 22, 12, 0.6, '#bfe9ff', 0.065, 4.4),
        A.beam(45, -45, 2.8, 17, 0.9, 2.0, 0.8),
        A.ring(20, 22, 12, 0.6, '#c8a6ff', 0.82, 4.2, 13)
      ],
      attacks2: [
        A.spiral(4, 3.1, 23, 12, 0.6, '#bfe9ff', 0.058, 4.8),
        A.fan(11, 84, 25, 12, 0.55, '#9fe6ff', 0.42, 4.2),
        A.beam(-47, 47, 2.8, 18, 0.85, 2.1, 0.72),
        A.twin(2, 12, 7.5, 26, 12, 0.6, '#ffe2a0', 0.35, 4.0),
        A.orbs(5, 16, 0.85, 12, 0.85, '#c8a6ff', 1.1, 4.2),
        A.ring(24, 24, 12, 0.6, '#ffe2a0', 0.68, 4.6, 11)
      ]
    },
    over3: { /* OVERLORD IV — 최종 리바이어던 · 전 패턴 총집합 */
      glow: '#ffb14a', motion: 'weave',
      attacks: [
        A.wall(24, 3.0, 13, 0.65, '#ffd24a', 1.0, 4.2),
        A.fan(11, 80, 25, 12, 0.55, '#d18aff', 0.45, 4.2),
        A.twin(2, 12, 8.0, 26, 12, 0.6, '#ffd24a', 0.38, 4.0),
        A.ring(22, 24, 13, 0.65, '#b06bff', 0.72, 4.4, 12),
        A.missiles(4, 17, 0.82, 13, 0.85, '#b06bff', 1.0, 4.2, 8)
      ],
      attacks2: [
        A.spiral(4, 3.2, 24, 13, 0.65, '#ffd24a', 0.055, 5.0),
        A.beam(48, -48, 3.0, 19, 0.85, 2.1, 0.7),
        A.ring(26, 25, 13, 0.65, '#d18aff', 0.62, 4.8, 10),
        A.wall(26, 2.8, 13, 0.65, '#ffcf5a', 0.9, 4.4),
        A.twin(2, 14, 8.0, 27, 13, 0.6, '#ffd24a', 0.33, 4.2),
        A.fan(13, 88, 26, 13, 0.55, '#d18aff', 0.4, 4.2)
      ]
    }
  };
  SW.BOSS_ARCH = BOSS_ARCH;

  function makeBoss(theme, chBase, ch, i, tier, kind, milestone) {
    var base = chBase.boss;
    var sm = CV_BSM(i), rm = CV_BRM(i), dm = CV_BDM(i);
    var suffix = bossSuffix(ch.loop), sc, rxK, ryK, rK, att, att2, nm, cd, sh, hp, score;
    var mk = kind + theme;
    if (kind === 'chapter') {
      if (milestone) { mk = 'over' + (ch.loop - 1); }
      else mk = 'ch' + theme;
    }
    var arch = BOSS_ARCH[mk];
    if (kind === 'chapter') {
      sc = milestone ? 0.86 : 1; rxK = 1; ryK = 1; rK = 1;
      nm = base.name + suffix; cd = base.code + suffix; sh = base.short + suffix;
      att = cloneAtkList(base.attacks, sm, rm, dm);
      att2 = cloneAtkList(base.attacks2, sm, rm, dm);
      if (milestone) {
        nm = base.name + suffix + ' · 오버로드 ' + SW.ROMAN[ch.loop - 1];
        cd = base.code + suffix + ' · OVERLORD ' + SW.ROMAN[ch.loop - 1];
        sh = base.short + ' 오버로드';
        att = cloneAtkList(arch.attacks, sm, rm, dm);
        att2 = cloneAtkList(arch.attacks2, sm, rm, dm);
      }
      hp = i <= 49 ? base.hp * (1 + 0.055 * i) * D * (milestone ? MILESTONE_HP : 1) : curvePts(CH_BASE_HP, i) * (milestone ? MILESTONE_HP : 1);
      score = i <= 49 ? base.score * (1 + 0.02 * i) * (milestone ? MILESTONE_SC : 1) : curvePts(CH_BASE_SC, i) * (milestone ? MILESTONE_SC : 1);
    } else if (kind === 'mid') {
      sc = 0.84; rxK = 0.86; ryK = 0.86; rK = 0.86;
      nm = ch.midBoss.name + suffix; cd = ch.midBoss.code + suffix; sh = ch.midBoss.short + suffix;
      att = cloneAtkList(arch.attacks, sm, rm * 1.1, dm * 0.9);
      att2 = cloneAtkList(arch.attacks2, sm, rm * 1.1, dm * 0.9);
      hp = i <= 49 ? base.hp * 0.55 * (1 + 0.06 * i) * D : curvePts(CH_BASE_HP, i) * MID_HP_K;
      score = i <= 49 ? base.score * 0.45 * (1 + 0.01 * i) * (1 + 0.02 * i) : curvePts(CH_BASE_SC, i) * MID_SC_K;
    } else if (kind === 'elite') {
      sc = 0.76; rxK = 0.76; ryK = 0.76; rK = 0.76;
      nm = '정예 ' + ch.guardBoss.name + suffix; cd = ch.guardBoss.code + ' ELITE' + suffix; sh = '정예 ' + ch.guardBoss.short;
      att = cloneAtkList(arch.attacks, sm, rm * 1.08, dm * 0.88);
      att2 = cloneAtkList(arch.attacks2, sm, rm * 1.08, dm * 0.88);
      hp = i <= 49 ? base.hp * 0.40 * (1 + 0.06 * i) * D : curvePts(CH_BASE_HP, i) * ELITE_HP_K;
      score = i <= 49 ? base.score * 0.30 * (1 + 0.015 * i) * (1 + 0.02 * i) : curvePts(CH_BASE_SC, i) * ELITE_SC_K;
    } else {
      sc = 0.66; rxK = 0.66; ryK = 0.66; rK = 0.66;
      nm = ch.guardBoss.name + suffix; cd = ch.guardBoss.code + suffix; sh = ch.guardBoss.short + suffix;
      att = cloneAtkList(arch.attacks, sm, rm * 1.15, dm * 0.82);
      att2 = cloneAtkList(arch.attacks2, sm, rm * 1.15, dm * 0.82);
      hp = i <= 49 ? base.hp * 0.26 * (1 + 0.06 * i) * D : curvePts(CH_BASE_HP, i) * GUARD_HP_K;
      score = i <= 49 ? base.score * 0.18 * (1 + 0.02 * i) * (1 + 0.02 * i) : curvePts(CH_BASE_SC, i) * GUARD_SC_K;
    }
    var motionKey = arch ? arch.motion : (kind === 'chapter' ? CH_MOTION[theme] : 'weave');
    var glowHex = arch ? arch.glow : BOSS_GLOW[theme];
    return {
      kind: kind, chapter: theme, chapterIdx: ch.idx, tier: tier, loop: ch.loop,
      milestone: !!milestone, scale: sc, code: cd, name: nm, short: sh,
      model: mk, motion: motionKey, glow: glowHex,
      hp: Math.max(200, Math.round(hp)),
      rx: roundTo(base.rx * rxK, 1), ry: roundTo(base.ry * ryK, 1), r: roundTo(base.r * rK, 1),
      score: Math.round(score),
      attacks: att, attacks2: att2
    };
  }

  function scaleOpts(o, gapMul) {
    if (!o) return undefined;
    var n = {};
    for (var k in o) n[k] = o[k];
    if (n.gap != null) n.gap = roundTo(Math.max(0.09, n.gap * gapMul), 3);
    if (n.delay != null) n.delay = roundTo(Math.max(0.1, n.delay * gapMul), 3);
    return n;
  }

  /* 스테이지 적 수 총량을 글로벌 목표 곡선(CV_ENEMY)에 맞춘다 —
     테마가 바뀌어도(인피니티 → 메트로 순환) 적 수가 줄지 않고, 상한(a 17→22 · b 11→14 · c 4→5) 안에서
     테마별 기본 편성 비율(role a·b·c)을 유지한 채 웨이브마다 배분한다. */
  function assignRole(list, idxs, sum0, target, cap) {
    var m = idxs.length; if (!m) return;
    target = Math.max(m, Math.min(m * cap, target));
    var frac = [], acc = 0, j, k, n0, raw, v;
    for (j = 0; j < m; j++) {
      k = idxs[j]; n0 = list[k][4];
      raw = sum0 > 0 ? target * n0 / sum0 : target / m;
      v = Math.max(1, Math.min(cap, Math.floor(raw)));
      list[k][3] = v; acc += v; frac.push([k, raw - Math.floor(raw)]);
    }
    frac.sort(function (x, y) { return y[1] - x[1]; });
    var guard = 0, added, dec;
    while (acc < target && guard++ < 5000) {
      added = false;
      for (j = 0; j < m && acc < target; j++) { k = frac[j][0]; if (list[k][3] < cap) { list[k][3]++; acc++; added = true; } }
      if (!added) break;
    }
    while (acc > target && guard++ < 5000) {
      dec = false;
      for (j = m - 1; j >= 0 && acc > target; j--) { k = frac[j][0]; if (list[k][3] > 1) { list[k][3]--; acc--; dec = true; } }
      if (!dec) break;
    }
  }
  function distributeCounts(list, target, caps) {
    var idx = { a: [], b: [], c: [] }, sum0 = { a: 0, b: 0, c: 0 }, k, r;
    for (k = 0; k < list.length; k++) { r = list[k][2]; if (!idx[r]) continue; idx[r].push(k); sum0[r] += list[k][4]; }
    var S = sum0.a + sum0.b + sum0.c;
    if (!S) return;
    var want = { a: target * sum0.a / S, b: target * sum0.b / S, c: target * sum0.c / S };
    var capC = idx.c.length * caps.c, capB = idx.b.length * caps.b, capA = idx.a.length * caps.a;
    if (want.c > capC) { var ex = want.c - capC; want.c = capC; want.a += ex * sum0.a / (sum0.a + sum0.b); want.b += ex * sum0.b / (sum0.a + sum0.b); }
    if (want.b > capB) { var ex2 = want.b - capB; want.b = capB; want.a += ex2; }
    var tC = idx.c.length ? Math.min(capC, Math.max(idx.c.length, Math.round(want.c))) : 0;
    var tB = idx.b.length ? Math.min(capB, Math.max(idx.b.length, Math.round(want.b))) : 0;
    var tA = target - tB - tC;
    var minA = idx.a.length;
    if (tA > capA) { var ex3 = tA - capA; tA = capA; var room = capB - tB; var addB = Math.min(room, ex3); tB += addB; ex3 -= addB; tC = Math.min(capC, tC + ex3); }
    if (tA < minA) { var def = minA - tA; tA = minA; var cut = Math.min(def, Math.max(0, tB - idx.b.length)); tB -= cut; def -= cut; if (def > 0) tC = Math.max(idx.c.length, tC - def); }
    if (idx.a.length) assignRole(list, idx.a, sum0.a, tA, caps.a);
    if (idx.b.length) assignRole(list, idx.b, sum0.b, tB, caps.b);
    if (idx.c.length) assignRole(list, idx.c, sum0.c, tC, caps.c);
  }

  function genWaves(base, i, length, enemyTarget, minWaves) {
    var gapMul = CV_GAP(i);
    var caps = { a: Math.round(17 + 5 * (i / 199)), b: Math.round(11 + 3 * (i / 199)), c: i >= 100 ? 5 : 4 };
    var baseLen = base.waves.length;
    var target = Math.max(Math.round(CV_WAVES(i)), minWaves || 0);
    var extraN = Math.max(0, target - baseLen);
    var list = [], k, w, e, t, total, guard = 0;
    /* 내부 형식: [t, formation, role, n(배분 결과), n0(기본 수량), opts] */
    for (k = 0; k < baseLen; k++) {
      w = base.waves[k];
      list.push([w[0], w[1], w[2], 1, w[3], scaleOpts(w[4], gapMul)]);
    }
    var lastT = base.waves[baseLen - 1][0];
    for (k = 0; k < extraN; k++) {
      e = base.extras[k % base.extras.length];
      t = 1.1 + (lastT - 1.1) * (k + 0.5) / extraN;
      list.push([t, e[0], e[1], 1, e[2], scaleOpts(e[3], gapMul)]);
    }
    list.sort(function (a, b) { return a[0] - b[0]; });
    distributeCounts(list, enemyTarget, caps);
    total = 0; for (k = 0; k < list.length; k++) total += list[k][3];
    /* 상한 때문에 목표 적 수에 못 미치면 추가 웨이브를 한 개씩 더해 수용량을 늘린다 (최대 10개) */
    while (total < enemyTarget && guard++ < 10) {
      e = base.extras[(extraN + guard - 1) % base.extras.length];
      var nAll = extraN + guard;
      t = 1.1 + (lastT - 1.1) * ((nAll - 0.5) / nAll);
      list.push([t, e[0], e[1], 1, e[2], scaleOpts(e[3], gapMul)]);
      list.sort(function (a, b) { return a[0] - b[0]; });
      distributeCounts(list, enemyTarget, caps);
      total = 0; for (k = 0; k < list.length; k++) total += list[k][3];
    }
    var span = length - 2.2 - 1.0;
    for (k = 0; k < list.length; k++) {
      list[k][0] = roundTo(1.0 + (list[k][0] - 1.1) * span / (lastT - 1.1), 2);
      if (list[k][0] < 0.8) list[k][0] = 0.8;
      if (list[k][0] > length - 1.2) list[k][0] = roundTo(length - 1.2, 2);
    }
    return list.map(function (x) { return [x[0], x[1], x[2], x[3], x[5]]; });
  }

  (function buildStages() {
    var prevEnemy = -1, prevWaves = 0;
    for (var c = 0; c < SW.CHAPTER_COUNT; c++) {
      var theme = c % SW.THEME_COUNT;
      var loop = Math.floor(c / SW.THEME_COUNT) + 1;
      var base = CHAPTERS[theme];
      var roman = loop > 1 ? SW.ROMAN[loop - 1] : '';
      var bandIdx = SW.bandIndexOfChapter(c), band = SW.BANDS[bandIdx];
      var cadence = BOSS_CADENCE[bandIdx];
      var chObj = {
        idx: c, base: theme, theme: theme, loop: loop, roman: roman,
        code: base.code + (loop > 1 ? ' ' + roman : ''),
        name: base.name + (loop > 1 ? ' ' + roman : ''),
        short: base.code.split(' ')[0] + (loop > 1 ? ' ' + roman : ''),
        tag: base.tag + (loop > 1 ? ' · 제' + loop + '차 원정' : ''),
        band: bandIdx, bandName: band.name, bandEn: band.en, bandColor: band.color,
        bgm: base.bgm, clearBonus: base.clearBonus, roles: base.roles, names: base.names,
        midBoss: base.midBoss, guardBoss: base.guardBoss
      };
      SW.CHAPTERS.push(chObj);
      for (var tier = 0; tier < 10; tier++) {
        var i = c * 10 + tier;
        var kind = cadence[tier] || 'guard';
        var milestone = (kind === 'chapter' && i % 50 === 49);
        var length = roundTo(CV_LEN(i), 2);
        var enemyTarget = Math.round(CV_ENEMY(i));
        if (enemyTarget <= prevEnemy) enemyTarget = prevEnemy + 1;   /* 반올림으로 같아지는 단계도 매 단계 +1 보장 */
        var waves = genWaves(base, i, length, enemyTarget, prevWaves);
        var boss = makeBoss(theme, base, chObj, i, tier, kind, milestone);
        var total = 0;
        for (var w = 0; w < waves.length; w++) total += waves[w][3];
        prevEnemy = total; prevWaves = waves.length;
        var kl = kindLabel(kind, milestone);
        SW.STAGES.push({
          idx: i, no: pad2(i + 1), chapter: c, chapterStage: tier + 1, tier: tier,
          code: chObj.code, chapterName: chObj.name, name: base.names[tier],
          tag: base.tag + ' · ' + kl,
          theme: theme, length: length,
          clearBonus: Math.round(CV_BONUS(i)),
          roles: base.roles, bgm: base.bgm,
          waves: waves, boss: boss,
          hpMul: roundTo(CV_HP(i), 3), spdMul: roundTo(CV_SPD(i), 3), rateMul: roundTo(CV_RATE(i), 4),
          dmgMul: roundTo(CV_DMG(i), 4), mvMul: roundTo(CV_MV(i), 4), dropMul: roundTo(CV_DROP(i), 3),
          waveCount: waves.length, enemyTotal: total,
          level: i + 1,
          band: bandIdx, bandId: band.id, bandName: band.name, bandEn: band.en, bandColor: band.color,
          milestone: milestone,
          threat: Math.max(1, Math.min(10, 1 + Math.floor(i / 20)))
        });
      }
    }
  })();

  /* 웨이브 이벤트 목록 생성 (t 오름차순) */
  SW.buildWaves = function (si) {
    var st = SW.STAGES[si], out = [];
    for (var i = 0; i < st.waves.length; i++) {
      var d = st.waves[i];
      out.push({ t: d[0], k: d[1], e: st.roles[d[2]], n: d[3], o: d[4] || {} });
    }
    out.sort(function (a, b) { return a.t - b.t; });
    return out;
  };

  /* 아이템 정의 */
  SW.ITEMS = {
    W: { name: 'WEAPON UP', color: '#ffc24a', weight: 24 },
    M: { name: 'SUB WEAPON', color: '#ff8a3c', weight: 16 },
    S: { name: 'SHIELD', color: '#5fd8ff', weight: 11 },
    G: { name: 'WING SUPPORT', color: '#7dff8a', weight: 9 },
    U: { name: 'ULT CHARGE', color: '#c07bff', weight: 15 },
    H: { name: 'HULL REPAIR', color: '#ff5c7a', weight: 22 }
  };

  /* 스테이지 테마(배경) 색 구성 — art.js / gfx3d.js 공용 */
  SW.THEMES = [
    { key: 'metro', sky: ['#050b1c', '#102a55', '#2c5d95', '#f0a35a'], fog: 0x142c4c, ambTop: 0x9cc2ff, ambBot: 0x5a3a24, sun: 0xffd9a0, accent: '#ffb14a', cloud: '#fff1dc', star: 0 },
    { key: 'valley', sky: ['#04150f', '#0c3a2c', '#1f7a57', '#d9e36a'], fog: 0x123a2c, ambTop: 0xa6ffd0, ambBot: 0x2c3a18, sun: 0xfff2a0, accent: '#b6ff6a', cloud: '#e9ffe0', star: 0 },
    { key: 'orbital', sky: ['#01030c', '#061535', '#0d3f7a', '#6fd0ff'], fog: 0x06122a, ambTop: 0x8fc8ff, ambBot: 0x1a2440, sun: 0xbfe4ff, accent: '#7fd8ff', cloud: '#bfe6ff', star: 1 },
    { key: 'aether', sky: ['#120a2e', '#3a1f6e', '#8a5ab8', '#ffd98a'], fog: 0x2a1a4e, ambTop: 0xd9c2ff, ambBot: 0x4a2e2a, sun: 0xffe2b0, accent: '#c8a6ff', cloud: '#f6e9ff', star: 1 },
    { key: 'infinity', sky: ['#06020f', '#1e0a3a', '#5a1a6e', '#ffb14a'], fog: 0x160826, ambTop: 0xc9a2ff, ambBot: 0x40201a, sun: 0xffd08a, accent: '#ffd24a', cloud: '#e0c8ff', star: 1 }
  ];

  /* ============================================================
   *  메인 스토리 영상 (오리지널 SF — 5편)
   *  vid: media/story_<vid>.mp4 (빌드 시 data URI 내장)
   *  stage: 테마 첫 스테이지 인덱스 (0, 10, 20, 30, 40 = STAGE 01, 11, 21, 31, 41) — chapter: 테마 0~4
   *  caps: [초, 자막] — 영상 길이(open 12s / 전선 8s)에 맞춘 자막 타임라인
   * ============================================================ */
  SW.STORIES = [
    {
      id: 'ep1', vid: 'story_00_opening', chapter: 0, stage: 0, ep: 'EP.01', code: 'PROLOGUE · METRO SKYLINE', title: '궤도의 균열', dur: 12.0,
      caps: [
        [0.2, '2142년. 수도권 상공에 정체불명의 보라색 균열이 열렸다.'],
        [3.6, '외계 하이브 함대 VEX — 첫 침공 편대가 도시를 삼키기 시작한다.'],
        [7.0, '방어군은 시험용 요격기 5기를 출격시킨다. 코드네임 — SKY WAR.']
      ],
      brief: 'VEX 하이브 함대가 메트로 상공에 침입했다. 선도기 ARC-01을 비롯한 5기의 시험 비행선이 첫 출격에 나선다. 제1전선 METRO SKYLINE — 10개 구역을 돌파해 하이브 마더십 VEX-01을 격추하라.'
    },
    {
      id: 'ep2', vid: 'story_02_verdant', chapter: 1, stage: 10, ep: 'EP.02', code: 'STAGE 11 · VERDANT VALLEY', title: '정글 요새 계곡', dur: 8.0,
      caps: [
        [0.2, 'VEX의 잔존 함대는 정글 요새 계곡으로 후퇴했다.'],
        [2.9, '중장갑 돌격 군단 브루트 레전드가 계곡을 장악하고,'],
        [5.2, '아이언몰 워로드가 포격을 준비한다.']
      ],
      brief: '제2전선 VERDANT VALLEY. 정글 계곡의 고대 요새에 자리 잡은 돌격 군단 BRUTE LEGION이 방어선을 밀어붙인다. 중장갑 목표에는 TITAN-05의 중화기가 유효하다. 보스 — 아이언몰 워로드.'
    },
    {
      id: 'ep3', vid: 'story_03_orbital', chapter: 2, stage: 20, ep: 'EP.03', code: 'STAGE 21 · ORBITAL FORTRESS', title: '궤도 요새', dur: 8.0,
      caps: [
        [0.2, '궤도 요새 오메가 코어가 행성을 향해 포문을 열었다.'],
        [2.9, '드론 함대가 오메가 릴레이로 지휘 체계를 연결한다.'],
        [5.2, '요새의 고리를 끊어야 지상이 살아남는다.']
      ],
      brief: '제3전선 ORBITAL FORTRESS. 궤도 요새 OMEGA CORE의 드론 함대가 지상을 포격한다. 회전하는 방어 고리를 돌파해 코어를 침묵시켜라.'
    },
    {
      id: 'ep4', vid: 'story_04_aether', chapter: 3, stage: 30, ep: 'EP.04', code: 'STAGE 31 · AETHER TEMPLE', title: '천공 신전', dur: 8.0,
      caps: [
        [0.2, '구름 위 천공 신전에 서리 함대가 나타났다.'],
        [2.9, '빛의 날개를 단 발키리 편대와 천공 장군 프로스트.'],
        [5.2, '폭풍과 낙뢰 속에서 최후의 방어선이 열린다.']
      ],
      brief: '제4전선 AETHER TEMPLE. 오로라와 폭풍이 감도는 천공 신전을 FROST VALKYRIE 함대가 지킨다. 천공 장군 프로스트를 격추하고 마지막 균열로 향하라.'
    },
    {
      id: 'ep5', vid: 'story_05_infinity', chapter: 4, stage: 40, ep: 'EP.05', code: 'FINAL · INFINITY FRONT', title: '인피니티 최종전', dur: 8.0,
      caps: [
        [0.2, '우주의 끝, 인피니티 전장에 초대형 전함이 모습을 드러냈다.'],
        [2.9, '타이탄 리바이어던 — 다섯 전선을 이끌던 함대의 심장.'],
        [5.2, '5기의 비행선이 마지막 대형으로 돌진한다.']
      ],
      brief: '최종전선 INFINITY FRONT. 초대형 전함 TITAN LEVIATHAN이 균열 너머에서 모든 함대를 집결시켰다. 5기의 비행선, 모든 무기를 총동원해 최후의 결전을 치러라.'
    }
  ];
  SW.chapterOf = function (stageIdx) { return Math.max(0, Math.min(SW.CHAPTER_COUNT - 1, Math.floor((stageIdx || 0) / SW.STAGE_PER_CHAPTER))); };
  /* 스토리 5편은 테마(0~4) 단위 — 20전선에서도 chapter % 5 = 테마가 스토리 인덱스다 (storySeen 0~4 값 체계 유지) */
  SW.stageTheme = function (stageIdx) { var st = SW.STAGES[stageIdx]; return st ? st.theme : (SW.chapterOf(stageIdx) % SW.THEME_COUNT); };
  SW.storyForStage = function (si) {
    var t = SW.stageTheme(si);
    for (var i = 0; i < SW.STORIES.length; i++) if (SW.STORIES[i].chapter === t) return SW.STORIES[i];
    return SW.STORIES[0];
  };
  SW.storyIndexForStage = function (si) { return SW.stageTheme(si); };

  /* ============================================================
   *  초레어 3D 시네마틱 (필살기 사용 시 5% 확률) — 기체별 2종 × 5기 = 10종
   *  "일반 플레이 = 정확히 5%" · QA 는 SW.cinematic.forceNext() 로 강제 발동
   * ============================================================ */
  SW.CINEMATICS = {
    arc: [
      { id: 'arc_orbital', kicker: 'ULTRA RARE · ARC-01', name: '오비탈 하이퍼 빔', sub: '궤도 하이퍼 빔 · 카메라 틸트', dur: 2.4, cam: 1 },
      { id: 'arc_twinlance', kicker: 'ULTRA RARE · ARC-01', name: '트윈 랜스 크로스', sub: '사선 이중 관통 랜스', dur: 2.2, cam: 2 }
    ],
    aegis: [
      { id: 'aegis_golddome', kicker: 'ULTRA RARE · AEGIS-02', name: '골든 트리플 돔', sub: '황금 3중 돔 · 절대 방어', dur: 2.4, cam: 1 },
      { id: 'aegis_reflect', kicker: 'ULTRA RARE · AEGIS-02', name: '리플렉트 월', sub: '반사 편대 쇼크웨이브', dur: 2.2, cam: 2 }
    ],
    storm: [
      { id: 'storm_vortex', kicker: 'ULTRA RARE · STORM-03', name: '뇌신 폭풍 소용돌이', sub: '초고압 번개 폭풍', dur: 2.6, cam: 1 },
      { id: 'storm_judgement', kicker: 'ULTRA RARE · STORM-03', name: '천둥의 심판', sub: '연쇄 대낙뢰', dur: 2.4, cam: 2 }
    ],
    vibra: [
      { id: 'vibra_shadow5', kicker: 'ULTRA RARE · VIBRA-04', name: '섀도우 파이브', sub: '스텔스 분신 5기 일제 사격', dur: 2.4, cam: 1 },
      { id: 'vibra_dimension', kicker: 'ULTRA RARE · VIBRA-04', name: '디멘션 웨이브', sub: '차원 절단 충격파', dur: 2.4, cam: 2 }
    ],
    titan: [
      { id: 'titan_orbital', kicker: 'ULTRA RARE · TITAN-05', name: '위성 궤도 포격', sub: '궤도 위성 6연 폭격', dur: 2.6, cam: 1 },
      { id: 'titan_quad', kicker: 'ULTRA RARE · TITAN-05', name: '오버드라이브 쿼드', sub: '4발 초중포 일제 사격', dur: 2.4, cam: 2 }
    ]
  };
  SW.cinematic = {
    chance: 0.05, forceArmed: false, forceIdx: -1,
    rolls: 0, triggers: 0, byShip: {}, last: null,
    /* 기체의 시네마틱 1종을 확률로 뽑는다 — 5% 미달이면 null */
    roll: function (shipId) {
      this.rolls++;
      var hit = false;
      if (this.forceArmed) { hit = true; this.forceArmed = false; }
      else if (this.chance > 0 && Math.random() < this.chance) hit = true;
      if (!hit) return null;
      var list = SW.CINEMATICS[shipId] || SW.CINEMATICS.arc;
      var idx = this.forceIdx >= 0 ? (this.forceIdx % list.length) : Math.floor(Math.random() * list.length);
      this.forceIdx = -1;
      var cin = list[idx];
      this.triggers++; this.byShip[shipId] = (this.byShip[shipId] || 0) + 1; this.last = cin.id;
      return cin;
    },
    forceNext: function (idx) { this.forceArmed = true; this.forceIdx = idx == null ? -1 : idx; return true; },
    resetStats: function () { this.rolls = 0; this.triggers = 0; this.byShip = {}; this.last = null; },
    state: function () {
      return { chance: this.chance, rolls: this.rolls, triggers: this.triggers, byShip: this.byShip, last: this.last, forceArmed: this.forceArmed,
        kinds: Object.keys(SW.CINEMATICS).reduce(function (o, k) { o[k] = SW.CINEMATICS[k].length; return o; }, {}) };
    }
  };
})();
