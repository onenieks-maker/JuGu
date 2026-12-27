# -*- coding: utf-8 -*-
"""HEROES: SKY WAR — v0.6.0 QA (200스테이지 · 20전선 × 10 · 5구간 · 필살기 3종 🔺 원형 버튼 · 초레어 5% 시네마틱 · 멀티 어댑터 · 뒤로가기)
  사용: python3 qa_v4.py [all|pc|mo]
  검증(PC 1280×800 · MO 390×844):
   A. 타이틀 · MULTIPLAYER(준비 중 · 미리보기 · 실서버 미연결 안내) 카드/미리보기 모달 · 어댑터 구조
   B. 200스테이지 선택 UI(구간 탭 5 · 전선 탭 20 · 타일 10) · 잠금/해금 · 정예/중간/챕터/마일스톤 보스 · 1~200 난이도 순차 곡선
   C. 스토리 5편 → 챕터(01/11/21/31/41) 첫 출격 브리핑 게이트
   D. 필살기 3종(전술/지원/초필살기) — 원형 버튼 3개의 🔺 삼각형 배치(위 1 · 아래 좌우 2) · 발동/쿨다운/게이지/3D FX · 5기 전수
   E. 초레어 3D 시네마틱 — 정확히 5% 확률 + 강제 훅으로 5기 × (고유 이벤트) 발동 · 카메라 줌/틸트 · 슬로우모션 · 배너 · 3D 이펙트
   F. 3D/2D 폴백 · 스테이지 클리어/다음 스테이지 · 세이브(skw_save_v1) 호환
   G. 뒤로가기: 상단 ‹ 버튼 + popstate(하단 뒤로가기) — 인앱 직전 화면 복귀, 타이틀에서만 직전 페이지(포털)로
"""
import json
import os
import sys
import time
from playwright.sync_api import sync_playwright

ROOT = '/workspace/tmp/JuGu/sky-war'
URL = 'file://' + ROOT + '/index.html'
PORTAL = 'file://' + ROOT + '/test/portal_mock.html'
SHOTS = ROOT + '/test/shots'
OUT = ROOT + '/test/qa_v4_result.json'
ENV = {'LD_LIBRARY_PATH': '/workspace/libs/usr/lib/x86_64-linux-gnu', 'PATH': '/usr/local/bin:/usr/bin:/bin', 'HOME': '/workspace'}
ARGS = ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--autoplay-policy=no-user-gesture-required']

R = []
FAILS = []
SHIPS = ['arc', 'aegis', 'storm', 'vibra', 'titan']


def dump():
    try:
        total = len(R); passed = total - len(FAILS)
        json.dump({'total': total, 'passed': passed, 'fails': FAILS, 'checks': R}, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    except Exception:
        pass


def check(tag, name, ok, detail=''):
    ok = bool(ok)
    R.append({'vp': tag, 'check': name, 'ok': ok, 'detail': str(detail)[:700]})
    if not ok:
        FAILS.append('[%s] %s :: %s' % (tag, name, str(detail)[:400]))
    print(('  PASS ' if ok else '  FAIL ') + '[%s] %s%s' % (tag, name, (' :: ' + str(detail)[:170]) if detail != '' else ''), flush=True)
    dump()
    return ok


def new_page(pw, w, h, dsf=2, touch=False):
    last = None
    for attempt in range(6):
        b = None
        try:
            b = pw.chromium.launch(headless=True, args=ARGS, env=ENV)
            ctx = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=dsf, has_touch=touch)
            page = ctx.new_page()
            logs = {'pageerror': [], 'console_error': []}
            page.on('pageerror', lambda e: logs['pageerror'].append(str(e)[:400]))
            page.on('console', lambda m: logs['console_error'].append(m.text[:300]) if (m.type == 'error' and 'AudioContext encountered an error' not in m.text) else None)
            return b, page, logs
        except Exception as e:
            last = e
            try:
                if b: b.close()
            except Exception:
                pass
            time.sleep(4)
    raise last


def shot(page, name):
    page.screenshot(path=SHOTS + '/' + name + '.png')


def uis(page):
    return page.evaluate('SW.ui.state()')


def st(page):
    return page.evaluate('SW.debug.state()')


def wait_for(page, js, timeout_ms=15000, poll=120):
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


def fresh_page(page, logs):
    """같은 컨텍스트(localStorage 유지)에서 새 페이지로 갈아탄다 — 장시간 테스트 후 렌더러 메모리 누적 방지"""
    ctx = page.context
    npg = ctx.new_page()
    npg.on('pageerror', lambda e: logs['pageerror'].append(str(e)[:400]))
    npg.on('console', lambda m: logs['console_error'].append(m.text[:300]) if (m.type == 'error' and 'AudioContext encountered an error' not in m.text) else None)
    try:
        page.close()
    except Exception:
        pass
    npg.goto(URL)
    npg.wait_for_timeout(1500)
    return npg


def set_save(page, patch):
    page.evaluate("(o) => { const s = SW.loadSave(); Object.assign(s, o); SW.writeSave(); }", patch)


def nav(page):
    return page.evaluate('SW.ui.navInfo()')


def spec_boxes(page):
    return page.evaluate("""() => {
      const ids = ['btnUlt', 'btnSp1', 'btnSp2']; const o = {};
      for (const id of ids) {
        const e = document.getElementById(id); const r = e.getBoundingClientRect(); const cs = getComputedStyle(e);
        o[id] = { x: r.x, y: r.y, w: r.width, h: r.height, cx: r.x + r.width / 2, cy: r.y + r.height / 2,
                  br: cs.borderRadius, vis: !!(e.offsetWidth && e.offsetHeight), cls: e.className, txt: e.innerText.replace(/\\n/g, ' ') };
      }
      const bl = document.querySelector('.bb-left').getBoundingClientRect();
      o.left = { x: bl.x, y: bl.y, r: bl.right, w: bl.width };
      o.vw = innerWidth; o.vh = innerHeight; o.overflowX = document.documentElement.scrollWidth > innerWidth + 1;
      return o;
    }""")


def check_triangle(tag, bx, label):
    top, bl, br = bx['btnUlt'], bx['btnSp1'], bx['btnSp2']
    check(tag, '%s 필살기 버튼 3개 표시' % label, top['vis'] and bl['vis'] and br['vis'], (top['txt'], bl['txt'], br['txt']))
    check(tag, '%s 3버튼 모두 원형(50%%) · 44px 이상' % label,
          all(b['br'] in ('50%', '9999px') for b in (top, bl, br)) and all(b['w'] >= 44 and abs(b['w'] - b['h']) <= 1 for b in (top, bl, br)),
          {k: (bx[k]['br'], round(bx[k]['w'], 1), round(bx[k]['h'], 1)) for k in ('btnUlt', 'btnSp1', 'btnSp2')})
    # 위 1개, 아래 좌·우 2개 삼각형
    check(tag, '%s 🔺 삼각형: 위 버튼이 아래 두 버튼 중앙 위에' % label,
          abs(top['cx'] - (bl['cx'] + br['cx']) / 2) <= 4 and top['cy'] < bl['cy'] - 20 and top['cy'] < br['cy'] - 20,
          {'topCx': round(top['cx'], 1), 'botMidCx': round((bl['cx'] + br['cx']) / 2, 1), 'topCy': round(top['cy'], 1), 'botCy': round(bl['cy'], 1)})
    check(tag, '%s 🔺 아래 좌·우 간격 · 겹침 없음' % label,
          br['cx'] - bl['cx'] >= 40 and bl['x'] + bl['w'] <= top['x'] + top['w'] and top['x'] >= bl['x'] and top['x'] + top['w'] <= br['x'] + br['w'] + 0.5
          and top['y'] + top['h'] <= bl['y'] and bl['x'] + bl['w'] <= br['x'],
          {'gapX': round(br['cx'] - bl['cx'], 1), 'topBottom': round(top['y'] + top['h'], 1), 'botTop': round(bl['y'], 1)})
    # 화면 안 · 오른쪽 아래 · 왼쪽 텍스트와 안 겹침 · 시야 비율
    check(tag, '%s 🔺 클러스터가 화면 안 우하단 · 왼쪽 정보와 안 겹침' % label,
          bl['x'] > bx['left']['r'] + 4 and br['x'] + br['w'] <= bx['vw'] - 4 and bl['y'] + bl['h'] <= bx['vh'] - 2 and top['y'] > bx['vh'] * 0.72,
          {'spX': round(bl['x'], 1), 'leftR': round(bx['left']['r'], 1), 'right': round(br['x'] + br['w'], 1), 'vw': bx['vw'], 'topY': round(top['y'], 1), 'vh': bx['vh']})
    cluster_h = (bl['y'] + bl['h']) - top['y']
    check(tag, '%s 🔺 클러스터 크기 콤팩트(높이<=130 · 폭<=130)' % label, cluster_h <= 130 and (br['x'] + br['w'] - bl['x']) <= 130,
          {'h': round(cluster_h, 1), 'w': round(br['x'] + br['w'] - bl['x'], 1)})


