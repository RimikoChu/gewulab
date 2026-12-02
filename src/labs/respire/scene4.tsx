// 酶和细胞呼吸 · 第 4 课的器材：化验室窗边。展柱上一只放大的 ATP 球棍模型（腺嘌呤、核糖、三个磷酸基团，后两根键画成波浪形）；
// 右边一小段肌丝（粗肌丝和两根细肌丝），左下一枚“细胞呼吸”的标记；展柱前沿一排 10 块小牌子（ATP 亮、ADP 暗）。
// 窗下矮柜上一只暗箱，里面两支装着熄灭的萤火虫发光器粉末的试管。
import { useMemo, useRef, type MutableRefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { Metal, disc, lathe } from '@/lab-kit'
import { DropBottle, TestTube, TubeRack, slot } from './gear'
import { lerp, smooth, type V3 } from './kit'
import { M } from './layout'

/** 模型各部分的原子：[x, y, z, 元素]；键：[i, j, 波浪] */
type El = 'C' | 'N' | 'O' | 'P'
const COLOR: Record<El, string> = { C: '#3a3f44', N: '#4a78d0', O: '#d8453a', P: '#e89a2e' }
const RAD: Record<El, number> = { C: 0.075, N: 0.075, O: 0.07, P: 0.1 }
function build() {
  const atoms: { p: V3; e: El; part: number }[] = [], bonds: { a: number; b: number; wave?: boolean; part: number }[] = []
  const add = (p: V3, e: El, part: number) => atoms.push({ p, e, part }) - 1
  const bond = (a: number, b: number, part: number, wave = false) => bonds.push({ a, b, part, wave })
  // 腺嘌呤：六元环加五元环（N 用蓝色）
  const hc: [number, number] = [-1.3, 0.3], hr = 0.26, hex: number[] = []
  for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + k * Math.PI / 3; hex.push(add([hc[0] + hr * Math.cos(a), hc[1] + hr * Math.sin(a), 0], k % 2 ? 'C' : 'N', 0)) }
  for (let k = 0; k < 6; k++) bond(hex[k], hex[(k + 1) % 6], 0)
  // 五元环接在六元环右边那条边上（顶点 0 和 5）
  const p0 = atoms[hex[0]].p, p5 = atoms[hex[5]].p, mid: [number, number] = [(p0[0] + p5[0]) / 2 + 0.24, (p0[1] + p5[1]) / 2]
  const f1 = add([mid[0] - 0.02, p0[1] + 0.1, 0], 'N', 0), f2 = add([mid[0] + 0.1, mid[1], 0], 'C', 0), f3 = add([mid[0] - 0.02, p5[1] - 0.1, 0], 'N', 0)
  bond(hex[0], f1, 0); bond(f1, f2, 0); bond(f2, f3, 0); bond(f3, hex[5], 0)
  const nh2 = add([hc[0] - 0.02, hc[1] + hr + 0.22, 0], 'N', 0); bond(hex[2], nh2, 0)
  // 核糖：五元环（一个 O）
  const rc: [number, number] = [-0.5, -0.2], rr = 0.22, rib: number[] = []
  for (let k = 0; k < 5; k++) { const a = Math.PI / 2 + k * 2 * Math.PI / 5; rib.push(add([rc[0] + rr * Math.cos(a), rc[1] + rr * Math.sin(a), k === 2 ? 0.06 : 0], k === 0 ? 'O' : 'C', 1)) }
  for (let k = 0; k < 5; k++) bond(rib[k], rib[(k + 1) % 5], 1)
  bond(f3, rib[4], 1)
  const c5 = add([rc[0] + 0.42, rc[1] + 0.18, 0], 'C', 1); bond(rib[1], c5, 1)
  const o5 = add([rc[0] + 0.62, rc[1] + 0.12, 0], 'O', 1); bond(c5, o5, 1)
  // 三个磷酸基团：每个一个 P、上下前各一个 O；基团之间的桥氧连着下一个 P
  let prev = o5
  for (let k = 0; k < 3; k++) {
    const x = 0.45 + k * 0.62, part = 2 + k, P = add([x, -0.08, 0], 'P', part)
    bond(prev, P, part, k > 0)
    for (const [dx, dy, dz] of [[0, 0.3, 0], [0, -0.3, 0], [0.03, 0, 0.3]] as V3[]) bond(P, add([x + dx, -0.08 + dy, dz], 'O', part), part)
    if (k < 2) { prev = add([x + 0.31, -0.08, -0.02], 'O', part) ; bond(P, prev, part) }
    else bond(P, add([x + 0.31, -0.08, 0], 'O', part), part)
  }
  return { atoms, bonds }
}
export const ATP_MODEL = build()
/** 各部分的中心（标签用） */
export const PART_AT = [0, 1, 2, 3, 4].map(part => { const a = ATP_MODEL.atoms.filter(x => x.part === part); return [a.reduce((s, x) => s + x.p[0], 0) / a.length, a.reduce((s, x) => s + x.p[1], 0) / a.length, 0] as V3 })
/** 肌丝、细胞呼吸标记在模型里的位置 */
export const FIL: V3 = [2.45, -0.9, 0], RESP: V3 = [-1.5, -0.95, 0]
export const MODEL_Y = 4.95, MODEL_Z = -10.4, MODEL_DX = -0.35, MODEL_S = 0.8
const wavy = (a: V3, b: V3) => { const pts: THREE.Vector3[] = []; for (let i = 0; i <= 24; i++) { const t = i / 24; pts.push(new THREE.Vector3(lerp(a[0], b[0], t), lerp(a[1], b[1], t) + Math.sin(t * Math.PI * 4) * 0.065, lerp(a[2], b[2], t))) } return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.036, 10) }
const stick = (a: V3, b: V3) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), g = new THREE.CylinderGeometry(0.026, 0.026, A.distanceTo(B), 10); g.translate(0, A.distanceTo(B) / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize())); g.translate(...a); return g }

