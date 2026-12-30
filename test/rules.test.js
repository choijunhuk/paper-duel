import test from "node:test";
import assert from "node:assert/strict";
import { newFight, play, legal, folded, flat, form, power, links, chain, forecast, ROW, HOLD, canFold } from "../src/combat.js";
import { newRun, roads, go, settle, take, buy, rest, answer, sound, EVENTS, STEPS } from "../src/run.js";
import { FOES, PACKS, FORMS, PATTERNS, TOOLS, POWER, STARTS, SITES, LAIR } from "../src/data.js";
import { PIECES, MODELS } from "../src/models.js";
import { put } from "../src/fold.js";
import { about, planText, toolIcon } from "../src/text.js";
import { playRun, turn } from "./bots.js";

const deckOf = (t) => [...t].map((c, i) => ({ id: i, c, p: null })), item = (cs, left = 3, more = {}) => ({ uid: Math.random(), sheets: [...cs].map((c, i) => ({ id: i, c, p: null })), left, fire: 0, wet: 0, ...more });
const fight = (row, foes = ["snail"], more = {}) => { const s = newFight({ seed: 3, deck: deckOf("rbgyrbgy"), hp: 60, maxHp: 60, foes, ...more }); s.row = row; for (const f of s.foes) f.plan = []; return s; };

