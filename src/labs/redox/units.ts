// 画面的尺度：1 m 在画面里画成 M 个单位（器材小，放大一些阴影和镜头才好调）。化验台台面高 0.85 m。
import type { RY } from '@/lab-kit'

export const M = 6
export const TOP = 0.85 * M
export type V3 = [number, number, number]
/** 米 → 画面单位 */
export const u = (v: number) => v * M
/** 截面线从米换成画面单位 */
export const m = (p: RY[]): RY[] => p.map(([r, y]) => [r * M, y * M])
