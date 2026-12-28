# -*- coding: utf-8 -*-
"""HEROES: SKY WAR — Playwright 종합 QA
  사용: python3 qa.py [all|pc|mo|themes|fallback]
  검증: 타이틀 → 기체 선택 → 작전구역 → 실전투(드래그·키보드·자동연사·아이템·궁극기·보스·2페이즈·클리어)
        → 게임오버·랭킹·저장 → 2D 폴백 → 5개 스테이지 테마 → 5기 기체 → HUD 겹침·가로 넘침·콘솔 오류 0
"""
import json
import os
import sys
import time
from playwright.sync_api import sync_playwright

ROOT = '/workspace/tmp/JuGu/sky-war'
URL = 'file://' + ROOT + '/index.html'
SHOTS = ROOT + '/test/shots'
OUT = ROOT + '/test/qa_result.json'
ENV = {'LD_LIBRARY_PATH': '/workspace/libs/usr/lib/x86_64-linux-gnu', 'PATH': '/usr/local/bin:/usr/bin:/bin', 'HOME': '/workspace'}
ARGS = ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--autoplay-policy=no-user-gesture-required']

R = []
FAILS = []


def check(tag, name, ok, detail=''):
    ok = bool(ok)
    R.append({'vp': tag, 'check': name, 'ok': ok, 'detail': str(detail)[:300]})
    if not ok:
        FAILS.append('[%s] %s :: %s' % (tag, name, str(detail)[:200]))
    print(('  PASS ' if ok else '  FAIL ') + '[%s] %s%s' % (tag, name, (' :: ' + str(detail)[:160]) if detail != '' else ''), flush=True)
    return ok


def new_page(pw, w, h, dsf=2, touch=False):
    last = None
    b = None
    for attempt in range(5):
        try:
            b = pw.chromium.launch(headless=True, args=ARGS, env=ENV)
            ctx = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=dsf, has_touch=touch)
            page = ctx.new_page()
            logs = {'err': [], 'pageerror': [], 'console_error': []}
            page.on('pageerror', lambda e: logs['pageerror'].append(str(e)[:400]))
            page.on('console', lambda m: logs['console_error'].append(m.text[:300]) if (m.type == 'error' and 'AudioContext encountered an error' not in m.text) else None)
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


def uis(page):
    return page.evaluate('SW.ui.state()')


def wait_for(page, js, timeout_ms=15000, poll=150):
    t0 = time.time()
    while (time.time() - t0) * 1000 < timeout_ms:
        try:
            v = page.evaluate(js)
            if v:
                return v
        except Exception:
            pass
        page.wait_for_timeout(poll)
    return None


def drag(page, x0, y0, dx, dy, steps=8):
    page.mouse.move(x0, y0)
    page.mouse.down()
    for i in range(1, steps + 1):
        page.mouse.move(x0 + dx * i / steps, y0 + dy * i / steps)
        page.wait_for_timeout(16)
    page.wait_for_timeout(80)


def unlock_all(page):
    page.evaluate("""() => {
        const s = SW.loadSave();
        s.unlockedShips = ['arc','aegis','storm','vibra','titan'];
        s.clearedStages = Array.from({ length: 40 }, (_, i) => i);
        s.bestStage = 40; s.best = 123456; s.totalScore = 200000; s.runs = 7; s.kills = 1234;
        s.storySeen = [0,1,2,3,4];
        SW.writeSave();
    }""")


def skip_story(page):
    """첫 출격 스토리 브리핑 모달이 뜨면 즉시 스킵(영상 건너뛰기 → 출격 개시)."""
    page.wait_for_timeout(350)
    try:
        if page.evaluate("SW.ui.state().modal") == 'story':
            page.click('[data-act="storySkip"]')
            page.wait_for_timeout(150)
            page.click('[data-act="storyDeploy"]')
    except Exception:
        pass


