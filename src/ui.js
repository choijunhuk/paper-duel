// 화면 위의 글자와 판: 윗줄, 안내, 덮는 판, 저장
export const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, touch = matchMedia("(hover: none)").matches;
const SVG = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const SOUND = SVG('<path d="M4 9.5v5h3.5l4.500 4v-13l-4.500 4z"/><path class="wave" d="M15 9c1.600 1.700 1.600 4.300 0 6M17.500 6.500c3 3 3 8 0 11"/><path class="off" d="M15.500 9.500l5 5M20.500 9.500l-5 5"/>'.replace(/(\.\d)00/g, "$1")), MENU = SVG('<path d="M4 7h16M4 12h16M4 17h16"/>'), DECK = SVG('<path d="M5 8l10-3 4 12-10 3z"/><path d="M3.5 11.5l3 9"/>');
export function makeUI(root, sound) {
  root.innerHTML = `<div class="board"></div><div class="tags" aria-hidden="true"></div>
    <header class="top"><div class="life"><div class="hp" role="img"><i></i><u></u><b></b></div><span class="shield" hidden></span></div><p class="coin"></p><ul class="tools"></ul><p class="site" hidden></p></header>
    <div class="corner"><button type="button" class="icon" data-deck aria-label="가진 종이 보기">${DECK}</button><button type="button" class="icon" data-sound></button><button type="button" class="icon" data-menu aria-label="메뉴">${MENU}</button></div>
    <p class="chain" aria-hidden="true"></p><section class="info" aria-hidden="true"></section><div class="act"></div>
    <footer class="foot"><p class="tip" role="status"></p><div class="end"><p class="sum"></p><div class="hands" role="img"></div><button type="button" class="go">턴 끝내기</button></div></footer>
    <div class="scene"></div><div class="over" role="dialog" aria-modal="true" hidden></div><p class="sr" id="say" aria-live="polite"></p>`;
  const q = (s) => root.querySelector(s), off = []; let leave = null, home = null, alive = true, raf = 0, last = 0; const back = [".top", ".foot", ".act", ".scene", "[data-menu]", "[data-deck]"].map(q);
  const ui = { root, q, tags: q(".tags"), listen(t, type, fn, o) { t.addEventListener(type, fn, o); off.push(() => t.removeEventListener(type, fn, o)); }, onStop: (f) => off.push(f), say: (t) => { q("#say").textContent = t; }, tip(t) { if (q(".tip").innerHTML !== t) q(".tip").innerHTML = t; },
    /** 덮는 판. data-go 단추의 값이 pick으로 간다. pick이 참을 돌려주면 판이 그대로 남는다 */
    panel(html, pick, { esc = null, kind = "", wait = 200 } = {}) {
      const o = q(".over"), born = performance.now(); if (o.hidden) home = document.activeElement; o.hidden = false; o.className = `over ${kind}`; o.innerHTML = `<div>${html}</div>`; o.scrollTop = 0; root.classList.add("paused"); back.forEach((e) => { e.inert = true; }); o.setAttribute("aria-label", o.querySelector("h2")?.textContent ?? "종이 결투");
      const ready = () => performance.now() - born >= wait, go = (v, b) => { if (!pick(v, b)) ui.close(); }; leave = esc === null ? null : () => ready() && go(esc); o.onclick = (e) => { const b = e.target.closest("[data-go]"); if (b && !b.disabled && ready()) go(b.dataset.go, b); };
      setTimeout(() => alive && !o.hidden && !o.contains(document.activeElement) && (o.querySelector("[data-first]") ?? o.querySelector("button"))?.focus({ preventScroll: true }), wait); return o; },
    close() { const o = q(".over"); if (o.hidden) return; o.hidden = true; o.onclick = null; leave = null; root.classList.remove("paused"); back.forEach((e) => { e.inert = false; }); const to = ui.rest?.() ?? home; if (to?.isConnected && !to.closest("[inert]")) to.focus({ preventScroll: true }); },
    get paused() { return !q(".over").hidden; }, loop(fn) { const go = (t) => { if (!alive) return; raf = requestAnimationFrame(go); const dt = Math.max(0, Math.min((t - last) / 1000, .05)); last = t; if (!document.hidden) fn(dt, t / 1000); }; last = performance.now(); raf = requestAnimationFrame(go); },
    volume: () => `<label class="slide"><span>소리</span><input type="range" min="0" max="100" value="${sound.mute ? 0 : Math.round(sound.volume * 100)}" data-volume></label>`, stop() { alive = false; cancelAnimationFrame(raf); off.forEach((f) => f()); sound.stop(); root.replaceChildren(); } };
  const s = q("[data-sound]"), label = () => { s.innerHTML = SOUND; s.classList.toggle("muted", sound.silent); s.setAttribute("aria-label", sound.silent ? "소리 켜기" : "소리 끄기"); }, flip = () => { sound.toggle(); sound.start(); label(); }; label(); s.addEventListener("click", (e) => { flip(); if (e.detail && !ui.paused) ui.rest?.()?.focus({ preventScroll: true }); });
  ui.listen(root, "input", (e) => { if (e.target.matches("[data-volume]")) { sound.volume = e.target.value / 100; sound.start(); label(); } }); ui.listen(window, "keydown", (e) => { if (e.repeat) return; if (e.code === "Escape" && leave) { e.preventDefault(); e.stopImmediatePropagation(); leave(); } else if (e.code === "KeyM" && !e.ctrlKey && !e.metaKey && !e.altKey) flip(); }); return ui;
}
/** 저장. 쓸 수 없는 브라우저나 망가진 기록에서도 게임은 돌아간다 */
export function makeSave(id, first, check = (d) => d) { let data = { ...first }; try { const v = JSON.parse(localStorage.getItem(id) || "{}"); if (v && typeof v === "object" && !Array.isArray(v)) data = { ...first, ...check(v) }; } catch {} return { get: () => data, set(part) { data = { ...data, ...part }; try { localStorage.setItem(id, JSON.stringify(data)); } catch {} } }; }
