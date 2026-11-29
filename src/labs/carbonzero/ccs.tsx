// 碳捕集和封存：吸收塔（朝镜头剖开，里面两段规整填料、液体分布器、除沫器，塔底一池吸饱了的溶液）、再生塔和塔底的再沸器、
// 贫富液换热器、泵、供再生热的小锅炉、压缩机房、注入井口；以及井下：剖面上的井筒、三根标尺、二氧化碳团和孔隙放大窗。
import { useMemo } from 'react'
import * as THREE from 'three'
import { Metal, Painted, mergeParts, type Part } from '@/lab-kit'
import { CCS, PIT, PIT_DEPTH, PLANT, depthY } from './layout'
import { box, cyl, rng, type V3 } from './kit'
import { FONT, STRATA, cladTex, makeSign, packTex, rep, screenCanvas } from './mats'
import { Layer, Manhole, Pipe, Stub, Tower, usePaint, type MatP } from './vessels'

const A = CCS.abs, R = CCS.reg
/** 吸收塔里两段填料、液体分布器、除沫器、塔底液面的高度 */
export const ABS_IN = { beds: [[6.0, 13.0], [15.4, 22.4]] as [number, number][], dist: [13.9, 23.3], demist: 26.6, pool: 4.6 }

/** 吸收塔：rich 塔底溶液的颜色深浅（0 浅、1 深） */
export function Absorber({ rich = 0.6 }: { rich?: number }) {
  const skin = usePaint('#c7c9c6', 61), ri = A.r - 0.12
  const pack = useMemo<MatP>(() => ({ map: rep(packTex(), 1.2, 1.4), color: '#c4c9cc', metalness: 0.7, roughness: 0.4 }), [])
  const g = useMemo(() => {
    const P: Part[] = []
    // 液体分布器：一根总管，下面一排槽
    for (const y of ABS_IN.dist) { P.push({ p: [0, y + 0.3, -0.3], s: [0.12, ri * 2 - 0.4, 0.12], c: '#7b8186', cyl: true, r: [0, 0, Math.PI / 2] }); for (let x = -ri + 0.5; x < ri - 0.4; x += 0.55) { const len = Math.sqrt(ri * ri - x * x) - 0.2; P.push(box(x, y - 0.1, -len / 2, 0.22, 0.3, len, '#9aa0a4')) } }
    // 填料的支撑格栅
    for (const [y0] of ABS_IN.beds) for (let z = -0.3; z > -ri + 0.2; z -= 0.6) { const half = Math.sqrt(ri * ri - z * z) - 0.04; P.push(box(0, y0 - 0.32, z, half * 2, 0.26, 0.1, '#6e767b')) }
    return mergeParts(P)
  }, [ri])
  const plats = useMemo(() => [8.0, 16.0, 24.0, 30.5], [])
  const liquid = new THREE.Color('#cfe6f0').lerp(new THREE.Color('#6a4a22'), rich)
  return <Tower at={[A.x, 0, A.z]} r={A.r} y0={A.y0} y1={A.y1} skin={skin} cut plats={plats} ladder={0.3}
    extra={<>
      <Stub at={[-A.r + 0.04, 3.6, 0]} dir={[-1, 0, 0]} r={0.9} len={0.8} color="#b9bdbb" />
      <Stub at={[A.r - 0.04, 23.8, 0]} dir={[1, 0, 0]} r={0.2} len={0.6} color="#b9bdbb" />
      <Stub at={[A.r - 0.04, 3.0, 0]} dir={[1, 0, 0]} r={0.2} len={0.6} color="#b9bdbb" />
      {/* 塔顶的放空烟囱：处理过的烟气从这里出去 */}
      <mesh position={[0, A.y1 + A.r * 0.3 + 3.2, 0]} castShadow><cylinderGeometry args={[0.7, 0.75, 7, 28]} /><meshStandardMaterial {...skin} /></mesh>
      <Manhole at={[-A.r * 0.7, 9.4, -A.r * 0.7]} dir={[-0.7, 0, -0.7]} />
    </>}>
    <Layer r1={ri} ya={ABS_IN.beds[0][0]} yb={ABS_IN.beds[0][1]} top={pack} face={pack} />
    <Layer r1={ri} ya={ABS_IN.beds[1][0]} yb={ABS_IN.beds[1][1]} top={pack} face={pack} />
    <Layer r1={ri} ya={ABS_IN.demist} yb={ABS_IN.demist + 0.45} top={{ color: '#d5d9dc', metalness: 0.6, roughness: 0.55 }} face={{ color: '#c9cdd0', metalness: 0.4, roughness: 0.7 }} />
    <Layer r1={ri} ya={A.y0 - 0.2} yb={ABS_IN.pool} top={{ color: liquid.getStyle(), roughness: 0.15, metalness: 0.1 }} face={{ color: liquid.getStyle(), roughness: 0.3 }} />
    <mesh geometry={g} castShadow><Painted rough={0.5} metal={0.4} /></mesh>
  </Tower>
}
/** 再生塔：不剖开；塔底一只卧式再沸器（kettle），塔顶出纯二氧化碳去冷凝器和压缩机 */
export function Regenerator({ hot = 0 }: { hot?: number }) {
  const skin = usePaint('#c9c2b0', 63), plats = useMemo(() => [12.0, 20.0, 26.6], [])
  return <group>
    <Tower at={[R.x, 0, R.z]} r={R.r} y0={R.y0} y1={R.y1} skin={skin} plats={plats} ladder={0.3}
      extra={<>
        <Stub at={[0, R.y1 + R.r * 0.3 - 0.05, 0]} dir={[0, 1, 0]} r={0.35} len={0.6} color="#b8b19f" />
        <Stub at={[-R.r + 0.04, 22.8, 0]} dir={[-1, 0, 0]} r={0.2} len={0.6} color="#b8b19f" />
        <Manhole at={[0, 9.0, R.r - 0.03]} dir={[0, 0, 1]} />
        <Manhole at={[0, 17.0, R.r - 0.03]} dir={[0, 0, 1]} r={0.36} />
      </>} />
    {/* 再沸器：卧着的长筒，下面两个鞍座，蒸汽进、凝液出 */}
    <group position={[R.x + 5.2, 2.4, R.z + 0.5]}>
      <mesh rotation-z={Math.PI / 2} castShadow><cylinderGeometry args={[1.25, 1.25, 6.5, 36]} /><meshStandardMaterial {...skin} emissive="#ff5a1f" emissiveIntensity={hot * 0.25} /></mesh>
      {[-1, 1].map(s => <mesh key={s} position={[s * 3.25, 0, 0]} scale={[0.35, 1, 1]} castShadow><sphereGeometry args={[1.25, 28, 16]} /><meshStandardMaterial {...skin} emissive="#ff5a1f" emissiveIntensity={hot * 0.25} /></mesh>)}
      {[-2, 2].map(s => <mesh key={s} position={[s, -1.6, 0]} castShadow><boxGeometry args={[0.4, 1.2, 2.2]} /><meshStandardMaterial color="#8f9497" roughness={0.7} /></mesh>)}
    </group>
    <Pipe pts={[[R.x + 5.2, 3.6, R.z + 0.5], [R.x + 5.2, 5.4, R.z + 0.5], [R.x + R.r + 0.4, 5.4, R.z + 0.5], [R.x + 0.4, 6.6, R.z + 0.5]]} r={0.45} jacket />
  </group>
}
/** 贫富液换热器（板式）、两台泵、两塔之间的保温管道 */
function Exchange() {
  const hx = useMemo(() => {
    const P: Part[] = []
    const x = (A.x + R.x) / 2, z = A.z + 5.5
    P.push(box(x, 0, z, 3.2, 0.3, 1.8, '#a8a59d'), box(x - 1.3, 0.3, z, 0.3, 2.6, 1.4, '#3f6f9c'), box(x + 1.3, 0.3, z, 0.3, 2.6, 1.4, '#3f6f9c'))
    for (let k = 0; k < 18; k++) P.push(box(x - 1.05 + k * 0.125, 0.45, z, 0.08, 2.2, 1.2, k % 2 ? '#c9ccce' : '#b3b7ba'))
    P.push(box(x, 2.9, z, 3.0, 0.16, 0.2, '#3f6f9c'))
    // 两台泵：电机、泵体、底座
    for (const [px, c] of [[A.x + 4.2, '#5b7fa6'], [R.x - 3.8, '#5b7fa6']] as const) { P.push(box(px, 0, z - 0.2, 2.2, 0.25, 0.9, '#6a7176'), cyl(px - 0.5, 0.25, z - 0.2, 0.35, 0.7, c), box(px + 0.4, 0.3, z - 0.2, 1.0, 0.6, 0.6, '#2f5b84')) }
    return mergeParts(P)
  }, [])
  const x = (A.x + R.x) / 2, z = A.z + 5.5
  return <group>
    <mesh geometry={hx} castShadow receiveShadow><Painted rough={0.45} metal={0.35} /></mesh>
    {/* 富液：吸收塔底 → 泵 → 换热器 → 再生塔上部 */}
    <Pipe pts={[[A.x + A.r + 0.6, 3.0, A.z], [A.x + 4.2, 3.0, A.z], [A.x + 4.2, 1.2, z - 0.2], [x - 1.5, 1.2, z - 0.2], [x - 1.5, 2.2, z]]} r={0.2} color="#8b6b3c" />
    <Pipe pts={[[x + 1.5, 2.2, z], [x + 1.5, 4.0, z], [x + 1.5, 22.8, R.z], [R.x - R.r - 0.6, 22.8, R.z]]} r={0.2} color="#8b6b3c" />
    {/* 贫液：再生塔底 → 换热器 → 吸收塔上部 */}
    <Pipe pts={[[R.x, R.y0 - 0.4, R.z + 1.0], [R.x - 3.8, 1.6, z - 0.2], [x + 1.5, 1.6, z + 0.5], [x - 1.5, 1.8, z + 0.5]]} r={0.18} color="#7ea9c0" />
    <Pipe pts={[[x - 1.5, 1.8, z + 0.5], [A.x + A.r + 1.6, 1.8, z + 0.5], [A.x + A.r + 1.6, 23.8, A.z], [A.x + A.r + 0.6, 23.8, A.z]]} r={0.18} color="#7ea9c0" />
    {/* 再生塔顶 → 冷凝器 → 压缩机房 */}
    <Pipe pts={[[R.x, R.y1 + 1.4, R.z], [R.x, R.y1 + 2.6, R.z], [R.x + 6, R.y1 + 2.6, R.z], [CCS.comp.x - 4, 8, CCS.comp.z + 2], [CCS.comp.x - 4, 4, CCS.comp.z + 2]]} r={0.25} color="#d8d8d4" />
  </group>
}
/** 烟气管：从电厂烟囱根部架空过来，进吸收塔底部 */
function FlueDuct() {
  const S = PLANT.stack, pts = useMemo<V3[]>(() => [[S.x + 3.4, 7, S.z], [S.x + 12, 7, S.z], [A.x - 12, 7, A.z], [A.x - A.r - 2, 7, A.z], [A.x - A.r - 2, 3.6, A.z], [A.x - A.r - 0.6, 3.6, A.z]], [S])
  const rack = useMemo(() => {
    const P: Part[] = [], a = new THREE.Vector3(S.x + 12, 0, S.z), b = new THREE.Vector3(A.x - 12, 0, A.z)
    for (let k = 0; k <= 8; k++) { const p = a.clone().lerp(b, k / 8); P.push(box(p.x, 0, p.z, 0.4, 5.9, 0.4, '#6d757a'), box(p.x, 5.8, p.z, 0.5, 0.35, 3.2, '#6d757a'), box(p.x, 0, p.z, 1, 0.3, 1, '#a8a59d')) }
    return mergeParts(P)
  }, [S])
  return <group>
    <Pipe pts={pts} r={1.05} jacket />
    <mesh geometry={rack} castShadow receiveShadow><Painted rough={0.55} metal={0.3} /></mesh>
  </group>
}
/** 供再生热的燃气小锅炉和它的小烟囱 */
function Boiler() {
  const x = R.x + 6, z = R.z - 9
  const g = useMemo(() => mergeParts([box(x, 0, z, 7, 4.2, 4, '#c9c6bd'), box(x, 4.2, z, 7.2, 0.3, 4.2, '#9a978f'), box(x - 3.2, 0, z + 2.05, 1, 2.2, 0.05, '#7b8388')]), [x, z])
  return <group>
    <mesh geometry={g} castShadow receiveShadow><Painted rough={0.6} metal={0.15} /></mesh>
    <mesh position={[x + 2.4, 8, z]} castShadow><cylinderGeometry args={[0.45, 0.5, 8, 24]} /><Metal kind="stainless" grain="brushed" /></mesh>
  </group>
}
/** 压缩机房和注入井口（采油树一样的阀组） */
function CompressorWell() {
  const C = CCS.comp, W = CCS.well
  const house = useMemo(() => mergeParts([box(C.x, 0, C.z, 14, 0.3, 10, '#a8a59d'), box(C.x - 7, 7.2, C.z, 0.4, 0.4, 10.4, '#6d757a'), box(C.x + 7, 7.2, C.z, 0.4, 0.4, 10.4, '#6d757a')]), [C])
  const tree = useMemo(() => {
    const P: Part[] = []
    P.push(box(W.x, 0, W.z, 9, 0.2, 5.4, '#8f8b82'))                                                 // 碎石井场
    for (let x = W.x - 4.5; x <= W.x + 4.5; x += 1.5) P.push(box(x, 0.2, W.z - 2.7, 0.05, 1.6, 0.05, '#a7adb0'), box(x, 0.2, W.z + 1.9, 0.05, 1.6, 0.05, '#a7adb0'))
    for (const z of [W.z - 2.7, W.z + 1.9]) P.push(box(W.x, 1.4, z, 9, 0.04, 0.04, '#a7adb0'), box(W.x, 0.8, z, 9, 0.04, 0.04, '#a7adb0'))
    // 阀组：一节节法兰和闸阀，侧面两只翼阀
    P.push(cyl(W.x, 0.2, W.z, 0.42, 0.5, '#7d8387'))
    for (let k = 0; k < 3; k++) { P.push(cyl(W.x, 0.7 + k * 0.62, W.z, 0.26, 0.5, '#c0392b'), cyl(W.x, 1.12 + k * 0.62, W.z, 0.34, 0.12, '#8d9396')); P.push({ p: [W.x + 0.45, 0.95 + k * 0.62, W.z], s: [0.04, 0.5, 0.04], c: '#5d6367', cyl: true, r: [0, 0, Math.PI / 2] }) }
    for (const s of [-1, 1]) { P.push({ p: [W.x + s * 0.7, 1.55, W.z], s: [0.16, 1.0, 0.16], c: '#c0392b', cyl: true, r: [0, 0, Math.PI / 2] }); P.push({ p: [W.x + s * 1.25, 1.55, W.z], s: [0.3, 0.12, 0.3], c: '#8d9396', cyl: true, r: [0, 0, Math.PI / 2] }) }
    P.push(cyl(W.x, 2.6, W.z, 0.18, 0.3, '#8d9396'), cyl(W.x, 2.9, W.z, 0.12, 0.2, '#e9e7e0'))
    return mergeParts(P)
  }, [W])
  const clad = useMemo(() => rep(cladTex(), 3, 2), [])
  const sign = useMemo(() => makeSign(['二氧化碳压缩机房'], '#e9e7e0', '#2b2c2e', 768, 128), [])
  return <group>
    <mesh position={[C.x, 3.7, C.z]} castShadow receiveShadow><boxGeometry args={[13, 7, 9]} /><meshStandardMaterial map={clad} color="#d8dcdc" roughness={0.6} metalness={0.3} /></mesh>
    <mesh geometry={house} castShadow receiveShadow><Painted rough={0.55} metal={0.3} /></mesh>
    <mesh position={[C.x, 5.6, C.z + 4.52]}><planeGeometry args={[7, 1.2]} /><meshStandardMaterial map={sign} roughness={0.6} /></mesh>
    <mesh geometry={tree} castShadow receiveShadow><Painted rough={0.4} metal={0.35} /></mesh>
    <Pipe pts={[[C.x - 3, 0.6, C.z + 4.6], [C.x - 3, 0.6, W.z - 1], [W.x + 1.4, 0.6, W.z - 1], [W.x + 1.4, 1.55, W.z], [W.x + 1.32, 1.55, W.z]]} r={0.12} color="#e2e1da" />
  </group>
}

