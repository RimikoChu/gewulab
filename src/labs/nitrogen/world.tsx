// 氮的旅程实验室的大场景：一条河谷，从上游的化肥厂、农田到下游的湖，各个地段沿 x 轴隔开排着，每课用其中一两处，换课时镜头飞过去。
// 每个地段按自己要看的东西定放大倍数（例如豆田 1 个单位是 10 厘米，试验田 1 个单位是 60 厘米）。
// 地段在第一次用到时才搭起来，搭好以后一直留着；离镜头远的不画。会随操作变的东西由各课自己放进来。
import { Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { OX, type Place, type Want } from './stage'
export type { Want } from './stage'
import { SoilGround, SoyGround, RainGround } from './fields'
import { Country } from './land'
import { SkyDome } from './sky'
import { BenchGround } from './scene2'
import { LakeGround } from './scene6'
import { WetGround } from './scene7'
import { RoadGround, RotGround } from './scenex'
import { ValleyGround } from './valley'
import { PlotsGround } from './scene5'
import { AcidGround } from './scene4'
import { SickGround, StoreGround, SunGround } from './scene3'

const BUILD: Partial<Record<Place, () => ReactNode>> = {
  plant: () => <Country s={1.4} seed={4} z0={-34} trees={0.8} />,
  soy: () => <SoyGround />, rain: () => <RainGround />, soil: () => <SoilGround />, bench: () => <BenchGround />, lake: () => <LakeGround />, wet: () => <WetGround />, valley: () => <ValleyGround />, plots: () => <><PlotsGround /><RotGround /></>, road: () => <RoadGround />, acid: () => <AcidGround />, store: () => <StoreGround />, sun: () => <SunGround />, sick: () => <SickGround />,
}
function Station({ place }: { place: Place }) {
  const g = useRef<THREE.Group>(null)
  useFrame(({ camera }) => { if (g.current) g.current.visible = Math.abs(camera.position.x - OX[place]) < 460 })
  const B = BUILD[place]
  return <group ref={g} position-x={OX[place]}>{B && <B />}</group>
}
export function World({ want }: { want?: Want }) {
  const [seen, setSeen] = useState<Place[]>([])
  const at = want?.at
  useEffect(() => { if (at) setSeen(s => (s.includes(at) ? s : [...s, at])) }, [at])
  return <><SkyDome at={at} />{seen.map(p => <Suspense key={p} fallback={null}><Station place={p} /></Suspense>)}</>
}
