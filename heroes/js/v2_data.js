/* =====================================================================
 * HEROES: RISE OF LEGENDS — v2.0 DATA EXTENSION
 * 신규 영웅 4종(헐크맨 · 닥터 스트레인지 · 비전 X · 아이언 둠) + 기존 3종 확장
 * 패시브 / 액티브 3종+ / 궁극기 / 특성 트리 / 전용 무기 / 일일 미션 / 업적 / 랜덤 보스
 * ===================================================================== */
(function (global) {
  'use strict';

  const D = global.GAME_DATA;
  if (!D) return;

  /* -----------------------------------------------------------------
   * 기존 3영웅 확장: 액티브 3호(인덱스 4) + 패시브 3종 + 특성 + 무기
   *   skills 순서: [0]기본 [1]액티브(K) [2]특수(L) [3]궁극기(R) [4]스킬3(U)
   * ----------------------------------------------------------------- */
  function extendOld(id, extraSkill, passives, labels) {
    const h = D.HEROES_DB[id];
    if (!h) return;
    if (h.skills.length < 5) h.skills.push(extraSkill);
    h.passives = passives;
    h.shortLabels = labels;
    h.gaugeType = 'ult';
  }

  extendOld('mymanman', {
    id: 'skill3', key: 'U', name: '아크 노바 펄스', type: '액티브', cd: 8.0, mult: 3.0,
    desc: '아크 리액터를 방전해 360도 에너지 펄스를 방출하고 주변 적을 띄운다.'
  }, [
    { name: '아크 엔진', desc: '궁극기 게이지 충전 속도 +15%', effect: { ultRegen: 0.15 } },
    { name: '비행 추진', desc: '회피 쿨다운 -15%', effect: { dodgeCd: -0.15 } },
    { name: '에너지 장갑', desc: '치명타 확률 +5%', effect: { crit: 0.05 } }
  ], ['공격', '리펄서 빔', '미사일', '노바 펄스', '유니빔']);

  extendOld('captain', {
    id: 'skill3', key: 'U', name: '쉴드 러시', type: '액티브', cd: 8.0, mult: 2.8,
    desc: '방패를 앞세워 돌진하며 경로의 적을 밀쳐내고 기절시킨다.'
  }, [
    { name: '불굴의 방패', desc: '받는 피해 10% 감소', effect: { dmgTaken: -0.10 } },
    { name: '반격 태세', desc: '방어 반격 피해 +20%', effect: { counter: 0.20 } },
    { name: '지휘관', desc: '팀 체력 +5%', effect: { hpPct: 5 } }
  ], ['공격', '부메랑', '반격', '쉴드 러시', '실드스톰']);

  extendOld('thor', {
    id: 'skill3', key: 'U', name: '번개 회오리', type: '액티브', cd: 8.5, mult: 3.2,
    desc: '망치를 회전시켜 전방에 번개 회오리를 일으켜 연속 타격한다.'
  }, [
    { name: '천둥의 가호', desc: '번개 스킬 피해 +12%', effect: { elemDmg: 0.12 } },
    { name: '폭풍의 심장', desc: '궁극기 시전 중 피해 면역', effect: { ultInvuln: 0.30 } },
    { name: '신의 체력', desc: '체력 +6%', effect: { hpPct: 6 } }
  ], ['공격', '해머', '낙뢰', '회오리', '썬더폴']);

  /* -----------------------------------------------------------------
   * 신규 플레이어블 영웅 4종
   * ----------------------------------------------------------------- */
  const hulkman = {
    id: 'hulkman', num: 3, name: '헐크맨', title: '분노의 타이탄', role: '탱커',
    tags: ['근접', '탱커', '분노'], element: '물리', rarity: 'legendary', playable: true, art: 'assets/hero_hulkman.jpg',
    color: '#2e9e4f', color2: '#7c3aed', glow: '#9dff7a', eye: '#d9ff9c',
    desc: '받은 피해와 가한 타격이 분노로 쌓인다. 분노가 가득 차면 폭발해 전장을 갈아엎는다. 체력이 낮을수록 더 강해진다.',
    base: { hp: 1680, atk: 122, def: 88, spd: 238, atkSpd: 1.20, crit: 0.10, range: 195 },
    growth: { hp: 108, atk: 8.6, def: 5.0 },
    gaugeType: 'rage',
    shortLabels: ['분노 주먹', '지면 강타', '광역 충격파', '분노 폭발', '타이탄 스매시'],
    skills: [
      { id: 'basic', key: 'J', name: '분노의 주먹', type: '기본 공격', cd: 0.52, mult: 1.15, desc: '거대한 주먹을 내질러 전방의 적을 밀쳐낸다. 타격 시 분노가 쌓인다.' },
      { id: 'active', key: 'K', name: '지면 강타', type: '액티브', cd: 5.5, mult: 3.4, desc: '전방 지면을 내려찍어 충격파로 적을 띄운다. 강력한 착지 지면 파괴 연출.' },
      { id: 'special', key: 'L', name: '광역 충격파', type: '특수', cd: 9.5, mult: 4.2, desc: '몸을 회전하며 360도 충격파를 방출해 주변 적을 멀리 날려버린다.' },
      { id: 'ultimate', key: 'R', name: '타이탄 스매시', type: '궁극기', cd: 0, mult: 13.5, desc: '도약 후 대지를 내려찍어 연쇄 지면 폭발을 일으킨다. 방패 무시.' },
      { id: 'skill3', key: 'U', name: '분노 폭발', type: '액티브', cd: 12.0, mult: 2.8, desc: '분노 50 이상을 태워 포효한다. 주변 적을 기절시키고 8초간 공격력·공격속도·이동속도가 폭증한다.' }
    ],
    passives: [
      { name: '분노 게이지', desc: '피격 시 +9, 타격 시 +4~7 분노 축적. 100 도달 시 자동 분노 폭발(8초).', effect: {} },
      { name: '분노의 힘', desc: '체력이 낮을수록 공격력 상승 (최대 +50%)', effect: {} },
      { name: '강철 피부', desc: '받는 피해 12% 감소', effect: { dmgTaken: -0.12 } }
    ],
    support: { name: '분노의 착지', desc: '교체 등장 시 착지 충격파로 주변 적을 타격하고 띄운다.' }
  };

  const doctorstrange = {
    id: 'doctorstrange', num: 7, name: '닥터 스트레인지', title: '타임 소서러', role: '마법사',
    tags: ['원거리', '마법', '공간'], element: '마법', rarity: 'epic', playable: true, art: 'assets/hero_doctorstrange.jpg',
    color: '#1d3f73', color2: '#b71c1c', glow: '#ff9a3d', eye: '#ffd166',
    desc: '붉은 마법 망토를 두른 차원 마법사. 양손의 오렌지색 비전 마법진으로 마법탄과 폭발을 퍼붓고, 미스틱 실드와 포탈로 전장을 지배하며, 아가모토의 눈으로 시간을 멈춘다.',
    base: { hp: 980, atk: 136, def: 52, spd: 258, atkSpd: 1.85, crit: 0.18, range: 560 },
    growth: { hp: 60, atk: 10.5, def: 3.0 },
    gaugeType: 'mystic',
    shortLabels: ['비전탄', '블래스트', '실드', '포탈', '아가모토'],
    skills: [
      { id: 'basic', key: 'J', name: '비전 볼트', type: '기본 공격', cd: 0.40, mult: 1.00, desc: '양손의 오렌지색 마법진에서 비전 에너지탄을 발사한다. 최대 2명의 적을 관통한다.' },
      { id: 'active', key: 'K', name: 'MYSTIC BLAST', type: '액티브', cd: 4.6, mult: 3.2, desc: '양손을 모아 강력한 오렌지색 마법 에너지를 발사한다. 적중 시 폭발·충격파·넉백을 일으킨다.' },
      { id: 'special', key: 'L', name: 'MYSTIC SHIELD', type: '특수', cd: 8.6, mult: 1.8, desc: '원형 3D 마법진 방어막을 생성해 일정 시간 적 공격을 막는다. 보호막이 파괴되거나 종료되면 마법 파편이 폭발한다.' },
      { id: 'ultimate', key: 'R', name: 'EYE OF AGAMOTTO', type: '궁극기', cd: 0, mult: 13.0, desc: '화면이 순간 암전되고 거대한 다중 마법진이 펼쳐진다. 초록색 시간 에너지와 오렌지색 마법진이 결합해 광역 폭발을 일으킨다. 방패 무시.' },
      { id: 'skill3', key: 'U', name: 'PORTAL STRIKE', type: '액티브', cd: 6.2, mult: 2.8, desc: '공간에 원형 포털을 열고 적의 측면·후방으로 순간이동해 공간 왜곡 폭발을 일으킨다.' }
    ],
    passives: [
      { name: '비전의 눈', desc: '250 거리 밖 적에게 치명타 확률 +10%', effect: {} },
      { name: '비전 집중', desc: '연속 명중 시 최대 +30% 추가 피해 (1.5초 내 유지)', effect: {} },
      { name: '차원 보행', desc: '회피 쿨다운 -20%', effect: { dodgeCd: -0.20 } }
    ],
    support: { name: '아가모토 레이', desc: '교체 등장 시 전방에 비전 마법진을 터뜨려 적을 타격한다.' }
  };

  const visionx = {
    id: 'visionx', num: 20, name: '비전 X', title: '위상의 에너지 존재', role: '특수',
    tags: ['원거리', '비행', '에너지'], element: '빛', rarity: 'legendary', playable: true, art: 'assets/hero_visionx.jpg',
    color: '#0ea5a5', color2: '#b91c5c', glow: '#7df9ff', eye: '#eaffff',
    desc: '공중을 떠다니며 관통 에너지 빔과 보호막, 위상 전환으로 공격을 흘려보낸다. 광역 에너지 폭발로 전장을 정리한다.',
    base: { hp: 1050, atk: 146, def: 56, spd: 272, atkSpd: 1.70, crit: 0.14, range: 520 },
    growth: { hp: 64, atk: 11.0, def: 3.2 },
    gaugeType: 'shield',
    shortLabels: ['빔탄', '관통 빔', '보호막', '위상 전환', '오비탈 노바'],
    skills: [
      { id: 'basic', key: 'J', name: '에너지 빔탄', type: '기본 공격', cd: 0.40, mult: 1.00, desc: '에너지 빔탄을 발사해 최대 2명의 적을 관통한다.' },
      { id: 'active', key: 'K', name: '관통 에너지 빔', type: '액티브', cd: 4.8, mult: 3.3, desc: '전방으로 긴 관통 에너지 빔을 발사해 경로의 모든 적을 꿰뚫는다.' },
      { id: 'special', key: 'L', name: '에너지 보호막', type: '특수', cd: 8.2, mult: 1.6, desc: '5초간 피해를 흡수하는 에너지 보호막을 펼친다. 보호막이 파괴되면 에너지 폭발을 일으킨다.' },
      { id: 'ultimate', key: 'R', name: '오비탈 노바', type: '궁극기', cd: 0, mult: 13.0, desc: '중심에서 4연속 광역 에너지 폭발을 일으키며 적을 쓸어버린다. 방패 무시.' },
      { id: 'skill3', key: 'U', name: '위상 전환', type: '액티브', cd: 6.5, mult: 0, desc: '전방으로 순간이동(최대 280)하며 1초간 무적. 3초간 다음 공격 피해 +40%.' }
    ],
    passives: [
      { name: '비행', desc: '공중 부양 — 이동속도 +8%, 받는 피해 12% 감소', effect: { dmgTaken: -0.12 } },
      { name: '위상 몸체', desc: '회피 무적 시간 +0.12초', effect: {} },
      { name: '에너지 코어', desc: '궁극기 게이지 충전 속도 +12%', effect: { ultRegen: 0.12 } }
    ],
    support: { name: '오비탈 레이', desc: '교체 등장 시 전방으로 관통 빔을 쏜다.' }
  };

  const irondoom = {
    id: 'irondoom', num: 31, name: '아이언 둠', title: '마력 기계 군주', role: '마법사',
    tags: ['마법', '기계', '소환'], element: '마법', rarity: 'mythic', playable: true, art: 'assets/hero_irondoom.jpg',
    color: '#1f6f4a', color2: '#6d28d9', glow: '#7dffb0', eye: '#b8ffd6',
    desc: '마법과 기계를 융합한 위압적인 군주. 에너지탄과 둠 마법진, 둠 봇 소환, 마력 보호막을 다루며 궁극기로 전장을 소멸시킨다.',
    base: { hp: 1120, atk: 152, def: 70, spd: 232, atkSpd: 1.40, crit: 0.12, range: 480 },
    growth: { hp: 70, atk: 11.5, def: 4.0 },
    gaugeType: 'mana',
    shortLabels: ['에너지탄', '둠 마법진', '둠 봇', '마력 보호막', '둠스데이'],
    skills: [
      { id: 'basic', key: 'J', name: '에너지탄', type: '기본 공격', cd: 0.44, mult: 1.05, desc: '마력이 깃든 에너지탄을 발사한다. 마력이 높을수록 위력이 커진다.' },
      { id: 'active', key: 'K', name: '둠 마법진', type: '액티브', cd: 5.5, mult: 3.2, desc: '적 위치에 둠 마법진을 전개해 4연속 광역 마법 피해를 입힌다.' },
      { id: 'special', key: 'L', name: '둠 봇 소환', type: '특수', cd: 11.0, mult: 2.4, desc: '10초간 싸우는 둠 봇 2기를 소환하고 마력 보호막을 두른다.' },
      { id: 'ultimate', key: 'R', name: '둠스데이 노바', type: '궁극기', cd: 0, mult: 14.0, desc: '대규모 에너지 폭발로 화면을 뒤덮는다. 적을 기절시키고 방패를 무시한다.' },
      { id: 'skill3', key: 'U', name: '마력 보호막', type: '액티브', cd: 9.0, mult: 2.2, desc: '마력 30을 써서 피해를 흡수하는 보호막을 펼친다. 보호막이 사라질 때 광역 폭발을 일으킨다.' }
    ],
    passives: [
      { name: '마력 코어', desc: '마력이 높을수록 스킬 피해 증가 (최대 +25%). 마력은 초당 +5 회복', effect: {} },
      { name: '기계 장갑', desc: '받는 피해 8% 감소', effect: { dmgTaken: -0.08 } },
      { name: '위압', desc: '주변 220 이내 적의 공격력 15% 감소', effect: {} }
    ],
    support: { name: '둠 봇 강림', desc: '교체 등장 시 둠 봇 1기를 소환하고 에너지 폭발을 일으킨다.' }
  };

  function applyHero(def) {
    const cur = D.HEROES_DB[def.id];
    if (cur) { Object.assign(cur, def); }
    else { D.HEROES_DB[def.id] = def; }
  }
  applyHero(hulkman);
  applyHero(doctorstrange);
  applyHero(visionx);
  applyHero(irondoom);

  // 새 영웅의 등급 문자열 정규화(기존 정규화 단계 이후 로드되므로 키로 직접 지정됨)
  D.PLAYABLE_HERO_IDS.length = 0;
  ['mymanman', 'captain', 'thor', 'hulkman', 'doctorstrange', 'visionx', 'irondoom'].forEach(function (id) { D.PLAYABLE_HERO_IDS.push(id); });
  D.HERO_LIST = Object.keys(D.HEROES_DB).map(function (k) { return D.HEROES_DB[k]; })
    .sort(function (a, b) { return a.num - b.num; });

  /* -----------------------------------------------------------------
   * 전용 무기 (희귀/영웅/전설/신화 4등급)
   * ----------------------------------------------------------------- */
  const WEAPONS_DB = {
    mymanman: [
      { name: '아크 리펄서 MK-I', rarity: 'rare',      dmgMul: 1.08, atkSpdMul: 1.00, rangeMul: 1.00, desc: '기본형 아크 리펄서. 안정적인 연사.' },
      { name: '트윈 리펄서',     rarity: 'epic',      dmgMul: 1.18, atkSpdMul: 1.08, rangeMul: 1.00, desc: '양손 리펄서. 공격 속도 +8%.' },
      { name: '스타 인듀서',     rarity: 'legendary', dmgMul: 1.30, atkSpdMul: 1.12, rangeMul: 1.08, desc: '항성 에너지 증폭. 피해 +30%, 사거리 +8%.' },
      { name: '유니빔 크라운',   rarity: 'mythic',    dmgMul: 1.46, atkSpdMul: 1.18, rangeMul: 1.14, desc: '유니빔 개방기. 모든 성능이 대폭 상승.' }
    ],
    captain: [
      { name: '전술 방패',         rarity: 'rare',      dmgMul: 1.08, atkSpdMul: 1.00, rangeMul: 1.00, desc: '표준 전술 방패.' },
      { name: '비브라늄 실드',     rarity: 'epic',      dmgMul: 1.18, atkSpdMul: 1.06, rangeMul: 1.04, desc: '진동 흡수 합금. 공격 속도 +6%.' },
      { name: '인디스트럭터블 에지', rarity: 'legendary', dmgMul: 1.30, atkSpdMul: 1.10, rangeMul: 1.08, desc: '불굴의 방패. 사거리 +8%.' },
      { name: '어셈블 크라운',     rarity: 'mythic',    dmgMul: 1.46, atkSpdMul: 1.16, rangeMul: 1.14, desc: '어셈블리 기술의 정점.' }
    ],
    thor: [
      { name: '뇌전 망치',       rarity: 'rare',      dmgMul: 1.08, atkSpdMul: 1.00, rangeMul: 1.00, desc: '번개를 머금은 강철 망치.' },
      { name: '스톰브링어',      rarity: 'epic',      dmgMul: 1.20, atkSpdMul: 1.06, rangeMul: 1.00, desc: '폭풍을 부르는 망치. 피해 +20%.' },
      { name: '묠니르 프로토',   rarity: 'legendary', dmgMul: 1.32, atkSpdMul: 1.10, rangeMul: 1.08, desc: '망치 머리에 뇌전이 감돈다.' },
      { name: '라그나로크 해머', rarity: 'mythic',    dmgMul: 1.48, atkSpdMul: 1.14, rangeMul: 1.14, desc: '종말의 천둥을 부르는 신기.' }
    ],
    hulkman: [
      { name: '강철 건틀릿',     rarity: 'rare',      dmgMul: 1.10, atkSpdMul: 0.98, rangeMul: 1.00, desc: '단단한 강철 건틀릿.' },
      { name: '분노의 피스트',   rarity: 'epic',      dmgMul: 1.22, atkSpdMul: 1.00, rangeMul: 1.04, desc: '분노를 먹고 강해지는 주먹. 사거리 +4%.' },
      { name: '타이탄 너클',     rarity: 'legendary', dmgMul: 1.34, atkSpdMul: 1.04, rangeMul: 1.08, desc: '거인의 너클. 피해 +34%.' },
      { name: '월드브레이커',    rarity: 'mythic',    dmgMul: 1.50, atkSpdMul: 1.08, rangeMul: 1.12, desc: '대지를 부수는 신의 주먹.' }
    ],
    doctorstrange: [
      { name: '비전 서클 스태프',   rarity: 'rare',      dmgMul: 1.08, atkSpdMul: 1.00, rangeMul: 1.00, desc: '기본형 비전 지팡이. 손끝에 작은 마법진을 띄운다.' },
      { name: '미스틱 아츠 셉터',   rarity: 'epic',      dmgMul: 1.16, atkSpdMul: 1.08, rangeMul: 1.06, desc: '미스틱 아츠를 증폭하는 홀. 공격속도 +8%.' },
      { name: '아가모토의 성물',    rarity: 'legendary', dmgMul: 1.28, atkSpdMul: 1.14, rangeMul: 1.10, desc: '시간의 성물. 피해 +28%, 사거리 +10%.' },
      { name: '타임 스톤 크라운',   rarity: 'mythic',    dmgMul: 1.44, atkSpdMul: 1.20, rangeMul: 1.18, desc: '시간을 다스리는 지팡이. 모든 성능이 크게 상승.' }
    ],
    visionx: [
      { name: '에너지 코어',   rarity: 'rare',      dmgMul: 1.08, atkSpdMul: 1.00, rangeMul: 1.00, desc: '솔라 에너지 저장 코어.' },
      { name: '솔라 프리즘',   rarity: 'epic',      dmgMul: 1.18, atkSpdMul: 1.06, rangeMul: 1.06, desc: '빛을 증폭하는 프리즘.' },
      { name: '스타빔 렌즈',   rarity: 'legendary', dmgMul: 1.30, atkSpdMul: 1.10, rangeMul: 1.10, desc: '항성 빔 집속 렌즈.' },
      { name: '오비탈 크라운', rarity: 'mythic',    dmgMul: 1.46, atkSpdMul: 1.16, rangeMul: 1.16, desc: '위상 에너지의 정점.' }
    ],
    irondoom: [
      { name: '마력 지팡이',     rarity: 'rare',      dmgMul: 1.08, atkSpdMul: 1.00, rangeMul: 1.00, desc: '마력이 흐르는 지팡이.' },
      { name: '둠 셉터',         rarity: 'epic',      dmgMul: 1.20, atkSpdMul: 1.06, rangeMul: 1.04, desc: '둠의 홀. 피해 +20%.' },
      { name: '아케인 크로노스', rarity: 'legendary', dmgMul: 1.32, atkSpdMul: 1.10, rangeMul: 1.08, desc: '마법진을 증폭하는 홀.' },
      { name: '둠스데이 크라운', rarity: 'mythic',    dmgMul: 1.48, atkSpdMul: 1.16, rangeMul: 1.14, desc: '종말의 군주가 쓰는 왕관.' }
    ]
  };
  const WEAPON_TIERS = ['rare', 'epic', 'legendary', 'mythic'];
  const WEAPON_CRAFT_COST = [
    { gold: 0, core: 0 },
    { gold: 1500, core: 2 },
    { gold: 4500, core: 5 },
    { gold: 12000, core: 10 }
  ];

  /* -----------------------------------------------------------------
   * 특성 트리 (영웅별 3계열 × 2단계 = 6노드)
   * ----------------------------------------------------------------- */
  const TALENT_TEMPLATE = [
    { id: 'atk1', branch: '공격', tier: 1, name: '공격 숙련', desc: '공격력 +6%', effect: { atkPct: 6 } },
    { id: 'atk2', branch: '공격', tier: 2, req: 'atk1', name: '치명적 일격', desc: '치명타 확률 +5%, 공격 속도 +4%', effect: { critPct: 5, atkSpdPct: 4 } },
    { id: 'def1', branch: '생존', tier: 1, name: '강인한 육체', desc: '체력 +8%', effect: { hpPct: 8 } },
    { id: 'def2', branch: '생존', tier: 2, req: 'def1', name: '철벽 방어', desc: '방어력 +10%, 받는 피해 -5%', effect: { defPct: 10, dmgTaken: -0.05 } },
    { id: 'skl1', branch: '스킬', tier: 1, name: '스킬 연마', desc: '스킬 피해 +8%', effect: { skillPct: 8 } },
    { id: 'skl2', branch: '스킬', tier: 2, req: 'skl1', name: '궁극의 각성', desc: '궁극기 게이지 충전 +15%, 쿨다운 -8%', effect: { ultRegen: 0.15, cdr: 0.08 } }
  ];
  const TALENTS_DB = {};
  D.PLAYABLE_HERO_IDS.forEach(function (id) {
    TALENTS_DB[id] = TALENT_TEMPLATE.map(function (t) { return Object.assign({}, t); });
  });

  /* -----------------------------------------------------------------
   * 일일 미션 풀 / 업적
   * ----------------------------------------------------------------- */
  const MISSION_POOL = [
    { id: 'kills30',   key: 'kills',      target: 30,   name: '적 30명 처치',         reward: { gold: 500 } },
    { id: 'battles2',  key: 'battles',    target: 2,    name: '전투 2회 완료',        reward: { gold: 350, core: 1 } },
    { id: 'ults3',     key: 'ults',       target: 3,    name: '궁극기 3회 발동',       reward: { gold: 400, core: 1 } },
    { id: 'stage1',    key: 'stageClear', target: 1,    name: '스테이지 1회 클리어',   reward: { gold: 600, evo: 1 } },
    { id: 'combo20',   key: 'combo',      target: 20,   name: '20 콤보 달성',          reward: { gold: 450 } },
    { id: 'bossdmg',   key: 'bossHits',   target: 20,   name: '보스에게 20회 명중',    reward: { gold: 550, core: 1 } },
    { id: 'random1',   key: 'randomBoss', target: 1,    name: '랜덤 보스 격파',        reward: { gold: 800, evo: 1 } },
    { id: 'skl10',     key: 'skills',     target: 12,   name: '스킬 12회 사용',        reward: { gold: 400 } }
  ];

  const ACHIEVEMENTS = [
    { id: 'first_blood', name: '첫 걸음',       desc: '적을 처음 처치',                 reward: { gold: 200 }, test: function (s) { return s.progress.totalKills >= 1; } },
    { id: 'kills_100',   name: '백인 참수',     desc: '누적 100명 처치',                 reward: { gold: 800 }, test: function (s) { return s.progress.totalKills >= 100; } },
    { id: 'kills_1000',  name: '천인 참수',     desc: '누적 1,000명 처치',               reward: { core: 5 },   test: function (s) { return s.progress.totalKills >= 1000; } },
    { id: 'boss_1',      name: '파괴자 격파',   desc: 'DESTROYER 첫 격파',               reward: { evo: 3 },    test: function (s) { return s.progress.bossClears >= 1; } },
    { id: 'boss_5',      name: '보스 헌터',     desc: '보스 5회 격파',                   reward: { gold: 2000 }, test: function (s) { return s.progress.bossClears >= 5; } },
    { id: 'combo_50',    name: '콤보 마스터',   desc: '50 콤보 달성',                    reward: { gold: 600 }, test: function (s) { return (s.progress.maxCombo || 0) >= 50; } },
    { id: 'ult_10',      name: '궁극의 달인',   desc: '궁극기 10회 발동',                reward: { core: 3 },   test: function (s) { return s.progress.totalUltimates >= 10; } },
    { id: 'all_heroes',  name: '7인의 전설',    desc: '7종 영웅 모두 보유',              reward: { core: 5 },   test: function (s) { return D.PLAYABLE_HERO_IDS.every(function (id) { return s.heroes[id] && s.heroes[id].owned; }); } },
    { id: 'wave_10',     name: '웨이브 서바이버', desc: '무한 웨이브 10 도달',            reward: { evo: 2 },    test: function (s) { return s.progress.bestWave >= 10; } },
    { id: 'weapon_10',   name: '단조 장인',     desc: '전용 무기 +10 강화 달성',         reward: { gold: 1000 }, test: function (s) { return Object.keys(s.weapons || {}).some(function (id) { return (s.weapons[id].enh || 0) >= 10; }); } },
    { id: 'talent_1',    name: '첫 각성',       desc: '특성 노드 1개 해금',              reward: { gold: 300 }, test: function (s) { return Object.keys(s.talents || {}).some(function (id) { return s.talents[id] && Object.keys(s.talents[id].nodes || {}).length >= 1; }); } },
    { id: 'random_boss', name: '난입자 사냥꾼', desc: '랜덤 보스 격파',                  reward: { evo: 2 },    test: function (s) { return (s.progress.randomBossKills || 0) >= 1; } }
  ];

  /* -----------------------------------------------------------------
   * 랜덤 난입 보스 (스테이지/웨이브 중 난입)
   * ----------------------------------------------------------------- */
  const RANDOM_BOSSES = {
    mechaX: {
      id: 'mechaX', name: 'MECHA X', kor: '미사일 전투 로봇', random: true,
      hp: 5200, atk: 27, def: 20, scale: 0.82, coreCol: '#38bdf8', bodyCol: '#2b3448',
      patternPools: { 1: ['missiles', 'laser'], 2: ['missiles', 'charge', 'laser'], 3: ['missiles', 'missiles', 'laser', 'slam'], 4: ['missiles', 'laser', 'charge', 'slam', 'fist'] },
      desc: '미사일 세례를 퍼붓는 중형 전투 로봇.',
      phases: [
        { name: 'PHASE 1 — 미사일', desc: '미사일 연사', color: '#38bdf8' },
        { name: 'PHASE 2 — 폭주', desc: '미사일 강화', color: '#f97316' },
        { name: 'PHASE 3 — 과열', desc: '공격 속도 증가', color: '#facc15' },
        { name: 'PHASE 4 — 자폭 모드', desc: '전 패턴 폭주', color: '#ffffff' }
      ]
    },
    shadowKing: {
      id: 'shadowKing', name: 'SHADOW KING', kor: '암흑 마법 군주', random: true,
      hp: 4800, atk: 30, def: 16, scale: 0.86, coreCol: '#a855f7', bodyCol: '#241436',
      patternPools: { 1: ['laser', 'fist'], 2: ['missiles', 'laser', 'fist'], 3: ['slam', 'laser', 'missiles'], 4: ['slam', 'laser', 'missiles', 'charge', 'fist'] },
      desc: '그림자 마법으로 공간을 지배하는 군주.',
      phases: [
        { name: 'PHASE 1 — 암흑 파동', desc: '광역 마법', color: '#a855f7' },
        { name: 'PHASE 2 — 그림자 강타', desc: '광역 강타', color: '#c084fc' },
        { name: 'PHASE 3 — 공간 왜곡', desc: '연속 마법', color: '#e9d5ff' },
        { name: 'PHASE 4 — 암흑 폭주', desc: '전 패턴 광폭화', color: '#ffffff' }
      ]
    },
    chaosMaster: {
      id: 'chaosMaster', name: 'CHAOS MASTER', kor: '혼돈의 마법사', random: true,
      hp: 5600, atk: 29, def: 18, scale: 0.84, coreCol: '#f43f5e', bodyCol: '#3b1220',
      patternPools: { 1: ['fist', 'laser'], 2: ['missiles', 'charge', 'laser'], 3: ['slam', 'missiles', 'laser'], 4: ['laser', 'missiles', 'slam', 'charge', 'fist'] },
      desc: '혼돈의 마법으로 차원을 뒤트는 술사.',
      phases: [
        { name: 'PHASE 1 — 혼돈탄', desc: '원거리 폭격', color: '#f43f5e' },
        { name: 'PHASE 2 — 차원 균열', desc: '광역 장판', color: '#fb7185' },
        { name: 'PHASE 3 — 연속 폭발', desc: '공격 속도 증가', color: '#fda4af' },
        { name: 'PHASE 4 — 혼돈 폭주', desc: '전 패턴 광폭화', color: '#ffffff' }
      ]
    },
    frostQueen: {
      id: 'frostQueen', name: 'FROST QUEEN', kor: '얼음 여왕', random: true,
      hp: 5000, atk: 28, def: 22, scale: 0.84, coreCol: '#7dd3fc', bodyCol: '#16324a',
      patternPools: { 1: ['laser', 'fist'], 2: ['missiles', 'slam'], 3: ['slam', 'laser', 'charge'], 4: ['laser', 'missiles', 'slam', 'charge', 'fist'] },
      desc: '얼어붙은 왕국의 절대 군주.',
      phases: [
        { name: 'PHASE 1 — 빙결 창', desc: '직선 빙결', color: '#7dd3fc' },
        { name: 'PHASE 2 — 눈보라', desc: '광역 냉기', color: '#bae6fd' },
        { name: 'PHASE 3 — 절대영도', desc: '연속 공격', color: '#e0f2fe' },
        { name: 'PHASE 4 — 혹한 폭주', desc: '전 패턴 광폭화', color: '#ffffff' }
      ]
    }
  };

  /* -----------------------------------------------------------------
   * 챕터 2~5 최종 보스: RANDOM_BOSSES 4종의 전투 스펙을 BOSSES_DB 도감에도 반영
   *   ch2 MECHA X · ch3 SHADOW KING · ch4 CHAOS MASTER · ch5 FROST QUEEN
   * ----------------------------------------------------------------- */
  Object.keys(RANDOM_BOSSES).forEach(function (id) {
    const rb = RANDOM_BOSSES[id];
    const b = D.BOSSES_DB[id];
    if (!b) return;
    b.playable = true; delete b.locked;
    b.hp = rb.hp; b.atk = rb.atk; b.def = rb.def; b.scale = rb.scale;
    b.coreCol = rb.coreCol; b.bodyCol = rb.bodyCol; b.phases = rb.phases;
    b.patternPools = rb.patternPools || null;
  });
  if (D.BOSSES_DB.mechaX) D.BOSSES_DB.mechaX.chapter = 2;
  if (D.BOSSES_DB.shadowKing) D.BOSSES_DB.shadowKing.chapter = 3;
  if (D.BOSSES_DB.chaosMaster) D.BOSSES_DB.chaosMaster.chapter = 4;
  if (D.BOSSES_DB.frostQueen) D.BOSSES_DB.frostQueen.chapter = 5;

  const V2 = {
    VERSION: 2,
    WEAPONS_DB: WEAPONS_DB, WEAPON_TIERS: WEAPON_TIERS, WEAPON_CRAFT_COST: WEAPON_CRAFT_COST,
    WEAPON_ENH_MAX: 20,
    TALENTS_DB: TALENTS_DB,
    MISSION_POOL: MISSION_POOL, ACHIEVEMENTS: ACHIEVEMENTS,
    RANDOM_BOSSES: RANDOM_BOSSES,
    NEW_HEROES: ['hulkman', 'doctorstrange', 'visionx', 'irondoom'],
    HERO_UNLOCK_INFO: {
      hulkman: { en: 'HULKMAN', tag: '분노의 타이탄 — 분노 게이지 · 지면 강타', color: '#2e9e4f' },
      doctorstrange: { en: 'DOCTOR STRANGE', tag: '타임 소서러 — 비전 폭발 · 미스틱 실드 · 포탈 스트라이크 · 아가모토의 눈', color: '#ff9a3d' },
      visionx: { en: 'VISION X', tag: '위상의 존재 — 관통 빔 · 보호막 · 위상 전환', color: '#0ea5a5' },
      irondoom: { en: 'IRON DOOM', tag: '마력 기계 군주 — 마법진 · 둠 봇 · 둠스데이', color: '#7dffb0' }
    }
  };
  D.V2 = V2;
  D.GAME_VERSION = 2;
})(window);
