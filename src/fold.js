// 종이접기 엔진. 화면을 모른다.
// 종이는 다각형 면들의 모음이다. 접을 때마다 접힘선이 지나는 면을 둘로 나누고, 움직이는 쪽을 접힘선 둘레로 돌린다.
// 면은 언제나 강체로 움직이므로 길이도 넓이도 바뀌지 않는다. 겹친 장은 두께만큼 띄워 쌓는다.
export const THICK = .012;
// 3x4 행렬: [열x, 열y, 열z, 옮김] 각 3개
export const ID = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];
export const mul = (a, b) => { const o = new Array(12); for (let c = 0; c < 4; c++) for (let r = 0; r < 3; r++) o[c * 3 + r] = a[r] * b[c * 3] + a[3 + r] * b[c * 3 + 1] + a[6 + r] * b[c * 3 + 2] + (c === 3 ? a[9 + r] : 0); return o; };
export const put = (m, x, y, z = 0) => [m[0] * x + m[3] * y + m[6] * z + m[9], m[1] * x + m[4] * y + m[7] * z + m[10], m[2] * x + m[5] * y + m[8] * z + m[11]];
/** 점 p를 지나는 축 d 둘레로 a라디안 돌리고 축을 따라 s만큼 옮긴다 */
export function turn(p, d, a, s = 0) {
  const l = Math.hypot(...d), [x, y, z] = d.map((v) => v / l), c = Math.cos(a), i = Math.sin(a), t = 1 - c, m = [t * x * x + c, t * x * y + i * z, t * x * z - i * y, t * x * y - i * z, t * y * y + c, t * y * z + i * x, t * x * z + i * y, t * y * z - i * x, t * z * z + c, 0, 0, 0], q = put(m, ...p);
  for (let k = 0; k < 3; k++) m[9 + k] = p[k] - q[k] + [x, y, z][k] * s; return m;
}
const side = (p, at, d) => d[0] * (p[1] - at[1]) - d[1] * (p[0] - at[0]), EPS = 1e-6;
export const middle = (pts) => { let a = 0, x = 0, y = 0; for (let i = 0; i < pts.length; i++) { const [px, py] = pts[i], [qx, qy] = pts[(i + 1) % pts.length], c = px * qy - qx * py; a += c; x += (px + qx) * c; y += (py + qy) * c; } return Math.abs(a) < 1e-12 ? pts[0] : [x / (3 * a), y / (3 * a)]; };
const area = (pts) => { let a = 0; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; a += p[0] * q[1] - q[0] * p[1]; } return Math.abs(a / 2); };

