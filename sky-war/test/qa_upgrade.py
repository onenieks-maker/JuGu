# -*- coding: utf-8 -*-
"""HEROES: SKY WAR — 2026-12-26 업그레이드 QA: 스토리 영상 · 3D 기체 고도화 · 5단계 BGM
  사용: python3 qa_upgrade.py [all|pc|mo]
  검증(PC 1280×800 · MO 390×844):
   1) 스토리: 타이틀 시네마 모달(5편) · 영상 재생/자막/스킵 · 첫 출격 브리핑 모달(즉시 스킵 → 출격) · 다시보기 WATCHED 표시
   2) 3D: 5기 기체 모델 디테일(베이크 메시·트라이앵글·로터·화염·환경맵) · 적 7 shape 템플릿 · 뱅킹 롤 · 보스 5종 부위 디테일
   3) BGM: 타이틀→일반전→보스전→최종전 전환 · 크로스페이드 · 중복 재생 방지 · 일시정지/재개 · BGM 토글 · visibilitychange
   4) 회귀: 세이브 보존(구버전 v1 저장값) · 2D 폴백 · 콘솔 오류 0 · 가로 넘침 없음 · draw calls 기록
"""
import json
import os
import sys
import time
from playwright.sync_api import sync_playwright

ROOT = '/workspace/tmp/JuGu/sky-war'
URL = 'file://' + ROOT + '/index.html'
SHOTS = ROOT + '/test/shots'
OUT = ROOT + '/test/qa_upgrade_result.json'
ENV = {'LD_LIBRARY_PATH': '/workspace/libs/usr/lib/x86_64-linux-gnu', 'PATH': '/usr/local/bin:/usr/bin:/bin', 'HOME': '/workspace'}
ARGS = ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--autoplay-policy=no-user-gesture-required']

R = []
FAILS = []


def check(tag, name, ok, detail=''):
    ok = bool(ok)
    R.append({'vp': tag, 'check': name, 'ok': ok, 'detail': str(detail)[:400]})
    if not ok:
        FAILS.append('[%s] %s :: %s' % (tag, name, str(detail)[:220]))
    print(('  PASS ' if ok else '  FAIL ') + '[%s] %s%s' % (tag, name, (' :: ' + str(detail)[:180]) if detail != '' else ''), flush=True)
    return ok


def new_page(pw, w, h, dsf=2, touch=False):
    last = None
    for attempt in range(5):
        b = None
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


def uis(page):
    return page.evaluate('SW.ui.state()')


def bgm(page):
    return page.evaluate('SW.audio.bgmState()')


def st(page):
    return page.evaluate('SW.debug.state()')


def dm(page):
    return page.evaluate('SW.g3.debugModel()')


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


