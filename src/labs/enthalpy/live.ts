// 各课和大场景之间传的“活”状态：发动机点没点火、水蒸气冒多少、贮罐液位、管道结霜。
// 这些量每一帧都在变，不走 React 的重新渲染：课里写进 LIVE，场景里的部件在 useFrame 里读。
export const M = 6      // 画面里 1 m 画成多少个单位（化验台上的器材要够大，镜头才不会贴得太近）

export const LIVE = {
  fire: 0,          // 喷管的火焰（0–1）
  chamberGlow: 0,   // 燃烧室里的火光（剖开时看得见，0–1）
  steam: 0,         // 导流槽口涌出水蒸气的多少（0–1）
  idle: 0,          // 观察窗外发动机喷出的一缕白汽（第 3 课，0–1）
  h2: 0.85,         // 液氢球罐的液位（0–1）
  o2: 0.85,         // 液氧罐的液位（0–1）
  frost: 0,         // 输送管结霜（0–1）
  cut: 0,           // 发动机朝镜头剖开（第 2 课为 1）
}
export type Live = typeof LIVE
/** 每一课进来时把场景恢复成平常的样子，再按自己的需要改 */
export function resetLive(p: Partial<Live> = {}) { Object.assign(LIVE, { fire: 0, chamberGlow: 0, steam: 0, idle: 0, h2: 0.85, o2: 0.85, frost: 0, cut: 0 }, p) }
