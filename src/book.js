// 도감: 접어 본 것과 만난 적. 고른 것을 돌려 보고, 펼쳤다가 다시 접어 본다
import { FORMS, FOES, COLORS } from "./data.js";
import { mix } from "./text.js";
import { outline, prepare } from "./hints.js";

const DOING = { hit: "때린다", fire: "불을 붙인다", wet: "종이를 적신다", crush: "종이를 구긴다", wind: "줄을 뒤집는다", junk: "헌 종이를 끼운다", guard: "막는다", rage: "힘을 키운다", heal: "체력을 되찾는다" };
const COUNT = ["두 장", "세 장", "네 장부터"], PAPER = { r: "rybg", b: "bryg", g: "gyrb", y: "yrbg" };
const FOLDS = Object.entries(FORMS).filter(([c]) => c !== "n").flatMap(([c, l]) => l.map(([id, name], t) => ({ id, name, c, t }))), MET = Object.entries(FOES).map(([id, f]) => ({ id, name: f.name, foe: f }));

export function makeBook({ S, shelf, box, enter, save, fx, home, calm }) {
  let on = null, tab = "fold", wait = [], grip = null, spin = 0; const known = (q) => (q.foe ? save.get().met : save.get().seen).includes(q.id), list = () => (tab === "fold" ? FOLDS : MET);
  function detail(q) {
    if (!q.foe) return known(q) ? `<p>${mix[q.c][q.t]}.</p><p class="sub">겉이 <b class="${q.c}">${COLORS[q.c]}</b>인 종이 ${COUNT[q.t]}. 지금까지 ${save.get().made[q.id] ?? 1}번 접었다.</p>` : `<p>아직 접어 보지 않았다.</p><p class="sub">겉이 <b class="${q.c}">${COLORS[q.c]}</b>인 종이 ${COUNT[q.t]}.</p>`;
    if (!known(q)) return "<p>아직 만나지 못했다.</p>"; const [a, b] = q.foe.hp, does = [...new Set(q.foe.script.flat().map((m) => DOING[m[0]]))]; return `<p>${does.join(", ")}.</p><p class="sub">체력 ${a === b ? a : `${a}~${b}`}${q.foe.boss ? ", 우두머리" : ""}</p>`;
  }
  function pick(id, quiet) {
    const q = list().find((w) => w.id === id) ?? list()[0], show = box.querySelector(".turn"); for (const b of box.querySelectorAll("[data-see]")) b.setAttribute("aria-pressed", b.dataset.see === q.id); if (on?.o) shelf.drop(on.o); on = { q, o: null }; box.querySelector(".note").innerHTML = `<h2>${known(q) || !q.foe ? q.name : "?"}</h2>${detail(q)}`; show.classList.toggle("yet", !known(q)); show.innerHTML = known(q) ? "" : `<img src="${outline(S.r, q.id)}" alt="">`; box.querySelector(".fold").hidden = !known(q); if (!quiet) fx.draw();
    if (known(q)) { const m = shelf.figure(show, q.id, q.foe ? "k" : PAPER[q.c], 0, .5); on.o = m; m.free_ = true; for (const k of m.mats) k.userData.u.self.value = .5; m.yaw = /crow|blank1|horse/.test(q.id) ? .7 : -.35; m.pitch = 0; m.pose = calm ? 1 : 0; on.t = 0; box.querySelector(".fold input").value = 100; }
  }
  function open(which = tab) {
    tab = which; on = null; const n = (l) => l.filter(known).length; enter("book", `<div class="stage"><div class="turn"></div><div class="note" aria-live="polite"></div><label class="fold"><span>펼치기</span><input type="range" min="0" max="100" value="100" aria-label="접힌 정도"><span>접기</span></label></div><div class="shelf"><div class="tabs">${[["fold", "접은 것", FOLDS], ["foe", "만난 적", MET]].map(([k, t, l]) => `<button type="button" data-tab="${k}" aria-pressed="${k === tab}">${t} <em>${n(l)}/${l.length}</em></button>`).join("")}</div><ul>${list().map((q) => `<li><button type="button" data-see="${q.id}" class="${known(q) ? "" : "yet"}"><img alt=""><span>${known(q) || !q.foe ? q.name : "?"}</span></button></li>`).join("")}</ul><button type="button" class="big" data-home>돌아가기</button></div>`, "book");
    wait = list().map((q) => q.id); pick((list().find(known) ?? list()[0]).id, true); box.querySelector(`[data-tab="${tab}"]`).focus({ preventScroll: true });
    box.onclick = (e) => { const b = e.target.closest("button"); if (!b) return; if (b.dataset.see) pick(b.dataset.see); else if (b.dataset.tab) { fx.page(); open(b.dataset.tab); } else if ("home" in b.dataset) { fx.pick(); on = null; home(); } };
    const el = box.querySelector(".turn"), bar = box.querySelector(".fold input"); bar.oninput = () => { if (on?.o) { on.t = 99; on.o.pose = bar.value / 100; } };
    el.onpointerdown = (e) => { grip = { x: e.clientX, y: e.clientY, id: e.pointerId }; el.setPointerCapture(e.pointerId); }; el.onpointermove = (e) => { if (!grip || e.pointerId !== grip.id || !on?.o) return; spin = (e.clientX - grip.x) * .011; on.o.yaw += spin; on.o.pitch = Math.max(-.7, Math.min(1.1, on.o.pitch + (e.clientY - grip.y) * .008)); grip.x = e.clientX; grip.y = e.clientY; }; el.onpointerup = el.onpointercancel = () => { grip = null; };
  }
  const all = [...FOLDS, ...MET].map((q) => q.id); return { open, idle: () => prepare(S.r, all), get on() { return on; }, run(dt) {
    if (!on) return; if (wait.length && !prepare(S.r, [wait[0]])) { const t = performance.now(); while (wait.length && performance.now() - t < 4 && !prepare(S.r, [wait[0]])) { const id = wait.shift(), im = box.querySelector(`[data-see="${id}"] img`); if (im) im.src = outline(S.r, id); } }
    const o = on.o; if (!o) return; if (on.t < 1.6) { on.t += dt; o.pose = Math.min(1, on.t / 1.5); box.querySelector(".fold input").value = o.pose * 100; } if (!grip) { spin *= Math.max(0, 1 - dt * 3); o.yaw += spin * dt * 40 * .5 + (calm ? 0 : dt * .22); }
  }, close() { on = null; wait = []; } };
}