export function CaptureUnit({ rich = 0.6, hot = 0 }: { rich?: number; hot?: number }) {
  return <group>
    <Absorber rich={rich} />
    <Regenerator hot={hot} />
    <Exchange />
    <FlueDuct />
    <Boiler />
    <CompressorWell />
  </group>
}

// ---------- 井下 ----------
const FACE = PIT.z0 + 0.02
/** 井筒：贴着剖面的一根钢管，外面一圈水泥环；底部射孔段 */
export function Wellbore() {
  const yb = depthY(PIT_DEPTH - 30), W = CCS.well
  return <group position={[W.x, 0, FACE]}>
    <mesh position={[0, yb / 2, 0]}><cylinderGeometry args={[0.55, 0.55, -yb, 24, 1, false, -Math.PI / 2, Math.PI]} /><meshStandardMaterial color="#b9b7b0" roughness={0.9} side={THREE.DoubleSide} /></mesh>
    <mesh position={[0, yb / 2, 0.12]}><cylinderGeometry args={[0.28, 0.28, -yb, 20, 1, false, -Math.PI / 2, Math.PI]} /><Metal kind="steel" grain="brushed" /></mesh>
    <mesh position={[0, yb / 2, 0.02]}><planeGeometry args={[0.34, -yb]} /><meshStandardMaterial color="#20262a" roughness={0.6} /></mesh>
  </group>
}
/** 剖面左边的三根标尺：深度（m）、压强（MPa）、温度（℃）。数由传进来的函数算 */
export function Rulers({ x, p, T }: { x: number; p: (d: number) => number; T: (d: number) => number }) {
  const tex = useMemo(() => {
    const W = 600, Hh = 2400, { g, t } = screenCanvas(W, Hh)
    g.fillStyle = 'rgba(16,20,24,0.82)'; g.fillRect(0, 0, W, Hh)
    const y = (d: number) => 60 + d / PIT_DEPTH * (Hh - 80)
    const cols = [{ x: 30, name: '深度 m', v: (d: number) => String(d) }, { x: 230, name: '压强 MPa', v: (d: number) => p(d).toFixed(1) }, { x: 430, name: '温度 ℃', v: (d: number) => T(d).toFixed(0) }]
    g.font = `600 38px ${FONT}`; g.fillStyle = '#ffffff'; g.textBaseline = 'middle'
    for (const c of cols) { g.fillText(c.name, c.x, 30); g.fillStyle = '#ffffff'; g.fillRect(c.x + 10, y(0), 6, y(1500) - y(0)) }
    for (let d = 0; d <= 1500; d += 100) {
      const big = d % 500 === 0
      for (const c of cols) { g.fillStyle = '#ffffff'; g.fillRect(c.x + 10, y(d) - 2, big ? 40 : 24, 4); if (big || d % 100 === 0) { g.font = `${big ? 700 : 500} ${big ? 40 : 30}px ${FONT}`; g.fillStyle = big ? '#ffffff' : 'rgba(255,255,255,0.7)'; g.fillText(c.v(d), c.x + 58, y(d)) } }
    }
    t.needsUpdate = true
    return t
  }, [p, T])
  const h = -depthY(PIT_DEPTH), w = h * 600 / 2400
  return <mesh position={[x, -h / 2 + 0.2, FACE + 0.05]}><planeGeometry args={[w, h]} /><meshBasicMaterial map={tex} transparent toneMapped={false} /></mesh>
}
/** 各地层的名字（贴在剖面右边） */
export const strataLabels = () => STRATA.map(s => ({ name: s.name, y: depthY((s.d0 + Math.min(s.d1, 1500)) / 2) }))