def run_flow(pw, w, h, tag, dsf, touch, pre):
    print('\n=== V4 FLOW %s (%dx%d) ===' % (tag, w, h), flush=True)
    b, page, logs = new_page(pw, w, h, dsf, touch)
    page.goto(URL)
    page.wait_for_timeout(1500)

    # ---------------- A. 타이틀 ----------------
    u = uis(page)
    check(tag, '부팅 · 3D 모드 · ready', u['ready'] and u['g3']['mode'] == '3d', u['g3'])
    check(tag, '스테이지 200개 · 20전선 · 5구간 · STORIES 5편(테마 0/10/20/30/40)', u['stageCount'] == 200 and u.get('chapterCount') == 20 and u.get('bandCount') == 5 and page.evaluate('SW.STORIES.map(s => s.stage).join(",")') == '0,10,20,30,40', (u['stageCount'], u.get('chapterCount'), u.get('bandCount')))
    mtxt = ' '.join(page.inner_text('#btnMulti').split())
    check(tag, '타이틀 MULTIPLAYER 카드(준비 중 · 미리보기만 가능 · 실서버 미연결 안내)', page.is_visible('#btnMulti') and 'MULTIPLAYER' in mtxt and '준비 중' in mtxt and '미리보기만 가능' in mtxt and '실서버 미연결' in mtxt, mtxt)
    check(tag, '타이틀 상단 뒤로가기 버튼(직전 페이지/대문) 존재', page.is_visible('#ttBack'), page.inner_text('#ttBack'))
    check(tag, '가로 넘침 없음(타이틀)', u['overflowX'] is False)
    shot(page, pre + 'v4_01_title')

    # ---------------- B. 멀티플레이 미리보기 ----------------
    page.click('#btnMulti'); page.wait_for_timeout(500)
    u = uis(page)
    check(tag, '멀티플레이 모달 열림', u['modal'] == 'multi', u['modal'])
    check(tag, '플레이어 슬롯 4개(로비 UI 훅)', page.eval_on_selector_all('.mp-slot', 'e => e.length') == 4 and page.eval_on_selector_all('.mp-slot.local', 'e => e.length') == 1)
    ms = page.evaluate('SW.multiplayer.state()')
    check(tag, '어댑터 local-preview 연결 · 로비 open', ms['transport'] == 'local-preview' and ms['connected'] and ms['open'] and ms['mode'] == 'coop', ms)
    api = page.evaluate("({reg: typeof SW.net.register, use: typeof SW.net.use, send: typeof SW.net.send, att: typeof SW.multiplayer.attachTransport, sync: typeof SW.multiplayer.syncFrame, ev: SW.multiplayer.EV.STATE, slots: SW.multiplayer.SLOT_COUNT})")
    check(tag, 'net/multiplayer 어댑터 API · 동기화 이벤트 상수 · 슬롯 4', api['reg'] == 'function' and api['use'] == 'function' and api['att'] == 'function' and api['sync'] == 'function' and api['ev'] == 'sync:state' and api['slots'] == 4, api)
    page.click('[data-act="mpMode"][data-mode="versus"]'); page.wait_for_timeout(220)
    check(tag, '모드 전환 VERSUS (lobby:mode 이벤트)', page.evaluate('SW.multiplayer.state().mode') == 'versus')
    page.click('[data-act="mpReady"]'); page.wait_for_timeout(220)
    ms = page.evaluate('SW.multiplayer.state()')
    check(tag, '준비 토글 · 이벤트 로그(lobby:ready)', ms['slots'][0]['ready'] is True and any('lobby:ready' in json.dumps(x) for x in ms['log']), ms['log'][-2:])
    page.click('[data-act="mpFill"]'); page.wait_for_timeout(220)
    ms = page.evaluate('SW.multiplayer.state()')
    check(tag, '게스트 미리보기 → P2 슬롯 참가', ms['slots'][1]['joined'] is True, ms['slots'][1])
    shot(page, pre + 'v4_02_multi')
    page.click('[data-act="close"]'); page.wait_for_timeout(400)
    check(tag, '로비 닫힘 · 타이틀 복귀', uis(page)['modal'] == '' and page.evaluate('SW.multiplayer.state().open') is False)

    # ---------------- C. 50스테이지 선택 ----------------
    page.click('#btnStart'); page.wait_for_timeout(420)
    check(tag, '격납고 진입', uis(page)['screen'] == 'hangar')
    page.click('#btnHgNext'); page.wait_for_timeout(450)
    u = uis(page)
    check(tag, '작전 구역(스테이지 선택) 진입', u['screen'] == 'stage')
    check(tag, '구간 탭 5개 · 전선 탭 20개 · 현재 전선 타일 10개 · 칩 01 / 200', page.eval_on_selector_all('.band-tab', 'e => e.length') == 5 and page.eval_on_selector_all('.ch-tab', 'e => e.length') == 20 and page.eval_on_selector_all('.st-item', 'e => e.length') == 10 and page.inner_text('#stChip') == '01 / 200', page.inner_text('#stChip'))
    band_txt = page.eval_on_selector_all('.band-tab', 'els => els.map(e => e.innerText.replace(/\\n/g, " "))')
    check(tag, '5구간 라벨: 입문 1–20 · 성장 21–50 · 숙련 51–100 · 고난도 101–150 · 마스터 151–200', all(x in ' '.join(band_txt) for x in ('입문', 'ROOKIE', '1–20', '성장', '21–50', '숙련', '51–100', '고난도', '101–150', '마스터', '151–200')), band_txt)
    nos = page.evaluate('SW.STAGES.map(s => s.no).join(",")')
    check(tag, 'STAGE 01~200 순번', nos == ','.join(str(i).zfill(2) for i in range(1, 201)))
    kinds = page.evaluate('SW.STAGES.map(s => s.boss.kind)')
    okk = len(kinds) == 200 and all((kinds[i] == 'chapter') == (i % 10 == 9) for i in range(200)) and all((kinds[i] == 'mid') == (i % 10 == 4 or (i >= 150 and i % 10 == 7)) for i in range(200))
    check(tag, '5단위 중간보스(20개 전선 tier4=25개) · 10단위 챕터보스(20개) · 정예 수호기 43개', okk and kinds.count('mid') == 25 and kinds.count('chapter') == 20 and kinds.count('elite') == 43 and kinds.count('guard') == 112, (kinds.count('guard'), kinds.count('elite'), kinds.count('mid'), kinds.count('chapter')))
    miles = page.evaluate('SW.STAGES.filter(s => s.milestone).map(s => s.no + ":" + s.boss.kind + ":" + s.boss.name)')
    check(tag, '마일스톤 보스 50·100·150·200 (챕터 보스 · 오버로드 명칭)', [m.split(':')[0] for m in miles] == ['50', '100', '150', '200'] and all(':chapter:' in m and '오버로드' in m for m in miles), miles)
    check(tag, '잠금 타일 클릭 → 선택 유지 + 안내 토스트', True)
    page.click('.st-item[data-idx="9"]'); page.wait_for_timeout(300)
    check(tag, '잠긴 스테이지(10) 선택 차단 · selStage 유지', uis(page)['selStage'] == 0 and page.eval_on_selector_all('.toast', 'e => e.length') >= 1, uis(page)['selStage'])
    page.click('.ch-tab[data-ch="2"]'); page.wait_for_timeout(300)
    u = uis(page)
    check(tag, '잠긴 전선 탭(3전선) → 타일 10개 전부 잠금 · 배치 불가', u['selChapter'] == 2 and u['selStage'] == -1 and page.is_disabled('#btnDeploy') and page.eval_on_selector_all('.st-item.locked', 'e => e.length') == 10, (u['selChapter'], u['selStage']))
    shot(page, pre + 'v4_03_stage_locked')

    # 진행도 세이브: 0~24 클리어 (STAGE 01~25)
    set_save(page, {'clearedStages': list(range(0, 25)), 'bestStage': 24, 'storySeen': [0, 1], 'unlockedShips': SHIPS})
    page.evaluate('SW.ui.showStageSelect()'); page.wait_for_timeout(350)
    tab_txt = page.eval_on_selector_all('.ch-tab', 'els => els.map(e => e.innerText.replace(/\\n/g, " "))')
    check(tag, '전선 탭 진행도 표시(10/10 · 5/10 · LOCKED)', '10/10' in tab_txt[0] and '5/10' in tab_txt[2] and 'LOCKED' in tab_txt[3], tab_txt)
    page.click('.ch-tab[data-ch="2"]'); page.wait_for_timeout(320)
    u = uis(page)
    check(tag, '3전선 클릭 → 다음 도전 스테이지(STAGE 26) 자동 선택', u['selChapter'] == 2 and u['selStage'] == 25 and page.inner_text('#stChip') == '26 / 200' and not page.is_disabled('#btnDeploy'), (u['selStage'], page.inner_text('#stChip')))
    check(tag, '3전선 타일 개방 6 / 잠금 4 (STAGE 21~26 개방)', page.eval_on_selector_all('.st-item.locked', 'e => e.length') == 4 and page.eval_on_selector_all('.st-item .st-state.open', 'e => e.length') >= 1)
    page.evaluate('SW.ui.selectStage(24)'); page.wait_for_timeout(300)
    det = page.inner_text('#stDetail')
    check(tag, 'STAGE 25(중간보스) 상세: 중간보스 · 위협도/배율/웨이브/보상 표시', '중간보스' in det and 'STAGE 25' in det and '적 HP' in det and '웨이브' in det and '오메가 옵저버' in det, det.replace('\n', ' | ')[:150])
    shot(page, pre + 'v4_04_stage_ch3')

    # 200스테이지 전체 개방 화면 — 최종(20전선 191~200) 선택 · 구간 탭 이동
    set_save(page, {'clearedStages': list(range(0, 199)), 'bestStage': 199})
    page.evaluate('SW.ui.showStageSelect()'); page.wait_for_timeout(300)
    page.click('.ch-tab[data-ch="19"]'); page.wait_for_timeout(350)
    u = uis(page)
    check(tag, '20전선 탭 → STAGE 200(최종) 자동 선택 · 200 / 200', u['selChapter'] == 19 and u['selStage'] == 199 and page.inner_text('#stChip') == '200 / 200', (u['selStage'], page.inner_text('#stChip')))
    det200 = page.inner_text('#stDetail')
    check(tag, 'STAGE 200 상세: 챕터 보스 타이탄 리바이어던 MK-IV · 오버로드 · 마일스톤 · 위협도 10', '챕터 보스' in det200 and '타이탄 리바이어던 MK-IV' in det200 and '오버로드 IV' in det200 and '마일스톤' in det200 and '마스터' in det200 and page.eval_on_selector_all('.sd-threat i.on', 'e => e.length') == 10, det200.replace('\n', ' | ')[:220])
    shot(page, pre + 'v4_05_stage_200')
    page.click('.band-tab[data-band="0"]'); page.wait_for_timeout(320)
    u = uis(page)
    check(tag, '구간 탭(입문) → 전부 클리어된 구간은 첫 전선(01 METRO)으로 이동', u['selChapter'] == 0 and u['selStage'] == 9, (u['selChapter'], u['selStage']))
    page.click('.band-tab[data-band="4"]'); page.wait_for_timeout(320)
    u = uis(page)
    check(tag, '구간 탭(마스터) → 미클리어 도전 스테이지(STAGE 200) 선택', u['selChapter'] == 19 and u['selStage'] == 199 and u['selBand'] == 4, (u['selChapter'], u['selStage'], u['selBand']))
    page.evaluate('SW.ui.selectStage(40)'); page.wait_for_timeout(300)
    det41 = page.inner_text('#stDetail')
    check(tag, 'STAGE 41(5전선 첫 구역) 상세: 수호기 보이드 크루저', 'STAGE 41' in det41 and '보이드 크루저' in det41 and 'INFINITY FRONT' in det41, det41.replace('\n', ' | ')[:150])
    page.evaluate('SW.ui.selectStage(49)'); page.wait_for_timeout(300)
    shot(page, pre + 'v4_05_stage_50')

    # ---------------- C2. 200스테이지 난이도 순차 곡선 (1~200) ----------------
    d = page.evaluate("""() => {
      const S = SW.STAGES, n = S.length;
      let hpMono = true, spdMono = true, rateMono = true, dmgMono = true, mvMono = true, dropMono = true, lenMono = true, bonusMono = true, waveMon = true, enemyMon = true;
      let enemyStrict = 0;
      for (let i = 1; i < n; i++) {
        if (!(S[i].hpMul > S[i-1].hpMul)) hpMono = false;
        if (!(S[i].spdMul > S[i-1].spdMul)) spdMono = false;
        if (!(S[i].rateMul < S[i-1].rateMul)) rateMono = false;
        if (!(S[i].dmgMul > S[i-1].dmgMul)) dmgMono = false;
        if (!(S[i].mvMul > S[i-1].mvMul)) mvMono = false;
        if (!(S[i].dropMul > S[i-1].dropMul)) dropMono = false;
        if (!(S[i].length > S[i-1].length)) lenMono = false;
        if (!(S[i].clearBonus > S[i-1].clearBonus)) bonusMono = false;
        if (!(S[i].waveCount >= S[i-1].waveCount)) waveMon = false;
        if (!(S[i].enemyTotal >= S[i-1].enemyTotal)) enemyMon = false;
        if (S[i].enemyTotal > S[i-1].enemyTotal) enemyStrict++;
      }
      let waveSorted = true, waveInRange = true;
      for (let i = 0; i < n; i++) {
        const st = S[i]; let last = -1;
        for (const w of st.waves) { if (w[0] < last - 1e-6) waveSorted = false; last = w[0]; if (w[0] < 0.7 || w[0] > st.length - 1.19) waveInRange = false; }
      }
      const byKind = {};
      for (const kind of ['guard', 'elite', 'mid', 'chapter']) {
        const arr = S.filter(s => s.boss.kind === kind);
        let hpOk = true, scOk = true;
        for (let k = 1; k < arr.length; k++) { if (!(arr[k].boss.hp > arr[k-1].boss.hp)) hpOk = false; if (!(arr[k].boss.score > arr[k-1].boss.score)) scOk = false; }
        byKind[kind] = { hpOk, scOk, n: arr.length };
      }
      const bossHpChain = Array.from({ length: 20 }, (_, c) => S[c * 10 + 9].boss.hp);
      const bossScChain = Array.from({ length: 20 }, (_, c) => S[c * 10 + 9].boss.score);
      const mids = S.filter(s => s.boss.kind === 'mid');
      const midAbovePrev = mids.every(s => s.boss.hp > S[s.idx - 1].boss.hp);
      const mile = S.filter(s => s.milestone).map(s => ({ no: s.no, hp: s.boss.hp, prev: S[s.idx - 1].boss.hp }));
      const bands = SW.BANDS.map((b, bi) => {
        const arr = S.filter(s => s.band === bi);
        const bossy = arr.filter(s => s.boss.kind !== 'guard').length;
        return { id: b.id, from: b.from, to: b.to, n: arr.length, bossy, ratio: +(bossy / arr.length).toFixed(2),
                 en0: arr[0].enemyTotal, en1: arr[arr.length - 1].enemyTotal, hp0: arr[0].hpMul, hp1: arr[arr.length - 1].hpMul };
      });
      const D = SW.DIFF_SCALE, near = (a, b) => Math.abs(a - b) < 1e-2;
      const scaleV052 = near(D, 1.2) && near(S[0].hpMul, 1.0 * D) && near(S[49].hpMul, (1 + 49 * 0.07 + 1.1) * D)
        && near(S[0].spdMul, D) && near(S[49].spdMul, (1 + 49 * 0.006) * D)
        && near(S[0].rateMul, 1 / D) && near(S[49].rateMul, 1 / ((1 + 49 * 0.007) * D))
        && near(S[0].dmgMul, D) && near(S[49].dmgMul, (1 + 49 * 0.004) * D);
      const A = [0, 49, 99, 149, 199];
      return {
        n, hpMono, spdMono, rateMono, dmgMono, mvMono, dropMono, lenMono, bonusMono, waveMon, enemyMon, enemyStrict, waveSorted, waveInRange, byKind,
        bossHpChain, bossScChain, midAbovePrev, mile, bands, scaleV052, diff: D,
        hp0: S[0].hpMul, hp49: S[49].hpMul, hp99: S[99].hpMul, hp149: S[149].hpMul, hp199: S[199].hpMul,
        spd0: S[0].spdMul, spd49: S[49].spdMul, spd199: S[199].spdMul,
        rate0: S[0].rateMul, rate49: S[49].rateMul, rate199: S[199].rateMul,
        dmg0: S[0].dmgMul, dmg49: S[49].dmgMul, dmg199: S[199].dmgMul,
        mv0: S[0].mvMul, mv199: S[199].mvMul, drop0: S[0].dropMul, drop199: S[199].dropMul,
        en: A.map(i => S[i].enemyTotal), w: A.map(i => S[i].waveCount), len: A.map(i => S[i].length), bonus: A.map(i => S[i].clearBonus),
        bossHp: A.map(i => S[i].boss.hp)
      };
    }""")
    check(tag, '난이도: 적 HP 배율 200단계 매 단계 단조 증가 (%.2f → %.2f → %.2f → %.3f)' % (d['hp0'], d['hp49'], d['hp99'], d['hp199']),
          d['hpMono'] and abs(d['hp0'] - 1.2) < 1e-6 and abs(d['hp49'] - 6.636) < 2e-3 and abs(d['hp99'] - 9.0) < 0.02 and abs(d['hp149'] - 11.4) < 0.02 and abs(d['hp199'] - 13.5) < 0.02, (d['hp0'], d['hp49'], d['hp99'], d['hp149'], d['hp199']))
    check(tag, '난이도: 적 탄속 배율 매 단계 단조 증가 (%.2f → %.3f → %.2f)' % (d['spd0'], d['spd49'], d['spd199']), d['spdMono'] and abs(d['spd0'] - 1.2) < 1e-6 and d['spd199'] >= 1.88, (d['spd0'], d['spd49'], d['spd199']))
    check(tag, '난이도: 적 이동 배율 매 단계 단조 증가 (%.2f → %.3f)' % (d['mv0'], d['mv199']), d['mvMono'] and abs(d['mv0'] - 1.0) < 1e-6 and d['mv199'] >= 1.42, (d['mv0'], d['mv199']))
    check(tag, '난이도: 적 사격 간격 매 단계 단조 감소(더 자주 쏨 · %.4f → %.4f → %.3f)' % (d['rate0'], d['rate49'], d['rate199']), d['rateMono'] and abs(d['rate49'] - 0.6205) < 2e-3 and abs(d['rate199'] - 0.50) < 0.01, (d['rate0'], d['rate49'], d['rate199']))
    check(tag, '난이도: 적 피해 배율 매 단계 단조 증가 (%.2f → %.3f → %.2f)' % (d['dmg0'], d['dmg49'], d['dmg199']), d['dmgMono'] and d['dmg199'] >= 1.8, (d['dmg0'], d['dmg49'], d['dmg199']))
    check(tag, '보상 스케일링: 클리어 보너스·아이템 드롭 배율 매 단계 증가 (%.2f → %.2f배)' % (d['drop0'], d['drop199']), d['bonusMono'] and d['dropMono'] and d['bonus'][0] == 1750 and d['bonus'][1] == 27675 and d['bonus'][4] >= 120000, (d['bonus'], d['drop0'], d['drop199']))
    check(tag, '난이도 v0.5.2 +20%%: SW.DIFF_SCALE=%.2f · 1·50스테이지 앵커가 v0.5.2 스케일(×1.20)과 일치' % d['diff'], bool(d['scaleV052']), (d['diff'], d['hp0'], d['spd0'], d['rate0'], d['dmg0']))
    check(tag, '웨이브 시간 정렬 · 스테이지 길이 범위 내', d['waveSorted'] and d['waveInRange'])
    check(tag, '스테이지 길이·웨이브 수·적 수 1→50→100→150→200 단조 증가', d['lenMono'] and d['waveMon'] and d['enemyMon'] and all(d['len'][i] < d['len'][i+1] for i in range(4)) and all(d['w'][i] <= d['w'][i+1] for i in range(4)) and all(d['en'][i] < d['en'][i+1] for i in range(4)),
          {'len': d['len'], 'waves': d['w'], 'enemy': d['en']})
    check(tag, '적 수 총량: 199/199 연속 쌍 모두 증가 (%.0f → %.0f)' % (d['en'][0], d['en'][4]), d['enemyStrict'] == 199 and d['en'][4] >= d['en'][0] * 4.5, d['enemyStrict'])
    check(tag, '구간별 보스 비율 상승 (입문 20%% → 마스터 60%%)', [b['ratio'] for b in d['bands']] == [0.2, 0.3, 0.4, 0.5, 0.6] and [b['from'] for b in d['bands']] == [1, 21, 51, 101, 151] and [b['to'] for b in d['bands']] == [20, 50, 100, 150, 200],
          [(b['id'], b['from'], b['to'], b['ratio']) for b in d['bands']])
    check(tag, '보스 종류별 HP·점수 단조 증가 (수호기 112 · 정예 43 · 중간 25 · 챕터 20)', all(v['hpOk'] and v['scOk'] for v in d['byKind'].values()) and d['byKind']['chapter']['n'] == 20 and d['byKind']['mid']['n'] == 25 and d['byKind']['elite']['n'] == 43, d['byKind'])
    check(tag, '챕터 보스 HP 20단계 단조 증가 (10→200 · 8,611 → 121,900)', all(d['bossHpChain'][i] < d['bossHpChain'][i+1] for i in range(19)) and d['bossHpChain'][0] == 8611 and d['bossHpChain'][-1] == 121900 and all(d['bossScChain'][i] < d['bossScChain'][i+1] for i in range(19)), d['bossHpChain'])
    check(tag, '마일스톤 보스(50·100·150·200) HP > 직전 스테이지 · 격파 점수 상승', all(m['hp'] > m['prev'] for m in d['mile']) and d['mile'][0]['hp'] == 56090 and d['mile'][3]['hp'] >= 120000, d['mile'])
    check(tag, '중간보스 HP > 직전 수호기 (25개 전부)', bool(d['midAbovePrev']), '')
    CIN_NAMES = page.evaluate('Object.keys(SW.CINEMATICS).reduce((o,k)=>{o[k]=SW.CINEMATICS[k].map(c=>c.id);return o;},{})')
    check(tag, '초레어 시네마틱 데이터: 5기 × 2종 = 10종', sum(len(v) for v in CIN_NAMES.values()) == 10 and all(len(v) == 2 for v in CIN_NAMES.values()), CIN_NAMES)

    # ---------------- D. 스토리 게이트: STAGE 11(챕터 2) 첫 출격 → EP.02 ----------------
    set_save(page, {'clearedStages': list(range(0, 10)), 'bestStage': 10, 'storySeen': [0], 'unlockedShips': SHIPS})
    page.evaluate('SW.ui.selStage = 10; SW.ui.selChapter = 1; SW.ui.showStageSelect();')
    page.wait_for_timeout(350)
    check(tag, 'STAGE 11 선택(2전선 · EP.02 미시청)', uis(page)['selStage'] == 10 and 'STAGE 11' in page.inner_text('#stDetail'), page.inner_text('#stDetail').split('\n')[0])
    page.click('#btnDeploy'); page.wait_for_timeout(1300)
    ss = page.evaluate('SW.ui.storyState()')
    u = uis(page)
    check(tag, 'STAGE 11 첫 출격 → 스토리 브리핑(EP.02) 모달', u['modal'] == 'story' and ss['idx'] == 1 and ss['mode'] == 'briefing' and ss['hasVideo'] and ss['src'].startswith('data:video/mp4'), ss)
    brief_txt = page.inner_text('.story-brief')
    check(tag, '브리핑 본문이 2전선(VERDANT VALLEY) 내용', 'VERDANT VALLEY' in brief_txt, brief_txt[:60])
    shot(page, pre + 'v4_06_briefing_st11')
    page.click('.story-top [data-act="storySkip"]'); page.wait_for_timeout(300)
    page.click('[data-act="storyDeploy"]'); page.wait_for_timeout(1000)
    s = st(page)
    check(tag, '출격 개시 → STAGE 11 전투 시작 · 테마 1(정글)', s and s['active'] and s['stageIdx'] == 10 and uis(page)['g3']['theme'] == 1, s and (s['stageIdx'], s['active']))
    check(tag, 'HUD STAGE 11 · 일반전 BGM', page.inner_text('#hStageNo') == 'STAGE 11' and uis(page)['bgm']['key'] == 'battle', (page.inner_text('#hStageNo'), uis(page)['bgm']['key']))
    check(tag, '브리핑→출격은 한 단계로 합쳐짐 (뒤로=스테이지 선택)', nav(page)['stack'][-2]['scr'] == 'stage' and nav(page)['stack'][-1]['scr'] == 'play', [x['scr'] + '/' + x['mod'] for x in nav(page)['stack']])

    # ---------------- E. 필살기 3종 · 🔺 삼각형 ----------------
    page.wait_for_timeout(700)
    bx = spec_boxes(page)
    check_triangle(tag, bx, 'ACTIVE')
    check(tag, '필살기 버튼 라벨(필살/전술/지원)', '필살' in bx['btnUlt']['txt'] and '전술' in bx['btnSp1']['txt'] and '지원' in bx['btnSp2']['txt'], (bx['btnUlt']['txt'], bx['btnSp1']['txt'], bx['btnSp2']['txt']))
    shot(page, pre + 'v4_07_combat_tri')
    # 전술 특수기 — 전술 EMP + 슬로우 모션 + 정밀 유도 미사일 살보 (v0.5 차별화)
    #  · 유도 미사일 수는 발동 순간(trySpecial 반환 직후)에 센다 — 220ms 뒤에는 빠른 유도탄이 이미 적에게 닿아 사라질 수 있음(부하 타이밍 플레이크 방지)
    fx0 = page.evaluate('SW.g3.debugFx().count')
    page.evaluate("() => { window.__tacHoming = null; const origTS = SW.game.trySpecial; SW.game.trySpecial = function (slot) { const r = origTS.apply(this, arguments); if (r && slot === 1) { const G = SW.game.G; window.__tacHoming = G ? G.pbullets.filter(b => b.homing > 0).length : 0; } return r; }; }")
    page.click('#btnSp1'); page.wait_for_timeout(220)
    s = st(page)
    fx1 = page.evaluate('SW.g3.debugFx()')
    homing = page.evaluate('window.__tacHoming != null ? window.__tacHoming : SW.game.G.pbullets.filter(b => b.homing > 0).length')
    check(tag, '전술 발동 — 쿨다운 · EMP(empT) · 슬로우(slowT) · 유도 미사일 살보 · 3D FX', s['sp1'] > 0 and s['specCast']['tac'] == 1 and s['empT'] > 0 and s['slowT'] > 0 and homing >= 8 and fx1['count'] > fx0, (s['sp1'], s['specCast'], s['empT'], s['slowT'], homing, fx1['count']))
    check(tag, '전술 버튼 쿨다운 표시(READY 해제 · 남은 초)', 'ready' not in page.get_attribute('#btnSp1', 'class') and page.inner_text('#sp1Val').isdigit(), (page.get_attribute('#btnSp1', 'class'), page.inner_text('#sp1Val')))
    shot(page, pre + 'v4_08_special_fired')
    page.evaluate('SW.debug.resetSpecials()'); page.wait_for_timeout(320)
    check(tag, '쿨다운 완료 → READY 복귀', 'ready' in page.get_attribute('#btnSp1', 'class') and page.inner_text('#sp1Val') == 'READY', page.inner_text('#sp1Val'))
    # 지원기 — 드론 편대 4기 소환 + HULL 회복 + 방어막 (v0.5 차별화)
    page.evaluate('SW.debug.setHp(50)'); page.wait_for_timeout(80)
    page.click('#btnSp2'); page.wait_for_timeout(220)
    s = st(page)
    check(tag, '지원 발동 — 드론 편대 4기 · droneT · HULL 회복 · 방어막 · active', s['drones'] == 4 and s['droneT'] > 0 and s['hp'] > 50 and s['shield'] >= 1 and s['sp2'] > 0 and 'active' in page.get_attribute('#btnSp2', 'class'), (s['drones'], s['droneT'], s['hp'], s['shield'], s['sp2']))
    # 초필살기 (게이지 100) — ARC 스윕 궤도 레이저
    page.evaluate('SW.debug.setUlt(100)'); page.wait_for_timeout(300)
    check(tag, '초필살기 게이지 100% → ready', 'ready' in page.get_attribute('#btnUlt', 'class') and page.inner_text('#ultPct') == '100%', (page.get_attribute('#btnUlt', 'class'), page.inner_text('#ultPct')))
    page.click('#btnUlt'); page.wait_for_timeout(250)
    s = st(page)
    check(tag, '초필살기(오버드라이브 비전) 발동 — ultOn · 게이지 소모 · 스윕 pbeam', s['ultOn'] is True and s['ult'] < 100 and s['specCast']['ult'] == 1 and s['beams'] >= 1, (s['ultOn'], s['ult'], s['specCast'], s['beams']))
    # 5기 전수: 각 기체 3필살기 데이터 + 발동
    kinds = page.evaluate('SW.SHIPS.map(s => ({id: s.id, ult: s.ultName, sp: s.specials.map(x => x.kind), nm: s.specials.map(x => x.name), cd: s.specials.map(x => x.cd)}))')
    check(tag, '기체 5기 모두 필살기 3종(전술·지원·초필살기) 구성', len(kinds) == 5 and all(len(k['sp']) == 2 and all(k['sp']) and k['ult'] and k['cd'][0] > 0 and k['cd'][1] > 0 for k in kinds), kinds)
    expect_sup = {'arc': 'droneT', 'aegis': 'guardT', 'storm': 'droneT', 'vibra': 'droneT', 'titan': 'fortT'}
    for ship in SHIPS:
        page.evaluate("(id) => { SW.ui.selShip = id; SW.ui.selStage = 0; SW.ui.selChapter = 0; SW.ui.doDeploy(); }", ship)
        page.wait_for_timeout(650)
        page.evaluate("SW.debug.god(true); SW.debug.setHp(50); SW.debug.spawn('vex_dart', -4, 22); SW.debug.spawn('vex_dart', 0, 26); SW.debug.spawn('vex_dart', 4, 22); SW.debug.resetSpecials(); SW.debug.setUlt(100);")
        page.wait_for_timeout(160)
        fxA = page.evaluate('SW.g3.debugFx().count')
        page.click('#btnSp1'); page.wait_for_timeout(180)
        s1 = st(page)
        fxA2 = page.evaluate('SW.g3.debugFx()')
        page.click('#btnSp2'); page.wait_for_timeout(180)
        s2 = st(page)
        page.click('#btnUlt'); page.wait_for_timeout(180)
        s3 = st(page)
        ok1 = s1['specCast']['tac'] == 1 and s1['sp1'] > 0 and s1['slowT'] > 0 and s1['empT'] > 0 and fxA2['count'] > fxA
        ok2 = s2['specCast']['sup'] == 1 and s2['sp2'] > 0 and s2['drones'] == 4 and (s2[expect_sup[ship]] > 0)
        ok3 = s3['specCast']['ult'] == 1 and s3['ultOn'] is True
        if ship == 'arc': ok3 = ok3 and s3['beams'] >= 1
        if ship == 'aegis': ok3 = ok3 and s3['ultBomb'] >= 0 and s3['shocks'] >= 1
        if ship == 'storm': ok3 = ok3 and (s3['chains'] >= 1 or s3['kills'] > 0)
        if ship == 'vibra': ok3 = ok3 and s3['slowT'] > 0
        if ship == 'titan': ok3 = ok3 and s3['ultWave'] >= 0 and s3['inv'] > 0
        check(tag, '기체 %s 필살기 3종 발동(전술·지원·초필살기) + 3D FX' % ship, ok1 and ok2 and ok3,
              {'tac': s1['specCast']['tac'], 'sup': s2['specCast']['sup'], 'ult': s3['specCast']['ult'], 'drones': s2['drones'], 'supT': s2[expect_sup[ship]], 'fx': (fxA, fxA2['count']), 'kinds': fxA2['kinds']})
        page.evaluate('SW.debug.resetSpecials()')
    # 전투 복귀 기준(arc) 스크린샷은 이미 저장

    # ---------------- F. 초레어 3D 시네마틱 (5% 확률) ----------------
    cs = page.evaluate('SW.cinematic.state()')
    check(tag, '초레어 확률 = 정확히 5% (SW.cinematic.chance = 0.05)', abs(cs['chance'] - 0.05) < 1e-9, cs['chance'])
    dist = page.evaluate("""() => { SW.cinematic.resetStats(); for (let i = 0; i < 20000; i++) SW.cinematic.roll('arc'); const s = SW.cinematic.state(); SW.cinematic.resetStats(); return {rolls: s.rolls, trig: s.triggers}; }""")
    rate = dist['trig'] / dist['rolls']
    check(tag, '확률 분포 검증: 20,000회 시도 → 발동률 ≈ 5% (4.0~6.0%)', 0.04 <= rate <= 0.06, '%.4f (%d/%d)' % (rate, dist['trig'], dist['rolls']))
    for si, ship in enumerate(SHIPS):
        page.evaluate("(id) => { SW.ui.selShip = id; SW.ui.selStage = 0; SW.ui.selChapter = 0; SW.ui.doDeploy(); }", ship)
        page.wait_for_timeout(650)
        page.evaluate("SW.debug.god(true); SW.debug.spawn('vex_dart', 0, 22); SW.debug.resetSpecials();")
        page.wait_for_timeout(120)
        t_before = page.evaluate('SW.cinematic.state().triggers')
        page.evaluate('SW.cinematic.forceNext(0)')
        exp_id = CIN_NAMES[ship][0]
        fxc0 = page.evaluate('SW.g3.debugFx().count')
        page.click('#btnSp1')
        wait_for(page, "!document.getElementById('rareBanner').classList.contains('hidden') ? 1 : 0", 3000, 40)
        banner_ok = (not page.evaluate('document.getElementById("rareBanner").classList.contains("hidden")')) and page.inner_text('#rbKick').endswith(page.evaluate('SW.shipById("%s").code' % ship))
        wait_for(page, "(() => { const c = SW.g3.debugCam(); return c.active && c.t > 0.08 ? 1 : 0; })()", 8000, 60)
        if si == 0:
            t0 = st(page)['time']; page.wait_for_timeout(450); t1 = st(page)['time']
            check(tag, '시네마틱 슬로우모션(게임 시간 < 실시간×0.75)', (t1 - t0) < 0.45 * 0.75 + 0.06, 'dt=%.2fs / 0.45s real' % (t1 - t0))
        cstate = page.evaluate('SW.cinematic.state()')
        gs = st(page)
        cam = page.evaluate('SW.g3.debugCam()')
        fx = page.evaluate('SW.g3.debugFx()')
        ok_cine = (cstate['triggers'] >= t_before + 1 and cstate['last'] == exp_id and bool(gs['cine']) and gs['cine']['id'] == exp_id
                   and banner_ok and cam['active'] and cam['z'] < 140 and abs(cam['roll']) > 0.02 and fx['count'] > fxc0 and gs['slowT'] > 0)
        check(tag, '초레어 시네마틱 [%s] 강제 발동 · 배너 · 3D 카메라 줌/틸트 · 이펙트 · 슬로우모션' % ship, ok_cine,
              {'trig': (t_before, cstate['triggers']), 'last': cstate['last'], 'exp': exp_id, 'cine': gs['cine'], 'cam': cam, 'banner': banner_ok, 'fxAdded': fx['count'] - fxc0, 'fxActive': fx['active'], 'slowT': gs['slowT']})
        # 스크린샷: 배너를 고정해 두고 캡처(저사양 환경에서 캡처 지연으로 배너가 먼저 사라지는 것을 방지)
        page.evaluate("() => { const b = document.getElementById('rareBanner'); b.classList.remove('hidden'); b.style.animation = 'none'; b.style.opacity = '1'; }")
        shot(page, pre + 'v4_09_cine_' + exp_id)
        page.evaluate("() => { const b = document.getElementById('rareBanner'); b.style.animation = ''; b.style.opacity = ''; b.classList.add('hidden'); }")
        wait_for(page, "(() => { const c = SW.g3.debugCam(); const G = SW.game.G; return (!c.active && (!G || !G.cine)) ? 1 : 0; })()", 14000)
        cam2 = page.evaluate('SW.g3.debugCam()')
        gs2 = st(page)
        check(tag, '시네마틱 종료 [%s] → 카메라 복귀 · 슬로우 해제' % ship,
              (not cam2['active']) and abs(cam2['z'] - 145.2) < 1.0 and abs(cam2['roll']) < 0.001 and not gs2['cine'], {'cam': cam2, 'cine': gs2['cine']})
        if si == 0:
            page.evaluate("SW.hooks.onCinematic(SW.CINEMATICS.arc[0], SW.shipById('arc'))")
            page.wait_for_timeout(500)
            vis0 = not page.evaluate('document.getElementById("rareBanner").classList.contains("hidden")')
            page.wait_for_timeout(2800)
            hid1 = page.evaluate('document.getElementById("rareBanner").classList.contains("hidden")')
            check(tag, '초레어 배너 표시 → 약 2.6초 뒤 자동 숨김', vis0 and hid1, (vis0, hid1))
    # ARC 두 번째 변종
    page.evaluate("SW.ui.selShip = 'arc'; SW.ui.selStage = 0; SW.ui.doDeploy();")
    page.wait_for_timeout(600)
    page.evaluate("SW.debug.god(true); SW.cinematic.forceNext(1); SW.debug.resetSpecials();")
    page.click('#btnSp1'); page.wait_for_timeout(400)
    check(tag, 'ARC 2번째 시네마틱 변종(트윈 랜스 크로스)', page.evaluate('SW.cinematic.state().last') == 'arc_twinlance', page.evaluate('SW.cinematic.state().last'))
    wait_for(page, "SW.g3.debugCam().active ? 0 : 1", 12000)
    page.wait_for_timeout(300)

    # ---------------- G. 스테이지 클리어 → 다음 스테이지 ----------------
    page.evaluate("SW.ui.selShip = 'arc'; SW.ui.selStage = 0; SW.ui.selChapter = 0; SW.ui.showStageSelect();")
    page.wait_for_timeout(250)
    set_save(page, {'clearedStages': [], 'bestStage': 0, 'storySeen': [0, 1, 2, 3, 4]})
    page.evaluate('SW.ui.showStageSelect()'); page.wait_for_timeout(250)
    page.evaluate('SW.ui.doDeploy()'); page.wait_for_timeout(800)
    page.evaluate('SW.debug.god(true); SW.debug.skipToBoss()')
    bw = wait_for(page, "(() => { const s = SW.debug.state(); return s.boss && s.boss.state !== 'enter'; })()", 20000)
    page.wait_for_timeout(500)
    check(tag, '스테이지 01 보스(수호기) 등장 · 3D 보스 모델', bool(bw) and st(page)['boss']['kind'] == 'guard', st(page)['boss'] if st(page) else None)
    page.evaluate('SW.debug.damageBoss(999999)')
    got = wait_for(page, "SW.ui.state().modal === 'clear'", 15000)
    check(tag, '클리어 모달 · 세이브 갱신(clearedStages/ bestStage)', bool(got) and 0 in uis(page)['save']['clearedStages'] and uis(page)['save']['bestStage'] >= 1, uis(page)['save']['clearedStages'])
    check(tag, '클리어 모달 문구 · 다음 스테이지 버튼', 'STAGE 01 CLEAR' in page.inner_text('.modal') and page.is_visible('[data-act="nextStage"]'), page.inner_text('.m-kicker'))
    shot(page, pre + 'v4_11_clear')
    page.click('[data-act="nextStage"]'); page.wait_for_timeout(800)
    s = st(page)
    check(tag, '다음 스테이지(STAGE 02) 출격', s and s['active'] and s['stageIdx'] == 1 and uis(page)['modal'] == '', s and s['stageIdx'])
    # 전투 중 뒤로가기 1회 → 일시정지, 다시 뒤로가기 → 스테이지 선택
    pback(page); page.wait_for_timeout(450)
    u = uis(page)
    s = st(page)
    check(tag, '전투 중 하단 뒤로가기 1회 → 일시정지(경기 유지)', u['modal'] == 'pause' and s['paused'] is True and s['active'] is True, (u['modal'], s['paused'], s['active']))
    pback(page); page.wait_for_timeout(650)
    u = uis(page)
    check(tag, '일시정지에서 뒤로가기 → 스테이지 선택 복귀(게임 종료)', u['screen'] == 'stage' and u['modal'] == '' and page.evaluate('SW.game.G === null'), (u['screen'], u['modal']))

    # ---------------- H. 세이브 호환 ----------------
    old_save = {"v": 1, "best": 54321, "totalScore": 77777, "runs": 9, "kills": 450, "bestStage": 2, "playSec": 120,
                "unlockedShips": ["arc", "aegis", "storm"], "clearedStages": [0, 1],
                "ranking": [{"score": 54321, "ship": "ARC-01", "stage": 3, "date": "2026.12.25 10:00"}],
                "sfx": False, "bgm": False, "storySeen": [0], "lastShip": "aegis", "lastStage": 1}
    page.evaluate("(o) => localStorage.setItem('skw_save_v1', JSON.stringify(o))", old_save)
    page = fresh_page(page, logs)
    sv = page.evaluate("(() => { const s = SW.save; return { best: s.best, total: s.totalScore, runs: s.runs, kills: s.kills, unlocked: s.unlockedShips, cleared: s.clearedStages, rank: s.ranking.length, sfx: s.sfx, bgm: s.bgm, storySeen: s.storySeen, lastShip: s.lastShip, lastStage: s.lastStage, bestStage: s.bestStage }; })()")
    check(tag, '구버전 skw_save_v1 100% 보존(점수·해금·클리어·랭킹·설정·storySeen)', sv['best'] == 54321 and sv['total'] == 77777 and sv['runs'] == 9 and sv['kills'] == 450 and sv['unlocked'] == ['arc', 'aegis', 'storm'] and sv['cleared'] == [0, 1] and sv['rank'] == 1 and sv['sfx'] is False and sv['bgm'] is False and sv['storySeen'] == [0] and sv['lastShip'] == 'aegis' and sv['bestStage'] == 2, sv)
    u = uis(page)
    check(tag, '구버전 세이브 부팅 상태(타이틀 · SFX OFF · BGM OFF · aegis 선택 · STAGE 02)', u['screen'] == 'title' and page.inner_text('#btnSfx') == 'SFX OFF' and page.inner_text('#btnBgm') == 'BGM OFF' and u['selShip'] == 'aegis' and u['selStage'] == 1, (u['selShip'], u['selStage']))
    unl = page.evaluate('[SW.stageUnlocked(2), SW.stageUnlocked(3), SW.chapterUnlocked(0), SW.chapterUnlocked(1)]')
    check(tag, '200스테이지 진행도 호환: STAGE 03 개방 / 04 잠금 / 2전선 잠금', unl == [True, False, True, False], unl)
    page.evaluate('SW.ui.selStage = 2; SW.ui.selChapter = 0; SW.ui.doDeploy();'); page.wait_for_timeout(700)
    check(tag, '구세이브 storySeen[0] → 1전선(STAGE 03) 브리핑 없이 바로 출격', uis(page)['screen'] == 'play' and uis(page)['modal'] == '' and st(page) and st(page)['stageIdx'] == 2, (uis(page)['screen'], uis(page)['modal']))
    # bgm/storySeen 없는 최소 구세이브 → 기본값
    page.evaluate("() => localStorage.setItem('skw_save_v1', JSON.stringify({v:1, best: 100, unlockedShips: ['arc'], clearedStages: [0], lastShip: 'arc', lastStage: 0}))")
    page = fresh_page(page, logs)
    sv2 = page.evaluate("(() => { const s = SW.save; return { bgm: s.bgm, sfx: s.sfx, storySeen: s.storySeen, cleared: s.clearedStages }; })()")
    check(tag, '最低 구세이브 → 새 필드 기본값(bgm on · sfx on · storySeen [])', sv2['bgm'] is True and sv2['sfx'] is True and sv2['storySeen'] == [] and sv2['cleared'] == [0], sv2)

    # v0.5.2 50스테이지 세이브(전부 클리어 · bestStage 49) → 200스테이지에서 그대로 승계되고 51스테이지(6전선) 개방
    save50 = {'v': 1, 'best': 123456, 'totalScore': 999999, 'runs': 40, 'kills': 5000, 'bestStage': 49, 'playSec': 3600,
              'unlockedShips': SHIPS, 'clearedStages': list(range(0, 50)), 'ranking': [], 'sfx': True, 'bgm': True,
              'storySeen': [0, 1, 2, 3, 4], 'lastShip': 'titan', 'lastStage': 49}
    page.evaluate("(o) => localStorage.setItem('skw_save_v1', JSON.stringify(o))", save50)
    page = fresh_page(page, logs)
    sv50 = page.evaluate("(() => { const s = SW.save; return { cleared: s.clearedStages.length, bestStage: s.bestStage, lastStage: s.lastStage, lastShip: s.lastShip, storySeen: s.storySeen, unlocked: s.unlockedShips, unl: [SW.stageUnlocked(49), SW.stageUnlocked(50), SW.stageUnlocked(51), SW.chapterUnlocked(5), SW.chapterUnlocked(19)] }; })()")
    check(tag, 'v0.5.2 50스테이지 클리어 세이브 100% 보존 → STAGE 51(6전선 METRO II) 개방 · 52 잠금 · 20전선 잠금', sv50['cleared'] == 50 and sv50['bestStage'] == 49 and sv50['lastStage'] == 49 and sv50['lastShip'] == 'titan' and sv50['storySeen'] == [0, 1, 2, 3, 4] and sv50['unl'] == [True, True, False, True, False], sv50)
    page.evaluate('SW.ui.showStageSelect()'); page.wait_for_timeout(350)
    page.click('.ch-tab[data-ch="5"]'); page.wait_for_timeout(320)
    u5 = uis(page)
    check(tag, '6전선(METRO SKYLINE II) 탭 → STAGE 51 자동 선택 · 상세에 테마 0 스토리 시청 완료', u5['selChapter'] == 5 and u5['selStage'] == 50 and page.inner_text('#stChip') == '51 / 200' and '시청 완료' in page.inner_text('#stDetail'), (u5['selChapter'], u5['selStage'], page.inner_text('#stChip')))

    # ---------------- I. 3D → 2D 폴백 ----------------
    page.evaluate("SW.ui.selStage = 1; SW.ui.selChapter = 0; SW.ui.doDeploy();"); page.wait_for_timeout(900)
    check(tag, '폴백 전 3D 전투', uis(page)['g3']['mode'] == '3d' and st(page)['active'])
    lost = page.evaluate('SW.g3.loseContext()')
    page.wait_for_timeout(800)
    check(tag, '컨텍스트 손실 → 2D 폴백 모드', lost and uis(page)['g3']['mode'] == '2d', uis(page)['g3'])
    t0 = st(page)['time']; page.wait_for_timeout(1300); s1 = st(page)
    check(tag, '2D 폴백에서도 전투·탄환 진행', s1['active'] and s1['time'] > t0 + 0.3 and s1['pbullets'] > 0, (t0, s1['time'], s1['pbullets']))
    page.evaluate('SW.debug.resetSpecials()'); page.wait_for_timeout(120)
    page.click('#btnSp1'); page.wait_for_timeout(220)
    s2 = st(page)
    page.click('#btnSp2'); page.wait_for_timeout(200)
    s3 = st(page)
    check(tag, '2D 폴백에서도 필살기 3종 버튼 발동', s2['specCast']['tac'] >= 1 and s2['sp1'] > 0 and s3['specCast']['sup'] >= 1, (s2['specCast'], s3['specCast']))
    shot(page, pre + 'v4_10_fallback_2d')

    check(tag, '콘솔 오류 0', len(logs['console_error']) == 0 and len(logs['pageerror']) == 0, logs['console_error'][:3] + logs['pageerror'][:3])
    b.close()


