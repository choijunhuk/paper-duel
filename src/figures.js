// 접힌 것 하나: 조각들을 제자리에 놓고 함께 움직인다
import * as THREE from "three";
import { PIECES, MODELS } from "./models.js";
import { Sheet, paperMaterial } from "./paper3d.js";
import { texture } from "./papers.js";
export { PIECES, MODELS };
/** 아직 접지 않은 조각 하나를 접어 둔다. 남은 것이 있으면 참 */
export const warm = (name) => { const d = MODELS[name].parts.find((q) => !clips.has(q.piece)); if (d) clip(d.piece); return !!d; };
const clips = new Map(), clip = (n) => { if (!clips.has(n)) clips.set(n, PIECES[n]().done()); return clips.get(n); }, D = Math.PI / 180;

export class Figure extends THREE.Group {
  /** papers: [{ c, p }] 겉부터 속까지. skin은 적처럼 정해진 색을 쓸 때 */
  constructor(name, papers) {
    super(); const white = MODELS[name].white; this.def = MODELS[name]; this.name = name; this.parts = []; const mats = new Map(), paper = (k) => (white ? { c: typeof k === "string" && "kr".includes(k) ? (k === "k" ? "n" : "r") : k === 1 || k === "w" ? "n" : "w", p: null } : typeof k === "string" ? { c: k, p: null } : papers[k % papers.length]);
    const mat = (f, b) => { const x = paper(f), y = paper(b), k = `${x.c}${x.p}/${y.c}${y.p}`; if (!mats.has(k)) mats.set(k, paperMaterial({ front: texture(x.c, x.p), back: texture(y.c, y.p), foil: x.p === "gold" ? 1 : 0, backFoil: y.p === "gold" ? 1 : 0 })); return mats.get(k); };
    for (const d of this.def.parts) { const mesh = new Sheet(clip(d.piece), mat(d.f, d.b)), hold = new THREE.Group(); hold.position.set(...d.at); hold.rotation.set(d.rot[0] * D, d.rot[1] * D, d.rot[2] * D, "YXZ"); hold.scale.set(d.flip ? -d.s : d.s, d.s, d.s); hold.add(mesh); this.add(hold); this.parts.push({ d, mesh, hold }); }
    this.mats = [...mats.values()]; this.scale.setScalar(this.def.size); this.k = -1; this.set(1); this.updateMatrixWorld(true); const box = new THREE.Box3().setFromObject(this, true); this.tall = box.max.y + (this.def.hover ?? 0); this.low = box.min.y; this.wide = Math.max(box.max.x, -box.min.x) * 2;
  }
  /** 접힌 정도 t(0 펼친 종이 ~ 1 다 접힘) */
  set(t, live) { for (const { d, mesh, hold } of this.parts) { const k = Math.min(1, Math.max(0, (t - d.t[0]) / (d.t[1] - d.t[0]))); mesh.set(k, live); if (d.link !== undefined) this.link(hold, d, live?.time ?? 0); } this.k = t; }
  /** 용의 몸: 물결치는 곡선 위에 마디를 놓는다 */
  link(hold, d, t) {
    const coil = this.def.coil, at = coil ? (u) => { const g = Math.max(0, .4 - u) / .46, k = g * g * (3 - 2 * g), a = 1.35 + Math.max(0, u) * 8 + Math.sin(t * .7) * .06, R = .64 + Math.max(0, u - .82) * .7, w = Math.sin(t * 1.3 + u * 6) * .05; return [Math.cos(a) * R * (1 - k) + (Math.sin(g * 5) * .16 + w) * k, .2 + (1 - u) * .16 + g ** 1.25 * 1.28, Math.sin(a) * R * (1 - k) + (.12 + g * .2) * k]; }
      : (u) => { const a = u * 8.4 - t * 1.5, n = Math.max(0, .3 - u) / .36; return [Math.sin(a) * (.3 + u * .42), .42 + Math.sin(a * .8 + 1) * .16 + n * n * 1.5, 1.05 - u * 2.7 + n * .2]; };
    const u = Math.max(-.1, d.link), p = at(u), q = at(u + .04), v = new THREE.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]).normalize(), lift = coil ? Math.min(1, Math.max(0, .34 - u) / .2) : 0; hold.position.set(...p);
    if (coil && d.head) hold.rotation.set(-.12 + Math.sin(t * 1.1) * .05, Math.sin(t * .8) * .16, Math.sin(t * .6) * .05); // 똬리를 튼 용은 고개를 들어 앞을 본다
    else { const y = v.clone().negate(), z = new THREE.Vector3(0, 1 - lift, lift); z.addScaledVector(y, -y.dot(z)).normalize(); const x = new THREE.Vector3().crossVectors(y, z); hold.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); if (d.head) hold.rotateY(Math.PI).rotateX(-.75); }
    if (d.off) { hold.translateX(d.at[0]).translateY(d.at[1]).translateZ(d.at[2]); hold.rotateX(d.rot[0] * D).rotateZ(d.rot[2] * D); }
  }
  dispose() { for (const { mesh } of this.parts) mesh.geometry.dispose(); for (const m of this.mats) m.dispose(); }
}
