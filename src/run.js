// 한 판의 흐름: 갈림길 지도, 종이 고르기, 가게, 쉼터, 일. 화면을 모른다
import { next, dice, shuffle, newFight, firstHand } from "./combat.js";
import { PACKS, TOOLS, PATTERNS, FOES, STARTS, SITES, PLACES, LAIR } from "./data.js";

export const STEPS = 5; // 장마다 걸음 수. 마지막은 우두머리
const KIND = ["fight", "mix", "mix", "shop"];
export function newRun(seed, level = 0, first = false, pack = "plain") {
  const P = STARTS.find((q) => q.id === pack) ?? STARTS[0];
  const r = { v: 1, rng: seed | 0, seed, level, act: 0, step: -1, spot: 0, hp: 60 - (level > 6 ? 8 : 0), maxHp: 60 - (level > 6 ? 8 : 0), coin: P.coin, pack: P.id, deck: [], tools: P.tool ? [P.tool] : [], ids: 1, map: null, phase: "map", fight: null, offer: null, stats: { fights: 0, turns: 0, folds: 0, best: 0 } };
  for (const c of P.deck) add(r, { c }); if (level > 2) add(r, { c: "n" }); r.map = makeMap(r); if (first) r.first = true; return r;
}
export const add = (r, q) => r.deck.push({ id: r.ids++, c: q.c, p: q.p ?? null });

/** 장 하나의 지도. step마다 두세 곳이 있고, 이웃한 곳으로만 이어진다 */
function makeMap(r) {
  const cols = []; for (let i = 0; i < STEPS - 1; i++) { const n = i === 0 ? 2 : 3, kinds = KIND[i] === "fight" ? ["fight", "fight"] : KIND[i] === "shop" ? shuffle(r, ["shop", "rest", "fight"]) : i === 1 ? shuffle(r, ["fight", "event", "fight"]) : shuffle(r, ["hard", "fight", next(r) < .5 ? "rest" : "event"]); cols.push(kinds.slice(0, n).map((k) => ({ k, to: [] }))); }
  cols.push([{ k: "boss", to: [] }]);
  for (let i = 0; i < STEPS - 1; i++) { const a = cols[i], b = cols[i + 1]; a.forEach((q, j) => { const x = b.length === 1 ? 0 : Math.round(j * (b.length - 1) / Math.max(1, a.length - 1)); q.to = [...new Set([x, x + (next(r) < .5 ? -1 : 1)])].filter((v) => v >= 0 && v < b.length).sort((p, w) => p - w); }); b.forEach((_, j) => { if (!a.some((q) => q.to.includes(j))) { const near = Math.round(j * (a.length - 1) / Math.max(1, b.length - 1)); a[near].to.push(j); a[near].to.sort((p, w) => p - w); } }); }
  let was = null; cols.forEach((col, i) => col.forEach((q) => { if (i && /fight|hard|boss/.test(q.k)) { const list = PLACES[r.act].filter((k) => k !== was); was = q.k === "boss" ? LAIR[r.act] : list[dice(r, list.length)]; q.w = was === "moon" ? { k: was, c: PLAIN[dice(r, 4)] } : { k: was }; } }));
  return cols;
}
export const roads = (r) => (r.phase !== "map" ? [] : r.step < 0 ? r.map[0].map((_, i) => i) : r.map[r.step][r.spot].to);

const PLAIN = ["r", "b", "g", "y"], PATS = Object.keys(PATTERNS);
const paper = (r, rich) => ({ c: PLAIN[dice(r, 4)], p: next(r) < rich ? PATS[dice(r, PATS.length)] : null });
const papers = (r, n, rich) => { const o = []; while (o.length < n) { const q = paper(r, rich); if (!o.some((w) => w.c === q.c && w.p === q.p)) o.push(q); } return o; };
const someTool = (r, n) => shuffle(r, Object.keys(TOOLS).filter((t) => !TOOLS[t].only && !r.tools.includes(t))).slice(0, n);
export function gainTool(r, t) { if (!t || r.tools.includes(t)) return; r.tools.push(t); if (t === "lamp") { r.maxHp += 12; r.hp += 12; } }
const heal = (r, n) => { r.hp = Math.min(r.maxHp, r.hp + n); };

