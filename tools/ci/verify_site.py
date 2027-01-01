#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""JuGu 통합 포털 — 정적 품질 게이트 (CI: push/PR 마다 실행, 실패 시 exit 1)

구성: JG STUDIO(게임·스튜디오) · JG:BEAT(음악) · JG:VIDEO(영상 스튜디오) · JG:TUBE(AI 영상) 4탭 포털 대문
  (업무용 iwap·irp·itp·eco-calc·eis·briefing·suviol-* 는 env 저장소로 이관 후 삭제)

검사 항목
  1) HTML 내부 리소스 경로(script/link/img/source/poster/CSS url) 및 내부 링크 존재
  2) HTML 인라인 스크립트·저장소 JS 문법(node --check) / gzip 내장 JSON 무결성
  3) 중복 id, 평문 비밀번호·API 키 노출
  4) Service Worker: CORE 파일 존재·캐시 버전·내비게이션 전략
  5) 핵심 회귀 마커(포털 잠금 / 4탭 JG STUDIO → JG:BEAT → JG:VIDEO → JG:TUBE / MY DIGITAL UNIVERSE / STILL FUNNY BGM,
     JG:VIDEO EPILOGUE #01 파일럿·파이프라인 보드, HEROES v6.0, JG:BEAT PWA·Media Session, 게임 진입 파일, 외부 CDN 미사용)

의존성: Python 3 표준 라이브러리 + Node.js(node --check). Playwright 불필요.
"""
import base64, gzip, json, os, re, subprocess, sys, tempfile, urllib.parse
from collections import defaultdict
from html.parser import HTMLParser

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
NODE = os.environ.get('NODE_BIN') or 'node'
fails, warns, passes = [], [], []

def ok(cond, msg):
    if cond: passes.append(msg)
    else: fails.append(msg)
    return bool(cond)

def warn(cond, msg):
    if not cond: warns.append(msg)

EXTERNAL_LINKS_ALLOWED = (
    'https://onenieks-maker.github.io/JuGu/',
)

class Parser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.ids, self.refs, self.scripts, self.styles, self.title, self.metas = [], [], [], [], '', []
        self._script = None; self._style = None; self._title = False
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if a.get('id'): self.ids.append(a['id'])
        for k in ('src', 'href', 'poster'):
            if a.get(k) is not None: self.refs.append((tag, k, a.get(k), a))
        if tag == 'meta': self.metas.append(a)
        if tag == 'script': self._script = {'attrs': a, 'buf': []}
        elif tag == 'style': self._style = []
        elif tag == 'title': self._title = True
    def handle_endtag(self, tag):
        if tag == 'script' and self._script is not None:
            self.scripts.append((self._script['attrs'], ''.join(self._script['buf']))); self._script = None
        elif tag == 'style' and self._style is not None:
            self.styles.append(''.join(self._style)); self._style = None
        elif tag == 'title': self._title = False
    def handle_data(self, d):
        if self._script is not None: self._script['buf'].append(d)
        elif self._style is not None: self._style.append(d)
        elif self._title: self.title += d

def js_syntax(code, module=False):
    suffix = '.mjs' if module else '.js'
    with tempfile.NamedTemporaryFile('w', suffix=suffix, delete=False, encoding='utf-8') as f:
        f.write(code); path = f.name
    try:
        r = subprocess.run([NODE, '--check', path], capture_output=True, text=True, timeout=90)
        return None if r.returncode == 0 else ((r.stderr or r.stdout).strip().splitlines()[:3])
    finally:
        try: os.unlink(path)
        except OSError: pass

def resolve(base_dir, ref):
    r = ref.split('#')[0].split('?')[0]
    if not r: return None
    r = urllib.parse.unquote(r)
    p = os.path.join(ROOT, r.lstrip('/')) if r.startswith('/') else os.path.normpath(os.path.join(base_dir, r))
    return p

def exists_target(p, is_dir_ok=True):
    if os.path.isdir(p): return os.path.exists(os.path.join(p, 'index.html')) if is_dir_ok else True
    return os.path.exists(p)

def is_external(v):
    return v.startswith(('http://', 'https://', '//'))

def main():
    # Node 사용 가능 확인
    try:
        v = subprocess.run([NODE, '--version'], capture_output=True, text=True, timeout=20)
        ok(v.returncode == 0, 'Node.js 사용 가능 (%s)' % (v.stdout.strip() or '?'))
    except Exception as e:
        ok(False, 'Node.js 미설치: %s' % e)

    # 1) 필수 페이지
    PAGES = ['index.html', 'jg-beat/index.html', 'jg-video/index.html', 'heroes/index.html', 'sky-war/index.html', 'kpop-idol-2027/index.html', 'pokemon-catch/index.html', 'three-kingdoms/index.html',
             'jihu-quest/index.html', 'pokemon-football/index.html', 'hyper-dodge/index.html', 'fight-heroes/index.html',
             't-log/index.html', 'jugu-racing-3d/index.html']
    for p in PAGES:
        ok(os.path.exists(os.path.join(ROOT, p)), '페이지 존재 %s' % p)

    # env 저장소로 이관한 업무용·브리핑 폴더는 JuGu 에서 삭제돼 있어야 한다
    for d in ('iwap', 'irp', 'itp', 'eco-calc', 'eis', 'briefing', 'suviol-ai-rules', 'suviol-e-engine'):
        ok(not os.path.exists(os.path.join(ROOT, d)), 'env 이관 폴더 삭제됨 %s/' % d)

    html_files = []
    for root, dirs, files in os.walk(ROOT):
        if '.git' in dirs: dirs.remove('.git')
        for f in files:
            if f.lower().endswith(('.html', '.htm')):
                html_files.append(os.path.join(root, f))
    html_files.sort()

    for path in html_files:
        rel = os.path.relpath(path, ROOT).replace(os.sep, '/')
        base_dir = os.path.dirname(path)
        raw = open(path, encoding='utf-8', errors='replace').read()
        p = Parser(); p.feed(raw); p.close()
        ok(bool(p.title.strip()), '[%s] <title> 있음' % rel)
        # viewport
        vp_ok = any(m.get('name') == 'viewport' for m in p.metas)
        ok(vp_ok, '[%s] viewport meta' % rel)
        # 중복 id
        cnt = defaultdict(int)
        for i in p.ids: cnt[i] += 1
        dups = sorted(k for k, n in cnt.items() if n > 1)
        ok(not dups, '[%s] 중복 id 없음 %s' % (rel, dups[:5] if dups else ''))
        # 리소스/링크
        missing, ext_res = [], []
        for tag, attr, val, a in p.refs:
            v = (val or '').strip()
            if not v or v.startswith(('#', 'data:', 'blob:', 'javascript:', 'mailto:', 'tel:')): continue
            if is_external(v):
                if tag != 'a' and not v.startswith(EXTERNAL_LINKS_ALLOWED):
                    ext_res.append(v)
                elif tag == 'a' and v not in EXTERNAL_LINKS_ALLOWED and not v.startswith('https://onenieks-maker.github.io/'):
                    pass  # 외부 참고 링크(EIS 원문 사이트 등)는 허용
                continue
            if attr == 'href' and tag == 'link' and ('canonical' in (a.get('rel') or '')): continue
            target = resolve(base_dir, v)
            if target and not exists_target(target):
                missing.append('%s:%s=%s' % (tag, attr, v))
        ok(not missing, '[%s] 로컬 리소스·링크 존재 %s' % (rel, missing[:5] if missing else ''))
        ok(not ext_res, '[%s] 외부 CDN 리소스 없음 %s' % (rel, ext_res[:3] if ext_res else ''))
        # CSS url()
        bad_css = []
        for st in p.styles:
            for m in re.findall(r'url\(\s*[\'"]?([^\'")]+)', st):
                if m.startswith(('data:', 'http', '#')): continue
                t = resolve(base_dir, m)
                if t and not exists_target(t): bad_css.append(m)
        ok(not bad_css, '[%s] 인라인 CSS url 경로 %s' % (rel, sorted(set(bad_css))[:4] if bad_css else ''))
        # 스크립트 문법
        bad_js = []
        for idx, (attrs, content) in enumerate(p.scripts):
            typ = (attrs.get('type') or '').strip().lower()
            if attrs.get('src') or not content.strip(): continue
            if typ in ('application/json', 'application/ld+json'):
                if attrs.get('id', '').endswith('-gz'):
                    try:
                        gzip.decompress(base64.b64decode(re.sub(r'\s+', '', content)))
                    except Exception as e:
                        bad_js.append('block %d gzip: %s' % (idx, str(e)[:60]))
                else:
                    try: json.loads(content)
                    except Exception as e: bad_js.append('block %d json: %s' % (idx, str(e)[:60]))
                continue
            if typ and typ not in ('text/javascript', 'application/javascript', 'module'):
                continue
            err = js_syntax(content, module=(typ == 'module'))
            if err: bad_js.append('block %d: %s' % (idx, (err[0] if isinstance(err, list) else err)[:120]))
        ok(not bad_js, '[%s] 인라인 JS/JSON 문법 %s' % (rel, bad_js[:2] if bad_js else ''))

    # 2) 저장소 JS 문법 + 외부 리소스(스크립트/스타일 CDN) 점검
    js_files, bad_js_files = [], []
    for root, dirs, files in os.walk(ROOT):
        if '.git' in dirs: dirs.remove('.git')
        for f in files:
            if f.endswith('.js'):
                js_files.append(os.path.join(root, f))
    for path in sorted(js_files):
        rel = os.path.relpath(path, ROOT).replace(os.sep, '/')
        code = open(path, encoding='utf-8', errors='replace').read()
        if not code.strip(): continue
        # type="module" 로 참조되거나 import/export 문이 있으면 ES module 로 검사
        is_mod = bool(re.search(r'^\s*(?:import|export)\s', code, re.M)) or '/assets/index-' in rel
        err = js_syntax(code, module=is_mod)
        if err and not is_mod:
            # Vite 번들러의 동적 ESM 청크(예: heic2any)는 import/export 문 없이 배포될 수 있다 — module 로 재검사
            if js_syntax(code, module=True) is None:
                err = None
        if err: bad_js_files.append('%s: %s' % (rel, (err[0] if isinstance(err, list) else err)[:120]))
    ok(not bad_js_files, '저장소 JS 문법(%d files) %s' % (len(js_files), bad_js_files[:2] if bad_js_files else ''))

    # 3) 비밀·평문 비밀번호 스캔
    SECRET_RE = re.compile(r'(?:AIza[0-9A-Za-z_\-]{20,}|AQ\.[0-9A-Za-z_\-]{20,}|sk-[0-9A-Za-z_\-]{20,}|ghp_[0-9A-Za-z]{20,}|xox[baprs]-[0-9A-Za-z\-]{10,})')
    secret_hits = []
    for root, dirs, files in os.walk(ROOT):
        if '.git' in dirs: dirs.remove('.git')
        for f in files:
            if not f.lower().endswith(('.html', '.js', '.css', '.json', '.md', '.txt', '.yml', '.yaml', '.py')): continue
            rel = os.path.relpath(os.path.join(root, f), ROOT).replace(os.sep, '/')
            if rel.startswith('tools/ci/'): continue
            txt = open(os.path.join(root, f), encoding='utf-8', errors='replace').read()
            # [2026-12-27] 내장 base64 data URI(음원·영상)는 바이너리라 키 패턴과 우연히 겹칠 수 있어(오탐) 스캔 전에 제거
            txt = re.sub(r'data:[a-z0-9.+\-]+/[a-z0-9.+\-]+;base64,[A-Za-z0-9+/=]+', 'data:;base64,...', txt, flags=re.I)
            for m in SECRET_RE.findall(txt): secret_hits.append('%s:%s...' % (rel, m[:8]))
    ok(not secret_hits, 'API 키·토큰 노출 0 %s' % (secret_hits[:3] if secret_hits else ''))
    _portal = open(os.path.join(ROOT, 'index.html'), encoding='utf-8', errors='replace').read()
    ok('type="password"' not in _portal and 'CODE_HASH' not in _portal and 'gate-code' not in _portal
       and 'id="gate-go"' in _portal and '입장하기' in _portal and 'ENTER PORTAL' in _portal
       and 'function enterPortal' in _portal, '포털 대문: 비밀번호 입력·해시 검증 제거, 원클릭 입장 버튼(입장하기/ENTER PORTAL)')

    # 4) Service Worker
    for rel in ('jihu-quest/sw.js', 'three-kingdoms/sw.js'):
        path = os.path.join(ROOT, rel)
        if not ok(os.path.exists(path), 'SW 존재 %s' % rel): continue
        sw = open(path, encoding='utf-8').read()
        m = re.search(r"CACHE\s*=\s*'([^']+)'", sw)
        ok(bool(m), '[%s] CACHE 버전 상수' % rel)
        core = re.search(r'CORE\s*=\s*\[(.*?)\]', sw, re.S)
        items = re.findall(r"'([^']+)'", core.group(1)) if core else []
        miss = [it for it in items if it not in ('./', './index.html')
                and not os.path.exists(os.path.normpath(os.path.join(ROOT, os.path.dirname(rel), it)))]
        ok(not miss, '[%s] CORE 파일 존재 %s' % (rel, miss[:3]))
        ok('fetch(request)' in sw or 'fetch(req)' in sw, '[%s] fetch 핸들러' % rel)
        is_nav_first = ('isHTML' in sw and ('fetch(' in sw.split('isHTML', 1)[1][:400]))
        ok(is_nav_first, '[%s] HTML 내비게이션 네트워크 우선(구버전 잔존 방지)' % rel)
        ok(bool(re.search(r'caches\s*\.\s*keys\(\)', sw)) and bool(re.search(r'caches\s*\.\s*delete\(', sw)), '[%s] 구버전 캐시 정리' % rel)
        ok('precache' in sw or 'addAll' in sw, '[%s] 프리캐시 수행' % rel)

    # 5) 핵심 회귀 마커
    H = lambda rel: open(os.path.join(ROOT, rel), encoding='utf-8', errors='replace').read()
    portal = H('index.html')
    ok('id="gate"' in portal and 'id="gate-go"' in portal, '포털: 시네마틱 대문 화면 요소')
    ok('id="gate-code"' not in portal and 'type="password"' not in portal and 'CODE_HASH' not in portal and 'gate-err' not in portal,
       '포털: 대문 비밀번호 입력·해시 검증 제거(원클릭 입장)')
    ok('입장하기' in portal and 'ENTER PORTAL' in portal and 'id="gate-go"' in portal and 'type="submit"' in portal,
       '포털: 입장하기 / ENTER PORTAL 원클릭 버튼')
    ok("sessionStorage.getItem(GATE_KEY)" in portal and "sessionStorage.setItem(GATE_KEY, '1')" in portal, '포털: sessionStorage 입장 유지')
    for label in ('JG STUDIO', 'JG:BEAT', 'JG:VIDEO', 'JG:TUBE'):
        ok(('>%s<' % label) in portal, '포털: 폴더 탭 %s' % label)
    ok('id="tab-game"' in portal and 'id="panel-game"' in portal and 'id="link-jgbeat"' in portal and 'href="./jg-beat/"' in portal
       and 'id="link-jgvideo"' in portal and 'href="./jg-video/"' in portal and 'id="link-jgtube"' in portal and 'href="./jg-tube/"' in portal,
       '포털: JG STUDIO 탭(panel-game) · JG:BEAT(./jg-beat/) · JG:VIDEO(./jg-video/) · JG:TUBE(./jg-tube/) 링크')
    ok(0 <= portal.find('id="tab-game"') < portal.find('id="link-jgbeat"') < portal.find('id="link-jgvideo"') < portal.find('id="link-jgtube"')
       and portal.find('>JG STUDIO<') < portal.find('>JG:BEAT<') < portal.find('>JG:VIDEO<') < portal.find('>JG:TUBE<'),
       '포털: 폴더 순서 JG STUDIO → JG:BEAT → JG:VIDEO → JG:TUBE')
    ok('grid-template-columns: repeat(4, minmax(0, 1fr))' in portal.split('.folders {', 1)[1].split('}', 1)[0]
       and '.folder-tab.video { --tab-accent: var(--video); }' in portal,
       '포털: 4탭 그리드(repeat(4)) · JG:VIDEO 탭 액센트')
    ok('aria-controls="panel-game" aria-selected="true"' in portal, '포털: JG STUDIO 탭 선택 상태(aria-selected=true)')
    ok('<section class="panel" id="panel-game" role="tabpanel" aria-labelledby="tab-game">' in portal, '포털: JG STUDIO 패널 기본 표시(hidden 없음)')
    for gone in ('id="tab-jugu"', 'id="panel-jugu"', 'id="link-briefing"', 'data-tab="jugu"', 'href="./briefing/"'):
        ok(gone not in portal, '포털: JUGU·BRIEFING 탭 제거(%s)' % gone)
    for gone in ('"./iwap/"', '"./irp/"', '"./eco-calc/"', '"./eis/"', '"./itp/"', '"./briefing/"', '"./suviol-ai-rules/"', '"./suviol-e-engine/"'):
        ok(gone not in portal, '포털: env 이관 앱 링크 없음(%s)' % gone)
    for gone in ('SUVIOL E-ENGINE', 'SUVIOL AI RULES', 'BRIEFING', 'ECO INTELLIGENCE', 'GAME(study)'):
        ok(gone not in portal, '포털: 삭제된 표기 없음(%s)' % gone)
    ok(portal.count('MY DIGITAL UNIVERSE') >= 3, '포털: MY DIGITAL UNIVERSE 문구(게이트 모바일·헤더·푸터) %d곳' % portal.count('MY DIGITAL UNIVERSE'))
    ok('id="bgm"' in portal and 'src="./jg-beat/media/t5_01_still_funny.mp3"' in portal and 'id="bgm-toggle"' in portal,
       '포털: BGM STILL FUNNY(t5_01_still_funny.mp3) · 헤더 토글')
    ok('t2_02_level_up.mp3' not in portal, '포털: 구 BGM(R2D Level up) 잔존 없음')
    ok('Portal HOME' in H('jg-beat/index.html') and 'id="topHome"' in H('jg-beat/index.html'), 'JG:BEAT: 🏠 Portal HOME 링크')
    jugu_hrefs = re.findall(r'<a class="card" href="([^"]+)"', portal)
    ok(jugu_hrefs[:6] == ['./heroes/', './sky-war/', './kpop-idol-2027/', './fight-heroes/', './jugu-racing-3d/', './t-log/'], '포털: JG STUDIO HEROES → SKY WAR → K-POP IDOL SUCCESS 2027 → FIGHT HEROES → JuGu Racing 3D → T-Log(./t-log/) 순서 %s' % jugu_hrefs[:6])
    _jr_card = portal.split('href="./jugu-racing-3d/"', 1)[1].split('</a>', 1)[0] if 'href="./jugu-racing-3d/"' in portal else ''
    ok('🏎️' in _jr_card and 'JuGu Racing 3D' in _jr_card and portal.find('href="./jugu-racing-3d/"') < portal.find('href="./t-log/"'), '포털: JuGu Racing 3D 카드(🏎️) — T-Log 바로 위')
    ok('href="./t-log/"' in portal and 'TRAVEL-LOG' not in portal, '포털: T-Log 카드 현행 경로(./t-log/) · 구 TRAVEL-LOG 링크 제거')
    _t404 = H('t-log/404.html')
    ok("var base = '/JuGu/t-log/'" in _t404 and 'TRAVEL-LOG' not in _t404, 'T-Log 404 폴백: base=/JuGu/t-log/ · 구 TRAVEL-LOG 경로 제거')
    _r404_path = os.path.join(ROOT, '404.html')
    _r404 = open(_r404_path, encoding='utf-8', errors='replace').read() if os.path.exists(_r404_path) else ''
    ok("var TLOG = '/JuGu/t-log/'" in _r404 and "var ROOT = '/JuGu/'" in _r404 and 'l.replace(' in _r404,
       '루트 404 폴백(GitHub Pages): /JuGu/t-log/<path> → /JuGu/t-log/#/<path> · 그 밖의 /JuGu/ 경로 → /JuGu/ 포털')
    _sw_card = portal.split('href="./sky-war/"', 1)[1].split('</a>', 1)[0] if 'href="./sky-war/"' in portal else ''
    ok('✈️' in _sw_card and 'HEROES: SKY WAR' in _sw_card, '포털: HEROES: SKY WAR 카드(✈️) — HEROES: RISE OF LEGENDS 바로 아래')
    ok(0 < portal.find('href="./heroes/"') < portal.find('href="./sky-war/"') < portal.find('href="./kpop-idol-2027/"') < portal.find('href="./fight-heroes/"'),
       '포털: K-POP 카드 위치 — SKY WAR 바로 아래 · FIGHT HEROES 위')
    _kp_card = portal.split('href="./kpop-idol-2027/"', 1)[1].split('</a>', 1)[0] if 'href="./kpop-idol-2027/"' in portal else ''
    ok('🎤' in _kp_card and 'K-POP IDOL SUCCESS 2027' in _kp_card and 'K-POP 엔터 경영 시뮬레이션' in _kp_card, '포털: K-POP IDOL SUCCESS 2027 카드(🎤·한 줄 설명) — SKY WAR 바로 아래')
    _fh_card = portal.split('href="./fight-heroes/"', 1)[1].split('</a>', 1)[0] if 'href="./fight-heroes/"' in portal else ''
    ok('🥊' in _fh_card and 'FIGHT HEROES : 대격돌' in _fh_card and '1v1' in _fh_card and '3v3' in _fh_card, '포털: FIGHT HEROES : 대격돌 카드(🥊·1v1·3v3) — K-POP 카드 아래')
    ok(jugu_hrefs[6:] == ['./pokemon-catch/', './three-kingdoms/', './jihu-quest/', './pokemon-football/', './hyper-dodge/'], '포털: 게임 5종 링크 %s' % jugu_hrefs[6:])
    # 최근 실행 기록(jugu_portal_history_v1) — 게임 카드 11개 아래 · 개별/전체 지우기 · 게임 세이브 키 비침범
    _pg = portal.split('<section class="panel" id="panel-game"', 1)[1].split('</section>', 1)[0] if '<section class="panel" id="panel-game"' in portal else ''
    ok('<section class="recent" id="recent" aria-labelledby="recent-title" hidden>' in _pg and 'id="recent-list"' in _pg and 'id="recent-clear"' in _pg and '최근 실행' in _pg and 'RECENTLY PLAYED' in _pg and '전체 지우기' in _pg and _pg.find('href="./hyper-dodge/"') < _pg.find('id="recent"'),
       '포털: 최근 실행 섹션(숨김 기본·전체 지우기) — 게임 카드 11개 아래(panel-game 내부)')
    _app_ids = ('heroes', 'sky-war', 'kpop-idol-2027', 'fight-heroes', 'jugu-racing-3d', 't-log', 'pokemon-catch', 'three-kingdoms', 'jihu-quest', 'pokemon-football', 'hyper-dodge', 'jg-beat', 'jg-video', 'jg-tube')
    _miss_ids = [a for a in _app_ids if ('data-app-id="%s"' % a) not in portal]
    ok(not _miss_ids, '포털: 최근 실행 대상 앱 ID 14개(게임 카드 11 + 폴더 탭 3) %s' % (_miss_ids[:4] or ''))
    _recent_block = portal.split('<!-- [RECENT] 최근 실행 기록 모듈 -->', 1)[1].split('</script>', 1)[0] if '<!-- [RECENT] 최근 실행 기록 모듈 -->' in portal else ''
    ok('HISTORY_KEY = \'jugu_portal_history_v1\'' in _recent_block and 'localStorage.getItem(HISTORY_KEY)' in _recent_block and 'localStorage.setItem(HISTORY_KEY' in _recent_block and 'localStorage.removeItem' not in _recent_block and 'localStorage.clear' not in _recent_block,
       '포털: 최근 실행 — 전용 키 jugu_portal_history_v1 읽기·쓰기만 수행')
    ok(bool(_recent_block) and 'button.recent-del' in _recent_block and "id = btn.getAttribute('data-del')" in _recent_block and 'items = []; save(); render();' in _recent_block,
       '포털: 최근 실행 — 개별 삭제(×)·전체 지우기 버튼 동작')
    ok(bool(_recent_block) and all(k not in _recent_block for k in ('heroes_rise_active_profile', 'skw_save_v1', 'kpop2027_save_v1', 'jq:state:v1', 'pk_seen_v1')),
       '포털: 최근 실행 모듈 — 게임 세이브 키 비침범(읽기·쓰기·삭제 없음)')
    ok('eco-law' not in portal, '포털: 삭제된 eco-law 링크 없음')
    # 대문 게이트: 8 GAMES 삭제 · 8개 모듈(4행×2열 좌우 균형 · 2026-12-27 SKY WAR 추가)
    _gate = portal.split('class="g-modules"', 1)[1].split('</ul>', 1)[0] if 'class="g-modules"' in portal else ''
    _gate_items = re.findall(r'<li[^>]*>(.*?)</li>', _gate, re.S)
    ok('8 GAMES' not in portal, '포털: 대문 게이트 8 GAMES 항목 삭제')
    ok(len(_gate_items) == 9 and all(lbl in _gate for lbl in ('JG STUDIO', 'JG:BEAT', 'JG:VIDEO', 'JG:TUBE', 'HEROES', 'SKY WAR', 'FIGHT HEROES', 'JUGU RACING 3D', 'T-LOG')),
       '포털: 대문 게이트 9개 모듈(SKY WAR·JuGu Racing 3D 추가) %s' % [re.sub(r'<[^>]+>', ' ', it).split()[0] if re.sub(r'<[^>]+>', ' ', it).split() else '?' for it in _gate_items])
    _swh = H('sky-war/index.html')
    ok('<title>HEROES: SKY WAR</title>' in _swh and 'skw_save_v1' in _swh, 'SKY WAR: 타이틀·세이브 키')
    ok('id="hgBack"' in _swh and 'id="stBack"' in _swh and "addEventListener('popstate'" in _swh, 'SKY WAR: 상단 뒤로(‹)·시스템 popstate 직전 화면 복귀')

    # K-POP IDOL SUCCESS 2027 — 포털 SKY WAR 바로 아래 카드 · 리소스 6장+7곡 · 뒤로가기 · 세이브 키
    _kp = H('kpop-idol-2027/index.html')
    ok('<title>K-POP IDOL SUCCESS 2027</title>' in _kp and 'kpop2027_save_v1' in _kp, 'K-POP IDOL 2027: 타이틀·세이브 키(kpop2027_save_v1)')
    ok('id="btn-back"' in _kp and 'id="btn-back-bottom"' in _kp and 'data-nav-back' in _kp and "addEventListener('popstate'" in _kp
       and 'history.back()' in _kp and "location.href = '../'" in _kp,
       'K-POP IDOL 2027: 상단 ‹ · 하단 뒤로 · popstate 직전 화면 복귀 → 루트에서 ../ 규칙')
    _kp_videos = ['audition', 'audition_m', 'debut', 'debut_m', 'chart1', 'viral', 'viral_m', 'cf', 'fanmeeting', 'fanmeeting_m', 'tour', 'press', 'practice', 'awards', 'awards_m']
    _kp_assets = ['assets/img/hero-stage.jpg', 'assets/img/hq-building.jpg', 'assets/img/group-girl.jpg', 'assets/img/group-boy.jpg', 'assets/img/idol-solo.jpg', 'assets/img/concert.jpg',
                  'assets/audio/main-theme.mp3', 'assets/audio/bgm-kpop.mp3', 'assets/audio/bgm-hiphop.mp3', 'assets/audio/bgm-edm.mp3', 'assets/audio/bgm-ballad.mp3', 'assets/audio/bgm-rnb.mp3', 'assets/audio/concert.mp3'] + \
                 ['assets/video/%s.mp4' % v for v in _kp_videos] + ['assets/video/%s.jpg' % v for v in _kp_videos]
    _kp_missing = [a for a in _kp_assets if not os.path.exists(os.path.join(ROOT, 'kpop-idol-2027', a))]
    _kp_unref = [a for a in _kp_assets if a not in _kp]
    ok(not _kp_missing and not _kp_unref, 'K-POP IDOL 2027: 이미지 6 · 오디오 7 · 이벤트 영상 15(기본 10+남자 5)+포스터 15 파일 존재 및 index.html 참조 %s' % ((_kp_missing + _kp_unref)[:4] or ''))
    _kp_vbad = []
    for _v in _kp_videos:
        _vp = os.path.join(ROOT, 'kpop-idol-2027/assets/video', _v + '.mp4')
        if os.path.exists(_vp):
            _sz = os.path.getsize(_vp)
            with open(_vp, 'rb') as _f: _magic = _f.read(12)
            if not (100 * 1024 <= _sz <= 1536 * 1024) or b'ftyp' not in _magic: _kp_vbad.append('%s:%d' % (_v, _sz))
        _jp = os.path.join(ROOT, 'kpop-idol-2027/assets/video', _v + '.jpg')
        if os.path.exists(_jp):
            _jsz = os.path.getsize(_jp)
            if not (10 * 1024 <= _jsz <= 120 * 1024): _kp_vbad.append('%s.jpg:%d' % (_v, _jsz))
    ok(not _kp_vbad, 'K-POP IDOL 2027: 이벤트 영상 15종 MP4 용량(100KB~1.5MB)·ftyp 헤더 + 포스터 JPG 15종 %s' % (_kp_vbad[:4] or ''))
    ok('EVENT FILM' in _kp and 'playEventVideo' in _kp and 'id="cinema-video"' in _kp and 'playsinline' in _kp and 'webkit-playsinline' in _kp and 'autoplay' in _kp and 'muted' in _kp,
       'K-POP IDOL 2027: 이벤트 영상 시네마 모달(video · playsinline · muted · autoplay · EVENT FILM)')
    ok('건너뛰기' in _kp and '소리 켜기' in _kp and 'cinema-progress' in _kp and 'vc-skip' in _kp,
       'K-POP IDOL 2027: 이벤트 영상 건너뛰기·소리 켜기·진행바 UI')
    ok(all(('data-act="films-open"' in _kp or 'films-open' in _kp) and ('film-play' in _kp) for _ in [1]) and 'film-tag' in _kp,
       'K-POP IDOL 2027: 이벤트 영상 갤러리(다시 보기 15종 · ♂ 남자 태그)')
    _kp_bad_ev = [ev for ev in ("playEventVideo('audition'", "playEventVideo('debut'", "playEventVideo('chart1'", "playEventVideo('viral'", "playEventVideo('cf'",
                               "playEventVideo('fanmeeting'", "playEventVideo('tour'", "playEventVideo('practice'", "playEventVideo('awards'") if ev not in _kp]
    if not ("ev.id === 'scandal'" in _kp and "vid = 'press'" in _kp): _kp_bad_ev.append('press(scandal)')
    ok(not _kp_bad_ev, 'K-POP IDOL 2027: 이벤트 영상 10종 트리거 연결 %s' % (_kp_bad_ev[:3] or ''))
    # 성별 자동 분기 — 남자 연습생·남자 과반 그룹이면 *_m 5종, 대상 인자를 트리거마다 전달
    _kp_branch = all(x in _kp for x in ('MALE_VARIANTS', 'V.genderOf', 'V.resolveId', "return vid + '_m'", 'audition_m', 'debut_m', 'viral_m', 'fanmeeting_m', 'awards_m'))
    _kp_targets = [
        ("playEventVideo('audition', { sub: res.trainee.name + ' · ' + res.trainee.grade + '등급 발탁!' }, null, res.trainee)", 'audition_m(target=res.trainee)'),
        ("}, showResult, ms);", 'debut_m(target=ms)'),
        ("}, showResult, actMembers);", 'viral_m/fanmeeting_m(target=actMembers)'),
        ('UI.playEventVideo(vid, extra, showModal, vtarget)', 'hit_song→viral_m(target=vtarget)'),
        ('}, showModal, awardTarget);', 'awards_m(target=awardTarget)'),
    ]
    _kp_bt = [nm for frag, nm in _kp_targets if frag not in _kp]
    ok(_kp_branch and not _kp_bt, 'K-POP IDOL 2027: 이벤트 영상 성별 자동 분기(*_m 5종 · 전원 남성/남성 과반 · 트리거 대상 전달) %s' % (_kp_bt[:3] or ''))

    jb = H('jg-beat/index.html')
    ok('<title>JG:BEAT</title>' in jb and 'R2D' in jb, 'JG:BEAT: 타이틀·앨범 R2D')
    ok(os.path.isdir(os.path.join(ROOT, 'jg-beat/media')), 'JG:BEAT: media 폴더')
    # JG:BEAT PWA + Media Session(백그라운드 재생·상단 알림바)
    mf_p = os.path.join(ROOT, 'jg-beat/manifest.webmanifest')
    if ok(os.path.exists(mf_p), 'JG:BEAT: manifest.webmanifest 존재'):
        try:
            mf = json.load(open(mf_p, encoding='utf-8'))
        except Exception as e:
            mf = {}; ok(False, 'JG:BEAT: manifest JSON 파싱 %s' % str(e)[:60])
        icons = mf.get('icons') or []
        sizes = {i.get('sizes') for i in icons}
        ok(mf.get('name') == 'JG:BEAT' and mf.get('short_name') == 'JG:BEAT' and mf.get('start_url') == './' and mf.get('scope') == './' and mf.get('display') == 'standalone',
           'JG:BEAT: manifest name/short_name/start_url/scope/display(standalone)')
        ok('192x192' in sizes and '512x512' in sizes and all(os.path.exists(os.path.join(ROOT, 'jg-beat', i.get('src', ''))) for i in icons),
           'JG:BEAT: manifest 아이콘 192/512 파일 존재')
        ok(bool(mf.get('theme_color')), 'JG:BEAT: manifest theme_color')
    ok('rel="manifest"' in jb and 'name="theme-color"' in jb and 'rel="apple-touch-icon"' in jb, 'JG:BEAT: PWA 메타(manifest·theme-color·apple-touch-icon)')
    swp = os.path.join(ROOT, 'jg-beat/sw.js')
    if ok(os.path.exists(swp), 'JG:BEAT: sw.js 존재'):
        jbsw = open(swp, encoding='utf-8').read()
        ok(bool(re.search(r"CACHE\s*=\s*'([^']+)'", jbsw)), 'JG:BEAT: sw.js CACHE 버전 상수')
        ok('mp3' in jbsw and 'mp4' in jbsw and "headers.has('range')" in jbsw and "destination === 'audio'" in jbsw,
           'JG:BEAT: sw.js 미디어(.mp3/.mp4·Range·audio/video) 비가로채기')
        ok('isHTML' in jbsw and 'fetch(' in jbsw.split('isHTML', 1)[1][:400], 'JG:BEAT: sw.js HTML 내비게이션 네트워크 우선')
        ok(bool(re.search(r'caches\s*\.\s*keys\(\)', jbsw)) and bool(re.search(r'caches\s*\.\s*delete\(', jbsw)), 'JG:BEAT: sw.js 구버전 캐시 정리')
        ok('precache' in jbsw, 'JG:BEAT: sw.js 프리캐시')
    ok(all(("set('%s'" % a) in jb for a in ('play', 'pause', 'stop', 'seekto', 'seekbackward', 'seekforward', 'previoustrack', 'nexttrack'))
       and 'setPositionState' in jb and 'playbackState' in jb and 'visibilitychange' in jb and "serviceWorker.register('./sw.js'" in jb,
       'JG:BEAT: Media Session 핸들러 8종·playbackState·positionState·SW 등록')
    # 모바일 상단 헤더: 브랜드(JG:BEAT) 한 줄 고정 + 좁은 화면에서 우측 버튼과 겹치지 않도록 상태 라벨 숨김
    ok(bool(re.search(r'\.brand-row\{[^}]*flex-wrap:wrap', jb)) and bool(re.search(r'\.brand\{[^}]*flex:none', jb))
       and bool(re.search(r'\.brand-name\{[^}]*white-space:nowrap', jb))
       and 'brand-row:has(.gh-home:not([hidden])) .topbar-status{display:none}' in jb,
       'JG:BEAT: 모바일 상단 헤더 — 브랜드 한 줄 고정(nowrap·flex:none)·좁은 화면 상태 라벨 숨김')

    # JG:VIDEO — EPILOGUE #01 · STILL FUNNY 1분 제작기 파일럿 + 5단계 파이프라인 보드
    jv = H('jg-video/index.html')
    ok('<title>JG:VIDEO</title>' in jv and 'data-wide' in jv, 'JG:VIDEO: 타이틀 · data-wide')
    ok('EPILOGUE #01 · STILL FUNNY (이러지도 저러지도)' in jv, 'JG:VIDEO: EPILOGUE #01 · STILL FUNNY 타이틀')
    ok('id="video"' in jv and 'src="./media/still_funny_making.mp4"' in jv and 'poster="./media/still_funny_making_poster.jpg"' in jv,
       'JG:VIDEO: 기본 로드 영상 still_funny_making.mp4 · 포스터')
    ok(os.path.exists(os.path.join(ROOT, 'jg-video/media/still_funny_making.mp4'))
       and os.path.exists(os.path.join(ROOT, 'jg-video/media/still_funny_making_poster.jpg')),
       'JG:VIDEO: media/still_funny_making.mp4 · poster 파일 존재')
    ok('id="archive-list"' in jv and "id: 'ep01'" in jv and '../jg-beat/media/mv_still_funny.mp4' in jv,
       'JG:VIDEO: 작품 아카이브 카드(EPILOGUE #01 + JG:BEAT 뮤직비디오)')
    ok('기획·제작 5단계 파이프라인' in jv and all(("id: '%s'" % s) in jv for s in ('s1', 's2', 's3', 's4', 's5'))
       and 'localStorage' in jv and 'textarea' in jv and 'data-memo' in jv,
       'JG:VIDEO: 5단계 파이프라인 보드(대본 메모·보이스·Suno BGM·AI 영상·유튜브 업로드) localStorage 저장')
    ok('id="btn-back"' in jv and 'id="btn-back-bottom"' in jv and "addEventListener('popstate'" in jv
       and 'history.back()' in jv and "location.href = '../'" in jv,
       'JG:VIDEO: 상단 ‹ · 하단 뒤로 · popstate 직전 뷰 복귀 → 최상단 포털 ../ 규칙')
    ok('id="btn-fs"' in jv and 'fs-rotate' in jv and "screen.orientation.lock('landscape')" in jv,
       'JG:VIDEO: 전체화면 · 가로 회전 폴백')
    _v = os.path.join(ROOT, 'jg-video/media/still_funny_making.mp4')
    if os.path.exists(_v):
        ok(10 * 1024 * 1024 <= os.path.getsize(_v) <= 26 * 1024 * 1024, 'JG:VIDEO: 파일럿 MP4 용량 10~26MB (%d bytes)' % os.path.getsize(_v))

    hx = H('heroes/index.html'); hd = H('heroes/js/data.js'); hu = H('heroes/js/universe_data.js')
    ok('D.GAME_VERSION = 4' in hu, 'HEROES: GAME_VERSION 4 (v3.2)')
    ok('CHAPTER_COUNT: 40' in hu and 'D.PLAYABLE_CHAPTER_MAX = 40' in hu, 'HEROES: 40챕터')
    ok('DOOMSDAY' in hu, 'HEROES: DOOMSDAY 정의')
    ok('id="portalHome"' in hx and 'href="../"' in hx and 'Portal HOME' in hx, 'HEROES: 🏠 Portal HOME 링크')
    for js in ('heroes/js/universe_data.js', 'heroes/js/universe_ui.js', 'heroes/js/battle.js', 'heroes/js/save.js', 'heroes/js/vendor/three.min.js'):
        ok(os.path.exists(os.path.join(ROOT, js)), 'HEROES: %s 존재' % js)

    for g in ('pokemon-catch/index.html', 'three-kingdoms/index.html', 'jihu-quest/index.html', 'pokemon-football/index.html', 'hyper-dodge/index.html'):
        ok(os.path.exists(os.path.join(ROOT, g)), '게임: %s 존재' % g)
    _tk_dir = os.path.join(ROOT, 'three-kingdoms/assets')
    _tk_js = sorted(f for f in (os.listdir(_tk_dir) if os.path.isdir(_tk_dir) else []) if f.startswith('index-') and f.endswith('.js'))
    ok(len(_tk_js) > 0, '게임: three-kingdoms 번들 (%s)' % (', '.join(_tk_js) or '없음'))
    _jq_dir = os.path.join(ROOT, 'jihu-quest/assets')
    _jq_js = sorted(f for f in (os.listdir(_jq_dir) if os.path.isdir(_jq_dir) else []) if f.startswith('index-') and f.endswith('.js'))
    ok(len(_jq_js) > 0, '게임: jihu-quest 번들 (%s)' % (', '.join(_jq_js) or '없음'))

    # 결과 출력
    print('PASS %d · FAIL %d · WARN %d' % (len(passes), len(fails), len(warns)))
    for w in warns: print('  WARN', w)
    for f in fails: print('  FAIL', f)
    if fails:
        print('\nQUALITY GATE: FAILED')
        return 1
    print('\nQUALITY GATE: PASSED')
    return 0

if __name__ == '__main__':
    sys.exit(main())
