// 免疫调节 · 疫苗接种门诊（第 6 课、拓展课）：真实尺度，1 个单位 = 10 cm。离微观世界很远，镜头从那边拉出来飞到这里。
// 诊桌上是托盘、疫苗瓶、利器盒、接种本；桌边圆凳上坐着接种者；靠墙是疫苗冷藏柜和一张台面，台面上是人群模型的底板和抗原检测卡。
// 会动的东西（注射器、瓶里的药液、人偶、检测卡上的线）由各课自己画。
import { useMemo } from 'react'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { Led, Metal, disc, lathe, shell, type RY } from '@/lab-kit'
import { useJob } from './job'
import type { V3 } from './kit'
import { ellipsoid, lin, mix3, roundCone, smin, sstep, surfaceNetsGen } from './sdf'

/** 门诊在哪（x）；桌面、台面的高度 */
export const CX = 600, DESK_Y = 7.72, TOP_Y = 8.6
/** 托盘、三支疫苗瓶、注射器平时放的地方、接种者上臂的进针处、人群模型的底板、检测卡 */
export const TRAY: V3 = [CX - 1.7, DESK_Y, 3.1]
export const VIALS: V3[] = [[CX - 2.75, DESK_Y + 0.06, 2.55], [CX - 2.25, DESK_Y + 0.06, 2.55], [CX - 1.75, DESK_Y + 0.06, 2.55]]
export const REST: V3 = [CX - 1.5, DESK_Y + 0.2, 3.7]
export const ARM: V3 = [CX + 2.2, 9.35, 1.7]
export const BOARD: V3 = [CX - 27, TOP_Y, -19.6]
export const CARD: V3 = [CX - 18.6, TOP_Y, -18.4]
const PERSON: V3 = [CX + 5, 0, 1.6]

// ---------- 贴图 ----------
function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat?: [number, number]) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat) }
  return t
}
/** 地砖：浅灰的方砖，深一点的砖缝 */
const tiles = () => canvasTex(256, 256, g => {
  g.fillStyle = '#c9cdcc'; g.fillRect(0, 0, 256, 256)
  let s = 5; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 1400; i++) { g.fillStyle = `rgba(${rnd() > 0.5 ? '255,255,255' : '90,96,98'},${0.04 + rnd() * 0.06})`; g.fillRect(rnd() * 256, rnd() * 256, 2 + rnd() * 5, 2 + rnd() * 5) }
  g.strokeStyle = '#8f9696'; g.lineWidth = 3; g.strokeRect(0, 0, 256, 256)
}, [18, 15])
/** 木纹：一条条深浅不一的细线 */
const wood = () => canvasTex(512, 256, g => {
  g.fillStyle = '#c9a377'; g.fillRect(0, 0, 512, 256)
  let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 260; i++) { const y = rnd() * 256; g.strokeStyle = `rgba(${rnd() > 0.5 ? '120,84,48' : '232,202,160'},${0.1 + rnd() * 0.22})`; g.lineWidth = 0.6 + rnd() * 1.8; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(170, y + (rnd() - 0.5) * 9, 340, y + (rnd() - 0.5) * 9, 512, y + (rnd() - 0.5) * 5); g.stroke() }
})

