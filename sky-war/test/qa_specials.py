# -*- coding: utf-8 -*-
"""HEROES: SKY WAR — 필살기 3종(필살/전술/지원) 차별화 + 미세진동 QA
  사용: python3 qa_specials.py [all|pc|mo]
  검증(PC 1280×800 · MO 390×844):
   A. 데이터 — 5기 기체 모두 필살(시그니처 궁극) / 전술(EMP+슬로우+유도 살보) / 지원(드론 편대+HULL 회복+방어막) 역할 분리
   B. 전술(TAC, #btnSp1) — 적탄 전체 소거 · EMP 사격 봉쇄 · 슬로우 모션 · 정밀 유도 미사일 일제 사격 · 3D EMP 연출
   C. 지원(SUP, #btnSp2) — 드론 편대 4기 소환(지속 편대 사격 · 3D 드론 모델) · HULL 회복 · 방어막 +1 (+ 기체별 보호 필드)
   D. 필살(ULT, #btnUlt) — 기체별 시그니처 메커니즘
        ARC 스윕 궤도 레이저 / AEGIS 전화면 플라즈마 폭격 / STORM 추적 연쇄 낙뢰 / VIBRA 분신 연쇄 참격 / TITAN 중력파 + 방어막
   E. 미세진동 — 발동 순간 G.shake(대형 흔들림) 없음 · G.tremor 진폭 1.2~2.1px · 지속 140~220ms · 3D 카메라 변위 ≤ 2.2px
                  · v0.5.2 진동 -40%: HEROES VIB_PATTERNS 각 펄스 ×0.60 → 전술 [14,8,14] · 지원 [20,12,24] · 필살 [33,18,54,18,84]
   F. 2D 폴백에서도 3종 발동 · 드론/빔/폭격 표시 · 콘솔/페이지 오류 0
   G. 스크린샷(필살/전술/지원 발동 모습 · PC/MO)
"""
import json
import math
import re
import sys
import time
from playwright.sync_api import sync_playwright

ROOT = '/workspace/tmp/JuGu/sky-war'
HEROES_BATTLE_JS = '/workspace/tmp/JuGu/heroes/js/battle.js'
URL = 'file://' + ROOT + '/index.html'
SHOTS = ROOT + '/test/shots'
OUT = ROOT + '/test/qa_specials_result'

# HEROES(heroes/js/battle.js)의 실제 VIB_PATTERNS — SKY WAR 햅틱이 같은 계열인지 비교한다.
#   tier0 [8] 일반 · tier1 [14,10,12] 연속 콤보 · tier2 [24,14,24] 강공격
#   tier3 [34,20,40] 크리티컬 · tier4 [55,30,90,30,140] 필살기 · tier5 [80,50,160,50,240,60,320] 보스 처치

def heroes_vib_patterns():
    try:
        src = open(HEROES_BATTLE_JS, encoding='utf-8').read()
        m = re.search(r'const VIB_PATTERNS = (\[\[.*?\]\]);', src)
        if m:
            return json.loads(m.group(1))
    except Exception:
        pass
    return None


HEROES_VIB = heroes_vib_patterns()
# v0.5.2 진동 -40%: v0.5.1 대비 tremor 진폭 ×0.60 · 햅틱 펄스 길이 Math.round(v × 0.60)
VIBE_SCALE = 0.60
VIBS_SCALED = [[int(round(v * VIBE_SCALE)) for v in p] for p in HEROES_VIB] if HEROES_VIB else None
EXPECT_TREMOR = {'tac': (1.44, 0.15), 'sup': (1.56, 0.16), 'ult': (1.92, 0.20)}
EXPECT_HAP = {'tac': [14, 8, 14], 'sup': [20, 12, 24], 'ult': [33, 18, 54, 18, 84]}
KIND_ORDER = ['tac', 'sup', 'ult']


def is_subseq(need, seq):
    i = 0
    for x in seq:
        if i < len(need) and x == need[i]:
            i += 1
    return i == len(need)
ENV = {'LD_LIBRARY_PATH': '/workspace/libs/usr/lib/x86_64-linux-gnu', 'PATH': '/usr/local/bin:/usr/bin:/bin', 'HOME': '/workspace'}
ARGS = ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--autoplay-policy=no-user-gesture-required']

