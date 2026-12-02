// 酶和细胞呼吸 · 第 3 课的器材：化验室右格。三只恒温水浴锅并排（0 ℃ 冰水、60 ℃、100 ℃ 沸水），冰水和沸水里各泡着一支淀粉酶试管；
// 前面左边一排六支温度试管（滴了碘液，剩下的淀粉越多越蓝），右边一排五支 pH 试管（过氧化氢酶，冒泡的多少）；
// 60 ℃ 锅后面两只放大的酶模型：冰过的形状没变，煮过的散成一团。
import { useMemo, useRef, type MutableRefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Contact, TestTube, TubeRack, WaterBath, slot } from './gear'
import { lerp, rng, smooth, type V3 } from './kit'
import { M } from './layout'
import { PHS, TEMPS, activityPH, activityT, recover, starchLeft } from './physics'

const BW = 0.22, BH = 0.16
export const BATHS: { x: number; T: number; label: string }[] = [{ x: -0.33, T: 0, label: '0.0' }, { x: 0, T: 60, label: '60.0' }, { x: 0.33, T: 100, label: '100.0' }]
export const RACK_T: V3 = [-0.165 * M, 0, 0.27 * M], RACK_P: V3 = [0.165 * M, 0, 0.27 * M]
export const tubeT = (i: number): V3 => { const s = slot(i, 6, 0.03); return [RACK_T[0] + s[0], RACK_T[1] + s[1], RACK_T[2] + s[2]] }
export const tubeP = (i: number): V3 => { const s = slot(i, 5, 0.03); return [RACK_P[0] + s[0], RACK_P[1] + s[1], RACK_P[2] + s[2]] }
/** 冰水、沸水里那两支试管的位置，和放回 60 ℃ 后的位置 */
const IN = (bx: number, dx = 0): V3 => [(bx + dx) * M, (BH - 0.085) * M, -0.01 * M]
const SPEC = [{ from: IN(-0.33), to: IN(0, -0.05) }, { from: IN(0.33), to: IN(0, 0.05) }]
export const MODELS: V3[] = [[-0.07 * M, 0.25 * M, -0.06 * M], [0.08 * M, 0.25 * M, -0.06 * M]]
const IODINE = new THREE.Color('#1d2a78'), AMBER = new THREE.Color('#c8a24a')
/** 碘液检验的颜色：剩下的淀粉越多越蓝 */
export const iodineColor = (left: number) => AMBER.clone().lerp(IODINE, Math.min(1, left * 1.1)).getStyle()

/** 酶模型：完整的是一团紧凑的小球；失活的沿一条乱走的链散开 */
function useEnzyme(seed: number) {
  return useMemo(() => {
    const r = rng(seed), R = 0.045 * M, tight: V3[] = [], loose: V3[] = []
    let p: V3 = [0, 0, 0]
    for (let i = 0; i < 70; i++) {
      let q: V3; do { q = [(r() * 2 - 1) * R * 1.2, (r() * 2 - 1) * R, (r() * 2 - 1) * R] } while ((q[0] / (R * 1.2)) ** 2 + (q[1] / R) ** 2 + (q[2] / R) ** 2 > 1)
      tight.push(q)
      const a = r() * Math.PI * 2, b = (r() - 0.5) * 1.6, step = 0.017 * M
      p = [p[0] + Math.cos(a) * Math.cos(b) * step, p[1] + Math.sin(b) * step, p[2] + Math.sin(a) * Math.cos(b) * step * 0.6]
      loose.push([p[0] * 1.0, p[1] * 0.8, p[2]])
    }
    const cx = loose.reduce((s, v) => s + v[0], 0) / loose.length, cy = loose.reduce((s, v) => s + v[1], 0) / loose.length, cz = loose.reduce((s, v) => s + v[2], 0) / loose.length
    return { tight, loose: loose.map(v => [v[0] - cx, v[1] - cy, v[2] - cz] as V3) }
  }, [seed])
}
function Enzyme({ broken, show, seed }: { broken: MutableRefObject<number>; show: number; seed: number }) {
  const { tight, loose } = useEnzyme(seed)
  const mesh = useMemo(() => { const m = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 9), new THREE.MeshPhysicalMaterial({ roughness: 0.4, clearcoat: 0.5 }), tight.length); const c = new THREE.Color(); for (let i = 0; i < tight.length; i++) m.setColorAt(i, c.set(['#7a5aa6', '#8c69b8', '#6c4f96', '#9a7cc4'][i % 4])); return m }, [tight])
  const o = useMemo(() => new THREE.Object3D(), [])
  useFrame(st => {
    const k = broken.current, s = show
    for (let i = 0; i < tight.length; i++) { const a = tight[i], b = loose[i]; o.position.set(lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)); o.scale.setScalar(0.013 * M * s); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix) }
    mesh.instanceMatrix.needsUpdate = true; mesh.rotation.y = st.clock.elapsedTime * 0.3
  })
  return <primitive object={mesh} />
}

