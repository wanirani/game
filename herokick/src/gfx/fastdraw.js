// src/gfx/fastdraw.js — 이미 그려 본 물체를 다시 그리는 짧은 길 (ARCHITECTURE 17.7절). 담당 gfx-core.
//# allFunctionsCalledOnLoad
// three 의 renderBufferDirect 는 그릴 때마다 셰이더의 열쇠 스무 가지를 다시 맞춰 보고, 재질의 값을 모두 베껴 이름으로 찾아 올린다. 그리기 하나에 주 스레드 25 µs, 그 절반이 이 셈이다.
// 여기서는 한 번 그린 물체 · 재질마다 쪽지(Note)를 적어 둔다: 어느 셰이더, 어느 꼭짓점 묶음(VAO), 어느 칸에 어느 값. 다음부터는 쪽지대로 값만 견줘 보낸다.
// 칩이 받는 것은 three 의 길과 같다 (그리기마다 셰이더 · 값 · 그림 · 꼭짓점 · 섞기를 모두 견줘 확인했다: spd8 의 GL 견줌).
// 쪽지와 다른 것이 하나라도 있으면(재질의 version, 바뀐 그림, 새 도형, 다른 표적 …) 그 그림은 three 의 길로 그리고 쪽지를 다시 적는다. 모르는 재질은 언제나 three 의 길이다.
// stage.render 안에서만 산다 (begin … end). 그 밖의 그리기(초상 · 몸풀기)는 손대지 않는다.

import * as THREE from './three.js';

const ARRAYS = { 0x1406: 1, 0x8b50: 2, 0x8b51: 3, 0x8b52: 4, 0x8b5c: 16 };       // 배열 값의 한 칸에 든 수 (FLOAT · VEC2 · VEC3 · VEC4 · MAT4)
const T2D = 0x8b5e, T2DA = 0x8dc1;                                               // SAMPLER_2D · SAMPLER_2D_ARRAY
const LIGHTS = new Set(['ambientLightColor', 'lightProbe', 'directionalLights', 'directionalLightShadows', 'hemisphereLights']);
const FOG = new Set(['fogColor', 'fogNear', 'fogFar']);
const PER_DRAW = new Set(['projectionMatrix', 'viewMatrix', 'cameraPosition', 'isOrthographic', 'modelViewMatrix', 'normalMatrix', 'modelMatrix', 'receiveShadow', 'toneMappingExposure', 'center', 'directionalShadowMap', 'bindMatrix', 'bindMatrixInverse', 'boneTexture']);
const LIB = new Set(Object.values(THREE.UniformsLib).flatMap((g) => Object.keys(g)).concat(Object.values(THREE.ShaderLib).flatMap((s) => Object.keys(s.uniforms))));
const LIGHT_LISTS = ['directionalLights', 'directionalLightShadows', 'directionalShadowMatrix', 'hemisphereLights', 'pointLights', 'spotLights', 'rectAreaLights', 'spotLightMatrix', 'pointShadowMatrix'];
// 재질의 칸에서 바로 오는 값
const OWN = { diffuse: 1, opacity: 2, emissive: 3, metalness: 4, roughness: 5, alphaTest: 6, rotation: 7, normalScale: 8, emissiveMapTransform: 10, mapTransform: 9, normalMapTransform: 11, alphaMapTransform: 12, roughnessMapTransform: 13, metalnessMapTransform: 14 };
// 그 값이 든 재질의 칸 이름 (번호 차례). 이름을 바꿔 가며 한 자리에서 읽는다: 자리마다 재질의 꼴이 갈리면 V8 이 draw 를 0.3초마다 다시 옮긴다
const CELL = ['', 'color', 'opacity', 'emissive', 'metalness', 'roughness', 'alphaTest', 'rotation', 'normalScale', 'map', 'emissiveMap', 'normalMap', 'alphaMap', 'roughnessMap', 'metalnessMap'];
const INTENSITY = 'emissiveIntensity';
const MAPS = { map: 1, emissiveMap: 1, normalMap: 1, alphaMap: 1, roughnessMap: 1, metalnessMap: 1 };
const SHY = 12;                                    // 이만큼 이어서 쪽지가 틀리면 그 물체는 늘 three 의 길로

