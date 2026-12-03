// 一个地段的画法：地面和朝镜头切开的剖面。两者共用同一段“岩石函数”：给一个点，算出那里是什么岩石、什么颜色。
// 所以山坡上露出来的岩层和剖面上的岩层是接着的；岩层弯曲、错开、长出岩浆，只改几个数，不重建模型。
// 地面的高度、法线、山的影子都从高度图里取；地形变化就是几种状态按权重相加。
import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { CELL, CXQ, CZQ, NX, NZ, XIN, XS, ZIN, ZS } from './geo'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { FAULT, FOLD, OX, TRAIT, type Data, type Kind } from './stations'
import { FOLD_A, FOLD_L } from './physics'

export type V4 = [number, number, number, number]
/** 一个地段现在的样子 */
export interface Look {
  /** 四种状态的权重；河道跟着谁（默认和高度一样）；牛轭湖出来多少 */
  w?: V4; ws?: V4; ox?: number
  /** 洪水涨高多少；水库：水面高度、坝的 z */
  flood?: number; pool?: [number, number]
  /** 岩层的状态：褶皱弯了多少、断层滑了多少、溶洞多大、岩浆多亮…… */
  p?: V4
  /** 地面露出岩石的程度 */
  bare?: number
  /** 剖面上加亮第几层（0 不加亮） */
  mark?: number
}

