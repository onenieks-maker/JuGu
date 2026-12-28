# -*- coding: utf-8 -*-
"""HEROES: SKY WAR — v0.8.0 Suno BGM 실재생 검증 (로비 → 출격 → 웨이브 → 보스 → 클리어 → 다음 스테이지 → 일시정지 → BGM 토글)
  사용: python3 qa_bgm.py [all|pc|mo]
  · Audio element 상태: SW.audio.bgmState() → playing(!el.paused) · t(currentTime) 진행 · vol · src · lastErr
  · 곡 전환: title(bgm_title.mp3) → battle(bgm_battle.mp3) → boss(bgm_boss.mp3) → clear/타이틀 → 다음 스테이지 battle
  · Suno BGM 4곡 파일 존재·길이 · BGM OFF/ON 토글 · 일시정지 정지/복귀 · 콘솔 오류 0
"""
import json
import os
import sys
import time
from playwright.sync_api import sync_playwright

ROOT = '/workspace/tmp/JuGu/sky-war'
URL = 'file://' + ROOT + '/index.html'
SHOTS = ROOT + '/test/shots'
OUT = ROOT + '/test/qa_bgm_result'
ENV = {'LD_LIBRARY_PATH': '/workspace/libs/usr/lib/x86_64-linux-gnu', 'PATH': '/usr/local/bin:/usr/bin:/bin', 'HOME': '/workspace'}
ARGS = ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--autoplay-policy=no-user-gesture-required']

R = []
FAILS = []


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
    R.append({'vp': tag, 'check': name, 'ok': ok, 'detail': str(detail)[:800]})
    if not ok:
        FAILS.append('[%s] %s :: %s' % (tag, name, str(detail)[:400]))
    print(('  PASS ' if ok else '  FAIL ') + '[%s] %s%s' % (tag, name, (' :: ' + str(detail)[:200]) if detail != '' else ''), flush=True)
    dump(tag)
    return ok


def new_page(pw, w, h, dsf, touch):
    b = pw.chromium.launch(headless=True, args=ARGS, env=ENV)
    ctx = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=dsf, has_touch=touch)
    page = ctx.new_page()
    logs = {'pageerror': [], 'console_error': []}
    page.on('pageerror', lambda e: logs['pageerror'].append(str(e)[:400]))
    page.on('console', lambda m: logs['console_error'].append(m.text[:300]) if (m.type == 'error' and 'AudioContext encountered an error' not in m.text) else None)
    return b, page, logs


def wait_for(page, js, timeout_ms=15000, poll=100):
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


def bgm(page):
    return page.evaluate('SW.audio.bgmState()')


def uis(page):
    return page.evaluate('SW.ui.state()')


def shot(page, name):
    page.screenshot(path=SHOTS + '/' + name + '.png')