# ================================================================ PC / MOBILE 공통 흐름
def run_flow(pw, w, h, tag, dsf=2, touch=False, shots_prefix=''):
    print('\n=== FLOW %s (%dx%d) ===' % (tag, w, h), flush=True)
    b, page, logs = new_page(pw, w, h, dsf, touch)
    page.goto(URL)
    page.wait_for_timeout(1200)

    # ---- 1. 타이틀
    u = uis(page)
    check(tag, '타이틀 로드 · ready', u and u['ready'], u and u['screen'])
    check(tag, '타이틀 화면 표시', u['screen'] == 'title', u['screen'])
    check(tag, 'Three.js 3D 모드', u['g3']['mode'] == '3d' and u['g3']['ok'], u['g3'])
    check(tag, '가로 넘침 없음(타이틀)', u['overflowX'] is False, u['overflowX'])
    check(tag, '타이틀 보임', page.is_visible('#scrTitle') and page.is_visible('#btnStart'))
    check(tag, '기록 텍스트 존재', len(page.inner_text('#tRec')) > 3, page.inner_text('#tRec'))
    shot(page, shots_prefix + '01_title')

    # ---- 2. 격납고
    page.click('#btnStart')
    page.wait_for_timeout(450)
    u = uis(page)
    check(tag, '격납고 진입', u['screen'] == 'hangar', u['screen'])
    cards = page.eval_on_selector_all('.ship-card', 'els => els.map(e => ({id:e.dataset.id, locked:e.classList.contains("locked"), sel:e.classList.contains("sel")}))')
    check(tag, '기체 카드 5장', len(cards) == 5, len(cards))
    check(tag, '초기 해금 1기(ARC) · 잠금 4기', sum(1 for c in cards if not c['locked']) == 1 and cards[0]['sel'], cards)
    check(tag, '잠긴 기체 선택 시 출격 버튼 비활성', (page.click('.ship-card[data-id="aegis"]') or True) and page.is_disabled('#btnHgNext'), page.inner_text('#btnHgNext'))
    shot(page, shots_prefix + '02_hangar_locked')
    page.click('.ship-card[data-id="arc"]')
    page.wait_for_timeout(250)
    check(tag, 'ARC 선택 → 버튼 활성', not page.is_disabled('#btnHgNext'))
    check(tag, '가로 넘침 없음(격납고)', uis(page)['overflowX'] is False)
    shot(page, shots_prefix + '02_hangar')

    # ---- 3. 작전 구역
    page.click('#btnHgNext')
    page.wait_for_timeout(400)
    u = uis(page)
    check(tag, '작전 구역 진입', u['screen'] == 'stage', u['screen'])
    items = page.eval_on_selector_all('.st-item', 'els => els.map(e => ({idx:+e.dataset.idx, locked:e.classList.contains("locked"), sel:e.classList.contains("sel")}))')
    check(tag, '스테이지 10개 · 잠금 9개 (200스테이지 · 첫 전선)', len(items) == 10 and sum(1 for i in items if i['locked']) == 9, items)
    page.click('.st-item[data-idx="4"]')
    page.wait_for_timeout(200)
    check(tag, '잠긴 스테이지 클릭 무시', uis(page)['selStage'] == 0, uis(page)['selStage'])
    page.click('.st-item[data-idx="0"]')
    page.wait_for_timeout(200)
    shot(page, shots_prefix + '03_stage')
    check(tag, '가로 넘침 없음(작전구역)', uis(page)['overflowX'] is False)

    # ---- 4. 출격 → 실전투
    page.click('#btnDeploy')
    skip_story(page)
    page.wait_for_timeout(700)
    u = uis(page); s = st(page)
    check(tag, '전투 화면 진입', u['screen'] == 'play' and s['active'] and s['mode'] == 'waves', (u['screen'], s['mode']))
    check(tag, 'HUD 표시', page.evaluate("!document.getElementById('hudTop').classList.contains('off') && !document.getElementById('hudBottom').classList.contains('off')"))
    page.wait_for_timeout(1600)
    s = st(page)
    check(tag, '자동 연사 (탄환 생성)', s['pbullets'] > 0, s['pbullets'])
    shot(page, shots_prefix + '04_play_start')

    # HUD · 하단 조작 영역 겹침 (플레이어 최대 상·하단)
    page.evaluate('SW.debug.setPlayer(0, 999)')
    page.wait_for_timeout(350)
    s = st(page); pc_ = page.evaluate('SW.debug.playerScreen()')
    topB = page.evaluate("document.getElementById('hudTop').getBoundingClientRect().bottom")
    botT = page.evaluate("document.getElementById('hudBottom').getBoundingClientRect().top")
    scale = uis(page)['view']['scale']
    check(tag, '플레이어 상단 한계 — HUD 아래', pc_['y'] - 3.5 * scale >= topB - 1, (round(pc_['y'], 1), round(topB, 1)))
    page.evaluate('SW.debug.setPlayer(0, -999)')
    page.wait_for_timeout(350)
    s = st(page); pc_ = page.evaluate('SW.debug.playerScreen()')
    check(tag, '플레이어 하단 한계 — 조작영역 위', pc_['y'] + 2.5 * scale <= botT + 1, (round(pc_['y'], 1), round(botT, 1)))
    check(tag, 'y 최대/최소 클램프', s['py'] <= uis(page)['view']['maxY'] + 0.01 and s['py'] >= uis(page)['view']['minY'] - 0.01, (s['py'], uis(page)['view']))

    # ---- 5. 드래그 이동
    s0 = st(page)
    cx, cy = w / 2, h * 0.55
    drag(page, cx, cy, 70, -60)
    page.wait_for_timeout(200)
    s1 = st(page)
    dxu = (s1['px'] - s0['px'])
    check(tag, '드래그 이동 — 오른쪽', dxu > 3.0, round(dxu, 2))
    check(tag, '드래그 이동 — 위쪽', s1['py'] > s0['py'] + 2.0, (s0['py'], s1['py']))
    page.mouse.up()
    page.wait_for_timeout(120)
    check(tag, '드래그 중 탄환 유지', s1['pbullets'] > 0, s1['pbullets'])
    shot(page, shots_prefix + '05_play_drag')

    # ---- 6. 키보드 이동 (PC 만 의미 있으나 모바일도 연결 확인)
    page.keyboard.down('ArrowLeft')
    page.wait_for_timeout(600)
    page.keyboard.up('ArrowLeft')
    s2 = st(page)
    check(tag, '키보드 ← 이동', s2['px'] < s1['px'] - 1.5, (s1['px'], s2['px']))
    page.keyboard.down('KeyW')
    page.wait_for_timeout(450)
    page.keyboard.up('KeyW')

    # ---- 6-1. 창 크기 변경(반응형) — 넓은 화면에서만
    if w > 900:
        page.set_viewport_size({'width': 800, 'height': 620})
        page.wait_for_timeout(700)
        u2 = uis(page); s2 = st(page)
        check(tag, '리사이즈 반응형 (800x620)', u2['view']['w'] == 800 and u2['view']['h'] == 620 and u2['overflowX'] is False, u2['view'])
        check(tag, '리사이즈 후 플레이어 클램프', u2['view']['minY'] - 0.01 <= s2['py'] <= u2['view']['maxY'] + 0.01 and abs(s2['px']) <= u2['view']['playHalf'], (s2['px'], s2['py'], u2['view']))
        page.set_viewport_size({'width': w, 'height': h})
        page.wait_for_timeout(500)

    # ---- 7. 격파·점수
    page.evaluate('SW.debug.timeScale(2.5)')
    got = wait_for(page, 'SW.debug.state().kills >= 3', 20000)
    s3 = st(page)
    check(tag, '적 격파 · 점수 획득', got and s3['kills'] >= 3 and s3['score'] > 0, (s3['kills'], s3['score']))
    page.evaluate('SW.debug.timeScale(1)')
    shot(page, shots_prefix + '06_play_combat')

    # ---- 8. 아이템 (W/M/S/G/U/H) — 이전 드랍과 겹치지 않게 증가폭으로 판정
    page.evaluate('SW.debug.setPlayer(0, -24)')
    page.evaluate('SW.debug.god(true); SW.debug.setUlt(10); SW.debug.setHp(70); SW.debug.giveShield(0)')
    page.evaluate('SW.clear?0:0')
    w0 = st(page)
    page.evaluate("SW.debug.clearItems(); SW.debug.giveItem('W')"); page.wait_for_timeout(550)
    s = st(page); check(tag, 'W 아이템 → 무기 강화', s['weapon'] == min(5, w0['weapon'] + 1), (w0['weapon'], s['weapon']))
    m0 = st(page)['missiles']
    page.evaluate("SW.debug.clearItems(); SW.debug.giveItem('M')"); page.wait_for_timeout(550)
    s = st(page); check(tag, 'M 아이템 → 보조무기 +1', s['missiles'] == min(3, m0 + 1), (m0, s['missiles']))
    sh0 = st(page)['shield']
    page.evaluate("SW.debug.clearItems(); SW.debug.giveItem('S')"); page.wait_for_timeout(550)
    s = st(page); check(tag, 'S 아이템 → 방어막 +1', s['shield'] == min(3, sh0 + 1), (sh0, s['shield']))
    page.evaluate("SW.debug.clearItems(); SW.debug.giveItem('G')"); page.wait_for_timeout(550)
    s = st(page); check(tag, 'G 아이템 → 윙맨 편대', s['wingT'] > 20, s['wingT'])
    page.evaluate('SW.debug.setUlt(5); SW.debug.clearItems()')
    u0 = st(page)['ult']
    page.evaluate("SW.debug.clearItems(); SW.debug.giveItem('U')"); page.wait_for_timeout(550)
    s = st(page); check(tag, 'U 아이템 → 궁극 게이지 증가', s['ult'] >= u0 + 35 or s['ult'] >= 99, (u0, s['ult']))
    hp1 = st(page)['hp']
    page.evaluate("SW.debug.clearItems(); SW.debug.giveItem('H')"); page.wait_for_timeout(550)
    s = st(page); check(tag, 'H 아이템 → 기체 수리', s['hp'] > hp1 + 5 and hp1 < s['maxHp'], (hp1, s['hp']))
    # 방어막 피격 흡수 (직전 상태를 원자적으로 기록해 비교)
    page.evaluate("""() => { const b = SW.debug.state(); window.__b4 = { shield: b.shield, hp: b.hp }; SW.debug.god(false); SW.debug.hurt(30); }""")
    page.wait_for_timeout(200)
    s = st(page); b4 = page.evaluate('window.__b4')
    check(tag, '방어막이 피격 1회 흡수', b4['shield'] > 0 and s['shield'] == b4['shield'] - 1 and s['hp'] == b4['hp'], (b4, s['shield'], s['hp']))

    # ---- 9. 궁극기 (버튼 + Space)
    page.evaluate('SW.debug.god(true); SW.debug.setWeapon(3); SW.debug.setUlt(100)')
    page.wait_for_timeout(150)
    check(tag, 'ULT 버튼 ready 상태', page.evaluate("document.getElementById('btnUlt').classList.contains('ready')"))
    page.click('#btnUlt')
    page.wait_for_timeout(350)
    s = st(page); check(tag, '궁극기 발동 (ULT 버튼)', s['ultOn'] is True and s['ultT'] > 0.5, (s['ultOn'], s['ultT']))
    shot(page, shots_prefix + '07_ult')
    page.wait_for_timeout(600)
    wait_for(page, 'SW.debug.state().ultOn === false', 12000)
    page.evaluate('SW.debug.setUlt(100)')
    page.wait_for_timeout(120)
    page.keyboard.press('Space')
    page.wait_for_timeout(200)
    check(tag, '궁극기 발동 (Space)', st(page)['ultOn'] is True, st(page)['ultOn'])
    wait_for(page, 'SW.debug.state().ultOn === false', 12000)

    # ---- 10. 보스전
    page.evaluate('SW.debug.timeScale(1)')
    page.evaluate('SW.debug.skipToBoss()')
    bw = wait_for(page, "(() => { const s = SW.debug.state(); return s.boss && s.boss.state !== 'enter' && s.mode === 'boss'; })()", 20000)
    s = st(page)
    check(tag, '보스 등장', bool(bw) and s['boss'] is not None and s['mode'] == 'boss', s['boss'])
    check(tag, '보스 HP 바 표시', page.evaluate("(() => { const e = document.getElementById('hBossWrap'); return !e.classList.contains('idle') && e.getBoundingClientRect().height > 10; })()"))
    check(tag, '보스 HP 바 이름', 'VEX' in page.inner_text('#hBossName'), page.inner_text('#hBossName'))
    page.evaluate('SW.debug.god(true)')
    page.wait_for_timeout(800)
    eb_ok = wait_for(page, 'SW.debug.state().ebullets > 0', 12000)
    check(tag, '보스 탄막 발사', bool(eb_ok), st(page)['ebullets'])
    shot(page, shots_prefix + '08_boss')
    page.wait_for_timeout(1400)
    shot(page, shots_prefix + '08_boss_b')

    # ---- 11. 2페이즈
    page.evaluate("(() => { const b = SW.debug.state().boss; SW.debug.damageBoss(b.hp - b.maxHp * 0.45); })()")
    page.wait_for_timeout(300)
    s = st(page)
    check(tag, '보스 PHASE 2 전환', s['boss']['phase'] == 1, s['boss'])
    page.wait_for_timeout(2200)
    shot(page, shots_prefix + '09_boss_phase2')
    check(tag, '보스 HP 감소 반영', st(page)['boss']['hp'] < s['boss']['maxHp'] * 0.5)

    # ---- 12. 보스 격파 → 클리어 모달
    page.evaluate('SW.debug.damageBoss(999999)')
    got = wait_for(page, "SW.ui.state().modal === 'clear'", 15000)
    u = uis(page); s = st(page)
    check(tag, '스테이지 클리어 모달', bool(got) and u['modal'] == 'clear', u['modal'])
    check(tag, '저장: 클리어 기록·해금·베스트', 0 in u['save']['clearedStages'] and 'aegis' in u['save']['unlockedShips'] and u['save']['best'] > 0, u['save'])
    check(tag, '클리어 모달 내용', 'STAGE 01 CLEAR' in page.inner_text('.modal') and 'TOTAL SCORE' in page.inner_text('.modal'))
    shot(page, shots_prefix + '10_clear')

    # ---- 13. 다음 스테이지
    page.click('[data-act="nextStage"]')
    skip_story(page)
    page.wait_for_timeout(1200)
    s = st(page); u = uis(page)
    check(tag, '다음 스테이지(02) 진입', s['stageIdx'] == 1 and s['active'] and u['screen'] == 'play', (s['stageIdx'], u['screen']))
    check(tag, '같은 전선(메트로 · 테마 0) STAGE 02 유지', uis(page)['g3']['theme'] == 0, uis(page)['g3'])
    page.wait_for_timeout(1500)
    shot(page, shots_prefix + '11_stage2')
    check(tag, 'HUD 스테이지 표기', page.inner_text('#hStageNo') == 'STAGE 02', page.inner_text('#hStageNo'))

    # ---- 14. 일시정지 (버튼 + Esc)
    page.click('#btnPause')
    page.wait_for_timeout(300)
    u = uis(page); s = st(page)
    check(tag, '일시정지 모달', u['modal'] == 'pause' and s['paused'] is True, (u['modal'], s['paused']))
    shot(page, shots_prefix + '12_pause')
    t_before = st(page)['time']
    page.wait_for_timeout(700)
    check(tag, '일시정지 중 시간 정지', abs(st(page)['time'] - t_before) < 0.01, (t_before, st(page)['time']))
    page.click('[data-act="resume"]')
    page.wait_for_timeout(300)
    check(tag, '계속하기', uis(page)['modal'] == '' and st(page)['paused'] is False)
    page.keyboard.press('Escape')
    page.wait_for_timeout(250)
    check(tag, 'Esc → 일시정지', uis(page)['modal'] == 'pause')
    page.keyboard.press('Escape')
    page.wait_for_timeout(250)
    check(tag, 'Esc → 재개', uis(page)['modal'] == '')

    # ---- 15. 게임오버 · 랭킹 (v0.8.0 단발 피해 28% 상한 → 잔여 HULL 5 상태에서 피격)
    page.evaluate('SW.debug.god(false); SW.debug.setHp(5); SW.debug.hurt(999)')
    got = wait_for(page, "SW.ui.state().modal === 'over'", 15000)
    u = uis(page)
    check(tag, '게임오버 모달', bool(got) and u['modal'] == 'over', u['modal'])
    check(tag, '랭킹표 표시', page.evaluate("document.querySelectorAll('.modal .rank-table tbody tr').length") >= 1)
    shot(page, shots_prefix + '13_gameover')
    page.click('[data-act="retry"]')
    page.wait_for_timeout(1000)
    s = st(page)
    check(tag, '다시 출격', s['active'] and s['stageIdx'] == 1 and s['hp'] == s['maxHp'], (s['stageIdx'], s['hp']))

    # ---- 16. 뒤로가기(앱 내) — 일시정지 → 기지로
    page.click('#btnPause')
    page.wait_for_timeout(250)
    page.click('[data-act="toTitle"]')
    page.wait_for_timeout(500)
    u = uis(page)
    check(tag, '기지로 → 타이틀', u['screen'] == 'title' and u['modal'] == '', (u['screen'], u['modal']))
    check(tag, '타이틀 BEST 갱신', page.inner_text('#tBest') != '0', page.inner_text('#tBest'))
    shot(page, shots_prefix + '14_title_after')

    # ---- 17. 랭킹 · 조작법 모달
    page.click('#btnRank'); page.wait_for_timeout(300)
    check(tag, '랭킹 모달', uis(page)['modal'] == 'rank' and page.evaluate("document.querySelectorAll('.modal .rank-table tbody tr').length") >= 1)
    shot(page, shots_prefix + '15_rank')
    page.click('[data-act="close"]'); page.wait_for_timeout(200)
    page.click('#btnHelp'); page.wait_for_timeout(300)
    check(tag, '조작법 모달', uis(page)['modal'] == 'help' and '드래그' in page.inner_text('.modal'))
    shot(page, shots_prefix + '16_help')
    page.click('[data-act="close"]'); page.wait_for_timeout(200)
    # SFX 토글
    sfx0 = page.inner_text('#btnSfx')
    page.click('#btnSfx'); page.wait_for_timeout(150)
    check(tag, 'SFX 토글', page.inner_text('#btnSfx') != sfx0, (sfx0, page.inner_text('#btnSfx')))
    page.click('#btnSfx'); page.wait_for_timeout(100)

    # ---- 18. 격납고 뒤로가기(앱 내 back 버튼)
    page.click('#btnStart'); page.wait_for_timeout(300)
    page.click('#hgBack'); page.wait_for_timeout(300)
    check(tag, '격납고 뒤로가기 → 타이틀', uis(page)['screen'] == 'title')

    # ---- 최종: 콘솔 오류 · 가로 넘침 · 성능
    u = uis(page)
    check(tag, '콘솔 오류 0', len(logs['console_error']) == 0 and len(logs['pageerror']) == 0, logs['console_error'][:3] + logs['pageerror'][:3])
    check(tag, '가로 넘침 없음(최종)', u['overflowX'] is False)
    print('  perf/fps:', json.dumps({'fps': u['fps'], 'perf': u['perf']}))
    b.close()
    return {'fps': u['fps'], 'perf': u['perf']}