const f = (n: number) => (Number.isInteger(n) ? n.toFixed(1) : String(n))
const COMMON = /* glsl */`
uniform sampler2D uH, uS, uM; uniform vec4 uW, uWs, uP; uniform float uSea, uFlood, uSnow, uDry, uBare, uMark, uTime, uOx; uniform vec2 uPool; uniform vec3 uCut; uniform int uRock;
vec2 gridUV(vec2 p) {
  vec2 a = vec2(abs(p.x), max(0.0, -p.y)), e = a - vec2(${f(XIN)}, ${f(ZIN)});
  vec2 s = vec2(e.x <= 0.0 ? a.x / ${f(CELL)} : ${f(XIN / CELL)} + (-${f(CELL)} + sqrt(${f(CELL * CELL)} + 4.0 * ${CXQ.toFixed(8)} * e.x)) / (2.0 * ${CXQ.toFixed(8)}),
                e.y <= 0.0 ? a.y / ${f(CELL)} : ${f(ZIN / CELL)} + (-${f(CELL)} + sqrt(${f(CELL * CELL)} + 4.0 * ${CZQ.toFixed(8)} * e.y)) / (2.0 * ${CZQ.toFixed(8)}));
  return vec2(((p.x < 0.0 ? -s.x : s.x) + ${f((NX - 1) / 2 + 0.5)}) / ${f(NX)}, (s.y + 0.5) / ${f(NZ)});
}
float gh(vec2 uv) { return dot(texture2D(uH, uv), uW); }
float h1(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 43.7 + p.y); }
float vn(vec2 p) { vec2 i = floor(p), g = fract(p); g = g * g * (3.0 - 2.0 * g); return mix(mix(h1(i), h1(i + vec2(1, 0)), g.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), g.x), g.y); }
float fb(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * vn(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }
/** 挖掉的那个角：uCut.x 是切到哪里（负数表示挖西边），uCut.y 往后挖多深，uCut.z 是坑底的高度 */
bool gone(vec2 p) { return abs(uCut.x) > 0.5 && p.x * sign(uCut.x) > abs(uCut.x) && p.y > -uCut.y; }
vec3 L(float r, float g, float b) { return pow(vec3(r, g, b) / 255.0, vec3(2.2)); }
float cellD(vec2 p) { vec2 i = floor(p), g = fract(p); float d = 9.0; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 o = vec2(x, y), c = vec2(h1(i + o), h1(i + o + 3.7)) * 0.8 + 0.1; d = min(d, length(o + c - g)); } return d; }
/** 细纹：远看就自动淡掉，免得闪 */
float fine(float v) { return sin(v) * (1.0 - smoothstep(0.8, 2.6, fwidth(v))); }
struct Rk { vec3 c; float b; float e; };
/** 沉积岩层：s 是从最老一层的底算起的层数（0–1 是第 1 层……），q 是顺着层和垂直层的位置 */
Rk strata(float s, vec2 q) {
  float i = floor(s), g = fract(s); if (uRock == 3 || uRock == 4) i = min(i, 4.0); float k = mod(i + 50.0, 5.0); Rk r; r.e = 0.0;
  float wob = fb(vec2(q.x * 0.22, s * 3.0)) , gr = vn(q * vec2(5.0, 9.0)), big = fb(q * vec2(0.12, 0.3));
  if (k < 0.5) { float l = fine(s * 62.0 + wob * 6.0); r.c = mix(L(78.0, 72.0, 70.0), L(104.0, 96.0, 90.0), 0.5 + 0.5 * l); r.b = l * 0.03; }                         // 页岩：薄薄的一页页
  else if (k < 1.5) { float row = floor(g * 5.0), v = fract(g * 5.0), u = fract(q.x * 0.33 + row * 0.41 + h1(vec2(row, i)) * 0.3); float j = min(smoothstep(0.0, 0.06, v), smoothstep(0.0, 0.025, u)); if (uRock == 7) j = mix(1.0, smoothstep(0.0, 0.12, v), 0.5); r.c = mix(L(120.0, 118.0, 108.0), L(176.0, 172.0, 158.0), 0.35 + 0.5 * big + 0.2 * h1(vec2(floor(q.x * 0.33 + row * 0.41), row + i * 7.0))); r.c *= mix(0.62, 1.0, j); r.b = j * 0.025; }   // 石灰岩：一块块方正的节理
  else if (k < 2.5) { float l = fine(q.x * 2.4 + (g + 0.4 * wob) * 26.0); float bed = smoothstep(0.0, 0.05, abs(fract(g * 2.0) - 0.02)); r.c = mix(L(132.0, 78.0, 60.0), L(164.0, 106.0, 82.0), 0.5 + 0.35 * l + 0.3 * (gr - 0.5)) * mix(0.7, 1.0, bed); r.b = l * 0.03 + gr * 0.03; }   // 红色砂岩：斜着的层理
  else if (k < 3.5) { float l = fine(s * 44.0 + wob * 4.0); r.c = mix(L(176.0, 152.0, 108.0), L(204.0, 182.0, 138.0), 0.5 + 0.4 * l + 0.4 * (gr - 0.5)); r.b = l * 0.03 + gr * 0.03; }   // 黄色砂岩
  else { float l = fine(s * 30.0 + wob * 9.0); r.c = mix(L(104.0, 112.0, 92.0), L(132.0, 138.0, 112.0), 0.5 + 0.4 * l + 0.5 * (big - 0.5)); r.b = l * 0.03; }   // 灰绿色泥岩
  if (uRock == 4) {                                                              // 第 4 课换一套岩石：深蓝灰板岩、米黄灰岩、红褐砂岩、青灰砂岩、赭褐粉砂岩
    float lum = dot(r.c, vec3(0.3333));
    if (k < 0.5) r.c = L(84.0, 88.0, 94.0) * (0.6 + lum * 2.8); else if (k < 1.5) r.c = L(196.0, 178.0, 138.0) * (0.35 + lum * 1.75); else if (k < 2.5) r.c *= vec3(1.06, 0.86, 0.8); else if (k < 3.5) r.c = L(120.0, 128.0, 124.0) * (0.4 + lum * 1.3); else r.c = L(138.0, 116.0, 88.0) * (0.5 + lum * 2.4);
  }
  r.c *= 0.86 + 0.26 * big;
  if (uRock != 3 && uRock != 4) r.c = mix(r.c, L(128.0, 116.0, 100.0) * (0.7 + 0.5 * dot(r.c, vec3(0.5))) , uRock == 2 ? 0.2 : uRock == 5 ? 0.35 : 0.6);
  float w = fwidth(s) * 1.3; r.c *= 1.0 - 0.45 * (1.0 - smoothstep(0.012, 0.012 + w, min(g, 1.0 - g)));
  if (uMark > 0.5 && uRock != 5) { float on = step(abs(i + 1.0 - uMark), 0.1); r.c = mix(r.c * 0.62, r.c * 1.25 + vec3(0.05, 0.035, 0.0), on); }
  return r;
}
/** 花岗岩：肉红、白、黑三种颗粒 */
Rk granite(vec2 q, float sc) {
  float a = h1(floor(q * sc + 0.6 * vec2(vn(q * sc), vn(q * sc + 9.0)))), big = fb(q * 0.25), j = smoothstep(0.02, 0.09, cellD(q * vec2(0.22, 0.3))); float fw = smoothstep(0.4, 1.2, fwidth(q.x) * sc);
  vec3 c = a < 0.45 ? L(184.0, 144.0, 128.0) : a < 0.8 ? L(206.0, 198.0, 188.0) : L(64.0, 60.0, 60.0); c = mix(c, L(172.0, 150.0, 140.0), fw);
  return Rk(c * (0.82 + 0.3 * big) * mix(0.8, 1.0, j), a * 0.03, 0.0);
}
/** 深处的老岩石：片麻状的弯曲条带 */
Rk basement(vec2 q) {
  float b = fb(q * vec2(0.07, 0.12)), l = fine(q.y * 7.0 + b * 30.0 + q.x * 0.5), big = fb(q * vec2(0.18, 0.3) + 3.0), gr = vn(q * vec2(4.0, 7.0));
  vec3 c = mix(L(92.0, 86.0, 84.0), L(128.0, 118.0, 110.0), 0.2 + 0.6 * big) * (0.9 + 0.1 * l + 0.16 * (gr - 0.5));
  float v = abs(fb(q * vec2(0.11, 0.16) + 31.0) - 0.5); c = mix(c, L(150.0, 142.0, 132.0), 0.3 * (1.0 - smoothstep(0.004, 0.02, v)) * smoothstep(0.5, 0.65, big)); float j = smoothstep(0.02, 0.07, cellD(q * vec2(0.16, 0.24))); c *= mix(0.78, 1.0, j);
  return Rk(c, l * 0.015 + gr * 0.02, 0.0);
}
vec3 lava(vec2 q, float t) { float a = fb(q * 0.55 + vec2(0.0, -t * 0.12)), b = fb(q * 1.3 + vec2(a * 2.0, -t * 0.2)); return mix(L(200.0, 52.0, 10.0), L(255.0, 158.0, 48.0), smoothstep(0.25, 0.85, 0.75 * a + 0.35 * b)); }
/** 河流堆积物：一层层的沙、砾石透镜体和粉沙 */
Rk alluvium(vec2 q, float coarse) {
  float w = fb(q * vec2(0.06, 0.5)), s = q.y * 0.85 + w * 3.2, g = fract(s), id = h1(vec2(floor(s), 3.0)), gr = vn(q * vec2(6.0, 8.0));
  vec3 c = mix(L(168.0, 142.0, 98.0), L(196.0, 174.0, 130.0), id); c = mix(c, L(126.0, 112.0, 86.0), step(0.72, id) * (1.0 - coarse));
  float st = cellD(q * mix(vec2(1.9, 2.6), vec2(0.9, 1.25), coarse)), peb = smoothstep(0.52, 0.34, st) * max(coarse, step(0.45, fb(q * vec2(0.07, 0.35) + 4.0)) * 0.7);
  c = mix(c, mix(L(128.0, 124.0, 116.0), L(182.0, 172.0, 156.0), h1(floor(q * 1.3))), peb); c *= 0.86 + 0.2 * gr; c *= 1.0 - 0.22 * (1.0 - smoothstep(0.02, 0.07, g));
  return Rk(c, peb * 0.1 + gr * 0.03, 0.0);
}
float karstCave(vec2 q) {                                                        // 溶洞的轮廓：几个连着的厅，负数在洞里
  float n = (fb(q * 0.5) - 0.5) * 2.6 + (fb(q * 1.7) - 0.5) * 0.8;
  vec2 a = (q - vec2(-1.0, -5.0)) / vec2(11.5, 5.6), b = (q - vec2(-15.0, -7.5)) / vec2(6.0, 2.6), c = (q - vec2(14.0, -3.6)) / vec2(6.5, 3.0);
  float d = min(min((length(a) - 1.0) * 5.6, (length(b) - 1.0) * 3.0), (length(c) - 1.0) * 3.0);
  return d + n + (1.0 - uP.x) * 11.0;
}
Rk rockAt(vec3 p) {
  vec2 q = vec2(p.x, p.y);
  if (uRock == 3) {                                                              // 褶皱
    float k = cos(6.28318 * (p.x - (${f(FOLD.x0)}) + p.z * ${f(FOLD.skew)}) / ${f(FOLD_L * FOLD.u)}), a = uP.x * ${f(FOLD_A * FOLD.u)};
    float s = (p.y + 6.0 - a * k) / 2.4;
    if (s < 0.0) { Rk b = basement(vec2(p.x + p.z, p.y - a * k)); b.c *= 1.0 - 0.4 * (1.0 - smoothstep(0.0, fwidth(s) * 1.5, -s)); return b; }
    if (s > 5.0) { Rk b = alluvium(q, 0.0); return b; }
    Rk r = strata(s, vec2(p.x + p.z, s * 2.4));
    float crack = uP.x * smoothstep(0.75, 1.0, k) * smoothstep(1.0, 4.5, s);              // 背斜顶部受拉，裂开一道道缝
    float cr = abs(fract(p.x * 0.55 + 0.25 * fb(q * 0.8)) - 0.5); r.c *= 1.0 - 0.7 * crack * (1.0 - smoothstep(0.015, 0.05, cr));
    return r;
  }
  if (uRock == 4) {                                                              // 断层：两条相向倾斜的断层面之间是下降的岩块
    float k = uP.x, dn = ${f(FAULT.down)} * k, ap = ${f(FAULT.apart)} * k, t = 0.57735, edge = ${f(FAULT.half)} + ap + p.y * t;
    float wob = 0.5 * (fb(vec2(p.z * 0.1, p.y * 0.3)) - 0.5), d = edge + wob - abs(p.x);      // 大于 0 在中间的岩块里
    float in1 = step(0.0, d), y = p.y + dn * in1, x = p.x - sign(p.x) * ap * (1.0 - in1), s = y / 2.8 + 5.0 + 0.12 * (fb(vec2(x * 0.08, 2.0)) - 0.5);
    Rk r; if (in1 > 0.5 && s > 5.0) r = alluvium(q, 0.15); else if (s < 0.0) r = basement(vec2(x + p.z, y)); else r = strata(min(s, 4.999), vec2(x + p.z, y));
    float br = smoothstep(0.0, 0.08, uP.x) * (1.0 - smoothstep(0.5, 1.5, abs(d))), cd = cellD(q * 1.7);             // 断层两边的碎石带
    if (s <= 5.0 || in1 < 0.5) r.c = mix(r.c, mix(L(70.0, 60.0, 54.0), r.c * 1.15 + 0.03, smoothstep(0.12, 0.4, cd) * (1.0 - smoothstep(0.42, 0.6, cd))), br * 0.85);
    float ln = 1.0 - smoothstep(0.05, 0.05 + fwidth(d) * 1.6, abs(d)); r.c = mix(r.c, L(34.0, 26.0, 22.0), ln * mix(0.75, 1.0, smoothstep(0.0, 0.03, uP.x)) * (s > 5.0 && in1 > 0.5 ? 0.0 : 1.0)); r.b += br * cd * 0.08;
    return r;
  }
  if (uRock == 2) {                                                              // 火山：岩浆房、通道、侵入岩体和它周围的变质岩
    float n = (fb(q * 0.35) - 0.5), n2 = (fb(q * 1.1) - 0.5);
    float s = (p.y + 19.0 + 1.4 * fb(vec2(p.x * 0.05, 1.0))) / 3.6;
    float plut = length((q - vec2(14.0, -10.2)) / vec2(7.4, 4.9)) - 1.0 + n * 0.45; plut = min(plut, length((q - vec2(16.5, -20.0)) / vec2(3.6, 8.0)) - 1.0 + n * 0.4);
    float ch = length((q - vec2(-10.0, -14.5)) / vec2(9.2, 4.3)) - 1.0 + n * 0.35; float pipe = abs(p.x + 10.0 + 0.5 * sin(p.y * 0.5)) - 0.62 - 0.3 * n2 - smoothstep(-8.0, -13.0, p.y) * 2.0; pipe = p.y > -15.0 ? pipe : 9.0;
    float dy = p.y + 10.5, dike = abs(p.x + 9.0 - 1.1 * pow(max(dy, 0.0), 0.86) - 2.4 * (fb(vec2(p.y * 0.42, 7.0)) - 0.5) - 0.5 * (vn(vec2(p.y * 2.1, 3.0)) - 0.5)) - 0.42 * (1.0 - dy / 11.0) * (0.6 + 0.9 * vn(vec2(p.y * 1.4, 9.0)));   // 岩脉：顺着裂缝弯弯曲曲往上钻，越往上越细
    float dk2 = abs(p.x + 14.0 + 0.9 * dy + 2.0 * (fb(vec2(p.y * 0.5, 17.0)) - 0.5)) - 0.3 * (1.0 - dy / 7.5) * (0.5 + vn(vec2(p.y * 1.7, 4.0))); if (dy < 0.0 || dy > 7.5) dk2 = 9.0; if (dy < 0.0 || dy > 11.0) dike = 9.0; dike = min(dike, dk2);
    float cone = 25.0 - length(p.xz - vec2(-10.0, 0.0));
    Rk r;
    if (p.y > 0.2 && cone > 0.0 && p.x < 20.0) { float l = fine((p.y + abs(p.x + 10.0) * 0.72) * 3.0 + n * 5.0), bd = fract((p.y + abs(p.x + 10.0) * 0.72) * 0.55 + n); vec3 c = bd < 0.45 ? L(84.0, 76.0, 74.0) : L(122.0, 98.0, 86.0); r = Rk(c * (0.85 + 0.12 * l + 0.2 * n2), l * 0.03, 0.0); }   // 一层熔岩一层火山灰
    else if (p.x < -31.0 && p.y > 0.4) { float col = abs(fract(p.x * 0.9 + 0.2 * n) - 0.5); r = Rk(L(82.0, 80.0, 82.0) * (0.75 + 0.5 * smoothstep(0.03, 0.12, col)), smoothstep(0.03, 0.12, col) * 0.06, 0.0); }   // 熔岩台地：竖着的柱状节理
    else if (p.x > 19.0 && p.y > -6.6) { r = alluvium(q * vec2(1.0, 1.6), 0.0); }                                  // 海湾里正在堆积的泥沙
    else if (s < 0.6) r = basement(q); else r = strata(min(s + (s > 1.0 && s < 2.0 ? 0.0 : 0.0), 5.4), q);
    float au = min(plut * 5.5, ch * 5.5);                                          // 变质岩圈：烤白了的大理岩和片岩
    float aw = 1.7 + 1.1 * (fb(q * 0.8) - 0.5); if (au > 0.0 && au < aw && p.y < -1.5) { float l = fine(au * 17.0 + n2 * 9.0 + 5.0 * vn(q * 2.2)), sg = vn(q * 11.0); vec3 c = mix(r.c * 1.15 + 0.03, mix(L(170.0, 166.0, 160.0), L(112.0, 114.0, 122.0), 0.5 + 0.35 * l + 0.4 * (sg - 0.5)), 0.72); r.c = mix(c, r.c, smoothstep(aw * 0.45, aw, au)); r.b = l * 0.015; }
    if (plut < 0.0) { r = granite(q, 9.5); r.c *= (0.8 + 0.4 * fb(q * 1.1)) * (1.0 - 0.45 * (1.0 - smoothstep(0.0, 0.025, -plut))); }
    float hot = max(max(smoothstep(0.02, -0.06, ch), smoothstep(0.12, -0.12, pipe)), smoothstep(0.1, -0.1, dike));
    if (p.z < -0.5 && p.y > 3.0) hot = 0.0;
    float glow = max(exp(-max(ch, 0.0) * 9.0), exp(-max(pipe, 0.0) * 1.8) * 0.8) * (1.0 - hot);
    r.c = mix(r.c, lava(q, uTime) * 1.5, hot); r.e = hot * 0.9; r.c += L(255.0, 96.0, 30.0) * glow * 0.22;
    if (uP.y > 0.0) { float pu = exp(-pow(abs(plut) * 6.0, 2.0)) * uP.y; r.c += L(255.0, 120.0, 40.0) * pu * 0.6; }
    return r;
  }
  if (uRock == 1) {                                                              // 整条河：岩层跟着山一起拱起来，山的芯子是花岗岩
    vec4 h = texture2D(uH, gridUV(vec2(p.x, p.z))); float lift = (uW.y + uW.z) * h.y, y = p.y - lift * 0.92;
    float s = (y + 13.0) / 2.5; Rk r;
    float core = length((q - vec2(-52.0, -14.0 + lift * 0.6)) / vec2(16.0, 8.0)) - 1.0 + 0.5 * (fb(q * 0.16) - 0.5);
    if (p.x > 0.0 && p.y > -2.2 - smoothstep(10.0, 60.0, p.x) * 3.5) r = alluvium(q * vec2(1.0, 1.7), 0.0); else if (core < 0.0) { r = granite(q, 7.0); r.c = mix(r.c, vec3(dot(r.c, vec3(0.33))), 0.6) * (0.62 + 0.5 * fb(q * 0.6)) * (1.0 - 0.5 * (1.0 - smoothstep(0.0, 0.03, -core))); } else if (s < 0.0) r = basement(q); else r = strata(min(s, 5.3), q);
    return r;
  }
  if (uRock == 5 || uRock == 10) {                                                // 峡谷、山坡、雪山：平铺的岩层，下面是老岩石
    if (uRock == 10) { Rk g = basement(vec2(p.x + p.z * 0.6, p.y * 1.2 - p.x * 0.15)); g.c = mix(g.c, L(132.0, 132.0, 136.0), 0.35); return g; }
    float s = (p.y + 24.0 + 0.8 * fb(vec2(p.x * 0.04 + p.z * 0.02, 3.0))) / 2.7; Rk r; if (s < 0.0) r = basement(q); else r = strata(s, vec2(p.x + p.z, p.y)); r.c = mix(r.c, vec3(dot(r.c, vec3(0.33))), 0.18); return r;
  }
  if (uRock == 6) { float b = p.y + 12.0 + 1.5 * fb(vec2(p.x * 0.05, 2.0)); float hill = smoothstep(uP.x - 5.0, uP.x + 1.0, abs(p.x)) * step(0.5, uP.x); if (b > 0.0 && hill < 0.5 + 0.3 * (fb(q * 0.4) - 0.5)) return alluvium(q, 0.0); return strata((p.y + 30.0) / 6.5, q); }
  if (uRock == 7) { float rr = length(p.xz - vec2(-13.0, -36.0)); float co = smoothstep(44.0, 8.0, rr); if (p.z > -34.0 && p.y > -9.0 - fb(vec2(p.x * 0.05, 1.0)) * 2.0) return alluvium(q, co * 0.8 + 0.1); return strata((p.y + 30.0) / 3.6, vec2(p.x + p.z, p.y)); }
  if (uRock == 8) {                                                              // 三角洲：向海倾斜的沉积层
    float y = p.y + smoothstep(-6.0, 34.0, p.x) * 5.0 + 0.6 * fb(vec2(p.x * 0.06, p.y * 0.2)); Rk r = alluvium(vec2(p.x, y * 1.5), 0.0); r.c = mix(r.c, L(118.0, 110.0, 92.0), 0.35 * smoothstep(0.0, 40.0, p.x)); if (p.y < -13.0) r = strata((p.y + 30.0) / 4.0, q); return r;
  }
  if (uRock == 9) { float y = p.y + 4.0; if (y > 0.0) { float l = fine((p.x * 0.55 + p.y) * 7.0 + fb(q * 0.4) * 4.0); return Rk(mix(L(204.0, 160.0, 100.0), L(226.0, 188.0, 128.0), 0.5 + 0.5 * l), l * 0.02, 0.0); } return strata((p.y + 26.0) / 4.4 , q); }
  if (uRock == 11) {                                                             // 石灰岩：一层层厚块，雨水顺着竖缝往下渗
    float y = p.y + 0.5 * fb(vec2(p.x * 0.07, p.z * 0.07)), row = floor(y / 1.9), v = fract(y / 1.9), u = fract(p.x * 0.11 + p.z * 0.1 + h1(vec2(row, 2.0)) + 0.5 * fb(vec2(p.x * 0.08, row))); float j = min(smoothstep(0.0, 0.05, v), smoothstep(0.0, 0.02, u)), big = fb(q * vec2(0.14, 0.3));
    vec3 c = mix(L(140.0, 140.0, 134.0), L(190.0, 186.0, 174.0), 0.3 + 0.7 * big) * mix(0.8, 1.0, j) * (0.86 + 0.16 * vn(q * 5.0) + 0.12 * (fb(q * vec2(0.5, 2.4)) - 0.5) * 2.0);
    float crk = 1.0 - smoothstep(0.03, 0.16 + 0.22 * uP.x, abs(p.x - 1.0 + 1.3 * sin(p.y * 0.45) + (fb(vec2(p.y * 0.4, 5.0)) - 0.5) * 3.0 + 4.0 * floor(mod(p.x * 0.12, 1.0)))); if (p.y < 16.0 && p.z > -0.1) { c = mix(c, L(74.0, 92.0, 100.0), crk * (0.35 + 0.5 * uP.y)); }
    return Rk(c, j * 0.07, 0.0);
  }
  return strata((p.y + 26.0) / 3.0, q);
}
`
const VARY = 'varying vec3 vL;\n'
const VERT_H = /* glsl */`
float lvl(vec2 uv, vec2 p) { float a = uSea; if (uFlood > 0.001) a = max(a, texture2D(uM, uv).a + uFlood); if (p.y < uPool.y) a = max(a, uPool.x); return a; }
`
/** 地面的片元：算出颜色、法线、粗糙度 */
const SURF = /* glsl */`
if (gone(vL.xz)) discard;
vec2 sUV = gridUV(vL.xz), tx = vec2(1.0 / ${f(NX)}, 1.0 / ${f(NZ)});
float H0 = gh(sUV), Hx1 = gh(sUV + vec2(tx.x, 0.0)), Hx0 = gh(sUV - vec2(tx.x, 0.0)), Hz1 = gh(sUV + vec2(0.0, tx.y)), Hz0 = gh(sUV - vec2(0.0, tx.y));
float ex = max(0.0, abs(vL.x) - ${f(XIN)}), ez = max(0.0, -vL.z - ${f(ZIN)});
float stx = sqrt(${f(CELL * CELL)} + 4.0 * ${CXQ.toFixed(8)} * ex), stz = sqrt(${f(CELL * CELL)} + 4.0 * ${CZQ.toFixed(8)} * ez);
vec3 gN = normalize(vec3(-(Hx1 - Hx0) / (2.0 * stx), 1.0, (Hz1 - Hz0) / (2.0 * stz)));
float camD = length(vViewPosition), det = 1.0 - smoothstep(70.0, 220.0, camD);
vec4 mk = texture2D(uM, sUV), sd = texture2D(uS, sUV);
float riv = dot(sd.xyz, uWs.xyz); riv = min(riv, sd.w + (1.0 - uOx) * 3.0);
float lev = uSea; if (uFlood > 0.001) lev = max(lev, mk.a + uFlood); if (vL.z < uPool.y) lev = max(lev, uPool.x);
// 山谷里暗、山脊上亮
float wide = (gh(sUV + tx * vec2(6.0, 0.0)) + gh(sUV - tx * vec2(6.0, 0.0)) + gh(sUV + tx * vec2(0.0, 6.0)) + gh(sUV - tx * vec2(0.0, 6.0))) * 0.25;
float near1 = (Hx1 + Hx0 + Hz1 + Hz0) * 0.25, ao = clamp(1.0 - (wide - H0) * 0.16 - (near1 - H0) * 0.9, 0.5, 1.12);
float slopeK = 1.0 - gN.y, n1 = fb(vL.xz * 0.16), n2 = fb(vL.xz * 0.9 + 7.0), n3 = vn(vL.xz * 4.5);
float bumpy = 0.0;
// 草地：深浅两种绿，干旱的地方发黄
vec3 grass = mix(L(82.0, 98.0, 48.0), L(122.0, 126.0, 74.0), clamp(n1 * 1.5 - 0.2 + (n2 - 0.5) * 0.5, 0.0, 1.0));
grass = mix(grass, mix(L(168.0, 146.0, 100.0), L(146.0, 124.0, 84.0), n2), uDry * 0.9);
vec3 col = grass * (0.9 + 0.2 * n3);
// 树林：一团团树冠
float rkT = smoothstep(0.5, 0.68, slopeK + (n2 - 0.5) * 0.5 + (n1 - 0.5) * 0.4);
float tree = (1.0 - smoothstep(0.0, 0.5, uBare)) * (1.0 - smoothstep(0.1, 0.3, mk.b)) * smoothstep(0.42, 0.6, mk.r + (n2 - 0.5) * 0.5) * (1.0 - (uRock == 11 ? rkT : smoothstep(0.3, 0.46, slopeK))) * (1.0 - smoothstep(uSnow * 0.62, uSnow * 0.8, H0 + n1 * 2.0)) * (1.0 - uDry * 0.5);
if (uRock == 4) tree *= 1.0 - 0.85 * smoothstep(0.75, 1.0, uP.x) * smoothstep(23.0, 20.0, abs(vL.x));
float crown = cellD(vL.xz * 1.9), crown2 = cellD(vL.xz * 3.7 + 5.0);
vec3 wood = mix(L(62.0, 88.0, 40.0), L(30.0, 52.0, 26.0), smoothstep(0.15, 0.62, crown)) * (0.8 + 0.45 * n1) * (1.1 - 0.3 * smoothstep(0.2, 0.6, crown2));
col = mix(col, wood, tree); bumpy += tree * (0.9 - crown - 0.4 * crown2) * 0.55;
// 农田：一块块不同颜色的地，地里有垄
vec2 fq = mat2(0.94, -0.34, 0.34, 0.94) * vL.xz + 0.6 * vec2(vn(vL.zx * 0.1), vn(vL.xz * 0.1)), fs = vec2(2.9, 1.9); fq.x += floor(fq.y / fs.y) * 1.13 + 0.5 * h1(vec2(floor(fq.y / fs.y), 1.0)); fs.x *= 0.7 + 0.9 * h1(vec2(floor(fq.y / fs.y), 5.0)); vec2 fi = floor(fq / fs), fg = fract(fq / fs); float fr = h1(fi), fr2 = h1(fi + 7.7);
vec3 field = fr < 0.34 ? L(112.0, 126.0, 64.0) : fr < 0.5 ? L(166.0, 152.0, 92.0) : fr < 0.62 ? L(136.0, 114.0, 84.0) : fr < 0.86 ? L(90.0, 110.0, 56.0) : L(140.0, 142.0, 80.0); field = mix(field, grass, 0.3); if (fr2 > 0.6) field = mix(field, L(104.0, 118.0, 60.0), 0.5);
float row = fine((fr2 < 0.5 ? fq.x : fq.y) * 16.0); field *= 0.95 + 0.08 * row + 0.12 * (n2 - 0.5); vec2 eg = min(fg, 1.0 - fg) * fs; float hedge = 1.0 - smoothstep(0.05, 0.11, min(eg.x, eg.y)); field = mix(field, fr2 < 0.3 ? L(58.0, 78.0, 38.0) : L(170.0, 150.0, 110.0), hedge * 0.75);
float grown = uRock == 4 ? smoothstep(0.75, 1.0, uP.x) : 1.0;
col = mix(col, field, grown * smoothstep(0.35, 0.65, mk.g + (n2 - 0.5) * 0.3) * (1.0 - smoothstep(0.03, 0.08, slopeK)) * (1.0 - tree * 0.6));
if (uRock == 4) {                                                              // 松林高地：草色偏青；两条将来断开的细裂缝
  col = mix(col, col * vec3(0.8, 0.94, 0.92), 0.8 * (1.0 - grown));
  float fx = abs(abs(vL.x) - ${f(FAULT.half)} - ${f(FAULT.apart)} * uP.x - 0.9 * (vn(vec2(vL.z * 0.35, 2.0)) - 0.5) - 0.25 * (vn(vec2(vL.z * 1.7, 5.0)) - 0.5)), early = 1.0 - smoothstep(0.15, 0.6, uP.x);
  col = mix(col, L(150.0, 128.0, 92.0), early * 0.75 * (1.0 - smoothstep(0.25, 0.75 + 0.4 * n2, fx))); col = mix(col, L(30.0, 24.0, 18.0), early * (1.0 - smoothstep(0.08, 0.2, fx)));
}
// 沙和砾石
float sandK = smoothstep(0.1, 0.6, mk.b + (n2 - 0.5) * 0.35) * (uRock == 10 ? 0.0 : grown);
vec3 sand = uRock == 9 ? mix(L(194.0, 148.0, 92.0), L(212.0, 170.0, 112.0), n1) : mix(L(196.0, 178.0, 134.0), L(216.0, 202.0, 164.0), n2);
if (uRock == 7) { float st = cellD(vL.xz * 2.4); sand = mix(sand, mix(L(130.0, 126.0, 118.0), L(196.0, 190.0, 178.0), h1(floor(vL.xz * 2.4))), smoothstep(0.1, 0.75, mk.b) * 0.75); bumpy += (0.5 - st) * 0.25 * smoothstep(0.3, 0.9, mk.b) * sandK; }
col = mix(col, sand, sandK);
if (uRock == 9) { float rp = fine(vL.x * 12.0 + 2.2 * fb(vL.xz * 0.4) * 7.0); bumpy += rp * 0.016 * det; }
// 陡坡露出岩石，和剖面上的岩层是同一套
float rk = smoothstep(0.2, 0.36, slopeK + (n2 - 0.5) * 0.14); rk = max(rk, smoothstep(uSnow * 0.66, uSnow * 0.88, H0 + n1 * 3.0) * (1.0 - sandK)); if (uRock == 9) rk *= 0.0; if (uRock == 2) rk = max(rk, smoothstep(5.5, 8.5, H0 + n1 * 3.0));
if (uRock == 11) rk = smoothstep(0.5, 0.68, slopeK + (n2 - 0.5) * 0.5 + (n1 - 0.5) * 0.4);
rk = max(rk, uBare * (0.82 + 0.18 * smoothstep(0.4, 0.6, n2)));
if (rk > 0.01) { Rk r = rockAt(vec3(vL.x, H0, vL.z)); float plain = uRock == 5 ? 0.5 : uRock == 7 ? 0.62 : uRock == 1 ? 0.72 : uRock == 4 ? 0.25 : 0.2; vec3 rc = mix(r.c, mix(L(118.0, 108.0, 96.0), L(150.0, 138.0, 120.0), n1) , plain * (1.0 - uBare)) * (0.76 + 0.22 * n2); col = mix(col, rc, rk); bumpy += rk * (r.b * 1.5 + (n2 - 0.5) * 0.5 * (1.0 - 0.7 * uBare)); }
// 雪和冰
float snow = smoothstep(uSnow - 1.5, uSnow + 1.5, H0 + (n1 - 0.5) * 5.0 + (n2 - 0.5) * 2.0) * (1.0 - smoothstep(0.42, 0.6, slopeK)); col = mix(col, L(236.0, 240.0, 246.0), snow); bumpy *= 1.0 - 0.8 * snow;
float rough = 0.95, iceK = 0.0;
if (uRock == 10) {
  iceK = uW.y * smoothstep(0.15, 0.6, mk.b); float cv = abs(fract((vL.z + vL.x * vL.x * 0.02) * 0.55 + 0.25 * n1) - 0.5), cr = 1.0 - smoothstep(0.02, 0.09, cv + 0.12 * (1.0 - smoothstep(0.35, 0.6, n1))); vec3 ic = mix(L(214.0, 230.0, 240.0), L(236.0, 242.0, 246.0), n2); ic = mix(ic, L(72.0, 140.0, 176.0), cr * 0.85); float med = 1.0 - smoothstep(0.3, 1.0, abs(vL.x - 1.5 + 2.2 * sin(vL.z * 0.06))); ic = mix(ic, L(120.0, 112.0, 104.0), med * 0.6 * smoothstep(0.35, 0.6, n2)); ic = mix(L(120.0, 172.0, 198.0), ic, smoothstep(0.75, 0.9, gN.y));
  col = mix(col, ic, iceK); rough = mix(rough, 0.35, iceK); bumpy = mix(bumpy, -cr * 0.5 + n2 * 0.25, iceK);
  float mor = mk.a * max(uW.z, uW.y * 0.6) * (1.0 - iceK), st = cellD(vL.xz * 1.6), st2 = cellD(vL.xz * 4.0); col = mix(col, mix(L(104.0, 98.0, 92.0), L(170.0, 164.0, 154.0), h1(floor(vL.xz * 1.6)) * smoothstep(0.6, 0.2, st)) * (0.75 + 0.5 * smoothstep(0.6, 0.2, st2)), mor); bumpy += mor * (0.6 - st) * 0.7; rk *= 1.0 - mor;
}
// 冲刷：河边湿一点、暗一点
float fw = max(fwidth(riv), 0.02); col *= mix(0.72, 1.0, smoothstep(0.0, 0.7, riv)); 
// 水
float wet = 1.0 - smoothstep(-fw, fw, riv); float deepK = 1.0 - smoothstep(-0.45, 0.0, riv), depth = 0.0;
if (lev > -900.0) { float dw = lev - H0, aw = max(fwidth(H0), 0.02); float w2 = smoothstep(-aw, aw, dw); if (w2 > 0.0) { depth = dw; deepK = mix(deepK * wet, smoothstep(0.0, 4.5, dw), smoothstep(0.02, 0.25, dw)); wet = max(wet, w2); } }
if (wet > 0.0) {
  vec3 wc = mix(L(118.0, 140.0, 130.0), L(62.0, 98.0, 106.0), deepK); wc = mix(wc, L(150.0, 122.0, 80.0), uFlood > 0.001 ? 0.6 : uOx > 1.5 ? 0.0 : (uRock == 1 ? uP.w * (1.0 - smoothstep(0.0, 4.0, depth)) * 0.3 : 0.0));
  if (uSea > -900.0 && depth > 0.0 && uFlood <= 0.001) { float foam = (1.0 - smoothstep(0.05, 0.3, depth + 0.12 * sin(uTime * 0.9 + n1 * 12.0) + (n2 - 0.5) * 0.2)); wc = mix(wc, L(232.0, 240.0, 240.0), foam * 0.55); wc = mix(wc, L(30.0, 70.0, 94.0), smoothstep(1.2, 5.5, depth)); }
  col = mix(col, wc, wet); rough = mix(rough, 0.16, wet); ao = mix(ao, 1.0, wet); bumpy *= 1.0 - wet;
}
// 小起伏：当作法线的扰动
vec3 wp = vL; vec3 dpx = dFdx(wp), dpy = dFdy(wp); float bs = bumpy * 0.9 + (n3 - 0.5) * 0.05 * (1.0 - wet); vec3 gB = gN;
{ vec3 r1 = cross(dpy, gN), r2 = cross(gN, dpx); float dt = dot(dpx, r1); vec3 sg = sign(dt) * (dFdx(bs) * r1 + dFdy(bs) * r2); gB = normalize(abs(dt) * gN - sg * det * 0.9 + 1e-6 * gN); }
if (wet > 0.0) { vec2 wq = vL.xz * 1.7 + uTime * vec2(0.25, 0.12), w2 = vL.xz * 5.3 - uTime * vec2(0.4, 0.3); vec3 wn = normalize(vec3((vn(wq) - vn(wq + vec2(0.35, 0.0))) * 0.2 + (vn(w2) - vn(w2 + vec2(0.35, 0.0))) * 0.22 * det, 1.0, (vn(wq) - vn(wq + vec2(0.0, 0.35))) * 0.2 + (vn(w2) - vn(w2 + vec2(0.0, 0.35))) * 0.22 * det)); gB = normalize(mix(gB, wn, wet)); }
// 山的影子：顺着高度图朝太阳走几步
vec3 sunD = normalize(vec3(0.812, 0.46, 0.478)); float sh = 1.0, hh = max(H0, lev), tt = 0.7;
for (int i = 0; i < 18; i++) { vec3 sp = vec3(vL.x, hh + 0.12, vL.z) + sunD * tt; if (sp.z > 0.0) break; float hs = gh(gridUV(sp.xz)); sh = min(sh, 1.0 + (sp.y - hs) / (tt * 0.09 + 0.12)); tt *= 1.27; if (sh < 0.0) break; }
sh = clamp(sh, 0.0, 1.0);
diffuseColor.rgb = col * ao;
`
const FACE_FRAG = /* glsl */`
${COMMON}
${VARY}
varying vec3 vNo;
#include <fog_pars_fragment>
/** 坑底：压实的碎石土，靠墙处暗一些、散着落石，远一点长草 */
vec3 pit(vec2 p) {
  float sx = sign(uCut.x), in1 = p.x * sx - abs(uCut.x), wall = in1 > 0.0 ? min(in1 + max(0.0, p.y) * 9.0, p.y + uCut.y) : p.y; if (in1 > 0.0) wall = min(max(in1, p.y), p.y + uCut.y);
  float a = fb(p * 0.22), b = fb(p * 1.3 + 5.0), st = cellD(p * 1.5), st2 = cellD(p * 3.4);
  vec3 c = mix(L(142.0, 124.0, 96.0), L(176.0, 158.0, 126.0), a) * (0.82 + 0.34 * b);
  float peb = smoothstep(0.34, 0.2, st) * step(0.62, h1(floor(p * 1.5))) + 0.6 * smoothstep(0.3, 0.16, st2) * smoothstep(5.0, 0.5, wall); c = mix(c, mix(L(112.0, 106.0, 98.0), L(192.0, 184.0, 170.0), h1(floor(p * 1.5) + 4.0)), clamp(peb, 0.0, 1.0) * 0.8);
  float road = abs(p.y - 8.5 - 1.6 * sin(p.x * 0.06)), rut = min(abs(road - 0.75), 9.0); c = mix(c, L(156.0, 140.0, 112.0), 0.5 * (1.0 - smoothstep(1.4, 2.0, road))); c *= 1.0 - 0.22 * (1.0 - smoothstep(0.1, 0.35, rut));
  c = mix(c, mix(L(92.0, 104.0, 56.0), L(126.0, 128.0, 76.0), b), smoothstep(0.45, 0.62, a + 0.25 * b - 0.12 + 0.02 * max(0.0, p.y - 10.0)) * smoothstep(1.5, 4.0, wall) * smoothstep(1.6, 2.4, road));
  return c * mix(0.5, 1.0, smoothstep(0.0, 2.6, wall));
}
void main() {
  if (vNo.y > 0.5) { gl_FragColor = vec4(pit(vL.xz) * 1.12, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
    return; }
  vec3 p = vL; vec2 uv = gridUV(vL.xz); float top = gh(uv), wl = uSea; vec4 mk = texture2D(uM, uv), sd = texture2D(uS, uv);
  if (uFlood > 0.001) wl = max(wl, mk.a + uFlood); if (vL.z < uPool.y) wl = max(wl, uPool.x);
  float y = vL.y; vec3 col; float emit = 0.0;
  if (y > max(top, wl)) discard;
  if (uRock == 11 && uP.x > 0.001 && karstCave(vL.xy) < 0.0) discard;
  if (y > top) { float d = wl - y; col = mix(L(92.0, 150.0, 170.0), L(26.0, 70.0, 100.0), smoothstep(0.0, 5.0, d)); col = mix(col, L(214.0, 236.0, 240.0), 1.0 - smoothstep(0.03, 0.12, d)); if (uFlood > 0.001) col = mix(col, L(160.0, 138.0, 98.0), 0.6); }
  else {
    Rk r = rockAt(p); float d = top - y; emit = r.e;
    vec3 N = normalize(vec3(-dFdx(r.b) / max(1e-4, fwidth(vL.x + vL.z)) * 0.55, -dFdy(r.b) / max(1e-4, fwidth(vL.y)) * 0.55, 1.0));
    col = r.c * mix(0.8 + 0.34 * dot(N, normalize(vec3(0.45, 0.6, 0.66))), 1.0, r.e);
    // 土：地面下面薄薄一层，上沿是草根
    float under = dot(sd.xyz, uWs.xyz) < 0.0 || top < wl ? 0.0 : 1.0, soil = (uRock == 9 || uRock == 10 ? 0.0 : 1.0) * under * (1.0 - smoothstep(0.1, 0.8, uBare)); float th = 0.42 + 0.25 * vn(vec2((vL.x + vL.z) * 1.3, 2.0));
    col = mix(col, mix(L(92.0, 68.0, 46.0), L(122.0, 92.0, 62.0), vn(vec2(vL.x + vL.z, vL.y) * vec2(3.0, 6.0))), soil * (1.0 - smoothstep(th - 0.1, th + 0.08, d)) * (1.0 - emit));
    col = mix(col, uRock == 9 ? L(210.0, 170.0, 110.0) : L(96.0, 112.0, 52.0), soil * (1.0 - smoothstep(0.09, 0.15, d)));
    col *= 1.0 - 0.28 * (1.0 - emit) * (1.0 - smoothstep(0.0, 1.6, d)) * 0.6;
    float dk = abs(uCut.x) > 0.5 ? 0.0 : clamp((-y - 8.0) / 34.0, 0.0, 1.0); col *= mix(1.0, 0.5, dk * (1.0 - emit * 0.5));
  }
  if (abs(uCut.x) > 0.5) { if (abs(vNo.x) > 0.5) col *= uCut.x > 0.0 ? 1.16 : 0.7; col *= 0.72 + 0.28 * smoothstep(0.0, 3.0, vL.y - uCut.z); }                 // 侧面朝东的亮、朝西的暗；墙根暗
  if (uRock == 11 && uP.x > 0.001) { float cd = karstCave(vL.xy); col *= 0.55 + 0.45 * smoothstep(0.0, 0.5, cd); }
  gl_FragColor = vec4(col * (1.22 + emit * 0.5), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`

