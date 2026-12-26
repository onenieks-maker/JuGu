/* =====================================================================
 * HEROES: RISE OF LEGENDS — DATA (Phase 1)
 * 확장 가능한 데이터 스키마: HEROES_DB(30) / ENEMIES_DB(5) / BOSSES_DB(15) / CHAPTERS_DB(10×10)
 * ===================================================================== */
(function (global) {
  'use strict';

  const GAME_VERSION = 1;

  /* ---------------- 등급 ---------------- */
  const RARITIES = {
    common:    { id: 'common',    name: '일반', color: '#a7b0c0', mult: 1.00, order: 0 },
    uncommon:  { id: 'uncommon',  name: '고급', color: '#4ade80', mult: 1.35, order: 1 },
    rare:      { id: 'rare',      name: '희귀', color: '#38bdf8', mult: 1.75, order: 2 },
    epic:      { id: 'epic',      name: '영웅', color: '#a78bfa', mult: 2.30, order: 3 },
    legendary: { id: 'legendary', name: '전설', color: '#fb923c', mult: 3.00, order: 4 },
    mythic:    { id: 'mythic',    name: '신화', color: '#f43f5e', mult: 4.00, order: 5 }
  };
  const RARITY_LIST = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic'];

  /* ---------------- 장비 슬롯 ---------------- */
  const SLOTS = [
    { id: 'weapon',    name: '무기',      stat: 'atk',  icon: '⚔' },
    { id: 'armor',     name: '갑옷',      stat: 'hp',   icon: '🛡' },
    { id: 'helmet',    name: '헬멧',      stat: 'def',  icon: '⛑' },
    { id: 'gloves',    name: '장갑',      stat: 'crit', icon: '✊' },
    { id: 'shoes',     name: '신발',      stat: 'spd',  icon: '👟' },
    { id: 'accessory', name: '특수 장신구', stat: 'atk',  icon: '💎' }
  ];
  const SLOT_MAP = {};
  SLOTS.forEach(function (s) { SLOT_MAP[s.id] = s; });

  const ITEM_NAMES = {
    weapon:    ['아크 블래스터', '플라즈마 커터', '스톰 해머', '스타 랜스', '타이탄 피스트'],
    armor:     ['티타늄 슈트', '나노 아머', '플라즈마 플레이트', '가디언 아머', '오메가 코어 슈트'],
    helmet:    ['전술 헬름', '비전 마스크', '아크 크라운', '스톰 헬름', '네메시스 헬멧'],
    gloves:    ['리펄서 건틀릿', '전격 장갑', '타이탄 그립', '섀도우 클로', '오메가 건틀릿'],
    shoes:     ['스러스터 부츠', '질풍 부츠', '아크 그리브', '스톰 워커', '위상 부츠'],
    accessory: ['에너지 코어', '아크 리액터', '스톰 룬', '스타 릴릭', '오메가 크리스탈']
  };

  const STAT_LABEL = { atk: '공격력', hp: '체력', def: '방어력', crit: '치명타', spd: '이동속도' };

  /* ---------------- 영웅 30종 ---------------- */
  // 실전 3인은 playable:true + 전체 스킬/스탯. 나머지 27명은 Phase 2 확장용 도감 데이터.
  const HEROES_DB = {
    /* ===== PLAYABLE 3 ===== */
    mymanman: {
      id: 'mymanman', num: 1, name: '아이언맨', title: '아크 하이브리드', role: '하이브리드',
      tags: ['원거리', '근접', '기계', '비행'], element: '아크', rarity: '신화', playable: true,
      art: 'assets/hero_mymanman.jpg',
      color: '#e53935', color2: '#ffca28', glow: '#5fe6ff', eye: '#7ff0ff',
      desc: '아크 리액터를 심장에 품은 비행형 하이브리드 영웅. 근접에서도 원거리에서도 에너지 공세를 퍼붓는다.',
      base: { hp: 1100, atk: 128, def: 64, spd: 265, atkSpd: 1.55, crit: 0.12 },
      growth: { hp: 72, atk: 9.2, def: 3.6 },
      skills: [
        { id: 'basic',    key: 'J', name: '아크 에너지 샷',      type: '기본 공격', cd: 0.42, mult: 1.00, desc: '손바닥 리펄서에서 아크 에너지를 발사한다. 원거리·공중 적 모두 타격.' },
        { id: 'active',   key: 'K', name: '리펄서 빔',           type: '액티브',    cd: 5.0,  mult: 3.20, desc: '전방으로 관통하는 고출력 리펄서 빔을 발사한다. 경로 위 모든 적 타격.' },
        { id: 'special',  key: 'L', name: '유도 미사일 포격',    type: '특수',      cd: 9.0,  mult: 4.40, desc: '6발의 유도 미사일을 발사해 적을 추격 폭격한다.' },
        { id: 'ultimate', key: 'R', name: '유니빔 오버드라이브', type: '궁극기',    cd: 0,    mult: 13.0, desc: '아크 리액터를 개방해 화면을 가로지르는 거대 빔을 발사한다. 방패 무시.' }
      ],
      support: { name: '리펄서 일제사격', desc: '교체 등장 시 유도 미사일 3발을 낙하시킨다.' }
    },
    captain: {
      id: 'captain', num: 2, name: '캡틴 아메리카', title: '인디스트럭터블 가디언', role: '탱커',
      tags: ['근접', '탱커', '방패'], element: '물리', rarity: '전설', playable: true,
      art: 'assets/hero_captain.jpg',
      color: '#1e56d6', color2: '#e53935', glow: '#9fd0ff', eye: '#dbe9ff',
      desc: '불굴의 신념으로 팀의 최전선을 지키는 방패의 수호자. 공격을 받아내고 반격의 충격파로 되돌려준다.',
      base: { hp: 1450, atk: 108, def: 92, spd: 245, atkSpd: 1.45, crit: 0.08 },
      growth: { hp: 92, atk: 7.8, def: 5.2 },
      skills: [
        { id: 'basic',    key: 'J', name: '방패 타격',             type: '기본 공격', cd: 0.46, mult: 1.05, desc: '강화 방패로 전방 적을 강하게 밀쳐낸다.' },
        { id: 'active',   key: 'K', name: '방패 부메랑 투척',      type: '액티브',    cd: 6.0,  mult: 2.40, desc: '회전하는 방패를 투척해 최대 5명의 적 사이를 연속 바운스한다.' },
        { id: 'special',  key: 'L', name: '방어 반격 쇼크웨이브',  type: '특수',      cd: 10.0, mult: 3.60, desc: '1초간 방어 태세로 피해를 80% 경감하고, 피격 또는 종료 시 충격파로 적을 띄워버린다.' },
        { id: 'ultimate', key: 'R', name: '어셈블 실드 스톰',      type: '궁극기',    cd: 0,    mult: 11.5, desc: '에너지 방패 회오리를 방출해 주변을 4연속 충격파로 휩쓸고 적을 공중으로 띄운다.' }
      ],
      support: { name: '실드 토스', desc: '교체 등장 시 방패를 던져 최대 3명의 적을 타격한다.' }
    },
    thor: {
      id: 'thor', num: 13, name: '토르', title: '천둥의 폭풍신', role: '마법사',
      tags: ['마법', '광역', '천둥', '신'], element: '번개', rarity: '신화', playable: true,
      art: 'assets/hero_thor.jpg',
      color: '#8fa6c4', color2: '#c62828', glow: '#7fdcff', eye: '#bfefff',
      desc: '폭풍과 번개를 부르는 천둥의 신. 느리지만 강력한 망치와 광역 낙뢰로 전장을 초토화한다.',
      base: { hp: 1020, atk: 142, def: 58, spd: 240, atkSpd: 1.15, crit: 0.10 },
      growth: { hp: 64, atk: 10.2, def: 3.2 },
      skills: [
        { id: 'basic',    key: 'J', name: '번개 망치 강타',       type: '기본 공격', cd: 0.62, mult: 1.25, desc: '뇌전을 두른 망치를 내리쳐 적을 기절시킨다.' },
        { id: 'active',   key: 'K', name: '스톰 해머 투척',        type: '액티브',    cd: 5.5,  mult: 3.00, desc: '회전하는 망치를 던져 전방의 모든 적을 관통하고 번개를 연쇄시킨다.' },
        { id: 'special',  key: 'L', name: '천둥 낙뢰',             type: '특수',      cd: 10.0, mult: 4.00, desc: '5개의 낙뢰를 유도해 적들을 공중으로 띄운다. (타격당 0.8배)' },
        { id: 'ultimate', key: 'R', name: '라그나로크 썬더폴',     type: '궁극기',    cd: 0,    mult: 13.0, desc: '폭풍을 소환해 화면 전체에 12연속 낙뢰를 퍼붓는다. 방패 무시.' }
      ],
      support: { name: '천둥 소환', desc: '교체 등장 시 적 위치에 낙뢰 2연타를 떨어뜨린다.' }
    },

    /* ===== CODEX 27 (Phase 2 확장 예정) ===== */
    hulkman:  { id: 'hulkman',  num: 3,  name: '헐크',          role: '탱커',   tags: ['근접', '탱커'],       element: '물리', rarity: '전설', desc: '분노가 강해질수록 거대해지는 괴력의 근접 탱커.' },
    blackpantherman: { id: 'blackpantherman', num: 4, name: '블랙 팬서', role: '근접', tags: ['근접', '기계'], element: '물리', rarity: '영웅', desc: '초고속 연속 격투로 적의 빈틈을 찢는다.' },
    wolfman:  { id: 'wolfman',  num: 5,  name: '울버린',          role: '근접',   tags: ['근접', '야수'],       element: '물리', rarity: '희귀', desc: '발톱 연속 공격으로 적을 갈기갈기 찢는다.' },
    deadpoolman: { id: 'deadpoolman', num: 6, name: '데드풀',   role: '근접',   tags: ['근접', '쌍검'],       element: '물리', rarity: '영웅', desc: '쌍검과 재생 능력으로 쓰러져도 다시 일어난다.' },
    doctorstrange: { id: 'doctorstrange', num: 7, name: '닥터 스트레인지', role: '마법사', tags: ['원거리', '마법', '공간'], element: '마법', rarity: '희귀', desc: '붉은 망토의 차원 마법사. 비전 마법과 공간 이동으로 전장을 지배한다.' },
    spiderboy: { id: 'spiderboy', num: 8, name: '스파이더맨',  role: '원거리', tags: ['원거리', '기동'],     element: '물리', rarity: '영웅', desc: '거미줄과 공중 이동으로 적진을 자유롭게 누빈다.' },
    windranger: { id: 'windranger', num: 9, name: '윈드 레인저',  role: '원거리', tags: ['원거리', '바람'],     element: '바람', rarity: '희귀', desc: '바람을 실은 화살로 먼 거리의 적을 꿰뚫는다.' },
    laserman:  { id: 'laserman',  num: 10, name: '사이클롭스',     role: '원거리', tags: ['원거리', '기계'],     element: '빛',   rarity: '영웅', desc: '광선 공격으로 전장을 가로지르는 레이저를 쏜다.' },
    stormhunter: { id: 'stormhunter', num: 11, name: '스톰',  role: '원거리', tags: ['원거리', '천둥'],     element: '번개', rarity: '영웅', desc: '번개 투척으로 적의 무리를 감전시킨다.' },
    sniperx:   { id: 'sniperx',   num: 12, name: '스나이퍼 X',    role: '원거리', tags: ['원거리', '정밀'],     element: '물리', rarity: '전설', desc: '초장거리 저격으로 화면 밖의 적도 노린다.' },
    drstrangeman: { id: 'drstrangeman', num: 14, name: '닥터 스트레인지', role: '마법사', tags: ['마법', '공간'], element: '마법', rarity: '전설', desc: '공간 이동과 마법으로 시간과 차원을 다룬다.' },
    psychia:   { id: 'psychia',   num: 15, name: 'PSYCHIA',       role: '마법사', tags: ['마법', '염력'],       element: '정신', rarity: '영웅', desc: '염력과 정신 공격으로 적을 조종한다.' },
    shadow:    { id: 'shadow',    num: 16, name: '섀도우',        role: '마법사', tags: ['마법', '그림자'],     element: '암흑', rarity: '희귀', desc: '그림자 분신을 소환해 적을 현혹한다.' },
    frozenqueen: { id: 'frozenqueen', num: 17, name: '프로즌 퀸', role: '마법사', tags: ['마법', '얼음'],       element: '얼음', rarity: '영웅', desc: '얼음 광역 공격으로 적을 얼려버린다.' },
    firelord:  { id: 'firelord',  num: 18, name: '파이어로드',  role: '마법사', tags: ['마법', '화염'],       element: '화염', rarity: '영웅', desc: '화염 폭발로 전장을 불바다로 만든다.' },
    antboy:    { id: 'antboy',    num: 19, name: '마이크로 앤트', role: '특수', tags: ['근접', '크기변환'],   element: '물리', rarity: '희귀', desc: '크기를 변환해 거대화하거나 적진에 침투한다.' },
    visionx:   { id: 'visionx',   num: 20, name: '비전',        role: '특수',   tags: ['원거리', '기계'],     element: '빛',   rarity: '영웅', desc: '에너지 투과 공격으로 방어를 무시한다.' },
    starguardian: { id: 'starguardian', num: 21, name: '스타 가디언', role: '특수', tags: ['원거리', '우주'],  element: '우주', rarity: '전설', desc: '우주 에너지를 다루는 은하의 수호자.' },
    mechanicZ: { id: 'mechanicZ', num: 22, name: '메카닉 Z',      role: '특수',   tags: ['원거리', '기계'],     element: '기계', rarity: '희귀', desc: '로봇을 소환해 전장을 지원한다.' },
    shieldmaster: { id: 'shieldmaster', num: 23, name: '실드 마스터', role: '탱커', tags: ['탱커', '방패'],   element: '물리', rarity: '영웅', desc: '팀 전체의 방어를 강화하는 결계를 펼친다.' },
    bladeking: { id: 'bladeking', num: 24, name: '블레이드 킹',   role: '근접',   tags: ['근접', '검술'],       element: '물리', rarity: '전설', desc: '검술 특화로 눈 깜짝할 사이에 적을 베어낸다.' },
    cyborgx:   { id: 'cyborgx',   num: 25, name: '사이보그 X',    role: '특수',   tags: ['근접', '기계'],       element: '기계', rarity: '영웅', desc: '기계 신체 강화로 압도적인 근접 화력을 발휘한다.' },
    teleporter: { id: 'teleporter', num: 26, name: '텔레포터',    role: '특수',   tags: ['원거리', '공간'],     element: '마법', rarity: '희귀', desc: '순간이동으로 적의 후방을 기습한다.' },
    neon:      { id: 'neon',      num: 27, name: '네온',          role: '원거리', tags: ['원거리', '빛'],       element: '빛',   rarity: '영웅', desc: '빛 에너지를 응집해 광선을 쏟아낸다.' },
    titanzero: { id: 'titanzero', num: 28, name: '타이탄 제로',   role: '탱커',   tags: ['근접', '탱커'],       element: '물리', rarity: '신화', desc: '거대화해 전장을 뒤덮는 최강의 방벽.' },
    dragonknight: { id: 'dragonknight', num: 29, name: '드래곤 나이트', role: '특수', tags: ['근접', '화염'],   element: '화염', rarity: '전설', desc: '용의 화염을 두른 기사가 전장을 불태운다.' },
    galaxywalker: { id: 'galaxywalker', num: 30, name: '갤럭시 워커', role: '마법사', tags: ['마법', '우주'],   element: '우주', rarity: '신화', desc: '중력과 우주 공격으로 별을 떨어뜨린다.' }
  };
  // 등급 표기(한글) → RARITIES 키로 정규화
  (function () {
    const map = { '일반': 'common', '고급': 'uncommon', '희귀': 'rare', '영웅': 'epic', '전설': 'legendary', '신화': 'mythic' };
    Object.keys(HEROES_DB).forEach(function (k) {
      const h = HEROES_DB[k];
      if (map[h.rarity]) h.rarity = map[h.rarity];
    });
  })();
  // 코드스 순서 정렬용 배열
  const HERO_LIST = Object.keys(HEROES_DB).map(function (k) { return HEROES_DB[k]; })
    .sort(function (a, b) { return a.num - b.num; });
  const PLAYABLE_HERO_IDS = ['mymanman', 'captain', 'thor'];

  /* ---------------- 일반 적 5종 ---------------- */
  const ENEMIES_DB = {
    trooper: {
      id: 'trooper', name: '돌격 보병', eng: 'ASSAULT TROOPER',
      desc: '소총과 근접 돌격으로 영웅에게 달려드는 기본 병력.',
      hp: 230, atk: 17, spd: 150, def: 6, range: 68, attackCd: 1.35,
      scale: 1.0, color: '#4b5563', accent: '#ef4444', air: false, behavior: 'melee'
    },
    gunner: {
      id: 'gunner', name: '원거리 에너지 사수', eng: 'ENERGY GUNNER',
      desc: '에너지 탄을 발사하며 거리를 유지하는 사수형 병력.',
      hp: 165, atk: 19, spd: 95, def: 4, range: 330, attackCd: 2.1,
      scale: 0.96, color: '#374151', accent: '#f97316', air: false, behavior: 'ranged'
    },
    bulwark: {
      id: 'bulwark', name: '방패 중장갑병', eng: 'SHIELD BULWARK',
      desc: '전면 방패로 기본 공격 피해를 65% 경감하는 중장갑 병력.',
      hp: 560, atk: 25, spd: 62, def: 16, range: 88, attackCd: 2.2,
      scale: 1.2, color: '#1f2937', accent: '#fbbf24', air: false, behavior: 'shield'
    },
    drone: {
      id: 'drone', name: '공중 드론', eng: 'AERIAL DRONE',
      desc: '공중을 선회하며 폭탄을 투하하는 비행체. 근접 공격은 피해가 40% 감소한다.',
      hp: 135, atk: 15, spd: 190, def: 2, range: 260, attackCd: 2.5,
      scale: 0.85, color: '#111827', accent: '#38bdf8', air: true, behavior: 'drone'
    },
    sorcerer: {
      id: 'sorcerer', name: '암흑 술사', eng: 'DARK SORCERER',
      desc: '원거리에서 암흑 구체와 예고 원형 마법진을 사용하는 술사.',
      hp: 280, atk: 26, spd: 78, def: 7, range: 350, attackCd: 2.6,
      scale: 1.0, color: '#2e1065', accent: '#c084fc', air: false, behavior: 'caster'
    }
  };
  const ENEMY_LIST = Object.keys(ENEMIES_DB).map(function (k) { return ENEMIES_DB[k]; });

  /* ---------------- 보스 15종 ---------------- */
  const BOSSES_DB = {
    destroyer: {
      id: 'destroyer', name: 'DESTROYER', kor: '파괴자', order: 1, chapter: 1, playable: true,
      art: 'assets/boss_destroyer.jpg',
      desc: '도시를 짓밟는 거대 파괴 로봇. 체력에 따라 4단계 파괴 패턴을 발동한다.',
      hp: 9000, atk: 34, def: 26,
      phases: [
        { from: 1.0,  to: 0.70, name: 'PHASE 1 — 기본 공격',   desc: '레이저 스윕 · 피스톤 피스트', color: '#ef4444' },
        { from: 0.70, to: 0.40, name: 'PHASE 2 — 미사일 + 돌진', desc: '미사일 폭격 · 차지 돌진',     color: '#f97316' },
        { from: 0.40, to: 0.10, name: 'PHASE 3 — 광역 강타',    desc: '지면 강타 · 공격 속도 증가',   color: '#facc15' },
        { from: 0.10, to: 0.0,  name: 'PHASE 4 — 광폭화',       desc: '전 패턴 광폭화 · 연속 공격',   color: '#ffffff' }
      ]
    },
    mechaX:          { id: 'mechaX',          name: 'MECHA X',          kor: '미사일 전투 로봇',   order: 2,  chapter: 2, desc: '미사일 세례를 퍼붓는 중형 전투 로봇.', locked: true },
    shadowKing:      { id: 'shadowKing',      name: 'SHADOW KING',      kor: '암흑 마법 군주',     order: 3,  chapter: 2, desc: '그림자 마법으로 공간을 지배하는 군주.', locked: true },
    voidEmperor:     { id: 'voidEmperor',     name: 'VOID EMPEROR',     kor: '우주 최종 지배자',   order: 4,  chapter: 3, desc: '공허의 힘으로 은하를 삼키는 지배자.', locked: true },
    dragonLord:      { id: 'dragonLord',      name: 'DRAGON LORD',      kor: '화염 드래곤',        order: 5,  chapter: 3, desc: '용암 브레스를 내뿜는 거대 화룡.', locked: true },
    titanBeast:      { id: 'titanBeast',      name: 'TITAN BEAST',      kor: '거대 괴수',          order: 6,  chapter: 4, desc: '사막 요새를 부수는 초거대 괴수.', locked: true },
    ironGeneral:     { id: 'ironGeneral',     name: 'IRON GENERAL',     kor: '중무장 장군',        order: 7,  chapter: 4, desc: '강철 군단을 지휘하는 중무장 장군.', locked: true },
    frostQueen:      { id: 'frostQueen',      name: 'FROST QUEEN',      kor: '얼음 여왕',          order: 8,  chapter: 5, desc: '얼어붙은 왕국의 절대 군주.', locked: true },
    chaosMaster:     { id: 'chaosMaster',     name: 'CHAOS MASTER',     kor: '혼돈의 마법사',      order: 9,  chapter: 6, desc: '혼돈의 마법으로 차원을 뒤트는 술사.', locked: true },
    darkKnight: {
      id: 'darkKnight', name: 'DARK KNIGHT', kor: '코스믹 아레나의 암흑 기사', order: 10, chapter: 6, playable: true,
      hp: 6400, atk: 32, def: 25, scale: 0.9, coreCol: '#38bdf8', bodyCol: '#18203a',
      desc: '차원을 넘어선 우주 검투장 코스믹 아레나를 지배하는 타락한 기사. 어둠의 검으로 차원을 가르며 우주 검투장의 챔피언으로 군림한다.',
      patternPools: { 1: ['charge', 'laser', 'fist'], 2: ['missiles', 'charge', 'laser', 'fist'], 3: ['slam', 'charge', 'laser', 'missiles'], 4: ['charge', 'slam', 'laser', 'missiles', 'fist'] },
      phases: [
        { name: 'PHASE 1 — 암흑 검격', desc: '돌진 베기 · 어둠의 파동', color: '#38bdf8' },
        { name: 'PHASE 2 — 코스믹 슬래시', desc: '미사일 · 연속 돌진', color: '#7dd3fc' },
        { name: 'PHASE 3 — 심연 강타', desc: '광역 강타 · 공격 속도 증가', color: '#e0f2fe' },
        { name: 'PHASE 4 — 암흑 폭주', desc: '전 패턴 광폭화', color: '#ffffff' }
      ]
    },
    deathMachine:    { id: 'deathMachine',    name: 'DEATH MACHINE',    kor: '초대형 기계 병기',   order: 11, chapter: 7, desc: '행성을 정화하는 초대형 병기.', locked: true },
    plasmaGiant:     { id: 'plasmaGiant',     name: 'PLASMA GIANT',     kor: '플라즈마 거인',      order: 12, chapter: 8, desc: '플라즈마로 이루어진 우주 거인.', locked: true },
    nightmare:       { id: 'nightmare',       name: 'NIGHTMARE',        kor: '악몽의 지배자',      order: 13, chapter: 8, desc: '꿈속에서 현실을 삼키는 악몽의 화신.', locked: true },
    galaxyDevourer:  { id: 'galaxyDevourer',  name: 'GALAXY DEVOURER',  kor: '은하 포식자',        order: 14, chapter: 9, desc: '은하를 통째로 집어삼키는 포식자.', locked: true },
    omegaZero:       { id: 'omegaZero',       name: 'OMEGA ZERO',       kor: '최종 보스',          order: 15, chapter: 10, desc: '모든 차원의 종말을 부르는 최종 존재.', locked: true }
  };
  const BOSS_LIST = Object.keys(BOSSES_DB).map(function (k) { return BOSSES_DB[k]; })
    .sort(function (a, b) { return a.order - b.order; });

  /* ---------------- 챕터 / 스테이지 100 ---------------- */
  // locked:false = 플레이 가능(순번 해금), locked:true = 추후 업데이트에서 개방 예정
  const CHAPTERS_DB = [
    { id: 1,  name: '도시 침공',    desc: '정체불명의 로봇 군단이 도심을 침공했다.',                 bossId: 'destroyer',   locked: false },
    { id: 2,  name: '지하 연구소',  desc: '버려진 연구소에서 기계 병기 MECHA X가 잠을 깨어난다.',     bossId: 'mechaX',      locked: false },
    { id: 3,  name: '그림자 군단',  desc: '암흑 마법 군주 SHADOW KING이 그림자 군단을 이끌고 세계를 노린다.', bossId: 'shadowKing',  locked: false },
    { id: 4,  name: '사막의 요새',  desc: '모래 속에 숨겨진 거대 요새에서 혼돈의 마법사 CHAOS MASTER가 기다린다.', bossId: 'chaosMaster', locked: false },
    { id: 5,  name: '얼어붙은 왕국', desc: '영원한 겨울에 갇힌 왕국을 해방하라. 절대 군주 FROST QUEEN이 버티고 있다.', bossId: 'frostQueen',  locked: false },
    { id: 6,  name: '코스믹 아레나', desc: '차원을 넘어선 우주 검투장에서 어둠의 기사 DARK KNIGHT가 기다린다.', bossId: 'darkKnight', locked: false },
    { id: 7,  name: '괴수의 행성',  desc: '괴수들이 지배하는 미지의 행성에 착륙하라.',         bossId: 'deathMachine',  locked: true },
    { id: 8,  name: '우주 전쟁',    desc: '은하계를 건 전쟁의 최전선으로 간다.',               bossId: 'plasmaGiant',   locked: true },
    { id: 9,  name: '혼돈의 세계',  desc: '법칙이 무너진 혼돈의 세계에서 싸워라.',             bossId: 'galaxyDevouter', locked: true },
    { id: 10, name: '최후의 전쟁',  desc: '모든 차원의 운명이 걸린 마지막 전장.',             bossId: 'omegaZero',     locked: true }
  ];
  // 오타 보정(확장 데이터 일관성)
  CHAPTERS_DB[8].bossId = 'galaxyDevourer';
  const PLAYABLE_CHAPTER_MAX = 6; // 챕터 1~6 (총 60 스테이지) 플레이 가능 — 7~10은 추후 개방 예정

  const CHAPTER1_STAGE_NAMES = [
    '도심 진입', '붕괴한 도로', '네온 거리', '지하철 입구', '광장 방어선',
    '불타는 빌딩가', '드론 편대', '암흑의 그림자', '최후의 방어선', 'DESTROYER 강림'
  ];
  const CHAPTER1_STAGE_DESC = [
    '로봇 순찰대가 도심에 내려섰다. 첫 전투를 시작한다.',
    '무너진 고가도로에서 돌격 보병 부대를 저지한다.',
    '에너지 사수들이 네온 거리를 장악했다.',
    '지하철 입구에서 방패 중장갑병이 길을 막는다.',
    '광장에 정예 부대가 집결했다. 중간 보스를 꺾어라.',
    '불타는 빌딩가에서 공중 드론의 폭격을 돌파한다.',
    '드론 편대와 암흑 술사가 연합 공격을 펼친다.',
    '어둠의 마법진이 도심을 뒤덮는다.',
    '최후의 방어선이 열렸다. 정예 중간 보스를 처치하라.',
    '도시를 파괴하는 거대 로봇 DESTROYER를 쓰러뜨려라.'
  ];
  const CHAPTER1_STAGE_POOL = [
    ['trooper', 'gunner'],
    ['trooper', 'gunner', 'trooper'],
    ['trooper', 'gunner', 'drone'],
    ['trooper', 'bulwark', 'gunner'],
    ['trooper', 'gunner', 'sorcerer', 'bulwark'],
    ['gunner', 'drone', 'bulwark'],
    ['drone', 'drone', 'sorcerer', 'trooper'],
    ['sorcerer', 'sorcerer', 'bulwark', 'gunner'],
    ['trooper', 'bulwark', 'drone', 'sorcerer', 'gunner'],
    ['trooper', 'gunner', 'bulwark', 'drone', 'sorcerer']
  ];

  /* ---------------- 챕터 2~6 스테이지 메타 (각 10스테이지) ---------------- */
  const CHAPTER_STAGE_META = {
    1: { names: CHAPTER1_STAGE_NAMES, descs: CHAPTER1_STAGE_DESC, pools: CHAPTER1_STAGE_POOL },
    2: {
      names: ['연구소 진입', '폐쇄 구역', '냉각 터널', '기계실', '중앙 제어실', '실험동', '격리실 B-7', '데이터 코어', '최후의 격벽', 'MECHA X 격파'],
      descs: [
        '지하로 이어지는 비밀 통로를 뚫고 연구소 안으로 들어간다.',
        '봉쇄된 격리 구역에서 경비 병력이 깨어난다.',
        '증기를 내뿜는 냉각 터널의 드론 순찰대를 돌파한다.',
        '거대한 톱니가 돌아가는 기계실에서 방패병이 길을 막는다.',
        '정예 병기가 집결한 중앙 제어실을 점령하라.',
        '시험장으로 변한 실험동에서 암흑 술사가 마법진을 펼친다.',
        '격리된 실험체들이 탈출해 연구소를 뒤덮는다.',
        '데이터 코어를 지키는 정예 부대를 처치하라.',
        '최후의 격벽 앞에서 정예 중간 보스가 버틴다.',
        '미사일 전투 로봇 MECHA X를 파괴하라.'
      ],
      pools: [
        ['trooper', 'gunner'],
        ['trooper', 'gunner', 'drone'],
        ['gunner', 'drone', 'drone'],
        ['trooper', 'bulwark', 'gunner'],
        ['trooper', 'gunner', 'bulwark', 'sorcerer'],
        ['drone', 'gunner', 'sorcerer'],
        ['trooper', 'gunner', 'drone', 'sorcerer'],
        ['sorcerer', 'bulwark', 'drone', 'gunner'],
        ['trooper', 'bulwark', 'gunner', 'drone', 'sorcerer'],
        ['gunner', 'bulwark', 'drone', 'sorcerer', 'trooper']
      ]
    },
    3: {
      names: ['그림자 관문', '뒤틀린 회랑', '암흑 성채', '그늘 시장', '그림자 제단', '저주받은 다리', '어둠의 탑', '공허의 회랑', '심연의 문', 'SHADOW KING 강림'],
      descs: [
        '그림자가 스며 나오는 관문을 지나 군단의 영역으로 들어간다.',
        '공간이 뒤틀린 회랑에서 암흑 술사들이 길을 막는다.',
        '그림자로 지어진 성채의 외벽을 돌파한다.',
        '어둠에 잠긴 시장에서 그림자 병사들이 매복해 있다.',
        '그림자 제단에서 정예 부대가 의식을 치르고 있다.',
        '저주받은 다리를 건너며 드론의 추격을 뿌리친다.',
        '어둠의 탑을 오르며 연속으로 밀려오는 적을 막아라.',
        '공허의 회랑에서 방패 중장갑병과 술사가 협공한다.',
        '심연의 문 앞에서 정예 중간 보스가 최후를 건다.',
        '암흑 마법 군주 SHADOW KING을 쓰러뜨려라.'
      ],
      pools: [
        ['trooper', 'sorcerer'],
        ['sorcerer', 'gunner', 'drone'],
        ['bulwark', 'sorcerer', 'trooper'],
        ['drone', 'sorcerer', 'gunner', 'trooper'],
        ['bulwark', 'sorcerer', 'sorcerer', 'gunner'],
        ['trooper', 'gunner', 'drone', 'bulwark'],
        ['sorcerer', 'gunner', 'drone', 'trooper'],
        ['bulwark', 'bulwark', 'sorcerer', 'gunner', 'drone'],
        ['trooper', 'gunner', 'bulwark', 'drone', 'sorcerer'],
        ['sorcerer', 'bulwark', 'gunner', 'drone', 'trooper']
      ]
    },
    4: {
      names: ['사막 외곽', '모래 폭풍', '요새 성문', '불타는 참호', '요새 광장', '기계 격납고', '모래 지하도', '화염의 탑', '최후의 성벽', 'CHAOS MASTER 최후'],
      descs: [
        '뜨거운 모래바람이 부는 사막 외곽에 상륙한다.',
        '모래 폭풍 속에서 드론 편대가 시야를 가린다.',
        '철갑으로 굳힌 요새 성문을 공략하라.',
        '불길이 치솟는 참호에서 중장갑병이 엄폐 중이다.',
        '요새 광장에 정예 부대가 집결했다.',
        '기계 격납고에서 가동을 시작한 병기들을 파괴하라.',
        '모래 지하도에는 암흑 술사들의 매복이 깔려 있다.',
        '화염의 탑 꼭대기에서 적의 포격이 쏟아진다.',
        '최후의 성벽 앞에서 정예 중간 보스가 지휘한다.',
        '혼돈의 마법사 CHAOS MASTER와 최후의 결전을 벌여라.'
      ],
      pools: [
        ['trooper', 'gunner'],
        ['drone', 'gunner', 'trooper'],
        ['bulwark', 'gunner', 'drone'],
        ['trooper', 'sorcerer', 'gunner'],
        ['bulwark', 'gunner', 'drone', 'trooper'],
        ['drone', 'drone', 'gunner', 'sorcerer'],
        ['sorcerer', 'bulwark', 'trooper', 'gunner'],
        ['gunner', 'sorcerer', 'drone', 'bulwark'],
        ['trooper', 'bulwark', 'drone', 'sorcerer', 'gunner'],
        ['bulwark', 'sorcerer', 'drone', 'gunner', 'trooper']
      ]
    },
    5: {
      names: ['빙하 입구', '얼어붙은 다리', '서리 마을', '동결된 성문', '눈보라 광장', '얼음 감옥', '혹한의 회랑', '빙결의 제단', '여왕의 성벽', 'FROST QUEEN 결전'],
      descs: [
        '끝없이 펼쳐진 빙하의 입구에 발을 디딘다.',
        '살얼음이 덮인 다리에서 적의 습격을 막아낸다.',
        '모든 것이 얼어붙은 마을에서 술사들이 서리를 부린다.',
        '두꺼운 얼음으로 봉쇄된 성문을 부순다.',
        '눈보라가 몰아치는 광장에서 정예 부대와 맞선다.',
        '얼음 감옥에 갇힌 병기들이 깨어난다.',
        '혹한의 회랑에서 드론과 중장갑병이 연합한다.',
        '빙결의 제단에서 냉기 마법이 쏟아진다.',
        '여왕의 성벽 앞에서 정예 중간 보스가 최후의 방어선을 편다.',
        '얼음 여왕 FROST QUEEN과 마지막 결전을 벌여라.'
      ],
      pools: [
        ['trooper', 'sorcerer'],
        ['gunner', 'drone', 'sorcerer'],
        ['sorcerer', 'bulwark', 'gunner'],
        ['drone', 'sorcerer', 'drone'],
        ['bulwark', 'gunner', 'sorcerer', 'trooper'],
        ['trooper', 'gunner', 'drone', 'bulwark'],
        ['sorcerer', 'drone', 'gunner', 'bulwark'],
        ['bulwark', 'sorcerer', 'sorcerer', 'gunner'],
        ['trooper', 'gunner', 'bulwark', 'drone', 'sorcerer'],
        ['bulwark', 'sorcerer', 'drone', 'gunner', 'trooper']
      ]
    },
    6: {
      names: ['아레나 입장', '성운 관중석', '중력장', '메테오 스톤', '챔피언의 문', '차원 투기장', '은하 결투장', '코스믹 게이트', '최후의 라운드', 'DARK KNIGHT 결전'],
      descs: [
        '차원을 넘어선 우주 검투장 코스믹 아레나에 발을 디딘다.',
        '성운이 흐르는 관중석 아래에서 검투 병력이 길을 막는다.',
        '중력이 뒤틀리는 구역에서 드론과 술사가 협공한다.',
        '메테오 스톤이 떠 있는 훈련장을 돌파하라.',
        '챔피언의 문 앞에 정예 부대가 집결했다.',
        '차원 투기장에서 방패 중장갑병과 술사가 포위한다.',
        '은하 결투장의 관객들이 환호하는 가운데 연속 웨이브가 쏟아진다.',
        '코스믹 게이트를 지키는 정예 부대를 처치하라.',
        '최후의 라운드가 시작된다. 정예 중간 보스를 꺾어라.',
        '코스믹 아레나의 챔피언 DARK KNIGHT와 최후의 결전을 벌여라.'
      ],
      pools: [
        ['trooper', 'sorcerer'],
        ['gunner', 'drone', 'sorcerer'],
        ['bulwark', 'gunner', 'drone'],
        ['sorcerer', 'bulwark', 'gunner', 'drone'],
        ['bulwark', 'sorcerer', 'gunner', 'trooper'],
        ['drone', 'sorcerer', 'bulwark', 'gunner'],
        ['sorcerer', 'sorcerer', 'drone', 'gunner', 'bulwark'],
        ['bulwark', 'bulwark', 'sorcerer', 'gunner', 'drone'],
        ['trooper', 'gunner', 'bulwark', 'drone', 'sorcerer'],
        ['bulwark', 'sorcerer', 'drone', 'gunner', 'trooper']
      ]
    }
  };

  /* ---------------- 챕터별 난이도 · 보상 스케일 ---------------- */
  const CHAPTER_SCALE = {
    1: { hpBase: 1.00, hpStep: 0.17, atkBase: 1.00, atkStep: 0.085, goldMul: 1.00, expMul: 1.00, evo: 2, coreAdd: 0, shardAdd: 0, worldBase: 3400, worldStep: 80 },
    2: { hpBase: 2.75, hpStep: 0.19, atkBase: 1.90, atkStep: 0.095, goldMul: 1.85, expMul: 1.55, evo: 3, coreAdd: 1, shardAdd: 1, worldBase: 3600, worldStep: 90 },
    3: { hpBase: 4.80, hpStep: 0.21, atkBase: 2.95, atkStep: 0.105, goldMul: 2.80, expMul: 2.15, evo: 4, coreAdd: 1, shardAdd: 2, worldBase: 3800, worldStep: 100 },
    4: { hpBase: 7.10, hpStep: 0.24, atkBase: 4.15, atkStep: 0.115, goldMul: 3.95, expMul: 2.85, evo: 5, coreAdd: 2, shardAdd: 3, worldBase: 4000, worldStep: 110 },
    5: { hpBase: 9.80, hpStep: 0.27, atkBase: 5.50, atkStep: 0.125, goldMul: 5.40, expMul: 3.70, evo: 6, coreAdd: 2, shardAdd: 4, worldBase: 4200, worldStep: 120 },
    6: { hpBase: 12.60, hpStep: 0.30, atkBase: 6.90, atkStep: 0.135, goldMul: 7.00, expMul: 4.60, evo: 7, coreAdd: 3, shardAdd: 5, worldBase: 4400, worldStep: 130 }
  };
  // 챕터 최종 보스(10스테이지) 체력 · 공격력 배율
  const CHAPTER_BOSS_MUL = {
    1: { hp: 1.00, atk: 1.00 },
    2: { hp: 1.90, atk: 1.30 },
    3: { hp: 2.60, atk: 1.55 },
    4: { hp: 3.20, atk: 1.85 },
    5: { hp: 3.80, atk: 2.15 },
    6: { hp: 4.40, atk: 2.45 }
  };

  /* ---------------- 챕터별 배경 분위기 / 조명 테마 (2D + 3D) ---------------- */
  const CHAPTER_THEMES = {
    1: {
      name: '도시 침공', accent: '#ff5c7a',
      sky: ['#050916', '#141a38', '#3d1f3a', '#6a2f2a'],
      moonRGB: '255,90,60', moonSolid: 'rgba(255,150,120,0.5)',
      skyFar: '#0b1228', winFar: 'rgba(255,190,120,0.35)',
      skyMid: '#111a30', winMid: 'rgba(255,210,120,0.55)',
      skyNear: '#0a0f1d', winNear: 'rgba(120,200,255,0.45)',
      floor: ['#232b3d', '#151b2b', '#070a12'],
      horizonRGB: '255,90,70', grid: 'rgba(110,190,255,0.10)',
      refl: ['rgba(90,160,255,0.10)', 'rgba(255,120,80,0.05)'],
      beamRGB: '255,130,90', beamA: 0.10, fg: '#03060d', fgWin: 'rgba(255,170,90,0.22)',
      bgTint: 'rgba(5,9,18,0.34)', bgFadeRGB: '6,10,20',
      d3: { bg: '#070b18', fog: '#0a1226', near: 30, far: 80, hemiSky: '#9fc0ff', hemiGround: '#32202c', hemiInt: 0.82, key: '#fff1dc', keyInt: 2.45, rim: '#ff6a4a', rimInt: 1.0, moon: '#ff8a6a', ground: '#ffffff', win: ['#ffc080', '#ffb070', '#88c8ff'], exposure: 1.12 }
    },
    2: {
      name: '지하 연구소', accent: '#2ee6d6',
      sky: ['#020a10', '#062a33', '#0b4450', '#12707a'],
      moonRGB: '80,240,225', moonSolid: 'rgba(150,255,245,0.5)',
      skyFar: '#071c24', winFar: 'rgba(110,240,230,0.35)',
      skyMid: '#0b2a33', winMid: 'rgba(140,250,255,0.55)',
      skyNear: '#07141c', winNear: 'rgba(255,210,120,0.45)',
      floor: ['#1b2c33', '#0e1a20', '#04090c'],
      horizonRGB: '60,230,215', grid: 'rgba(90,240,225,0.11)',
      refl: ['rgba(60,230,215,0.10)', 'rgba(255,200,120,0.04)'],
      beamRGB: '80,240,225', beamA: 0.10, fg: '#02080c', fgWin: 'rgba(110,240,230,0.22)',
      bgTint: 'rgba(3,32,40,0.58)', bgFadeRGB: '4,14,18',
      d3: { bg: '#041014', fog: '#062228', near: 28, far: 78, hemiSky: '#8de8ff', hemiGround: '#12303a', hemiInt: 0.86, key: '#dffcff', keyInt: 2.25, rim: '#2ee6d6', rimInt: 1.15, moon: '#4cf0e0', ground: '#d8f4ff', win: ['#7ff0ff', '#5ce0d0', '#ffe08a'], exposure: 1.08 }
    },
    3: {
      name: '그림자 군단', accent: '#b878ff',
      sky: ['#070310', '#190a30', '#2c1048', '#4a1a66'],
      moonRGB: '190,120,255', moonSolid: 'rgba(225,190,255,0.5)',
      skyFar: '#120a24', winFar: 'rgba(190,120,255,0.35)',
      skyMid: '#1b1034', winMid: 'rgba(200,150,255,0.55)',
      skyNear: '#0c0718', winNear: 'rgba(255,150,220,0.45)',
      floor: ['#1d1530', '#120c20', '#06040c'],
      horizonRGB: '170,100,255', grid: 'rgba(190,150,255,0.11)',
      refl: ['rgba(170,110,255,0.10)', 'rgba(255,100,190,0.05)'],
      beamRGB: '190,120,255', beamA: 0.12, fg: '#050210', fgWin: 'rgba(200,140,255,0.22)',
      bgTint: 'rgba(24,8,44,0.62)', bgFadeRGB: '8,4,18',
      d3: { bg: '#0a0414', fog: '#150a26', near: 28, far: 78, hemiSky: '#c9a8ff', hemiGround: '#24103a', hemiInt: 0.80, key: '#efe0ff', keyInt: 2.15, rim: '#a855f7', rimInt: 1.30, moon: '#b878ff', ground: '#e6d8ff', win: ['#c084fc', '#a855f7', '#ffd166'], exposure: 1.05 }
    },
    4: {
      name: '사막의 요새', accent: '#ff9c50',
      sky: ['#170c04', '#3a1c08', '#6b3410', '#b3641c'],
      moonRGB: '255,170,60', moonSolid: 'rgba(255,215,140,0.55)',
      skyFar: '#2a1708', winFar: 'rgba(255,200,110,0.35)',
      skyMid: '#3a2410', winMid: 'rgba(255,210,120,0.6)',
      skyNear: '#1c1108', winNear: 'rgba(255,150,90,0.5)',
      floor: ['#33261a', '#21170e', '#0c0804'],
      horizonRGB: '255,150,60', grid: 'rgba(255,200,130,0.10)',
      refl: ['rgba(255,170,80,0.10)', 'rgba(255,110,60,0.05)'],
      beamRGB: '255,175,80', beamA: 0.14, fg: '#0e0703', fgWin: 'rgba(255,190,100,0.25)',
      bgTint: 'rgba(64,30,8,0.5)', bgFadeRGB: '20,10,4',
      d3: { bg: '#1a0e05', fog: '#2a1708', near: 26, far: 76, hemiSky: '#ffd9a0', hemiGround: '#3a2412', hemiInt: 0.92, key: '#fff0d0', keyInt: 2.65, rim: '#ff8a3d', rimInt: 1.20, moon: '#ffb347', ground: '#ffe8c8', win: ['#ffc080', '#ff9c50', '#ffe066'], exposure: 1.18 }
    },
    5: {
      name: '얼어붙은 왕국', accent: '#7dd3fc',
      sky: ['#060b18', '#12294a', '#23527e', '#7fc4e8'],
      moonRGB: '200,235,255', moonSolid: 'rgba(235,248,255,0.65)',
      skyFar: '#12283f', winFar: 'rgba(170,230,255,0.4)',
      skyMid: '#1b3a58', winMid: 'rgba(200,240,255,0.6)',
      skyNear: '#0c1c2c', winNear: 'rgba(220,245,255,0.55)',
      floor: ['#2b3d50', '#1a2a3a', '#0a121c'],
      horizonRGB: '150,220,255', grid: 'rgba(180,230,255,0.14)',
      refl: ['rgba(190,235,255,0.14)', 'rgba(120,190,255,0.06)'],
      beamRGB: '200,235,255', beamA: 0.16, fg: '#04101c', fgWin: 'rgba(200,235,255,0.28)',
      bgTint: 'rgba(150,205,235,0.36)', bgFadeRGB: '10,24,38',
      d3: { bg: '#081525', fog: '#16324a', near: 26, far: 78, hemiSky: '#d6f2ff', hemiGround: '#26404f', hemiInt: 1.02, key: '#ffffff', keyInt: 2.75, rim: '#7dd3fc', rimInt: 1.35, moon: '#dff4ff', ground: '#f2fbff', win: ['#bae6fd', '#7dd3fc', '#e0f2fe'], exposure: 1.22 }
    },
    6: {
      name: '코스믹 아레나', accent: '#a78bfa',
      sky: ['#05041a', '#12103c', '#2a1a66', '#6a45b8'],
      moonRGB: '190,150,255', moonSolid: 'rgba(220,200,255,0.55)',
      skyFar: '#0e0c2e', winFar: 'rgba(170,140,255,0.35)',
      skyMid: '#171448', winMid: 'rgba(190,160,255,0.6)',
      skyNear: '#0b0a28', winNear: 'rgba(110,220,255,0.5)',
      floor: ['#221a4a', '#130e2e', '#05040f'],
      horizonRGB: '160,120,255', grid: 'rgba(180,150,255,0.13)',
      refl: ['rgba(170,130,255,0.13)', 'rgba(80,220,255,0.06)'],
      beamRGB: '180,150,255', beamA: 0.15, fg: '#05041a', fgWin: 'rgba(170,140,255,0.25)',
      bgTint: 'rgba(18,14,54,0.5)', bgFadeRGB: '8,6,26',
      d3: { bg: '#0a0824', fog: '#181446', near: 28, far: 80, hemiSky: '#c8b8ff', hemiGround: '#1e1850', hemiInt: 0.92, key: '#f0e8ff', keyInt: 2.55, rim: '#a78bfa', rimInt: 1.5, moon: '#b89cff', ground: '#e8e0ff', win: ['#c4b5fd', '#818cf8', '#67e8f9'], exposure: 1.14 }
    }
  };

  // 시드 기반 결정적 난수 (스테이지 구성을 항상 동일하게)
  function seeded(seed) {
    let s = seed >>> 0;
    return function () {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function buildStage(chapterId, stageNum) {
    const id = chapterId + '-' + stageNum;
    const ch = CHAPTERS_DB[chapterId - 1];
    if (!ch || ch.locked || chapterId > PLAYABLE_CHAPTER_MAX) {
      // 챕터 7~10: 추후 업데이트에서 개방 예정 (데이터 스키마만 유지)
      return {
        id: id, chapter: chapterId, num: stageNum, name: '스테이지 ' + chapterId + '-' + stageNum,
        desc: '추후 업데이트에서 개방되는 챕터입니다.', worldLen: 4200,
        scale: 1 + (chapterId - 1) * 0.35 + stageNum * 0.1, atkScale: 1, waves: [], locked: true,
        boss: null, rewards: { gold: 0, exp: 0, evo: 0, core: 0, shards: 0 }, bestTime: null
      };
    }
    const meta = CHAPTER_STAGE_META[chapterId];
    const sc = CHAPTER_SCALE[chapterId];
    const bm = CHAPTER_BOSS_MUL[chapterId] || { hp: 1, atk: 1 };
    const rnd = seeded(1000 + chapterId * 7919 + stageNum * 37);
    const worldLen = sc.worldBase + stageNum * sc.worldStep;
    const pool = meta.pools[stageNum - 1];
    const waves = [];
    const gateCount = stageNum === 10 ? 4 : 3;
    const gates = gateCount === 4 ? [0.10, 0.28, 0.46, 0.64] : [0.12, 0.38, 0.66];
    for (let g = 0; g < gateCount; g++) {
      const enemies = [];
      // [v7.12] 물량전 — 게이트당 적 출현 수 대폭 상향(기존 3~9 → 5~14): 다수의 적을 시원하게 쓸어버리는 전투감
      const n = 5 + Math.floor((stageNum + g) / 2) + Math.min(3, chapterId - 1);
      const elite = (g === gateCount - 1) && stageNum !== 10;
      for (let i = 0; i < n; i++) {
        const type = pool[Math.floor(rnd() * pool.length)];
        enemies.push({ type: type, elite: false });
      }
      if (elite) {
        const eliteType = pool[Math.min(pool.length - 1, 1 + Math.floor(rnd() * (pool.length - 1)))];
        enemies.push({ type: eliteType, elite: true, midBoss: true });
      }
      waves.push({ at: gates[g], enemies: enemies });
    }
    const rewards = {
      gold: Math.round((170 + stageNum * 55) * sc.goldMul),
      exp: Math.round((95 + stageNum * 30) * sc.expMul),
      evo: sc.evo,
      core: chapterId === 1 ? (stageNum >= 3 ? 1 : 0) : Math.min(4, sc.coreAdd + (stageNum >= 6 ? 1 : 0) + (stageNum === 10 ? 1 : 0)),
      shards: 2 + Math.floor(stageNum / 3) + sc.shardAdd
    };
    return {
      id: id, chapter: chapterId, num: stageNum,
      name: meta.names[stageNum - 1],
      desc: meta.descs[stageNum - 1],
      worldLen: worldLen,
      scale: Math.round((sc.hpBase + (stageNum - 1) * sc.hpStep) * 1000) / 1000,
      atkScale: Math.round((sc.atkBase + (stageNum - 1) * sc.atkStep) * 1000) / 1000,
      waves: waves,
      boss: stageNum === 10 ? { type: ch.bossId, at: 0.84, hpMul: bm.hp, atkMul: bm.atk } : null,
      locked: false,
      rewards: rewards,
      bestTime: null
    };
  }

  // 10챕터 × 10스테이지 = 100 스테이지 스키마 (챕터 1~6 = 60 스테이지 플레이 가능)
  const STAGES_DB = {};
  CHAPTERS_DB.forEach(function (ch) {
    ch.stages = [];
    for (let i = 1; i <= 10; i++) {
      const st = buildStage(ch.id, i);
      st.locked = ch.locked || false;
      STAGES_DB[st.id] = st;
      ch.stages.push(st);
    }
  });

  /* ---------------- 팀 시너지 ---------------- */
  const SYNERGIES = [
    {
      id: 'balanced', name: '균형의 팀', icon: '⚖',
      desc: '탱커 + 원거리 + 마법사 편성: 공격력 +12%, 체력 +10%',
      req: '탱커 · 원거리 · 마법사',
      bonus: { atkPct: 12, hpPct: 10 },
      cond: function (heroes) {
        const has = function (t) { return heroes.some(function (h) { return h && h.tags.indexOf(t) >= 0; }); };
        return has('탱커') && (has('원거리') || has('하이브리드')) && (has('마법') || has('마법사'));
      }
    },
    {
      id: 'elemental', name: '원소 폭발', icon: '🔥',
      desc: '번개 + 화염 + 얼음 편성: 공격력 +18%, 치명타 +8%',
      req: '번개 · 화염 · 얼음',
      bonus: { atkPct: 18, critPct: 8 },
      cond: function (heroes) {
        const els = heroes.map(function (h) { return h && h.element; });
        return els.indexOf('번개') >= 0 && els.indexOf('화염') >= 0 && els.indexOf('얼음') >= 0;
      }
    },
    {
      id: 'mech', name: '기계 군단', icon: '🤖',
      desc: '기계형 영웅 3명 편성: 방어력 +25%, 체력 +15%',
      req: '기계 태그 3명',
      bonus: { defPct: 25, hpPct: 15 },
      cond: function (heroes) {
        return heroes.length === 3 && heroes.every(function (h) { return h && h.tags.indexOf('기계') >= 0; });
      }
    },
    {
      id: 'berserker', name: '전투 광전사', icon: '⚔',
      desc: '근접 영웅 3명 편성: 공격력 +20%, 공격 속도 +10%',
      req: '근접 태그 3명',
      bonus: { atkPct: 20, atkSpdPct: 10 },
      cond: function (heroes) {
        return heroes.length === 3 && heroes.every(function (h) { return h && h.tags.indexOf('근접') >= 0; });
      }
    }
  ];

  /* ---------------- 성장 비용 ---------------- */
  const EVOLUTION_NAMES = ['', '기본 형태', '강화 형태', '각성 형태', '궁극 형태'];
  const EVOLUTION_COST = {
    2: { gold: 600,  evo: 2,  shards: 3 },
    3: { gold: 2000, evo: 5,  shards: 8 },
    4: { gold: 6000, evo: 10, shards: 15 }
  };
  const SKILL_MAX_LV = 10;
  // [v7.12] 영웅 레벨 1~200 확장 (기존 100 → 200). 레벨당 공격력 성장 폭은 save.js ATK_GROWTH_SCALE 로 완만하게 재조정
  const LEVEL_MAX = 200;

  /* ---------------- 보스 도전 / 무한 웨이브 ---------------- */
  const MODES = {
    stage: { id: 'stage', name: '스테이지' },
    boss: { id: 'boss', name: '보스 도전' },
    wave: { id: 'wave', name: '무한 웨이브' }
  };

  global.GAME_DATA = {
    GAME_VERSION: GAME_VERSION,
    RARITIES: RARITIES, RARITY_LIST: RARITY_LIST,
    SLOTS: SLOTS, SLOT_MAP: SLOT_MAP, ITEM_NAMES: ITEM_NAMES, STAT_LABEL: STAT_LABEL,
    HEROES_DB: HEROES_DB, HERO_LIST: HERO_LIST, PLAYABLE_HERO_IDS: PLAYABLE_HERO_IDS,
    ENEMIES_DB: ENEMIES_DB, ENEMY_LIST: ENEMY_LIST,
    BOSSES_DB: BOSSES_DB, BOSS_LIST: BOSS_LIST,
    CHAPTERS_DB: CHAPTERS_DB, STAGES_DB: STAGES_DB, PLAYABLE_CHAPTER_MAX: PLAYABLE_CHAPTER_MAX,
    CHAPTER_THEMES: CHAPTER_THEMES, CHAPTER_SCALE: CHAPTER_SCALE, CHAPTER_BOSS_MUL: CHAPTER_BOSS_MUL,
    SYNERGIES: SYNERGIES, EVOLUTION_NAMES: EVOLUTION_NAMES, EVOLUTION_COST: EVOLUTION_COST,
    SKILL_MAX_LV: SKILL_MAX_LV, LEVEL_MAX: LEVEL_MAX, MODES: MODES
  };
})(window);
