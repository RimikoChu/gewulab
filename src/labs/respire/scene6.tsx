// 酶和细胞呼吸 · 第 6 课的分子：在放大的酵母细胞里跟着一个葡萄糖分子走完有氧呼吸的三个阶段。
// 葡萄糖（六个碳的环）→ 2 个丙酮酸（各三个碳）+ 4 个 [H]；丙酮酸进线粒体基质，和 6 个水一起拆成 6 个二氧化碳、20 个 [H]；
// 24 个 [H] 在内膜的嵴上和 6 个氧分子结合成 12 个水。分子的位置全由“走到第几阶段、走了多少”推出来，每帧重摆。
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { CRISTAE, CYTO_SPOT, MITO } from './cell'
import { lerp, rng, smooth, type V3 } from './kit'
import { CELL } from './layout'
import { count } from './physics'

const C = '#3a3f44', O = '#e0483a', Hc = '#f4f4f0', NADH = '#35c7b3'
const ball = (p: V3, r: number, c: string, key: string) => <mesh key={key} position={p}><sphereGeometry args={[r, 18, 14]} /><meshPhysicalMaterial color={c} roughness={0.3} clearcoat={0.6} /></mesh>
const Z = 0.6   // 分子都画在剖面前面一点，看得清
/** 几种分子的样子（原点在分子中心） */
const Glucose = () => <group>{Array.from({ length: 6 }, (_, k) => { const a = k * Math.PI / 3; return ball([Math.cos(a) * 0.36, Math.sin(a) * 0.36, 0], 0.15, C, `c${k}`) })}
  {Array.from({ length: 6 }, (_, k) => { const a = k * Math.PI / 3 + Math.PI / 6; return <mesh key={`b${k}`} position={[Math.cos(a) * 0.31, Math.sin(a) * 0.31, 0]} rotation-z={a}><boxGeometry args={[0.05, 0.3, 0.05]} /><meshStandardMaterial color="#cfd2d0" /></mesh> })}</group>
const Pyruvate = () => <group>{[-0.3, 0, 0.3].map((x, k) => ball([x, k === 1 ? 0.1 : 0, 0], 0.15, C, `c${k}`))}{ball([0.5, 0.22, 0], 0.12, O, 'o1')}{ball([0.05, 0.38, 0], 0.12, O, 'o2')}</group>
const Carrier = () => <group><mesh rotation-z={Math.PI / 2}><capsuleGeometry args={[0.13, 0.22, 6, 14]} /><meshPhysicalMaterial color={NADH} roughness={0.35} clearcoat={0.5} /></mesh>{ball([0.12, 0.17, 0], 0.09, Hc, 'h')}</group>
const CO2 = () => <group>{ball([0, 0, 0], 0.14, C, 'c')}{ball([-0.26, 0, 0], 0.13, O, 'o1')}{ball([0.26, 0, 0], 0.13, O, 'o2')}</group>
const H2O = ({ mark }: { mark?: boolean }) => <group>{ball([0, 0, 0], 0.15, O, 'o')}{ball([-0.17, -0.12, 0], 0.09, Hc, 'h1')}{ball([0.17, -0.12, 0], 0.09, Hc, 'h2')}{mark && <mesh><torusGeometry args={[0.26, 0.03, 8, 28]} /><meshBasicMaterial color="#ffe9a8" toneMapped={false} /></mesh>}</group>
const O2 = ({ mark }: { mark?: boolean }) => <group>{ball([-0.13, 0, 0], 0.14, O, 'a')}{ball([0.13, 0, 0], 0.14, O, 'b')}{mark && <mesh><torusGeometry args={[0.3, 0.03, 8, 28]} /><meshBasicMaterial color="#ffe9a8" toneMapped={false} /></mesh>}</group>
const Atp = () => <mesh><sphereGeometry args={[0.13, 14, 10]} /><meshBasicMaterial color="#ffd24a" toneMapped={false} /></mesh>

/** 位置换成世界坐标（相对 CELL） */
const w = (p: V3): V3 => [CELL[0] + p[0], CELL[1] + p[1], CELL[2] + p[2]]
const mito = (x: number, y: number): V3 => [MITO.at[0] + x, MITO.at[1] + y, Z]
const mix = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]
/** 阶段 k（1–3）里从 a 到 b 这一段的进度（0–1）；s 是“走到第几阶段”，0–3 连续 */
const ph = (s: number, k: number, a: number, b: number) => smooth(a, b, s - (k - 1))