let sharedGrid: THREE.BufferGeometry | null = null
/** 所有地段共用一张平的网格，高度在顶点着色器里加 */
function grid() {
  if (sharedGrid) return sharedGrid
  const pos = new Float32Array(NX * NZ * 3), nor = new Float32Array(NX * NZ * 3), idx = new Uint32Array((NX - 1) * (NZ - 1) * 6)
  for (let j = 0, k = 0; j < NZ; j++) for (let i = 0; i < NX; i++, k += 3) { pos[k] = XS[i]; pos[k + 2] = ZS[j]; nor[k + 1] = 1 }
  for (let j = 0, k = 0; j < NZ - 1; j++) for (let i = 0; i < NX - 1; i++) { const a = j * NX + i, b = a + 1, c = a + NX, d = c + 1; idx[k++] = a; idx[k++] = b; idx[k++] = c; idx[k++] = b; idx[k++] = d; idx[k++] = c }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1))
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, -200), 400)
  return (sharedGrid = g)
}
const tex = (a: Float32Array, linear: boolean) => {
  const t = linear ? new THREE.DataTexture(a, NX, NZ, THREE.RGBAFormat, THREE.FloatType) : new THREE.DataTexture(Uint16Array.from(a, v => THREE.DataUtils.toHalfFloat(v)), NX, NZ, THREE.RGBAFormat, THREE.HalfFloatType)
  t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t
}
const DEF: Required<Pick<Look, 'w' | 'p'>> = { w: [1, 0, 0, 0], p: [0, 0, 0, 0] }

