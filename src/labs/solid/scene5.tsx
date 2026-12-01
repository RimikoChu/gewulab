// 立体几何 · 第 5 课的三维场景：楼板上屋架正中的中柱。一开始向东歪 5°。
// 磁性角尺贴在柱脚，一条边沿南北向或东西向的梁，一条边竖起来；角尺和柱之间的夹角画成一段橙色弧。
// 柱顶垂下一条铅垂线，落点离柱脚多远就标多少。转着量一圈时，角尺绕柱脚转，楼板上扫出一圈淡淡的射线。
import { RoundedBox } from '@react-three/drei'
import type { Label } from '@/lab-kit'
import At from './at'
import { Glove } from './gear'
import { Arc, C, Dash, Dot, Poly, RightMark, Seg } from './marks'
import { KingPost } from './site'
import { degText, fx, postAngle, SWEEP, type V3 } from './physics'
import { SLAB as S } from './spots'

const FOOT: V3 = [8, S + 0.11, 0]
const H = 3
/** 方位角（从正东起，往北为正，度）→ 楼板上的单位方向（世界坐标） */
export const dirOf = (az: number): V3 => [Math.cos(az * Math.PI / 180), 0, -Math.sin(az * Math.PI / 180)]

/** 磁性角尺：铸铝的 L 形，两条边各 0.6 m，竖边上一只水准泡。原点在直角处，横边沿 +x，竖边沿 +y */
function Square() {
  return <group>
    <RoundedBox args={[0.82, 0.06, 0.045]} radius={0.012} position={[0.41, 0.03, 0]} castShadow><meshStandardMaterial color="#d2452f" metalness={0.3} roughness={0.4} /></RoundedBox>
    <RoundedBox args={[0.06, 0.82, 0.045]} radius={0.012} position={[0.03, 0.41, 0]} castShadow><meshStandardMaterial color="#d2452f" metalness={0.3} roughness={0.4} /></RoundedBox>
    <mesh position={[0.11, 0.11, 0]}><boxGeometry args={[0.16, 0.16, 0.03]} /><meshStandardMaterial color="#c9ccce" metalness={0.8} roughness={0.38} /></mesh>
    <mesh position={[0.06, 0.42, 0.021]}><boxGeometry args={[0.03, 0.1, 0.006]} /><meshStandardMaterial color="#c8f060" emissive="#7a9a20" emissiveIntensity={0.4} transparent opacity={0.85} /></mesh>
    <mesh position={[0.45, 0.026, 0.021]}><boxGeometry args={[0.2, 0.03, 0.006]} /><meshStandardMaterial color="#d63a2a" roughness={0.5} /></mesh>
  </group>
}

export interface S5 { tilt: number; tiltAz: number; ruler: number; measured: boolean; sweep: number | null; pushing: boolean; done: boolean; view: 'postW' | 'postS' | 'postTop' | 'postFar' }