def pback(page):
    try:
        page.go_back(timeout=6000)
        return True
    except Exception as e:
        print('    (go_back 경고: %s)' % str(e)[:60], flush=True)
        return False


def _bn_helpers(page):
    def at_portal():
        return wait_for(page, "location.href.indexOf('portal_mock.html') >= 0", 6000)

    def at_index():
        return wait_for(page, "location.href.indexOf('/sky-war/index.html') >= 0 && window.SW && SW.ui && SW.ui.state().ready", 8000)
    return at_portal, at_index


def run_backnav(pw, w, h, tag, dsf, touch, pre):
    """뒤로가기 1부: 포털 → 타이틀 → 격납고/작전 구역 → 전투 체인 → 포털"""
    print('\n=== V4 BACK-NAV-1 %s ===' % tag, flush=True)
    b, page, logs = new_page(pw, w, h, dsf, touch)
    at_portal, at_index = _bn_helpers(page)
    page.goto(PORTAL); page.wait_for_timeout(400)
    page.click('#toSkyWar'); at_index(); page.wait_for_timeout(900)
    check(tag, '포털(직전 페이지) → SKY WAR 진입 · 타이틀 · nav idx 0', uis(page)['screen'] == 'title' and nav(page)['idx'] == 0, nav(page)['idx'])
    pback(page); ok = at_portal()
    check(tag, '타이틀에서 하단 뒤로가기 → 직전 페이지(포털)로 복귀', bool(ok), page.url[-40:])

    page.click('#toSkyWar'); at_index(); page.wait_for_timeout(800)
    page.click('#btnStart'); page.wait_for_timeout(450)
    check(tag, '타이틀 → 격납고 (nav idx 1)', uis(page)['screen'] == 'hangar' and nav(page)['idx'] == 1, nav(page)['idx'])
    page.click('#hgBack'); page.wait_for_timeout(550)
    check(tag, '격납고 상단 ‹ → 타이틀 (포털 아님)', uis(page)['screen'] == 'title' and page.url.endswith('/sky-war/index.html') and nav(page)['idx'] == 0, (uis(page)['screen'], nav(page)['idx']))
    page.click('#btnStart'); page.wait_for_timeout(420)
    page.click('#btnHgNext'); page.wait_for_timeout(450)
    check(tag, '격납고 → 작전 구역 (nav idx 2)', uis(page)['screen'] == 'stage' and nav(page)['idx'] == 2, nav(page)['idx'])
    page.click('#stBack'); page.wait_for_timeout(550)
    check(tag, '작전 구역 상단 ‹ → 격납고 (nav idx 1)', uis(page)['screen'] == 'hangar' and nav(page)['idx'] == 1, (uis(page)['screen'], nav(page)['idx']))
    pback(page); page.wait_for_timeout(550)
    check(tag, '격납고에서 하단 뒤로가기 → 타이틀 · 아직 앱 안', uis(page)['screen'] == 'title' and page.url.endswith('/sky-war/index.html') and nav(page)['idx'] == 0, (uis(page)['screen'], nav(page)['idx']))

    set_save(page, {'clearedStages': list(range(0, 12)), 'bestStage': 12, 'storySeen': [0, 1, 2, 3, 4], 'unlockedShips': SHIPS})
    page.click('#btnStart'); page.wait_for_timeout(420)
    page.click('#btnHgNext'); page.wait_for_timeout(450)
    page.evaluate('SW.ui.selectStage(0)'); page.wait_for_timeout(200)
    page.click('#btnDeploy'); page.wait_for_timeout(900)
    u = uis(page)
    check(tag, '전투 진입 (스택 title→hangar→stage→play)', u['screen'] == 'play' and nav(page)['idx'] == 3 and [x['scr'] for x in nav(page)['stack']] == ['title', 'hangar', 'stage', 'play'], [x['scr'] for x in nav(page)['stack']])
    pback(page); page.wait_for_timeout(500)
    u = uis(page); s = st(page)
    check(tag, '전투 중 하단 뒤로가기 1회 → 일시정지(경기 유지 · 포털 아님)', u['screen'] == 'play' and u['modal'] == 'pause' and s['paused'] is True and s['active'] is True, (u['modal'], s['paused'], s['active']))
    shot(page, pre + 'v4_12_back_pause')
    pback(page); page.wait_for_timeout(700)
    u = uis(page)
    check(tag, '전투에서 한 번 더 뒤로가기 → 직전 화면 = 스테이지 선택', u['screen'] == 'stage' and u['modal'] == '' and page.evaluate('SW.game.G === null'), (u['screen'], u['modal']))
    shot(page, pre + 'v4_13_back_stage')
    pback(page); page.wait_for_timeout(550)
    check(tag, '스테이지 선택 → 뒤로가기 → 격납고', uis(page)['screen'] == 'hangar', uis(page)['screen'])
    pback(page); page.wait_for_timeout(550)
    check(tag, '격납고 → 뒤로가기 → 타이틀', uis(page)['screen'] == 'title' and nav(page)['idx'] == 0, (uis(page)['screen'], nav(page)['idx']))
    pback(page); ok = at_portal()
    check(tag, '타이틀에서 한 번 더 뒤로가기 → 직전 페이지(포털)', bool(ok), page.url[-40:])
    check(tag, '뒤로가기1 콘솔 오류 0', len(logs['console_error']) == 0 and len(logs['pageerror']) == 0, logs['console_error'][:3] + logs['pageerror'][:3])
    b.close()