export class Paper {
  /** 가로 w, 세로 h인 종이. 가운데가 원점이다. 모서리를 주면 그 모양으로 자른 종이 */
  constructor(w = 2, h = w, { shape, rot = 0 } = {}) { this.ops = []; this.m0 = turn([0, 0, 0], [0, 0, 1], rot * Math.PI / 180); this.faces = [{ p: shape ?? [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], m: this.m0, tag: {}, in: [] }]; }
  /** 지금 자리에서 본 면의 가운데 */
  spot(f) { return put(f.m, ...middle(f.p)); }
  cut(at, d, sel = () => true) { // 접힘선이 지나는 면을 나눈다
    const out = []; for (const f of this.faces) {
      if (!sel(f, this.spot(f))) { out.push(f); continue; } const s = f.p.map((q) => side(put(f.m, ...q), at, d)); if (s.every((v) => v > -EPS) || s.every((v) => v < EPS)) { out.push(f); continue; }
      const A = [], B = []; f.p.forEach((q, i) => { const j = (i + 1) % f.p.length, w = f.p[j]; if (s[i] >= -EPS) A.push(q); if (s[i] <= EPS) B.push(q); if ((s[i] > EPS && s[j] < -EPS) || (s[i] < -EPS && s[j] > EPS)) { const t = s[i] / (s[i] - s[j]), x = [q[0] + (w[0] - q[0]) * t, q[1] + (w[1] - q[1]) * t]; A.push(x); B.push(x); } });
      for (const p of [A, B]) if (p.length > 2 && area(p) > 1e-7) out.push({ p, m: f.m, tag: { ...f.tag }, in: [...f.in], scr: f.scr, was: f.was });
    } this.faces = out; return this;
  }
  /** 두 점 a, b를 지나는 선으로 접는다. a에서 b를 볼 때 왼쪽이 움직인다. up이 참이면 앞으로, 거짓이면 뒤로 넘긴다 */
  fold(a, b, { up = true, sel = () => true, angle = 180, tag, time = 1, along = false, live } = {}) {
    const d = [b[0] - a[0], b[1] - a[1]]; this.cut(a, d, sel); const go = this.faces.filter((f) => { const s = this.spot(f); return side(s, a, d) > EPS && sel(f, s); }); if (!go.length) throw new Error("접을 면이 없다");
    const zs = this.faces.filter((f) => sel(f, this.spot(f))).map((f) => this.spot(f)[2]), z = up ? Math.max(...zs) + THICK / 2 : Math.min(...zs) - THICK / 2; return this.spin([...a, z], [d[0], d[1], 0], (up ? 1 : -1) * angle, { sel: (f) => go.includes(f), tag, time, along, live });
  }
  /** 입체로 세우기: 축 둘레로 고른 면을 돌린다 */
  spin(p, d, deg, { sel = () => true, tag, time = 1, along = false, live, slide = 0 } = {}) {
    const op = { kind: "spin", p, d, s: slide, a: deg * Math.PI / 180, time, along, live }, n = this.ops.push(op) - 1, m = turn(p, d, op.a, slide); for (const f of this.faces) if (sel(f, this.spot(f))) { f.m = mul(m, f.m); f.in.push(n); if (tag) f.tag[tag] = true; } return this;
  }
  /** 다 접힌 모습의 가운데가 [x, y, z]에 오도록 접는 동안 옮긴다. null인 축은 그대로 둔다 */
  center(at, time = 1) { let lo = [9, 9, 9], hi = [-9, -9, -9]; for (const f of this.faces) for (const q of f.p) put(f.m, ...q).forEach((v, i) => { lo[i] = Math.min(lo[i], v); hi[i] = Math.max(hi[i], v); }); const d = at.map((v, i) => (v === null ? 0 : v - (lo[i] + hi[i]) / 2)), l = Math.hypot(...d); return l < 1e-6 ? this : this.spin([0, 0, 0], d, 0, { slide: l, time, along: true }); }
  /** 한꺼번에 접어 넣기(정사각 주머니, 새 기본형처럼 여러 선이 함께 접히는 것).
   *  lines: [점, 점] 선들. 모두 면을 나눈다. on(점, 점)이 참인 이웃끼리만 접힌 것으로 본다. 가만히 있을 곳은 base.
   *  좌표는 펼친 종이 위의 것이고, group을 주면 지금 자리에서 본 것이며 묶음마다 따로 접는다(두 겹을 함께 접을 때) */
  tuck(lines, { base, on, z = () => 0, dir = () => 1, time = 1.4, sel = () => true, along = false, group }) {
    const n = this.ops.push({ kind: "tuck", time, along }) - 1, here = (f, q) => (group ? put(f.m, ...q).slice(0, 2) : q), keep = this.faces.map((f) => f.m), mark = this.faces.map((f) => { if (!group) f.m = ID; return f; });
    this.faces.forEach((f, i) => { f.was = keep[i]; }); for (const [a, b] of lines) this.cut(a, [b[0] - a[0], b[1] - a[1]], (f) => sel(f, put(f.was ?? f.m, ...middle(f.p)))); void mark;
    for (const f of this.faces) { f.m = f.was ?? f.m; delete f.was; } const mine = this.faces.filter((f) => sel(f, this.spot(f))), flat = (t, p) => { const y = p[1] * t.flip, c = Math.cos(t.r), s = Math.sin(t.r); return [p[0] * c - y * s + t.o[0], p[0] * s + y * c + t.o[1]]; };
    const read = (m) => { const flip = m[8] < 0 ? -1 : 1; return { flip, r: Math.atan2(m[1], m[0]), o: [m[9], m[10]] }; }, near = (x, y) => Math.hypot(x[0] - y[0], x[1] - y[1]) < 1e-5, packs = new Map(); for (const f of mine) { const k = group ? group(f, this.spot(f)) : 0; if (!packs.has(k)) packs.set(k, []); packs.get(k).push({ f, q: f.p.map((p) => here(f, p)), c: here(f, middle(f.p)), was: group ? { flip: 1, r: 0, o: [0, 0] } : read(f.m), t: null }); }
    const touch = (x, y) => { for (let i = 0; i < x.q.length; i++) for (let j = 0; j < y.q.length; j++) { const a = x.q[i], b = x.q[(i + 1) % x.q.length], c = y.q[j], d = y.q[(j + 1) % y.q.length]; if ((near(a, d) && near(b, c)) || (near(a, c) && near(b, d))) return [a, b]; } return null; };
    for (const cells of packs.values()) {
      const first = cells.reduce((a, b) => (Math.hypot(a.c[0] - base[0], a.c[1] - base[1]) < Math.hypot(b.c[0] - base[0], b.c[1] - base[1]) ? a : b)); first.t = first.was; const list = [first];
      while (list.length) { const x = list.shift(); for (const y of cells) { if (y === x) continue; const e = touch(x, y); if (!e) continue; let t = x.t; if (on(e[0], e[1])) { const A = flat(t, e[0]), B = flat(t, e[1]), w = Math.atan2(B[1] - A[1], B[0] - A[0]), v = Math.atan2(e[1][1] - e[0][1], e[1][0] - e[0][0]), flip = -t.flip; t = { flip, r: w - v * flip, o: [0, 0] }; const q = flat(t, e[0]); t.o = [A[0] - q[0], A[1] - q[1]]; } if (y.t) { if (!near(flat(y.t, y.c), flat(t, y.c))) throw new Error("평평하게 접히지 않는 선"); continue; } y.t = t; list.push(y); } }
      for (const x of cells) { // 앞 모습에서 뒤 모습으로 가는 움직임을 축 하나의 회전으로 바꾼다
        if (!x.t) throw new Error("이어지지 않은 면"); const a = x.was, b = x.t, flip = a.flip * b.flip, r = flip > 0 ? b.r - a.r : b.r + a.r, T = { flip, r, o: [0, 0] }, p0 = flat(a, x.c), p1 = flat(b, x.c), q = flat(T, p0), o = [p1[0] - q[0], p1[1] - q[1]], rot = Math.atan2(Math.sin(r), Math.cos(r)), z0 = this.spot(x.f)[2], zt = z(x.c, x.f, p1, z0); let s;
        if (flip < 0) { const d = [Math.cos(rot / 2), Math.sin(rot / 2), 0], w = [-d[1], d[0]], h = o[0] * w[0] + o[1] * w[1]; s = { p: [w[0] * h / 2, w[1] * h / 2, 0], d, a: Math.PI * dir(x.c, x.f, p1), s: o[0] * d[0] + o[1] * d[1], z: zt + z0 }; }
        else if (Math.abs(rot) < 1e-6) s = { p: [0, 0, 0], d: [0, 0, 1], a: 0, s: 0, z: zt - z0, o }; else { const k = 1 / (2 * Math.tan(rot / 2)); s = { p: [o[0] / 2 - o[1] * k, o[1] / 2 + o[0] * k, 0], d: [0, 0, 1], a: rot, s: 0, z: zt - z0 }; }
        x.f.m = mul(screw(s, 1), x.f.m); x.f.in.push(n); x.f.scr = { ...x.f.scr, [n]: s }; }
    } return this;
  }
  /** 다 접은 종이를 굳혀서, 때에 따른 모습을 돌려주는 것으로 만든다 */
  done() { return new Clip(this); }
}
const screw = (s, t) => { const m = turn(s.p, s.d, s.a * t, s.s * t); if (s.o) { m[9] += s.o[0] * t; m[10] += s.o[1] * t; } m[11] += s.z * t; return m; };
const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

