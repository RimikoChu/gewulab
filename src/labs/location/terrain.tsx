// 沙盘的地形、水面和台座。地形是一整块高度场，贴近了看有田块、田埂、垄沟、山石的纹理：这些都在着色器里按位置画，不用贴图，放多大都清楚。
// 四边切开，露出一层层的土和岩石；江、水库、海是有厚度的蓝绿色树脂。
import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { makeStrata, useRipple } from '@/lab-kit'
import { CITY, COUNTY, PARK, TB, coastX, DAMX, floorY, forest, ground, riverW, riverZ, ss, waterY, COAL, IRON, QUAY, fbm } from './layout'
import { useJob } from './job'

const DX = 0.125, NX = Math.round((TB.x1 - TB.x0) / DX), NZ = Math.round((TB.z1 - TB.z0) / DX)
/** 地形网格。附带四个量：林地、城镇硬地、工地裸地、离江的远近 */
function* makeTerrain() {
  const n = (NX + 1) * (NZ + 1), pos = new Float32Array(n * 3), use = new Float32Array(n * 4), nor = new Float32Array(n * 3)
  for (let j = 0; j <= NZ; j++) {
    const z = TB.z0 + j * DX
    for (let i = 0; i <= NX; i++) {
      const x = TB.x0 + i * DX, k = j * (NX + 1) + i
      pos[k * 3] = x; pos[k * 3 + 1] = ground(x, z); pos[k * 3 + 2] = z
      const rc = Math.hypot(x - CITY.x, z - CITY.z), wob = 0.5 * fbm(x * 0.9, z * 0.9)
      let urban = z < riverZ(x) - riverW(x) - 0.1 ? ss(5.4 + wob, 4.9 + wob, rc) : ss(4.6 + wob, 4.1 + wob, Math.hypot(x - CITY.x, (z - riverZ(x)) * 1.7))* 0
      urban = Math.max(urban, ss(0.5, 0, Math.max(Math.abs(x - PARK.x) - PARK.w / 2, Math.abs(z - PARK.z) - PARK.d / 2)) * 0.9)
      urban = Math.max(urban, ss(1.15, 0.95, Math.hypot((x - COUNTY.x) / 3.0, (z - COUNTY.z) / 1.8)))
      if (x > QUAY.x - 3.4 && z > QUAY.z0 - 0.2 && z < QUAY.z1 + 0.2) urban = 1
      const bare = Math.max(ss(1.25, 0.9, Math.hypot((x - COAL.x) / 2.2, (z - COAL.z) / 1.6)), ss(3.3, 2.5, Math.hypot((x - IRON.x) / 1.25, z - IRON.z)) * 0.999)
      use[k * 4] = forest(x, z); use[k * 4 + 1] = urban; use[k * 4 + 2] = bare; use[k * 4 + 3] = Math.abs(z - riverZ(x)) - riverW(x)
    }
    if (j % 6 === 5) yield
  }
  for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) {
    const k = j * (NX + 1) + i, a = i ? k - 1 : k, b = i < NX ? k + 1 : k, c = j ? k - NX - 1 : k, d = j < NZ ? k + NX + 1 : k
    const nx = -(pos[b * 3 + 1] - pos[a * 3 + 1]) / ((b - a) * DX), nz = -(pos[d * 3 + 1] - pos[c * 3 + 1]) / ((d - c) / (NX + 1) * DX), l = Math.hypot(nx, 1, nz)
    nor[k * 3] = nx / l; nor[k * 3 + 1] = 1 / l; nor[k * 3 + 2] = nz / l
  }
  yield
  const idx = new Uint32Array(NX * NZ * 6); let q = 0
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i, b = a + 1, c = a + NX + 1, d = c + 1; idx[q++] = a; idx[q++] = c; idx[q++] = b; idx[q++] = b; idx[q++] = c; idx[q++] = d }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('aUse', new THREE.BufferAttribute(use, 4)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeBoundingSphere()
  return g
}