// ---------- 接种者 ----------
type Part = 'skin' | 'shirt' | 'pants' | 'shoe' | 'head' | 'hair' | 'cuff'
/** 接种者由几十个圆滑的形体拼成：k 是和前面已拼好的部分接得多圆（小的接缝清楚，比如耳朵、袖口） */
type Prim = { d: (x: number, y: number, z: number) => number; part: Part; k?: number }
const PRIMS: Prim[] = [
  { part: 'pants', d: (x, y, z) => ellipsoid(x, y, z, [0, 5.5, 0], [1.8, 1.1, 1.35]) },
  // 躯干：腰细一点，胸廓宽一点，前后扁
  { part: 'shirt', d: (x, y, z) => roundCone(x, y, z * 1.5, [0, 6.0, 0], [0, 8.7, 0.05], 1.55, 1.85) },
  { part: 'shirt', d: (x, y, z) => roundCone(x, y, z * 1.25, [-1.55, 9.95, 0], [1.55, 9.95, 0], 0.72, 0.72) },
  { part: 'skin', d: (x, y, z) => roundCone(x, y, z, [0, 10.4, 0.05], [0, 11.55, 0.12], 0.46, 0.44), k: 0.3 },
  // 头：脑颅、面部、下巴，加鼻子、两只耳朵
  { part: 'head', d: (x, y, z) => ellipsoid(x, y, z, [0, 12.78, 0.02], [0.9, 1.02, 1.02]), k: 0.35 },
  { part: 'head', d: (x, y, z) => ellipsoid(x, y, z, [0, 12.18, 0.3], [0.7, 0.72, 0.78]), k: 0.4 },
  { part: 'head', d: (x, y, z) => ellipsoid(x, y, z, [0, 12.42, 1.02], [0.12, 0.2, 0.16]), k: 0.12 },
  { part: 'skin', d: (x, y, z) => ellipsoid(x, y, z, [-0.9, 12.55, 0.05], [0.12, 0.24, 0.17]), k: 0.08 },
  { part: 'skin', d: (x, y, z) => ellipsoid(x, y, z, [0.9, 12.55, 0.05], [0.12, 0.24, 0.17]), k: 0.08 },
  // 头发：贴着头顶和后脑多出一层
  { part: 'hair', d: (x, y, z) => ellipsoid(x, y, z, [0, 13.02, -0.1], [0.95, 0.9, 1.02]), k: 0.1 },
  // 上臂：右臂袖子卷到肩头，露出三角肌（打针的地方）；左臂是短袖
  { part: 'skin', d: (x, y, z) => roundCone(x, y, z, [-2.15, 9.95, 0], [-2.42, 7.25, 0.2], 0.6, 0.48), k: 0.25 },
  { part: 'skin', d: (x, y, z) => roundCone(x, y, z, [2.15, 9.95, 0], [2.42, 7.25, 0.2], 0.6, 0.48), k: 0.25 },
  { part: 'cuff', d: (x, y, z) => roundCone(x, y, z, [-2.0, 10.25, 0], [-2.1, 10.0, 0.02], 0.68, 0.66), k: 0.08 },
  { part: 'shirt', d: (x, y, z) => roundCone(x, y, z, [2.05, 9.95, 0], [2.32, 8.8, 0.12], 0.68, 0.64), k: 0.12 },
  // 前臂、手：搭在大腿上
  { part: 'skin', d: (x, y, z) => roundCone(x, y, z, [-2.42, 7.25, 0.2], [-1.4, 6.55, 2.95], 0.45, 0.33), k: 0.3 },
  { part: 'skin', d: (x, y, z) => roundCone(x, y, z, [2.42, 7.25, 0.2], [1.4, 6.55, 2.95], 0.45, 0.33), k: 0.3 },
  { part: 'skin', d: (x, y, z) => ellipsoid(x, y, z, [-1.18, 6.45, 3.42], [0.38, 0.17, 0.52], 0.15), k: 0.2 },
  { part: 'skin', d: (x, y, z) => ellipsoid(x, y, z, [1.18, 6.45, 3.42], [0.38, 0.17, 0.52], -0.15), k: 0.2 },
  { part: 'skin', d: (x, y, z) => roundCone(x, y, z, [-1.5, 6.5, 3.2], [-1.62, 6.42, 3.62], 0.1, 0.085), k: 0.1 },
  { part: 'skin', d: (x, y, z) => roundCone(x, y, z, [1.5, 6.5, 3.2], [1.62, 6.42, 3.62], 0.1, 0.085), k: 0.1 },
  // 大腿、小腿、鞋
  { part: 'pants', d: (x, y, z) => roundCone(x, y, z, [-0.95, 5.35, 0.3], [-1.05, 5.4, 4.3], 0.95, 0.74) },
  { part: 'pants', d: (x, y, z) => roundCone(x, y, z, [0.95, 5.35, 0.3], [1.05, 5.4, 4.3], 0.95, 0.74) },
  { part: 'pants', d: (x, y, z) => roundCone(x, y, z, [-1.05, 5.3, 4.4], [-1.05, 1.0, 4.7], 0.66, 0.45) },
  { part: 'pants', d: (x, y, z) => roundCone(x, y, z, [1.05, 5.3, 4.4], [1.05, 1.0, 4.7], 0.66, 0.45) },
  { part: 'shoe', d: (x, y, z) => roundCone(x, y, z, [-1.05, 0.42, 4.75], [-1.05, 0.36, 5.9], 0.46, 0.36), k: 0.15 },
  { part: 'shoe', d: (x, y, z) => roundCone(x, y, z, [1.05, 0.42, 4.75], [1.05, 0.36, 5.9], 0.46, 0.36), k: 0.15 },
]
const personSdf = (x: number, y: number, z: number) => { let d = PRIMS[0].d(x, y, z); for (let i = 1; i < PRIMS.length; i++) d = smin(d, PRIMS[i].d(x, y, z), PRIMS[i].k ?? 0.42); return d }
const C = { skin: lin('#dba98a'), shirt: lin('#3d8c98'), cuff: lin('#347b86'), pants: lin('#39414e'), shoe: lin('#e9e7e1'), hair: lin('#1f1916'), mask: lin('#b9dcea'), lip: lin('#c98d7a') }
/** 这一点算身上的哪一块：各部件按远近加权，交界处是一小段渐变，不是锯齿。脸上戴着口罩 */
function personColor(p: V3): V3 {
  let bd = Infinity
  for (const q of PRIMS) bd = Math.min(bd, q.d(p[0], p[1], p[2]))
  const out: V3 = [0, 0, 0]; let sum = 0
  for (const q of PRIMS) {
    const w = Math.exp(-(q.d(p[0], p[1], p[2]) - bd) / 0.05); if (w < 1e-3) continue
    let c = C[q.part === 'head' ? 'skin' : q.part]
    if (q.part === 'head') {
      // 口罩：盖住鼻子以下的脸，两边到耳朵前面
      const m = sstep(0.25, 0.42, p[2]) * sstep(11.62, 11.74, p[1]) * (1 - sstep(12.5, 12.6, p[1]))
      c = mix3(c, C.mask, m)
      // 发际线：额头上沿往后、鬓角往下
      c = mix3(c, C.hair, sstep(-0.05, 0.05, p[1] - 13.15 + 0.55 * Math.max(0, 0.9 - p[2]) + 0.25 * Math.abs(p[0])) * (1 - m))
    }
    out[0] += c[0] * w; out[1] += c[1] * w; out[2] += c[2] * w; sum += w
  }
  return [out[0] / sum, out[1] / sum, out[2] / sum]
}
function* genPerson() { return yield* surfaceNetsGen(personSdf, [[-3.6, -0.2, -2.4], [3.6, 14.4, 7]], 0.085, personColor) }
function Person() {
  const g = useJob('person', genPerson)
  const stool = useMemo(() => ({ seat: disc(1.9, 0.5, { chamfer: 0.16 }), post: new THREE.CylinderGeometry(0.22, 0.22, 3.6, 16), base: lathe([[0, 0], [2.0, 0], [2.0, 0.12], [0.5, 0.42], [0.3, 0.42], [0, 0.42]] as RY[]) }), [])
  return <group position={PERSON}>
    {g && <mesh geometry={g} castShadow receiveShadow><meshStandardMaterial vertexColors roughness={0.72} /></mesh>}
    {/* 眼睛和眉毛 */}
    {[-0.32, 0.32].map(x => <group key={x}>
      <mesh position={[x, 12.74, 0.93]} scale={[1, 0.7, 0.55]}><sphereGeometry args={[0.1, 14, 10]} /><meshStandardMaterial color="#f2efe9" roughness={0.3} /></mesh>
      <mesh position={[x, 12.74, 0.985]} scale={[1, 1, 0.5]}><sphereGeometry args={[0.058, 12, 9]} /><meshStandardMaterial color="#2a1c14" roughness={0.2} /></mesh>
      <mesh position={[x * 1.04, 12.95, 0.93]} rotation-z={x > 0 ? -0.12 : 0.12} scale={[1, 0.28, 0.4]}><sphereGeometry args={[0.18, 12, 8]} /><meshStandardMaterial color="#1f1916" roughness={0.8} /></mesh>
    </group>)}
    <mesh geometry={stool.seat} position={[0, 4.0, 0.3]} castShadow><meshStandardMaterial color="#24282d" roughness={0.6} /></mesh>
    <mesh geometry={stool.post} position={[0, 2.2, 0.3]}><Metal kind="chrome" /></mesh>
    <mesh geometry={stool.base} position={[0, 0, 0.3]} castShadow receiveShadow><Metal kind="stainless" grain="brushed" /></mesh>
  </group>
}

