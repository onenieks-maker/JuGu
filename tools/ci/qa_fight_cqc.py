#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""FIGHT HEROES : 대격돌 — Phase 2 근접 파워형(더 씽·헐크) 교전 거리·타격 연결 실측 QA.

고정 60fps 결정론 시뮬레이션(Battle.update 1/60)으로 15초 교전을 돌려
  · 초기 교전 거리(spawn) · 평균 교전 거리 · 근접(≤2.6m) 체류 비율 · 원거리(>4.5m) 이탈 비율
  · 타격 적중 횟수 · 첫 타격까지 걸린 시간 · KO/잔여 HP 를 측정한다.
  before 폴더(개편 전 백업)와 after(tmp/JuGu/fight-heroes) 양쪽을 같은 조건으로 돌려 비교한다.

사용: python3 qa_fight_cqc.py [after|before|both] [out.json]
"""
import functools, http.server, json, os, sys, threading
from playwright.sync_api import sync_playwright

ENV = {'LD_LIBRARY_PATH': '/workspace/libs/usr/lib/x86_64-linux-gnu', 'PATH': '/usr/local/bin:/usr/bin:/bin', 'HOME': '/workspace'}
ARGS = ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--autoplay-policy=no-user-gesture-required']
BEFORE_DIR = '/workspace/work/jugu_phase2_20261228/fh_before'
AFTER_DIR = '/workspace/tmp/JuGu/fight-heroes'
OUT_DEFAULT = '/workspace/work/jugu_phase2_20261228/qa_after/qa_fight_cqc.json'

SCENARIOS = [
    # name, player hero, cpu hero, player policy, 설명
    ('thing_aggro_vs_hulk', 'thing', 'hulkman', 'aggro', '씽(공격적 조작) vs 헐크(AI)'),
    ('hulk_aggro_vs_thing', 'hulkman', 'thing', 'aggro', '헐크(공격적 조작) vs 씽(AI)'),
    ('thing_aggro_vs_ranged', 'thing', 'mymanman', 'aggro', '씽(공격적) vs 아이언맨(AI 원거리)'),
    ('thing_idle_vs_thing_cpu', 'thing', 'thing', 'idle', '씽(정지) vs 씽(AI) — AI 근접 접근'),
    ('hulk_idle_vs_hulk_cpu', 'hulkman', 'hulkman', 'idle', '헐크(정지) vs 헐크(AI) — AI 근접 접근'),
    ('ranged_idle_vs_thing_cpu', 'mymanman', 'thing', 'idle', '아이언맨(정지) vs 씽(AI) — 원거리 상대 AI 근접'),
]

SIM_JS = r"""
({pId, cId, mode, seconds, seed}) => {
  /* 결정론 시뮬레이션 — 시드 고정 PRNG(mulberry32)로 AI·확률 굴림 동일 조건화 */
  let __s = seed >>> 0;
  Math.random = function () { __s |= 0; __s = __s + 0x6D2B79F5 | 0; let t = Math.imul(__s ^ __s >>> 15, 1 | __s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  FH.Game.settings.difficulty = 'NORMAL';
  FH.Game.settings.rounds = 1;
  FH.Game.startBattle({ mode: '1v1', playerTeam: [pId], cpuTeam: [cId], arenaId: 'neo' });
  const b = FH.Game.battle;
  FH.debug.skipIntro();
  for (let i = 0; i < 140 && b.state === 'intro'; i++) b.update(1 / 60);
  FH.Game.paused = true;   // rAF 루프의 자동 update 중지 — 아래에서 결정론적으로 1/60 스텝
  if (FH.Game._events) FH.Game._events = [];
  const p0 = b.playerActive(), e0 = b.enemyActive('player');
  const startD = Math.hypot(p0.pos.x - e0.pos.x, p0.pos.z - e0.pos.z);
  const N = Math.round(seconds * 60);
  let frames = 0, dSum = 0, close = 0, near = 0, far = 0, minD = 99, maxD = 0;
  let hitsP = 0, hitsC = 0, prevC = e0.hp, prevP = p0.hp, firstHit = -1, firstHitBy = '';
  let specials = 0, maxComboP = 0;
  let d = startD;
  for (let f = 0; f < N; f++) {
    const p = b.playerActive(), e = b.enemyActive('player');
    if (!p || !e || !p.alive || !e.alive) break;
    if (b.state !== 'fight') { b.update(1 / 60); continue; }
    const dx = e.pos.x - p.pos.x, dz = e.pos.z - p.pos.z;
    d = Math.hypot(dx, dz) || 0.001;
    const inp = { mx: 0, mz: 0, light: false, heavy: false, special: false, dodge: false, jump: false, block: false, ultimate: false, assist: false };
    if (mode === 'aggro') {
      const neutral = (p.state === 'idle' || p.state === 'walk' || p.state === 'run' || p.state === 'jump');
      if (d > 1.3) { inp.mx = dx / d; inp.mz = dz / d; }
      if (p.state === 'idle' || p.state === 'walk' || p.state === 'run') {
        if (d <= 2.6 && f % 3 === 0) inp.light = true;
        else if (d <= 3.0 && f % 11 === 0) inp.heavy = true;
      }
      if (d > 2.4 && d < 5.4 && p.cd.special <= 0 && neutral) { inp.special = true; specials++; }
    }
    b.setInput(inp);
    b.update(1 / 60);
    const p2 = b.playerActive(), e2 = b.enemyActive('player');
    if (!p2 || !e2) break;
    const d2 = Math.hypot(p2.pos.x - e2.pos.x, p2.pos.z - e2.pos.z);
    frames++; dSum += d2;
    if (d2 <= 2.6) close++;
    if (d2 <= 3.2) near++;
    if (d2 > 4.5) far++;
    if (d2 < minD) minD = d2;
    if (d2 > maxD) maxD = d2;
    if (e2.hp < prevC - 0.5) { hitsP++; prevC = e2.hp; if (firstHit < 0) { firstHit = f; firstHitBy = 'player'; } }
    if (p2.hp < prevP - 0.5) { hitsC++; prevP = p2.hp; if (firstHit < 0) { firstHit = f; firstHitBy = 'cpu'; } }
    if (b.bestCombo > maxComboP) maxComboP = b.bestCombo;
  }
  const pa = b.playerActive(), ea = b.enemyActive('player');
  return {
    startD: +startD.toFixed(2), frames,
    avgDist: +(dSum / Math.max(1, frames)).toFixed(2),
    closePct: +(100 * close / Math.max(1, frames)).toFixed(1),
    nearPct: +(100 * near / Math.max(1, frames)).toFixed(1),
    farPct: +(100 * far / Math.max(1, frames)).toFixed(1),
    minD: +minD.toFixed(2), maxD: +maxD.toFixed(2),
    hitsP, hitsC, firstHitSec: firstHit < 0 ? null : +(firstHit / 60).toFixed(2), firstHitBy,
    specials, maxComboP,
    hpP: pa ? Math.round(pa.hp) : null, hpC: ea ? Math.round(ea.hp) : null,
    finalState: b.state
  };
}
"""

def serve(directory, port):
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', port), functools.partial(http.server.SimpleHTTPRequestHandler, directory=directory))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv

def run_dir(pw, directory, port, label):
    srv = serve(directory, port)
    b = pw.chromium.launch(headless=True, args=ARGS, env=ENV)
    page = b.new_context(viewport={'width': 1280, 'height': 800}).new_page()
    logs = []
    page.on('pageerror', lambda e: logs.append(str(e)[:200]))
    page.on('console', lambda m: logs.append(m.text[:200]) if (m.type == 'error' and 'AudioContext encountered' not in m.text) else None)
    out = {}
    try:
        page.goto('http://127.0.0.1:%d/index.html' % port, wait_until='load')
        page.wait_for_function("() => window.FH && FH.Game && FH.Game.state === 'title'", timeout=60000)
        page.wait_for_timeout(600)
        for name, pId, cId, mode, desc in SCENARIOS:
            runs = [page.evaluate(SIM_JS, {'pId': pId, 'cId': cId, 'mode': mode, 'seconds': 15, 'seed': sd}) for sd in (1234, 5678)]
            num = ['avgDist', 'closePct', 'nearPct', 'farPct', 'minD', 'maxD', 'hitsP', 'hitsC', 'specials', 'maxComboP']
            r = {'startD': runs[0]['startD'], 'desc': desc, 'seeds': [1234, 5678]}
            for k in num: r[k] = round(sum(x[k] for x in runs) / len(runs), 2)
            fh = [x['firstHitSec'] for x in runs if x['firstHitSec'] is not None]
            r['firstHitSec'] = round(sum(fh) / len(fh), 2) if fh else None
            r['firstHitBy'] = runs[0]['firstHitBy']
            r['hpP'] = runs[0]['hpP']; r['hpC'] = runs[0]['hpC']; r['finalState'] = runs[0]['finalState']
            out[name] = r
            print('  [%s] %-26s start %.1fm · avg %.2fm · ≤2.6m %4.1f%% · ≤3.2m %4.1f%% · >4.5m %4.1f%% · hit P/C %d/%d · firstHit %s(%s) · combo %d' % (
                label, name, r['startD'], r['avgDist'], r['closePct'], r['nearPct'], r['farPct'], r['hitsP'], r['hitsC'], r['firstHitSec'], r['firstHitBy'], r['maxComboP']), flush=True)
        out['_errors'] = logs[:5]
    finally:
        b.close(); srv.shutdown()
    return out

def main():
    mode = sys.argv[1] if len(sys.argv) > 1 else 'both'
    outp = sys.argv[2] if len(sys.argv) > 2 else OUT_DEFAULT
    res = {}
    with sync_playwright() as pw:
        if mode in ('before', 'both'):
            print('=== BEFORE (개편 전 백업) ===', flush=True)
            res['before'] = run_dir(pw, BEFORE_DIR, 8941, 'before')
        if mode in ('after', 'both'):
            print('=== AFTER (Phase 2 근접 개편) ===', flush=True)
            res['after'] = run_dir(pw, AFTER_DIR, 8942, 'after')
    if 'before' in res and 'after' in res:
        print('\n=== BEFORE → AFTER 비교 ===', flush=True)
        ok_all = True
        for name, _, _, _, _ in SCENARIOS:
            a = res['before'][name]; z = res['after'][name]
            d_avg = z['avgDist'] - a['avgDist']
            d_close = z['closePct'] - a['closePct']
            fh_a, fh_z = a.get('firstHitSec'), z.get('firstHitSec')
            faster = (fh_a is not None and fh_z is not None and fh_z <= fh_a * 0.8)
            ok = (d_avg <= -0.15) or (d_close >= 3.0) or faster
            worse = (d_avg >= 0.3) or (d_close <= -10.0)
            if not ok or worse: ok_all = False
            print('  %-26s avg %.2f→%.2f (%+.2f) · ≤2.6m %.1f→%.1f%% (%+.1f) · >4.5m %.1f→%.1f%% · hitP %d→%d · firstHit %s→%s' % (
                name, a['avgDist'], z['avgDist'], d_avg, a['closePct'], z['closePct'], d_close, a['farPct'], z['farPct'], a['hitsP'], z['hitsP'], a['firstHitSec'], z['firstHitSec']), flush=True)
        res['_verdict'] = {'all_improved': ok_all}
        print('  → 근접 교전 개선 판정:', 'PASS' if ok_all else 'FAIL', flush=True)
    os.makedirs(os.path.dirname(outp), exist_ok=True)
    json.dump(res, open(outp, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print('saved', outp)

if __name__ == '__main__':
    main()