# ================================================================ 5개 테마 · 5기 기체
def run_themes(pw):
    print('\n=== THEMES / SHIPS ===', flush=True)
    b, page, logs = new_page(pw, 390, 844, 2, True)
    page.goto(URL); page.wait_for_timeout(900)
    unlock_all(page)
    page.evaluate('SW.ui.showTitle()')
    page.wait_for_timeout(300)
    page.click('#btnStart'); page.wait_for_timeout(350)
    shot(page, '20_hangar_all')
    page.click('#hgBack'); page.wait_for_timeout(200)
    page.evaluate('SW.ui.showTitle()')
    ships = page.evaluate('SW.SHIPS.map(s => s.id)')
    for i, sid in enumerate(ships):
        page.evaluate("""(sid) => { SW.ui.selShip = sid; SW.ui.selStage = %d; SW.ui.selChapter = %d; SW.ui.deploy(); }""" % (i * 10, i), sid)
        page.wait_for_timeout(600)
        page.evaluate('SW.debug.god(true)')
        page.wait_for_timeout(2600)
        s = st(page); u = uis(page)
        check('theme', '기체 %s · STAGE %02d(전선 %d) 테마 진입' % (sid, i * 10 + 1, i + 1), s['active'] and s['ship'] == sid and u['g3']['theme'] == i and u['g3']['mode'] == '3d', (s['ship'], u['g3']['theme']))
        check('theme', '기체 %s 자동 연사' % sid, s['pbullets'] > 0, s['pbullets'])
        shot(page, '21_%s_ship_theme%d' % (sid, i))
        # 궁극기 연출 캡처
        page.evaluate('SW.debug.setWeapon(4); SW.debug.grantUlt()')
        page.wait_for_timeout(100)
        page.evaluate('SW.game.tryUlt()')
        page.wait_for_timeout(650)
        check('theme', '기체 %s 궁극기 발동' % sid, st(page)['ultOn'] is True, st(page)['ultOn'])
        shot(page, '22_%s_ult' % sid)
        page.wait_for_timeout(3600)
        # 보스 테마 확인 (스테이지 1개만 보스 모델 샷)
        if i in (2, 4):
            page.evaluate('SW.debug.skipToBoss()')
            wait_for(page, "(() => { const s = SW.debug.state(); return s.boss && s.boss.state !== 'enter'; })()", 20000)
            page.wait_for_timeout(2500)
            shot(page, '23_boss_theme%d' % i)
        page.evaluate('SW.ui.showTitle()')
        page.wait_for_timeout(300)
    check('theme', '테마 순회 콘솔 오류 0', len(logs['console_error']) == 0 and len(logs['pageerror']) == 0, logs['console_error'][:3] + logs['pageerror'][:3])
    b.close()


