// 车间的布局：比例、各房间和各课主角的位置。单独一个文件，场景里的大件和各课都从这里取，免得互相引用。
export const M = 6
export type V3 = [number, number, number]
/** 米 → 画面单位 */
export const W = (x: number, y: number, z: number): V3 => [x * M, y * M, z * M]
/** 台面高度（m） */
export const TOP = 0.86

/** 车间：x 的范围（m）、后墙 z、前沿 z、层高 */
export const HALL = { x0: 0, x1: 48, back: -3.2, front: 1.2, h: 3.4 }
/** 各房间的隔断（x）和名称 */
export const ROOMS = [
  { x0: 0, x1: 6, name: '称量间' }, { x0: 6, x1: 13, name: '气体站' }, { x0: 13, x1: 26, name: '车间化验室' },
  { x0: 26, x1: 36, name: '配液间' }, { x0: 36, x1: 48, name: '灌装包装间' },
]
/** 各课主角的位置（m） */
export const ST = {
  weigh: { x: 3, z: -2.35 },          // 称量罩下的天平
  gas: { x: 9.6, z: -2.3 },           // 气缸
  rack: { x: 15.6, z: -2.75 },        // 化验台西头：试剂架
  prep: { x: 19.6, z: -2.75 },        // 化验台中间：配制台
  test: { x: 23.6, z: -2.75 },        // 化验台东头：检测台
  conc: { x: 29.2, z: -1.9 },         // 浓配罐
  dil: { x: 32.9, z: -1.7 },          // 稀配罐
  packer: { x: 42.6, z: -1.1 },       // 装箱机
  table: { x: 46.3, z: -2.35 },       // 检验台
}
export const BENCH_Z = -2.75

