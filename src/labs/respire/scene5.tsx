// 酶和细胞呼吸 · 第 5 课的器材：发酵车间的不锈钢试验台上两套对照装置。
// 甲（有氧，前排）：气泵 → 盛 10% 氢氧化钠溶液的锥形瓶 → 酵母菌培养液 → 澄清石灰水；乙（无氧，后排右边）：封口放置过的酵母菌培养液 → 澄清石灰水。
// 右前方一只小试管架（两支盛酸性重铬酸钾溶液的试管）和滴瓶。
import { type MutableRefObject } from 'react'
import { Contact, DropBottle, FLASK, Flask, Hose, Pump, TestTube, TubeRack, slot } from './gear'
import type { V3 } from './kit'
import { M } from './layout'

/** 各只瓶子的位置（m，相对本课原点） */
export const A = { pump: [-0.44, 0.1] as const, naoh: [-0.25, 0.1] as const, yeast: [-0.08, 0.1] as const, lime: [0.09, 0.1] as const }
export const B = { yeast: [0.27, -0.1] as const, lime: [0.44, -0.1] as const }
export const RACK5 = [0.4, 0.2] as const
export const pos = (p: readonly [number, number], y = 0): V3 => [p[0] * M, y * M, p[1] * M]
/** 从前一只瓶的短管口接到后一只瓶的长管口（m） */
function link(a: readonly [number, number], b: readonly [number, number], top = 0.3): [number, number, number][] {
  const ax = a[0] + 0.008, bx = b[0] - 0.012
  return [[ax, 0.225, a[1]], [ax, top - 0.02, a[1]], [(ax + bx) / 2, top, (a[1] + b[1]) / 2], [bx, top - 0.02, b[1]], [bx, 0.215, b[1]]]
}
const DICHRO = '#e07a1a', GREEN = '#6f8a52'

/** pumpOn：甲开泵；bLinked：乙接上石灰水；turbA、turbB：两瓶石灰水的浑浊（0–1）；tested：滴了滤液；showNaoh：氢氧化钠瓶亮起 */
export function Bench5({ pumpOn, bLinked, turbA, turbB, tested, test }: { pumpOn: boolean; bLinked: boolean; turbA: number; turbB: number; tested: boolean; seal?: MutableRefObject<number>; test: MutableRefObject<number> }) {
  const t = tested || test.current > 0.5
  return <group>
    {/* 甲 */}
    <group position={pos(A.pump)}><Pump on={pumpOn} /><Contact w={0.16} d={0.12} /></group>
    <group position={pos(A.naoh)}><Flask fill={0.55} color="#eef3f2" opacity={0.3} bubbles={pumpOn ? 2.2 : 0} label="NaOH|10%" /><Contact w={0.14} d={0.14} /></group>
    <group position={pos(A.yeast)}><Flask fill={0.6} color="#e9d9a2" opacity={0.6} cloudy={0.6} bubbles={pumpOn ? 2.5 : 0} label="酵母菌|培养液" /><Contact w={0.14} d={0.14} /></group>
    <group position={pos(A.lime)}><Flask fill={0.55} color={turbA > 0.05 ? '#f3f0e6' : '#e6f0f2'} opacity={0.22 + turbA * 0.5} cloudy={turbA} bubbles={pumpOn ? 2.4 : 0} label="澄清|石灰水" /><Contact w={0.14} d={0.14} /></group>
    <Hose pts={[[A.pump[0] + 0.075, 0.05, A.pump[1]], [A.pump[0] + 0.11, 0.14, A.pump[1]], [A.naoh[0] - 0.05, 0.3, A.naoh[1]], [A.naoh[0] - 0.012, 0.28, A.naoh[1]], [A.naoh[0] - 0.012, 0.215, A.naoh[1]]]} />
    <Hose pts={link(A.naoh, A.yeast)} />
    <Hose pts={link(A.yeast, A.lime)} />
    {/* 乙：封口放置；接上以后才有一根管子通到石灰水 */}
    <group position={pos(B.yeast)}><Flask fill={0.6} color="#e9d9a2" opacity={0.6} cloudy={0.6} long={false} bubbles={0} label="酵母菌|培养液" /><Contact w={0.14} d={0.14} /></group>
    <group position={pos(B.lime)}><Flask fill={0.55} color={turbB > 0.05 ? '#f3f0e6' : '#e6f0f2'} opacity={0.22 + turbB * 0.5} cloudy={turbB} bubbles={bLinked ? 0.9 : 0} label="澄清|石灰水" /><Contact w={0.14} d={0.14} /></group>
    {bLinked ? <Hose pts={link(B.yeast, B.lime)} /> : <mesh position={[(B.yeast[0] + 0.008) * M, (FLASK.stopY + 0.05) * M, B.yeast[1] * M]}><sphereGeometry args={[0.006 * M, 12, 10]} /><meshStandardMaterial color="#7c2e22" roughness={0.7} /></mesh>}
    {/* 检验酒精：两支试管各盛 2 mL 滤液加酸性重铬酸钾溶液 */}
    <group position={pos(RACK5)}>
      <TubeRack n={2} pitch={0.04} />
      {[0, 1].map(k => <group key={k} position={slot(k, 2, 0.04)}><TestTube no={k ? '乙' : '甲'} fill={0.06} color={t && k === 1 ? GREEN : DICHRO} opacity={0.8} /></group>)}
      <Contact w={0.12} d={0.08} />
    </group>
    <group position={pos([RACK5[0] + 0.1, RACK5[1] - 0.04])}><DropBottle label="重铬酸钾|酸性" liquid={DICHRO} amber /></group>
  </group>
}
