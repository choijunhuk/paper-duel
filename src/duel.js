// 싸움 화면의 조작: 끌어다 접기, 자리 옮기기, 펼치기, 버리기, 턴 끝내기. 마우스, 터치, 키보드가 모두 같은 일을 한다
import { play, canFold, canMove, canOpen, canDrop, folded, freeMoves, chain, forecast, flat, form } from "./combat.js";
import { THREE } from "./stage.js";
import { FOES, SITES } from "./data.js";
import { makeBattle } from "./view.js";
import { name, about, planText, icon, DOES, siteIcon, siteText } from "./text.js";
import { calm, touch } from "./ui.js";

export function makeDuel(S, desk, glow, bits, ui, sound, hooks) {
  const { fx } = sound, el = S.r.domElement, B = makeBattle(S, desk, glow, bits, fx, ui.tags, calm); let s = null, sel = -1, hover = -1, busy = false, down = null, drop = null, held = null, lesson = -1, last = null; B.visible = false;
  const q = ui.q, ray = new THREE.Raycaster(), P2 = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -.75), hit = new THREE.Vector3();
  // 처음 하는 사람에게 하나씩 알려 준다. 앞의 세 가지는 첫 턴에 손으로 해 보고, 나머지는 턴마다 하나씩 나온다
  const WORD = { r: "<b class=r>빨강</b>", b: "<b class=b>파랑</b>", g: "<b class=g>초록</b>", y: "<b class=y>노랑</b>" }, LATER = ["적 머리 위의 표시가 이번 턴에 적이 할 일입니다. <b class=b>파랑</b>은 막고, <b class=g>초록</b>은 모두를 때리고, <b class=y>노랑</b>은 오른쪽 것을 돕습니다.", "접을 때와 움직일 때마다 종이가 구겨집니다. 버팀이 다 닳으면 한 번 더 움직이고 찢어집니다. 아까우면 펼쳐서 종이로 되돌리세요.", "접힌 것도 옆 종이와 다시 접을 수 있습니다. 세 장, 네 장이면 더 큰 것이 됩니다."], ALL = 3 + LATER.length;
  /** 지금 접으면 색이 이어지는 자리. 아직 접은 것이 없으면 맨 앞의 두 장 */
  function guide() { let best = null; for (let i = 0; i < s.row.length - 1; i++) if (flat(s.row[i]) && flat(s.row[i + 1]) && canFold(s, i)) for (const over of ["L", "R"]) { const z = play(s, { t: "fold", i, over }), n = chain(z).filter((k) => k > 0).length; if (!best || n > best.n) best = { n, i, from: over === "L" ? i : i + 1, to: over === "L" ? i + 1 : i }; } return best; }
  function teach(e) {
    if (lesson < 0) return; const was = lesson; if (e === "fold" && lesson < 2) lesson++; if (e === "end") lesson = lesson < 3 ? 3 : lesson + 1; if (lesson === 1 && !(guide()?.n > 0)) lesson = 2; if (lesson !== was) hooks.learned(lesson); ui.root.classList.toggle("nudge", lesson === 2); if (lesson >= ALL) { lesson = -1; ui.tip(""); B.demo(); hooks.taught(); return; }
    if (lesson > 1) { B.demo(); return ui.tip(lesson === 2 ? (chain(s).some((k) => k > 0) ? "색이 맞닿아 실로 묶였습니다. 묶일 때마다 힘이 반씩 커집니다. 이제 턴을 끝내면 왼쪽부터 움직입니다." : "턴을 끝내면 접은 것들이 왼쪽부터 차례로 움직입니다.") : LATER[lesson - 3]); }
    const w = guide(); if (!w) { B.demo(); return ui.tip(""); } B.demo(w.from, w.to); const x = WORD[s.row[w.from].sheets[0].c], y = WORD[s.row[w.to].sheets[0].c]; ui.tip(lesson === 0 ? `${x} 종이를 끌어 옆 ${y} 위에 덮으세요. 덮은 색이 할 일을 정합니다.` : `잘 접었습니다. 이번에는 ${x} 종이를 옆 ${y} 위에 덮어 보세요. 옆 것과 색이 맞닿아 이어집니다.`);
  }

  function refresh() {
    if (!s) return; B.dream(null); B.hints.tieNext(null); const fc = last = s.over ? { deal: new Map(), take: 0, acts: [] } : forecast(s); B.aim(s.foes[s.aim]?.hp > 0 ? s.foes[s.aim].uid : s.foes.find((f) => f.hp > 0)?.uid); B.hint(fc, chain(s)); hud(s.hp, s.block, s.over ? 0 : fc.take);
    const free = freeMoves(s); q(".hands").innerHTML = [0, 1, 2].map((i) => `<i class="${i < s.hands ? "on" : ""}"></i>`).join("") + `<span class="${free > 0 ? "on" : ""}">${free > 0 ? `자리 바꾸기 ${free > 1 ? free : ""} 공짜` : ""}</span>`; q(".hands").setAttribute("aria-label", `남은 손 ${s.hands}, 공짜 자리 바꾸기 ${Math.max(0, free)}`);
    total(fc); q(".go").classList.toggle("ready", s.hands === 0 || !s.row.some((_, i) => canFold(s, i))); q(".go").disabled = busy || !!s.over; info(); actions(); peek(held ? held.i : sel); hooks.save(s);
  }
  /** 이 일을 하면 이번 턴의 결과가 어떻게 바뀌는지 미리 보여 준다 */
  function preview(a, it, at) { if (!a) { B.dream(null); B.hints.tieNext(null); if (last && s && !busy) { B.hint(last, chain(s)); total(last); } return; } const z = play(s, a), fc = z.over ? { deal: new Map(), take: 0, acts: [] } : forecast(z); if (it) B.dream(it, at); if (a.t === "fold") B.hints.tieNext(chain(z), (k) => (k < a.i ? k : k === a.i ? at : k + 1)); for (const f of B.foes.values()) f.label(fc.deal.get(f.uid) ?? 0); total(last, fc); }
  /** 고른 종이를 양옆에 덮으면 무엇이 되고 이번 턴에 무엇이 달라지는지 */
  function options(i) {
    const o = []; if (!s?.row[i] || s.over) return o; for (const j of [i - 1, i + 1]) { const at = Math.min(i, j); if (!s.row[j] || !canFold(s, at)) continue; const over = j > i ? "L" : "R", z = play(s, { t: "fold", i: at, over }), it = folded(s.row[at], s.row[at + 1], over), fc = z.over ? null : forecast(z), was = chain(s).filter((k) => k > 0).length, ks = chain(z), p = [];
      if (fc) { const d = sumOf(fc) - sumOf(last), b = fc.block - last.block, n = ks.filter((k) => k > 0).length - was; if (d) p.push(`<span class="r">피해 ${d > 0 ? "+" : ""}${d}</span>`); if (b) p.push(`<span class="b">막기 ${b > 0 ? "+" : ""}${b}</span>`); if (n > 0) p.push(`<em>실이 이어짐</em>`); else if (n < 0) p.push(`<span class="no">실이 끊김</span>`); } if (!p.length) p.push(`<span>${DOES[it.sheets[0].c]}</span>`); o.push({ j, it, a: { t: "fold", i: at, over }, html: p.join(" ") }); }
    return o;
  }
  /** 접는 선과 양옆의 모양을 맞춰 놓는다. i는 고르거나 집은 것, on은 덮고 있는 자리 */
  function peek(i, on = -1) { const list = busy ? [] : options(i); B.hints.peek(list, on); B.hints.folds(s && !busy && !s.over ? s.row.map((_, k) => canFold(s, k)) : [], list.map((q) => q.a.i)); }
  const sumOf = (fc) => [...fc.deal.values()].reduce((x, y) => x + y, 0);
  function total(fc, next) { const a = sumOf(fc), b = next && sumOf(next), c = fc.take, d = next?.take, to = (x, y) => (next && y !== x ? `${x}<em>→</em><strong>${y}</strong>` : x); q(".sum").innerHTML = `<span class="r">${icon("hit")}${to(a, b)}</span><span class="${(d ?? c) ? "bad" : "ok"}">${icon("block")}${next && d !== c ? `${c ? `-${c}` : 0}<em>→</em><strong>${d ? `-${d}` : "무사"}</strong>` : c ? `-${c}` : "무사"}</span>`; q(".sum").classList.toggle("up", !!next); }
  const hud = (hp, shield, take = 0) => { const h = q(".hp"), m = s.maxHp; h.innerHTML = `<i style="width:${hp / m * 100}%"></i><u style="left:${Math.max(0, hp - take) / m * 100}%;width:${Math.min(hp, take) / m * 100}%"></u><b>${hp} / ${m}</b>`; h.setAttribute("aria-label", `체력 ${hp} / ${m}`); const b = q(".shield"); b.hidden = !shield; b.innerHTML = `${icon("block")}${shield}`; };
  const describe = () => `${s.turn}턴. 남은 손 ${s.hands}. 줄: ${s.row.map((it, i) => `${i + 1}번 ${name(it)}${flat(it) ? "" : ` 버팀 ${it.left}`}${it.fire ? " 불" : ""}${it.wet ? " 젖음" : ""}`).join(", ") || "비어 있음"}. 적: ${s.foes.filter((f) => f.hp > 0).map((f) => `${FOES[f.kind].name} 체력 ${f.hp}, ${f.plan.map(planText).join(", ")}`).join(". ")}.`;

  // ---------- 설명과 할 일 단추 ----------
  function info() { const box = q(".info"), i = held ? -1 : hover >= 0 ? hover : sel, it = s?.row[i]; if (!it || busy) { if (!drop?.word) box.classList.remove("on"); return; } card(it); }
  const card = (it, head = "") => { const box = q(".info"); box.innerHTML = `${head}<h3 class="${it.sheets[0].c}">${name(it)}</h3>${about(it).map((t) => `<p>${t}</p>`).join("")}`; box.classList.add("on"); };
  function actions() {
    const box = q(".act"), it = s?.row[sel]; if (!it || busy || s.over) { box.innerHTML = ""; box.classList.remove("on"); return; } const b = (k, t, sub, ok = true) => `<button type="button" data-do="${k}"${ok ? "" : " disabled"}>${t}${sub ? `<small>${sub}</small>` : ""}</button>`, L = s.row[sel - 1], R = s.row[sel + 1], what = (x, y, o) => { const z = folded(x, y, o); return `${form(z)[1]}`; }, o = [];
    if (L) o.push(b("L", "왼쪽에 덮기", what(L, it, "R"), canFold(s, sel - 1))); if (R) o.push(b("R", "오른쪽에 덮기", what(it, R, "L"), canFold(s, sel))); if (!flat(it)) o.push(b("open", "펼치기", `${it.sheets.length}장으로`, canOpen(s, sel))); else o.push(b("drop", "버리기", "")); o.push(b("ml", "◀", "", canMove(s, sel, sel - 1)), b("mr", "▶", "", canMove(s, sel, sel + 1))); box.innerHTML = o.join(""); box.classList.add("on"); const [x, y] = B.under(sel), w = box.offsetWidth / 2 + 10, H = ui.root.clientHeight, free = ui.root.clientWidth - (H < 460 ? q(".go").offsetWidth + 24 : 0); box.style.left = `${Math.max(w, Math.min(free - w, x))}px`; box.style.top = `${Math.min(y + 20, H - box.offsetHeight - 8)}px`;
  }
  const no = (t) => { fx.no(); ui.tip(t); };
  function why(a, b) { if (!a || !b) return ""; if (a.wet || b.wet) return "젖은 종이는 마를 때까지 접을 수 없습니다."; if (s.site?.k === "damp" && a.sheets.length + b.sheets.length > 2 && Math.min(a.left, b.left) === 2) return "젖은 책상에서는 구겨진 것을 또 접으면 찢어집니다."; if (Math.min(a.left, b.left) <= 1) return "버팀이 1 남은 것은 더 접을 수 없습니다."; if (a.sheets.length + b.sheets.length > 6) return "여섯 장까지만 접을 수 있습니다."; return "이번 턴에 쓸 손이 없습니다."; }
  /** 내가 할 일 하나 */
  function act(a) {
    if (busy || !s || s.over) return false; if (a.t === "fold" && !canFold(s, a.i)) { no(why(s.row[a.i], s.row[a.i + 1])); return false; } if (a.t === "move" && !canMove(s, a.i, a.j)) { no("이번 턴에 쓸 손이 없습니다."); return false; } if (a.t === "open" && !canOpen(s, a.i)) { no(s.row[a.i]?.wet ? "젖은 것은 마를 때까지 펼 수 없습니다." : "줄이 가득 차서 펼 자리가 없습니다."); return false; }
    const ev = [], uid = s.row[sel]?.uid, z = play(s, a, ev); s = z; if (a.t === "fold") { const f = ev.find((e) => e.t === "fold"); sel = z.row.findIndex((it) => it.uid === f.uid); { const it = z.row[sel]; B.name = { text: name(it), first: hooks.folded(it) }; } ui.say(`${name(z.row[sel])} 접음.`); } else if (a.t === "aim") fx.turn(); else sel = z.row.findIndex((it) => it.uid === uid);
    if ((touch || lesson >= 0) && a.t === "fold") sel = -1; hover = -1; B.hover(sel); B.show(z, ev); if (lesson < 0) ui.tip(""); teach(a.t); refresh(); if (z.over) finish(); return true;
  }
  async function end() {
    if (busy || !s || s.over) return; busy = true; sel = hover = -1; if (lesson < 0) ui.tip(""); B.hover(-1); actions(); info(); B.hints.peek([]); q(".go").disabled = true; const ev = [], z = play(s, { t: "end" }, ev), was = s; let shield = s.block, hp = s.hp, long = 0; const chainEl = q(".chain"); ui.root.classList.add("evening");
    await B.evening(ev, z, { block: shield, chain(k) { long = Math.max(long, k); if (!k) { chainEl.className = "chain"; return; } chainEl.innerHTML = `<b>${k}</b> 이음 <em>x${(1 + k * .5).toString()}</em>`; chainEl.className = "chain"; void chainEl.offsetWidth; chainEl.className = `chain on k${Math.min(5, k)}`; }, shield(n) { shield = n; hud(hp, shield); }, hit(n, b) { chainEl.className = "chain"; hp = Math.max(0, hp - n); shield = b; hud(hp, shield); } });
    chainEl.className = "chain"; ui.root.classList.remove("evening"); hooks.chained(long); s = z; busy = false; B.speed = 1; teach("end"); if (lesson < 0) news(ev); refresh(); ui.say(describe()); if (z.over) finish(); void was;
  }
  /** 처음 보는 일은 한 번만 말로 알려 준다 */
  function news(ev = []) {
    const has = (t) => ev.some((e) => e.t === t), W = s?.site; if (has("trace") && hooks.once("trace")) return ui.tip("접어 둔 것은 새벽마다 이웃에 흔적을 남깁니다. 고르면 무슨 흔적인지 보입니다.");
    if (has("patch") && hooks.once("patch")) return ui.tip("적이 방금 맞은 색을 덧댔습니다. 같은 색에는 절반만 다치니 다른 색으로 때리세요."); if (!ev.length && W && !q(".site span:last-child").offsetWidth) ui.tip(`<b>${SITES[W.k].name}</b>: ${siteText(W)}.`);
  }
  const finish = () => { busy = true; const z = s; B.wait(z.over === "win" ? .5 : .9).then(() => { hooks.over(z); }); };

  // ---------- 끌기와 누르기 ----------
  const at3 = (e) => { const b = el.getBoundingClientRect(); P2.set((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2); ray.setFromCamera(P2, S.camera); return ray.ray.intersectPlane(plane, hit) ?? hit; }, xy = (e) => { const b = el.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  /** 끌고 있는 것을 여기 놓으면 무슨 일이 되는지 */
  function aimAt(e) {
    const [x, y] = xy(e), i = held.i, n = s.row.length, [j, off] = B.slotAt(x, y), p = desk.pile.position, [px, py] = B.project(p.x, .3, p.z); if (Math.hypot(x - px, y - py) < 60 && flat(s.row[i])) return { a: { t: "drop", i }, word: "버리기" }; if (j < 0) return null;
    if (j !== i && j < n && Math.abs(off) < .34 && Math.abs(j - i) === 1) { const a = { t: "fold", i: Math.min(i, j), over: j > i ? "L" : "R" }, z = folded(s.row[a.i], s.row[a.i + 1], a.over); return { a, z, word: canFold(s, a.i) ? "" : why(s.row[a.i], s.row[a.i + 1]), at: j }; }
    let to = Math.min(n - 1, j); if (j < n && j !== i && Math.abs(j - i) > 1) { to = j; } if (to === i) return null; return { a: { t: "move", i, j: to }, word: canMove(s, i, to) ? `${to + 1}번 자리로` : "이번 턴에 쓸 손이 없습니다.", at: to };
  }
  ui.listen(el, "pointerdown", (e) => { if (down || e.button || !s || !hooks.on()) return; sound.start(); if (busy) { B.speed = 3.2; return; } const [x, y] = xy(e), [j] = B.slotAt(x, y); down = { id: e.pointerId, x: e.clientX, y: e.clientY, i: j >= 0 && j < s.row.length ? j : -1 }; el.setPointerCapture?.(e.pointerId); });
  ui.listen(el, "pointermove", (e) => {
    if (!s || busy || !hooks.on()) return; const [x, y] = xy(e); if (down && e.pointerId === down.id) {
      if (!held && down.i >= 0 && s.row[down.i] && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 9) { held = { i: down.i, uid: s.row[down.i].uid }; sel = -1; actions(); fx.pick(); peek(held.i); ui.root.classList.add("dragging"); }
      if (held) { const p = at3(e).clone(); p.z = Math.min(4.2, Math.max(-1, p.z)); B.drag(held.uid, p); const z = aimAt(e); drop = z; B.hover(z?.at ?? -1); const box = q(".info"); if (z?.z) { if (z.word) card(z.z, `<p class="no">${z.word}</p>`); else box.classList.remove("on"); const k = `${z.a.i}${z.a.over}`; if (held.k !== k) { held.k = k; peek(held.i, z.at); preview(z.word ? null : z.a, z.z, z.at); } } else if (z?.word) { box.innerHTML = `<p class="cost">${z.word}</p>`; box.classList.add("on"); } else box.classList.remove("on"); if (!z?.z && held.k) { held.k = null; peek(held.i); preview(null); } } return; }
    if (e.pointerType === "touch") return; const [j] = B.slotAt(x, y), n = j >= 0 && j < s.row.length ? j : -1; if (n !== hover) { hover = n; B.hover(n >= 0 ? n : sel); info(); } const f = n < 0 ? B.foeUnder(x, y) : null; foeCard(f); el.style.cursor = n >= 0 ? "grab" : f ? "pointer" : "";
  });
  const foeCard = (uid) => { const f = uid && s.foes.find((w) => w.uid === uid), box = q(".info"); if (!f) { if (box.dataset.foe) { delete box.dataset.foe; info(); } return; } if (box.dataset.foe === String(uid)) return; box.dataset.foe = uid; box.innerHTML = `<h3>${FOES[f.kind].name}</h3>${f.plan.map((m) => `<p>${icon(m.t)} ${planText(m)}</p>`).join("")}`; box.classList.add("on"); };
  const lift = (e, ok) => {
    if (!down || e.pointerId !== down.id) return; const d = down; down = null; if (held) { const z = ok ? drop : null, h = held; held = drop = null; B.drag(null); ui.root.classList.remove("dragging"); q(".info").classList.remove("on"); B.hover(-1); if (z) { act(z.a); if (sel >= 0) { sel = -1; B.hover(-1); refresh(); } } else { refresh(); void h; } return; } if (!ok || !s || busy) return; const [x, y] = xy(e);
    if (d.i >= 0) { if (sel >= 0 && sel !== d.i && Math.abs(sel - d.i) === 1 && touch) { act({ t: "fold", i: Math.min(sel, d.i), over: d.i > sel ? "L" : "R" }); sel = -1; refresh(); return; } sel = sel === d.i ? -1 : d.i; fx.pick(); B.hover(sel); refresh(); return; } const f = B.foeUnder(x, y); if (f) { const i = s.foes.findIndex((w) => w.uid === f); if (touch) foeCard(f); if (i !== s.aim) act({ t: "aim", i }); return; } if (sel >= 0) { sel = -1; B.hover(-1); refresh(); } if (touch) foeCard(null);
  };
  ui.listen(el, "pointerup", (e) => lift(e, true)); ui.listen(el, "pointercancel", (e) => lift(e, false)); ui.listen(el, "contextmenu", (e) => e.preventDefault());
  for (const t of ["pointerover", "focusin"]) q(".act").addEventListener(t, (e) => { const k = e.target.closest("[data-do]")?.dataset.do, i = sel; if (busy || !s?.row[i] || e.pointerType === "touch") return; const f = k === "L" && canFold(s, i - 1) ? { a: { t: "fold", i: i - 1, over: "R" }, z: folded(s.row[i - 1], s.row[i], "R"), at: i - 1 } : k === "R" && canFold(s, i) ? { a: { t: "fold", i, over: "L" }, z: folded(s.row[i], s.row[i + 1], "L"), at: i + 1 } : null; if (f) { preview(f.a, f.z, f.at); peek(i, f.at); card(f.z, `<p class="cost">접으면</p>`); } else { preview(null); peek(sel); info(); } });
  for (const t of ["pointerleave", "focusout"]) q(".act").addEventListener(t, () => { if (!busy && s) { preview(null); peek(sel); info(); } }); q(".act").addEventListener("click", (e) => { const b = e.target.closest("[data-do]"); if (b && !b.disabled) todo(b.dataset.do); }); q(".go").addEventListener("click", () => { sound.start(); end(); });
  function todo(k) { const i = sel; if (i < 0 || !s?.row[i]) return; if (k === "L" && i > 0) act({ t: "fold", i: i - 1, over: "R" }); else if (k === "R" && i < s.row.length - 1) act({ t: "fold", i, over: "L" }); else if (k === "open" && !flat(s.row[i])) act({ t: "open", i }); else if (k === "drop" && canDrop(s, i)) act({ t: "drop", i }); else if (k === "ml" && i > 0) act({ t: "move", i, j: i - 1 }); else if (k === "mr" && i < s.row.length - 1) act({ t: "move", i, j: i + 1 }); }
  /** 키보드. 처리했으면 참 */
  function key(e) {
    if (!s || e.ctrlKey || e.metaKey || e.altKey) return false; if (busy) { if (/Space|Enter/.test(e.code)) { B.speed = 3.2; return true; } return false; } const n = s.row.length, side = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 }[e.code];
    if (side) { if (e.shiftKey) { if (sel >= 0 && s.row[sel + side]) act({ t: "move", i: sel, j: sel + side }); } else { sel = n ? (sel < 0 ? (side > 0 ? 0 : n - 1) : (sel + side + n) % n) : -1; fx.pick(); B.hover(sel); refresh(); if (s.row[sel]) ui.say(`${sel + 1}번 ${name(s.row[sel])}. ${about(s.row[sel]).join(" ")}`); } return true; }
    const k = { KeyZ: "L", KeyX: "R", KeyC: "open", KeyV: "drop" }[e.code]; if (k && !e.repeat) { if (sel < 0) no("먼저 화살표 키로 종이를 고르세요."); else todo(k); return true; } if (e.code === "Tab" && !e.shiftKey && document.activeElement === el) { const live = s.foes.map((f, i) => i).filter((i) => s.foes[i].hp > 0); if (live.length > 1) { act({ t: "aim", i: live[(live.indexOf(s.aim) + 1) % live.length] }); return true; } }
    if (e.code === "Enter" && !e.repeat && !/^(BUTTON|A)$/.test(e.target.tagName)) { end(); return true; } if (e.code === "KeyT" && !e.repeat) { const live = s.foes.map((f, i) => i).filter((i) => s.foes[i].hp > 0); act({ t: "aim", i: live[(live.indexOf(s.aim) + 1) % live.length] }); return true; } if (e.code === "Escape" && sel >= 0) { sel = -1; B.hover(-1); refresh(); return true; } return false;
  }
  return { B, key, end, act, get state() { return s; }, get busy() { return busy; }, get sel() { return sel; }, refresh,
    start(z, first) { s = z; sel = hover = -1; busy = false; lesson = first ? Math.max(z.turn > 1 ? 3 : 0, hooks.lesson > 2 ? hooks.lesson : 0) : -1; B.visible = true; B.start(z); refresh(); ui.tip(""); ui.root.classList.remove("nudge"); { const w = z.site, e = q(".site"); e.hidden = !w; e.innerHTML = w ? `${siteIcon(w)}<b>${SITES[w.k].name}</b><span>${siteText(w)}</span>` : ""; const n = z.foes.filter((f) => f.hp > 0).length; desk.site(w, n === 2 || B.tall ? 0 : -1.95); } if (first) teach(); else news(); ui.say(describe()); }, stop() { s = null; q(".site").hidden = true; ui.root.classList.remove("nudge"); B.clear(); B.visible = false; q(".act").innerHTML = ""; q(".act").classList.remove("on"); q(".info").classList.remove("on"); }, /** 내가 고를 차례이면 줄의 높이, 아니면 null */
    get pick() { return s && !busy && !s.over && s.row.some((_, i) => canFold(s, i)) ? B.band() : null; }, run: (dt, t) => B.run(dt, t) };
}