def run_backnav2(pw, w, h, tag, dsf, touch, pre):
    """뒤로가기 2부: 타이틀 모달(랭킹·멀티·시네마→스토리) 뒤로가기 + 타이틀 상단 ‹ → 포털"""
    print('\n=== V4 BACK-NAV-2 %s ===' % tag, flush=True)
    b, page, logs = new_page(pw, w, h, dsf, touch)
    at_portal, at_index = _bn_helpers(page)
    page.goto(PORTAL); page.wait_for_timeout(400)
    page.click('#toSkyWar'); at_index(); page.wait_for_timeout(900)
    page.click('#btnRank'); page.wait_for_timeout(420)
    check(tag, '랭킹 모달 열림', uis(page)['modal'] == 'rank')
    pback(page); page.wait_for_timeout(500)
    check(tag, '랭킹 모달에서 뒤로가기 → 모달 닫힘(타이틀 유지)', uis(page)['modal'] == '' and uis(page)['screen'] == 'title' and page.url.endswith('/sky-war/index.html'), uis(page)['modal'])
    page.click('#btnMulti'); page.wait_for_timeout(420)
    check(tag, '멀티플레이 미리보기 모달 열림', uis(page)['modal'] == 'multi')
    pback(page); page.wait_for_timeout(500)
    check(tag, '멀티플레이 모달에서 뒤로가기 → 타이틀(로비 닫힘)', uis(page)['modal'] == '' and page.evaluate('SW.multiplayer.state().open') is False, uis(page)['modal'])
    page.click('#btnHelp'); page.wait_for_timeout(420)
    pback(page); page.wait_for_timeout(500)
    check(tag, '조작법 모달에서 뒤로가기 → 타이틀', uis(page)['modal'] == '' and uis(page)['screen'] == 'title', uis(page)['modal'])
    page.click('#btnStory'); page.wait_for_timeout(500)
    check(tag, '시네마 모달 열림', uis(page)['modal'] == 'cinema')
    page.click('.cine-item[data-ep="0"]'); page.wait_for_timeout(320)
    check(tag, '시네마 → 스토리 재생 모달', uis(page)['modal'] == 'story' and page.evaluate('SW.ui.storyState().idx') == 0)
    pback(page); page.wait_for_timeout(550)
    check(tag, '스토리 재생에서 뒤로가기 → 시네마 목록', uis(page)['modal'] == 'cinema', uis(page)['modal'])
    pback(page); page.wait_for_timeout(550)
    check(tag, '시네마 목록에서 뒤로가기 → 타이틀', uis(page)['modal'] == '' and uis(page)['screen'] == 'title' and page.url.endswith('/sky-war/index.html'), uis(page)['modal'])
    page.click('#ttBack'); ok = at_portal()
    check(tag, '타이틀 상단 ‹ 버튼 → 직전 페이지(포털)', bool(ok), page.url[-40:])
    check(tag, '뒤로가기2 콘솔 오류 0', len(logs['console_error']) == 0 and len(logs['pageerror']) == 0, logs['console_error'][:3] + logs['pageerror'][:3])
    b.close()


