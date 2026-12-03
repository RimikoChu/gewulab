// 各课共用的舞台：整个世界和各处机位。同一处机位始终是同一个对象，换课、换地方时镜头才会飞过去。
// 地段沿 x 轴隔开排着（从上游到下游），每个地段按自己要看的东西定放大倍数，见 world.tsx。
import { Fragment, useId, useMemo, type ReactNode } from 'react'
import * as THREE from 'three'
import { LabStage, type Label } from '@/lab-kit'

export const ORDER = ['plant', 'soy', 'bench', 'rain', 'sun', 'store', 'acid', 'soil', 'sick', 'plots', 'wet', 'lake', 'valley', 'road'] as const
export type Place = (typeof ORDER)[number]
export const OX = Object.fromEntries(ORDER.map((k, i) => [k, i * 900])) as Record<Place, number>

interface View { place: Place; target: THREE.Vector3; span: [number, number]; view: [number, number]; env: number; sun: number; bloom: number; fog: [number, number] }
const v = (place: Place, x: number, y: number, z: number, w: number, h: number, az: number, el: number, o: { env?: number; sun?: number; bloom?: number; fog?: [number, number] } = {}): View =>
  ({ place, target: new THREE.Vector3(OX[place] + x, y, z), span: [w, h], view: [az, el], env: o.env ?? 0.9, sun: o.sun ?? 3, bloom: o.bloom ?? 0.25, fog: o.fog ?? [140, 900] })
export const VIEWS = {
  sky: v('soy', 0, 8.4, 0, 30, 21, 0.02, 0.06, { env: 0.75, sun: 2.4, bloom: 0.6, fog: [160, 900] }),
  soy: v('soy', 0.4, 0.9, 0, 15, 12, -0.08, 0.14, { env: 0.8, sun: 2.6 }),
  plant: v('plant', 0, 11, 0, 46, 30, -0.42, 0.2),
  bench: v('bench', 0.55, 3.35, 0, 8.6, 7.3, -0.08, 0.08),
  rain: v('rain', 0, 1.75, 0, 5.8, 5.2, -0.16, 0.12, { env: 0.7, sun: 1.4 }),
  store: v('store', 0, 2.72, 0.6, 9.5, 6.4, -0.07, 0.2),
  sun: v('sun', 0.6, 1.55, 0, 8.0, 4.7, -0.14, 0.24),
  sick: v('sick', 0, 3.25, 0, 10.6, 7, -0.06, 0.1),
  acid: v('acid', 0.2, 7.5, 0, 24, 16.5, -0.1, 0.15),
  soil: v('soil', 0, 0.2, 0, 16, 13, -0.05, 0.14),
  plots: v('plots', 0, 0.72, 0, 9.2, 6.6, -0.04, 0.17),
  lake: v('lake', 0, -2.0, 0, 14.4, 10, -0.06, 0.13),
  wet: v('wet', 0.1, 0.45, 0, 12, 8.6, -0.06, 0.14),
  valley: v('valley', 1, 4.5, 0, 56, 34, 0.1, 0.46, { fog: [160, 700] }),
  v_fix: v('valley', -10, 6, -6, 34, 20, -0.1, 0.34, { fog: [160, 700] }), v_field: v('valley', -9, 2, 2, 26, 15, 0.05, 0.42, { fog: [160, 700] }), v_wet: v('valley', 8, 4.5, -2, 30, 18, 0.22, 0.36, { fog: [160, 700] }),
  quiz: v('valley', 4, 2, -6, 52, 30, -0.55, 0.36, { fog: [160, 700] }),
  road: v('road', 0.35, 1.62, 0, 6.1, 4.2, 0.26, 0.11),
  rot: v('plots', 120, 2.8, 0, 11.8, 8, 0.05, 0.2),
}
export type ViewKey = keyof typeof VIEWS
export interface Want { at: Place }
export function Spot({ at, labels, bloom, children = null }: { at: ViewKey; labels: Label[]; bloom?: number; children?: ReactNode }) {
  // 换课、换场景时把上一场的东西整个换掉，不让两场里的同名部件互相沿用位置
  const id = useId(), s = VIEWS[at], ox = OX[s.place], want = useMemo<Want>(() => ({ at: s.place }), [s.place])
  return <LabStage<Want> labels={labels.map(l => ({ ...l, at: [l.at[0] + ox, l.at[1], l.at[2]] as [number, number, number] }))} target={s.target} span={s.span} view={s.view} fog={s.fog} bloom={bloom ?? s.bloom} sun={s.sun} env={s.env} world={want}><Fragment key={id}>{children}</Fragment></LabStage>
}
/** 放在某个地段里的东西：坐标相对这个地段 */
export const At = ({ place, children }: { place: Place; children: ReactNode }) => <group position-x={OX[place]}>{children}</group>
