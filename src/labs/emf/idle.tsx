// 各课器材静止时的样子：不在这一课时，大场景里照样摆着它们（远处看得见）。hide：轮到哪几课时由那一课自己画。
import type { ReactNode } from 'react'
import { BikeRig } from './bike'
import { WIRE_T, type SpotKey } from './layout'
import { Rig1 } from './scene1'
import { Rig2 } from './scene2'
import { Rig3 } from './scene3'
import { Rig4 } from './scene4'
import { Rig7 } from './scene7'
import { RigWire } from './scenex'
import { Cabinet, WireTable } from './world'

export const IDLE: Record<string, { hide: SpotKey[]; draw: () => ReactNode }> = {
  l1: { hide: ['l1'], draw: () => <Rig1 /> },
  l2: { hide: ['l2'], draw: () => <Rig2 /> },
  l3: { hide: ['l3', 'l5'], draw: () => <Rig3 /> },
  l4: { hide: ['l4'], draw: () => <Rig4 /> },
  l7: { hide: ['l7'], draw: () => <Rig7 /> },
  bike: { hide: ['l6', 'xlamp'], draw: () => <BikeRig /> },
  cab: { hide: ['xbad'], draw: () => <Cabinet /> },
  wire: { hide: ['xwire'], draw: () => <WireTable><group position={[-WIRE_T.x, 0, -WIRE_T.z]}><RigWire /></group></WireTable> },
}
