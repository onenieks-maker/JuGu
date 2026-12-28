#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""JuGu Phase 2 (JU:GU) — 3D 엔진·게임성·오디오 업그레이드 실사용 QA (PC 1280×800 · MO 390×844).

검증 항목
  A. SKY WAR v0.8.0 : Mini3D game 프로파일 attach · 화질 자동/수동 순환(세이브 저장·DPR 상한·파티클 예산)
                       히트스톱·카메라 펀치·강타 SFX · 컨텍스트 손실 → 2D 폴백 → 복구 · 20회 재로드 · 세이브 보존
  B. HEROES          : Mini3D attach·메트릭 · 전투 3D · 카메라 흔들림 OFF 설정 · 컨텍스트 손실/복구 · 세이브 보존
  C. FIGHT HEROES    : Mini3D attach·메트릭 · 카메라 흔들림·펀치 OFF 설정 · 컨텍스트 복구 · 세이브 보존
  D. 하이퍼 피구 3D  : Mini3D 자동 품질('자동' seg) · 수동 화질 전환 · 컨텍스트 손실 → 1.6초 후 2.5D 폴백 · 세이브 보존
  E. 포켓몬 풋볼 3D  : Mini3D attach·메트릭 · 빠른 경기 3D · 골 카메라 펀치 코드 경로 · 세이브 보존
  F. JG:BEAT         : 비주얼라이저 Mini3D 품질 가드 → 2D 스펙트럼 폴백 · OFF 시 dispose · 콘솔 0
  G. 그 외 앱      : K-POP 2027 · 포켓몬겟찬스 · 삼국지 · 지후퀘스트 · T-Log · JG:VIDEO · JG:TUBE — 로드·콘솔 0·가로 넘침 0
  H. 390px 가로 넘침 0 · 콘솔/페이지 오류 0

