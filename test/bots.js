// 난이도를 재는 봇. 넷 모두 사람과 같은 규칙과 같은 정보만 쓴다
import { legal, play, flat, tier, next, power, inner, outer, tool } from "../src/combat.js";
import { newRun, roads, go, settle, take, buy, rest, answer } from "../src/run.js";

/** 턴을 끝낸 뒤의 모습에 점수를 매긴다 */
export function worth(z) {
  if (z.over === "win") return 5000 + z.hp * 20; if (z.over === "lose") return -9000; let v = z.hp * 3.2;
  for (const f of z.foes) if (f.hp > 0) v -= f.hp * 1.15 + 14 + f.rage * 5; for (const it of z.row) v += flat(it) ? 1.2 : Math.min(3, it.left) * (power(it) * .42 + 1) + (it.fire ? -3 : 0) + (it.wet ? -2 : 0); v += (z.draw.length + z.gone.length) * 1.1 - z.row.length * .35;
  return v;
}
const after = (s) => worth(play(s, { t: "end", dusk: true }));
/** 뽑을 종이의 순서는 모르는 것으로 친다 */
const guess = (s, z) => { const c = play(s, { t: "none" }); c.draw = [...s.draw].sort(() => next(z) - .5); return c; };
const drew = (a, b) => b.draw.length < a.draw.length || (b.draw.length > a.draw.length && b.gone.length < a.gone.length);
/** 한 턴을 둔다. 새 종이를 뽑으면 그때 다시 생각한다 */
export function turn(s, bot, z, count) { for (let n = 0; n < 24 && !s.over; n++) { let stop = true; for (const a of BOTS[bot](guess(s, z), z)) { const q = play(s, a); if (count) count[a.t] = (count[a.t] ?? 0) + 1; const d = drew(s, q); s = q; if (d) { stop = false; break; } } if (stop) break; } return s.over ? s : play(s, { t: "end" }); }
const key = (s) => s.row.map((q) => q.sheets.map((w) => w.c + (w.p ?? "")).join("") + q.left + q.fire + q.wet).join() + "/" + s.hands + s.aim + s.block + s.gone.length;
export function beam(s, width, deep, may = () => true) {
  let edge = [{ s, first: [], v: after(s) }], best = edge[0]; const seen = new Set([key(s)]);
  for (let d = 0; d < deep; d++) {
    const nextEdge = []; for (const e of edge) for (const a of legal(e.s)) { if (a.t === "end" || !may(e.s, a)) continue; const z = play(e.s, a), q = key(z); if (seen.has(q)) continue; seen.add(q); if (z.over === "win") return [...e.first, a]; nextEdge.push({ s: z, first: [...e.first, a], v: after(z) }); }
    if (!nextEdge.length) break; nextEdge.sort((a, b) => b.v - a.v); edge = nextEdge.slice(0, width); if (edge[0].v > best.v) best = edge[0];
  }
  return best.first;
}
export const BOTS = {
  "마구 접기": (s, r) => { const o = []; for (let i = 0; i < 4; i++) { const a = legal(s).filter((q) => q.t === "fold"); if (!a.length) break; const p = a[Math.floor(next(r) * a.length)]; o.push(p); s = play(s, p); } return o; },
  "처음 하는 사람": (s, r) => { // 접을 수 있는 것 가운데 셋만 떠올려 보고, 그중 나은 것을 접는다. 자리는 바꾸지 않는다
    const o = []; for (let i = 0; i < 4; i++) { const all = legal(s).filter((q) => q.t === "fold" || q.t === "aim"), some = [...Array(Math.min(3, all.length))].map(() => all[Math.floor(next(r) * all.length)]).map((a) => ({ a, z: play(s, a) })).sort((x, y) => after(y.z) - after(x.z))[0]; if (!some || after(some.z) <= after(s)) break; o.push(some.a); s = some.z; } return o; },
  "보통": (s) => beam(s, 1, 4),
  "고수": (s) => beam(s, 7, 6),
};
const TASTE = { 고르게: {}, 빨강: { r: 3 }, 파랑: { b: 3 }, 초록: { g: 3 }, 노랑: { y: 3 }, 무늬: { p: 4 }, 얇게: { thin: 1 } };
const SCORE = { gold: 4, rainbow: 4, tough: 3, thin: 4, spark: 3, star: 3, wave: 3, thorn: 3 };
const TOOL = { folder: 5, ruler: 5, glue: 4, lamp: 4, ink: 4, clip: 3, box: 3, compass: 3, thread: 3, stamp: 3, awl: 2, press: 4, candle: 2, scissors: 3, basket: 2, brush: 1, weight: 1, blotter: 1, loop: 4, eraser: 3, recycle: 3 };

