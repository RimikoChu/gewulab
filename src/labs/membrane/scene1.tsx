// 物质进出细胞 · 第 1 课的器材：铁架台夹着倒放的长颈漏斗，斗口扎着半透膜（或纱布），泡在 500 mL 烧杯里；旁边一把钢直尺、三瓶蔗糖溶液；
// 斗口旁边悬一个放大圈：膜上下的水分子和蔗糖分子怎样穿过（或穿不过）这层膜。
import { useMemo, useRef, type MutableRefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { ForceArrow } from '@/lab-kit'
import { Beaker, Beam, Bottle, FUNNEL, Funnel, FunnelFilm, Lens, Ruler, Stand } from './gear'
import { rng, type V3 } from './kit'
import type { Film, Flow } from './physics'
import { M } from './world'

/** 烧杯和漏斗的尺寸（m） */
export const BK = { r: 0.044, h: 0.13, water: 0.1 }
/** 斗口离烧杯底多高、颈里液面零点（烧杯液面）的高度（m） */
export const MOUTH = 0.03, ZERO = BK.water
export const LENS: V3 = [2.05, 1.55, 0.3]
export const LENS_R = 0.5
const SUGAR = '#e0a040'

/** 放大圈里的分子：上半是漏斗里（蔗糖溶液），下半是烧杯里；中间横着一层膜，膜上一排小孔 */
function Magnified({ cIn, cOut, film, flow, run }: { cIn: number; cOut: number; film: Film; flow: Flow; run: MutableRefObject<number> }) {
  const R = LENS_R * 0.92, NW = 70, NS = 26, PORE = 0.11
  const water = useMemo(() => new THREE.InstancedMesh(new THREE.SphereGeometry(0.019, 10, 8), new THREE.MeshStandardMaterial({ color: '#7cc8f0', roughness: 0.3, emissive: '#2a6a9a', emissiveIntensity: 0.5 }), NW), [])
  const sugar = useMemo(() => { const g = new THREE.CylinderGeometry(0.036, 0.036, 0.022, 6); g.rotateX(Math.PI / 2); return new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: SUGAR, roughness: 0.4, emissive: '#7a4a10', emissiveIntensity: 0.5 }), NS) }, [])
  // 每个分子的位置、速度；蔗糖的个数按浓度定（上下各自）
  const st = useRef<{ w: { x: number; y: number; vx: number; vy: number }[]; s: { x: number; y: number; vx: number; vy: number; on: boolean }[]; key: string }>({ w: [], s: [], key: '' })
  const r = useMemo(() => rng(7), [])
  const inside = (x: number, y: number) => x * x + y * y < R * R
  const spawn = (top: boolean) => { for (;;) { const x = (r() - 0.5) * 2 * R, y = (top ? 1 : -1) * (0.04 + r() * R); if (inside(x, y)) { const a = r() * 6.28, v = 0.12 + r() * 0.1; return { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v } } } }
  useFrame((_, d) => {
    const dt = Math.min(d, 1 / 30), S = st.current, key = `${cIn}|${cOut}|${film}`
    if (S.key !== key) {
      S.key = key
      S.w = Array.from({ length: NW }, (_, i) => spawn(i % 2 === 0))
      const nIn = Math.round(cIn * 32), nOut = Math.round(cOut * 32)
      S.s = Array.from({ length: NS }, (_, i) => ({ ...spawn(i < nIn), on: i < nIn + nOut }))
      S.s.forEach((s, i) => { if (i >= nIn && i < nIn + nOut) Object.assign(s, spawn(false)) })
    }
    const pUp = 0.9, pDown = flow === 'in' ? 0.35 : 0.9, M4 = new THREE.Matrix4()
    const step = (p: { x: number; y: number; vx: number; vy: number }, pass: (up: boolean) => boolean) => {
      const ny = p.y + p.vy * dt, nx = p.x + p.vx * dt
      if (Math.sign(ny) !== Math.sign(p.y)) {
        const atPore = Math.abs(((nx / PORE) % 1 + 1) % 1 - 0.5) < 0.32
        if (!(atPore && pass(ny > 0))) { p.vy = -p.vy; return }
      }
      if (!inside(nx, ny)) { const a = Math.atan2(-ny, -nx) + (r() - 0.5) * 1.2, v = Math.hypot(p.vx, p.vy); p.vx = Math.cos(a) * v; p.vy = Math.sin(a) * v; return }
      p.x = nx; p.y = ny
      if (r() < dt * 0.8) { const a = Math.atan2(p.vy, p.vx) + (r() - 0.5) * 1.4, v = Math.hypot(p.vx, p.vy); p.vx = Math.cos(a) * v; p.vy = Math.sin(a) * v }
    }
    const going = run.current > 0 && run.current < 1
    S.w.forEach((p, i) => {
      step(p, up => !going ? r() < 0.9 : r() < (up ? pUp : pDown))
      water.setMatrixAt(i, M4.makeTranslation(p.x, p.y, 0.05 + (i % 5) * 0.04))
    })
    // 水净进去以后上面挤、下面空：把上半远处的一个挪到下半远处，保持两边疏密差不多（只为了画面不失衡）
    const up = S.w.filter(p => p.y > 0).length
    if (up > NW * 0.56) { const p = S.w.find(q => q.y > R * 0.6); if (p) Object.assign(p, spawn(false), { y: -R * 0.75 }) }
    S.s.forEach((p, i) => {
      if (p.on) step(p, () => film === 'gauze' && r() < 0.7)
      sugar.setMatrixAt(i, p.on ? M4.makeTranslation(p.x, p.y, 0.09 + (i % 3) * 0.05) : M4.makeScale(0, 0, 0))
    })
    water.instanceMatrix.needsUpdate = true; sugar.instanceMatrix.needsUpdate = true
  })
  const n = Math.floor(R * 2 / PORE)
  return <group>
    <primitive object={water} /><primitive object={sugar} />
    {/* 膜：一排小段，段与段之间是孔；纱布的孔大得多 */}
    {Array.from({ length: n }, (_, i) => { const x = -R + (i + 0.5) * PORE; if (Math.abs(x) > R * 0.98) return null; const w = film === 'gauze' ? PORE * 0.3 : PORE * 0.62, h = Math.sqrt(Math.max(0, R * R - x * x)) > 0.02; return h && <mesh key={i} position={[x - PORE * 0.5 + w / 2 + (PORE - w) / 2, 0, 0.12]}><boxGeometry args={[w, film === 'gauze' ? 0.03 : 0.022, 0.16]} /><meshStandardMaterial color={film === 'gauze' ? '#f2efe4' : '#d8e6ea'} roughness={0.4} emissive="#506670" emissiveIntensity={0.3} /></mesh> })}
    {flow !== 'none' && <ForceArrow tip={[R * 0.72, R * 0.42, 0.3]} dir={[0, flow === 'in' ? 1 : -1, 0]} len={R * 0.62} color="#ffe9a8" thick={0.5} />}
  </group>
}

