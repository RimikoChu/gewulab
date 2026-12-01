// 三角函数 · 第 2 课的三维场景：检修小车骑在轮缘上，从 0° 往逆时针方向爬，身后留下一条橙色灯带。
// 每贴完一根（一根和辐条一样长），接头处有一只白色卡扣和编号。量圆心角时，轴心到灯带两端各亮起一根辐条，中间标出圆心角。
import { RoundedBox } from '@react-three/drei'
import type { Label } from '@/lab-kit'
import At from './at'
import { Arc, Bar, OnHub, Sector, Spot } from './marks'
import { C } from './plot'
import { HUB, SPOT } from './world'
import { degText, m2, radText, toDeg, WHEELS, type WheelKey } from './physics'
import { tagStyle } from './ui'

/** 骑在轮缘上的检修小车：黄色车身、两对夹轮、一盏工作灯。原点在轮缘上，车头朝前进方向 */
function Cart({ s }: { s: number }) {
  return (
    <group scale={s}>
      <RoundedBox args={[3.2, 1.5, 3.0]} radius={0.25} position={[0, 1.55, 0]} castShadow><meshStandardMaterial color="#f2b51c" roughness={0.45} metalness={0.15} /></RoundedBox>
      <mesh position={[0.9, 2.4, 0]}><boxGeometry args={[0.9, 0.3, 2.2]} /><meshStandardMaterial color="#2e3338" roughness={0.6} /></mesh>
      {[-1, 1].map(x => [-1.7, 1.7].map(z => <mesh key={`${x}${z}`} position={[x, 0.55, z]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.55, 0.55, 0.4, 20]} /><meshStandardMaterial color="#25292d" roughness={0.6} metalness={0.4} /></mesh>))}
      <mesh position={[1.65, 1.9, 0]}><sphereGeometry args={[0.28, 16, 12]} /><meshBasicMaterial color="#fff4cc" toneMapped={false} /></mesh>
    </group>
  )
}

export type Spot2 = 'rimNear' | 'wholeBig' | 'sector' | 'rimSmall'

/** wheel：在哪只轮上贴；len：已经贴了多长（m）；measured：量过圆心角；spot：机位；showSector：画出扇形 */
export default function Scene2({ wheel, len, measured, spot, showSector, onCabin }: { wheel: WheelKey; len: number; measured: boolean; spot: Spot2; showSector: boolean; onCabin: (n: number) => void }) {
  const R = WHEELS[wheel].r, hub = HUB[wheel], k = R / 50, a = len / R, rr = R + 1.3 * k, w = 1.1 * k
  const xy = (r: number, t: number): [number, number] => [r * Math.cos(t), r * Math.sin(t)]
  const world = (r: number, t: number): [number, number, number] => [hub[0] + r * Math.cos(t), hub[1] + r * Math.sin(t), 0]
  const full = Math.floor(len / R + 1e-6), joints = Array.from({ length: Math.min(full, 7) }, (_, i) => i + 1).filter(i => i * R <= len + 1e-6)
  const labels: Label[] = []
  if (len > 0.5) labels.push({ id: 'len', at: world(rr + 6 * k, a), ax: 0, style: tagStyle(C.angle), className: 'scene-tag key -translate-y-1/2', children: <><small style={{ color: '#3b1d00' }}>灯带</small>{m2(len)} m</> })
  // 接头的编号：一根一个
  if (spot !== 'rimNear') joints.forEach(i => { const t = i; if (Math.abs(i * R - len) > 1e-3 || i === 7) labels.push({ id: `j${i}`, at: world(rr + 3.6 * k, t), ax: 0.5, className: 'scene-name -translate-y-1/2', children: `${i}` }) })
  if (measured) {
    const mid = Math.min(a, Math.PI * 2) / 2, one = Math.abs(len - R) < 1e-6
    labels.push({ id: 'ang', at: world(13 * k, mid > 0.6 ? 0.5 : mid), ax: 0, className: 'scene-tag key -translate-y-1/2', children: <><small>圆心角</small>{a >= Math.PI * 2 - 1e-6 ? '360° = 2π rad' : `${degText(toDeg(a))} = ${radText(a)} rad`}</> })
    if (one) {
      labels.push({ id: 's0', at: world(R * 0.55, -0.06), ax: 0.5, className: 'scene-tag -translate-y-1/2', children: `${m2(R)} m` })
      labels.push({ id: 's1', at: world(R * 0.55, a + 0.08), ax: 1, className: 'scene-tag -translate-y-1/2', children: `${m2(R)} m` })
    }
  }
  const end = Math.min(a, Math.PI * 2 + 0.0001)
  return (
    <At at={spot} labels={labels} want={wheel === 'big' ? { big: { angle: 0, onCabin } } : { small: { angle: 0, onCabin } }}>
      <OnHub at={hub}>
        {showSector && <Sector r={R} a0={0} a1={a} color={C.angle} opacity={0.18} />}
        {/* 灯带：贴在轮缘外侧 */}
        <Arc r={rr} a0={0} a1={end} w={w} color="#ff8a1f" />
        <Arc r={rr} a0={0} a1={end} w={w * 0.35} color="#ffd9a6" order={22} />
        {/* 接头的白色卡扣 */}
        {[0, ...joints].map(i => <Bar key={i} a={xy(rr - w * 1.1, i)} b={xy(rr + w * 1.1, i)} w={0.9 * k} color="#ffffff" order={24} />)}
        {measured && <>
          <Bar a={[0, 0]} b={xy(R, 0)} w={0.9 * k} color="#ffd9a6" />
          <Bar a={[0, 0]} b={xy(R, end)} w={0.9 * k} color="#ffd9a6" />
          <Arc r={9 * k} a0={0} a1={end} w={1 * k} color={C.angle} arrow={a < Math.PI * 2 - 0.01} />
          <Spot p={[0, 0]} r={1.1 * k} color="#ffffff" />
        </>}
      </OnHub>
      {len < 2 * Math.PI * R - 0.01 && <group position={world(R + 0.6 * k, a)} rotation-z={a - Math.PI / 2}><group rotation-y={Math.PI}><Cart s={k * 2.2} /></group></group>}
    </At>
  )
}
export { SPOT }
