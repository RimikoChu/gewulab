// 岩石标本：拳头大小、断面不规则的石块，花纹按岩石种类在着色器里画（玄武岩的气孔、花岗岩的三种颗粒、砂岩的纹层、石灰岩里的贝壳、大理岩的流纹）；
// 还有一只装着岩浆的耐火坩埚。
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { lathe, shell } from '@/lab-kit'

export type Stone = 'basalt' | 'granite' | 'sandstone' | 'limestone' | 'marble' | 'gneiss' | 'quartzite' | 'schist'
const KIND: Record<Stone, number> = { basalt: 0, granite: 1, sandstone: 2, limestone: 3, marble: 4, gneiss: 5, quartzite: 6, schist: 7 }

/** 一块敲下来的石头：球面被十几个平面削过，棱边圆一点，表面再有小起伏 */
const made = new Map<number, THREE.BufferGeometry>()
function chunk(seed: number) {
  const hit = made.get(seed); if (hit) return hit
  let s = seed * 7919 + 17; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647
  const g = mergeVertices(new THREE.IcosahedronGeometry(1, 20).deleteAttribute('uv').deleteAttribute('normal')), p = g.attributes.position, v = new THREE.Vector3()
  const cuts = Array.from({ length: 13 }, () => ({ n: new THREE.Vector3(rnd() - 0.5, (rnd() - 0.5) * 0.9, rnd() - 0.5).normalize(), d: 0.62 + rnd() * 0.22 }))
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); let r = 1
    for (const c of cuts) { const k = v.dot(c.n); if (k > 0.01) { const q = c.d / k, h = Math.max(0, Math.min(1, 0.5 + (r - q) / 0.12)); r = r * (1 - h) + q * h - 0.06 * h * (1 - h) } }
    r *= 1 + 0.018 * Math.sin(v.x * 11 + seed) * Math.sin(v.y * 13) + 0.012 * Math.sin(v.z * 23 + v.x * 9)
    p.setXYZ(i, v.x * r * 1.16, v.y * r * 0.84, v.z * r)
  }
  g.computeVertexNormals(); made.set(seed, g); return g
}
const GLSL = /* glsl */`
float q1(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z * 9.0 + p.x); }
float q3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); float n = 0.0;
  return mix(mix(mix(q1(i), q1(i + vec3(1, 0, 0)), f.x), mix(q1(i + vec3(0, 1, 0)), q1(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(q1(i + vec3(0, 0, 1)), q1(i + vec3(1, 0, 1)), f.x), mix(q1(i + vec3(0, 1, 1)), q1(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
float qf(vec3 p) { return 0.5 * q3(p) + 0.25 * q3(p * 2.03 + 7.0) + 0.125 * q3(p * 4.1 + 3.0) + 0.0625 * q3(p * 8.2); }
vec4 qc(vec3 p) { vec3 i = floor(p), f = fract(p); float d = 9.0, id = 0.0, d2 = 9.0; for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec3 o = vec3(x, y, z), c = vec3(q1(i + o), q1(i + o + 5.3), q1(i + o + 9.1)); float l = length(o + c - f); if (l < d) { d2 = d; d = l; id = q1(i + o + 2.7); } else if (l < d2) d2 = l; } return vec4(d, d2, id, 0.0); }
vec3 ql(float r, float g, float b) { return pow(vec3(r, g, b) / 255.0, vec3(2.2)); }
`
export function Specimen({ stone, seed = 1, scale = 1, glow = 0 }: { stone: Stone; seed?: number; scale?: number; glow?: number }) {
  const geo = useMemo(() => chunk(seed), [seed])
  const { mat, u } = useMemo(() => {
    const u = { uK: { value: KIND[stone] }, uG: { value: 0 } }, mat = new THREE.MeshStandardMaterial({ roughness: 0.85 })
    mat.onBeforeCompile = s => {
      Object.assign(s.uniforms, u)
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO = position;')
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vO; uniform int uK; uniform float uG;\n${GLSL}`)
        .replace('#include <color_fragment>', /* glsl */`
vec3 col; float bp = 0.0, rg = 0.88, big = qf(vO * 2.2), gr = q3(vO * 46.0);
if (uK == 0) { vec4 c = qc(vO * 6.5), c2 = qc(vO * 13.0 + 4.0); float hole = max(1.0 - smoothstep(0.2, 0.27, c.x) * 1.0, (1.0 - smoothstep(0.2, 0.28, c2.x)) * 0.9) ; hole *= step(0.35, q3(vO * 2.0 + 3.0) + 0.1); col = mix(ql(70.0, 68.0, 70.0), ql(92.0, 88.0, 86.0), big) * (0.85 + 0.3 * gr); col *= 1.0 - 0.72 * hole; bp = -hole * 0.05 + gr * 0.006; }
else if (uK == 1) { vec4 c = qc(vO * 7.5), c2 = qc(vO * 15.0 + 2.0); col = c.z < 0.42 ? ql(206.0, 152.0, 130.0) : c.z < 0.8 ? ql(222.0, 216.0, 206.0) : ql(186.0, 184.0, 182.0); if (c2.z > 0.78) col = ql(46.0, 43.0, 44.0); col *= 0.82 + 0.25 * smoothstep(0.0, 0.1, c.y - c.x) ; col *= 0.9 + 0.2 * gr; bp = c.z * 0.014; rg = mix(0.45, 0.85, step(0.4, c.z)); }
else if (uK == 2) { float l = vO.y * 1.0 + vO.x * 0.12 + 0.05 * sin(vO.x * 3.0 + vO.z * 2.0); float b = sin(l * 34.0 + 3.0 * big), b2 = sin(l * 11.0); col = mix(ql(172.0, 124.0, 78.0), ql(224.0, 188.0, 130.0), 0.5 + 0.3 * b + 0.25 * b2) * (0.82 + 0.36 * gr); bp = b * 0.007 + gr * 0.014; }
else if (uK == 3) { col = mix(ql(104.0, 104.0, 100.0), ql(142.0, 139.0, 130.0), big) * (0.94 + 0.12 * gr); bp = gr * 0.006;
  for (int i = 0; i < 9; i++) { float f = float(i); vec3 n = normalize(vec3(q1(vec3(f, 1.0, 2.0)) - 0.5, q1(vec3(f, 3.0, 2.0)) * 0.8 - 0.15, q1(vec3(f, 5.0, 1.0)) * 0.9 - 0.2)); vec3 t = normalize(cross(n, vec3(0.3, 1.0, 0.2))), w = cross(n, t); vec3 d = normalize(vO) - n; float rr = 0.28 + 0.1 * q1(vec3(f, 7.0, 7.0)); vec2 e = vec2(dot(d, t), dot(d, w)) / rr; float an = atan(e.x, e.y + 0.85), le = length(e * vec2(1.0, 1.12)); if (le < 1.0 && dot(normalize(vO), n) > 0.6) { float rib = sin(an * 30.0), gw = sin(length(e + vec2(0.0, 0.85)) * 17.0); float m = 1.0 - smoothstep(0.9, 1.0, le); col = mix(col, mix(ql(176.0, 160.0, 132.0), ql(238.0, 230.0, 212.0), 0.5 + 0.35 * rib + 0.15 * gw), m); bp += m * (0.02 + 0.008 * rib + (1.0 - le) * 0.03); col *= 1.0 - 0.45 * smoothstep(0.86, 0.95, le) * m; } } }
else if (uK == 5 || uK == 7) { float w = vO.y * 2.2 + vO.x * 0.7 + 0.7 * qf(vO * 1.7), b = sin(w * 15.0), b2 = sin(w * 37.0 + 4.0 * gr); vec4 c = qc(vO * vec3(5.0, 14.0, 5.0)); col = uK == 5 ? mix(ql(70.0, 66.0, 68.0), ql(212.0, 188.0, 172.0), smoothstep(-0.35, 0.4, b + 0.5 * (c.z - 0.5))) : mix(ql(62.0, 74.0, 66.0), ql(116.0, 128.0, 110.0), 0.5 + 0.35 * b2 + 0.2 * b); col *= 0.86 + 0.3 * gr; bp = b * 0.006 + gr * 0.008; rg = 0.6; }
else if (uK == 6) { col = mix(ql(206.0, 194.0, 182.0), ql(236.0, 230.0, 222.0), big) * (0.9 + 0.16 * gr); float v = abs(sin((vO.y * 2.0 + big * 2.0) * 3.0)); col *= 0.86 + 0.14 * smoothstep(0.0, 0.1, v); rg = 0.42; bp = gr * 0.006; }
else { float w = qf(vO * 1.6) * 3.2, v = abs(sin((vO.x * 1.4 + vO.y * 2.6 + w * 1.6) * 2.4)), v2 = abs(sin((vO.y * 3.1 - vO.z * 1.5 + w * 2.0) * 1.7 + 1.0)); col = mix(ql(150.0, 156.0, 164.0), ql(240.0, 238.0, 232.0), smoothstep(0.0, 0.32, v) * 0.8 + 0.2 * smoothstep(0.0, 0.14, v2)); col *= 0.95 + 0.08 * gr; rg = 0.38; bp = gr * 0.003; }
col = mix(col, ql(255.0, 130.0, 40.0), uG * 0.65);
diffuseColor.rgb = col * (uK == 4 || uK == 6 ? 0.72 : 0.92);`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rg;')
        .replace('#include <normal_fragment_maps>', '{ vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float dt = dot(sx, r1); normal = normalize(abs(dt) * normal - sign(dt) * (dFdx(bp) * r1 + dFdy(bp) * r2) * 3.2); }')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += ql(255.0, 96.0, 24.0) * uG * 0.9;')
    }
    mat.customProgramCacheKey = () => 'landform-stone'
    return { mat, u }
  }, [stone])
  const g = useRef(glow); g.current = glow
  useFrame(() => { u.uG.value += (g.current - u.uG.value) * 0.12; u.uK.value = KIND[stone] })
  return <mesh geometry={geo} material={mat} scale={scale} castShadow receiveShadow />
}

/** 坩埚里的岩浆：耐火黏土的厚壁坩埚，液面发亮，结着一块块暗色的壳 */
export function Crucible({ scale = 1 }: { scale?: number }) {
  const pot = useMemo(() => shell([[0, 0], [0.72, 0], [0.8, 0.08], [1.06, 1.25], [1.12, 1.32], [1.12, 1.42]], 0.13), []), band = useMemo(() => lathe([[0.97, 0.75], [1.02, 0.78], [1.05, 0.9], [1.0, 0.94]], { closed: true }), [])
  const mat = useMemo(() => new THREE.ShaderMaterial({ uniforms: { t: { value: 0 } }, vertexShader: 'varying vec2 v; void main(){ v = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: `varying vec2 v; uniform float t; ${GLSL} void main(){ vec3 p = vec3(v * 3.4, t * 0.12); p.xy += 0.5 * vec2(qf(p * 0.7), qf(p * 0.7 + 5.0)); vec4 c = qc(p); float e = smoothstep(0.03, 0.22, c.y - c.x); vec3 hot = mix(ql(255.0, 196.0, 84.0), ql(255.0, 104.0, 20.0), e), crust = ql(96.0, 26.0, 12.0); gl_FragColor = vec4(mix(hot * 1.5, crust * 1.6, e * smoothstep(0.3, 0.6, qf(p * 0.6 + 2.0) + 0.1)), 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` }), [])
  useFrame((_, dt) => { mat.uniforms.t.value += dt })
  return (
    <group scale={scale} position={[0, -0.8 * scale, 0.2]} rotation-x={0.42}>
      <mesh geometry={pot} castShadow receiveShadow><meshStandardMaterial color="#b9a183" roughness={0.95} /></mesh>
      <mesh geometry={band}><meshStandardMaterial color="#8f7a60" roughness={0.9} /></mesh>
      <mesh position={[0, 1.16, 0]} rotation-x={-Math.PI / 2} material={mat}><circleGeometry args={[0.92, 48]} /></mesh>
    </group>
  )
}
