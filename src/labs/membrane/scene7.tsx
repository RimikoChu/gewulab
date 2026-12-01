// 物质进出细胞 · 第 7 课的画面：膜右端。胞吞：一个颗粒贴到膜上，膜向里凹、包住它、掐断，成为一个囊泡；
// 胞吐：高尔基体送来的囊泡贴上细胞膜、融为一体，把里面的蛋白质吐到外面。整个过程大分子始终在膜的“同一侧”。坐标相对 MEM。
import { useMemo, useRef, type MutableRefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { clamp, ease, lerp, type V3 } from './kit'
import { GOLGI, LIP, MiniVesicle, VES, live } from './mem'
import { molGeo, molMat } from './mol'

export type Act = { kind: 'endo' | 'exo' | 'stuck' | 'none' }
const R = VES.r, FLAT = R + LIP.y + 0.05, DOWN = -R - 3.4, ENDO_DX = -5.2
/** 高尔基体顶上那个准备出发的囊泡 */
export const BUD: V3 = [GOLGI[0] - 0.8, GOLGI[1] + 6.6, GOLGI[2] + 4.2]
const MID: V3 = [VES.x, -R - 3.4, 0]

function useMol(kind: 'prot' | 'food') { return useMemo(() => molGeo(kind), [kind]) }

/** act：正在做的动作；p：它的进度（每帧读）；endos：已经吞进来的囊泡个数；trace：第几次胞吐要画轨迹 */
export function Scene7({ act, p, endos, exos, trace, holding }: { act: Act; p: MutableRefObject<number>; endos: number; exos: number; trace: boolean; holding: boolean }) {
  const food = useRef<THREE.Mesh>(null), bud = useRef<THREE.Group>(null), cargo = useRef<THREE.Group>(null)
  const prot = useMol('prot'), foodG = useMol('food'), mat = molMat()
  const tr = useMemo(() => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(600 * 3), 3)); g.setDrawRange(0, 0); const l = new THREE.Line(g, new THREE.LineDashedMaterial({ color: '#ffe9a8', dashSize: 0.25, gapSize: 0.18, toneMapped: false, depthTest: false })); l.renderOrder = 20; l.frustumCulled = false; return l }, [])
  const traceN = useRef(0)
  const v = useMemo(() => new THREE.Vector3(), [])
  useFrame(({ clock }) => {
    const k = p.current, t = clock.elapsedTime
    const ves = live.ves
    let budAt: V3 = BUD, budShow = true, cargoAt: V3 | null = null, cargoOpen = 0
    if (act.kind === 'endo') {
      // 颗粒落到膜上 → 膜凹进去包住它 → 掐断 → 囊泡往细胞里走
      const a = ease(clamp(k / 0.25)), b = ease(clamp((k - 0.25) / 0.45)), c = ease(clamp((k - 0.7) / 0.3))
      ves.free = k >= 0.7; ves.cy = k < 0.7 ? lerp(FLAT, -R, b) : lerp(-R, DOWN, c); ves.dx = k < 0.7 ? 0 : lerp(0, ENDO_DX, c)
      if (food.current) { food.current.visible = true; food.current.position.set(VES.x + ves.dx, k < 0.25 ? lerp(3.6, LIP.y + 1.3, a) : Math.min(LIP.y + 1.3, ves.cy + 0.1), -0.9) }
    } else if (act.kind === 'exo') {
      // 囊泡从高尔基体出发 → 到膜下面 → 贴上去 → 融合、张开 → 蛋白质出去
      const a = ease(clamp(k / 0.3)), b = ease(clamp((k - 0.3) / 0.2)), c = ease(clamp((k - 0.5) / 0.35))
      ves.dx = 0
      if (k < 0.3) { budAt = [lerp(BUD[0], MID[0], a), lerp(BUD[1], MID[1], a), lerp(BUD[2], MID[2], a)]; ves.free = true; ves.cy = -60; cargoAt = budAt }
      else { budShow = false; ves.free = k < 0.5; ves.cy = k < 0.5 ? lerp(MID[1], -R, b) : lerp(-R, FLAT, c); cargoAt = [VES.x, k < 0.5 ? ves.cy : ves.cy, -0.9]; cargoOpen = clamp((k - 0.58) / 0.42) }
      if (food.current) food.current.visible = false
    } else if (act.kind === 'stuck') {
      // 没有能量：囊泡在高尔基体顶上抖一抖，走不了
      budAt = [BUD[0] + Math.sin(t * 9) * 0.06 * (1 - k), BUD[1], BUD[2]]; cargoAt = budAt
    } else {
      if (food.current) { food.current.visible = endos === 0 || holding; if (holding) food.current.position.set(VES.x + ENDO_DX, DOWN + 0.1, -0.9); else food.current.position.set(VES.x + Math.sin(t * 0.5) * 0.3, 3.6 + Math.sin(t * 0.8) * 0.2, -0.9) }
    }
    if (act.kind !== 'endo' && act.kind !== 'none' && food.current) food.current.visible = false
    if (bud.current) { bud.current.visible = budShow; bud.current.position.set(...budAt) }
    // 囊泡里的三个蛋白质：张开以后往上走出去
    if (cargo.current) {
      cargo.current.visible = !!cargoAt
      if (cargoAt) cargo.current.children.forEach((m, i) => {
        const ox = (i - 1) * 0.7, oy = (i % 2) * 0.4 - 0.2
        m.position.set(cargoAt![0] + ox * (1 + cargoOpen), cargoAt![1] + oy + (4.2 + i * 0.4 - cargoAt![1]) * ease(cargoOpen), cargoAt![2] + (i === 1 ? -0.3 : 0.2))
        m.rotation.set(t * 0.4 + i, t * 0.3, 0)
      })
      // 第三次胞吐：给中间那个蛋白质拖一条轨迹线
      if (trace && act.kind === 'exo' && cargoAt) {
        const m = cargo.current.children[1]; v.copy(m.position)
        const pos = tr.geometry.attributes.position as THREE.BufferAttribute
        if (traceN.current < 600 && (traceN.current === 0 || v.distanceTo(new THREE.Vector3().fromBufferAttribute(pos, traceN.current - 1)) > 0.08)) { pos.setXYZ(traceN.current++, v.x, v.y, v.z + 0.8); pos.needsUpdate = true; tr.geometry.setDrawRange(0, traceN.current); tr.computeLineDistances() }
      }
    }
    if (!trace) { traceN.current = 0; tr.geometry.setDrawRange(0, 0) }
  })
  return <group>
    {/* 等着被吞的颗粒 */}
    <mesh ref={food} geometry={foodG} material={mat} />
    {/* 高尔基体顶上准备出发的囊泡 */}
    <group ref={bud}><group rotation-y={0}><MiniVesicle r={R + LIP.y + 0.15} /></group></group>
    <group ref={cargo}>{[0, 1, 2].map(i => <mesh key={i} geometry={prot} material={mat} scale={1.3} />)}</group>
    {/* 已经分泌出去的蛋白质：飘在膜外 */}
    {Array.from({ length: Math.min(12, exos * 3) }, (_, i) => <Floating key={i} i={i} geo={prot} mat={mat} />)}
    {/* 吞进来的囊泡：停在细胞质里，里面装着颗粒 */}
    {Array.from({ length: Math.max(0, endos - (holding ? 1 : 0)) }, (_, i) => <group key={i} position={[VES.x + ENDO_DX - i * 2.4, DOWN - i * 0.4, 0]}>
      <MiniVesicle r={R + LIP.y + 0.15} /><mesh geometry={foodG} material={mat} position-z={-0.9} />
    </group>)}
    <primitive object={tr} />
  </group>
}

/** 分泌到膜外的蛋白质：在膜外慢慢漂 */
function Floating({ i, geo, mat }: { i: number; geo: THREE.BufferGeometry; mat: THREE.Material }) {
  const m = useRef<THREE.Mesh>(null)
  useFrame(({ clock }) => { const t = clock.elapsedTime * 0.3 + i * 1.7; m.current?.position.set(VES.x - 4 + (i % 4) * 2.6 + Math.sin(t) * 0.5, 3.0 + (i % 3) * 0.7 + Math.sin(t * 1.3) * 0.3, -0.6 - (i % 2) * 1.4); m.current?.rotation.set(t, t * 0.7, 0) })
  return <mesh ref={m} geometry={geo} material={mat} scale={1.3} />
}
