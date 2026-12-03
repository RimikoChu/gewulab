// 地表形态的塑造实验室的大场景：一条东西向的长剖面，北边（后面）是地面，南边（朝镜头）整齐地切开。
// 沿着它从西到东排着十四个地段，每课用其中一两段；换课时镜头沿着剖面飞过去。
// 正在看的地段最先生成，其余的在后台一段一段做好。
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Ground, type Look } from './ground'
import { useJob } from './job'
import { GEN, ORDER, OX, type Data, type Kind } from './stations'

/** 这一课对世界的要求：在看哪一段，各段现在的样子 */
export interface Want { at: Kind; look?: Partial<Record<Kind, Look>> }

/** 做好了的高度图：标签、房子、树要落在地面上，从这里取 */
export const READY: Partial<Record<Kind, Data>> = {}

function Station({ kind, look, now }: { kind: Kind; look?: Look; now: boolean }) {
  const data = useJob<Data>(kind, GEN[kind], now ? 0 : 5 + ORDER.indexOf(kind))
  if (data) READY[kind] = data
  const ref = useRef<THREE.Group>(null)
  useFrame(({ camera }) => { if (ref.current) ref.current.visible = Math.abs(camera.position.x - OX[kind]) < 620 })
  return <group ref={ref}>{data && <Ground kind={kind} data={data} look={look} />}</group>
}
export function World({ want }: { want?: Want }) {
  const list = useMemo(() => ORDER, [])
  return <>{list.map(k => <Station key={k} kind={k} look={want?.look?.[k]} now={want?.at === k} />)}</>
}
/** 某一段做好了没有（器材要等地形做好才知道放多高） */
export const useStation = (kind: Kind) => useJob<Data>(kind, GEN[kind], 0)
