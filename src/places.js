// 싸움이 아닌 곳: 책장 위의 지도와, 종이를 고르는 자리. 글자와 단추는 DOM이고 종이는 3D다
import * as THREE from "three";
import { Paper } from "./fold.js";
import { Figure } from "./figures.js";
import { Sheet, paperMaterial } from "./paper3d.js";
import { texture, HUE } from "./papers.js";

const FLAT = new Paper().done(), V = new THREE.Vector3(), io = (k) => k * k * (3 - 2 * k), sheets = (cs) => cs.map((c) => ({ c, p: null }));
const PLACE = { fight: ["싸움", "star", ["r", "k"]], hard: ["센 싸움", "scissorbug", ["k", "r"]], shop: ["문방구", "boat", ["y", "w"]], rest: ["쉼터", "lotus", ["g", "w", "y", "w"]], event: ["낯선 일", "butterfly", ["v", "y", "k"]], boss: ["우두머리", null, ["k"]] }, BOSS = ["crow", "tiger", "blank1"];

/** 책장 위의 지도. 세로로 긴 화면에서는 아래에서 위로 간다 */
export function makeAtlas(S, glow, calm) {
  const root = new THREE.Group(); S.scene.add(root); let nodes = [], me = null, hop = null, run = null, tall = false; root.visible = false;
  const spot = (i, j, n) => (tall ? new THREE.Vector3((j - (n - 1) / 2) * 1.75, .2, .35 - i * 1.12) : new THREE.Vector3(-4.9 + i * 2.45, .2, -2.5 + (j - (n - 1) / 2) * 1.55 - (i === 4 ? .35 : 0))), hand = () => new THREE.Vector3(tall ? .62 : 0, .1, tall ? .3 : .66), lineM = (on) => new THREE.MeshBasicMaterial({ color: on ? 0xffd98a : 0x9fb8b0, transparent: true, opacity: on ? .95 : .38, depthWrite: false });
  function road(a, b, on) { const n = Math.round(a.distanceTo(b) / .24), geo = new THREE.PlaneGeometry(.13, .05).rotateX(-Math.PI / 2), m = lineM(on), yaw = -Math.atan2(b.z - a.z, b.x - a.x); for (let i = 2; i < n - 1; i++) { const k = i / n, d = new THREE.Mesh(geo, m); d.position.lerpVectors(a, b, k); d.position.y = .29; d.position.z += Math.sin(k * Math.PI) * .12; d.rotation.y = yaw; d.userData.noAO = true; root.add(d); } }
  const clear = () => { for (const n of nodes) n.fig.dispose(); me?.dispose(); root.traverse((o) => { if (o.isMesh && o.material.isMeshBasicMaterial) { o.geometry.dispose(); o.material.dispose(); } }); root.clear(); nodes = []; me = hop = null; };
  return { hot: null, get nodes() { return nodes; }, get tall() { return tall; }, project(p) { V.copy(p).project(S.camera); const e = S.r.domElement; return [(V.x + 1) / 2 * e.clientWidth, (1 - V.y) / 2 * e.clientHeight]; },
    open(r, can, up) {
      clear(); tall = up; run = r; root.visible = true; r.map.forEach((col, i) => col.forEach((q, j) => { const p = spot(i, j, col.length), done = i < r.step || (i === r.step && j === r.spot), open = i === r.step + 1 && can.includes(j), [name, fig, cs] = PLACE[q.k], f = new Figure(fig ?? BOSS[r.act], sheets(cs)); f.scale.multiplyScalar(q.k === "boss" ? .62 : .42); f.position.copy(p); f.set(0); root.add(f); nodes.push({ i, j, p, fig: f, k: q.k, name, open, done, t: -(.15 + i * .1 + j * .04) }); if (!open) for (const m of f.mats) m.userData.u.wet.value = done ? .95 : .4; for (const t of q.to) road(p, spot(i + 1, t, r.map[i + 1].length), i === r.step && j === r.spot); }));
      me = new Figure("crane", sheets(["r", "w", "y"])); me.scale.multiplyScalar(.38); me.set(1); const at = r.step < 0 ? spot(-1, 0, 1).add(tall ? new THREE.Vector3(-.6, 0, -.1) : new THREE.Vector3(1.05, 0, .5)) : spot(r.step, r.spot, r.map[r.step].length); me.position.copy(at).add(hand()); me.home = me.position.clone(); root.add(me); if (r.step < 0) r.map[0].forEach((_, j) => road(at, spot(0, j, r.map[0].length), true));
    },
    travel(j) { const to = spot(run.step + 1, j, run.map[run.step + 1].length).add(hand()), from = me.position.clone(); return new Promise((ok) => { hop = { t: 0, from, to, ok }; }); },
    close() { root.visible = false; this.hot = null; clear(); },
    run(dt, t) { if (!root.visible) return; for (const n of nodes) { n.t += dt; const k = calm ? 1 : Math.min(1, Math.max(0, n.t / .7)), on = this.hot === n; n.fig.set(k, { wing: Math.sin(t * 2 + n.i) * 7, wing2: -Math.sin(t * 2 + n.i) * 7, time: t, petal: Math.sin(t + n.i) * 5, leg: Math.sin(t * 3) * 3 }); n.up = (n.up ?? 0) + ((on ? 1 : 0) - (n.up ?? 0)) * Math.min(1, dt * 12); n.fig.position.y = .24 + n.up * .22 + (n.open && !calm ? Math.abs(Math.sin(t * 2.2 + n.j)) * .07 : 0) + (n.fig.def.hover ?? 0) * .25; n.fig.rotation.y = n.k === "boss" ? .35 : calm ? 0 : Math.sin(t * .6 + n.i * 2 + n.j) * .2; const g = n.open ? .05 + n.up * .16 : 0; for (const m of n.fig.mats) m.userData.u.glow.value.setRGB(g, g * .8, g * .45); }
      if (hop) { hop.t += dt / (calm ? .15 : .85); const k = Math.min(1, hop.t); me.position.lerpVectors(hop.from, hop.to, io(k)); me.position.y = hop.from.y + Math.sin(k * Math.PI) * .9; me.set(1, { wing: Math.sin(t * 22) * 26, wing2: -Math.sin(t * 22) * 26 }); if (Math.random() < .6) glow.add({ x: me.position.x, y: me.position.y + .2, z: me.position.z, vx: 0, vy: .1, vz: 0, r: 2, gr: 1.4, b: .6, life: .6, size: .06 }); if (k >= 1) { const h = hop; hop = null; me.home.copy(h.to); h.ok(); } } else if (me) { me.set(1, { wing: Math.sin(t * 2.6) * 9, wing2: -Math.sin(t * 2.6) * 9 }); me.position.y = me.home.y + (calm ? 0 : Math.sin(t * 2) * .02); } } };
}

