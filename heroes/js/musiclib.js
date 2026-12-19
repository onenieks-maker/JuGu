/* =====================================================================
 * HEROES: RISE OF LEGENDS — MUSIC LIBRARY (IndexedDB · Suno AI 음원 등록)
 * 사용자가 직접 만든 .mp3 / .wav 파일을 IndexedDB에 저장·관리.
 * IndexedDB 미지원 시 메모리 보관(세션 한정)으로 폴백.
 * ===================================================================== */
(function (global) {
  'use strict';

  const DB_NAME = 'heroes_rise_music_db';
  const DB_VER = 1;
  const STORE = 'tracks';
  const ACCEPT_RE = /\.(mp3|wav)$/i;
  const ACCEPT_TYPES = ['audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/x-wav', 'audio/wave', 'audio/vnd.wave'];
  const MAX_SIZE = 20 * 1024 * 1024; // 20MB per file

  const mem = [];          // fallback / cached metadata
  const urls = {};         // id -> objectURL
  const blobs = {};        // id -> blob (fallback용)
  let dbPromise = null;

  function open() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(function (resolve) {
      if (!global.indexedDB) { resolve(null); return; }
      try {
        const req = global.indexedDB.open(DB_NAME, DB_VER);
        req.onupgradeneeded = function () {
          const db = req.result;
          if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'id' });
        };
        req.onsuccess = function () { resolve(req.result); };
        req.onerror = function () { resolve(null); };
        req.onblocked = function () { resolve(null); };
      } catch (e) { resolve(null); }
    });
    return dbPromise;
  }

  function tx(db, mode) { return db.transaction(STORE, mode).objectStore(STORE); }

  function list() {
    return open().then(function (db) {
      if (!db) return mem.slice().sort(function (a, b) { return b.createdAt - a.createdAt; });
      return new Promise(function (resolve) {
        try {
          const out = [];
          const req = tx(db, 'readonly').openCursor();
          req.onsuccess = function () {
            const cur = req.result;
            if (cur) {
              const v = cur.value;
              out.push({ id: v.id, name: v.name, category: v.category, size: v.size, type: v.type, createdAt: v.createdAt });
              cur.continue();
            } else {
              out.sort(function (a, b) { return b.createdAt - a.createdAt; });
              resolve(out);
            }
          };
          req.onerror = function () { resolve([]); };
        } catch (e) { resolve([]); }
      });
    });
  }

  function add(file, category, name) {
    return new Promise(function (resolve) {
      if (!file) { resolve({ ok: false, msg: '파일이 없습니다.' }); return; }
      const fname = (name || file.name || 'track').trim();
      const okType = (file.type && ACCEPT_TYPES.indexOf(file.type) >= 0) || ACCEPT_RE.test(file.name || '');
      if (!okType) { resolve({ ok: false, msg: '.mp3 또는 .wav 파일만 등록할 수 있습니다.' }); return; }
      if (file.size > MAX_SIZE) { resolve({ ok: false, msg: '파일이 너무 큽니다 (최대 20MB).' }); return; }
      const rec = {
        id: 'u' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36),
        name: fname.replace(/\.(mp3|wav)$/i, ''), category: category || 'battle', type: file.type || (/\.wav$/i.test(file.name || '') ? 'audio/wav' : 'audio/mpeg'),
        size: file.size, createdAt: Date.now(), blob: file
      };
      blobs[rec.id] = file;
      open().then(function (db) {
        if (!db) {
          mem.unshift({ id: rec.id, name: rec.name, category: rec.category, size: rec.size, type: rec.type, createdAt: rec.createdAt });
          resolve({ ok: true, item: rec, memory: true });
          return;
        }
        try {
          const t = db.transaction(STORE, 'readwrite');
          t.objectStore(STORE).put(rec);
          t.oncomplete = function () { resolve({ ok: true, item: { id: rec.id, name: rec.name, category: rec.category, size: rec.size, type: rec.type, createdAt: rec.createdAt } }); };
          t.onerror = function () { mem.unshift({ id: rec.id, name: rec.name, category: rec.category, size: rec.size, type: rec.type, createdAt: rec.createdAt }); resolve({ ok: true, item: rec, memory: true }); };
        } catch (e) { resolve({ ok: false, msg: '저장에 실패했습니다.' }); }
      });
    });
  }

  function remove(id) {
    return open().then(function (db) {
      if (urls[id]) { try { URL.revokeObjectURL(urls[id]); } catch (e) {} delete urls[id]; }
      delete blobs[id];
      for (let i = mem.length - 1; i >= 0; i--) if (mem[i].id === id) mem.splice(i, 1);
      if (!db) return true;
      return new Promise(function (resolve) {
        try {
          const t = db.transaction(STORE, 'readwrite'); t.objectStore(STORE).delete(id);
          t.oncomplete = function () { resolve(true); }; t.onerror = function () { resolve(false); };
        } catch (e) { resolve(false); }
      });
    });
  }

  function getRecord(id) {
    if (blobs[id]) return Promise.resolve({ id: id, blob: blobs[id] });
    return open().then(function (db) {
      if (!db) return null;
      return new Promise(function (resolve) {
        try {
          const req = tx(db, 'readonly').get(id);
          req.onsuccess = function () { resolve(req.result || null); };
          req.onerror = function () { resolve(null); };
        } catch (e) { resolve(null); }
      });
    });
  }

  function getBlob(id) {
    return getRecord(id).then(function (rec) { return rec ? rec.blob : null; });
  }

  function getUrl(id) {
    if (urls[id]) return Promise.resolve(urls[id]);
    return getBlob(id).then(function (b) {
      if (!b) return null;
      try { urls[id] = URL.createObjectURL(b); return urls[id]; } catch (e) { return null; }
    });
  }

  global.MusicLib = {
    list: list, add: add, remove: remove, getBlob: getBlob, getUrl: getUrl,
    ACCEPT: '.mp3,.wav,audio/mpeg,audio/wav', MAX_SIZE: MAX_SIZE
  };
})(window);