export function Scene1({ cIn, cOut, film, flow, level, run }: { cIn: number; cOut: number; film: Film; flow: Flow; level: MutableRefObject<number>; run: MutableRefObject<number> }) {
  const colorRef = useRef<THREE.Color>(new THREE.Color('#cfe6ee'))
  const clear = useMemo(() => new THREE.Color('#cfe6ee'), []), sugar = useMemo(() => new THREE.Color(SUGAR), [])
  useFrame(() => {
    // 纱布那次：蔗糖漏进烧杯，水慢慢带上一点颜色；烧杯里换成糖水时直接是糖水的颜色
    const k = cOut > 0 ? 0.3 + cOut * 0.9 : film === 'gauze' ? run.current * 0.35 : 0
    colorRef.current.copy(clear).lerp(sugar, k)
  })
  const sugarC = useMemo(() => new THREE.Color('#d8e8ea').lerp(new THREE.Color(SUGAR), 0.65 + cIn * 0.7).getStyle(), [cIn])
  return <group>
    <Stand h={0.36} reach={0.12} />
    <group position={[0.12 * M, 0, 0]}>
      <Beaker r={BK.r} h={BK.h} fill={0} />
      <BeakerWater colorRef={colorRef} />
      <group position-y={MOUTH * M}>
        <FunnelLive base={ZERO - MOUTH - FUNNEL.bulb - 0.01} lv={level} color={sugarC} />
        <FunnelFilm kind={film} />
      </group>
      {/* 钢直尺：立在颈旁，0 刻度对着烧杯里的液面 */}
      <group position={[0.022 * M, ZERO * M, -0.006 * M]}><Ruler len={0.3} /></group>
    </group>
    {/* 三瓶蔗糖溶液 */}
    {[0.1, 0.3, 0.5].map((c, i) => <group key={c} position={[(0.27 + i * 0.07) * M, 0, (-0.11 + i * 0.01) * M]} rotation-y={-0.5}><Bottle label={`蔗糖溶液|${c.toFixed(2)} g/mL`} liquid={new THREE.Color('#e8eef0').lerp(new THREE.Color(SUGAR), 0.3 + c * 0.9).getStyle()} fill={c === cIn ? 0.45 : 0.7} /></group>)}
    {/* 放大圈 */}
    <Beam from={[0.12 * M + FUNNEL.r * M * 0.6, (MOUTH + 0.002) * M, 0]} to={[LENS[0], LENS[1], LENS[2] - 0.34]} r0={0.02} r1={LENS_R * 0.8} opacity={0.05} />
    <group position={LENS}><Lens r={LENS_R}><Magnified cIn={cIn} cOut={cOut} film={film} flow={flow} run={run} /></Lens></group>
  </group>
}

