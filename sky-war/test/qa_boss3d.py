# -*- coding: utf-8 -*-
"""HEROES: SKY WAR — v0.8.0 보스 3D 23종 · 4페이즈 밸런스 전용 QA
  사용: python3 qa_boss3d.py [all|pc|mo]
  검증(PC 1280×800 · MO 390×844, Playwright + SwiftShader WebGL):
   A. 밸런스 데이터 — 200스테이지 앵커(1·20·50·100·150·200) · 테마 HP 정규화 · 난이도 압박 W(연속 점프≤1.15)
      · 보스 TTK 곡선 · 단발 피해 28% 상한(원샷 킬 없음) · 스파이럴 간격 하한
   B. 게임 내 단발 피해 상한 실측 — 999 피해 → 함체 28% 만 감소
   C. 보스 3D 모델 23종 전수 — 스테이지별 model(guard0~4 · elite0~4 · mid0~4 · ch0~3 · over0~3) 배치
      → 실제 출격·skipToBoss → debugModel(메시·트라이앵글·로터/링/화염/코어/날개/추적포탑) · 실루엣 시그니처 고유 · 스크린샷
   D. 보스 모션·공격 패턴 — motion 별 실제 x·y 이동 확인 · twin/missiles 등 패턴 10종 배치 · 페이즈/격파 3D 이펙트(fxPlay ring/flash)
   E. 콘솔/페이지 오류 0 · 가로 넘침 0
"""
import json
import os
import sys
import time
from playwright.sync_api import sync_playwright

ROOT = '/workspace/tmp/JuGu/sky-war'
URL = 'file://' + ROOT + '/index.html'
SHOTS = ROOT + '/test/shots'
OUT = ROOT + '/test/qa_boss3d_result'
ENV = {'LD_LIBRARY_PATH': '/workspace/libs/usr/lib/x86_64-linux-gnu', 'PATH': '/usr/local/bin:/usr/bin:/bin', 'HOME': '/workspace'}
ARGS = ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--autoplay-policy=no-user-gesture-required']
EXPECT_MODELS = ['guard0', 'guard1', 'guard2', 'guard3', 'guard4',
                 'elite0', 'elite1', 'elite2', 'elite3', 'elite4',
                 'mid0', 'mid1', 'mid2', 'mid3', 'mid4',
                 'ch0', 'ch1', 'ch2', 'ch3',
                 'over0', 'over1', 'over2', 'over3']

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
    R.append({'vp': tag, 'check': name, 'ok': ok, 'detail': str(detail)[:900]})
    if not ok:
        FAILS.append('[%s] %s :: %s' % (tag, name, str(detail)[:400]))
    print(('  PASS ' if ok else '  FAIL ') + '[%s] %s%s' % (tag, name, (' :: ' + str(detail)[:170]) if detail != '' else ''), flush=True)
    dump(tag)
    return ok


def new_page(pw, w, h, dsf, touch):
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


def shot(page, name):
    page.screenshot(path=SHOTS + '/' + name + '.png')


def prep_stage(page, idx):
    """세이브를 idx 앞까지 클리어 상태로 만들고 idx 스테이지 출격 (UI doDeploy 경로)."""
    page.evaluate("""(i) => {
        SW.game.clear && SW.game.clear();
        const s = SW.loadSave();
        s.unlockedShips = ['arc','aegis','storm','vibra','titan'];
        s.clearedStages = Array.from({ length: i }, (_, k) => k);
        s.bestStage = i; s.storySeen = [0,1,2,3,4];
        SW.writeSave();
        SW.ui.selShip = 'arc'; SW.ui.selStage = i; SW.ui.selChapter = Math.floor(i / 10);
        SW.ui.doDeploy();
    }""", idx)


