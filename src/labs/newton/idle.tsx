// 各处器材静止时的样子：不在这一课时，大场景里照样摆着它们。
import { useRef, type ReactNode } from 'react'
import { BeltLine, DropTester, HangerBoard, RampLine, dropTop } from './belt'
import { CH_Y, ChuteRig, LinerRack } from './chute'
import { Carton } from './gear'
import { AISLE, BELTP, CH, DESK, DROPP, LIFTP, LOOP, RAMPP, TRK, type StKey } from './layout'
import { Car, Counterweight, Ropes, SH, Shaft } from './lift'
import { RobotWithShelf } from './robot'
import { TestTrack } from './track'
import { Train } from './tug'
import { CHUTE } from './physics'

function IdleBelt() { const off = useRef(0); return <group position={[BELTP.x0, BELTP.top, BELTP.z]}><BeltLine off={off} speed="2.0" /></group> }
function IdleRamp() { const off = useRef(0); return <group position={[RAMPP.x, RAMPP.y, RAMPP.z]}><RampLine ribbed off={off} /></group> }

/** 滑槽：斜槽下端的位置 */
export const chuteBase = () => [CH.top - CHUTE.b, CH_Y, CH.z] as [number, number, number]
/** 货梯井：轿厢停在一层 */
export function LiftAt({ y, children = null }: { y: number; children?: ReactNode }) {
  return <group position={[LIFTP.x, 0, LIFTP.z]}>
    <Shaft />
    <group position={[SH.carX, y, 0]}>{children}</group>
    <group position-y={SH.top - y + 0.4}><Counterweight /></group>
    <Ropes carY={y} cwY={SH.top - y + 0.4} />
  </group>
}

/** 调试间的小实验台：理化板台面、钢腿 */
export function Desk({ children = null }: { children?: ReactNode }) {
  return <group position={[DESK.x, 0, DESK.z]}>
    <mesh position-y={DESK.top - 0.02} castShadow receiveShadow><boxGeometry args={[1.8, 0.04, 0.75]} /><meshStandardMaterial color="#2e3a44" roughness={0.45} /></mesh>
    {[-1, 1].flatMap(a => [-1, 1].map(b => <mesh key={`${a}${b}`} position={[a * 0.84, (DESK.top - 0.04) / 2, b * 0.32]} castShadow><boxGeometry args={[0.05, DESK.top - 0.04, 0.05]} /><meshStandardMaterial color="#b9bec3" metalness={0.6} roughness={0.4} /></mesh>))}
    <group position={[-0.62, DESK.top, 0.05]}>{children}</group>
  </group>
}

export const IDLE: Record<StKey, () => ReactNode> = {
  track: () => <group position={[TRK.x0, 0, TRK.z]}><TestTrack s={0} tilt={1} shim={1} force="0" /></group>,
  robot: () => <group position={[AISLE.x0, 0, AISLE.z]}><RobotWithShelf /></group>,
  tug: () => <group position={[LOOP.x, 0, LOOP.z]}><Train /></group>,
  chute: () => <group>
    <group position={chuteBase()}><ChuteRig liner="steel" /></group>
    <group position={[CH.top - 2.2, 0, CH.z - 1.6]}><LinerRack /></group>
  </group>,
  lift: () => <LiftAt y={0}><Car reading="490" /></LiftAt>,
  belt: () => <IdleBelt />,
  drop: () => <group position={[DROPP.x, 0, DROPP.z]}><DropTester drop={0} reading="19.6" /><group position={[0, dropTop(), 0.05]}><Carton size={[0.3, 0.22, 0.26]} seed={1} /></group></group>,
  ramp: () => <IdleRamp />,
  desk: () => <Desk><HangerBoard x={0} drop={0} heavy={false} reading="0.00" /></Desk>,
}

