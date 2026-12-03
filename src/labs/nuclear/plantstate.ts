// 各课对厂区里固定设备的要求：三路管子染色染到哪、功率屏亮不亮、控制棒由谁来画。用一个小的共享状态交过去。
import { useLayoutEffect, useSyncExternalStore } from 'react'

export interface PlantState { flow: { one: number; two: number; sea: number }; power: boolean; rods: boolean }
const IDLE: PlantState = { flow: { one: 0, two: 0, sea: 0 }, power: false, rods: true }
let state = IDLE
const subs = new Set<() => void>()
const put = (s: PlantState) => { state = s; subs.forEach(f => f()) }
export const usePlant = () => useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f) } }, () => state)
/** 这一课要厂区变成什么样；离开这一课就恢复平时的样子 */
export function useSetPlant(s: Partial<PlantState>) {
  const one = s.flow?.one ?? 0, two = s.flow?.two ?? 0, sea = s.flow?.sea ?? 0, power = !!s.power, rods = s.rods ?? true
  useLayoutEffect(() => { put({ flow: { one, two, sea }, power, rods }) }, [one, two, sea, power, rods])
  useLayoutEffect(() => () => put(IDLE), [])
}
