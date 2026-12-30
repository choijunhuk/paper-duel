// 답이 굳는지 재는 봇: 고수와 똑같이 내다보되, 겉색이 정해 둔 색인 것만 접는다
import { folded, outer } from "../src/combat.js";
import { BOTS, playRun, beam } from "./bots.js";
const TASTE = { r: "빨강", b: "파랑", g: "초록", y: "노랑" };
/** cs에 든 겉색만 쓰는 봇으로 한 판을 끝까지 둔다 */
export function only(cs, seed, level = 0) {
  const name = `겉색 ${cs.join("")}`; BOTS[name] ??= (s) => beam(s, 7, 6, (z, a) => a.t !== "fold" || cs.includes(outer(folded(z.row[a.i], z.row[a.i + 1], a.over)).c)); return playRun(seed, level, name, cs.length === 1 ? TASTE[cs[0]] : "고르게");
}
if (import.meta.url === `file://${process.argv[1]}`) { // node test/recipes.js [판 수]
  const n = +process.argv[2] || 100, row = (name, f) => { let w = 0; for (let i = 0; i < n; i++) w += f(i * 7919 + 13).won; return { "접는 법": name, 판: n, 이김: `${Math.round(w / n * 100)}%` }; }, out = [row("그때그때", (s) => playRun(s, 0, "고수"))];
  for (const [c, k] of [["r", "빨강만"], ["b", "파랑만"], ["g", "초록만"], ["y", "노랑만"], ["rb", "빨강과 파랑만"], ["by", "파랑과 노랑만"], ["bg", "파랑과 초록만"]]) out.push(row(k, (s) => only([...c], s))); console.table(out);
}