export function Ground({ kind, data, look = {} }: { kind: Kind; data: Data; look?: Look }) {
  const gl = useThree(s => s.gl)
  const { uniforms, top, face } = useMemo(() => {
    const linear = gl.extensions.has('OES_texture_float_linear'), T = TRAIT[kind]
    const uniforms = {
      uH: { value: tex(data.H, linear) }, uS: { value: tex(data.S, linear) }, uM: { value: tex(data.M, linear) },
      uW: { value: new THREE.Vector4(1, 0, 0, 0) }, uWs: { value: new THREE.Vector4(1, 0, 0, 0) }, uP: { value: new THREE.Vector4() }, uPool: { value: new THREE.Vector2(-1000, -1000) }, uCut: { value: new THREE.Vector3(...(T.cut ?? [0, 0, 0])) },
      uSea: { value: T.sea ?? -1000 }, uFlood: { value: 0 }, uSnow: { value: T.snow ?? 60 }, uDry: { value: T.dry ?? 0 }, uBare: { value: 0 }, uMark: { value: 0 }, uTime: { value: 0 }, uOx: { value: 0 }, uRock: { value: T.rock },
    }
    const top = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 })
    top.onBeforeCompile = s => {
      Object.assign(s.uniforms, uniforms)
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${COMMON.slice(0, COMMON.indexOf('float h1('))}${VARY}${VERT_H}`)
        .replace('#include <begin_vertex>', 'vec2 vuv = gridUV(position.xz); vec3 transformed = vec3(position.x, max(gh(vuv), lvl(vuv, position.xz)), position.z); vL = transformed;')
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${COMMON}${VARY}`)
        .replace('#include <color_fragment>', SURF)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rough;')
        .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(gB, 0.0)).xyz);')
        .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color *= sh;'))
    }
    top.customProgramCacheKey = () => 'landform-top'
    const face = new THREE.ShaderMaterial({
      vertexShader: `${VARY}varying vec3 vNo;\n#include <fog_pars_vertex>\nvoid main() { vL = position; vNo = normal; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}`,
      fragmentShader: FACE_FRAG, fog: true, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...uniforms },
    })
    return { uniforms, top, face }
  }, [kind, data, gl])
  useEffect(() => () => { top.dispose(); face.dispose(); uniforms.uH.value.dispose(); uniforms.uS.value.dispose(); uniforms.uM.value.dispose() }, [top, face, uniforms])
  const faceGeo = useMemo(() => {
    const cut = TRAIT[kind].cut; if (!cut) { const g = new THREE.PlaneGeometry(600, 240); g.translate(0, -84, 0); return g }
    const [x, z, y] = cut, s = Math.sign(x), top = 30, h = top - y, wall = (w: number) => new THREE.PlaneGeometry(w, h).translate(0, y + h / 2, 0), keep = 300 + Math.abs(x), rest = 300 - Math.abs(x)
    return mergeGeometries([
      wall(keep).translate(x - s * keep / 2, 0, 0), wall(z).rotateY(s * Math.PI / 2).translate(x, 0, -z / 2), wall(rest).translate(x + s * rest / 2, 0, -z),
      new THREE.PlaneGeometry(600, 160).rotateX(-Math.PI / 2).translate(0, y, 80), new THREE.PlaneGeometry(rest, z).rotateX(-Math.PI / 2).translate(x + s * rest / 2, y, -z / 2),
    ])!
  }, [kind]), pit = TRAIT[kind].cut
  const live = useRef(look); live.current = look
  useFrame((_, dt) => {
    const u = uniforms, l = live.current, w = l.w ?? DEF.w
    u.uTime.value += Math.min(dt, 1 / 30); u.uW.value.set(...w); { const q = l.ws ?? w, t = q[0] + q[1] + q[2]; if (t > 0.01) u.uWs.value.set(q[0] / t, q[1] / t, q[2] / t, 0); else u.uWs.value.set(1, 0, 0, 0) } u.uP.value.set(...(l.p ?? DEF.p)); u.uOx.value = l.ox ?? 0
    u.uFlood.value = l.flood ?? 0; u.uPool.value.set(...(l.pool ?? [-1000, -1000])); u.uBare.value = l.bare ?? 0; u.uMark.value = l.mark ?? 0
  })
  return (
    <group position={[OX[kind], 0, 0]}>
      <mesh geometry={grid()} material={top} receiveShadow raycast={() => null} frustumCulled={false} />
      <mesh geometry={faceGeo} material={face} raycast={() => null} />
      {pit && <mesh position={[0, pit[2] + 0.02, 0]} rotation-x={-Math.PI / 2} receiveShadow raycast={() => null}><planeGeometry args={[200, 90]} /><shadowMaterial opacity={0.42} /></mesh>}
    </group>
  )
}