/** 模型的一部分：原子球和键。lit 是被点亮（0–1） */
function Part({ part, lit, onPick }: { part: number; lit: MutableRefObject<number[]>; onPick: (i: number) => void }) {
  const { atoms, bonds } = ATP_MODEL
  const mats = useRef<THREE.MeshPhysicalMaterial[]>([])
  const geo = useMemo(() => ({
    sticks: bonds.filter(b => b.part === part && !b.wave).map(b => stick(atoms[b.a].p, atoms[b.b].p)),
    waves: bonds.filter(b => b.part === part && b.wave).map(b => wavy(atoms[b.a].p, atoms[b.b].p)),
  }), [part, atoms, bonds])
  useFrame(() => { const v = lit.current[part]; for (const m of mats.current) if (m) m.emissiveIntensity = v * 0.55 })
  let k = 0
  return <group onClick={e => { e.stopPropagation(); onPick(part) }}>
    {atoms.filter(a => a.part === part).map((a, i) => <mesh key={i} position={a.p} castShadow><sphereGeometry args={[RAD[a.e], 24, 18]} /><meshPhysicalMaterial ref={m => { mats.current[k++] = m! }} color={COLOR[a.e]} emissive="#ffe9a8" emissiveIntensity={0} roughness={0.3} clearcoat={0.7} /></mesh>)}
    {geo.sticks.map((g, i) => <mesh key={`s${i}`} geometry={g} castShadow><meshStandardMaterial color="#d7d9d6" metalness={0.3} roughness={0.35} /></mesh>)}
    {geo.waves.map((g, i) => <mesh key={`w${i}`} geometry={g} castShadow><meshStandardMaterial color="#ffd24a" emissive="#ffb020" emissiveIntensity={0.8} roughness={0.35} /></mesh>)}
  </group>
}

/** 一小段肌丝：中间一根粗肌丝（带横桥），上下两根细肌丝（一串珠子）；contract 0–1 时细肌丝往中间滑 */
function Filament({ contract }: { contract: MutableRefObject<number> }) {
  const thin = [useRef<THREE.Group>(null), useRef<THREE.Group>(null), useRef<THREE.Group>(null), useRef<THREE.Group>(null)]
  useFrame(() => { const c = contract.current; thin.forEach((g, i) => { if (g.current) g.current.position.x = (i % 2 ? -1 : 1) * (0.42 - c * 0.16) }) })
  return <group>
    <mesh rotation-z={Math.PI / 2}><cylinderGeometry args={[0.035, 0.035, 0.7, 14]} /><meshStandardMaterial color="#c06a6a" roughness={0.5} /></mesh>
    {Array.from({ length: 8 }, (_, i) => { const x = -0.3 + i * 0.086, s = i < 4 ? -1 : 1; return [-1, 1].map(u => <mesh key={`${i}${u}`} position={[x, u * 0.07, 0]} rotation-z={s * u * 0.6}><capsuleGeometry args={[0.016, 0.05, 4, 8]} /><meshStandardMaterial color="#d98282" roughness={0.5} /></mesh>) })}
    {[0, 1, 2, 3].map(i => <group key={i} ref={thin[i]} position={[(i % 2 ? -1 : 1) * 0.42, (i < 2 ? 1 : -1) * 0.16, 0]}>
      {Array.from({ length: 12 }, (_, k) => <mesh key={k} position={[(k - 5.5) * 0.045 * (i % 2 ? -1 : 1) - (i % 2 ? -1 : 1) * 0.0, Math.sin(k * 1.3) * 0.012, Math.cos(k * 1.3) * 0.012]}><sphereGeometry args={[0.024, 10, 8]} /><meshStandardMaterial color="#e6b0a0" roughness={0.5} /></mesh>)}
    </group>)}
  </group>
}

