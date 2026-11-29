// 电动汽车 · 第 7 课的器材：充电场里的直流快充桩和交流慢充桩（世界里一直摆着），以及这一课的车、枪线和液冷回路。
import { useMemo } from 'react'
import { RoundedBox } from '@react-three/drei'
import { Car, PACK_BOX, PORT, PORT_PATH } from './car'
import { Cable, Flow, Screen } from './fx'
import { COL, YARD } from './layout'
import { makeText } from './mats'
import type { V3 } from './physics'

/** 两台充电桩：都在车尾右后方，枪线够得着车的右后充电口 */
export const DC: V3 = [YARD[0] - 3.9, 0, YARD[2] + 1.55]
export const AC: V3 = [YARD[0] - 3.5, 0, YARD[2] + 2.75]
export type Plug = 'slow' | 'fast' | null
const port: V3 = [YARD[0] + PORT[0], PORT[1], YARD[2] + PORT[2]]
const OUT: Record<'slow' | 'fast', V3> = { fast: [DC[0] + 0.27, 1.2, DC[2] + 0.2], slow: [AC[0] + 0.1, 1.02, AC[2]] }
/** 枪线：从桩上垂下来，再弯上去插进充电口 */
const cablePts = (k: 'slow' | 'fast'): V3[] => {
  const a = OUT[k], b: V3 = [port[0], port[1], port[2] + 0.14]
  return [a, [a[0] + 0.12, a[1] - 0.35, a[2] + 0.1], [(a[0] + b[0]) / 2, 0.28, (a[2] + b[2]) / 2 + 0.3], [b[0] - 0.1, b[1] - 0.4, b[2] + 0.25], [b[0], b[1] - 0.05, b[2] + 0.12], b]
}

/** plug：哪一把枪插在车上；lines：桩上屏幕显示的字 */
export function Chargers({ plug = null, lines }: { plug?: Plug; lines?: [string, string?][] }) {
  const tex = useMemo(() => ({ dc: makeText(['直流快充'], { w: 384, h: 96, bg: '#0b8277', fg: '#ffffff', size: 56 }), ac: makeText(['交流慢充'], { w: 384, h: 96, bg: '#0b8277', fg: '#ffffff', size: 56 }) }), [])
  const idle: [string, string?][] = [['待机', '#8a949b']]
  return <group>
    <group position={DC}>
      <RoundedBox args={[0.52, 1.9, 0.74]} radius={0.04} position={[0, 0.98, 0]} castShadow><meshPhysicalMaterial color="#d5dadd" roughness={0.4} clearcoat={0.5} /></RoundedBox>
      <mesh position={[0, 0.03, 0]}><boxGeometry args={[0.62, 0.06, 0.84]} /><meshStandardMaterial color="#5d6468" roughness={0.8} /></mesh>
      <mesh position={[0.262, 1.2, 0]} rotation-y={Math.PI / 2}><planeGeometry args={[0.62, 1.2]} /><meshStandardMaterial color="#20262b" roughness={0.35} metalness={0.3} /></mesh>
      <Screen lines={plug === 'fast' && lines ? lines : idle} w={0.46} h={0.3} size={44} position={[0.265, 1.42, 0]} rotation-y={Math.PI / 2} />
      <mesh position={[0.265, 1.1, 0]} rotation-y={Math.PI / 2}><planeGeometry args={[0.46, 0.115]} /><meshStandardMaterial map={tex.dc} roughness={0.5} /></mesh>
      <mesh position={[0.264, 0.4, 0]} rotation-y={Math.PI / 2}><planeGeometry args={[0.52, 0.03]} /><meshBasicMaterial color={COL.li} toneMapped={false} /></mesh>
      {plug !== 'fast' && <group position={[0.3, 1.0, 0.24]}><RoundedBox args={[0.08, 0.2, 0.07]} radius={0.02}><meshStandardMaterial color="#1b1e22" roughness={0.5} /></RoundedBox></group>}
    </group>
    <group position={AC}>
      <RoundedBox args={[0.14, 1.0, 0.2]} radius={0.03} position={[0, 0.5, 0]} castShadow><meshPhysicalMaterial color="#d5dadd" roughness={0.4} clearcoat={0.5} /></RoundedBox>
      <RoundedBox args={[0.2, 0.42, 0.3]} radius={0.05} position={[0, 1.12, 0]} castShadow><meshPhysicalMaterial color="#e3e7e9" roughness={0.35} clearcoat={0.6} /></RoundedBox>
      <Screen lines={plug === 'slow' && lines ? lines.slice(0, 2) : idle} w={0.22} h={0.14} size={64} position={[0.102, 1.18, 0]} rotation-y={Math.PI / 2} />
      <mesh position={[0.102, 1.0, 0]} rotation-y={Math.PI / 2}><planeGeometry args={[0.22, 0.055]} /><meshStandardMaterial map={tex.ac} roughness={0.5} /></mesh>
      <mesh position={[0, 0.02, 0]}><boxGeometry args={[0.26, 0.04, 0.32]} /><meshStandardMaterial color="#5d6468" roughness={0.8} /></mesh>
    </group>
  </group>
}

const [pw, , pd] = PACK_BOX.s
/** 液冷板里的一圈冷却液（车内坐标） */
const COOL: V3[] = [[-pw / 2 + 0.1, 0.165, -pd / 2 + 0.12], [pw / 2 - 0.1, 0.165, -pd / 2 + 0.12], [pw / 2 - 0.1, 0.165, -0.2], [-pw / 2 + 0.2, 0.165, -0.2], [-pw / 2 + 0.2, 0.165, 0.2], [pw / 2 - 0.1, 0.165, 0.2], [pw / 2 - 0.1, 0.165, pd / 2 - 0.12], [-pw / 2 + 0.1, 0.165, pd / 2 - 0.12]]

/** soc：电量；heat：电池包发红的程度；plug：插着哪把枪；flow：电在不在往里充；cool：液冷开没开 */
export function Rig7({ soc, heat, plug, flow, cool }: { soc: number; heat: number; plug: Plug; flow: boolean; cool: boolean }) {
  const pts = plug ? cablePts(plug) : null
  return <group>
    <group position={YARD}>
      <Car ghost soc={soc} heat={heat}>
        <Flow pts={PORT_PATH} n={8} speed={plug === 'fast' ? 1.4 : 0.5} color={COL.cur} size={0.028} on={flow} />
        <Flow pts={COOL} n={26} speed={0.8} color={COL.cool} size={0.022} on={cool} closed />
      </Car>
    </group>
    {pts && <>
      <Cable pts={pts} r={plug === 'fast' ? 0.022 : 0.013} color="#15171a" />
      <group position={[port[0], port[1], port[2] + 0.1]}><RoundedBox args={[0.07, 0.09, 0.2]} radius={0.02}><meshStandardMaterial color="#1b1e22" roughness={0.5} /></RoundedBox></group>
      <Flow pts={pts} n={12} speed={plug === 'fast' ? 1.6 : 0.5} color={COL.cur} size={0.03} on={flow} />
    </>}
  </group>
}