function BeakerWater({ colorRef }: { colorRef: MutableRefObject<THREE.Color> }) {
  const mat = useRef<THREE.MeshStandardMaterial>(null), top = useRef<THREE.MeshPhysicalMaterial>(null)
  useFrame(() => { mat.current?.color.copy(colorRef.current); top.current?.color.copy(colorRef.current) })
  const R = (BK.r - 0.0025) * M, H = (BK.water - 0.002) * M
  return <group position-y={0.002 * M}>
    <mesh position-y={H / 2} renderOrder={4}><cylinderGeometry args={[R, R, H, 48]} /><meshStandardMaterial ref={mat} transparent opacity={0.3} roughness={0.4} depthWrite={false} /></mesh>
    <mesh position-y={H} rotation-x={-Math.PI / 2} renderOrder={4}><ringGeometry args={[FUNNEL.tube * M * 1.4, R, 48]} /><meshPhysicalMaterial ref={top} transparent opacity={0.45} roughness={0.05} clearcoat={0.8} depthWrite={false} /></mesh>
  </group>
}
/** 漏斗和颈里的液柱：lv 是颈里液面比烧杯液面高出的厘米数（每帧读） */
function FunnelLive({ base, lv, color }: { base: number; lv: MutableRefObject<number>; color: string }) {
  const col = useRef<THREE.Mesh>(null), line = useRef<THREE.Mesh>(null)
  useFrame(() => {
    const L = base + lv.current / 100
    if (col.current) { col.current.scale.y = Math.max(0.001, L + 0.01) / 0.1; col.current.position.y = (FUNNEL.bulb + 0.005 + (L + 0.01) / 2 - 0.005) * M }
    if (line.current) line.current.position.y = (FUNNEL.bulb + 0.01 + L) * M
  })
  const r = (FUNNEL.tube - 0.0013) * M
  return <group>
    <Funnel color={color} />
    <mesh ref={col} renderOrder={8}><cylinderGeometry args={[r, r, 0.1 * M, 16]} /><meshStandardMaterial color={color} transparent opacity={0.95} roughness={0.3} emissive={color} emissiveIntensity={0.55} depthWrite={false} /></mesh>
    <mesh ref={line}><cylinderGeometry args={[(FUNNEL.tube + 0.0007) * M, (FUNNEL.tube + 0.0007) * M, 0.0018 * M, 16, 1, true]} /><meshBasicMaterial color="#ffe9a8" toneMapped={false} side={THREE.DoubleSide} /></mesh>
  </group>
}
