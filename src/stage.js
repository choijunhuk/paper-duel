// 무대: 그리기 장치, 등불, 색이 비치는 그림자, 후처리, 입자. 규칙은 모른다
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { GTAOPass } from "three/addons/postprocessing/GTAOPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { LAMP } from "./paper3d.js";
export { THREE };

// 가까운 곳과 먼 곳을 흐려 책상 위 작은 세상처럼 보이게 하고, 가장자리를 어둡게 한다
const GRADE = { uniforms: { tDiffuse: { value: null }, t: { value: 0 }, hurt: { value: 0 }, dim: { value: 0 }, focus: { value: new THREE.Vector3(0, 1, 0) }, tilt: { value: new THREE.Vector4(.3, .74, 1, 1) }, px: { value: new THREE.Vector2(1, 1) } }, vertexShader: "varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
  fragmentShader: `uniform sampler2D tDiffuse; uniform float t, hurt, dim; uniform vec4 tilt; uniform vec3 focus; uniform vec2 px; varying vec2 v;
  void main(){ vec2 c = v - .5; float r = dot(c, c); float b = (smoothstep(tilt.x, 0., v.y) * .55 + smoothstep(tilt.y, 1., v.y)) * tilt.z; vec3 k = texture2D(tDiffuse, v).rgb;
    if (b > .01) { vec3 s = k; float w = 1.; for (int i = 0; i < 18; i++) { float a = float(i) * 2.39996, q = sqrt(float(i) + .5) / 4.3; vec3 e = texture2D(tDiffuse, v + vec2(cos(a), sin(a)) * q * b * px * 9. * tilt.w).rgb; float m = 1. + dot(e, vec3(.8)); s += e * m; w += m; } k = s / w; }
    vec2 o = c * r * (.004 + hurt * .03); k.r = mix(k.r, texture2D(tDiffuse, v + o).r, 1. - min(1., b * 2.)); float l = dot(k, vec3(.299, .587, .114)); k = mix(vec3(l), k, 1.06); k = mix(k * vec3(.94, .97, 1.1) + vec3(.004, .005, .014), k * vec3(1.04, 1., .94), smoothstep(.04, .5, l));
    k *= 1. - smoothstep(.17, .66, r) * .62; k = mix(k, k * vec3(1.3, .3, .24) + vec3(.09, 0., 0.) * hurt, hurt * smoothstep(.03, .42, r)); float away = max(smoothstep(focus.y - .03, focus.y + .07, v.y), smoothstep(focus.x + .02, focus.x - .07, v.y)) * focus.z; k = mix(k, vec3(dot(k, vec3(.299, .587, .114))) * .5 + k * .2, away * .72); k *= 1. - dim; k += (fract(sin(dot(v * 917. + t, vec2(12.9898, 78.233))) * 43758.5453) - .5) * .02; gl_FragColor = vec4(k, 1.); }` };