/** 地形着色器要的量：三圈显出来多少、通了冷链以后菜地铺出去多远（km） */
export const uni = { ring: { value: 0 }, veg: { value: 25 }, time: { value: 0 }, mud: { value: 0 }, dirt: { value: 0 } }
const GLSL = /* glsl */`
varying vec3 vP; varying vec4 vUse; varying vec3 vN;
uniform float uRing, uVeg;
float h21(vec2 p){ p = fract(p * vec2(234.34, 435.345)); p += dot(p, p + 34.23); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
float fb(vec2 p){ float s = 0., a = .5; for(int i=0;i<4;i++){ s += a*vn(p); p = mat2(1.6,1.2,-1.2,1.6)*p + 3.7; a *= .5; } return s; }
// 一道道的垄：w 是一道的宽，f 是一个像素盖住多宽；离远了自动淡成平均值，不闪
float rows(float v, float w, float f, out float k){ k = 1. - smoothstep(.22, .55, f / w); return mix(.5, .5 + .5 * sin(v / w * 6.2832), k); }
// 一块块田：返回颜色；e 是田埂；bump 是高低（稻行、菜畦、垄沟、田埂）
vec3 fields(vec2 p, float dKm, out float e, out float bump){
  vec2 w = p + .25 * vec2(vn(p*.7), vn(p*.7+9.));
  vec2 R = vec2(3.1, 2.5), rg = floor(w / R), rf = (w - rg * R); float dR = min(min(rf.x, R.x - rf.x), min(rf.y, R.y - rf.y));   // 一片田和一片田之间是机耕路
  float a = floor(h21(rg)*5.) * .16 - .3;
  vec2 q = mat2(cos(a), sin(a), -sin(a), cos(a)) * w;
  float sy = .46 + .24 * h21(rg+3.); float row = floor(q.y / sy); float sx = .95 + .75 * h21(vec2(row, rg.x));
  q.x += h21(vec2(row, rg.y+7.)); vec2 cell = vec2(floor(q.x / sx), row); vec2 f = vec2(fract(q.x / sx) * sx, fract(q.y / sy) * sy);
  float id = h21(cell + rg * 1.7), id2 = h21(cell * 1.3 + rg + 5.);
  vec2 wx = fwidth(w); float px = max(wx.x, wx.y); float gx = length(vec2(dFdx(w.x * cos(a) + w.y * sin(a)), dFdy(w.x * cos(a) + w.y * sin(a)))), gy = length(vec2(dFdx(-w.x * sin(a) + w.y * cos(a)), dFdy(-w.x * sin(a) + w.y * cos(a))));
  float d = min(min(f.x, sx - f.x), min(f.y, sy - f.y)); float aa = px * .6 + .003;
  float kr, kc, kf; float near = 1. - smoothstep(.012, .04, px);
  bool tall = id2 > .63 && id > .5;                                  // 一部分地的垄是竖着的
  float u = tall ? f.x : f.y, v = tall ? f.y : f.x, gu = tall ? gx : gy, gv = tall ? gy : gx;
  float n1 = vn(p * 9.), n2 = vn(p * 41.), n3 = vn(p * 17. + 4.);
  vec3 c; bump = 0.;
  if (id2 < .44) {            // 水稻：细行，一丛丛
    float s = rows(u, .058, gu, kr), t = rows(v, .05, gv, kc); float hill = s * (.55 + .45 * t);
    c = mix(vec3(.25,.36,.13), vec3(.41,.49,.20), id); c *= mix(1., .62 + .62 * hill, kr); bump = hill * kr * .55;
  } else if (id2 < .56) {     // 熟了的：收割机一趟趟走过的宽条
    float s = step(.5, fract(u / .23 + id)), t = rows(u, .046, gu, kr);
    c = mix(vec3(.58,.50,.20), vec3(.47,.46,.17), id) * (.9 + .16 * s); c *= mix(1., .84 + .3 * t, kr); bump = t * kr * .3 + s * .2;
  } else if (id2 < .64) {     // 翻过的地：深浅分明的垄沟
    float s = rows(u, .085, gu, kr); c = mix(vec3(.34,.27,.17), vec3(.43,.35,.23), id) * mix(1., .6 + .72 * s, kr) * (.86 + .28 * n2); bump = s * kr * .9;
  } else {                    // 菜畦、豆地：一畦绿、一条沟
    float s = rows(u, .115, gu, kr), bed = smoothstep(.2, .5, s); float clump = smoothstep(.3, .75, vn(vec2(v * 26., floor(u / .115) * 7.3)));
    vec3 g = mix(vec3(.17,.31,.11), vec3(.31,.43,.17), id) * (.84 + .3 * mix(.5, clump, kr)); c = mix(g, mix(vec3(.33,.27,.17), g, bed * (.72 + .28 * clump)), kr * .85); bump = bed * kr * (.6 + .5 * clump);
  }
  c *= (.86 + .22 * n1) * mix(1., .84 + .32 * n2, near * .8);
  // 三圈：菜地（嫩绿）、果园（深绿）、稻田（金黄）
  float s3 = rows(u, .09, gu, kf);
  vec3 veg = mix(vec3(.30,.56,.20), vec3(.42,.66,.26), id) * (.82 + .3 * s3 * kf), orch = mix(vec3(.15,.27,.10), vec3(.22,.33,.13), id), gr = mix(vec3(.74,.60,.20), vec3(.64,.55,.2), id) * (.86 + .22 * s3 * kf);
  vec3 r = dKm < uVeg ? veg : dKm < 50. ? orch : gr;
  c = mix(c, r, uRing);
  // 田埂：一条浅色的土埂，两边各压一道暗的水沟；埂上零星长着灌木
  float ridge = 1. - smoothstep(.016, .016 + aa, d), ditch = (1. - smoothstep(.034, .036 + aa, d)) * (1. - ridge);
  c = mix(c, vec3(.15,.19,.10), ditch * .62); c = mix(c, vec3(.56,.51,.34) * (.85 + .3 * n2), ridge * .85);
  float bush = smoothstep(.62, .7, n3) * (1. - smoothstep(.035, .06, d + .03 * n2)); c = mix(c, vec3(.12,.21,.07) * (.7 + .7 * n2), bush * .92);
  bump += ridge * .7 - ditch * .5 + bush * 2.2 * (.5 + n2);
  // 机耕路
  float lane = 1. - smoothstep(.036, .036 + aa, dR), verge = (1. - smoothstep(.07, .075 + aa, dR)) * (1. - lane);
  c = mix(c, vec3(.20,.27,.11) * (.8 + .5 * n2), verge * .8); c = mix(c, vec3(.62,.57,.43) * (.9 + .2 * n2), lane);
  bump = mix(bump, .3 + .2 * n2, max(lane, verge));
  e = max(ridge, lane); return c;
}
`
let terrainMat: THREE.MeshStandardMaterial | null = null
function getTerrainMat() {
  if (terrainMat) return terrainMat
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95, envMapIntensity: 0.45 })
  m.onBeforeCompile = s => {
    s.uniforms.uRing = uni.ring; s.uniforms.uVeg = uni.veg
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aUse; varying vec3 vP; varying vec4 vUse; varying vec3 vN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position; vUse = aUse; vN = normal;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + GLSL)
      .replace('#include <color_fragment>', /* glsl */`
        vec2 p = vP.xz; float slope = 1. - normalize(vN).y; float n1 = fb(p * .8), n2 = fb(p * 4.), n3 = vn(p * 23.);
        float dKm = distance(p, vec2(${CITY.x.toFixed(2)}, ${CITY.z.toFixed(2)})) / .6;
        float e, bmp; vec3 fld = fields(p, dKm, e, bmp);
        vec3 grass = mix(vec3(.26,.31,.15), vec3(.38,.39,.21), n1 * .8 + n2 * .3); grass = mix(grass, vec3(.47,.44,.27), smoothstep(.5,.85,n2) * .5);
        // 草坡近看：一撮撮草、零星的灌木和露出来的土
        float gpx = length(fwidth(p)), gn = 1. - smoothstep(.015, .06, gpx); float t1 = vn(p * 58.), t2 = vn(p * 21. + 3.), sh = smoothstep(.66, .74, vn(p * 6.5 + 2.) * .7 + t2 * .3);
        grass *= mix(1., .66 + .62 * t1, gn) * (.86 + .28 * t2); grass = mix(grass, vec3(.50,.43,.29), smoothstep(.72, .84, vn(p * 3.1 + 20.)) * .6); grass = mix(grass, vec3(.14,.23,.08) * (.7 + .7 * t1), sh * .9);
        float flat1 = 1. - smoothstep(.012, .05, slope); float hf = flat1 * smoothstep(.1, .22, vUse.w) * (1. - vUse.x) * (1. - smoothstep(1.6, 2.2, vP.y));
        vec3 c = mix(grass, fld, hf); float bm = mix((t1 * .5 * gn + t2 * .5 + sh * 2.) * (1. - vUse.x), bmp, hf) * .42;
        // 山林底色、裸岩
        vec3 wood = mix(vec3(.11,.18,.07), vec3(.19,.26,.10), n2); c = mix(c, wood, vUse.x * .92);
        float strata = .5 + .5 * sin(vP.y * 13. + n1 * 9. + n2 * 4.); vec2 rp = vec2(p.x * 1.1 + p.y * .9, vP.y * 2.1); float rn = fb(rp * 2.2), rf = fb(rp * 8.); strata = .5 + .5 * sin(vP.y * 9. + rn * 5.); vec3 rock = mix(vec3(.36,.34,.31), vec3(.60,.57,.51), rn * .55 + rf * .35 + strata * .2);
        float rk = smoothstep(.34, .52, slope + (n2 - .5) * .22); c = mix(c, rock, rk); bm += rk * (rn * 1.4 + rf * 1.1);
        // 高处的草更黄
        c = mix(c, mix(vec3(.45,.42,.24), vec3(.56,.52,.36), n2), smoothstep(4.2, 6.2, vP.y + n1) * .55 * (1. - rk));
        // 工地裸土：铁矿台阶红褐色，煤矿一带发黑
        vec3 red = mix(vec3(.46,.23,.13), vec3(.63,.36,.22), n2 * .7 + strata * .3), blk = mix(vec3(.16,.15,.14), vec3(.34,.31,.28), n2);
        float face = smoothstep(.06, .3, slope); red = mix(red * 1.12, red * .72, face) * (.9 + .16 * n3); c = mix(c, p.x < -12. ? blk : red, vUse.z); bm += vUse.z * n2 * .3;
        // 城镇硬地
        vec3 pave = mix(vec3(.36,.36,.36), vec3(.43,.43,.42), n2) * (.94 + .12 * n3); c = mix(c, pave, vUse.y);
        // 河滩、沙滩
        float beach = (1. - smoothstep(.0, .1, vUse.w)) * (1. - vUse.y); c = mix(c, mix(vec3(.60,.54,.40), vec3(.70,.64,.49), n3), beach * .9);
        if (vP.y < .1) c = mix(c, vec3(.66,.60,.45), (1. - smoothstep(.02, .1, vP.y)) * (1. - vUse.y));
        diffuseColor.rgb = pow(c, vec3(1.9)) * 1.12;`)
      .replace('#include <normal_fragment_maps>', /* glsl */`
        { float b = bm * .05 + n3 * .006; vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition); vec3 r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1); vec3 gr = sign(det) * (dFdx(b) * r1 + dFdy(b) * r2); normal = normalize(abs(det) * normal - gr * .7); }`)
  }
  return (terrainMat = m)
}