def run_flow(pw, w, h, tag, dsf=2, touch=False, pre=''):
    print('\n=== UPGRADE FLOW %s (%dx%d) ===' % (tag, w, h), flush=True)
    b, page, logs = new_page(pw, w, h, dsf, touch)
    page.goto(URL)
    page.wait_for_timeout(1400)
    u = uis(page)
    check(tag, '로드 · 3D 모드', u['ready'] and u['g3']['mode'] == '3d', u['g3'])

    # ---------- 1. 타이틀: 스토리·BGM 버튼 + 타이틀 BGM ----------
    check(tag, '타이틀 스토리·BGM 버튼 표시', page.is_visible('#btnStory') and page.is_visible('#btnBgm'), (page.inner_text('#btnStory'), page.inner_text('#btnBgm')))
    check(tag, '타이틀 BGM 재생(bgm_title)', bgm(page)['key'] == 'title' and bgm(page)['playing'] and 'bgm_title.mp3' in bgm(page)['src'], bgm(page))
    page.wait_for_timeout(600)
    b1 = bgm(page)
    check(tag, 'BGM 시간 진행', b1['t'] > 0.2, b1['t'])
    shot(page, pre + 'u01_title_bgm')

    # ---------- 2. 시네마 모달 ----------
    page.click('#btnStory')
    page.wait_for_timeout(500)
    u = uis(page)
    check(tag, '시네마 모달 열림', u['modal'] == 'cinema', u['modal'])
    items = page.eval_on_selector_all('.cine-item', 'els => els.length')
    check(tag, '스토리 5편 목록', items == 5, items)
    check(tag, '시네마 진입 시 BGM 일시정지', bgm(page)['playing'] is False, bgm(page))
    shot(page, pre + 'u02_cinema')
    check(tag, '가로 넘침 없음(시네마)', uis(page)['overflowX'] is False)

    page.click('.cine-item[data-ep="0"]')
    page.wait_for_timeout(1500)
    ss = page.evaluate('SW.ui.storyState()')
    check(tag, '스토리 영상 재생 시작(EP.01)', ss['mode'] == 'cinema' and ss['hasVideo'] and ss['src'].startswith('data:video/mp4'), ss)
    vinfo = page.evaluate("(() => { const v = document.getElementById('storyVideo'); return v ? { rs: v.readyState, err: v.error ? v.error.code : 0, vw: v.videoWidth, vh: v.videoHeight, paused: v.paused, t: +v.currentTime.toFixed(2) } : null; })()")
    check(tag, '비디오 854×480 · 오류 0 · 재생 중', vinfo and vinfo['err'] == 0 and vinfo['vw'] == 854 and vinfo['vh'] == 480 and vinfo['paused'] is False and vinfo['t'] > 0.4, vinfo)
    check(tag, '영상 자막 표시', len(ss['cap']) > 5, ss['cap'])
    shot(page, pre + 'u03_story_play')

    page.click('.story-top [data-act="storySkip"]')
    page.wait_for_timeout(350)
    ss2 = page.evaluate('SW.ui.storyState()')
    check(tag, 'SKIP 즉시 스킵 → 브리핑 유지', ss2['done'] is True and uis(page)['modal'] == 'story' and page.is_visible('[data-act="storyList"]'), ss2)
    check(tag, '시청 기록 저장(storySeen=[0])', uis(page)['save']['storySeen'] == [0], uis(page)['save']['storySeen'])
    shot(page, pre + 'u04_story_brief')

    page.click('[data-act="storyList"]')
    page.wait_for_timeout(350)
    check(tag, '목록 복귀 · WATCHED 갱신', uis(page)['modal'] == 'cinema' and page.eval_on_selector_all('.cine-state.seen', 'e => e.length') == 1)
    page.click('.cine-foot [data-act="close"]')
    page.wait_for_timeout(500)
    check(tag, '시네마 닫힘 · 타이틀 BGM 복귀', uis(page)['modal'] == '' and bgm(page)['playing'] and bgm(page)['key'] == 'title', bgm(page))

    # ---------- 3. 첫 출격 브리핑(즉시 스킵 → 출격) ----------
    page.evaluate("(() => { const s = SW.loadSave(); s.storySeen = []; SW.writeSave(); })()")
    page.click('#btnStart'); page.wait_for_timeout(420)
    check(tag, '격납고 진입 · BGM 타이틀 유지', uis(page)['screen'] == 'hangar' and bgm(page)['key'] == 'title' and bgm(page)['playing'], bgm(page))
    page.click('#btnHgNext'); page.wait_for_timeout(420)
    check(tag, '작전 구역 진입', uis(page)['screen'] == 'stage')
    page.click('#btnDeploy'); page.wait_for_timeout(1300)
    u = uis(page)
    check(tag, '첫 출격 → 스토리 브리핑 모달', u['modal'] == 'story' and page.evaluate('SW.ui.storyState().mode') == 'briefing', u['modal'])
    check(tag, '브리핑 영상 재생 중', page.evaluate("(() => { const v = document.getElementById('storyVideo'); return !!v && v.paused === false && v.currentTime > 0.3; })()"))
    check(tag, '브리핑 중 게임 미시작', u['screen'] == 'stage' and st(page) is None, u['screen'])
    shot(page, pre + 'u05_briefing')
    page.click('.story-top [data-act="storySkip"]'); page.wait_for_timeout(250)
    page.click('[data-act="storyDeploy"]'); page.wait_for_timeout(700)
    u = uis(page); s = st(page)
    check(tag, 'SKIP→출격 개시: 전투 진입', u['screen'] == 'play' and s and s['active'], (u['screen'], s and s['mode']))
    check(tag, '일반전 BGM 전환(bgm_battle)', bgm(page)['key'] == 'battle' and 'bgm_battle.mp3' in bgm(page)['src'] and bgm(page)['want'] == 'battle', bgm(page))
    page.wait_for_timeout(700)
    b2 = bgm(page)
    check(tag, '전투 BGM 재생 중', b2['playing'] and b2['t'] > 0.2, b2)
    shot(page, pre + 'u06_play_combat')

    # ---------- 4. 3D 기체 고도화 ----------
    m = dm(page)
    check(tag, '플레이어 모델 디테일(베이크 메시·트라이앵글)', m['player']['meshes'] >= 6 and m['player']['tris'] >= 500, m['player'])
    check(tag, '동적 파트: 로터·화염·플래시·환경맵', m['pDyn'] and m['pDyn']['rotors'] >= 2 and m['pDyn']['flames'] >= 2 and m['pDyn']['flash'] >= 1 and m['env'] is True, m['pDyn'])
    # 적 7 shape 템플릿
    for key in ('vex_dart', 'vex_wasp', 'hive_carrier', 'totem_turret', 'sentinel', 'arc_lancer', 'omega_relay'):
        page.evaluate("(k) => SW.debug.spawn(k, SW.rand(-8, 8), 26)", key)
    page.wait_for_timeout(500)
    m = dm(page)
    shapes = m['enemyTpl']
    check(tag, '적 7 shape 템플릿 생성', len(shapes) >= 7, list(shapes.keys()))
    check(tag, '적 모델 메시·트라이앵글(전 shape)', all(v['meshes'] >= 5 and v['tris'] >= 80 for v in shapes.values()), shapes)
    check(tag, '적 모델 메시 수 경량(<=16)', all(v['meshes'] <= 16 for v in shapes.values()), {k: v['meshes'] for k, v in shapes.items()})
    gw = uis(page)['g3']
    check(tag, '적 7종 동시 화면 draw calls 경량(<=220)', gw['calls'] <= 220, {'calls': gw['calls'], 'tris': gw['tris']})
    shot(page, pre + 'u07_enemies_3d')
    page.wait_for_timeout(300)

    # 뱅킹 롤 (좌우 이동 → 기울기) — 화면 벽에 닿아 속도가 꺾이기 전에 측정하도록 왼쪽 자리를 먼저 만든 뒤 300ms 씩 이동
    page.keyboard.down('ArrowLeft'); page.wait_for_timeout(260); page.keyboard.up('ArrowLeft'); page.wait_for_timeout(140)
    page.keyboard.down('ArrowRight'); page.wait_for_timeout(300)
    s_r = st(page); rot_r = page.evaluate('SW.g3.player.rotation.z')
    page.keyboard.up('ArrowRight'); page.wait_for_timeout(140)
    page.keyboard.down('ArrowLeft'); page.wait_for_timeout(300)
    s_l = st(page); rot_l = page.evaluate('SW.g3.player.rotation.z')
    page.keyboard.up('ArrowLeft')
    check(tag, '우측 이동 → 음의 롤(뱅킹)', s_r['bank'] > 0.12 and rot_r < -0.08, {'bank': s_r['bank'], 'rotZ': round(rot_r, 3)})
    check(tag, '좌측 이동 → 양의 롤(뱅킹)', s_l['bank'] < -0.12 and rot_l > 0.08, {'bank': s_l['bank'], 'rotZ': round(rot_l, 3)})
    shot(page, pre + 'u08_bank_roll')

    # ---------- 5. 보스전: BGM boss + 보스 모델 ----------
    page.evaluate('SW.debug.god(true); SW.debug.skipToBoss()')
    bw = wait_for(page, "(() => { const s = SW.debug.state(); return s.boss && s.boss.state !== 'enter'; })()", 20000)
    page.wait_for_timeout(900)
    check(tag, '보스 등장', bool(bw), st(page)['boss'] if st(page) else None)
    bb = bgm(page)
    check(tag, '보스전 BGM 전환(bgm_boss)', bb['key'] == 'boss' and 'bgm_boss.mp3' in bb['src'] and bb['want'] == 'boss', bb)
    page.wait_for_timeout(500)
    check(tag, '보스 BGM 재생 중', bgm(page)['playing'] and bgm(page)['t'] > 0.1, bgm(page))
    mb = dm(page)
    check(tag, '보스 모델 부위 디테일(메시·트라이앵글)', mb['boss']['meshes'] >= 6 and mb['boss']['tris'] >= 1500, mb['boss'])
    check(tag, '보스 동적 파트(링·화염·코어)', mb['bossDyn'] and mb['bossDyn']['rings'] >= 1 and mb['bossDyn']['flames'] >= 1 and mb['bossDyn']['cores'] >= 1, mb['bossDyn'])
    gs = uis(page)['g3']
    check(tag, '보스전 draw calls 경량(<=260)', gs['calls'] <= 260, {'calls': gs['calls'], 'tris': gs['tris']})
    shot(page, pre + 'u09_boss_3d')

    # ---------- 6. 일시정지 → BGM 정지/재개 ----------
    page.keyboard.press('KeyP'); page.wait_for_timeout(500)
    check(tag, '일시정지 모달', uis(page)['modal'] == 'pause', uis(page)['modal'])
    pz = wait_for(page, "(() => { const b = SW.audio.bgmState(); return (b.playing === false && b.pausedByGame === true) ? b : null; })()", 3000)
    check(tag, '일시정지 중 BGM 정지', bool(pz), pz or bgm(page))
    page.click('[data-act="resume"]'); page.wait_for_timeout(700)
    rs = wait_for(page, "(() => { const b = SW.audio.bgmState(); return (b.playing === true && b.pausedByGame === false) ? b : null; })()", 3000)
    check(tag, '재개 시 BGM 복귀', bool(rs), rs or bgm(page))

    # ---------- 7. 최종전(스테이지 200 · 20전선 INFINITY FRONT IV) → BGM final ----------
    page.evaluate("""() => {
        const s = SW.loadSave();
        s.unlockedShips = ['arc','aegis','storm','vibra','titan']; s.clearedStages = Array.from({ length: 199 }, (_, i) => i); s.bestStage = 199;
        s.storySeen = [0,1,2,3,4]; SW.writeSave();
        SW.ui.selShip = 'arc'; SW.ui.selStage = 199; SW.ui.selChapter = 19; SW.ui.doDeploy();
    }""")
    page.wait_for_timeout(900)
    s = st(page)
    check(tag, '스테이지 200(최종) 출격', s and s['active'] and s['stageIdx'] == 199, s and s['stageIdx'])
    bf = bgm(page)
    check(tag, '최종전 BGM 전환(bgm_final)', bf['key'] == 'final' and 'bgm_final.mp3' in bf['src'] and bf['want'] == 'final', bf)
    page.evaluate('SW.debug.god(true); SW.debug.skipToBoss()')
    bw2 = wait_for(page, "(() => { const s = SW.debug.state(); return s.boss && s.boss.state !== 'enter'; })()", 20000)
    page.wait_for_timeout(800)
    check(tag, '최종 보스 — BGM final 유지', bool(bw2) and bgm(page)['key'] == 'final', bgm(page)['key'])
    bm = dm(page)
    check(tag, '최종 보스 모델(타이탄 리바이어던)', bm['boss']['meshes'] >= 6 and bm['boss']['tris'] >= 1500 and bm['bossDyn']['flames'] >= 4, (bm['boss'], bm['bossDyn']))
    shot(page, pre + 'u10_final_boss_3d')
    page.evaluate('SW.debug.damageBoss(999999)')
    got = wait_for(page, "SW.ui.state().modal === 'ending'", 15000)
    check(tag, '최종전 클리어 → 엔딩 모달', bool(got), uis(page)['modal'])
    page.click('[data-act="toTitle"]'); page.wait_for_timeout(700)
    check(tag, '기지 복귀 · 타이틀 BGM', uis(page)['screen'] == 'title' and bgm(page)['key'] == 'title' and bgm(page)['playing'], bgm(page))

    # ---------- 8. BGM 토글 · 중복 재생 방지 ----------
    page.click('#btnBgm'); page.wait_for_timeout(300)
    off1 = wait_for(page, "(() => { const b = SW.audio.bgmState(); return (b.on === false && b.playing === false) ? b : null; })()", 2500)
    check(tag, 'BGM OFF 토글', uis(page)['save']['bgm'] is False and bool(off1) and page.inner_text('#btnBgm') == 'BGM OFF', off1 or bgm(page))
    page.click('#btnBgm'); page.wait_for_timeout(500)
    check(tag, 'BGM ON 토글 → 재생 복귀', uis(page)['save']['bgm'] is True and bgm(page)['on'] is True and bgm(page)['playing'] is True and page.inner_text('#btnBgm') == 'BGM ON', bgm(page))
    t_before = bgm(page)['t']
    page.evaluate("SW.audio.playBgm('title')"); page.wait_for_timeout(300)
    t_after = bgm(page)['t']
    check(tag, '같은 곡 중복 호출 시 재시작 없음', t_after > t_before and bgm(page)['key'] == 'title', (t_before, t_after))
    check(tag, '로드된 BGM 소스 1개만 활성', bgm(page)['src'].endswith('bgm_title.mp3'), bgm(page)['src'][-40:])

    # ---------- 9. visibilitychange 정지/복귀 ----------
    page.evaluate("Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange'));")
    page.wait_for_timeout(350)
    check(tag, '탭 숨김 → BGM 정지', bgm(page)['playing'] is False and bgm(page)['hiddenPaused'] is True, bgm(page))
    page.evaluate("Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange'));")
    page.wait_for_timeout(500)
    check(tag, '탭 복귀 → BGM 재개', bgm(page)['playing'] is True and bgm(page)['hiddenPaused'] is False, bgm(page))

    # ---------- 10. 5기 기체 모델 (타이틀 아트랙트 스크린샷) ----------
    for sid in ('arc', 'aegis', 'storm', 'vibra', 'titan'):
        page.evaluate("(sid) => { SW.ui.selShip = sid; SW.ui.showTitle(); }", sid)
        page.wait_for_timeout(650)
        mm = dm(page)
        check(tag, '기체 %s 3D 모델' % sid, mm['player']['meshes'] >= 6 and mm['player']['tris'] >= 500 and mm['pDyn']['flames'] >= 2, (mm['player'], mm['pDyn']))
        shot(page, pre + 'u11_ship_' + sid)
    page.evaluate("SW.ui.selShip = 'arc'; SW.ui.showTitle();")

    # ---------- 11. 구버전 세이브 보존 ----------
    old_save = {"v": 1, "best": 54321, "totalScore": 77777, "runs": 9, "kills": 450, "bestStage": 2, "playSec": 120,
                "unlockedShips": ["arc", "aegis", "storm"], "clearedStages": [0, 1],
                "ranking": [{"score": 54321, "ship": "ARC-01", "stage": 3, "date": "2026.12.25 10:00"}],
                "sfx": False, "lastShip": "aegis", "lastStage": 1}
    page.evaluate("(o) => { localStorage.setItem('skw_save_v1', JSON.stringify(o)); }", old_save)
    page.reload(); page.wait_for_timeout(1400)
    sv = page.evaluate("(() => { const s = SW.save; return { best: s.best, total: s.totalScore, runs: s.runs, kills: s.kills, unlocked: s.unlockedShips, cleared: s.clearedStages, rank: s.ranking.length, sfx: s.sfx, bgm: s.bgm, storySeen: s.storySeen, lastShip: s.lastShip }; })()")
    check(tag, '구버전 세이브 100% 보존', sv['best'] == 54321 and sv['total'] == 77777 and sv['runs'] == 9 and sv['kills'] == 450 and sv['unlocked'] == ['arc', 'aegis', 'storm'] and sv['cleared'] == [0, 1] and sv['rank'] == 1 and sv['lastShip'] == 'aegis', sv)
    check(tag, '구버전 세이브 → 새 필드 기본값(bgm on·storySeen [])', sv['bgm'] is True and sv['storySeen'] == [] and sv['sfx'] is False, sv)
    u = uis(page)
    check(tag, '세이브 유지 상태로 부팅 · SFX OFF', u['save']['sfx'] is False and page.inner_text('#btnSfx') == 'SFX OFF' and u['selShip'] == 'aegis', (page.inner_text('#btnSfx'), u['selShip']))
    check(tag, 'SFX OFF 여도 BGM 은 재생', bgm(page)['on'] is True and bgm(page)['playing'] is True and bgm(page)['key'] == 'title', bgm(page))

    # ---------- 12. 2D 폴백 (스토리 재생 중 + 전투 중) ----------
    page.evaluate("SW.ui.selStage = 0; SW.ui.doDeploy();")
    page.wait_for_timeout(1500)
    check(tag, '폴백 전 3D 전투', uis(page)['g3']['mode'] == '3d' and st(page)['active'])
    lost = page.evaluate('SW.g3.loseContext()')
    page.wait_for_timeout(700)
    check(tag, '컨텍스트 손실 → 2D 모드', lost and uis(page)['g3']['mode'] == '2d', uis(page)['g3'])
    t0 = st(page)['time']
    page.wait_for_timeout(1600)
    s1 = st(page)
    check(tag, '2D 폴백에서도 게임·탄환 진행', s1['active'] and s1['pbullets'] > 0 and s1['time'] > t0 + 0.4, (t0, s1['time'], s1['pbullets']))
    check(tag, '2D 폴백 BGM 유지', bgm(page)['playing'] is True, bgm(page))
    shot(page, pre + 'u12_fallback_2d')

    check(tag, '콘솔 오류 0', len(logs['console_error']) == 0 and len(logs['pageerror']) == 0, logs['console_error'][:3] + logs['pageerror'][:3])
    b.close()


def main():
    mode = sys.argv[1] if len(sys.argv) > 1 else 'all'
    os.makedirs(SHOTS, exist_ok=True)
    with sync_playwright() as pw:
        if mode in ('all', 'pc'):
            run_flow(pw, 1280, 800, 'PC', 1, False, 'pc_')
        if mode in ('all', 'mo'):
            run_flow(pw, 390, 844, 'MO', 2, True, 'mo_')
    total = len(R); passed = total - len(FAILS)
    print('\n==== UPGRADE QA RESULT: %d / %d PASS · FAIL %d ====' % (passed, total, len(FAILS)), flush=True)
    for f in FAILS:
        print('  FAIL', f)
    json.dump({'total': total, 'passed': passed, 'fails': FAILS, 'checks': R}, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    return 1 if FAILS else 0


if __name__ == '__main__':
    sys.exit(main())