export interface Run3 { measure: MutableRefObject<number>; back: MutableRefObject<number> }
/** mode：在测哪条曲线；doneT、doneP：两条曲线测完没有；backs：放回 60 ℃ 做过几次；hi：点亮哪一支 */
export function Bench3({ run, mode, doneT, doneP, backs, hi, measuring }: { run: Run3; mode: 'T' | 'pH'; doneT: boolean; doneP: boolean; backs: number; hi: number | null; measuring: boolean }) {
  const moving = [useRef<THREE.Group>(null), useRef<THREE.Group>(null)]
  const brk = [useRef(0), useRef(0)]
  useFrame(() => {
    for (let k = 0; k < 2; k++) {
      const g = moving[k].current; if (!g) continue
      const p = backs > k ? 1 : backs === k ? run.back.current : 0, mv = smooth(0.05, 0.5, p), lift = Math.sin(mv * Math.PI) * 0.22 * M
      const a = SPEC[k].from, b = SPEC[k].to
      g.position.set(lerp(a[0], b[0], mv), lerp(a[1], b[1], mv) + lift, lerp(a[2], b[2], mv))
      brk[k].current = k === 1 ? smooth(0, 0.3, backs > 1 ? 1 : backs === 1 ? run.back.current : 0) : 0
    }
  })
  // 温度试管：测到第几支（测的过程中一支一支变色）
  const nT = doneT ? 6 : mode === 'T' && measuring ? Math.floor(run.measure.current * 6.99) : 0
  const nP = doneP ? 5 : mode === 'pH' && measuring ? Math.floor(run.measure.current * 5.99) : 0
  const backColor = (k: number) => backs > k || (backs === k && run.back.current > 0.6) ? iodineColor(starchLeft(recover(k ? 100 : 0))) : '#e4ecee'
  return <group>
    {BATHS.map(b => <group key={b.T} position={[b.x * M, 0, 0]}><WaterBath temp={b.label} w={BW} h={BH} holes={b.T === 60 ? 2 : 1} ice={b.T === 0} boil={b.T === 100} /><Contact w={0.28} d={0.26} /></group>)}
    {/* 冰水、沸水里的两支淀粉酶试管（放回 60 ℃ 后滴碘液） */}
    {SPEC.map((_, k) => <group key={k} ref={moving[k]} position={SPEC[k].from}><TestTube no={k ? '煮' : '冰'} fill={0.05} color={backColor(k)} opacity={backColor(k) === '#e4ecee' ? 0.4 : 0.85} /></group>)}
    {/* 温度试管：0、20、40、60、80、100 ℃ */}
    <group position={RACK_T}><TubeRack n={6} pitch={0.03} /><Contact w={0.24} d={0.1} /></group>
    {TEMPS.map((T, i) => <group key={T} position={tubeT(i)}><TestTube no={`${T}`} fill={0.045} color={i < nT ? iodineColor(starchLeft(activityT(T))) : '#e4ecee'} opacity={i < nT ? 0.85 : 0.4} glow={mode === 'T' && hi === i ? 0.35 : 0} /></group>)}
    {/* pH 试管：3、5、7、9、11 */}
    <group position={RACK_P}><TubeRack n={5} pitch={0.03} /><Contact w={0.2} d={0.1} /></group>
    {PHS.map((ph, i) => { const a = activityPH(ph), on = i < nP; return <group key={ph} position={tubeP(i)}><TestTube no={`${ph}`} fill={0.04} color="#e6eff1" bubbles={on ? a * 3 : 0} foam={on ? a * 0.03 : 0} glow={mode === 'pH' && hi === i ? 0.35 : 0} /></group> })}
    {/* 两只放大的酶模型：放回 60 ℃ 时出现 */}
    {[0, 1].map(k => backs > k || (backs === k && run.back.current > 0) ? <group key={k} position={MODELS[k]}><Enzyme broken={brk[k]} show={1} seed={k ? 23 : 17} /></group> : null)}
  </group>
}
