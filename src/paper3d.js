// 접히는 종이를 그린다. 면마다 앞면, 뒷면, 옆면이 있는 얇은 판을 만들고, 때에 따라 꼭짓점을 다시 놓는다
import * as THREE from "three";
import { THICK } from "./fold.js";

const NOISE = `
float ph(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float pn(vec2 q){ vec2 i = floor(q), f = fract(q); f = f*f*(3.-2.*f); return mix(mix(ph(i), ph(i+vec2(1,0)), f.x), mix(ph(i+vec2(0,1)), ph(i+1.), f.x), f.y); }
float pf(vec2 p){ return pn(p)*.55 + pn(p*2.3+7.)*.28 + pn(p*5.1+3.)*.17; }
float crag(vec2 p){ float a = 0., w = .6; for (int i = 0; i < 3; i++) { vec2 g = floor(p), f = fract(p); float m = 9.; for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 o = vec2(x, y), q = o + vec2(ph(g + o), ph(g + o + 31.)) - f; m = min(m, dot(q, q)); } a += w * sqrt(m); p = p * 1.9 + 11.; w *= .5; } return a; }`;
/** 등불의 자리와 색. 종이마다 빛이 비쳐 나오게 하는 데 쓴다 */
export const LAMP = { at: { value: new THREE.Vector3(-3.4, 9.4, 4.4) }, tint: { value: new THREE.Color(1, .82, .6) }, power: { value: 1 } };

/** 종이 한 장의 재질. front, back은 무늬 그림. wear는 구겨진 정도 0~1, fire는 타는 정도, wet은 젖은 정도 */
export function paperMaterial({ front, back, wear = 0, foil = 0, backFoil = 0 }) {
  const m = new THREE.MeshStandardMaterial({ roughness: .86, metalness: 0, side: THREE.DoubleSide }); const u = m.userData.u = { tF: { value: front }, tB: { value: back }, wear: { value: wear }, foil: { value: new THREE.Vector2(foil, backFoil) }, fire: { value: 0 }, wet: { value: 0 }, flash: { value: 0 }, glow: { value: new THREE.Color(0, 0, 0) }, self: { value: 0 }, time: { value: 0 }, lampAt: LAMP.at, lampTint: LAMP.tint, lampPower: LAMP.power };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec2 pap; attribute vec2 kind; varying vec2 vP, vK; varying vec3 vWo;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvP = pap; vK = kind; vWo = (modelMatrix * vec4(position, 1.)).xyz;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec2 vP, vK; varying vec3 vWo; uniform sampler2D tF, tB; uniform float self, wear, fire, wet, flash, time, lampPower; uniform vec2 foil; uniform vec3 glow, lampAt, lampTint; float metal_, edge_, burn_; ${NOISE}`)
      .replace("#include <map_fragment>", `
        if (wear > .3) { float rim = 1. - max(abs(vP.x), abs(vP.y)), n = pf(vP * 6.3 + 3.) * .7 + pf(vP * 19.) * .3; if (rim < (n - .34) * .24 * (wear - .2)) discard; } vec2 uv = vP * .5 + .5; vec3 a = texture2D(tF, uv).rgb, b = texture2D(tB, vec2(1. - uv.x, uv.y)).rgb; float edge = smoothstep(.5, 0., abs(vK.x)); vec3 c = mix(vK.x > 0. ? a : b, mix(a, vec3(.96, .93, .86), .55), edge);
        float fibre = pf(vP * vec2(38., 7.)) * .5 + pf(vP * vec2(9., 52.) + 4.) * .5; c *= .93 + mix(.5, fibre, smoothstep(.03, .008, max(length(dFdx(vP)), length(dFdy(vP))))) * .14; edge_ = smoothstep(.93, 1., vK.y) * (1. - edge); c = mix(c, c * .55 + .42, edge_ * (.22 + wear * .4));
        float cr = crag(vP * 3.2); c *= 1. - wear * smoothstep(.58, .94, cr) * .42; { float rim = 1. - max(abs(vP.x), abs(vP.y)); c = mix(c, vec3(.93, .89, .8), smoothstep(.075, .0, rim - .05 * wear) * wear * .75 * (1. - edge)); } c = mix(c, c * vec3(.5, .56, .66), wet * (.7 + .3 * pf(vP * 5.)));
        burn_ = 0.; if (fire > 0.) { float q = pf(vP * 2.6 + 9.) * .8 + length(vP) * -.18 + .3 - fire * .75; c *= smoothstep(-.02, .16, q) * .9 + .1; burn_ = smoothstep(.09, .0, abs(q - .02)); if (q < -.14) discard; }
        metal_ = (vK.x > 0. ? foil.x : foil.y) * (1. - edge); diffuseColor.rgb = c;`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix(.88 - wet * .5, .3 + pf(vP * 9.) * .18, metal_);").replace("#include <metalnessmap_fragment>", "float metalnessFactor = metal_ * .85;")
      .replace("#include <normal_fragment_maps>", `{ float e = .012, near_ = smoothstep(.018, .005, max(length(dFdx(vP)), length(dFdy(vP)))); vec2 p = vP; float s0 = pf(p * 46.) * .012 + crag(p * 3.2) * wear * .3, sx = pf((p + vec2(e, 0.)) * 46.) * .012 + crag((p + vec2(e, 0.)) * 3.2) * wear * .3, sy = pf((p + vec2(0., e)) * 46.) * .012 + crag((p + vec2(0., e)) * 3.2) * wear * .3;
        vec3 dx = dFdx(vWo), dy = dFdy(vWo); vec2 ux = dFdx(vP), uy = dFdy(vP); float det = ux.x * uy.y - ux.y * uy.x; if (abs(det) > 1e-8 && length(dx) > 1e-6 && length(dy) > 1e-6 && abs(vK.x) > .5) { vec3 T = (dx * uy.y - dy * ux.y) / det, B = (dy * ux.x - dx * uy.x) / det; vec3 g = (normalize(T) * (sx - s0) + normalize(B) * (sy - s0)) / e; vec3 nn = normal - (viewMatrix * vec4(clamp(g, -1.2, 1.2), 0.)).xyz * .6 * near_; if (dot(nn, nn) > .01) normal = normalize(nn); } }`)
      .replace("#include <opaque_fragment>", `{ vec3 L = lampAt - vWo; float d2 = dot(L, L); L = normalize(L); vec3 N = normalize((vec4(normal, 0.) * viewMatrix).xyz); float back = pow(max(0., dot(-N, L)), 1.2), sss = back * .42 * (1. - metal_) * (1. - wet * .4); outgoingLight += pow(diffuseColor.rgb, vec3(1.35)) * lampTint * sss * lampPower * 95. / (30. + d2); }
        outgoingLight += vec3(5., 1.5, .3) * burn_ * (.7 + .3 * sin(time * 14. + vP.x * 20.)); outgoingLight += diffuseColor.rgb * self; outgoingLight += glow * (.35 + edge_ * 2.2); outgoingLight = mix(outgoingLight, vec3(2.4, 2.2, 1.9), flash);\n#include <opaque_fragment>`);
  }; m.customProgramCacheKey = () => "paper"; return m;
}