export class Clip {
  constructor(paper) {
    this.m0 = paper.m0; this.faces = paper.faces.map((f) => ({ p: f.p, in: f.in, tag: f.tag, scr: f.scr })); this.ops = paper.ops; let t = 0, was = 0; for (const o of this.ops) { o.t0 = o.along ? was : t; was = o.t0; o.t1 = o.t0 + o.time; t = Math.max(t, o.t1); } this.length = t; this.live = [...new Set(this.ops.map((o) => o.live).filter(Boolean))];
    this.start = []; let n = 0; for (const f of this.faces) { this.start.push(n); n += f.p.length; } this.size = n; const at = new Map(); this.twin = []; this.faces.forEach((f, i) => f.p.forEach((q, j) => { const k = q.map((v) => Math.round(v * 1e4)).join(); let g = at.get(k); if (!g) { g = []; at.set(k, g); this.twin.push(g); } g.push(this.start[i] + j); })); this.twin = this.twin.filter((g) => g.length > 1);
  }
  /** t(0~1)일 때 모든 면의 꼭짓점. live는 { 이름: 더할 각도(도) } */
  pose(t, live = {}, out = new Float32Array(this.size * 3)) {
    const now = t * this.length, k = this.ops.map((o) => ease((now - o.t0) / o.time)); let soft = 0; this.ops.forEach((o, i) => { if (o.kind === "tuck" && k[i] > 0 && k[i] < 1) soft = Math.max(soft, Math.sin(k[i] * Math.PI)); });
    const spin = this.ops.map((o, i) => (o.kind === "spin" && (k[i] > 0 || live[o.live]) ? turn(o.p, o.d, o.a * k[i] + (live[o.live] ?? 0) * Math.PI / 180 * k[i], o.s * k[i]) : null));
    this.faces.forEach((f, i) => { let m = this.m0; for (const n of f.in) { if (!k[n]) continue; m = mul(this.ops[n].kind === "spin" ? spin[n] : screw(f.scr[n], k[n]), m); } let a = this.start[i] * 3; for (const q of f.p) { out[a++] = m[0] * q[0] + m[3] * q[1] + m[9]; out[a++] = m[1] * q[0] + m[4] * q[1] + m[10]; out[a++] = m[2] * q[0] + m[5] * q[1] + m[11]; } });
    if (soft) { const w = Math.min(1, soft * 2.5); for (const g of this.twin) for (let c = 0; c < 3; c++) { let s = 0; for (const i of g) s += out[i * 3 + c]; s /= g.length; for (const i of g) out[i * 3 + c] += (s - out[i * 3 + c]) * w; } } return out; // 함께 접히는 동안에는 종이가 조금 휘어 이어진 채로 있다
  }
}
