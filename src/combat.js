// 싸움의 규칙. 화면을 모른다. 상태는 모두 그대로 저장할 수 있는 값이고, 같은 씨앗이면 같은 싸움이다
//
// 책상에 줄이 하나 있고, 종이와 접힌 것이 그 줄에 함께 놓인다.
//  - 이웃한 둘을 접으면 하나가 된다. 위로 덮은 쪽이 겉, 덮인 쪽이 속이다.
//  - 턴이 끝나면 접힌 것들이 왼쪽부터 차례로 움직인다. 왼쪽 것의 맨 속색과 오른쪽 것의 겉색이 같으면 이어져서 힘이 반씩 커진다.
//  - 밤을 넘긴 것은 새벽에 흔적을 남긴다. 빨강은 오른쪽 것을 앞지르고, 파랑은 속색으로 물들이고, 초록은 무늬를 묻히고, 노랑은 먼 종이를 데려온다.
//  - 접을 때와 움직일 때마다 버팀이 1씩 준다. 버팀이 0이 되면 한 번 더 움직이고 찢어진다. 찢어진 종이는 이번 싸움에 돌아오지 않는다.
import { FORMS, POWER, PATTERNS, FOES } from "./data.js";

export const ROW = 7, HOLD = 4, MIDDLE = 3; // 가운데 칸
export function next(s) { s.rng = (s.rng + 0x6D2B79F5) | 0; let t = Math.imul(s.rng ^ (s.rng >>> 15), 1 | s.rng); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
export const dice = (s, n) => Math.floor(next(s) * n);
export const shuffle = (s, a) => { for (let i = a.length - 1; i > 0; i--) { const j = dice(s, i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

const sheet = (q) => ({ id: q.id, c: q.c, p: q.p ?? null });
export const has = (it, p) => it.sheets.some((q) => q.p === p);
export const flat = (it) => it.sheets.length === 1;
export const tier = (it) => Math.min(2, it.sheets.length - 2);
export const outer = (it) => it.sheets[0], inner = (it) => it.sheets.at(-1);
export const form = (it) => (flat(it) ? null : FORMS[outer(it).c][tier(it)]);
/** 힘: 겉색과 장수로 정해진 값에, 속에 든 빨강마다 2, 금박마다 3을 더한다 */
export const power = (it) => (outer(it).c === "n" ? 0 : POWER[outer(it).c][tier(it)] + it.sheets.reduce((n, q, i) => n + (i && q.c === "r" ? 2 : 0) + (q.p === "gold" ? 3 : 0), it.more ?? 0));
export const links = (a, b) => !flat(a) && !flat(b) && inner(a).c !== "n" && outer(b).c !== "n" && (inner(a).c === outer(b).c || inner(a).p === "rainbow" || outer(b).p === "rainbow");
export const tool = (s, t) => s.tools.includes(t);

export function newFight({ seed, deck, hp, maxHp, tools = [], foes, level = 0, site = null }) {
  const s = { rng: seed | 0, uid: 1, turn: 0, hp, maxHp, block: 0, hands: 0, free: {}, row: [], draw: deck.map(sheet), gone: [], torn: [], tools: [...tools], level, foes: [], aim: 0, over: null, site };
  shuffle(s, s.draw); s.foes = foes.map((k) => foe(s, k)); morning(s, tool(s, "box") ? 2 : 0); return s;
}
/** 맨 처음 싸움: 두 번만 접으면 색이 이어지게 종이를 바꿔 놓고, 적은 때리기부터 한다. 뽑을 더미와 맞바꾸므로 종이는 그대로다 */
export function firstHand(s, want = "rbbg") {
  [...want].forEach((c, i) => { const it = s.row[i]; if (!it || it.sheets[0].c === c) return; const j = s.row.findIndex((w, k) => k > i && w.sheets[0].c === c), k = s.draw.findIndex((q) => q.c === c); if (j > 0) [s.row[i], s.row[j]] = [s.row[j], s.row[i]]; else if (k >= 0) [it.sheets[0], s.draw[k]] = [s.draw[k], it.sheets[0]]; });
  for (const f of s.foes) { f.at = 0; f.plan = plan(s, f); } return s;
}
function foe(s, kind) {
  const d = FOES[kind], [lo, hi] = d.hp, l = s.level, hp = Math.round((lo + dice(s, hi - lo + 1)) * (1 + (l > 0 ? .1 : 0) + (l > 4 ? .1 : 0) + (d.boss && l > 7 ? .15 : 0)));
  return { uid: s.uid++, kind, hp, maxHp: hp, block: 0, rage: (l > 1 ? 1 : 0) + (l > 5 ? 1 : 0), at: d.boss ? 0 : dice(s, d.script.length), plan: [] };
}
const holdOf = (s, q) => HOLD + (q.p === "tough" ? 2 : 0) - (tool(s, "shred") ? 1 : 0);
function drawOne(s) {
  if (s.row.length >= ROW) return null; if (!s.draw.length) { if (!s.gone.length) return null; s.draw = shuffle(s, s.gone); s.gone = []; }
  const q = s.draw.pop(), it = { uid: s.uid++, sheets: [q], left: holdOf(s, q) + (tool(s, "press") ? 1 : 0), fire: 0, wet: 0 }; s.row.push(it); return it;
}
/** 새 턴: 막기가 사라지고, 네 장을 뽑고, 적이 할 일을 정해 보여 준다 */
function morning(s, extra = 0, ev = null) {
  s.turn++; s.block = 0; s.hands = 3; s.free = {}; for (let i = 0; i < 4 + extra; i++) { const it = drawOne(s); if (it) ev?.push({ t: "draw", uid: it.uid }); }
  if (s.turn > 1) dawn(s, ev);
  for (const f of s.foes) if (f.hp > 0) f.plan = plan(s, f);
}
const POLLEN = ["wave", "star", "gold"];
/** 새벽의 흔적: 어제 접어 둔 것이 오늘의 줄을 바꾼다. 물든 색과 묻은 무늬는 이번 싸움 동안 남는다 */
function dawn(s, ev) {
  const old = s.row.filter((it) => !flat(it) && !it.wet).map((it) => it.uid); if (!old.length) return; ev?.push({ t: "dawn", row: s.row.map((it) => ({ ...it })) });
  for (const uid of old) {
    const i = s.row.findIndex((it) => it.uid === uid), it = s.row[i], p = s.row[i + 1], c = outer(it).c, say = (k, to) => ev?.push({ t: "trace", uid, k, to: to.uid }); if (!p) continue;
    if (c === "r") { s.row[i] = p; s.row[i + 1] = it; say("push", p); }
    else if (c === "b" && flat(p) && inner(it).c !== "n" && inner(it).c !== outer(p).c) { p.sheets = [{ ...outer(p), c: inner(it).c }]; say("dye", p); }
    else if (c === "g" && flat(p) && !outer(p).p && outer(p).c !== "n") { p.sheets = [{ ...outer(p), p: POLLEN[tier(it)] }]; say("mark", p); }
    else if (c === "y") { let j = s.row.length - 1; while (j > i + 1 && !flat(s.row[j])) j--; if (j > i + 1) { const [q] = s.row.splice(j, 1); s.row.splice(i + 1, 0, q); say("fetch", q); } }
  }
}
function plan(s, f) {
  const steps = FOES[f.kind].script[f.at % FOES[f.kind].script.length]; f.at++;
  return steps.map(([t, n, k]) => { if (t === "hit") return { t, n: n + f.rage + Math.max(0, s.turn - 9) * 3, k }; if (/fire|wet|crush|rip|flip|glue/.test(t)) return { t, cells: shuffle(s, [...Array(Math.max(n, Math.min(6, s.row.length))).keys()]).slice(0, n).sort((a, b) => a - b), k: k ?? 1 }; return { t, n }; });
}

// ---------- 내가 하는 일 ----------
export const foldCost = (s, a, b) => (has(a, "thin") && flat(a) || has(b, "thin") && flat(b) || (tool(s, "folder") && !s.free.fold) ? 0 : 1);
/** 접으면 줄어드는 버팀. 젖은 책상에서는 접힌 것을 또 접을 때 하나 더 준다 */
const toll = (s, a, b) => 1 + (s.site?.k === "damp" && !(flat(a) && flat(b)) ? 1 : 0);
export const canFold = (s, i) => { const a = s.row[i], b = s.row[i + 1]; return !!a && !!b && !a.wet && !b.wet && Math.min(a.left, b.left) > toll(s, a, b) && a.sheets.length + b.sheets.length <= 6 && s.hands >= foldCost(s, a, b); };
/** 턴마다 한 번은 손을 쓰지 않고 자리를 바꾼다. 자가 있으면 두 번 */
export const freeMoves = (s) => 1 + (tool(s, "ruler") ? 1 : 0) - (s.free.move ?? 0);
export const canMove = (s, i, j) => i !== j && !!s.row[i] && j >= 0 && j < s.row.length && (s.hands > 0 || freeMoves(s) > 0);
export const canOpen = (s, i) => { const a = s.row[i]; return !!a && !flat(a) && !a.wet && s.row.length + a.sheets.length - 1 <= ROW; };
export const canDrop = (s, i) => !!s.row[i] && flat(s.row[i]);
/** 접으면 무엇이 되는지. over는 위로 덮는 쪽: L은 왼쪽, R은 오른쪽 */
export function folded(a, b, over) { const [x, y] = over === "L" ? [a, b] : [b, a], sheets = [...x.sheets, ...y.sheets]; return { sheets, left: Math.min(a.left, b.left) - 1 + (y.sheets.some((q) => q.c === "g") ? 1 : 0), fire: a.fire || b.fire ? 1 : 0, wet: 0 }; }

export function legal(s) {
  const o = []; if (s.over) return o; const n = s.row.length;
  for (let i = 0; i < n; i++) { if (canFold(s, i)) o.push({ t: "fold", i, over: "L" }, { t: "fold", i, over: "R" }); if (canOpen(s, i)) o.push({ t: "open", i }); if (canDrop(s, i)) o.push({ t: "drop", i }); for (let j = 0; j < n; j++) if (canMove(s, i, j)) o.push({ t: "move", i, j }); }
  s.foes.forEach((f, i) => { if (f.hp > 0 && i !== s.aim) o.push({ t: "aim", i }); }); o.push({ t: "end" }); return o;
}
export const clone = (s) => ({ ...s, free: { ...s.free }, row: s.row.map((q) => ({ ...q })), draw: [...s.draw], gone: [...s.gone], torn: [...s.torn], foes: s.foes.map((f) => ({ ...f })) });

/** 한 가지를 한다. 원래 상태는 그대로 두고 새 상태를 돌려준다. ev에 일어난 일을 차례로 담는다 */
export function play(from, a, ev = null) {
  if (from.over) return from; const s = clone(from), { i } = a;
  if (a.t === "fold" && canFold(s, i)) {
    const x = s.row[i], y = s.row[i + 1], cost = foldCost(s, x, y), under = a.over === "L" ? y : x, it = { uid: s.uid++, ...folded(x, y, a.over) }; it.left -= toll(s, x, y) - 1; if (tool(s, "layer")) it.more = (x.more ?? 0) + (y.more ?? 0) + (flat(x) && flat(y) ? 0 : 2); if (cost === 0 && !(has(x, "thin") && flat(x)) && !(has(y, "thin") && flat(y))) s.free.fold = 1; s.hands -= cost;
    s.row.splice(i, 2, it); ev?.push({ t: "fold", uid: it.uid, a: x.uid, b: y.uid, over: a.over }); if (outer(under).c === "y") pull(s, ev); for (const q of [x, y]) if (flat(q) && has(q, "star")) pull(s, ev);
    if (it.sheets.length > 2 && tool(s, "stamp")) { for (const f of s.foes) hurt(s, f, 5, ev, it.uid); ended(s, ev); }
  } else if (a.t === "move" && canMove(s, i, a.j)) { if (freeMoves(s) > 0) s.free.move = (s.free.move ?? 0) + 1; else s.hands--; const [q] = s.row.splice(i, 1); s.row.splice(a.j, 0, q); ev?.push({ t: "move", uid: q.uid }); }
  else if (a.t === "open" && canOpen(s, i)) { const x = s.row[i], out = x.sheets.map((q) => ({ uid: s.uid++, sheets: [q], left: Math.min(x.left + 1, holdOf(s, q)), fire: x.fire, wet: 0 })); s.row.splice(i, 1, ...out); if (tool(s, "brush")) s.block += 4; if (tool(s, "eraser") && !s.free.open) { s.free.open = 1; s.hands++; } ev?.push({ t: "open", uid: x.uid, into: out.map((q) => q.uid) }); }
  else if (a.t === "drop" && canDrop(s, i)) { const [x] = s.row.splice(i, 1); if (x.sheets[0].c === "n") s.torn.push(x.sheets[0]); else s.gone.push(x.sheets[0]); ev?.push({ t: "drop", uid: x.uid }); if (tool(s, "scissors") && !s.free.drop) { s.free.drop = 1; pull(s, ev); } }
  else if (a.t === "aim" && s.foes[i]?.hp > 0) s.aim = i;
  else if (a.t === "end") evening(s, ev, a.dusk);
  return s;
}
const pull = (s, ev) => { const it = drawOne(s); if (it) ev?.push({ t: "draw", uid: it.uid }); };

/** c는 때린 것의 겉색. 같은 색의 종이를 덧댄 적은 절반만 다친다 */
function hurt(s, f, n, ev, by, c) {
  if (f.hp <= 0 || n <= 0) return; if (c && f.skin === c) n = Math.ceil(n / 2); if (c && FOES[f.kind].patch) f.took = { ...f.took, [c]: (f.took?.[c] ?? 0) + n }; const stop = tool(s, "awl") ? 0 : Math.min(f.block, n); f.block -= stop; f.hp -= n - stop; ev?.push({ t: "hurt", foe: f.uid, n: n - stop, stop, by }); if (f.hp > 0) return; f.hp = 0;
  const up = FOES[f.kind].next; if (up) { const g = foe(s, up); Object.assign(f, { kind: g.kind, hp: g.hp, maxHp: g.maxHp, block: 0, at: 0, plan: [], skin: null, took: null }); ev?.push({ t: "change", foe: f.uid, kind: up }); f.fresh = true; } else ev?.push({ t: "die", foe: f.uid }); // 백지는 쓰러지면 다른 것으로 다시 접힌다
}
const target = (s) => (s.foes[s.aim]?.hp > 0 ? s.foes[s.aim] : s.foes.find((f) => f.hp > 0));
const ended = (s, ev) => { if (!s.over && s.foes.every((f) => f.hp <= 0)) { s.over = "win"; ev?.push({ t: "win" }); } return s.over; };
function tear(s, it, ev) { s.row.splice(s.row.indexOf(it), 1); const back = tool(s, "recycle") && inner(it).c !== "n" ? it.sheets.at(-1) : null; s.torn.push(...it.sheets.filter((q) => q !== back)); if (back) s.gone.push(back); if (tool(s, "basket")) s.hp = Math.min(s.maxHp, s.hp + 1); ev?.push({ t: "tear", uid: it.uid }); if (tool(s, "shred")) for (const f of [...s.foes]) hurt(s, f, it.sheets.length * 9, ev, it.uid); }

/** 겉장 하나를 찢어 낸다. 찢긴 장은 버린 종이로 돌아간다 */
function peel(s, it) { const [top, ...rest] = it.sheets; s.gone.push(top); if (rest.length) it.sheets = rest; else s.row.splice(s.row.indexOf(it), 1); if (rest.length === 1) it.more = 0; }
/** 오른쪽 것과 붙어 하나가 된다. 왼쪽이 겉이다 */
function paste(s, it, ev) { const p = s.row[s.row.indexOf(it) + 1]; if (!p || it.sheets.length + p.sheets.length > 6) return; ev?.push({ t: "paste", uid: it.uid, eat: p.uid }); s.row.splice(s.row.indexOf(p), 1); Object.assign(it, { ...folded(it, p, "L"), more: (it.more ?? 0) + (p.more ?? 0) }); it.left = Math.max(1, it.left); }

/** 이음을 센다. 줄의 자리마다 몇 번째로 이어졌는지(0이면 끊겼거나 처음) */
export function chain(s) { let k = 0, glue = tool(s, "glue"); const end = s.row.at(-1), ring = tool(s, "loop") && s.row.length > 2 && links(end, s.row[0]); return s.row.map((it, i) => { if (!i && ring) { k = 1; return 1; } if (flat(it)) { k = 0; return 0; } const p = s.row[i - 1]; if (p && !flat(p) && (links(p, it) || (glue && !(glue = false) && outer(it).c !== "n"))) k++; else k = 0; return k; }); }

/** dusk가 참이면 다음 아침이 오기 전에 멈춘다. 아직 모르는 것(뽑을 종이, 적의 다음 할 일)을 빼고 내다볼 때 쓴다 */
function evening(s, ev, dusk) {
  ev?.push({ t: "evening" });
  // 내 줄이 왼쪽부터 움직인다
  const ks = chain(s), line = [...s.row], bonus = new Map(), again = new Map(); let long = 0;
  for (let i = 0; i < line.length; i++) {
    const it = line[i]; if (flat(it)) continue; const k = ks[i], c = outer(it).c, t = tier(it), p = line[i + 1]; long = Math.max(long, k);
    let n = power(it) + (bonus.get(it) ?? 0) + (i === 0 && tool(s, "ink") && c !== "n" ? 4 : 0) + (s.site?.k === "moon" && s.site.c === c ? 5 : 0); n *= 1 + k * .5; if (it.fire) n *= tool(s, "candle") ? 2 : 1.5; if (it.wet) n *= .5; if (s.site?.k === "spot" && i === MIDDLE) n *= 1.5; n = Math.round(n);
    const saved = tool(s, "clip") && i === line.length - 1, last = !saved && it.left <= 1, times = Math.min(5, 1 + (again.get(it) ?? 0) + (last ? 1 + (has(it, "spark") ? 1 : 0) : 0) + (tool(s, "compass") && k >= 3 && (!p || !ks[i + 1]) ? 1 : 0));
    ev?.push({ t: "act", uid: it.uid, k, n, times, last });
    if (tool(s, "thread") && k) s.block += 2;
    for (let q = 0; q < times; q++) {
      if (c === "r") hurt(s, target(s) ?? s.foes[0], n, ev, it.uid, c); else if (c === "b") { s.block += n; ev?.push({ t: "block", uid: it.uid, n }); if (t) hurt(s, target(s) ?? s.foes[0], t === 2 ? n : Math.round(n / 2), ev, it.uid, c); } else if (c === "g") for (const f of [...s.foes]) hurt(s, f, n, ev, it.uid, c);
      for (const w of it.sheets) { if (w.p === "wave") s.block += 3; if (w.p === "thorn") for (const f of s.foes) hurt(s, f, 2, ev, it.uid); } s.block += it.sheets.reduce((m, w, j) => m + (j && w.c === "b" ? 3 : 0), 0);
      if (ended(s, ev)) return;
    }
    if (c === "y") { const far = t === 2 ? line.slice(i + 1) : p ? [p] : []; for (const q of far) { if (flat(q)) continue; if (t === 0) bonus.set(q, (bonus.get(q) ?? 0) + n * times); else { again.set(q, (again.get(q) ?? 0) + (outer(q).c === "y" ? 0 : times)); if (t === 1) bonus.set(q, (bonus.get(q) ?? 0) + Math.round(n / 2)); } ev?.push({ t: "help", uid: it.uid, to: q.uid }); } }
    if (!saved) it.left--; if (it.left <= 0) { tear(s, it, ev); if (ended(s, ev)) return; }
  }
  // 적이 보여 준 대로 한다
  for (const f of s.foes) {
    if (f.hp <= 0) continue; if (f.fresh) { f.fresh = false; continue; } f.block = 0; ev?.push({ t: "turn", foe: f.uid });
    if (FOES[f.kind].patch) { const most = Object.entries(f.took ?? {}).sort((a, b) => b[1] - a[1])[0]; f.took = null; if (most && most[0] !== f.skin) { f.skin = most[0]; ev?.push({ t: "patch", foe: f.uid, c: f.skin }); } }
    for (const m of f.plan) {
      if (m.t === "hit") for (let q = 0; q < m.k; q++) { const stop = Math.min(s.block, m.n); s.block -= stop; s.hp -= m.n - stop; ev?.push({ t: "hit", foe: f.uid, n: m.n - stop, stop }); if (s.hp <= 0) { s.hp = 0; s.over = "lose"; ev?.push({ t: "lose" }); return; } }
      else if (m.t === "guard") { f.block += m.n; ev?.push({ t: "guard", foe: f.uid, n: m.n }); } else if (m.t === "rage") { f.rage += m.n; ev?.push({ t: "rage", foe: f.uid, n: m.n }); } else if (m.t === "heal") { f.hp = Math.min(f.maxHp, f.hp + m.n); ev?.push({ t: "heal", foe: f.uid, n: m.n }); }
      else if (m.t === "wind") { if (!tool(s, "weight")) s.row.reverse(); ev?.push({ t: "wind", foe: f.uid }); }
      else if (m.t === "junk") { for (let q = 0; q < m.n && s.row.length < ROW; q++) { const it = { uid: s.uid++, sheets: [{ id: `n${s.uid}`, c: "n", p: null }], left: HOLD, fire: 0, wet: 0 }; s.row.push(it); ev?.push({ t: "junk", uid: it.uid, foe: f.uid }); } }
      else { const hitCells = m.cells.map((q) => s.row[q]).filter(Boolean); for (const it of hitCells) { if (!s.row.includes(it)) continue; ev?.push({ t: m.t, uid: it.uid, foe: f.uid }); if (m.t === "fire") { if (it.wet) it.wet = 0; else it.fire = 1; } else if (m.t === "rip") peel(s, it); else if (m.t === "flip") it.sheets = [...it.sheets].reverse(); else if (m.t === "glue") paste(s, it, ev); else if (m.t === "wet") { if (it.fire) it.fire = 0; else if (!tool(s, "blotter")) it.wet = 2; } else { it.left -= m.k; if (it.left <= 0) { tear(s, it, ev); if (ended(s, ev)) return; } } } }
    }
  }
  // 불은 타면서 오른쪽으로 번지고, 젖은 것은 마른다
  const burning = s.row.filter((q) => q.fire); for (const it of burning) { const p = s.row[s.row.indexOf(it) + 1]; if (p && !p.wet && !p.fire) { p.fire = 1; ev?.push({ t: "spread", uid: p.uid }); } it.left--; ev?.push({ t: "burn", uid: it.uid }); if (it.left <= 0) { tear(s, it, ev); if (ended(s, ev)) return; } }
  for (const it of s.row) if (it.wet) it.wet--;
  // 그 자리의 조건
  const k = s.site?.k; if (k === "gust") { const off = s.row.filter(flat); if (off.length) { s.row = s.row.filter((it) => !flat(it)); for (const it of off) (outer(it).c === "n" ? s.torn : s.gone).push(outer(it)); ev?.push({ t: "gust", uids: off.map((it) => it.uid) }); } }
  else if (k === "candle") { const it = s.row.at(-1); if (it && !it.fire && !it.wet) { it.fire = 1; ev?.push({ t: "spread", uid: it.uid, site: true }); } } else if (k === "spin" && s.row.length > 1) { s.row.push(s.row.shift()); ev?.push({ t: "spin" }); }
  if (dusk) return; ev?.push({ t: "morning" }); morning(s, 0, ev);
}
/** 이대로 턴을 끝내면 어떻게 되는지 */
export function forecast(s) {
  const ev = [], z = play(s, { t: "end", dusk: true }, ev), deal = new Map(); let take = 0, block = 0; for (const e of ev) { if (e.t === "block") block += e.n; if (e.t === "hurt") deal.set(e.foe, (deal.get(e.foe) ?? 0) + e.n); if (e.t === "hit") take += e.n; }
  return { deal, take, block, over: z.over, acts: ev.filter((e) => e.t === "act"), after: z };
}