// ---------- 疫苗瓶、托盘等小件 ----------
/** 西林瓶的外形（玻璃，有壁厚）：瓶身、瓶肩、瓶颈、瓶口的卷边 */
export const VIAL_H = 0.5
export const vialGlass = () => shell([[0, 0], [0.105, 0], [0.12, 0.015], [0.12, 0.3], [0.1, 0.36], [0.062, 0.39], [0.062, 0.43], [0.08, 0.44], [0.08, 0.47]] as RY[], 0.012, { segs: 28 })
function Vial({ at }: { at: V3 }) {
  const g = useMemo(() => ({ glass: vialGlass(), cap: lathe([[0, 0.45], [0.088, 0.45], [0.088, 0.5], [0.075, 0.512], [0, 0.512]] as RY[], { segs: 24 }), rubber: disc(0.058, 0.05, { segs: 20 }), label: new THREE.CylinderGeometry(0.1215, 0.1215, 0.17, 28, 1, true, -1.9, 3.8) }), [])
  return <group position={at}>
    <mesh geometry={g.rubber} position={[0, 0.41, 0]}><meshStandardMaterial color="#8b8f94" roughness={0.8} /></mesh>
    <mesh geometry={g.cap} castShadow><Metal kind="aluminum" grain="brushed" /></mesh>
    <mesh geometry={g.label} position={[0, 0.17, 0]}><meshStandardMaterial color="#f4f6f4" roughness={0.7} /></mesh>
    <mesh geometry={g.glass} renderOrder={5}><meshPhysicalMaterial color="#e6f3f4" roughness={0.04} transparent opacity={0.3} depthWrite={false} envMapIntensity={1.6} clearcoat={1} /></mesh>
  </group>
}
function Desk() {
  const tex = useMemo(wood, [])
  const g = useMemo(() => ({
    tray: mergeGeometries([new THREE.BoxGeometry(3.4, 0.05, 2.3).translate(0, 0.025, 0), ...([[0, 1.15, 3.4, 0.05], [0, -1.15, 3.4, 0.05]] as number[][]).map(([x, z, w, d]) => new THREE.BoxGeometry(w, 0.22, d).translate(x, 0.11, z)), ...[-1.7, 1.7].map(x => new THREE.BoxGeometry(0.05, 0.22, 2.35).translate(x, 0.11, 0))]),
    jar: shell([[0, 0], [0.42, 0], [0.45, 0.03], [0.45, 0.62]] as RY[], 0.03, { segs: 32 }), lid: lathe([[0, 0.62], [0.47, 0.62], [0.47, 0.7], [0.44, 0.74], [0.1, 0.76], [0.1, 0.84], [0, 0.86]] as RY[], { segs: 32 }),
  }), [])
  const leg = (x: number, z: number) => <mesh key={`${x},${z}`} position={[CX - 5.5 + x, 3.6, 2.2 + z]} castShadow><boxGeometry args={[0.4, 7.2, 0.4]} /><Metal kind="steel" grain="brushed" /></mesh>
  return <group>
    <RoundedBox args={[13.4, 0.5, 7.2]} radius={0.12} smoothness={3} position={[CX - 5.5, 7.45, 2.2]} castShadow receiveShadow><meshStandardMaterial map={tex} roughness={0.55} /></RoundedBox>
    <mesh position={[CX - 5.5, 6.9, 2.2]}><boxGeometry args={[12.4, 0.6, 6.2]} /><Metal kind="steel" grain="brushed" /></mesh>
    {[[-6, -3], [6, -3], [-6, 3], [6, 3]].map(([x, z]) => leg(x, z))}
    {/* 不锈钢托盘 */}
    <mesh geometry={g.tray} position={[TRAY[0], DESK_Y, TRAY[2]]} castShadow receiveShadow><Metal kind="stainless" grain="brushed" /></mesh>
    {VIALS.map((p, i) => <Vial key={i} at={p} />)}
    {/* 棉球罐 */}
    <group position={[CX - 4.6, DESK_Y, 1.4]}>
      <mesh geometry={g.lid} castShadow><Metal kind="stainless" /></mesh>
      {[[-0.14, 0.2, 0.1], [0.16, 0.18, -0.08], [0, 0.42, 0.05], [0.1, 0.3, 0.2], [-0.15, 0.4, -0.12]].map((p, i) => <mesh key={i} position={p as V3}><sphereGeometry args={[0.2, 12, 9]} /><meshStandardMaterial color="#f7f5ef" roughness={1} /></mesh>)}
      <mesh geometry={g.jar} renderOrder={5}><meshPhysicalMaterial color="#e9f4f5" roughness={0.05} transparent opacity={0.28} depthWrite={false} envMapIntensity={1.5} clearcoat={1} /></mesh>
    </group>
    {/* 利器盒：黄桶红盖 */}
    <group position={[CX - 7.6, DESK_Y, 0.6]}>
      <RoundedBox args={[1.9, 2.0, 1.6]} radius={0.16} smoothness={3} position={[0, 1.0, 0]} castShadow><meshStandardMaterial color="#e9bd1f" roughness={0.5} /></RoundedBox>
      <RoundedBox args={[2.0, 0.32, 1.7]} radius={0.1} smoothness={3} position={[0, 2.1, 0]} castShadow><meshStandardMaterial color="#c8322c" roughness={0.5} /></RoundedBox>
      <mesh position={[0, 2.27, 0]} rotation-x={-Math.PI / 2}><circleGeometry args={[0.42, 24]} /><meshStandardMaterial color="#3a0f0d" roughness={0.9} /></mesh>
    </group>
    {/* 接种本 */}
    <RoundedBox args={[1.5, 0.08, 2.1]} radius={0.03} position={[CX - 4.4, DESK_Y + 0.04, 4.3]} rotation-y={0.18} castShadow><meshStandardMaterial color="#2f8f6f" roughness={0.75} /></RoundedBox>
    <mesh position={[CX - 4.4, DESK_Y + 0.085, 4.3]} rotation={[-Math.PI / 2, 0, 0.18]}><planeGeometry args={[0.9, 0.45]} /><meshStandardMaterial color="#f3f0e4" roughness={0.9} /></mesh>
  </group>
}
/** 疫苗冷藏柜：白色柜体、玻璃门、三层搁板上码着疫苗盒，门楣上是温度显示 */
function Fridge({ at }: { at: V3 }) {
  const boxes = useMemo(() => {
    let s = 3; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647
    const cols = ['#e9eef0', '#cfe3f2', '#f2e6c8', '#d9efdf']
    const col = new THREE.Color(), parts: THREE.BufferGeometry[] = []
    for (const y of [2.2, 6.4, 10.6]) for (let x = -3.1; x < 3.2; x += 1.25) {
      const h = 1.2 + rnd() * 1.6, g = new THREE.BoxGeometry(1.05, h, 2.2).translate(x, y + h / 2, 0); col.set(cols[Math.floor(rnd() * 4)])
      const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([col.r, col.g, col.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); parts.push(g)
    }
    return mergeGeometries(parts)
  }, [])
  return <group position={at}>
    <RoundedBox args={[8.4, 19, 6.6]} radius={0.25} smoothness={3} position={[0, 9.9, 0]} castShadow receiveShadow><meshStandardMaterial color="#eef1f1" roughness={0.42} /></RoundedBox>
    <mesh position={[0, 8.6, 3.26]}><boxGeometry args={[7.2, 14.4, 0.2]} /><meshStandardMaterial color="#10171b" roughness={0.6} /></mesh>
    {[2.0, 6.2, 10.4].map(y => <mesh key={y} position={[0, y, 3.0]}><boxGeometry args={[7.0, 0.12, 0.9]} /><Metal kind="stainless" grain="brushed" /></mesh>)}
    <mesh geometry={boxes} position={[0, 0, 2.3]}><meshStandardMaterial vertexColors roughness={0.7} /></mesh>
    <mesh position={[0, 8.6, 3.42]} renderOrder={5}><boxGeometry args={[7.4, 14.8, 0.1]} /><meshPhysicalMaterial color="#dff0f4" roughness={0.03} transparent opacity={0.2} depthWrite={false} envMapIntensity={1.6} /></mesh>
    <mesh position={[3.3, 8.6, 3.62]}><boxGeometry args={[0.22, 5, 0.3]} /><Metal kind="aluminum" grain="brushed" /></mesh>
    <Led text="4.0" w={2.2} h={0.9} position={[-1.8, 17.4, 3.32]} />
    <mesh position={[0, 0.25, 0]}><boxGeometry args={[8.0, 0.5, 6.2]} /><meshStandardMaterial color="#2a2f33" roughness={0.6} /></mesh>
  </group>
}
/** 广场铺地：浅米色的方砖，错缝铺，有深浅 */
const paving = () => canvasTex(512, 512, g => {
  g.fillStyle = '#d9d2c4'; g.fillRect(0, 0, 512, 512)
  let s = 21; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647
  const W = 64, H = 32
  for (let r = 0; r < 512 / H; r++) for (let q = -1; q < 512 / W + 1; q++) {
    const x = q * W + (r % 2 ? W / 2 : 0), y = r * H, k = 0.92 + rnd() * 0.12
    g.fillStyle = `rgb(${Math.round(222 * k)},${Math.round(214 * k)},${Math.round(198 * k)})`; g.fillRect(x + 1.5, y + 1.5, W - 3, H - 3)
  }
  for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${rnd() > 0.5 ? '255,255,255' : '110,100,90'},${0.04 + rnd() * 0.05})`; g.fillRect(rnd() * 512, rnd() * 512, 1 + rnd() * 2, 1 + rnd() * 2) }
}, [3, 3])
function Plaza() {
  const tex = useMemo(paving, [])
  return <group position={[BOARD[0], TOP_Y, BOARD[2]]}>
    <RoundedBox args={[7.6, 0.06, 7.6]} radius={0.03} smoothness={2} position={[0, 0.03, 0]} receiveShadow><meshStandardMaterial map={tex} roughness={0.85} /></RoundedBox>
    {([[0, -3.85, 7.9, 0.16], [0, 3.85, 7.9, 0.16], [-3.85, 0, 0.16, 7.6], [3.85, 0, 0.16, 7.6]] as number[][]).map(([x, z, w, d], i) => <RoundedBox key={i} args={[w, 0.16, d]} radius={0.04} smoothness={2} position={[x, 0.08, z]} castShadow receiveShadow><meshStandardMaterial color="#b9b3a6" roughness={0.8} /></RoundedBox>)}
    {([[-3.55, -3.55], [3.55, -3.55], [-3.55, 3.55], [3.55, 3.55]] as number[][]).map(([x, z], i) => <mesh key={'g' + i} position={[x, 0.13, z]}><cylinderGeometry args={[0.22, 0.22, 0.06, 20]} /><meshStandardMaterial color="#6f8f4e" roughness={0.95} /></mesh>)}
  </group>
}
/** 靠墙的台面：白色柜体、浅色台面板；上面是人群模型的底板和检测卡 */
function Counter() {
  return <group>
    <RoundedBox args={[26, 0.45, 8.4]} radius={0.12} smoothness={3} position={[CX - 25, TOP_Y - 0.225, -21.4]} castShadow receiveShadow><meshStandardMaterial color="#d9dedd" roughness={0.35} /></RoundedBox>
    <mesh position={[CX - 25, 4.2, -21.8]} castShadow><boxGeometry args={[25.4, 7.9, 7.2]} /><meshStandardMaterial color="#f0f2f1" roughness={0.5} /></mesh>
    {[-9.5, -3.2, 3.2, 9.5].map(x => <mesh key={x} position={[CX - 25 + x, 4.4, -18.17]}><boxGeometry args={[6.0, 6.8, 0.06]} /><meshStandardMaterial color="#e2e6e5" roughness={0.5} /></mesh>)}
    {[-9.5, -3.2, 3.2, 9.5].map(x => <mesh key={x} position={[CX - 25 + x + 2.4, 6.6, -18.1]}><boxGeometry args={[0.16, 1.2, 0.16]} /><Metal kind="aluminum" grain="brushed" /></mesh>)}
    {/* 人群模型：一块社区广场的沙盘，浅色铺地砖，四周一圈花坛边 */}
    <Plaza />
  </group>
}
/** 检测卡的外壳：白色塑料壳，一头是加样孔，中间是看结果的窗口。从卡的中心算，长 0.7（7 cm） */
export const CARD_TOP = 0.09
function Card() {
  const g = useMemo(() => {
    const s = new THREE.Shape(); const w = 0.36, h = 0.11, r = 0.05
    s.moveTo(-w + r, -h); s.lineTo(w - r, -h); s.quadraticCurveTo(w, -h, w, -h + r); s.lineTo(w, h - r); s.quadraticCurveTo(w, h, w - r, h); s.lineTo(-w + r, h); s.quadraticCurveTo(-w, h, -w, h - r); s.lineTo(-w, -h + r); s.quadraticCurveTo(-w, -h, -w + r, -h)
    const win = new THREE.Path(); win.moveTo(-0.06, -0.048); win.lineTo(0.2, -0.048); win.lineTo(0.2, 0.048); win.lineTo(-0.06, 0.048); win.closePath(); s.holes.push(win)
    const well = new THREE.Path(); well.absellipse(-0.22, 0, 0.05, 0.04, 0, Math.PI * 2, true); s.holes.push(well)
    return new THREE.ExtrudeGeometry(s, { depth: CARD_TOP - 0.012, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2, curveSegments: 16 }).rotateX(-Math.PI / 2)
  }, [])
  return <group position={CARD}>
    <mesh geometry={g} position={[0, 0.012, 0]} castShadow receiveShadow><meshStandardMaterial color="#f4f5f3" roughness={0.42} /></mesh>
    {/* 壳里面的试纸条 */}
    <mesh position={[0, 0.08, 0]} rotation-x={-Math.PI / 2}><planeGeometry args={[0.62, 0.1]} /><meshStandardMaterial color="#fbfaf4" roughness={0.95} /></mesh>
  </group>
}

export function Clinic() {
  const floor = useMemo(tiles, [])
  return <group>
    <mesh rotation-x={-Math.PI / 2} position={[CX - 8, 0, -4]} receiveShadow><planeGeometry args={[108, 90]} /><meshStandardMaterial map={floor} roughness={0.5} /></mesh>
    {/* 后墙和左右两面墙：下半截刷浅绿的墙裙，贴着地是踢脚线 */}
    {([[CX - 8, -30.2, 108, 0], [CX - 62, -4, 90, Math.PI / 2], [CX + 46, -4, 90, -Math.PI / 2]] as number[][]).map(([x, z, w, r], i) => <group key={i} position={[x, 0, z]} rotation-y={r}>
      <mesh position={[0, 17, 0]} receiveShadow><planeGeometry args={[w, 34]} /><meshStandardMaterial color="#e6e9e6" roughness={0.9} /></mesh>
      <mesh position={[0, 5.6, 0.03]}><planeGeometry args={[w, 11.2]} /><meshStandardMaterial color="#b5d3cb" roughness={0.75} /></mesh>
      <mesh position={[0, 11.3, 0.06]}><boxGeometry args={[w, 0.25, 0.1]} /><meshStandardMaterial color="#8fb5ab" roughness={0.6} /></mesh>
      <mesh position={[0, 0.5, 0.08]}><boxGeometry args={[w, 1, 0.16]} /><meshStandardMaterial color="#6f7a7a" roughness={0.6} /></mesh>
    </group>)}
    <Desk />
    <Person />
    <Fridge at={[CX + 12, 0, -26.6]} />
    <Counter />
    <Card />
  </group>
}
