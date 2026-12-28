# -*- coding: utf-8 -*-
"""HEROES: SKY WAR — v0.8.0 200스테이지 · 4페이즈 밸런스 · 보스 3D 24종 전용 QA
  사용: python3 qa_200.py [all|pc|mo]
  검증(PC 1280×800 · MO 390×844):
   A. 200스테이지 데이터 — 20전선 × 10 · 5구간(입문 1~20 · 성장 21~50 · 숙련 51~100 · 고난도 101~150 · 마스터 151~200)
   B. 앵커 스테이지 1 · 50 · 100 · 150 · 200 — 구간 탭으로 선택 → 상세(구간·마일스톤·배율·보스) →
      실제 출격 파라미터(G.stage hpMul/spdMul/rateMul/dmgMul/mvMul/dropMul) ·
      실제 스폰 적 HP = 기본 HP × hpMul · 이동 속도 × mvMul · 적탄 피해/탄속 = 기본 × dmgMul/spdMul ·
      보스 실제 HP·이름·종류 · 격파 → 클리어/엔딩 모달 · 세이브(clearedStages/bestStage) 갱신
   C. 매 단계 난이도 단조 증가(200단계 전수) · 적 수 총량 199/199쌍 증가 · 보스 HP/점수 단조 · 마일스톤 보스
   D. 세이브 보존(v0.5.2 50스테이지 · 3프로필) · 가로 넘침 0 · 콘솔/페이지 오류 0
   E. 스크린샷(스테이지 선택 · 전투 스폰 · 보스 · 클리어/엔딩 · PC/MO)
"""
import json
import os
import sys
import time
from playwright.sync_api import sync_playwright

ROOT = '/workspace/tmp/JuGu/sky-war'
URL = 'file://' + ROOT + '/index.html'
SHOTS = ROOT + '/test/shots'
OUT = ROOT + '/test/qa_200_result'
ENV = {'LD_LIBRARY_PATH': '/workspace/libs/usr/lib/x86_64-linux-gnu', 'PATH': '/usr/local/bin:/usr/bin:/bin', 'HOME': '/workspace'}
ARGS = ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--autoplay-policy=no-user-gesture-required']
SHIPS = ['arc', 'aegis', 'storm', 'vibra', 'titan']
ANCHORS = [1, 50, 100, 150, 200]
EXPECT = {
    1:   {'band': 0, 'bandEn': 'ROOKIE',  'bandKr': '입문',   'kind': 'guard',   'boss': 'VEX 가디언',            'model': 'guard0', 'hpMul': 1.200, 'spdMul': 1.200, 'rateMul': 0.8333, 'dmgMul': 1.200, 'mvMul': 1.000, 'len': 32.00, 'waves': 17, 'enemy': 100},
    50:  {'band': 1, 'bandEn': 'VETERAN', 'bandKr': '성장',   'kind': 'chapter', 'boss': '타이탄 리바이어던 · 오버로드 I', 'model': 'over0', 'hpMul': 4.450, 'spdMul': 1.460, 'rateMul': 0.6450, 'dmgMul': 1.380, 'mvMul': 1.120, 'len': 49.00, 'waves': 25, 'enemy': 285},
    100: {'band': 2, 'bandEn': 'ELITE',   'bandKr': '숙련',   'kind': 'chapter', 'boss': '타이탄 리바이어던 MK-II · 오버로드 II', 'model': 'over1', 'hpMul': 5.800, 'spdMul': 1.580, 'rateMul': 0.5850, 'dmgMul': 1.470, 'mvMul': 1.200, 'len': 55.00, 'waves': 29, 'enemy': 355},
    150: {'band': 3, 'bandEn': 'ACE',     'bandKr': '고난도', 'kind': 'chapter', 'boss': '타이탄 리바이어던 MK-III · 오버로드 III', 'model': 'over2', 'hpMul': 6.750, 'spdMul': 1.680, 'rateMul': 0.5450, 'dmgMul': 1.540, 'mvMul': 1.270, 'len': 60.50, 'waves': 32, 'enemy': 415},
    200: {'band': 4, 'bandEn': 'MASTER',  'bandKr': '마스터', 'kind': 'chapter', 'boss': '타이탄 리바이어던 MK-IV · 오버로드 IV', 'model': 'over3', 'hpMul': 7.600, 'spdMul': 1.780, 'rateMul': 0.5150, 'dmgMul': 1.600, 'mvMul': 1.330, 'len': 66.00, 'waves': 36, 'enemy': 470},
}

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
    R.append({'vp': tag, 'check': name, 'ok': ok, 'detail': str(detail)[:600]})
    if not ok:
        FAILS.append('[%s] %s :: %s' % (tag, name, str(detail)[:400]))
    print(('  PASS ' if ok else '  FAIL ') + '[%s] %s%s' % (tag, name, (' :: ' + str(detail)[:170]) if detail != '' else ''), flush=True)
    dump(tag)
    return ok