def run_flow(pw, w, h, tag, dsf, touch, pre):
    print('\n=== QBGM FLOW %s (%dx%d) ===' % (tag, w, h), flush=True)
    b, page, logs = new_page(pw, w, h, dsf, touch)
    page.goto(URL)
    page.wait_for_timeout(1500)

    # 0. BGM 파일 4곡 존재·HTTP 로드 (file:// — audio element 오류 없음)
    files = page.evaluate("""() => Promise.all(['title','battle','boss','final'].map(k => new Promise(res => {
        const src = SW.audio.bgmSrc(k); const a = new Audio(src);
        a.addEventListener('loadedmetadata', () => res({ k, src, dur: +a.duration.toFixed(1), err: '' }));
        a.addEventListener('error', () => res({ k, src, dur: 0, err: 'load-error' }));
        setTimeout(() => res({ k, src, dur: isFinite(a.duration) ? +a.duration.toFixed(1) : 0, err: a.readyState ? '' : 'timeout' }), 4000);
    })))""")
    check(tag, 'Suno BGM 4곡 파일 로드 — title/battle/boss/final (mp3 메타데이터)', len(files) == 4 and all(f['err'] == '' and f['dur'] > 30 for f in files), files)

    # 1. 타이틀(로비) BGM 재생 + currentTime 진행
    page.wait_for_timeout(900)
    b0 = bgm(page)
    page.wait_for_timeout(1000)
    b1 = bgm(page)
    check(tag, '타이틀 BGM 재생: bgm_title.mp3 · playing(!paused) · currentTime 진행 %.2f→%.2f' % (b0['t'], b1['t']),
          b0['key'] == 'title' and 'bgm_title.mp3' in b0['src'] and b0['playing'] and b1['playing'] and b1['t'] > b0['t'] + 0.5 and b0['lastErr'] == '', (b0, b1))
    check(tag, '타이틀 BGM 볼륨 페이드 완료 (vol %.2f ≈ 0.55)' % b1['vol'], 0.5 <= b1['vol'] <= 0.6, b1['vol'])

    # 2. 로비 → 격납고 → 작전 구역(스테이지 선택): 타이틀 BGM 유지(끊김·재시작 없음)
    page.click('#btnStart'); page.wait_for_timeout(600)
    s1 = uis(page); bh = bgm(page)
    page.click('#btnHgNext'); page.wait_for_timeout(600)
    s2 = uis(page); bs = bgm(page)
    check(tag, '격납고 → 작전 구역 전환 중 타이틀 BGM 계속 재생 (screen %s→%s · key %s · t %.2f→%.2f)' % (s1['screen'], s2['screen'], bs['key'], bh['t'], bs['t']),
          s1['screen'] == 'hangar' and s2['screen'] == 'stage' and bh['key'] == 'title' and bs['key'] == 'title' and bh['playing'] and bs['playing'] and bs['t'] >= bh['t'] - 0.05, (s1['screen'], s2['screen'], bh, bs))

    # 스토리 게이트 해제용(이미 본 것으로) — 연출 모달 없이 바로 출격
    page.evaluate("() => { const s = SW.loadSave(); s.storySeen = [0,1,2,3,4]; s.unlockedShips=['arc']; SW.writeSave(); }")
    page.evaluate('SW.ui.showStageSelect()')
    page.wait_for_timeout(300)

    # 3. STAGE 01 출격 → 일반전 BGM(bgm_battle.mp3) 전환
    page.click('#btnDeploy'); page.wait_for_timeout(1100)
    d0 = bgm(page)
    check(tag, '출격(STAGE 01) → 일반전 BGM 전환: bgm_battle.mp3 · playing · want=battle · vol %.2f' % d0['vol'],
          d0['key'] == 'battle' and d0['want'] == 'battle' and 'bgm_battle.mp3' in d0['src'] and d0['playing'] and d0['lastErr'] == '', d0)
    page.evaluate('SW.debug.god(true)')

    # 웨이브 3초간 게임 중 BGM currentTime 진행 (끊김 없음)
    t_a = bgm(page)['t']
    page.wait_for_timeout(1000)
    t_b = bgm(page)['t']
    page.wait_for_timeout(1000)
    t_c = bgm(page)['t']
    mid = bgm(page)
    check(tag, '게임 중(웨이브) 일반전 BGM 연속 진행: currentTime %.2f→%.2f→%.2f · paused 아님 · vol %.2f' % (t_a, t_b, t_c, mid['vol']),
          t_b > t_a + 0.5 and t_c > t_b + 0.5 and mid['playing'] and mid['key'] == 'battle' and mid['vol'] >= 0.5, (t_a, t_b, t_c, mid))
    check(tag, '게임 중 BGM 로드 소스 — battle 1개 활성 (title 은 정지·정리)', mid['src'].endswith('bgm_battle.mp3') and 'battle' in mid['loaded'], mid['loaded'])
    shot(page, pre + 'bgm_01_game_battle')

    # 4. 보스전 → bgm_boss.mp3 전환 + currentTime 진행
    page.evaluate('SW.debug.killEnemies(); SW.debug.clearBullets(); SW.debug.skipToBoss()')
    bw = wait_for(page, "(() => { const s = SW.debug.state(); return s && s.boss && s.boss.state !== 'enter' && s.mode === 'boss' ? s.boss : null; })()", 25000)
    page.wait_for_timeout(1000)
    bz0 = bgm(page); page.wait_for_timeout(1200); bz1 = bgm(page)
    check(tag, '보스 등장(%s) → 보스전 BGM 전환: bgm_boss.mp3 · playing · currentTime %.2f→%.2f' % (bw and bw.get('name'), bz0['t'], bz1['t']),
          bool(bw) and bz0['key'] == 'boss' and bz0['want'] == 'boss' and 'bgm_boss.mp3' in bz0['src'] and bz0['playing'] and bz1['t'] > bz0['t'] + 0.5 and bz0['lastErr'] == '', (bz0, bz1))
    shot(page, pre + 'bgm_02_boss')

    # 5. 일시정지 → BGM 정지 / 재개 → 복귀 (currentTime 다시 진행)
    page.keyboard.press('KeyP'); page.wait_for_timeout(600)
    pz = wait_for(page, "(() => { const b = SW.audio.bgmState(); return (b.playing === false && b.pausedByGame === true) ? b : null; })()", 3000)
    check(tag, '일시정지 → 보스 BGM 정지 (pausedByGame)', bool(pz) and uis(page)['modal'] == 'pause', pz or bgm(page))
    page.click('[data-act="resume"]'); page.wait_for_timeout(900)
    rs0 = bgm(page); page.wait_for_timeout(900); rs1 = bgm(page)
    check(tag, '재개 → 보스 BGM 복귀 · currentTime 재진행 %.2f→%.2f' % (rs0['t'], rs1['t']), rs0['playing'] and rs0['key'] == 'boss' and rs1['t'] > rs0['t'] + 0.3 and rs0['pausedByGame'] is False, (rs0, rs1))

    # 6. 스테이지 클리어 → 클리어 모달(타이틀 BGM) → 다음 스테이지(STAGE 02) 일반전 BGM
    page.evaluate('SW.debug.damageBoss(999999)')
    got = wait_for(page, "SW.ui.state().modal === 'clear'", 12000)
    page.wait_for_timeout(900)
    cl = bgm(page)
    check(tag, 'STAGE 01 클리어 → 클리어 모달 · 타이틀 BGM 전환(bgm_title.mp3 · playing)', bool(got) and cl['key'] == 'title' and 'bgm_title.mp3' in cl['src'] and cl['playing'], (got, cl))
    shot(page, pre + 'bgm_03_clear')
    page.click('[data-act="nextStage"]'); page.wait_for_timeout(1100)
    ns0 = bgm(page)
    ns_state = page.evaluate('SW.debug.state()')
    page.wait_for_timeout(900)
    ns1 = bgm(page)
    check(tag, '다음 스테이지(STAGE 02) 전환 → 일반전 BGM 복귀 · currentTime 진행 %.2f→%.2f' % (ns0['t'], ns1['t']),
          ns_state and ns_state['stageIdx'] == 1 and ns0['key'] == 'battle' and 'bgm_battle.mp3' in ns0['src'] and ns0['playing'] and ns1['t'] > ns0['t'] + 0.4, (ns_state and ns_state['stageIdx'], ns0, ns1))

    # 7. 일시정지 → 기지로(타이틀) → BGM 토글 OFF → 정지 / ON → 재생 복귀
    page.keyboard.press('KeyP'); page.wait_for_timeout(500)
    page.click('[data-act="toTitle"]'); page.wait_for_timeout(900)
    tt = bgm(page)
    check(tag, '일시정지 → 기지로 귀환 · 타이틀 BGM 전환(bgm_title.mp3 · playing)', uis(page)['screen'] == 'title' and tt['key'] == 'title' and tt['playing'], tt)
    page.click('#btnBgm'); page.wait_for_timeout(700)
    off = wait_for(page, "(() => { const b = SW.audio.bgmState(); return (b.on === false && b.playing === false) ? b : null; })()", 3000)
    check(tag, 'BGM OFF 토글 → 정지 · 버튼 BGM OFF · 세이브 bgm=false', bool(off) and uis(page)['save']['bgm'] is False and page.inner_text('#btnBgm') == 'BGM OFF', off or bgm(page))
    page.click('#btnBgm'); page.wait_for_timeout(900)
    on0 = bgm(page); page.wait_for_timeout(900); on1 = bgm(page)
    check(tag, 'BGM ON 토글 → 타이틀 BGM 재생 복귀 · currentTime 진행 %.2f→%.2f' % (on0['t'], on1['t']),
          on0['on'] is True and on0['playing'] and on0['key'] == 'title' and on1['t'] > on0['t'] + 0.3 and uis(page)['save']['bgm'] is True, (on0, on1))
    page.click('#btnStart'); page.wait_for_timeout(500)
    page.click('#btnHgNext'); page.wait_for_timeout(500)

    # 8. 최종전(41~50 테마 = INFINITY) → bgm_final.mp3
    page.evaluate("""() => { SW.game.clear(); const s = SW.loadSave(); s.unlockedShips=['arc','aegis','storm','vibra','titan'];
        s.clearedStages = Array.from({length: 40}, (_, i) => i); s.bestStage = 40; s.storySeen=[0,1,2,3,4]; SW.writeSave();
        SW.ui.selShip='arc'; SW.ui.selStage=40; SW.ui.selChapter=4; SW.ui.doDeploy(); }""")
    page.wait_for_timeout(1100)
    fn0 = bgm(page); page.wait_for_timeout(900); fn1 = bgm(page)
    check(tag, 'STAGE 41(인피니티 전선) 출격 → 최종전 BGM(bgm_final.mp3) · currentTime 진행 %.2f→%.2f' % (fn0['t'], fn1['t']),
          fn0['key'] == 'final' and fn0['want'] == 'final' and 'bgm_final.mp3' in fn0['src'] and fn0['playing'] and fn1['t'] > fn0['t'] + 0.4 and fn0['lastErr'] == '', (fn0, fn1))
    page.evaluate('SW.debug.god(true); SW.debug.killEnemies(); SW.debug.skipToBoss()')
    bw2 = wait_for(page, "(() => { const s = SW.debug.state(); return s && s.boss && s.boss.state !== 'enter' && s.mode === 'boss'; })()", 25000)
    page.wait_for_timeout(600)
    fin = bgm(page)
    check(tag, 'STAGE 41 보스전 — 최종전 BGM(final) 유지 · playing', bool(bw2) and fin['key'] == 'final' and fin['playing'], fin)
    shot(page, pre + 'bgm_04_final_boss')

    # 9. 콘솔/페이지 오류 0
    check(tag, '콘솔/페이지 오류 0 · BGM lastErr 없음', len(logs['console_error']) == 0 and len(logs['pageerror']) == 0 and bgm(page)['lastErr'] == '', (logs['console_error'][:3], logs['pageerror'][:3], bgm(page)['lastErr']))
    b.close()


