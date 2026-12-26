/* HEROES: SKY WAR — ui.js : 화면(타이틀·격납고·작전구역) · HUD · 모달 · 입력 · 내비게이션 · 부팅 루프 */
(function () {
  'use strict';
  var SW = window.SW;
  var ui = SW.ui = { ready: false, fps: 0, selShip: 'arc', selStage: 0 };
  var el = {};
  var state = 'title';
  var modal = { kind: '', back: null, cls: '', onClose: null };
  var hc = {};           // HUD 변경 감지 캐시
  var hintT = 0;
  var bannerTimer = 0, warnTimer = 0;

  function $(id) { return document.getElementById(id); }
  function setTxt(node, s) { s = String(s); if (node._t !== s) { node._t = s; node.textContent = s; } }
  function setWidth(node, pct) { var v = Math.max(0, Math.min(100, pct)).toFixed(1) + '%'; if (node._w !== v) { node._w = v; node.style.width = v; } }

  function cacheEls() {
    ['gl', 'fx', 'app', 'hudTop', 'hudBottom', 'hScore', 'hStageNo', 'hStageName', 'btnPause', 'hHpFill', 'hHpNum', 'hUltFill', 'hWpPips', 'hBuff',
      'hBossWrap', 'hBossName', 'hBossPct', 'hBossFill', 'bossWarn', 'bwName', 'banner', 'bnNo', 'bnNm', 'bnCode', 'hShipCode', 'hShipName', 'hHint',
      'btnUlt', 'ultRing', 'ultPct', 'scrTitle', 'scrHangar', 'scrStage', 'hgBack', 'hgCount', 'hgCards', 'hgDetail', 'btnHgNext', 'stBack', 'stChip',
      'stList', 'stDetail', 'btnDeploy', 'modalRoot', 'toastRoot', 'boot', 'bootMsg', 'bootFatal', 'btnStart', 'btnRank', 'btnHelp', 'btnSfx',
      'btnStory', 'btnBgm', 'tBest', 'tRec', 'tVer'].forEach(function (id) { el[id] = $(id); });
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
      ? ('출격 ' + s.runs + '회 · 격추 ' + s.kills + ' · 최고 STAGE ' + SW.pad(Math.min(5, s.bestStage + 1), 2) + ' · 해금 기체 ' + s.unlockedShips.length + '/5')
      : '— 출격 기록 없음 —';
    setTxt(el.tRec, rec);
    setTxt(el.btnSfx, s.sfx ? 'SFX ON' : 'SFX OFF');
    el.btnSfx.setAttribute('aria-pressed', s.sfx ? 'true' : 'false');
    var bgOn = s.bgm !== false;
    setTxt(el.btnBgm, bgOn ? 'BGM ON' : 'BGM OFF');
    el.btnBgm.setAttribute('aria-pressed', bgOn ? 'true' : 'false');
    setTxt(el.tVer, 'v' + SW.VERSION.split('-')[0]);
  }

  function showTitle() {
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
      '<div class="hd-ult"><b>궁극기</b> ' + d.ultName + ' — ' + d.ultDesc + '</div>' +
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

  function renderStageList() {
    if (!SW.stageUnlocked(ui.selStage)) ui.selStage = 0;
    var s = SW.save, html = '';
    for (var i = 0; i < SW.STAGES.length; i++) {
      if (SW.stageUnlocked(i) && i === ui.selStage) { /* ok */ }
      var st = SW.STAGES[i], unlocked = SW.stageUnlocked(i), cleared = s.clearedStages.indexOf(i) >= 0;
      html += '<button class="st-item' + (i === ui.selStage ? ' sel' : '') + (unlocked ? '' : ' locked') + '" data-idx="' + i + '" type="button">' +
        '<span class="st-no">' + st.no + '</span>' +
        '<span class="st-mid"><span class="st-nm">' + st.name + '</span><span class="st-code">' + st.code + '</span><span class="st-tag">' + st.tag + '</span></span>' +
        '<span class="st-state ' + (cleared ? 'clear' : unlocked ? 'open' : 'lock') + '">' + (cleared ? 'CLEARED' : unlocked ? 'OPEN' : 'LOCKED') + '</span>' +
        '</button>';
    }
    el.stList.innerHTML = html;
    updateStageDetail();
  }
  function updateStageDetail() {
    var st = SW.STAGES[ui.selStage];
    setTxt(el.stChip, st.no + ' / 05');
    var seenStory = storySeen(ui.selStage);
    el.stDetail.innerHTML = '<b>보스</b> ' + st.boss.name + ' <span style="color:#9fb0c9">(' + st.boss.code + ')</span><br>' +
      '<b>보상</b> 클리어 +' + SW.fmt(st.clearBonus) + ' · 보스 격파 +' + SW.fmt(st.boss.score) + '<br>' +
      '<b>배경음</b> <span style="color:#9fb0c9">' + st.bgm + ' — Suno BGM</span><br>' +
      '<b>브리핑</b> <span style="color:#9fb0c9">' + (seenStory ? '시청 완료 · 스토리 영상은 타이틀 「스토리 영상」에서 다시보기' : '첫 출격 시 스토리 영상 재생 (즉시 스킵 가능)') + '</span>';
    el.btnDeploy.disabled = !SW.stageUnlocked(ui.selStage);
  }
  function selectStage(i) {
    if (!SW.stageUnlocked(i)) { SW.audio.sfx('ui_back'); toast('이전 구역을 먼저 클리어해야 개방됩니다'); return; }
    ui.selStage = i;
    var items = el.stList.querySelectorAll('.st-item');
    for (var k = 0; k < items.length; k++) items[k].classList.toggle('sel', +items[k].getAttribute('data-idx') === i);
    updateStageDetail();
    SW.audio.sfx('ui');
  }
  function showStageSelect() {
    var d = SW.shipById(ui.selShip);
    if (SW.save.unlockedShips.indexOf(d.id) < 0) return;
    if (!SW.stageUnlocked(ui.selStage)) ui.selStage = 0;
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

    if (hc.wp !== p.weapon) {
      for (var i = 0; i < el.wpPips.length; i++) el.wpPips[i].classList.toggle('on', i < p.weapon);
      hc.wp = p.weapon;
    }
    var buff = '';
    if (p.shield > 0) buff += '<span class="pill shd">SHD ' + p.shield + '</span>';
    if (p.wingT > 0) buff += '<span class="pill wng">WING ' + Math.ceil(p.wingT) + '</span>';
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
  function storySeen(stageIdx) { return (SW.save.storySeen || []).indexOf(stageIdx) >= 0; }
  function markStorySeen(stageIdx) {
    if (!SW.save.storySeen) SW.save.storySeen = [];
    if (SW.save.storySeen.indexOf(stageIdx) < 0) { SW.save.storySeen.push(stageIdx); SW.writeSave(); }
  }
  function storyIndexForStage(stageIdx) {
    for (var i = 0; i < SW.STORIES.length; i++) if (SW.STORIES[i].stage === stageIdx) return i;
    return 0;
  }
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
      var poster = mediaUri('_' + s.vid + '.jpg');
      h += '<button class="cine-item' + (seen ? ' seen' : '') + '" data-act="storyPlay" data-ep="' + i + '" type="button">' +
        '<span class="cine-thumb">' + (poster ? '<img src="' + poster + '" alt="">' : '') + '<i>▶</i></span>' +
        '<span class="cine-mid"><span class="cine-ep">' + s.ep + ' · ' + s.code + '</span><span class="cine-nm">' + s.title + '</span></span>' +
        '<span class="cine-state' + (seen ? ' seen' : '') + '">' + (seen ? 'WATCHED' : 'NEW') + '</span></button>';
    }
    h += '</div><div class="cine-foot"><button class="btn ghost" data-act="close">닫기</button></div>';
    return h;
  }

  function storyHtml(i, briefing) {
    var s = SW.STORIES[i], st = SW.STAGES[s.stage];
    var poster = mediaUri('_' + s.vid + '.jpg');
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
    if (v && uri) {
      try {
        v.src = uri; v.loop = false;
        var p = v.play(); if (p && p.catch) p.catch(function () { });
      } catch (e) { }
      v.addEventListener('timeupdate', onStoryTime);
      v.addEventListener('ended', onStoryEnd);
    } else {
      onStoryEnd();
    }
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
    SW.audio.sfx('ui');
    SW.audio.playBgm(stIdx >= SW.STAGES.length - 1 ? 'final' : 'battle');
    SW.save.runs = (SW.save.runs || 0) + 1;
    SW.save.lastShip = ship.id; SW.save.lastStage = stIdx;
    SW.writeSave();
  }

  /* 출격 버튼: 그 전선의 스토리 브리핑을 아직 안 봤으면 먼저 보여 준다 (즉시 스킵 가능) */
  function deploy() {
    var ship = SW.shipById(ui.selShip), stIdx = ui.selStage;
    if (SW.save.unlockedShips.indexOf(ship.id) < 0 || !SW.stageUnlocked(stIdx)) return;
    SW.audio.onGesture();
    if (!storySeen(stIdx)) { openStory(storyIndexForStage(stIdx), true); return; }
    doDeploy();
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
      var p = G.player;
      openModal(
        '<div class="m-kicker">PAUSED</div>' +
        '<h3 class="m-title">일시정지</h3>' +
        '<p class="m-sub">STAGE ' + G.stage.no + ' · ' + G.stage.name + ' · ' + G.ship.code + '</p>' +
        '<div class="m-grid">' +
        '<div class="m-cell"><span>SCORE</span><b>' + SW.fmt(G.score) + '</b></div>' +
        '<div class="m-cell"><span>KILLS</span><b>' + G.kills + '</b></div>' +
        '<div class="m-cell"><span>HULL</span><b>' + Math.ceil(p.hp) + '/' + p.maxHp + '</b></div>' +
        '</div>' +
        '<div class="m-actions">' +
        '<button class="btn primary big" data-act="resume"><span>계속하기</span><i>RESUME</i></button>' +
        '<div class="row"><button class="btn ghost" data-act="restart">재시작</button><button class="btn ghost" data-act="toTitle">기지로</button></div>' +
        '</div>', 'pause');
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
    s.bestStage = Math.max(s.bestStage, Math.min(4, res.stageIdx + 1));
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
      (last ? '<p class="m-note">5개 전선을 모두 정화했습니다. 초대형 전함 타이탄 리바이어던 격침 — 전선에 평화가 돌아옵니다.</p>' :
        '<p class="m-note">STAGE ' + SW.STAGES[res.stageIdx + 1].no + ' <b style="color:#ffe08a">' + SW.STAGES[res.stageIdx + 1].name + '</b> 개방 — 다음 전선으로 진격하세요.</p>') +
      '<div class="m-actions">' +
      (last ? '' : '<button class="btn primary big" data-act="nextStage" data-next="' + (res.stageIdx + 1) + '"><span>다음 스테이지</span><i>DEPLOY TO NEXT FRONT</i></button>') +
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
      '<li><b>궁극기</b><span>게이지 100%에서 하단 <u>ULT 버튼</u> 또는 <u>Space · Z</u></span></li>' +
      '<li><b>일시정지</b><span>우측 상단 일시정지 버튼 · <u>P · Esc</u></span></li>' +
      '<li><b>아이템</b><span>W 무기 강화 · M 보조무기 · S 방어막 · G 윙맨 편대 · U 궁극 충전 · H 기체 수리</span></li>' +
      '<li><b>방어막</b><span>실드 1개가 다음 피격 1회를 막습니다 (AEGIS-02는 보유 중 반경 내 적탄 소거)</span></li>' +
      '<li><b>해금</b><span>스테이지 클리어 또는 누적 점수로 새 비행선이 열립니다</span></li>' +
      '</ul>' +
      '<div class="m-actions"><button class="btn primary big" data-act="close"><span>확인</span><i>CLOSE</i></button></div>';
  }

  function handleAct(act, btn) {
    if (act === 'resume') { togglePause(false); }
    else if (act === 'restart') { closeModal(); deploy(); }
    else if (act === 'retry') { closeModal(); deploy(); }
    else if (act === 'nextStage') {
      var n = parseInt(btn.getAttribute('data-next'), 10);
      closeModal();
      if (n >= 0 && n < SW.STAGES.length && SW.stageUnlocked(n)) { ui.selStage = n; deploy(); }
    }
    else if (act === 'toTitle') { closeModal(); SW.game.stop(); showTitle(); }
    else if (act === 'close') { closeModal(); }
    else if (act === 'help') { openModal(helpHtml(), 'help'); }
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
        markStorySeen(s2.stage); ui.selStage = s2.stage; story.noResume = true;
        closeModal(); doDeploy();
      }
    }
  }

  /* ============================================================
   *  뒤로가기 (앱 내 내비게이션 + 시스템 back)
   * ============================================================ */
  function goBack() {
    if (modal.back) {
      if (modal.kind === 'pause') { togglePause(false); return true; }
      if (modal.kind === 'clear' || modal.kind === 'over' || modal.kind === 'ending') return true;  // 결과 모달은 뒤로가기로 닫지 않음
      closeModal(); return true;
    }
    if (state === 'play') { togglePause(true); return true; }
    if (state === 'stage') { showHangar(); return true; }
    if (state === 'hangar') { showTitle(); return true; }
    return false;
  }

  /* ============================================================
   *  이벤트 바인딩
   * ============================================================ */
  function bind() {
    el.btnStart.addEventListener('click', function () { SW.audio.init(); SW.audio.sfx('ui'); showHangar(); });
    el.btnRank.addEventListener('click', function () { SW.audio.sfx('ui'); openModal(rankHtml(), 'rank'); });
    el.btnHelp.addEventListener('click', function () { SW.audio.sfx('ui'); openModal(helpHtml(), 'help'); });
    el.btnStory.addEventListener('click', function () { SW.audio.onGesture(); SW.audio.sfx('ui'); openCinema(); });
    el.btnSfx.addEventListener('click', function () {
      SW.save.sfx = !SW.save.sfx; SW.writeSave(); applySfx(); updateTitleInfo(); SW.audio.sfx('ui');
    });
    el.btnBgm.addEventListener('click', function () {
      SW.save.bgm = !(SW.save.bgm !== false); SW.writeSave(); applySfx(); updateTitleInfo(); SW.audio.sfx('ui');
    });
    el.hgBack.addEventListener('click', function () { SW.audio.sfx('ui_back'); goBack(); });
    el.stBack.addEventListener('click', function () { SW.audio.sfx('ui_back'); goBack(); });
    el.btnHgNext.addEventListener('click', function () { showStageSelect(); });
    el.btnDeploy.addEventListener('click', function () { deploy(); });
    el.btnPause.addEventListener('click', function () { SW.audio.sfx('ui'); togglePause(); });
    el.btnUlt.addEventListener('click', function (e) {
      SW.audio.init(); SW.audio.resume();
      SW.game.tryUlt();
      try { e.currentTarget.blur(); } catch (er) { }
    });
    el.hgCards.addEventListener('click', function (e) {
      var c = e.target.closest ? e.target.closest('.ship-card') : null;
      if (c) selectShip(c.getAttribute('data-id'));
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
        if (state === 'play' && !modal.back) SW.game.tryUlt();
      } else if (code === 'Escape' || code === 'KeyP') {
        if (state === 'play') togglePause();
        else if (modal.back) goBack();
      }
    });
    window.addEventListener('keyup', function (e) { SW.input.keys[e.code] = false; });

    /* 브라우저/앱 뒤로가기 → 앱 내 뒤로가기 */
    try { history.replaceState({ skw: 0 }, ''); } catch (e) { }
    window.addEventListener('popstate', function () {
      var handled = goBack();
      if (handled) { try { history.pushState({ skw: 1 }, ''); } catch (e) { } }
    });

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
      ui.selShip = (SW.save.lastShip && SW.save.unlockedShips.indexOf(SW.save.lastShip) >= 0) ? SW.save.lastShip : 'arc';
      ui.selStage = (SW.save.lastStage != null && SW.save.lastStage >= 0 && SW.save.lastStage < 5 && SW.stageUnlocked(SW.save.lastStage)) ? SW.save.lastStage : 0;
      showTitle();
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
      var last = !!(G && G.stageIdx >= SW.STAGES.length - 1);
      SW.audio.playBgm(last ? 'final' : 'boss');
    },
    onBossStart: function (bd) { setTxt(el.hBossName, bd.name); },
    onBossPhase: function (b) { toast('PHASE 2 — ' + b.name + ' 격노'); }
  };

  /* ---- WebGL 컨텍스트 손실/복구 알림 (gfx3d → ui) ---- */
  SW.on3dLost = function () { toast('3D 그래픽 연결이 끊겨 2D 모드로 자동 전환했습니다', 3400); };
  SW.on3dRestored = function () { toast('3D 그래픽이 복구되었습니다', 2400); };

  /* ---- QA · 디버그 ---- */
  SW.ui.state = function () {
    return {
      ready: ui.ready, screen: state, modal: modal.kind, fps: ui.fps || 0, perf: ui.perf || null,
      view: {
        w: SW.view.w, h: SW.view.h, scale: +SW.view.scale.toFixed(3), playHalf: +SW.view.playHalf.toFixed(2),
        topU: +SW.view.topU.toFixed(2), botU: +SW.view.botU.toFixed(2), minY: +SW.view.minY.toFixed(2), maxY: +SW.view.maxY.toFixed(2)
      },
      g3: SW.g3.stats ? SW.g3.stats() : null,
      selShip: ui.selShip, selStage: ui.selStage,
      save: { best: SW.save.best, totalScore: SW.save.totalScore, unlockedShips: SW.save.unlockedShips.slice(), clearedStages: SW.save.clearedStages.slice(), runs: SW.save.runs, bgm: SW.save.bgm !== false, sfx: SW.save.sfx !== false, storySeen: (SW.save.storySeen || []).slice() },
      bgm: SW.audio.bgmState ? SW.audio.bgmState() : null,
      story: SW.ui.storyState ? SW.ui.storyState() : null,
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
  SW.ui.deploy = deploy;
  SW.ui.doDeploy = doDeploy;
  SW.ui.showTitle = showTitle;
  SW.ui.goBack = goBack;
  SW.ui.toast = toast;
  SW.ui.openCinema = openCinema;
  SW.ui.openStory = openStory;

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
