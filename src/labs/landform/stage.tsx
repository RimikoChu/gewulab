// 各课共用的舞台：整个世界和几处机位。同一处机位始终是同一个对象，换课、换地方时镜头才会飞过去。
import type { ReactNode } from 'react'
import * as THREE from 'three'
import { LabStage, type Label } from '@/lab-kit'
import type { Look } from './ground'
import { OX, type Kind } from './stations'
import type { Want } from './world'

interface View { kind: Kind; target: THREE.Vector3; span: [number, number]; view: [number, number] }
/** 在哪一段、看向哪里（相对这一段的原点）、要装进画面的宽和高、方位角、仰角 */
const v = (kind: Kind, x: number, y: number, z: number, w: number, h: number, az: number, el: number): View => ({ kind, target: new THREE.Vector3(OX[kind] + x, y, z), span: [w, h], view: [az, el] })
export const VIEWS = {
  all: v('all', 8, 5, -20, 78, 38, 0.5, 0.25),
  delta1: v('all', 36, 0, -26, 50, 30, 0.75, 0.55),
  quiz: v('all', -8, 9, -46, 74, 44, 0.5, 0.36),
  vol: v('vol', 1, -3.4, 0, 58, 40, -0.06, 0.16),
  fold: v('fold', 4, 2.6, -5, 43, 24, 0.5, 0.36),
  foldTop: v('fold', 2, 0.5, -7, 46, 26, 0.36, 0.52),
  fault: v('fault', -13, -5, -13, 62, 36, -0.48, 0.44),
  faultTop: v('fault', -14, -3, -24, 58, 38, -0.12, 0.6),
  v1: v('v1', 0, -8.5, -15, 42, 40, 0.05, 0.68),
  v2: v('v2', 0, 0, -16, 66, 30, 0.1, 0.42),
  v3: v('v3', 0, 0, -30, 112, 34, -0.1, 0.42),
  bend: v('bend', 0, 0, -35, 56, 48, 0.08, 0.86),
  loop: v('bend', 0, 0, -50, 46, 32, 0.05, 0.7),
  fan: v('fan', -8, 2, -26, 46, 36, 0.4, 0.6),
  delta: v('delta', 7, 5, -32, 54, 42, 0.8, 0.62),
  dam: v('v1', 0, -8, -10, 34, 28, -0.1, 0.42),
  home: v('fan', -1, 3, -29, 60, 34, -0.66, 0.48),
  siteA: v('fan', -14.5, 10, -54, 24, 17, 0.14, 0.56),
  siteB: v('fan', -2, 4, -24, 36, 24, -0.22, 0.46),
  siteC: v('fan', 12, 3, -17, 30, 20, 0.15, 0.5),
  siteD: v('fan', 25, 3.4, -23, 32, 20, 0.22, 0.48),
  pass: v('pass', 2, 8, -22, 46, 34, -0.22, 0.34),
  desert: v('desert', 0, 5, -22, 44, 28, 0.2, 0.36),
  ice: v('ice', 0, 9, -18, 38, 32, 0.1, 0.38),
  caveIn: v('karst', -1, -5.2, -4, 22, 13, 0.05, 0.04),
  cave: v('karst', 0, 3, 0, 44, 34, 0.06, 0.12),
}
export type ViewKey = keyof typeof VIEWS
/** 雾从多远开始：镜头越远，雾也往后退 */
const fog = (s: View): [number, number] => { const d = Math.max(s.span[0] * 1.45, s.span[1] * 2.2); return [d * 1.3 + 30, d * 1.3 + 380] }

const FOGS = Object.fromEntries(Object.entries(VIEWS).map(([k, s]) => [k, fog(s)])) as Record<ViewKey, [number, number]>

export default function Spot({ at, look, labels, bloom = 0, children = null }: { at: ViewKey; look?: Partial<Record<Kind, Look>>; labels: Label[]; bloom?: number; children?: ReactNode }) {
  const s = VIEWS[at]
  return <LabStage<Want> labels={labels.map(l => ({ ...l, at: [l.at[0] + OX[s.kind], l.at[1], l.at[2]] as [number, number, number] }))} target={s.target} span={s.span} view={s.view} fog={FOGS[at]} bloom={bloom} sun={2.7} env={0.9} world={{ at: s.kind, look }}>{children}</LabStage>
}
