/* =====================================================================
 * HEROES: RISE OF LEGENDS — INFINITY WAR UPDATE (data)
 * 5단계 스토리라인 · 인피니티 보석 6종 · 스테이지별 빌런 보스/배경 ·
 * INFINITY EVENT – THE FINAL SNAP
 * ===================================================================== */
(function (global) {
  'use strict';

  const D = global.GAME_DATA;
  if (!D) return;

  /* ---------------- 인피니티 보석 6종 ---------------- */
  const STONES = {
    power: {
      id: 'power', order: 1, name: 'POWER STONE', kor: '파워 스톤', icon: '✦',
      color: '#a855f7', glow: '#e9d5ff', dark: '#3b0764', rgb: '168,85,247',
      rewardStage: 1,
      ability: '전 화면 강력한 공격', abilityName: '파워 노바',
      abilityDesc: '전 화면을 뒤덮는 에너지 폭발로 모든 적과 보스에게 강력한 피해를 입힌다.',
      cd: 16
    },
    space: {
      id: 'space', order: 2, name: 'SPACE STONE', kor: '스페이스 스톤', icon: '✧',
      color: '#3b82f6', glow: '#bfdbfe', dark: '#172554', rgb: '59,130,246',
      rewardStage: 2,
      ability: '적 순간이동 및 광역 타격', abilityName: '스페이스 리프트',
      abilityDesc: '모든 적을 한곳으로 순간이동시킨 뒤 광역 충격으로 타격하고 기절시킨다.',
      cd: 14
    },
    reality: {
      id: 'reality', order: 3, name: 'REALITY STONE', kor: '리얼리티 스톤', icon: '❖',
      color: '#ef4444', glow: '#fecaca', dark: '#450a0a', rgb: '239,68,68',
      rewardStage: 3,
      ability: '적 공격 패턴 변화 (약화·혼란)', abilityName: '리얼리티 왜곡',
      abilityDesc: '현실을 비틀어 적의 공격 패턴을 약화·혼란시킨다. 적 공격력 -50%, 아군 공격 차단.',
      cd: 18
    },
    time: {
      id: 'time', order: 4, name: 'TIME STONE', kor: '타임 스톤', icon: '◈',
      color: '#22c55e', glow: '#bbf7d0', dark: '#052e16', rgb: '34,197,94',
      rewardStage: 4,
      ability: '일정 시간 적 정지', abilityName: '타임 스톱',
      abilityDesc: '시간을 멈춰 모든 적의 이동·공격·텔레그래프를 일정 시간 정지시킨다.',
      cd: 20
    },
    mind: {
      id: 'mind', order: 5, name: 'MIND STONE', kor: '마인드 스톤', icon: '◆',
      color: '#facc15', glow: '#fef9c3', dark: '#422006', rgb: '250,204,21',
      rewardStage: 5,
      ability: '적 전체 제압', abilityName: '마인드 컨트롤',
      abilityDesc: '모든 적의 정신을 제압해 오래 기절시키고 보스의 행동을 봉쇄한다.',
      cd: 22
    },
    soul: {
      id: 'soul', order: 6, name: 'SOUL STONE', kor: '소울 스톤', icon: '✺',
      color: '#f97316', glow: '#fed7aa', dark: '#431407', rgb: '249,115,22',
      rewardStage: 5,
      ability: '체력 회복 및 부활', abilityName: '소울 리바이브',
      abilityDesc: '팀 전체 체력을 크게 회복하고 쓰러진 영웅을 되살려 전장에 복귀시킨다.',
      cd: 25
    }
  };
  const STONE_ORDER = ['power', 'space', 'reality', 'time', 'mind', 'soul'];

  /* ---------------- 스테이지별 빌런 보스 ---------------- */
  const BOSSES = {
    ultron: {
      id: 'ultron', name: '울트론', eng: 'ULTRON', kor: '기계 군단의 지배자',
      iw: true, hp: 3400, atk: 15, def: 12, scale: 1.06, scale3d: 1.08,
      coreCol: '#ef4444', bodyCol: '#46536b', accentCol: '#dc2626',
      desc: '폐허가 된 미래 도시를 점령한 인공지능 기계 군주. 기계 군단을 소환하고 광역 레이저를 퍼붓는다.',
      patternPools: {
        1: ['summon', 'widelaser', 'fist'],
        2: ['summon', 'widelaser', 'widelaser', 'slam', 'fist']
      },
      phases: [
        { name: 'PHASE 1 — 기계 군단', desc: '기계 병력 소환 · 광역 레이저', color: '#f97316' },
        { name: 'PHASE 2 — 폭주 프로토콜', desc: '기계 군단 총공세 · 연속 광역 레이저', color: '#ef4444' }
      ]
    },
    loki: {
      id: 'loki', name: '로키', eng: 'LOKI', kor: '어둠의 마법신',
      iw: true, hp: 5600, atk: 19, def: 14, scale: 1.02, scale3d: 0.98,
      coreCol: '#22c55e', bodyCol: '#24406a', accentCol: '#facc15',
      desc: '차원의 틈을 열고 나타난 책략의 마법신. 순간이동과 분신술, 마법 공격으로 영웅을 농락한다.',
      patternPools: {
        1: ['teleport', 'magic', 'fist'],
        2: ['clones', 'teleport', 'magic', 'magic', 'widelaser']
      },
      phases: [
        { name: 'PHASE 1 — 어둠의 마법', desc: '순간이동 · 마법 공격', color: '#22c55e' },
        { name: 'PHASE 2 — 환영의 군단', desc: '분신술 · 차원 마법 폭격', color: '#facc15' }
      ]
    },
    blackorder: {
      id: 'blackorder', name: '블랙 오더', eng: 'BLACK ORDER', kor: '타노스 군단 총사령관',
      iw: true, hp: 8200, atk: 23, def: 18, scale: 1.18, scale3d: 1.22,
      coreCol: '#a855f7', bodyCol: '#241a33', accentCol: '#7c3aed',
      desc: '타노스가 이끄는 우주 정복 군단의 총사령관. 강력한 돌진과 광역 공격으로 전장을 짓밟는다.',
      patternPools: {
        1: ['charge', 'charge', 'slam', 'fist'],
        2: ['charge', 'slam', 'missiles', 'slam', 'widelaser']
      },
      phases: [
        { name: 'PHASE 1 — 우주 군단', desc: '강력한 돌진 · 광역 공격', color: '#a855f7' },
        { name: 'PHASE 2 — 광전사 각성', desc: '연속 돌진 · 광역 폭격', color: '#e879f9' }
      ]
    },
    thanos: {
      id: 'thanos', name: '타노스', eng: 'THANOS', kor: '시간의 지배자',
      iw: true, hp: 11000, atk: 27, def: 22, scale: 1.24, scale3d: 1.28,
      coreCol: '#facc15', bodyCol: '#3b2a5c', accentCol: '#f59e0b',
      desc: '시간을 손안에 쥔 우주의 정복자. 시간을 멈추고 공격 패턴을 뒤집으며 시간 회귀로 되돌린다.',
      patternPools: {
        1: ['fist', 'timeStop', 'slam', 'laser'],
        2: ['rewind', 'reverse', 'timeStop', 'slam', 'fist']
      },
      phases: [
        { name: 'PHASE 1 — 시간의 지배자', desc: '시간 정지 · 광역 강타', color: '#facc15' },
        { name: 'PHASE 2 — 시간 역행', desc: '공격 패턴 역전 · 시간 회귀', color: '#f97316' }
      ]
    },
    thanos_final: {
      id: 'thanos_final', name: '타노스 최종 강화형', eng: 'THANOS ∞', kor: '인피니티 건틀릿',
      iw: true, hp: 16000, atk: 31, def: 25, scale: 1.32, scale3d: 1.36,
      coreCol: '#f59e0b', bodyCol: '#4a1d6e', accentCol: '#fbbf24',
      desc: '인피니티 건틀릿을 완성한 타노스의 최종 형태. 페이즈마다 변신하며 강력한 필살기와 보석 에너지를 쏟아낸다.',
      patternPools: {
        1: ['stoneBlast', 'slam', 'fist', 'missiles'],
        2: ['stoneBlast', 'ultimate', 'stoneBlast', 'charge', 'slam', 'widelaser']
      },
      phases: [
        { name: 'PHASE 1 — 인피니티 건틀릿', desc: '보석 에너지 공격 · 광역 강타', color: '#f59e0b' },
        { name: 'PHASE 2 — 최종 변신', desc: '강력한 필살기 · 보석 에너지 폭주', color: '#f43f5e' }
      ]
    },
    final_threat: {
      id: 'final_threat', name: '타노스 · 최종 결전', eng: 'THE FINAL THREAT', kor: '우주를 건 최후의 전투',
      iw: true, final: true, hp: 20000, atk: 30, def: 25, scale: 1.40, scale3d: 1.46,
      coreCol: '#fbbf24', bodyCol: '#3a1466', accentCol: '#f97316',
      desc: '6개의 인피니티 보석을 노리는 최종 위협. 모든 패턴을 총동원해 최후의 결전을 벌인다.',
      patternPools: {
        1: ['stoneBlast', 'timeStop', 'widelaser', 'charge', 'slam'],
        2: ['stoneBlast', 'ultimate', 'rewind', 'reverse', 'clones', 'widelaser', 'slam']
      },
      phases: [
        { name: 'PHASE 1 — 우주적 위협', desc: '보석 에너지 · 시간 정지 · 광역 레이저', color: '#fbbf24' },
        { name: 'PHASE 2 — 최후의 발악', desc: '모든 패턴 총동원 · 궁극의 심판', color: '#f43f5e' }
      ]
    },
    /* ----- STAGE 6~8: STAGE 5 클리어 이후 후속 스테이지 보스 ----- */
    doom_prime: {
      id: 'doom_prime', name: '닥터 둠 프라임', eng: 'COSMIC DOOM', kor: '멀티버스의 지배자',
      iw: true, hp: 24000, atk: 34, def: 28, scale: 1.36, scale3d: 1.42,
      coreCol: '#22c55e', bodyCol: '#1b3328', accentCol: '#86efac',
      desc: '무너진 멀티버스의 균열에서 나타난 둠의 궁극 형태. 차원 마법과 기계 군단, 코스믹 에너지를 동원해 모든 현실을 지배하려 한다.',
      patternPools: {
        1: ['summon', 'magic', 'widelaser', 'fist', 'slam'],
        2: ['clones', 'teleport', 'stoneBlast', 'ultimate', 'widelaser', 'magic']
      },
      phases: [
        { name: 'PHASE 1 — 멀티버스 군단', desc: '차원 마법 · 기계 군단 소환 · 광역 레이저', color: '#22c55e' },
        { name: 'PHASE 2 — 코스믹 둠', desc: '분신 · 순간이동 · 궁극의 심판', color: '#86efac' }
      ]
    },
    kang: {
      id: 'kang', name: '정복자 캉', eng: 'KANG THE CONQUEROR', kor: '시간의 지배자',
      iw: true, hp: 32000, atk: 38, def: 32, scale: 1.38, scale3d: 1.44,
      coreCol: '#38bdf8', bodyCol: '#12304a', accentCol: '#7dd3fc',
      desc: '시간의 요새 크로노스를 다스리는 정복자. 시간 정지와 회귀, 패턴 역전으로 영웅의 시간을 마음대로 뒤흔든다.',
      patternPools: {
        1: ['timeStop', 'laser', 'fist', 'slam', 'charge'],
        2: ['rewind', 'reverse', 'timeStop', 'ultimate', 'widelaser', 'missiles']
      },
      phases: [
        { name: 'PHASE 1 — 시간의 군주', desc: '시간 정지 · 광역 레이저 · 돌진', color: '#38bdf8' },
        { name: 'PHASE 2 — 시간 역행 폭주', desc: '시간 회귀 · 패턴 역전 · 궁극기', color: '#7dd3fc' }
      ]
    },
    celestial_omega: {
      id: 'celestial_omega', name: '셀레스티얼 오메가', eng: 'CELESTIAL OMEGA', kor: '영원한 전설의 수호신',
      iw: true, hp: 42000, atk: 42, def: 36, scale: 1.45, scale3d: 1.5,
      coreCol: '#fbbf24', bodyCol: '#3a2a6e', accentCol: '#fde68a',
      desc: '우주가 시작될 때부터 존재한 셀레스티얼의 최종 존재. 별을 부수는 에너지와 모든 패턴을 총동원해 영원한 전설의 마지막 시험을 건다.',
      patternPools: {
        1: ['stoneBlast', 'slam', 'widelaser', 'charge', 'timeStop'],
        2: ['ultimate', 'stoneBlast', 'rewind', 'reverse', 'clones', 'widelaser', 'slam']
      },
      phases: [
        { name: 'PHASE 1 — 셀레스티얼의 심판', desc: '별의 에너지 · 시간 정지 · 광역 레이저', color: '#fbbf24' },
        { name: 'PHASE 2 — 오메가 각성', desc: '모든 패턴 총동원 · 영원의 심판', color: '#fde68a' }
      ]
    }
  };

  /* ---------------- 배경 테마 (2D + 3D) ---------------- */
  const THEMES = {
    iw1: {
      name: '폐허가 된 미래 도시', accent: '#ff7a2d', iwFx: 'ruins', bgm: 'iw_ultron',
      sky: ['#090b12', '#1d1f2b', '#3a2a24', '#7a3d1a'],
      moonRGB: '255,130,60', moonSolid: 'rgba(255,170,90,0.55)',
      skyFar: '#171a24', winFar: 'rgba(255,140,60,0.35)',
      skyMid: '#23252f', winMid: 'rgba(255,170,80,0.5)',
      skyNear: '#121319', winNear: 'rgba(255,110,80,0.45)',
      floor: ['#2a2b33', '#18181e', '#08080b'],
      horizonRGB: '255,120,50', grid: 'rgba(255,150,80,0.10)',
      refl: ['rgba(255,130,60,0.10)', 'rgba(120,180,255,0.04)'],
      beamRGB: '255,140,70', beamA: 0.12, fg: '#050506', fgWin: 'rgba(255,120,60,0.25)',
      bgTint: 'rgba(18,12,8,0.45)', bgFadeRGB: '12,9,6',
      d3: { bg: '#14101a', fog: '#2a1a12', near: 28, far: 82, hemiSky: '#ffcf9f', hemiGround: '#3a2216', hemiInt: 0.86, key: '#ffe6c8', keyInt: 2.5, rim: '#ff7a2d', rimInt: 1.35, moon: '#ff8a4a', ground: '#e6cfc0', win: ['#ffb060', '#ff7a3d', '#ffd166'], exposure: 1.12, planet: '#ff6a2a', planetPos: [26, 12, -42], planetR: 3.2 }
    },
    iw2: {
      name: '외계 문명 · 차원 공간', accent: '#22c55e', iwFx: 'alien', bgm: 'iw_loki',
      sky: ['#050a18', '#101a3c', '#1c2a62', '#4a2c8a'],
      moonRGB: '90,255,190', moonSolid: 'rgba(150,255,220,0.55)',
      skyFar: '#0b1430', winFar: 'rgba(80,240,190,0.35)',
      skyMid: '#121e48', winMid: 'rgba(120,255,210,0.55)',
      skyNear: '#0a1028', winNear: 'rgba(250,204,21,0.5)',
      floor: ['#1a2450', '#0e1530', '#050814'],
      horizonRGB: '60,230,170', grid: 'rgba(90,255,190,0.12)',
      refl: ['rgba(70,240,180,0.12)', 'rgba(160,90,255,0.06)'],
      beamRGB: '100,255,200', beamA: 0.14, fg: '#03060f', fgWin: 'rgba(90,255,190,0.25)',
      bgTint: 'rgba(8,24,40,0.52)', bgFadeRGB: '4,10,18',
      d3: { bg: '#060a20', fog: '#0c1c3a', near: 28, far: 80, hemiSky: '#a8ffe0', hemiGround: '#14284a', hemiInt: 0.9, key: '#e8fff8', keyInt: 2.3, rim: '#22dd88', rimInt: 1.45, moon: '#5cffd0', ground: '#d8f4ff', win: ['#5cffc0', '#38bdf8', '#facc15'], exposure: 1.1, planet: '#22dd88', planetPos: [24, 13, -44], planetR: 3.6 }
    },
    iw3: {
      name: '우주 전쟁터', accent: '#fb923c', iwFx: 'spacewar', bgm: 'iw_blackorder',
      sky: ['#02040c', '#0a1330', '#1f2a52', '#5a2c30'],
      moonRGB: '255,150,80', moonSolid: 'rgba(255,190,120,0.5)',
      skyFar: '#0a1230', winFar: 'rgba(255,150,80,0.35)',
      skyMid: '#162048', winMid: 'rgba(255,180,90,0.5)',
      skyNear: '#0a1026', winNear: 'rgba(120,180,255,0.5)',
      floor: ['#1c2138', '#101428', '#04060e'],
      horizonRGB: '255,140,70', grid: 'rgba(140,170,255,0.12)',
      refl: ['rgba(90,140,255,0.10)', 'rgba(255,120,70,0.05)'],
      beamRGB: '255,150,80', beamA: 0.10, fg: '#02040a', fgWin: 'rgba(255,150,80,0.22)',
      bgTint: 'rgba(8,12,28,0.55)', bgFadeRGB: '4,6,14',
      d3: { bg: '#040818', fog: '#0a1230', near: 30, far: 84, hemiSky: '#b9d0ff', hemiGround: '#221c3a', hemiInt: 0.85, key: '#f0f4ff', keyInt: 2.35, rim: '#ff9a4a', rimInt: 1.35, moon: '#ffb070', ground: '#dfe6ff', win: ['#ffb070', '#ff8a3d', '#8ab8ff'], exposure: 1.1, planet: '#c084fc', planetPos: [-8, 16, -48], planetR: 5.0 }
    },
    iw4: {
      name: '붕괴하는 우주 공간', accent: '#e879f9', iwFx: 'collapse', bgm: 'iw_thanos',
      sky: ['#07030f', '#1a0a30', '#3a1054', '#8a2468'],
      moonRGB: '240,140,255', moonSolid: 'rgba(245,200,255,0.55)',
      skyFar: '#170a30', winFar: 'rgba(230,130,255,0.35)',
      skyMid: '#241048', winMid: 'rgba(240,170,255,0.55)',
      skyNear: '#100826', winNear: 'rgba(250,204,21,0.5)',
      floor: ['#251548', '#140b2a', '#06030e'],
      horizonRGB: '220,120,255', grid: 'rgba(230,150,255,0.13)',
      refl: ['rgba(220,130,255,0.12)', 'rgba(250,204,21,0.05)'],
      beamRGB: '230,150,255', beamA: 0.14, fg: '#04020c', fgWin: 'rgba(230,130,255,0.25)',
      bgTint: 'rgba(24,8,44,0.55)', bgFadeRGB: '10,4,20',
      d3: { bg: '#0a0418', fog: '#1c0a34', near: 26, far: 78, hemiSky: '#e6c4ff', hemiGround: '#2a1046', hemiInt: 0.86, key: '#f8e8ff', keyInt: 2.25, rim: '#e879f9', rimInt: 1.5, moon: '#f0a0ff', ground: '#eadcff', win: ['#e879f9', '#c084fc', '#facc15'], exposure: 1.08, planet: '#e879f9', planetPos: [18, 14, -46], planetR: 4.4 }
    },
    iw5: {
      name: '우주 최종 결전지', accent: '#fbbf24', iwFx: 'final', bgm: 'iw_thanos_final',
      sky: ['#0b0410', '#2a0e3e', '#5a1e5e', '#c24a2c'],
      moonRGB: '255,200,90', moonSolid: 'rgba(255,225,150,0.65)',
      skyFar: '#1e0c34', winFar: 'rgba(251,191,36,0.4)',
      skyMid: '#301448', winMid: 'rgba(255,200,90,0.6)',
      skyNear: '#160a24', winNear: 'rgba(250,120,80,0.5)',
      floor: ['#32204a', '#1c1030', '#08040f'],
      horizonRGB: '255,180,70', grid: 'rgba(255,200,110,0.14)',
      refl: ['rgba(255,180,80,0.14)', 'rgba(230,100,255,0.06)'],
      beamRGB: '255,200,100', beamA: 0.16, fg: '#06020a', fgWin: 'rgba(255,180,80,0.28)',
      bgTint: 'rgba(38,12,44,0.5)', bgFadeRGB: '14,6,16',
      d3: { bg: '#12061c', fog: '#2a1038', near: 26, far: 80, hemiSky: '#ffe0b8', hemiGround: '#341c48', hemiInt: 0.94, key: '#fff2dc', keyInt: 2.65, rim: '#fbbf24', rimInt: 1.6, moon: '#ffd166', ground: '#f2e6ff', win: ['#ffc860', '#f59e0b', '#e879f9'], exposure: 1.18, planet: '#fbbf24', planetPos: [22, 15, -46], planetR: 5.2 }
    },
    iw6: {
      name: '무너지는 멀티버스', accent: '#34d399', iwFx: 'multiverse', bgm: 'iw_doom',
      sky: ['#03100d', '#0a2a25', '#14483f', '#3f8a6a'],
      moonRGB: '110,255,190', moonSolid: 'rgba(160,255,215,0.55)',
      skyFar: '#081c1a', winFar: 'rgba(90,240,180,0.35)',
      skyMid: '#0d2c28', winMid: 'rgba(120,255,205,0.55)',
      skyNear: '#061614', winNear: 'rgba(160,255,120,0.45)',
      floor: ['#122e2a', '#0a1c1a', '#030a09'],
      horizonRGB: '80,240,180', grid: 'rgba(100,255,190,0.12)',
      refl: ['rgba(80,240,180,0.12)', 'rgba(120,255,120,0.05)'],
      beamRGB: '110,255,190', beamA: 0.14, fg: '#020a08', fgWin: 'rgba(90,240,180,0.25)',
      bgTint: 'rgba(6,28,24,0.52)', bgFadeRGB: '3,12,10',
      d3: { bg: '#04120f', fog: '#0a2822', near: 28, far: 82, hemiSky: '#a7ffe0', hemiGround: '#123028', hemiInt: 0.9, key: '#e8fff6', keyInt: 2.4, rim: '#34d399', rimInt: 1.5, moon: '#6effc0', ground: '#d8fff0', win: ['#5cffc0', '#22c55e', '#38bdf8'], exposure: 1.1, planet: '#34d399', planetPos: [-18, 15, -44], planetR: 4.6 }
    },
    iw7: {
      name: '시간의 요새 크로노스', accent: '#38bdf8', iwFx: 'chrono', bgm: 'iw_kang',
      sky: ['#020817', '#0a1d3d', '#123a66', '#3f7bbd'],
      moonRGB: '120,210,255', moonSolid: 'rgba(180,230,255,0.6)',
      skyFar: '#081a36', winFar: 'rgba(100,200,255,0.35)',
      skyMid: '#0d2a52', winMid: 'rgba(140,220,255,0.55)',
      skyNear: '#061430', winNear: 'rgba(250,204,21,0.45)',
      floor: ['#12294a', '#0a1a30', '#030812'],
      horizonRGB: '90,190,255', grid: 'rgba(110,200,255,0.14)',
      refl: ['rgba(90,190,255,0.13)', 'rgba(250,204,21,0.05)'],
      beamRGB: '120,210,255', beamA: 0.15, fg: '#020610', fgWin: 'rgba(100,200,255,0.25)',
      bgTint: 'rgba(6,20,44,0.52)', bgFadeRGB: '3,8,18',
      d3: { bg: '#04101f', fog: '#0a2240', near: 28, far: 82, hemiSky: '#b8e4ff', hemiGround: '#14284a', hemiInt: 0.9, key: '#e8f6ff', keyInt: 2.4, rim: '#38bdf8', rimInt: 1.55, moon: '#7dd3fc', ground: '#dceeff', win: ['#7dd3fc', '#38bdf8', '#facc15'], exposure: 1.12, planet: '#38bdf8', planetPos: [6, 18, -48], planetR: 5.4 }
    },
    iw8: {
      name: '셀레스티얼 성역', accent: '#fde047', iwFx: 'celestial', bgm: 'iw_celestial',
      sky: ['#0b0512', '#2a1146', '#5a2a7a', '#e0a84a'],
      moonRGB: '255,235,150', moonSolid: 'rgba(255,245,190,0.7)',
      skyFar: '#1c0c34', winFar: 'rgba(255,225,140,0.4)',
      skyMid: '#2e1450', winMid: 'rgba(255,235,160,0.6)',
      skyNear: '#150a26', winNear: 'rgba(255,190,90,0.5)',
      floor: ['#32204e', '#1c1032', '#08040f'],
      horizonRGB: '255,220,120', grid: 'rgba(255,230,150,0.15)',
      refl: ['rgba(255,220,120,0.15)', 'rgba(200,120,255,0.06)'],
      beamRGB: '255,230,140', beamA: 0.17, fg: '#05020a', fgWin: 'rgba(255,225,140,0.28)',
      bgTint: 'rgba(40,16,48,0.48)', bgFadeRGB: '14,6,16',
      d3: { bg: '#10061a', fog: '#2e123c', near: 26, far: 80, hemiSky: '#ffeec0', hemiGround: '#3a1e50', hemiInt: 0.98, key: '#fff6e0', keyInt: 2.8, rim: '#fde047', rimInt: 1.8, moon: '#ffe08a', ground: '#f8ecff', win: ['#ffe080', '#fbbf24', '#e879f9'], exposure: 1.22, planet: '#ffe066', planetPos: [24, 17, -46], planetR: 6.4 }
    },
    iwfinal: {
      name: 'THE FINAL SNAP — 우주 최종 결전', accent: '#fbbf24', iwFx: 'snap', bgm: 'iw_snap',
      sky: ['#05020c', '#1c0830', '#4a1050', '#ffb020'],
      moonRGB: '255,220,120', moonSolid: 'rgba(255,240,180,0.7)',
      skyFar: '#16082c', winFar: 'rgba(255,210,110,0.45)',
      skyMid: '#281048', winMid: 'rgba(255,225,140,0.65)',
      skyNear: '#120822', winNear: 'rgba(255,150,90,0.55)',
      floor: ['#34204e', '#1d1032', '#07030d'],
      horizonRGB: '255,210,110', grid: 'rgba(255,220,140,0.16)',
      refl: ['rgba(255,200,100,0.16)', 'rgba(255,240,200,0.08)'],
      beamRGB: '255,220,130', beamA: 0.2, fg: '#050208', fgWin: 'rgba(255,210,120,0.3)',
      bgTint: 'rgba(44,16,46,0.45)', bgFadeRGB: '16,6,16',
      d3: { bg: '#10051a', fog: '#2e123c', near: 26, far: 80, hemiSky: '#ffe8c4', hemiGround: '#361e4c', hemiInt: 0.98, key: '#fff5e2', keyInt: 2.8, rim: '#fbbf24', rimInt: 1.8, moon: '#ffe08a', ground: '#f8ecff', win: ['#ffe080', '#fbbf24', '#ff7a3d'], exposure: 1.22, planet: '#ffe066', planetPos: [20, 16, -46], planetR: 6.0 }
    }
  };
  Object.keys(THEMES).forEach(function (k) { D.CHAPTER_THEMES[k] = THEMES[k]; });

  /* ---------------- 5단계 스토리라인 ---------------- */
  const STAGE_DEFS = [
    {
      id: 'iw-1', num: 1, title: '기계 군단의 습격',
      story: '폐허가 된 미래 도시. 정체불명의 기계 군단이 습격해 왔다. 기계 군단을 지휘하는 최종 보스 울트론을 쓰러뜨려라.',
      bgName: '폐허가 된 미래 도시', theme: 'iw1', bossId: 'ultron',
      rewards: ['power'],
      hpScale: 0.62, atkScale: 0.85, worldLen: 2000, bossAt: 0.84,
      pools: [
        ['drone', 'trooper', 'drone'],
        ['gunner', 'trooper', 'drone', 'trooper'],
        ['bulwark', 'gunner', 'drone', 'trooper'],
        ['drone', 'drone', 'gunner', 'bulwark', 'trooper']
      ],
      gold: 900, exp: 340, evo: 2, core: 2, shards: 5, rareItems: 1, itemRarity: 'rare'
    },
    {
      id: 'iw-2', num: 2, title: '어둠의 침공',
      story: '차원의 틈이 열리고 외계 문명의 그림자가 드리운다. 순간이동과 분신술의 마법신 로키를 꺾어라.',
      bgName: '외계 문명 · 차원 공간', theme: 'iw2', bossId: 'loki',
      rewards: ['space'],
      hpScale: 0.86, atkScale: 0.95, worldLen: 2100, bossAt: 0.84,
      pools: [
        ['sorcerer', 'gunner', 'drone'],
        ['sorcerer', 'sorcerer', 'trooper', 'gunner'],
        ['bulwark', 'sorcerer', 'drone', 'gunner'],
        ['sorcerer', 'sorcerer', 'bulwark', 'gunner', 'trooper']
      ],
      gold: 1150, exp: 440, evo: 3, core: 2, shards: 6, rareItems: 1, itemRarity: 'rare'
    },
    {
      id: 'iw-3', num: 3, title: '우주의 정복자',
      story: '우주 전쟁터 한복판. 타노스의 군단 블랙 오더가 은하를 집어삼키려 한다. 강력한 돌진과 광역 공격을 돌파하라.',
      bgName: '우주 전쟁터', theme: 'iw3', bossId: 'blackorder',
      rewards: ['reality'],
      hpScale: 1.04, atkScale: 1.0, worldLen: 2200, bossAt: 0.84,
      pools: [
        ['bulwark', 'trooper', 'gunner', 'drone'],
        ['bulwark', 'bulwark', 'gunner', 'trooper'],
        ['drone', 'drone', 'gunner', 'sorcerer', 'bulwark'],
        ['bulwark', 'sorcerer', 'gunner', 'trooper', 'drone']
      ],
      gold: 1450, exp: 560, evo: 4, core: 3, shards: 7, rareItems: 1, itemRarity: 'epic'
    },
    {
      id: 'iw-4', num: 4, title: '시간의 지배자',
      story: '붕괴하는 우주 공간. 시간을 지배하는 타노스가 기다린다. 시간 정지와 공격 패턴 역전, 시간 회귀를 버텨내라.',
      bgName: '붕괴하는 우주 공간', theme: 'iw4', bossId: 'thanos',
      rewards: ['time'],
      hpScale: 1.24, atkScale: 1.05, worldLen: 2300, bossAt: 0.84,
      pools: [
        ['sorcerer', 'bulwark', 'drone', 'gunner'],
        ['bulwark', 'gunner', 'gunner', 'sorcerer'],
        ['sorcerer', 'sorcerer', 'drone', 'bulwark', 'trooper'],
        ['bulwark', 'bulwark', 'sorcerer', 'gunner', 'drone']
      ],
      gold: 1850, exp: 700, evo: 5, core: 3, shards: 8, rareItems: 1, itemRarity: 'legendary'
    },
    {
      id: 'iw-5', num: 5, title: '최후의 전쟁',
      story: '우주 최종 결전지. 인피니티 건틀릿을 완성한 타노스 최종 강화형과 마지막 싸움을 벌여라. 승리하면 마인드 스톤과 소울 스톤을 얻는다.',
      bgName: '우주 최종 결전지', theme: 'iw5', bossId: 'thanos_final',
      rewards: ['mind', 'soul'],
      hpScale: 1.42, atkScale: 1.1, worldLen: 2500, bossAt: 0.84,
      pools: [
        ['bulwark', 'sorcerer', 'gunner', 'drone', 'trooper'],
        ['drone', 'drone', 'sorcerer', 'bulwark', 'gunner'],
        ['bulwark', 'bulwark', 'sorcerer', 'sorcerer', 'gunner'],
        ['bulwark', 'sorcerer', 'drone', 'drone', 'gunner', 'trooper']
      ],
      gold: 2600, exp: 920, evo: 6, core: 4, shards: 10, rareItems: 1, itemRarity: 'legendary'
    },
    /* ----- STAGE 6~8: STAGE 5 클리어(+ THE FINAL SNAP) 이후 순차 개방 ----- */
    {
      id: 'iw-6', num: 6, title: '멀티버스의 균열',
      story: 'STAGE 5의 결전 이후, 우주 어딘가에서 현실의 균열이 갈라진다. 멀티버스의 지배자 닥터 둠 프라임이 모든 차원을 집어삼키려 한다. 균열을 봉인하고 코스믹 둠을 쓰러뜨려라.',
      bgName: '무너지는 멀티버스', theme: 'iw6', bossId: 'doom_prime',
      rewards: [],
      hpScale: 1.62, atkScale: 1.16, worldLen: 2600, bossAt: 0.84,
      pools: [
        ['bulwark', 'sorcerer', 'gunner', 'drone', 'trooper'],
        ['drone', 'sorcerer', 'sorcerer', 'bulwark', 'gunner', 'trooper'],
        ['bulwark', 'bulwark', 'sorcerer', 'gunner', 'drone', 'trooper'],
        ['bulwark', 'sorcerer', 'gunner', 'drone', 'drone', 'trooper', 'sorcerer']
      ],
      gold: 3400, exp: 1150, evo: 7, core: 5, shards: 12, rareItems: 1, itemRarity: 'legendary'
    },
    {
      id: 'iw-7', num: 7, title: '시간의 지배자 캉',
      story: '균열 너머 시간의 요새 크로노스. 정복자 캉이 시간을 멈추고 되감으며 영웅들을 시험에 빠뜨린다. 시간의 굴레를 끊고 정복자 캉을 쓰러뜨려라.',
      bgName: '시간의 요새 크로노스', theme: 'iw7', bossId: 'kang',
      rewards: [],
      hpScale: 1.84, atkScale: 1.22, worldLen: 2700, bossAt: 0.84,
      pools: [
        ['bulwark', 'bulwark', 'sorcerer', 'gunner', 'drone'],
        ['sorcerer', 'bulwark', 'gunner', 'drone', 'trooper', 'sorcerer'],
        ['bulwark', 'sorcerer', 'sorcerer', 'gunner', 'drone', 'trooper'],
        ['bulwark', 'bulwark', 'sorcerer', 'gunner', 'drone', 'trooper', 'sorcerer']
      ],
      gold: 4400, exp: 1400, evo: 8, core: 6, shards: 14, rareItems: 1, itemRarity: 'legendary'
    },
    {
      id: 'iw-8', num: 8, title: '영원한 전설',
      story: '시간의 끝, 셀레스티얼 성역에서 영원을 다스리는 셀레스티얼 오메가가 깨어난다. 모든 패턴을 돌파해 마지막 시험을 통과하고 영원한 전설이 되어라.',
      bgName: '셀레스티얼 성역', theme: 'iw8', bossId: 'celestial_omega',
      rewards: [],
      hpScale: 2.08, atkScale: 1.28, worldLen: 2800, bossAt: 0.84,
      pools: [
        ['bulwark', 'sorcerer', 'bulwark', 'gunner', 'drone', 'trooper'],
        ['sorcerer', 'sorcerer', 'bulwark', 'gunner', 'drone', 'trooper'],
        ['bulwark', 'bulwark', 'sorcerer', 'sorcerer', 'gunner', 'drone', 'trooper'],
        ['bulwark', 'sorcerer', 'bulwark', 'gunner', 'drone', 'trooper', 'sorcerer']
      ],
      gold: 5600, exp: 1700, evo: 9, core: 7, shards: 16, rareItems: 1, itemRarity: 'mythic'
    }
  ];

  const WAVE_ATS = [0.10, 0.27, 0.44, 0.61];

  function buildStage(def) {
    const waves = def.pools.map(function (pool, idx) {
      const enemies = pool.map(function (type, j) {
        const elite = (idx === def.pools.length - 1) && j === 0 && def.num >= 2;
        return { type: type, elite: elite, midBoss: elite };
      });
      return { at: WAVE_ATS[idx], enemies: enemies };
    });
    const bossCfg = BOSSES[def.bossId];
    return {
      id: def.id, num: def.num, chapter: def.num, title: def.title, name: def.title,
      story: def.story, bgName: def.bgName, theme: def.theme, bossId: def.bossId,
      iw: true, rewardsList: def.rewards ? def.rewards.slice() : [],
      worldLen: def.worldLen,
      waves: waves,
      scale: def.hpScale, atkScale: def.atkScale,
      boss: { type: def.bossId, at: def.bossAt, hpMul: 1, atkMul: 1 },
      rewards: { gold: def.gold, exp: def.exp, evo: def.evo, core: def.core, shards: def.shards },
      itemRarity: def.itemRarity || 'rare',
      itemLvl: 6 + def.num * 5,
      bossCfgs: [bossCfg]
    };
  }

  const STAGES = STAGE_DEFS.map(buildStage);
  const STAGE_MAP = {};
  STAGES.forEach(function (s) { STAGE_MAP[s.id] = s; });

  /* ---------------- 최종 이벤트 (THE FINAL SNAP) ---------------- */
  const FINAL = {
    id: 'iw-final', num: 6, chapter: 6,
    title: 'INFINITY EVENT – THE FINAL SNAP',
    name: 'THE FINAL SNAP — 최후의 결전',
    story: '6개의 인피니티 보석이 하나로 결합한다. 우주의 운명을 건 최후의 전투에서 모든 보석의 힘을 해방하라.',
    bgName: '우주 최종 결전지', theme: 'iwfinal', bossId: 'final_threat',
    iw: true, final: true, rewardsList: [],
    worldLen: 1700,
    waves: [
      { at: 0.10, enemies: [{ type: 'sorcerer', elite: false }, { type: 'bulwark', elite: false }, { type: 'drone', elite: false }] },
      { at: 0.30, enemies: [{ type: 'bulwark', elite: false }, { type: 'gunner', elite: false }, { type: 'sorcerer', elite: false }, { type: 'trooper', elite: false }] }
    ],
    scale: 1.35, atkScale: 1.0,
    boss: { type: 'final_threat', at: 0.60, hpMul: 1, atkMul: 1 },
    rewards: { gold: 5000, exp: 1200, evo: 8, core: 5, shards: 12 },
    itemRarity: 'mythic', itemLvl: 40,
    bossCfgs: [BOSSES.final_threat]
  };
  STAGE_MAP[FINAL.id] = FINAL;

  const EVENT_STEPS = [
    { n: 1, key: 'space',   label: '우주 공간으로 화면 전환' },
    { n: 2, key: 'stones',  label: '수집한 6개 보석 등장' },
    { n: 3, key: 'gauntlet',label: '보석들이 하나씩 건틀릿에 장착' },
    { n: 4, key: 'fuse',    label: '6개 보석 에너지 결합' },
    { n: 5, key: 'burst',   label: '화면 전체 강렬한 에너지 폭발' },
    { n: 6, key: 'battle',  label: '최종 보스와 특별 결전' },
    { n: 7, key: 'ult',     label: '6보석 조합 궁극기 발동' },
    { n: 8, key: 'ending',  label: '엔딩 컷신 및 최종 클리어' }
  ];

  D.INFINITY = {
    VERSION: 1,
    STONES: STONES, STONE_ORDER: STONE_ORDER,
    BOSSES: BOSSES, THEMES: THEMES,
    STAGES: STAGES, STAGE_MAP: STAGE_MAP,
    FINAL: FINAL, EVENT_STEPS: EVENT_STEPS
  };
  D.GAME_VERSION = 3;
})(window);
