// 접기 전에 보여 주는 것들: 접을 수 있는 접는 선, 양옆에 접으면 될 모양, 이어진 것을 묶는 실
import * as THREE from "three";
import { Figure, warm } from "./figures.js";
import { HUE } from "./papers.js";

/** 접힌 모양의 윤곽 그림을 만든다. 같은 모양은 한 번만 그린다 */
const shapes = new Map();
export function outline(r, name, yaw = 0) {
  if (shapes.has(name)) return shapes.get(name); const N = 144, fig = new Figure(name, ["w", "w", "w", "w"].map((c) => ({ c, p: null }))), scene = new THREE.Scene(), white = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, toneMapped: false }); fig.traverse((o) => { if (o.isMesh) o.material = white; }); fig.set(1, { time: 1.1, wing: 10, wing2: -10 }); fig.rotation.set(.3, yaw, 0, "XYZ"); scene.add(fig); scene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(fig, true), c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3()), h = Math.max(s.x, s.y) * .55, cam = new THREE.OrthographicCamera(-h, h, h, -h, .1, 40); cam.position.set(c.x, c.y, c.z + 20); cam.lookAt(c); const rt = new THREE.WebGLRenderTarget(N, N, { samples: 4 }), px = new Uint8Array(N * N * 4), was = r.getRenderTarget(), col = r.getClearColor(new THREE.Color()), al = r.getClearAlpha(), sh = r.shadowMap.enabled;
  r.shadowMap.enabled = false; r.setRenderTarget(rt); r.setClearColor(0, 0); r.clear(); r.render(scene, cam); r.readRenderTargetPixels(rt, 0, 0, N, N, px); r.setRenderTarget(was); r.setClearColor(col, al); r.shadowMap.enabled = sh; rt.dispose(); white.dispose(); fig.dispose();
  const e = document.createElement("canvas"); e.width = e.height = N; const g = e.getContext("2d"), d = g.createImageData(N, N), on = (x, y) => (x < 0 || y < 0 || x >= N || y >= N ? 0 : px[(y * N + x) * 4 + 3]); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const a = on(x, y); let low = a; for (let i = 0; i < 12; i++) low = Math.min(low, on(x + Math.round(Math.cos(i / 12 * 6.283) * 3), y + Math.round(Math.sin(i / 12 * 6.283) * 3))); const k = ((N - 1 - y) * N + x) * 4; d.data[k] = 255; d.data[k + 1] = 236; d.data[k + 2] = 200; d.data[k + 3] = Math.max((a - low), a * .3); } g.putImageData(d, 0, 0); const url = e.toDataURL(); shapes.set(name, url); return url;
}

/** 도감이 처음 열릴 때 멈칫하지 않게, 한가할 때 한 걸음씩 미리 만든다. 다 되면 거짓 */
export function prepare(r, names) { const n = names.find((q) => !shapes.has(q)); if (!n) return false; if (!warm(n)) outline(r, n); return true; }

const SH = { vertexShader: "varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }" };
const threadM = (k) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, n: { value: 1 }, on: { value: k } }, vertexShader: "attribute vec3 tone; varying vec2 v; varying vec3 q; void main(){ v = uv; q = tone; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }", fragmentShader: "varying vec2 v; varying vec3 q; uniform float t, n, on; void main(){ float tw = .82 + .18 * sin((v.x * n * 26. + v.y * 2.) * 6.283), p = pow(max(0., .5 + .5 * sin(v.x * n * 6.283 - t * 4.6)), 7.); vec3 c = mix(q, q * 1.5 + vec3(.9, .8, .6), p) * tw; gl_FragColor = vec4(c, on * smoothstep(0., .02, v.x) * smoothstep(1., .98, v.x)); }" });
const foldM = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, on: { value: 0 }, hot: { value: 0 } }, ...SH, fragmentShader: "varying vec2 v; uniform float t, on, hot; void main(){ float d = step(.42, fract(v.y * 7. - t * .35 * hot)); float w = smoothstep(1., .55, abs(v.x - .5) * 2.) * smoothstep(0., .06, v.y) * smoothstep(1., .94, v.y); gl_FragColor = vec4(vec3(1.25, 1., .66) * (1. + hot * 1.3), d * w * on); }" });