test("위로 덮은 쪽이 겉이 되고, 겉색과 장수로 무엇이 될지 정해진다", () => {
  const s = fight([item("r", 4), item("b", 4)]), L = play(s, { t: "fold", i: 0, over: "L" }).row[0], R = play(s, { t: "fold", i: 0, over: "R" }).row[0]; assert.equal(form(L)[1], "표창"); assert.equal(form(R)[1], "배"); assert.equal(L.left, 3); assert.equal(s.row.length, 2, "원래 상태는 그대로다");
  assert.equal(form(folded(L, item("g"), "L"))[1], "여우"); assert.equal(form(folded(L, item("gy"), "R"))[1], "연꽃"); for (const c of "rbgy") assert.equal(FORMS[c].length, 3);
});
test("속색과 겉색이 같으면 이어지고, 이어질수록 힘이 반씩 커진다", () => {
  const s = fight([item("rb"), item("br"), item("rg")]); assert.deepEqual(chain(s), [0, 1, 2]); assert.ok(links(s.row[0], s.row[1])); assert.ok(!links(s.row[2], s.row[0])); const ev = []; play(s, { t: "end" }, ev); const acts = ev.filter((e) => e.t === "act"); assert.deepEqual(acts.map((e) => e.n), [POWER.r[0], Math.round((POWER.b[0] + 2) * 1.5), POWER.r[0] * 2]);
  assert.deepEqual(chain(fight([item("rb"), item("y"), item("br")])), [0, 0, 0], "사이에 종이가 있으면 끊긴다");
});
test("버팀이 다 닳으면 한 번 더 움직이고 찢어진다. 펼치면 종이로 돌아온다", () => {
  const s = fight([item("rr", 1)]), ev = [], z = play(s, { t: "end" }, ev); assert.equal(ev.find((e) => e.t === "act").times, 2); assert.equal(z.torn.length, 2); assert.ok(ev.some((e) => e.t === "tear")); const o = play(fight([item("rby", 1)]), { t: "open", i: 0 }); assert.equal(o.row.length, 3); assert.ok(o.row.every((q) => flat(q) && q.left === 2));
});
test("불은 번지고, 젖은 것은 접을 수 없고, 바람은 줄을 뒤집는다", () => {
  let s = fight([item("r"), item("b"), item("g")]); s.foes[0].plan = [{ t: "fire", cells: [0], k: 1 }]; let z = play(s, { t: "end", dusk: true }); assert.deepEqual(z.row.map((q) => q.fire), [1, 1, 0]); s = fight([item("r"), item("b", 3, { wet: 1 })]); assert.ok(!canFold(s, 0));
  s = fight([item("r"), item("b"), item("g")]); s.foes[0].plan = [{ t: "wind" }]; z = play(s, { t: "end", dusk: true }); assert.deepEqual(z.row.map((q) => q.sheets[0].c), ["g", "b", "r"]); assert.deepEqual(play({ ...s, tools: ["weight"] }, { t: "end", dusk: true }).row.map((q) => q.sheets[0].c), ["r", "b", "g"]);
});
test("학은 오른쪽 것을 한 번 더, 봉황은 오른쪽 모두를 한 번 더 움직인다", () => { const act = (row) => { const ev = []; play(fight(row), { t: "end" }, ev); return ev.filter((e) => e.t === "act").map((e) => e.times); }; assert.deepEqual(act([item("yyy"), item("rr"), item("rr")]), [1, 2, 1]); assert.deepEqual(act([item("yyyy"), item("rr"), item("bb")]), [1, 2, 2]); });
test("미리 보기는 실제 결과와 같다", () => { for (let i = 0; i < 60; i++) { let s = newFight({ seed: i, deck: deckOf("rrrbbbgggyyy"), hp: 60, maxHp: 60, foes: ["mouse", "moth"] }); for (let k = 0; k < 4 && !s.over; k++) { for (const a of legal(s).filter((q) => q.t === "fold").slice(0, 2)) s = play(s, a); const f = forecast(s), was = s; s = play(s, { t: "end" }); assert.equal(was.hp - f.take <= 0 ? 0 : was.hp - f.take, s.hp); } } });
test("아무렇게나 두어도 줄은 넘치지 않고 종이는 사라지거나 늘지 않는다", () => {
  for (let i = 0; i < 40; i++) { let s = newFight({ seed: i * 31, deck: deckOf("rrrrbbbbgggyyy"), hp: 200, maxHp: 200, foes: ["snake", "lantern"] }), g = i; for (let n = 0; n < 60 && !s.over; n++) { const l = legal(s); s = play(s, l[(g = (g * 48271) % 2147483647) % l.length]); assert.ok(s.row.length <= ROW); assert.ok(s.row.every((q) => q.left > 0 && q.left <= HOLD + 1)); const all = [...s.draw, ...s.gone, ...s.torn, ...s.row.flatMap((q) => q.sheets)].filter((q) => q.c !== "n"); assert.equal(all.length, 14); assert.equal(new Set(all.map((q) => q.id)).size, 14); } }
});
test("백지는 두 번 다시 접히고 나서야 쓰러진다", () => { let s = fight([item("rrrr", 1)], ["blank1"]); for (const k of ["blank2", "blank3"]) { s.foes[0].hp = 1; s.row = [item("rr")]; s = play(s, { t: "end" }); assert.equal(s.foes[0].kind, k); assert.equal(s.over, null); } s.foes[0].hp = 1; s.foes[0].block = 0; s.row = [item("rr")]; assert.equal(play(s, { t: "end" }).over, "win"); });
test("도구마다 하는 일이 있다", () => {
  const run = (t, row, plan) => { const s = fight(row, ["snail"], { tools: t ? [t] : [] }); if (plan) s.foes[0].plan = plan; return play(s, { t: "end", dusk: true }); }, hp = (t, row) => run(t, row).foes[0].hp; assert.ok(hp("ink", [item("rb")]) < hp(null, [item("rb")])); assert.ok(hp("glue", [item("rb"), item("rb")]) < hp(null, [item("rb"), item("rb")])); assert.equal(run("clip", [item("rb")]).row[0].left, 3); assert.equal(run("blotter", [item("r")], [{ t: "wet", cells: [0], k: 1 }]).row[0].wet, 0); assert.ok(run("thread", [item("rb"), item("br")]).block > run(null, [item("rb"), item("br")]).block);
  const s = fight([item("r", 4), item("b", 4), item("g", 4)], ["snail"], { tools: ["folder", "stamp"] }); const a = play(s, { t: "fold", i: 0, over: "L" }); assert.equal(a.hands, s.hands); const b = play(a, { t: "fold", i: 0, over: "L" }); assert.equal(b.hands, s.hands - 1); assert.equal(b.foes[0].hp, s.foes[0].hp - 5);
});