def run_flow(pw, w, h, tag, dsf, touch, pre):
    print('\n=== QBOSS3D FLOW %s (%dx%d) ===' % (tag, w, h), flush=True)
    b, page, logs = new_page(pw, w, h, dsf, touch)
    page.goto(URL)
    page.wait_for_timeout(1500)

    # ---------- A. 밸런스 데이터 ----------
    d = page.evaluate("""() => {
      const S = SW.STAGES, n = S.length, A = [0, 19, 49, 99, 149, 199];
      const near = (a, b, e) => Math.abs(a - b) <= (e || 1e-6);
      let mono = true, enStrict = 0;
      for (let i = 1; i < n; i++) {
        const a = S[i-1], c = S[i];
        if (!(c.hpMul > a.hpMul && c.spdMul > a.spdMul && c.rateMul < a.rateMul && c.dmgMul > a.dmgMul && c.mvMul > a.mvMul && c.length > a.length)) mono = false;
        if (c.enemyTotal > a.enemyTotal) enStrict++;
      }
      const baseEhp = (st) => { let t = 0; for (const w of st.waves) { const dd = SW.ENEMIES[st.roles[w[2]]]; t += w[3] * dd.hp; } return t; };
      const themeAvg = [0,1,2,3,4].map(t => { let e = 0, m = 0; for (const s of S) if (s.theme === t) { e += baseEhp(s); m += s.enemyTotal; } return +(e / m).toFixed(2); });
      const W = S.map(s => baseEhp(s) * s.hpMul / s.length / 550);
      let maxJump = 0; for (let i = 1; i < n; i++) maxJump = Math.max(maxJump, W[i] / W[i-1]);
      const WAnchor = [0, 39, 99, 149, 199].map(i => +W[i].toFixed(2));
      const ttk = [9, 19, 29, 39, 49, 99, 149, 199].map(i => +(S[i].boss.hp / 600).toFixed(1));
      let maxHit = 0, maxHitAt = 0;
      for (const s of S) for (const a of s.boss.attacks.concat(s.boss.attacks2)) if (a.dmg && a.dmg > maxHit) { maxHit = a.dmg; maxHitAt = s.idx + 1; }
      const minHull = Math.min.apply(null, SW.SHIPS.map(sh => sh.hp));
      const capPct = SW.DMG_CAP_PCT || 0;
      const effMaxHit = Math.min(maxHit, Math.round(minHull * capPct));
      const minHits = Math.ceil(minHull / effMaxHit);
      const models = {}; const first = {};
      S.forEach((s, i) => { const k = s.boss.model; models[k] = (models[k] || 0) + 1; if (!(k in first)) first[k] = i; });
      const atkKinds = Array.from(new Set([].concat.apply([], S.map(s => s.boss.attacks.concat(s.boss.attacks2).map(a => a.k))))).sort();
      const spiralMin = Math.min.apply(null, [].concat.apply([], S.map(s => s.boss.attacks.concat(s.boss.attacks2).filter(a => a.k === 'spiral').map(a => a.interval))));
      const anchors = A.map(i => ({ no: S[i].no, hpMul: S[i].hpMul, spdMul: S[i].spdMul, rateMul: S[i].rateMul, dmgMul: S[i].dmgMul, mvMul: S[i].mvMul, len: S[i].length, waves: S[i].waveCount, enemy: S[i].enemyTotal, bossHp: S[i].boss.hp, model: S[i].boss.model }));
      const motions = {}; S.forEach(s => { motions[s.boss.motion] = (motions[s.boss.motion] || 0) + 1; });
      const perModel = {}; S.forEach(s => { const k = s.boss.model; if (!perModel[k]) perModel[k] = { motion: s.boss.motion, kinds: Array.from(new Set(s.boss.attacks.concat(s.boss.attacks2).map(a => a.k))).sort(), name: s.boss.name, kind: s.boss.kind }; });
      return { n, D: SW.DIFF_SCALE, capPct, mono, enStrict, themeAvg, maxJump, WAnchor, ttk, maxHit, maxHitAt, minHull, effMaxHit, minHits,
               modelKeys: Object.keys(models).sort(), models, first, atkKinds, spiralMin, anchors, motions, perModel, miles: S.filter(s => s.milestone).map(s => s.no + ':' + s.boss.model) };
    }""")
    check(tag, '부팅 · v0.8.0 · 200스테이지 · DIFF_SCALE 1.20', page.evaluate('SW.VERSION').startswith('0.8.0') and d['n'] == 200 and abs(d['D'] - 1.2) < 1e-9, (page.evaluate('SW.VERSION'), d['n'], d['D']))
    check(tag, '밸런스: 200단계 핵심 배율 매 단계 단조 (HP·탄속 ↑ / 간격 ↓ / 피해·이동 ↑) · 적 수 199/199쌍 증가', d['mono'] and d['enStrict'] == 199, (d['mono'], d['enStrict']))
    a = {x['no']: x for x in d['anchors']}
    ok_anchor = (abs(a['01']['hpMul'] - 1.2) < 1e-6 and abs(a['20']['hpMul'] - 2.9) < 1e-3 and abs(a['50']['hpMul'] - 4.45) < 1e-3 and abs(a['100']['hpMul'] - 5.8) < 1e-3 and abs(a['150']['hpMul'] - 6.75) < 1e-3 and abs(a['200']['hpMul'] - 7.6) < 1e-3
                 and abs(a['50']['spdMul'] - 1.46) < 1e-3 and abs(a['200']['spdMul'] - 1.78) < 1e-3 and abs(a['200']['rateMul'] - 0.515) < 1e-3 and abs(a['200']['dmgMul'] - 1.6) < 1e-3 and abs(a['200']['mvMul'] - 1.33) < 1e-3
                 and a['01']['enemy'] == 100 and a['50']['enemy'] == 285 and a['100']['enemy'] == 355 and a['150']['enemy'] == 415 and a['200']['enemy'] == 470
                 and a['01']['waves'] == 17 and a['50']['waves'] == 25 and a['100']['waves'] == 29 and a['150']['waves'] == 32 and a['200']['waves'] == 36
                 and abs(a['01']['len'] - 32) < 0.01 and abs(a['50']['len'] - 49) < 0.01 and abs(a['200']['len'] - 66) < 0.01)
    check(tag, '밸런스 앵커 01·20·50·100·150·200: HP ×1.20→2.90→4.45→5.80→6.75→7.60 · 적 수 100→285→355→415→470 · 32→66s', ok_anchor, {k: (v['hpMul'], v['spdMul'], v['rateMul'], v['dmgMul'], v['mvMul'], v['len'], v['waves'], v['enemy']) for k, v in a.items()})
    check(tag, '테마 HP 정규화: 5테마 기본 EHP/기 15.5±15% (테마 순환 계단 제거)', all(13.5 <= x <= 17.5 for x in d['themeAvg']), d['themeAvg'])
    check(tag, '난이도 압박 W 01→40→100→150→200 = %s · 연속 점프 최대 %.3f ≤ 1.15 (부드러운 곡선)' % (d['WAnchor'], d['maxJump']),
          d['WAnchor'][0] < 0.15 and 0.45 <= d['WAnchor'][1] <= 0.7 and 0.9 <= d['WAnchor'][2] <= 1.2 and 1.15 <= d['WAnchor'][3] <= 1.45 and 1.35 <= d['WAnchor'][4] <= 1.65 and d['maxJump'] <= 1.15, d['WAnchor'])
    check(tag, '보스 TTK(600 DPS) 10→20→30→40→50★→100★→150★→200★ = %s (단조 · 15s→106s)' % d['ttk'],
          all(d['ttk'][i] < d['ttk'][i + 1] for i in range(7)) and 13 <= d['ttk'][0] <= 16 and 100 <= d['ttk'][7] <= 112, d['ttk'])
    check(tag, '원샷 킬 없음: 최대 단발 %d(STAGE %d) · 상한 %d%% → 최소 함체 %d 기준 최대 %d · %d발 이상 견딤' % (d['maxHit'], d['maxHitAt'], round(d['capPct'] * 100), d['minHull'], d['effMaxHit'], d['minHits']),
          d['capPct'] == 0.28 and d['minHits'] >= 4, (d['maxHit'], d['effMaxHit'], d['minHits']))
    check(tag, '스파이럴 간격 하한 ≥0.075s (고스테이지 탄막 폭주 상한)', d['spiralMin'] >= 0.075, d['spiralMin'])
    check(tag, '보스 모델 23종 배치 · 마일스톤 %s · 공격 패턴 10종 %s · 모션 %s' % (d['miles'], d['atkKinds'], d['motions']),
          d['modelKeys'] == sorted(EXPECT_MODELS) and d['miles'] == ['50:over0', '100:over1', '150:over2', '200:over3'] and len(d['atkKinds']) == 10 and 'twin' in d['atkKinds'] and 'missiles' in d['atkKinds'] and len(d['motions']) >= 5,
          (d['modelKeys'], d['miles'], d['atkKinds']))

    # ---------- B. 단발 피해 상한 실측 ----------
    prep_stage(page, 199)
    page.wait_for_timeout(500)
    capv = page.evaluate("""() => { SW.debug.setHp(100); SW.debug.hurt(999); const st = SW.debug.state(); return { drop: 100 - st.hp, cap: Math.round(st.maxHp * (SW.DMG_CAP_PCT || 0.28)), hp: st.hp, maxHp: st.maxHp }; }""")
    check(tag, 'STAGE 200 에서 999 피해 → 실제 감소 %d = 함체 100의 28%% 상한 (잔여 HULL %d)' % (capv['drop'], capv['hp']), capv['drop'] == capv['cap'] == 28 and capv['hp'] == 72, capv)
    page.evaluate('SW.game.clear(); SW.ui.showTitle();')
    page.wait_for_timeout(300)

    # ---------- C. 보스 3D 모델 23종 전수 ----------
    sigs = {}
    partStats = {'wings': 0, 'swivels': 0, 'rotors': 0, 'rings': 0, 'cores': 0, 'flames': 0}
    for key in EXPECT_MODELS:
        idx = d['first'].get(key)
        if idx is None:
            check(tag, '모델 %s 배치' % key, False, 'stage missing')
            continue
        prep_stage(page, idx)
        page.wait_for_timeout(350)
        page.evaluate('SW.debug.god(true); SW.debug.killEnemies(); SW.debug.skipToBoss()')
        bw = wait_for(page, "(() => { const s = SW.debug.state(); return s && s.boss && s.boss.state !== 'enter' && s.mode === 'boss' ? s.boss : null; })()", 20000)
        # 3D 보스 메시가 실제로 붙을 때까지 잠깐 대기 (컨텍스트 복구·프레임 지연 대비)
        wait_for(page, "(() => { const dm = SW.g3.debugModel(); return (dm.bossKey === '%s' && dm.boss && dm.boss.meshes > 0) ? 1 : 0; })()" % key, 6000, 80)
        page.wait_for_timeout(250)
        dm = page.evaluate('SW.g3.debugModel()')
        g3mode = page.evaluate('SW.g3.mode')
        scr = page.evaluate('SW.ui.state()')
        pm = d['perModel'][key]
        dyn = dm.get('bossDyn') or {}
        sig = '%d/%d' % (dm['boss']['meshes'], dm['boss']['tris'])
        sigs.setdefault(sig, []).append(key)
        for pk in partStats:
            if dyn.get(pk, 0) > 0: partStats[pk] += 1
        ok = (bool(bw) and bw.get('model') == key and dm.get('bossKey') == key and g3mode == '3d' and dm['boss']['meshes'] >= 12 and dm['boss']['tris'] >= 2200
              and dyn.get('cores', 0) >= 1 and dyn.get('flames', 0) >= 2 and dyn.get('flash', 0) >= 1 and scr['overflowX'] is False)
        check(tag, '3D 보스 %s (%s · STAGE %d · g3=%s) — 메시 %d · 트라이 %d · box %sx%s · dyn %s' % (key, pm['name'], idx + 1, g3mode, dm['boss']['meshes'], dm['boss']['tris'], (dm.get('bossBox') or {}).get('w'), (dm.get('bossBox') or {}).get('h'), dyn), ok, (bw, dm.get('bossKey'), dm['boss']))
        shot(page, pre + 'boss3d_%s_%03d' % (key, idx + 1))
        page.evaluate('SW.game.clear(); SW.ui.showTitle();')
        page.wait_for_timeout(120)
    dup = {k: v for k, v in sigs.items() if len(v) > 1}
    check(tag, '보스 3D 23종 실루엣 시그니처(메시/트라이앵글) 전부 고유 — 복붙 없음', len(sigs) == len(EXPECT_MODELS) and not dup, dup)
    check(tag, '보스 3D 파츠 다양성 — 날개 모델 %d종 · 추적포탑 모델 %d종 · 회전 파츠 %d종 · 에너지 링 %d종 · 코어 %d종' % (partStats['wings'], partStats['swivels'], partStats['rotors'], partStats['rings'], partStats['cores']),
          partStats['wings'] >= 4 and partStats['swivels'] >= 10 and partStats['rotors'] >= 12 and partStats['rings'] >= 10 and partStats['cores'] >= 20, partStats)

    # ---------- D. 모션 · 패턴 · 이펙트 ----------
    # lunge(mid0) 와 weave(guard0) 모션 실제 이동 확인
    for key, motion in (('guard0', 'weave'), ('mid0', 'lunge')):
        idx = d['first'][key]
        prep_stage(page, idx); page.wait_for_timeout(300)
        page.evaluate('SW.debug.god(true); SW.debug.killEnemies(); SW.debug.skipToBoss()')
        wait_for(page, "(() => { const s = SW.debug.state(); return s && s.boss && s.boss.state !== 'enter' && s.mode === 'boss'; })()", 20000)
        ys = []; xs = []
        for k in range(14):
            page.wait_for_timeout(180)
            st = page.evaluate('(() => { const b = SW.game.G.boss; return b ? { x: +b.x.toFixed(2), y: +b.y.toFixed(2), motion: b.def.motion } : null; })()')
            if st: xs.append(st['x']); ys.append(st['y'])
        xspan = max(xs) - min(xs) if xs else 0; yspan = max(ys) - min(ys) if ys else 0
        check(tag, '%s 모션(%s) 실제 비행 — x 왕복 폭 %.1f · y 변동 폭 %.1f' % (key, motion, xspan, yspan), xspan >= 1.0 and yspan >= 0.5, (xs[:4], ys[:4]))
        page.evaluate('SW.game.clear(); SW.ui.showTitle();'); page.wait_for_timeout(120)

    # 패턴(twin·missiles) 실제 발사 + 페이즈/격파 3D 이펙트
    idx = d['first']['over3']
    prep_stage(page, idx); page.wait_for_timeout(300)
    page.evaluate('SW.debug.god(true); SW.debug.killEnemies(); SW.debug.skipToBoss()')
    wait_for(page, "(() => { const s = SW.debug.state(); return s && s.boss && s.boss.state !== 'enter' && s.mode === 'boss'; })()", 20000)
    mx = 0; tb = time.time()
    while time.time() - tb < 9:
        mx = max(mx, page.evaluate('SW.game.G.ebullets.length'))
        page.wait_for_timeout(250)
    check(tag, 'over3 공격 패턴(twin·missiles·spiral·beam 등) 실제 발사 — 9초간 탄막 최대 %d발' % mx, mx >= 10, mx)
    fx0 = page.evaluate('SW.g3.debugFx()')
    hp = page.evaluate('SW.game.G.boss.maxHp')
    page.evaluate('SW.debug.damageBoss(%d)' % int(hp * 0.52))
    page.wait_for_timeout(500)
    fx1 = page.evaluate('SW.g3.debugFx()')
    k1 = fx1.get('kinds') or {}
    check(tag, '보스 2페이즈 전환 3D 이펙트 — fxPlay ring/flash (count %d → %d)' % (fx0.get('count', 0), fx1.get('count', 0)),
          fx1.get('count', 0) > fx0.get('count', 0) and k1.get('ring', 0) >= 1 and k1.get('flash', 0) >= 1, fx1)
    page.wait_for_timeout(1200)
    page.evaluate('SW.debug.damageBoss(999999)')
    page.wait_for_timeout(600)
    fx2 = page.evaluate('SW.g3.debugFx()')
    kinds = fx2.get('kinds') or {}
    check(tag, '보스 격파 3D 이펙트 — fxPlay ring/flash/다중 링 (count %d → %d, 종류 %s)' % (fx1.get('count', 0), fx2.get('count', 0), list(kinds.keys())),
          fx2.get('count', 0) > fx1.get('count', 0) and kinds.get('ring', 0) >= 2 and kinds.get('flash', 0) >= 2, fx2)
    page.wait_for_timeout(600)
    got_end = wait_for(page, "SW.ui.state().modal === 'ending'", 12000)
    check(tag, 'STAGE 200 최종 보스(over3) 격파 → 엔딩 모달 · 세이브 클리어', bool(got_end) and page.evaluate("SW.save.clearedStages.indexOf(199) >= 0"), page.evaluate("SW.ui.state().modal"))
    shot(page, pre + 'boss3d_200_ending')

    # ---------- E. 오류·넘침 ----------
    check(tag, '콘솔/페이지 오류 0', len(logs['console_error']) == 0 and len(logs['pageerror']) == 0, (logs['console_error'][:3], logs['pageerror'][:3]))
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
    print('\n==== QBOSS3D RESULT: %d / %d PASS · FAIL %d ====' % (passed, total, len(FAILS)), flush=True)
    for f in FAILS:
        print('  FAIL', f)
    return 1 if FAILS else 0


if __name__ == '__main__':
    sys.exit(main())
