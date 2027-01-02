/* HEROES bundle: music_ui.js + infinity_ui.js (concatenated, order preserved) */
/* =====================================================================
 * HEROES: RISE OF LEGENDS — MUSIC LIBRARY / SUNO AI 연계 UI
 * 카테고리별 트랙 선택 · 미리듣기 · 교체 · 캐릭터 테마 · Suno 업로드(IndexedDB)
 * BGM/SFX/마스터 볼륨 · 반복/크로스페이드/덕킹 상태 표시
 * ===================================================================== */
(function (global) {
  'use strict';

  const Save = global.GameSave;
  const A = global.GameAudio;
  const ML = global.MusicLib;

  const CATS = [
    { id: 'main',     name: 'LOBBY THEME',    desc: '메인 메뉴 · 로비 2곡 랜덤 (클래식 인스트루멘탈 ↔ G BEAT NO TITLE)', builtin: 'main' },
    { id: 'battle',   name: 'BATTLE THEME',   desc: '전투 10곡 인스트루멘탈 랜덤 (일반·보스·웨이브·둠스데이 · 가사 없음)', builtin: 'battle' },
    { id: 'boss',     name: 'BOSS THEME',     desc: '보스전도 전투 인스트루멘탈 10곡 풀에서 랜덤', builtin: 'boss' },
    { id: 'ultimate', name: 'ULTIMATE THEME', desc: '필살기 클라이맥스 스팅어', builtin: 'ultimate' },
    { id: 'victory',  name: 'VICTORY THEME',  desc: '승리 세레모니 스팅어', builtin: 'victory' },
    { id: 'select',   name: 'HERO SELECT',    desc: '영웅 선택 — 로비 2곡 랜덤', builtin: 'select' }
  ];
  /* [v7.6] 카테고리별 랜덤 풀 선택지 */
  const POOL_OPT = {
    main: { v: 'pool:lobby', t: '🎲 랜덤 재생 — 로비 2곡 (클래식 ↔ G BEAT NO TITLE)' },
    select: { v: 'pool:lobby', t: '🎲 랜덤 재생 — 로비 2곡 (클래식 ↔ G BEAT NO TITLE)' },
    battle: { v: 'pool:battle', t: '🎲 랜덤 재생 — 전투 인스트루멘탈 10곡' },
    boss: { v: 'pool:battle', t: '🎲 랜덤 재생 — 전투 인스트루멘탈 10곡' }
  };
  const CHARS = [
    { id: 'hulkman', name: '헐크', builtin: 'hulkman' },
    { id: 'doctorstrange', name: '닥터 스트레인지', builtin: 'doctorstrange' },
    { id: 'visionx', name: '비전', builtin: 'visionx' },
    { id: 'irondoom', name: '닥터 둠', builtin: 'irondoom' }
  ];

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function sfx(n) { if (A) A.sfx(n); }
  function fmtSize(b) { return b > 1048576 ? (b / 1048576).toFixed(1) + 'MB' : Math.max(1, Math.round(b / 1024)) + 'KB'; }
  function toast(m, t) { if (global.UI && global.UI.toast) global.UI.toast(m, t); }

  const MusicUI = { tracks: [], busy: false };

  function trackTitle(id) {
    if (id === 'pool:lobby') return '🎲 랜덤 재생 — 로비 2곡';
    if (id === 'pool:battle') return '🎲 랜덤 재생 — 전투 인스트루멘탈 10곡';
    const b = A && A.builtinInfo ? A.builtinInfo(id) : null;
    if (b) return b.title;
    if (String(id || '').indexOf('user:') === 0) {
      const uid = String(id).slice(5);
      const t = MusicUI.tracks.find(function (x) { return x.id === uid; });
      return t ? ('SUNO 업로드 · ' + t.name) : 'SUNO 업로드 트랙';
    }
    return id || '없음';
  }

  function render() {
    const body = $('music-body');
    if (!body || !A) return;
    const prefs = A.loadPrefs();
    const now = A.nowPlaying();
    const userTracks = MusicUI.tracks || [];

    let html = '';
    // 현재 재생 상태
    html += '<div class="panel music-now">' +
      '<div class="panel-title"><span>지금 재생 중</span><small id="music-now-state">' + (now.usingFile ? '오케스트라 MP3' : (now.track ? 'Web Audio 폴백' : '대기')) + '</small></div>' +
      '<div class="music-now-row"><b id="music-now-title">' + esc(now.title || trackTitle(prefs.map[now.cat] || 'main')) + '</b>' +
      '<button class="btn ghost sm" id="music-stop-preview">미리듣기 정지</button></div>' +
      '<p class="small">상황별 자동 전환: 로비(메뉴·영웅 선택)→로비 2곡 랜덤(클래식 ↔ G BEAT NO TITLE · 곡이 끝나면 상대 곡으로) · 전투(스테이지·보스·웨이브·둠스데이)→가사 없는 인스트루멘탈 10곡 랜덤(전투마다 새로 뽑고, 곡이 끝나면 다른 곡으로) · 필살기→ULTIMATE(덕킹) · 승리→VICTORY. 아래에서 카테고리별로 직접 고를 수도 있어요.</p>' +
      '</div>';

    // 카테고리 카드
    CATS.forEach(function (cat) {
      const cur = prefs.map[cat.id] || cat.builtin;
      html += '<div class="panel music-cat" data-cat="' + cat.id + '">' +
        '<div class="panel-title"><span>' + cat.name + '</span><small>' + cat.desc + '</small></div>' +
        '<div class="music-current">적용 중: <b>' + esc(trackTitle(cur)) + '</b></div>' +
        '<div class="music-picker">' +
        '<select class="music-select" data-cat-select="' + cat.id + '" aria-label="' + cat.name + ' 트랙 선택">' +
        (POOL_OPT[cat.id] ? '<option value="' + POOL_OPT[cat.id].v + '"' + (cur === POOL_OPT[cat.id].v ? ' selected' : '') + '>' + esc(POOL_OPT[cat.id].t) + '</option>' : '') +
        Object.keys(A.allBuiltin()).map(function (id) { return '<option value="' + id + '"' + (cur === id ? ' selected' : '') + '>' + esc(trackTitle(id)) + '</option>'; }).join('') +
        userTracks.map(function (t) { return '<option value="user:' + t.id + '"' + (cur === 'user:' + t.id ? ' selected' : '') + '>SUNO · ' + esc(t.name) + '</option>'; }).join('') +
        '</select>' +
        '<button class="btn ghost sm" data-act="preview-select" data-cat="' + cat.id + '">▶ 미리듣기</button>' +
        '<button class="btn cyan sm" data-act="apply-select" data-cat="' + cat.id + '">이 트랙으로 교체</button>' +
        '</div>' +
        '<div class="music-list">';
      // 기본(오케스트라) 트랙
      html += '<div class="music-row' + (cur === cat.builtin ? ' sel' : '') + '">' +
        '<div class="mr-info"><b>' + esc(trackTitle(cat.builtin)) + '</b><small>' + (cat.id === 'main' ? '로비 곡 · G BEAT NO TITLE · 168초 루프(직접 선택 시)' : '내장 인스트루멘탈 트랙 · 64kbps MP3 · 루프') + '</small></div>' +
        '<div class="mr-btns">' +
        '<button class="btn ghost sm" data-act="preview" data-src="assets/music/' + cat.builtin + '.mp3" data-id="' + cat.builtin + '">▶ 미리듣기</button>' +
        '<button class="btn ' + (cur === cat.builtin ? 'primary' : 'cyan') + ' sm" data-act="apply" data-cat="' + cat.id + '" data-track="' + cat.builtin + '">' + (cur === cat.builtin ? '적용됨' : '적용') + '</button>' +
        '</div></div>';
      // 사용자 트랙 (이 카테고리 + all)
      userTracks.filter(function (t) { return t.category === cat.id || t.category === 'all'; }).forEach(function (t) {
        const tid = 'user:' + t.id;
        html += '<div class="music-row user' + (cur === tid ? ' sel' : '') + '">' +
          '<div class="mr-info"><b>' + esc(t.name) + '</b><small>SUNO 업로드 · ' + fmtSize(t.size) + ' · ' + esc(t.category === 'all' ? '모든 카테고리' : cat.name) + '</small></div>' +
          '<div class="mr-btns">' +
          '<button class="btn ghost sm" data-act="preview" data-user="' + t.id + '" data-id="' + tid + '">▶ 미리듣기</button>' +
          '<button class="btn ' + (cur === tid ? 'primary' : 'cyan') + ' sm" data-act="apply" data-cat="' + cat.id + '" data-track="' + tid + '">' + (cur === tid ? '적용됨' : '적용') + '</button>' +
          '<button class="btn danger sm" data-act="delete" data-user="' + t.id + '">삭제</button>' +
          '</div></div>';
      });
      html += '</div>' +
        '<label class="btn ghost sm file-btn music-upload">⬆ SUNO AI 음원 업로드 (.mp3/.wav)<input type="file" accept="' + ML.ACCEPT + '" data-upload="' + cat.id + '"></label>' +
        '</div>';
    });

    // 캐릭터 테마
    html += '<div class="panel music-chars"><div class="panel-title"><span>CHARACTER THEME</span><small>영웅별 고유 테마 — 전투 BGM으로 자동 전환</small></div>';
    CHARS.forEach(function (c) {
      const cfg = global.GAME_DATA && global.GAME_DATA.HEROES_DB[c.id];
      const cur = prefs.characters[c.id] || 'none';
      let opts = '<option value="none"' + (cur === 'none' ? ' selected' : '') + '>사용 안 함 (기본 전투 BGM)</option>';
      opts += '<option value="' + c.builtin + '"' + (cur === c.builtin ? ' selected' : '') + '>' + esc(trackTitle(c.builtin)) + '</option>';
      userTracks.forEach(function (t) { opts += '<option value="user:' + t.id + '"' + (cur === 'user:' + t.id ? ' selected' : '') + '>' + esc('SUNO · ' + t.name) + '</option>'; });
      html += '<div class="music-char-row" data-char="' + c.id + '">' +
        '<div class="mc-info"><b>' + esc(cfg ? cfg.name : c.name) + '</b><small>' + esc(cfg ? cfg.title || '' : '') + '</small></div>' +
        '<div class="mc-controls"><select class="music-select" data-char-select="' + c.id + '">' + opts + '</select>' +
        '<button class="btn ghost sm" data-act="preview" data-src="assets/music/' + c.builtin + '.mp3" data-id="' + c.builtin + '">▶</button>' +
        '</div></div>';
    });
    html += '</div>';

    // 볼륨 / 토글
    const s = Save.state.settings;
    html += '<div class="panel music-vol"><div class="panel-title"><span>오디오 자산 관리</span><small>BGM / SFX / 마스터 · 반복 재생 · 크로스페이드 · 덕킹</small></div>' +
      '<div class="set-row"><div class="sr-label"><b>배경 음악 (BGM)</b><small>켜기 / 끄기 · 루프 재생</small></div><button class="switch ' + (s.bgm ? 'on' : '') + '" id="music-sw-bgm" aria-label="BGM"><i></i></button></div>' +
      '<div class="set-row"><div class="sr-label"><b>BGM 볼륨</b><small>크로스페이드 0.6초 · 궁극기/보스 경보 시 덕킹(−74%)</small></div><input class="rng" id="music-rng-bgm" type="range" min="0" max="100" value="' + Math.round((s.bgmVol != null ? s.bgmVol : 0.55) * 100) + '"></div>' +
      '<div class="set-row"><div class="sr-label"><b>효과음 (SFX)</b><small>10종 입체 효과음 · Sub-bass + 어택 트랜지언트</small></div><button class="switch ' + (s.sfx ? 'on' : '') + '" id="music-sw-sfx" aria-label="SFX"><i></i></button></div>' +
      '<div class="set-row"><div class="sr-label"><b>필살기 음성 (보이스)</b><small>궁극기·스킬·출전 시 영웅별 한국어 대사 1회 재생 · SFX OFF 시 자동 음소거 · Voice: elevenlabs.io</small></div><button class="switch ' + (s.voice !== false ? 'on' : '') + '" id="music-sw-voice" aria-label="필살기 음성"><i></i></button></div>' +
      '<div class="set-row"><div class="sr-label"><b>SFX 볼륨</b><small>0 ~ 100%</small></div><input class="rng" id="music-rng-sfx" type="range" min="0" max="100" value="' + Math.round((s.sfxVol != null ? s.sfxVol : 0.9) * 100) + '"></div>' +
      '<div class="set-row"><div class="sr-label"><b>전체 마스터 볼륨</b><small>0 ~ 100%</small></div><input class="rng" id="music-rng-vol" type="range" min="0" max="100" value="' + Math.round(s.volume * 100) + '"></div>' +
      '</div>';

    html += '<div class="panel"><div class="panel-title"><span>내장 BGM — 로비 2곡 · 전투 인스트루멘탈 10곡 · 스팅어</span><small>assets/music/ · Three.js와 함께 오프라인 내장</small></div><div class="music-chipgrid">' +
      ['lobby', 'main', 'battle', 'boss', 'battle_01', 'battle_02', 'battle_03', 'battle_04', 'battle_05', 'battle_06', 'battle_07', 'battle_08', 'ultimate', 'victory', 'select'].map(function (id) {
        return '<span class="music-chip">' + esc(trackTitle(id)) + '</span>';
      }).join('') + '</div></div>';

    body.innerHTML = html;
    bind(body);
  }

  function bind(body) {
    // 미리듣기 / 적용 / 삭제
    body.querySelectorAll('[data-act]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const act = btn.dataset.act;
        if (act === 'preview') {
          const id = btn.dataset.id;
          if (A.isPreviewing(id)) { A.stopPreview(); sfx('back'); return; }
          let srcP;
          if (btn.dataset.user) srcP = ML.getUrl(btn.dataset.user);
          else srcP = Promise.resolve(btn.dataset.src);
          srcP.then(function (url) {
            if (!url) { toast('미리듣기 파일을 찾을 수 없습니다.', 'error'); return; }
            A.preview(url, id).then(function (ok) { if (ok) sfx('confirm'); });
          });
        } else if (act === 'apply') {
          A.setCategoryTrack(btn.dataset.cat, btn.dataset.track);
          sfx('confirm');
          toast('적용했습니다: ' + trackTitle(btn.dataset.track), 'ok');
          render();
        } else if (act === 'delete') {
          const uid = btn.dataset.user;
          ML.remove(uid).then(function () {
            const p = A.loadPrefs();
            Object.keys(p.map).forEach(function (k) { if (p.map[k] === 'user:' + uid) p.map[k] = CATS.find(function (c) { return c.id === k; }) ? CATS.find(function (c) { return c.id === k; }).builtin : k; });
            Object.keys(p.characters).forEach(function (k) { if (p.characters[k] === 'user:' + uid) p.characters[k] = k; });
            A.savePrefs();
            return refreshTracks();
          }).then(function () { sfx('back'); toast('업로드 트랙을 삭제했습니다.', 'ok'); render(); });
        }
      });
    });
    body.querySelector('#music-stop-preview').addEventListener('click', function () { A.stopPreview(); sfx('back'); });

    // 카테고리 트랙 선택(드롭다운) 미리듣기/교체
    body.querySelectorAll('[data-act="apply-select"]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const cat = btn.dataset.cat;
        const sel = body.querySelector('select[data-cat-select="' + cat + '"]');
        if (!sel) return;
        A.setCategoryTrack(cat, sel.value); sfx('confirm');
        toast('교체했습니다: ' + trackTitle(sel.value), 'ok'); render();
      });
    });
    body.querySelectorAll('[data-act="preview-select"]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const cat = btn.dataset.cat;
        const sel = body.querySelector('select[data-cat-select="' + cat + '"]');
        if (!sel) return;
        const id = sel.value;
        if (String(id).indexOf('pool:') === 0) {
          // [v7.6] 랜덤 풀 미리듣기 — 풀에서 한 곡을 무작위로 뽑아 재생
          const list = A.poolTracks ? A.poolTracks(String(id).slice(5)) : [];
          if (list.length) { const rid = list[Math.floor(Math.random() * list.length)]; const bi = A.builtinInfo(rid); if (bi) A.preview(bi.file, rid); }
          return;
        }
        const p = String(id).indexOf('user:') === 0 ? ML.getUrl(String(id).slice(5)) : Promise.resolve('assets/music/' + id + '.mp3');
        p.then(function (url) { if (url) A.preview(url, id); });
      });
    });

    // 업로드
    body.querySelectorAll('input[data-upload]').forEach(function (inp) {
      inp.addEventListener('change', function (ev) {
        const f = inp.files && inp.files[0];
        const cat = inp.dataset.upload;
        if (!f) return;
        ML.add(f, cat, f.name).then(function (res) {
          inp.value = '';
          if (!res.ok) { toast(res.msg || '업로드 실패', 'error'); sfx('error'); return; }
          // 업로드 즉시 해당 카테고리에 적용
          A.setCategoryTrack(cat, 'user:' + res.item.id);
          sfx('achievement');
          toast('SUNO 음원 등록 완료: ' + res.item.name + (res.memory ? ' (세션 보관)' : ''), 'ok');
          return refreshTracks().then(function () { render(); });
        });
      });
    });

    // 캐릭터 테마 선택
    body.querySelectorAll('select[data-char-select]').forEach(function (sel) {
      sel.addEventListener('change', function () {
        A.setCharacterTheme(sel.dataset.charSelect, sel.value);
        sfx('confirm');
        toast('캐릭터 테마가 변경되었습니다.', 'ok');
      });
    });

    // 볼륨/토글
    const s = Save.state.settings;
    const swB = body.querySelector('#music-sw-bgm');
    if (swB) swB.addEventListener('click', function () { s.bgm = !s.bgm; Save.commit(); A.applySettings(s); if (s.bgm) A.setTrack('menu', true); sfx('click'); render(); });
    const swS = body.querySelector('#music-sw-sfx');
    if (swS) swS.addEventListener('click', function () { s.sfx = !s.sfx; Save.commit(); A.applySettings(s); sfx('confirm'); render(); });
    const swVoice = body.querySelector('#music-sw-voice'); if (swVoice) swVoice.addEventListener('click', function () { s.voice = !(s.voice !== false); Save.commit(); A.applySettings(s); sfx('click'); render(); });
    const rV = body.querySelector('#music-rng-vol'); if (rV) { rV.addEventListener('input', function () { s.volume = (parseInt(rV.value, 10) || 0) / 100; A.applySettings(s); }); rV.addEventListener('change', function () { Save.commit(); }); }
    const rB = body.querySelector('#music-rng-bgm'); if (rB) { rB.addEventListener('input', function () { s.bgmVol = (parseInt(rB.value, 10) || 0) / 100; A.applySettings(s); }); rB.addEventListener('change', function () { Save.commit(); }); }
    const rS = body.querySelector('#music-rng-sfx'); if (rS) { rS.addEventListener('input', function () { s.sfxVol = (parseInt(rS.value, 10) || 0) / 100; A.applySettings(s); }); rS.addEventListener('change', function () { Save.commit(); sfx('confirm'); }); }
  }

  function refreshTracks() {
    if (!ML) return Promise.resolve([]);
    return ML.list().then(function (list) { MusicUI.tracks = list || []; return MusicUI.tracks; });
  }

  MusicUI.render = render;
  MusicUI.refreshTracks = refreshTracks;
  MusicUI.categories = CATS;
  MusicUI.characters = CHARS;
  MusicUI.trackTitle = trackTitle;

  global.MusicUI = MusicUI;
})(window);