/** 暗箱：黑色的小箱子，前面敞开；里面一只小试管架和两支试管（发光器粉末），glow 是第二支的亮度 */
export const BOX: V3 = [4.7, 3.07, -10.6]
function DarkBox({ glow, drip }: { glow: MutableRefObject<number>; drip: MutableRefObject<number> }) {
  const light = useRef<THREE.PointLight>(null), mat = useRef<THREE.MeshPhysicalMaterial>(null), dr = useRef<THREE.Group>(null)
  useFrame(() => {
    const g = glow.current
    if (light.current) light.current.intensity = g * 1.6
    if (mat.current) mat.current.emissiveIntensity = 0.02 + g * 2.2
    if (dr.current) { const d = drip.current, which = d < 0.5 ? 0 : 1, q = which ? (d - 0.5) * 2 : d * 2; dr.current.visible = d > 0 && d < 1; dr.current.position.set(slot(which, 2, 0.04)[0], 0.26 * M - smooth(0, 0.4, q) * 0.06 * M + smooth(0.7, 1, q) * 0.06 * M, 0.03 * M) }
  })
  const W = 0.36, H = 0.24, D = 0.26
  return <group>
    {/* 箱体：顶、底、后、两侧，有厚度；前面敞开 */}
    {[[0, H, 0, W, 0.012, D], [0, 0.006, 0, W, 0.012, D], [0, H / 2, -D / 2, W, H, 0.012], [-W / 2, H / 2, 0, 0.012, H, D], [W / 2, H / 2, 0, 0.012, H, D]].map(([x, y, z, w, h, d], i) =>
      <mesh key={i} position={[x * M, y * M, z * M]} castShadow receiveShadow><boxGeometry args={[w * M, h * M, d * M]} /><meshStandardMaterial color="#17191b" roughness={0.75} /></mesh>)}
    {/* 前沿一道遮光帘的卷边 */}
    <mesh position={[0, H * M, D / 2 * M]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.012 * M, 0.012 * M, W * M, 12]} /><meshStandardMaterial color="#222528" roughness={0.6} /></mesh>
    <group position={[0, 0.012 * M, 0.02 * M]}>
      <TubeRack n={2} pitch={0.04} />
      <group position={slot(0, 2, 0.04)}><TestTube no="甲" fill={0.03} color="#c9c2a0" opacity={0.7} cloudy={0.4} /></group>
      <group position={slot(1, 2, 0.04)}>
        <TestTube no="乙" fill={0.03} color="#c9c2a0" opacity={0.7} cloudy={0.4} />
        <mesh position-y={0.016 * M} renderOrder={9}><cylinderGeometry args={[0.0068 * M, 0.0068 * M, 0.026 * M, 20]} /><meshPhysicalMaterial ref={mat} color="#d6ff8a" emissive="#c8ff5a" emissiveIntensity={0.02} transparent opacity={0.8} toneMapped={false} depthWrite={false} /></mesh>
        <pointLight ref={light} position-y={0.03 * M} intensity={0} distance={2} decay={2} color="#c8ff5a" />
      </group>
      {/* 滴管 */}
      <group ref={dr} visible={false}>
        <mesh position-y={-0.02 * M}><cylinderGeometry args={[0.0026 * M, 0.0014 * M, 0.06 * M, 12]} /><meshPhysicalMaterial color="#cfe0e4" transparent opacity={0.35} roughness={0.05} clearcoat={1} depthWrite={false} /></mesh>
        <mesh position-y={0.018 * M}><capsuleGeometry args={[0.007 * M, 0.012 * M, 6, 16]} /><meshPhysicalMaterial color="#1f2224" roughness={0.45} /></mesh>
      </group>
    </group>
  </group>
}