R = []
FAILS = []
SHIPS = ['arc', 'aegis', 'storm', 'vibra', 'titan']
CFG = {
    'arc':   {'tac_n': 10, 'tac_kind': 'missile', 'heal': 20, 'slow': 1.4, 'emp': 1.5},
    'aegis': {'tac_n': 8,  'tac_kind': 'disc',    'heal': 25, 'slow': 1.4, 'emp': 2.0},
    'storm': {'tac_n': 8,  'tac_kind': 'arc',     'heal': 18, 'slow': 1.4, 'emp': 2.2},
    'vibra': {'tac_n': 12, 'tac_kind': 'kinetic', 'heal': 18, 'slow': 1.9, 'emp': 1.5},
    'titan': {'tac_n': 6,  'tac_kind': 'rocket',  'heal': 30, 'slow': 1.2, 'emp': 1.5},
}


def dump(tag):
    try:
        checks = [c for c in R if c['vp'] == tag]
        fails = [f for f in FAILS if f.startswith('[%s]' % tag)]
        json.dump({'vp': tag, 'total': len(checks), 'passed': len(checks) - len(fails), 'fails': fails, 'checks': checks},
                  open(OUT + '_%s.json' % tag.lower(), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    except Exception:
        pass


def check(tag, name, ok, detail=''):
    ok = bool(ok)
    R.append({'vp': tag, 'check': name, 'ok': ok, 'detail': str(detail)[:600]})
    if not ok:
        FAILS.append('[%s] %s :: %s' % (tag, name, str(detail)[:400]))
    print(('  PASS ' if ok else '  FAIL ') + '[%s] %s%s' % (tag, name, (' :: ' + str(detail)[:170]) if detail != '' else ''), flush=True)
    dump(tag)
    return ok


def new_page(pw, w, h, dsf=1, touch=False):
    last = None
    for attempt in range(5):
        b = None
        try:
            b = pw.chromium.launch(headless=True, args=ARGS, env=ENV)
            ctx = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=dsf, has_touch=touch)
            page = ctx.new_page()
            logs = {'pageerror': [], 'console_error': []}
            page.on('pageerror', lambda e: logs['pageerror'].append(str(e)[:300]))
            page.on('console', lambda m: logs['console_error'].append(m.text[:200]) if (m.type == 'error' and 'AudioContext encountered' not in m.text) else None)
            return b, page, logs
        except Exception as e:
            last = e
            try:
                if b: b.close()
            except Exception:
                pass
            time.sleep(3)
    raise last


def shot(page, name):
    page.screenshot(path=SHOTS + '/' + name + '.png')


def st(page):
    return page.evaluate('SW.debug.state()')


def deploy(page, ship, wait=650):
    page.evaluate("(id) => { SW.ui.selShip = id; SW.ui.selStage = 0; SW.ui.selChapter = 0; SW.ui.doDeploy(); }", ship)
    page.wait_for_timeout(wait)


def prep(page):
    """전투 준비: 무적 · 자동연사 정지(볼리/드론 화력만 측정) · 3종 쿨다운/게이지 초기화 · 진동 로그 초기화"""
    page.evaluate("""() => {
      SW.cinematic.chance = 0;               /* 5% 시네마틱은 별도 데이터 검증 · 여기서는 강제 비활성 */
      SW.debug.god(true);
      SW.debug.clearVibeLog();
      SW.debug.resetSpecials(); SW.debug.setUlt(100);
      const G = SW.game.G;
      G.shake = 0; G.tremor = null; G.calmT = 0;
      G.player.fireT = 60; G.player.missiles = 0;
      window.__qaVib = { events: [] };
      window.__vibCalls = [];
    }""")


def spawn_targets(page):
    page.evaluate("""() => {
      SW.debug.spawn('vex_dart', -5, 24); SW.debug.spawn('vex_dart', 0, 26); SW.debug.spawn('vex_dart', 5, 24);
      SW.debug.spawn('vex_dart', 9, 30); SW.debug.spawn('vex_dart', -9, 30);
    }""")
    page.wait_for_timeout(90)


HOOKS_JS = r"""() => {
      const s = SW.loadSave(); s.unlockedShips = ['arc','aegis','storm','vibra','titan']; s.storySeen = [0,1,2,3,4]; SW.writeSave();
      /* navigator.vibrate 스파이 */
      window.__vibCalls = [];
      try { Object.defineProperty(navigator, 'vibrate', { configurable: true, value: function (p) { window.__vibCalls.push(p); return true; } }); } catch (e) { navigator.vibrate = function (p) { window.__vibCalls.push(p); return true; }; }
      /* 발동 순간의 G.shake / G.tremor / 햅틱 기록 */
      const orig = SW.game.trySpecial;
      SW.game.trySpecial = function (slot) {
        const G0 = SW.game.G, preShake = G0 ? G0.shake : 0;
        const r = orig.apply(this, arguments);
        if (r) {
          const G = SW.game.G, h = SW.haptic.log[SW.haptic.log.length - 1];
          window.__qaVib = window.__qaVib || { events: [] };
          window.__qaVib.events.push({ slot: slot, t: performance.now(), tremor: G.tremor ? { t: G.tremor.t, dur: G.tremor.dur, amp: G.tremor.amp, kind: G.tremor.kind } : null, shake: G.shake, shakeDelta: G.shake - preShake, haptic: h ? h.pattern : null });
        }
        return r;
      };
    }"""


def run_vp(pw, w, h, tag, dsf, touch, pre):
    print('\n=== SPECIALS QA %s (%dx%d) ===' % (tag, w, h), flush=True)
    b, page, logs = new_page(pw, w, h, dsf, touch)
    page.goto(URL)
    page.wait_for_timeout(1600)
    page.evaluate(HOOKS_JS)
    u = page.evaluate('SW.ui.state()')
    check(tag, '부팅 · 3D 모드 · ready', u['ready'] and u['g3']['mode'] == '3d', u['g3'])
    check(tag, '버전 · 200스테이지 + 필살기 3종 차별화 + HEROES 진동 계열 ×0.60 빌드(v0.7.0)', page.evaluate('SW.VERSION').startswith('0.7.0'), page.evaluate('SW.VERSION'))
    swp = page.evaluate('SW.HAPTIC_PATTERNS')
    check(tag, '햅틱 — SKY WAR 패턴이 HEROES VIB_PATTERNS(tier0~5) ×0.60 (진동 -40%) · 전술=tier2 · 지원=tier3 · 필살=tier4 · 클리어=tier5',
          bool(HEROES_VIB) and len(HEROES_VIB) == 6 and all(swp.get(k) in VIBS_SCALED for k in ('hit', 'combo', 'tac', 'heavy', 'sup', 'crit', 'ult', 'bossIn', 'clear', 'cinematic', 'damage', 'ready'))
          and swp['hit'] == VIBS_SCALED[0] and swp['combo'] == VIBS_SCALED[1] and swp['tac'] == VIBS_SCALED[2] and swp['sup'] == VIBS_SCALED[3] and swp['ult'] == VIBS_SCALED[4] and swp['clear'] == VIBS_SCALED[5]
          and abs(page.evaluate('SW.VIBE_SCALE') - VIBE_SCALE) < 1e-9,
          {'SKY_WAR': swp, 'HEROES': HEROES_VIB, 'SCALED': VIBS_SCALED})
    check(tag, '5% 초레어 시네마틱 확률 상수 보존(0.05)', abs(page.evaluate('SW.cinematic.chance') - 0.05) < 1e-9, page.evaluate('SW.cinematic.chance'))
    check(tag, '세 버튼 라벨(필살/전술/지원) · aria/title 에 역할 설명', all(x in page.get_attribute('#btnUlt', 'title') for x in ('필살', '궁극기')) and 'EMP' in page.get_attribute('#btnSp1', 'title') and '드론' in page.get_attribute('#btnSp2', 'title'),
          (page.get_attribute('#btnUlt', 'title'), page.get_attribute('#btnSp1', 'title'), page.get_attribute('#btnSp2', 'title')))

    # ---------------- A. 데이터: 5기 × 3종 역할 분리 ----------------
    data = page.evaluate("""() => SW.SHIPS.map(s => ({ id: s.id, ult: s.ultName, ultDesc: s.ultDesc, ultDistinct: s.ultDesc,
        tac: { role: s.specials[0].role, kind: s.specials[0].kind, name: s.specials[0].name, cd: s.specials[0].cd, desc: s.specials[0].desc },
        sup: { role: s.specials[1].role, kind: s.specials[1].kind, name: s.specials[1].name, cd: s.specials[1].cd, desc: s.specials[1].desc } }))""")
    check(tag, '5기 모두 전술=TAC(emp) · 지원=SUP(drone) · 궁극기 이름/설명 존재',
          len(data) == 5 and all(d['tac']['role'] == 'TAC' and d['tac']['kind'] == 'tac_emp' and d['sup']['role'] == 'SUP' and d['sup']['kind'] == 'sup_drone' and d['ult'] and d['ultDesc'] for d in data),
          [(d['id'], d['tac']['kind'], d['sup']['kind']) for d in data])
    check(tag, '전술 설명에 EMP + 적탄 소거 + 슬로우 + 유도 살보 · 지원 설명에 드론 편대 + HULL + 방어막 명시',
          all(('EMP' in d['tac']['desc'] and '적탄' in d['tac']['desc'] and '슬로우' in d['tac']['desc'] and '유도' in d['tac']['desc']
               and ('드론' in d['sup']['desc'] or '편대기' in d['sup']['desc']) and 'HULL' in d['sup']['desc'] and '방어막' in d['sup']['desc']) for d in data),
          [(d['id'], d['tac']['desc'][:24], d['sup']['desc'][:24]) for d in data])
    check(tag, '기체별 전술·지원·필살 이름이 모두 다르다 (전술 5 · 지원 5 · 필살 5 고유)',
          len({d['tac']['name'] for d in data}) == 5 and len({d['sup']['name'] for d in data}) == 5 and len({d['ult'] for d in data}) == 5,
          {d['id']: (d['ult'], d['tac']['name'], d['sup']['name']) for d in data})
    check(tag, '기체별 궁극기 설명이 서로 다르다 (스윕 레이저 / 플라즈마 폭격 / 연쇄 낙뢰 / 분신 참격 / 중력파·방어막)',
          len({d['ultDesc'] for d in data}) == 5 and '스윕' in data[0]['ultDesc'] and '플라즈마' in data[1]['ultDesc'] and '낙뢰' in data[2]['ultDesc'] and '분신' in data[3]['ultDesc'] and '중력파' in data[4]['ultDesc'],
          [d['ultDesc'][:30] for d in data])

    # ---------------- B~E. 기체별 3종 발동 ----------------
    for ship in SHIPS:
        c = CFG[ship]
        deploy(page, ship)
        prep(page)
        spawn_targets(page)

        # ===== 전술(TAC) =====
        eb_before = page.evaluate('SW.game.G.ebullets.length')
        hp_before = page.evaluate('SW.debug.state().hp')
        page.click('#btnSp1')
        page.wait_for_timeout(180)
        s1 = st(page)
        ev1 = page.evaluate('window.__qaVib.events.slice(-1)[0]')
        vol = page.evaluate("""() => { const G = SW.game.G; const b = G.pbullets.filter(x => x.homing > 0); return { n: b.length, kinds: [...new Set(b.map(x => x.kind))], dmg: b.length ? Math.max(...b.map(x => x.dmg)) : 0, homing: b.length ? Math.max(...b.map(x => x.homing)) : 0, chains: G.chains.length, shocks: G.shocks.length }; }""")
        fx1 = page.evaluate('SW.g3.debugFx()')
        check(tag, '[%s] 전술 — 적탄 전체 소거 + EMP 사격 봉쇄 + 슬로우 모션' % ship,
              s1['specCast']['tac'] == 1 and s1['sp1'] > 0 and s1['ebullets'] == 0 and s1['empT'] > 0 and s1['slowT'] > 0,
              {'eb_before': eb_before, 'eb_after': s1['ebullets'], 'empT': s1['empT'], 'slowT': s1['slowT'], 'sp1': s1['sp1']})
        check(tag, '[%s] 전술 — 정밀 유도 미사일 %d발 일제 사격 (%s)' % (ship, c['tac_n'], c['tac_kind']),
              vol['n'] >= c['tac_n'] and c['tac_kind'] in vol['kinds'] and vol['homing'] >= 4,
              {'homingBullets': vol['n'], 'kinds': vol['kinds'], 'homing': vol['homing']})
        check(tag, '[%s] 전술 — EMP 2D 충격파 + 3D EMP 링/돔 연출' % ship,
              vol['shocks'] >= 1 and fx1['kinds'].get('ring', 0) >= 1 and fx1['kinds'].get('dome', 0) >= 1,
              {'shocks': vol['shocks'], 'fxKinds': fx1['kinds']})
        check(tag, '[%s] 전술 — 드론 미소환 · 궁극기 미발동 (지원/필살과 구분)' % ship,
              s1['drones'] == 0 and s1['ultOn'] is False and abs(s1['hp'] - hp_before) < 1e-6,
              {'drones': s1['drones'], 'ultOn': s1['ultOn'], 'hp': s1['hp']})

        # ===== 지원(SUP) =====
        page.wait_for_timeout(250)
        page.evaluate("() => { SW.cinematic.chance = 0; SW.debug.setHp(40); SW.game.G.shake = 0; const G = SW.game.G; G.player.fireT = 60; G.drones.length = 0; }")
        page.wait_for_timeout(60)
        sh_before = page.evaluate('SW.debug.state().shield')
        shots_before = page.evaluate('SW.game.G.shots')
        pre_sup = st(page)   # 전술 EMP/슬로우 잔여 타이머 — 지원이 새로 걸지 않는지 비교하기 위한 기준값
        page.click('#btnSp2')
        page.wait_for_timeout(160)
        s2 = st(page)
        dm = page.evaluate('SW.g3.debugModel()')
        page.wait_for_timeout(520)
        s2b = st(page)
        shots_after = page.evaluate('SW.game.G.shots')
        drone_pos = page.evaluate('SW.game.G.drones.map(d => [+d.x.toFixed(1), +d.y.toFixed(1)])')
        check(tag, '[%s] 지원 — 드론 편대 4기 소환 (G.drones=4 · 3D 드론 모델 4기 · 기체 스타일)' % ship,
              s2['specCast']['sup'] == 1 and s2['sp2'] > 0 and s2['drones'] == 4 and dm.get('drones') == 4 and dm.get('droneStyle') == ship,
              {'drones': s2['drones'], 'g3': (dm.get('drones'), dm.get('droneStyle')), 'droneT': s2['droneT']})
        check(tag, '[%s] 지원 — HULL +%d 회복 + 방어막 +1' % (ship, c['heal']),
              abs(s2['hp'] - (40 + c['heal'])) < 1e-6 and s2['shield'] == sh_before + 1,
              {'hp': (40, s2['hp']), 'shield': (sh_before, s2['shield'])})
        check(tag, '[%s] 지원 — 드론 편대가 지속 사격 (자동연사 정지 상태에서 G.shots 증가)' % ship,
              (shots_after - shots_before) >= 3 and s2b['droneT'] < s2['droneT'] and len(drone_pos) == 4,
              {'shotsDelta': shots_after - shots_before, 'droneT': (s2['droneT'], s2b['droneT']), 'pos': drone_pos})
        extra_ok = True
        if ship == 'aegis': extra_ok = s2['guardT'] > 0
        if ship == 'titan': extra_ok = s2['fortT'] > 0
        check(tag, '[%s] 지원 — 궁극기/전술과 구분 (ultOn=false · EMP/슬로우 새로 걸지 않음)' % ship,
              extra_ok and s2['ultOn'] is False and s2['empT'] <= pre_sup['empT'] + 0.05 and s2['slowT'] <= pre_sup['slowT'] + 0.05,
              {'ultOn': s2['ultOn'], 'empT': (pre_sup['empT'], s2['empT']), 'slowT': (pre_sup['slowT'], s2['slowT']), 'guardT': s2['guardT'], 'fortT': s2['fortT']})
        if ship == 'arc':
            page.wait_for_timeout(260)
            shot(page, pre + 'spec_sup_arc')
        if ship == 'titan':
            shot(page, pre + 'spec_sup_titan')

        # ===== 필살(ULT) — 기체별 시그니처 =====
        page.wait_for_timeout(420)
        page.evaluate("() => { const G = SW.game.G; G.shake = 0; G.player.fireT = 60; SW.debug.setUlt(100); SW.debug.resetSpecials(); SW.debug.spawn('vex_dart', 12, 28); }")
        page.wait_for_timeout(120)
        enemies_before = page.evaluate("() => SW.game.G.enemies.filter(e => !e.dead).map(e => ({x: +e.x.toFixed(1), y: +e.y.toFixed(1), hp: +e.hp.toFixed(1)}))")
        page.click('#btnUlt')
        page.wait_for_timeout(140)
        s3 = st(page)
        ev3 = page.evaluate('window.__qaVib.events.slice(-1)[0]')
        ult_ok = True; detail = {'ultOn': s3['ultOn'], 'ultT': s3['ultT'], 'ult': s3['ult']}
        if ship == 'arc':
            bx0 = page.evaluate("() => { const b = SW.game.G.beams.find(b => b.k === 'pbeam' && b.owner === 'ult'); return b ? { x: b.x, full: !!b.full, sweep: !!b.sweep, halfW: b.halfW } : null; }")
            page.wait_for_timeout(420)
            bx1 = page.evaluate("() => { const b = SW.game.G.beams.find(b => b.k === 'pbeam' && b.owner === 'ult'); return b ? { x: b.x } : null; }")
            ult_ok = bool(bx0 and bx0['full'] and bx0['sweep'] and bx0['halfW'] >= 3.5 and bx1 and abs(bx1['x'] - bx0['x']) > 1.5)
            detail.update({'beam0': bx0, 'beam1': bx1})
        elif ship == 'aegis':
            b0 = s3['ultBomb']
            page.wait_for_timeout(600)
            s3b = st(page)
            ult_ok = (s3['ultOn'] is True and b0 >= 6 and s3b['ultBomb'] < b0 and s3b['shocks'] >= 1 and s3['inv'] > 3.0)
            detail.update({'ultBomb': (b0, s3b['ultBomb']), 'shocks': s3b['shocks'], 'inv': s3['inv']})
        elif ship == 'storm':
            maxchains = 0; fxb0 = page.evaluate('SW.g3.debugFx()')['kinds'].get('bolt', 0)
            for _ in range(8):
                page.wait_for_timeout(80)
                maxchains = max(maxchains, page.evaluate('SW.game.G.chains.length'))
            fxb1 = page.evaluate('SW.g3.debugFx()')['kinds'].get('bolt', 0)
            enemies_after = page.evaluate("() => SW.game.G.enemies.filter(e => !e.dead).map(e => +e.hp.toFixed(1))")
            dmg_any = any(e['hp'] < enemies_after[i] for i, e in enumerate(enemies_before)) if len(enemies_after) == len(enemies_before) else True
            ult_ok = (s3['ultOn'] is True and maxchains >= 1 and fxb1 > fxb0 and (dmg_any or len(enemies_after) < len(enemies_before)))
            detail.update({'maxChains': maxchains, 'boltFx': (fxb0, fxb1), 'enemies': len(enemies_after)})
        elif ship == 'vibra':
            maxchains = 0
            for _ in range(5):
                page.wait_for_timeout(70)
                maxchains = max(maxchains, page.evaluate('SW.game.G.chains.length'))
            ult_ok = (s3['ultOn'] is True and s3['slowT'] > 0 and maxchains >= 1)
            detail.update({'slowT': s3['slowT'], 'maxChains': maxchains})
        elif ship == 'titan':
            page.wait_for_timeout(150)
            s3b = st(page)
            ex = page.evaluate("() => { const G = SW.game.G; const p = G.player; return G.enemies.filter(e => !e.dead).map(e => ({ x: +e.x.toFixed(1), dist: +Math.hypot(e.x - p.x, e.y - (p.y + 20)).toFixed(1) })); }")
            xb = [e['x'] for e in enemies_before]
            pulled = (s3b['ultWave'] >= 1 and s3['inv'] > 2.0)
            # 중력파: 플레이어 왼쪽에 있던 적은 중심으로 끌려온다 (x 변화)
            left_before = [e for e in enemies_before if e['x'] < -4]
            left_after = [e for e in ex if e['x'] < -0.5]
            if left_before and len(left_after) == len(left_before):
                pulled = pulled and (sum(e['x'] for e in left_after) > sum(e['x'] for e in left_before) + 0.3)
            ult_ok = pulled and s3['ultOn'] is True and page.evaluate("() => !!SW.g3.fxList || true")
            fx3d = page.evaluate("() => SW.g3.debugFx().kinds")
            ult_ok = ult_ok and fx3d.get('dome', 0) >= 1
            detail.update({'ultWave': s3b['ultWave'], 'inv': s3['inv'], 'fxKinds': fx3d, 'leftBefore': [e['x'] for e in left_before], 'leftAfter': [e['x'] for e in left_after]})

        check(tag, '[%s] 필살(궁극기) — 게이지 소모 · ultOn · 발동' % ship, s3['specCast']['ult'] == 1 and s3['ultOn'] is True and s3['ult'] < 100, {'ult': s3['ult'], 'ultOn': s3['ultOn'], 'ultT': s3['ultT']})
        check(tag, '[%s] 필살 — 기체 시그니처 메커니즘 발현' % ship, ult_ok, detail)
        shot(page, pre + 'spec_ult_' + ship)
        page.wait_for_timeout(2400)

        # ===== E. 미세진동: 이번 기체 3회 발동 이벤트 =====
        evs = page.evaluate('window.__qaVib.events.slice(-3)')
        trem_ok = len(evs) == 3 and all(e['tremor'] and 1.2 - 1e-9 <= e['tremor']['amp'] <= 2.1 + 1e-9 and 0.14 <= e['tremor']['dur'] <= 0.22 for e in evs)
        shake_ok = all(e.get('shakeDelta', e['shake']) <= 0.01 for e in evs)
        # 전술/지원/필살 각각 다른 tremor(진폭·지속) + 다른 햅틱 리듬(HEROES tier2/3/4)
        sp_log = page.evaluate("() => SW.haptic.log.filter(r => r.src === 'special').slice(-3).map(r => ({ kind: r.kind, pattern: r.pattern, totalMs: r.totalMs, label: r.label }))")
        trem_kind_ok = (len(evs) == 3 and [e['tremor']['kind'] for e in evs] == KIND_ORDER
                        and all(abs(round(e['tremor']['amp'], 2) - EXPECT_TREMOR[k][0]) < 1e-6 for e, k in zip(evs, KIND_ORDER))
                        and all(abs(round(e['tremor']['dur'], 2) - EXPECT_TREMOR[k][1]) < 1e-6 for e, k in zip(evs, KIND_ORDER)))
        calls = page.evaluate('window.__vibCalls')
        hap_ok = (len(sp_log) == 3 and [(r['kind'], r['pattern']) for r in sp_log] == [(k, EXPECT_HAP[k]) for k in KIND_ORDER]
                  and all(r['totalMs'] == sum(EXPECT_HAP[r['kind']]) for r in sp_log)
                  and len({tuple(r['pattern']) for r in sp_log}) == 3)
        vib_ok = is_subseq([EXPECT_HAP[k] for k in KIND_ORDER], calls) and bool(VIBS_SCALED) and all(c in VIBS_SCALED for c in calls)
        check(tag, '[%s] 미세진동 — tremor 진폭 1.2~2.1px · 140~220ms 이내 (전술/지원/필살)' % ship, trem_ok,
              [(e['tremor']['amp'] if e['tremor'] else None, e['tremor']['dur'] if e['tremor'] else None, e['tremor']['kind'] if e['tremor'] else None) for e in evs])
        check(tag, '[%s] 미세진동 — 전술(1.44px/150ms) · 지원(1.56px/160ms) · 필살(1.92px/200ms) 구분' % ship, trem_kind_ok,
              [(e['tremor']['kind'], e['tremor']['amp'], e['tremor']['dur']) if e['tremor'] else None for e in evs])
        check(tag, '[%s] 미세진동 — 발동 순간 대형 화면 흔들림 G.shake 증가 없음 (Δ≤0.01)' % ship, shake_ok, [round(e.get('shakeDelta', e['shake']), 3) for e in evs])
        check(tag, '[%s] 햅틱 — 전술 [14,8,14] · 지원 [20,12,24] · 필살 [33,18,54,18,84] (HEROES tier2/3/4 ×0.60) · 모든 vibrate 호출이 HEROES×0.60 패턴' % ship,
              hap_ok and vib_ok, {'specialLog': sp_log, 'calls': calls[-8:]})

        # 3D 카메라 실측: 발동 직후 카메라 변위가 3px 이내인지 (전술 1회 샘플)
        page.wait_for_timeout(2200)
        cam = page.evaluate("""() => new Promise(resolve => {
          SW.cinematic.chance = 0; SW.debug.resetSpecials(); SW.debug.setUlt(100);
          const G = SW.game.G; G.shake = 0; G.tremor = null;
          const out = { x: 0, y: 0, n: 0 };
          const t0 = performance.now();
          SW.game.trySpecial(1);
          (function loop() {
            const c = SW.g3.camera;
            if (c) { out.x = Math.max(out.x, Math.abs(c.position.x)); out.y = Math.max(out.y, Math.abs(c.position.y)); out.n++; }
            if (performance.now() - t0 < 340) requestAnimationFrame(loop); else resolve(out);
          })();
        })""")
        wpp = (2 * 145.2 * math.tan(math.radians(38 / 2.0))) / h
        cam_px = max(cam['x'], cam['y']) / wpp
        check(tag, '[%s] 미세진동 — 3D 카메라 변위가 2.2px 이내의 아주 작은 떨림으로만 발현' % ship,
              0.02 < cam_px <= 2.2 and cam['n'] >= 2,
              {'camWorldMax': (round(cam['x'], 4), round(cam['y'], 4)), 'px': round(cam_px, 2), 'frames': cam['n']})
        page.wait_for_timeout(500)
        # 소멸 확인: 220ms 안에 tremor 끝
        tr = page.evaluate('SW.debug.state().tremor')
        check(tag, '[%s] 미세진동 — 150~220ms 안에 감쇠 종료 (tremor.t=0)' % ship, (tr is None) or tr['t'] <= 0.001, tr)

    # ---------------- G. 대표 스크린샷 (ARC 전술 / ULT 5기) ----------------
    # (ULT 스크린샷은 위 기체 루프에서 이미 저장 · 전술은 아래에서 한 번 더 선명히 캡처)
    # 소프트웨어 렌더 부하로 3D 컨텍스트가 끊겼다 복구된 경우 배경 텍스처가 비어 보일 수 있어
    # 새로고침으로 깨끗한 3D 컨텍스트를 만든 뒤 대표 스크린샷을 캡처한다.
    page.reload(); page.wait_for_timeout(1600); page.evaluate(HOOKS_JS)
    deploy(page, 'arc')
    page.wait_for_timeout(1300)   # 스테이지 배너 페이드 종료 후 캡처
    prep(page)
    spawn_targets(page)
    # 소프트웨어 렌더에서는 page.click 자체가 수 초 걸려 이펙트가 끝난 뒤 캡처되므로
    # 스크린샷용 발동은 evaluate 로 즉시 호출해 정확히 이펙트 도중을 찍는다(버튼 경로는 위 기체 루프에서 검증).
    page.evaluate('SW.game.trySpecial(1)')
    page.wait_for_timeout(140)
    shot(page, pre + 'spec_tac_arc')
    page.wait_for_timeout(900)
    # TITAN 궁극기(중력파 + 방어막) 대표 스크린샷 — 깨끗한 3D 컨텍스트에서 재캡처
    deploy(page, 'titan')
    page.wait_for_timeout(1300)
    prep(page)
    spawn_targets(page)
    page.evaluate('SW.game.trySpecial(3)')
    page.wait_for_timeout(220)
    shot(page, pre + 'spec_ult_titan')
    page.wait_for_timeout(2600)

    # ---------------- F. 2D 폴백에서도 3종 발동 ----------------
    lost = page.evaluate('SW.g3.loseContext()')
    mode = '3d'
    for _ in range(20):
        page.wait_for_timeout(50)
        mode = page.evaluate('SW.g3.mode')
        if mode == '2d': break
    check(tag, '2D 폴백 전환', lost and mode == '2d', {'lost': lost, 'mode': mode, 'g3': page.evaluate('SW.ui.state().g3')})
    page.evaluate("() => { SW.debug.resetSpecials(); SW.debug.setUlt(100); const G = SW.game.G; G.player.fireT = 60; G.drones.length = 0; }")
    page.wait_for_timeout(120)
    page.click('#btnSp1'); page.wait_for_timeout(200)
    s2b = st(page)
    page.click('#btnSp2'); page.wait_for_timeout(260)
    s3b = st(page)
    page.click('#btnUlt'); page.wait_for_timeout(260)
    s4b = st(page)
    check(tag, '2D 폴백에서도 전술 · 지원(드론 4기) · 필살 발동',
          s2b['specCast']['tac'] >= 1 and s2b['slowT'] > 0 and s3b['drones'] == 4 and s4b['ultOn'] is True,
          {'tac': s2b['specCast']['tac'], 'drones': s3b['drones'], 'ultOn': s4b['ultOn']})
    shot(page, pre + 'spec_fallback_2d')

    check(tag, '콘솔 오류 0 · 페이지 오류 0', len(logs['console_error']) == 0 and len(logs['pageerror']) == 0, logs['console_error'][:3] + logs['pageerror'][:2])
    b.close()


def main():
    mode = sys.argv[1] if len(sys.argv) > 1 else 'all'
    with sync_playwright() as pw:
        if mode in ('all', 'pc'):
            run_vp(pw, 1280, 800, 'PC', 1, False, 'pc_')
        if mode in ('all', 'mo'):
            run_vp(pw, 390, 844, 'MO', 2, True, 'mo_')
    total = len(R); passed = total - len(FAILS)
    print('\nSPECIALS QA %s — total %d · PASS %d · FAIL %d' % (mode.upper(), total, passed, len(FAILS)), flush=True)
    for f in FAILS:
        print('FAILED:', f, flush=True)
    return 0 if not FAILS else 1


if __name__ == '__main__':
    sys.exit(main())