const glow = new THREE.Color(), eye = new THREE.Vector3();

/** 셰이더 하나: 마지막으로 누구의 값이 들어 있나 */
class Prog { constructor(p) { this.program = p; this.gl = p.program; this.owner = null; this.cam = null; this.at = -1; const m = p.getUniforms().map; this.P = m.projectionMatrix || null; this.V = m.viewMatrix || null; this.eye = m.cameraPosition || null; this.flat = m.isOrthographic || null; } }
/** 값 한 칸. k: 0 = 재질의 uniforms 에 든 것, 그 밖은 OWN 의 번호 */
class Value { constructor(u, k, h) { this.u = u; this.k = k; this.h = h; this.cell = CELL[k]; this.n = 0; this.copy = null; this.from = null; this.what = 0; } }
/** 그림 한 칸. from: 0 재질의 칸(name) · 1 uniforms 의 값 · 2 그 배열의 i 번째 · 3 물체의 뼈대. raw = 바뀌면 여기서 바로 올리는 것 (실수 네 칸짜리 자료 그림: 뼈) */
class Pic {
  constructor(from, type, slot, h, name, i, t, props) { this.from = from; this.type = type; this.slot = slot; this.h = h; this.name = name; this.i = i; this.t = t; this.props = props; this.raw = t !== null && plain(t); this.w = this.raw ? t.image.width : 0; this.tall = this.raw ? t.image.height : 0; }
}
const plain = (t) => t.isDataTexture === true && t.type === THREE.FloatType && t.format === THREE.RGBAFormat && t.generateMipmaps === false && t.mipmaps.length === 0 && t.internalFormat === null && t.colorSpace === THREE.NoColorSpace && t.isRenderTargetTexture === false && !t.onUpdate;