export function makeStage(holder, { low = false } = {}) {
  const r = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance" }); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.12; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.domElement.tabIndex = 0; holder.append(r.domElement);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1, .5, 70); scene.background = new THREE.Color(0x0b0910); scene.fog = new THREE.Fog(0x0b0910, 16, 34);
  // 등불 하나가 거의 모든 빛을 낸다
  const lamp = new THREE.SpotLight(0xffdcae, 700, 40, .66, .8, 2); lamp.position.copy(LAMP.at.value); lamp.target.position.set(.2, 0, -.5); lamp.castShadow = true; lamp.shadow.mapSize.setScalar(low ? 1024 : 2048); lamp.shadow.radius = 5; lamp.shadow.bias = -.0004; lamp.shadow.normalBias = .025; lamp.shadow.intensity = .93; Object.assign(lamp.shadow.camera, { near: 2, far: 26 });
  const sky = new THREE.HemisphereLight(0x8fa6e8, 0x5a3a24, .55), moon = new THREE.DirectionalLight(0x7f9cff, .55); moon.position.set(6, 5, -8); scene.add(lamp, lamp.target, sky, moon);
  // 등불 자리에서 종이의 색만 따로 그려 두면, 책상의 그림자에 종이 색이 비친다
  const tintRT = new THREE.WebGLRenderTarget(low ? 256 : 512, low ? 256 : 512, { type: THREE.HalfFloatType }), tintU = { map: { value: tintRT.texture }, m: { value: new THREE.Matrix4() }, on: { value: 1 } }, tintMats = new Map(), tintScene = { list: [] };
  const tintMat = (c) => { const k = c.getHexString(); if (!tintMats.has(k)) tintMats.set(k, new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide, toneMapped: false })); return tintMats.get(k); };
  function tint(papers) { const cam = lamp.shadow.camera; if (!cam.matrixWorldInverse) return; const was = scene.overrideMaterial, seen = [], swap = []; scene.traverse((o) => { if (o.isMesh || o.isPoints || o.isSprite || o.isLine) { seen.push([o, o.visible]); if (!o.userData.tint) o.visible = false; else { swap.push([o, o.material]); o.material = tintMat(o.userData.tint); } } }); void papers; void was; const bg = scene.background, fog = scene.fog; scene.background = null; scene.fog = null; const a = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; r.setRenderTarget(tintRT); r.setClearColor(0, 0); r.clear(); r.render(scene, cam); r.setRenderTarget(null); r.shadowMap.autoUpdate = a; scene.background = bg; scene.fog = fog; for (const [o, m] of swap) o.material = m; for (const [o, v] of seen) o.visible = v; tintU.m.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); void tintScene; }
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: low ? 2 : 4 }), comp = new EffectComposer(r, rt); comp.addPass(new RenderPass(scene, camera));
  const ao = new GTAOPass(scene, camera, 4, 4); ao.blendIntensity = .85; ao.updateGtaoMaterial({ radius: .38, distanceExponent: 1.4, thickness: 1, scale: 1.1, samples: 10, screenSpaceRadius: false }); ao.enabled = !low; comp.addPass(ao); ao.overrideVisibility = function () { this.scene.traverse((o) => { this._visibilityCache.set(o, o.visible); if (o.isPoints || o.isLine || o.isSprite || o.material?.blending === THREE.AdditiveBlending || o.userData.noAO) o.visible = false; }); };
  // 셈이 어긋난 점 하나가 번짐을 타고 화면을 까맣게 덮지 않도록 걸러 낸다
  comp.addPass(new ShaderPass({ uniforms: { tDiffuse: { value: null } }, vertexShader: GRADE.vertexShader, fragmentShader: "uniform sampler2D tDiffuse; varying vec2 v; void main(){ vec4 q = texture2D(tDiffuse, v); vec3 k = q.rgb; gl_FragColor = vec4(k.r >= 0. && k.r < 6e4 ? k.r : 0., k.g >= 0. && k.g < 6e4 ? k.g : 0., k.b >= 0. && k.b < 6e4 ? k.b : 0., 1.); }" }));
  const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .38, .7, 1); comp.addPass(bloom); comp.addPass(new OutputPass()); const grade = new ShaderPass(GRADE); comp.addPass(grade);
  let pr = Math.min(devicePixelRatio || 1, low ? 1.25 : 1.75), n = 0, spent = 0, level = low ? 1 : 0; const fixed = /[?&]q=/.test(location.search); if (/[?&]q=low/.test(location.search)) { pr = .5; level = 2; ao.enabled = bloom.enabled = false; grade.uniforms.tilt.value.z = 0; lamp.shadow.mapSize.setScalar(512); }
  const size = (fit) => { const w = holder.clientWidth, h = holder.clientHeight; if (!w || !h) return; r.setPixelRatio(pr); r.setSize(w, h, false); comp.setPixelRatio(pr); comp.setSize(w, h); camera.aspect = w / h; fit?.(w / h, w, h); camera.updateProjectionMatrix(); grade.uniforms.px.value.set(1 / w, 1 / h); };
  return { r, scene, camera, comp, ao, bloom, grade: grade.uniforms, lamp, sky, moon, size, tint, tintU,
    get level() { return level; },
    /** 느린 기기에서는 그늘 다듬기, 비치는 그림자, 해상도 순서로 낮춘다 */
    watch(dt, fit) { if (fixed) return; spent += dt; if (++n < 80) return; const a = spent / n; n = spent = 0; if (a < .0225) return; if (ao.enabled) ao.enabled = false; else if (level < 2) { level = 2; grade.uniforms.tilt.value.z = 0; bloom.enabled = false; } else if (pr > .75) pr *= .82; else return; size(fit); },
    dispose() { for (const p of comp.passes) p.dispose?.(); comp.dispose(); tintRT.dispose(); r.dispose(); } };
}