# ================================================================ 2D 폴백 (WebGL 컨텍스트 손실)
def run_fallback(pw, w=390, h=844, tag='2d'):
    print('\n=== 2D FALLBACK ===', flush=True)
    b, page, logs = new_page(pw, w, h, 2, True)
    page.goto(URL); page.wait_for_timeout(900)
    page.click('#btnStart'); page.wait_for_timeout(350)
    page.click('#btnHgNext'); page.wait_for_timeout(350)
    page.click('#btnDeploy'); skip_story(page); page.wait_for_timeout(1800)
    s0 = st(page)
    check('fallback', '폴백 전 3D 동작', uis(page)['g3']['mode'] == '3d' and s0['active'])
    lost = page.evaluate('SW.g3.loseContext()')
    page.wait_for_timeout(600)
    u = uis(page)
    check('fallback', '컨텍스트 손실 감지 → 2D 모드', lost and u['g3']['mode'] == '2d', (lost, u['g3']))
    page.evaluate('SW.debug.god(true); SW.debug.timeScale(2)')
    page.wait_for_timeout(2500)
    s1 = st(page)
    check('fallback', '2D 폴백에서도 게임 진행', s1['active'] and s1['time'] > s0['time'] + 0.5, (s0['time'], s1['time']))
    check('fallback', '2D 폴백 자동 연사', s1['pbullets'] > 0, s1['pbullets'])
    shot(page, '30_fallback_2d_%s' % tag)
    # 드래그
    b0 = st(page)
    drag(page, w / 2, h * 0.55, 60, -40)
    page.wait_for_timeout(200)
    page.mouse.up()
    b1 = st(page)
    check('fallback', '2D 폴백 드래그 이동', b1['px'] > b0['px'] + 2, (b0['px'], b1['px']))
    page.evaluate('SW.debug.timeScale(1); SW.debug.skipToBoss()')
    bw = wait_for(page, "(() => { const s = SW.debug.state(); return s.boss && s.boss.state !== 'enter'; })()", 20000)
    page.wait_for_timeout(2200)
    check('fallback', '2D 폴백 보스전 동작', bool(bw) and st(page)['ebullets'] > 0, st(page)['ebullets'])
    shot(page, '31_fallback_2d_boss_%s' % tag)
    page.evaluate('SW.debug.damageBoss(999999)')
    got = wait_for(page, "SW.ui.state().modal === 'clear'", 15000)
    check('fallback', '2D 폴백 클리어 모달', bool(got), uis(page)['modal'])
    check('fallback', '폴백 콘솔 오류 0', len(logs['console_error']) == 0 and len(logs['pageerror']) == 0, logs['console_error'][:3] + logs['pageerror'][:3])
    b.close()


