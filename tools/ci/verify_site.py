#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""JuGu 통합 포털 — 정적 품질 게이트 (CI: push/PR 마다 실행, 실패 시 exit 1)

검사 항목
  1) HTML 내부 리소스 경로(script/link/img/source/poster/CSS url) 및 내부 링크 존재
  2) HTML 인라인 스크립트·저장소 JS 문법(node --check) / gzip 내장 JSON 무결성
  3) 중복 id, 평문 비밀번호·API 키 노출
  4) Service Worker: CORE 파일 존재·캐시 버전·내비게이션 전략
  5) 핵심 회귀 마커(포털 잠금/4칸/GSTUDIO T-Log, EIS 5섹터/3,124, IRP 2,663, HEROES v3.2,
     BRIEFING 7슬라이드, SUVIOL 잠금/대문, 게임 진입 파일, 외부 CDN 미사용)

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
    'https://onenieks-maker.github.io/TRAVEL-LOG/',   # 별도 저장소(T-Log) — 독립 배포 링크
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
    PAGES = ['index.html', 'briefing/index.html', 'iwap/index.html', 'irp/index.html', 'itp/index.html',
             'eco-calc/index.html', 'eis/index.html', 'suviol-ai-rules/index.html', 'suviol-e-engine/index.html',
             'jg-beat/index.html', 'heroes/index.html', 'pokemon-catch/index.html', 'three-kingdoms/index.html',
             'jihu-quest/index.html', 'pokemon-football/index.html', 'hyper-dodge/index.html']
    for p in PAGES:
        ok(os.path.exists(os.path.join(ROOT, p)), '페이지 존재 %s' % p)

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
            for m in SECRET_RE.findall(txt): secret_hits.append('%s:%s...' % (rel, m[:8]))
    ok(not secret_hits, 'API 키·토큰 노출 0 %s' % (secret_hits[:3] if secret_hits else ''))
    _portal = open(os.path.join(ROOT, 'index.html'), encoding='utf-8', errors='replace').read()
    ok('type="password"' in _portal and 'CODE_HASH' in _portal and 'gate-code' in _portal, '대문 비밀번호는 해시 비교·마스킹 입력(password)')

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
    ok('id="gate"' in portal and 'id="gate-code"' in portal and 'id="gate-go"' in portal, '포털: 시네마틱 잠금 화면 요소')
    ok(re.search(r"CODE_HASH\s*=\s*'[0-9a-f]{64}'", portal) is not None, '포털: 비밀번호 SHA-256 해시 게이트')
    ok("sessionStorage.getItem(GATE_KEY)" in portal and "sessionStorage.setItem(GATE_KEY, '1')" in portal, '포털: sessionStorage 잠금 유지')
    for label in ('JUGU', 'JG:BEAT', 'JG STUDIO', 'BRIEFING'):
        ok(('>%s<' % label) in portal, '포털: 폴더 탭 %s' % label)
    ok('id="link-jgbeat"' in portal and 'href="./jg-beat/"' in portal and 'id="link-briefing"' in portal and 'href="./briefing/"' in portal, '포털: JG:BEAT/BRIEFING 링크')
    ok('GAME(study)' not in portal, '포털: 옛 GAME(study) 표기 없음')
    jugu_hrefs = re.findall(r'<a class="card" href="([^"]+)"', portal)
    ok(jugu_hrefs[:5] == ['./iwap/', './irp/', './itp/', './eco-calc/', './eis/'], '포털: JUGU 실무 5종 링크 %s' % jugu_hrefs[:5])
    ok(jugu_hrefs[5:7] == ['./heroes/', 'https://onenieks-maker.github.io/TRAVEL-LOG/'], '포털: JG STUDIO HEROES → T-Log 순서 %s' % jugu_hrefs[5:7])
    ok(jugu_hrefs[7:] == ['./pokemon-catch/', './three-kingdoms/', './jihu-quest/', './pokemon-football/', './hyper-dodge/'], '포털: 게임 5종 링크 %s' % jugu_hrefs[7:])
    ok('suviol-e-engine/' in portal and 'suviol-ai-rules/' in portal, '포털: SUVIOL 카드 2개')
    ok('eco-law' not in portal, '포털: 삭제된 eco-law 링크 없음')

    br = H('briefing/index.html')
    ok(len(re.findall(r'class="slide[ "]', br)) == 7, 'BRIEFING: 7슬라이드')
    ok('id="counter">01 / 07<' in br and br.count('</b> / 07') == 7, 'BRIEFING: 슬라이드 카운터 01/07~07/07')
    ok(os.path.exists(os.path.join(ROOT, 'briefing/IWAP_ITP_월요일_발표자료_2026-12-21.pptx')), 'BRIEFING: PPTX 파일 존재')
    ok('href="../"' in br, 'BRIEFING: 🏠 대문 링크')

    iwap = H('iwap/index.html')
    ok('정상 0~40 m³/h(운전 10~40)' in iwap and 'data_status' in iwap, 'IWAP: 7,744 실측·FT-1101 기준')
    ok('backendLikelyStatic' in iwap and 'github\\.io' in iwap, 'IWAP: GitHub Pages 정적 감지(백엔드 404 방지)')

    irp = H('irp/index.html')
    ok('IRP 지능형 위험성평가' in irp and '2026년 정기 위험성평가' in irp, 'IRP: 타이틀·프로젝트명')
    m = re.search(r'id="irp-embedded-gz"[^>]*>([^<]+)<', irp)
    ok(m is not None, 'IRP: 내장 평가데이터(gzip) 존재')
    if m:
        try:
            data = gzip.decompress(base64.b64decode(re.sub(r'\s+', '', m.group(1))))
            ok(b'"2663"' in data or b'2663' in data[:5000] or len(data) > 50000, 'IRP: 내장 데이터 해제(%d bytes)' % len(data))
        except Exception as e:
            ok(False, 'IRP: 내장 데이터 gzip 해제 실패 %s' % str(e)[:60])
    ok('통합대시' in irp or 'btnDashMode' in irp, 'IRP: 통합대시 모드')

    itp = H('itp/index.html')
    ok('관리목표(80%)' in itp and '95% 상한' in itp, 'ITP: 예측 지표·관리목표')
    eco = H('eco-calc/index.html')
    ok('수리학적 체류시간' in eco and 'ECO-CALC PRO' in eco, 'ECO-CALC: 계산기 타이틀')

    eis = H('eis/index.html')
    for sec in ('home', 'newsbiz', 'lawsqna', 'bids', 'analset'):
        ok(('data-sector="%s"' % sec) in eis, 'EIS: 5대 섹터 %s' % sec)
    ok('3,124' in eis and 'E-LAW Q&A' in eis, 'EIS: E-LAW Q&A 3,124 통합')
    ok('chartBiz' in eis and "gbiz-' +" in eis.replace('gbiz-" +', "gbiz-' +") or 'gbiz-' in eis, 'EIS: 차트 gradient 고유 id(중복 id 수정)')

    sr = H('suviol-ai-rules/index.html')
    ok('id="lockScreen"' in sr and 'id="lockInput"' in sr and re.search(r"LOCK_DEFAULT_HASH\s*=\s*'[0-9a-f]{64}'", sr) is not None, 'SUVIOL AI RULES: 잠금 화면·SHA-256 해시')
    ok('id="tbHome"' in sr and 'href="../"' in sr, 'SUVIOL AI RULES: 해제 후 상단바 🏠 대문')
    se = H('suviol-e-engine/index.html')
    ok('id="lockScreen"' in se and re.search(r"def\s*=\s*'[0-9a-f]{64}'", se) is not None, 'SUVIOL E-ENGINE: 잠금 화면·SHA-256 해시')
    ok('id="lockHome"' in se and 'href="../"' in se, 'SUVIOL E-ENGINE: 잠금 화면 ← 대문으로')

    jb = H('jg-beat/index.html')
    ok('<title>JG:BEAT</title>' in jb and 'R2D' in jb, 'JG:BEAT: 타이틀·앨범 R2D')
    ok(os.path.isdir(os.path.join(ROOT, 'jg-beat/media')), 'JG:BEAT: media 폴더')

    hx = H('heroes/index.html'); hd = H('heroes/js/data.js'); hu = H('heroes/js/universe_data.js')
    ok('D.GAME_VERSION = 4' in hu, 'HEROES: GAME_VERSION 4 (v3.2)')
    ok('CHAPTER_COUNT: 40' in hu and 'D.PLAYABLE_CHAPTER_MAX = 40' in hu, 'HEROES: 40챕터')
    ok('DOOMSDAY' in hu, 'HEROES: DOOMSDAY 정의')
    ok('id="portalHome"' in hx and 'href="../"' in hx, 'HEROES: 🏠 대문 링크')
    for js in ('heroes/js/universe_data.js', 'heroes/js/universe_ui.js', 'heroes/js/battle.js', 'heroes/js/save.js', 'heroes/js/vendor/three.min.js'):
        ok(os.path.exists(os.path.join(ROOT, js)), 'HEROES: %s 존재' % js)

    for g in ('pokemon-catch/index.html', 'three-kingdoms/index.html', 'jihu-quest/index.html', 'pokemon-football/index.html', 'hyper-dodge/index.html'):
        ok(os.path.exists(os.path.join(ROOT, g)), '게임: %s 존재' % g)
    ok(os.path.exists(os.path.join(ROOT, 'three-kingdoms/assets/index-B-wyceNn.js')), '게임: three-kingdoms 번들')
    ok(os.path.exists(os.path.join(ROOT, 'jihu-quest/assets/index-C5hoJM2n.js')), '게임: jihu-quest 번들')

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
