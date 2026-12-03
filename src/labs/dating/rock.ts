// 岩石的画法：给岩壁上一点的坐标（m），在着色器里算出那里是哪种岩石、什么颜色、表面怎样起伏。
// 岩壁、南岸的露头、远处的对岸、重演时的剖面都用它，所以岩层处处接得上。重演时只改几个数，不重建模型。
import * as THREE from 'three'
import { ASH_T, COT, DYKE_LEAN, DYKE_W, XC } from './geo'

const f = (n: number) => (Number.isInteger(n) ? n.toFixed(1) : String(n))
export const GLSL = /* glsl */`
float h31(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float vn3(vec3 p) { vec3 i = floor(p), u = fract(p); u = u * u * (3.0 - 2.0 * u);
  return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), u.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), u.x), u.y), mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), u.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), u.x), u.y), u.z); }
float fb3(vec3 p) { return 0.55 * vn3(p) + 0.28 * vn3(p * 2.03 + 7.1) + 0.17 * vn3(p * 4.1 + 3.7); }
vec3 C(float r, float g, float b) { return pow(vec3(r, g, b) / 255.0, vec3(2.2)); }
float h1(float x) { return fract(sin(x * 91.7 + 4.1) * 437.58); }
/** 一条条薄层：每层一个明暗，层与层之间接得柔和 */
float beds(float y) { float i = floor(y), u = fract(y); return mix(h1(i), h1(i + 1.0), smoothstep(0.62, 1.0, u)); }
`
/** 岩层的规则：和 geo.ts 的 rockAt 一致。返回 x：岩石编号，yz：滑动以前的坐标，w：离断层面多远 */
const STRATA = /* glsl */`
uniform float uDrop, uDyke, uTop, uCut, uNew, uShift; uniform vec2 uMark; uniform float uPulse, uDim;
float wav(float x) { return 3.0 * sin(x * 0.011 + 1.0) + 2.0 * sin(x * 0.023); }
vec4 strata(vec2 p, out float gone) {
  gone = 0.0; p.y += uShift;
  float d = p.x + ${f(COT)} * (p.y - ${f(XC)});
  if (p.y > 420.0 + wav(p.x) * 0.5 && uNew > 420.0) { if (p.y > uNew) gone = 1.0; return vec4(p.y > 540.0 + wav(p.x + 300.0) ? 5.0 : p.y > 480.0 && p.y < ${f(480 + ASH_T)} ? 10.0 : 4.0, p, 999.0); }
  vec2 q = p; if (d > 0.0 && uShift == 0.0) q += vec2(-${f(COT)}, 1.0) * uDrop;
  if (p.y > uCut || q.y > uTop) gone = 1.0;
  if (abs(d) < 8.0 && uDrop > 0.5 && uShift == 0.0) return vec4(8.0, q, d);
  float dk = abs(q.x - ${f(DYKE_LEAN)} * (q.y - ${f(XC)}));
  if (dk < ${f(DYKE_W)} && q.y < uDyke && uShift == 0.0) return vec4(7.0, q, d);
  float un = 100.0 + 9.0 * sin(q.x * 0.013 + 0.6) + 6.0 * sin(q.x * 0.031 + 2.0);
  if (q.y < un) return vec4(6.0, q, d);
  float b = q.y - wav(q.x);
  return vec4(b < 220.0 ? 1.0 : b < ${f(220 + ASH_T)} ? 9.0 : b < 330.0 ? 2.0 : 3.0, q, d);
}
/** 颜色、起伏、粗糙度 */
vec3 rockColor(vec4 s, vec3 P, out float bp) {
  vec2 q = s.yz; vec3 col; bp = 0.0;
  float n = fb3(P * 0.045), g = vn3(P * 0.55), w = q.y - wav(q.x) + 2.5 * (n - 0.5);
  if (s.x == 6.0) {            // 花岗岩：粉、灰白的斑块，交叉的节理，没有层理
    float sp = vn3(P * 1.1), w2 = 26.0 * n + 9.0 * vn3(P * 0.11), j1 = abs(sin((q.x * 0.9 + q.y * 0.42 + w2) * 0.083)), j2 = abs(sin((q.x * 0.5 - q.y * 0.86 + w2 * 1.3) * 0.061 + 1.0));
    col = mix(C(150.0, 132.0, 126.0), C(188.0, 174.0, 164.0), smoothstep(0.3, 0.7, vn3(P * 0.5))); col = mix(col, C(186.0, 136.0, 118.0), 0.6 * smoothstep(0.42, 0.7, n)); col = mix(col, C(60.0, 58.0, 60.0), 0.5 * smoothstep(0.62, 0.78, sp));
    float jt = min(smoothstep(0.0, 0.05, j1), smoothstep(0.0, 0.045, j2)); jt = mix(1.0, jt, smoothstep(0.35, 0.6, vn3(P * 0.07 + 2.0))); col *= 0.62 + 0.38 * jt; bp = jt * 1.6 + 4.0 * n + sp;
  } else if (s.x == 1.0) {     // 砂岩和页岩：黄褐色的薄层
    float b = beds(w / 3.1), B = fract(q.y / 24.0); float sand = 1.0 - smoothstep(0.33, 0.4, B);
    col = mix(mix(C(134.0, 104.0, 62.0), C(170.0, 140.0, 92.0), b), mix(C(188.0, 138.0, 74.0), C(222.0, 180.0, 112.0), b), sand); bp = b * 1.7 + g * 0.5;
  } else if (s.x == 2.0) {     // 石灰岩：青灰色的厚层，竖向的溶蚀沟
    float b = beds(w / 11.0), v = fb3(vec3(q.x * 0.1 + 1.5 * vn3(P * 0.05), q.y * 0.07, P.z * 0.1));
    col = mix(C(116.0, 124.0, 130.0), C(160.0, 168.0, 170.0), 0.5 * b + 0.5 * smoothstep(0.2, 0.8, v)); col *= 0.78 + 0.22 * smoothstep(0.0, 0.1, fract(w / 11.0)); col = mix(col, C(176.0, 160.0, 134.0), 0.4 * smoothstep(0.55, 0.75, n)); bp = v * 2.4 + b * 1.4 + g * 0.5;
  } else if (s.x == 3.0) {     // 深色的砂页岩夹煤层
    float b = beds(w / 3.6), k = fract(q.y / 30.0 + 0.1), coal = smoothstep(0.62, 0.64, k) * (1.0 - smoothstep(0.76, 0.78, k));
    col = mix(mix(C(74.0, 68.0, 58.0), C(112.0, 102.0, 82.0), b), C(150.0, 134.0, 102.0), 1.0 - smoothstep(0.38, 0.42, k)); col = mix(col, C(17.0, 18.0, 21.0), coal); bp = b * 1.4 + g * 0.5;
  } else if (s.x == 4.0) {     // 红色砂岩：大型的斜层理，一组一组截断
    float st = floor(q.y / 19.0 + 0.5 * sin(q.x * 0.006)), y0 = fract(q.y / 19.0 + 0.5 * sin(q.x * 0.006)); float c = beds((q.x * (mod(st, 2.0) < 0.5 ? 0.4 : -0.34) + y0 * y0 * 15.0 + q.y * 0.6) / 1.9 + st * 13.0);
    col = mix(C(142.0, 56.0, 34.0), C(198.0, 106.0, 66.0), 0.6 * c + 0.4 * n); col *= 0.8 + 0.2 * smoothstep(0.0, 0.07, y0); col = mix(col, C(236.0, 176.0, 130.0), 0.3 * smoothstep(0.62, 0.8, h1(st))); bp = c * 1.3 + g * 0.5 + 1.2 * smoothstep(0.0, 0.07, y0);
  } else if (s.x == 5.0) {     // 砂砾岩：灰黄色，嵌着一颗颗卵石
    float b = beds(w / 5.0), pb = vn3(P * vec3(0.5, 0.9, 0.5)); col = mix(C(150.0, 126.0, 82.0), C(196.0, 174.0, 126.0), b * 0.6 + 0.4 * n); col = mix(col, C(128.0, 116.0, 100.0), smoothstep(0.62, 0.7, pb)); bp = 1.6 * pb + b;
  } else if (s.x == 7.0) {     // 岩脉：深灰黑色，横向的柱状裂纹
    col = mix(C(34.0, 38.0, 43.0), C(62.0, 66.0, 70.0), n) * (0.75 + 0.25 * smoothstep(0.0, 0.16, abs(sin(q.y * 0.5 + 3.0 * g)))); bp = 1.2 * g;
  } else if (s.x == 8.0) {     // 断层破碎带：棱角分明的碎石
    vec3 c = floor(P * 0.3 + 1.6 * vec3(vn3(P * 0.2), vn3(P * 0.2 + 9.0), 0.0)); float r = h31(c); col = mix(C(92.0, 82.0, 70.0), C(176.0, 160.0, 138.0), r) * (0.75 + 0.35 * g); bp = r * 2.6;
  } else col = mix(C(212.0, 206.0, 190.0), C(238.0, 234.0, 222.0), g);   // 火山灰：灰白色的薄带
  return col;
}
`
export interface RockU { uDrop: { value: number }; uDyke: { value: number }; uTop: { value: number }; uCut: { value: number }; uNew: { value: number }; uShift: { value: number }; uMark: { value: THREE.Vector2 }; uPulse: { value: number }; uDim: { value: number }; uCarve: { value: number }; uBury: { value: number }; uScale: { value: number } }
/** 岩石材质。u 里的数随时可以改。默认是今天的样子 */
export function rockMaterial(shift = 0) {
  const u: RockU = { uDrop: { value: 40 }, uDyke: { value: 999 }, uTop: { value: 999 }, uCut: { value: 999 }, uNew: { value: 999 }, uShift: { value: shift }, uMark: { value: new THREE.Vector2(0, 0) }, uPulse: { value: 0 }, uDim: { value: 0 }, uCarve: { value: 1 }, uBury: { value: shift ? 1 : 0 }, uScale: { value: 1 } }
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.94, metalness: 0, side: THREE.DoubleSide })
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, u)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aCov, aFull; varying float vCov; varying vec3 vM; uniform float uCarve;')
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normalize(mix(vec3(0.0, 0.0, 1.0), normal, uCarve));')
      .replace('#include <begin_vertex>', 'vec3 transformed = vec3(position.x, mix(aFull, position.y, uCarve), position.z * uCarve); vM = transformed * 40.0; vCov = aCov * uCarve;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vCov; varying vec3 vM; uniform float uScale, uBury;\n${GLSL}${STRATA}`)
      .replace('#include <color_fragment>', /* glsl */`
float gone, bp; vec4 st = strata(vM.xy, gone); if (gone > 0.5) discard;
vec3 col = rockColor(st, vM, bp);
// 风化：崖面上往下流的深色水痕；缓坡上盖着碎石和稀疏的草
float streak = fb3(vec3(vM.x * 0.11, vM.y * 0.02 + 2.0 * vn3(vM * 0.03), vM.z * 0.08)); col *= 1.0 - 0.2 * smoothstep(0.55, 0.75, streak) * (1.0 - vCov) / uScale;
float cv = vCov * smoothstep(0.3, 0.62, fb3(vM * 0.06 + 3.0) + 0.25 * vCov - 0.1) * 0.78;
vec3 tal = mix(col * 0.8 + C(150.0, 128.0, 96.0) * 0.18, mix(C(112.0, 104.0, 66.0), C(86.0, 92.0, 52.0), vn3(vM * 0.2)), 0.42 * smoothstep(0.45, 0.7, vn3(vM * 0.034 + 8.0)));
vec3 scr = mix(C(148.0, 126.0, 92.0), C(176.0, 156.0, 120.0), vn3(vM * 0.12)); scr = mix(scr, mix(C(106.0, 104.0, 58.0), C(84.0, 90.0, 46.0), vn3(vM * 0.5)), smoothstep(0.4, 0.6, fb3(vM * 0.03 + 8.0))); tal = mix(tal, scr, uBury); cv = mix(cv, smoothstep(0.25, 0.7, vCov + 0.5 * (vn3(vM * 0.16) - 0.5)), uBury);
tal *= 0.74 + 0.5 * vn3(vM * 0.7); col = mix(col, tal, cv); bp = mix(bp, 2.0 * vn3(vM * 0.7), cv);
float id = st.x, m = (id == uMark.x || id == uMark.y) ? 1.0 : 0.0;
col = mix(col, vec3(dot(col, vec3(0.3, 0.6, 0.1))) * 0.42, uDim * (1.0 - m)); col *= 1.0 + m * (0.3 + 0.25 * uPulse) * step(0.5, uMark.x + uMark.y);
col = mix(vec3(dot(col, vec3(0.3, 0.6, 0.1))), col, 0.96) * 0.72;
diffuseColor.rgb = col;`)
      .replace('#include <normal_fragment_maps>', '{ if (uScale > 2.0) normal = normalize(mix(normal, normalize((viewMatrix * vec4(0.0, 0.2, 1.0, 0.0)).xyz), 0.65)); vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float dt = dot(sx, r1), k = 0.02 * uScale; normal = normalize(abs(dt) * normal - sign(dt) * (dFdx(bp) * r1 + dFdy(bp) * r2) * k); }')
  }
  mat.customProgramCacheKey = () => 'dating-rock'
  return { mat, u }
}
