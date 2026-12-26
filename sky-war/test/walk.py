# -*- coding: utf-8 -*-
"""HEROES: SKY WAR — 화면 순회 확인 (타이틀 → 격납고 → 작전구역 → 전투)."""
import json
import sys
from playwright.sync_api import sync_playwright

ENV = {'LD_LIBRARY_PATH': '/workspace/libs/usr/lib/x86_64-linux-gnu', 'PATH': '/usr/local/bin:/usr/bin:/bin', 'HOME': '/workspace'}
ARGS = ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--disable-dev-shm-usage', '--mute-audio']
URL = 'file:///workspace/tmp/JuGu/sky-war/index.html'
SHOTS = '/workspace/tmp/JuGu/sky-war/test/shots/'

def run(w, h, tag, dsf=2, touch=False):
    with sync_playwright() as pw:
        b = pw.chromium.launch(headless=True, args=ARGS, env=ENV)
        ctx = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=dsf, has_touch=touch)
        page = ctx.new_page()
        errs, cons = [], []
        page.on('pageerror', lambda e: errs.append(str(e)[:400]))
        page.on('console', lambda m: cons.append(m.text[:200]) if m.type == 'error' else None)
        page.goto(URL)
        page.wait_for_timeout(900)
        page.click('#btnStart')
        page.wait_for_timeout(450)
        page.screenshot(path=SHOTS + tag + '_hangar.png')
        page.click('#btnHgNext')
        page.wait_for_timeout(450)
        page.screenshot(path=SHOTS + tag + '_stage.png')
        page.click('#btnDeploy')
        page.wait_for_timeout(3200)
        page.screenshot(path=SHOTS + tag + '_play1.png')
        st = page.evaluate('SW.debug.state()')
        print(tag, 'state:', json.dumps(st, ensure_ascii=False))
        page.wait_for_timeout(4000)
        page.screenshot(path=SHOTS + tag + '_play2.png')
        print(tag, 'state2:', json.dumps(page.evaluate('SW.debug.state()'), ensure_ascii=False))
        print(tag, 'ui:', json.dumps(page.evaluate('SW.ui.state()'), ensure_ascii=False))
        print(tag, 'errors:', errs, 'console:', cons[:6])
        b.close()

if __name__ == '__main__':
    run(390, 844, 'mo', 2, True)
    run(1280, 800, 'pc', 1, False)
