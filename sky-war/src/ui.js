/* HEROES: SKY WAR — ui.js : 화면(타이틀·격납고·작전구역) · HUD · 모달 · 입력 · 내비게이션 · 부팅 루프 */
(function () {
  'use strict';
  var SW = window.SW;
  var ui = SW.ui = { ready: false, fps: 0, selShip: 'arc', selStage: 0, selChapter: 0 };
  var el = {};
  var state = 'title';
  var modal = { kind: '', back: null, cls: '', onClose: null };
  var hc = {};           // HUD 변경 감지 캐시
  var hintT = 0;
  var bannerTimer = 0, warnTimer = 0;
  var nav = { ok: false, ready: false, applying: false, stack: [], idx: 0 };   // 인앱 히스토리 스택

  function $(id) { return document.getElementById(id); }
  function setTxt(node, s) { s = String(s); if (node._t !== s) { node._t = s; node.textContent = s; } }
  function setWidth(node, pct) { var v = Math.max(0, Math.min(100, pct)).toFixed(1) + '%'; if (node._w !== v) { node._w = v; node.style.width = v; } }

  function cacheEls() {
    ['gl', 'fx', 'app', 'hudTop', 'hudBottom', 'hScore', 'hStageNo', 'hStageName', 'btnPause', 'hHpFill', 'hHpNum', 'hUltFill', 'hWpPips', 'hBuff',
      'hBossWrap', 'hBossName', 'hBossPct', 'hBossFill', 'bossWarn', 'bwName', 'banner', 'bnNo', 'bnNm', 'bnCode', 'hShipCode', 'hShipName', 'hHint',
      'btnUlt', 'ultRing', 'ultPct', 'btnSp1', 'btnSp2', 'sp1Ring', 'sp2Ring', 'sp1Val', 'sp2Val', 'specTri',
      'scrTitle', 'scrHangar', 'scrStage', 'hgBack', 'hgCount', 'hgCards', 'hgDetail', 'btnHgNext', 'stBack', 'stChip',
      'stList', 'stTabs', 'stBands', 'chInfo', 'stDetail', 'btnDeploy', 'modalRoot', 'toastRoot', 'boot', 'bootMsg', 'bootFatal', 'btnStart', 'btnRank', 'btnHelp', 'btnSfx',
      'btnStory', 'btnBgm', 'btnQual', 'btnMulti', 'ttBack', 'tBest', 'tRec', 'tVer', 'tProfiles',
      'rareBanner', 'rbKick', 'rbName', 'rbSub'].forEach(function (id) { el[id] = $(id); });
    el.hpBar = el.hHpFill.parentNode;
    el.wpPips = el.hWpPips.children;
  }

  /* ============================================================
   *  기체 엠블럼 (인라인 SVG)
   * ============================================================ */
  function emblem(d) {
    var c = d.color, g = d.glow, a = d.accent, inner = '';
    if (d.id === 'arc') {
      inner = '<path d="M60 6 L71 46 L110 84 L101 98 L71 85 L65 108 L60 114 L55 108 L49 85 L19 98 L10 84 L49 46 Z" fill="' + c + '" stroke="' + g + '" stroke-width="2.5"/>' +
        '<path d="M60 26 L66 62 L60 78 L54 62 Z" fill="' + a + '"/>' +
        '<ellipse cx="60" cy="56" rx="5" ry="10" fill="#fff6d8" opacity=".9"/>' +
        '<circle cx="56" cy="100" r="4" fill="' + g + '"/><circle cx="64" cy="100" r="4" fill="' + g + '"/>';
    } else if (d.id === 'aegis') {
      inner = '<circle cx="60" cy="68" r="44" fill="none" stroke="' + a + '" stroke-width="7"/>' +
        '<circle cx="60" cy="68" r="27" fill="none" stroke="' + c + '" stroke-width="4"/>' +
        '<path d="M60 12 L71 56 L60 100 L49 56 Z" fill="' + c + '" stroke="' + g + '" stroke-width="2"/>' +
        '<ellipse cx="60" cy="58" rx="5" ry="11" fill="#e8fbff"/>' +
        '<circle cx="60" cy="72" r="8" fill="' + a + '"/>';
    } else if (d.id === 'storm') {
      inner = '<rect x="14" y="34" width="92" height="16" rx="3" fill="' + c + '" stroke="' + g + '" stroke-width="2.5"/>' +
        '<rect x="8" y="30" width="16" height="24" rx="3" fill="' + a + '"/><rect x="96" y="30" width="16" height="24" rx="3" fill="' + a + '"/>' +
        '<rect x="52" y="14" width="16" height="88" rx="4" fill="' + c + '" stroke="' + g + '" stroke-width="2"/>' +
        '<rect x="38" y="8" width="9" height="26" rx="2" fill="' + a + '"/><rect x="73" y="8" width="9" height="26" rx="2" fill="' + a + '"/>' +
        '<circle cx="17" cy="42" r="5" fill="' + g + '"/><circle cx="103" cy="42" r="5" fill="' + g + '"/>' +
        '<path d="M26 86 L46 106 L94 84" fill="none" stroke="' + a + '" stroke-width="5" stroke-linejoin="round"/>';
    } else if (d.id === 'vibra') {
      inner = '<path d="M60 6 L100 70 L84 104 L60 88 L36 104 L20 70 Z" fill="#1a1526" stroke="' + g + '" stroke-width="3"/>' +
        '<path d="M60 26 L88 76 L78 92 L60 82 L42 92 L32 76 Z" fill="' + c + '" opacity=".55"/>' +
        '<path d="M60 18 L60 88" stroke="' + g + '" stroke-width="5"/>' +
        '<path d="M54 20 L47 76 M66 20 L73 76" stroke="' + a + '" stroke-width="3"/>';
    } else {
      inner = '<rect x="34" y="26" width="52" height="76" rx="6" fill="' + c + '" stroke="' + g + '" stroke-width="2.5"/>' +
        '<rect x="10" y="44" width="22" height="52" rx="5" fill="#3a4048" stroke="' + a + '" stroke-width="2"/>' +
        '<rect x="88" y="44" width="22" height="52" rx="5" fill="#3a4048" stroke="' + a + '" stroke-width="2"/>' +
        '<rect x="44" y="8" width="9" height="34" rx="3" fill="#3a4048"/><rect x="67" y="8" width="9" height="34" rx="3" fill="#3a4048"/>' +
        '<rect x="38" y="52" width="44" height="9" rx="2" fill="' + a + '"/>' +
        '<circle cx="60" cy="78" r="9" fill="' + a + '"/><circle cx="60" cy="78" r="4" fill="#fff3c8"/>' +
        '<circle cx="18" cy="98" r="5" fill="' + g + '"/><circle cx="102" cy="98" r="5" fill="' + g + '"/>';
    }
    return '<svg viewBox="0 0 120 120" aria-hidden="true">' + inner + '</svg>';
  }

  /* ============================================================
   *  토스트 · 모달 · 배너
   * ============================================================ */
  function toast(text, ms) {
    try {
      var d = document.createElement('div');
      d.className = 'toast'; d.textContent = text;
      el.toastRoot.appendChild(d);
      setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, ms || 2800);
    } catch (e) { }
  }

  function closeModal() {
    if (modal.kind === 'multi' && SW.multiplayer) { try { SW.multiplayer.closeLobby(); } catch (e0m) { } }
    if (modal.onClose) { var cb = modal.onClose; modal.onClose = null; try { cb(); } catch (e0) { } }
    if (modal.back && modal.back.parentNode) modal.back.parentNode.removeChild(modal.back);
    modal.back = null; modal.kind = ''; modal.cls = '';
  }
  function openModal(html, kind, cls) {
    closeModal();
    var back = document.createElement('div');
    back.className = 'modal-back';
    back.innerHTML = '<div class="modal' + (cls ? ' ' + cls : '') + '" role="dialog" aria-modal="true">' + html + '</div>';
    el.modalRoot.appendChild(back);
    modal.back = back; modal.kind = kind || 'generic'; modal.cls = cls || '';
    var sc = back.querySelector('.modal'); if (sc) sc.scrollTop = 0;
  }

  function showBanner(st) {
    el.bnNo.textContent = 'STAGE ' + st.no;
    el.bnNm.textContent = st.name;
    el.bnCode.textContent = st.code;
    el.banner.classList.remove('hidden');
    el.banner.style.animation = 'none'; void el.banner.offsetWidth; el.banner.style.animation = '';
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(function () { el.banner.classList.add('hidden'); }, 2400);
  }
  function showBossWarn(bd) {
    el.bwName.textContent = bd.name;
    el.bossWarn.classList.remove('hidden');
    el.bossWarn.style.animation = 'none'; void el.bossWarn.offsetWidth; el.bossWarn.style.animation = '';
    clearTimeout(warnTimer);
    warnTimer = setTimeout(function () { el.bossWarn.classList.add('hidden'); }, 1900);
  }

  /* ============================================================
   *  화면 전환
   * ============================================================ */
  function setScreen(name) {
    state = name;
    el.scrTitle.classList.toggle('hidden', name !== 'title');
    el.scrHangar.classList.toggle('hidden', name !== 'hangar');
    el.scrStage.classList.toggle('hidden', name !== 'stage');
    var inPlay = (name === 'play');
    el.hudTop.classList.toggle('off', !inPlay); el.hudTop.setAttribute('aria-hidden', String(!inPlay));
    el.hudBottom.classList.toggle('off', !inPlay); el.hudBottom.setAttribute('aria-hidden', String(!inPlay));
    if (inPlay) { el.hHint = el.hHint || el.hHint; hintT = 5; el.hHint.classList.remove('fade'); }
    if (SW.measure) SW.measure();
  }

  function updateTitleInfo() {
    var s = SW.save;
    setTxt(el.tBest, SW.fmt(s.best));
    var rec = s.runs > 0
      ? ('출격 ' + s.runs + '회 · 격추 ' + s.kills + ' · 최고 STAGE ' + SW.pad(Math.min(SW.STAGE_COUNT, s.bestStage + 1), 2) + ' · 해금 기체 ' + s.unlockedShips.length + '/5')
      : '— 출격 기록 없음 —';
    setTxt(el.tRec, rec);
    setTxt(el.btnSfx, s.sfx ? 'SFX ON' : 'SFX OFF');
    el.btnSfx.setAttribute('aria-pressed', s.sfx ? 'true' : 'false');
    var bgOn = s.bgm !== false;
    setTxt(el.btnBgm, bgOn ? 'BGM ON' : 'BGM OFF');
    el.btnBgm.setAttribute('aria-pressed', bgOn ? 'true' : 'false');
    var qv = (s.quality && SW.QUALITY_LABELS && SW.QUALITY_LABELS[s.quality]) ? s.quality : 'auto';
    if (el.btnQual) {
      setTxt(el.btnQual, qv === 'auto' ? '품질 자동' : ('품질 ' + SW.QUALITY_LABELS[qv]));
      el.btnQual.setAttribute('aria-pressed', qv !== 'auto' ? 'true' : 'false');
      el.btnQual.setAttribute('title', '화질: ' + (qv === 'auto' ? ('자동 (현재 ' + (SW.QUALITY_LABELS[(SW.g3 && SW.g3.qualityEff) || 'high'] || '높음') + ')') : SW.QUALITY_LABELS[qv]) + ' — 누르면 자동 → 높음 → 보통 → 낮음');
    }
    setTxt(el.tVer, 'v' + SW.VERSION.split('-')[0]);
    renderProfiles();
  }

  /* ============================================================
   *  사용자 프로필 (지후 · 아빠 · 게스트) — 타이틀 선택 칩 · 프로필 모달
   * ============================================================ */
  function renderProfiles() {
    if (!el.tProfiles || !SW.profileSummaries) return;
    var list = SW.profileSummaries(), html = '';
    for (var i = 0; i < list.length; i++) {
      var p = list[i];
      html += '<button class="pchip' + (p.active ? ' on' : '') + '" type="button" role="tab" aria-selected="' + (p.active ? 'true' : 'false') + '" data-profile="' + p.id + '" style="--pc:' + p.color + '" aria-label="' + p.name + ' 프로필' + (p.active ? ' (현재)' : '로 전환') + '">' +
        '<span class="pc-av" aria-hidden="true">' + p.avatar + '</span>' +
        '<span class="pc-tx"><b>' + p.name + '</b><i>' + (p.hasData ? ('BEST ' + SW.fmt(p.best)) : '새 프로필') + '</i></span>' +
        '</button>';
    }
    el.tProfiles.innerHTML = html;
  }
  function profileRowHtml(p) {
    var info = p.hasData
      ? ('BEST ' + SW.fmt(p.best) + ' · 출격 ' + p.runs + '회 · 격추 ' + p.kills + ' · 최고 STAGE ' + SW.pad(Math.min(SW.STAGE_COUNT, p.bestStage + 1), 2) + ' · 클리어 ' + p.cleared + '/' + SW.STAGE_COUNT + ' · 기체 ' + p.ships + '/5')
      : '새 프로필 — 출격 기록 없음';
    return '<button class="profile-row' + (p.active ? ' active' : '') + '" type="button" data-act="profile" data-profile="' + p.id + '" style="--pc:' + p.color + '"' + (p.active ? ' aria-current="true"' : '') + '>' +
      '<span class="pr-av" aria-hidden="true">' + p.avatar + '</span>' +
      '<span class="pr-tx"><b>' + p.badge + '</b><i>' + info + '</i></span>' +
      (p.active ? '<span class="pr-now">현재</span>' : '<span class="pr-go">전환</span>') +
      '</button>';
  }
  function profileModalHtml() {
    var inPlay = (state === 'play');
    return '<div class="m-kicker">USER PROFILE</div><h3 class="m-title">사용자 프로필</h3>' +
      '<p class="m-sub">지후 · 아빠 · 게스트는 각각 독립된 저장 슬롯을 사용합니다. 전환해도 다른 프로필의 점수·해금·스테이지 진행도는 그대로 유지됩니다.</p>' +
      '<div class="profile-list">' + SW.profileSummaries().map(profileRowHtml).join('') + '</div>' +
      (inPlay ? '<p class="m-note">전투 중 프로필을 전환하면 이번 출격은 종료되고 타이틀로 돌아갑니다.</p>' : '') +
      (inPlay
        ? '<div class="m-actions"><button class="btn primary big" data-act="resume"><span>계속하기</span><i>RESUME</i></button><div class="row"><button class="btn ghost" data-act="close">닫기</button></div></div>'
        : '<div class="m-actions"><button class="btn primary big" data-act="close"><span>닫기</span><i>CLOSE</i></button></div>');
  }
  function openProfileModal() {
    openModal(profileModalHtml(), 'profile');
  }
  function switchToProfile(id) {
    var cur = SW.currentProfile();
    if (!id || id === cur.id) return false;
    var inPlay = (state === 'play');
    var r = SW.switchProfile(id);
    if (!r.ok) { toast(r.msg || '프로필을 전환할 수 없습니다', 2600); return false; }
    /* 새 프로필의 저장값으로 선택 기체·스테이지 기준을 다시 맞춘다 */
    ui.selShip = (SW.save.lastShip && SW.save.unlockedShips.indexOf(SW.save.lastShip) >= 0) ? SW.save.lastShip : 'arc';
    ui.selStage = (SW.save.lastStage != null && SW.save.lastStage >= 0 && SW.save.lastStage < SW.STAGE_COUNT && SW.stageUnlocked(SW.save.lastStage)) ? SW.save.lastStage : 0;
    ui.selChapter = SW.chapterOf(ui.selStage);
    applySfx();
    SW.audio.sfx('confirm');
    closeModal();
    if (inPlay) {
      SW.game.stop();                 /* 전투 중 전환 → 이번 출격 종료 후 타이틀 */
      showTitle();
    } else if (state === 'hangar') { renderHangar(); updateTitleInfo(); }
    else if (state === 'stage') { showStageSelect(); updateTitleInfo(); }
    else { updateTitleInfo(); }
    toast(r.profile.badge + ' 프로필로 전환했습니다 — 점수·해금·스테이지는 프로필별로 따로 저장됩니다.', 3600);
    return true;
  }

  /* 타이틀 진입(내부) — 히스토리 스택은 건드리지 않는다 */
  function enterTitle() {
    closeModal();
    if (SW.game.clear) SW.game.clear(); else SW.game.stop();
    setScreen('title');
    if (SW.g3) {
      SW.g3.attract = true; SW.g3.attractT = 0; SW.g3.setTheme(0);
      SW.g3.setPlayer(SW.shipById(ui.selShip && SW.save.unlockedShips.indexOf(ui.selShip) >= 0 ? ui.selShip : 'arc'));
    }
    updateTitleInfo();
    SW.audio.playBgm('title');
  }
  function showTitle() {
    enterTitle();
    navResetRoot();          /* 타이틀 = 앱의 루트: 인앱 스택을 비우고 여기서의 뒤로가기만 앱 밖으로 나간다 */
  }

  function renderHangar() {
    var s = SW.save, html = '';
    for (var i = 0; i < SW.SHIPS.length; i++) {
      var d = SW.SHIPS[i], unlocked = s.unlockedShips.indexOf(d.id) >= 0;
      html += '<button class="ship-card' + (d.id === ui.selShip ? ' sel' : '') + (unlocked ? '' : ' locked') + '" data-id="' + d.id + '" type="button">' +
        '<span class="sc-code">' + d.code + '</span>' +
        '<span class="sc-emb">' + emblem(d) + '</span>' +
        (d.alias ? '<span class="sc-alias">' + d.alias + '</span>' : '') +
        '<span class="sc-name">' + d.name + '</span>' +
        '<span class="sc-role">' + d.role + '</span>' +
        (unlocked ? '' : '<span class="sc-lock">LOCKED · ' + d.unlockText + '</span>') +
        '</button>';
    }
    el.hgCards.innerHTML = html;
    updateHangarDetail();
    centerCard();
  }
  function centerCard() {
    try {
      var card = el.hgCards.querySelector('.ship-card.sel');
      if (card) el.hgCards.scrollLeft = card.offsetLeft - (el.hgCards.clientWidth - card.clientWidth) / 2;
    } catch (e) { }
  }
  function updateHangarDetail() {
    var d = SW.shipById(ui.selShip), s = SW.save, unlocked = s.unlockedShips.indexOf(d.id) >= 0;
    var idx = 0; for (var i = 0; i < SW.SHIPS.length; i++) if (SW.SHIPS[i].id === d.id) idx = i;
    setTxt(el.hgCount, (idx + 1) + ' / ' + SW.SHIPS.length);
    var st = [['공격', d.stats.atk], ['연사', d.stats.rate], ['생존', d.stats.hull], ['속도', d.stats.spd], ['궁극', d.stats.ult]].map(function (p) {
      var u = ''; for (var k = 0; k < 5; k++) u += '<i' + (k < p[1] ? ' class="on"' : '') + '></i>';
      return '<div class="hd-stat"><span>' + p[0] + '</span><u>' + u + '</u></div>';
    }).join('');
    el.hgDetail.innerHTML =
      '<div class="hd-top"><b>' + d.name + '</b><span>' + d.code + (d.alias ? ' / ' + d.alias : '') + '</span><span>' + d.role + '</span></div>' +
      '<p class="hd-desc">' + d.desc + '</p>' +
      '<div class="hd-stats">' + st + '</div>' +
      '<div class="hd-wu">' +
      '<div><b>주무기</b> ' + d.mainName + '</div>' +
      '<div><b>보조</b> ' + d.subName + '</div>' +
      '<div class="hd-ult"><b class="spx-tag ult">필살</b> ' + d.ultName + ' — ' + d.ultDesc + '</div>' +
      '<div class="hd-ult"><b class="spx-tag tac">전술</b> ' + d.specials[0].name + ' — ' + d.specials[0].desc + '</div>' +
      '<div class="hd-ult"><b class="spx-tag sup">지원</b> ' + d.specials[1].name + ' — ' + d.specials[1].desc + '</div>' +
      '</div>' +
      (unlocked ? '' : '<div class="m-note" style="color:#ffb9c2;margin:0">해금 조건: ' + d.unlockText + '</div>');
    el.btnHgNext.disabled = !unlocked;
    var span = el.btnHgNext.querySelector('span');
    if (span) span.textContent = unlocked ? '작전 구역 선택' : '잠긴 기체 — 해금 필요';
  }
  function selectShip(id) {
    var unlocked = SW.save.unlockedShips.indexOf(id) >= 0;
    ui.selShip = id;
    var cards = el.hgCards.querySelectorAll('.ship-card');
    for (var i = 0; i < cards.length; i++) cards[i].classList.toggle('sel', cards[i].getAttribute('data-id') === id);
    updateHangarDetail(); centerCard();
    SW.audio.sfx(unlocked ? 'ui' : 'ui_back');
  }
  function showHangar() {
    if (state === 'title') {
      if (SW.save.unlockedShips.indexOf(ui.selShip) < 0) ui.selShip = 'arc';
    }
    renderHangar();
    setScreen('hangar');
    SW.audio.sfx('ui');
    SW.audio.playBgm('title');
  }

  /* ============================================================
   *  작전 구역 선택 — 200스테이지 (20전선 × 10) · 5개 난이도 구간(등급)
   *   · 상단: 5개 구간 탭(입문/성장/숙련/고난도/마스터) → 전선 20개 가로 탭 → 현재 전선 10스테이지 2열 타일
   *   · 마일스톤(50·100·150·200)은 ★ 표시, 정예 수호기는 ELITE
   * ============================================================ */
  function renderBands() {
    if (!el.stBands) return;
    var s = SW.save, curBand = SW.bandIndexOfChapter(ui.selChapter), html = '';
    for (var b = 0; b < SW.BANDS.length; b++) {
      var bd = SW.BANDS[b], unl = SW.chapterUnlocked(bd.cFrom), cleared = 0, total = 0;
      for (var j = bd.cFrom * 10; j < (bd.cTo + 1) * 10; j++) {
        total++;
        if (s.clearedStages.indexOf(j) >= 0) cleared++;
      }
      html += '<button class="band-tab' + (b === curBand ? ' sel' : '') + (unl ? '' : ' locked') + '" data-band="' + b + '" type="button" role="tab" aria-selected="' + (b === curBand ? 'true' : 'false') + '" style="--bc:' + bd.color + '" aria-label="' + bd.name + ' 구간 ' + bd.from + '~' + bd.to + '스테이지">' +
        '<b>' + bd.name + ' <i>' + bd.en + '</i></b>' +
        '<span>' + bd.from + '–' + bd.to + '</span>' +
        '<em>' + (unl ? (cleared + '/' + total) : 'LOCKED') + '</em>' +
        '</button>';
    }
    el.stBands.innerHTML = html;
    var selB = el.stBands.querySelector('.band-tab.sel');
    if (selB && selB.scrollIntoView) { try { selB.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (e) { } }
  }
  function chapterShort(ch) { return ch.short || ch.code.split(' ')[0]; }
  function renderChapterTabs() {
    var s = SW.save, html = '';
    for (var k = 0; k < SW.CHAPTERS.length; k++) {
      var ch = SW.CHAPTERS[k], unl = SW.chapterUnlocked(k), cleared = 0;
      for (var j = k * 10; j < k * 10 + 10; j++) if (s.clearedStages.indexOf(j) >= 0) cleared++;
      html += '<button class="ch-tab' + (k === ui.selChapter ? ' sel' : '') + (unl ? '' : ' locked') + '" data-ch="' + k + '" type="button" role="tab" aria-selected="' + (k === ui.selChapter ? 'true' : 'false') + '" aria-label="' + (k + 1) + '전선 ' + ch.name + (ch.bandName ? ' · ' + ch.bandName : '') + '">' +
        '<b>' + SW.pad(k + 1, 2) + '</b>' +
        '<span>' + chapterShort(ch) + '</span>' +
        '<em' + (unl ? ' style="color:' + ch.bandColor + '"' : '') + '>' + (unl ? (cleared + '/10') : 'LOCKED') + '</em>' +
        '</button>';
    }
    el.stTabs.innerHTML = html;
    var sel = el.stTabs.querySelector('.ch-tab.sel');
    if (sel && sel.scrollIntoView) { try { sel.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (e) { } }
  }
  function renderStageList() {
    if (ui.selChapter == null || ui.selChapter < 0 || ui.selChapter >= SW.CHAPTERS.length) ui.selChapter = SW.chapterOf(ui.selStage || 0);
    var c = ui.selChapter, ch = SW.CHAPTERS[c], s = SW.save, html = '';
    renderBands();
    renderChapterTabs();
    var unlC = SW.chapterUnlocked(c);
    var bd = SW.bandOfChapter(c);
    el.chInfo.innerHTML = '<b>' + ch.name + '</b><code>' + ch.code + '</code>' +
      '<span class="ci-band" style="color:' + bd.color + ';border-color:' + bd.color + '">' + bd.name + ' ' + bd.en + ' · ' + bd.from + '–' + bd.to + '</span>' +
      '<span>' + ch.tag + '</span>' +
      (unlC ? '' : '<span style="color:#ff9aa8">LOCKED · 이전 전선을 클리어하면 개방</span>');
    for (var t = 0; t < 10; t++) {
      var i = c * 10 + t, st = SW.STAGES[i];
      if (!st) continue;
      var unlocked = SW.stageUnlocked(i), cleared = s.clearedStages.indexOf(i) >= 0;
      var bk = st.boss.kind;
      var subCls = bk === 'chapter' ? 'boss' : (bk === 'mid' ? 'mid' : (bk === 'elite' ? 'elite' : ''));
      var kindShort = bk === 'chapter' ? 'BOSS' : (bk === 'mid' ? 'MID' : (bk === 'elite' ? 'ELITE' : 'GUARD'));
      /* 3자리(100~200) 스테이지는 큰 번호와 Lv 이 중복돼 좁은 타일에서 잘리므로 Lv 를 생략한다 */
      var subTxt = (st.level >= 100 ? '' : 'Lv.' + st.level + ' ') + kindShort + (st.milestone ? ' ★' : '');
      html += '<button class="st-item' + (i === ui.selStage ? ' sel' : '') + (unlocked ? '' : ' locked') + (st.milestone ? ' mile' : '') + (st.level >= 100 ? ' d3' : '') + '" data-idx="' + i + '" type="button">' +
        '<span class="st-no">' + st.no + '</span>' +
        '<span class="st-mid"><span class="st-nm">' + st.name + '</span><span class="st-sub ' + subCls + '">' + subTxt + '</span></span>' +
        '<span class="st-state ' + (cleared ? 'clear' : unlocked ? 'open' : 'lock') + '">' + (cleared ? 'CLEAR' : unlocked ? 'OPEN' : 'LOCK') + '</span>' +
        '</button>';
    }
    el.stList.innerHTML = html;
    updateStageDetail();
    var selItem = el.stList.querySelector('.st-item.sel');
    if (selItem && selItem.scrollIntoView) { try { selItem.scrollIntoView({ block: 'nearest' }); } catch (e) { } }
  }
  function updateStageDetail() {
    if (ui.selStage < 0 || ui.selStage == null || ui.selStage >= SW.STAGES.length) {
      var ch0 = SW.CHAPTERS[ui.selChapter], bd0 = SW.bandOfChapter(ui.selChapter);
      setTxt(el.stChip, SW.pad(ui.selChapter * 10 + 1, 2) + '–' + SW.pad(ui.selChapter * 10 + 10, 2));
      el.stDetail.innerHTML = '<b>' + ch0.name + '</b> <span style="color:#9fb0c9">(' + ch0.code + ')</span> — ' + bd0.name + ' ' + bd0.en + ' 구간(' + bd0.from + '–' + bd0.to + '). 이 전선은 아직 잠겨 있습니다. 이전 전선을 클리어하면 개방됩니다.';
      el.btnDeploy.disabled = true;
      return;
    }
    var st = SW.STAGES[ui.selStage];
    setTxt(el.stChip, st.no + ' / ' + SW.STAGE_COUNT);
    var seenStory = storySeen(ui.selStage);
    var bk = st.boss.kind;
    var kindTxt = bk === 'chapter' ? '챕터 보스' : (bk === 'mid' ? '중간보스' : (bk === 'elite' ? '정예 수호기' : '스테이지 수호기'));
    var pips = '';
    for (var k = 0; k < 10; k++) pips += '<i' + (k < st.threat ? ' class="on"' : '') + '></i>';
    var bd = SW.bandOfStage(ui.selStage);
    el.stDetail.innerHTML =
      '<div><b>STAGE ' + st.no + '</b> · ' + st.name + ' <span style="color:#9fb0c9">(' + st.code + ')</span></div>' +
      '<div><b>' + kindTxt + '</b> ' + st.boss.name + ' <span style="color:#9fb0c9">(' + st.boss.code + ')</span>' + (st.milestone ? ' <em class="sd-mile">★ 마일스톤 보스</em>' : '') + '</div>' +
      '<div><b>구간</b> <span class="sd-band" style="color:' + bd.color + '">' + bd.name + ' ' + bd.en + ' (' + bd.from + '–' + bd.to + ')</span> · <b>위협도</b><span class="sd-threat">' + pips + '</span></div>' +
      '<div><span style="color:#9fb0c9">적 HP ×' + st.hpMul.toFixed(2) + ' · 탄속 ×' + st.spdMul.toFixed(2) + ' · 이동 ×' + st.mvMul.toFixed(2) + ' · 웨이브 ' + st.waveCount + '</span></div>' +
      '<div><b>보상</b> 클리어 +' + SW.fmt(st.clearBonus) + ' · 보스 격파 +' + SW.fmt(st.boss.score) + '</div>' +
      '<div><b>브리핑</b> <span style="color:#9fb0c9">' + (seenStory ? '전선 스토리 시청 완료 — 타이틀 「스토리 영상」에서 다시보기' : '전선 첫 출격 시 스토리 영상 재생 (즉시 스킵 가능)') + '</span></div>';
    el.btnDeploy.disabled = !SW.stageUnlocked(ui.selStage);
  }
  function selectStage(i) {
    if (i < 0 || i >= SW.STAGES.length) return;
    if (!SW.stageUnlocked(i)) { SW.audio.sfx('ui_back'); toast('이전 스테이지를 먼저 클리어해야 개방됩니다'); return; }
    var prevCh = ui.selChapter;
    ui.selStage = i; ui.selChapter = SW.chapterOf(i);
    if (prevCh !== ui.selChapter) { renderStageList(); SW.audio.sfx('ui'); return; }
    var items = el.stList.querySelectorAll('.st-item');
    for (var k = 0; k < items.length; k++) items[k].classList.toggle('sel', +items[k].getAttribute('data-idx') === i);
    renderBands();
    var tabs = el.stTabs.querySelectorAll('.ch-tab');
    for (var t = 0; t < tabs.length; t++) tabs[t].classList.toggle('sel', +tabs[t].getAttribute('data-ch') === ui.selChapter);
    updateStageDetail();
    SW.audio.sfx('ui');
  }
  function selectChapter(c) {
    if (c < 0 || c >= SW.CHAPTERS.length) return;
    ui.selChapter = c;
    var base = c * 10, found = -1, j;
    for (j = base + 9; j >= base; j--) { if (SW.stageUnlocked(j) && SW.save.clearedStages.indexOf(j) < 0) { found = j; break; } }
    if (found < 0) for (j = base + 9; j >= base; j--) { if (SW.stageUnlocked(j)) { found = j; break; } }
    ui.selStage = found;
    renderStageList();
    SW.audio.sfx(found >= 0 ? 'ui' : 'ui_back');
  }
  /* 구간 탭(입문·성장·숙련·고난도·마스터) → 그 구간에서 지금 도전할 전선/스테이지로 이동 */
  function selectBand(b) {
    var bd = SW.BANDS[b]; if (!bd) return;
    if (!SW.chapterUnlocked(bd.cFrom)) { SW.audio.sfx('ui_back'); toast('이전 구간을 클리어하면 개방됩니다'); return; }
    var target = bd.cFrom, foundCh = -1, foundSt = -1, c, j, base;
    for (c = bd.cTo; c >= bd.cFrom; c--) {
      if (!SW.chapterUnlocked(c)) continue;
      target = c;
      base = c * 10; foundSt = -1;
      for (j = base + 9; j >= base; j--) { if (SW.stageUnlocked(j) && SW.save.clearedStages.indexOf(j) < 0) { foundSt = j; break; } }
      if (foundSt >= 0) { foundCh = c; break; }
    }
    if (foundCh < 0) { selectChapter(target); return; }
    ui.selChapter = foundCh; ui.selStage = foundSt;
    renderStageList();
    SW.audio.sfx('ui');
  }
  function highestUnlockedStage() {
    for (var i = SW.STAGE_COUNT - 1; i >= 0; i--) if (SW.stageUnlocked(i)) return i;
    return 0;
  }
  function showStageSelect() {
    var d = SW.shipById(ui.selShip);
    if (SW.save.unlockedShips.indexOf(d.id) < 0) return;
    if (ui.selStage == null || ui.selStage < 0 || ui.selStage >= SW.STAGE_COUNT || !SW.stageUnlocked(ui.selStage)) {
      ui.selStage = highestUnlockedStage();
    }
    ui.selChapter = SW.chapterOf(ui.selStage >= 0 ? ui.selStage : 0);
    renderStageList();
    setScreen('stage');
    SW.audio.sfx('ui');
    SW.audio.playBgm('title');
  }

  /* ============================================================
   *  HUD
   * ============================================================ */
  function updateHud(force) {
    var G = SW.game.G; if (!G) return;
    if (force) hc = {};
    var p = G.player;
    setTxt(el.hScore, SW.fmt(G.score));
    setTxt(el.hStageNo, 'STAGE ' + G.stage.no);
    setTxt(el.hStageName, G.stage.name);
    setTxt(el.hShipCode, G.ship.code);
    setTxt(el.hShipName, G.ship.name);

    var hpPct = Math.max(0, p.hp / p.maxHp * 100);
    setWidth(el.hHpFill, hpPct);
    setTxt(el.hHpNum, Math.ceil(p.hp));
    var low = hpPct <= 30;
    if (hc.low !== low) { el.hpBar.classList.toggle('low', low); hc.low = low; }

    var ultPct = Math.min(100, p.ult);
    setWidth(el.hUltFill, ultPct);
    setTxt(el.ultPct, Math.floor(ultPct) + '%');
    var off = Math.round(270.18 * (1 - ultPct / 100) * 10) / 10;
    if (hc.ultOff !== off) { el.ultRing.style.strokeDashoffset = String(off); hc.ultOff = off; }
    var ready = ultPct >= 100 && !p.ultOn;
    if (hc.ready !== ready) { el.btnUlt.classList.toggle('ready', ready); hc.ready = ready; }

    /* 필살기 1 (전술) · 2 (지원) — 쿨다운 링 */
    var cd1 = p.sp1Max > 0 ? p.sp1 / p.sp1Max : 0;
    var off1 = Math.round(270.18 * Math.max(0, Math.min(1, cd1)) * 10) / 10;
    if (hc.sp1Off !== off1) { el.sp1Ring.style.strokeDashoffset = String(off1); hc.sp1Off = off1; }
    var r1 = p.sp1 <= 0;
    if (hc.r1 !== r1) { el.btnSp1.classList.toggle('ready', r1); hc.r1 = r1; }
    setTxt(el.sp1Val, r1 ? 'READY' : String(Math.ceil(p.sp1)));

    var active2 = (p.droneT > 0 || p.guardT > 0 || p.fortT > 0);
    var cd2 = p.sp2Max > 0 ? p.sp2 / p.sp2Max : 0;
    var off2 = Math.round(270.18 * Math.max(0, Math.min(1, cd2)) * 10) / 10;
    if (hc.sp2Off !== off2) { el.sp2Ring.style.strokeDashoffset = String(off2); hc.sp2Off = off2; }
    var r2 = p.sp2 <= 0;
    if (hc.r2 !== r2) { el.btnSp2.classList.toggle('ready', r2); hc.r2 = r2; }
    if (hc.a2 !== active2) { el.btnSp2.classList.toggle('active', active2); hc.a2 = active2; }
    var v2;
    if (active2) v2 = String(Math.ceil(Math.max(p.droneT || 0, p.guardT || 0, p.fortT || 0)));
    else v2 = r2 ? 'READY' : String(Math.ceil(p.sp2));
    setTxt(el.sp2Val, v2);

    if (hc.wp !== p.weapon) {
      for (var i = 0; i < el.wpPips.length; i++) el.wpPips[i].classList.toggle('on', i < p.weapon);
      hc.wp = p.weapon;
    }
    var buff = '';
    if (p.shield > 0) buff += '<span class="pill shd">SHD ' + p.shield + '</span>';
    if (p.wingT > 0) buff += '<span class="pill wng">WING ' + Math.ceil(p.wingT) + '</span>';
    if (p.droneT > 0) buff += '<span class="pill wng">DRONE ' + Math.ceil(p.droneT) + '</span>';
    if (hc.buff !== buff) { el.hBuff.innerHTML = buff; hc.buff = buff; }

    var b = G.boss, showBoss = !!(b && !b.gone && !b.entering);
    if (hc.bossShow !== showBoss) { el.hBossWrap.classList.toggle('idle', !showBoss); hc.bossShow = showBoss; }
    if (showBoss) {
      setTxt(el.hBossName, (b.phase ? 'PHASE 2 · ' : '') + b.name);
      var bp = Math.max(0, b.hp / b.maxHp * 100);
      setWidth(el.hBossFill, bp);
      setTxt(el.hBossPct, Math.ceil(bp) + '%');
    }
    /* 힌트 페이드 */
    if (hintT > 0) {
      hintT -= 1 / 60;
      if (hintT <= 0) el.hHint.classList.add('fade');
    }
  }

  /* ============================================================
   *  스토리 영상 (타이틀 시네마 모달 · 첫 출격 브리핑)
   * ============================================================ */
  var story = { idx: -1, mode: '', video: null, capIdx: -1, done: false, noResume: false };

  function mediaUri(name) { var M = window.SW_MEDIA || {}; return M[name] || ''; }
  /* [AIReel 2027-01-01] 스토리 포스터: 신규 AI 일러스트(webp) 우선, 없으면 기존 jpg 포스터 폴백 */
  function storyPoster(vid) { return mediaUri('_' + vid + '.webp') || mediaUri('_' + vid + '.jpg'); }
  /* [v7.15 · P1 로딩 분할] 스토리 영상·포스터(SW_MEDIA)는 index.html 이 아니라 story_media.js 로 분리되어 있어
     시네마 목록·스토리 브리핑을 처음 열 때 지연 로딩한다. 실패(오프라인 파일 누락 등)하면 영상 없이 기존 폴백(즉시 종료). */
  var mediaLoad = null;
  function mediaReady() { try { return !!(window.SW_MEDIA && Object.keys(window.SW_MEDIA).length); } catch (e) { return false; } }
  function ensureStoryMedia() {
    if (mediaReady()) return Promise.resolve(window.SW_MEDIA);
    if (mediaLoad) return mediaLoad;
    mediaLoad = new Promise(function (res) {
      var src = window.__SW_MEDIA_SRC || './story_media.js';
      var s = document.createElement('script');
      var done = false;
      function fin() { if (done) return; done = true; res(window.SW_MEDIA || {}); }
      s.src = src; s.async = true;
      s.onload = fin;
      s.onerror = function () { mediaLoad = null; fin(); };
      setTimeout(fin, 8000);
      (document.head || document.documentElement).appendChild(s);
    });
    return mediaLoad;
  }
  /* storySeen: 시청한 스토리(테마 0~4) — 20전선(200스테이지)에서도 테마=스토리 단위로 판정한다 (구버전 값 0~4 그대로) */
  function storySeen(stageIdx) { return (SW.save.storySeen || []).indexOf(SW.stageTheme(stageIdx)) >= 0; }
  function markStorySeen(stageIdx) {
    if (!SW.save.storySeen) SW.save.storySeen = [];
    var c = SW.stageTheme(stageIdx);
    if (SW.save.storySeen.indexOf(c) < 0) { SW.save.storySeen.push(c); SW.writeSave(); }
  }
  function storyIndexForStage(stageIdx) { return SW.stageTheme(stageIdx); }
  function stopStoryVideo() {
    var v = story.video;
    if (v) {
      try { v.removeEventListener('timeupdate', onStoryTime); v.removeEventListener('ended', onStoryEnd); v.pause(); v.removeAttribute('src'); v.load(); } catch (e) { }
      story.video = null;
    }
  }
  function onStoryTime() {
    var v = story.video; if (!v) return;
    var s = SW.STORIES[story.idx]; if (!s) return;
    var t = v.currentTime || 0;
    var pr = document.getElementById('storyProg');
    if (pr) pr.style.width = Math.max(0, Math.min(100, (t / (s.dur || v.duration || 1)) * 100)).toFixed(1) + '%';
    updateStoryCap(t);
  }
  function updateStoryCap(t) {
    var s = SW.STORIES[story.idx]; if (!s) return;
    var idx = -1;
    for (var i = 0; i < s.caps.length; i++) if (t >= s.caps[i][0]) idx = i;
    if (idx === story.capIdx) return;
    story.capIdx = idx;
    var cap = document.getElementById('storyCap'); if (!cap) return;
    cap.textContent = idx >= 0 ? s.caps[idx][1] : '';
    cap.classList.remove('swap'); void cap.offsetWidth; cap.classList.add('swap');
  }
  function onStoryEnd() {
    story.done = true;
    var s = SW.STORIES[story.idx]; if (!s) return;
    markStorySeen(s.stage);
    var cap = document.getElementById('storyCap'); if (cap) cap.textContent = '';
    var skipBtn = modal.back ? modal.back.querySelector('.story-skip') : null;
    if (skipBtn) skipBtn.textContent = '✓ END';
    updateStageDetail(); updateTitleInfo();
  }
  /* 즉시 스킵 — 영상을 끊고 브리핑 텍스트로 바로 이어진다 */
  function storySkip() {
    var v = story.video;
    if (v) { try { v.pause(); } catch (e) { } }
    var pr = document.getElementById('storyProg'); if (pr) pr.style.width = '100%';
    onStoryEnd();
  }
  function onStoryClose() {
    stopStoryVideo();
    story.idx = -1; story.mode = ''; story.done = false;
    if (!story.noResume) { try { SW.audio.resumeBgm(); } catch (e) { } }
    story.noResume = false;
  }

  function cinemaHtml() {
    var h = '<div class="story-top"><span class="story-ep">CINEMA</span><span class="story-code">SKY WAR — STORY ARCHIVE · ORIGINAL SF</span><button class="story-skip" data-act="close" type="button">닫기</button></div>';
    h += '<div class="cine-head"><h3 class="m-title">스토리 영상</h3><p class="m-sub">5편 · 모두 다시보기 가능</p></div><div class="cine-list">';
    for (var i = 0; i < SW.STORIES.length; i++) {
      var s = SW.STORIES[i], seen = storySeen(s.stage);
      var poster = storyPoster(s.vid);
      h += '<button class="cine-item' + (seen ? ' seen' : '') + '" data-act="storyPlay" data-ep="' + i + '" type="button">' +
        '<span class="cine-thumb">' + (poster ? '<img src="' + poster + '" alt="">' : '') + '<i>▶</i></span>' +
        '<span class="cine-mid"><span class="cine-ep">' + s.ep + ' · ' + s.code + '</span><span class="cine-nm">' + s.title + '</span></span>' +
        '<span class="cine-state' + (seen ? ' seen' : '') + '">' + (seen ? 'WATCHED' : 'NEW') + '</span></button>';
    }
    h += '</div><div class="cine-foot"><button class="btn ghost" data-act="close">닫기</button></div>';
    return h;
  }

  function storyHtml(i, briefing) {
    var s = SW.STORIES[i], st = (briefing && SW.STAGES[ui.selStage] && SW.STAGES[ui.selStage].theme === s.chapter) ? SW.STAGES[ui.selStage] : SW.STAGES[s.stage];
    var poster = storyPoster(s.vid);
    var h = '<div class="story-top"><span class="story-ep">' + s.ep + '</span><span class="story-code">' + s.code + '</span>' +
      '<button class="story-skip" data-act="storySkip" type="button">SKIP ▶▶</button></div>' +
      '<div class="story-screen"><video id="storyVideo" playsinline webkit-playsinline preload="auto"' + (poster ? ' poster="' + poster + '"' : '') + '></video>' +
      '<div class="story-prog" id="storyProg"></div><div class="story-cap" id="storyCap"></div></div>' +
      '<div class="story-body">' +
      '<div class="m-kicker">STORY BRIEFING · STAGE ' + st.no + '</div>' +
      '<h3 class="m-title">' + s.title + '</h3>' +
      '<p class="story-brief">' + s.brief + '</p>' +
      '<div class="story-actions">' +
      (briefing
        ? '<button class="btn primary big" data-act="storyDeploy"><span>출격 개시</span><i>SKIP &amp; DEPLOY — STAGE ' + st.no + '</i></button>' +
          '<div class="row"><button class="btn ghost" data-act="storySkip">영상 건너뛰기</button><button class="btn ghost" data-act="closeStory">돌아가기</button></div>'
        : '<div class="row"><button class="btn ghost" data-act="storyList">목록으로</button>' +
          (SW.stageUnlocked(s.stage) ? '<button class="btn primary" data-act="storyGoStage"><span>이 전선으로</span></button>' : '') + '</div>') +
      '</div></div>';
    return h;
  }

  function openStory(i, briefing) {
    var s = SW.STORIES[i]; if (!s) return;
    stopStoryVideo();
    SW.audio.pauseBgm();
    story.noResume = true;          /* 이전 모달(시네마→스토리) onClose 가 BGM 을 되살리지 않게 */
    openModal(storyHtml(i, briefing), 'story', 'story');
    var back = modal.back; if (!back) return;
    story.noResume = false;
    story.idx = i; story.mode = briefing ? 'briefing' : 'cinema'; story.capIdx = -1; story.done = false;
    modal.onClose = onStoryClose;
    var v = back.querySelector('#storyVideo');
    story.video = v;
    var uri = mediaUri(s.vid);
    function attachStoryVideo() {
      if (!story.video || story.idx !== i) return;
      var u = mediaUri(s.vid);
      if (story.video && u) {
        try {
          story.video.poster = storyPoster(s.vid) || '';
          story.video.src = u; story.video.loop = false;
          var p = story.video.play(); if (p && p.catch) p.catch(function () { });
        } catch (e) { }
        story.video.addEventListener('timeupdate', onStoryTime);
        story.video.addEventListener('ended', onStoryEnd);
      } else {
        onStoryEnd();
      }
    }
    if (v && uri) attachStoryVideo();
    else if (mediaReady()) onStoryEnd();
    else ensureStoryMedia().then(function () { if (story.idx === i && story.video && !story.done) attachStoryVideo(); });
    updateStoryCap(0);
  }

  function openCinema() {
    stopStoryVideo();
    SW.audio.pauseBgm();
    story.noResume = true;
    openModal(cinemaHtml(), 'cinema', 'story');
    story.noResume = false;
    story.idx = -1; story.mode = 'cinema'; story.done = false;
    modal.onClose = onStoryClose;
    if (!mediaReady()) {
      ensureStoryMedia().then(function () {
        if (story.mode !== 'cinema' || !modal.back || story.idx !== -1) return;
        var cur = modal.back.querySelector('.cine-list');
        if (!cur || !mediaReady()) return;
        var wrap = document.createElement('div'); wrap.innerHTML = cinemaHtml();
        var nl = wrap.querySelector('.cine-list');
        if (nl && cur.parentNode) cur.parentNode.replaceChild(nl, cur);
      });
    }
  }

  /* ============================================================
   *  출격 · 일시정지
   * ============================================================ */
  function doDeploy() {
    var ship = SW.shipById(ui.selShip), stIdx = ui.selStage;
    if (SW.save.unlockedShips.indexOf(ship.id) < 0 || !SW.stageUnlocked(stIdx)) return;
    closeModal();
    setScreen('play');
    SW.measure();
    SW.game.start(ship.id, stIdx);
    SW.measure();
    var G = SW.game.G;
    G.player.x = 0; G.player.y = SW.view.minY + 6;
    if (SW.g3) { SW.g3.resize(); SW.g2.resize(); }
    hc = {};
    updateHud(true);
    showBanner(SW.STAGES[stIdx]);
    SW.audio.sfx('ui'); SW.audio.sfx('stage_start');
    SW.audio.playBgm(SW.stageTheme(stIdx) === 4 ? 'final' : 'battle');
    SW.save.runs = (SW.save.runs || 0) + 1;
    SW.save.lastShip = ship.id; SW.save.lastStage = stIdx;
    SW.writeSave();
  }

  /* 출격 버튼: 그 챕터의 스토리 브리핑을 아직 안 봤으면 먼저 보여 준다 (즉시 스킵 가능) */
  function deploy() {
    var ship = SW.shipById(ui.selShip), stIdx = ui.selStage;
    if (stIdx == null || stIdx < 0 || stIdx >= SW.STAGES.length) return;
    if (SW.save.unlockedShips.indexOf(ship.id) < 0 || !SW.stageUnlocked(stIdx)) return;
    SW.audio.onGesture();
    if (!storySeen(stIdx)) { openStory(storyIndexForStage(stIdx), true); return; }
    doDeploy();
  }

  function pauseModalHtml(G) {
    var p = G.player;
    return '<div class="m-kicker">PAUSED</div>' +
      '<h3 class="m-title">일시정지</h3>' +
      '<p class="m-sub">STAGE ' + G.stage.no + ' · ' + G.stage.name + ' · ' + G.ship.code + ' · ' + SW.currentProfile().badge + '</p>' +
      '<div class="m-grid">' +
      '<div class="m-cell"><span>SCORE</span><b>' + SW.fmt(G.score) + '</b></div>' +
      '<div class="m-cell"><span>KILLS</span><b>' + G.kills + '</b></div>' +
      '<div class="m-cell"><span>HULL</span><b>' + Math.ceil(p.hp) + '/' + p.maxHp + '</b></div>' +
      '</div>' +
      '<div class="m-actions">' +
      '<button class="btn primary big" data-act="resume"><span>계속하기</span><i>RESUME</i></button>' +
      '<div class="row"><button class="btn ghost" data-act="restart">재시작</button><button class="btn ghost" data-act="profileModal">👤 프로필</button><button class="btn ghost" data-act="toTitle">기지로</button></div>' +
      '</div>';
  }
  function togglePause(force) {
    var G = SW.game.G;
    if (!G || !G.active || state !== 'play') return;
    var want = force != null ? force : !G.paused;
    if (want === G.paused) return;
    G.paused = want;
    SW.input.keys = {}; SW.input.ptr.down = false;
    if (want) {
      SW.audio.pauseBgm();
      openModal(pauseModalHtml(G), 'pause');
    } else { closeModal(); SW.audio.resumeBgm(); }
  }

  /* ============================================================
   *  결과 훅 (game.js → ui)
   * ============================================================ */
  function fmtTime(sec) {
    sec = Math.max(0, Math.round(sec));
    return Math.floor(sec / 60) + ':' + SW.pad(sec % 60, 2);
  }
  function rankingTable(hlIdx) {
    var rk = SW.save.ranking || [];
    if (!rk.length) return '<p class="m-note">아직 기록이 없습니다. 첫 출격을 기록해 보세요.</p>';
    var rows = '';
    for (var i = 0; i < rk.length; i++) {
      var r = rk[i];
      rows += '<tr' + (i === hlIdx ? ' class="me"' : '') + '><td class="num">' + (i + 1) + '</td><td>' + r.ship + '</td><td>STAGE ' + SW.pad(r.stage, 2) + '</td><td class="sc">' + SW.fmt(r.score) + '</td></tr>';
    }
    return '<table class="rank-table"><thead><tr><th>#</th><th>SHIP</th><th>STAGE</th><th style="text-align:right">SCORE</th></tr></thead><tbody>' + rows + '</tbody></table>';
  }
  function unlockBlocks(newly) {
    var h = '';
    for (var i = 0; i < newly.length; i++) {
      var d = newly[i];
      h += '<div class="m-unlock"><span>새 기체 해금!</span><b>' + d.code + '</b> ' + d.name + ' <span style="margin-left:auto;color:#9fb0c9;font-size:11px">' + d.role + '</span></div>';
    }
    return h;
  }

  function onStageClear(res) {
    SW.game.stop();
    var s = SW.save;
    if (res.score > s.best) s.best = res.score;
    s.totalScore += res.score; s.kills += res.kills; s.playSec += res.time;
    if (s.clearedStages.indexOf(res.stageIdx) < 0) s.clearedStages.push(res.stageIdx);
    s.bestStage = Math.max(s.bestStage, Math.min(SW.STAGE_COUNT - 1, res.stageIdx + 1));
    var entry = { score: res.score, ship: res.shipCode, stage: res.stageIdx + 1, date: SW.stamp() };
    var rank = res.score > 0 ? SW.addRanking(entry) : 0;
    var newly = SW.refreshUnlocks();
    SW.writeSave(); updateTitleInfo();
    if (newly.length) { SW.audio.sfx('unlock'); toast('새 기체 해금: ' + newly.map(function (d) { return d.code + ' ' + d.name; }).join(', ')); }

    var st = SW.STAGES[res.stageIdx], last = res.stageIdx >= SW.STAGES.length - 1;
    var hlIdx = s.ranking.indexOf(entry);
    if (last) SW.audio.playBgm('final'); else SW.audio.playBgm('title');
    var html = '<div class="m-kicker">' + (last ? 'ALL CLEAR — FINAL STAGE' : 'STAGE ' + st.no + ' CLEAR') + '</div>' +
      '<h3 class="m-title win">' + (last ? '인피니티 전장 정화' : st.name) + '</h3>' +
      '<p class="m-sub">' + st.code + ' · ' + res.shipCode + '</p>' +
      '<div class="m-rank"><div class="rk ' + res.rank + '">' + res.rank + '</div><div class="rs"><span>TOTAL SCORE</span><b>' + SW.fmt(res.score) + '</b></div></div>' +
      '<div class="m-grid">' +
      '<div class="m-cell"><span>KILLS</span><b>' + res.kills + '</b></div>' +
      '<div class="m-cell"><span>TIME</span><b>' + fmtTime(res.time) + '</b></div>' +
      '<div class="m-cell"><span>HULL</span><b>' + Math.round(res.hp) + '/' + res.maxHp + '</b></div>' +
      '<div class="m-cell"><span>CLEAR BONUS</span><b>+' + SW.fmt(res.clearBonus) + '</b></div>' +
      '<div class="m-cell"><span>RANKING</span><b>' + (rank ? '#' + rank : '—') + '</b></div>' +
      '<div class="m-cell"><span>DAMAGE</span><b>' + res.dmgTaken + '</b></div>' +
      '</div>' +
      unlockBlocks(newly) +
      (last ? '<p class="m-note">200개 스테이지 · 20개 전선을 모두 정화했습니다. 오버로드 타이탄 리바이어던 MK-IV 격침 — 전선에 평화가 돌아옵니다.</p>' :
        '<p class="m-note">STAGE ' + SW.STAGES[res.stageIdx + 1].no + ' <b style="color:#ffe08a">' + SW.STAGES[res.stageIdx + 1].name + '</b> 개방 — 다음 스테이지로 진격하세요.</p>') +
      '<div class="m-actions">' +
      (last ? '' : '<button class="btn primary big" data-act="nextStage" data-next="' + (res.stageIdx + 1) + '"><span>다음 스테이지</span><i>DEPLOY TO NEXT STAGE</i></button>') +
      '<div class="row"><button class="btn ghost" data-act="restart">재도전</button><button class="btn ghost" data-act="toTitle">기지로</button></div>' +
      '</div>';
    openModal(html, last ? 'ending' : 'clear');
  }

  function onGameOver(res) {
    SW.game.stop();
    SW.audio.stopBgm(0.7);
    var s = SW.save;
    if (res.score > s.best) s.best = res.score;
    s.totalScore += res.score; s.kills += res.kills; s.playSec += res.time;
    var entry = { score: res.score, ship: res.shipCode, stage: res.stageIdx + 1, date: SW.stamp() };
    var rank = res.score > 0 ? SW.addRanking(entry) : 0;
    var newly = SW.refreshUnlocks();
    SW.writeSave(); updateTitleInfo();
    if (newly.length) { SW.audio.sfx('unlock'); toast('새 기체 해금: ' + newly.map(function (d) { return d.code + ' ' + d.name; }).join(', ')); }
    var st = SW.STAGES[res.stageIdx];
    var html = '<div class="m-kicker">MISSION FAILED</div>' +
      '<h3 class="m-title fail">격추 당했습니다</h3>' +
      '<p class="m-sub">STAGE ' + st.no + ' · ' + st.name + ' · ' + res.shipCode + '</p>' +
      '<div class="m-rank"><div class="rk ' + (rank === 1 ? 'S' : 'B') + '">' + (rank ? '#' + rank : '—') + '</div><div class="rs"><span>SCORE</span><b>' + SW.fmt(res.score) + '</b></div></div>' +
      '<div class="m-grid">' +
      '<div class="m-cell"><span>KILLS</span><b>' + res.kills + '</b></div>' +
      '<div class="m-cell"><span>TIME</span><b>' + fmtTime(res.time) + '</b></div>' +
      '<div class="m-cell"><span>BEST</span><b>' + SW.fmt(s.best) + '</b></div>' +
      '</div>' +
      unlockBlocks(newly) +
      '<div class="m-kicker" style="margin-top:8px">TOP 8 RANKING</div>' +
      rankingTable(s.ranking.indexOf(entry)) +
      '<div class="m-actions">' +
      '<button class="btn primary big" data-act="retry"><span>다시 출격</span><i>RETRY STAGE ' + st.no + '</i></button>' +
      '<div class="row"><button class="btn ghost" data-act="toTitle">기지로</button><button class="btn ghost" data-act="help">조작법</button></div>' +
      '</div>';
    openModal(html, 'over');
  }

  function rankHtml() {
    return '<div class="m-kicker">RANKING</div><h3 class="m-title">명예의 전당</h3>' +
      '<p class="m-sub">BEST ' + SW.fmt(SW.save.best) + ' · 누적 ' + SW.fmt(SW.save.totalScore) + '점 · 격추 ' + SW.save.kills + '</p>' +
      rankingTable(-1) +
      '<div class="m-actions"><button class="btn primary big" data-act="close"><span>닫기</span><i>CLOSE</i></button></div>';
  }
  function helpHtml() {
    return '<div class="m-kicker">HOW TO PLAY</div><h3 class="m-title">조작법</h3>' +
      '<ul class="help-list">' +
      '<li><b>이동</b><span>화면을 <u>드래그</u>(터치·마우스) / 키보드 <u>WASD · 방향키</u></span></li>' +
      '<li><b>사격</b><span>자동 연사 — 멈추지 않고 발사합니다</span></li>' +
      '<li><b>필살기 3종</b><span>삼각형 배치 — 위 <u>초필살기</u>(게이지 100% · Space·Z) / 아래 왼쪽 <u>전술 특수기</u>(Q·1) / 아래 오른쪽 <u>지원기</u>(E·2). 앞의 둘은 쿨다운, 초필살기는 전투로 충전합니다.</span></li>' +
      '<li><b>초레어 시네마틱</b><span>필살기 사용 시 <u>5% 확률</u>로 기체별 초대형 3D 시네마틱(슬로우모션 + 카메라 줌·틸트)이 발동합니다</span></li>' +
      '<li><b>일시정지</b><span>우측 상단 일시정지 버튼 · <u>P · Esc</u></span></li>' +
      '<li><b>아이템</b><span>W 무기 강화 · M 보조무기 · S 방어막 · G 윙맨 편대 · U 궁극 충전 · H 기체 수리</span></li>' +
      '<li><b>방어막</b><span>실드 1개가 다음 피격 1회를 막습니다 (AEGIS-02는 보유 중 반경 내 적탄 소거)</span></li>' +
      '<li><b>해금</b><span>스테이지 클리어 또는 누적 점수로 새 비행선이 열립니다 · 총 200스테이지(20전선 × 10) · 5개 구간(입문→성장→숙련→고난도→마스터) · 5단위 중간보스 · 10단위 챕터 보스 · 50단위 마일스톤 보스</span></li>' +
      '</ul>' +
      '<div class="m-actions"><button class="btn primary big" data-act="close"><span>확인</span><i>CLOSE</i></button></div>';
  }

  /* ============================================================
   *  멀티플레이 로비 미리보기 모달 (Google Play 확장 대비 — SW.net / SW.multiplayer 어댑터)
   * ============================================================ */
  function mpModalHtml() {
    var M = SW.multiplayer;
    var st = M ? M.state() : { mode: 'coop', code: 'SKW-LOCAL', slots: [], log: [], transport: 'local-preview', kind: 'preview', connected: false };
    var h = '<div class="m-kicker">MULTIPLAYER · 준비 중 · 프리뷰</div>' +
      '<h3 class="m-title">멀티플레이 로비 (미리보기)</h3>' +
      '<p class="m-sub">실시간 협동(CO-OP) · 대전(VERSUS)은 아직 서비스 전입니다. 이 화면은 로비 UI 미리보기이며 실제 서버에 연결되지 않아 다른 기기와 함께 플레이할 수 없습니다.</p>' +
      '<div class="mp-modes">' +
      '<button class="mp-mode' + (st.mode === 'coop' ? ' sel' : '') + '" data-act="mpMode" data-mode="coop" type="button">CO-OP<span>협동 · 2~4인</span></button>' +
      '<button class="mp-mode' + (st.mode === 'versus' ? ' sel' : '') + '" data-act="mpMode" data-mode="versus" type="button">VERSUS<span>대전 · 1:1~4인</span></button>' +
      '</div>' +
      '<div class="mp-slots">';
    for (var i = 0; i < st.slots.length; i++) {
      var sl = st.slots[i];
      var shipTxt = sl.ship ? SW.shipById(sl.ship).code : '—';
      h += '<div class="mp-slot' + (sl.joined ? '' : ' off') + (sl.local ? ' local' : '') + (sl.ready ? ' ready' : '') + '" data-slot="' + i + '">' +
        '<div class="ms-top"><span class="ms-num">P' + (i + 1) + '</span><span class="ms-name">' + (sl.joined ? sl.name : '빈 슬롯') + '</span></div>' +
        '<span class="ms-sub">' + (sl.joined ? (shipTxt + (sl.ready ? ' · READY' : ' · 대기')) : '참가 대기 중') + '</span></div>';
    }
    h += '</div>' +
      '<div class="mp-code"><span>ROOM CODE</span><b>' + st.code + '</b></div>' +
      '<div class="mp-log">';
    var lg = st.log || [];
    if (!lg.length) h += '<div>— 이벤트 없음 —</div>';
    for (var j = Math.max(0, lg.length - 6); j < lg.length; j++) {
      var line = (lg[j].dir === 'out' ? '→ ' : '← ') + lg[j].event + (lg[j].data ? ' ' + JSON.stringify(lg[j].data) : '');
      h += '<div class="' + lg[j].dir + '">' + line.replace(/</g, '&lt;') + '</div>';
    }
    h += '</div>' +
      '<p class="m-note">전송 어댑터: <b>' + st.transport + '</b> (' + (st.kind === 'preview' ? '오프라인 미리보기' : '실시간') + ') · 연결 ' + (st.connected ? 'YES' : 'NO') + '. 실제 서버 어댑터(WebSocket 릴레이 등)는 아직 연결되지 않았으며, 서비스 시 <b>SW.multiplayer.attachTransport()</b> 로 연결합니다.</p>' +
      '<div class="m-actions">' +
      '<button class="btn primary big" data-act="mpReady"><span>' + (st.slots[0] && st.slots[0].ready ? '준비 해제' : '준비 완료') + '</span><i>READY CHECK</i></button>' +
      '<div class="row"><button class="btn ghost" data-act="mpFill">게스트 미리보기</button><button class="btn ghost" data-act="close">닫기</button></div>' +
      '</div>';
    return h;
  }
  function openMulti() {
    if (SW.multiplayer) {
      SW.multiplayer.openLobby(SW.multiplayer.lobby.open ? SW.multiplayer.lobby.mode : 'coop');
      try { SW.multiplayer.setShip(ui.selShip); } catch (e) { }
    }
    openModal(mpModalHtml(), 'multi', 'mp');
  }
  function refreshMultiModal() {
    if (modal.kind !== 'multi' || !modal.back) return;
    var sc = modal.back.querySelector('.modal'); if (!sc) return;
    var top = sc.scrollTop;
    sc.innerHTML = mpModalHtml();
    sc.scrollTop = top;
  }

  /* ============================================================
   *  초레어 3D 시네마틱 배너 (5% 확률 — game.js triggerCinematic → onCinematic)
   * ============================================================ */
  var rareTimer = 0;
  function showRareBanner(cine, ship) {
    if (!el.rareBanner) return;
    setTxt(el.rbKick, cine.kicker || ('ULTRA RARE · ' + (ship ? ship.code : 'SKY WAR')));
    setTxt(el.rbName, cine.name || 'ULTRA RARE');
    setTxt(el.rbSub, cine.sub || 'ULTRA RARE CINEMATIC');
    el.rareBanner.classList.remove('hidden');
    el.rareBanner.style.animation = 'none'; void el.rareBanner.offsetWidth; el.rareBanner.style.animation = '';
    clearTimeout(rareTimer);
    rareTimer = setTimeout(function () { el.rareBanner.classList.add('hidden'); }, 2600);
  }

  function handleAct(act, btn) {
    if (act === 'resume') { togglePause(false); }
    else if (act === 'mpMode') { if (SW.multiplayer) SW.multiplayer.setMode(btn.getAttribute('data-mode')); refreshMultiModal(); return; }
    else if (act === 'mpReady') { if (SW.multiplayer) SW.multiplayer.setReady(); refreshMultiModal(); return; }
    else if (act === 'mpFill') {
      if (SW.multiplayer) {
        var full = true;
        for (var mi = 1; mi < SW.multiplayer.SLOT_COUNT; mi++) if (!SW.multiplayer.lobby.slots[mi].joined) full = false;
        if (full) SW.multiplayer.previewClear(); else SW.multiplayer.previewFill(1);
      }
      refreshMultiModal(); return;
    }
    else if (act === 'restart') { closeModal(); deploy(); }
    else if (act === 'retry') { closeModal(); deploy(); }
    else if (act === 'nextStage') {
      var n = parseInt(btn.getAttribute('data-next'), 10);
      closeModal();
      if (n >= 0 && n < SW.STAGES.length && SW.stageUnlocked(n)) { ui.selStage = n; deploy(); }
    }
    else if (act === 'toTitle') { closeModal(); SW.game.stop(); showTitle(); }
    else if (act === 'close') { closeModal(); reopenPauseIfNeeded(); }
    else if (act === 'help') { openModal(helpHtml(), 'help'); }
    else if (act === 'profileModal') { openProfileModal(); }
    else if (act === 'profile') { switchToProfile(btn.getAttribute('data-profile')); return; }
    else if (act === 'storyPlay') { openStory(parseInt(btn.getAttribute('data-ep'), 10), false); }
    else if (act === 'storySkip') { storySkip(); }
    else if (act === 'storyList') { openCinema(); }
    else if (act === 'closeStory') { closeModal(); }
    else if (act === 'storyDeploy') {
      var ss = SW.STORIES[story.idx];
      if (ss) { markStorySeen(ss.stage); story.noResume = true; }
      closeModal();
      doDeploy();
    }
    else if (act === 'storyGoStage') {
      var s2 = SW.STORIES[story.idx];
      if (s2 && SW.stageUnlocked(s2.stage)) {
        markStorySeen(s2.stage); ui.selStage = s2.stage; ui.selChapter = SW.chapterOf(s2.stage); story.noResume = true;
        closeModal(); doDeploy();
      }
    }
  }

  /* ============================================================
   *  뒤로가기 · 인앱 히스토리 스택 (상단 ‹ 버튼 + 폰 하단 popstate)
   *   - 화면/모달이 바뀔 때마다 history.pushState 로 한 단계씩 쌓는다.
   *   - 폰 하단 뒤로가기(popstate) → 직전 화면/모달로 복귀 (포털로 바로 튕기지 않음)
   *   - 전투 중 첫 뒤로가기 → 일시정지(경기 유지), 한 번 더 → 직전 화면(스테이지 선택)
   *   - 타이틀(루트)에서만 앱 밖으로: history.back() 또는 대문(../) 복귀
   * ============================================================ */
  function navSnap() {
    var G = SW.game.G;
    return {
      scr: state, mod: modal.kind || '',
      paused: (G && G.paused) ? 1 : 0, live: (G && G.active) ? 1 : 0,
      st: ui.selStage, ship: ui.selShip, chapter: ui.selChapter,
      storyIdx: story.idx, brief: story.mode === 'briefing' ? 1 : 0
    };
  }
  function navKey(s) { return [s.scr, s.mod, s.paused ? 1 : 0].join('|'); }

  function navResetRoot() {
    if (!nav.ready) return;
    nav.stack = [{ s: navSnap() }]; nav.idx = 0;
    try { history.replaceState({ __skw: 1, i: 0 }, ''); } catch (e) { }
  }
  function navInit() {
    nav.stack = [{ s: navSnap() }]; nav.idx = 0; nav.applying = false; nav.ready = true;
    try { history.replaceState({ __skw: 1, i: 0 }, ''); nav.ok = true; } catch (e) { nav.ok = false; }
    window.addEventListener('popstate', onPopState);
    setInterval(navPoll, 110);
    document.addEventListener('click', function () { setTimeout(navPoll, 0); }, true);
    document.addEventListener('pointerup', function () { setTimeout(navPoll, 0); }, true);
    document.addEventListener('keyup', function () { setTimeout(navPoll, 0); }, true);
  }
  function navPush() {
    if (nav.applying || !nav.ok || !nav.ready) return false;
    var s = navSnap(), cur = nav.stack[nav.idx];
    if (cur && navKey(cur.s) === navKey(s)) return false;
    var next = nav.idx + 1;
    nav.stack.length = next; nav.stack[next] = { s: s }; nav.idx = next;
    try { history.pushState({ __skw: 1, i: next }, ''); } catch (e) { nav.ok = false; }
    return true;
  }
  function navPoll() {
    if (!nav.ready || nav.applying) return;
    var s = navSnap(), cur = nav.stack[nav.idx];
    if (cur && navKey(cur.s) === navKey(s)) { cur.s = s; return; }
    /* 브리핑 모달 → 출격: 두 화면을 한 단계로 합침 (전투에서 뒤로 = 스테이지 선택) */
    if (cur && cur.s.scr === 'stage' && cur.s.mod === 'story' && s.scr === 'play' && s.mod === '') {
      nav.stack[nav.idx] = { s: s };
      try { history.replaceState({ __skw: 1, i: nav.idx }, ''); } catch (e0) { }
      return;
    }
    /* 결과 모달(clear/over/ending)은 터미널 상태: 새 엔트리 대신 현재 엔트리 대체 */
    if (s.mod === 'clear' || s.mod === 'over' || s.mod === 'ending') {
      nav.stack[nav.idx] = { s: s };
      try { history.replaceState({ __skw: 1, i: nav.idx }, ''); } catch (e1) { }
      return;
    }
    /* 앱 자체 버튼(닫기·계속하기·←)으로 직전 상태로 돌아온 경우 → 쌓아 둔 엔트리를 되돌림 */
    if (nav.idx > 0 && nav.stack[nav.idx - 1] && navKey(nav.stack[nav.idx - 1].s) === navKey(s)) {
      nav.idx -= 1; nav.stack.length = nav.idx + 1; nav.stack[nav.idx] = { s: s };
      try { history.replaceState({ __skw: 1, i: nav.idx }, ''); } catch (e2) { }
      return;
    }
    navPush();
  }

  function applySnap(sn) {
    if (!sn) return;
    var G = SW.game.G;
    var live = !!(G && G.active);
    if (sn.scr === 'play') {
      if (sn.mod === 'clear' || sn.mod === 'over' || sn.mod === 'ending') {
        SW.game.clear(); if (modal.back) closeModal();
        showStageSelect(); return;
      }
      if (live) {
        if (sn.mod === 'pause') { if (!G.paused) togglePause(true); }
        else { if (G.paused) togglePause(false); else if (modal.back) closeModal(); }
        return;
      }
      /* 게임이 이미 끝난 상태의 전투 스냅샷 → 스테이지 선택으로 */
      SW.game.clear(); if (modal.back) closeModal();
      showStageSelect(); return;
    }
    if (live) SW.game.clear();
    if (sn.scr === 'stage') {
      if (sn.ship && SW.save.unlockedShips.indexOf(sn.ship) >= 0) ui.selShip = sn.ship;
      ui.selStage = (typeof sn.st === 'number' && sn.st >= 0 && sn.st < SW.STAGE_COUNT && SW.stageUnlocked(sn.st)) ? sn.st : highestUnlockedStage();
      ui.selChapter = SW.chapterOf(ui.selStage);
      if (sn.mod === 'story') {
        renderStageList(); setScreen('stage');
        var si = (typeof sn.storyIdx === 'number' && sn.storyIdx >= 0) ? sn.storyIdx : storyIndexForStage(ui.selStage);
        openStory(si, !!sn.brief);
      } else {
        if (modal.back) closeModal();
        renderStageList(); setScreen('stage');
      }
      SW.audio.playBgm('title');
      return;
    }
    if (sn.scr === 'hangar') {
      if (sn.ship && SW.save.unlockedShips.indexOf(sn.ship) >= 0) ui.selShip = sn.ship;
      if (modal.back) closeModal();
      renderHangar(); setScreen('hangar'); SW.audio.playBgm('title');
      return;
    }
    /* 타이틀 (+ 모달) */
    if (sn.ship && SW.save.unlockedShips.indexOf(sn.ship) >= 0) ui.selShip = sn.ship;
    enterTitle();
    if (sn.mod === 'rank') openModal(rankHtml(), 'rank');
    else if (sn.mod === 'help') openModal(helpHtml(), 'help');
    else if (sn.mod === 'multi') openMulti();
    else if (sn.mod === 'cinema') openCinema();
    else if (sn.mod === 'story') openStory(typeof sn.storyIdx === 'number' && sn.storyIdx >= 0 ? sn.storyIdx : 0, !!sn.brief);
  }

  function onPopState(ev) {
    if (!nav.ready) return;
    var stt = ev && ev.state;
    var i = (stt && stt.__skw === 1 && typeof stt.i === 'number') ? stt.i : -1;
    if (i < 0) i = 0;
    if (i >= nav.stack.length) i = 0;
    /* 자체 버튼으로 되돌린 뒤 남은 중복 엔트리 → 한 단계 더 뒤로(엔트리 소비) */
    if (i === nav.idx) { try { history.back(); } catch (e0) { } return; }
    var G = SW.game.G;
    /* 전투 중 첫 뒤로가기 → 일시정지(경기 유지). 직전 화면 스냅샷은 남기고 일시정지를 위에 올린다 */
    if (G && G.active && !G.paused && !modal.back) {
      nav.idx = i; nav.stack.length = i + 1;
      nav.applying = true;
      try { togglePause(true); } catch (e1) { }
      nav.applying = false;
      nav.stack.push({ s: navSnap() }); nav.idx = i + 1;
      try { history.pushState({ __skw: 1, i: nav.idx }, ''); } catch (e2) { }
      return;
    }
    nav.idx = i;
    nav.applying = true;
    try { applySnap(nav.stack[i].s); } catch (e3) { }
    nav.applying = false;
    nav.stack[i] = { s: navSnap() };
    try { history.replaceState({ __skw: 1, i: i }, ''); } catch (e4) { }
  }

  function leaveApp() {
    try { if (window.history.length > 1) { history.back(); return true; } } catch (e) { }
    try { if (/^https?:$/.test(location.protocol)) { location.href = '../'; return true; } } catch (e2) { }
    return false;
  }
  /* 상단 왼쪽 ‹ 버튼: 인앱 스택이 있으면 하이라이 히스토리 back, 루트(타이틀)에서는 직전 페이지/대문 */
  function navBack() {
    if (nav.ready && nav.ok && nav.idx > 0) { try { history.back(); return true; } catch (e) { } }
    return goBack();
  }

  /* Esc 키·폴백용 내부 뒤로가기 (히스토리 없이도 동작) */
  function reopenPauseIfNeeded() {
    if (state === 'play' && SW.game.G && SW.game.G.active && SW.game.G.paused && !modal.back) openModal(pauseModalHtml(SW.game.G), 'pause');
  }
  function goBack() {
    if (modal.back) {
      if (modal.kind === 'pause') { togglePause(false); return true; }
      if (modal.kind === 'clear' || modal.kind === 'over' || modal.kind === 'ending') return true;  // 결과 모달은 뒤로가기로 닫지 않음
      closeModal(); reopenPauseIfNeeded(); return true;
    }
    if (state === 'play') { togglePause(true); return true; }
    if (state === 'stage') { showHangar(); return true; }
    if (state === 'hangar') { showTitle(); return true; }
    if (state === 'title') return leaveApp();
    return false;
  }

  /* ============================================================
   *  이벤트 바인딩
   * ============================================================ */
  function bind() {
    el.btnStart.addEventListener('click', function () { SW.audio.onGesture(); SW.audio.sfx('ui'); showHangar(); });
    el.btnRank.addEventListener('click', function () { SW.audio.sfx('ui'); openModal(rankHtml(), 'rank'); });
    el.btnHelp.addEventListener('click', function () { SW.audio.sfx('ui'); openModal(helpHtml(), 'help'); });
    el.btnStory.addEventListener('click', function () { SW.audio.onGesture(); SW.audio.sfx('ui'); openCinema(); });
    el.btnMulti.addEventListener('click', function () { SW.audio.onGesture(); SW.audio.sfx('ui'); openMulti(); });
    el.ttBack.addEventListener('click', function () { SW.audio.sfx('ui_back'); navBack(); });
    el.btnSfx.addEventListener('click', function () {
      SW.save.sfx = !SW.save.sfx; SW.writeSave(); applySfx(); updateTitleInfo(); SW.audio.sfx('ui');
    });
    el.btnBgm.addEventListener('click', function () {
      SW.save.bgm = !(SW.save.bgm !== false); SW.writeSave(); applySfx(); updateTitleInfo(); SW.audio.sfx('ui');
    });
    /* [v0.7.0 Phase 2] 화질: 자동(45/30fps 가드 포함) → 높음 → 보통 → 낮음 순환 */
    if (el.btnQual) el.btnQual.addEventListener('click', function () {
      SW.audio.onGesture(); SW.audio.sfx('ui');
      var cur = (SW.save && SW.save.quality) || 'auto';
      var order = ['auto', 'high', 'medium', 'low'];
      setQuality(order[(order.indexOf(cur) + 1) % order.length]);
    });
    el.hgBack.addEventListener('click', function () { SW.audio.sfx('ui_back'); navBack(); });
    el.stBack.addEventListener('click', function () { SW.audio.sfx('ui_back'); navBack(); });
    el.btnHgNext.addEventListener('click', function () { showStageSelect(); });
    el.btnDeploy.addEventListener('click', function () { deploy(); });
    el.btnPause.addEventListener('click', function () { SW.audio.sfx('ui'); togglePause(); });
    /* 타이틀 프로필 선택 칩 (지후 · 아빠 · 게스트) — 한 번 누르면 바로 전환, 현재 칩을 누르면 상세 모달 */
    if (el.tProfiles) el.tProfiles.addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('[data-profile]') : null;
      if (!b) return;
      SW.audio.onGesture(); SW.audio.sfx('ui');
      var pid = b.getAttribute('data-profile');
      if (pid === SW.currentProfile().id) { openProfileModal(); return; }
      switchToProfile(pid);
    });
    /* 필살기 3종 버튼 — 위(초필살기) · 아래 좌우(전술·지원)
       · 모바일에서 한 손으로 기체를 드래그하는 중에도 다른 손가락으로 '닿는 순간' 즉시 발동한다.
       · pointerdown(마우스·터치·펜) + touchstart(구형 WebView 폴백)에서 stopPropagation + preventDefault 로
         캔버스 드래그(pointerId)와 분리하고, 같은 탭에서 뒤따라오는 이벤트는 120ms 디듀프로 한 번만 발동.
       · 키보드(Enter/Space → detail 0 click)만 click 폴백으로 동작. */
    [['btnSp1', 1], ['btnSp2', 2], ['btnUlt', 3]].forEach(function (pair) {
      var btn = el[pair[0]], slot = pair[1];
      var lastFire = 0;
      function fireSpecial() {
        var now = performance.now();
        if (now - lastFire < 120) return false;
        lastFire = now;
        if (SW.audio.onGesture) SW.audio.onGesture(); else { SW.audio.init(); SW.audio.resume(); }
        SW.game.trySpecial(slot);
        return true;
      }
      function pressStart(e) {
        if (e.type === 'pointerdown' && e.pointerType === 'mouse' && e.button !== 0) return;
        if (e.cancelable) e.preventDefault();
        e.stopPropagation();
        btn.classList.add('down');
        fireSpecial();
      }
      btn.addEventListener('pointerdown', pressStart, { passive: false });
      btn.addEventListener('touchstart', pressStart, { passive: false });
      btn.addEventListener('pointerup', function () { btn.classList.remove('down'); }, { passive: true });
      btn.addEventListener('pointercancel', function () { btn.classList.remove('down'); }, { passive: true });
      btn.addEventListener('pointerleave', function () { btn.classList.remove('down'); }, { passive: true });
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        /* 포인터·터치로 이미 눌렀으면 중복 발동 금지 — 키보드(detail===0) click 만 폴백 */
        if (e.detail === 0) fireSpecial();
        try { e.currentTarget.blur(); } catch (er) { }
      });
    });
    el.hgCards.addEventListener('click', function (e) {
      var c = e.target.closest ? e.target.closest('.ship-card') : null;
      if (c) selectShip(c.getAttribute('data-id'));
    });
    el.stBands.addEventListener('click', function (e) {
      var bb = e.target.closest ? e.target.closest('.band-tab') : null;
      if (bb) selectBand(+bb.getAttribute('data-band'));
    });
    el.stTabs.addEventListener('click', function (e) {
      var tb = e.target.closest ? e.target.closest('.ch-tab') : null;
      if (tb) selectChapter(+tb.getAttribute('data-ch'));
    });
    el.stList.addEventListener('click', function (e) {
      var it = e.target.closest ? e.target.closest('.st-item') : null;
      if (it) selectStage(+it.getAttribute('data-idx'));
    });
    el.modalRoot.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-act]') : null;
      if (!b) return;
      SW.audio.sfx('ui');
      handleAct(b.getAttribute('data-act'), b);
    });

    /* 포인터 드래그 (게임 화면) */
    el.app.addEventListener('pointerdown', function (e) {
      SW.audio.onGesture();
      if (state !== 'play' || modal.back) return;
      if (e.target && e.target.closest && e.target.closest('button, .modal-back, .screen')) return;
      var G = SW.game.G; if (!G || !G.active || G.paused) return;
      var p = SW.input.ptr; if (p.down) return;
      p.down = true; p.id = e.pointerId; p.sx = e.clientX; p.sy = e.clientY; p.cx = e.clientX; p.cy = e.clientY;
      p.ox = G.player.x; p.oy = G.player.y;
    });
    window.addEventListener('pointermove', function (e) {
      var p = SW.input.ptr; if (!p.down || e.pointerId !== p.id) return;
      p.cx = e.clientX; p.cy = e.clientY;
    });
    function up(e) {
      var p = SW.input.ptr;
      if (p.down && (e.pointerId === undefined || e.pointerId === p.id)) { p.down = false; p.id = -1; }
    }
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    window.addEventListener('blur', function () { SW.input.keys = {}; SW.input.ptr.down = false; });

    /* 키보드 */
    window.addEventListener('keydown', function (e) {
      SW.audio.onGesture();
      var code = e.code;
      if (state === 'play' && (code === 'Space' || code === 'ArrowUp' || code === 'ArrowDown' || code === 'ArrowLeft' || code === 'ArrowRight')) e.preventDefault();
      if (e.repeat) return;
      SW.input.keys[code] = true;
      if (code === 'Space' || code === 'KeyZ') {
        if (state === 'play' && !modal.back) SW.game.trySpecial(3);
      } else if (code === 'KeyQ' || code === 'Digit1') {
        if (state === 'play' && !modal.back) SW.game.trySpecial(1);
      } else if (code === 'KeyE' || code === 'Digit2') {
        if (state === 'play' && !modal.back) SW.game.trySpecial(2);
      } else if (code === 'Digit3') {
        if (state === 'play' && !modal.back) SW.game.trySpecial(3);
      } else if (code === 'Escape' || code === 'KeyP') {
        if (state === 'play') togglePause();
        else if (modal.back) goBack();
      }
    });
    window.addEventListener('keyup', function (e) { SW.input.keys[e.code] = false; });

    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', function () { setTimeout(onResize, 250); });
  }

  function onResize() {
    SW.measure();
    if (SW.g3 && SW.g3.resize) SW.g3.resize();
    if (SW.g2 && SW.g2.resize) SW.g2.resize();
    var G = SW.game.G;
    if (G && G.active) {
      G.player.x = SW.clamp(G.player.x, SW.view.minX, SW.view.maxX);
      G.player.y = SW.clamp(G.player.y, SW.view.minY, SW.view.maxY);
    }
  }

  function applySfx() {
    SW.audio.setEnabled(SW.save ? SW.save.sfx : true);
    SW.audio.setBgmEnabled(SW.save ? SW.save.bgm !== false : true);
  }

  /* [v0.7.0 Phase 2] Mini3D 화질 전환 — 세이브에 저장하고 렌더러 예산(DPR·파티클·구름)에 반영 */
  function setQuality(q) {
    if (['auto', 'high', 'medium', 'low'].indexOf(q) < 0) q = 'auto';
    if (SW.save) { SW.save.quality = q; SW.writeSave(); }
    if (SW.g3 && SW.g3.setQuality) { try { SW.g3.setQuality(q); } catch (e) { } }
    else if (window.Mini3D) { try { window.Mini3D.setQuality(q); } catch (e2) { } }
    updateTitleInfo();
    var eff = (SW.g3 && SW.g3.qualityEff) || '';
    toast(q === 'auto' ? ('화질 자동' + (eff ? ' — 현재 ' + (SW.QUALITY_LABELS[eff] || eff) : '')) : ('화질 ' + (SW.QUALITY_LABELS[q] || q) + ' 고정'), 1700);
  }

  /* ============================================================
   *  부팅 · 프레임 루프
   * ============================================================ */
  var lastT = 0, fpsAcc = 0, fpsFrames = 0;
  var pf = { tick: 0, g3: 0, g2: 0, n: 0 };

  function frame(now) {
    requestAnimationFrame(frame);
    var dt = (now - lastT) / 1000;
    if (!(dt > 0) || dt > 0.25) dt = 0.016;
    lastT = now;
    fpsAcc += dt; fpsFrames++;
    if (fpsAcc >= 0.5) { ui.fps = Math.round(fpsFrames / fpsAcc); fpsAcc = 0; fpsFrames = 0; }
    try {
      var t0 = SW.now();
      if (SW.game.running) SW.game.tick(dt);
      var t1 = SW.now();
      SW.g3.update(dt);
      var t2 = SW.now();
      SW.g2.draw(SW.game.G, dt);
      var t3 = SW.now();
      pf.tick += t1 - t0; pf.g3 += t2 - t1; pf.g2 += t3 - t2; pf.n++;
      if (pf.n >= 30) { ui.perf = { tickMs: +(pf.tick / pf.n).toFixed(2), g3Ms: +(pf.g3 / pf.n).toFixed(2), g2Ms: +(pf.g2 / pf.n).toFixed(2) }; pf = { tick: 0, g3: 0, g2: 0, n: 0 }; }
      if (state === 'play') updateHud(false);
    } catch (err) {
      console.error('[SKW] frame error', err);
    }
  }

  function fatal(msg) {
    try {
      if (!ui.ready) {
        el.bootFatal.style.display = 'block';
        el.bootFatal.textContent = '⚠ 실행 오류: ' + msg;
        el.boot.classList.remove('hidden');
      }
    } catch (e) { }
  }

  function boot() {
    try {
      SW.loadSave();
      cacheEls();
      SW.measure();
      SW.audio.attach();
      var glOk = SW.g3.init(el.gl);
      SW.g2.init(el.fx);
      SW.g3.resize(); SW.g2.resize();
      bind();
      applySfx();
      if (SW.g3 && SW.g3.setQuality) SW.g3.setQuality((SW.save && SW.save.quality) || 'auto');
      ui.selShip = (SW.save.lastShip && SW.save.unlockedShips.indexOf(SW.save.lastShip) >= 0) ? SW.save.lastShip : 'arc';
      ui.selStage = (SW.save.lastStage != null && SW.save.lastStage >= 0 && SW.save.lastStage < SW.STAGE_COUNT && SW.stageUnlocked(SW.save.lastStage)) ? SW.save.lastStage : 0;
      ui.selChapter = SW.chapterOf(ui.selStage);
      showTitle();
      navInit();
      el.boot.classList.add('hidden');
      SW.ui.ready = true;
      lastT = SW.now();
      requestAnimationFrame(frame);
      if (!glOk) toast('WebGL을 사용할 수 없어 2D 모드로 실행합니다', 3200);
    } catch (err) {
      fatal((err && (err.stack || err.message)) || String(err));
      console.error('[SKW] boot error', err);
    }
  }

  /* ---- 훅 (game.js → ui.js) ---- */
  SW.hooks = {
    onStageClear: onStageClear,
    onGameOver: onGameOver,
    onBossWarn: function (bd) {
      showBossWarn(bd);
      var G = SW.game.G;
      var last = !!(G && SW.stageTheme(G.stageIdx) === 4);
      SW.audio.playBgm(last ? 'final' : 'boss');
    },
    onBossStart: function (bd) { setTxt(el.hBossName, bd.name); },
    onBossPhase: function (b) { toast('PHASE 2 — ' + b.name + ' 격노'); },
    onCinematic: function (cine, ship) { showRareBanner(cine, ship); }
  };

  /* ---- WebGL 컨텍스트 손실/복구 알림 (gfx3d → ui) ---- */
  SW.on3dLost = function () { toast('3D 그래픽 연결이 끊겨 2D 모드로 자동 전환했습니다', 3400); };
  SW.on3dRestored = function () { toast('3D 그래픽이 복구되었습니다', 2400); };
  SW.on3dFallback = function (reason) {
    /* Mini3D 1.6초 복구 대기 후 복구 실패 — 2D 폴백 계약(플레이·진행·세이브 유지) */
    try { console.info('[SKW] Mini3D fallback:', reason); } catch (e) { }
    toast('2D 대체 화면으로 계속 진행합니다 (플레이·세이브 유지)', 3000);
  };

  /* ---- QA · 디버그 ---- */
  SW.ui.state = function () {
    return {
      ready: ui.ready, screen: state, modal: modal.kind, fps: ui.fps || 0, perf: ui.perf || null,
      view: {
        w: SW.view.w, h: SW.view.h, scale: +SW.view.scale.toFixed(3), playHalf: +SW.view.playHalf.toFixed(2),
        topU: +SW.view.topU.toFixed(2), botU: +SW.view.botU.toFixed(2), minY: +SW.view.minY.toFixed(2), maxY: +SW.view.maxY.toFixed(2)
      },
      g3: SW.g3.stats ? SW.g3.stats() : null,
      quality: (SW.save && SW.save.quality) || 'auto', qualityEff: (SW.g3 && SW.g3.qualityEff) || '',
      mini3d: (window.Mini3D ? window.Mini3D.getMetrics() : null),
      selShip: ui.selShip, selStage: ui.selStage, selChapter: ui.selChapter, stageCount: SW.STAGE_COUNT, chapterCount: SW.CHAPTERS.length,
      selBand: SW.bandIndexOfStage(ui.selStage >= 0 ? ui.selStage : 0), bandCount: SW.BANDS.length, bands: SW.BANDS,
      profile: SW.currentProfile().id, profileName: SW.currentProfile().name, profileKey: SW.profileKey(), profiles: SW.profileSummaries ? SW.profileSummaries() : [],
      save: { best: SW.save.best, totalScore: SW.save.totalScore, unlockedShips: SW.save.unlockedShips.slice(), clearedStages: SW.save.clearedStages.slice(), runs: SW.save.runs, bgm: SW.save.bgm !== false, sfx: SW.save.sfx !== false, storySeen: (SW.save.storySeen || []).slice(), bestStage: SW.save.bestStage, lastStage: SW.save.lastStage },
      bgm: SW.audio.bgmState ? SW.audio.bgmState() : null,
      story: SW.ui.storyState ? SW.ui.storyState() : null,
      nav: SW.ui.navInfo ? SW.ui.navInfo() : null,
      multi: SW.multiplayer ? SW.multiplayer.state() : null,
      cinematic: SW.cinematic ? SW.cinematic.state() : null,
      overflowX: (document.documentElement.scrollWidth > window.innerWidth + 1)
    };
  };
  SW.ui.storyState = function () {
    var v = story.video;
    return {
      idx: story.idx, mode: story.mode, done: story.done, hasVideo: !!v,
      src: v && v.src ? v.src.slice(0, 40) : '', paused: v ? v.paused : null,
      t: v ? +v.currentTime.toFixed(2) : 0, dur: v && isFinite(v.duration) ? +v.duration.toFixed(2) : 0,
      cap: (document.getElementById('storyCap') || {}).textContent || '',
      mediaCount: Object.keys(window.SW_MEDIA || {}).length
    };
  };
  SW.ui.navInfo = function () {
    return {
      ok: nav.ok, ready: nav.ready, idx: nav.idx, len: nav.stack.length,
      cur: nav.ready ? navSnap() : null,
      stack: nav.stack.map(function (x) { return { scr: x.s.scr, mod: x.s.mod, paused: x.s.paused, st: x.s.st, idx: x.s.storyIdx, brief: x.s.brief }; })
    };
  };
  SW.ui.deploy = deploy;
  SW.ui.doDeploy = doDeploy;
  SW.ui.showTitle = showTitle;
  SW.ui.goBack = goBack;
  SW.ui.navBack = navBack;
  SW.ui.toast = toast;
  SW.ui.openCinema = openCinema;
  SW.ui.openStory = openStory;
  SW.ui.openMulti = openMulti;
  SW.ui.selectChapter = selectChapter;
  SW.ui.selectStage = selectStage;
  SW.ui.selectBand = selectBand;
  SW.ui.showStageSelect = showStageSelect;
  SW.ui.switchProfile = switchToProfile;
  SW.ui.setQuality = setQuality;
  SW.ui.openProfileModal = openProfileModal;
  SW.ui.currentProfile = function () { return SW.currentProfile(); };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
