// 地表形态的塑造 · 拓展课：别的外力留下的记号。风堆出沙丘、磨出蘑菇石；冰川刮出 U 形谷；水溶出溶洞。
import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { Control, Glass, LabButton, LabShell, LessonBlock, Segmented, type Task } from '@/components/lab/lab-shell'
import { lathe, useSlide, useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { fbm, noise } from './geo'
import { LESSONS, goLesson } from './lessons'
import { Ask } from './lesson3'
import { NARRATION } from './narration'
import { At, Tray, groundY, type V3 } from './props'
import Spot, { type ViewKey } from './stage'
import { DUNE, type Data } from './stations'
import { VOICE } from './voice'
import { useStation } from './world'

type Part = 'wind' | 'ice' | 'cave'
const PARTS: { value: Part; label: string }[] = [{ value: 'wind', label: '风' }, { value: 'ice', label: '冰' }, { value: 'cave', label: '溶洞' }]
const TASKS: Task[] = [
  { id: 'wind', text: '让风换个方向吹，再根据沙丘反推风向', note: '缓坡朝着来风的方向，陡坡背着风' },
  { id: 'ice', text: '让冰川流过再退去，比谷形，也比石块', note: '冰川谷是 U 形；冰碛物大小混杂、不分层' },
  { id: 'cave', text: '让雨水渗进石灰岩，再走进洞里看', note: '水溶出了洞；钟乳石往下长，石笋往上长' },
]

/** 风蚀蘑菇：靠近地面的沙最多，把下半截磨细了 */
function Mushroom({ at, s = 1 }: { at: V3; s?: number }) {
  const geo = useMemo(() => {
    const g = mergeVertices(lathe(new THREE.CatmullRomCurve3([[0.01, -0.6], [1.5, -0.6], [1.25, 0], [0.8, 0.7], [0.66, 1.5], [0.86, 2.3], [1.5, 2.85], [2.35, 3.2], [2.5, 3.8], [2.15, 4.4], [1.2, 4.75], [0.01, 4.85]].map(([r, y]) => new THREE.Vector3(r, y, 0)), false, 'centripetal').getSpacedPoints(110).map(v => [Math.max(0.005, v.x), v.y] as [number, number]), { segs: 120, crease: 180 })), p = g.attributes.position
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), k = 1 + 0.34 * noise(Math.cos(a) * 1.8 + 5, Math.sin(a) * 1.8 + y * 0.35) + 0.035 * Math.tanh(5 * Math.sin(y * 8 + 1.5 * noise(Math.cos(a) * 2, y))) + 0.12 * fbm(Math.cos(a) * 3 + y * 1.2, Math.sin(a) * 3 + y * 2.4, 4); p.setXYZ(i, x * k, y, z * k) }
    const n = p.count, c = new Float32Array(n * 3), a = new THREE.Color('#87573a'), b = new THREE.Color('#bd8d60'), t = new THREE.Color(); for (let i = 0; i < n; i++) { t.copy(a).lerp(b, 0.5 + 0.5 * Math.sin(p.getY(i) * 7 + noise(p.getX(i), p.getZ(i)) * 2)); c.set([t.r, t.g, t.b], i * 3) }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals(); return g
  }, [])
  return <mesh geometry={geo} position={at} scale={s} castShadow receiveShadow><meshStandardMaterial vertexColors roughness={0.95} /></mesh>
}
/** 贴着地面跑的沙：一道道短线。dir 1 往东吹，−1 往西吹 */
function Sand({ data, dir, on, w }: { data: Data; dir: 1 | -1; on: number; w: [number, number, number, number] }) {
  const N = 260, im = useMemo(() => { const m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.03, 0.05), new THREE.MeshBasicMaterial({ color: '#fff0cf', transparent: true, opacity: 0.7, depthWrite: false }), N); m.frustumCulled = false; return m }, []), o = useMemo(() => new THREE.Object3D(), []), st = useRef(Array.from({ length: N }, (_, i) => ({ x: -34 + (i * 0.618 % 1) * 68, z: -2 - (i * 0.381 % 1) * 36, h: 0.15 + (i * 0.27 % 1) * 1.1, v: 9 + (i * 0.73 % 1) * 7 })))
  useFrame((_, dt) => { st.current.forEach((p, i) => { p.x += dir * p.v * Math.min(dt, 0.05); if (p.x > 34) p.x -= 68; if (p.x < -34) p.x += 68; o.position.set(p.x, groundY(data, p.x, p.z, w) + p.h, p.z); o.scale.set(on * (0.8 + p.v * 0.07), on, on); o.updateMatrix(); im.setMatrixAt(i, o.matrix) }); im.instanceMatrix.needsUpdate = true })
  return <primitive object={im} visible={on > 0.01} />
}