def run_playthrough(pw):
    """자연 진행(스킵 없이) 웨이브→보스→클리어 — 시간·격파·탄막 수 기록."""
    print('\n=== NATURAL PLAYTHROUGH (STAGE 01 · god · timeScale 4) ===', flush=True)
    b, page, logs = new_page(pw, 390, 844, 2, True)
    page.goto(URL); page.wait_for_timeout(900)
    page.click('#btnStart'); page.wait_for_timeout(350)
    page.click('#btnHgNext'); page.wait_for_timeout(350)
    page.click('#btnDeploy'); skip_story(page); page.wait_for_timeout(600)
    page.evaluate('SW.debug.god(true); SW.debug.timeScale(4)')
    page.evaluate("window.__maxEb = 0; window.__bot = setInterval(() => { const G = SW.game.G; if (!G) return; const s = SW.debug.state(); if (s.ebullets > window.__maxEb) window.__maxEb = s.ebullets; if (G.boss && !G.boss.dead) SW.debug.setPlayer(SW.clamp(G.boss.x, SW.view.minX, SW.view.maxX), -24); else SW.debug.setPlayer(Math.sin(G.time * 0.8) * 6, -24); }, 90);")
    t0 = time.time()
    bossT = wait_for(page, "(() => { const s = SW.debug.state(); return s.boss && s.boss.state !== 'enter' ? Math.max(0.1, s.stageTime) : 0; })()", 180000, 300)
    s1 = st(page)
    check('play', '웨이브 → 보스 자연 진입', bool(bossT), {'stageTime': s1['stageTime'], 'kills': s1['kills'], 'score': s1['score'], 'weapon': s1['weapon']})
    t_boss = time.time()
    mid = {}
    got = wait_for(page, "SW.ui.state().modal === 'clear'", 240000, 400)
    s2 = st(page)
    check('play', '보스 격파 → 클리어 모달', bool(got), {'score': s2['score'], 'mode': s2['mode']})
    check('play', '보스전 시간 합리적(<150초 sim)', bool(got) and (s2['stageTime'] - (bossT or 0)) < 150, round(s2['stageTime'] - (bossT or 0), 1))
    check('play', '탄막 상한 유지(<=560)', page.evaluate('window.__maxEb') <= 560, page.evaluate('window.__maxEb'))
    check('play', '자연 진행 콘솔 오류 0', len(logs['console_error']) == 0 and len(logs['pageerror']) == 0, logs['console_error'][:3] + logs['pageerror'][:3])
    page.evaluate('clearInterval(window.__bot)')
    shot(page, '40_playthrough_clear')
    print('  natural playthrough: real %.1fs · boss at stageTime %.1fs · clear stageTime %.1fs · kills %s · score %s · max ebullets %s' % (time.time() - t0, bossT or 0, s2['stageTime'], s2['kills'], s2['score'], page.evaluate('window.__maxEb')), flush=True)
    b.close()


