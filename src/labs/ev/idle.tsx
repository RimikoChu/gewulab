// 各课器材静止时的样子：不在这一课时，大场景里照样摆着它们（远处看得见）。hide：轮到哪几课时由那一课自己画。
import type { ReactNode } from 'react'
import { Car } from './car'
import { YARD, type SpotKey } from './layout'
import { Rig1 } from './scene1'
import { Rig2 } from './scene2'
import { Rig3 } from './scene3'
import { Rig4 } from './scene4'
import { Chargers } from './scene7'

export const IDLE: Record<string, { hide: SpotKey[]; draw: () => ReactNode }> = {
  l1: { hide: ['l1'], draw: () => <Rig1 /> },
  l2: { hide: ['l2'], draw: () => <Rig2 /> },
  l3: { hide: ['l3'], draw: () => <Rig3 /> },
  l4: { hide: ['l4'], draw: () => <Rig4 /> },
  chargers: { hide: ['l7'], draw: () => <Chargers /> },
  car: { hide: ['l5', 'l6', 'l7', 'x'], draw: () => <group position={YARD}><Car /></group> },
}