/** 접는 법(Clip) 하나를 그물로 만든다. set(t, live)로 모습을 바꾼다 */
export class Sheet extends THREE.Mesh {
  constructor(clip, material) {
    let v = 0; const idx = []; for (const f of clip.faces) v += (f.p.length + 1) * 2 + f.p.length * 4; const pap = new Float32Array(v * 2), kind = new Float32Array(v * 2); let o = 0; const rows = [];
    for (const f of clip.faces) { const n = f.p.length, c = f.p.reduce((a, q) => [a[0] + q[0] / n, a[1] + q[1] / n], [0, 0]), at = o; for (const s of [1, -1]) { const b = o; f.p.forEach((q) => { pap.set(q, o * 2); kind.set([s, 1], o * 2); o++; }); pap.set(c, o * 2); kind.set([s, 0], o * 2); o++; for (let i = 0; i < n; i++) s > 0 ? idx.push(b + i, b + (i + 1) % n, b + n) : idx.push(b + (i + 1) % n, b + i, b + n); } for (let i = 0; i < n; i++) { const b = o, q = f.p[i], w = f.p[(i + 1) % n]; for (const e of [q, w, w, q]) { pap.set(e, o * 2); kind.set([0, 1], o * 2); o++; } idx.push(b, b + 2, b + 1, b, b + 3, b + 2); } rows.push([at, n]); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(v * 3), 3)); g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(v * 3), 3)); g.setAttribute("pap", new THREE.BufferAttribute(pap, 2)); g.setAttribute("kind", new THREE.BufferAttribute(kind, 2)); g.setIndex(idx); super(g, material); this.clip = clip; this.rows = rows; this.buf = new Float32Array(clip.size * 3); this.castShadow = this.receiveShadow = true; this.frustumCulled = false; this.set(0);
  }
  set(t, live) {
    const { clip, buf } = this, P = this.geometry.attributes.position.array, N = this.geometry.attributes.normal.array; clip.pose(t, live, buf); this.at = t; const h = THICK * .42;
    for (let i = 0; i < this.rows.length; i++) {
      const [at, n] = this.rows[i], b = clip.start[i] * 3; let nx = 0, ny = 0, nz = 0, cx = 0, cy = 0, cz = 0; for (let j = 0; j < n; j++) { const p = b + j * 3, q = b + (j + 1) % n * 3; nx += (buf[p + 1] - buf[q + 1]) * (buf[p + 2] + buf[q + 2]); ny += (buf[p + 2] - buf[q + 2]) * (buf[p] + buf[q]); nz += (buf[p] - buf[q]) * (buf[p + 1] + buf[q + 1]); cx += buf[p] / n; cy += buf[p + 1] / n; cz += buf[p + 2] / n; } const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      let o = at; for (const s of [1, -1]) { for (let j = 0; j <= n; j++) { const p = b + j * 3, x = j < n ? buf[p] : cx, y = j < n ? buf[p + 1] : cy, z = j < n ? buf[p + 2] : cz; P[o * 3] = x + nx * h * s; P[o * 3 + 1] = y + ny * h * s; P[o * 3 + 2] = z + nz * h * s; N[o * 3] = nx * s; N[o * 3 + 1] = ny * s; N[o * 3 + 2] = nz * s; o++; } }
      for (let j = 0; j < n; j++) { const p = b + j * 3, q = b + (j + 1) % n * 3, ex = buf[q] - buf[p], ey = buf[q + 1] - buf[p + 1], ez = buf[q + 2] - buf[p + 2], m = Math.hypot(ex, ey, ez) || 1, sx = (ey * nz - ez * ny) / m, sy = (ez * nx - ex * nz) / m, sz = (ex * ny - ey * nx) / m; for (const [w, s] of [[p, 1], [q, 1], [q, -1], [p, -1]]) { P[o * 3] = buf[w] + nx * h * s; P[o * 3 + 1] = buf[w + 1] + ny * h * s; P[o * 3 + 2] = buf[w + 2] + nz * h * s; N[o * 3] = sx; N[o * 3 + 1] = sy; N[o * 3 + 2] = sz; o++; } }
    } this.geometry.attributes.position.needsUpdate = this.geometry.attributes.normal.needsUpdate = true;
  }
}
