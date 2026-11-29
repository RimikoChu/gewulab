// 第 1 课的器材：主街北侧人行道上的五处（单元门、公交站、学校门口、菜市场、街角小广场），每处站着十个人；
// 一位感染者从家门口出发，一天走到一处，每接触一个人，那个人头顶冒出一个小圆点：灰的是没传上，红的是传上了。
import { useMemo } from 'react'
import * as THREE from 'three'
import type { Label } from '@/lab-kit'
import { STOPS, WALK_Z } from './layout'
import { Crowd, Walker, type Who } from './people'
import { MEASURES, type MeasureKey } from './physics'
import type { V3 } from './parts'

/** 每处十个人站的位置（相对这一处的中心）：围在感染者的北、东、西三面，南面留给镜头 */
const RING: [number, number][] = [[-2.3, -1.5], [-1.2, -2.3], [0.1, -2.5], [1.4, -2.1], [2.4, -1.2], [2.9, 0.3], [-2.9, 0.4], [2.1, 1.6], [-2.2, 1.7], [0.9, 2.2]]
export const personAt = (stop: number, k: number): V3 => [STOPS[stop].x + RING[k][0] + (stop === 1 ? 0.6 : 0), 0.06, WALK_Z + RING[k][1]]

/** 第 j 次接触（从 1 数起）发生在第几处、哪一个人、什么时刻（天，带小数）。一天里先走 0.3 天，再在 0.3 到 0.7 之间接触 c 个人 */
export function contactList(m: MeasureKey) {
  const M = MEASURES[m], out: { j: number; stop: number; k: number; t: number; red: boolean }[] = []
  for (let j = 1; j <= M.c * M.D; j++) {
    const d = Math.ceil(j / M.c) - 1, k = (j - 1) % M.c
    out.push({ j, stop: d, k, t: d + 0.3 + 0.4 * (k + 0.5) / M.c, red: (M.reds as readonly number[]).includes(j) })
  }
  return out
}
/** 感染者在时刻 t 站在哪、朝哪 */
export function walkerAt(t: number, D: number): { p: V3; ry: number; walking: boolean; home: boolean } {
  if (t >= D && D < 5) return { p: [STOPS[0].x, 0.06, -4.9], ry: 0, walking: false, home: true }
  const d = Math.min(4, Math.floor(t)), f = t - d
  const from = STOPS[Math.max(0, d - 1)].x, to = STOPS[d].x, u = d === 0 ? 1 : Math.min(1, f / 0.3)
  const s = u * u * (3 - 2 * u), x = from + (to - from) * s
  return { p: [x, 0.06, WALK_Z], ry: d > 0 && u < 1 ? Math.PI / 2 : 0.35, walking: d > 0 && u > 0 && u < 1, home: false }
}

export function Scene1({ m, t, mask, onWalker, links, big = false }: { m: MeasureKey; t: number; mask: boolean; onWalker: () => void; links: boolean; big?: boolean }) {
  const M = MEASURES[m]
  const people = useMemo(() => {
    const out: Who[] = []
    for (let s = 0; s < 5; s++) for (let k = 0; k < M.c; k++) {
      const p = personAt(s, k), w = walkerAt(s + 0.5, 5).p
      out.push({ p, ry: Math.atan2(STOPS[s].x - p[0], w[2] - p[2]), k: (s * 3 + k * 5) % 8, s: 0.94 + ((s * 7 + k * 3) % 5) * 0.03 })
    }
    return out
  }, [M.c])
  const list = useMemo(() => contactList(m), [m])
  const W = walkerAt(t, M.D)
  return (
    <group>
      <Crowd people={people} />
      <Walker pos={W.p} ry={W.ry} walk={W.walking} mask={mask} onClick={onWalker} k={1} />
      {/* 感染者脚下一圈淡红的光：一眼认出是他 */}
      <mesh position={[W.p[0], 0.09, W.p[2]]} rotation-x={-Math.PI / 2}><circleGeometry args={[0.55, 40]} /><meshBasicMaterial color="#ff5a4a" toneMapped={false} transparent opacity={0.35} depthWrite={false} /></mesh>
      {/* 接触过的人头顶的小圆点 */}
      {list.map(c => { const on = t >= c.t; if (!on) return null; const p = personAt(c.stop, c.k); return <Dot key={c.j} at={[p[0], big ? 2.6 : 2.08, p[2]]} red={c.red} big={big} /> })}
      {/* 居家牌：及早隔离时挂在单元门上 */}
      {W.home && <group position={[STOPS[0].x, 1.6, -5.85]}><mesh><boxGeometry args={[1.1, 0.5, 0.04]} /><meshStandardMaterial color="#f4efe2" /></mesh><mesh position={[0, 0, 0.025]}><planeGeometry args={[0.9, 0.3]} /><meshBasicMaterial color="#c0392b" /></mesh></group>}
      {/* 第 5 项任务：三个环节的指示环 */}
      {links && <mesh position={[W.p[0], 0.08, W.p[2]]} rotation-x={-Math.PI / 2}><ringGeometry args={[0.55, 0.7, 40]} /><meshBasicMaterial color="#ff6b5a" toneMapped={false} transparent opacity={0.85} /></mesh>}
    </group>
  )
}
function Dot({ at, red, big }: { at: V3; red: boolean; big: boolean }) {
  const col = useMemo(() => new THREE.Color(red ? '#ff3b2e' : '#d9e2e8').multiplyScalar(red ? 2.2 : 1.1), [red])
  return <mesh position={at}><sphereGeometry args={[(red ? 0.16 : 0.12) * (big ? 4 : 1), 18, 12]} /><meshBasicMaterial color={col} toneMapped={false} /></mesh>
}