def new_page(pw, w, h, dsf=2, touch=False):
    last = None
    for attempt in range(5):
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


def fresh_page(page, logs):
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


def prep_save(page, stage_no):
    """앵커 스테이지(s) 앞까지 클리어된 세이브를 만든다 — 3프로필 중 지후(skw_save_v1)."""
    page.evaluate("""(n) => {
        const s = SW.loadSave();
        s.unlockedShips = ['arc','aegis','storm','vibra','titan'];
        s.clearedStages = Array.from({ length: n - 1 }, (_, i) => i);
        s.bestStage = n - 1; s.storySeen = [0,1,2,3,4];
        s.best = 500000; s.totalScore = 999999; s.runs = 50; s.kills = 5000;
        SW.writeSave();
    }""", stage_no)


def data_checks(tag, page):
    d = page.evaluate("""() => {
      const S = SW.STAGES, n = S.length;
      const D = SW.DIFF_SCALE, near = (a, b, e) => Math.abs(a - b) <= (e || 1e-6);
      let hp = true, spd = true, rate = true, dmg = true, mv = true, drop = true, len = true, bonus = true, waveM = true, enM = true, enS = 0;
      for (let i = 1; i < n; i++) {
        if (!(S[i].hpMul > S[i-1].hpMul)) hp = false;
        if (!(S[i].spdMul > S[i-1].spdMul)) spd = false;
        if (!(S[i].rateMul < S[i-1].rateMul)) rate = false;
        if (!(S[i].dmgMul > S[i-1].dmgMul)) dmg = false;
        if (!(S[i].mvMul > S[i-1].mvMul)) mv = false;
        if (!(S[i].dropMul > S[i-1].dropMul)) drop = false;
        if (!(S[i].length > S[i-1].length)) len = false;
        if (!(S[i].clearBonus > S[i-1].clearBonus)) bonus = false;
        if (!(S[i].waveCount >= S[i-1].waveCount)) waveM = false;
        if (!(S[i].enemyTotal >= S[i-1].enemyTotal)) enM = false;
        if (S[i].enemyTotal > S[i-1].enemyTotal) enS++;
      }
      let sorted = true, inRange = true;
      for (const s of S) { let last = -1; for (const w of s.waves) { if (w[0] < last - 1e-6) sorted = false; last = w[0]; if (w[0] < 0.7 || w[0] > s.length - 1.19) inRange = false; } }
      const kinds = {}; for (const s of S) kinds[s.boss.kind] = (kinds[s.boss.kind] || 0) + 1;
      const bossMono = {};
      for (const k of ['guard','elite','mid','chapter']) {
        const a = S.filter(s => s.boss.kind === k);
        bossMono[k] = a.every((s, j) => j === 0 || (s.boss.hp > a[j-1].boss.hp && s.boss.score > a[j-1].boss.score));
      }
      const chHp = Array.from({ length: 20 }, (_, c) => S[c * 10 + 9].boss.hp);
      const bands = SW.BANDS.map((b, bi) => { const a = S.filter(s => s.band === bi); return { id: b.id, from: b.from, to: b.to, n: a.length, bossy: a.filter(s => s.boss.kind !== 'guard').length }; });
      const anchors = [0, 49, 99, 149, 199].map(i => ({ no: S[i].no, hpMul: S[i].hpMul, spdMul: S[i].spdMul, rateMul: S[i].rateMul, dmgMul: S[i].dmgMul, mvMul: S[i].mvMul, len: S[i].length, waves: S[i].waveCount, enemy: S[i].enemyTotal, bossHp: S[i].boss.hp, bossScore: S[i].boss.score, bonus: S[i].clearBonus, name: S[i].boss.name, kind: S[i].boss.kind, mile: S[i].milestone }));
      const miles = S.filter(s => s.milestone).map(s => s.no);
      /* [v0.8.0] 밸런스 모델 — 테마 HP 정규화 · 4페이즈 난이도 압박 곡선 · 단발 피해 상한 · 보스 모델 24종 */
      const baseEhp = (st) => { let t = 0; for (const w of st.waves) { const d = SW.ENEMIES[st.roles[w[2]]]; t += w[3] * d.hp; } return t; };
      const themeAvg = [0,1,2,3,4].map(t => { let e = 0, n = 0; for (const s of S) if (s.theme === t) { e += baseEhp(s); n += s.enemyTotal; } return +(e / n).toFixed(2); });
      const W = S.map(s => baseEhp(s) * s.hpMul / s.length / 550);
      let maxJump = 0; for (let i = 1; i < W.length; i++) maxJump = Math.max(maxJump, W[i] / W[i-1]);
      const WAnchor = [0, 39, 99, 149, 199].map(i => +W[i].toFixed(2));
      const DPS_BOSS = 600;
      const ttkA = [9, 19, 29, 39, 49, 99, 149, 199].map(i => +(S[i].boss.hp / DPS_BOSS).toFixed(1));
      let maxHit = 0, maxHitAt = 0;
      for (const s of S) for (const a of s.boss.attacks.concat(s.boss.attacks2)) if (a.dmg && a.dmg > maxHit) { maxHit = a.dmg; maxHitAt = s.idx + 1; }
      const capPct = SW.DMG_CAP_PCT || 0;
      const minHull = Math.min.apply(null, SW.SHIPS.map(sh => sh.hp));
      const effMaxHit = Math.min(maxHit, Math.round(minHull * capPct));
      const minHitsToDie = Math.ceil(minHull / effMaxHit);
      const models = {}; for (const s of S) models[s.boss.model] = (models[s.boss.model] || 0) + 1;
      const modelKeys = Object.keys(models).sort();
      const milModels = S.filter(s => s.milestone).map(s => s.boss.model);
      const atkKinds = Array.from(new Set([].concat.apply([], S.map(s => s.boss.attacks.concat(s.boss.attacks2).map(a => a.k)))));
      const spiralMinInt = Math.min.apply(null, [].concat.apply([], S.map(s => s.boss.attacks.concat(s.boss.attacks2).filter(a => a.k === 'spiral').map(a => a.interval))));
      return { n, D, hp, spd, rate, dmg, mv, drop, len, bonus, waveM, enM, enS, sorted, inRange, kinds, bossMono, chHp, bands, anchors, miles,
               v052: near(D, 1.2) && near(S[0].hpMul, 1.2) && near(S[0].spdMul, 1.2) && near(S[0].rateMul, 1/1.2, 1e-3) && near(S[0].dmgMul, 1.2),
               themeAvg, maxJump, WAnchor, ttkA, maxHit, maxHitAt, capPct, minHull, effMaxHit, minHitsToDie,
               models, modelKeys, milModels, atkKinds, spiralMinInt,
               chapters: SW.CHAPTERS.length, chapterNames: SW.CHAPTERS.map(c => c.code) };
    }""")
    check(tag, '데이터: 200스테이지 · 20전선 · 5구간(입문 1–20 / 성장 21–50 / 숙련 51–100 / 고난도 101–150 / 마스터 151–200)',
          d['n'] == 200 and d['chapters'] == 20 and [(b['from'], b['to'], b['n']) for b in d['bands']] == [(1, 20, 20), (21, 50, 30), (51, 100, 50), (101, 150, 50), (151, 200, 50)], [(b['id'], b['from'], b['to'], b['n']) for b in d['bands']])
    check(tag, '데이터: 매 단계(1→200) HP·탄속·이동·피해·드롭·길이·보너스 ↑ / 사격 간격 ↓', all(d[k] for k in ('hp', 'spd', 'rate', 'dmg', 'mv', 'drop', 'len', 'bonus')), {k: d[k] for k in ('hp', 'spd', 'rate', 'dmg', 'mv', 'drop', 'len', 'bonus')})
    check(tag, '데이터: 적 수 총량 199/199쌍 매 단계 증가 · 웨이브 수 비감소 (100 → 470 · 17 → 36)', d['enM'] and d['enS'] == 199 and d['waveM'] and d['anchors'][4]['enemy'] == 470 and d['anchors'][4]['waves'] == 36, (d['enS'], [a['enemy'] for a in d['anchors']], [a['waves'] for a in d['anchors']]))
    check(tag, '데이터: 웨이브 시간 정렬 · 길이 범위 내', d['sorted'] and d['inRange'])
    check(tag, '보스 편성: 수호기 112 · 정예 43 · 중간 25 · 챕터 20 → 보스 비율 20%→60% 상승', d['kinds'].get('guard') == 112 and d['kinds'].get('elite') == 43 and d['kinds'].get('mid') == 25 and d['kinds'].get('chapter') == 20
          and [round(b['bossy'] / b['n'], 2) for b in d['bands']] == [0.2, 0.3, 0.4, 0.5, 0.6], (d['kinds'], [(b['id'], b['bossy'], b['n']) for b in d['bands']]))
    check(tag, '보스 HP·점수 종류별 단조 증가 · 챕터 보스 20단계 단조 (8,970 → 63,480) · 마일스톤 50/100/150/200', all(d['bossMono'].values()) and d['chHp'][0] == 8970 and d['chHp'][-1] == 63480 and d['miles'] == ['50', '100', '150', '200'] and all(d['chHp'][i] < d['chHp'][i+1] for i in range(19)), (d['bossMono'], d['chHp'], d['miles']))
    check(tag, 'v0.5.2 배율 유지: SW.DIFF_SCALE=1.20 · 1스테이지 앵커 일치', bool(d['v052']) and d['D'] == 1.2, (d['D'], d['anchors'][0]))
    check(tag, 'v0.8.0 밸런스: 5테마 기본 HP 정규화 (EHP/기 15.5±15%) · 테마 순환 계단 제거', all(13.5 <= x <= 17.5 for x in d['themeAvg']), d['themeAvg'])
    check(tag, 'v0.8.0 밸런스: 난이도 압박 W (EHP/s ÷ 550 DPS) 01→40→100→150→200 = %s · 연속 점프 ≤1.15' % d['WAnchor'],
          d['WAnchor'][0] < 0.15 and 0.45 <= d['WAnchor'][1] <= 0.7 and 0.9 <= d['WAnchor'][2] <= 1.2 and 1.15 <= d['WAnchor'][3] <= 1.45 and 1.35 <= d['WAnchor'][4] <= 1.65 and d['maxJump'] <= 1.15, (d['WAnchor'], d['maxJump']))
    check(tag, 'v0.8.0 밸런스: 보스 TTK(600 DPS) 10→20→30→40→50★→100★→150★→200★ = %s (단조 · 15s→106s)' % d['ttkA'],
          all(d['ttkA'][i] < d['ttkA'][i+1] for i in range(7)) and 13 <= d['ttkA'][0] <= 16 and 100 <= d['ttkA'][7] <= 112, d['ttkA'])
    check(tag, 'v0.8.0 밸런스: 원샷 킬 없음 — 최대 단발 피해 %d(STAGE %d) · 상한 %.0f%% → 최소 함체 %d, 최대 %d발에 격추 · %d발 이상 생존' % (d['maxHit'], d['maxHitAt'], d['capPct'] * 100, d['minHull'], d['effMaxHit'], d['minHitsToDie']),
          d['capPct'] == 0.28 and d['minHitsToDie'] >= 4, (d['maxHit'], d['effMaxHit'], d['minHitsToDie']))
    check(tag, 'v0.8.0 보스: 모델 23종 배치(guard5·elite5·mid5·ch4·over4 · ch4 는 폴백으로 구현) · 마일스톤 over0~3 · 공격 10종 · 스파이럴 간격 ≥0.075s',
          len(d['modelKeys']) == 23 and d['milModels'] == ['over0', 'over1', 'over2', 'over3'] and len(d['atkKinds']) == 10 and d['spiralMinInt'] >= 0.075 and all(d['models'][k] >= 1 for k in ['guard0','guard1','guard2','guard3','guard4','elite0','elite1','elite2','elite3','elite4','mid0','mid1','mid2','mid3','mid4','ch0','ch1','ch2','ch3','over0','over1','over2','over3']),
          (len(d['modelKeys']), d['milModels'], d['atkKinds'], d['spiralMinInt']))
    for k, i in enumerate([0, 1, 2, 3, 4]):
        e, a = EXPECT[ANCHORS[k]], d['anchors'][k]
        ok = abs(a['hpMul'] - e['hpMul']) < 0.01 and abs(a['spdMul'] - e['spdMul']) < 0.01 and abs(a['rateMul'] - e['rateMul']) < 0.002 and abs(a['dmgMul'] - e['dmgMul']) < 0.01 and abs(a['mvMul'] - e['mvMul']) < 0.002 and abs(a['len'] - e['len']) < 0.05 and a['waves'] == e['waves'] and a['enemy'] == e['enemy']
        check(tag, '앵커 STAGE %03d: 배율 HP ×%.3f · 탄속 ×%.3f · 간격 %.4f · 피해 ×%.3f · 이동 ×%.3f · %ds · 웨이브 %d · 적 %d' % (ANCHORS[k], e['hpMul'], e['spdMul'], e['rateMul'], e['dmgMul'], e['mvMul'], e['len'], e['waves'], e['enemy']), ok, a)
        check(tag, '앵커 STAGE %03d: 보스 종류 %s · 이름 %s · HP %d · %s' % (ANCHORS[k], e['kind'], e['boss'], a['bossHp'], '마일스톤' if k > 0 else '일반'),
              a['kind'] == e['kind'] and e['boss'] in a['name'] and a['mile'] == (k > 0) and a['bossHp'] > 0, (a['kind'], a['name'], a['bossHp'], a['mile']))