export function fastDraw(renderer) {
  const gl = renderer.getContext(), slow = renderer.renderBufferDirect, bind = gl.bindVertexArray, TEX = gl.TEXTURE0;
  let state = renderer.state, props = renderer.properties, info = renderer.info;
  const unbind = gl.deleteVertexArray;
  let vao = null, theirs = null;                   // 지금 걸린 꼭짓점 묶음 · three 가 걸렸다고 믿는 것
  let live = false, strayed = false, turn = 0, epoch = 0, lit = -1, world = null, tape = null, last = null, slot = null;
  let map0 = null, cast0 = null, fog0 = null;
  const progs = new Map();
  const drop = () => { epoch += 1; };
  gl.bindVertexArray = (v) => { theirs = v; if (vao !== v) { vao = v; bind.call(gl, v); } };
  gl.deleteVertexArray = (v) => { if (vao === v) vao = null; if (theirs === v) theirs = null; unbind.call(gl, v); };      // 걸린 채로 지우면 칩은 빈 것으로 돌아간다
  const listen = () => { const f = state.bindTexture; state.bindTexture = (type, tex, at) => { if (tape !== null) tape.push(type, tex, at); f(type, tex, at); }; };
  listen();

  /** three 의 길로 돌아가기 전에: three 가 아는 모습으로 (VAO · 셰이더) */
  function home() { strayed = false; last = null; if (vao !== theirs) { vao = theirs; bind.call(gl, theirs); } state.useProgram(null); }

  /** three 의 길로 그렸다: 그 셰이더에 든 값은 이제 누구의 것인지 모른다 */
  function stale(material) { const p = props.get(material).currentProgram; if (p) { const g = progs.get(p); if (g !== undefined) { g.owner = null; g.cam = null; } } }

  function progOf(p) { let g = progs.get(p); if (g === undefined || g.gl !== p.program) { g = new Prog(p); progs.set(p, g); } return g; }

  /** 배열 값: 앞에 올린 것과 같으면 보내지 않는다 (three 는 늘 보낸다) */
  function sendList(v, mine) {
    const a = v.h.value;
    if (v.from !== a) { v.from = a; v.what = typeof a[0] === 'number' ? 1 : v.n === 16 && a[0] && a[0].elements ? 2 : 0; }
    if (v.what === 1) sendNumbers(v, a, mine); else if (v.what === 2) sendMatrices(v, a, mine); else v.u.setValue(gl, a, null);
  }
  function sendMatrices(v, a, mine) {
    const u = v.u, c = v.copy || (v.copy = new Float32Array(16 * u.size));
    let same = mine;
    for (let i = 0; i < u.size; i++) { const e = a[i].elements; for (let j = 0; j < 16; j++) { const k = i * 16 + j, was = c[k]; c[k] = e[j]; if (was !== c[k]) same = false; } }
    if (!same) gl.uniformMatrix4fv(u.addr, false, c);
  }
  function sendNumbers(v, a, mine) {
    let c = v.copy, same = mine;
    if (c === null || c.length !== a.length) { c = v.copy = new Float32Array(a.length); same = false; }
    for (let i = 0; i < a.length; i++) { const was = c[i]; c[i] = a[i]; if (was !== c[i]) same = false; }
    if (!same) v.u.setValue(gl, a, null);
  }

  /** 자료 그림(뼈)을 올린다: three 의 uploadTexture 가 이 그림에 하는 것과 같다 */
  function send(q) {
    const t = q.t, m = t.image;
    state.activeTexture(q.slot);
    state.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, t.flipY); state.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, t.premultiplyAlpha); state.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); state.pixelStorei(gl.UNPACK_ALIGNMENT, t.unpackAlignment);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, m.width, m.height, gl.RGBA, gl.FLOAT, m.data);
    props.get(t.source).__version = t.source.version; q.props.__version = t.version;
  }

  function sendMap(u, m) { if (m.matrixAutoUpdate === true) m.updateMatrix(); u.setValue(gl, m.matrix, null); }

  class Note {
    constructor(material, geometry) {
      this.material = material; this.geometry = geometry; this.version = -1; this.epoch = -1; this.off = false; this.miss = 0;
      this.props = null; this.prog = null; this.program = null; this.screen = false; this.vao = null; this.names = null; this.attrs = null; this.index = null; this.indexVersion = 0; this.type = 0; this.bytes = 0; this.mode = 0; this.line = 0;
      this.values = null; this.pics = null; this.lights = null; this.lightsAt = -1; this.fog = null; this.shadowPics = null; this.lists = null;
      this.MV = null; this.N = null; this.M = null; this.recv = null; this.expo = null; this.center = null; this.bind = null; this.bindInv = null; this.own = false;
    }

    /** 방금 three 의 길로 그린 것을 적는다. tape = 그 그리기가 건 그림들 */
    write(object, geometry, material, target) {
      const mp = props.get(material), p = mp.currentProgram;
      this.version = material.version; this.geometry = geometry; this.screen = target === null; this.epoch = epoch; this.miss = 0;
      const A = geometry.attributes, index = geometry.index;
      if (!p || !mp.uniforms || !mp.uniformsList || theirs === null || material.wireframe === true || mp.envMap || (mp.fog && !mp.fog.isFog) || (material.fog === true && target === null)) return this.quit();
      if (geometry.morphAttributes.position || geometry.morphAttributes.normal || geometry.morphAttributes.color || object.isBatchedMesh || (object.isInstancedMesh && object.morphTexture)) return this.quit();
      if (material.uniformsGroups && material.uniformsGroups.length) return this.quit();
      if (!object.isMesh && !object.isLine && !object.isPoints && !object.isSprite) return this.quit();
      if (material.isPointsMaterial || material.isLineDashedMaterial || material.isMeshPhysicalMaterial || material.isMeshPhongMaterial || material.isMeshToonMaterial || material.isShadowMaterial || material.isMeshDistanceMaterial || material.isMeshNormalMaterial || material.isMeshMatcapMaterial) return this.quit();
      const free = material.isShaderMaterial === true, U = p.getUniforms(), list = mp.uniformsList, at = new Map();
      for (let i = 0; i < tape.length; i += 3) at.set(tape[i + 2] - TEX, i);
      const listed = new Set();
      this.values = []; this.lists = []; this.pics = []; this.lights = []; this.fog = []; this.shadowPics = [];
      for (const u of list) {
        const id = u.id, h = mp.uniforms[id];
        listed.add(id);
        if (u.seq !== undefined) { if (free || !LIGHTS.has(id)) return this.quit(); this.lights.push(new Value(u, 0, h)); continue; }
        const lib = !free && LIB.has(id);
        if (u.type === T2D || u.type === T2DA) {
          const mine = lib && id !== 'dfgLUT', many = u.size !== undefined;
          if (mine && (many || !MAPS[id])) return this.quit();
          for (let i = 0; i < (many ? h.value.length : 1); i++) if (!this.pic(mine ? 0 : many ? 2 : 1, u, i, at, h, id, (mine ? material[id] : many ? h.value[i] : h.value) || null)) return this.quit();
          continue;
        }
        if (u.size !== undefined) { const n = ARRAYS[u.type]; if (n === undefined || (lib && id !== 'directionalShadowMatrix')) { if (!(lib && LIGHTS.has(id))) return this.quit(); } const v = new Value(u, 0, h); v.n = n || 0; (id === 'lightProbe' ? this.lights : this.lists).push(v); continue; }
        if (SAMPLERS.has(u.type)) return this.quit();
        if (FOG.has(id) && material.fog === true && world.fog) { this.fog.push(new Value(u, id === 'fogColor' ? 1 : id === 'fogNear' ? 2 : 3, h)); continue; }      // 안개는 어느 재질이든 장면의 것 (three 가 그릴 때마다 옮겨 적는다)
        if (lib) {
          if (LIGHTS.has(id)) { this.lights.push(new Value(u, 0, h)); continue; }
          if (id === 'center') continue;            // 스프라이트: 물체의 것 (아래)
          const k = OWN[id];
          if (k === undefined || (id === 'normalScale' && material.side === THREE.BackSide)) return this.quit();
          this.values.push(new Value(u, k, h));
          continue;
        }
        this.values.push(new Value(u, 0, h));
      }
      const m = U.map;
      for (const u of U.seq) {
        if (listed.has(u.id)) continue;
        if (!PER_DRAW.has(u.id)) return this.quit();
        if (u.id === 'boneTexture') { if (!object.skeleton || !this.pic(3, u, 0, at, null, '', object.skeleton.boneTexture || null)) return this.quit(); }
        if (u.id === 'directionalShadowMap') for (let i = 0; i < u.cache.length; i++) { const j = at.get(u.cache[i]); if (j === undefined) return this.quit(); this.shadowPics.push({ type: tape[j], slot: tape[j + 2], tex: tape[j + 1] }); }
      }
      this.MV = m.modelViewMatrix || null; this.N = m.normalMatrix || null; this.M = m.modelMatrix || null; this.recv = m.receiveShadow || null; this.expo = m.toneMappingExposure || null; this.center = material.isSpriteMaterial ? m.center || null : null;
      this.bind = object.isSkinnedMesh ? m.bindMatrix || null : null; this.bindInv = object.isSkinnedMesh ? m.bindMatrixInverse || null : null;
      this.names = []; this.attrs = [];
      const pa = p.getAttributes();
      for (const name in pa) if (pa[name].location >= 0) { const a = this.attr(object, A, name); if (a && a.isInterleavedBufferAttribute && !a.data) return this.quit(); this.names.push(name); this.attrs.push(a); }
      this.index = index; this.indexVersion = index ? index.version : 0;
      if (index) { const a = index.array; if (a instanceof Uint16Array) { this.type = gl.UNSIGNED_SHORT; this.bytes = 2; } else if (a instanceof Uint32Array) { this.type = gl.UNSIGNED_INT; this.bytes = 4; } else return this.quit(); }
      this.mode = object.isMesh || object.isSprite ? gl.TRIANGLES : object.isPoints ? gl.POINTS : object.isLineSegments ? gl.LINES : object.isLineLoop ? gl.LINE_LOOP : gl.LINE_STRIP;
      this.line = object.isLine && !object.isMesh ? (material.linewidth === undefined ? 1 : material.linewidth) * (target === null ? renderer.getPixelRatio() : 1) : 0;
      this.vao = theirs; this.props = mp; this.lightsAt = mp.lightsStateVersion; this.program = p; this.prog = progOf(p); this.own = !free;
      material.addEventListener('dispose', drop); geometry.addEventListener('dispose', drop); if (object.isInstancedMesh) object.addEventListener('dispose', drop);
      return true;
    }

    /** 셰이더의 그림 칸 하나를 적는다 (빈 칸이면 three 의 빈 그림) */
    pic(from, u, k, at, h, name, t) {
      const i = at.get(u.cache[k]);
      if (i === undefined || (t !== null && (!t.isTexture || t.isVideoTexture || t.isExternalTexture))) return false;
      const p = t !== null ? props.get(t) : { __webglTexture: tape[i + 1], __version: 0 };
      if (p.__webglTexture !== tape[i + 1]) return false;
      if (t !== null) t.addEventListener('dispose', drop);
      this.pics.push(new Pic(from, tape[i], tape[i + 2], h, name, k, t, p));
      return true;
    }

    quit() { this.off = true; return false; }
    attr(object, A, name) { const a = A[name]; if (a !== undefined) return a; if (name === 'instanceMatrix' && object.instanceMatrix) return object.instanceMatrix; if (name === 'instanceColor' && object.instanceColor) return object.instanceColor; return undefined; }

    /** 쪽지가 지금도 맞는가 */
    holds(object, geometry, material, target) {
      if (this.epoch !== epoch || this.version !== material.version || this.lightsAt !== this.props.lightsStateVersion || this.geometry !== geometry || this.screen !== (target === null) || this.props.currentProgram !== this.program || geometry.index !== this.index) return 0;
      const N = this.names, L = this.attrs, A = geometry.attributes;
      for (let i = 0; i < N.length; i++) { const a = A[N[i]]; if (a !== L[i] && (a !== undefined || L[i] !== this.attr(object, A, N[i]))) return 0; }
      let ok = 1;
      if (this.index !== null && this.index.version !== this.indexVersion) { this.indexVersion = this.index.version; ok = 2; }
      const P = this.pics;
      for (let i = 0; i < P.length; i++) {
        const q = P[i], t = q.from === 1 ? q.h.value : q.from === 2 ? q.h.value[q.i] : q.from === 0 ? pick(material, q.name) : object.skeleton.boneTexture;
        if (t !== q.t) {                             // 다른 그림으로 갈아 끼웠다 (빛 번짐의 단계들)
          if (!t && !q.t) continue;
          if (!t || q.raw || !t.isTexture || t.isVideoTexture || t.isExternalTexture || q.type !== gl.TEXTURE_2D || t.isDataTexture) return 0;
          const p = props.get(t);
          if (p.__webglTexture === undefined) return 0;
          q.t = t; q.props = p; t.addEventListener('dispose', drop);
        } else if (t && t.isRenderTargetTexture === true && props.get(t) !== q.props) return 0;      // 표적의 크기가 바뀌었다(접고 펴기 · 주소 막대): three 는 같은 그림 물체에 칩의 그림을 새로 짓고, 표적의 dispose 는 그림의 dispose 를 부르지 않는다
        if (t !== null && t !== undefined && t.version !== q.props.__version && t.version > 0 && t.isRenderTargetTexture === false && (!q.raw || t.image.width !== q.w || t.image.height !== q.tall || t.updateRanges.length !== 0 || t.source.dataReady !== true)) ok = 2;      // 올릴 것이 있다: three 가 올린다
      }
      return ok;
    }

    draw(camera, geometry, material, object, group) {
      const g = this.prog, V = this.values, fresh = state.useProgram(this.program.program) || last !== this;
      last = this;
      if (g.at !== turn || g.cam !== camera) {
        g.at = turn; g.cam = camera;
        if (g.P !== null) g.P.setValue(gl, camera.projectionMatrix, null);
        if (g.V !== null) g.V.setValue(gl, camera.matrixWorldInverse, null);
        if (g.eye !== null) g.eye.setValue(gl, eye.setFromMatrixPosition(camera.matrixWorld), null);
        if (g.flat !== null) g.flat.setValue(gl, camera.isOrthographicCamera === true, null);
        const L = this.lights, F = this.fog;
        for (let i = 0; i < L.length; i++) L[i].u.setValue(gl, L[i].h.value, null);
        if (F.length !== 0) { const fog = world.fog; for (let i = 0; i < F.length; i++) F[i].u.setValue(gl, F[i].k === 1 ? fog.color : F[i].k === 2 ? fog.near : fog.far, null); }
      }
      const S = this.shadowPics, P = this.pics;
      for (let i = 0; i < S.length; i++) state.bindTexture(S[i].type, S[i].tex, S[i].slot);
      for (let i = 0; i < P.length; i++) { const q = P[i]; state.bindTexture(q.type, q.props.__webglTexture, q.slot); if (q.raw && q.t.version !== q.props.__version) send(q); }
      if (this.bind !== null) this.bind.setValue(gl, object.bindMatrix, null);
      if (this.bindInv !== null) this.bindInv.setValue(gl, object.bindMatrixInverse, null);
      if (this.recv !== null) this.recv.setValue(gl, object.receiveShadow, null);
      if (fresh || material.uniformsNeedUpdate === true) {
        if (this.expo !== null) this.expo.setValue(gl, renderer.toneMappingExposure, null);
        for (let i = 0; i < V.length; i++) {
          const v = V[i], u = v.u, k = v.k;
          if (k === 0) { if (v.h.needsUpdate !== false) u.setValue(gl, v.h.value, null); continue; }
          const x = material[v.cell];
          if (k > 8) sendMap(u, x);
          else if (k === 3) u.setValue(gl, glow.copy(x).multiplyScalar(material[INTENSITY]), null);
          else if (k !== 6 || x > 0) u.setValue(gl, x, null);
        }
        const Q = this.lists, mine = g.owner === this;
        for (let i = 0; i < Q.length; i++) sendList(Q[i], mine);
        g.owner = this;
        if (material.uniformsNeedUpdate === true) material.uniformsNeedUpdate = false;
      }
      if (this.center !== null) this.center.setValue(gl, object.center, null);
      if (this.MV !== null) this.MV.setValue(gl, object.modelViewMatrix, null);
      if (this.N !== null) this.N.setValue(gl, object.normalMatrix, null);
      if (this.M !== null) this.M.setValue(gl, object.matrixWorld, null);
      state.setMaterial(material, object.isMesh === true && object.matrixWorld.determinantAffine() < 0);
      if (vao !== this.vao) { vao = this.vao; bind.call(gl, vao); }
      if (this.line !== 0) state.setLineWidth(this.line);
      const D = geometry.drawRange, index = this.index, pos = geometry.attributes.position;
      let from = D.start, to = D.start + D.count;
      if (group !== null) { from = Math.max(from, group.start); to = Math.min(to, group.start + group.count); }
      from = Math.max(from, 0);
      if (index !== null) to = Math.min(to, index.count); else if (pos !== undefined && pos !== null) to = Math.min(to, pos.count);
      const n = to - from;
      if (n < 0 || n === Infinity) return;
      if (object.isInstancedMesh === true || geometry.isInstancedBufferGeometry === true) {
        const many = object.isInstancedMesh === true ? object.count : Math.min(geometry.instanceCount, geometry._maxInstanceCount !== undefined ? geometry._maxInstanceCount : Infinity);
        if (many === 0) return;
        if (index !== null) gl.drawElementsInstanced(this.mode, n, this.type, from * this.bytes, many); else gl.drawArraysInstanced(this.mode, from, n, many);
        info.update(n, this.mode, many);
        return;
      }
      if (index !== null) gl.drawElements(this.mode, n, this.type, from * this.bytes); else gl.drawArrays(this.mode, from, n);
      info.update(n, this.mode, 1);
    }
  }

  function pick(m, name) { switch (name) { case 'map': return m.map; case 'emissiveMap': return m.emissiveMap; case 'normalMap': return m.normalMap; case 'alphaMap': return m.alphaMap; case 'roughnessMap': return m.roughnessMap; default: return m.metalnessMap; } }

  /** 빛의 수가 달라졌나 (셰이더가 바뀐다): 그림마다 한 번, 빛을 받는 첫 물체에서 */
  function lights(mp) {
    const U = mp.uniforms;
    let key = 0;
    for (let i = 0; i < LIGHT_LISTS.length; i++) { const u = U[LIGHT_LISTS[i]]; key = key * 5 + (u && u.value ? u.value.length : 0); }
    if (key !== lit) { lit = key; drop(); }
  }
  let litTurn = -1;

  renderer.renderBufferDirect = function (camera, scene, geometry, material, object, group) {
    if (!live || (scene !== null && scene !== world)) { if (strayed) home(); slow.call(renderer, camera, scene, geometry, material, object, group); stale(material); return; }
    const seen = object.hkSeen;
    if (seen === undefined) { if (strayed) home(); slow.call(renderer, camera, scene, geometry, material, object, group); stale(material); return; }
    const target = renderer.getRenderTarget();
    let notes = seen.notes, note = null, once = 0;          // once: 0 쪽지가 틀리다 · 1 맞다 · 2 맞지만 이번에는 올릴 것이 있다
    if (notes === null) notes = seen.notes = [];
    for (let i = 0; i < notes.length; i++) if (notes[i].material === material) { note = notes[i]; break; }
    if (note !== null && !note.off && note.props !== null) {
      if (litTurn !== turn && note.own && note.props.needsLights) { litTurn = turn; lights(note.props); }
      once = note.holds(object, geometry, material, target);
      if (once === 1) { strayed = true; note.miss = 0; note.draw(camera, geometry, material, object, group); return; }
    }
    if (strayed) home();
    const learn = once === 0 && (note === null || !note.off);
    if (learn) { tape = slot || (slot = []); tape.length = 0; state.useProgram(null); }        // 값을 모두 다시 올리게 해야 어느 칸에 무엇이 가는지 다 보인다
    try { slow.call(renderer, camera, scene, geometry, material, object, group); }
    finally {
      if (learn) {
        stale(material);
        if (note === null) { note = new Note(material, geometry); notes.push(note); }
        else {
          const miss = note.miss + 1;
          note.write(object, geometry, material, target); note.miss = miss;
          if (miss > SHY) note.off = true;
        }
        tape = null;
      } else stale(material);
    }
  };

  return {
    /** 그림 하나를 그리기 직전에. sun = 그림자를 드리우는 빛 */
    begin(scene, sun) {
      if (renderer.state !== state) { state = renderer.state; props = renderer.properties; info = renderer.info; vao = theirs = null; progs.clear(); listen(); drop(); }      // 잃었던 칩이 돌아왔다
      const m = sun.shadow.map, c = sun.castShadow;
      if (m !== map0 || c !== cast0 || scene.fog !== fog0) { map0 = m; cast0 = c; fog0 = scene.fog; drop(); }
      if (progs.size > 400) { progs.clear(); drop(); }      // 쪽지가 옛 Prog 를 쥔 채로 두면 한 셰이더에 주인이 둘이 된다
      world = scene; turn += 1; live = true;
    },
    end() { live = false; if (strayed) home(); },
    drop,
  };
}
const SAMPLERS = new Set([0x8b5e, 0x8b5f, 0x8b60, 0x8b62, 0x8dc1, 0x8dc4, 0x8dc5, 0x8dca, 0x8dcb, 0x8dcc, 0x8dcf, 0x8dd2, 0x8dd3, 0x8dd4, 0x8dd7]);