const CV = { x: -1, y: -5.4, a: 25, b: 10.5, c: 12 }
const bowl = (x: number, z: number, up: number) => { const q = 1 - ((x - CV.x) / CV.a) ** 2 - (z / CV.c) ** 2; return CV.y + up * CV.b * 0.72 * Math.sqrt(Math.max(0.02, q)) }
/** 石壁：顶点颜色里是灯光，片元里再加流石的竖纹、石灰岩的层缝、小坑和水痕，用高度的变化算明暗 */
const WALL = new THREE.ShaderMaterial({
  side: THREE.BackSide, vertexColors: true, fog: true, uniforms: THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
  vertexShader: `varying vec3 vP, vC, vW; #include <fog_pars_vertex>
void main() { vP = position; vC = color; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); vW = mvPosition.xyz; gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`.replace('vW; #include', 'vW;\n#include'),
  fragmentShader: `varying vec3 vP, vC, vW;
#include <fog_pars_fragment>
float h3(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
float f3(vec3 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * n3(p); p = p * 2.07 + 11.3; a *= 0.5; } return s; }
void main() {
  vec3 p = vP; float warp = f3(p * 0.5), big = f3(p * 0.35 + 4.0);
  float drape = 1.0 - abs(2.0 * n3(vec3(p.x * 2.1 + warp * 2.0, p.y * 0.22, p.z * 2.1)) - 1.0), rib = 1.0 - abs(2.0 * n3(vec3(p.x * 5.5 + warp * 4.0, p.y * 0.5, p.z * 5.5)) - 1.0);   // 流石：水顺着墙往下淌，留下一道道竖棱
  float bed = fract(p.y * 0.55 + warp * 0.8), seam = smoothstep(0.0, 0.07, min(bed, 1.0 - bed)), pit = smoothstep(0.28, 0.5, n3(p * 3.2)), grit = f3(p * 7.0);
  float flow = smoothstep(0.42, 0.62, big), h = mix(0.06 * seam + 0.1 * pit + 0.12 * grit, 0.26 * drape * drape + 0.1 * rib + 0.04 * grit, flow);
  vec3 dx = dFdx(vW), dy = dFdy(vW), N = normalize(cross(dx, dy)), r1 = cross(dy, N), r2 = cross(N, dx); float det = dot(dx, r1); vec3 B = normalize(abs(det) * N - sign(det) * (dFdx(h) * r1 + dFdy(h) * r2) * 1.5);
  float lit = clamp(1.0 + 1.35 * (dot(B, normalize(vec3(0.35, 0.65, 0.6))) - dot(N, normalize(vec3(0.35, 0.65, 0.6)))), 0.35, 1.75);
  vec3 tint = mix(mix(vec3(0.62, 0.6, 0.57), vec3(0.92, 0.88, 0.8), grit), mix(vec3(0.86, 0.66, 0.44), vec3(1.16, 1.04, 0.84), drape), flow); tint *= mix(0.78, 1.0, mix(seam, 1.0, flow)); tint = mix(tint, vec3(0.5, 0.34, 0.2), 0.4 * smoothstep(0.62, 0.8, n3(vec3(p.x * 1.3, p.y * 0.12, p.z * 1.3) + 8.0)));
  vec3 c = vC * tint * lit; c += vC * 0.5 * flow * pow(max(0.0, dot(reflect(normalize(vW), B), normalize(vec3(0.3, 0.7, 0.6)))), 18.0);
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`,
})
/** 溶洞里面：凹凸不平的石壁、钟乳石、石笋、石柱、一汪水 */
function Cave({ grow }: { grow: number }) {
  const room = useMemo(() => {
    const g = mergeVertices(new THREE.IcosahedronGeometry(1, 26).deleteAttribute('uv').deleteAttribute('normal')), p = g.attributes.position, c = new Float32Array(p.count * 3), uv = new Float32Array(p.count * 2), idx = g.index!.array, keep: number[] = [], a = new THREE.Color('#7a6a55'), b = new THREE.Color('#e0cfae')
    for (let i = 0; i < idx.length; i += 3) if (Math.min(p.getZ(idx[i]), p.getZ(idx[i + 1]), p.getZ(idx[i + 2])) < 0.02) keep.push(idx[i], idx[i + 1], idx[i + 2])
    g.setIndex(keep); const t = new THREE.Color()
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = fbm(x * 4 + 3, y * 3 + z * 3, 4), dr = Math.abs(noise(x * 9 + z * 7, y * 1.1)), k = 1 + 0.16 * n - 0.05 * dr; p.setXYZ(i, CV.x + x * CV.a * k, CV.y + y * CV.b * (y < 0 ? 0.74 : 0.8) * k, Math.min(-0.06, z * CV.c * k)); uv.set([(CV.x + x * CV.a) * 0.09, (y * CV.b + z * 9) * 0.09], i * 2); t.copy(a).lerp(b, Math.min(1, Math.max(0, 0.5 + n * 1.2 - dr * 0.4))); c.set([t.r, t.g, t.b], i * 3) }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.computeVertexNormals()
    // 洞里的灯光直接算进顶点颜色：临时加灯会让整片地形的着色器重新编译，画面会卡一下
    const nr = g.attributes.normal, lamps: [number, number, number, number, number, number, number][] = [[-9, -4, -4, 1.0, 0.68, 0.4, 130], [5, -6, -3.6, 0.42, 0.72, 0.8, 80], [-1, -1.5, -7, 1.0, 0.8, 0.58, 110]], v = new THREE.Vector3()
    for (let i = 0; i < p.count; i++) { let r = 0.3, gg = 0.26, bb = 0.22; for (const [x, y, z, lr, lg, lb, pw] of lamps) { v.set(x - p.getX(i), y - p.getY(i), z - p.getZ(i)); const dd = v.lengthSq() + 3, k = pw * Math.max(0.08, -v.normalize().dot(new THREE.Vector3(nr.getX(i), nr.getY(i), nr.getZ(i)))) / dd; r += lr * k; gg += lg * k; bb += lb * k } c[i * 3] *= r; c[i * 3 + 1] *= gg; c[i * 3 + 2] *= bb }
    return g
  }, [])
  const drip = useMemo(() => {
    const g = mergeVertices(lathe([[0, -1], [0.05, -0.98], [0.1, -0.8], [0.17, -0.55], [0.26, -0.3], [0.42, -0.1], [0.66, 0.06], [0.7, 0.16]], { segs: 28, crease: 180 })), p = g.attributes.position
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), k = 1 + 0.12 * Math.sin(a * 5 + y * 3) + 0.09 * Math.sin(y * 24); p.setXYZ(i, x * k, y, z * k) } g.computeVertexNormals(); return g
  }, [])
  const { top, bot } = useMemo(() => {
    const m = new THREE.MeshPhysicalMaterial({ color: '#c9b28c', roughness: 0.42, clearcoat: 0.45, clearcoatRoughness: 0.3 }), n = 64, top = new THREE.InstancedMesh(drip, m, n), bot = new THREE.InstancedMesh(drip, m, n); top.castShadow = bot.castShadow = true; top.frustumCulled = bot.frustumCulled = false; return { top, bot }
  }, [drip])
  useEffect(() => {
    const o = new THREE.Object3D()
    for (let i = 0; i < 64; i++) {
      const x = -13 + ((i * 0.618) % 1) * 19, z = -2 - ((i * 0.377) % 1) * 8, s = 0.45 + ((i * 0.271) % 1) * 1.15, big = i % 9 === 0 ? 1.55 : 1, yt = bowl(x, z, 1) + 0.5, yb = bowl(x, z, -1) - 0.5, gap = yt - yb, L = Math.min(gap * (i % 13 === 0 ? 0.56 : 0.38), s * 2.9 * big) * grow
      o.rotation.set(0, i, 0); o.position.set(x, yt, z); o.scale.set(s * 1.15 * big * Math.sqrt(grow + 0.001), L + 0.001, s * 1.15 * big * Math.sqrt(grow + 0.001)); o.updateMatrix(); top.setMatrixAt(i, o.matrix)
      const Lb = Math.min(gap * (i % 13 === 0 ? 0.56 : 0.3), L * 0.75); o.rotation.set(Math.PI, i, 0); o.position.set(x, yb, z); o.scale.set(s * 1.5 * big * Math.sqrt(grow + 0.001), (i % 3 === 2 ? 0.3 : 1) * Lb + 0.001, s * 1.5 * big * Math.sqrt(grow + 0.001)); o.updateMatrix(); bot.setMatrixAt(i, o.matrix)
    }
    top.instanceMatrix.needsUpdate = bot.instanceMatrix.needsUpdate = true
  }, [grow, top, bot])
  return (
    <group>
      <mesh geometry={room} material={WALL} />
      <primitive object={top} /><primitive object={bot} />
      <mesh position={[2.5, CV.y - 5.3, -5.5]} rotation-x={-Math.PI / 2} scale={[1.2, 0.7, 1]}><circleGeometry args={[4.6, 40]} /><meshPhysicalMaterial color="#1f5a62" roughness={0.04} transparent opacity={0.85} /></mesh>
    </group>
  )
}
/** 顺着裂缝往下渗的雨水 */
function Seep({ on }: { on: boolean }) {
  const ref = useRef<THREE.Group>(null)
  useFrame(({ clock }) => { ref.current?.children.forEach((c, i) => { const t = (clock.elapsedTime * 0.22 + i / 12) % 1, y = 15.5 - t * 16; c.position.set(1 - 1.3 * Math.sin(y * 0.45) - 0.1, y, 0.12) }) })
  return <group ref={ref} visible={on}>{Array.from({ length: 12 }, (_, i) => <mesh key={i}><sphereGeometry args={[0.17, 14, 10]} /><meshStandardMaterial color="#bfe9f8" emissive="#58b6d6" emissiveIntensity={0.7} roughness={0.1} /></mesh>)}</group>
}

