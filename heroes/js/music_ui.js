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
    { id: 'main',     name: 'MAIN THEME',     desc: '메인 메뉴 · 웅장한 오케스트라 + 합창', builtin: 'main' },
    { id: 'battle',   name: 'BATTLE THEME',   desc: '전투 BGM · 긴박한 드럼 + 오케스트라', builtin: 'battle' },
    { id: 'boss',     name: 'BOSS THEME',     desc: '보스 레이드 · 어두운 저음 + 현악', builtin: 'boss' },
    { id: 'ultimate', name: 'ULTIMATE THEME', desc: '필살기 클라이맥스', builtin: 'ultimate' },
    { id: 'victory',  name: 'VICTORY THEME',  desc: '승리 세레모니 · 브라스 + 합창', builtin: 'victory' },
    { id: 'select',   name: 'HERO SELECT',    desc: '영웅 선택 · 전자음 + 오케스트라', builtin: 'select' }
  ];
  const CHARS = [
    { id: 'hulkman', name: '헐크맨', builtin: 'hulkman' },
    { id: 'doctorstrange', name: '닥터 스트레인지', builtin: 'doctorstrange' },
    { id: 'visionx', name: '비전 X', builtin: 'visionx' },
    { id: 'irondoom', name: '아이언 둠', builtin: 'irondoom' }
  ];

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function sfx(n) { if (A) A.sfx(n); }
  function fmtSize(b) { return b > 1048576 ? (b / 1048576).toFixed(1) + 'MB' : Math.max(1, Math.round(b / 1024)) + 'KB'; }
  function toast(m, t) { if (global.UI && global.UI.toast) global.UI.toast(m, t); }

  const MusicUI = { tracks: [], busy: false };

  function trackTitle(id) {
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
      '<p class="small">상황별 자동 전환: 메뉴→MAIN · 전투→BATTLE(또는 캐릭터 테마) · 보스→BOSS · 필살기→ULTIMATE(덕킹) · 승리→VICTORY · 영웅 선택→HERO SELECT</p>' +
      '</div>';

    // 카테고리 카드
    CATS.forEach(function (cat) {
      const cur = prefs.map[cat.id] || cat.builtin;
      html += '<div class="panel music-cat" data-cat="' + cat.id + '">' +
        '<div class="panel-title"><span>' + cat.name + '</span><small>' + cat.desc + '</small></div>' +
        '<div class="music-current">적용 중: <b>' + esc(trackTitle(cur)) + '</b></div>' +
        '<div class="music-picker">' +
        '<select class="music-select" data-cat-select="' + cat.id + '" aria-label="' + cat.name + ' 트랙 선택">' +
        Object.keys(A.allBuiltin()).map(function (id) { return '<option value="' + id + '"' + (cur === id ? ' selected' : '') + '>' + esc(trackTitle(id)) + '</option>'; }).join('') +
        userTracks.map(function (t) { return '<option value="user:' + t.id + '"' + (cur === 'user:' + t.id ? ' selected' : '') + '>SUNO · ' + esc(t.name) + '</option>'; }).join('') +
        '</select>' +
        '<button class="btn ghost sm" data-act="preview-select" data-cat="' + cat.id + '">▶ 미리듣기</button>' +
        '<button class="btn cyan sm" data-act="apply-select" data-cat="' + cat.id + '">이 트랙으로 교체</button>' +
        '</div>' +
        '<div class="music-list">';
      // 기본(오케스트라) 트랙
      html += '<div class="music-row' + (cur === cat.builtin ? ' sel' : '') + '">' +
        '<div class="mr-info"><b>' + esc(trackTitle(cat.builtin)) + '</b><small>내장 오케스트라 · 64kbps MP3 · 루프</small></div>' +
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
      let opts = '<option value="none"' + (cur === 'none' ? ' selected' : '') + '>사용 안 함 (BATTLE THEME)</option>';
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
      '<div class="set-row"><div class="sr-label"><b>SFX 볼륨</b><small>0 ~ 100%</small></div><input class="rng" id="music-rng-sfx" type="range" min="0" max="100" value="' + Math.round((s.sfxVol != null ? s.sfxVol : 0.9) * 100) + '"></div>' +
      '<div class="set-row"><div class="sr-label"><b>전체 마스터 볼륨</b><small>0 ~ 100%</small></div><input class="rng" id="music-rng-vol" type="range" min="0" max="100" value="' + Math.round(s.volume * 100) + '"></div>' +
      '</div>';

    html += '<div class="panel"><div class="panel-title"><span>내장 오케스트라 트랙 10종</span><small>assets/music/ · Three.js와 함께 오프라인 내장</small></div><div class="music-chipgrid">' +
      ['main', 'battle', 'boss', 'ultimate', 'victory', 'select', 'hulkman', 'doctorstrange', 'visionx', 'irondoom'].map(function (id) {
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