/** 四边的剖面：按离地面的深度贴一层层的土和岩石 */
function* makeSides() {
  const pos: number[] = [], uv: number[] = [], idx: number[] = []
  const wall = (pts: [number, number][]) => {
    const base = pos.length / 3; let u = 0
    pts.forEach(([x, z], i) => {
      if (i) u += Math.hypot(x - pts[i - 1][0], z - pts[i - 1][1])
      const y = ground(x, z); pos.push(x, y, z, x, TB.bottom, z); uv.push(u / 14, 1, u / 14, 1 - (y - TB.bottom) / 5.2)
      if (i) { const k = base + i * 2; idx.push(k - 2, k - 1, k, k, k - 1, k + 1) }
    })
  }
  const line = (a: [number, number], b: [number, number], n: number) => Array.from({ length: n + 1 }, (_, i): [number, number] => [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n])
  wall(line([TB.x0, TB.z1], [TB.x1, TB.z1], 592)); yield
  wall(line([TB.x1, TB.z1], [TB.x1, TB.z0], 208)); wall(line([TB.x1, TB.z0], [TB.x0, TB.z0], 592)); yield
  wall(line([TB.x0, TB.z0], [TB.x0, TB.z1], 208))
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g
}

export const RES_Y = 2.75
/** 江面：从坝下一直到河口的一条带子；海和水库是两块平面，被地形挡出岸线 */
function* makeWater() {
  const pos: number[] = [], idx: number[] = [], n = 260
  for (let i = 0; i <= n; i++) { const x = DAMX + 0.3 + (31.2 - DAMX - 0.3) * i / n, z = riverZ(x), w = riverW(x) + 0.35, y = waterY(x); pos.push(x, y, z - w, x, y, z + w); if (i < n) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3) } }
  const quad = (x0: number, x1: number, z0: number, z1: number, y: number) => { const b = pos.length / 3; pos.push(x0, y, z0, x0, y, z1, x1, y, z0, x1, y, z1); idx.push(b, b + 1, b + 2, b + 2, b + 1, b + 3) }
  quad(31.2, TB.x1, TB.z0, TB.z1, waterY(34)); yield
  quad(TB.x0, DAMX - 0.1, -8, 8, RES_Y)
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  const uv: number[] = []; for (let i = 0; i < pos.length; i += 3) uv.push((pos[i] + pos[i + 2] * 0.35) / 5.3, (pos[i + 2] - pos[i] * 0.35) / 5.3)
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g
}
let waterMat: THREE.MeshPhysicalMaterial | null = null
function getWaterMat(normal: THREE.Texture) {
  if (waterMat) return waterMat
  const m = new THREE.MeshPhysicalMaterial({ color: '#2b6672', roughness: 0.2, metalness: 0.02, transparent: true, opacity: 0.96, normalMap: normal, normalScale: new THREE.Vector2(0.13, 0.13), clearcoat: 0.35, clearcoatRoughness: 0.25, envMapIntensity: 0.65 })
  m.onBeforeCompile = s => {
    s.uniforms.uMud = uni.mud; s.uniforms.uDirt = uni.dirt
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vP; uniform float uMud, uDirt;').replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
      // 暴雨冲下来的泥：从山脚那一段往下游走；县城工厂旁的水色发暗
      float sea = smoothstep(29., 34., vP.x); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.02, .16, .26), sea * .6);
      float front = -25.6 + uMud * 17.; float md = smoothstep(-26.6, -25.4, vP.x) * (1. - smoothstep(front - 2., front + .5, vP.x)) * smoothstep(0., .12, uMud);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.33, .17, .05), md * .92); diffuseColor.a = mix(diffuseColor.a, 1., md);
      float dk = smoothstep(-18.5, -17., vP.x) * (1. - smoothstep(-12., -4., vP.x)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.14, .17, .10), dk * uDirt * .75);`)
  }
  return (waterMat = m)
}

/** 木台座：上沿一圈出檐，檐下一条灯带，裙板分成一块块，踢脚往里收 */
function TableBase() {
  const w = TB.x1 - TB.x0, d = TB.z1 - TB.z0, cx = (TB.x0 + TB.x1) / 2, h = TB.bottom - TB.floor
  const wood = useMemo(() => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 512; const g = c.getContext('2d')!
    g.fillStyle = '#5b3d27'; g.fillRect(0, 0, 512, 512); let s = 9; const r = () => (s = (s * 16807) % 2147483647) / 2147483647
    for (let i = 0; i < 520; i++) { g.strokeStyle = r() < 0.5 ? `rgba(36,20,10,${0.05 + r() * 0.16})` : `rgba(150,104,66,${0.04 + r() * 0.13})`; g.lineWidth = 0.6 + r() * 2.4; const x = r() * 512, a = r() * 14; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + a, 170, x - a, 340, x + a * 0.5, 512); g.stroke() }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t
  }, [])
  const n = 12, pw = w / n
  return <group>
    <mesh position={[cx, TB.bottom - 0.32, 0]} castShadow receiveShadow><boxGeometry args={[w + 1.5, 0.64, d + 1.5]} /><meshPhysicalMaterial map={wood} color="#c9a583" roughness={0.42} clearcoat={0.5} clearcoatRoughness={0.25} /></mesh>
    <mesh position={[cx, TB.bottom + 0.03, 0]}><boxGeometry args={[w + 0.36, 0.1, d + 0.36]} /><meshStandardMaterial color="#1a1c1f" roughness={0.4} metalness={0.5} /></mesh>
    <mesh position={[cx, TB.bottom - 0.69, 0]}><boxGeometry args={[w + 0.9, 0.07, d + 0.9]} /><meshBasicMaterial color="#ffd9a0" toneMapped={false} /></mesh>
    <mesh position={[cx, TB.bottom - 0.6 - (h - 0.6) / 2, 0]} receiveShadow><boxGeometry args={[w + 0.3, h - 0.6, d + 0.3]} /><meshStandardMaterial color="#2a1d14" roughness={0.6} /></mesh>
    {Array.from({ length: n }, (_, i) => <mesh key={i} position={[TB.x0 + (i + 0.5) * pw, TB.bottom - 0.75 - (h - 1.6) / 2, d / 2 + 0.2]} receiveShadow castShadow><boxGeometry args={[pw - 0.14, h - 1.6, 0.12]} /><meshPhysicalMaterial map={wood} color="#a98564" roughness={0.45} clearcoat={0.35} /></mesh>)}
    {[TB.x0 - 0.2, TB.x1 + 0.2].map(x => Array.from({ length: 4 }, (_, i) => <mesh key={`${x}${i}`} position={[x, TB.bottom - 0.75 - (h - 1.6) / 2, TB.z0 + (i + 0.5) * d / 4]} receiveShadow><boxGeometry args={[0.12, h - 1.6, d / 4 - 0.14]} /><meshPhysicalMaterial map={wood} color="#a98564" roughness={0.45} clearcoat={0.35} /></mesh>))}
  </group>
}

/** 每帧把各个量平滑地推到目标值 */
export interface Land { ring: number; veg: number; mud: number; dirt: number }
export function Terrain({ ring, veg, mud, dirt }: Land) {
  const g = useJob('terrain', makeTerrain, 0), side = useJob('sides', makeSides, 1), water = useJob('water', makeWater, 1)
  const normal = useRipple(1, 0.012)
  const strata = useMemo(() => { const t = makeStrata(['#5d4f38', '#8b6a45', '#a5845b', '#8f8371', '#77706a', '#625d5a']); t.repeat.set(1, 1); t.wrapT = THREE.ClampToEdgeWrapping; return t }, [])
  useEffect(() => { uni.ring.value = ring; uni.veg.value = veg; uni.mud.value = mud; uni.dirt.value = dirt }, [])   // eslint-disable-line react-hooks/exhaustive-deps
  useFrame((_, dt) => {
    const t = Math.min(dt, 1 / 30), go = (u: { value: number }, to: number, v: number) => { const d = to - u.value; u.value = Math.abs(d) <= v * t ? to : u.value + Math.sign(d) * v * t }
    go(uni.ring, ring, 0.7); go(uni.veg, veg, 22); go(uni.mud, mud, mud > uni.mud.value ? 0.3 : 0.8); go(uni.dirt, dirt, 0.5); uni.time.value += t
  })
  return <group>
    <TableBase />
    {g && <mesh geometry={g} material={getTerrainMat()} receiveShadow castShadow />}
    {side && <mesh geometry={side} receiveShadow><meshStandardMaterial map={strata} roughness={0.9} side={THREE.DoubleSide} envMapIntensity={0.5} /></mesh>}
    {water && <mesh geometry={water} material={getWaterMat(normal)} receiveShadow renderOrder={1} />}
    {/* 海的切面：一块透亮的蓝绿色 */}
    <mesh position={[TB.x1 + 0.005, -0.55, 0]} rotation-y={Math.PI / 2}><planeGeometry args={[TB.z1 - TB.z0, 1.1]} /><meshPhysicalMaterial color="#1d6a86" transparent opacity={0.72} roughness={0.1} /></mesh>
    <mesh position={[(31.9 + TB.x1) / 2, -0.55, TB.z1 + 0.005]}><planeGeometry args={[TB.x1 - 31.9, 1.1]} /><meshPhysicalMaterial color="#1d6a86" transparent opacity={0.72} roughness={0.1} /></mesh>
    <mesh position={[(31.9 + TB.x1) / 2, -0.55, TB.z0 - 0.005]} rotation-y={Math.PI}><planeGeometry args={[TB.x1 - 31.9, 1.1]} /><meshPhysicalMaterial color="#1d6a86" transparent opacity={0.72} roughness={0.1} /></mesh>
  </group>
}
export { coastX, floorY }