;
/* =====================================================================
 * HEROES: RISE OF LEGENDS — INFINITY WAR UI
 * 인피니티 워 5단계 스토리 · 보석 컬렉션 · THE FINAL SNAP 이벤트 연출
 *   ① 우주 공간 전환 → ② 6보석 등장 → ③ 건틀릿 장착 → ④ 에너지 결합 →
 *   ⑤ 에너지 폭발 → ⑥ 최종 보스 결전 → ⑦ 6보석 조합 궁극기 → ⑧ 엔딩
 * ===================================================================== */
(function (global) {
  'use strict';

  const D = global.GAME_DATA;
  const IW = D && D.INFINITY;
  const Save = global.GameSave;
  const A = global.GameAudio;
  const UI = global.UI;

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>\"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function sfx(n) { if (A) A.sfx(n); }
  function vib(p) { try { if (navigator && typeof navigator.vibrate === 'function') { const st = Save && Save.state; if (!st || !st.settings || st.settings.vibrate !== false) navigator.vibrate(p); } } catch (e) {} }
  function later(ms, fn) { const id = setTimeout(function () { try { fn(); } catch (e) {} }, ms); EV.timers.push(id); return id; }
  function clearTimers() { if (EV.timers) EV.timers.forEach(function (t) { clearTimeout(t); }); EV.timers = []; }

  const EV = { active: false, mode: null, step: 0, timers: [], raf: null, last: 0, t: 0, parts: [], endRaf: null };

  const InfinityUI = {};

  function stoneChip(id, mode) {
    const S = IW.STONES[id];
    const own = Save.hasStone ? Save.hasStone(id) : false;
    if (mode === 'mini') {
      return '<span class="ms-gem ' + (own ? 'owned' : 'locked') + '" style="--c:' + S.color + ';--cg:' + S.glow + ';--cr:' + S.rgb + '" title="' + S.name + '">' + S.icon + '</span>';
    }
    return '<span class="hs-gem ' + (own ? 'owned' : 'locked') + '" style="--c:' + S.color + ';--cg:' + S.glow + ';--cr:' + S.rgb + '">' + S.icon + '</span>';
  }

  /* ---------------- 메인 메뉴 · 화면 보석 현황 갱신 ---------------- */
  InfinityUI.refreshStones = function () {
    if (!IW || !Save || !Save.state) return;
    const cnt = Save.stonesCount ? Save.stonesCount() : 0;
    const ms = $('menu-stones');
    if (ms) {
      let html = '<span class="ms-label">💎 인피니티 보석 <b>' + cnt + '</b>/6</span><span class="ms-gems">';
      IW.STONE_ORDER.forEach(function (id) { html += stoneChip(id, 'mini'); });
      html += '</span>';
      if (ms._html !== html) { ms._html = html; ms.innerHTML = html; }
    }
    const sub = $('menu-infinity-sub');
    if (sub) {
      const s5 = Save.infinityStageCleared ? Save.infinityStageCleared('iw-5') : false;
      const fUnlocked = Save.isFinalSnapUnlocked ? Save.isFinalSnapUnlocked() : false;
      const total = IW.STAGES.length;
      const cleared = Save.infinity && Save.infinity.cleared ? Object.keys(Save.infinity.cleared).filter(function (k) { return k.indexOf('iw-') === 0 && k !== 'iw-final'; }).length : 0;
      const txt = fUnlocked ? ('보석 ' + cnt + '/6 · 🌌 THE FINAL SNAP 개방! · ' + total + ' 스테이지') : (total + ' 스테이지 · 클리어 ' + cleared + '/' + total + ' · 보석 ' + cnt + '/6');
      if (sub.textContent !== txt) sub.textContent = txt;
    }
    if (UI && UI.screen === 'infinity') { try { renderInfinity(); } catch (e) {} }
  };

  /* ---------------- 인피니티 워 화면 ---------------- */
  function renderInfinity() {
    const body = $('infinity-body'); if (!body || !IW) return;
    const inf = Save.ensureInfinity ? Save.ensureInfinity() : Save.infinity;
    const cnt = Save.stonesCount();
    const cur = $('cur-infinity');
    if (cur) cur.innerHTML = '<span class="cur gold"><i>💎</i><b>' + cnt + '/6</b></span>';

    let html = '';
    const totalStages = IW.STAGES.length;
    // 헤더 배너
    html += '<div class="panel iw-hero-panel">' +
      '<div class="iw-hero-top"><div><div class="iw-eyebrow">INFINITY WAR UPDATE</div><h3 class="iw-title">인피니티 워 <small>STAGE 1~' + totalStages + '</small></h3></div>' +
      '<div class="iw-progress-ring"><b>' + cnt + '</b><small>/ 6</small></div></div>' +
      '<p class="iw-hero-desc">스토리라인을 따라 빌런 보스를 쓰러뜨리고 <b>인피니티 보석 6종</b>을 모아라. STAGE 5 클리어 + 6보석 수집 시 <b>INFINITY EVENT — THE FINAL SNAP</b>이 개방된다. STAGE 6~' + totalStages + '은 직전 단계를 클리어해야 다음 단계가 1개씩 순차 개방된다 — <b>STAGE 5 클리어 → STAGE 6(멀티버스의 균열) → STAGE 6 클리어 → STAGE 7(시간의 지배자 캉) → STAGE 7 클리어 → STAGE 8(영원한 전설)</b>.</p>' +
      '<div class="iw-stone-strip">' + IW.STONE_ORDER.map(function (id) { return stoneChip(id, 'mini'); }).join('') + '</div>' +
      '</div>';

    // 보석 컬렉션 (영구 등록)
    html += '<div class="panel"><div class="panel-title"><span>💎 인피니티 보석 컬렉션 · 인벤토리</span><small>획득 ' + cnt + ' / 6 · 영구 보관 · 중복 획득 방지</small></div>' +
      '<div class="iw-collection">';
    IW.STONE_ORDER.forEach(function (id) {
      const S = IW.STONES[id];
      const own = Save.hasStone(id);
      const rec = inf && inf.stones ? inf.stones[id] : null;
      html += '<div class="iw-stone-card ' + (own ? 'owned' : 'locked') + '" data-stone-card="' + id + '" style="--c:' + S.color + ';--cg:' + S.glow + ';--cr:' + S.rgb + '">' +
        '<div class="isc-gem"><span>' + S.icon + '</span></div>' +
        '<div class="isc-info"><b>' + S.name + '</b><small class="isc-kor">' + S.kor + '</small>' +
        '<span class="isc-ability">✦ ' + S.ability + '</span>' +
        '<span class="isc-state">' + (own ? ('✔ 획득 완료 · STAGE ' + (rec && rec.stage ? rec.stage : S.rewardStage) + ' 보상') : ('🔒 미획득 · STAGE ' + S.rewardStage + ' 보상')) + '</span></div>' +
        '</div>';
    });
    html += '</div></div>';

    // 스테이지 1~8
    html += '<div class="panel"><div class="panel-title"><span>스토리 스테이지</span><small>순차 개방 · STAGE 1~5 보스 격파 시 인피니티 보석 획득 · STAGE 6~' + totalStages + ' 고등급 장비 보상</small></div><div class="iw-stage-list">';
    IW.STAGES.forEach(function (st) {
      const boss = IW.BOSSES[st.bossId];
      const unlocked = Save.isInfinityStageUnlocked(st.id);
      const cleared = Save.infinityStageCleared(st.id);
      const rec = inf && inf.cleared ? inf.cleared[st.id] : null;
      const rewards = (st.rewardsList || []).map(function (sid) { const S = IW.STONES[sid]; return '<span class="iw-reward-chip" style="--c:' + S.color + ';--cg:' + S.glow + ';--cr:' + S.rgb + '">' + S.icon + ' ' + S.name + '</span>'; }).join('');
      const rarityName = (D.RARITIES && D.RARITIES[st.itemRarity]) ? D.RARITIES[st.itemRarity].name : '희귀';
      const rewardHtml = rewards || ('<span class="iw-reward-chip" style="--c:#fbbf24;--cg:#fef3c7;--cr:251,191,36">🏆 ' + rarityName + ' 장비 확정</span>');
      html += '<button class="iw-stage-card ' + (unlocked ? 'unlocked' : 'locked') + ' ' + (cleared ? 'cleared' : '') + '" data-iw-stage="' + st.id + '" type="button">' +
        '<span class="iwst-num">STAGE ' + st.num + '</span>' +
        '<span class="iwst-body">' +
        '<span class="iwst-title">' + esc(st.title) + (cleared ? ' <i class="iwst-check">✔ 클리어' + (rec ? ' ×' + rec.count : '') + '</i>' : '') + '</span>' +
        '<span class="iwst-story">' + esc(st.story) + '</span>' +
        '<span class="iwst-meta"><span class="iwst-boss" style="color:' + boss.coreCol + '">💀 ' + esc(boss.name) + ' <small>' + esc(boss.eng) + '</small></span><span class="iwst-bg">🏙 ' + esc(st.bgName) + '</span></span>' +
        '<span class="iwst-rewards">보상 ' + rewardHtml + '</span>' +
        '<span class="iwst-state">' + (unlocked ? (cleared ? '재도전 가능 ▶' : '도전 가능 ▶') : ('🔒 STAGE ' + (st.num - 1) + ' 클리어 시 개방')) + '</span>' +
        '</span></button>';
    });
    html += '</div></div>';

    // 최종 이벤트
    const fUnlocked = Save.isFinalSnapUnlocked();
    const fCleared = inf && inf.eventCleared;
    html += '<div class="panel iw-final-panel ' + (fUnlocked ? 'open' : 'locked') + (fCleared ? ' cleared' : '') + '">' +
      '<div class="panel-title"><span>🌌 INFINITY EVENT — THE FINAL SNAP</span><small>' + (fUnlocked ? (fCleared ? '✔ 클리어 완료' : '개방됨') : '🔒 잠김') + '</small></div>' +
      '<p class="iw-final-desc">STAGE 5 클리어 + 인피니티 보석 6개를 모두 모으면 특별 이벤트가 개방됩니다. 6보석의 힘을 하나로 결합해 최후의 결전과 엔딩을 완성하라.</p>' +
      '<div class="iw-event-steps">' + IW.EVENT_STEPS.map(function (s) { return '<span class="iw-ev-step" data-ev-step="' + s.n + '"><b>' + s.n + '</b>' + esc(s.label) + '</span>'; }).join('') + '</div>' +
      (fUnlocked
        ? '<button class="btn gold iw-final-btn" id="btn-final-snap" type="button">' + (fCleared ? '🌌 THE FINAL SNAP 다시 보기 ▶' : '🌌 INFINITY EVENT — THE FINAL SNAP 시작 ▶') + '</button>'
        : '<div class="iw-final-lock">🔒 ' + esc(Save.finalSnapLockReason()) + '</div>') +
      '</div>';

    body.innerHTML = html;

    body.querySelectorAll('[data-iw-stage]').forEach(function (b) {
      b.addEventListener('click', function () {
        const st = IW.STAGE_MAP[b.dataset.iwStage];
        if (!st) return;
        if (!Save.isInfinityStageUnlocked(st.id)) {
          sfx('error');
          const num = st.num || 1;
          UI.toast('🔒 STAGE ' + (num - 1) + '를 먼저 클리어하세요.', 'error');
          return;
        }
        sfx('click');
        openStageModal(st);
      });
    });
    const fb = $('btn-final-snap');
    if (fb) fb.addEventListener('click', function () { sfx('confirm'); InfinityUI.startFinalEvent(); });
  }

  function openStageModal(st) {
    const boss = IW.BOSSES[st.bossId];
    const rewards = (st.rewardsList || []).map(function (sid) {
      const S = IW.STONES[sid];
      return '<span class="iw-reward-chip big" style="--c:' + S.color + ';--cg:' + S.glow + ';--cr:' + S.rgb + '">' + S.icon + ' ' + S.name + ' <small>' + S.kor + ' · ' + S.ability + '</small></span>';
    }).join('');
    const rec = Save.infinity && Save.infinity.cleared ? Save.infinity.cleared[st.id] : null;
    const rarityName = (D.RARITIES && D.RARITIES[st.itemRarity]) ? D.RARITIES[st.itemRarity].name : '희귀';
    const stoneRewardRow = (st.rewardsList && st.rewardsList.length)
      ? '<div class="modal-list-item"><div class="mli-main"><div class="mli-name">인피니티 보석 보상</div><div class="iw-reward-row">' + rewards + '</div></div></div>'
      : '<div class="modal-list-item"><div class="mli-main"><div class="mli-name">보석 보상 없음</div><div class="mli-sub">STAGE 6~' + IW.STAGES.length + '은 인피니티 보석 대신 ' + rarityName + ' 등급 장비 확정 + 대량 골드·경험치·진화석·스킬 코어·영웅 조각을 지급합니다.</div></div></div>';
    let inner = '<div class="iw-modal">' +
      '<div class="iw-modal-head"><span class="iwst-num">STAGE ' + st.num + '</span><h3>' + esc(st.title) + '</h3></div>' +
      '<p>' + esc(st.story) + '</p>' +
      '<div class="modal-list">' +
      '<div class="modal-list-item"><div class="mli-main"><div class="mli-name" style="color:' + boss.coreCol + '">💀 ' + esc(boss.name) + ' <small>' + esc(boss.eng) + '</small></div><div class="mli-sub">' + esc(boss.kor) + ' — ' + esc(boss.desc) + '</div></div></div>' +
      '<div class="modal-list-item"><div class="mli-main"><div class="mli-name">🖼 배경 · ' + esc(st.bgName) + '</div><div class="mli-sub">보스 체력 30% 이하에서 2차 페이즈 변신 · 고유 BGM · 전용 패턴</div></div></div>' +
      '<div class="modal-list-item"><div class="mli-main"><div class="mli-name">패턴</div><div class="mli-sub">' + boss.phases.map(function (p) { return esc(p.name) + ' — ' + esc(p.desc); }).join(' / ') + '</div></div></div>' +
      '<div class="modal-list-item"><div class="mli-main"><div class="mli-name">보상</div><div class="mli-sub">🪙 ' + st.rewards.gold.toLocaleString() + ' · ✨ ' + st.rewards.exp + ' · 🔮 ' + st.rewards.evo + ' · ⬡ ' + st.rewards.core + ' · 🧩 ' + st.rewards.shards + ' · 장비 1종' + ((st.rewardsList && st.rewardsList.length) ? ' · 보너스 장비 1종' : ' · 첫 클리어 보너스 장비 1종') + '</div></div></div>' +
      stoneRewardRow +
      (rec ? '<div class="modal-list-item"><div class="mli-main"><div class="mli-name">클리어 기록</div><div class="mli-sub">' + rec.count + '회 클리어' + (rec.bestTime ? ' · 최단 ' + rec.bestTime + '초' : '') + '</div></div></div>' : '') +
      '</div>' +
      '<div class="modal-actions"><button class="btn ghost" data-modal-close>닫기</button><button class="btn primary" id="iw-start-stage">도전 시작 ▶</button></div>' +
      '</div>';
    UI.openModal(inner, function (box) {
      const btn = box.querySelector('#iw-start-stage');
      if (btn) btn.addEventListener('click', function () {
        sfx('confirm'); UI.closeModal();
        if (global.GameBattle) global.GameBattle.start({ mode: 'infinity', stageId: st.id });
      });
    });
  }

  /* ---------------- THE FINAL SNAP 연출 (①~⑤) ---------------- */
  function buildEventDOM(full) {
    const stones = $('iwe-stones');
    if (stones) {
      stones.innerHTML = IW.STONE_ORDER.map(function (id, i) {
        const S = IW.STONES[id];
        return '<div class="iwe-stone' + (full ? ' show mount' : '') + '" data-ev-stone="' + id + '" style="--c:' + S.color + ';--cg:' + S.glow + ';--cr:' + S.rgb + ';--i:' + i + '"><span>' + S.icon + '</span></div>';
      }).join('');
    }
    const slots = document.querySelectorAll('#iwe-g-palm .iwe-slot');
    slots.forEach(function (sl) {
      const id = sl.dataset.slot; const S = IW.STONES[id];
      sl.className = 'iwe-slot' + (full ? ' filled' : '');
      sl.style.setProperty('--c', S.color); sl.style.setProperty('--cg', S.glow); sl.style.setProperty('--cr', S.rgb);
      sl.textContent = full ? S.icon : '';
    });
    const dots = $('iwe-stepdots');
    if (dots) dots.innerHTML = [1, 2, 3, 4, 5, 6, 7, 8].map(function (n) { return '<i data-dot="' + n + '"></i>'; }).join('');
    const ov = $('iw-event');
    if (ov) { ov.classList.remove('step-1', 'step-2', 'step-3', 'step-4', 'step-5', 'step-6', 'step-7', 'snap'); }
    const desc = $('iwe-desc');
    if (desc && !full) desc.textContent = '수집한 6개의 인피니티 보석이 우주를 가로질러 하나가 된다…';
  }

  function setEvStep(n) {
    EV.step = n;
    const ov = $('iw-event'); if (!ov) return;
    ov.dataset.step = String(n);
    ov.classList.remove('step-1', 'step-2', 'step-3', 'step-4', 'step-5', 'step-6', 'step-7');
    ov.classList.add('step-' + n);
    const sp = IW.EVENT_STEPS[n - 1];
    const lb = $('iwe-steplabel'); if (lb && sp) lb.textContent = sp.n + '. ' + sp.label;
    document.querySelectorAll('#iwe-stepdots i').forEach(function (d) { d.classList.toggle('on', parseInt(d.dataset.dot, 10) <= n); });
    const desc = $('iwe-desc');
    if (desc) {
      desc.textContent = {
        1: '우주 공간으로 화면이 전환된다…',
        2: '수집한 6개의 인피니티 보석이 모습을 드러낸다!',
        3: '보석들이 하나씩 건틀릿에 장착된다…',
        4: '6개 보석의 에너지가 하나로 결합한다…',
        5: '화면 전체에 강렬한 에너지가 폭발한다!',
        6: '최종 보스와의 특별 결전이 시작된다!',
        7: '6보석 조합 궁극기가 발동한다 — THE FINAL SNAP!',
        8: '엔딩 컷신 및 최종 클리어'
      }[n] || '';
    }
  }

  function startCanvasLoop(mode) {
    const cv = $('iw-event-canvas'); if (!cv) return;
    let ctx = null; try { ctx = cv.getContext('2d'); } catch (e) {}
    EV.mode = mode || 'intro';
    function size() { const dpr = Math.min(2, window.devicePixelRatio || 1); cv.width = Math.max(300, Math.round((cv.clientWidth || window.innerWidth) * dpr)); cv.height = Math.max(300, Math.round((cv.clientHeight || window.innerHeight) * dpr)); if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
    size();
    EV.parts = [];
    for (let i = 0; i < 110; i++) {
      EV.parts.push({ a: Math.random() * Math.PI * 2, r: Math.random() * 0.7 + 0.05, sp: 0.08 + Math.random() * 0.3, hue: IW.STONE_ORDER[i % 6], size: 1 + Math.random() * 2.2 });
    }
    EV.last = 0; EV.t = 0;
    if (EV.raf) cancelAnimationFrame(EV.raf);
    function loop(now) {
      if (!EV.active) { EV.raf = null; return; }
      const dt = Math.min(0.05, ((now - (EV.last || now)) / 1000) || 0.016); EV.last = now; EV.t += dt;
      EV.raf = requestAnimationFrame(loop);
      if (!ctx) return;
      const W = cv.clientWidth || window.innerWidth, H = cv.clientHeight || window.innerHeight;
      ctx.clearRect(0, 0, W, H);
      const cx = W / 2, cy = H / 2;
      // 워프 스타 라인
      const speed = EV.step >= 5 || EV.mode === 'finale' ? 3.4 : (EV.step >= 2 ? 1.6 : 0.9);
      for (let i = 0; i < EV.parts.length; i++) {
        const p = EV.parts[i];
        p.r += dt * p.sp * speed;
        if (p.r > 0.9) { p.r = 0.02; p.a = Math.random() * Math.PI * 2; }
        const x1 = cx + Math.cos(p.a) * p.r * W * 0.75, y1 = cy + Math.sin(p.a) * p.r * H * 0.75;
        const x2 = cx + Math.cos(p.a) * (p.r + 0.02 * speed) * W * 0.75, y2 = cy + Math.sin(p.a) * (p.r + 0.02 * speed) * H * 0.75;
        const S = IW.STONES[p.hue];
        ctx.strokeStyle = 'rgba(' + S.rgb + ',' + Math.min(0.9, 0.25 + p.r) + ')';
        ctx.lineWidth = p.size * (0.5 + p.r * 0.8);
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      }
      // 에너지 폭발 링 (step 5 / finale)
      if (EV.step >= 5 || EV.mode === 'finale') {
        const k = (EV.t % 2.4) / 2.4;
        for (let j = 0; j < 3; j++) {
          const kk = (k + j * 0.3) % 1;
          ctx.strokeStyle = 'rgba(255,225,140,' + (0.55 * (1 - kk)) + ')';
          ctx.lineWidth = 5 * (1 - kk) + 1;
          ctx.beginPath(); ctx.arc(cx, cy, kk * Math.max(W, H) * 0.75, 0, Math.PI * 2); ctx.stroke();
        }
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(W, H) * 0.55);
        g.addColorStop(0, 'rgba(255,240,180,' + (0.35 + 0.2 * Math.sin(EV.t * 18)) + ')'); g.addColorStop(0.5, 'rgba(251,191,36,0.14)'); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      }
    }
    EV.raf = requestAnimationFrame(loop);
  }
  function stopCanvasLoop() { if (EV.raf) { cancelAnimationFrame(EV.raf); EV.raf = null; } }

  function finishToBattle() {
    if (!EV.active || EV.mode !== 'intro') return;
    clearTimers(); stopCanvasLoop();
    const ov = $('iw-event'); if (ov) { ov.classList.add('hidden'); ov.className = 'iw-event hidden'; }
    EV.active = false;
    if (global.GameBattle) global.GameBattle.start({ mode: 'infinity', stageId: 'iw-final' });
  }

  InfinityUI.startFinalEvent = function () {
    if (!IW || !Save || !Save.state) return false;
    if (!Save.isFinalSnapUnlocked()) {
      sfx('error');
      if (UI && UI.toast) UI.toast('🔒 ' + Save.finalSnapLockReason(), 'error');
      return false;
    }
    if (EV.active) return false;
    const ov = $('iw-event'); if (!ov) { if (global.GameBattle) global.GameBattle.start({ mode: 'infinity', stageId: 'iw-final' }); return true; }
    // 연출 오버레이는 #screen-battle 안에 있으므로 화면을 전투 화면으로 전환한다 (BGM은 유지)
    if (UI && UI.showScreen) UI.showScreen('battle');
    try { Save.ensureInfinity().eventSeen = true; Save.save(); } catch (e) {}
    clearTimers();
    buildEventDOM(false);
    ov.classList.remove('hidden');
    ov.className = 'iw-event running';
    EV.active = true; EV.mode = 'intro'; EV.step = 0; EV.timers = [];
    setEvStep(1);
    startCanvasLoop('intro');
    sfx('stoneCast'); vib([25, 20, 50]);
    // ① 우주 공간 전환 (1.4s)
    later(1400, function () {
      setEvStep(2); sfx('stoneCast'); vib([20, 20, 40]);
      const sts = $('iwe-stones'); if (sts) sts.classList.add('show');
      const sc = document.querySelectorAll('#iwe-stones .iwe-stone');
      sc.forEach(function (e, i) { setTimeout(function () { e.classList.add('show'); }, 80 * i); });
    });
    // ② 6보석 등장 → ③ 건틀릿 장착 (3.0s)
    later(3000, function () {
      setEvStep(3); sfx('select');
      IW.STONE_ORDER.forEach(function (sid, i) {
        later(260 + i * 360, function () {
          const el = document.querySelector('#iwe-stones .iwe-stone[data-ev-stone="' + sid + '"]');
          if (el) el.classList.add('mount');
          const slot = document.querySelector('#iwe-g-palm .iwe-slot[data-slot="' + sid + '"]');
          if (slot) { slot.classList.add('filled'); slot.textContent = IW.STONES[sid].icon; slot.style.setProperty('--c', IW.STONES[sid].color); slot.style.setProperty('--cg', IW.STONES[sid].glow); }
          sfx('confirm'); vib([12, 20, 12]);
        });
      });
    });
    // ④ 에너지 결합 (5.9s)
    later(5900, function () { setEvStep(4); sfx('chargeSfx'); sfx('stoneCast', 200); vib([20, 30, 40]); });
    // ⑤ 전 화면 에너지 폭발 (7.5s)
    later(7500, function () {
      setEvStep(5); sfx('snap'); vib([60, 40, 120, 40, 260]);
      const ov2 = $('iw-event'); if (ov2) ov2.classList.add('snap');
    });
    // ⑥ 최종 보스 특별 결전 시작 (9.2s)
    later(9200, function () { finishToBattle(); });
    return true;
  };

  /* ---------------- ⑦ 6보석 조합 궁극기 → ⑧ 엔딩 ---------------- */
  InfinityUI.playFinalUltimate = function () {
    // [v4.1] THE FINAL SNAP 최종 궁극기 — 3D 대규모 카메라·광원·파티클 시퀀스
    try { if (global.Battle3D && global.Battle3D.playFinalEvent) global.Battle3D.playFinalEvent('final_snap_ultimate', { color: '#fbbf24', label: 'final_snap_ultimate' }); } catch (e) {}
    const ov = $('iw-event'); if (!ov) { const r = global.GameBattle && global.GameBattle.finishFinalSnap ? global.GameBattle.finishFinalSnap() : null; showEnding(r); return; }
    clearTimers();
    buildEventDOM(true);
    ov.classList.remove('hidden');
    ov.className = 'iw-event running';
    EV.active = true; EV.step = 7; EV.timers = [];
    setEvStep(7);
    startCanvasLoop('finale');
    sfx('stoneCast'); sfx('chargeSfx', 120); vib([30, 20, 60]);
    later(1100, function () {
      const ov2 = $('iw-event'); if (ov2) ov2.classList.add('snap');
      sfx('snap'); sfx('explodeSfx', 100); vib([70, 40, 140, 40, 300]);
    });
    later(3100, function () {
      clearTimers(); stopCanvasLoop();
      ov.classList.add('hidden'); ov.className = 'iw-event hidden';
      EV.active = false;
      const res = (global.GameBattle && global.GameBattle.finishFinalSnap) ? global.GameBattle.finishFinalSnap() : null;
      try { if (global.GameBattle) global.GameBattle.stop(); } catch (e) {}
      showEnding(res);
    });
  };

  function endingCanvasLoop() {
    const cv = $('iw-ending-canvas'); if (!cv) return;
    let ctx = null; try { ctx = cv.getContext('2d'); } catch (e) {}
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.max(300, Math.round((cv.clientWidth || window.innerWidth) * dpr));
    cv.height = Math.max(300, Math.round((cv.clientHeight || window.innerHeight) * dpr));
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const W = cv.clientWidth || window.innerWidth, H = cv.clientHeight || window.innerHeight;
    const stars = []; for (let i = 0; i < 90; i++) stars.push({ x: Math.random() * W, y: Math.random() * H, r: Math.random() * 1.6 + 0.4, s: Math.random() * 0.5 + 0.1, tw: Math.random() * 6 });
    const fw = [];
    let last = 0, t = 0;
    function loop(now) {
      if (!EV.active || EV.mode !== 'ending') { EV.endRaf = null; return; }
      const dt = Math.min(0.05, ((now - (last || now)) / 1000) || 0.016); last = now; t += dt;
      EV.endRaf = requestAnimationFrame(loop);
      if (!ctx) return;
      ctx.clearRect(0, 0, W, H);
      for (let i = 0; i < stars.length; i++) {
        const s = stars[i]; s.y += s.s * dt * 12; if (s.y > H) { s.y = 0; s.x = Math.random() * W; }
        ctx.fillStyle = 'rgba(255,245,210,' + (0.35 + 0.35 * Math.abs(Math.sin(t * 2 + s.tw))) + ')';
        ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
      }
      if (Math.random() < dt * 2.2) {
        const S = IW.STONES[IW.STONE_ORDER[Math.floor(Math.random() * 6)]];
        const fx = W * (0.15 + Math.random() * 0.7), fy = H * (0.15 + Math.random() * 0.5);
        for (let k = 0; k < 18; k++) fw.push({ x: fx, y: fy, vx: Math.cos(k / 18 * Math.PI * 2) * (40 + Math.random() * 90), vy: Math.sin(k / 18 * Math.PI * 2) * (40 + Math.random() * 90), life: 1.1, max: 1.1, c: S.rgb, r: 2 + Math.random() * 2 });
      }
      for (let i = fw.length - 1; i >= 0; i--) {
        const p = fw[i]; p.life -= dt; if (p.life <= 0) { fw.splice(i, 1); continue; }
        p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 60 * dt; p.vx *= 0.985;
        ctx.fillStyle = 'rgba(' + p.c + ',' + (p.life / p.max) + ')';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (p.life / p.max), 0, Math.PI * 2); ctx.fill();
      }
    }
    if (EV.endRaf) cancelAnimationFrame(EV.endRaf);
    EV.endRaf = requestAnimationFrame(loop);
  }

  function showEnding(result) {
    const el = $('iw-ending'); if (!el) return;
    const st = Save.state;
    const cnt = Save.stonesCount ? Save.stonesCount() : 6;
    const inf = Save.ensureInfinity ? Save.ensureInfinity() : (st.infinity || {});
    const s5 = inf.cleared && inf.cleared['iw-5'] ? inf.cleared['iw-5'] : null;
    const es = $('iwe-end-stones');
    if (es) {
      es.innerHTML = IW.STONE_ORDER.map(function (id) {
        const S = IW.STONES[id];
        return '<span class="iwe-end-stone" style="--c:' + S.color + ';--cg:' + S.glow + ';--cr:' + S.rgb + '">' + S.icon + '</span>';
      }).join('');
    }
    const txt = $('iwe-end-text');
    if (txt) {
      txt.innerHTML = '<p class="line l1">6개의 인피니티 보석이 하나로 결합했다.</p>' +
        '<p class="line l2">우주를 집어삼키려던 최종 위협이 무너지고, 은하에 평화가 돌아온다.</p>' +
        '<p class="line l3">영웅들은 각자의 도시로 돌아갔지만, 인피니티의 전설은 영원히 남는다.</p>';
    }
    const cr = $('iwe-end-credit');
    if (cr) {
      const res = result && result.res ? result.res : null;
      cr.innerHTML = '<b>— INFINITY WAR COMPLETE —</b>' +
        '<span>STAGE 1~5 클리어 · 인피니티 보석 ' + cnt + ' / 6 · THE FINAL SNAP 클리어</span>' +
        (s5 && s5.bestTime ? '<span>STAGE 5 최단 클리어 ' + s5.bestTime + '초</span>' : '') +
        (res ? '<span>최종 결전 보상 🪙 ' + Number(res.gold || 0).toLocaleString() + ' · ✨ ' + (res.exp || 0) + '</span>' : '') +
        ((Save.isInfinityStageUnlocked && Save.isInfinityStageUnlocked('iw-6')) ? '<span>🔓 다음 스테이지 개방 — STAGE 6 – 멀티버스의 균열 (STAGE 6 클리어 시 STAGE 7 → STAGE 8 순차 개방)</span>' : '') +
        '<span class="credit-sub">HEROES: RISE OF LEGENDS — v3.1 INFINITY WAR UPDATE</span>';
    }
    el.classList.remove('hidden'); el.classList.add('show'); el.dataset.step = '8';
    EV.active = true; EV.mode = 'ending'; EV.step = 8;
    endingCanvasLoop();
    sfx('winFanfare'); sfx('stoneGet', 450); vib([40, 30, 80, 30, 200]);
  }

  function hideEnding() {
    const el = $('iw-ending'); if (el) { el.classList.add('hidden'); el.classList.remove('show'); }
    if (EV.endRaf) { cancelAnimationFrame(EV.endRaf); EV.endRaf = null; }
    if (EV.mode === 'ending') EV.active = false;
    stopCanvasLoop();
  }

  InfinityUI.eventState = function () {
    const ov = $('iw-event'); const el = $('iw-ending');
    return {
      active: EV.active, mode: EV.mode, step: EV.step,
      eventVisible: !!(ov && !ov.classList.contains('hidden')),
      dataStep: ov ? (ov.dataset.step || '') : '',
      endingVisible: !!(el && !el.classList.contains('hidden')),
      stepLabel: $('iwe-steplabel') ? $('iwe-steplabel').textContent : ''
    };
  };

  InfinityUI.render = renderInfinity;
  InfinityUI.init = function () {
    const b = $('btn-infinity-war');
    if (b) b.addEventListener('click', function () { sfx('click'); UI.showScreen('infinity'); });
    const ms = $('menu-stones');
    if (ms) ms.addEventListener('click', function () { sfx('click'); UI.showScreen('infinity'); });
    const sk = $('iwe-skip');
    if (sk) sk.addEventListener('click', function () { sfx('click'); finishToBattle(); });
    const em = $('iwe-end-menu');
    if (em) em.addEventListener('click', function () { sfx('confirm'); hideEnding(); UI.showScreen('menu'); UI.refresh(); });
    const ei = $('iwe-end-infinity');
    if (ei) ei.addEventListener('click', function () { sfx('confirm'); hideEnding(); UI.showScreen('infinity'); });
    InfinityUI.refreshStones();
  };

  global.InfinityUI = InfinityUI;
})(window);

