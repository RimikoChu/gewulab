// 分段搭模型：沙盘上的东西很多，一口气搭完页面会卡住。这里把每件模型做成一小段任务排队，每次只做十来毫秒就把主线程让出来。
import { useEffect, useState } from 'react'

const queue: { key: string; prio: number; gen: Generator<void, unknown>; done: (v: unknown) => void }[] = []
const cache = new Map<string, unknown>(), waiting = new Map<string, Promise<unknown>>()
let running = false
const SLICE = 12
function pump() {
  running = true
  const t0 = performance.now()
  while (queue.length && performance.now() - t0 < SLICE) {
    queue.sort((a, b) => a.prio - b.prio)
    const j = queue[0], r = j.gen.next()
    if (r.done) { queue.shift(); cache.set(j.key, r.value); j.done(r.value) }
  }
  if (queue.length) setTimeout(pump, 0); else running = false
}
function request<T>(key: string, make: () => Generator<void, T>, prio: number): Promise<T> {
  const w = waiting.get(key); if (w) return w as Promise<T>
  const p = new Promise<T>(res => { queue.push({ key, prio, gen: make(), done: v => res(v as T) }) })
  waiting.set(key, p); if (!running) { running = true; setTimeout(pump, 0) }
  return p
}
/** 要一件模型，没搭好之前是 null。同一个 key 只搭一次 */
export function useJob<T>(key: string, make: () => Generator<void, T>, prio = 5): T | null {
  const [v, set] = useState<T | null>(() => (cache.get(key) as T) ?? null)
  useEffect(() => {
    let on = true
    const hit = cache.get(key) as T | undefined
    if (hit !== undefined) { set(hit); return }
    request(key, make, prio).then(x => on && set(x))
    return () => { on = false }
  }, [key])   // eslint-disable-line react-hooks/exhaustive-deps
  return v
}
