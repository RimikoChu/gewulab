// 卫星定位 · 第 2 课的三维场景：草坪试验场（1 格 1 km），三座信标塔，那部手机。量一座信标，草皮上就从它扩开一个圆；
// 两个圆交出两个候选点（插小旗），方程相减得到的直线 x = 4 画在场上；第三个圆只穿过一面小旗，另一面倒下。
import { LabStage, type Label } from '@/lab-kit'
import { Phone, Plinth, type Screen } from './parts'
import { BEACON_COLORS, Beacons, FieldCircle, FieldLine, Flag } from './field'
import { BEACONS, BEACON_NAMES, type V2 } from './physics'
import { FIELD, GROUND, fieldAt } from './world'
import { km } from './fmt'

export const VIEW2: [number, number] = [0.12, 0.5]
const TARGET = fieldAt(7.4, 2.2, 1.6)
const SPAN: [number, number] = [25, 13]

export default function Scene2({ phone, rings, grow, flash, cands, wrong, wrongD, line, screen, solved }: {
  /** 手机在场上的位置 */ phone: V2
  /** 已经画出的圆：半径（km），没量的是 0 */ rings: number[]
  /** 正在扩开的那个圆的进度 */ grow: number
  flash: number[]
  /** 候选点 */ cands: V2[]
  /** 被第三个圆排除的候选点的序号（−1 没有），它到 C 的距离 */ wrong: number; wrongD: number
  /** 方程相减得到的直线（两个端点）*/ line: [V2, V2] | null
  screen: Screen
  /** 解出的位置 */ solved: V2 | null
}) {
  const ph = fieldAt(phone[0], phone[1]), last = rings.reduce((k, r, i) => r > 0 ? i : k, -1)
  const labels: Label[] = [
    ...BEACONS.map((b, i) => ({ id: `b${i}`, at: [fieldAt(b[0], b[1]).x, 6.1, fieldAt(b[0], b[1]).z] as [number, number, number], ax: 0.5, className: 'scene-tag -translate-y-full', children: <><small>信标</small>{BEACON_NAMES[i]} ({b[0]}, {b[1]})</> })),
    ...rings.map((r, i) => { const p = fieldAt(BEACONS[i][0] + r * 0.72, BEACONS[i][1] - r * 0.69, 0.2); return { id: `r${i}`, at: [p.x, p.y, p.z] as [number, number, number], ax: 0.5, className: 'scene-tag -translate-y-1/2 transition-opacity', style: { opacity: r > 0 ? 1 : 0, color: '#10151a', background: BEACON_COLORS[i] }, children: <>{km(r, 2)} km</> } }),
    ...cands.map((c, i) => { const p = fieldAt(c[0], c[1], 2.1); return { id: `c${i}`, at: [p.x + 0.4, p.y, p.z] as [number, number, number], className: i === wrong ? 'scene-name -translate-y-full' : 'scene-tag key -translate-y-full', children: i === wrong ? `(${c[0].toFixed(0)}, ${c[1].toFixed(0)}) 到 C 是 ${km(wrongD, 2)} km，对不上` : `(${c[0].toFixed(0)}, ${c[1].toFixed(0)})` } }),
    { id: 'line', at: [fieldAt(line?.[1][0] ?? 0, 9.6, 0.2).x, 0.2, fieldAt(0, 9.6).z], ax: 0.5, className: 'scene-tag -translate-y-full transition-opacity', style: { opacity: line ? 1 : 0 }, children: <span className="font-formula italic">x = {line ? line[0][0].toFixed(0) : ''}</span> },
    { id: 'nPhone', at: [ph.x - 1, 0.8, ph.z], ax: 1, name: true, className: 'scene-name -translate-y-1/2', children: '手机' },
  ]
  if (solved) labels.push({ id: 'fix', at: [ph.x + 1, 3.4, ph.z], className: 'scene-tag key -translate-y-1/2', children: <><small>解出</small>({solved[0].toFixed(0)}, {solved[1].toFixed(0)})</> })
  return (
    <LabStage labels={labels} target={TARGET} span={SPAN} view={VIEW2} {...GROUND}>
      <Beacons flash={flash} s={1.7} />
      {rings.map((r, i) => <FieldCircle key={i} c={BEACONS[i]} r={r * (i === last ? grow : 1)} color={BEACON_COLORS[i]} fill={0.05} width={0.13} />)}
      {line && <FieldLine a={line[0]} b={line[1]} color="#ffe9a8" width={0.07} opacity={0.9} />}
      {cands.map((c, i) => <Flag key={`${c[0]},${c[1]}`} at={c} down={i === wrong} color={i === wrong ? '#d9d6cc' : '#ffe9a8'} />)}
      <group position={ph} rotation-y={VIEW2[0]}>
        <group scale={1}><Plinth /><group position-y={0.24}><Phone screen={screen} /></group></group>
      </group>
      {/* 试验场四角的小标桩 */}
      {[[FIELD.x0, FIELD.y0], [FIELD.x1, FIELD.y0], [FIELD.x0, FIELD.y1], [FIELD.x1, FIELD.y1]].map(([x, y], i) => <mesh key={i} position={fieldAt(x, y, 0.3)} castShadow><boxGeometry args={[0.15, 0.6, 0.15]} /><meshStandardMaterial color="#e24a3b" roughness={0.6} /></mesh>)}
    </LabStage>
  )
}
