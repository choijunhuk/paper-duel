// 색종이의 무늬 그림. 모두 캔버스에 코드로 그린다
import * as THREE from "three";
export const HUE = { r: ["#bd2320", "#dc4a38", "#f6d9b8"], b: ["#1b56b0", "#3f86dc", "#e4eefa"], g: ["#2f7d3c", "#62ab4c", "#eef0cf"], y: ["#d18a0c", "#eba829", "#fff0c4"], n: ["#9a9488", "#b3ad9f", "#6b665c"], k: ["#2a2733", "#454052", "#8d86a0"], w: ["#ece6d8", "#dcd4c2", "#c9bfa9"], m: ["#6d4a35", "#8a6448", "#d8c2a0"], v: ["#5a3a78", "#7c5aa0", "#dccbe8"], t: ["#1f6f72", "#3c9a98", "#d6ece6"] };
const S = 512, cache = new Map();
/** 색마다 다른 전통 무늬: 빨강 삼잎, 파랑 물결, 초록 풀잎, 노랑 국화 */
function motif(g, c, [a, b, w]) {
  g.strokeStyle = b; g.lineWidth = 3; g.globalAlpha = .75;
  if (c === "r" || c === "v") { const u = 64, h = u * .866; for (let y = -1; y < 11; y++) for (let x = -1; x < 10; x++) { const X = x * u + (y & 1 ? u / 2 : 0), Y = y * h; g.beginPath(); for (let k = 0; k < 6; k++) { const q = k * Math.PI / 3; g.moveTo(X, Y); g.lineTo(X + Math.cos(q) * u, Y + Math.sin(q) * u); const p = q + Math.PI / 6, r = u / Math.sqrt(3); g.moveTo(X, Y); g.lineTo(X + Math.cos(p) * r, Y + Math.sin(p) * r); } g.stroke(); } }
  else if (c === "b" || c === "t") { const u = 64; for (let y = 0; y < 20; y++) for (let x = -1; x < 10; x++) { const X = x * u + (y & 1 ? u / 2 : 0), Y = y * u / 4 + 16; for (const [r, f] of [[32, a], [31, b], [25, a], [22, b], [15, a], [12, b]]) { g.globalAlpha = f === a ? 1 : .55; g.fillStyle = f; g.beginPath(); g.arc(X, Y + 16, r, Math.PI, 0); g.fill(); } } }
  else if (c === "g") { for (let y = 0; y < 9; y++) for (let x = 0; x < 9; x++) { const X = x * 64 + (y & 1 ? 32 : 0), Y = y * 60; for (const q of [-.7, 0, .7]) { g.save(); g.translate(X, Y); g.rotate(q); g.beginPath(); g.moveTo(0, 26); g.quadraticCurveTo(-11, 2, 0, -24); g.quadraticCurveTo(11, 2, 0, 26); g.fillStyle = b; g.fill(); g.restore(); } } }
  else if (c === "y" || c === "m") { for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) { const X = x * 102 + (y & 1 ? 51 : 0), Y = y * 98; g.fillStyle = b; for (let k = 0; k < 14; k++) { g.save(); g.translate(X, Y); g.rotate(k * Math.PI / 7); g.beginPath(); g.ellipse(0, -25, 5.5, 15, 0, 0, 7); g.fill(); g.restore(); } g.beginPath(); g.arc(X, Y, 7, 0, 7); g.fill(); } }
  else if (c === "n") { g.fillStyle = w; g.globalAlpha = .5; for (let y = 18; y < S; y += 19) for (let x = 20; x < S - 20;) { const l = 14 + (x * 7 + y * 13) % 46; g.fillRect(x, y, l, 6); x += l + 9; } }
  else { g.globalAlpha = .28; for (let i = -S; i < S; i += 26) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + S, S); g.stroke(); } }
  g.globalAlpha = 1;
}
/** 특별한 무늬는 색 위에 덧그린다 */
function overlay(g, p, [a, b, w]) {
  const dots = (n, f) => { for (let i = 0; i < n; i++) f((i * 137.5) % S, (i * 211.3 + 40) % S, i); };
  if (p === "gold") { for (let i = 0; i < 90; i++) { const x = (i * 97.3) % S, y = (i * 173.7) % S, r = 12 + i % 5 * 9; g.fillStyle = ["#f3cf6a", "#e2ae3c", "#fbe6a0"][i % 3]; g.save(); g.translate(x, y); g.rotate(i); g.fillRect(-r, -r * .7, r * 2, r * 1.4); g.restore(); } }
  else if (p === "rainbow") { ["#c8322c", "#e88a2c", "#f0c63e", "#4c9a4a", "#2f6fb0", "#6a4a98"].forEach((c, i) => { g.fillStyle = c; g.globalAlpha = .92; g.fillRect(0, i * S / 6, S, S / 6 + 1); }); g.globalAlpha = 1; g.strokeStyle = "#fff3d0"; g.lineWidth = 4; for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(0, i * S / 6); g.lineTo(S, i * S / 6); g.stroke(); } }
  else if (p === "wave") { g.strokeStyle = w; g.lineWidth = 9; g.lineCap = "round"; for (let y = 30; y < S; y += 62) { g.beginPath(); for (let x = 0; x <= S; x += 8) g.lineTo(x, y + Math.sin(x / 26) * 13); g.stroke(); } }
  else if (p === "star") { g.fillStyle = w; dots(26, (x, y, i) => { g.beginPath(); for (let k = 0; k < 10; k++) { const r = k & 1 ? 9 : 22, q = k * Math.PI / 5 + i; g.lineTo(x + Math.cos(q) * r, y + Math.sin(q) * r); } g.fill(); }); }
  else if (p === "spark") { dots(16, (x, y, i) => { g.save(); g.translate(x, y); g.rotate(i * 2); g.fillStyle = "#ffcf5a"; g.beginPath(); g.moveTo(0, -38); g.bezierCurveTo(24, -8, 20, 22, 0, 26); g.bezierCurveTo(-20, 22, -20, -2, -5, -10); g.fill(); g.fillStyle = "#fff3d0"; g.beginPath(); g.arc(0, 10, 8, 0, 7); g.fill(); g.restore(); }); }
  else if (p === "thorn") { g.fillStyle = w; for (let y = 0; y < S; y += 64) for (let x = (y / 64 & 1) * 32; x < S; x += 64) { g.beginPath(); g.moveTo(x, y + 50); g.lineTo(x + 15, y + 6); g.lineTo(x + 30, y + 50); g.fill(); } }
  else if (p === "tough") { g.strokeStyle = w; g.lineCap = "round"; dots(120, (x, y, i) => { g.globalAlpha = .5; g.lineWidth = 2 + i % 3; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 30 * Math.cos(i), y + 30 * Math.sin(i), x + 58 * Math.cos(i + .6), y + 58 * Math.sin(i + .6)); g.stroke(); }); g.globalAlpha = 1; }
  else if (p === "thin") { g.fillStyle = "#fffdf4"; g.globalAlpha = .5; g.fillRect(0, 0, S, S); g.globalAlpha = 1; g.strokeStyle = "#ffffffaa"; g.lineWidth = 2; for (let i = 0; i < S; i += 16) { g.strokeRect(i, -4, 16, S + 8); } }
}
export function draw(c, p = null, size = S) { const e = document.createElement("canvas"); e.width = e.height = size; const g = e.getContext("2d"); g.scale(size / S, size / S); const h = HUE[c]; g.fillStyle = h[0]; g.fillRect(0, 0, S, S); motif(g, c, h); if (p) overlay(g, p, h); g.strokeStyle = h[2]; g.globalAlpha = .85; g.lineWidth = 7; g.strokeRect(13, 13, S - 26, S - 26); g.globalAlpha = 1; return e; }
export function texture(c, p = null) { const k = c + (p ?? ""); if (!cache.has(k)) { const t = new THREE.CanvasTexture(draw(c, p)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; cache.set(k, t); } return cache.get(k); }
export const image = (c, p = null) => { const k = `i${c}${p ?? ""}`; if (!cache.has(k)) cache.set(k, draw(c, p, 160).toDataURL()); return cache.get(k); };