const N_H = count(1, '[H]', 'give') + count(2, '[H]', 'give'), N_CO2 = count(2, 'CO₂', 'give'), N_W2 = count(2, 'H₂O', 'take'), N_O2 = count(3, 'O₂', 'take'), N_W3 = count(3, 'H₂O', 'give')
/** 嵴上的位置：第 i 个 [H]（或水）落在哪 */
const onCrista = (i: number): V3 => { const c = CRISTAE[i % CRISTAE.length], row = Math.floor(i / CRISTAE.length); return mito(c.x + (row - 1) * 0.28, c.s * (MITO.rin * 0.55 - row * 0.34)) }

export function Flow({ s, mark }: { s: { current: number }; mark: boolean }) {
  const r = useMemo(() => rng(9), [])
  const jit = useMemo(() => Array.from({ length: 80 }, () => [r() - 0.5, r() - 0.5, r() * 6] as V3), [r])
  const g = {
    glu: useRef<THREE.Group>(null), pyr: [useRef<THREE.Group>(null), useRef<THREE.Group>(null)],
    h: useRef<(THREE.Group | null)[]>([]), w2: useRef<(THREE.Group | null)[]>([]), co2: useRef<(THREE.Group | null)[]>([]), o2: useRef<(THREE.Group | null)[]>([]), w3: useRef<(THREE.Group | null)[]>([]), atp: useRef<(THREE.Group | null)[]>([]),
  }
  const put = (o: THREE.Object3D | null | undefined, p: V3, k: number, spin = 0) => { if (!o) return; o.visible = k > 0.01; o.position.set(...w(p)); o.scale.setScalar(Math.max(0.001, k)); o.rotation.z = spin }
  const CY: V3 = [CYTO_SPOT[0], CYTO_SPOT[1], Z]
  useFrame(st => {
    const S = s.current, t = st.clock.elapsedTime
    const wob = (i: number, a = 0.06): V3 => [Math.sin(t * 1.3 + jit[i][2]) * a, Math.cos(t * 1.1 + jit[i][2]) * a, 0]
    // 葡萄糖：从细胞外进来，停在细胞质基质里，然后断开
    const gIn = ph(S, 1, 0, 0.3), gOut = ph(S, 1, 0.42, 0.52)
    put(g.glu.current, mix([-6.4, 7.1, Z], CY, gIn), S < 1 ? 1 - gOut : 0, t * 0.4)
    // 两个丙酮酸
    for (let k = 0; k < 2; k++) {
      const born = ph(S, 1, 0.45, 0.6), into = ph(S, 2, 0, 0.35), gone = ph(S, 2, 0.38, 0.5)
      const a: V3 = [CY[0] + (k ? 0.7 : -0.7), CY[1] + (k ? -0.3 : 0.3), Z], b = mito(-2.6 + k * 1.2, -0.3 + k * 0.3)
      put(g.pyr[k].current, mix(a, b, into), born * (1 - gone), k ? 0.5 : -0.3)
    }
    // [H]：前 4 个在第一阶段产生，后 20 个在第二阶段产生；第三阶段都跑到嵴上，和氧结合后消失
    for (let i = 0; i < N_H; i++) {
      const first = i < 4, born = first ? ph(S, 1, 0.5, 0.7) : ph(S, 2, 0.4 + (i - 4) * 0.012, 0.65 + (i - 4) * 0.012)
      const a: V3 = first ? [CY[0] + Math.cos(i * 1.57 + 0.6) * 1.35, CY[1] + Math.sin(i * 1.57 + 0.6) * 1.0, Z] : mito(-2.3 + ((i - 4) % 5) * 1.15, -1.1 + Math.floor((i - 4) / 5) * 0.5)
      const go = ph(S, 3, 0.02 + i * 0.006, 0.4 + i * 0.006), gone = ph(S, 3, 0.62, 0.72)
      const p = mix(a, onCrista(i), go), j = wob(i)
      put(g.h.current[i], [p[0] + j[0], p[1] + j[1], p[2]], born * (1 - gone))
    }
    // 第二阶段用掉的 6 个水
    for (let i = 0; i < N_W2; i++) {
      const come = ph(S, 2, 0.05 + i * 0.02, 0.32), gone = ph(S, 2, 0.38, 0.5)
      put(g.w2.current[i], mix([-6 + (i % 3) * 0.7, -1.2 - Math.floor(i / 3) * 0.7, Z], mito(-2.0 + (i % 3) * 0.6, -1.3 + Math.floor(i / 3) * 1.6), come), (S >= 1 ? 1 : 0) * (1 - gone) * (S < 2 ? 1 : 0))
    }
    // 第二阶段放出的 6 个二氧化碳：从基质里飘出细胞
    for (let i = 0; i < N_CO2; i++) {
      const born = ph(S, 2, 0.42 + i * 0.03, 0.55 + i * 0.03), out = ph(S, 2, 0.6 + i * 0.03, 0.95)
      const a = mito(-2.2 + (i % 3) * 0.9, 0.6 - Math.floor(i / 3) * 0.7), b: V3 = [12.6 + (i % 2) * 0.9, 3.4 - i * 0.9, Z], j = wob(30 + i, 0.08)
      put(g.co2.current[i], mix(a, [b[0] + j[0], b[1] + j[1], b[2]], out), born, out * 1.5)
    }
    // 第三阶段：6 个氧分子从细胞外进来，到嵴上
    for (let i = 0; i < N_O2; i++) {
      const come = ph(S, 3, 0.05 + i * 0.03, 0.5), gone = ph(S, 3, 0.62, 0.72)
      put(g.o2.current[i], mix([13 + (i % 2), 7.5 - i * 0.6, Z], onCrista(i * 4 + 1), come), (S >= 2 ? 1 : 0) * (1 - gone), t * 0.6 + i)
    }
    // 12 个水在嵴上生成
    for (let i = 0; i < N_W3; i++) { const born = ph(S, 3, 0.64 + i * 0.01, 0.8 + i * 0.01), p = onCrista(i * 2), j = wob(50 + i, 0.05); put(g.w3.current[i], [p[0] + j[0], p[1] + j[1] + 0.1, p[2] + 0.1], born) }
    // ATP：第一、二阶段各一点，第三阶段一大片
    const at = g.atp.current
    for (let i = 0; i < at.length; i++) {
      const k = i < 2 ? 1 : i < 4 ? 2 : 3, born = ph(S, k, k === 3 ? 0.7 + (i - 4) * 0.008 : 0.6, k === 3 ? 0.82 + (i - 4) * 0.008 : 0.75)
      const p: V3 = k === 1 ? [CY[0] - 0.3 + i * 0.6, CY[1] - 1.5, Z] : k === 2 ? mito(1.6 + (i - 2) * 0.6, 0.9) : onCrista((i - 4) + 3)
      const pulse = 0.85 + Math.sin(t * 4 + i) * 0.15
      put(at[i], [p[0], p[1] + (k === 3 ? 0.28 : 0), p[2] + 0.15], born * pulse)
    }
  })
  return <group>
    <group ref={g.glu}><Glucose /></group>
    {g.pyr.map((ref, k) => <group key={k} ref={ref}><Pyruvate /></group>)}
    {Array.from({ length: N_H }, (_, i) => <group key={i} ref={e => { g.h.current[i] = e }}><Carrier /></group>)}
    {Array.from({ length: N_W2 }, (_, i) => <group key={i} ref={e => { g.w2.current[i] = e }}><H2O /></group>)}
    {Array.from({ length: N_CO2 }, (_, i) => <group key={i} ref={e => { g.co2.current[i] = e }}><CO2 /></group>)}
    {Array.from({ length: N_O2 }, (_, i) => <group key={i} ref={e => { g.o2.current[i] = e }}><O2 mark={mark} /></group>)}
    {Array.from({ length: N_W3 }, (_, i) => <group key={i} ref={e => { g.w3.current[i] = e }}><H2O mark={mark} /></group>)}
    {Array.from({ length: 4 + 28 }, (_, i) => <group key={i} ref={e => { g.atp.current[i] = e }}><Atp /></group>)}
  </group>
}
/** 场景里标签的位置（世界坐标） */
/** 线粒体各部分的位置（按 ← → 依次认） */
export const MITO_PARTS: { name: string; at: V3 }[] = [
  { name: '外膜', at: w(mito(-1.0, MITO.r)) }, { name: '内膜', at: w(mito(-4.1, -0.2)) }, { name: '嵴', at: w(mito(CRISTAE[4].x, MITO.rin * 0.5)) }, { name: '基质', at: w(mito(1.2, -0.3)) },
]
export const SPOTS6 = { cyto: w([CYTO_SPOT[0], CYTO_SPOT[1] + 1.4, Z]), matrix: w(mito(-0.5, -2.0)), inner: w(mito(2.6, MITO.r + 0.3)), out: w([12.8, 4.6, Z]) }