def run_flow(pw, w, h, tag, dsf, touch, pre):
    print('\n=== Q200 FLOW %s (%dx%d) ===' % (tag, w, h), flush=True)
    b, page, logs = new_page(pw, w, h, dsf, touch)
    page.goto(URL)
    page.wait_for_timeout(1500)
    u = uis(page)
    check(tag, '부팅 · ready · v0.8.0 · 200스테이지', u['ready'] and page.evaluate('SW.VERSION').startswith('0.8.0') and u['stageCount'] == 200 and u['bandCount'] == 5, (page.evaluate('SW.VERSION'), u['stageCount'], u['bandCount']))
    check(tag, '타이틀 문구 200개 스테이지 · 가로 넘침 없음', '200개 스테이지' in page.inner_text('.t-tag') and u['overflowX'] is False, page.inner_text('.t-tag'))
    shot(page, pre + 'q200_01_title')
    data_checks(tag, page)

    for s in ANCHORS:
        e = EXPECT[s]
        prep_save(page, s)
        page.evaluate('SW.ui.selStage = 0; SW.ui.selChapter = 0; SW.ui.showStageSelect();')
        page.wait_for_timeout(350)
        # 구간 탭으로 앵커 스테이지 선택
        page.click('.band-tab[data-band="%d"]' % e['band'])
        page.wait_for_timeout(380)
        u = uis(page)
        st_data = page.evaluate('(() => { const s = SW.STAGES[SW.ui.state().selStage]; return { idx: s.idx, no: s.no, code: s.code, band: s.band, bandId: s.bandId, bandEn: s.bandEn, bandName: s.bandName, milestone: s.milestone, bossKind: s.boss.kind, bossName: s.boss.name, hpMul: s.hpMul }; })()')
        det = page.inner_text('#stDetail')
        check(tag, 'STAGE %03d 구간 탭(%s) → 자동 선택 · 칩 %02d / 200' % (s, e['bandEn'], s),
              u['selStage'] == s - 1 and u['selChapter'] == (s - 1) // 10 and page.inner_text('#stChip') == '%02d / 200' % s and st_data['band'] == e['band'] and st_data['bandEn'] == e['bandEn'], (u['selStage'], page.inner_text('#stChip'), st_data))
        check(tag, 'STAGE %03d 상세: 구간 %s · 보스 %s · 배율/웨이브/보상 표시 · 마일스톤 표기 %s' % (s, e['bandKr'], e['boss'], s in (50, 100, 150, 200)),
              (e['bandKr'] in det and e['bandEn'] in det and 'STAGE %02d' % s in det and '적 HP' in det and '웨이브' in det and '보상' in det and ('마일스톤' in det) == (s in (50, 100, 150, 200)) and '챕터 보스' in det if e['kind'] == 'chapter' else ('스테이지 수호기' in det)),
              det.replace('\n', ' | ')[:260])
        check(tag, 'STAGE %03d 화면 가로 넘침 없음' % s, u['overflowX'] is False and page.evaluate('document.documentElement.scrollWidth <= window.innerWidth + 1'))
        shot(page, pre + 'q200_%03d_stage' % s)
        # 출격 → 실제 파라미터·스폰 확인
        page.click('#btnDeploy')
        page.wait_for_timeout(950)
        s0 = st(page)
        check(tag, 'STAGE %03d 출격 — G.stageIdx · 테마 %d · hpMul ×%.3f · spdMul ×%.3f' % (s, (s - 1) // 10 % 5, e['hpMul'], e['spdMul']),
              bool(s0) and s0['active'] and s0['stageIdx'] == s - 1 and s0['stage']['hpMul'] == st_data['hpMul'] and page.inner_text('#hStageNo') == 'STAGE %02d' % s,
              s0 and (s0['stageIdx'], s0['stage']['hpMul'], page.inner_text('#hStageNo')))
        if s == 1:
            # [v0.8.0] 단발 피해 상한 — 999 피해를 맞아도 함체의 28% 를 넘지 않는다 (원샷 킬 없음)
            capv = page.evaluate("""() => { SW.debug.setHp(100); SW.debug.hurt(999); const st = SW.debug.state(); return { hp: st.hp, maxHp: st.maxHp, drop: 100 - st.hp, cap: Math.round(st.maxHp * (SW.DMG_CAP_PCT || 0.28)) }; }""")
            check(tag, 'STAGE 001 단발 피해 상한: 999 피해 → 실제 감소 %d (상한 %d = 함체 %d의 28%%) · 잔여 HULL %d' % (capv['drop'], capv['cap'], capv['maxHp'], capv['hp']),
                  capv['drop'] == capv['cap'] and capv['hp'] > 60, capv)
            page.evaluate('SW.debug.setHp(100)')
        # 실제 스폰된 적: maxHp = 기본 HP × hpMul, 이동 속도 = 기본 × mvMul, 발사 간격·탄속·피해 배율
        page.evaluate('SW.debug.god(true)')
        page.wait_for_timeout(900)
        sp = page.evaluate("""() => {
          const G = SW.game.G, st = G.stage;
          const es = G.enemies.filter(e => !e.dead);
          const e = es[0] || null;
          const def = e ? SW.ENEMIES[e.key] : null;
          return e ? { key: e.key, maxHp: e.maxHp, expHp: def.hp * st.hpMul, ratio: e.maxHp / (def.hp * st.hpMul), mvk: e.mv.k, vy: e.mv.vy, spd: def.speed, mvMul: st.mvMul, n: es.length } : { n: 0 };
        }""")
        check(tag, 'STAGE %03d 스폰 확인: 적 %d기 · 적 HP = 기본 × hpMul (배율 %.3f)' % (s, sp.get('n', 0), (sp['ratio'] if sp.get('n') else -1)),
              sp.get('n', 0) > 0 and abs(sp['ratio'] - 1) < 1e-6, sp)
        # 적 이동 속도 배율: v/line/stream/sine 은 vy = -(def.speed × mvMul)
        mvsp = page.evaluate("""() => {
          const G = SW.game.G, st = G.stage; const out = [];
          for (const e of G.enemies) { if (e.dead) continue; const d = SW.ENEMIES[e.key];
            if (e.mv.k === 'down' || e.mv.k === 'sine') out.push({ key: e.key, vy: e.mv.vy, exp: -d.speed * st.mvMul }); }
          return out.slice(0, 4);
        }""")
        mvok = len(mvsp) == 0 or all(abs(x['vy'] - x['exp']) < 1e-6 for x in mvsp)
        check(tag, 'STAGE %03d 적 이동 속도 = 기본 × mvMul(×%.3f)' % (s, e['mvMul']), mvok, mvsp)
        # 적탄 실제 발사: 이 전선의 적(role a·b·c) 정의 기준 — 피해 = round(base × dmgMul), 탄속 = base × spdMul 인 탄이 실제로 날아온다
        bullet = wait_for(page, """(() => {
            const G = SW.game.G; if (!G || !G.ebullets.length) return null;
            const st = G.stage, pairs = [];
            for (const r of ['a', 'b', 'c']) { const def = SW.ENEMIES[st.roles[r]]; if (!def || !def.fire) continue; const f = def.fire;
              pairs.push({ enemy: def.name, speed: f.speed * st.spdMul, dmg: Math.max(1, Math.round(f.dmg * st.dmgMul)) }); }
            for (const b of G.ebullets) { if (!b || b.homing || b.kind === 'orbH') continue; const sp = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
              for (const p of pairs) if (Math.abs(sp - p.speed) < 0.06 && b.dmg === p.dmg)
                return { enemy: p.enemy, dmg: b.dmg, speed: +sp.toFixed(2), expSpeed: +p.speed.toFixed(2), expDmg: p.dmg, spdMul: st.spdMul, dmgMul: st.dmgMul }; }
            return null;
        })()""", 12000, 100)
        check(tag, 'STAGE %03d 적탄 발사: 피해 %s · 탄속 %s — dmgMul ×%.3f · spdMul ×%.3f 실제 적용' % (s, bullet and bullet['dmg'], bullet and bullet['speed'], e['dmgMul'], e['spdMul']),
              bool(bullet) and bullet['dmg'] == bullet['expDmg'] and abs(bullet['speed'] - bullet['expSpeed']) < 0.06, bullet)
        shot(page, pre + 'q200_%03d_play' % s)
        # 보스: skipToBoss → 실제 보스 HP·이름·종류 확인
        page.evaluate('SW.debug.killEnemies(); SW.debug.clearBullets(); SW.debug.skipToBoss()')
        bw = wait_for(page, "(() => { const s = SW.debug.state(); return s && s.boss && s.boss.state !== 'enter' && s.mode === 'boss' ? s.boss : null; })()", 45000)
        bdb = page.evaluate('(() => { const b = SW.STAGES[SW.ui.state().selStage].boss; return { name: b.name, kind: b.kind, hp: b.hp, score: b.score, milestone: b.milestone, atk0: b.attacks[0], hpMul: SW.STAGES[SW.ui.state().selStage].hpMul }; })()')
        check(tag, 'STAGE %03d 보스 등장: %s (%s) · HP %s · HUD 이름' % (s, e['boss'], e['kind'], bool(bw) and bw['maxHp']),
              bool(bw) and bw['maxHp'] == bdb['hp'] and e['boss'] in bw['name'] and bw['kind'] == e['kind'] and page.inner_text('#hBossName').strip() != '', (bw, bdb['hp']))
        dm = page.evaluate('SW.g3.debugModel()')
        check(tag, 'STAGE %03d 보스 3D 모델 %s — 메시 %d · 트라이앵글 %d · dyn %s · box %s' % (s, e['model'], dm['boss']['meshes'], dm['boss']['tris'], dm.get('bossDyn'), dm.get('bossBox')),
              dm.get('bossKey') == e['model'] and dm['boss']['meshes'] >= 12 and dm['boss']['tris'] >= 2000 and (dm.get('bossDyn') or {}).get('cores', 0) >= 1 and (dm.get('bossDyn') or {}).get('flames', 0) >= 2 and (dm.get('bossDyn') or {}).get('flash', 0) >= 1, (dm.get('bossKey'), dm['boss'], dm.get('bossDyn')))
        check(tag, 'STAGE %03d 보스 공격 파라미터 배율 반영 (탄속 %.2f · 간격 %.3f · 피해 %d)' % (s, bdb['atk0']['speed'], bdb['atk0']['interval'], bdb['atk0']['dmg']),
              bdb['atk0'] and bdb['atk0']['speed'] > 0 and bdb['atk0']['interval'] > 0 and bdb['atk0']['dmg'] >= 1, bdb['atk0'])
        page.wait_for_timeout(700)
        shot(page, pre + 'q200_%03d_boss' % s)
        page.evaluate('SW.debug.damageBoss(999999)')
        last = (s == 200)
        got = wait_for(page, "SW.ui.state().modal === '%s'" % ('ending' if last else 'clear'), 15000)
        sv = page.evaluate('(() => { const s = SW.save; return { cleared: s.clearedStages.slice(-3), has: s.clearedStages.indexOf(%d) >= 0, bestStage: s.bestStage, n: s.clearedStages.length }; })()' % (s - 1))
        mtx = page.inner_text('.modal') if got else ''
        check(tag, 'STAGE %03d 클리어 → %s 모달 · 세이브 갱신(cleared[%d] · bestStage %d)' % (s, '엔딩' if last else '클리어', s - 1, sv['bestStage']),
              bool(got) and sv['has'] and sv['bestStage'] >= min(199, s - 1) and ('STAGE %02d CLEAR' % s in mtx if not last else '200개 스테이지' in mtx), (got, sv))
        if last:
            check(tag, 'STAGE 200 엔딩: 200개 스테이지 · 20개 전선 정화 문구 · 다음 스테이지 버튼 없음', '200개 스테이지' in mtx and '20개 전선' in mtx and not page.is_visible('[data-act="nextStage"]'), mtx.replace('\n', ' | ')[:200])
        shot(page, pre + 'q200_%03d_clear' % s)
        page.evaluate('SW.ui.showTitle()')
        page.wait_for_timeout(450)
        check(tag, 'STAGE %03d 후 타이틀 복귀 · 가로 넘침 없음' % s, uis(page)['screen'] == 'title' and uis(page)['overflowX'] is False)

    # 3프로필 세이브 보존(지후=skw_save_v1 / 아빠 / 게스트) — 200스테이지에서도 독립 슬롯
    page.evaluate("""() => {
        const s = SW.loadSave();
        s.clearedStages = Array.from({ length: 120 }, (_, i) => i); s.bestStage = 120; s.best = 777777; SW.writeSave();
        SW.switchProfile('dad');
        const d = SW.loadSave(); d.clearedStages = [0,1,2]; d.bestStage = 3; d.best = 111; SW.writeSave();
        SW.switchProfile('jihu');
    }""")
    page.wait_for_timeout(300)
    pf = page.evaluate('SW.profileSummaries().map(p => ({ id: p.id, cleared: p.cleared, bestStage: p.bestStage, best: p.best }))')
    check(tag, '3프로필 독립 저장 보존 (지후 120클리어 · 아빠 3 · 게스트 0)', pf[0]['id'] == 'jihu' and pf[0]['cleared'] == 120 and pf[0]['bestStage'] == 120 and pf[1]['cleared'] == 3 and pf[1]['bestStage'] == 3 and pf[2]['cleared'] == 0, pf)
    # v0.5.2 50스테이지 세이브 승계
    page.evaluate("""() => localStorage.setItem('skw_save_v1', JSON.stringify({ v: 1, best: 345678, totalScore: 4321000, runs: 88, kills: 9000, bestStage: 49, playSec: 7200,
        unlockedShips: ['arc','aegis','storm','vibra','titan'], clearedStages: Array.from({ length: 50 }, (_, i) => i), ranking: [], sfx: true, bgm: true, storySeen: [0,1,2,3,4], lastShip: 'titan', lastStage: 49 }))""")
    page = fresh_page(page, logs)
    sv = page.evaluate('(() => { const s = SW.save; return { n: s.clearedStages.length, bestStage: s.bestStage, best: s.best, total: s.totalScore, story: s.storySeen, unl: [SW.stageUnlocked(49), SW.stageUnlocked(50), SW.chapterUnlocked(5), SW.chapterUnlocked(9), SW.chapterUnlocked(10)] }; })()')
    check(tag, 'v0.5.2 50스테이지 세이브 100% 승계 — 클리어 50 보존 · 51스테이지(6전선)만 개방 · 이후 전선 잠금', sv['n'] == 50 and sv['bestStage'] == 49 and sv['best'] == 345678 and sv['total'] == 4321000 and sv['story'] == [0, 1, 2, 3, 4] and sv['unl'] == [True, True, True, False, False], sv)
    u = uis(page)
    pf0 = u['profiles'][0]
    check(tag, '세이브 승계 후 타이틀 기록 표기(최고 STAGE 50 · 프로필 클리어 50/200)', '최고 STAGE 50' in page.inner_text('#tRec') and pf0['cleared'] == 50, (page.inner_text('#tRec'), pf0['cleared']))

    check(tag, '콘솔/페이지 오류 0', len(logs['console_error']) == 0 and len(logs['pageerror']) == 0, (logs['console_error'][:3], logs['pageerror'][:3]))
    b.close()


def main():
    mode = sys.argv[1] if len(sys.argv) > 1 else 'all'
    os.makedirs(SHOTS, exist_ok=True)

    def guarded(label, fn, *a):
        last = None
        for attempt in range(3):
            snap_r = list(R); snap_f = list(FAILS)
            try:
                fn(*a)
                return True
            except Exception as ex:
                last = ex
                R[:] = snap_r; FAILS[:] = snap_f
                print('  !! %s 중단(시도 %d): %s' % (label, attempt + 1, str(ex)[:200]), flush=True)
                time.sleep(6)
        FAILS.append('[%s] _flow crashed :: %s' % (label, str(last)[:200]))
        dump(label)
        return False

    with sync_playwright() as pw:
        if mode in ('all', 'pc'):
            guarded('PC', run_flow, pw, 1280, 800, 'PC', 1, False, 'pc_')
        if mode in ('all', 'mo'):
            guarded('MO', run_flow, pw, 390, 844, 'MO', 2, True, 'mo_')
    total = len(R); passed = total - len(FAILS)
    print('\n==== Q200 RESULT: %d / %d PASS · FAIL %d ====' % (passed, total, len(FAILS)), flush=True)
    for f in FAILS:
        print('  FAIL', f)
    return 1 if FAILS else 0


if __name__ == '__main__':
    sys.exit(main())
