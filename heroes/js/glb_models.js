/* =====================================================================
 * HEROES 3D — GLB MODEL MANAGER (local .glb assets via THREE.GLTFLoader)
 *  - Loads programmatically built GLB models for 16 heroes · 5 enemies ·
 *    54 bosses · 6 Infinity Stones from ./assets/models/*.glb
 *  - Non-blocking background queue (setTimeout yielding, concurrency 2, fetch timeout)
 *  - Graceful failure isolation: a failed/timed-out model never blocks the game;
 *    Hero3D/Battle3D fall back to procedural rigs automatically.
 * ===================================================================== */
(function (global) {
  'use strict';
  const T = global.THREE;

  const MANIFEST = {
    heroes: ['mymanman', 'captain', 'thor', 'hulkman', 'doctorstrange', 'visionx', 'irondoom', 'mrfan', 'invwoman', 'torcho', 'thing', 'wolverine', 'cyclops', 'storm', 'jeangrey', 'spiderman', 'antman'],
    enemies: ['trooper', 'gunner', 'bulwark', 'drone', 'sorcerer'],
    stones: ['power', 'space', 'reality', 'time', 'mind', 'soul'],
    bosses: ['destroyer', 'mechaX', 'shadowKing', 'voidEmperor', 'dragonLord', 'titanBeast', 'ironGeneral', 'frostQueen', 'chaosMaster', 'darkKnight',
      'deathMachine', 'plasmaGiant', 'nightmare', 'galaxyDevourer', 'omegaZero', 'av_ultron', 'av_loki', 'av_hydra', 'av_ultron2', 'av_blackorder',
      'av_ronan', 'av_hela', 'av_glaive', 'av_proxima', 'av_thanos', 'av_mysterio', 'av_skrull', 'av_dormammu', 'av_obsidian', 'av_fleetadmiral',
      'av_omegamachine', 'av_galaxyjudge', 'av_stoneguard', 'av_thanos_final', 'f4_moleman', 'f4_annihilus', 'f4_superskrull', 'f4_silversurfer',
      'f4_galactus', 'xm_mystique', 'xm_sentinel', 'xm_juggernaut', 'xm_magneto', 'xm_apocalypse', 'final_doom', 'ultron', 'loki', 'blackorder',
      'thanos', 'thanos_final', 'final_threat', 'doom_prime', 'kang', 'celestial_omega']
  };

  const S = {
    base: './assets/models/', inited: false, queue: [], queued: {}, cache: {}, loading: {},
    listeners: [], concurrency: 2, active: 0, timeoutMs: 12000,
    stats: {
      requested: 0, loaded: 0, failed: 0, timedOut: 0, aborted: 0,
      byKind: { hero: 0, enemy: 0, boss: 0, stone: 0 }, errors: [], loader: (T && T.GLTFLoader) ? 'THREE.GLTFLoader' : 'none', lastLoadMs: 0
    }
  };

  function fileFor(kind, id) {
    const pre = kind === 'hero' ? 'hero_' : kind === 'enemy' ? 'enemy_' : kind === 'boss' ? 'boss_' : 'stone_';
    return pre + id + '.glb';
  }
  function keyOf(kind, id) { return kind + ':' + id; }

  function emitLoad(kind, id) {
    for (let i = 0; i < S.listeners.length; i++) { try { S.listeners[i](kind, id); } catch (e) {} }
  }

  function b64ToBuf(b64) {
    const bin = atob(b64); const len = bin.length; const u8 = new Uint8Array(len);
    for (let i = 0; i < len; i++) u8[i] = bin.charCodeAt(i);
    return u8.buffer;
  }

  function load(kind, id) {
    const key = keyOf(kind, id);
    if (S.cache[key]) return Promise.resolve(S.cache[key]);
    if (S.loading[key]) return S.loading[key];
    if (!T || !T.GLTFLoader) {
      S.stats.failed++;
      return Promise.reject(new Error('THREE.GLTFLoader unavailable'));
    }
    const fname = fileFor(kind, id);
    const url = S.base + fname;
    const forceFetch = (typeof location !== 'undefined' && /[?&]glb=fetch/.test(location.search || ''));
    const inline = (!forceFetch && global.GLB_INLINE && global.GLB_INLINE[fname]) || null;
    /* [v7.15 · P1 로딩 분할] 보스 GLB 인라인 번들(models_bosses.js)은 지연 로딩 — 첫 보스 요청 때 로더를 깨우고 다시 시도 */
    if (kind === 'boss' && !inline && !forceFetch && !S._lazyBossOff && typeof global.__heroesLoadBossModels === 'function') {
      const p0 = Promise.resolve().then(function () { return global.__heroesLoadBossModels(); }).then(function () {
        if (S.loading[key] === p0) delete S.loading[key];
        return load(kind, id);
      }, function (err) {
        S._lazyBossOff = true;            /* 번들 로드 실패 → 다음부터는 일반 경로(fetch 또는 실패) */
        if (S.loading[key] === p0) delete S.loading[key];
        return load(kind, id);
      });
      S.loading[key] = p0;
      return p0;
    }
    const t0 = (typeof performance !== 'undefined' ? performance.now() : Date.now());
    S.stats.requested++;
    const p = new Promise(function (resolve, reject) {
      let settled = false;
      let ctrl = null;
      let timer = null;
      function fail(err, timedOut) {
        if (settled) return;
        settled = true;
        if (timer) { clearTimeout(timer); timer = null; }
        S.stats.failed++;
        if (timedOut) S.stats.timedOut++;
        if (S.stats.errors.length < 12) S.stats.errors.push(fname + ': ' + String((err && err.message) || err).slice(0, 120));
        delete S.loading[key];
        reject(err || new Error('load failed'));
      }
      function parsed(gltf, source) {
        if (settled) return;
        settled = true;
        if (timer) { clearTimeout(timer); timer = null; }
        S.cache[key] = gltf;
        S.stats.loaded++;
        S.stats.byKind[kind] = (S.stats.byKind[kind] || 0) + 1;
        S.stats['source_' + source] = (S.stats['source_' + source] || 0) + 1;
        const t1 = (typeof performance !== 'undefined' ? performance.now() : Date.now());
        S.stats.lastLoadMs = Math.round((t1 - t0) * 10) / 10;
        delete S.loading[key];
        emitLoad(kind, id);
        resolve(gltf);
      }
      try {
        if (typeof AbortController !== 'undefined') ctrl = new AbortController();
        timer = setTimeout(function () {
          try { if (ctrl) ctrl.abort(); } catch (e) {}
          fail(new Error('timeout ' + S.timeoutMs + 'ms'), true);
        }, S.timeoutMs);
        if (inline) {
          // 오프라인/미니앱: JS 번들에 내장된 동일 GLB 바이트를 GLTFLoader.parse로 비동기 파싱 (메인스레드 블로킹 방지용 setTimeout 양보)
          setTimeout(function () {
            if (settled) return;
            try {
              const buf = b64ToBuf(inline);
              new T.GLTFLoader().parse(buf, url.slice(0, url.lastIndexOf('/') + 1), function (gltf) { parsed(gltf, 'inline'); }, function (err) { fail(err, false); });
            } catch (err) { fail(err, false); }
          }, 0);
        } else {
          // 실제 .glb 네트워크 로드 (GitHub Pages 등)
          fetch(url, ctrl ? { signal: ctrl.signal, credentials: 'same-origin' } : { credentials: 'same-origin' }).then(function (res) {
            if (!res.ok) throw new Error('HTTP ' + res.status + ' ' + url);
            return res.arrayBuffer();
          }).then(function (buf) {
            if (settled) return;
            try {
              new T.GLTFLoader().parse(buf, url.slice(0, url.lastIndexOf('/') + 1), function (gltf) { parsed(gltf, 'fetch'); }, function (err) { fail(err, false); });
            } catch (err) { fail(err, false); }
          }).catch(function (err) {
            if (err && err.name === 'AbortError') fail(err, true); else fail(err, false);
          });
        }
      } catch (err) { fail(err, false); }
    });
    S.loading[key] = p;
    return p;
  }

  function enqueue(kind, id, priority) {
    const key = keyOf(kind, id);
    if (S.cache[key] || S.queued[key] || S.loading[key]) return;
    S.queued[key] = 1;
    if (priority) S.queue.unshift({ kind: kind, id: id });
    else S.queue.push({ kind: kind, id: id });
    pump();
  }

  function pump() {
    if (S.active >= S.concurrency || !S.queue.length) return;
    const task = S.queue.shift();
    S.active++;
    const run = function () {
      const p = S.loading[keyOf(task.kind, task.id)] || load(task.kind, task.id);
      const done = function () {
        S.active = Math.max(0, S.active - 1);
        setTimeout(pump, 0);
      };
      p.then(done, done);
    };
    // yield to the main thread / UI between GLB parses (never block boot or battle)
    if (typeof global.requestIdleCallback === 'function') global.requestIdleCallback(run, { timeout: 900 });
    else setTimeout(run, 24);
  }

  function threeDAvailable() {
    try {
      if (typeof document === 'undefined') return false;
      const probe = document.createElement('canvas');
      const g = probe.getContext('webgl2') || probe.getContext('webgl') || probe.getContext('experimental-webgl');
      /* [v7.14] probe 컨텍스트 즉시 반납 — 상시 WebGL 컨텍스트 점유 제거 */
      if (g) { try { const lx = g.getExtension('WEBGL_lose_context'); if (lx) lx.loseContext(); } catch (e0) {} }
      return !!g;
    } catch (e) { return false; }
  }

  function init(base, opts) {
    if (S.inited) return S;
    S.inited = true;
    if (base) S.base = base;
    if (!T || !T.GLTFLoader) {
      S.stats.loader = 'none';
      S.stats.failed = S.stats.failed || 0;
      return S;
    }
    // [FREEZE FIX] 부팅 시 80개 GLB 를 전부 동기 파싱하던 것을 중단 — 4x CPU 스로틀에서도
    // 롱태스크 ~900ms(프레임 갭 0.5s+)가 부팅 직후 메인스레드를 막아 '먹통'을 유발했다.
    //  · 2D 폴백(WebGL 없음) 또는 3D 렌더 OFF 상태에서는 GLB 자체가 쓰이지 않으므로 프리로드 생략
    //  · 3D 사용 시에도 기본 플레이어블 영웅 7 + 일반 적 5(12개)만 유휴 시간 워밍업
    //  · 보스 54 · 스톤 6 · 추가 영웅 8 은 전투/미리보기에서 필요할 때 load() 로 온디맨드 로드
    const use3d = !(opts && opts.threeD === false);
    if (!use3d || !threeDAvailable()) {
      S.stats.preloadSkipped = true; S.stats.threeD = false;
      return S;
    }
    S.stats.threeD = true;
    MANIFEST.heroes.slice(0, 7).forEach(function (id) { enqueue('hero', id, true); });
    // [v5.0] PART 1 합류 영웅(울버린 · 쟈니 스톰 · 스파이더맨)은 부팅 시 바로 워밍업
    ['wolverine', 'torcho', 'spiderman'].forEach(function (id) { enqueue('hero', id, true); });
    MANIFEST.enemies.forEach(function (id) { enqueue('enemy', id, true); });
    S.queue.sort(function (a, b) {
      const pr = { hero: 0, enemy: 1, stone: 2, boss: 3 };
      return (pr[a.kind] || 9) - (pr[b.kind] || 9);
    });
    return S;
  }

  function has(kind, id) { return !!S.cache[keyOf(kind, id)]; }
  function get(kind, id) { return S.cache[keyOf(kind, id)] || null; }
  function clone(kind, id) {
    const g = S.cache[keyOf(kind, id)];
    if (!g || !g.scene) return null;
    const c = g.scene.clone(true);
    return c;
  }
  function onLoad(cb) { if (typeof cb === 'function') { S.listeners.push(cb); return cb; } return null; }
  function offLoad(cb) { const i = S.listeners.indexOf(cb); if (i >= 0) S.listeners.splice(i, 1); }

  function info() {
    const d = S.stats;
    return {
      inited: S.inited, base: S.base, loader: d.loader,
      requested: d.requested, loaded: d.loaded, failed: d.failed, timedOut: d.timedOut,
      queued: S.queue.length, pending: Object.keys(S.loading).length, active: S.active,
      byKind: JSON.parse(JSON.stringify(d.byKind)), cached: Object.keys(S.cache).length,
      errors: d.errors.slice(), lastLoadMs: d.lastLoadMs, source_inline: d.source_inline || 0, source_fetch: d.source_fetch || 0, inlineBundle: !!global.GLB_INLINE,
      threeD: d.threeD !== false, preloadSkipped: !!d.preloadSkipped,
      manifest: { heroes: MANIFEST.heroes.length, enemies: MANIFEST.enemies.length, bosses: MANIFEST.bosses.length, stones: MANIFEST.stones.length }
    };
  }

  global.GLBModels = {
    init: init, load: load, enqueue: enqueue, has: has, get: get, clone: clone, onLoad: onLoad, offLoad: offLoad,
    info: info, MANIFEST: MANIFEST, _state: S
  };
})(window);