/** 카메라 앞에 떠 있는 것들. DOM 단추의 자리(el)를 따라다닌다 */
export function makeShelf(S, calm) {
  const list = [], P = new THREE.Vector3(), D = new THREE.Vector3(), deep = 6.2;
  const place = (o) => { const b = o.el.getBoundingClientRect(), e = S.r.domElement.getBoundingClientRect(); P.set((b.left + b.width / 2 - e.left) / e.width * 2 - 1, 1 - (b.top + b.height / 2 - e.top) / e.height * 2, .5).unproject(S.camera).sub(S.camera.position).normalize(); S.camera.getWorldDirection(D); P.multiplyScalar(deep / P.dot(D)).add(S.camera.position); return Math.tan(S.camera.fov * Math.PI / 360) * deep * 2 * (Math.min(b.width, b.height) / e.height); };
  return { list,
    paper(el, c, p, n = 0) { const mat = paperMaterial({ front: texture(c, p), back: texture("w"), foil: p === "gold" ? 1 : 0 }), m = new Sheet(FLAT, mat); m.userData.tint = new THREE.Color(HUE[c][0]); m.castShadow = false; const o = { el, m, n, t: -(n * .09), up: 0, size: .4, mats: [mat], free() { S.scene.remove(m); m.geometry.dispose(); mat.dispose(); } }; mat.userData.u.self.value = .62; S.scene.add(m); list.push(o); return o; },
    figure(el, name, cs, n = 0, size = .3) { const m = new Figure(name, sheets([...cs])), h = m.tall - Math.min(0, m.low), o = { el, m, n, t: -(n * .09), up: 0, size: size * 2 / Math.max(h, m.wide * .8), h, base: m.scale.x, fig: m, mats: m.mats, free() { S.scene.remove(m); m.dispose(); } }; m.traverse((k) => { k.castShadow = false; }); for (const q of m.mats) q.userData.u.self.value = .22; S.scene.add(m); list.push(o); return o; },
    drop(o) { const i = list.indexOf(o); if (i >= 0) { list.splice(i, 1); o.free(); } }, clear() { for (const o of list) o.free(); list.length = 0; },
    run(dt, t) { for (const o of list) { if (!o.el.isConnected) continue; o.t += dt; const k = calm ? 1 : Math.min(1, Math.max(0, o.t / .55)), px = place(o), on = o.el.closest("button")?.matches(":hover, :focus-visible"), g = o.up * .1; o.up += ((on ? 1 : 0) - o.up) * Math.min(1, dt * 10); o.m.position.copy(P); o.m.quaternion.copy(S.camera.quaternion);
      if (o.fig) { const q = px * o.size; o.m.position.y -= q * o.h * .5; o.m.rotateX(.2); o.m.rotateY((o.yaw ?? -.35) + (calm ? 0 : Math.sin(t * .7 + o.n) * .3)); o.fig.set(o.pose === undefined ? io(k) : Math.min(1, Math.max(0, o.pose)), { wing: Math.sin(t * 2.3) * 9, wing2: -Math.sin(t * 2.3) * 9, time: t, petal: Math.sin(t * 1.1) * 5 }); o.m.scale.setScalar(q * o.base); }
      else { o.m.position.y += (1 - io(k)) * -1.8 + (calm ? 0 : Math.sin(t * 1.3 + o.n * 1.9) * .035); o.m.rotateY((1 - io(k)) * 3 + (calm ? 0 : Math.sin(t * .9 + o.n) * .14) + o.up * -.28); o.m.rotateX(-.08 + o.up * .16); o.m.scale.setScalar(px * o.size * (1 + o.up * .1)); } for (const m of o.mats) m.userData.u.glow.value.setRGB(g, g * .8, g * .5); } } };
}
