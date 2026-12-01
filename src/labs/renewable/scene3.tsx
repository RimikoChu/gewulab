// 第 3 课的器材：坝下剖开的厂房。开着的机组，压力钢管里亮起蓝色的水流，绕蜗壳一圈冲转轮，从尾水管涌到下游；
// 坝东边立一根落差标尺，两头各一条水面线。换到下游平原时，世界换成一道低矮的拦河闸，标尺只剩 10 m。
import { useMemo } from 'react'
import * as THREE from 'three'
import { DAM, PH } from './layout'
import { Flow, type V3 } from './kit'
import { Powerhouse, draftPath, penstockPath, spiralPath } from './hydro'

const curve = (pts: V3[]) => new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), false, 'centripetal')
/** 落差标尺：立在坝东边的岸上 */
export const RULER = { x: PH.x1 + 9, z: PH.z0 + 4 }

function Ruler({ top, bot }: { top: number; bot: number }) {
  const h = top - bot, ticks = useMemo(() => Array.from({ length: Math.floor(h / 10) + 1 }, (_, i) => bot + i * 10), [h, bot])
  return <group position={[RULER.x, 0, RULER.z]}>
    <mesh position-y={bot + h / 2}><boxGeometry args={[1.2, h, 1.2]} /><meshBasicMaterial color="#ffffff" toneMapped={false} /></mesh>
    {ticks.map((y, i) => <mesh key={y} position-y={y}><boxGeometry args={[i % 5 === 0 ? 7 : 4, 0.5, 0.6]} /><meshBasicMaterial color="#ffffff" toneMapped={false} /></mesh>)}
    {/* 两条水面线：从标尺伸向坝和河 */}
    <mesh position={[-60, top, -10]}><boxGeometry args={[120, 0.7, 0.7]} /><meshBasicMaterial color="#7fc3ff" toneMapped={false} /></mesh>
    <mesh position={[-60, bot, 10]}><boxGeometry args={[120, 0.7, 0.7]} /><meshBasicMaterial color="#7fc3ff" toneMapped={false} /></mesh>
  </group>
}

/** 一台开着的机组里的水：钢管、蜗壳、尾水管三段光点，下游出口一团白浪 */
function UnitFlow({ x }: { x: number }) {
  const c = useMemo(() => ({ pen: curve(penstockPath(x)), spi: curve(spiralPath(x)), dr: curve(draftPath(x)), foam: curve([draftPath(x)[3], [x, DAM.down + 0.6, PH.z1 + 60]]) }), [x])
  return <group>
    <Flow curve={c.pen} n={40} rate={34} size={1.1} color="#5aa8ff" seed={1} jitter={2.4} />
    <Flow curve={c.spi} n={20} rate={26} size={0.9} color="#5aa8ff" seed={2} jitter={1.2} />
    <Flow curve={c.dr} n={16} rate={20} size={1.0} color="#8cc4ff" seed={3} jitter={2} />
    <Flow curve={c.foam} n={26} rate={14} size={1.6} color="#ffffff" opacity={0.8} seed={4} jitter={7} />
  </group>
}

export function Hydro3({ mask, gorge, onPen }: { mask: number; gorge: boolean; onPen: (i: number) => void }) {
  return <group>
    {gorge && <group onClick={e => { e.stopPropagation(); const i = PH.units.reduce((b, ux, k) => Math.abs(e.point.x - ux) < Math.abs(e.point.x - PH.units[b]) ? k : b, 0); onPen(i) }}>
      <Powerhouse units={mask} cut />
    </group>}
    {PH.units.map((ux, i) => (mask & (1 << i)) ? (gorge ? <UnitFlow key={ux} x={ux} /> : <PlainFlow key={ux} x={ux} />) : null)}
    <Ruler top={gorge ? DAM.up : DAM.down + 10} bot={DAM.down} />
  </group>
}
/** 平原上的小厂房：只看得见下游出口涌出来的水 */
function PlainFlow({ x }: { x: number }) {
  const c = useMemo(() => curve([[x, DAM.down - 2, PH.z1 + 4], [x, DAM.down + 0.6, PH.z1 + 60]]), [x])
  return <Flow curve={c} n={26} rate={14} size={1.6} color="#ffffff" opacity={0.8} seed={5} jitter={7} />
}
