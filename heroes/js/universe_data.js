/* =====================================================================
 * HEROES: RISE OF LEGENDS — UNIVERSE EXPANSION (v3.2)
 * PART 1. AVENGERS – 30 CHAPTERS · PART 2. FANTASTIC FOUR – 5 CHAPTERS ·
 * PART 3. X-MEN – 5 CHAPTERS · PART 4. DOOMSDAY – FINAL EVENT
 *   - 기존 1~6 챕터·7영웅·INFINITY WAR·THE FINAL SNAP 데이터는 그대로 보존하고 확장만 한다.
 *   - SAVE_VERSION(3)·기존 저장 키는 변경하지 않는다 (새 진행은 universe_data 필드에 추가).
 * ===================================================================== */
(function (global) {
  'use strict';

  const D = global.GAME_DATA;
  if (!D) return;
  const V2 = D.V2 || {};

  function r2(n) { return Math.round(n * 100) / 100; }
  function r3(n) { return Math.round(n * 1000) / 1000; }

  /* =================================================================
   * 1) 신규 플레이 가능 영웅 8종 — 판타스틱 4 (4) + X-MEN (4)
   *    skills 순서: [0]기본 [1]액티브(K) [2]특수(L) [3]궁극기(R) [4]스킬3(U)
   * ================================================================= */
  const NEW_HEROES = [
    /* ---------- PART 2. FANTASTIC FOUR ---------- */
    {
      id: 'mrfan', num: 31, name: '미스터 판타스틱', title: '고무 몸체의 천재', role: '하이브리드',
      tags: ['근접', '원거리', '하이브리드'], element: '물리', rarity: 'mythic', playable: true, art: 'assets/hero_mrfan.jpg',
      color: '#1f6fd6', color2: '#4fc3f7', glow: '#7fd8ff', eye: '#e6f7ff', group: 'f4',
      desc: '몸을 자유자재로 늘이는 판타스틱 4의 리더. 고무 팔로 멀리까지 타격하고, 몸을 감아 방어막이 된다.',
      gaugeType: 'ult', ultPulses: 4,
      base: { hp: 1250, atk: 132, def: 66, spd: 252, atkSpd: 1.50, crit: 0.10, range: 340 },
      growth: { hp: 84, atk: 9.8, def: 4.0 },
      skills: [
        { id: 'basic', key: 'J', name: '고무 팔 스트라이크', type: '기본 공격', cd: 0.50, mult: 1.10, desc: '팔을 길게 늘여 먼 거리의 적을 타격한다.' },
        { id: 'active', key: 'K', name: '신축 러시', type: '액티브', cd: 5.5, mult: 3.10, desc: '고무 팔을 연속으로 뻗어 전방의 적들을 관통 연타한다.' },
        { id: 'special', key: 'L', name: '고무 돔 가드', type: '특수', cd: 9.5, mult: 3.80, desc: '몸을 둥글게 감아 보호막을 형성하고, 종료 시 탄성 충격파를 방출한다.' },
        { id: 'ultimate', key: 'R', name: '엘라스틱 토네이도', type: '궁극기', cd: 0, mult: 13.0, desc: '몸을 회전시켜 거대한 고무 회오리를 일으켜 4연속으로 강타한다.' },
        { id: 'skill3', key: 'U', name: '판타스틱 바인드', type: '액티브', cd: 8.5, mult: 2.90, desc: '고무 팔로 적들을 한곳에 묶어 기절시키고 강하게 내리친다.' }
      ],
      passives: [
        { name: '탄성 몸체', desc: '받는 피해 8% 감소', effect: { dmgTaken: -0.08 } },
        { name: '유연한 반사', desc: '회피 쿨다운 -12%', effect: { dodgeCd: -0.12 } },
        { name: '천재 과학자', desc: '스킬 피해 +8%', effect: { skillPct: 8 } }
      ],
      support: { name: '스트레치 일격', desc: '교체 등장 시 고무 팔을 늘여 전방의 적을 강타한다.' },
      shortLabels: ['고무팔', '신축 러시', '고무 돔', '바인드', '토네이도']
    },
    {
      id: 'invwoman', num: 32, name: '인비저블 우먼', title: '투명한 힘의 수호자', role: '마법사',
      tags: ['원거리', '마법', '보호'], element: '빛', rarity: 'mythic', playable: true, art: 'assets/hero_invwoman.jpg',
      color: '#3b82f6', color2: '#a5f3fc', glow: '#bfe9ff', eye: '#ffffff', group: 'f4',
      desc: '포스 필드를 다루는 판타스틱 4의 보호자. 투명 방어막으로 팀을 지키고, 압축된 힘의 파동을 쏜다.',
      gaugeType: 'ult', ultPulses: 4,
      base: { hp: 1080, atk: 140, def: 58, spd: 262, atkSpd: 1.72, crit: 0.12, range: 540 },
      growth: { hp: 66, atk: 10.6, def: 3.4 },
      skills: [
        { id: 'basic', key: 'J', name: '포스 필드 볼트', type: '기본 공격', cd: 0.45, mult: 1.05, desc: '압축된 포스 필드를 발사해 적 최대 2명을 관통한다.' },
        { id: 'active', key: 'K', name: '포스 웨이브', type: '액티브', cd: 5.5, mult: 3.00, desc: '전방으로 밀려나는 힘의 파동으로 적들을 밀치고 기절시킨다.' },
        { id: 'special', key: 'L', name: '인비저블 배리어', type: '특수', cd: 10.0, mult: 3.90, desc: '팀 전체를 감싸는 투명 방어막을 전개한다. 방어막이 깨지거나 끝나면 충격파를 방출한다.' },
        { id: 'ultimate', key: 'R', name: '포스 필드 노바', type: '궁극기', cd: 0, mult: 13.2, desc: '거대한 포스 필드를 폭발시켜 전장을 뒤덮는 4연속 충격파를 방출한다.' },
        { id: 'skill3', key: 'U', name: '인비저블 스텔스', type: '액티브', cd: 9.0, mult: 2.60, desc: '모습을 감춰 무적으로 순간이동한 뒤 전방에 은밀한 일격을 가한다.' }
      ],
      passives: [
        { name: '투명 장막', desc: '받는 피해 10% 감소', effect: { dmgTaken: -0.10 } },
        { name: '포스 집중', desc: '치명타 확률 +6%', effect: { crit: 0.06 } },
        { name: '보호의 손길', desc: '체력 +6%', effect: { hpPct: 6 } }
      ],
      support: { name: '바리케이드', desc: '교체 등장 시 전방에 포스 장벽을 펼쳐 적들을 밀쳐낸다.' },
      shortLabels: ['필드 볼트', '포스 웨이브', '배리어', '스텔스', '필드 노바']
    },
    {
      id: 'torcho', num: 33, name: '휴먼 토치', title: '타오르는 항성', role: '원거리',
      tags: ['원거리', '화염', '광역'], element: '화염', rarity: 'mythic', playable: true, art: 'assets/hero_torcho.jpg',
      color: '#f97316', color2: '#facc15', glow: '#ffb347', eye: '#fff7cc', group: 'f4',
      desc: '몸을 불꽃으로 바꾸는 판타스틱 4의 화력 담당. 화염구와 불길의 벽, 초신성 폭발로 전장을 태운다.',
      gaugeType: 'ult', ultPulses: 4,
      base: { hp: 1000, atk: 150, def: 50, spd: 270, atkSpd: 1.80, crit: 0.14, range: 520 },
      growth: { hp: 60, atk: 11.4, def: 3.0 },
      skills: [
        { id: 'basic', key: 'J', name: '파이어볼', type: '기본 공격', cd: 0.42, mult: 1.02, desc: '빠르게 날아가는 화염구를 발사한다.' },
        { id: 'active', key: 'K', name: '플레임 배럿', type: '액티브', cd: 5.5, mult: 3.10, desc: '5개의 화염구를 부채꼴로 퍼붓는다.' },
        { id: 'special', key: 'L', name: '파이어 월', type: '특수', cd: 9.5, mult: 3.90, desc: '전방에 불길의 벽을 세워 지속적으로 태운다.' },
        { id: 'ultimate', key: 'R', name: '슈퍼노바', type: '궁극기', cd: 0, mult: 13.4, desc: '항성처럼 타오르며 초신성 폭발 — 화면 전체를 4연속 화염 폭격으로 불태운다.' },
        { id: 'skill3', key: 'U', name: '플레임 대시', type: '액티브', cd: 8.0, mult: 2.80, desc: '화염을 두르고 돌진해 경로의 적들을 태운다.' }
      ],
      passives: [
        { name: '항성 체질', desc: '스킬 피해 +10%', effect: { skillPct: 10 } },
        { name: '불꽃 비행', desc: '회피 쿨다운 -15%', effect: { dodgeCd: -0.15 } },
        { name: '타오르는 심장', desc: '궁극기 게이지 충전 +15%', effect: { ultRegen: 0.15 } }
      ],
      support: { name: '파이어 스톰', desc: '교체 등장 시 적 위치에 화염 폭격 3연타를 퍼붓는다.' },
      shortLabels: ['파이어볼', '배럿', '파이어 월', '플레임 대시', '슈퍼노바']
    },
    {
      id: 'thing', num: 34, name: '더 씽', title: '바위의 수호자', role: '탱커',
      tags: ['근접', '탱커'], element: '물리', rarity: 'mythic', playable: true, art: 'assets/hero_thing.jpg',
      color: '#d97706', color2: '#f59e0b', glow: '#ffb347', eye: '#fff2cc', group: 'f4',
      desc: '온몸이 바위로 된 판타스틱 4의 최전선. 묵직한 주먹과 대지 강타로 적을 짓밟는다.',
      gaugeType: 'ult', ultPulses: 4,
      base: { hp: 1750, atk: 128, def: 94, spd: 236, atkSpd: 1.22, crit: 0.10, range: 190 },
      growth: { hp: 112, atk: 9.0, def: 5.4 },
      skills: [
        { id: 'basic', key: 'J', name: '락 피스트', type: '기본 공격', cd: 0.50, mult: 1.15, desc: '거대한 바위 주먹으로 전방을 강하게 내리친다.' },
        { id: 'active', key: 'K', name: '클로버링 블로우', type: '액티브', cd: 5.5, mult: 3.15, desc: '바위 주먹을 내리쳐 주변 적들을 공중으로 띄운다.' },
        { id: 'special', key: 'L', name: '록 아머', type: '특수', cd: 10.0, mult: 3.80, desc: '바위 피부를 강화해 보호막을 얻고 반격 태세를 갖춘다.' },
        { id: 'ultimate', key: 'R', name: '클로버링 타임', type: '궁극기', cd: 0, mult: 13.0, desc: '4연속 대지 강타로 눈앞의 모든 것을 부순다.' },
        { id: 'skill3', key: 'U', name: '어스퀘이크 스톰프', type: '액티브', cd: 8.5, mult: 3.00, desc: '지면을 내리찍어 대지진을 일으키고 적들을 기절시킨다.' }
      ],
      passives: [
        { name: '바위 피부', desc: '받는 피해 14% 감소', effect: { dmgTaken: -0.14 } },
        { name: '거인의 체력', desc: '체력 +10%', effect: { hpPct: 10 } },
        { name: '반격의 주먹', desc: '방어 반격 피해 +20%', effect: { counter: 0.20 } }
      ],
      support: { name: '록 슬램', desc: '교체 등장 시 착지 충격파로 주변 적을 띄운다.' },
      shortLabels: ['락 피스트', '클로버링', '록 아머', '스톰프', '클로버링 타임']
    },

    /* ---------- PART 3. X-MEN ---------- */
    {
      id: 'wolverine', num: 35, name: '울버린', title: '아다만티움 발톱', role: '근접',
      tags: ['근접', '야수', '광전사'], element: '물리', rarity: 'legendary', playable: true, art: 'assets/hero_wolverine.jpg',
      color: '#eab308', color2: '#1d4ed8', glow: '#ffe066', eye: '#fff9c4', group: 'xm',
      desc: '재생 능력과 아다만티움 발톱을 지닌 X-MEN의 광전사. 빠른 연속 베기와 분노의 난무로 적을 찢는다.',
      gaugeType: 'ult', ultPulses: 4,
      base: { hp: 1320, atk: 146, def: 68, spd: 282, atkSpd: 1.95, crit: 0.20, range: 185 },
      growth: { hp: 80, atk: 11.2, def: 4.2 },
      skills: [
        { id: 'basic', key: 'J', name: '아다만티움 클로', type: '기본 공격', cd: 0.36, mult: 0.95, desc: '세 갈래 발톱으로 빠르게 베어낸다.' },
        { id: 'active', key: 'K', name: '버서커 러시', type: '액티브', cd: 5.0, mult: 3.00, desc: '전방으로 돌진하며 경로의 적들을 세 갈래 발톱으로 베어낸다.' },
        { id: 'special', key: 'L', name: '힐링 팩터', type: '특수', cd: 11.0, mult: 3.20, desc: '재생 능력을 폭발시켜 체력을 크게 회복하고 잠시 피해를 무시한다.' },
        { id: 'ultimate', key: 'R', name: '페럴 램페이지', type: '궁극기', cd: 0, mult: 12.6, desc: '야수처럼 날뛰며 주변의 모든 적을 4연속으로 갈기갈기 벤다.' },
        { id: 'skill3', key: 'U', name: '클로 토네이도', type: '액티브', cd: 8.0, mult: 3.00, desc: '회전하며 주변의 적들을 연속으로 베어낸다.' }
      ],
      passives: [
        { name: '재생 인자', desc: '받는 피해 8% 감소', effect: { dmgTaken: -0.08 } },
        { name: '야수적 감각', desc: '치명타 확률 +8%', effect: { crit: 0.08 } },
        { name: '분노의 발톱', desc: '스킬 피해 +8%', effect: { skillPct: 8 } }
      ],
      support: { name: '클로 슬래시', desc: '교체 등장 시 전방의 적을 3연속으로 베어낸다.' },
      shortLabels: ['클로', '버서커 러시', '힐링 팩터', '클로 토네이도', '램페이지']
    },
    {
      id: 'cyclops', num: 36, name: '사이클롭스', title: '루비 빔 사수', role: '원거리',
      tags: ['원거리', '빔', '정밀'], element: '빛', rarity: 'legendary', playable: true, art: 'assets/hero_cyclops.jpg',
      color: '#dc2626', color2: '#facc15', glow: '#ff5c5c', eye: '#ffe4e6', group: 'xm',
      desc: '눈에서 관통하는 루비 빔을 쏘는 X-MEN의 리더. 정밀한 저격과 화면을 가르는 광폭 빔으로 적을 꿰뚫는다.',
      gaugeType: 'ult', ultPulses: 4,
      base: { hp: 1040, atk: 148, def: 56, spd: 258, atkSpd: 1.60, crit: 0.13, range: 620 },
      growth: { hp: 62, atk: 11.4, def: 3.2 },
      skills: [
        { id: 'basic', key: 'J', name: '옵틱 블라스트', type: '기본 공격', cd: 0.48, mult: 1.12, desc: '관통하는 루비 빔을 발사한다.' },
        { id: 'active', key: 'K', name: '리코셰 빔', type: '액티브', cd: 5.5, mult: 3.05, desc: '적들 사이를 튕겨 다니는 빔을 발사해 연속 타격한다.' },
        { id: 'special', key: 'L', name: '와이드 옵틱 스윕', type: '특수', cd: 9.5, mult: 4.00, desc: '전방을 쓸어버리는 광폭 빔을 발사한다.' },
        { id: 'ultimate', key: 'R', name: '옵틱 데바스테이션', type: '궁극기', cd: 0, mult: 13.6, desc: '화면을 가로지르는 초대형 빔을 4연속으로 확장 발사한다.' },
        { id: 'skill3', key: 'U', name: '옵틱 배럿', type: '액티브', cd: 8.5, mult: 3.10, desc: '집속된 고밀도 빔을 발사해 전방의 적들을 꿰뚫는다.' }
      ],
      passives: [
        { name: '정밀 조준', desc: '치명타 확률 +6%', effect: { crit: 0.06 } },
        { name: '루비 쿼츠', desc: '스킬 피해 +10%', effect: { skillPct: 10 } },
        { name: '팀의 리더', desc: '궁극기 게이지 충전 +10%', effect: { ultRegen: 0.10 } }
      ],
      support: { name: '트윈 빔', desc: '교체 등장 시 전방으로 관통 빔을 2연발 쏜다.' },
      shortLabels: ['옵틱탄', '리코셰', '스윕', '배럿', '데바스테이션']
    },
    {
      id: 'storm', num: 37, name: '스톰', title: '폭풍의 여신', role: '마법사',
      tags: ['마법', '광역', '번개'], element: '번개', rarity: 'legendary', playable: true, art: 'assets/hero_storm.jpg',
      color: '#0ea5e9', color2: '#e2e8f0', glow: '#9fe8ff', eye: '#f0f9ff', group: 'xm',
      desc: '날씨를 지배하는 X-MEN의 마법사. 연쇄 낙뢰와 눈보라, 거대한 폭풍으로 전장을 휩쓴다.',
      gaugeType: 'ult', ultPulses: 3,
      base: { hp: 1020, atk: 144, def: 54, spd: 268, atkSpd: 1.55, crit: 0.12, range: 560 },
      growth: { hp: 62, atk: 10.8, def: 3.1 },
      skills: [
        { id: 'basic', key: 'J', name: '라이트닝 볼트', type: '기본 공격', cd: 0.50, mult: 1.08, desc: '번개의 구체를 발사해 적을 감전시킨다.' },
        { id: 'active', key: 'K', name: '체인 라이트닝', type: '액티브', cd: 5.5, mult: 3.00, desc: '여러 적에게 연쇄되는 낙뢰를 떨어뜨린다.' },
        { id: 'special', key: 'L', name: '블리자드', type: '특수', cd: 9.5, mult: 3.90, desc: '눈보라를 소환해 적들을 얼려 기절시키고 지속 피해를 입힌다.' },
        { id: 'ultimate', key: 'R', name: '템페스트', type: '궁극기', cd: 0, mult: 13.2, desc: '거대한 폭풍을 소환해 화면 전체에 12연속 낙뢰를 퍼붓는다.' },
        { id: 'skill3', key: 'U', name: '윈드 대시', type: '액티브', cd: 8.0, mult: 2.90, desc: '돌풍과 함께 돌진하며 경로의 적들을 베어 넘긴다.' }
      ],
      passives: [
        { name: '폭풍의 눈', desc: '번개 스킬 피해 +12%', effect: { elemDmg: 0.12 } },
        { name: '바람의 가호', desc: '회피 쿨다운 -12%', effect: { dodgeCd: -0.12 } },
        { name: '대기의 여왕', desc: '받는 피해 8% 감소', effect: { dmgTaken: -0.08 } }
      ],
      support: { name: '썬더 스트라이크', desc: '교체 등장 시 적 위치에 3연속 낙뢰를 떨어뜨린다.' },
      shortLabels: ['라이트닝', '체인', '블리자드', '윈드 대시', '템페스트']
    },
    {
      id: 'jeangrey', num: 38, name: '진 그레이', title: '불사조의 화신', role: '마법사',
      tags: ['원거리', '마법', '정신'], element: '정신', rarity: 'mythic', playable: true, art: 'assets/hero_jeangrey.jpg',
      color: '#e11d48', color2: '#f97316', glow: '#ffb347', eye: '#fff1d6', group: 'xm',
      desc: '염력과 불사조의 힘을 다루는 X-MEN 최강의 정신 감응자. 염력 폭발과 불사조의 불길로 전장을 정화한다.',
      gaugeType: 'ult', ultPulses: 4,
      base: { hp: 1060, atk: 152, def: 56, spd: 260, atkSpd: 1.66, crit: 0.14, range: 560 },
      growth: { hp: 64, atk: 11.6, def: 3.3 },
      skills: [
        { id: 'basic', key: 'J', name: '텔레키네틱 볼트', type: '기본 공격', cd: 0.45, mult: 1.05, desc: '염력으로 압축한 정신 에너지탄을 발사한다.' },
        { id: 'active', key: 'K', name: '사이오닉 크러시', type: '액티브', cd: 5.5, mult: 3.10, desc: '대상 주변을 염력으로 짓눌러 4연속 피해를 입힌다.' },
        { id: 'special', key: 'L', name: '텔레키네틱 배리어', type: '특수', cd: 10.0, mult: 3.90, desc: '염력 방어막을 펼쳐 피해를 막고 종료 시 충격파를 방출한다.' },
        { id: 'ultimate', key: 'R', name: '피닉스 포스', type: '궁극기', cd: 0, mult: 13.6, desc: '불사조의 화염을 폭발시켜 화면 전체를 4연속으로 불태운다.' },
        { id: 'skill3', key: 'U', name: '피닉스 리버스', type: '액티브', cd: 10.0, mult: 3.00, desc: '불사조의 불길으로 체력을 회복하고 주변 적들을 불태운다.' }
      ],
      passives: [
        { name: '불사조의 가호', desc: '받는 피해 10% 감소', effect: { dmgTaken: -0.10 } },
        { name: '염력 폭주', desc: '스킬 피해 +10%', effect: { skillPct: 10 } },
        { name: '정신 감응', desc: '궁극기 게이지 충전 +15%', effect: { ultRegen: 0.15 } }
      ],
      support: { name: '사이오닉 버스트', desc: '교체 등장 시 적 위치에 염력 폭발을 3연타 일으킨다.' },
      shortLabels: ['염력탄', '사이오닉', '배리어', '피닉스 리버스', '피닉스 포스']
    },

    /* ---------- EVENT HERO: SPIDER-MAN (v5.0) ---------- */
    {
      id: 'spiderman', num: 39, name: '스파이더맨', title: '거미줄 스윙 히어로', role: '원거리',
      tags: ['원거리', '기동', '거미줄'], element: '물리', rarity: 'mythic', playable: true, art: 'assets/hero_spiderman.jpg',
      color: '#dc2626', color2: '#1d4ed8', glow: '#ff5c5c', eye: '#ffffff', group: 'avengers',
      desc: '거미줄로 도시를 누비는 기동형 히어로. 거미줄 발사로 적을 묶고, 웹 스윙 공중 강타와 속박 스턴으로 전장을 지배한다. 위기에선 거미 감각으로 자동 회피한다.',
      gaugeType: 'ult', ultPulses: 4,
      base: { hp: 1120, atk: 148, def: 62, spd: 300, atkSpd: 1.95, crit: 0.16, range: 420 },
      growth: { hp: 70, atk: 11.0, def: 3.6 },
      skills: [
        { id: 'basic', key: 'J', name: '웹 슈터', type: '기본 공격', cd: 0.38, mult: 1.02, desc: '거미줄 탄을 빠르게 연사해 적을 타격하고 발을 묶는다.' },
        { id: 'active', key: 'K', name: '거미줄 발사', type: '액티브', cd: 5.0, mult: 3.00, desc: '전방의 적들을 거미줄로 속박해 기절시키고 연속 타격한다.' },
        { id: 'special', key: 'L', name: '웹 스윙 공중 강타', type: '특수', cd: 9.0, mult: 3.90, desc: '거미줄을 타고 공중으로 도약해 내려찍으며 주변 적을 공중으로 띄운다.' },
        { id: 'ultimate', key: 'R', name: '스파이더 스트라이크', type: '궁극기', cd: 0, mult: 13.2, desc: '거미줄 스윙과 공중 강타를 난무해 전장을 휩쓴다. 매 발동마다 다른 패턴이 터진다.' },
        { id: 'skill3', key: 'U', name: '웹 스트라이크', type: '액티브', cd: 8.0, mult: 2.90, desc: '거미줄을 붙여 적에게 초고속으로 돌진해 강타하고 속박한다.' }
      ],
      passives: [
        { name: '거미 감각', desc: '회피 쿨다운 -20% · 18% 확률로 피격 자동 회피', effect: { dodgeCd: -0.20 } },
        { name: '민첩한 몸놀림', desc: '받는 피해 10% 감소', effect: { dmgTaken: -0.10 } },
        { name: '웹 슬링', desc: '치명타 확률 +8%', effect: { crit: 0.08 } }
      ],
      support: { name: '웹 스윙 강타', desc: '교체 등장 시 거미줄을 타고 내려와 적들을 속박한다.' },
      shortLabels: ['웹 슈터', '거미줄 발사', '웹 스윙', '웹 스트라이크', '스파이더 스트라이크']
    }
  ];

  const UNI_HERO_IDS = NEW_HEROES.map(function (h) { return h.id; });

  /* 무기 4등급 */
  const WEAPON_NAMES = {
    mrfan: ['신축 글러브', '엘라스틱 리치', '판타스틱 스트레치', '인피니티 리치'],
    invwoman: ['포스 필드 링', '인비저블 밴드', '바리어 크라운', '코스믹 포스 링'],
    torcho: ['플레임 코어', '노바 이그나이터', '솔라 플레어', '슈퍼노바 하트'],
    thing: ['바위 건틀릿', '그래니트 피스트', '월드브레이커 암', '클로버링 크라운'],
    wolverine: ['아다만티움 클로', '베스커 클로', '버서커 엣지', '페럴 크라운'],
    cyclops: ['루비 바이저', '옵틱 스코프', '데바스테이션 렌즈', '피닉스 바이저'],
    storm: ['스톰 크레스트', '템페스트 티아라', '블리자드 크라운', '하리케인 이어링'],
    jeangrey: ['사이오닉 밴드', '텔레키네틱 포커스', '피닉스 펜던트', '화이트 피닉스 크라운'],
    spiderman: ['웹 슈터', '웹 스윙 글러브', '스파이더 트래커', '아이언 스파이더 슈터']
  };
  const WEAPON_TIER_META = [
    { rarity: 'rare', dmgMul: 1.08, atkSpdMul: 1.00, rangeMul: 1.00, desc: '기본형 전용 무기.' },
    { rarity: 'epic', dmgMul: 1.20, atkSpdMul: 1.06, rangeMul: 1.04, desc: '능력이 증폭된 강화형 무기.' },
    { rarity: 'legendary', dmgMul: 1.32, atkSpdMul: 1.10, rangeMul: 1.08, desc: '전설 등급의 힘이 깃든 무기.' },
    { rarity: 'mythic', dmgMul: 1.48, atkSpdMul: 1.16, rangeMul: 1.14, desc: '신화 등급 — 모든 성능이 크게 상승.' }
  ];

  function installHeroes() {
    const talentTpl = (V2.TALENTS_DB && V2.TALENTS_DB.mymanman)
      ? JSON.parse(JSON.stringify(V2.TALENTS_DB.mymanman))
      : [];
    NEW_HEROES.forEach(function (def) {
      D.HEROES_DB[def.id] = def;
      if (D.PLAYABLE_HERO_IDS.indexOf(def.id) < 0) D.PLAYABLE_HERO_IDS.push(def.id);
      if (V2.WEAPONS_DB && !V2.WEAPONS_DB[def.id]) {
        V2.WEAPONS_DB[def.id] = WEAPON_TIER_META.map(function (t, i) {
          return { name: WEAPON_NAMES[def.id][i], rarity: t.rarity, dmgMul: t.dmgMul, atkSpdMul: t.atkSpdMul, rangeMul: t.rangeMul, desc: t.desc };
        });
      }
      if (V2.TALENTS_DB && !V2.TALENTS_DB[def.id]) V2.TALENTS_DB[def.id] = JSON.parse(JSON.stringify(talentTpl));
    });
    // [v7.12] 신규 플레이어블 영웅 — 퀀텀 앤트(antman) : 기존 16영웅 뒤에 안전하게 추가
    if (D.HEROES_DB.antman) {
      if (D.PLAYABLE_HERO_IDS.indexOf('antman') < 0) D.PLAYABLE_HERO_IDS.push('antman');
      if (V2.TALENTS_DB && !V2.TALENTS_DB.antman) V2.TALENTS_DB.antman = JSON.parse(JSON.stringify(talentTpl));
    }
    D.HERO_LIST = Object.keys(D.HEROES_DB).map(function (k) { return D.HEROES_DB[k]; })
      .sort(function (a, b) { return a.num - b.num; });
  }
  installHeroes();

  /* =================================================================
   * 2) 보스 — 기존 잠금 보스 5종(7~10장·나이트메어) 스펙 부여 +
   *    PART 1 (11~30장) · PART 2 (31~35장) · PART 3 (36~40장) · FINAL DOOM
   * ================================================================= */
  const PAT_KR = {
    laser: '전방 레이저', fist: '강력한 주먹 강타', missiles: '미사일 폭격', charge: '돌진 공격',
    slam: '광역 지면 강타', summon: '군단 소환', widelaser: '광역 레이저', teleport: '순간이동 폭격',
    clones: '분신술', magic: '마법 폭격', timeStop: '시간 정지', reverse: '패턴 역전', rewind: '시간 회귀',
    stoneBlast: '보석 에너지 폭격', ultimate: '궁극의 필살기'
  };
  function autoPhases(pools, col) {
    const cols = [col, col, '#ffb347', '#ffffff'];
    const nm = ['기본 공세', '패턴 강화', '광역 폭격', '광폭화'];
    return [1, 2, 3, 4].map(function (p) {
      const pool = pools[p] || pools[1] || ['laser', 'fist'];
      return {
        name: 'PHASE ' + p + ' — ' + nm[p - 1],
        desc: pool.map(function (k) { return PAT_KR[k] || k; }).join(' · '),
        color: cols[p - 1]
      };
    });
  }
  function defBoss(id, name, eng, kor, chapter, order, opt) {
    opt = opt || {};
    const pools = opt.patternPools || { 1: ['laser', 'fist'], 2: ['missiles', 'charge', 'laser'], 3: ['slam', 'laser', 'fist', 'missiles'], 4: ['laser', 'missiles', 'slam', 'charge', 'fist'] };
    const core = opt.coreCol || '#ff5c7a';
    return Object.assign({
      id: id, name: name, eng: eng, kor: kor, order: order, chapter: chapter, playable: true, locked: false,
      hp: 6400, atk: 34, def: 24, scale: 1.05, scale3d: 1.06,
      coreCol: core, bodyCol: opt.bodyCol || '#2b3448', accentCol: opt.accentCol || core,
      desc: opt.desc || (name + ' — ' + kor + '.'),
      patternPools: pools,
      phases: autoPhases(pools, core)
    }, opt.extra || {});
  }

  // 기존 잠금 보스(7~10장 후보 + 나이트메어) — 전투 스펙 부여
  const fillExisting = {
    deathMachine: defBoss('deathMachine', 'DEATH MACHINE', 'DEATH MACHINE', '초대형 기계 병기', 7, 11, {
      desc: '행성을 정화하는 초대형 기계 병기. 미사일과 레이저, 중량 돌진으로 전장을 밀어낸다.',
      coreCol: '#ff8a5c', bodyCol: '#2b3448',
      patternPools: { 1: ['laser', 'fist', 'missiles'], 2: ['missiles', 'charge', 'laser'], 3: ['slam', 'charge', 'widelaser'], 4: ['widelaser', 'missiles', 'slam', 'laser'] }
    }),
    plasmaGiant: defBoss('plasmaGiant', 'PLASMA GIANT', 'PLASMA GIANT', '플라즈마 거인', 8, 12, {
      desc: '플라즈마로 이루어진 우주 거인. 광역 레이저와 지면 강타로 대지를 녹인다.',
      coreCol: '#38bdf8', bodyCol: '#17324a',
      patternPools: { 1: ['laser', 'slam', 'fist'], 2: ['widelaser', 'missiles', 'slam'], 3: ['widelaser', 'charge', 'laser'], 4: ['ultimate', 'widelaser', 'slam', 'charge'] }
    }),
    nightmare: defBoss('nightmare', 'NIGHTMARE', 'NIGHTMARE', '악몽의 지배자', 21, 13, {
      desc: '꿈속에서 현실을 삼키는 악몽의 화신. 분신과 순간이동, 마법 폭격으로 환각을 부린다.',
      coreCol: '#a855f7', bodyCol: '#1c1030',
      patternPools: { 1: ['magic', 'fist', 'teleport'], 2: ['clones', 'magic', 'teleport'], 3: ['clones', 'widelaser', 'slam'], 4: ['ultimate', 'clones', 'magic', 'teleport'] }
    }),
    galaxyDevourer: defBoss('galaxyDevourer', 'GALAXY DEVOURER', 'GALAXY DEVOURER', '은하 포식자', 9, 14, {
      desc: '은하를 통째로 집어삼키는 포식자. 군단을 소환하고 보석 에너지를 쏟아낸다.',
      coreCol: '#c084fc', bodyCol: '#241046',
      patternPools: { 1: ['summon', 'slam', 'fist'], 2: ['summon', 'magic', 'widelaser'], 3: ['stoneBlast', 'summon', 'slam'], 4: ['stoneBlast', 'widelaser', 'ultimate', 'summon'] }
    }),
    omegaZero: defBoss('omegaZero', 'OMEGA ZERO', 'OMEGA ZERO', '최종 존재', 10, 15, {
      desc: '모든 차원의 종말을 부르는 최종 존재. 광역 레이저와 궁극의 필살기로 전장을 지운다.',
      coreCol: '#f43f5e', bodyCol: '#3a1226',
      patternPools: { 1: ['laser', 'fist', 'slam'], 2: ['widelaser', 'missiles', 'charge'], 3: ['stoneBlast', 'widelaser', 'slam'], 4: ['ultimate', 'widelaser', 'stoneBlast', 'charge'] }
    })
  };
  D.BOSS_LIST.length = 0;
  Object.keys(fillExisting).forEach(function (k) {
    const cur = D.BOSSES_DB[k] || {};
    Object.assign(cur, fillExisting[k]);
    cur.order = fillExisting[k].order; cur.chapter = fillExisting[k].chapter; cur.playable = true; cur.locked = false;
    D.BOSSES_DB[k] = cur;
  });
  D.BOSS_LIST = Object.keys(D.BOSSES_DB).map(function (k) { return D.BOSSES_DB[k]; });
  ['deathMachine', 'plasmaGiant', 'nightmare', 'galaxyDevourer', 'omegaZero'].forEach(function (k) {
    const b = D.BOSSES_DB[k];
    if (D.BOSS_LIST.indexOf(b) < 0) D.BOSS_LIST.push(b);
  });
  D.BOSS_LIST.sort(function (a, b) { return (a.order || 99) - (b.order || 99); });

  /* ----- PART 1. AVENGERS (11~30장) 보스 ----- */
  const AV_BOSSES = [
    defBoss('av_ultron', 'ULTRON', 'ULTRON', '기계 군단의 지배자', 11, 16, {
      desc: '스스로를 진화시키는 인공지능 기계 군주. 기계 군단을 소환하고 광역 레이저를 퍼붓는다.',
      coreCol: '#ef4444', bodyCol: '#46536b', accentCol: '#dc2626',
      patternPools: { 1: ['summon', 'laser', 'fist'], 2: ['summon', 'widelaser', 'laser'], 3: ['widelaser', 'summon', 'missiles'], 4: ['ultimate', 'summon', 'widelaser', 'laser'] }
    }),
    defBoss('av_loki', 'LOKI', 'LOKI', '어둠의 마법신', 12, 17, {
      desc: '차원의 틈을 열고 나타난 책략의 마법신. 순간이동과 분신술로 영웅을 농락한다.',
      coreCol: '#22c55e', bodyCol: '#24406a', accentCol: '#facc15',
      patternPools: { 1: ['teleport', 'magic', 'fist'], 2: ['clones', 'teleport', 'magic'], 3: ['clones', 'widelaser', 'magic'], 4: ['ultimate', 'clones', 'teleport', 'magic'] }
    }),
    defBoss('av_hydra', 'RED SKULL', 'RED SKULL', '히드라의 수장', 13, 18, {
      desc: '히드라 기지를 이끄는 냉혹한 지휘관. 미사일과 병력 소환으로 진지를 지킨다.',
      coreCol: '#dc2626', bodyCol: '#3b1a1a',
      patternPools: { 1: ['missiles', 'laser', 'fist'], 2: ['summon', 'missiles', 'slam'], 3: ['summon', 'widelaser', 'charge'], 4: ['ultimate', 'missiles', 'widelaser', 'slam'] }
    }),
    defBoss('av_ultron2', 'ULTRON MK-II', 'ULTRON MK-II', '강화 진화체', 14, 19, {
      desc: '스스로를 개조한 울트론의 강화 진화체. 소환과 광역 레이저, 돌진을 쉴 새 없이 쏟아낸다.',
      coreCol: '#f97316', bodyCol: '#4b5563',
      patternPools: { 1: ['summon', 'widelaser', 'fist'], 2: ['summon', 'charge', 'laser'], 3: ['missiles', 'widelaser', 'charge'], 4: ['ultimate', 'summon', 'widelaser', 'charge'] }
    }),
    defBoss('av_blackorder', 'BLACK ORDER', 'BLACK ORDER', '타노스 군단 총사령관', 15, 20, {
      desc: '타노스가 이끄는 우주 정복 군단의 총사령관. 강력한 돌진과 광역 공격으로 전장을 짓밟는다.',
      coreCol: '#a855f7', bodyCol: '#241a33', accentCol: '#7c3aed',
      patternPools: { 1: ['charge', 'slam', 'fist'], 2: ['charge', 'missiles', 'slam'], 3: ['widelaser', 'slam', 'charge'], 4: ['ultimate', 'charge', 'widelaser', 'slam'] }
    }),
    defBoss('av_ronan', 'RONAN', 'RONAN', '크리 제국의 심판자', 16, 21, {
      desc: '함대를 이끄는 크리 제국의 심판자. 광역 레이저와 중량 돌진으로 지상을 압박한다.',
      coreCol: '#38bdf8', bodyCol: '#1e293b',
      patternPools: { 1: ['slam', 'laser', 'fist'], 2: ['charge', 'widelaser', 'slam'], 3: ['widelaser', 'charge', 'missiles'], 4: ['ultimate', 'widelaser', 'charge', 'slam'] }
    }),
    defBoss('av_hela', 'HELA', 'HELA', '죽음의 여신', 17, 22, {
      desc: '망자의 영역을 다스리는 죽음의 여신. 마법과 분신, 광역 레이저로 죽음의 군단을 이끈다.',
      coreCol: '#22c55e', bodyCol: '#1a2e23',
      patternPools: { 1: ['magic', 'fist', 'clones'], 2: ['clones', 'widelaser', 'magic'], 3: ['widelaser', 'clones', 'slam'], 4: ['ultimate', 'clones', 'magic', 'widelaser'] }
    }),
    defBoss('av_glaive', 'CORVUS GLAIVE', 'CORVUS GLAIVE', '암흑 오더의 추격자', 18, 23, {
      desc: '그림자 속에서 노리는 암흑 오더의 추격자. 빠른 돌진과 순간이동으로 뒤를 노린다.',
      coreCol: '#94a3b8', bodyCol: '#1f2937',
      patternPools: { 1: ['charge', 'fist', 'laser'], 2: ['teleport', 'charge', 'fist'], 3: ['widelaser', 'charge', 'teleport'], 4: ['ultimate', 'charge', 'teleport', 'widelaser'] }
    }),
    defBoss('av_proxima', 'PROXIMA MIDNIGHT', 'PROXIMA MIDNIGHT', '우주 감옥의 간수', 19, 24, {
      desc: '우주 감옥을 지키는 암살자. 긴 창의 돌진과 레이저, 미사일로 탈출을 막는다.',
      coreCol: '#f43f5e', bodyCol: '#111827',
      patternPools: { 1: ['charge', 'laser', 'fist'], 2: ['missiles', 'charge', 'laser'], 3: ['widelaser', 'charge', 'missiles'], 4: ['ultimate', 'charge', 'widelaser', 'missiles'] }
    }),
    defBoss('av_thanos', 'THANOS', 'THANOS', '시간의 그림자', 20, 25, {
      desc: '시간이 뒤틀리는 균열에서 나타난 타노스의 그림자. 시간 정지와 보석 에너지를 사용한다.',
      coreCol: '#facc15', bodyCol: '#3b2a5c', accentCol: '#f59e0b',
      patternPools: { 1: ['fist', 'timeStop', 'slam'], 2: ['stoneBlast', 'slam', 'laser'], 3: ['timeStop', 'stoneBlast', 'widelaser'], 4: ['ultimate', 'rewind', 'stoneBlast', 'timeStop'] }
    }),
    defBoss('av_mysterio', 'MYSTERIO', 'MYSTERIO', '환영의 마술사', 22, 26, {
      desc: '환영으로 전장을 뒤집는 마술사. 분신과 순간이동, 마법 폭격으로 현실을 왜곡한다.',
      coreCol: '#22d3ee', bodyCol: '#1b2a3a',
      patternPools: { 1: ['clones', 'magic', 'teleport'], 2: ['clones', 'teleport', 'widelaser'], 3: ['widelaser', 'clones', 'magic'], 4: ['ultimate', 'clones', 'teleport', 'widelaser'] }
    }),
    defBoss('av_skrull', 'SKRULL WARLORD', 'SKRULL WARLORD', '스크럴 제국의 워로드', 23, 27, {
      desc: '변신하는 전사들, 스크럴 제국의 워로드. 강타와 미사일, 광역 레이저로 침공을 이끈다.',
      coreCol: '#22c55e', bodyCol: '#1c3b2a',
      patternPools: { 1: ['fist', 'missiles', 'slam'], 2: ['slam', 'widelaser', 'missiles'], 3: ['widelaser', 'charge', 'slam'], 4: ['ultimate', 'widelaser', 'slam', 'missiles'] }
    }),
    defBoss('av_dormammu', 'DORMAMMU', 'DORMAMMU', '암흑 차원의 지배자', 24, 28, {
      desc: '어둠의 차원을 현실로 끌어들이는 지배자. 마법 폭격과 분신, 보석 에너지를 쏟아낸다.',
      coreCol: '#f97316', bodyCol: '#3b1020',
      patternPools: { 1: ['magic', 'fist', 'clones'], 2: ['clones', 'magic', 'widelaser'], 3: ['stoneBlast', 'magic', 'widelaser'], 4: ['ultimate', 'stoneBlast', 'clones', 'magic'] }
    }),
    defBoss('av_obsidian', 'OBSIDIAN KING', 'OBSIDIAN KING', '검은 왕좌의 주인', 25, 29, {
      desc: '검은 왕좌를 지키는 옵시디언 킹. 중량 강타와 돌진, 광역 레이저로 성채를 지킨다.',
      coreCol: '#a855f7', bodyCol: '#1a1326',
      patternPools: { 1: ['slam', 'charge', 'fist'], 2: ['charge', 'widelaser', 'slam'], 3: ['widelaser', 'slam', 'missiles'], 4: ['ultimate', 'charge', 'widelaser', 'slam'] }
    }),
    defBoss('av_fleetadmiral', 'ABYSS ADMIRAL', 'ABYSS ADMIRAL', '심연 함대의 지휘관', 26, 30, {
      desc: '심연에서 올라온 함대의 지휘관. 미사일과 광역 레이저, 군단 소환으로 포위한다.',
      coreCol: '#0ea5e9', bodyCol: '#0e1c2e',
      patternPools: { 1: ['missiles', 'laser', 'summon'], 2: ['widelaser', 'missiles', 'summon'], 3: ['summon', 'charge', 'widelaser'], 4: ['ultimate', 'summon', 'widelaser', 'missiles'] }
    }),
    defBoss('av_omegamachine', 'OMEGA MACHINE', 'OMEGA MACHINE', '종말의 기계', 27, 31, {
      desc: '행성을 정화하는 종말의 기계. 기계 군단 소환과 광역 레이저, 미사일로 전장을 지운다.',
      coreCol: '#f43f5e', bodyCol: '#333a4a',
      patternPools: { 1: ['summon', 'laser', 'missiles'], 2: ['summon', 'widelaser', 'missiles'], 3: ['slam', 'widelaser', 'charge'], 4: ['ultimate', 'summon', 'widelaser', 'slam'] }
    }),
    defBoss('av_galaxyjudge', 'GALAXY JUDGE', 'GALAXY JUDGE', '은하 심판자', 28, 32, {
      desc: '은하의 최후를 선고하는 심판자. 보석 에너지와 광역 레이저, 궁극의 필살기를 사용한다.',
      coreCol: '#fbbf24', bodyCol: '#3a2a6e',
      patternPools: { 1: ['stoneBlast', 'slam', 'widelaser'], 2: ['widelaser', 'stoneBlast', 'laser'], 3: ['stoneBlast', 'slam', 'charge'], 4: ['ultimate', 'stoneBlast', 'widelaser', 'slam'] }
    }),
    defBoss('av_stoneguard', 'STONE GUARDIAN', 'STONE GUARDIAN', '인피니티 수호자', 29, 33, {
      desc: '인피니티 스톤을 지키는 수호자. 시간 정지와 회귀, 보석 에너지로 시험을 건다.',
      coreCol: '#c084fc', bodyCol: '#1c1030',
      patternPools: { 1: ['timeStop', 'slam', 'fist'], 2: ['reverse', 'stoneBlast', 'widelaser'], 3: ['timeStop', 'stoneBlast', 'slam'], 4: ['ultimate', 'rewind', 'stoneBlast', 'timeStop'] }
    }),
    defBoss('av_thanos_final', 'THANOS ∞', 'THANOS ∞', '인피니티 타노스', 30, 34, {
      desc: '인피니티 건틀릿을 완성한 타노스의 최종 형태. 시간 정지·회귀와 6보석의 힘을 모두 쏟아낸다.',
      coreCol: '#f59e0b', bodyCol: '#4a1d6e', accentCol: '#fbbf24',
      patternPools: { 1: ['stoneBlast', 'slam', 'fist', 'widelaser'], 2: ['timeStop', 'stoneBlast', 'charge', 'widelaser'], 3: ['stoneBlast', 'reverse', 'ultimate', 'slam'], 4: ['ultimate', 'stoneBlast', 'rewind', 'timeStop', 'widelaser'] }
    })
  ];
  /* ----- PART 2. FANTASTIC FOUR (31~35장) 보스 ----- */
  const F4_BOSSES = [
    defBoss('f4_moleman', 'MOLE MAN', 'MOLE MAN', '지하 세계의 지배자', 31, 35, {
      desc: '지하 세계에서 괴수 군단을 이끄는 몰맨. 대지 강타와 군단 소환, 돌진으로 몰아붙인다.',
      coreCol: '#b45309', bodyCol: '#3b2f2a',
      patternPools: { 1: ['slam', 'summon', 'charge'], 2: ['summon', 'slam', 'missiles'], 3: ['widelaser', 'summon', 'charge'], 4: ['ultimate', 'slam', 'summon', 'widelaser'] }
    }),
    defBoss('f4_annihilus', 'ANNIHILUS', 'ANNIHILUS', '네거티브 존의 정복자', 32, 36, {
      desc: '네거티브 존의 벌레 군단을 이끄는 어나일러스. 돌진과 광역 레이저, 미사일을 쏟아낸다.',
      coreCol: '#22c55e', bodyCol: '#1f3b2b',
      patternPools: { 1: ['charge', 'widelaser', 'fist'], 2: ['missiles', 'charge', 'widelaser'], 3: ['widelaser', 'missiles', 'slam'], 4: ['ultimate', 'charge', 'widelaser', 'missiles'] }
    }),
    defBoss('f4_superskrull', 'SUPER SKRULL', 'SUPER SKRULL', '능력 복제 전사', 33, 37, {
      desc: '판타스틱 4의 능력을 모두 흉내 내는 슈퍼 스크럴. 강타·마법·레이저를 번갈아 사용한다.',
      coreCol: '#22c55e', bodyCol: '#2a3b1f',
      patternPools: { 1: ['fist', 'magic', 'laser'], 2: ['widelaser', 'slam', 'magic'], 3: ['clones', 'charge', 'widelaser'], 4: ['ultimate', 'clones', 'widelaser', 'slam'] }
    }),
    defBoss('f4_silversurfer', 'SILVER SURFER', 'SILVER SURFER', '은하의 전령', 34, 38, {
      desc: '은하의 전령 실버 서퍼. 초광속 돌진과 코스믹 빔, 시간 정지로 압도한다.',
      coreCol: '#e2e8f0', bodyCol: '#64748b',
      patternPools: { 1: ['laser', 'charge', 'fist'], 2: ['widelaser', 'charge', 'teleport'], 3: ['timeStop', 'widelaser', 'charge', 'laser'], 4: ['ultimate', 'widelaser', 'timeStop', 'charge', 'laser'] }
    }),
    defBoss('f4_galactus', 'GALACTUS', 'GALACTUS', '행성 포식자', 35, 39, {
      desc: '행성을 집어삼키는 우주적 존재 갤럭투스. 보석 에너지·광역 레이저·궁극의 필살기로 모든 것을 지운다.',
      coreCol: '#a855f7', bodyCol: '#2e1a4a', accentCol: '#e879f9',
      patternPools: { 1: ['stoneBlast', 'widelaser', 'summon', 'slam'], 2: ['stoneBlast', 'widelaser', 'charge', 'missiles'], 3: ['stoneBlast', 'timeStop', 'ultimate', 'slam'], 4: ['ultimate', 'stoneBlast', 'widelaser', 'rewind', 'charge'] }
    })
  ];
  /* ----- PART 3. X-MEN (36~40장) 보스 ----- */
  const XM_BOSSES = [
    defBoss('xm_mystique', 'MYSTIQUE', 'MYSTIQUE', '변신하는 암살자', 36, 40, {
      desc: '어떤 모습으로도 변하는 암살자 미스틱. 순간이동과 분신, 레이저로 학교를 습격한다.',
      coreCol: '#3b82f6', bodyCol: '#1e3a8a',
      patternPools: { 1: ['teleport', 'fist', 'laser'], 2: ['clones', 'teleport', 'laser'], 3: ['clones', 'widelaser', 'charge'], 4: ['ultimate', 'clones', 'teleport', 'widelaser'] }
    }),
    defBoss('xm_sentinel', 'SENTINEL PRIME', 'SENTINEL PRIME', '돌연변이 사냥 로봇', 37, 41, {
      desc: '돌연변이를 사냥하는 거대 로봇 센티널 프라임. 빔과 미사일, 군단 소환으로 추적한다.',
      coreCol: '#e879f9', bodyCol: '#4c1d95',
      patternPools: { 1: ['laser', 'missiles', 'fist'], 2: ['summon', 'laser', 'widelaser'], 3: ['missiles', 'widelaser', 'charge'], 4: ['ultimate', 'summon', 'widelaser', 'missiles'] }
    }),
    defBoss('xm_juggernaut', 'JUGGERNAUT', 'JUGGERNAUT', '멈출 수 없는 분노', 38, 42, {
      desc: '막을 수 없는 거대한 돌진 — 저거너트. 연속 돌진과 지면 강타로 도시를 부순다.',
      coreCol: '#ef4444', bodyCol: '#7f1d1d',
      patternPools: { 1: ['charge', 'fist', 'slam'], 2: ['charge', 'charge', 'slam'], 3: ['slam', 'charge', 'widelaser'], 4: ['ultimate', 'charge', 'slam', 'widelaser'] }
    }),
    defBoss('xm_magneto', 'MAGNETO', 'MAGNETO', '자기장의 지배자', 39, 43, {
      desc: '금속을 자유자재로 휘두르는 자기장의 지배자 매그니토. 금속 폭격과 광역 레이저로 압도한다.',
      coreCol: '#dc2626', bodyCol: '#4c1d95',
      patternPools: { 1: ['slam', 'widelaser', 'fist'], 2: ['reverse', 'widelaser', 'stoneBlast'], 3: ['stoneBlast', 'charge', 'widelaser'], 4: ['ultimate', 'stoneBlast', 'widelaser', 'reverse'] }
    }),
    defBoss('xm_apocalypse', 'APOCALYPSE', 'APOCALYPSE', '고대의 변종', 40, 44, {
      desc: '최초의 변종 아포칼립스. 시간 회귀와 보석 에너지, 궁극의 필살기로 X-MEN 최후의 시험을 건다.',
      coreCol: '#60a5fa', bodyCol: '#334155', accentCol: '#93c5fd',
      patternPools: { 1: ['stoneBlast', 'slam', 'widelaser'], 2: ['clones', 'stoneBlast', 'charge', 'widelaser'], 3: ['rewind', 'stoneBlast', 'ultimate', 'slam'], 4: ['ultimate', 'rewind', 'stoneBlast', 'widelaser', 'timeStop'] }
    })
  ];
  /* ----- PART 4. FINAL DOOM — DOOMSDAY FINAL EVENT ----- */
  const FINAL_DOOM = defBoss('final_doom', 'FINAL DOOM', 'FINAL DOOM', '최후의 둠 — 모든 차원의 종말', 41, 45, {
    desc: '모든 차원을 삼키려는 최후의 둠. 압도적인 크기와 강력한 방어, 페이즈마다 변하는 외형과 패턴으로 전 영웅에게 최후의 결전을 건다.',
    coreCol: '#7dffb0', bodyCol: '#123024', accentCol: '#a855f7',
    patternPools: {
      1: ['slam', 'summon', 'widelaser', 'fist'],
      2: ['stoneBlast', 'magic', 'teleport', 'widelaser', 'clones', 'charge'],
      3: ['ultimate', 'stoneBlast', 'widelaser', 'timeStop', 'slam', 'charge', 'stoneBlast']
    },
    extra: {
      iw: true, dsBoss: true, dsArmor: 0.5, dsBarrierMul: 0.08, dsStaggerMul: 1.3,
      hp: 200000, atk: 92, def: 60, scale: 1.42, scale3d: 1.36,
      phases: [
        { name: 'PHASE 1 — 둠 아머', desc: '둠 아머(피해 -50%) · 군단 소환 · 합동 공격으로 아머를 파괴하라', color: '#7dffb0' },
        { name: 'PHASE 2 — 코스믹 둠', desc: '코스믹 배리어(피해 -40%) · 보석 에너지 폭격 · 합동 공격·스톤 능력으로 배리어를 깨라', color: '#a855f7' },
        { name: 'PHASE 3 — 파이널 폼', desc: '광폭화 · 궁극의 필살기 · 합동 공격 스태거 타이밍에 총공세', color: '#f43f5e' },
        { name: 'PHASE 4 — 오메가 최후의 발악', desc: '체력 15% 이하 · 최종 폭주 · 전장 전체 오메가 붕괴 — 합동 공격으로 끝내라', color: '#ffffff' }
      ],
      dsPhases: [
        { name: 'PHASE 1 — 둠 아머', coreCol: '#7dffb0', bodyCol: '#123024', accentCol: '#a855f7', scale: 1.42, scale3d: 1.36 },
        { name: 'PHASE 2 — 코스믹 둠', coreCol: '#c084fc', bodyCol: '#2a1046', accentCol: '#f0abfc', scale: 1.56, scale3d: 1.36 },
        { name: 'PHASE 3 — 파이널 폼', coreCol: '#ff5c7a', bodyCol: '#3a0c1c', accentCol: '#ffd166', scale: 1.72, scale3d: 1.36 },
        { name: 'PHASE 4 — 오메가 최후의 발악', coreCol: '#ffffff', bodyCol: '#4a0a1e', accentCol: '#ff5c7a', scale: 1.86, scale3d: 1.36 }
      ]
    }
  });
  [].concat(AV_BOSSES, F4_BOSSES, XM_BOSSES, [FINAL_DOOM]).forEach(function (b) {
    D.BOSSES_DB[b.id] = b;
    if (D.BOSS_LIST.indexOf(b) < 0) D.BOSS_LIST.push(b);
  });
  D.BOSS_LIST.sort(function (a, b) { return (a.order || 99) - (b.order || 99); });

  /* =================================================================
   * 3) 챕터 7~40 + 스테이지(10×34) — 기존 1~6챕터는 손대지 않는다
   * ================================================================= */
  const CHAPTERS_NEW = [
    /* PART 1. AVENGERS — 7~30 */
    { id: 7,  name: '괴수의 행성', desc: '괴수들이 지배하는 미지의 행성에 착륙하라.', bossId: 'deathMachine', part: 1, theme: 'iw1',
      short: '괴수의 행성', kw: ['착륙 지대', '괴수 우리', '뼈의 계곡', '독성 늪', '기계 잔해', '둥지 입구', '용암 통로', '거대 발자국', '격리 돔'] },
    { id: 8,  name: '우주 전쟁', desc: '은하계를 건 전쟁의 최전선으로 간다.', bossId: 'plasmaGiant', part: 1, theme: 'iw3',
      short: '우주 전쟁', kw: ['전함 격납고', '폭발한 돛', '에너지 포탑', '무중력 통로', '함교 외벽', '추진로', '포격 지대', '전투 함대', '최후의 포문'] },
    { id: 9,  name: '혼돈의 세계', desc: '법칙이 무너진 혼돈의 세계에서 싸워라.', bossId: 'galaxyDevourer', part: 1, theme: 'iw4',
      short: '혼돈의 세계', kw: ['뒤틀린 거리', '부서진 하늘', '역전된 계단', '공허의 틈', '뒤집힌 성채', '혼돈의 광장', '중력 늪', '차원 회랑', '포식자의 굴'] },
    { id: 10, name: '최후의 전쟁', desc: '모든 차원의 운명이 걸린 마지막 전장.', bossId: 'omegaZero', part: 1, theme: 'iw5',
      short: '최후의 전쟁', kw: ['종말의 외곽', '무너진 성문', '잿빛 평원', '마지막 보급로', '최후의 요새', '빛의 다리', '심판의 탑', '종말의 제단', '오메가의 문'] },
    { id: 11, name: '강철 군단의 반란', desc: '도시를 점령한 기계 군단의 심장부. 울트론이 스스로를 진화시키고 있다.', bossId: 'av_ultron', part: 1, theme: 'iw6',
      short: '강철 군단', kw: ['강철 공장', '로봇 조립 라인', '정비 구역', '코어로', '방어 타워', '폐기장', '제어실', '메인 프레스', '전력로'] },
    { id: 12, name: '아스가르드의 함정', desc: '신들의 영역 아스가르드를 노리는 로키의 환영이 길을 뒤엉키게 한다.', bossId: 'av_loki', part: 1, theme: 'iw2',
      short: '아스가르드', kw: ['무지개 다리', '황금 회랑', '환영의 정원', '신전 외벽', '봉인된 탑', '차원의 틈', '왕좌 앞뜰', '현혹의 방', '아스가르드 궁정'] },
    { id: 13, name: '히드라의 밀실', desc: '지하 깊숙이 숨겨진 히드라 기지. 레드 스컬이 비밀 병기를 깨우려 한다.', bossId: 'av_hydra', part: 1, theme: 'iw1',
      short: '히드라 기지', kw: ['비밀 터널', '무기 창고', '훈련장', '지휘 벙커', '독가스 구역', '발전실', '실험 구역', '격벽', '최심부'] },
    { id: 14, name: '울트론 팩토리', desc: '끝없이 로봇을 찍어내는 공장. 증강된 울트론 Mk-II가 생산 라인을 지킨다.', bossId: 'av_ultron2', part: 1, theme: 'iw7',
      short: '울트론 팩토리', kw: ['컨베이어 벨트', '용광로', '조립 홀', '검수실', '기계 팔 구역', '에너지 코어', '통제실', '생산 라인 끝', '마스터 코어'] },
    { id: 15, name: '성소의 그림자', desc: '타노스의 선봉 블랙 오더가 성소를 짓밟았다. 전사들의 맹공을 돌파하라.', bossId: 'av_blackorder', part: 1, theme: 'iw6',
      short: '성소', kw: ['성소 입구', '무너진 회랑', '전사의 광장', '검의 계단', '검은 성벽', '전리품 창고', '지휘 탑', '봉인된 문', '블랙 오더 진영'] },
    { id: 16, name: '크리 제국의 함대', desc: '함대를 이끄는 로난이 지구를 향해 포를 겨누고 있다.', bossId: 'av_ronan', part: 1, theme: 'iw2',
      short: '크리 함대', kw: ['도킹 베이', '포격 갑판', '에너지 도관', '함선 회랑', '전투 함교', '추진 엔진', '격추된 잔해', '중앙 포탑', '로난의 함교'] },
    { id: 17, name: '죽음의 여신', desc: '망자의 영역을 다스리는 헬라가 죽음의 군단을 일으킨다.', bossId: 'av_hela', part: 1, theme: 'iw4',
      short: '망자의 영역', kw: ['망자의 관문', '잿빛 다리', '해골 회랑', '죽음의 제단', '저승 정원', '검은 안개', '영혼의 강', '여신의 탑', '헬라의 왕좌'] },
    { id: 18, name: '암흑 오더의 추격', desc: '어둠의 추격자 코르부스 글레이브가 그림자 속에서 노린다.', bossId: 'av_glaive', part: 1, theme: 'iw4',
      short: '암흑 오더', kw: ['그림자 골목', '파괴된 다리', '매복 구역', '검은 시장', '추격의 길', '어둠의 탑', '흔적의 지하', '암살자의 은신처', '글레이브의 성채'] },
    { id: 19, name: '우주 감옥 탈출', desc: '프로키시마 미드나이트가 우주 감옥을 지키고 있다. 탈출구를 뚫어라.', bossId: 'av_proxima', part: 1, theme: 'iw3',
      short: '우주 감옥', kw: ['수갑 구역', '중력 감옥', '봉쇄 통로', '간수실', '전리품 보관소', '에너지 차단장', '탈출구', '감시탑', '감옥 관제실'] },
    { id: 20, name: '시간의 균열', desc: '시간이 뒤틀리는 틈에서 타노스의 그림자가 모습을 드러낸다.', bossId: 'av_thanos', part: 1, theme: 'iw7',
      short: '시간의 균열', kw: ['균열 입구', '멈춘 시계탑', '역행의 회랑', '뒤틀린 광장', '시간의 문', '초침의 다리', '균열의 심장', '시공의 제단', '시간의 틈'] },
    { id: 21, name: '꿈의 미궁', desc: '악몽의 지배자 나이트메어가 꿈과 현실의 경계를 무너뜨린다.', bossId: 'nightmare', part: 1, theme: 'iw4',
      short: '꿈의 미궁', kw: ['잠든 거리', '뒤틀린 침실', '거울 회랑', '악몽의 동굴', '꿈의 나락', '환각의 정원', '잠의 탑', '깨어나지 못할 문', '나이트메어의 성'] },
    { id: 22, name: '환영의 극장', desc: '미스테리오의 환영이 전장을 뒤집어 놓는다. 진짜를 찾아 돌파하라.', bossId: 'av_mysterio', part: 1, theme: 'iw2',
      short: '환영의 극장', kw: ['무대 앞', '거울 미로', '홀로그램 홀', '가짜 거리', '환영의 객석', '연출실', '프로젝터 탑', '현실의 무대', '미스테리오의 무대'] },
    { id: 23, name: '스크럴 제국', desc: '변신하는 전사들, 스크럴 워로드가 지구 침공의 신호탄을 올린다.', bossId: 'av_skrull', part: 1, theme: 'iw2',
      short: '스크럴 제국', kw: ['위장 구역', '변신의 거리', '스크럴 함선', '밀수 통로', '전사 훈련장', '변장자의 방', '제국 회랑', '왕좌로', '스크럴 워로드의 진지'] },
    { id: 24, name: '암흑 차원', desc: '도르마무가 어둠의 차원을 현실로 끌어들이려 한다.', bossId: 'av_dormammu', part: 1, theme: 'iw6',
      short: '암흑 차원', kw: ['차원 입구', '검은 화염 거리', '뒤틀린 계단', '암흑의 제단', '어둠의 성채', '불타는 하늘', '차원의 심부', '어둠의 왕좌', '도르마무의 성전'] },
    { id: 25, name: '옵시디언 왕좌', desc: '검은 왕좌를 지키는 옵시디언 킹의 성채를 공략하라.', bossId: 'av_obsidian', part: 1, theme: 'iw4',
      short: '옵시디언 왕좌', kw: ['흑요석 성문', '검은 다리', '왕좌의 회랑', '흑요석 광장', '수호자의 탑', '암흑의 성벽', '보좌실', '검은 계단', '옵시디언 왕좌'] },
    { id: 26, name: '심연의 함대', desc: '심연에서 올라온 함대의 지휘관을 격추하라.', bossId: 'av_fleetadmiral', part: 1, theme: 'iw1',
      short: '심연의 함대', kw: ['심연 갑판', '포격 지대', '격납고', '지휘 함교', '에너지 도관', '미사일 포대', '함대 외곽', '중앙 포탑', '심연 함대의 기함'] },
    { id: 27, name: '종말의 기계', desc: '행성을 정화하는 오메가 머신을 멈춰라.', bossId: 'av_omegamachine', part: 1, theme: 'iw7',
      short: '종말의 기계', kw: ['정화 구역', '기계 성채', '용광로', '코어 통로', '방어선', '에너지 탑', '통제실', '최종 격벽', '오메가 머신의 심장'] },
    { id: 28, name: '은하의 심판', desc: '은하 심판자가 최후의 심판을 선고한다.', bossId: 'av_galaxyjudge', part: 1, theme: 'iw8',
      short: '은하의 심판', kw: ['심판의 문', '별의 회랑', '성운 광장', '빛의 제단', '심판의 탑', '은하의 다리', '별빛 성채', '심판의 홀', '은하 심판자의 성역'] },
    { id: 29, name: '인피니티 수호자', desc: '인피니티 스톤을 지키는 스톤 가디언의 시험을 통과하라.', bossId: 'av_stoneguard', part: 1, theme: 'iw8',
      short: '인피니티 수호자', kw: ['보석의 문', '시간의 방', '공간의 방', '현실의 방', '마음의 방', '영혼의 방', '힘의 방', '수호자의 전당', '스톤 가디언의 제단'] },
    { id: 30, name: '인피니티 워', desc: '인피니티 건틀릿을 완성한 타노스 인피니티와 최후의 결전을 벌여라.', bossId: 'av_thanos_final', part: 1, theme: 'iw5',
      short: '인피니티 워', kw: ['최후의 전선', '무너진 우주', '보석의 폭풍', '건틀릿의 그림자', '최후의 요새', '시간의 끝', '우주의 심장', '최후의 관문', '인피니티 워 최종 결전'] },
    /* PART 2. FANTASTIC FOUR — 31~35 */
    { id: 31, name: '지하 세계의 침공', desc: '판타스틱 4의 귀환! 지하 세계에서 몰맨의 군단이 솟아오른다.', bossId: 'f4_moleman', part: 2, theme: 'iw6',
      short: '지하 세계', kw: ['지하 동굴', '뿌리 미로', '괴수 군단', '용암 지대', '버섯 동굴', '지하 호수', '몰맨의 통로', '거대 굴', '몰맨의 왕국'] },
    { id: 32, name: '네거티브 존', desc: '어나일러스가 네거티브 존의 벌레 군단을 이끌고 차원을 침범한다.', bossId: 'f4_annihilus', part: 2, theme: 'iw6',
      short: '네거티브 존', kw: ['차원 관문', '뒤집힌 하늘', '벌레 군단', '독성 성채', '네거티브 외곽', '우주벌레 둥지', '차원의 심장', '어나일러스의 탑', '네거티브 존의 왕좌'] },
    { id: 33, name: '스크럴의 비밀', desc: '슈퍼 스크럴이 판타스틱 4의 능력을 모두 흉내 낸다.', bossId: 'f4_superskrull', part: 2, theme: 'iw2',
      short: '스크럴의 비밀', kw: ['비밀 기지', '변신의 방', '모방 실험실', '거울의 전당', '스크럴 함선', '능력 복제실', '최심부', '스크럴의 성소', '슈퍼 스크럴의 진지'] },
    { id: 34, name: '은빛 전령', desc: '은하의 전령 실버 서퍼가 행성 앞에 섰다.', bossId: 'f4_silversurfer', part: 2, theme: 'iw8',
      short: '은빛 전령', kw: ['은빛 궤도', '유성 지대', '코스믹 파도', '빛의 다리', '성운 외곽', '은빛 성채', '전령의 길', '행성 앞 우주', '실버 서퍼의 결전지'] },
    { id: 35, name: '행성 포식자', desc: '행성을 집어삼키는 갤럭투스. 판타스틱 4가 최후의 방어선을 편다.', bossId: 'f4_galactus', part: 2, theme: 'iw8',
      short: '행성 포식자', kw: ['포식의 그림자', '무너지는 대기', '우주 나선', '은하의 심장', '최후의 궤도', '포식자 앞다리', '행성의 핵', '최후의 방어선', '갤럭투스 최후의 결전'] },
    /* PART 3. X-MEN — 36~40 */
    { id: 36, name: '돌연변이 학교의 위기', desc: '미스틱이 학교를 습격했다. X-MEN이 출동한다.', bossId: 'xm_mystique', part: 3, theme: 'iw1',
      short: '돌연변이 학교', kw: ['학교 정문', '훈련실', '위험실', '거울 복도', '변신자의 교실', '지하 격리실', '학교 옥상', '미스틱의 함정', '학교 최후의 교실'] },
    { id: 37, name: '센티널의 사냥', desc: '돌연변이 사냥꾼 센티널 프라임이 추적을 시작했다.', bossId: 'xm_sentinel', part: 3, theme: 'iw7',
      short: '센티널 사냥', kw: ['사냥 구역', '로봇 정비소', '감시 도시', '추적 터널', '센티널 공장', '봉쇄 구역', '사냥꾼의 탑', '격리 캠프', '센티널 프라임의 격납고'] },
    { id: 38, name: '멈출 수 없는 분노', desc: '저거너트가 도시를 향해 돌진한다. 정면으로 막아라.', bossId: 'xm_juggernaut', part: 3, theme: 'iw4',
      short: '멈출 수 없는 분노', kw: ['무너진 도로', '파괴된 광장', '잿더미 거리', '충돌 지대', '돌진 경로', '봉쇄선', '최후의 방벽', '폭주 구역', '저거너트의 결전지'] },
    { id: 39, name: '자기장의 지배자', desc: '매그니토가 금속을 휘둘러 세상을 재편하려 한다.', bossId: 'xm_magneto', part: 3, theme: 'iw7',
      short: '자기장의 지배자', kw: ['자기장 외곽', '금속 회랑', '부유하는 폐허', '철의 광장', '자기 폭풍', '매그니토의 탑', '금속의 제단', '자기장의 심장', '매그니토의 왕좌'] },
    { id: 40, name: '아포칼립스의 각성', desc: '고대의 변종 아포칼립스가 깨어난다. X-MEN 최후의 결전.', bossId: 'xm_apocalypse', part: 3, theme: 'iw8',
      short: '아포칼립스의 각성', kw: ['고대 유적', '각성의 제단', '피라미드 외곽', '심판의 회랑', '유전자 성채', '봉인의 방', '각성의 탑', '최후의 관문', '아포칼립스의 성역'] }
  ];

  const FLAVOR = [
    '적 순찰대가 길을 막는다.', '정예 부대가 방어선을 구축했다.', '드론이 상공을 장악했다.',
    '술사들이 마법진을 펼친다.', '중장갑 부대가 길을 지킨다.', '연속 웨이브가 밀려온다.',
    '숨겨진 매복이 깨어난다.', '중간 보스가 최후의 방어선을 지킨다.'
  ];
  const POOL_BASE = [
    ['trooper', 'gunner'], ['trooper', 'gunner', 'drone'], ['gunner', 'drone', 'sorcerer'], ['trooper', 'bulwark', 'gunner'],
    ['sorcerer', 'bulwark', 'drone', 'gunner'], ['drone', 'gunner', 'sorcerer', 'trooper'], ['bulwark', 'sorcerer', 'trooper', 'gunner'],
    ['bulwark', 'bulwark', 'sorcerer', 'drone', 'gunner'], ['trooper', 'gunner', 'bulwark', 'drone', 'sorcerer'], ['bulwark', 'sorcerer', 'drone', 'gunner', 'trooper']
  ];

  function scaleFor(ch) {
    const k = ch - 7;
    return {
      hpBase: r3(15.5 + k * 2.45), hpStep: r3(0.30 + k * 0.004),
      atkBase: r3(8.35 + k * 0.132), atkStep: 0.14,
      goldMul: r2(8.4 + (ch - 6) * 1.55), expMul: r2(5.4 + (ch - 6) * 1.0),
      evo: Math.min(24, 7 + Math.floor((ch - 6) / 2)),
      coreAdd: Math.min(12, 3 + Math.floor((ch - 6) / 3)),
      shardAdd: Math.min(24, 5 + Math.floor((ch - 6) / 2)),
      worldBase: 4400 + (ch - 6) * 110, worldStep: 130 + (ch - 6) * 4
    };
  }
  function bossMulFor(ch) {
    const k = ch - 7;
    return { hp: r2(4.9 + k * 0.42), atk: r2(2.55 + k * 0.13) };
  }

  function buildStageX(ch, num) {
    const sc = scaleFor(ch.id), bm = bossMulFor(ch.id);
    const bossCfg = D.BOSSES_DB[ch.bossId] || {};
    const rnd = (function (seed) {
      let s = seed >>> 0;
      return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    })(1000 + ch.id * 7919 + num * 37);
    const worldLen = sc.worldBase + num * sc.worldStep;
    const off = (ch.id * 3) % POOL_BASE.length;
    const pool = POOL_BASE[(num - 1 + off) % POOL_BASE.length];
    const waves = [];
    const gateCount = num === 10 ? 4 : 3;
    const gates = gateCount === 4 ? [0.10, 0.28, 0.46, 0.64] : [0.12, 0.38, 0.66];
    for (let g = 0; g < gateCount; g++) {
      const enemies = [];
      const n = 3 + Math.floor((num + g) / 3) + 2;
      const elite = (g === gateCount - 1) && num !== 10;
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
      gold: Math.round((170 + num * 55) * sc.goldMul),
      exp: Math.round((95 + num * 30) * sc.expMul),
      evo: sc.evo,
      core: Math.min(8, sc.coreAdd + (num >= 6 ? 1 : 0) + (num === 10 ? 1 : 0)),
      shards: 2 + Math.floor(num / 3) + sc.shardAdd
    };
    const nm = ch.kw[num - 1] || ('스테이지 ' + num);
    const name = num === 10 ? ((bossCfg.name || 'BOSS') + ' 결전') : nm;
    let desc;
    if (num === 10) desc = '최종 결전 — ' + ch.short + '의 보스 ' + (bossCfg.name || 'BOSS') + ' (' + (bossCfg.kor || '') + ')을(를) 쓰러뜨려라.';
    else if (num === 1) desc = ch.short + '의 입구에 발을 디딘다. ' + ch.desc;
    else desc = ch.short + ' — ' + nm + '. ' + FLAVOR[(num - 2) % FLAVOR.length];
    return {
      id: ch.id + '-' + num, chapter: ch.id, num: num, name: name, desc: desc,
      worldLen: worldLen,
      scale: r3(sc.hpBase + (num - 1) * sc.hpStep),
      atkScale: r3(sc.atkBase + (num - 1) * sc.atkStep),
      waves: waves,
      boss: num === 10 ? { type: ch.bossId, at: 0.84, hpMul: bm.hp, atkMul: bm.atk } : null,
      locked: false, rewards: rewards, bestTime: null,
      theme: ch.theme || null, part: ch.part || 1
    };
  }

  // CHAPTERS_DB 7~10 갱신 + 11~40 추가
  CHAPTERS_NEW.forEach(function (c) {
    const rec = { id: c.id, name: c.name, desc: c.desc, bossId: c.bossId, locked: false, part: c.part, theme: c.theme, stages: [] };
    D.CHAPTER_SCALE[c.id] = scaleFor(c.id);
    D.CHAPTER_BOSS_MUL[c.id] = bossMulFor(c.id);
    if (D.CHAPTER_THEMES[c.theme]) D.CHAPTER_THEMES[c.id] = D.CHAPTER_THEMES[c.theme];
    if (c.id <= D.CHAPTERS_DB.length) D.CHAPTERS_DB[c.id - 1] = rec; else D.CHAPTERS_DB.push(rec);
    for (let n = 1; n <= 10; n++) {
      const st = buildStageX(c, n);
      rec.stages.push(st);
      D.STAGES_DB[st.id] = st;
    }
  });
  D.PLAYABLE_CHAPTER_MAX = 40;
  D.CHAPTERS_DB.length = 40;

  /* =================================================================
   * 4) 신규 테마 (DOOMSDAY 전용) + iw 테마 BGM 재사용
   * ================================================================= */
  const dsTheme = {
    name: '둠스데이 최후의 전장', accent: '#7dffb0', iwFx: 'multiverse', bgm: 'iw_snap',
    sky: ['#040a0c', '#0d2420', '#1c4438', '#6a2a3a'],
    moonRGB: '125,255,176', moonSolid: 'rgba(170,255,210,0.6)',
    skyFar: '#0a1c1a', winFar: 'rgba(125,255,176,0.35)',
    skyMid: '#10302a', winMid: 'rgba(160,255,200,0.55)',
    skyNear: '#081512', winNear: 'rgba(255,120,140,0.45)',
    floor: ['#162e2a', '#0c1c1a', '#040a09'],
    horizonRGB: '125,255,176', grid: 'rgba(125,255,176,0.14)',
    refl: ['rgba(125,255,176,0.14)', 'rgba(200,120,255,0.06)'],
    beamRGB: '125,255,176', beamA: 0.16, fg: '#020a08', fgWin: 'rgba(125,255,176,0.28)',
    bgTint: 'rgba(8,26,22,0.5)', bgFadeRGB: '4,12,10',
    d3: { bg: '#051210', fog: '#0e2a24', near: 26, far: 80, hemiSky: '#b8ffe4', hemiGround: '#16322c', hemiInt: 0.94, key: '#f0fff8', keyInt: 2.6, rim: '#7dffb0', rimInt: 1.8, moon: '#a0ffd0', ground: '#dcfff0', win: ['#7dffb0', '#c084fc', '#ff5c7a'], exposure: 1.18, planet: '#c084fc', planetPos: [18, 16, -46], planetR: 5.6 }
  };
  D.CHAPTER_THEMES.ds_doom = dsTheme;
  if (D.INFINITY) {
    D.INFINITY.THEMES = D.INFINITY.THEMES || {};
    D.INFINITY.THEMES.ds_doom = dsTheme;
  }

  /* =================================================================
   * 5) UNIVERSE 캠페인 메타
   * ================================================================= */
  const PARTS = [
    { num: 1, key: 'avengers', title: 'PART 1', subtitle: 'AVENGERS', name: '어벤져스 캠페인', tag: '30 CHAPTERS', chapters: [1, 30], color: '#ff5c7a', icon: '🛡',
      desc: '기존 챕터 1~6을 포함한 어벤져스 30챕터 캠페인. 챕터를 깨며 인피니티 스톤과 스톤 능력을 순차 해금한다.' },
    { num: 2, key: 'fantastic4', title: 'PART 2', subtitle: 'FANTASTIC FOUR', name: '판타스틱 4 이벤트 캠페인', tag: '5 CHAPTERS', chapters: [31, 35], color: '#38bdf8', icon: '🧪',
      desc: '미스터 판타스틱·인비저블 우먼·휴먼 토치·더 씽이 합류하는 5챕터 이벤트 캠페인. 최종 보스 갤럭투스에 맞서라.' },
    { num: 3, key: 'xmen', title: 'PART 3', subtitle: 'X-MEN', name: 'X-MEN 이벤트 캠페인', tag: '5 CHAPTERS', chapters: [36, 40], color: '#facc15', icon: '⚡',
      desc: '울버린·사이클롭스·스톰·진 그레이가 합류하는 5챕터 이벤트 캠페인. 매그니토와 아포칼립스에 맞서라.' },
    { num: 4, key: 'doomsday', title: 'PART 4', subtitle: 'DOOMSDAY', name: 'DOOMSDAY — FINAL EVENT', tag: 'FINAL EVENT', chapters: null, color: '#7dffb0', icon: '👑',
      desc: 'PART 1~3 완료 후 개방. 어벤져스 + 판타스틱 4 + X-MEN 전 영웅이 집결해 최종 보스 FINAL DOOM과 최후의 결전을 벌인다.' }
  ];

  // 챕터 → 파트 번호
  const CHAPTER_PART = {};
  for (let ch = 1; ch <= 30; ch++) CHAPTER_PART[ch] = 1;
  for (let ch = 31; ch <= 35; ch++) CHAPTER_PART[ch] = 2;
  for (let ch = 36; ch <= 40; ch++) CHAPTER_PART[ch] = 3;

  // 챕터 보스 격파 시 획득하는 인피니티 스톤 (챕터 진행에 따른 스톤·스톤 능력 순차 해금)
  const STONE_CHAPTERS = { 10: 'power', 14: 'space', 18: 'reality', 22: 'time', 26: 'mind', 30: 'soul' };
  const STONE_CHAPTER_BY_ID = {};
  Object.keys(STONE_CHAPTERS).forEach(function (ch) { STONE_CHAPTER_BY_ID[STONE_CHAPTERS[ch]] = parseInt(ch, 10); });

  // 파트 개방에 따른 영웅 합류
  const HERO_GROUPS = {
    avengers: ['mymanman', 'captain', 'thor', 'hulkman', 'doctorstrange', 'visionx', 'irondoom', 'spiderman'],
    f4: ['mrfan', 'invwoman', 'torcho', 'thing'],
    xm: ['wolverine', 'cyclops', 'storm', 'jeangrey']
  };
  const HERO_UNLOCK_PART = {};
  HERO_GROUPS.f4.forEach(function (id) { HERO_UNLOCK_PART[id] = 2; });
  HERO_GROUPS.xm.forEach(function (id) { HERO_UNLOCK_PART[id] = 3; });
  // [v5.0] 스파이더맨(신규) · 울버린 · 쟈니 스톰(휴먼 토치)은 PART 1부터 바로 합류 — 기존 세이브에서도 즉시 보유
  ['spiderman', 'wolverine', 'torcho'].forEach(function (id) { HERO_UNLOCK_PART[id] = 1; });

  /* ----- PART 4. DOOMSDAY — FINAL EVENT ----- */
  const DOOMSDAY = {
    id: 'doomsday', mode: 'doomsday', num: 1, chapter: 41,
    part: 4, title: 'PART 4 · DOOMSDAY — FINAL EVENT', name: 'DOOMSDAY — 최후의 결전',
    story: '모든 차원이 하나로 무너진다. 어벤져스, 판타스틱 4, X-MEN 전 영웅이 집결해 최후의 둠 FINAL DOOM과 최후의 결전을 벌인다.',
    bgName: '둠스데이 최후의 전장', theme: 'ds_doom', bossId: 'final_doom',
    worldLen: 1500, waves: [], scale: 1, atkScale: 1,
    boss: { type: 'final_doom', at: 0.0, hpMul: 1, atkMul: 1 },
    rewards: { gold: 50000, exp: 12000, evo: 40, core: 30, shards: 50 },
    itemRarity: 'mythic', itemLvl: 90,
    phases: [
      { name: 'PHASE 1 — 둠 아머', desc: '둠 아머(피해 -50%) — 합동 공격으로 아머를 파괴하라', color: '#7dffb0' },
      { name: 'PHASE 2 — 코스믹 둠', desc: '코스믹 배리어(피해 -40%) — 합동 공격·인피니티 스톤으로 배리어를 깨라', color: '#a855f7' },
      { name: 'PHASE 3 — 파이널 폼', desc: '광폭화·궁극의 필살기 — 합동 공격 스태거 타이밍에 총공세', color: '#ff5c7a' },
      { name: 'PHASE 4 — 오메가 최후의 발악', desc: '체력 15% 이하 최종 폭주 — 오메가 붕괴를 버티고 합동 공격으로 끝내라', color: '#ffffff' }
    ],
    // [v4.0] 고정 체력 — 플레이어 성장에 비례해 체력이 오르는 레벨 스케일링을 제거.
    //        영웅을 키울수록 같은 보스를 더 빠르게 잡는 '성장 체감'을 유지한다.
    baseHp: 2400000,
    jointChargeSec: 15,    // 합동 공격 게이지 100% 충전 시간(초)
    phaseCuts: [0.70, 0.40, 0.15]
  };
  D.UNIVERSE = {
    VERSION: 1,
    PARTS: PARTS, PART_BY_NUM: PARTS.reduce(function (o, p) { o[p.num] = p; return o; }, {}),
    CHAPTER_PART: CHAPTER_PART,
    STONE_CHAPTERS: STONE_CHAPTERS, STONE_CHAPTER_BY_ID: STONE_CHAPTER_BY_ID,
    HERO_GROUPS: HERO_GROUPS, HERO_UNLOCK_PART: HERO_UNLOCK_PART,
    NEW_HERO_IDS: UNI_HERO_IDS,
    DOOMSDAY: DOOMSDAY,
    FINAL_DOOM_ID: 'final_doom',
    CHAPTER_COUNT: 40
  };
  D.GAME_VERSION = 4;
})(window);
