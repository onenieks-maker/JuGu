# -*- coding: utf-8 -*-
"""HEROES: SKY WAR — 로드 스모크 테스트 (문법·런타임 오류·초기 상태 확인)."""
import json
import os
import sys
from playwright.sync_api import sync_playwright

ENV = {'LD_LIBRARY_PATH': '/workspace/libs/usr/lib/x86_64-linux-gnu', 'PATH': '/usr/local/bin:/usr/bin:/bin', 'HOME': '/workspace'}
ARGS = ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--disable-dev-shm-usage', '--mute-audio']
URL = 'file:///workspace/tmp/JuGu/sky-war/index.html'

def main():
    with sync_playwright() as pw:
        b = pw.chromium.launch(headless=True, args=ARGS, env=ENV)
        ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, has_touch=True)
        page = ctx.new_page()
        errs, cons = [], []
        page.on('pageerror', lambda e: errs.append(str(e)[:500]))
        page.on('console', lambda m: cons.append(m.type + ': ' + m.text[:300]) if m.type in ('error', 'warning') else None)
        page.goto(URL)
        page.wait_for_timeout(1500)
        print('pageerrors:', errs)
        print('console:', cons[:20])
        st = page.evaluate('window.SW && SW.ui && SW.ui.state ? SW.ui.state() : null')
        print(json.dumps(st, ensure_ascii=False, indent=1))
        print('bootHidden:', page.evaluate("document.getElementById('boot').classList.contains('hidden')"))
        print('bootFatal:', page.evaluate("document.getElementById('bootFatal').textContent"))
        page.screenshot(path='/workspace/tmp/JuGu/sky-war/test/shots/smoke_title_mo.png')
        b.close()

if __name__ == '__main__':
    main()