export default function Scene5({ st }: { st: S5 }) {
  const { tilt, tiltAz, ruler, measured, sweep, pushing, done, view } = st
  const t = tilt * Math.PI / 180, td = dirOf(tiltAz)
  const top: V3 = [FOOT[0] + H * Math.sin(t) * td[0], FOOT[1] + H * Math.cos(t), FOOT[2] + H * Math.sin(t) * td[2]]
  const pdir: V3 = [(top[0] - FOOT[0]) / H, (top[1] - FOOT[1]) / H, (top[2] - FOOT[2]) / H]
  const rAz = sweep === null ? ruler : sweep, d = dirOf(rAz)
  const ang = postAngle(tilt, rAz - tiltAz).angle, off = postAngle(tilt, 0).offset
  // 弧所在的平面：从角尺的横边转到柱
  const pd = pdir[0] * d[0] + pdir[2] * d[2], vv: V3 = [pdir[0] - pd * d[0], pdir[1], pdir[2] - pd * d[2]], vl = Math.hypot(...vv)
  const v: V3 = [vv[0] / vl, vv[1] / vl, vv[2] / vl]
  const labels: Label[] = [
    { id: 'post', at: [top[0] + 0.15, top[1] - 0.6, top[2] + 0.15], ax: 0, name: true, className: 'scene-name', children: '中柱 高 3 m' },
  ]
  if (measured || sweep !== null) labels.push({ id: 'ang', at: [FOOT[0] + d[0] * 0.75 + v[0] * 0.75, FOOT[1] + 0.75 * v[1], FOOT[2] + d[2] * 0.75 + v[2] * 0.75], ax: 0, className: 'scene-tag key -translate-y-1/2', children: degText(ang) })
  if (tilt > 0.05) labels.push({ id: 'off', at: [FOOT[0] + top[0] - FOOT[0] + 0.1, S + 0.25, top[2]], ax: 0, className: 'scene-tag -translate-y-full', children: <><small>柱顶偏</small>{fx(off)} m</> })
  if (!done && sweep === null) { labels.push({ id: 'bns', at: [8, S + 0.15, -2.0], ax: 0.5, className: 'scene-tag -translate-y-full', children: '南北向的梁' }); labels.push({ id: 'bew', at: [6.3, S + 0.15, 0], ax: 0.5, className: 'scene-tag -translate-y-full', children: '东西向的梁' }) }
  if (done) labels.push({ id: 'pl', at: [10.8, S + 1.3, 0], ax: 0, className: 'scene-tag', children: '屋架平面 ⊥ 楼板' })
  const beamColor = (b: number) => (Math.abs(((rAz - b) % 180 + 180) % 180) < 1 && sweep === null ? C.line : '#ffd9a6')
  return (
    <At at={view} labels={labels} want={{ live: '5' }}>
      <KingPost tilt={tilt} az={tiltAz} />
      {/* 楼板上两根梁：南北向、东西向，交在柱脚 */}
      <Seg a={[8, S + 0.11, 2.2]} b={[8, S + 0.11, -2.2]} r={0.045} color={beamColor(90)} opacity={0.9} />
      <Seg a={[5.8, S + 0.11, 0]} b={[10.2, S + 0.11, 0]} r={0.045} color={beamColor(0)} opacity={0.9} />
      {/* 角尺：横边沿方向 d，贴在柱脚外侧 */}
      <group position={[FOOT[0] + d[0] * 0.07, FOOT[1] - 0.01, FOOT[2] + d[2] * 0.07]} rotation-y={rAz * Math.PI / 180}><Square /></group>
      {(measured || sweep !== null) && <>
        <Seg a={FOOT} b={top} r={0.03} color={C.line} />
        <Arc o={FOOT} u={d} v={v} r={0.55} a1={ang * Math.PI / 180} w={0.03} color={C.line} fill={0.18} />
        {Math.abs(ang - 90) < 0.01 && <RightMark o={FOOT} u={d} v={[0, 1, 0]} s={0.16} color={C.aux} />}
      </>}
      {/* 铅垂线：柱顶垂下来，落点离柱脚多远 */}
      {tilt > 0.05 && <>
        <Dash a={top} b={[top[0], S + 0.1, top[2]]} r={0.02} gap={0.12} />
        <Seg a={[FOOT[0], S + 0.12, FOOT[2]]} b={[top[0], S + 0.12, top[2]]} r={0.02} color={C.normal} />
        <Dot p={[top[0], S + 0.12, top[2]]} r={0.04} color={C.normal} />
        <mesh position={[top[0], S + 0.25, top[2]]}><coneGeometry args={[0.03, 0.08, 12]} /><meshStandardMaterial color="#b88a2a" metalness={0.8} roughness={0.3} /></mesh>
      </>}
      {/* 转着量一圈：扫出来的射线，停过的方向亮起 */}
      {sweep !== null && <>
        {Array.from({ length: 24 }, (_, i) => i * 15).filter(a => a <= sweep).map(a => { const q = dirOf(a); return <Seg key={a} a={[FOOT[0], S + 0.13, FOOT[2]]} b={[FOOT[0] + q[0] * 1.3, S + 0.13, FOOT[2] + q[2] * 1.3]} r={0.008} color={C.aux} opacity={0.35} /> })}
        {SWEEP.filter(a => a <= sweep).map(a => { const q = dirOf(a); return <Seg key={a} a={[FOOT[0], S + 0.14, FOOT[2]]} b={[FOOT[0] + q[0] * 1.4, S + 0.14, FOOT[2] + q[2] * 1.4]} r={0.02} color={C.line} /> })}
      </>}
      {done && <>
        <Poly pts={[[4, S + 0.05, 0], [12, S + 0.05, 0], [8, S + 3.05, 0]]} color={C.plane} opacity={0.22} />
        <RightMark o={[10.5, S + 0.06, 0]} u={[0, 1, 0]} v={[0, 0, 1]} s={0.35} color={C.aux} r={0.02} />
      </>}
      {pushing && <group position={[top[0] * 0.5 + FOOT[0] * 0.5 + 0.12, (top[1] + FOOT[1]) / 2 + 0.3, top[2] * 0.5 + FOOT[2] * 0.5]} rotation={[0, Math.PI / 2, Math.PI / 2]}><Glove arm={0.3} /></group>}
    </At>
  )
}