/** 지도에서 다음 곳으로 간다 */
export function go(r, i) {
  if (!roads(r).includes(i)) return false; r.step++; r.spot = i; const k = r.map[r.step][i].k, p = PACKS[r.act]; r.offer = null;
  if (/fight|hard|boss/.test(k)) { const set = k === "boss" ? [p.boss] : k === "hard" ? p.hard : r.step === 0 ? p.easy : p.normal, lead = r.first && r.act === 0 && r.step === 0, foes = lead ? p.easy[0] : set[dice(r, set.length)]; r.phase = "fight"; r.kind = k; r.fight = newFight({ seed: dice(r, 2 ** 31), deck: r.deck, hp: r.hp, maxHp: r.maxHp, tools: r.tools, foes, level: r.level, site: r.map[r.step][i].w ?? null }); if (lead) firstHand(r.fight); }
  else if (k === "shop") { r.phase = "shop"; r.offer = { papers: papers(r, 4, .75).map((q) => ({ ...q, cost: q.p ? 45 + dice(r, 11) : 25 })), tools: someTool(r, 2).map((t) => ({ t, cost: 95 + dice(r, 21) })), cut: 40 }; }
  else if (k === "rest") { r.phase = "rest"; r.offer = { heal: Math.round(r.maxHp * (r.level > 3 ? .25 : .35)) }; }
  else { r.phase = "event"; r.offer = { e: dice(r, EVENTS.length) }; }
  return true;
}
/** 싸움이 끝난 뒤. 이겼으면 보상으로, 졌으면 끝으로 */
export function settle(r) {
  const f = r.fight; if (!f?.over) return; r.hp = f.hp; r.stats.fights++; r.stats.turns += f.turn; if (f.over === "lose") { r.phase = "lost"; r.fight = null; return; }
  const k = r.kind; if (k === "boss" && r.act === PACKS.length - 1) { r.phase = "won"; r.fight = null; return; }
  const coin = (k === "boss" ? 70 : k === "hard" ? 42 : 24) + dice(r, 9); r.coin += coin; r.phase = "reward"; r.offer = { coin, papers: papers(r, 3, k === "fight" ? .4 : .85), tools: k === "boss" ? someTool(r, 3) : k === "hard" ? someTool(r, 1) : [], healed: 0 };
  if (k === "boss") { const was = r.hp; heal(r, Math.round((r.maxHp - r.hp) * .6)); r.offer.healed = r.hp - was; } r.fight = null;
}
const onward = (r) => { r.offer = null; r.phase = "map"; if (r.step === STEPS - 1) { r.act++; r.step = -1; r.spot = 0; r.map = makeMap(r); } };
/** 보상: 종이 하나와(건너뛰어도 된다) 도구 하나 */
export function take(r, what) {
  const o = r.offer; if (r.phase !== "reward") return; if (what.tool !== undefined && o.tools.length) { gainTool(r, o.tools[what.tool]); o.tools = []; return; }
  if (what.paper !== undefined) add(r, o.papers[what.paper]); if (o.tools.length === 1) gainTool(r, o.tools[0]); onward(r);
}
export function buy(r, what) {
  const o = r.offer; if (r.phase !== "shop") return false; if (what.leave) { onward(r); return true; }
  const q = what.paper !== undefined ? o.papers[what.paper] : what.tool !== undefined ? o.tools[what.tool] : null; if (q && !q.sold && r.coin >= q.cost) { r.coin -= q.cost; q.sold = true; q.t ? gainTool(r, q.t) : add(r, q); return true; }
  if (what.cut !== undefined && o.cut && r.coin >= o.cut && r.deck.length > 6) { r.coin -= o.cut; r.deck = r.deck.filter((w) => w.id !== what.cut); o.cut = 0; return true; } return false;
}
/** 쉼터: 쉬거나, 종이 한 장에 무늬를 넣거나, 한 장을 버린다 */
export function rest(r, what) {
  if (r.phase !== "rest") return; if (what.heal) heal(r, r.offer.heal); else if (what.dye !== undefined) { const q = r.deck.find((w) => w.id === what.dye); if (!q || q.c === "n") return; q.p = what.p ?? PATS[dice(r, PATS.length)]; } else if (what.cut !== undefined) { if (r.deck.length <= 6) return; r.deck = r.deck.filter((w) => w.id !== what.cut); } onward(r);
}
const most = (r) => PLAIN.map((c) => [c, r.deck.filter((q) => q.c === c).length]).sort((a, b) => b[1] - a[1]);
export const EVENTS = [
  { name: "젖은 편지", text: "잉크가 번진 편지가 떨어져 있습니다.", picks: [["말려서 쓴다. 물결 종이 한 장을 얻고 체력을 5 잃는다", (r) => { add(r, { c: "b", p: "wave" }); r.hp = Math.max(1, r.hp - 5); }], ["접어서 띄워 보낸다. 체력을 8 회복한다", (r) => heal(r, 8)]] },
  { name: "버려진 도시락", text: "금박지에 싸인 도시락입니다. 아직 따뜻합니다.", picks: [["먹는다. 체력을 12 회복한다", (r) => heal(r, 12)], ["금박만 벗긴다. 금박 종이 한 장을 얻는다", (r) => add(r, { c: PLAIN[dice(r, 4)], p: "gold" })]] },
  { name: "종이 도둑", text: "쥐가 종이 묶음을 물고 갑니다.", picks: [["쫓아간다. 체력을 7 잃고 무늬 종이 두 장을 얻는다", (r) => { r.hp = Math.max(1, r.hp - 7); for (const q of papers(r, 2, 1)) add(r, q); }], ["흘린 동전을 줍는다. 동전 30개를 얻는다", (r) => { r.coin += 30; }]] },
  { name: "낡은 서랍", text: "안쪽에 무언가 걸려 있습니다.", picks: [["억지로 연다. 도구 하나와 헌 종이 한 장을 얻는다", (r) => { gainTool(r, someTool(r, 1)[0]); add(r, { c: "n" }); }], ["그냥 둔다. 동전 15개를 줍는다", (r) => { r.coin += 15; }]] },
  { name: "물감 접시", text: "물감이 조금 남아 있습니다.", picks: [["가장 많은 색 종이 한 장을 색동으로 물들인다", (r) => { const c = most(r)[0][0], q = r.deck.find((w) => w.c === c && !w.p); if (q) q.p = "rainbow"; }], ["가장 적은 색 종이 두 장을 만든다", (r) => { const c = most(r).at(-1)[0]; add(r, { c }); add(r, { c }); }]] },
  { name: "촛농", text: "초가 쓰러져 종이 몇 장에 불이 붙었습니다.", picks: [["그대로 태운다. 민무늬 종이 두 장이 사라진다", (r) => { for (let i = 0; i < 2; i++) { const c = most(r)[0][0], q = r.deck.find((w) => !w.p && w.c === c) ?? r.deck.find((w) => !w.p); if (q && r.deck.length > 6) r.deck.splice(r.deck.indexOf(q), 1); } }], ["손으로 끈다. 체력을 6 잃고 불꽃 종이 한 장을 얻는다", (r) => { r.hp = Math.max(1, r.hp - 6); add(r, { c: "r", p: "spark" }); }]] },
];
export function answer(r, i) { if (r.phase !== "event") return; const p = EVENTS[r.offer.e].picks[i]; if (!p) return; p[1](r); onward(r); }

/** 저장해 둔 판이 쓸 만한지 본다. 모양이 다르면 버린다 */
export function sound(r) {
  try { const list = (a) => Array.isArray(a), ok = (q) => q && "rbgyn".includes(q.c) && (q.p === null || q.p in PATTERNS); if (r?.v !== 1 || !list(r.deck) || !r.deck.length || !r.deck.every(ok) || !list(r.tools) || !r.tools.every((t) => t in TOOLS) || !(r.hp > 0) || !(r.act >= 0 && r.act < PACKS.length) || !list(r.map) || !list(r.map[0])) return false;
    if (r.phase === "fight") return !!r.fight && list(r.fight.row) && r.fight.row.every((it) => list(it.sheets) && it.sheets.length && it.sheets.every(ok) && it.left > 0) && list(r.fight.draw) && r.fight.foes.every((f) => f.kind in FOES && list(f.plan)); return r.phase === "map" || !!r.offer; } catch { return false; }
}
