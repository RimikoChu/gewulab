// 激素调节和稳态 · 第 5 课的场景：甲状腺诊室里一尊大头像。透明的头颈里，正中剖开的脑、下丘脑、垂体、甲状腺自上而下排成一条线，用血管连着；
// 三种激素是三种颜色的小点，密度就是多少；甲状腺激素返回去抑制上面两级的两条线画在脑后。腺体画大了（示意）。
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { type Label } from '@/lab-kit'
import { bustGen } from './body'
import { Flow } from './flow'
import { useJob } from './job'
import type { V3 } from './kit'
import { gel, ghostMat } from './mats'
import type { Axis } from './physics'
import { curveOf } from './sdf'
import { HYPO, HalfBrain, PIT, Thyroid } from './thyroid'
import { Room, X } from './world'

export const AX = { trh: '#c58bff', tsh: '#4cc3ff', th: '#ffb43a' }
const S = 2.55, ROT = -0.95, AT: V3 = [X.five - 0.6, 5.7 - 4.0 * S, 0]
const THY: V3 = [0.02, 5.18, 0.3], THS = 0.52
/** 头像坐标里的一点在世界里的位置 */
const W = (p: V3): V3 => [AT[0] + S * (p[0] * Math.cos(ROT) + p[2] * Math.sin(ROT)), AT[1] + S * p[1], AT[2] + S * (-p[0] * Math.sin(ROT) + p[2] * Math.cos(ROT))]
const L = { port: [[0.2, 6.82, 0.2], [0.24, 6.6, 0.28], [0.2, 6.42, 0.34]] as V3[], down: [[0.16, 6.3, 0.3], [0.42, 6.12, 0.12], [0.5, 5.85, 0.0], [0.5, 5.6, 0.12], [0.42, 5.35, 0.42]] as V3[], mouth: [[0, 6.33, 1.0], [0.02, 6.2, 0.6], [0.05, 5.9, 0.25], [0.25, 5.5, -0.05], [0.35, 5.0, 0.05]] as V3[] }
/** 抑制线：从甲状腺出来，绕到脑后，回到垂体、下丘脑 */
const backLine = (end: V3, out: number): V3[] => { const a = W([0.36, 5.05, 0.1]), e = W(end); return [a, [a[0] + 1.7, a[1] - 0.25, a[2] + 0.8], [a[0] + out, a[1] + 1.2, a[2] + 0.9], [a[0] + out, (a[1] + e[1]) / 2 + 0.8, a[2] + 0.9], [a[0] + out - 0.6, e[1] - 0.1, a[2] + 0.9], [e[0] + 1.4, e[1], e[2] + 0.5], [e[0] + 0.42, e[1], e[2] + 0.3]] }
const TO_PIT = backLine(PIT, 4.0), TO_HYPO = backLine(HYPO, 4.9)