/** 注进储层的二氧化碳：一团。super 超临界（浓稠、小）还是气体（稀薄、大）；k 0–1 注了多少 */
export function Plume({ depth, sup, k }: { depth: number; sup: boolean; k: number }) {
  const tex = useMemo(() => {
    const S = 256, { g, t } = screenCanvas(S, S), r = rng(sup ? 3 : 7)
    const q = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2)
    q.addColorStop(0, sup ? 'rgba(255,150,70,0.95)' : 'rgba(255,190,140,0.55)'); q.addColorStop(0.75, sup ? 'rgba(255,130,60,0.8)' : 'rgba(255,180,130,0.35)'); q.addColorStop(1, 'rgba(255,160,100,0)')
    g.fillStyle = q; g.fillRect(0, 0, S, S)
    for (let i = 0; i < (sup ? 900 : 260); i++) { const a = r() * 6.28, rr = Math.sqrt(r()) * S * 0.45; g.fillStyle = sup ? 'rgba(255,240,220,0.5)' : 'rgba(255,255,255,0.65)'; g.beginPath(); g.arc(S / 2 + Math.cos(a) * rr, S / 2 + Math.sin(a) * rr, sup ? 1.6 : 2.4, 0, 7); g.fill() }
    t.needsUpdate = true; return t
  }, [sup])
  // 气体：贴着盖层底下摊开一大片；超临界：一小团
  const w = (sup ? (depth > 1000 ? 9 : 11) : 30) * k, h = (sup ? (depth > 1000 ? 3.2 : 3.8) : 4.2) * k
  const y = sup ? depthY(depth) : Math.min(depthY(depth), depthY(455) - h / 2)
  if (k < 0.02) return null
  return <mesh position={[CCS.well.x + (sup ? 0 : 3), y, FACE + 0.08]} renderOrder={3}><planeGeometry args={[w, h]} /><meshBasicMaterial map={tex} transparent depthWrite={false} toneMapped={false} /></mesh>
}
/** 孔隙放大窗：砂粒之间的孔隙里，二氧化碳是稀疏的气还是浓稠的超临界流体（示意） */
export function PoreWindow({ x, y, sup, show }: { x: number; y: number; sup: boolean | null; show: boolean }) {
  const tex = useMemo(() => {
    const S = 512, { g, t } = screenCanvas(S, S), r = rng(19)
    g.fillStyle = sup === null ? '#4f6f86' : sup ? '#c25a24' : '#6f8fa6'; g.fillRect(0, 0, S, S)
    if (sup === false) for (let i = 0; i < 130; i++) { g.fillStyle = 'rgba(255,170,110,0.95)'; g.beginPath(); g.arc(r() * S, r() * S, 5, 0, 7); g.fill() }
    if (sup) for (let i = 0; i < 900; i++) { g.fillStyle = 'rgba(255,200,150,0.9)'; g.beginPath(); g.arc(r() * S, r() * S, 4, 0, 7); g.fill() }
    const r2 = rng(23)
    for (let i = 0; i < 60; i++) { const cx = r2() * S, cy = r2() * S, R = 34 + r2() * 30; g.fillStyle = `rgb(${200 + r2() * 30},${176 + r2() * 30},${120 + r2() * 30})`; g.beginPath(); for (let a = 0; a <= 10; a++) { const t2 = a / 10 * Math.PI * 2, rr = R * (0.8 + r2() * 0.3); g.lineTo(cx + Math.cos(t2) * rr, cy + Math.sin(t2) * rr) } g.fill(); g.strokeStyle = 'rgba(90,70,40,0.6)'; g.lineWidth = 3; g.stroke() }
    // 圆形的窗框
    const out = screenCanvas(S, S); out.g.save(); out.g.beginPath(); out.g.arc(S / 2, S / 2, S / 2 - 10, 0, 7); out.g.clip(); out.g.drawImage(g.canvas, 0, 0); out.g.restore()
    out.g.strokeStyle = '#ffffff'; out.g.lineWidth = 12; out.g.beginPath(); out.g.arc(S / 2, S / 2, S / 2 - 10, 0, 7); out.g.stroke()
    t.dispose(); out.t.needsUpdate = true; return out.t
  }, [sup])
  if (!show) return null
  return <mesh position={[x, y, FACE + 0.3]} renderOrder={4}><circleGeometry args={[7, 48]} /><meshBasicMaterial map={tex} transparent toneMapped={false} /></mesh>
}
