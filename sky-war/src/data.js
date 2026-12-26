/* HEROES: SKY WAR — data.js : 기체 5종(필살기 3종) · 적 15종 · 50스테이지(5전선 × 10) · 테마 · 스토리 5편 */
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

    /* --- 전선 2 : VERDANT VALLEY (돌격 군단) --- */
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

    /* --- 전선 3 : ORBITAL FORTRESS (드론 함대) --- */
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

    /* --- 전선 4 : AETHER TEMPLE (발키리·서리 함대) --- */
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

    /* --- 전선 5 : INFINITY FRONT (타이탄 전함 호위) --- */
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
   *  5개 전선(챕터) 기본형 — 50스테이지 생성기의 원본 데이터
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

  /* ============================================================
   *  50스테이지 생성기 — 순차 난이도 곡선
   *   STAGE 01~50, 전선당 10스테이지
   *   · tier 1~4, 6~9 : 스테이지 수호기(경비함, GUARD)
   *   · tier 5         : 중간보스 (MID BOSS)
   *   · tier 10        : 챕터 보스 (CHAPTER BOSS)
   *   · 적 HP·탄속·탄막 밀도·웨이브 수/구성이 i(0~49)에 따라 단조 증가
   *   · v0.5.2 — SW.DIFF_SCALE = 1.20: v0.5.1 난이도 스케일 대비 +20%
   *     (적 HP · 적 탄속 · 적 사격 빈도 · 적 피해 · 웨이브 수량/추가 웨이브/간격 · 보스 HP·탄속·발사 간격·피해)
   * ============================================================ */
  SW.STAGE_COUNT = 50;
  SW.DIFF_SCALE = 1.20;             /* v0.5.2 난이도 +20% — 스테이지·적·보스 모든 난이도 계수에 곱한다 */
  SW.CHAPTERS = [];
  SW.STAGES = [];

  function pad2(n) { return n < 10 ? '0' + n : String(n); }

  function roundTo(v, d) { var p = Math.pow(10, d); return Math.round(v * p) / p; }

  function cloneAtk(a, sm, rm, dm) {
    var o = {};
    for (var k in a) o[k] = a[k];
    if (o.speed != null) o.speed = roundTo(o.speed * sm, 2);
    if (o.interval != null) o.interval = roundTo(o.interval * rm, 3);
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

  function makeBoss(ch, i, tier, kind) {
    var base = ch.boss;
    var D = SW.DIFF_SCALE;               // v0.5.2 난이도 +20% (보스 탄속·발사 간격·피해·HP ×1.20)
    var sm = (1 + i * 0.004) * D;        // 보스 탄속 1.20 → 1.44배
    var rm = 1 / ((1 + i * 0.005) * D);  // 발사 간격 0.83 → 0.67배 (20% 더 자주)
    var dm = (1 + i * 0.008) * D;        // 피해 1.20 → 1.67배
    var hpF, scF, sc, rx, ry, r, nm, cd, sh, att, att2;
    if (kind === 'chapter') {
      hpF = 1 + i * 0.055; sc = 1; scF = 1;
      nm = base.name; cd = base.code; sh = base.short; rx = base.rx; ry = base.ry; r = base.r;
      att = cloneAtkList(base.attacks, sm, rm, dm);
      att2 = cloneAtkList(base.attacks2, sm, rm, dm);
    } else if (kind === 'mid') {
      hpF = 0.55 * (1 + i * 0.06); sc = 0.84; scF = 0.45 * (1 + i * 0.01);
      nm = ch.midBoss.name; cd = ch.midBoss.code; sh = ch.midBoss.short; rx = roundTo(base.rx * 0.86, 1); ry = roundTo(base.ry * 0.86, 1); r = roundTo(base.r * 0.86, 1);
      att = cloneAtkList(base.attacks, sm, rm * 1.1, dm * 0.9);
      att2 = cloneAtkList(base.attacks2.slice(0, 4), sm, rm * 1.1, dm * 0.9);
    } else {
      hpF = 0.26 * (1 + i * 0.06); sc = 0.66; scF = 0.18 * (1 + i * 0.02);
      nm = ch.guardBoss.name; cd = ch.guardBoss.code; sh = ch.guardBoss.short; rx = roundTo(base.rx * 0.66, 1); ry = roundTo(base.ry * 0.66, 1); r = roundTo(base.r * 0.66, 1);
      att = cloneAtkList(base.attacks.slice(0, 3), sm, rm * 1.15, dm * 0.82);
      att2 = cloneAtkList(base.attacks.slice(1, 4), sm, rm * 1.15, dm * 0.82);
    }
    return {
      kind: kind, chapter: ch.idx, tier: tier, scale: sc,
      code: cd, name: nm, short: sh,
      hp: Math.max(200, Math.round(base.hp * hpF * D)),
      rx: rx, ry: ry, r: r,
      score: Math.round(base.score * scF * (1 + i * 0.02)),
      attacks: att, attacks2: att2
    };
  }

  function scaleOpts(o, gapMul) {
    if (!o) return undefined;
    var n = {};
    for (var k in o) n[k] = o[k];
    if (n.gap != null) n.gap = roundTo(Math.max(0.1, n.gap * gapMul), 3);
    if (n.delay != null) n.delay = roundTo(Math.max(0.12, n.delay * gapMul), 3);
    return n;
  }

  function scaleCount(kind, role, n, boost, tier, c) {
    var D = SW.DIFF_SCALE;                            // v0.5.2 난이도 +20%
    if (role === 'c') {
      return Math.min(4, Math.round((n + Math.floor(tier / 4) + Math.floor(c * 0.5)) * D));
    }
    var cap = role === 'b' ? Math.round(9 * D) : Math.round(14 * D);   // 수량 상한 9→11(b) · 14→17(a)
    return Math.max(1, Math.min(cap, Math.round(n * boost)));
  }

  function genWaves(ch, i, tier, length) {
    var src = ch.waves;
    var D = SW.DIFF_SCALE;                            // v0.5.2 난이도 +20%
    var boost = (1 + tier * 0.08 + ch.idx * 0.17) * D; // 수량 배율 1.20 → 2.88배
    var gapMul = Math.max(0.52, (1 - i * 0.008) / D);  // 스트림 간격 압축(0.83 → 0.52배 · 20% 촘촘)
    var list = [];
    var k, w, d;
    for (k = 0; k < src.length; k++) {
      w = src[k];
      d = [w[0], w[1], w[2], scaleCount(w[1], w[2], w[3], boost, tier, ch.idx), scaleOpts(w[4], gapMul)];
      list.push(d);
    }
    var lastT = src[src.length - 1][0];
    var extraN = Math.round(tier * 0.7 + ch.idx * 1.3);   // 0 → 최대 ~12개 추가 웨이브 (웨이브 수 구조 유지)
    for (k = 0; k < extraN; k++) {
      var e = ch.extras[k % ch.extras.length];
      var t = 1.1 + (lastT - 1.1) * (k + 0.5) / extraN;
      list.push([t, e[0], e[1], scaleCount(e[0], e[1], e[2], boost, tier, ch.idx), scaleOpts(e[3], gapMul)]);
    }
    list.sort(function (a, b) { return a[0] - b[0]; });
    var span = length - 2.2 - 1.0;
    for (k = 0; k < list.length; k++) {
      list[k][0] = roundTo(1.0 + (list[k][0] - 1.1) * span / (lastT - 1.1), 2);
      if (list[k][0] < 0.8) list[k][0] = 0.8;
      if (list[k][0] > length - 1.2) list[k][0] = roundTo(length - 1.2, 2);
    }
    return list;
  }

  (function buildStages() {
    var D = SW.DIFF_SCALE;                            // v0.5.2 난이도 +20%
    for (var c = 0; c < CHAPTERS.length; c++) {
      var ch = CHAPTERS[c];
      SW.CHAPTERS.push({
        idx: c, code: ch.code, name: ch.name, tag: ch.tag, theme: ch.theme, bgm: ch.bgm,
        clearBonus: ch.clearBonus, roles: ch.roles, names: ch.names, midBoss: ch.midBoss, guardBoss: ch.guardBoss
      });
      for (var tier = 0; tier < 10; tier++) {
        var i = c * 10 + tier;
        var kind = tier === 9 ? 'chapter' : (tier === 4 ? 'mid' : 'guard');
        var length = roundTo(32 + c * 2 + tier * 1.1, 1);
        var waves = genWaves(ch, i, tier, length);
        var boss = makeBoss(ch, i, tier, kind);
        var total = 0, maxHeavy = 0;
        for (var w = 0; w < waves.length; w++) {
          total += waves[w][3];
          if (waves[w][2] === 'c') maxHeavy += waves[w][3];
        }
        var hpMul = roundTo((1 + i * 0.07 + Math.pow(i / 49, 2) * 1.1) * D, 3);   // 적 HP 1.20 → 6.64배
        var spdMul = roundTo((1 + i * 0.006) * D, 3);                               // 적 탄속 1.20 → 1.55배
        var rateMul = roundTo(1 / ((1 + i * 0.007) * D), 3);                         // 적 사격 간격 0.83 → 0.62배 (20% 더 자주)
        var dmgMul = roundTo((1 + i * 0.004) * D, 3);                               // 적 피해 1.20 → 1.44배
        var kindLabel = kind === 'chapter' ? '챕터 보스' : (kind === 'mid' ? '중간보스' : '전초 구역');
        SW.STAGES.push({
          idx: i, no: pad2(i + 1), chapter: c, chapterStage: tier + 1, tier: tier,
          code: ch.code, chapterName: ch.name, name: ch.names[tier],
          tag: ch.tag + ' · ' + kindLabel,
          theme: ch.theme, length: length,
          clearBonus: Math.round(ch.clearBonus * (0.35 + tier * 0.075) * (1 + c * 0.2)),
          roles: ch.roles, bgm: ch.bgm,
          waves: waves, boss: boss,
          hpMul: hpMul, spdMul: spdMul, rateMul: rateMul, dmgMul: dmgMul,
          waveCount: waves.length, enemyTotal: total,
          level: i + 1,
          threat: Math.min(10, 1 + Math.floor(i / 5))   // 1~10 단계 위협도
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
   *  stage: 챕터 첫 스테이지 인덱스 (0, 10, 20, 30, 40 = STAGE 01, 11, 21, 31, 41) — chapter: 0~4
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
  SW.chapterOf = function (stageIdx) { return Math.max(0, Math.min(4, Math.floor((stageIdx || 0) / 10))); };
  SW.storyForStage = function (si) {
    var c = SW.chapterOf(si);
    for (var i = 0; i < SW.STORIES.length; i++) if (SW.STORIES[i].chapter === c) return SW.STORIES[i];
    return SW.STORIES[0];
  };
  SW.storyIndexForStage = function (si) { return SW.chapterOf(si); };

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
