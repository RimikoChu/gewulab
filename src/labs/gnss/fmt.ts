// 读数的写法：同一个量在全实验室用同一个单位和同样的小数位数。只管格式，不做计算。
/** 时刻：12:00:00 之后过了 t 秒，写到微秒 */
export const stamp = (t: number) => `12:00:00.${String(Math.round(t * 1e6)).padStart(6, '0')}`
/** 毫秒，三位小数 */
export const ms3 = (t: number) => (t * 1e3).toFixed(3)
/** 微秒，两位小数 */
export const us2 = (t: number) => (t * 1e6).toFixed(2)
/** 千米，带千分位 */
export const km = (d: number, n = 1) => d.toLocaleString('zh-CN', { minimumFractionDigits: n, maximumFractionDigits: n })
/** 多出来的一段距离：不到 1 km 写成米 */
export const extra = (d: number) => d < 1 ? `+${Math.round(d * 1000)} m` : `+${Math.round(d)} km`
/** 度，五位小数 */
export const deg5 = (d: number) => d.toFixed(5)
/** 平面坐标 */
export const xy = (p: [number, number], n = 2) => `(${p[0].toFixed(n)}, ${p[1].toFixed(n)})`
/** 场上的坐标：整数就写整数，不是整数写一位小数 */
export const c1 = (v: number) => { const r = Math.round(v * 10) / 10; return Object.is(r, -0) ? '0' : Number.isInteger(r) ? r.toFixed(0) : r.toFixed(1) }
