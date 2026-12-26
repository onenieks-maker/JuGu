/* HEROES: SKY WAR — data.js : 기체 5종 · 적 15종 · 스테이지 5개(웨이브·보스) · 테마 */
(function () {
  'use strict';
  var SW = window.SW;

  /* ============================================================
   *  플레이어 기체 5종 (오리지널 코드네임 — 상표/저작권 침해 없음)
   * ============================================================ */
  SW.SHIPS = [
    {
      id: 'arc', code: 'ARC-01', alias: '', name: '아크 스트라이커', role: '에너지 빔 · 유도 미사일',
      model: 'arc', color: '#ff4b3e', accent: '#ffc24a', glow: '#7fe9ff',
      hp: 100, speed: 62, fireEvery: 0.11, startMissiles: 1, startShield: 0,
      stats: { atk: 4, rate: 3, hull: 3, spd: 4, ult: 4 },
      mainName: '트윈 펄스 캐논', subName: '스마트 마이크로 미사일', ultName: '오버드라이브 비전',
      desc: '균형형 선도기. 빠른 에너지 펄스와 유도 미사일로 모든 전선에 대응한다.',
      ultDesc: '2.8초간 전방으로 초고출력 관통 빔을 발사한다. 빔에 닿는 적탄은 소멸한다.',
      unlock: {}, unlockText: '기본 지급'
    },
    {
      id: 'aegis', code: 'AEGIS-02', alias: '', name: '이지스 실드윙', role: '원형 방패 탄막 · 방어막',
      model: 'aegis', color: '#3d7dff', accent: '#d9e3f2', glow: '#7fe0ff',
      hp: 115, speed: 56, fireEvery: 0.13, startMissiles: 0, startShield: 1,
      stats: { atk: 3, rate: 2, hull: 4, spd: 3, ult: 4 },
      mainName: '실드 디스크 팬', subName: '리턴 실드', ultName: '이지스 노바',
      desc: '원형 실드를 부채꼴로 발사한다. 방어막이 적탄을 소거하고 한 번의 피격을 막는다.',
      ultDesc: '3중 확산 방패 충격파로 적탄을 소거하고 큰 피해를 준다. 4초간 무적 방어막.',
      unlock: { stage: 0, score: 15000 }, unlockText: 'STAGE 01 클리어 또는 누적 15,000점'
    },
    {
      id: 'storm', code: 'STORM-03', alias: 'MJOLNIR-X', name: '스톰 브레이커', role: '연쇄 번개 · 광역',
      model: 'storm', color: '#cfd8e4', accent: '#ffcc4d', glow: '#8ff0ff',
      hp: 95, speed: 60, fireEvery: 0.17, startMissiles: 0, startShield: 0,
      stats: { atk: 5, rate: 2, hull: 2, spd: 3, ult: 5 },
      mainName: '아크 해머 캐논', subName: '체인 썬더', ultName: '묠니르 폭풍',
      desc: '느리지만 무거운 번개탄이 적을 관통해 주변 적에게 연쇄 번개를 튕긴다.',
      ultDesc: '2.8초간 적과 보스에게 22연속 낙뢰를 내리꽂는다.',
      unlock: { stage: 1, score: 45000 }, unlockText: 'STAGE 02 클리어 또는 누적 45,000점'
    },
    {
      id: 'vibra', code: 'VIBRA-04', alias: '', name: '팬서 인터셉터', role: '고속 연사 · 충격파',
      model: 'vibra', color: '#8a5cff', accent: '#39f3c8', glow: '#b06bff',
      hp: 90, speed: 72, fireEvery: 0.062, startMissiles: 0, startShield: 0,
      stats: { atk: 3, rate: 5, hull: 2, spd: 5, ult: 4 },
      mainName: '비브라늄 게틀링', subName: '소닉 쇼크웨이브', ultName: '팬서 러시',
      desc: '최고 속도의 스텔스 기체. 가공할 연사력과 주기적인 충격파로 적탄을 쓸어낸다.',
      ultDesc: '3.2초간 시간이 느려지고 연사 속도가 2배가 되며 충격파가 방출된다.',
      unlock: { stage: 2, score: 90000 }, unlockText: 'STAGE 03 클리어 또는 누적 90,000점'
    },
    {
      id: 'titan', code: 'TITAN-05', alias: '', name: '타이탄 헤비', role: '광역 충격파 · 중장갑 파괴',
      model: 'titan', color: '#6d8a4e', accent: '#e8b23a', glow: '#ffb347',
      hp: 135, speed: 52, fireEvery: 0.21, startMissiles: 0, startShield: 0,
      stats: { atk: 5, rate: 1, hull: 5, spd: 2, ult: 5 },
      mainName: '헤비 모탈 캐논', subName: '트윈 로켓 포드', ultName: '타이탄 브레이커',
      desc: '중장갑 돌격함. 포탄이 폭발해 주변까지 피해를 주며 중장갑·보스에게 추가 피해를 준다.',
      ultDesc: '전 화면을 휩쓰는 3연속 충격파. 보스와 중장갑에 1.8배 피해를 준다.',
      unlock: { stage: 3, score: 160000 }, unlockText: 'STAGE 04 클리어 또는 누적 160,000점'
    }
  ];
  SW.shipById = function (id) {
    for (var i = 0; i < SW.SHIPS.length; i++) if (SW.SHIPS[i].id === id) return SW.SHIPS[i];
    return SW.SHIPS[0];
  };

  /* ============================================================
   *  적 유닛 15종 (스테이지별 3종)
   *  shape: arrow | wing | block | obelisk | ring | needle | orb
   * ============================================================ */
  SW.ENEMIES = {
    /* --- STAGE 01 : METRO SKYLINE (VEX 침공 편대) --- */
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

    /* --- STAGE 02 : VERDANT VALLEY (돌격 군단) --- */
    raptor: {
      name: '랩터 윙', hp: 22, r: 1.7, score: 150, speed: 16, shape: 'arrow', size: 1.05,
      color: '#3fd08a', accent: '#0f3b28', glow: '#8dffbf', drop: 0.06,
      fire: { every: 2.8, k: 'aim', n: 1, speed: 30, dmg: 10, r: 0.55, color: '#b6ff6a' }
    },
    totem_turret: {
      name: '토템 터렛', hp: 46, r: 2.6, score: 280, speed: 12, shape: 'obelisk', size: 1.25,
      color: '#8fd16a', accent: '#e0b24a', glow: '#d6ff6a', drop: 0.12,
      fire: { every: 0.17, k: 'spiral', arms: 1, spin: 0.62, speed: 21, dmg: 10, r: 0.6, color: '#b6ff6a' }
    },
    brute_glider: {
      name: '브루트 글라이더', hp: 110, r: 3.6, score: 700, speed: 6, shape: 'block', size: 1.75,
      color: '#6f7a3f', accent: '#ffb14a', glow: '#ffb14a', drop: 0.55, armor: true,
      fire: { every: 2.2, k: 'fan', n: 5, arc: 54, speed: 22, dmg: 11, r: 0.65, color: '#ffb14a' }
    },

    /* --- STAGE 03 : ORBITAL FORTRESS (드론 함대) --- */
    sentinel: {
      name: '센티널 드론', hp: 16, r: 1.6, score: 140, speed: 14, shape: 'ring', size: 1.0,
      color: '#3d7d9c', accent: '#7fd8ff', glow: '#7fd8ff', drop: 0.06,
      fire: { every: 2.2, k: 'fan', n: 2, arc: 10, speed: 29, dmg: 10, r: 0.55, color: '#7fd8ff' }
    },
    arc_lancer: {
      name: '아크 랜서', hp: 28, r: 1.8, score: 220, speed: 13, shape: 'needle', size: 1.1,
      color: '#a8324f', accent: '#ff6b8a', glow: '#ff5c8a', drop: 0.1,
      fire: { every: 1.9, k: 'aim', n: 1, speed: 46, dmg: 12, r: 0.5, color: '#ff5c8a', shape: 'lance' }
    },
    omega_relay: {
      name: '오메가 릴레이', hp: 90, r: 3.2, score: 650, speed: 6, shape: 'orb', size: 1.6,
      color: '#8a6a1e', accent: '#ffd24a', glow: '#ffd24a', drop: 0.6,
      fire: { every: 2.6, k: 'ring', n: 12, speed: 19, dmg: 10, r: 0.6, color: '#ffd24a' }
    },

    /* --- STAGE 04 : AETHER TEMPLE (발키리·서리 함대) --- */
    frost_valkyrie: {
      name: '프로스트 발키리', hp: 30, r: 1.8, score: 200, speed: 13, shape: 'wing', size: 1.1,
      color: '#5a8fb8', accent: '#e8f6ff', glow: '#9fe6ff', drop: 0.08,
      fire: { every: 2.0, k: 'fan', n: 5, arc: 44, speed: 23, dmg: 10, r: 0.55, color: '#9fe6ff' }
    },
    rune_warden: {
      name: '룬 워든', hp: 58, r: 2.4, score: 320, speed: 8, shape: 'obelisk', size: 1.3,
      color: '#6a5a9c', accent: '#c8a6ff', glow: '#c8a6ff', drop: 0.45, armor: true,
      fire: { every: 2.8, k: 'orb', n: 2, speed: 14, dmg: 12, r: 0.8, color: '#c8a6ff', homing: 0.8 }
    },
    dawn_spear: {
      name: '던 스피어', hp: 36, r: 1.9, score: 260, speed: 15, shape: 'needle', size: 1.15,
      color: '#b89040', accent: '#ffe2a0', glow: '#ffe2a0', drop: 0.1,
      fire: { every: 2.1, k: 'fan', n: 3, arc: 16, speed: 31, dmg: 11, r: 0.55, color: '#ffe2a0' }
    },

    /* --- STAGE 05 : INFINITY FRONT (타이탄 전함 호위) --- */
    void_wraith: {
      name: '보이드 레이스', hp: 42, r: 1.9, score: 260, speed: 14, shape: 'wing', size: 1.15,
      color: '#4a2f7a', accent: '#d18aff', glow: '#d18aff', drop: 0.08,
      fire: { every: 1.8, k: 'fan', n: 4, arc: 42, speed: 25, dmg: 11, r: 0.55, color: '#d18aff' }
    },
    colossus: {
      name: '콜로서스 터렛', hp: 140, r: 3.8, score: 800, speed: 6, shape: 'block', size: 1.9,
      color: '#5e5340', accent: '#ffd24a', glow: '#ffd24a', drop: 0.6, armor: true,
      fire: { every: 2.1, k: 'ring', n: 14, speed: 20, dmg: 11, r: 0.65, color: '#ffd24a' }
    },
    void_wing: {
      name: '보이드 윙', hp: 60, r: 2.2, score: 360, speed: 11, shape: 'orb', size: 1.4,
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
    }
  };

  /* ============================================================
   *  스테이지 5개
   * ============================================================ */
  SW.STAGES = [
    {
      no: '01', code: 'METRO SKYLINE', name: '메트로 상공', tag: '외계 침공 편대 — VEX RAID',
      theme: 0, length: 40, clearBonus: 5000, roles: { a: 'vex_dart', b: 'vex_wasp', c: 'hive_carrier' },
      bgm: 'Sky War — Metro Overdrive (오케스트라 메탈)',
      waves: [
        [1.2, 'v', 'a', 5], [3.6, 'sine', 'a', 5, { delay: 0.24 }], [6.0, 'line', 'b', 3], [8.4, 'stream', 'a', 6, { gap: 0.26 }],
        [10.8, 'v', 'a', 7], [12.6, 'hover', 'b', 3, { y: 30 }], [15.0, 'side', 'a', 6], [17.4, 'stream', 'b', 4, { gap: 0.45 }],
        [19.8, 'v', 'a', 7], [21.6, 'hover', 'c', 1, { y: 33, hold: 9 }], [23.6, 'sine', 'b', 4, { delay: 0.32 }],
        [25.8, 'line', 'a', 7], [28.0, 'hover', 'b', 4, { y: 28 }], [30.2, 'stream', 'a', 8, { gap: 0.2 }],
        [32.4, 'hover', 'c', 2, { y: 32, hold: 8 }], [35.0, 'v', 'a', 9], [37.2, 'stream', 'b', 5, { gap: 0.36 }]
      ],
      boss: {
        code: 'HIVE MOTHERSHIP VEX-01', name: '하이브 마더십 VEX-01', short: '하이브 마더십', hp: 4800, rx: 13, ry: 6.5, r: 11, score: 15000,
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
      no: '02', code: 'VERDANT VALLEY', name: '정글 요새 계곡', tag: '돌격 군단 — BRUTE LEGION',
      theme: 1, length: 42, clearBonus: 6500, roles: { a: 'raptor', b: 'totem_turret', c: 'brute_glider' },
      bgm: 'Sky War — Verdant Siege (일렉트로닉 메탈)',
      waves: [
        [1.2, 'v', 'a', 5], [3.4, 'stream', 'a', 6, { gap: 0.24 }], [5.6, 'hover', 'b', 2, { y: 31 }], [8.0, 'line', 'a', 6],
        [10.2, 'side', 'a', 6], [12.2, 'hover', 'c', 1, { y: 32 }], [14.4, 'dive', 'a', 5, { gap: 0.22 }],
        [16.8, 'hover', 'b', 3, { y: 29 }], [19.2, 'v', 'a', 7], [21.2, 'dive', 'a', 5, { gap: 0.2 }],
        [23.2, 'hover', 'c', 1, { y: 32 }], [25.2, 'stream', 'a', 8, { gap: 0.18 }], [27.6, 'hover', 'b', 3, { y: 28 }],
        [29.8, 'side', 'a', 7], [31.8, 'dive', 'a', 6, { gap: 0.18 }], [33.8, 'hover', 'c', 2, { y: 31 }],
        [36.0, 'v', 'a', 9], [38.2, 'stream', 'a', 8, { gap: 0.16 }]
      ],
      boss: {
        code: 'IRONMAUL WARLORD', name: '아이언몰 워로드', short: '아이언몰 워로드', hp: 5800, rx: 13, ry: 6.8, r: 11, score: 21000,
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
      no: '03', code: 'ORBITAL FORTRESS', name: '궤도 요새', tag: '드론 함대 — DRONE ARMADA',
      theme: 2, length: 44, clearBonus: 8000, roles: { a: 'sentinel', b: 'arc_lancer', c: 'omega_relay' },
      bgm: 'Sky War — Orbital Siege (묵직한 오케스트라)',
      waves: [
        [1.2, 'v', 'a', 6], [3.4, 'line', 'b', 3], [5.6, 'sine', 'a', 6, { delay: 0.2 }], [8.0, 'stream', 'b', 5, { gap: 0.4 }],
        [10.2, 'hover', 'c', 1, { y: 32 }], [12.4, 'side', 'a', 7], [14.6, 'line', 'b', 4], [16.8, 'v', 'a', 8],
        [18.8, 'hover', 'c', 1, { y: 30 }], [20.8, 'stream', 'a', 9, { gap: 0.18 }], [23.0, 'sine', 'b', 5, { delay: 0.3 }],
        [25.2, 'hover', 'c', 2, { y: 32 }], [27.4, 'side', 'a', 8], [29.6, 'line', 'b', 5], [31.8, 'stream', 'a', 9, { gap: 0.16 }],
        [34.0, 'hover', 'c', 2, { y: 30 }], [36.2, 'v', 'a', 9], [38.4, 'line', 'b', 5]
      ],
      boss: {
        code: 'OMEGA CORE', name: '오메가 코어', short: '오메가 코어', hp: 7000, rx: 11, ry: 9, r: 10, score: 28000,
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
      no: '04', code: 'AETHER TEMPLE', name: '천공 신전', tag: '발키리·서리 함대 — FROST VALKYRIE',
      theme: 3, length: 44, clearBonus: 10000, roles: { a: 'frost_valkyrie', b: 'rune_warden', c: 'dawn_spear' },
      bgm: 'Sky War — Aether Storm (오케스트라 합창 메탈)',
      waves: [
        [1.2, 'v', 'a', 5], [3.4, 'sine', 'a', 6, { delay: 0.22 }], [5.6, 'hover', 'b', 2, { y: 31 }], [8.0, 'dive', 'c', 4, { gap: 0.26 }],
        [10.2, 'line', 'a', 6], [12.4, 'hover', 'b', 2, { y: 29 }], [14.6, 'side', 'a', 6], [16.8, 'dive', 'c', 5, { gap: 0.22 }],
        [19.0, 'v', 'a', 8], [21.2, 'hover', 'b', 3, { y: 31 }], [23.4, 'stream', 'a', 8, { gap: 0.18 }], [25.6, 'dive', 'c', 5, { gap: 0.2 }],
        [27.8, 'hover', 'b', 3, { y: 28 }], [30.0, 'line', 'a', 8], [32.2, 'stream', 'c', 6, { gap: 0.35 }], [34.4, 'hover', 'b', 4, { y: 30 }],
        [36.6, 'v', 'a', 9], [38.8, 'dive', 'c', 6, { gap: 0.18 }]
      ],
      boss: {
        code: 'AETHER GENERAL FROST', name: '천공 장군 프로스트', short: '천공 장군 프로스트', hp: 8200, rx: 13, ry: 7.2, r: 11, score: 36000,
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
      no: '05', code: 'INFINITY FRONT', name: '인피니티 우주 전장', tag: '초대형 타이탄 전함 — TITAN LEVIATHAN',
      theme: 4, length: 46, clearBonus: 15000, roles: { a: 'void_wraith', b: 'colossus', c: 'void_wing' },
      bgm: 'Sky War — Infinity War (대규모 전쟁 시네마틱)',
      waves: [
        [1.2, 'v', 'a', 5], [3.4, 'sine', 'a', 6, { delay: 0.2 }], [5.6, 'hover', 'c', 2, { y: 31 }], [7.8, 'line', 'a', 7],
        [10.0, 'hover', 'b', 1, { y: 33 }], [12.2, 'side', 'a', 7], [14.4, 'stream', 'c', 4, { gap: 0.4 }], [16.6, 'v', 'a', 8],
        [18.8, 'hover', 'b', 1, { y: 31 }], [21.0, 'dive', 'a', 6, { gap: 0.16 }], [23.2, 'hover', 'c', 3, { y: 30 }],
        [25.4, 'line', 'a', 8], [27.6, 'hover', 'b', 2, { y: 32 }], [29.8, 'stream', 'a', 9, { gap: 0.15 }],
        [32.0, 'sine', 'c', 4, { delay: 0.3 }], [34.2, 'v', 'a', 9], [36.4, 'hover', 'b', 2, { y: 30 }],
        [38.6, 'line', 'a', 9], [40.8, 'stream', 'a', 8, { gap: 0.14 }]
      ],
      boss: {
        code: 'TITAN LEVIATHAN', name: '타이탄 리바이어던', short: '타이탄 리바이어던', hp: 11000, rx: 17, ry: 9, r: 13, score: 50000,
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
   *  vid: media/story_<vid>.mp4 (빌드 시 data URI 내장), stage: 브리핑 연결 스테이지
   *  caps: [초, 자막] — 영상 길이(open 12s / 전선 8s)에 맞춘 자막 타임라인
   * ============================================================ */
  SW.STORIES = [
    {
      id: 'ep1', vid: 'story_00_opening', stage: 0, ep: 'EP.01', code: 'PROLOGUE · METRO SKYLINE', title: '궤도의 균열', dur: 12.0,
      caps: [
        [0.2, '2142년. 수도권 상공에 정체불명의 보라색 균열이 열렸다.'],
        [3.6, '외계 하이브 함대 VEX — 첫 침공 편대가 도시를 삼키기 시작한다.'],
        [7.0, '방어군은 시험용 요격기 5기를 출격시킨다. 코드네임 — SKY WAR.']
      ],
      brief: 'VEX 하이브 함대가 메트로 상공에 침입했다. 선도기 ARC-01을 비롯한 5기의 시험 비행선이 첫 출격에 나선다. 제1전선 METRO SKYLINE — 하이브 마더십 VEX-01을 격추하라.'
    },
    {
      id: 'ep2', vid: 'story_02_verdant', stage: 1, ep: 'EP.02', code: 'STAGE 02 · VERDANT VALLEY', title: '정글 요새 계곡', dur: 8.0,
      caps: [
        [0.2, 'VEX의 잔존 함대는 정글 요새 계곡으로 후퇴했다.'],
        [2.9, '중장갑 돌격 군단 브루트 레전드가 계곡을 장악하고,'],
        [5.2, '아이언몰 워로드가 포격을 준비한다.']
      ],
      brief: '제2전선 VERDANT VALLEY. 정글 계곡의 고대 요새에 자리 잡은 돌격 군단 BRUTE LEGION이 방어선을 밀어붙인다. 중장갑 목표에는 TITAN-05의 중화기가 유효하다. 보스 — 아이언몰 워로드.'
    },
    {
      id: 'ep3', vid: 'story_03_orbital', stage: 2, ep: 'EP.03', code: 'STAGE 03 · ORBITAL FORTRESS', title: '궤도 요새', dur: 8.0,
      caps: [
        [0.2, '궤도 요새 오메가 코어가 행성을 향해 포문을 열었다.'],
        [2.9, '드론 함대가 오메가 릴레이로 지휘 체계를 연결한다.'],
        [5.2, '요새의 고리를 끊어야 지상이 살아남는다.']
      ],
      brief: '제3전선 ORBITAL FORTRESS. 궤도 요새 OMEGA CORE의 드론 함대가 지상을 포격한다. 회전하는 방어 고리를 돌파해 코어를 침묵시켜라.'
    },
    {
      id: 'ep4', vid: 'story_04_aether', stage: 3, ep: 'EP.04', code: 'STAGE 04 · AETHER TEMPLE', title: '천공 신전', dur: 8.0,
      caps: [
        [0.2, '구름 위 천공 신전에 서리 함대가 나타났다.'],
        [2.9, '빛의 날개를 단 발키리 편대와 천공 장군 프로스트.'],
        [5.2, '폭풍과 낙뢰 속에서 최후의 방어선이 열린다.']
      ],
      brief: '제4전선 AETHER TEMPLE. 오로라와 폭풍이 감도는 천공 신전을 FROST VALKYRIE 함대가 지킨다. 천공 장군 프로스트를 격추하고 마지막 균열로 향하라.'
    },
    {
      id: 'ep5', vid: 'story_05_infinity', stage: 4, ep: 'EP.05', code: 'FINAL · INFINITY FRONT', title: '인피니티 최종전', dur: 8.0,
      caps: [
        [0.2, '우주의 끝, 인피니티 전장에 초대형 전함이 모습을 드러냈다.'],
        [2.9, '타이탄 리바이어던 — 다섯 전선을 이끌던 함대의 심장.'],
        [5.2, '5기의 비행선이 마지막 대형으로 돌진한다.']
      ],
      brief: '최종전선 INFINITY FRONT. 초대형 전함 TITAN LEVIATHAN이 균열 너머에서 모든 함대를 집결시켰다. 5기의 비행선, 모든 무기를 총동원해 최후의 결전을 치러라.'
    }
  ];
  SW.storyForStage = function (si) {
    for (var i = 0; i < SW.STORIES.length; i++) if (SW.STORIES[i].stage === si) return SW.STORIES[i];
    return SW.STORIES[0];
  };
})();