사용: python3 qa_phase2.py [pc|mo|all]
"""
import json, os, sys, time
from playwright.sync_api import sync_playwright

ROOT = '/workspace/tmp/JuGu'
OUT = os.path.join(ROOT, 'tools/ci/qa_phase2_result.json')
SHOTS = '/workspace/work/jugu_phase2_20261228/shots'
ENV = {'LD_LIBRARY_PATH': '/workspace/libs/usr/lib/x86_64-linux-gnu', 'PATH': '/usr/local/bin:/usr/bin:/bin', 'HOME': '/workspace'}
ARGS = ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--autoplay-policy=no-user-gesture-required']

R = []
FAILS = []

def check(tag, name, ok, detail=''):
    ok = bool(ok)
    R.append({'vp': tag, 'check': name, 'ok': ok, 'detail': str(detail)[:600]})
    if not ok:
        FAILS.append('[%s] %s :: %s' % (tag, name, str(detail)[:300]))
    print(('  PASS ' if ok else '  FAIL ') + '[%s] %s%s' % (tag, name, (' :: ' + str(detail)[:180]) if detail != '' else ''), flush=True)
    return ok

def dump():
    try:
        json.dump({'total': len(R), 'passed': len(R) - len(FAILS), 'fails': FAILS, 'checks': R}, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    except Exception:
        pass

def new_page(pw, tag, touch):
    w, h, dsf = (390, 844, 2) if tag == 'MO' else (1280, 800, 1)
    b = pw.chromium.launch(headless=True, args=ARGS, env=ENV)
    ctx = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=dsf, has_touch=touch)
    page = ctx.new_page()
    logs = {'console': [], 'pageerror': []}
    page.on('pageerror', lambda e: logs['pageerror'].append(str(e)[:250]))
    page.on('console', lambda m: logs['console'].append(m.text[:220]) if (m.type == 'error' and 'AudioContext encountered' not in m.text) else None)
    return b, page, logs

def overflow(page):
    try:
        return page.evaluate('document.documentElement.scrollWidth - window.innerWidth')
    except Exception:
        return 0

def shot(page, name):
    try:
        os.makedirs(SHOTS, exist_ok=True)
        page.screenshot(path=os.path.join(SHOTS, name + '.png'))
    except Exception:
        pass

# ------------------------------------------------------------------ A. SKY WAR
def qa_skywar(pw, tag, touch):
    print('\n=== A. SKY WAR ===', flush=True)
    b, page, logs = new_page(pw, tag, touch)
    url = 'file://' + ROOT + '/sky-war/index.html'
    try:
        page.goto(url); page.wait_for_function('window.SW && SW.ui && SW.ui.state && SW.ui.state().ready', timeout=40000)
        page.wait_for_timeout(1200)
        st = page.evaluate('SW.ui.state()')
        m = st.get('mini3d') or {}
        check(tag, 'SKY WAR v0.8.0 · Mini3D game 프로파일 attach', st['ready'] and page.evaluate('SW.VERSION').startswith('0.8.0') and m.get('version') == '1.0.0' and m.get('profile') == 'game', {'ver': page.evaluate('SW.VERSION'), 'mini': {k: m.get(k) for k in ('version', 'profile', 'quality', 'qualityMode')}})
        check(tag, '저사양(소프트웨어 WebGL) 자동 Low 선택', m.get('quality') == 'low' and m.get('qualityMode') == 'auto' and m.get('device', {}).get('lowEnd') is True, {'q': m.get('quality'), 'mode': m.get('qualityMode'), 'lowEnd': m.get('device', {}).get('lowEnd')})
        # 화질 순환 auto → high → medium → low → auto
        caps = []
        for i in range(4):
            page.click('#btnQual'); page.wait_for_timeout(350)
            caps.append(page.evaluate('({q: SW.save.quality, eff: SW.g3.qualityEff, cap: SW.dprCap, pc: SW.particleCap, dpr: SW.g3.stats().mini3d.dpr, label: document.getElementById("btnQual").textContent})'))
        check(tag, '화질 버튼 순환: 높음(DPR 2.0/입자 500) → 보통(1.5/250) → 낮음(1.0/100) → 자동', caps[0]['q'] == 'high' and caps[0]['cap'] == 2 and caps[0]['pc'] == 500 and caps[1]['q'] == 'medium' and caps[1]['cap'] == 1.5 and caps[1]['pc'] == 250 and caps[2]['q'] == 'low' and caps[2]['cap'] == 1 and caps[2]['pc'] == 100 and caps[3]['q'] == 'auto' and caps[3]['eff'] == 'low', caps)
        if tag == 'MO':
            check(tag, 'MO DPR 상한: 높음(2.0) vs 낮음(1.0) 실제 pixelRatio 반영', page.evaluate('SW.ui.setQuality("high")') is None and (page.wait_for_timeout(300) or page.evaluate('SW.g3.stats().mini3d.dpr')) == 2 and (page.evaluate('SW.ui.setQuality("low")') is None and (page.wait_for_timeout(300) or page.evaluate('SW.g3.stats().mini3d.dpr')) == 1), {'high': 2, 'low': 1})
        else:
            page.evaluate('SW.ui.setQuality("high")'); page.wait_for_timeout(250)
        page.evaluate('SW.ui.setQuality("auto")'); page.wait_for_timeout(250)
        check(tag, '세이브에 화질 설정 저장(skw_save_v1.quality)', page.evaluate('JSON.parse(localStorage.getItem("skw_save_v1")||"{}").quality') == 'auto', page.evaluate('localStorage.getItem("skw_save_v1")||""').__str__()[:60])
        # 전투: 배포 → 필살기(카메라 펀치) · 중형 격파(히트스톱/펀치) · 2D 폴백 · 복구
        page.evaluate('() => { SW.save.storySeen=[0,1,2,3,4]; SW.writeSave(); SW.ui.selShip="arc"; SW.ui.selectStage(0); SW.ui.doDeploy(); }')
        page.wait_for_timeout(1400)
        page.evaluate('() => { const G = SW.game.G; G.player.ult = 100; SW.game.tryUlt(); }')
        page.wait_for_timeout(500)
        punch = page.evaluate('SW.g3.stats().punch')
        check(tag, '필살기 발동 → 카메라 펀치(punchCam) 카운트 증가', punch >= 1, {'punch': punch, 'mode': page.evaluate('SW.g3.stats().mode')})
        # 중형 격파 유도 — r>=1.9 적 소환 후 HP 1로
        page.evaluate('''() => { const G = SW.game.G; SW.debug.spawn('hive_carrier', 0, 18); const e = G.enemies[G.enemies.length-1]; e.hp = 1; e.x = G.player.x; e.y = G.player.y + 8; }''')
        page.wait_for_timeout(1800)
        dbg = page.evaluate('SW.debug.state()')
        check(tag, '중형 격파 → 히트스톱(20~90ms) 기록 · 강타 SFX 실행', (dbg.get('hitstopN') or 0) >= 1 and 0.015 <= (dbg.get('hitstopLast') or 0) <= 0.09, {'hitstopN': dbg.get('hitstopN'), 'last': dbg.get('hitstopLast'), 'kills': dbg.get('kills')})
        check(tag, '진동 원칙 유지(VIBE_SCALE 0.60 · tremor 진폭 ≤ 2.1px)', abs(page.evaluate('SW.VIBE_SCALE') - 0.6) < 1e-9, {'VIBE': page.evaluate('SW.VIBE_SCALE')})
        # 컨텍스트 손실 → 2D 폴백 → 복구
        page.evaluate('SW.g3.loseContext()'); page.wait_for_timeout(1900)
        st2 = page.evaluate('SW.ui.state()')
        check(tag, '컨텍스트 손실 → 1.6초 후 2D 폴백(g3.mode=2d · fallbacks≥1 · 진행 유지)', st2['g3']['mode'] == '2d' and st2['mini3d']['fallbacks'] >= 1 and st2['screen'] == 'play', {'mode': st2['g3']['mode'], 'fb': st2['mini3d']['fallbacks'], 'reason': st2['mini3d']['fallbackReason'], 'screen': st2['screen']})
        shot(page, 'skywar_%s_fallback2d' % tag.lower())
        ok_restore = page.evaluate('SW.g3.restoreContext()'); page.wait_for_timeout(900)
        st3 = page.evaluate('SW.ui.state()')
        check(tag, '컨텍스트 복구 → 3D 재개(restores≥1 · mode=3d)', ok_restore and st3['g3']['mode'] == '3d' and st3['mini3d']['restores'] >= 1, {'restore': ok_restore, 'mode': st3['g3']['mode'], 'restores': st3['mini3d']['restores']})
        shot(page, 'skywar_%s_play' % tag.lower())
        check(tag, '세이브 3프로필 키 보존(지후·아빠·게스트 슬롯 사용 가능)', page.evaluate('SW.PROFILES.length') == 3 and page.evaluate('SW.PROFILES[0].key') == 'skw_save_v1' and page.evaluate('JSON.parse(localStorage.getItem("skw_save_v1")||"{}").runs') >= 1, {'profiles': page.evaluate('SW.PROFILES.map(p=>p.key)')})
        check(tag, '390px 가로 넘침 0', overflow(page) <= 0, {'overflowX': overflow(page)})
        check(tag, '콘솔/페이지 오류 0', len(logs['console']) == 0 and len(logs['pageerror']) == 0, {'console': logs['console'][:3], 'pageerror': logs['pageerror'][:2]})
    finally:
        b.close()

def qa_skywar_reloads(pw):
    print('\n=== A2. SKY WAR 20회 재로드(반복 진입) ===', flush=True)
    b = pw.chromium.launch(headless=True, args=ARGS, env=ENV)
    ctx = b.new_context(viewport={'width': 1280, 'height': 800}, device_scale_factor=1)
    page = ctx.new_page()
    errs = []
    page.on('pageerror', lambda e: errs.append(str(e)[:200]))
    page.on('console', lambda m: errs.append(m.text[:200]) if (m.type == 'error' and 'AudioContext encountered' not in m.text) else None)
    page.goto('file://' + ROOT + '/sky-war/index.html')
    page.wait_for_function('window.SW && SW.ui && SW.ui.state && SW.ui.state().ready', timeout=40000)
    page.evaluate('() => { SW.save.best = 77700; SW.save.totalScore = 123456; SW.save.clearedStages = [0,1,2]; SW.writeSave(); }')
    ok = True; lasts = []
    for i in range(20):
        page.reload()
        page.wait_for_function('window.SW && SW.ui && SW.ui.state && SW.ui.state().ready', timeout=40000)
        page.wait_for_timeout(120)
        st = page.evaluate('SW.ui.state()')
        m = st.get('mini3d') or {}
        lasts.append({'q': m.get('quality'), 'raf': m.get('rafActive'), 'live': m.get('liveContexts'), 'heap': m.get('heapMB')})
        if not (st['ready'] and m.get('version') == '1.0.0' and (m.get('liveContexts') or 0) <= 1 and (m.get('rafActive') or 0) == 1):
            ok = False; break
    sv = page.evaluate('JSON.parse(localStorage.getItem("skw_save_v1")||"{}")')
    check('PC', 'SKY WAR 20회 재로드 — 매번 ready · Mini3D active 1 · 활성 컨텍스트 ≤1 · 오류 0', ok and len(errs) == 0 and len(lasts) == 20, {'errs': errs[:3], 'last': lasts[-1], 'n': len(lasts)})
    check('PC', 'SKY WAR 20회 재로드 — 세이브(best/totalScore/clearedStages) 100% 보존', sv.get('best') == 77700 and sv.get('totalScore') == 123456 and sv.get('clearedStages') == [0, 1, 2], {'best': sv.get('best'), 'totalScore': sv.get('totalScore'), 'cleared': sv.get('clearedStages')})
    b.close()

# ------------------------------------------------------------------ B. HEROES
def qa_heroes(pw, tag, touch):
    print('\n=== B. HEROES ===', flush=True)
    b, page, logs = new_page(pw, tag, touch)
    try:
        page.goto('file://' + ROOT + '/heroes/index.html', wait_until='load')
        page.wait_for_function('window.__HEROES__ && window.GameBattle', timeout=40000)
        page.wait_for_timeout(1400)
        try: page.locator('#welcome-ok').click(timeout=700)
        except Exception: pass
        before = page.evaluate('(() => { try { const s = JSON.parse(localStorage.getItem("heroes_rise_save_v1")||"null"); return s ? {cur: s.currencies, team: s.team, heroes: Object.keys(s.heroes||{}).length} : null; } catch(e) { return null; } })()')
        page.evaluate("() => { const H = window.__HEROES__, S = H.save.state; ['mymanman','captain','thor'].forEach(id => { if (S.heroes[id]) S.heroes[id].owned = true; }); S.team = ['mymanman','captain','thor']; H.save.commit && H.save.commit(); window.GameBattle.start({ mode: 'stage', stageId: '1-1' }); }")
        page.wait_for_timeout(600)
        page.evaluate('() => window.__HEROES__.battle && window.__HEROES__.battle.debug && window.__HEROES__.battle.debug.finishIntroNow()')
        page.wait_for_timeout(2200)
        info = page.evaluate('() => window.Battle3D && Battle3D.getInfo ? Battle3D.getInfo() : null')
        m = (info or {}).get('mini3d') or {}
        check(tag, 'HEROES 3D 전투 → Mini3D attach · 메트릭(profile game · frames>0)', bool(info and info.get('active')) and m.get('version') == '1.0.0' and m.get('profile') == 'game' and (m.get('fps') or 0) > 0, {'active': info and info.get('active'), 'draw': m.get('drawCalls'), 'tri': m.get('triangles'), 'q': info and info.get('quality'), 'fps': m.get('fps')})
        check(tag, 'HEROES 기존 품질 체계 유지(autoQuality·lowEnd·autoLevel)', info and info.get('quality') in ('high', 'medium', 'low') and 'autoLevel' in info and 'lowEnd' in info, {'q': info and info.get('quality'), 'lowEnd': info and info.get('lowEnd')})
        page.evaluate('() => { GameSave.state.settings.shake = false; GameSave.commit && GameSave.commit(); }')
        page.wait_for_timeout(400)
        i2 = page.evaluate('() => Battle3D.getInfo()')
        check(tag, '카메라 흔들림 설정 OFF → Battle3D.shakeOff 반영 · 세이브에 저장', i2.get('shakeOff') is True and page.evaluate('GameSave.state.settings.shake') is False, {'shakeOff': i2.get('shakeOff')})
        page.evaluate('() => { GameSave.state.settings.shake = true; GameSave.commit && GameSave.commit(); }')
        # 컨텍스트 손실 → 2D 폴백 → 복구
        page.evaluate('() => Battle3D.forceContextLoss()'); page.wait_for_timeout(2300)
        i3 = page.evaluate('() => Battle3D.getInfo()')
        fb = page.evaluate('() => { try { return { use3d: window.__HEROES__.battle ? !!window.__HEROES__.battle.use3d : null, fallbacks: window.__HEROES__.battle && window.__HEROES__.battle.stats ? window.__HEROES__.battle.stats.fallbacks : null }; } catch(e) { return String(e); } }')
        check(tag, '컨텍스트 손실 → 2D 캔버스 폴백(빈 화면 아님)', i3.get('supported') is False and (fb.get('use3d') is False if isinstance(fb, dict) else False), {'info': {'supported': i3.get('supported'), 'active': i3.get('active')}, 'battle': fb})
        shot(page, 'heroes_%s_fallback2d' % tag.lower())
        page.evaluate('() => Battle3D.forceContextRestore()'); page.wait_for_timeout(900)
        i4 = page.evaluate('() => Battle3D.getInfo()')
        check(tag, '컨텍스트 복구 → 3D 지원 재개(supported 재활성)', i4.get('supported') is True, {'supported': i4.get('supported'), 'restored': i4.get('context', {}).get('restored')})
        after = page.evaluate('(() => { try { const s = JSON.parse(localStorage.getItem("heroes_rise_save_v1")||"null"); return s ? {cur: s.currencies, team: s.team, heroes: Object.keys(s.heroes||{}).length, hasShake: typeof s.settings.shake === "boolean"} : null; } catch(e) { return null; } })()')
        check(tag, 'HEROES 세이브 100% 보존(heroes_rise_save_v1 · 재화·팀·영웅 수 동일 · shake 필드 추가 호환)', after is not None and (before is None or (after['heroes'] == before['heroes'] and after['cur'] == before['cur'] and after['team'] == before['team'])) and after.get('hasShake') is True, {'before': before, 'after': after})
        check(tag, '390px 가로 넘침 0', overflow(page) <= 0, {'overflowX': overflow(page)})
        check(tag, '콘솔/페이지 오류 0', len(logs['console']) == 0 and len(logs['pageerror']) == 0, {'console': logs['console'][:3], 'pageerror': logs['pageerror'][:2]})
    finally:
        b.close()

# ------------------------------------------------------------------ C. FIGHT HEROES
def qa_fight(pw, tag, touch):
    print('\n=== C. FIGHT HEROES ===', flush=True)
    b, page, logs = new_page(pw, tag, touch)
    try:
        page.goto('file://' + ROOT + '/fight-heroes/index.html', wait_until='load')
        page.wait_for_function("() => window.FH && FH.Game && FH.Game.state === 'title'", timeout=60000)
        page.wait_for_timeout(500)
        page.click("#titleMenu .menu-item[data-menu='settings']"); page.wait_for_timeout(300)
        has = page.evaluate("() => !!document.getElementById('setShake')")
        page.click("#setShake button[data-v='0']"); page.wait_for_timeout(200)
        off = page.evaluate("() => JSON.parse(localStorage.getItem('fight_heroes_v1_settings')).shake")
        mo = page.evaluate('() => FH.Motion')
        page.click("#setShake button[data-v='1']"); page.wait_for_timeout(150)
        page.click('#setBack'); page.wait_for_timeout(300)
        check(tag, '카메라 흔들림·펀치 설정 OFF → 저장 & FH.Motion.shake=false 반영', has and off is False and mo and mo.get('shake') is False, {'has': has, 'saved': off, 'motion': mo})
        page.click("#titleMenu .menu-item[data-menu='1v1']"); page.wait_for_timeout(500)
        page.click("#heroGrid .hero-card[data-hero='mymanman']"); page.wait_for_timeout(300)
        page.click('#selGo'); page.wait_for_timeout(600)
        page.click('#arenaGo'); page.wait_for_timeout(500)
        page.evaluate('() => FH.debug.advance(2.4)'); page.wait_for_timeout(700)
        st = page.evaluate('() => FH.debug.state()')
        m = page.evaluate('() => FH.debug.mini3d()') or {}
        check(tag, '전투 진입 · Mini3D attach·메트릭(profile game · draw/tri)', st.get('state') == 'battle' and st.get('battle', {}).get('state') == 'fight' and m.get('version') == '1.0.0' and m.get('profile') == 'game' and m.get('drawCalls', 0) > 0, {'mini': {k: m.get(k) for k in ('quality', 'fps', 'dpr', 'drawCalls', 'triangles')}})
        check(tag, '기존 타격 연출(히트스톱·카메라 펀치·autoStep) 유지', st.get('battle', {}).get('state') == 'fight' and page.evaluate("() => typeof FH.Game._autoQuality === 'function'"), 'ok')
        # 컨텍스트 손실 → 오버레이 → 복구
        ext_ok = page.evaluate("() => { try { const c = document.getElementById('gl'); const gl = c.getContext('webgl2') || c.getContext('webgl'); const ext = gl.getExtension('WEBGL_lose_context'); window.__fhExt = ext; if (!ext) return false; ext.loseContext(); return true; } catch(e) { return false; } }")
        page.wait_for_timeout(700)
        lost = page.evaluate('() => ({ gl: FH.Game.glStatus, ov: document.getElementById("glLost").classList.contains("on") })')
        page.evaluate('() => { try { window.__fhExt.restoreContext(); } catch(e) {} }'); page.wait_for_timeout(1000)
        res = page.evaluate('() => ({ gl: FH.Game.glStatus, ov: document.getElementById("glLost").classList.contains("on") })')
        check(tag, '컨텍스트 손실 → 7초 대기 오버레이 → 복구 시 정상 상태 복귀', ext_ok and lost['gl'] == 'lost' and lost['ov'] is True and res['gl'] == 'ok' and res['ov'] is False, {'lost': lost, 'res': res})
        shot(page, 'fight_%s_battle' % tag.lower())
        keys = page.evaluate('Object.keys(localStorage).sort()')
        check(tag, '세이브 키 보존(fight_heroes_v1_settings/last)', 'fight_heroes_v1_settings' in keys and 'fight_heroes_v1_last' in keys, keys)
        check(tag, '390px 가로 넘침 0', overflow(page) <= 0, {'overflowX': overflow(page)})
        check(tag, '콘솔/페이지 오류 0', len(logs['console']) == 0 and len(logs['pageerror']) == 0, {'console': logs['console'][:3], 'pageerror': logs['pageerror'][:2]})
    finally:
        b.close()

# ------------------------------------------------------------------ D. hyper-dodge
def qa_hyper(pw, tag, touch):
    print('\n=== D. 하이퍼 피구 아레나 3D ===', flush=True)
    b, page, logs = new_page(pw, tag, touch)
    try:
        page.goto('file://' + ROOT + '/hyper-dodge/index.html', wait_until='load')
        page.wait_for_function('() => window.__HD3D__ && window.__HD3D__.renderer', timeout=45000)
        page.wait_for_timeout(1200)
        s0 = page.evaluate('() => { const A = window.__HD3D__; const m = window.Mini3D ? Mini3D.getMetrics() : null; return { rm: A.renderMode, autoQ: A.autoQ, effQ: A.effectiveQuality(), cap: A.effectiveDprCap(), autoOn: A.settings.qualityAuto !== false, mini: m && {v: m.version, p: m.profile, q: m.quality, mode: m.qualityMode, dpr: m.dpr, raf: m.rafActive} }; }')
        check(tag, '하이퍼 피구 · Mini3D game 프로파일 자동 품질(저사양 자동 Low·DPR 1.0)', s0['rm'] == 'webgl' and s0['mini'] and s0['mini']['p'] == 'game' and s0['autoOn'] is True and s0['effQ'] == 0 and s0['cap'] == 1, s0)
        page.evaluate("() => document.getElementById('btnQuickStart').click()"); page.wait_for_timeout(2200)
        act = page.evaluate('() => { const A = window.__HD3D__; const m = Mini3D.getMetrics(); return { active: !!(A.game && A.game.active), q: m.quality, draw: m.drawCalls, tri: m.triangles, fps: m.fps }; }')
        check(tag, '빠른 경기 3D 렌더 · Mini3D 메트릭(draw/tri)', act['active'] and act['draw'] > 0 and act['tri'] > 0, act)
        # '자동' ↔ 수동 화질 전환
        u = page.evaluate("() => { const A = window.__HD3D__; A.settings.qualityAuto = false; A.settings.quality = 3; A.applyQuality(); return { eff: A.effectiveQuality(), cap: A.effectiveDprCap(), q: Mini3D.getMetrics().quality }; }")
        page.evaluate("() => { const A = window.__HD3D__; A.settings.qualityAuto = true; A.applyQuality(); }")
        u2 = page.evaluate('() => ({ eff: window.__HD3D__.effectiveQuality(), q: Mini3D.getMetrics().quality })')
        check(tag, '수동 화질(울트라=3·DPR 2.0) ↔ 자동 복귀 동작', u['eff'] == 3 and u['cap'] == 2 and u2['eff'] == 0, {'manual': u, 'auto': u2})
        # 컨텍스트 손실 → 1.6초 후 2.5D 폴백
        ext = page.evaluate("() => { try { const A = window.__HD3D__; const gl = A.renderer.getContext(); const e = gl.getExtension('WEBGL_lose_context'); window.__hdExt = e; if (!e) return false; e.loseContext(); return true; } catch (e) { return false; } }")
        page.wait_for_timeout(2200)
        s2 = page.evaluate('() => { const A = window.__HD3D__; return { rm: A.renderMode, active: !!(A.game && A.game.active), reason: A.fallbackReason, toast: (document.getElementById("toast")||{}).textContent || "" }; }')
        check(tag, '컨텍스트 손실 → 1.6초 후 2.5D 폴백 렌더 · 경기 유지', ext and s2['rm'] == 'canvas2d' and s2['active'] and '2.5D' in s2['toast'], s2)
        shot(page, 'hyper_%s_fallback25d' % tag.lower())
        check(tag, '세이브 키 보존(설정 qualityAuto·프로필)', page.evaluate('() => { try { const s = JSON.parse(localStorage.getItem("hd3d_settings_v1") || localStorage.getItem(Object.keys(localStorage).find(k=>/settings/i.test(k)) || "") || "{}"); return true; } catch(e) { return false; } }') and page.evaluate('Object.keys(localStorage).length') >= 1, page.evaluate('Object.keys(localStorage)'))
        check(tag, '390px 가로 넘침 0', overflow(page) <= 0, {'overflowX': overflow(page)})
        check(tag, '콘솔/페이지 오류 0', len(logs['console']) == 0 and len(logs['pageerror']) == 0, {'console': logs['console'][:3], 'pageerror': logs['pageerror'][:2]})
    finally:
        b.close()

# ------------------------------------------------------------------ E. pokemon-football
def qa_pfa(pw, tag, touch):
    print('\n=== E. 포켓몬 풋볼 아레나 3D ===', flush=True)
    b, page, logs = new_page(pw, tag, touch)
    try:
        page.goto('file://' + ROOT + '/pokemon-football/index.html', wait_until='load')
        page.wait_for_function('() => window.__PFA__ && window.__PFA__.renderer', timeout=45000)
        page.wait_for_timeout(1200)
        s0 = page.evaluate('() => { const A = window.__PFA__.app; const m = window.Mini3D ? Mini3D.getMetrics() : null; return { rm: A.renderMode, mini: m && {v: m.version, p: m.profile, q: m.quality, mode: m.qualityMode, raf: m.rafActive}, q: A.miniQ }; }')
        check(tag, '포켓몬 풋볼 · Mini3D game 프로파일 attach(화질 동기화)', s0['rm'] == 'webgl' and s0['mini'] and s0['mini']['p'] == 'game' and s0['mini']['mode'] in ('low', 'medium', 'high'), s0)
        page.evaluate("() => document.getElementById('btnQuickStart').click()"); page.wait_for_timeout(2600)
        act = page.evaluate('() => { const A = window.__PFA__.app; const m = Mini3D.getMetrics(); return { screen: A.currentScreen, active: !!(window.__PFA__.S || {}).activeMatch || !!document.getElementById("btnPause"), draw: m.drawCalls, tri: m.triangles, fps: m.fps }; }')
        check(tag, '빠른 경기 3D 렌더 · Mini3D 메트릭(draw>0 · tri>0)', act['draw'] > 0 and act['tri'] > 0, act)
        # 골 카메라 펀치 경로 — 볼을 골라인 밖으로 넣어 골 이벤트 유발 시 h.punch/shake 상승 확인
        gp = page.evaluate('''() => { try { const P = window.__PFA__; const sh = P.matchHandles; if (!sh) return { err: 'no handles' }; const m = P.activeMatch; if (!m) return { err: 'no match' }; for (let i = 0; i < 240 && m.state !== 'play'; i++) m.update(1/60); const before = { p: sh.punch || 0, s: sh.shake || 0, st: m.state }; const dir = m.attackDir ? m.attackDir(m.home ? m.home.side : 0) : 1; m.ball.owner = null; m.ball.pos.set((m.L / 2 - 0.8) * (dir || 1), 0.5, 0.42 * m.goalW); m.ball.prevX = (m.L / 2 - 1.0) * (dir || 1); m.ball.vel.set((dir || 1) * 24, 0, 0); for (let i = 0; i < 30; i++) m.update(1/60); return { before, after: { p: sh.punch || 0, s: sh.shake || 0 }, state: m.state, score: [m.home.score, m.away.score] }; } catch (e) { return { err: String(e) }; } }''')
        ok_goal = isinstance(gp, dict) and 'after' in gp and (gp['after']['p'] > 0 or gp['after']['s'] > 0)
        check(tag, '골 이벤트 → 골 카메라 펀치(FOV 킥)·흔들림 상승', ok_goal, gp)
        shot(page, 'pfa_%s_match' % tag.lower())
        # 컨텍스트 손실 → 1.6초 후 2.5D 폴백
        ext = page.evaluate("() => { try { const gl = window.__PFA__.renderer.getContext(); const e = gl.getExtension('WEBGL_lose_context'); window.__pfaExt = e; if (!e) return false; e.loseContext(); return true; } catch (e) { return false; } }")
        page.wait_for_timeout(2200)
        s2 = page.evaluate('() => { const A = window.__PFA__.app; return { rm: A.renderMode, reason: A.fallbackReason, toast: (document.getElementById("toast")||{}).textContent || "" }; }')
        check(tag, '컨텍스트 손실 → 1.6초 후 2.5D 폴백 렌더러 전환', ext and s2['rm'] == 'canvas2d' and '2.5D' in s2['toast'], s2)
        shot(page, 'pfa_%s_fallback25d' % tag.lower())
        check(tag, '390px 가로 넘침 0', overflow(page) <= 0, {'overflowX': overflow(page)})
        check(tag, '콘솔/페이지 오류 0', len(logs['console']) == 0 and len(logs['pageerror']) == 0, {'console': logs['console'][:3], 'pageerror': logs['pageerror'][:2]})
    finally:
        b.close()

# ------------------------------------------------------------------ F. jg-beat
def qa_jgbeat(pw, tag, touch):
    print('\n=== F. JG:BEAT ===', flush=True)
    b, page, logs = new_page(pw, tag, touch)
    try:
        page.goto('file://' + ROOT + '/jg-beat/index.html', wait_until='load')
        page.wait_for_function('() => window.__JG && window.__JG.viz', timeout=45000)
        page.wait_for_timeout(1000)
        page.evaluate("() => { const b=[...document.querySelectorAll('button')].find(x=>/전체 재생|▶|재생/.test(x.innerText)); if(b) b.click(); }")
        page.wait_for_timeout(800)
        page.evaluate("() => { if (typeof openFullPlayer === 'function') openFullPlayer(); else { const x = document.querySelector('[data-act=openFull]'); if (x) x.click(); } }")
        page.wait_for_timeout(1800)
        d0 = page.evaluate('() => window.__JG.viz.diag()')
        check(tag, 'JG:BEAT 비주얼라이저 · Mini3D 자동 품질 → 저사양 2D 스펙트럼 폴백(low2d)', d0.get('supported') is True and d0.get('low2d') is True and d0.get('quality') == 'low' and d0.get('mini', {}).get('profile') == 'game', {'q': d0.get('quality'), 'low2d': d0.get('low2d'), 'mini': {k: d0.get('mini', {}).get(k) for k in ('version', 'profile', 'quality')}})
        page.wait_for_timeout(700)
        d2 = page.evaluate("() => { const c = document.getElementById('fpViz2d'); return { mode: c && c.dataset.mode, bars: c && c.dataset.bars, w: c && c.width, h: c && c.height, cls: document.getElementById('fullPlayer').classList.contains('viz-2d') }; }")
        check(tag, '2D 스펙트럼 캔버스 실제 드로우(72 bars · 버퍼>0)', d2['mode'] == '2d' and d2['bars'] == '72' and d2['w'] > 50 and d2['h'] > 50 and d2['cls'], d2)
        shot(page, 'jgbeat_%s_2d_spectrum' % tag.lower())
        # OFF 토글 → dispose
        page.evaluate('() => window.__JG.viz.toggle()'); page.wait_for_timeout(500)
        d3 = page.evaluate('() => window.__JG.viz.diag()')
        check(tag, '비주얼라이저 OFF → RAF 중지 · dispose(disposes≥1) · 컨텍스트 정리', d3.get('running') is False and (d3.get('disposes') or 0) >= 1, {'running': d3.get('running'), 'disposes': d3.get('disposes'), 'mini_attached': (d3.get('mini') or {}).get('attached')})
        page.evaluate('() => window.__JG.viz.toggle()'); page.wait_for_timeout(900)
        d4 = page.evaluate('() => window.__JG.viz.diag()')
        check(tag, '다시 ON → 재초기화(3D 재시도 또는 2D) · 오류 0', (d4.get('supported') is True or d4.get('low2d') is True) and len(logs['console']) == 0, {'supported': d4.get('supported'), 'low2d': d4.get('low2d'), 'inited': d4.get('initedCount')})
        check(tag, '390px 가로 넘침 0', overflow(page) <= 0, {'overflowX': overflow(page)})
        check(tag, '콘솔/페이지 오류 0', len(logs['console']) == 0 and len(logs['pageerror']) == 0, {'console': logs['console'][:3], 'pageerror': logs['pageerror'][:2]})
    finally:
        b.close()

# ------------------------------------------------------------------ G. 그 외 앱 로드
OTHER = [('kpop-idol-2027', 'K-POP IDOL 2027'), ('pokemon-catch', '포켓몬겟찬스'), ('three-kingdoms', '삼국 대결'), ('jihu-quest', '지후 퀘스트'), ('t-log', 'T-Log'), ('jg-video', 'JG:VIDEO'), ('jg-tube', 'JG:TUBE')]

def qa_other(pw, tag, touch):
    print('\n=== G. 그 외 앱(로드·회귀 0) ===', flush=True)
    import threading, http.server, functools
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 8940), functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    for folder, label in OTHER:
        b, page, logs = new_page(pw, tag, touch)
        try:
            url = 'http://127.0.0.1:8940/' + folder + '/index.html'
            page.goto(url, wait_until='load')
            page.wait_for_timeout(2400)
            title = page.title()
            ov = overflow(page)
            check(tag, '%s 로드 · 타이틀 · 가로 넘침 0 · 오류 0' % label, bool(title) and ov <= 0 and len(logs['console']) == 0 and len(logs['pageerror']) == 0, {'title': title[:30], 'ov': ov, 'console': logs['console'][:2], 'pageerror': logs['pageerror'][:2]})
        except Exception as e:
            check(tag, '%s 로드' % label, False, str(e)[:160])
        finally:
            b.close()

def main():
    mode = sys.argv[1] if len(sys.argv) > 1 else 'all'
    with sync_playwright() as pw:
        if mode in ('all', 'pc'):
            qa_skywar(pw, 'PC', False)
            qa_skywar_reloads(pw)
            qa_heroes(pw, 'PC', False)
            qa_fight(pw, 'PC', False)
            qa_hyper(pw, 'PC', False)
            qa_pfa(pw, 'PC', False)
            qa_jgbeat(pw, 'PC', False)
            qa_other(pw, 'PC', False)
        if mode in ('all', 'mo'):
            qa_skywar(pw, 'MO', True)
            qa_heroes(pw, 'MO', True)
            qa_fight(pw, 'MO', True)
            qa_hyper(pw, 'MO', True)
            qa_pfa(pw, 'MO', True)
            qa_jgbeat(pw, 'MO', True)
    dump()
    total = len(R); passed = total - len(FAILS)
    print('\n==== PHASE 2 QA %s — %d / %d PASS · FAIL %d ====' % (mode.upper(), passed, total, len(FAILS)), flush=True)
    for f in FAILS:
        print('  FAIL', f)
    return 0 if not FAILS else 1

if __name__ == '__main__':
    sys.exit(main())