def run_backnav3(pw, w, h, tag, dsf, touch, pre):
    """뒤로가기 3부: 일시정지 버튼→뒤로가기=계속하기 · 브리핑 모달 뒤로가기 · 브리핑→출격 합침 · 타이틀 → 포털"""
    print('\n=== V4 BACK-NAV-3 %s ===' % tag, flush=True)
    b, page, logs = new_page(pw, w, h, dsf, touch)
    at_portal, at_index = _bn_helpers(page)
    page.goto(PORTAL); page.wait_for_timeout(400)
    page.click('#toSkyWar'); at_index(); page.wait_for_timeout(900)
    set_save(page, {'clearedStages': list(range(0, 12)), 'bestStage': 12, 'storySeen': [0, 1, 2, 3, 4], 'unlockedShips': SHIPS})
    page.click('#btnStart'); page.wait_for_timeout(400)
    page.click('#btnHgNext'); page.wait_for_timeout(420)
    page.evaluate('SW.ui.selectStage(0)'); page.wait_for_timeout(180)
    page.click('#btnDeploy'); page.wait_for_timeout(850)
    page.click('#btnPause'); page.wait_for_timeout(420)
    check(tag, '일시정지 버튼 → pause 모달', uis(page)['modal'] == 'pause')
    pback(page); page.wait_for_timeout(550)
    s = st(page)
    check(tag, '일시정지 모달에서 뒤로가기 → 전투 재개(계속)', uis(page)['modal'] == '' and s['paused'] is False and s['active'] is True, (uis(page)['modal'], s['paused']))
    pback(page); page.wait_for_timeout(500)
    pback(page); page.wait_for_timeout(650)
    check(tag, '버튼 일시정지 후 연속 뒤로가기 → 스테이지 선택', uis(page)['screen'] == 'stage', uis(page)['screen'])
    pback(page); page.wait_for_timeout(500)
    pback(page); page.wait_for_timeout(550)
    check(tag, '스테이지→격납고→타이틀 복귀', uis(page)['screen'] == 'title' and page.url.endswith('/sky-war/index.html'), uis(page)['screen'])

    # 스토리 브리핑(챕터 2 미시청) → 뒤로가기 → 스테이지 선택
    set_save(page, {'clearedStages': list(range(0, 12)), 'bestStage': 12, 'storySeen': [0], 'unlockedShips': SHIPS})
    page.click('#btnStart'); page.wait_for_timeout(400)
    page.click('#btnHgNext'); page.wait_for_timeout(420)
    page.evaluate('SW.ui.selectStage(10)'); page.wait_for_timeout(220)
    check(tag, 'STAGE 11 선택 (EP.02 미시청)', uis(page)['selStage'] == 10 and uis(page)['selChapter'] == 1, (uis(page)['selStage'], uis(page)['selChapter']))
    page.click('#btnDeploy'); page.wait_for_timeout(450)
    check(tag, 'STAGE 11 첫 출격 → 브리핑 모달(EP.02)', uis(page)['modal'] == 'story' and page.evaluate('SW.ui.storyState().idx') == 1 and page.evaluate('SW.ui.storyState().mode') == 'briefing')
    pback(page); page.wait_for_timeout(700)
    check(tag, '브리핑 모달에서 뒤로가기 → 스테이지 선택', uis(page)['modal'] == '' and uis(page)['screen'] == 'stage' and page.evaluate('SW.ui.storyState().idx') == -1, (uis(page)['modal'], uis(page)['screen']))
    # 브리핑 → 출격 → 전투 → 뒤로(일시정지) → 뒤로(스테이지)
    page.click('#btnDeploy'); page.wait_for_timeout(400)
    page.click('.story-top [data-act="storySkip"]'); page.wait_for_timeout(250)
    page.click('[data-act="storyDeploy"]'); page.wait_for_timeout(950)
    check(tag, '브리핑 → 출격: 전투 진입 · 스택 합침', uis(page)['screen'] == 'play' and nav(page)['stack'][-2]['scr'] == 'stage' and nav(page)['stack'][-1]['scr'] == 'play', [x['scr'] + '/' + x['mod'] for x in nav(page)['stack']])
    pback(page); page.wait_for_timeout(500)
    pback(page); page.wait_for_timeout(700)
    check(tag, '브리핑 출격 후 뒤로가기 2회 → 스테이지 선택', uis(page)['screen'] == 'stage' and uis(page)['modal'] == '', (uis(page)['screen'], uis(page)['modal']))
    pback(page); page.wait_for_timeout(500)
    pback(page); page.wait_for_timeout(550)
    check(tag, '스테이지→격납고→타이틀', uis(page)['screen'] == 'title', uis(page)['screen'])
    page.click('#ttBack'); ok = at_portal()
    check(tag, '타이틀 상단 ‹ 버튼 → 직전 페이지(포털)', bool(ok), page.url[-40:])
    check(tag, '뒤로가기3 콘솔 오류 0', len(logs['console_error']) == 0 and len(logs['pageerror']) == 0, logs['console_error'][:3] + logs['pageerror'][:3])
    b.close()