/** 한 판을 끝까지. skill은 싸우는 법, taste는 종이를 모으는 취향 */
export function playRun(seed, level, bot, taste = "고르게", log = null, pack = "plain") {
  const r = newRun(seed, level, false, pack), z = { rng: seed ^ 0x5bd1e995 }, want = TASTE[taste], smart = bot === "고수" || bot === "보통", like = (q) => { const mine = r.deck.filter((w) => w.c === q.c).length; return (q.p ? SCORE[q.p] + (want.p ?? 0) : 0) + (want[q.c] ?? 0) * 2 + (taste === "고르게" || want.p || want.thin ? 2.5 - mine * .45 : 0); }; let turns = 0, guard = 0;
  while (r.phase !== "won" && r.phase !== "lost" && guard++ < 400) {
    if (r.phase === "map") { const o = roads(r), v = (i) => { const k = r.map[r.step + 1][i].k, low = r.hp / r.maxHp; return smart ? { fight: 3, hard: low > .75 ? 4 : 0, rest: low < .6 ? 6 : 1.5, shop: r.coin > 70 ? 4 : 1, event: 3.2, boss: 1 }[k] : next(z); }; go(r, o.sort((a, b) => v(b) - v(a))[0]); }
    else if (r.phase === "fight") {
      const f = r.fight.foes.map((q) => q.kind).join("+"), hp = r.hp; let s = r.fight, t = 0; while (!s.over) { s = turn(s, bot, z, COUNT); if (++t > 60) { log?.({ endless: f }); return { won: false, act: r.act, endless: true, turns }; } } turns += s.turn; r.fight = s; const act = r.act; settle(r); log?.({ act, f, kind: r.kind, turn: s.turn, lost: hp - s.hp, win: s.over === "win" });
    } else if (r.phase === "reward") { if (r.offer.tools.length > 1) take(r, { tool: r.offer.tools.map((q, i) => [smart ? TOOL[q] : next(z), i]).sort((a, b) => b[0] - a[0])[0][1] }); const p = r.offer.papers.map((q, i) => [smart ? like(q) : next(z) * 4, i]).sort((a, b) => b[0] - a[0])[0]; take(r, p[0] > (want.thin ? 5 : r.deck.length > 20 ? 3.5 : 1) ? { paper: p[1] } : {}); }
    else if (r.phase === "shop") { if (smart) { const t = r.offer.tools.findIndex((q) => r.coin >= q.cost && TOOL[q.t] >= 3); if (t >= 0) buy(r, { tool: t }); const p = r.offer.papers.findIndex((q) => r.coin >= q.cost && like(q) > 4); if (p >= 0) buy(r, { paper: p }); const n = r.deck.find((q) => q.c === "n") ?? (want.thin || want.r || want.b || want.g || want.y ? r.deck.find((q) => !q.p && !want[q.c]) : null); if (n && r.coin >= r.offer.cut) buy(r, { cut: n.id }); } buy(r, { leave: 1 }); }
    else if (r.phase === "rest") { const q = r.deck.find((w) => !w.p && w.c !== "n"); rest(r, r.hp / r.maxHp < .7 || !q ? { heal: 1 } : { dye: q.id }); }
    else if (r.phase === "event") answer(r, smart ? (r.hp > r.maxHp * .5 ? 0 : 1) : Math.floor(next(z) * 2));
  }
  return { won: r.phase === "won", act: r.act, step: r.step, turns, deck: r.deck, tools: r.tools };
}

export const COUNT = {};