export default function LessonX() {
  const [part, setPart] = useState<Part>('wind')
  const [wind, setWind] = useState<'w' | 'e'>('w')
  const [blown, setBlown] = useState<('w' | 'e')[]>([])
  const [ice, setIce] = useState<0 | 1 | 2>(0)
  const [till, setTill] = useState(false)
  const [rain, setRain] = useState(false)
  const [inside, setInside] = useState(false)
  const [say, setSay] = useState<string | null>(null)
  const e = useSlide(wind === 'e' ? 1 : 0, 0.3), i1 = useSlide(ice >= 1 ? 1 : 0, 0.28), i2 = useSlide(ice >= 2 ? 1 : 0, 0.28), open = useSlide(rain ? 1 : 0, 0.2), grow = useSlide(rain && open === 1 ? 1 : 0, 0.3)
  const [gust, setGust] = useState(false)
  const T = useTasks('gewu:landform:x', TASKS)
  useEffect(() => { if (!gust) return; const t = setTimeout(() => setGust(false), 4200); return () => clearTimeout(t) }, [gust, wind])
  useEffect(() => { if (!say) return; const t = setTimeout(() => setSay(null), 4200); return () => clearTimeout(t) }, [say])
  useEffect(() => { if (!inside) return; const t = setTimeout(() => T.check(id => id === 'cave'), 3200); return () => clearTimeout(t) }, [inside])   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!till) return; const t = setTimeout(() => T.check(id => id === 'ice'), 2200); return () => clearTimeout(t) }, [till])   // eslint-disable-line react-hooks/exhaustive-deps
  const blow = (d: 'w' | 'e') => { setWind(d); setGust(true); setSay(null); setBlown(b => b.includes(d) ? b : [...b, d]) }
  const guess = (d: 'w' | 'e') => { if (d === 'w') { setSay(null); T.check(id => id === 'wind') } else setSay('缓坡是迎风坡：沙子顺着缓坡被吹上去，翻过沙脊落在陡坡') }
  const resetAll = () => { setPart('wind'); setWind('w'); setBlown([]); setGust(false); setIce(0); setTill(false); setRain(false); setInside(false); setSay(null); T.reset() }
  const task = T.current, both = blown.length === 2
  const { hint, next }: { hint: string; next: 'w' | 'e' | 'guess' | 'ice' | 'melt' | 'till' | 'rain' | 'in' | 'part' | null } = (() => {
    if (!task) return { hint: '都做完了。风、冰、水，都会留下自己的记号。', next: null }
    if (say) return { hint: say, next: 'guess' }
    if (gust) return { hint: wind === 'w' ? '西风吹着沙子往东跑…' : '东风把沙丘慢慢翻了个面…', next: null }
    if (task.id === 'wind') return part !== 'wind' ? { hint: '换到“风”', next: 'part' } : !blown.includes('w') ? { hint: '沙丘两面不一样。先让西风吹一阵', next: 'w' } : !both ? { hint: '缓坡朝西，陡坡朝东。换东风再吹一阵', next: 'e' } : { hint: '反过来想：如果看到一座沙丘西坡缓、东坡陡，常吹什么风？', next: 'guess' }
    if (task.id === 'ice') {
      if (part !== 'ice') return { hint: '换到“冰”', next: 'part' }
      if (ice === 1 && i1 < 1) return { hint: '雪越积越厚，压成冰，冰川顺着山谷往下流…', next: null }
      if (ice === 2 && i2 < 1) return { hint: '天气变暖，冰川往后退…', next: null }
      return ice === 0 ? { hint: '这是流水切出的 V 形谷。让冰川流过去', next: 'ice' } : ice === 1 ? { hint: '冰川填满了山谷，底下的石头在刮谷底。让它退去', next: 'melt' } : till ? { hint: '两盘石块放在一起比一比…', next: null } : { hint: '谷底变得又宽又平。再把冰碛物和河流沉积物比一比', next: 'till' }
    }
    if (part !== 'cave') return { hint: '换到“溶洞”', next: 'part' }
    if (rain && grow < 1) return { hint: open < 1 ? '雨水顺着裂缝往下渗，把石灰岩一点点溶走…' : '水滴里的碳酸钙沉淀出来，石头在往下长、往上长…', next: null }
    return !rain ? { hint: '石灰岩里有细细的裂缝。让雨水渗进去，过上很长时间', next: 'rain' } : inside ? { hint: '走进洞里…', next: null } : { hint: '洞溶出来了。走进去看看', next: 'in' }
  })()
  const busy = gust || (ice === 1 && i1 < 1) || (ice === 2 && i2 < 1) || (rain && grow < 1)
  const des = useStation('desert'), gl = useStation('ice')
  const view: ViewKey = part === 'wind' ? 'desert' : part === 'ice' ? 'ice' : inside ? 'caveIn' : 'cave', dw: [number, number, number, number] = [1 - e, e, 0, 0], iw: [number, number, number, number] = [1 - i1, i1 * (1 - i2), i1 * i2, 0]
  const show = (b: boolean) => ({ opacity: b ? 1 : 0 }), tag = 'scene-tag -translate-y-full transition-opacity', calm = part === 'wind' && blown.length > 0 && !gust
  const labels: Label[] = part === 'wind' ? [
    { id: 'l', at: [DUNE.x - 11, 4.6, DUNE.z], ax: 0.5, className: tag, style: show(calm), children: wind === 'w' ? '缓坡 · 迎风' : '陡坡 · 背风' }, { id: 'r', at: [DUNE.x + 10, 4.6, DUNE.z], ax: 0.5, className: tag, style: show(calm), children: wind === 'w' ? '陡坡 · 背风' : '缓坡 · 迎风' },
    { id: 'm', at: [-15, 7, -5], ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '风蚀蘑菇' }, { id: 'wd', at: [0, 12, -20], ax: 0.5, className: 'scene-tag key', style: show(gust), children: wind === 'w' ? '西风 →' : '← 东风' },
  ] : part === 'ice' ? [
    { id: 'v', at: [0, 3.2, 0.4], ax: 0.5, className: tag, style: show(ice === 0), children: 'V 形谷' }, { id: 'u', at: [0, 3.6, 0.4], ax: 0.5, className: 'scene-tag key -translate-y-full transition-opacity', style: show(ice === 2 && i2 === 1 && !till), children: 'U 形谷' }, { id: 'g', at: [1, 12.6, -34], ax: 0.5, className: tag, style: show(ice === 1 && i1 === 1), children: '冰川' },
    { id: 't1', at: [-11.5, 5.6, 3.6], ax: 0.5, className: 'scene-tag key -translate-y-full transition-opacity', style: show(till), children: '冰碛物：大小混杂' }, { id: 't2', at: [14, 5.6, 3.6], ax: 0.5, className: tag, style: show(till), children: '河流沉积物：大小均匀' },
  ] : [
    { id: 'c', at: [1, 13, 0.4], ax: 0, name: true, className: 'scene-name', children: '石灰岩' }, { id: 'k', at: [1.8, 7, 0.4], ax: 0, className: 'scene-tag -translate-y-1/2 transition-opacity', style: show(!inside && rain && open < 1), children: '石灰岩 + 水 + 二氧化碳 → 能溶于水的物质' }, { id: 'h', at: [-1, -13, 0.4], ax: 0.5, className: 'scene-tag key transition-opacity', style: show(!inside && grow === 1), children: '溶洞' },
    { id: 's1', at: [-5, -2.6, -2], ax: 0.5, className: 'scene-tag transition-opacity', style: show(inside), children: '石钟乳：往下长' }, { id: 's2', at: [3, -8.6, -2], ax: 0.5, className: 'scene-tag transition-opacity', style: show(inside), children: '石笋：往上长' },
  ]
  return (
    <LabShell title="地表形态的塑造" lessons={LESSONS} current="x" narration={voiced(NARRATION['x'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel={{ wind: '风', ice: '冰川', cave: '雨水' }[part]}
      stage={<Spot at={view} labels={labels} look={{ desert: { w: dw }, ice: { w: iw, ws: i1 < 0.5 ? [1, 0, 0, 0] : i2 < 0.5 ? [0, 1, 0, 0] : [0, 0, 1, 0] }, karst: { p: [open, rain ? 1 : 0.15, 0, 0] } }}>
        {des && <At kind="desert"><Mushroom at={[-15, groundY(des, -15, -5, dw), -5]} s={1.15} /><Mushroom at={[19.5, groundY(des, 19.5, -9, dw) - 0.2, -9]} s={0.75} /><Sand data={des} dir={wind === 'w' ? 1 : -1} on={gust ? 1 : 0.18} w={dw} /></At>}
        {gl && till && <At kind="ice">{[-11.5, 14].map((x, i) => <group key={x}><Tray at={[x, 2, 4]} d={i ? 4 : 12} mixed={!i} s={1.6} /><mesh position={[x, 1.86, 4]} castShadow receiveShadow><boxGeometry args={[7.6, 0.28, 7.4]} /><meshStandardMaterial color="#8a6a45" roughness={0.85} /></mesh></group>)}</At>}
        <At kind="karst">{open > 0.02 && <Cave grow={grow} />}<Seep on={rain && open < 1} /></At>
      </Spot>}
      lesson={<LessonBlock no="拓展" title="风 · 冰 · 溶洞" concept="风、冰、水，各留各的记号" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p><b className="text-white">风：</b>沙子顺着迎风坡往上爬，翻过沙脊落在背风坡，所以迎风坡缓、背风坡陡。贴近地面的沙最多，把岩石下部磨细，成了风蚀蘑菇。</p>
          <p className="mt-2"><b className="text-white">冰：</b>冰川又厚又重，带着石块刮谷底和两壁，V 形谷变成 U 形谷。冰一化，石块原地放下，大小混杂、不分层。</p>
          <p className="mt-2"><b className="text-white">溶洞：</b>含二氧化碳的水能溶解石灰岩，裂缝扩大成洞；水滴里的碳酸钙再沉淀出来，长成石钟乳和石笋。</p>
        </>} />}
      finale={T.finale && <><p className="text-[17px] leading-snug font-bold">沙丘的缓坡朝着来风；冰川刮出 U 形谷；水把石灰岩溶成洞</p><p className="mt-1 text-[14px] text-white/70">看地形的样子，就能猜出是哪一种外力留下的。</p></>}
      panel={
        <Glass className="px-4 py-4">
          <h2 className="text-[12.5px] text-white/55">{{ wind: '沙丘的剖面（从南边看）', ice: '山谷的横剖面', cave: '洞是怎样来的' }[part]}</h2>
          {part === 'wind' && <svg viewBox="0 0 280 110" className="mt-2 w-full"><g style={{ transform: `scaleX(${1 - 2 * e})`, transformOrigin: '140px 0' }}><path d="M10 92 C90 88 150 60 186 26 L232 92 Z" fill="#d8b078" /><path d="M10 92 C90 88 150 60 186 26 L232 92" fill="none" stroke="#fff0cf" strokeWidth="2" /></g><path d={wind === 'w' ? 'M20 22 L70 22 M62 15 L72 22 L62 29' : 'M260 22 L210 22 M218 15 L208 22 L218 29'} fill="none" stroke="#ffe9a8" strokeWidth="2.6" /><text x="10" y="107" fontSize="12" fill="rgb(255 255 255 / 0.55)">西</text><text x="262" y="107" fontSize="12" fill="rgb(255 255 255 / 0.55)">东</text></svg>}
          {part === 'ice' && <svg viewBox="0 0 280 120" className="mt-2 w-full"><path d="M20 14 L140 104 L260 14" fill="none" stroke={ice === 0 ? '#ffe14a' : 'rgb(255 255 255 / 0.35)'} strokeWidth="2.4" strokeDasharray={ice ? '5 5' : undefined} />{ice === 1 && <path d="M46 34 Q140 24 234 34 L206 92 Q140 112 74 92 Z" fill="#bfe2f2" opacity={0.85 * i1} />}{ice > 0 && <path d="M20 14 L44 30 C56 74 66 102 96 104 L184 104 C214 102 224 74 236 30 L260 14" fill="none" stroke="#ffe14a" strokeWidth="2.6" opacity={ice === 2 ? 1 : 0.5} />}<text x="140" y={ice ? 98 : 74} textAnchor="middle" fontSize="13" fill="rgb(255 255 255 / 0.75)">{ice === 0 ? 'V 形' : ice === 2 ? 'U 形' : ''}</text></svg>}
          {part === 'cave' && <ol className="mt-2 flex flex-col gap-2 text-[14px] leading-snug">{[['雨水溶进二氧化碳，顺着裂缝往下渗', rain], ['石灰岩被一点点溶走，裂缝变成洞', open === 1], ['水滴里的碳酸钙沉淀，长出石钟乳和石笋', grow === 1]].map(([t, ok], i) => <li key={i} className={`rounded-xl px-3 py-2.5 ${ok ? 'bg-[#35c7b3]/22' : 'bg-white/8 text-white/55'}`}>{t}</li>)}</ol>}
          {part === 'wind' && <div className="mt-3 grid grid-cols-2 gap-2 text-center text-[14px]"><div className="rounded-xl bg-white/8 py-2.5"><div className="text-[12px] text-white/55">西坡</div><b>{e < 0.5 ? '缓' : '陡'}</b></div><div className="rounded-xl bg-white/8 py-2.5"><div className="text-[12px] text-white/55">东坡</div><b>{e < 0.5 ? '陡' : '缓'}</b></div></div>}
          {part === 'wind' && both && !gust && !T.done.wind && <Ask q="西坡缓、东坡陡，这里常吹什么风？" a="西风" b="东风" good="a" pulse={next === 'guess'} onA={() => guess('w')} onB={() => guess('e')} />}
          {part === 'ice' && <p className="mt-2 text-[13.5px] leading-snug text-white/65">{['流水往下切，谷底尖', '冰川填满山谷，整个谷底和两壁一起刮', '谷底宽平，两壁陡直；石块留在原地'][ice]}</p>}
        </Glass>
      }
      actions={part === 'wind' ? <>
        <LabButton primary={next === 'w'} pulse={next === 'w'} onClick={() => blow('w')} disabled={gust}>吹西风</LabButton>
        <LabButton primary={next === 'e'} pulse={next === 'e'} onClick={() => blow('e')} disabled={gust}>吹东风</LabButton>
      </> : part === 'ice' ? <>
        <LabButton primary={next === 'ice' || next === 'melt'} pulse={next === 'ice' || next === 'melt'} onClick={() => setIce(k => k === 0 ? 1 : 2)} disabled={busy || ice === 2}>{ice === 0 ? '冰川流过' : '冰川退去'}</LabButton>
        <LabButton primary={next === 'till'} pulse={next === 'till'} onClick={() => setTill(true)} disabled={ice < 2 || i2 < 1 || till}>比一比石块</LabButton>
      </> : <>
        <LabButton primary={next === 'rain'} pulse={next === 'rain'} onClick={() => setRain(true)} disabled={rain}>让雨水渗进去</LabButton>
        <LabButton primary={next === 'in'} pulse={next === 'in'} onClick={() => setInside(k => !k)} disabled={grow < 1}>{inside ? '出来' : '走进洞里'}</LabButton>
      </>}
      extras={<Control label="实验"><Segmented label="实验" pulse={next === 'part'} want={next === 'part' ? task!.id as Part : null} value={part} onChange={p => { setPart(p as Part); setSay(null) }} disabled={busy} options={PARTS} /></Control>}
    />
  )
}