test("지도는 끊긴 곳이 없고 모든 갈래가 우두머리로 이어진다", () => { for (let i = 0; i < 200; i++) { const r = newRun(i * 77); assert.equal(r.map.length, STEPS); r.map.forEach((col, k) => { if (k < STEPS - 1) for (const q of col) assert.ok(q.to.length && q.to.every((t) => r.map[k + 1][t])); if (k) col.forEach((_, j) => assert.ok(r.map[k - 1].some((q) => q.to.includes(j)))); }); assert.equal(r.map.at(-1)[0].k, "boss"); } });
test("가게, 쉼터, 일, 보상은 돈과 종이를 바르게 옮긴다", () => {
  const at = (phase, offer) => Object.assign(newRun(9), { phase, offer, step: 1 }); let r = at("shop", { papers: [{ c: "r", p: null, cost: 25 }], tools: [{ t: "ink", cost: 100 }], cut: 40 }); const n = r.deck.length; assert.ok(buy(r, { paper: 0 })); assert.equal(r.coin, 15); assert.equal(r.deck.length, n + 1); assert.ok(!buy(r, { paper: 0 })); assert.ok(!buy(r, { tool: 0 })); buy(r, { leave: 1 }); assert.equal(r.phase, "map");
  r = at("rest", { heal: 20 }); r.hp = 50; rest(r, { heal: 1 }); assert.equal(r.hp, 60); r = at("rest", { heal: 20 }); rest(r, { dye: r.deck[0].id, p: "gold" }); assert.equal(r.deck[0].p, "gold"); r = at("reward", { papers: [{ c: "g", p: "wave" }], tools: ["ink"], coin: 1 }); take(r, { paper: 0 }); assert.ok(r.tools.includes("ink")); assert.equal(r.deck.at(-1).p, "wave");
  EVENTS.forEach((e, i) => e.picks.forEach((_, j) => { const q = at("event", { e: i }); answer(q, j); assert.equal(q.phase, "map"); assert.ok(q.hp > 0 && q.hp <= q.maxHp); }));
});
test("저장한 판은 그대로 이어지고, 망가진 저장은 걸러진다", () => {
  const r = newRun(4); go(r, 0); const back = JSON.parse(JSON.stringify(r)); assert.ok(sound(back)); assert.deepEqual(play(back.fight, { t: "end" }), play(r.fight, { t: "end" })); for (const bad of [null, {}, { v: 1 }, { ...back, deck: [] }, { ...back, deck: [{ c: "q", p: null }] }, { ...back, tools: ["없음"] }, { ...back, fight: null }, { ...back, fight: { ...back.fight, foes: [{ kind: "x", plan: [] }] } }, { ...back, hp: 0 }, { ...back, act: 7 }, { ...back, phase: "shop", offer: null }]) assert.ok(!sound(bad));
});
test("봇이 두어도 끝나지 않는 싸움은 없다", () => { for (const bot of ["마구 접기", "처음 하는 사람", "보통"]) for (let i = 0; i < 25; i++) assert.ok(!playRun(i * 101 + 7, i % 9, bot).endless); for (const f of Object.keys(FOES)) { let s = newFight({ seed: 1, deck: deckOf("bbbbbb"), hp: 60, maxHp: 60, foes: [f] }), n = 0; while (!s.over && n++ < 80) s = play(s, { t: "end" }); assert.equal(s.over, "lose", f); } assert.ok(turn); });
test("표에 있는 것은 모두 그릴 수 있고 말로 설명된다", () => {
  for (const c of "rbgyn") for (const [f] of FORMS[c]) assert.ok(MODELS[f], f); for (const k in FOES) { assert.ok(MODELS[k], k); for (const step of FOES[k].script) for (const [t, n, m] of step) assert.doesNotMatch(planText({ t, n, k: m ?? 1, cells: [0] }), /undefined/); } for (const p of PACKS) for (const k of [...p.easy, ...p.normal, ...p.hard, p.boss]) for (const f of k) assert.ok(FOES[f]);
  for (const cs of ["r", "b", "g", "y", "n", "rb", "brg", "gyrb", "yy", "yrb", "yyyy"]) for (const t of about(item(cs))) assert.doesNotMatch(t, /undefined/); for (const t in TOOLS) assert.doesNotMatch(toolIcon(t), /undefined/); for (const p in PATTERNS) assert.ok(power({ sheets: [{ c: "r", p }, { c: "b", p }] }) > 0);
});
test("종이접기는 진짜다: 접는 내내 면의 길이가 그대로고, 다 접혀도 종이가 찢어지지 않는다", () => {
  const CUT = { frog: .98, whale: .84, hull: .35, plane: .33, star: .38, helmet: .32 }; // 가위집을 넣었거나 겹이 두꺼워 벌어진 것
  for (const k in PIECES) {
    const clip = PIECES[k]().done(), dist = (o, a, b) => Math.hypot(o[a * 3] - o[b * 3], o[a * 3 + 1] - o[b * 3 + 1], o[a * 3 + 2] - o[b * 3 + 2]);
    for (const t of [0, .2, .45, .7, 1]) { const o = clip.pose(t); let worst = 0; clip.faces.forEach((f, i) => f.p.forEach((q, j) => { const n = (j + 1) % f.p.length, w = f.p[n]; worst = Math.max(worst, Math.abs(dist(o, clip.start[i] + j, clip.start[i] + n) - Math.hypot(q[0] - w[0], q[1] - w[1]))); })); if (!clip.ops.some((q) => q.kind === "tuck" && t * clip.length > q.t0 && t * clip.length < q.t1)) assert.ok(worst < 1e-4, `${k} ${t} ${worst}`); }
    const o = clip.pose(1); let gap = 0; for (const g of clip.twin) for (const a of g) for (const b of g) gap = Math.max(gap, dist(o, a, b)); assert.ok(gap < (CUT[k] ?? .18), `${k} ${gap}`);
  } assert.deepEqual(put([1, 0, 0, 0, 1, 0, 0, 0, 1, 1, 2, 3], 0, 0), [1, 2, 3]);
});
test("맨 처음 싸움은 두 번 접으면 색이 이어지고, 종이는 늘거나 줄지 않는다", () => {
  for (let i = 0; i < 80; i++) { const r = newRun(i * 131 + 5, 0, true); go(r, i % 2); const s = r.fight, all = [...s.row.flatMap((q) => q.sheets), ...s.draw]; assert.equal(s.row.map((q) => q.sheets[0].c).join(""), "rbbg"); assert.deepEqual(all.map((q) => q.id).sort((a, b) => a - b), r.deck.map((q) => q.id)); assert.ok(s.foes.every((f) => f.plan.every((p) => p.t === "hit")));
    const z = play(play(s, { t: "fold", i: 0, over: "L" }), { t: "fold", i: 1, over: "L" }); assert.ok(chain(z)[1] > 0); assert.ok(sound(JSON.parse(JSON.stringify(r)))); }
});
test("파쇄기는 찢어질 때 터지고, 겹자는 다시 접을수록 세지고, 고리는 양 끝을 잇는다", () => {
  const end = (tools, row, foes = ["snail", "snail"]) => play(fight(row, foes, { tools }), { t: "end", dusk: true }), plain = end([], [item("br", 1)]), bang = end(["shred"], [item("br", 1)]); plain.foes.forEach((f, i) => assert.equal(f.hp - bang.foes[i].hp, 18)); assert.equal(end([], [item("br", 3)]).foes[0].hp, end(["shred"], [item("br", 3)]).foes[0].hp);
  const s = fight([item("r", 4), item("b", 4), item("g", 4)], ["snail"], { tools: ["layer"] }), a = play(s, { t: "fold", i: 0, over: "L" }), b = play(a, { t: "fold", i: 0, over: "L" }), was = play(play(fight([item("r", 4), item("b", 4), item("g", 4)], ["snail"]), { t: "fold", i: 0, over: "L" }), { t: "fold", i: 0, over: "L" }); assert.equal(a.row[0].more, 0); assert.equal(power(b.row[0]), power(was.row[0]) + 2);
  const row = () => [item("rb"), item("gy"), item("br")]; assert.deepEqual(chain(fight(row(), ["snail"])), [0, 0, 0]); assert.deepEqual(chain(fight(row(), ["snail"], { tools: ["loop"] })), [1, 0, 0]);
  const w = end(["recycle"], [item("rb", 1)], ["snail"]); assert.deepEqual(w.gone.map((q) => q.c), ["b"]); assert.deepEqual(w.torn.map((q) => q.c), ["r"]); const e = fight([item("rb", 3)], ["snail"], { tools: ["eraser"] }), h = e.hands; assert.equal(play(e, { t: "open", i: 0 }).hands, h + 1);
  const last = fight([item("br", 1)], ["mouse"], { tools: ["shred"] }); last.foes[0].hp = 15; assert.equal(play(last, { t: "end" }).over, "win");
});
test("시작 묶음마다 종이와 도구가 다르고, 묶음 도구는 가게에 나오지 않는다", () => {
  for (const p of STARTS) { const r = newRun(3, 0, false, p.id); assert.equal(r.deck.map((q) => q.c).join(""), p.deck); assert.deepEqual(r.tools, p.tool ? [p.tool] : []); assert.ok(sound(JSON.parse(JSON.stringify(r)))); for (let i = 0; i < 12; i++) { const o = playRun(i * 91 + 7, 0, "보통", "고르게", null, p.id); assert.ok(!o.endless); assert.ok(o.tools.every((t) => !TOOLS[t].only || t === p.tool)); } }
});
test("새벽의 흔적: 빨강은 앞지르고, 파랑은 물들이고, 초록은 묻히고, 노랑은 데려온다", () => {
  const night = (row) => { const s = fight(row, ["snail"]); s.foes[0].plan = []; s.foes[0].hp = 999; s.draw = []; s.gone = []; return play(s, { t: "end" }).row.map((q) => q.sheets.map((w) => w.c + (w.p ?? "")).join("")); };
  assert.deepEqual(night([item("ry", 3), item("g", 4)]), ["g", "ry"]); assert.deepEqual(night([item("by", 3), item("g", 4)]), ["by", "y"]); assert.deepEqual(night([item("gy", 3), item("b", 4)]), ["gy", "bwave"]); assert.deepEqual(night([item("gyr", 3), item("b", 4)]), ["gyr", "bstar"]);
  assert.deepEqual(night([item("yb", 3), item("r", 4), item("g", 4), item("b", 4)]), ["yb", "b", "r", "g"]); assert.deepEqual(night([item("bn", 3), item("g", 4)]), ["bn", "g"], "헌 종이로는 물들지 않는다");
});
test("적의 손버릇: 겉장을 찢고, 안팎을 뒤집고, 옆과 붙인다", () => {
  const by = (t, row, cells) => { const s = fight(row, ["snail"]); s.foes[0].hp = 999; s.foes[0].plan = [{ t, cells, k: 1 }]; const n = s.row.flatMap((q) => q.sheets).length + s.draw.length, z = play(s, { t: "end", dusk: true }); assert.equal(z.row.flatMap((q) => q.sheets).length + z.draw.length + z.gone.length + z.torn.length, n, "종이는 사라지지 않는다"); return z.row.map((q) => q.sheets.map((w) => w.c).join("")); };
  assert.deepEqual(by("rip", [item("rby", 4)], [0]), ["by"]); assert.deepEqual(by("rip", [item("r", 4), item("b", 4)], [0]), ["b"]); assert.deepEqual(by("flip", [item("rby", 4)], [0]), ["ybr"]); assert.deepEqual(by("glue", [item("r", 4), item("gb", 4)], [0]), ["rgb"]); assert.deepEqual(by("glue", [item("rrrr", 4), item("ggg", 4)], [0]), ["rrrr", "ggg"], "여섯 장을 넘으면 붙지 않는다");
});
test("덧댄 종이: 큰 적은 가장 세게 맞은 색에 절반만 다친다", () => {
  const s = fight([item("rb", 4)], ["owl"]); s.foes[0].plan = []; const a = play(s, { t: "end", dusk: true }); assert.equal(a.foes[0].skin, "r"); const full = s.foes[0].hp - a.foes[0].hp, b = play({ ...a, foes: a.foes.map((f) => ({ ...f, plan: [] })) }, { t: "end", dusk: true }); assert.equal(a.foes[0].hp - b.foes[0].hp, Math.ceil(full / 2)); const c = play(fight([item("rb", 4)], ["snail"]), { t: "end", dusk: true }); assert.ok(!c.foes[0].skin, "작은 적은 덧대지 않는다");
});
test("그 자리의 조건마다 하는 일이 있고, 지도에 미리 적혀 있다", () => {
  const at = (site, row) => { const s = fight(row, ["snail"]); s.site = site; s.foes[0].hp = 999; s.foes[0].plan = []; return s; }, end = (site, row) => play(at(site, row), { t: "end", dusk: true }), row = () => [item("rb", 4), item("g", 4), item("y", 4), item("bg", 4)];
  let z = end({ k: "gust" }, row()); assert.equal(z.row.length, 2); assert.equal(z.gone.length, 2); assert.equal(end({ k: "candle" }, row()).row.at(-1).fire, 1); assert.deepEqual(end({ k: "spin" }, row()).row.map((q) => q.sheets[0].c), ["g", "y", "b", "r"]);
  assert.equal(end(null, [item("rb", 4)]).foes[0].hp - end({ k: "moon", c: "r" }, [item("rb", 4)]).foes[0].hp, 5); assert.ok(end({ k: "spot" }, [item("r", 4), item("r", 4), item("r", 4), item("rb", 4)]).foes[0].hp < end(null, [item("r", 4), item("r", 4), item("r", 4), item("rb", 4)]).foes[0].hp);
  const w = at({ k: "damp" }, [item("rb", 4), item("g", 4), item("y", 4), item("b", 4)]); assert.equal(play(w, { t: "fold", i: 2, over: "L" }).row[2].left, 3); assert.equal(play(w, { t: "fold", i: 0, over: "L" }).row[0].left, 3); w.row[0].left = 2; assert.ok(!canFold(w, 0));
  for (let i = 0; i < 60; i++) { const r = newRun(i * 17); assert.ok(r.map[0].every((q) => !q.w), "첫 싸움에는 없다"); r.map.slice(1).flat().forEach((q) => assert.equal(!!q.w, /fight|hard|boss/.test(q.k))); assert.equal(r.map.at(-1)[0].w.k, LAIR[0]); }
});
test("미리 보기는 조건과 손버릇이 있어도 실제 결과와 같다", () => {
  for (let i = 0; i < 90; i++) { const k = Object.keys(SITES)[i % 6]; let s = newFight({ seed: i, deck: deckOf("rrrbbbgggyyy"), hp: 60, maxHp: 60, foes: [["octopus", "wolf"], ["tiger"], ["blank3"]][i % 3], site: { k, c: "rbgy"[i % 4] } }); for (let n = 0; n < 5 && !s.over; n++) { const f = legal(s).filter((a) => a.t === "fold"); if (f.length) s = play(s, f[i % f.length]); if (s.over) break; const fc = forecast(s), ev = [], z = play(s, { t: "end" }, ev); assert.equal(ev.filter((e) => e.t === "hit").reduce((a, e) => a + e.n, 0), fc.take); assert.equal(z.hp, fc.after.hp); assert.deepEqual(z.foes.map((q) => q.hp), fc.after.foes.map((q) => q.hp)); s = z; } }
});
test("한 가지만 접어서는 이기지 못한다", async () => { const { only } = await import("./recipes.js"); let w = 0; for (const c of ["r", "b", "g", "y"]) for (let i = 0; i < 6; i++) w += only([c], i * 7919 + 13).won; assert.ok(w <= 1, String(w)); });