export interface Run4 { lit: MutableRefObject<number[]>; p3: MutableRefObject<number>; spark: MutableRefObject<number>; feed: MutableRefObject<number>; contract: MutableRefObject<number>; glow: MutableRefObject<number>; drip: MutableRefObject<number> }
/** pool：ATP 的个数（合计 10） */
export function Exhibit({ run, pool, onPick }: { run: Run4; pool: number; onPick: (i: number) => void }) {
  const p3 = useRef<THREE.Group>(null), spark = useRef<THREE.Mesh>(null), feed = useRef<THREE.Mesh>(null)
  const P3_AT = PART_AT[4]
  useFrame(() => {
    const k = run.p3.current   // 0 连着，1 脱下来放在右下方
    if (p3.current) p3.current.position.set(k * 0.35, -k * 0.55, k * 0.25)
    if (spark.current) { const s = run.spark.current; spark.current.visible = s > 0 && s < 1; spark.current.position.set(lerp(P3_AT[0] - 0.3, FIL[0], s), lerp(P3_AT[1], FIL[1], s) + Math.sin(s * Math.PI) * 0.4, 0.1); spark.current.scale.setScalar(0.09 + Math.sin(s * Math.PI) * 0.05) }
    if (feed.current) { const s = run.feed.current; feed.current.visible = s > 0 && s < 1; feed.current.position.set(lerp(RESP[0], P3_AT[0] - 0.3, s), lerp(RESP[1], P3_AT[1], s) + Math.sin(s * Math.PI) * 0.3, 0.1); feed.current.scale.setScalar(0.09 + Math.sin(s * Math.PI) * 0.05) }
  })
  const pedestal = useMemo(() => lathe([[0, 0], [0.42, 0], [0.42, 0.06], [0.34, 0.1], [0.26, 0.14], [0.26, 3.6], [0.34, 3.66], [0.46, 3.72], [0.46, 3.8], [0, 3.8]], { segs: 48 }), [])
  return <group>
    {/* 展柱：车削的白色柱子，顶上一块深色的展台，前沿一排 10 块小牌子 */}
    <group position={[MODEL_DX, 0, MODEL_Z]}>
      <mesh geometry={pedestal} castShadow receiveShadow><meshPhysicalMaterial color="#e9e8e2" roughness={0.35} clearcoat={0.5} /></mesh>
      <RoundedBox args={[3.0, 0.12, 0.7]} radius={0.04} position={[0.25, 3.86, 0]} castShadow receiveShadow><meshStandardMaterial color="#2a2f33" roughness={0.5} /></RoundedBox>
      <mesh geometry={disc(0.08, 0.04)} position={[0.25, 3.92, 0]}><Metal kind="stainless" grain="turned" /></mesh>
      <mesh position={[0.25, (3.92 + MODEL_Y - 0.12) / 2, 0]}><cylinderGeometry args={[0.025, 0.025, MODEL_Y - 0.12 - 3.92, 12]} /><Metal kind="chrome" /></mesh>
      {Array.from({ length: 10 }, (_, i) => { const on = i < pool; return <group key={i} position={[-0.97 + i * 0.245, 3.95, 0.28]} rotation-x={-0.5}>
        <RoundedBox args={[0.2, 0.12, 0.03]} radius={0.012}><meshStandardMaterial color={on ? '#ffd24a' : '#3b4146'} emissive={on ? '#ffb020' : '#000000'} emissiveIntensity={on ? 0.6 : 0} roughness={0.4} /></RoundedBox>
      </group> })}
    </group>
    {/* ATP 模型 */}
    <group position={[MODEL_DX, MODEL_Y, MODEL_Z]} scale={MODEL_S}>
      {[0, 1, 2, 3].map(i => <Part key={i} part={i} lit={run.lit} onPick={onPick} />)}
      <group ref={p3}><Part part={4} lit={run.lit} onPick={onPick} /></group>
      {/* 放出的能量、送进来的能量：一团亮光 */}
      <mesh ref={spark} visible={false}><sphereGeometry args={[1, 20, 16]} /><meshBasicMaterial color="#ffd24a" toneMapped={false} /></mesh>
      <mesh ref={feed} visible={false}><sphereGeometry args={[1, 20, 16]} /><meshBasicMaterial color="#ff9a3c" toneMapped={false} /></mesh>
      {/* 右边：一小段肌丝；左下：“细胞呼吸”标记 */}
      <group position={FIL}><Filament contract={run.contract} /></group>
      {/* 细胞呼吸：一只小线粒体，能量从这里送出来 */}
      <group position={RESP} rotation-z={0.3}>
        <mesh rotation-z={Math.PI / 2}><capsuleGeometry args={[0.13, 0.3, 8, 20]} /><meshPhysicalMaterial color="#df7f4a" emissive="#ff7a1c" emissiveIntensity={0.35} roughness={0.4} clearcoat={0.5} /></mesh>
        {[-0.12, -0.04, 0.04, 0.12].map(x => <mesh key={x} position-x={x} rotation-y={Math.PI / 2}><torusGeometry args={[0.1, 0.012, 6, 20]} /><meshStandardMaterial color="#ffc28a" emissive="#ffb070" emissiveIntensity={0.4} /></mesh>)}
      </group>
    </group>
    {/* 暗箱 */}
    <group position={BOX}><DarkBox glow={run.glow} drip={run.drip} /></group>
    <group position={[BOX[0] + 0.95, BOX[1], BOX[2] + 0.1]}><DropBottle label="ATP|溶液" liquid="#eef0e6" /></group>
    <group position={[BOX[0] + 1.17, BOX[1], BOX[2] - 0.05]}><DropBottle label="葡萄糖|溶液" liquid="#eef0e6" /></group>
  </group>
}
