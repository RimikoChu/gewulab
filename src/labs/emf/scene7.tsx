// 闭合电路 · 第 7 课的器材：工作台第 5 格的万用表台。正中一只指针式多用电表，左后方是新电池组（接线端开路），
// 右前方一块小板上两只待测电阻 A、B。量的时候两只戴手套的手握着红黑表笔。
import { Multimeter, type Leads } from './meter7'
import { PACKBOX, PackBox, RBOARD, ResistorBoard } from './gear'
import { BENCH, BZ, ST } from './layout'
import type { Part7, Range7, V3 } from './physics'

export const P7 = { pack: [-0.2, 0, -0.1] as V3, packS: 0.7, board: [0.22, 0, 0.08] as V3 }
export type Lead7 = 'rest' | 'short' | Part7
const add = (a: V3, b: V3, s = 1): V3 => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s]
/** 两支笔尖放在哪 */
export function leadsAt(at: Lead7): Leads {
  if (at === 'rest') return { red: [0.11, 0.012, 0.15], black: [-0.1, 0.012, 0.16], held: false }
  if (at === 'short') return { red: [0.025, 0.1, 0.16], black: [0.0, 0.1, 0.16], held: true }
  // 电池盒转了半圈，接线端朝着表
  if (at === 'pack') return { red: add(add(P7.pack, [-PACKBOX.pos[0], PACKBOX.pos[1], -PACKBOX.pos[2]], P7.packS), [0, 0.016, 0]), black: add(add(P7.pack, [-PACKBOX.neg[0], PACKBOX.neg[1], -PACKBOX.neg[2]], P7.packS), [0, 0.016, 0]), held: true }
  const [a, b] = RBOARD[at]
  return { red: add(add(P7.board, a), [0, 0.016, 0]), black: add(add(P7.board, b), [0, 0.016, 0]), held: true }
}

export function Rig7({ range = 'v50', frac = 0, zero = 0, at = 'rest' }: { range?: Range7; frac?: number; zero?: number; at?: Lead7 }) {
  return <group position={[ST.l7, BENCH.top, BZ]}>
    <Multimeter range={range} frac={frac} zero={zero} leads={leadsAt(at)} />
    <group position={P7.pack} scale={P7.packS} rotation-y={Math.PI}><PackBox /></group>
    <group position={P7.board}><ResistorBoard /></group>
  </group>
}