/** 불씨, 먼지, 반짝임 */
export function sparks(scene, max = 700) {
  const pos = new Float32Array(max * 3), col = new Float32Array(max * 4), siz = new Float32Array(max), P = [], g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("c", new THREE.BufferAttribute(col, 4)); g.setAttribute("s", new THREE.BufferAttribute(siz, 1));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { px: { value: 1 } }, vertexShader: "attribute vec4 c; attribute float s; varying vec4 k; uniform float px; void main(){ k = c; vec4 p = modelViewMatrix * vec4(position, 1.); gl_PointSize = s * px / -p.z; gl_Position = projectionMatrix * p; }", fragmentShader: "varying vec4 k; void main(){ float d = length(gl_PointCoord - .5) * 2.; float a = smoothstep(1., 0., d); gl_FragColor = vec4(k.rgb * k.a * (a * a + smoothstep(.35, 0., d)), 1.); }" }); const o = new THREE.Points(g, m); o.frustumCulled = false; scene.add(o);
  return { o, m, clear() { P.length = 0; }, add(q) { if (P.length >= max) P.shift(); P.push({ g: 0, drag: 1, size: .1, life: 1, sway: 0, ...q, age: 0 }); },
    run(dt, t) { let i = 0; for (let j = P.length - 1; j >= 0; j--) { const p = P[j]; p.age += dt; if (p.age >= p.life) { P.splice(j, 1); continue; } p.vy -= p.g * dt; const k = Math.exp(-p.drag * dt); p.vx *= k; p.vy *= p.g ? 1 : k; p.vz *= k; p.x += (p.vx + Math.sin(t * 2 + j) * p.sway) * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < .02) { p.y = .02; p.vy *= -.3; } }
      for (const p of P) { const a = p.age / p.life, f = Math.min(1, a * 8) * (1 - a); pos.set([p.x, p.y, p.z], i * 3); col.set([p.r, p.gr, p.b, f], i * 4); siz[i] = p.size; i++; } g.setDrawRange(0, i); for (const n of ["position", "c", "s"]) g.attributes[n].needsUpdate = true; } };
}

/** 찢어진 종잇조각. 팔랑거리며 떨어진다 */
export function scraps(scene, max = 260) {
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute([-.5, -.4, 0, .5, -.5, .1, .1, .5, 0, -.5, .3, .08], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals(); const m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .85 }), max), P = [], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), W = new THREE.Vector3(), C = new THREE.Color(); m.count = 0; m.frustumCulled = false; m.castShadow = true; m.userData.noAO = true; m.setColorAt(0, C); scene.add(m);
  return { m, clear() { P.length = 0; }, burst(at, colors, n = 24, force = 1) { for (let i = 0; i < n; i++) { if (P.length >= max) P.shift(); const a = Math.random() * 6.283, s = (.6 + Math.random() * 1.7) * force; P.push({ x: at.x + (Math.random() - .5) * .5, y: at.y + (Math.random() - .3) * .6, z: at.z + (Math.random() - .5) * .4, vx: Math.cos(a) * s, vy: 1.4 + Math.random() * 2.6 * force, vz: Math.sin(a) * s, r: Math.random() * 6, w: 3 + Math.random() * 8, s: .07 + Math.random() * .13, c: new THREE.Color(colors[i % colors.length]), age: 0, life: 2.2 + Math.random() * 1.6 }); } },
    run(dt) { let i = 0; for (let j = P.length - 1; j >= 0; j--) { const p = P[j]; p.age += dt; if (p.age > p.life) { P.splice(j, 1); continue; } p.vy = Math.max(p.vy - 5 * dt, -.9); const k = Math.exp(-1.6 * dt); p.vx *= k; p.vz *= k; if (p.y > .03) { p.x += (p.vx + Math.sin(p.age * p.w) * .4) * dt; p.z += p.vz * dt; p.r += p.w * dt; } p.y = Math.max(.025, p.y + p.vy * dt); }
      for (const p of P) { const e = Math.max(.02, Math.min(1, (p.life - p.age) * 2)), low = p.y < .04; M.compose(V.set(p.x, p.y, p.z), Q.setFromEuler(low ? E.set(-Math.PI / 2, 0, p.r) : E.set(p.r, p.r * .7, p.r * .3)), W.setScalar(p.s * e)); m.setMatrixAt(i, M); m.setColorAt(i, p.c); i++; } m.count = i; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } };
}