export function makeHints({ S, root, tags, spot, GAP, ROW, project, SIZE, YAW, form, calm, wrap }) {
  const D = Math.PI / 180, G = new THREE.PlaneGeometry(.085, 1.16).rotateX(-Math.PI / 2), lines = Array.from({ length: ROW - 1 }, () => { const m = new THREE.Mesh(G, foldM()); m.userData.noAO = true; m.renderOrder = 2; m.visible = false; m.want = 0; root.add(m); return m; });
  let ropes = [], future = [], peeks = [], key = "", next = "";
  const free = (l) => { for (const m of l) { root.remove(m); m.geometry.dispose(); m.material.dispose(); } l.length = 0; };
  /** 이어진 자리들을 실 하나로 묶는다. runs는 [자리, 자리, ...]의 모음 */
  function weave(list, runs, k, tint = []) {
    for (const run of runs) for (const part of wrap() ? [run.filter((i) => i < 4), run.filter((i) => i > 3)] : [run]) {
      if (part.length < 2) continue; const P = [], up = (x, y, z) => P.push(new THREE.Vector3(x, y, z)); part.forEach((i, n) => { const p = spot(i), z = p.z + .74; if (!n) up(p.x - .46, .05, z + .06); up(p.x, .06, z + .05); if (n < part.length - 1) { up(p.x + GAP / 2 - .2, .07, z - .05); up(p.x + GAP / 2, .16, z - .1); up(p.x + GAP / 2 + .2, .07, z - .05); } else up(p.x + .46, .05, z + .06); });
      const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), part.length * 18, .036, 6), at = g.attributes.position, C = new Float32Array(at.count * 3), gold = new THREE.Color(1.5, .92, .34), c = new THREE.Color(), q = new THREE.Color(); // 이어진 자리마다 그 색으로 물든다
      for (let v = 0; v < at.count; v++) { c.copy(gold); part.forEach((i, n) => { if (!n || !tint[i]) return; const d = Math.abs(at.getX(v) - (spot(i).x - GAP / 2)); c.lerp(q.set(tint[i]).multiplyScalar(2.3), Math.max(0, 1 - d / .5) ** .6); }); C.set([c.r, c.g, c.b], v * 3); } g.setAttribute("tone", new THREE.BufferAttribute(C, 3));
      const m = new THREE.Mesh(g, threadM(k)); m.material.uniforms.n.value = part.length; m.userData.noAO = true; m.renderOrder = 3; root.add(m); list.push(m);
    }
  }
  /** 맨 끝과 맨 앞을 잇는 실. 줄 앞을 돌아간다 */
  function ring(list, n, k, tint) {
    const a = spot(n - 1), b = spot(0), P = [[a.x + .46, .05, a.z + .8], [a.x + .6, .05, a.z + 1.02], [a.x + .2, .05, a.z + 1.2]]; if (wrap()) P.push([-2.9, .05, a.z + 1.16], [-3.05, .05, b.z + 1.5], [b.x - .72, .05, b.z + .95]); else P.push([(a.x + b.x) / 2, .05, a.z + 1.26], [b.x - .2, .05, b.z + 1.2], [b.x - .6, .05, b.z + 1.02]); P.push([b.x - .46, .05, b.z + .8]);
    const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P.map((q) => new THREE.Vector3(...q))), 90, .03, 6), c = new THREE.Color(tint ?? "#ffd98a").multiplyScalar(1.5), N = g.attributes.position.count, C = new Float32Array(N * 3); for (let i = 0; i < N; i++) C.set([c.r, c.g, c.b], i * 3); g.setAttribute("tone", new THREE.BufferAttribute(C, 3)); const m = new THREE.Mesh(g, threadM(k)); m.material.uniforms.n.value = n; m.userData.noAO = true; m.renderOrder = 3; root.add(m); list.push(m);
  }
  const runsOf = (ks, at = (i) => i) => { const o = []; let r = null; ks.forEach((k, i) => { if (k > 0 && i) { if (!r) { r = [at(i - 1)]; o.push(r); } r.push(at(i)); } else r = null; }); return o; };
  return {
    /** 지금 줄에서 이어진 것들. 새로 이어졌는지는 부르는 쪽이 안다 */
    tie(ks, tint = []) { const runs = ks ? runsOf(ks) : [], loop = ks?.[0] > 0 ? ks.length : 0, k = JSON.stringify([runs, loop, runs.length || loop ? tint : 0]) + wrap(); if (k === key) return; key = k; free(ropes); weave(ropes, runs, 1, tint); if (loop) ring(ropes, loop, .85, tint[0]); },
    /** 이렇게 접으면 이어질 것들. at은 접은 뒤의 자리를 지금 자리로 바꾼다 */
    tieNext(ks, at) { const runs = ks ? runsOf(ks, at) : [], k = JSON.stringify(runs) + wrap(); if (k === next) return; next = k; free(future); weave(future, runs, .75); for (const m of ropes) m.visible = !ks; },
    /** 접을 수 있는 사이마다 접는 선을 긋는다. hot이면 그 선이 밝아진다 */
    folds(can, hot = []) { lines.forEach((m, i) => { m.want = can[i] ? (hot.includes(i) ? 1 : .24) : 0; m.material.uniforms.hot.value = hot.includes(i) ? 1 : 0; const p = spot(i); m.position.set(p.x + GAP / 2, .028, p.z - .02); }); },
    /** 집은 종이의 양옆: 반쯤 접힌 종이와, 다 접으면 될 것의 윤곽. on은 지금 덮고 있는 자리 */
    peek(list, on = -1) {
      const k = list.map((q) => `${q.j}${q.it.sheets.map((w) => w.c + w.p).join("")}`).join("/"); if (k !== (peeks.key ?? "")) { for (const q of peeks) { root.remove(q.f); q.f.dispose(); q.el.remove(); } peeks = list.map((q) => { const [n, word] = form(q.it), f = new Figure(n, q.it.sheets); f.scale.multiplyScalar(SIZE * .74); f.rotation.set(-46 * D, (YAW[n] ?? 0) * D, 0); for (const m of f.mats) { m.side = THREE.FrontSide; m.transparent = true; m.opacity = .62; m.userData.u.glow.value.setRGB(.1, .085, .05); } f.traverse((o) => { o.castShadow = false; o.userData.noAO = true; o.renderOrder = 4; }); f.position.copy(spot(q.j)); root.add(f); const el = document.createElement("div"); el.className = "peek"; el.innerHTML = `<img src="${outline(S.r, n, (YAW[n] ?? 0) * D)}" alt=""><b class="${q.it.sheets[0].c}">${word}</b><p>${q.html}</p>`; tags.append(el); return { ...q, f, el, t: 0 }; }); peeks.key = k; }
      for (const q of peeks) { q.on = q.j === on; q.el.className = `peek${q.on ? " on" : on >= 0 ? " off" : ""}`; }
    },
    clear() { free(ropes); free(future); key = next = ""; this.peek([]); for (const m of lines) m.want = 0; },
    run(dt, t, live) {
      for (const m of lines) { const u = m.material.uniforms; u.on.value += ((live ? 0 : m.want) - u.on.value) * Math.min(1, dt * 10); u.t.value = calm ? 0 : t; m.visible = u.on.value > .01; } for (const m of [...ropes, ...future]) m.material.uniforms.t.value = calm ? 0 : t; for (const m of ropes) if (live) m.visible = false; else if (!future.length) m.visible = true;
      const W = S.r.domElement.clientWidth, H = S.r.domElement.clientHeight; for (const q of peeks) { q.t += dt; q.f.visible = !q.on; q.f.set(calm ? .5 : .36 + .2 * (.5 - .5 * Math.cos(Math.min(q.t, 99) * 2.4)), { time: t }); const p = spot(q.j); q.f.position.y = .5; const [x, y] = project(p.x, q.on ? 2.05 : 1.45, p.z), w = q.el.offsetWidth / 2 + 6, h = q.el.offsetHeight; q.el.style.transform = `translate(${Math.min(W - w, Math.max(w, x)).toFixed(1)}px,${Math.min(H - 8, Math.max(h + 46, y)).toFixed(1)}px) translate(-50%,-100%)`; }
    },
  };
}
