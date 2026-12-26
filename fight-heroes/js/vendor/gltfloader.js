/* HEROES bundle: gltfloader.js + gltfloader_full.js + gsap.min.js (concatenated, order preserved) */
/* =====================================================================
 * HEROES 3D — LIGHTWEIGHT LOCAL GLTFLoader (GLB 2.0 reader for THREE r160 global build)
 *  - Parses binary .glb (JSON + BIN chunks) → THREE.Group / Mesh / MeshStandardMaterial
 *  - Supports PBR metallicRoughness, emissiveFactor, KHR_materials_emissive_strength,
 *    alpha BLEND, node TRS hierarchy, indexed primitives, accessors of common types
 *  - No external CDN / no ES module import: exposes THREE.GLTFLoader for offline mini-app use
 * ===================================================================== */
(function (global) {
  'use strict';
  const T = global.THREE;
  if (!T) { global.GLTFLoader = null; return; }

  const COMP = {
    5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array
  };
  const NCOMP = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16 };
  const ATTR = { POSITION: 'position', NORMAL: 'normal', TEXCOORD_0: 'uv', TEXCOORD_1: 'uv1', COLOR_0: 'color', TANGENT: 'tangent', JOINTS_0: 'skinIndex', WEIGHTS_0: 'skinWeight' };

  function readAccessor(gltf, buffers, idx) {
    const acc = gltf.accessors[idx];
    if (!acc) throw new Error('GLTFLoader: missing accessor ' + idx);
    const Ctor = COMP[acc.componentType];
    if (!Ctor) throw new Error('GLTFLoader: unsupported componentType ' + acc.componentType);
    const n = NCOMP[acc.type] || 1;
    const count = acc.count * n;
    const bv = acc.bufferView != null ? gltf.bufferViews[acc.bufferView] : null;
    if (!bv) return new Ctor(count);
    const buf = buffers[bv.buffer];
    const start = (bv.byteOffset || 0) + (acc.byteOffset || 0);
    const elemBytes = Ctor.BYTES_PER_ELEMENT;
    const stride = bv.byteStride || 0;
    const tight = n * elemBytes;
    if (!stride || stride === tight) {
      if (start % elemBytes === 0) {
        // copy into a standalone typed array (decouples from the big GLB ArrayBuffer → GC friendly)
        return new Ctor(buf.slice(start, start + count * elemBytes));
      }
      const ab = buf.slice(start, start + count * elemBytes);
      return new Ctor(ab);
    }
    const out = new Ctor(count);
    const dv = new DataView(buf);
    for (let i = 0; i < acc.count; i++) {
      const base = start + i * stride;
      for (let c = 0; c < n; c++) {
        const off = base + c * elemBytes;
        if (acc.componentType === 5126) out[i * n + c] = dv.getFloat32(off, true);
        else if (acc.componentType === 5123) out[i * n + c] = dv.getUint16(off, true);
        else if (acc.componentType === 5125) out[i * n + c] = dv.getUint32(off, true);
        else if (acc.componentType === 5121) out[i * n + c] = dv.getUint8(off);
        else if (acc.componentType === 5122) out[i * n + c] = dv.getInt16(off, true);
        else if (acc.componentType === 5120) out[i * n + c] = dv.getInt8(off);
      }
    }
    return out;
  }

  function buildMaterial(m) {
    m = m || {};
    const md = m.pbrMetallicRoughness || {};
    const c = md.baseColorFactor || [1, 1, 1, 1];
    const op = c.length > 3 ? c[3] : 1;
    const transparent = m.alphaMode === 'BLEND' || op < 0.999;
    const mat = new T.MeshStandardMaterial({
      color: new T.Color().setRGB(c[0], c[1], c[2]),
      metalness: md.metallicFactor != null ? md.metallicFactor : 1.0,
      roughness: md.roughnessFactor != null ? md.roughnessFactor : 1.0,
      transparent: transparent,
      opacity: op,
      side: m.doubleSided ? T.DoubleSide : T.FrontSide,
      depthWrite: !transparent
    });
    mat.name = m.name || '';
    const ef = m.emissiveFactor;
    if (ef && (ef[0] || ef[1] || ef[2])) {
      mat.emissive = new T.Color().setRGB(ef[0], ef[1], ef[2]);
      const ext = m.extensions && m.extensions.KHR_materials_emissive_strength;
      mat.emissiveIntensity = (ext && ext.emissiveStrength != null) ? ext.emissiveStrength : 1.0;
    } else {
      mat.emissiveIntensity = 0;
    }
    if (m.name) mat.name = m.name;
    return mat;
  }

  function parseGLB(data) {
    if (!(data instanceof ArrayBuffer)) throw new Error('GLTFLoader: expected ArrayBuffer');
    const dv = new DataView(data);
    if (dv.getUint32(0, true) !== 0x46546C67) throw new Error('GLTFLoader: not a GLB file');
    const version = dv.getUint32(4, true);
    if (version !== 2) throw new Error('GLTFLoader: unsupported glTF version ' + version);
    const total = dv.getUint32(8, true);
    let off = 12, json = null, bin = null;
    while (off + 8 <= total && off + 8 <= data.byteLength) {
      const len = dv.getUint32(off, true);
      const type = dv.getUint32(off + 4, true);
      const start = off + 8;
      if (type === 0x4E4F534A) {
        json = JSON.parse(new TextDecoder('utf-8').decode(new Uint8Array(data, start, len)));
      } else if (type === 0x004E4942) {
        bin = data.slice(start, start + len);
      }
      off = start + len + ((4 - (len % 4)) % 4);
    }
    if (!json) throw new Error('GLTFLoader: missing JSON chunk');
    return { json: json, bin: bin };
  }

  function decodeDataUri(uri) {
    const i = String(uri).indexOf(',');
    const b64 = uri.slice(i + 1);
    const raw = atob(b64);
    const out = new Uint8Array(raw.length);
    for (let k = 0; k < raw.length; k++) out[k] = raw.charCodeAt(k);
    return out.buffer;
  }

  function GLTFLoader() {
    this.manager = null;
    this.crossOrigin = 'anonymous';
  }

  GLTFLoader.prototype.load = function (url, onLoad, onProgress, onError) {
    const self = this;
    try {
      fetch(url, { credentials: 'same-origin' }).then(function (res) {
        if (!res.ok) throw new Error('GLTFLoader HTTP ' + res.status + ' :: ' + url);
        return res.arrayBuffer();
      }).then(function (buf) {
        const base = url.slice(0, url.lastIndexOf('/') + 1);
        self.parse(buf, base, onLoad, onError);
      }).catch(function (err) {
        if (typeof onError === 'function') { try { onError(err); } catch (e) {} }
      });
    } catch (err) {
      if (typeof onError === 'function') { try { onError(err); } catch (e) {} }
    }
  };

  GLTFLoader.prototype.parse = function (data, path, onLoad, onError) {
    try {
      let json, bin = null;
      if (data instanceof ArrayBuffer) {
        const r = parseGLB(data);
        json = r.json; bin = r.bin;
      } else if (typeof data === 'string') {
        json = JSON.parse(data);
      } else if (data && data.json) {
        json = data.json; bin = data.bin || null;
      } else {
        throw new Error('GLTFLoader: unsupported input');
      }
      const buffers = [];
      const jbufs = json.buffers || [];
      for (let i = 0; i < jbufs.length; i++) {
        const b = jbufs[i];
        if (b.uri == null) buffers.push(bin || new ArrayBuffer(0));
        else if (String(b.uri).indexOf('data:') === 0) buffers.push(decodeDataUri(b.uri));
        else throw new Error('GLTFLoader: external buffer unsupported in offline mode');
      }
      const materials = (json.materials || []).map(buildMaterial);
      const geoCache = {};
      function geometryFor(meshIdx, primIdx, prim) {
        const key = meshIdx + ':' + primIdx;
        if (geoCache[key]) return geoCache[key];
        const geo = new T.BufferGeometry();
        const attrs = prim.attributes || {};
        for (const name in attrs) {
          if (!ATTR[name]) continue;
          const arr = readAccessor(json, buffers, attrs[name]);
          const acc = json.accessors[attrs[name]];
          const n = NCOMP[acc.type] || 1;
          geo.setAttribute(ATTR[name], new T.BufferAttribute(arr, n));
        }
        if (prim.indices != null) {
          const ia = readAccessor(json, buffers, prim.indices);
          geo.setIndex(new T.BufferAttribute(ia, 1));
        }
        if (!geo.getAttribute('normal')) { try { geo.computeVertexNormals(); } catch (e) {} }
        geo.computeBoundingSphere();
        geo.computeBoundingBox();
        geo.name = (json.meshes[meshIdx] && json.meshes[meshIdx].name) || ('geo' + meshIdx);
        geoCache[key] = geo;
        return geo;
      }
      const meshCache = {};
      function buildMeshObject(meshIdx) {
        const mesh = json.meshes[meshIdx];
        const prims = (mesh && mesh.primitives) || [];
        if (prims.length === 1) {
          const p = prims[0];
          const geo = geometryFor(meshIdx, 0, p);
          const mat = materials[p.material] || new T.MeshStandardMaterial({ color: 0x888888 });
          const m = new T.Mesh(geo, mat);
          m.name = mesh.name || ('mesh' + meshIdx);
          m.castShadow = true; m.receiveShadow = true;
          return m;
        }
        const g = new T.Group();
        g.name = (mesh && mesh.name) || ('mesh' + meshIdx);
        for (let i = 0; i < prims.length; i++) {
          const p = prims[i];
          const mm = new T.Mesh(geometryFor(meshIdx, i, p), materials[p.material] || new T.MeshStandardMaterial({ color: 0x888888 }));
          mm.name = (mesh && mesh.name || 'mesh') + '_' + i;
          mm.castShadow = true; mm.receiveShadow = true;
          g.add(mm);
        }
        return g;
      }
      const nodesJson = json.nodes || [];
      function buildNode(i) {
        const n = nodesJson[i] || {};
        let obj;
        if (n.mesh != null) {
          obj = buildMeshObject(n.mesh);
          if (n.name) obj.name = n.name;
        } else {
          obj = new T.Group();
          obj.name = n.name || ('node' + i);
        }
        if (n.matrix) {
          const m = new T.Matrix4().fromArray(n.matrix);
          m.decompose(obj.position, obj.quaternion, obj.scale);
        } else {
          if (n.translation) obj.position.fromArray(n.translation);
          if (n.rotation) obj.quaternion.fromArray(n.rotation);
          if (n.scale) obj.scale.fromArray(n.scale);
        }
        if (n.children) for (let k = 0; k < n.children.length; k++) obj.add(buildNode(n.children[k]));
        return obj;
      }
      const sceneJson = (json.scenes && json.scenes[json.scene || 0]) || { nodes: [] };
      const scene = new T.Group();
      scene.name = sceneJson.name || 'Scene';
      (sceneJson.nodes || []).forEach(function (ni) { scene.add(buildNode(ni)); });
      scene.updateMatrixWorld(true);
      const result = {
        scene: scene, scenes: [scene], animations: [], cameras: [], asset: json.asset || {},
        parser: { json: json, materials: materials, geometries: geoCache }
      };
      if (typeof onLoad === 'function') onLoad(result);
    } catch (err) {
      if (typeof onError === 'function') { try { onError(err); } catch (e) {} }
    }
  };

  GLTFLoader.prototype.setPath = function () { return this; };
  GLTFLoader.prototype.setResourcePath = function () { return this; };

  global.THREE.GLTFLoader = GLTFLoader;
  global.GLTFLoader = GLTFLoader;
})(window);