def main():
    mode = sys.argv[1] if len(sys.argv) > 1 else 'all'
    os.makedirs(SHOTS, exist_ok=True)

    def guarded(label, fn, *a):
        last = None
        for attempt in range(2):
            snap_r = list(R); snap_f = list(FAILS)
            try:
                fn(*a)
                return True
            except Exception as ex:
                last = ex
                R[:] = snap_r; FAILS[:] = snap_f
                print('  !! %s 중단(시도 %d): %s' % (label, attempt + 1, str(ex)[:200]), flush=True)
                time.sleep(5)
        FAILS.append('[%s] _flow crashed :: %s' % (label, str(last)[:200]))
        dump(label)
        return False

    with sync_playwright() as pw:
        if mode in ('all', 'pc'):
            guarded('PC', run_flow, pw, 1280, 800, 'PC', 1, False, 'pc_')
        if mode in ('all', 'mo'):
            guarded('MO', run_flow, pw, 390, 844, 'MO', 2, True, 'mo_')
    total = len(R); passed = total - len(FAILS)
    print('\n==== QBGM RESULT: %d / %d PASS · FAIL %d ====' % (passed, total, len(FAILS)), flush=True)
    for f in FAILS:
        print('  FAIL', f)
    return 1 if FAILS else 0


if __name__ == '__main__':
    sys.exit(main())