def main():
    mode = sys.argv[1] if len(sys.argv) > 1 else 'all'
    os.makedirs(SHOTS, exist_ok=True)
    t0 = time.time()
    with sync_playwright() as pw:
        plan = []
        if mode in ('all', 'pc'):
            plan.append(('PC 흐름', lambda: run_flow(pw, 1280, 800, 'PC', 1, False, 'pc_')))
        if mode in ('all', 'mo'):
            plan.append(('MO 흐름', lambda: run_flow(pw, 390, 844, 'MO', 2, True, 'mo_')))
        if mode in ('all', 'themes'):
            plan.append(('테마·기체', lambda: run_themes(pw)))
        if mode in ('all', 'fallback'):
            plan.append(('2D 폴백', lambda: run_fallback(pw)))
        if mode in ('all', 'full'):
            plan.append(('자연 진행', lambda: run_playthrough(pw)))
        for name, fn in plan:
            try:
                fn()
            except Exception as e:
                check('run', '%s 실행 완료' % name, False, str(e)[:200])
                time.sleep(3)
    passed = sum(1 for r in R if r['ok'])
    print('\n==== TOTAL %d checks · PASS %d · FAIL %d · %.1fs ====' % (len(R), passed, len(R) - passed, time.time() - t0))
    for f in FAILS:
        print('  FAILED:', f)
    with open(OUT if mode == 'all' else OUT.replace('.json', '_' + mode + '.json'), 'w', encoding='utf-8') as f:
        json.dump({'when': time.strftime('%Y-%m-%d %H:%M:%S'), 'mode': mode, 'pass': passed, 'total': len(R), 'fails': FAILS, 'results': R}, f, ensure_ascii=False, indent=1)
    sys.exit(0 if not FAILS else 1)


if __name__ == '__main__':
    main()
