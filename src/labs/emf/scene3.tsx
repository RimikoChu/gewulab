// 闭合电路 · 第 3、5 课的器材：工作台第 3 格的电子负载。中间一台电子负载仪（第 3 课恒流、第 5 课恒阻），
// 左边并排放着旧电池和新电池，两根粗电缆从负载仪的大接线端子接到正在测的那只电池上。第 5 课电池侧面贴着示温贴。
import { Metal } from '@/lab-kit'
import { BAT, ELOAD, ElectronicLoad, LeadBattery } from './gear'
import { Cable, Flow } from './fx'
import { BENCH, BZ, COL, ST } from './layout'
import type { V3 } from './physics'

/** 负载仪放在一只铝合金仪器架上，比台面高一截；两只电池并排放在它前面 */
export const P3 = { load: [0.04, 0.12, -0.14] as V3, old: [-0.2, 0, 0.13] as V3, new: [0.07, 0, 0.15] as V3 }
export type Bat3 = 'old' | 'new'

/** bat：接着哪只电池；lines：负载仪屏上的字；amps：电流（光点的快慢）；heat：示温贴（-1 不贴） */
export function Rig3({ bat = 'old', lines = [['CC  0.00 A', '#ffd34d'], ['U  12.00 V']], amps = 0, heat = -1 }: { bat?: Bat3; lines?: [string, string?][]; amps?: number; heat?: number }) {
  const b = P3[bat]
  const posT: V3 = [b[0] + BAT.pos[0], BAT.h + 0.02, b[2]], negT: V3 = [b[0] + BAT.neg[0], BAT.h + 0.02, b[2]]
  const ly = P3.load[1], red: V3 = [P3.load[0] + ELOAD.red[0], ly + ELOAD.red[1], P3.load[2] + ELOAD.d / 2 + 0.04], black: V3 = [P3.load[0] + ELOAD.black[0], ly + ELOAD.black[1], P3.load[2] + ELOAD.d / 2 + 0.04]
  const redPath: V3[] = [red, [red[0] + 0.03, ly - 0.02, red[2] + 0.03], [red[0] + 0.02, 0.012, b[2] + 0.1], [b[0] + 0.1, 0.012, b[2] + 0.12], [posT[0], posT[1] + 0.05, posT[2] + 0.06], posT]
  const blackPath: V3[] = [black, [black[0] + 0.03, ly - 0.02, black[2] + 0.04], [black[0] + 0.02, 0.012, b[2] + 0.13], [b[0] + 0.14, 0.012, b[2] + 0.15], [negT[0], negT[1] + 0.05, negT[2] + 0.07], negT]
  return <group position={[ST.l3, BENCH.top, BZ]}>
    <group position={P3.load}><ElectronicLoad lines={lines} /></group>
    {/* 仪器架：铝型材的四条腿和一块台板 */}
    <group position={[P3.load[0], 0, P3.load[2]]}>
      <mesh position={[0, P3.load[1] - 0.006, 0]} castShadow receiveShadow><boxGeometry args={[ELOAD.w + 0.08, 0.012, ELOAD.d + 0.04]} /><Metal kind="aluminum" grain="brushed" /></mesh>
      {[-1, 1].flatMap(sx => [-1, 1].map(sz => <mesh key={`${sx}${sz}`} position={[sx * (ELOAD.w / 2 + 0.02), (P3.load[1] - 0.012) / 2, sz * (ELOAD.d / 2 - 0.01)]} castShadow><boxGeometry args={[0.025, P3.load[1] - 0.012, 0.025]} /><Metal kind="aluminum" grain="brushed" /></mesh>))}
    </group>
    <group position={P3.old}><LeadBattery kind="old" heat={heat} /></group>
    <group position={P3.new}><LeadBattery kind="new" /></group>
    <Cable pts={redPath} r={0.0055} color="#b3261e" />
    <Cable pts={blackPath} r={0.0055} color="#202226" />
    {/* 电缆头上的大鳄鱼夹 */}
    {[posT, negT].map((p, i) => <mesh key={i} position={[p[0], p[1] - 0.004, p[2]]} castShadow><boxGeometry args={[0.016, 0.014, 0.034]} /><meshStandardMaterial color={i ? '#202226' : '#b3261e'} roughness={0.4} /></mesh>)}
    <Flow pts={[...redPath].reverse().concat(blackPath)} n={14} speed={amps > 0 ? 0.05 + amps * 0.012 : 0} color={COL.cur} size={0.0045} on={amps > 0} />
    {/* 另一只电池上的两只护帽（没接线） */}
    {(() => { const o = P3[bat === 'old' ? 'new' : 'old']; return [BAT.pos, BAT.neg].map((t, i) => <mesh key={i} position={[o[0] + t[0], BAT.h + 0.016, o[2]]}><boxGeometry args={[0.022, 0.012, 0.03]} /><meshStandardMaterial color={i ? '#1d1f22' : '#c8302a'} roughness={0.5} /></mesh>) })()}
  </group>
}
