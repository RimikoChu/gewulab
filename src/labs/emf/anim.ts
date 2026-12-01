// 这间实验室常用的几个动画状态：等一会儿再算“稳住了”、缓动、夹在范围里。
import { useEffect, useState } from 'react'

/** key 变了以后，过 ms 毫秒才算稳住 */
export function useSettled(key: string, ms: number) {
  const [okKey, setOkKey] = useState<string | null>(null)
  useEffect(() => { const t = setTimeout(() => setOkKey(key), ms); return () => clearTimeout(t) }, [key, ms])
  return okKey === key
}
/** 缓入缓出 */
export const ease = (t: number) => t * t * (3 - 2 * t)
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))