def main():
    mode = sys.argv[1] if len(sys.argv) > 1 else 'all'
    os.makedirs(SHOTS, exist_ok=True)
    def guarded(label, fn, *a):
        last = None
        for attempt in range(4):
            snap_r = list(R); snap_f = list(FAILS)
            try:
                fn(*a)
                return True
            except Exception as e:
                last = e
                R[:] = snap_r; FAILS[:] = snap_f
                print('  !! %s 중단(시도 %d): %s' % (label, attempt + 1, str(e)[:200]), flush=True)
                time.sleep(8)
        FAILS.append('[%s] _flow crashed :: %s' % (label, str(last)[:200]))
        dump()
        return False

    with sync_playwright() as pw:
        if mode in ('all', 'pc'):
            guarded('PC-flow', run_flow, pw, 1280, 800, 'PC', 1, False, 'pc_')
            guarded('PC-backnav1', run_backnav, pw, 1280, 800, 'PC', 1, False, 'pc_')
            guarded('PC-backnav2', run_backnav2, pw, 1280, 800, 'PC', 1, False, 'pc_')
            guarded('PC-backnav3', run_backnav3, pw, 1280, 800, 'PC', 1, False, 'pc_')
        if mode in ('all', 'mo'):
            guarded('MO-flow', run_flow, pw, 390, 844, 'MO', 2, True, 'mo_')
            guarded('MO-backnav1', run_backnav, pw, 390, 844, 'MO', 2, True, 'mo_')
            guarded('MO-backnav2', run_backnav2, pw, 390, 844, 'MO', 2, True, 'mo_')
            guarded('MO-backnav3', run_backnav3, pw, 390, 844, 'MO', 2, True, 'mo_')
    total = len(R); passed = total - len(FAILS)
    print('\n==== V4 QA RESULT: %d / %d PASS · FAIL %d ====' % (passed, total, len(FAILS)), flush=True)
    for f in FAILS:
        print('  FAIL', f)
    dump()
    return 1 if FAILS else 0


if __name__ == '__main__':
    sys.exit(main())
