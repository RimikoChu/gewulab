// 激素调节和稳态 · 第 4 课的场景：糖耐量检查室。半透明的受检者坐在采血椅上，手里一杯葡萄糖水；从他的胰腺引出放大的胰岛，从肝引出一角肝细胞，同一根血管把它们连起来。
import { useMemo } from 'react'
import * as THREE from 'three'
import { type Label } from '@/lab-kit'
import { SIT_Y, Seated } from './body'
import { Chair, Glucometer } from './chair'
import { Cup } from './gear'
import { Islet, Liver } from './islet'
import type { V3 } from './kit'
import { wet } from './mats'
import { Room, X } from './world'

const P: V3 = [X.four - 4.7, 0, -0.6], ROT = 0.42
const IS: V3 = [X.four + 2.7, 10.0, -0.5], LV: V3 = [X.four + 3.0, 3.6, 0.2]
/** 从身体里的一处引到放大图的一束淡光 */
export function Beam({ from, to, r, color = '#bfe9ff' }: { from: V3; to: V3; r: number; color?: string }) {
  const g = useMemo(() => { const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to), d = b.clone().sub(a), c = new THREE.CylinderGeometry(r, 0.12, d.length(), 40, 1, true); c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())); const m = a.add(b).multiplyScalar(0.5); c.translate(m.x, m.y, m.z); return c }, [from, to, r])
  return <mesh geometry={g} renderOrder={3}><meshBasicMaterial color={color} transparent opacity={0.07} depthWrite={false} side={THREE.DoubleSide} /></mesh>
}
/** 身体坐标里的一点在世界里的位置 */
export const inBody = (p: V3, at: V3, rot: number, y0: number): V3 => [at[0] + p[0] * Math.cos(rot) + p[2] * Math.sin(rot), at[1] + y0 + p[1], at[2] - p[0] * Math.sin(rot) + p[2] * Math.cos(rot)]

interface Props { g: number; ins: number; glu: number; store: number; flow: number; hurt: boolean; raise: number; cup: number; run: boolean; read: string; tag: string | null }
export function Exhibit4({ g, ins, glu, store, flow, hurt, raise, cup, run, read }: Props) {
  const muscle = useMemo(() => wet('#c8484a', { transparent: true, opacity: 0.7 }), [])
  muscle.emissive.set('#ff5a3c'); muscle.emissiveIntensity = run ? 0.7 : 0
  const pan = inBody([0.3, 1.4, 0.1], P, ROT, SIT_Y), liv = inBody([-0.5, 2.0, 0.6], P, ROT, SIT_Y)
  return <>
    <group position={P} rotation-y={ROT}><Chair /><group position={[2.5, 6.35, 3.3]} rotation={[-0.75, -0.1, 0]} scale={0.9}><Glucometer text={read} /></group></group>
    <Seated position={[P[0], P[1] + SIT_Y, P[2]]} rotation={ROT} look={{ show: ['brain', 'heart', 'liver', 'stomach', 'pan', 'kidney', 'gut', 'thy'], hi: { pan: 0.7, liver: flow ? 0.6 : 0.2, stomach: cup < 1 && cup > 0 ? 0.6 : 0 }, dim: 0.35, beat: run ? 2 : 1.1, raise }} inHand={<Cup fill={cup} />}>
      {[-1, 1].map(s => <mesh key={s} position={[s * 0.92, 0.1, 2.2]} rotation-x={Math.PI / 2} material={muscle}><capsuleGeometry args={[0.42, 2.4, 8, 20]} /></mesh>)}
    </Seated>
    <Beam from={pan} to={[IS[0], IS[1], IS[2] - 1.2]} r={3.2} /><Beam from={liv} to={[LV[0], LV[1], LV[2] - 0.6]} r={2.2} color="#ffd9c2" />
    <group position={IS}><Islet ins={ins} glu={glu} g={g} hurt={hurt} /></group>
    <group position={LV}><Liver store={store} flow={flow} vessel /></group>
  </>
}
export default function Scene4(q: Props) {
  const { ins, glu, hurt, run, read, tag } = q
  const up = (o: V3, p: V3): V3 => [o[0] + p[0], o[1] + p[1], o[2] + p[2]]
  const labels: Label[] = [
    { id: 'b', at: up(IS, [-2.5, 2.5, 0.6]), ax: 1, className: `scene-tag -translate-y-1/2 ${ins > 110 && !hurt ? 'key' : ''}`, children: <><small>中间，多</small>胰岛 B 细胞{hurt ? '，受损' : ''}</> },
    { id: 'a', at: up(IS, [-2.5, -1.5, 0.8]), ax: 1, className: `scene-tag -translate-y-1/2 ${glu > 110 ? 'key' : ''}`, children: <><small>周边，少</small>胰岛 A 细胞</> },
    { id: 'l', at: up(LV, [2.2, 2.5, 0.9]), ax: 0.5, className: 'scene-tag -translate-y-1/2', children: <><small>肝细胞里的</small>糖原</> },
    { id: 'm', at: inBody([2.5, 3.2, 3.3], P, ROT, SIT_Y), ax: 0.5, className: 'scene-tag -translate-y-1/2', style: { opacity: read === '--' ? 0 : 1 }, children: <><small>血糖</small>{read}</> },
    { id: 'run', at: inBody([0.2, -0.9, 4.6], P, ROT, SIT_Y), ax: 0.5, className: 'scene-tag key -translate-y-1/2', style: { opacity: run ? 1 : 0 }, children: '骨骼肌在消耗葡萄糖' },
    { id: 'tag', at: up(IS, [0.4, 3.75, 0]), ax: 0.5, className: 'scene-tag key -translate-y-1/2', style: { opacity: tag ? 1 : 0 }, children: tag ?? '' },
    { id: 'n', at: up(IS, [1.6, 3.9, 0]), ax: 0.5, name: true, className: 'scene-name', children: '放大的胰岛' },
  ]
  return <Room at="four" labels={labels}><Exhibit4 {...q} /></Room>
}