function Inhibit({ pts, k }: { pts: V3[]; k: number }) {
  const g = useMemo(() => { const c = curveOf(pts, 0.4), e = c.getPointAt(1), d = c.getTangentAt(1); const bar = new THREE.BoxGeometry(0.1, 0.95, 0.12); bar.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), d)); bar.translate(e.x, e.y, e.z); return mergeGeometries([new THREE.TubeGeometry(c, 120, 0.065, 8), bar]) }, [pts])
  const m = useMemo(() => new THREE.MeshBasicMaterial({ color: AX.th, transparent: true, toneMapped: false, depthTest: false }), []), cur = useRef(0)
  useFrame((_, dt) => { cur.current += (k - cur.current) * (1 - Math.exp(-Math.min(dt, 0.05) / 0.6)); m.opacity = 0.1 + 0.85 * Math.min(1, cur.current) })
  return <mesh geometry={g} material={m} renderOrder={11} />
}
interface Props { a: Axis; pit: boolean; size: number; extra: boolean; lit: number; sel: number | null; show: boolean }
export function Bust({ a, pit, size, extra, lit, sel }: Props) {
  const geo = useJob('bust', bustGen), m = useMemo(() => ({ ghost: ghostMat('#a9e2ee', 0.05, 0.75), ves: gel('#d8474d', 0.45) }), [])
  const g = useMemo(() => ({ ves: mergeGeometries([new THREE.TubeGeometry(curveOf(L.port), 20, 0.05, 10), new THREE.TubeGeometry(curveOf(L.down), 60, 0.06, 12)]), stand: new THREE.CylinderGeometry(3.6, 3.75, 5.5, 72), top: new THREE.CylinderGeometry(3.8, 3.8, 0.3, 72) }), [])
  const on = (i: number) => sel === i ? 1 : lit > i ? 0.45 : 0.15
  return <group>
    <mesh geometry={g.stand} position={[AT[0], 2.75, 0]} castShadow receiveShadow><meshStandardMaterial color="#d9ddd9" roughness={0.55} /></mesh>
    <mesh geometry={g.top} position={[AT[0], 5.55, 0]} castShadow receiveShadow><meshStandardMaterial color="#b98d5f" roughness={0.45} /></mesh>
    <group position={AT} rotation-y={ROT} scale={S}>
      <HalfBrain hypo={sel === 0 ? 1 : Math.max(on(0), (a.trh - 100) / 100)} pitGlow={sel === 1 ? 1 : Math.max(on(1), (a.tsh - 100) / 100)} pit={pit} />
      <mesh geometry={g.ves} material={m.ves} renderOrder={6} />
      <group position={THY} scale={THS}><Thyroid size={size} glow={sel === 2 ? 1 : on(2) * 0.6} /></group>
      <Flow path={L.port} n={26} density={a.trh / 200} speed={0.28} size={0.026} color={AX.trh} spread={0.05} seed={2} />
      <Flow path={L.down} n={70} density={a.tsh / 190} speed={0.14} size={0.03} color={AX.tsh} spread={0.06} seed={3} />
      <Flow path={L.mouth} n={40} density={extra ? 1 : 0} speed={0.16} size={0.034} color={AX.th} spread={0.05} seed={6} />
      {geo && <mesh geometry={geo} material={m.ghost} renderOrder={8} />}
    </group>
    <Inhibit pts={TO_PIT} k={a.th / 170} /><Inhibit pts={TO_HYPO} k={a.th / 170} />
    <Flow path={TO_PIT} n={60} density={a.th / 200} speed={0.07} size={0.1} color={AX.th} spread={0.14} seed={4} band={[0, 0.97]} />
    <Flow path={TO_HYPO} n={70} density={a.th / 200} speed={0.06} size={0.1} color={AX.th} spread={0.14} seed={5} band={[0, 0.97]} />
  </group>
}
export default function Scene5(q: Props) {
  const tag = (id: string, i: number, at: V3, ax: number, name: string, sub: string): Label => ({ id, at, ax, className: `scene-tag -translate-y-1/2 ${q.sel === i ? 'key' : ''}`, children: <><small>{sub}</small>{name}</> })
  const h = W(HYPO), p = W(PIT), t = W(THY)
  const labels: Label[] = [
    tag('h', 0, [h[0] - 0.75, h[1] + 0.05, h[2] + 1.5], 1, '下丘脑', q.lit > 0 ? '分泌 TRH' : '第一级'),
    tag('p', 1, [p[0] - 0.75, p[1] - 0.2, p[2] + 1.5], 1, q.pit ? '垂体' : '垂体，已切除', q.lit > 1 ? '分泌 TSH' : '第二级'),
    tag('t', 2, [t[0] - 1.6, t[1] + 0.1, t[2] + 1], 1, '甲状腺', q.size > 1.2 ? '肿大了' : q.lit > 2 ? '分泌甲状腺激素' : '第三级'),
    { id: 'inh', at: [AT[0] + 5.4, (t[1] + p[1]) / 2 - 0.4, 1], ax: 0.5, className: 'scene-tag -translate-y-1/2', style: { opacity: q.lit > 2 ? 1 : 0 }, children: <><small>甲状腺激素</small>抑制</> },
  ]
  return <Room at="five" labels={labels}><Bust {...q} /></Room>
}