/* =====================================================================
 * [v7.4] CINEMA UI — 시네마 · 이벤트 보관함 + 내레이션 컷신 플레이어
 *  - 오프닝 · 첫 스테이지 작전 브리핑 · 최종 보스 결전 컷신(내레이션/자막/스킵)
 *  - 워머신 서포트 · 특별 필살기(아이언맨 2컷 + v7.8 아이언맨·헐크·닥터 둠 특별영상 3편 + v7.11 캡틴 아메리카·닥터 둠 2차 특별영상 2편) · 2인 협동 필살기 · 영웅 필살기 16 · 뒷모습 이벤트 16
 *  - 전투(첫 스테이지 인트로 / 최종 보스 진입)와 보관함 감상이 같은 #cinema-cut 오버레이를 공유
 * ===================================================================== */
(function (global) {
  'use strict';
  var D = global.GAME_DATA || {};
  var HDB = D.HEROES_DB || {};
  var A = global.GameAudio;

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>\"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function sfx(n) { try { if (A && A.sfx) A.sfx(n); } catch (e) {} }
  function nowMs() { return (global.performance && global.performance.now) ? global.performance.now() : Date.now(); }

  /* 영상 소스 — 미니앱은 페이지 내장 base64(__HEROES_MEDIA_DATA__), 정적 웹은 상대경로 ./assets/ */
  function mediaUrl(key) {
    try { var emb = global.__HEROES_MEDIA_DATA__; if (emb && emb[key + '.mp4']) return emb[key + '.mp4']; } catch (e) {}
    return './assets/' + key + '.mp4';
  }
  function mediaLabel(key) {
    try { var emb = global.__HEROES_MEDIA_DATA__; if (emb && emb[key + '.mp4']) return 'embedded:' + key + '.mp4'; } catch (e) {}
    return './assets/' + key + '.mp4';
  }

  var HERO_ORDER = ['mymanman', 'captain', 'thor', 'hulkman', 'wolverine', 'doctorstrange', 'spiderman', 'cyclops',
    'storm', 'jeangrey', 'visionx', 'mrfan', 'invwoman', 'torcho', 'thing', 'irondoom', 'antman'];

  var CINEMAS = {
    opening: {
      id: 'opening', cat: 'cinema', catLabel: 'OPENING', video: 'cinema/opening', badge: 'OPENING', title: '오프닝 — 영웅들의 귀환',
      sub: 'HEROES: RISE OF LEGENDS · 시그니처 메인 테마 (G BEAT NO TITLE)', dur: 6.6, poster: 'assets/art/astra-keyart-01.webp', color: '#45e3ff', accent: '#45e3ff',
      cues: [
        { t: 0.15, text: '혼돈이 도시를 삼킨다.' },
        { t: 2.4, text: '빛이 사라진 순간 —' },
        { t: 3.75, text: '영웅들이 다시 깨어난다.' },
        { t: 5.3, text: 'HEROES: RISE OF LEGENDS' }
      ]
    },
    stage1_intro: {
      id: 'stage1_intro', cat: 'cinema', catLabel: '작전 브리핑', video: 'cinema/stage1_intro', badge: '작전 브리핑', title: 'CHAPTER 1 · 도시 침공 — STAGE 1-1 도심 진입',
      sub: '첫 스테이지 시작 · 작전 설명', dur: 7.6, poster: 'assets/art/arc-01-city.webp', color: '#45e3ff', accent: '#45e3ff',
      cues: [
        { t: 0.15, text: '작전 개시.' },
        { t: 1.65, text: '기계 군단이 도심을 장악했다.' },
        { t: 3.82, text: '시민을 구출하고,' },
        { t: 5.2, text: '도시의 중심으로 진격하라.' }
      ]
    },
    final_boss: {
      id: 'final_boss', cat: 'cinema', catLabel: 'FINAL BOSS', video: 'cinema/final_boss', badge: 'FINAL BOSS', title: '최종 보스 — 최후의 결전',
      sub: '모든 차원의 운명이 걸린 마지막 전장', dur: 9.4, poster: 'assets/art/arc-04-final.webp', color: '#ff3b5c', accent: '#ff3b5c',
      cues: [
        { t: 0.15, text: '마지막 관문이 열린다.' },
        { t: 2.5, text: '모든 차원을 집어삼키려는 최종 보스가 깨어난다.' },
        { t: 6.55, text: '최후의 결전이 시작된다.' }
      ]
    }
  };

  var COOP_DEFS = [
    { key: 'mymanman_captain', a: 'mymanman', b: 'captain', name: '트윈 아크 스톰', sub: '아이언맨 × 캡틴 아메리카 — 리펄서 + 실드 배리어', color: '#7ff0ff', color2: '#ffd166' },
    { key: 'mymanman_thor', a: 'mymanman', b: 'thor', name: '썬더 아크 노바', sub: '아이언맨 × 토르 — 아크 빔 + 뇌신의 망치', color: '#7ff0ff', color2: '#ffe066' },
    { key: 'captain_thor', a: 'captain', b: 'thor', name: '스톰 실드 디바인', sub: '캡틴 아메리카 × 토르 — 방패 충격 + 폭풍 낙뢰', color: '#9fd0ff', color2: '#ffe066' },
    // [v7.12] 전용 협동 필살기 영상이 없던 대표 조합 4쌍 추가
    { key: 'mymanman_hulkman', a: 'mymanman', b: 'hulkman', name: '아크 메테오 브레이커', sub: '아이언맨 × 헐크 — 아크 빔 + 대지 분쇄 강타', color: '#7ff0ff', color2: '#9dff7a' },
    { key: 'spiderman_mymanman', a: 'spiderman', b: 'mymanman', name: '웹 아크 스파이럴', sub: '스파이더맨 × 아이언맨 — 거미줄 속박 + 아크 폭격', color: '#ff5c5c', color2: '#7ff0ff' },
    { key: 'irondoom_doctorstrange', a: 'irondoom', b: 'doctorstrange', name: '아케인 패러독스', sub: '닥터 둠 × 닥터 스트레인지 — 룬 마법진 + 차원 시간 폭발', color: '#7dffb0', color2: '#ff9a3d' },
    { key: 'antman_hulkman', a: 'antman', b: 'hulkman', name: '마이크로 타이탄 콤보', sub: '퀀텀 앤트 × 헐크 — 축소 강습 + 거대 강타', color: '#6ee7ff', color2: '#9dff7a' },
    { key: 'generic', a: null, b: null, name: '듀오 스트라이크', sub: '2인 합동 필살기 — 모든 파트너 조합', color: '#9fe8ff', color2: '#ffb347' }
  ];

  var CATS = [
    { id: 'all', name: '전체' },
    { id: 'cinema', name: '시네마 컷신' },
    { id: 'warmachine', name: '워머신 서포트' },
    { id: 'special', name: '특별 필살기' },
    { id: 'coop', name: '2인 협동 필살기' },
    { id: 'ult', name: '영웅 필살기' },
    { id: 'event', name: '뒷모습 이벤트' }
  ];

  function heroArt(hid) { var c = HDB[hid]; return (c && c.art) || 'assets/art/astra-keyart-01.webp'; }
  function heroName(hid) { var c = HDB[hid]; return (c && c.name) || hid; }
  function heroUltName(hid) { var c = HDB[hid]; return (c && c.skills && c.skills[3] && c.skills[3].name) || '필살기'; }

  function buildItems() {
    var out = [];
    out.push(CINEMAS.opening, CINEMAS.stage1_intro, CINEMAS.final_boss);
    out.push({
      id: 'wm', cat: 'warmachine', catLabel: 'WAR MACHINE', video: 'events/warmachine', badge: 'WAR MACHINE',
      title: '워머신 — 깜짝 합동 서포트', sub: '건메탈·실버 중장갑 실루엣 · 어깨 화력 + 미사일 세례',
      poster: 'assets/hero_mymanman.jpg', color: '#c8d6e8', accent: '#c8d6e8', stinger: 'warmachine'
    });
    out.push({
      id: 'special_mymanman', cat: 'special', catLabel: '특별 필살기 2컷', video: 'special/mymanman', badge: 'OMEGA OVERDRIVE',
      title: '아이언맨 — 오메가 오버드라이브', sub: '특별 필살기 2컷 · 아크 에너지 포화 → 대폭발',
      poster: heroArt('mymanman'), color: '#7ff0ff', accent: '#7ff0ff'
    });
    // [v7.8] 아이언맨 · 헐크 · 닥터 둠 특별영상 3편 추가 (기존 아이언맨 2컷은 그대로 보존)
    out.push({
      id: 'special_ironman', cat: 'special', catLabel: '특별 필살기', video: 'special/ironman', badge: 'ARC NOVA',
      title: '아이언맨 — 아크 노바 프로토콜', sub: '특별 필살기 · 아크 코어 과충전 → 하늘을 가르는 노바 빔',
      poster: heroArt('mymanman'), color: '#7ff0ff', accent: '#7ff0ff'
    });
    out.push({
      id: 'special_hulk', cat: 'special', catLabel: '특별 필살기', video: 'special/hulk', badge: 'WORLDBREAKER',
      title: '헐크 — 월드브레이커', sub: '특별 필살기 · 분노 폭주 → 대지 분쇄 강타',
      poster: heroArt('hulkman'), color: '#9dff7a', accent: '#9dff7a'
    });
    out.push({
      id: 'special_doom', cat: 'special', catLabel: '특별 필살기', video: 'special/doom', badge: 'DOOM ECLIPSE',
      title: '닥터 둠 — 둠 이클립스', sub: '특별 필살기 · 룬 마법진 폭주 → 아케인 대폭발',
      poster: heroArt('irondoom'), color: '#7dffb0', accent: '#7dffb0'
    });
    // [v7.11] 캡틴 아메리카 · 닥터 둠 2차 특별영상 2편 추가 (기존 특별영상 4편 그대로 보존 → 46편)
    out.push({
      id: 'special_captain', cat: 'special', catLabel: '특별 필살기', video: 'special/captain', badge: 'VIBRANIUM THUNDER',
      title: '캡틴 아메리카 — 비브라늄 썬더 스트라이크', sub: '특별 필살기 · 비브라늄 방패 + 천둥 콤보 → 어셈블리 충격파',
      poster: heroArt('captain'), color: '#9fd0ff', accent: '#ffd166'
    });
    out.push({
      id: 'special_doom2', cat: 'special', catLabel: '특별 필살기', video: 'special/doom2', badge: 'DOOMSDAY ARCANE',
      title: '닥터 둠 — 둠스데이 아케인 소버린', sub: '특별 필살기 · 차원 균열 개방 → 리얼리티 붕괴 대폭발',
      poster: heroArt('irondoom'), color: '#a855f7', accent: '#7dffb0'
    });
    // [v7.12] 아이언맨 · 캡틴 아메리카 · 닥터 둠 3차 특별영상 3편 추가 (기존 특별영상 6편 그대로 보존 → 보관함 55편)
    out.push({
      id: 'special_ironman2', cat: 'special', catLabel: '특별 필살기', video: 'special/ironman2', badge: 'OVERDRIVE NOVA',
      title: '아이언맨 — 오버드라이브 노바', sub: '특별 필살기 · 아크 코어 초과 방전 → 연쇄 노바 빔',
      poster: heroArt('mymanman'), color: '#7ff0ff', accent: '#ffffff'
    });
    out.push({
      id: 'special_captain2', cat: 'special', catLabel: '특별 필살기', video: 'special/captain2', badge: 'ASSEMBLY THUNDER NOVA',
      title: '캡틴 아메리카 — 어셈블리 썬더 노바', sub: '특별 필살기 · 방패 회오리 + 초고압 낙뢰 → 광역 충격파',
      poster: heroArt('captain'), color: '#9fd0ff', accent: '#ffd166'
    });
    out.push({
      id: 'special_doom3', cat: 'special', catLabel: '특별 필살기', video: 'special/doom3', badge: 'DOOM ETERNAL SOVEREIGN',
      title: '닥터 둠 — 둠 이터널 소버린', sub: '특별 필살기 · 차원 균열 폭주 → 아케인 노바',
      poster: heroArt('irondoom'), color: '#a855f7', accent: '#7dffb0'
    });
    COOP_DEFS.forEach(function (c) {
      out.push({
        id: 'coop_' + c.key, cat: 'coop', catLabel: 'CO-OP ULTIMATE', video: 'coop/' + c.key, badge: 'CO-OP ULTIMATE',
        title: c.name, sub: c.sub, poster: c.a ? heroArt(c.a) : 'assets/art/astra-keyart-01.webp', color: c.color, color2: c.color2, stinger: 'coop_cast'
      });
    });
    HERO_ORDER.forEach(function (hid) {
      out.push({
        id: 'ult_' + hid, cat: 'ult', catLabel: 'ULTIMATE', video: 'ultcuts/' + hid, badge: 'ULTIMATE',
        title: heroName(hid) + ' — ' + heroUltName(hid), sub: '필살기 3컷 멀티컷 · ' + ((HDB[hid] && HDB[hid].title) || ''),
        poster: heroArt(hid), color: (HDB[hid] && HDB[hid].glow) || '#9fe8ff'
      });
    });
    HERO_ORDER.forEach(function (hid) {
      out.push({
        id: 'ev_' + hid, cat: 'event', catLabel: 'REAR VIEW', video: 'evcuts/' + hid, badge: 'EVENT CUT',
        title: heroName(hid) + ' — 뒷모습 이벤트', sub: '전장으로 향하는 뒷모습 · 출전 컷인',
        poster: heroArt(hid), color: (HDB[hid] && HDB[hid].glow) || '#9fe8ff'
      });
    });
    return out;
  }

  var ITEMS = buildItems();
  function catCount(id) { return id === 'all' ? ITEMS.length : ITEMS.filter(function (x) { return x.cat === id; }).length; }

  /* ---------------- 내레이션 컷신 플레이어 (#cinema-cut) ---------------- */
  var P = { active: false, item: null, mode: 'archive', onDone: null, done: false, cueIdx: -1, startAt: 0, timer: null, watch: null, log: [], reason: '' };

  function setCap(text) {
    var cap = $('cine-cap'); if (!cap) return;
    if (text) { cap.textContent = text; cap.classList.add('on'); }
    else { cap.classList.remove('on'); cap.textContent = ''; }
  }

  function stopTimers() {
    if (P.timer) { try { clearInterval(P.timer); } catch (e) {} P.timer = null; }
    if (P.watch) { try { clearTimeout(P.watch); } catch (e) {} P.watch = null; }
  }

  function finish(reason, silent) {
    if (!P.active || P.done) return false;
    P.done = true; P.reason = reason || 'end';
    stopTimers();
    var ov = $('cinema-cut'), v = $('cine-video');
    try { if (v) { v.onended = null; v.onerror = null; v.onloadedmetadata = null; v.pause(); } } catch (e) {}
    if (ov) { ov.classList.add('hidden'); ov.classList.remove('playing-archive'); }
    setCap('');
    try { if (A && A.duck) A.duck(false); } catch (e) {}
    var item = P.item, mode = P.mode, cb = P.onDone, t = nowMs() - P.startAt;
    P.active = false; P.item = null; P.onDone = null;
    P.log.push({ id: item && item.id, title: (item && (item.title || item.badge)) || '', mode: mode, reason: P.reason, ms: Math.round(t), at: Math.round(nowMs()) });
    if (P.log.length > 40) P.log.shift();
    if (!silent && cb) { try { cb(P.reason, item); } catch (e) {} }
    return true;
  }

  function play(itemOrId, opts) {
    opts = opts || {};
    var item = typeof itemOrId === 'string' ? (CINEMAS[itemOrId] || ITEMS.filter(function (x) { return x.id === itemOrId; })[0]) : itemOrId;
    if (!item) return false;
    var ov = $('cinema-cut'), v = $('cine-video');
    if (!ov || !v) return false;
    if (P.active) finish('replaced', true);
    P.active = true; P.done = false; P.item = item; P.mode = opts.mode || 'archive'; P.onDone = opts.onDone || null;
    P.cueIdx = -1; P.reason = ''; P.startAt = nowMs();
    if ($('cine-badge')) $('cine-badge').textContent = item.badge || 'CINEMA';
    if ($('cine-title')) $('cine-title').textContent = item.title || '';
    if ($('cine-sub')) $('cine-sub').textContent = item.sub || '';
    var sk = $('cine-skip'); if (sk) sk.textContent = P.mode === 'archive' ? '닫기 ✕' : '건너뛰기 ▶';
    setCap('');
    ov.classList.remove('hidden');
    ov.classList.toggle('playing-archive', P.mode === 'archive');
    try { ov.style.setProperty('--cine-accent', item.color || '#45e3ff'); } catch (e) {}
    try { v.onended = function () { finish('ended'); }; v.onerror = function () { finish('error'); }; v.onloadedmetadata = null; v.pause(); v.currentTime = 0; v.muted = false; v.volume = 0.92; } catch (e2) {}
    var url = mediaUrl(item.video);
    if (v.getAttribute('src') !== url) v.setAttribute('src', url);
    try { v.load(); } catch (e3) {}
    try { if (A && A.duck) A.duck(true, 1200); } catch (e4) {}
    var pr = null;
    try { pr = v.play(); } catch (e5) { pr = null; }
    if (pr && pr.catch) pr.catch(function () {
      try {
        v.muted = true;
        var p2 = v.play();
        if (p2 && p2.catch) p2.catch(function () { finish('autoplay_blocked'); });
      } catch (e6) { finish('autoplay_blocked'); }
    });
    P.timer = setInterval(function () {
      try {
        if (!P.active) return;
        var ct = v.currentTime || 0;
        var cues = item.cues || [];
        var cur = '';
        for (var i = 0; i < cues.length; i++) if (ct >= cues[i].t) cur = cues[i].text;
        if (cur) setCap(cur);
        if (v.ended) finish('ended');
      } catch (e) {}
    }, 70);
    P.watch = setTimeout(function () { finish('watchdog'); }, Math.max(1800, (item.dur || 6) * 1000 + 2600));
    return true;
  }

  function skip() {
    if (!P.active) return false;
    return finish('skip');
  }
  function hide() { if (!P.active) return false; P.onDone = null; return finish('hide', true); }

  /* ---------------- 보관함 화면 ---------------- */
  var CinemaUI = { cat: 'all', items: ITEMS, CATS: CATS, CINEMAS: CINEMAS, COOP_DEFS: COOP_DEFS };

  CinemaUI.mediaUrl = mediaUrl;
  CinemaUI.mediaLabel = mediaLabel;
  CinemaUI.play = play;
  CinemaUI.skip = skip;
  CinemaUI.hide = hide;
  CinemaUI.isPlaying = function () { return P.active; };
  CinemaUI.current = function () { return P.active && P.item ? { id: P.item.id, title: P.item.title || P.item.badge || '', video: P.item.video, mode: P.mode } : null; };
  CinemaUI.info = function () {
    var v = $('cine-video'), ov = $('cinema-cut');
    var src = v ? (v.currentSrc || v.getAttribute('src') || '') : '';
    return {
      active: P.active, mode: P.mode, reason: P.reason, last: P.log.length ? P.log[P.log.length - 1] : null,
      current: CinemaUI.current(), visible: !!(ov && !ov.classList.contains('hidden')),
      video: { ready: v ? v.readyState : 0, paused: v ? !!v.paused : true, ct: v ? Math.round((v.currentTime || 0) * 100) / 100 : 0, dur: v && isFinite(v.duration) ? Math.round(v.duration * 100) / 100 : 0, w: v ? v.videoWidth : 0, h: v ? v.videoHeight : 0, muted: v ? !!v.muted : true, srcIsData: src.indexOf('data:video/mp4;base64,') === 0, srcHead: src.indexOf('data:') === 0 ? 'embedded' : src.slice(-80), srcLen: src.length },
      caption: $('cine-cap') ? $('cine-cap').textContent : '', captionOn: $('cine-cap') ? $('cine-cap').classList.contains('on') : false,
      skipVisible: $('cine-skip') ? !!($('cine-skip').offsetParent !== null) : false,
      badge: $('cine-badge') ? $('cine-badge').textContent : '', title: $('cine-title') ? $('cine-title').textContent : ''
    };
  };
  CinemaUI.log = function () { return P.log.slice(); };
  CinemaUI.countByCat = function () { var m = {}; CATS.forEach(function (c) { m[c.id] = catCount(c.id); }); return m; };

  function cardHtml(it) {
    var st = "background-image:linear-gradient(180deg, rgba(2,5,12,0) 20%, rgba(2,5,12,.72) 100%), url('" + it.poster + "');";
    return '<button class="cinema-card" type="button" data-cv="' + esc(it.id) + '" aria-label="' + esc(it.title || it.badge || '') + ' 재생">' +
      '<div class="cv-poster" style="' + st + '">' +
        '<span class="cv-cat" style="color:' + (it.color || '#d9e8ff') + '">' + esc(it.catLabel || '') + '</span>' +
        '<span class="cv-play" aria-hidden="true">▶</span>' +
      '</div>' +
      '<div class="cv-meta"><b>' + esc(it.title || it.badge || '') + '</b><small>' + esc(it.sub || '') + '</small></div>' +
    '</button>';
  }

  CinemaUI.render = function () {
    var body = $('cinema-body');
    if (!body) return;
    var cur = CinemaUI.cat || 'all';
    var list = cur === 'all' ? ITEMS : ITEMS.filter(function (x) { return x.cat === cur; });
    var tabs = '<div class="cinema-tabs" role="tablist">' + CATS.map(function (c) {
      return '<button class="cinema-tab' + (c.id === cur ? ' on' : '') + '" type="button" role="tab" data-cv-cat="' + c.id + '" aria-selected="' + (c.id === cur) + '">' + esc(c.name) + '<small>' + catCount(c.id) + '</small></button>';
    }).join('') + '</div>';
    var html = '<div class="cinema-toolbar">' + tabs + '<span class="cinema-stat">총 ' + ITEMS.length + '편 · 카테고리별 재생 · 오프라인 내장</span></div>';
    html += '<div class="cinema-grid">' + list.map(cardHtml).join('') + '</div>';
    if (!list.length) html += '<div class="cinema-empty">이 카테고리의 영상이 없습니다.</div>';
    html += '<div class="cinema-note">🎬 시네마 · 이벤트 보관함 — 오프닝/작전 브리핑/최종 보스 컷신은 한국어 내레이션·자막과 함께 재생됩니다. 전투에서 본 특별 필살기(아이언맨·헐크·캡틴 아메리카·닥터 둠)·협동 필살기·워머신 서포트·뒷모습 이벤트 컷인도 여기서 언제든 다시 볼 수 있습니다.</div>';
    body.innerHTML = html;
    var curEl = $('cur-cinema'); if (curEl) curEl.textContent = list.length + ' / ' + ITEMS.length + '편';
    body.querySelectorAll('[data-cv-cat]').forEach(function (b) {
      b.addEventListener('click', function () { sfx('click'); CinemaUI.cat = b.dataset.cvCat; CinemaUI.render(); });
    });
    body.querySelectorAll('[data-cv]').forEach(function (b) {
      b.addEventListener('click', function () {
        sfx('click');
        var it = ITEMS.filter(function (x) { return x.id === b.dataset.cv; })[0];
        if (it) play(it, { mode: 'archive' });
      });
    });
    var ms = $('menu-cinema-sub'); if (ms) ms.textContent = '총 ' + ITEMS.length + '편 · 시네마 ' + catCount('cinema') + ' · 특별 ' + catCount('special') + ' · 협동 ' + catCount('coop') + ' · 워머신 ' + catCount('warmachine') + ' · 필살기 ' + catCount('ult') + ' · 이벤트 ' + catCount('event');
  };

  CinemaUI.init = function () {
    var sk = $('cine-skip');
    if (sk && !sk._cvBound) { sk._cvBound = true; sk.addEventListener('click', function (ev) { try { ev.preventDefault(); ev.stopPropagation(); } catch (e) {} sfx('back'); skip(); }); }
  };

  global.CinemaUI = CinemaUI;
})(window);
