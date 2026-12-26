/* HEROES: SKY WAR — net.js : 멀티플레이어 확장 어댑터 (Google Play 출시 대비)
 *
 *   SW.net         ← 전송(transport) 어댑터 레지스트리. 지금은 오프라인 'local-preview' 만 연결돼 있고,
 *                    Google Play Games Services 실시간 멀티플레이(또는 WebSocket 릴레이) 어댑터를
 *                    SW.net.register('playgames', factory) → SW.net.use('playgames') 로 끼우면 바로 동작한다.
 *   SW.multiplayer ← 로비 상태 · 플레이어 슬롯(4) · 동기화 이벤트 · 상태 스냅샷 · 게임 루프 훅
 *
 *   transport 인터페이스(어댑터가 구현):
 *     { name, kind:'preview'|'realtime', connect(opts)→Promise<boolean>, disconnect(),
 *       send(event, payload), onMessage(fn), onStatus(fn), status()→{state,...} }
 *   동기화 이벤트(문자열 상수 SW.multiplayer.EV):
 *     lobby:join · lobby:leave · lobby:ready · lobby:mode · lobby:start
 *     sync:state(15Hz 스냅샷) · sync:input · sync:event(피격·필살기 등) · sync:score · net:ping
 */
(function () {
  'use strict';
  var SW = window.SW;

  /* ============================================================
   *  SW.net — 전송 어댑터
   * ============================================================ */
  var net = SW.net = {
    transports: {}, current: 'local-preview', tr: null,
    listeners: [], statusCb: [], outCount: 0, inCount: 0, lastError: ''
  };

  /* 오프라인 프리뷰 어댑터 — 네트워크 없이 자기 자신에게 루프백(이벤트 로그·로비 미리보기용) */
  function localPreviewFactory() {
    var st = { state: 'idle', msgCb: null, stCb: null };
    function emitStatus() { if (st.stCb) { try { st.stCb(net.status()); } catch (e) { } } }
    return {
      name: 'local-preview', kind: 'preview',
      connect: function () {
        st.state = 'connected'; emitStatus();
        return Promise.resolve(true);
      },
      disconnect: function () { st.state = 'idle'; emitStatus(); },
      send: function (event, payload) {
        /* 루프백: 자기 자신에게 전달(로비 미리보기·이벤트 로그 확인용) */
        st.state = 'connected';
        try { if (st.msgCb) st.msgCb({ from: 'self', event: event, data: payload || null, t: SW.now() }); } catch (e) { }
        return true;
      },
      onMessage: function (fn) { st.msgCb = fn; },
      onStatus: function (fn) { st.stCb = fn; },
      status: function () { return { transport: 'local-preview', kind: 'preview', state: st.state, connected: st.state === 'connected' }; }
    };
  }

  net.register = function (name, factory) {
    net.transports[name] = factory;
    return true;
  };
  net.register('local-preview', localPreviewFactory);

  net.use = function (name) {
    if (!net.transports[name]) { net.lastError = 'unknown transport: ' + name; return false; }
    if (net.tr && net.tr.disconnect) { try { net.tr.disconnect(); } catch (e) { } }
    net.current = name;
    net.tr = net.transports[name]();
    net.tr.onMessage(function (msg) {
      net.inCount++;
      for (var i = 0; i < net.listeners.length; i++) { try { net.listeners[i](msg); } catch (e) { } }
    });
    net.tr.onStatus(function (s) { for (var i = 0; i < net.statusCb.length; i++) { try { net.statusCb[i](s); } catch (e) { } } });
    return true;
  };
  net.connect = function (opts) {
    if (!net.tr) net.use(net.current);
    if (!net.tr) return Promise.resolve(false);
    try {
      var r = net.tr.connect(opts || {});
      if (r && typeof r.then === 'function') return r;
      return Promise.resolve(!!r);
    } catch (e) { net.lastError = String(e && e.message || e); return Promise.resolve(false); }
  };
  net.disconnect = function () { if (net.tr && net.tr.disconnect) { try { net.tr.disconnect(); } catch (e) { } } };
  net.send = function (event, payload) {
    if (!net.tr) return false;
    net.outCount++;
    try { return !!net.tr.send(event, payload); } catch (e) { net.lastError = String(e && e.message || e); return false; }
  };
  net.on = function (fn) { net.listeners.push(fn); return net.listeners.length; };
  net.onStatus = function (fn) { net.statusCb.push(fn); };
  net.status = function () {
    var s = net.tr && net.tr.status ? net.tr.status() : { transport: net.current, kind: 'none', state: 'idle', connected: false };
    s.out = net.outCount; s.in = net.inCount; s.lastError = net.lastError;
    s.registered = Object.keys(net.transports);
    return s;
  };

  /* ============================================================
   *  SW.multiplayer — 로비 · 슬롯 · 동기화 이벤트 · 훅
   * ============================================================ */
  var mp = SW.multiplayer = {
    SLOT_COUNT: 4,
    EV: {
      JOIN: 'lobby:join', LEAVE: 'lobby:leave', READY: 'lobby:ready', MODE: 'lobby:mode', START: 'lobby:start',
      SHIP: 'lobby:ship', STATE: 'sync:state', INPUT: 'sync:input', EVENT: 'sync:event', SCORE: 'sync:score', PING: 'net:ping'
    },
    lobby: { open: false, mode: 'coop', status: 'preview', code: 'SKW-LOCAL', host: 0, slots: [] },
    log: [], hooks: { onSlot: null, onStart: null, onRemoteEvent: null },
    lastSnapshot: null, syncT: 0, inited: false
  };

  function newSlot(i) {
    return { index: i, name: i === 0 ? '나 (로컬)' : ('플레이어 ' + (i + 1)), ship: i === 0 ? (SW.save && SW.save.lastShip) || 'arc' : '', ready: false, local: i === 0, joined: i === 0, team: i % 2 };
  }

  function resetLobby(mode) {
    mp.lobby = { open: true, mode: mode || 'coop', status: 'preview', code: 'SKW-LOCAL', host: 0, slots: [] };
    for (var i = 0; i < mp.SLOT_COUNT; i++) mp.lobby.slots.push(newSlot(i));
  }

  function pushLog(dir, event, data) {
    mp.log.push({ dir: dir, event: event, data: data || null, t: Math.round(SW.now()) });
    if (mp.log.length > 24) mp.log.shift();
  }

  mp.init = function () {
    if (mp.inited) return;
    mp.inited = true;
    net.on(function (msg) { mp.onMessage(msg); });
  };

  /* 로비 열기(미리보기) — 모달을 열 때 호출 */
  mp.openLobby = function (mode) {
    mp.init();
    if (!net.tr) net.use(net.current);
    resetLobby(mode);
    net.connect({ mode: mp.lobby.mode });
    send(mp.EV.JOIN, { slot: 0, name: mp.lobby.slots[0].name, ship: mp.lobby.slots[0].ship });
    return mp.lobby;
  };
  mp.closeLobby = function () {
    if (mp.lobby.open) net.send(mp.EV.LEAVE, { slot: 0 });
    mp.lobby.open = false;
  };

  function send(event, payload) {
    pushLog('out', event, payload);
    return net.send(event, payload);
  }

  mp.setMode = function (mode) {
    mp.lobby.mode = mode === 'versus' ? 'versus' : 'coop';
    send(mp.EV.MODE, { mode: mp.lobby.mode });
    return mp.lobby.mode;
  };
  mp.setReady = function (on) {
    var s = mp.lobby.slots[0]; if (!s) return false;
    s.ready = on != null ? !!on : !s.ready;
    send(mp.EV.READY, { slot: 0, ready: s.ready });
    return s.ready;
  };
  mp.setShip = function (shipId) {
    var s = mp.lobby.slots[0]; if (!s) return false;
    s.ship = shipId || 'arc';
    send(mp.EV.SHIP, { slot: 0, ship: s.ship });
    return s.ship;
  };
  /* 프리뷰: 빈 슬롯에 가상 참가자를 채워 로비 UI 훅을 시연 */
  mp.previewFill = function (n) {
    n = n == null ? 1 : n;
    for (var i = 1; i < mp.SLOT_COUNT && n > 0; i++) {
      if (!mp.lobby.slots[i].joined) {
        mp.lobby.slots[i].joined = true; mp.lobby.slots[i].name = '게스트 ' + (i + 1); mp.lobby.slots[i].ship = ['arc', 'aegis', 'storm'][i % 3]; mp.lobby.slots[i].ready = true;
        send(mp.EV.JOIN, { slot: i, name: mp.lobby.slots[i].name }); n--;
      }
    }
    return mp.lobby.slots;
  };
  mp.previewClear = function () {
    for (var i = 1; i < mp.SLOT_COUNT; i++) mp.lobby.slots[i] = newSlot(i);
    return mp.lobby.slots;
  };

  mp.onMessage = function (msg) {
    if (!msg || !msg.event) return;
    pushLog('in', msg.event, msg.data);
    var d = msg.data || {};
    if (msg.event === mp.EV.READY && d.slot != null && mp.lobby.slots[d.slot]) { mp.lobby.slots[d.slot].ready = !!d.ready; }
    else if (msg.event === mp.EV.MODE && d.mode) { mp.lobby.mode = d.mode; }
    else if (msg.event === mp.EV.JOIN && d.slot != null && mp.lobby.slots[d.slot]) { mp.lobby.slots[d.slot].joined = true; if (d.name) mp.lobby.slots[d.slot].name = d.name; }
    else if (msg.event === mp.EV.LEAVE && d.slot != null && d.slot > 0) { mp.lobby.slots[d.slot] = newSlot(d.slot); }
    else if (msg.event === mp.EV.SHIP && d.slot != null && mp.lobby.slots[d.slot]) { mp.lobby.slots[d.slot].ship = d.ship; }
    else if (msg.event === mp.EV.STATE && d.slot != null && d.slot > 0) { mp.lastSnapshot = d; }
    if (mp.hooks.onSlot) { try { mp.hooks.onSlot(mp.lobby.slots.slice()); } catch (e) { } }
    if (mp.hooks.onRemoteEvent) { try { mp.hooks.onRemoteEvent(msg.event, d); } catch (e) { } }
  };

  /* Google Play Games Services 등 실제 어댑터 연결 지점.
     transport 예: { name:'playgames', kind:'realtime', connect, disconnect, send, onMessage, onStatus, status } */
  mp.attachTransport = function (name, factory) {
    net.register(name, factory);
    net.use(name);
    if (net.tr) net.tr.onMessage(function (msg) { mp.onMessage(msg); });
    mp.lobby.status = 'realtime';
    return net.status();
  };

  /* 게임 루프 훅: 실제(realtime) 전송이 붙었을 때만 15Hz로 상태 스냅샷 전송. 프리뷰에서는 비용 0 */
  mp.syncFrame = function (G, dt) {
    if (!mp.lobby.open) return;
    var s = net.status();
    if (s.kind !== 'realtime' || !s.connected) return;
    mp.syncT -= dt;
    if (mp.syncT > 0) return;
    mp.syncT = 1 / 15;
    var p = G.player;
    var snap = {
      slot: 0, stageIdx: G.stageIdx, t: +G.time.toFixed(2),
      x: +p.x.toFixed(2), y: +p.y.toFixed(2), hp: Math.round(p.hp), hpMax: p.maxHp,
      shield: p.shield, score: G.score, ult: Math.round(p.ult), bank: +p.bank.toFixed(2),
      alive: !!p.alive, kills: G.kills, bossHp: G.boss ? Math.round(G.boss.hp) : -1
    };
    send(mp.EV.STATE, snap);
  };
  /* 외부(픽업됨) 원격 상태를 그대로 그리는 자리 — 추후 원격 기체 렌더 훅이 읽는다 */
  mp.remotePlayers = function () { return mp.lastSnapshot ? [mp.lastSnapshot] : []; };

  mp.state = function () {
    var ns = net.status();
    return {
      transport: ns.transport, kind: ns.kind, connected: !!ns.connected, registered: ns.registered,
      open: mp.lobby.open, mode: mp.lobby.mode, code: mp.lobby.code,
      slots: mp.lobby.slots.map(function (s) { return { index: s.index, name: s.name, joined: !!s.joined, ready: !!s.ready, ship: s.ship, local: !!s.local }; }),
      logCount: mp.log.length, log: mp.log.slice(-6),
      out: ns.out, in: ns.in
    };
  };

  /* 부팅 시 기본 어댑터(local-preview) 준비 */
  mp.init();
})();
