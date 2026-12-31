/*! JuGu Story Engine v1.0.0 — Phase 0 공통 스토리 엔진 (의존성 0 · window.JuGuStory 하나만 노출)
 *  · 컷신/대화 모달(초상·화자명·감정 배지·타이핑·탭 즉시 완성·건너뛰기 44px+)
 *  · 승리/패배/라이벌/보스 대사 토스트 · 전황 티커 · 현재 목표
 *  · 퀘스트 로그 드로어(현재 목표 · 챕터 진행률 · 숨은 이야기 · 장면 보관함)
 *  · localStorage 진행도 영구 저장 — 키: jugu_story_<gameId>_v1 (게임 세이브와 완전 분리 · 읽기/쓰기 0)
 *  · 기존 게임 코드는 건드리지 않는다 — story-data.js 의 브리지가 이 API 를 호출한다.
 */
(function (global, doc) {
  'use strict';
  if (global.JuGuStory && global.JuGuStory.__engine) return;

  var VERSION = '1.0.0';
  var PREFIX = 'jugu_story_';
  var TYPE_MS = 24;
  var MAX_QUEUE = 24;

  var S = {
    data: null, cfg: null, key: '', st: null, ready: false, root: null, el: {},
    queue: [], cur: null, lineIdx: 0, typing: false, tmr: null, fullText: '',
    cutOpen: false, logOpen: false, logTab: 'quests', busyRetry: 0,
    saveTmr: null, introTmr: null, prevOverflow: '', lastAdvanceAt: 0, newCount: 0
  };

  /* ---------------------------------------------------------------- utils */
  function now() { return Date.now(); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function assign(t, s) { if (s) for (var k in s) if (Object.prototype.hasOwnProperty.call(s, k)) t[k] = s[k]; return t; }
  function has(o, k) { return !!o && Object.prototype.hasOwnProperty.call(o, k); }
  function $(id) { return doc.getElementById(id); }
  function reducedMotion() {
    try { return !!(global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; }
  }

  /* ---------------------------------------------------------------- state */
  function freshState() {
    return { v: 1, seen: {}, fired: {}, flags: {}, counters: {}, vars: {}, updatedAt: now() };
  }
  function normalizeState(raw) {
    var s = freshState();
    if (!raw || typeof raw !== 'object' || raw.v !== 1) return null;
    if (raw.seen && typeof raw.seen === 'object') s.seen = raw.seen;
    if (raw.fired && typeof raw.fired === 'object') s.fired = raw.fired;
    if (raw.flags && typeof raw.flags === 'object') s.flags = raw.flags;
    if (raw.counters && typeof raw.counters === 'object') s.counters = raw.counters;
    if (raw.vars && typeof raw.vars === 'object') s.vars = raw.vars;
    if (typeof raw.updatedAt === 'number') s.updatedAt = raw.updatedAt;
    return s;
  }
  function loadState() {
    var raw = null;
    try { raw = global.localStorage.getItem(S.key); } catch (e) { raw = null; }
    if (raw) {
      try {
        var p = normalizeState(JSON.parse(raw));
        if (p) return p;
      } catch (e) { /* 손상 → 백업 시도 */ }
      try {
        var bak = global.localStorage.getItem(S.key + '.bak');
        if (bak) { var b = normalizeState(JSON.parse(bak)); if (b) return b; }
      } catch (e2) { }
      try { global.localStorage.setItem(S.key + '.bak', raw); } catch (e3) { }
    }
    return freshState();
  }
  function persist() {
    if (!S.st) return;
    S.st.updatedAt = now();
    try {
      var prev = global.localStorage.getItem(S.key);
      if (prev && prev !== JSON.stringify(S.st)) { try { global.localStorage.setItem(S.key + '.bak', prev); } catch (eB) { } }
      global.localStorage.setItem(S.key, JSON.stringify(S.st));
    } catch (e) { }
  }
  function saveSoon() {
    if (S.saveTmr) return;
    S.saveTmr = setTimeout(function () { S.saveTmr = null; persist(); }, 200);
  }
  function flush() { if (S.saveTmr) { clearTimeout(S.saveTmr); S.saveTmr = null; } persist(); }

  /* ---------------------------------------------------------------- CSS */
  var CSS = [
    '#jgs-root,#jgs-root *{box-sizing:border-box;-webkit-tap-highlight-color:transparent;}',
    '#jgs-root{position:fixed;inset:0;z-index:99990;pointer-events:none;font-family:"Pretendard","Noto Sans KR","Apple SD Gothic Neo",system-ui,-apple-system,"Segoe UI",sans-serif;color:#eaf2ff;line-height:1.5;font-size:16px;letter-spacing:-.01em;text-align:left;}',
    '#jgs-root>div,#jgs-root>button{pointer-events:auto;}',
    '#jgs-root .jgs-hidden{display:none !important;}',
    /* ---- cutscene ---- */
    '.jgs-cut{position:fixed;inset:0;z-index:99991;display:flex;flex-direction:column;overflow:hidden;background:var(--jgs-bg,#05080f);cursor:pointer;user-select:none;touch-action:manipulation;}',
    '.jgs-bg{position:absolute;inset:0;background-size:cover;background-position:center 30%;opacity:.42;filter:saturate(1.05);}',
    '.jgs-bg.jgs-nobg{background:radial-gradient(120% 80% at 50% 0%,var(--jgs-accent2,#3b1d6e) 0%,rgba(5,8,15,0) 60%),radial-gradient(90% 70% at 50% 100%,rgba(69,227,255,.16) 0%,rgba(5,8,15,0) 65%);opacity:1;}',
    '.jgs-vig{position:absolute;inset:0;background:linear-gradient(180deg,rgba(3,6,12,.86) 0%,rgba(3,6,12,.15) 26%,rgba(3,6,12,.25) 52%,rgba(3,6,12,.94) 100%);pointer-events:none;}',
    '.jgs-top{position:relative;z-index:3;display:flex;align-items:flex-start;justify-content:space-between;gap:10px;padding:calc(10px + env(safe-area-inset-top)) calc(10px + env(safe-area-inset-right)) 6px calc(14px + env(safe-area-inset-left));flex:none;}',
    '.jgs-meta{min-width:0;display:flex;flex-direction:column;gap:3px;padding-top:2px;}',
    '.jgs-tag{display:inline-block;align-self:flex-start;font-size:11px;font-weight:800;letter-spacing:.14em;color:#05080f;background:var(--jgs-accent,#45e3ff);padding:2px 8px;border-radius:999px;white-space:nowrap;}',
    '.jgs-scene-title{font-size:clamp(13px,3.6vw,16px);font-weight:800;color:#f2f7ff;text-shadow:0 1px 8px rgba(0,0,0,.8);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:62vw;}',
    '.jgs-skip{flex:none;min-height:44px;min-width:44px;padding:0 14px;border-radius:999px;border:1px solid rgba(255,255,255,.42);background:rgba(6,10,18,.72);color:#fff;font-size:13px;font-weight:800;letter-spacing:.02em;cursor:pointer;display:inline-flex;align-items:center;gap:6px;backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);white-space:nowrap;}',
    '.jgs-skip b{color:var(--jgs-accent,#45e3ff);font-size:11px;letter-spacing:-1px;}',
    '.jgs-skip:active{transform:scale(.97);}',
    '.jgs-stage{position:relative;z-index:2;flex:1 1 auto;min-height:0;display:flex;align-items:flex-end;justify-content:center;padding:0 12px 4px;pointer-events:none;}',
    '.jgs-portrait{width:clamp(132px,34vw,230px);height:clamp(132px,34vw,230px);border-radius:26px;overflow:hidden;position:relative;display:flex;align-items:center;justify-content:center;flex:none;box-shadow:0 14px 44px rgba(0,0,0,.65),0 0 0 2px var(--jgs-pc,#45e3ff),0 0 44px -6px var(--jgs-pc,#45e3ff);background:linear-gradient(160deg,var(--jgs-pc,#45e3ff),#0b1220 78%);}',
    '.jgs-portrait img{width:100%;height:100%;object-fit:cover;display:block;}',
    '.jgs-portrait.jgs-face{width:clamp(108px,28vw,180px);height:clamp(108px,28vw,180px);border-radius:50%;}',
    '.jgs-portrait.jgs-emoji{font-size:clamp(56px,15vw,96px);line-height:1;text-shadow:0 6px 22px rgba(0,0,0,.55);}',
    '.jgs-portrait .jgs-init{font-size:clamp(46px,13vw,82px);font-weight:900;color:#fff;text-shadow:0 4px 18px rgba(0,0,0,.5);letter-spacing:-.03em;}',
    '.jgs-portrait.jgs-narr{width:clamp(84px,22vw,132px);height:clamp(84px,22vw,132px);border-radius:50%;background:radial-gradient(circle at 35% 30%,#5f7691,#0b1220 75%);}',
    '.jgs-card{position:relative;z-index:3;flex:none;width:min(560px,calc(100vw - 16px));margin:0 auto;padding:12px 16px calc(12px + env(safe-area-inset-bottom));background:linear-gradient(180deg,rgba(10,16,28,.93),rgba(5,8,15,.97));border:1px solid rgba(255,255,255,.16);border-bottom:0;border-radius:18px 18px 0 0;box-shadow:0 -10px 40px rgba(0,0,0,.55);}',
    '@media (min-width:760px){.jgs-card{margin-bottom:22px;border-radius:18px;border-bottom:1px solid rgba(255,255,255,.16);padding-bottom:12px;}}',
    '.jgs-head{display:flex;align-items:center;flex-wrap:wrap;gap:6px 8px;margin-bottom:6px;min-height:26px;}',
    '.jgs-name{font-size:clamp(15px,4.3vw,18px);font-weight:900;color:var(--jgs-pc,#45e3ff);text-shadow:0 1px 10px rgba(0,0,0,.6);}',
    '.jgs-role{font-size:11px;font-weight:700;color:#b8c7dc;border:1px solid rgba(255,255,255,.2);border-radius:999px;padding:1px 7px;white-space:nowrap;}',
    '.jgs-emo{font-size:11px;font-weight:800;color:#fff;border-radius:999px;padding:1px 8px;background:var(--jgs-emo,#2a6cff);white-space:nowrap;}',
    '.jgs-text{font-size:clamp(15.5px,4.3vw,18px);line-height:1.6;color:#f3f7ff;min-height:3.1em;max-height:31vh;overflow-y:auto;word-break:keep-all;overflow-wrap:anywhere;white-space:pre-wrap;}',
    '.jgs-text.jgs-narr-txt{color:#c3d0e2;font-style:italic;font-size:clamp(14.5px,4vw,17px);}',
    '.jgs-text.jgs-shake{animation:jgsShake .42s linear;}',
    '.jgs-text.jgs-flash{animation:jgsFlash .55s ease-out;}',
    '.jgs-text.jgs-soft{color:#d8e4f5;}',
    '@keyframes jgsShake{0%,100%{transform:translateX(0)}20%{transform:translateX(-4px)}40%{transform:translateX(4px)}60%{transform:translateX(-3px)}80%{transform:translateX(2px)}}',
    '@keyframes jgsFlash{0%{background:rgba(255,255,255,.28)}100%{background:transparent}}',
    '.jgs-foot{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:6px;min-height:20px;}',
    '.jgs-hint{font-size:12px;color:#9fb3c8;font-weight:700;letter-spacing:.02em;}',
    '.jgs-hint.jgs-blink{animation:jgsBlink 1.1s ease-in-out infinite;}',
    '@keyframes jgsBlink{0%,100%{opacity:.45}50%{opacity:1}}',
    '.jgs-count{font-size:12px;font-weight:800;color:#8fa6bf;font-variant-numeric:tabular-nums;}',
    '.jgs-bar{position:absolute;left:0;right:0;bottom:0;height:3px;background:rgba(255,255,255,.1);z-index:4;pointer-events:none;}',
    '.jgs-bar i{display:block;height:100%;width:0;background:linear-gradient(90deg,var(--jgs-accent,#45e3ff),var(--jgs-accent2,#ffd166));transition:width .25s ease;}',
    /* ---- toasts / ticker ---- */
    '#jgs-toasts{position:fixed;left:50%;transform:translateX(-50%);top:calc(58px + env(safe-area-inset-top));width:min(540px,calc(100vw - 20px));display:flex;flex-direction:column;align-items:center;gap:6px;z-index:99993;pointer-events:none;}',
    '.jgs-toast{max-width:100%;display:flex;align-items:flex-start;gap:8px;padding:9px 12px;border-radius:14px;background:rgba(8,13,24,.92);border:1px solid rgba(255,255,255,.2);box-shadow:0 8px 26px rgba(0,0,0,.5);font-size:14px;line-height:1.45;animation:jgsToastIn .22s ease-out;word-break:keep-all;}',
    '.jgs-toast.jgs-out{opacity:0;transform:translateY(-6px);transition:opacity .3s,transform .3s;}',
    '.jgs-toast .jgs-tdot{flex:none;width:30px;height:30px;border-radius:50%;overflow:hidden;display:flex;align-items:center;justify-content:center;font-weight:900;font-size:13px;color:#fff;background:linear-gradient(160deg,var(--jgs-accent,#45e3ff),#0b1220);}',
    '.jgs-toast .jgs-tdot img{width:100%;height:100%;object-fit:cover;}',
    '.jgs-toast .jgs-tw{min-width:0;}',
    '.jgs-toast .jgs-tn{font-size:11.5px;font-weight:800;color:var(--jgs-accent,#45e3ff);margin-right:6px;}',
    '.jgs-toast.jgs-victory{border-color:rgba(125,255,150,.55);}',
    '.jgs-toast.jgs-defeat{border-color:rgba(255,90,110,.55);}',
    '.jgs-toast.jgs-rival{border-color:rgba(255,190,70,.6);}',
    '.jgs-toast.jgs-boss{border-color:rgba(190,120,255,.6);}',
    '.jgs-toast.jgs-ticker{font-size:13px;padding:6px 12px;border-radius:999px;background:rgba(6,10,18,.86);border-color:rgba(69,227,255,.4);}',
    '.jgs-toast.jgs-goal{border-color:rgba(69,227,255,.7);background:rgba(8,20,32,.94);font-weight:700;}',
    '@keyframes jgsToastIn{from{opacity:0;transform:translateY(-8px)}to{opacity:1;transform:none}}',
    /* ---- launcher ---- */
    '.jgs-launcher{position:fixed;left:0;top:50%;transform:translateY(-50%);z-index:99980;min-width:44px;min-height:48px;padding:6px 8px 6px 6px;border-radius:0 14px 14px 0;border:1px solid rgba(255,255,255,.22);border-left:0;background:rgba(6,10,18,.78);color:#dbe9ff;font-size:11px;font-weight:800;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;cursor:pointer;backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);opacity:.82;font-family:inherit;}',
    '.jgs-launcher:hover{opacity:1;}',
    '.jgs-launcher .jgs-l-ico{font-size:16px;line-height:1;}',
    '.jgs-launcher .jgs-l-badge{position:absolute;top:4px;right:5px;width:8px;height:8px;border-radius:50%;background:#ffd166;box-shadow:0 0 8px #ffd166;}',
    /* ---- log drawer ---- */
    '.jgs-log{position:fixed;inset:0;z-index:99994;display:flex;align-items:flex-end;justify-content:center;background:rgba(2,5,10,.72);backdrop-filter:blur(3px);-webkit-backdrop-filter:blur(3px);}',
    '@media (min-width:760px){.jgs-log{align-items:center;}}',
    '.jgs-log-panel{width:min(580px,100vw);max-height:88vh;max-height:88dvh;display:flex;flex-direction:column;background:linear-gradient(180deg,#0c1424,#070c16);border:1px solid rgba(255,255,255,.16);border-bottom:0;border-radius:20px 20px 0 0;box-shadow:0 -12px 50px rgba(0,0,0,.7);overflow:hidden;animation:jgsSheetIn .22s ease-out;}',
    '@media (min-width:760px){.jgs-log-panel{border-radius:20px;border-bottom:1px solid rgba(255,255,255,.16);margin-bottom:20px;}}',
    '@keyframes jgsSheetIn{from{transform:translateY(18px);opacity:.5}to{transform:none;opacity:1}}',
    '.jgs-log-head{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:calc(12px + env(safe-area-inset-top)) 14px 8px;}',
    '.jgs-log-kicker{font-size:10px;font-weight:800;letter-spacing:.18em;color:var(--jgs-accent,#45e3ff);}',
    '.jgs-log-head h3{margin:2px 0 0;font-size:17px;font-weight:900;color:#fff;letter-spacing:-.01em;}',
    '.jgs-log-close{flex:none;width:44px;height:44px;border-radius:50%;border:1px solid rgba(255,255,255,.24);background:rgba(255,255,255,.06);color:#fff;font-size:18px;font-weight:700;cursor:pointer;font-family:inherit;}',
    '.jgs-log-prog{display:flex;align-items:center;gap:8px;padding:0 14px 6px;}',
    '.jgs-log-bar{flex:1;height:8px;border-radius:999px;background:rgba(255,255,255,.1);overflow:hidden;}',
    '.jgs-log-bar i{display:block;height:100%;width:0;background:linear-gradient(90deg,var(--jgs-accent,#45e3ff),var(--jgs-accent2,#ffd166));transition:width .3s ease;}',
    '.jgs-log-pct{font-size:12px;font-weight:800;color:#c8d6e8;font-variant-numeric:tabular-nums;white-space:nowrap;}',
    '.jgs-log-goal{margin:2px 14px 8px;padding:9px 12px;border-radius:12px;border:1px solid rgba(69,227,255,.45);background:rgba(69,227,255,.09);font-size:13px;font-weight:700;color:#e8f6ff;line-height:1.45;}',
    '.jgs-log-goal small{display:block;font-size:10.5px;letter-spacing:.14em;color:var(--jgs-accent,#45e3ff);font-weight:800;margin-bottom:2px;}',
    '.jgs-tabs{display:flex;gap:6px;padding:0 14px 8px;}',
    '.jgs-tabs button{flex:1;min-height:44px;border-radius:12px;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.04);color:#b9c8dc;font-size:13px;font-weight:800;cursor:pointer;font-family:inherit;padding:0 6px;}',
    '.jgs-tabs button.on{color:#05080f;background:var(--jgs-accent,#45e3ff);border-color:transparent;}',
    '.jgs-log-body{flex:1;min-height:120px;overflow-y:auto;padding:2px 14px 12px;-webkit-overflow-scrolling:touch;}',
    '.jgs-grp{margin:10px 0 4px;font-size:11px;font-weight:800;letter-spacing:.1em;color:#7f95ae;}',
    '.jgs-q{display:flex;gap:9px;padding:8px 10px;border-radius:12px;border:1px solid rgba(255,255,255,.08);background:rgba(255,255,255,.03);margin-bottom:6px;}',
    '.jgs-q .jgs-qm{flex:none;width:22px;height:22px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:900;background:rgba(255,255,255,.1);color:#8ea3c4;}',
    '.jgs-q.jgs-done .jgs-qm{background:rgba(110,240,150,.18);color:#7dff9a;}',
    '.jgs-q.jgs-active{border-color:rgba(69,227,255,.6);background:rgba(69,227,255,.08);}',
    '.jgs-q.jgs-active .jgs-qm{background:var(--jgs-accent,#45e3ff);color:#05080f;}',
    '.jgs-q .jgs-qt{min-width:0;flex:1;}',
    '.jgs-q .jgs-qt b{display:block;font-size:13.5px;font-weight:800;color:#eaf2ff;line-height:1.35;}',
    '.jgs-q.jgs-locked .jgs-qt b{color:#7b8ea6;}',
    '.jgs-q .jgs-qt>span:not(.jgs-chip){display:block;font-size:12px;color:#9fb3c8;line-height:1.4;margin-top:1px;}',
    '.jgs-chip{display:inline-block;font-size:10px;font-weight:800;padding:1px 6px;border-radius:999px;background:var(--jgs-accent,#45e3ff);color:#05080f;margin-left:5px;vertical-align:1px;}',
    '.jgs-hi{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px;border-radius:12px;border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.03);margin-bottom:6px;}',
    '.jgs-hi .jgs-hit{min-width:0;}',
    '.jgs-hi b{display:block;font-size:13.5px;font-weight:800;color:#eaf2ff;}',
    '.jgs-hi span{display:block;font-size:12px;color:#93a7bd;line-height:1.4;}',
    '.jgs-hi.jgs-lock b{color:#6f8299;}',
    '.jgs-replay{flex:none;min-height:40px;padding:0 12px;border-radius:10px;border:1px solid rgba(69,227,255,.5);background:rgba(69,227,255,.12);color:#c9f3ff;font-size:12px;font-weight:800;cursor:pointer;font-family:inherit;white-space:nowrap;}',
    '.jgs-sc{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:7px 10px;border-radius:10px;background:rgba(255,255,255,.025);border:1px solid rgba(255,255,255,.07);margin-bottom:5px;}',
    '.jgs-sc .jgs-sct{min-width:0;overflow:hidden;}',
    '.jgs-sc .jgs-sct b{display:block;font-size:12.5px;font-weight:800;color:#dce8f8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
    '.jgs-sc .jgs-sct span{font-size:10.5px;color:#7f95ae;font-weight:700;letter-spacing:.06em;}',
    '.jgs-sc.jgs-unseen b{color:#5f7f9c;}',
    '.jgs-log-foot{padding:6px 14px calc(10px + env(safe-area-inset-bottom));font-size:11px;color:#6e8299;text-align:center;}'
  ].join('\n');

  /* ---------------------------------------------------------------- DOM */
  function inject() {
    if (S.root) return;
    var head = doc.head || doc.documentElement;
    if (!$('jgs-style')) {
      var st = doc.createElement('style'); st.id = 'jgs-style'; st.textContent = CSS; head.appendChild(st);
    }
    var root = doc.createElement('div'); root.id = 'jgs-root';
    root.innerHTML =
      '<div class="jgs-cut jgs-hidden" id="jgs-cut" role="dialog" aria-modal="true" aria-label="스토리 장면">' +
        '<div class="jgs-bg" id="jgs-bg"></div><div class="jgs-vig"></div>' +
        '<div class="jgs-top"><div class="jgs-meta"><span class="jgs-tag" id="jgs-tag"></span><span class="jgs-scene-title" id="jgs-title"></span></div>' +
        '<button type="button" class="jgs-skip" id="jgs-skip" aria-label="장면 건너뛰기">건너뛰기 <b>▶▶</b></button></div>' +
        '<div class="jgs-stage"><div class="jgs-portrait" id="jgs-portrait"></div></div>' +
        '<div class="jgs-card" id="jgs-card"><div class="jgs-head"><span class="jgs-name" id="jgs-name"></span><span class="jgs-role" id="jgs-role"></span><span class="jgs-emo jgs-hidden" id="jgs-emo"></span></div>' +
        '<div class="jgs-text" id="jgs-text" aria-live="polite"></div>' +
        '<div class="jgs-foot"><span class="jgs-hint" id="jgs-hint">탭하여 계속</span><span class="jgs-count" id="jgs-count"></span></div></div>' +
        '<div class="jgs-bar"><i id="jgs-bar-fill"></i></div>' +
      '</div>' +
      '<div id="jgs-toasts" aria-live="polite"></div>' +
      '<button type="button" class="jgs-launcher" id="jgs-launcher" aria-label="스토리 로그 열기"><span class="jgs-l-ico">📜</span><span class="jgs-l-txt">스토리</span><span class="jgs-l-badge jgs-hidden" id="jgs-l-badge"></span></button>' +
      '<div class="jgs-log jgs-hidden" id="jgs-log" role="dialog" aria-modal="true" aria-label="스토리 로그">' +
        '<div class="jgs-log-panel"><div class="jgs-log-head"><div><div class="jgs-log-kicker">JUGU STORY LOG</div><h3 id="jgs-log-title"></h3></div>' +
        '<button type="button" class="jgs-log-close" id="jgs-log-close" aria-label="닫기">✕</button></div>' +
        '<div class="jgs-log-prog"><div class="jgs-log-bar"><i id="jgs-log-fill"></i></div><span class="jgs-log-pct" id="jgs-log-pct"></span></div>' +
        '<div class="jgs-log-goal" id="jgs-log-goal"></div>' +
        '<div class="jgs-tabs" role="tablist"><button type="button" data-tab="quests" class="on" role="tab">퀘스트</button><button type="button" data-tab="hidden" role="tab">숨은 이야기</button><button type="button" data-tab="moves" role="tab" id="jgs-tab-moves" class="jgs-hidden">필살기</button><button type="button" data-tab="archive" role="tab">보관함</button></div>' +
        '<div class="jgs-log-body" id="jgs-log-body"></div>' +
        '<div class="jgs-log-foot" id="jgs-log-foot"></div></div>' +
      '</div>';
    (doc.body || doc.documentElement).appendChild(root);
    S.root = root;
    ['cut', 'bg', 'tag', 'title', 'skip', 'portrait', 'card', 'name', 'role', 'emo', 'text', 'hint', 'count', 'bar-fill', 'toasts', 'launcher', 'l-badge', 'log', 'log-title', 'log-close', 'log-fill', 'log-pct', 'log-goal', 'log-body', 'log-foot'].forEach(function (k) {
      S.el[k] = $('jgs-' + k);
    });
    S.el['bar-fill'] = $('jgs-bar-fill');

    // events (capture 단계에서 게임 입력으로 새지 않게 stopPropagation)
    var cut = S.el.cut;
    ['pointerdown', 'mousedown', 'touchstart', 'wheel', 'contextmenu'].forEach(function (evt) {
      cut.addEventListener(evt, function (e) { e.stopPropagation(); }, true);
    });
    cut.addEventListener('click', function (e) {
      if (e.target && e.target.closest && e.target.closest('#jgs-skip')) return;
      e.stopPropagation(); advance();
    }, true);
    S.el.skip.addEventListener('click', function (e) { e.stopPropagation(); e.preventDefault(); skipScene(); });
    S.el.skip.addEventListener('pointerdown', function (e) { e.stopPropagation(); });

    S.el.launcher.addEventListener('click', function (e) { e.stopPropagation(); openLog(); });
    S.el['log-close'].addEventListener('click', function (e) { e.stopPropagation(); closeLog(); });
    S.el.log.addEventListener('click', function (e) { if (e.target === S.el.log) closeLog(); });
    var tabs = S.el.log.querySelectorAll('.jgs-tabs button');
    for (var i = 0; i < tabs.length; i++) {
      tabs[i].addEventListener('click', function (e) {
        e.stopPropagation();
        S.logTab = this.getAttribute('data-tab') || 'quests';
        renderLog();
      });
    }
    S.el.log.addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('[data-jgs-play]') : null;
      if (b) { e.stopPropagation(); var sid = b.getAttribute('data-jgs-play'); closeLog(); play(sid, { mode: 'archive' }); }
    });
    // keyboard capture
    doc.addEventListener('keydown', onKeyDown, true);
    doc.addEventListener('keyup', function (e) { if (S.cutOpen || S.logOpen) e.stopPropagation(); }, true);
  }

  function onKeyDown(ev) {
    if (!S.cutOpen && !S.logOpen) return;
    var k = ev.key;
    if (S.logOpen) {
      if (k === 'Escape') { ev.preventDefault(); ev.stopPropagation(); closeLog(); }
      else if (k !== 'Tab') { ev.stopPropagation(); }
      return;
    }
    if (k === ' ' || k === 'Enter' || k === 'ArrowRight' || k === 'PageDown') { ev.preventDefault(); ev.stopPropagation(); advance(); }
    else if (k === 'Escape') { ev.preventDefault(); ev.stopPropagation(); skipScene(); }
    else { ev.stopPropagation(); }
  }

  /* ---------------------------------------------------------------- cutscene */
  function castOf(who) {
    var c = S.data.cast || {};
    return c[who] || { name: who || '???', color: '#9fb3c8' };
  }

  function renderLine() {
    var sc = S.cur; if (!sc) return;
    var lines = sc.lines || [];
    var line = lines[S.lineIdx] || { who: 'narrator', text: '' };
    var c = castOf(line.who);
    var isNarr = line.who === 'narrator' || c.narrator;
    var color = line.color || c.color || S.data.theme.accent || '#45e3ff';
    S.el.portrait.style.setProperty('--jgs-pc', color);
    S.el.name.style.setProperty('--jgs-pc', color);
    S.el.portrait.className = 'jgs-portrait' + (isNarr ? ' jgs-narr' : '') + (c.emoji ? ' jgs-emoji' : '') + (c.face ? ' jgs-face' : '');
    // portrait content
    if (c.emoji) { S.el.portrait.innerHTML = '<span>' + c.emoji + '</span>'; }
    else if (c.portrait) {
      S.el.portrait.innerHTML = '<img src="' + esc(c.portrait) + '" alt="' + esc(c.name) + '" onerror="this.style.display=\'none\';this.parentNode.insertAdjacentHTML(\'beforeend\',\'<span class=&quot;jgs-init&quot;>' + esc(initialOf(c)) + '</span>\')">';
    } else if (isNarr) { S.el.portrait.innerHTML = '<span style="font-size:clamp(34px,10vw,56px)">✦</span>'; }
    else S.el.portrait.innerHTML = '<span class="jgs-init">' + esc(initialOf(c)) + '</span>';
    // name / role / emotion
    S.el.name.textContent = c.name || (isNarr ? '나레이터' : line.who);
    S.el.role.textContent = c.role || '';
    S.el.role.style.display = c.role ? '' : 'none';
    if (line.emotion) { S.el.emo.textContent = line.emotion; S.el.emo.classList.remove('jgs-hidden'); S.el.emo.style.setProperty('--jgs-emo', line.emotionColor || shade(color)); }
    else S.el.emo.classList.add('jgs-hidden');
    // text
    var el = S.el.text;
    el.className = 'jgs-text' + (isNarr ? ' jgs-narr-txt' : '') + (line.emphasis ? ' jgs-' + line.emphasis : '');
    S.fullText = String(line.text == null ? '' : line.text);
    S.el.count.textContent = (S.lineIdx + 1) + ' / ' + lines.length;
    S.el['bar-fill'].style.width = (((S.lineIdx + 1) / Math.max(1, lines.length)) * 100) + '%';
    var last = S.lineIdx >= lines.length - 1;
    S.el.hint.textContent = last ? '탭하여 닫기' : '탭하여 계속';
    S.el.hint.classList.add('jgs-blink');
    // typing
    if (S.tmr) { clearInterval(S.tmr); S.tmr = null; }
    if (reducedMotion()) { el.textContent = S.fullText; S.typing = false; return; }
    el.textContent = '';
    S.typing = true;
    var i = 0;
    S.tmr = setInterval(function () {
      i += 1;
      el.textContent = S.fullText.slice(0, i);
      if (i >= S.fullText.length) { clearInterval(S.tmr); S.tmr = null; S.typing = false; }
    }, TYPE_MS);
  }

  function initialOf(c) {
    if (c.initial) return c.initial;
    var n = String(c.name || '?');
    // 영문 대문자 약칭이 있으면 앞 2글자, 한국어면 첫 글자
    var m = n.match(/\(([A-Z]{2,})\)/);
    if (m) return m[1].slice(0, 2);
    return n.slice(0, 1);
  }
  function shade(hex) {
    try {
      if (!/^#[0-9a-f]{6}$/i.test(hex)) return '#2a6cff';
      var r = parseInt(hex.slice(1, 3), 16), g = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16);
      r = Math.round(r * 0.62); g = Math.round(g * 0.62); b = Math.round(b * 0.62);
      return 'rgb(' + r + ',' + g + ',' + b + ')';
    } catch (e) { return '#2a6cff'; }
  }
  function finishTyping() {
    if (S.tmr) { clearInterval(S.tmr); S.tmr = null; }
    S.typing = false;
    S.el.text.textContent = S.fullText;
  }
  function advance() {
    if (!S.cur) return;
    var t = now();
    if (t - S.lastAdvanceAt < 90) return; // 더블탭 방지
    S.lastAdvanceAt = t;
    if (S.typing) { finishTyping(); return; }
    var lines = S.cur.lines || [];
    if (S.lineIdx < lines.length - 1) { S.lineIdx += 1; renderLine(); return; }
    endScene(false);
  }
  function skipScene() { if (!S.cur) return; endScene(true); }

  function showScene(sc) {
    inject();
    S.cur = sc; S.lineIdx = 0; S.typing = false; S.cutOpen = true;
    S.st.seen[sc.id] = S.st.seen[sc.id] || now();
    saveSoon();
    var accent = (S.data.theme && S.data.theme.accent) || '#45e3ff';
    var accent2 = sc.accent || (S.data.theme && S.data.theme.accent2) || '#3b1d6e';
    var cut = S.el.cut;
    cut.style.setProperty('--jgs-accent', accent);
    cut.style.setProperty('--jgs-accent2', accent2);
    cut.style.setProperty('--jgs-bg', (S.data.theme && S.data.theme.bg) || '#05080f');
    S.el.tag.textContent = sc.tag || 'STORY';
    S.el.title.textContent = sc.title || '';
    if (sc.bg) { S.el.bg.className = 'jgs-bg'; S.el.bg.style.backgroundImage = 'url("' + String(sc.bg).replace(/"/g, '%22') + '")'; }
    else { S.el.bg.className = 'jgs-bg jgs-nobg'; S.el.bg.style.backgroundImage = ''; }
    if (!S.logOpen && doc.body) { S.prevOverflow = doc.body.style.overflow === 'hidden' ? S.prevOverflow : doc.body.style.overflow; doc.body.style.overflow = 'hidden'; }
    cut.classList.remove('jgs-hidden');
    S.el.hint.classList.remove('jgs-blink');
    renderLine();
    updateBadge();
  }

  function endScene(skipped) {
    if (!S.cur) return;
    if (S.tmr) { clearInterval(S.tmr); S.tmr = null; }
    S.typing = false;
    var id = S.cur.id;
    var cb = S.cur.onDone;
    S.cur = null; S.cutOpen = false;
    S.el.cut.classList.add('jgs-hidden');
    if (!S.logOpen) { if (doc.body) doc.body.style.overflow = S.prevOverflow || ''; }
    saveSoon();
    fire('sceneEnd', { id: id, skipped: !!skipped });
    if (typeof cb === 'function') { try { cb(skipped); } catch (e) { } }
    setTimeout(pump, 120);
  }

  function pump() {
    if (S.cur) return;
    if (!S.queue.length) { S.cutOpen = false; return; }
    var next = S.queue.shift();
    var sc = typeof next === 'string' ? S.data.scenes[next] : next;
    if (!sc) { setTimeout(pump, 10); return; }
    if (!sc.id) sc.id = typeof next === 'string' ? next : '';
    showScene(sc);
  }

  /* ---------------------------------------------------------------- API: play / trigger */
  function play(sceneId, opts) {
    opts = opts || {};
    var sc = S.data.scenes && S.data.scenes[sceneId];
    if (!sc) return false;
    if (opts.mode !== 'archive' && !opts.force && sc.once !== false && S.st.seen[sceneId]) return false;
    var copy = assign({ id: sceneId }, sc);
    copy.onDone = opts.onDone || null;
    if (S.queue.length < MAX_QUEUE) S.queue.push(copy);
    if (!S.cur && !S.cutOpen) pump();
    return true;
  }

  function triggerMatch(tr, evt) {
    if (tr.on !== '*' && tr.on !== evt.type) {
      if (!(Object.prototype.toString.call(tr.on) === '[object Array]' && tr.on.indexOf(evt.type) >= 0)) return false;
    }
    var m = tr.match;
    if (m) {
      for (var k in m) {
        if (!has(m, k)) continue;
        var want = m[k], got = evt[k];
        if (Object.prototype.toString.call(want) === '[object Array]') { if (want.indexOf(got) < 0) return false; }
        else if (typeof want === 'boolean') { if (!!got !== want) return false; }
        else if (String(want) !== String(got)) return false;
      }
    }
    var cond = tr.if;
    if (cond) {
      for (var f in cond) {
        if (!has(cond, f)) continue;
        var v = cond[f];
        if (typeof v === 'boolean') { if (!!flag(f) !== v) return false; }
        else if (String(getVar(f)) !== String(v)) return false;
      }
    }
    return true;
  }

  function trigger(evt) {
    if (!S.ready || !evt || !evt.type) return 0;
    var type = evt.type;
    S.st.counters[type] = (S.st.counters[type] || 0) + 1;
    var list = S.data.triggers || [];
    var fired = 0;
    for (var i = 0; i < list.length; i++) {
      var tr = list[i];
      if (tr.once !== false && S.st.fired[tr.id]) continue;
      if (!triggerMatch(tr, evt)) continue;
      S.st.fired[tr.id] = now();
      fired += 1;
      S.newCount = (S.newCount || 0) + 1;
      if (tr.flags) for (var fk in tr.flags) if (has(tr.flags, fk)) S.st.flags[fk] = tr.flags[fk];
      if (tr.set) for (var sk in tr.set) if (has(tr.set, sk)) S.st.vars[sk] = tr.set[sk];
      if (tr.scenes && tr.scenes.length) for (var j = 0; j < tr.scenes.length; j++) play(tr.scenes[j], {});
      else if (tr.scene) play(tr.scene, {});
      fire('triggered', { id: tr.id, event: type });
    }
    saveSoon();
    updateBadge();
    if (fired && !S.cutOpen) renderLogIfOpen();
    return fired;
  }

  /* ---------------------------------------------------------------- quotes / toasts */
  function resolveQuote(kind, payload) {
    var q = (S.data.quotes && S.data.quotes[kind]) || null;
    if (!q) return null;
    payload = payload || {};
    var key = payload.key || payload.who || payload.id || payload.name || null;
    var entry = null;
    if (key != null) {
      if (Array.isArray(key)) { for (var i = 0; i < key.length && !entry; i++) entry = pick(q, String(key[i])); }
      else entry = pick(q, String(key));
    }
    if (!entry) entry = q._default || null;
    if (!entry) return null;
    var lines = Array.isArray(entry) ? entry : [entry];
    if (!lines.length) return null;
    var text = lines[payload.idx != null ? Math.min(payload.idx, lines.length - 1) : 0] || lines[0];
    return text;
  }
  function pick(q, k) {
    if (!has(q, k)) return null;
    var v = q[k];
    if (typeof v === 'function') { try { return v; } catch (e) { return null; } }
    return v;
  }

  function toast(kind, payload, opts) {
    inject();
    opts = opts || {};
    var text = resolveQuote(kind, payload);
    if (!text) return false;
    var who = payload && (payload.who || payload.key) ? (payload.who || payload.key) : null;
    var whoId = Array.isArray(who) ? who[0] : who;
    var c = whoId && S.data.cast ? S.data.cast[whoId] : null;
    var wrap = S.el.toasts;
    var node = doc.createElement('div');
    node.className = 'jgs-toast jgs-' + (opts.cls || kind);
    var dot = '';
    if (!opts.plain) {
      if (c && c.portrait) dot = '<span class="jgs-tdot"><img src="' + esc(c.portrait) + '" alt=""></span>';
      else if (c) dot = '<span class="jgs-tdot" style="background:' + esc(c.color || '#45e3ff') + '">' + esc(initialOf(c)) + '</span>';
      else dot = '<span class="jgs-tdot">' + (kind === 'victory' ? '🏆' : kind === 'defeat' ? '💥' : kind === 'rival' ? '⚔' : kind === 'boss' ? '☠' : '📡') + '</span>';
    }
    node.innerHTML = dot + '<div class="jgs-tw">' + (c ? '<span class="jgs-tn" style="color:' + esc(c.color || '') + '">' + esc(c.name) + '</span>' : '') + '<span>' + esc(text) + '</span></div>';
    wrap.appendChild(node);
    while (wrap.children.length > 4) wrap.removeChild(wrap.firstChild);
    var ttl = opts.ttl || (opts.plain ? 3000 : 4600);
    setTimeout(function () {
      node.classList.add('jgs-out');
      setTimeout(function () { if (node.parentNode) node.parentNode.removeChild(node); }, 320);
    }, ttl);
    return true;
  }

  function quote(kind, payload) { return toast(kind, payload || {}, {}); }
  function ticker(text, opts) {
    inject(); opts = opts || {};
    var wrap = S.el.toasts;
    var node = doc.createElement('div');
    node.className = 'jgs-toast jgs-ticker';
    node.innerHTML = '<div class="jgs-tw"><span>' + esc(text) + '</span></div>';
    wrap.appendChild(node);
    while (wrap.children.length > 4) wrap.removeChild(wrap.firstChild);
    var ttl = (opts && opts.ttl) || 2900;
    setTimeout(function () {
      node.classList.add('jgs-out');
      setTimeout(function () { if (node.parentNode) node.parentNode.removeChild(node); }, 320);
    }, ttl);
    return true;
  }
  function toastGoal(text) { return ticker('🎯 현재 목표 — ' + text, { ttl: 5000 }); }

  /* ---------------------------------------------------------------- log drawer */
  function seenCount() { return Object.keys(S.st.seen).length; }
  function totalScenes() { return S.data.scenes ? Object.keys(S.data.scenes).length : 0; }
  function questState(q) {
    if (S.st.fired[q.trigger]) return 'done';
    if (q.also) { for (var i = 0; i < q.also.length; i++) if (S.st.fired[q.also[i]]) return 'done'; }
    return 'idle';
  }
  function currentGoal() {
    var qs = S.data.quests || [];
    for (var i = 0; i < qs.length; i++) if (questState(qs[i]) !== 'done') return qs[i];
    return null;
  }
  function renderLogIfOpen() { if (S.logOpen) renderLog(); }
  function showTab(tab) {
    S.logTab = tab || 'quests';
    var tabs = S.el.log.querySelectorAll('.jgs-tabs button');
    for (var i = 0; i < tabs.length; i++) tabs[i].classList.toggle('on', tabs[i].getAttribute('data-tab') === S.logTab);
  }
  function renderLog() {
    if (!S.logOpen) return;
    var d = S.data, st = S.st;
    S.el['log-title'].textContent = d.title || '스토리 로그';
    var qs = d.quests || [];
    var done = 0; for (var i = 0; i < qs.length; i++) if (questState(qs[i]) === 'done') done++;
    var pct = qs.length ? Math.round(done / qs.length * 100) : 0;
    S.el['log-fill'].style.width = pct + '%';
    S.el['log-pct'].textContent = '진행률 ' + pct + '% · ' + done + '/' + qs.length + ' · 장면 ' + seenCount() + '/' + totalScenes();
    var goal = currentGoal();
    S.el['log-goal'].innerHTML = goal ? '<small>현재 목표</small>' + esc(goal.text || goal.title) + (goal.chapterLabel ? ' <span class="jgs-chip">' + esc(goal.chapterLabel) + '</span>' : '') : '<small>현재 목표</small>모든 이야기를 완료했습니다. 보관함에서 장면을 다시 볼 수 있습니다.';
    var body = S.el['log-body'], html = '';
    var tab = S.logTab || 'quests';
    var mvTab = doc.getElementById('jgs-tab-moves');
    if (mvTab) {
      if (d.moves && Object.keys(d.moves).length) mvTab.classList.remove('jgs-hidden');
      else { mvTab.classList.add('jgs-hidden'); if (tab === 'moves') tab = S.logTab = 'quests'; }
    }
    if (tab === 'quests') {
      var lastGrp = null; var activeMarked = false;
      for (var j = 0; j < qs.length; j++) {
        var q = qs[j];
        if (q.group !== lastGrp) { html += '<div class="jgs-grp">' + esc(q.group || 'STORY') + '</div>'; lastGrp = q.group; }
        var state = questState(q);
        var isActive = false;
        if (state !== 'done' && !activeMarked) { isActive = true; activeMarked = true; }
        var cls = state === 'done' ? 'jgs-done' : (isActive ? 'jgs-active' : 'jgs-locked');
        html += '<div class="jgs-q ' + cls + '"><span class="jgs-qm">' + (state === 'done' ? '✓' : (isActive ? '▶' : '·')) + '</span><div class="jgs-qt"><b>' + esc(q.title || '') + (isActive ? '<span class="jgs-chip">진행 중</span>' : '') + '</b><span>' + esc(q.text || '') + '</span></div></div>';
      }
      if (!qs.length) html += '<div class="jgs-hi jgs-lock"><div class="jgs-hit"><b>등록된 퀘스트가 없습니다</b><span>게임을 진행하면 이야기가 열립니다.</span></div></div>';
    } else if (tab === 'hidden') {
      var hs = (d.triggers || []).filter(function (t) { return t.kind === 'hidden' || t.kind === 'ending'; });
      for (var k = 0; k < hs.length; k++) {
        var h = hs[k]; var un = !!st.fired[h.id];
        var title = un ? (h.title || h.id) : '??? — 미발견';
        var sub = un ? (h.desc || (h.kind === 'ending' ? '엔딩' : '숨겨진 이야기')) : (h.hint || '조건을 달성하면 열립니다.');
        html += '<div class="jgs-hi' + (un ? '' : ' jgs-lock') + '"><div class="jgs-hit"><b>' + esc(title) + (h.kind === 'ending' && un ? '<span class="jgs-chip">ENDING</span>' : '') + '</b><span>' + esc(sub) + '</span></div>' + (un && h.scene ? '<button type="button" class="jgs-replay" data-jgs-play="' + esc(h.scene) + '">다시 보기</button>' : '') + '</div>';
      }
      if (!hs.length) html += '<div class="jgs-hi jgs-lock"><div class="jgs-hit"><b>숨은 이야기 없음</b></div></div>';
    } else if (tab === 'moves') {
      var mv = d.moves || {};
      var order = d.moveOrder || Object.keys(mv);
      for (var a = 0; a < order.length; a++) {
        var hid = order[a], hm = mv[hid]; if (!hm) continue;
        var hc = (d.cast && d.cast[hid]) || { name: hid, color: '#45e3ff' };
        html += '<div class="jgs-grp" style="color:' + esc(hc.color || '#7f95ae') + '">' + esc(hc.name || hid) + ' · 필살기 ' + ((hm.moves || []).length) + '종</div>';
        var list = hm.moves || [];
        for (var b = 0; b < list.length; b++) {
          var m = list[b];
          html += '<div class="jgs-hi"><div class="jgs-hit"><b>' + esc(m.name || '') + ' <span style="font-weight:700;color:#7f95ae;font-size:11px">' + esc(m.en || '') + '</span></b><span>' + esc(m.flavor || '') + '</span><span style="color:#c9d6e8">' + esc(m.line || '') + '</span></div></div>';
        }
      }
    } else {
      var scenes = d.scenes || {}, ids = d.sceneOrder || Object.keys(scenes);
      var nSeen = 0;
      for (var m = 0; m < ids.length; m++) {
        var id = ids[m]; var sc = scenes[id]; if (!sc) continue;
        var isSeen = !!st.seen[id]; if (isSeen) nSeen++;
        html += '<div class="jgs-sc' + (isSeen ? '' : ' jgs-unseen') + '"><div class="jgs-sct"><span>' + esc(sc.tag || 'STORY') + '</span><b>' + esc(isSeen ? (sc.title || id) : '??? — 아직 보지 못한 장면') + '</b></div>' + (isSeen ? '<button type="button" class="jgs-replay" data-jgs-play="' + esc(id) + '">다시 보기</button>' : '') + '</div>';
      }
      html += '<div class="jgs-grp">본 장면 ' + nSeen + ' / ' + ids.length + '</div>';
    }
    body.innerHTML = html;
    var tabs = S.el.log.querySelectorAll('.jgs-tabs button');
    for (var n = 0; n < tabs.length; n++) tabs[n].classList.toggle('on', tabs[n].getAttribute('data-tab') === tab);
    S.el['log-foot'].textContent = (d.footer || '다시 본 장면은 게임 흐름에 영향을 주지 않습니다.') + ' · 기록 키 ' + S.key;
  }
  function openLog(tab) {
    inject();
    if (!S.ready) return;
    if (tab) S.logTab = tab;
    S.logOpen = true;
    S.newCount = 0;
    updateBadge();
    S.el.log.classList.remove('jgs-hidden');
    if (doc.body) doc.body.style.overflow = 'hidden';
    renderLog();
    S.el.log.querySelector('.jgs-log-panel').setAttribute('tabindex', '-1');
  }
  function closeLog() {
    S.logOpen = false;
    S.el.log.classList.add('jgs-hidden');
    if (!S.cutOpen && doc.body) doc.body.style.overflow = S.prevOverflow || '';
  }
  function updateBadge() {
    if (!S.el['l-badge']) return;
    S.el['l-badge'].classList.toggle('jgs-hidden', !(S.newCount > 0));
  }

  /* ---------------------------------------------------------------- flags / vars */
  function flag(k) { return !!S.st.flags[k]; }
  function setFlag(k, v) { S.st.flags[k] = v === undefined ? true : v; saveSoon(); }
  function getVar(k) { return S.st.vars[k]; }
  function setVar(k, v) { S.st.vars[k] = v; saveSoon(); }
  function incVar(k, n) { S.st.vars[k] = (Number(S.st.vars[k]) || 0) + (n == null ? 1 : n); saveSoon(); return S.st.vars[k]; }

  /* ---------------------------------------------------------------- bus */
  var listeners = {};
  function on(ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); }
  function fire(ev, payload) {
    var l = listeners[ev]; if (!l) return;
    for (var i = 0; i < l.length; i++) { try { l[i](payload); } catch (e) { } }
  }

  /* ---------------------------------------------------------------- init */
  function init(data) {
    if (S.ready) return API;
    if (!data) data = global.JUGU_STORY_DATA;
    if (!data || typeof data !== 'object') return API;
    S.data = data;
    S.key = PREFIX + (data.id || 'game') + '_v1';
    S.key = data.storageKey || S.key;
    S.st = loadState();
    inject();
    S.ready = true;

    global.addEventListener('pagehide', flush);
    doc.addEventListener('visibilitychange', function () { if (doc.hidden) flush(); });
    // 해제된 이전 큐 정리
    S.queue.length = 0; S.newCount = 0;

    // 인트로 장면: 게임의 기존 모달(환영 등)이 닫힐 때까지 잠시 미룬다
    var intro = data.introScene;
    if (intro && !S.st.seen[intro]) {
      var tries = 0;
      var tryIntro = function () {
        if (S.cur || S.cutOpen || S.logOpen) { setTimeout(tryIntro, 900); return; }
        if (tries < 14) {
          var b = false;
          try { if (typeof data.busy === 'function') b = !!data.busy(); else if (data.busySelector) b = !!doc.querySelector(data.busySelector); } catch (e) { b = false; }
          if (b) { tries++; setTimeout(tryIntro, 800); return; }
        }
        if (!S.st.seen[intro]) play(intro, {});
      };
      S.introTmr = setTimeout(tryIntro, data.introDelay != null ? data.introDelay : 1100);
    }
    updateBadge();
    try { if (typeof data.onReady === 'function') data.onReady(API); } catch (e) { }
    return API;
  }

  function reset() {
    if (!S.ready) return;
    try { global.localStorage.removeItem(S.key); global.localStorage.removeItem(S.key + '.bak'); } catch (e) { }
    S.st = freshState();
    S.queue.length = 0; S.newCount = 0;
    persist();
    updateBadge();
    renderLogIfOpen();
  }

  function state() {
    return { key: S.key, seen: Object.keys(S.st.seen), fired: Object.keys(S.st.fired), flags: assign({}, S.st.flags), vars: assign({}, S.st.vars), counters: assign({}, S.st.counters), queue: S.queue.length, cutOpen: S.cutOpen, logOpen: S.logOpen, current: S.cur ? S.cur.id : null, line: S.lineIdx, typing: S.typing };
  }

  var API = {
    __engine: true, version: VERSION,
    init: init, play: play, trigger: trigger, quote: quote, toast: toast, ticker: ticker, toastGoal: toastGoal,
    openLog: openLog, closeLog: closeLog, state: state, reset: reset,
    seen: function (id) { return !!(S.ready && S.st.seen[id]); },
    fired: function (id) { return !!(S.ready && S.st.fired[id]); },
    flag: flag, setFlag: setFlag, getVar: getVar, setVar: setVar, incVar: incVar,
    on: on, emit: function (ev, payload) { fire(ev, payload); },
    isOpen: function () { return S.cutOpen || S.logOpen; },
    isCutOpen: function () { return S.cutOpen; },
    skip: skipScene, advance: advance,
    data: function () { return S.data; }
  };
  global.JuGuStory = API;

  // 로딩 순서 무관: story-data.js 가 먼저 와 있으면 바로 초기화
  if (global.JUGU_STORY_DATA) setTimeout(function () { if (!S.ready) init(global.JUGU_STORY_DATA); }, 0);
})(window, document);
