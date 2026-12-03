// 崖顶的室外：洞穴、年代长廊、院子。远处是峡谷的对岸，用的就是第 1 课那面岩壁，放大了摆在远处。
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import Cave from './cave'
import Gallery from './gallery'
import { groundMaterial, useWalls } from './canyon'
import { RIM0, R, YARD, type SpotKey } from './layout'
import { rockMaterial } from './rock'

/** 对岸：和谷底看到的是同一套岩层。比例缩小了，远近看着和真的差不多 */
export function Far({ at, scale = 5 }: { at: [number, number, number]; scale?: number }) {
  const { a, b, c } = useWalls('a'), { mat } = useMemo(() => { const r = rockMaterial(); r.u.uScale.value = 3; return r }, []), top = useMemo(() => groundMaterial(0), [])
  return <group position={at} scale={[scale, scale, scale * 0.36]}>{[a, b, c].map((w, i) => w && <mesh key={i} geometry={w.geo} material={mat} receiveShadow={false} />)}
    <mesh position={[0, 14.5, -90]} rotation-x={-Math.PI / 2} material={top}><planeGeometry args={[220, 170]} /></mesh>
  </group>
}
/** 把按米写的东西放到崖顶的某一处 */
export const OnRim = ({ place, children }: { place: keyof typeof YARD; children: ReactNode }) => <group position={[RIM0[0] + YARD[place][0] * R, RIM0[1] + YARD[place][1] * R, RIM0[2] + YARD[place][2] * R]} scale={R}>{children}</group>

/** 眼前用不到的几处晚几秒再建，免得挤在进页面的一下子里 */
export function useLater(now: boolean, sec: number) {
  const [on, setOn] = useState(now)
  useEffect(() => { if (now) { setOn(true); return } const t = setTimeout(() => setOn(true), sec * 1000); return () => clearTimeout(t) }, [now, sec])
  return on || now
}
export function Rim({ spot, here }: { spot: SpotKey; here: boolean }) {
  const cave = spot.startsWith('l4'), yard = !cave, c = useLater(here && cave, 4), y = useLater(here && yard, 5.5)
  return <group>
    {c && <group visible={cave}><OnRim place="cave"><Cave /></OnRim><Far at={[RIM0[0] + YARD.cave[0] * R + 12, RIM0[1] - 82, RIM0[2] - 250]} scale={5.2} /></group>}
    {y && <group visible={yard}><OnRim place="gallery"><Gallery /></OnRim><Far at={[RIM0[0] + 10, RIM0[1] - 50, RIM0[2] - 290]} scale={5.2} /></group>}
  </group>
}
