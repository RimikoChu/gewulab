// 闭合电路实验室的课次表。做好一课，就把它的课号加进 READY。顶栏标签每个不超过五个字
import type { LessonTab } from '@/components/lab/lab-shell'

const READY = new Set(['1', '2', '3', '4', '5', '6', '7', 'x', 'q'])
const ALL: [string, string, string][] = [
  ['1', '1', '电动势'], ['2', '2', '闭合电路'], ['3', '3', '路端电压'], ['4', '4', '测 E 和 r'], ['5', '5', '输出功率'],
  ['6', '6', '电动机'], ['7', '7', '多用电表'], ['x', '拓展', '小实验'], ['q', '测', '随堂检测'],
]
export const LESSONS: LessonTab[] = ALL.map(([key, no, name]) => ({ key, no, name, disabled: !READY.has(key) }))
export const isReady = (key: string) => READY.has(key)
/** 切到另一课：改地址栏里 # 后面的课号，入口会跟着换 */
export const goLesson = (key: string) => { if (READY.has(key)) location.hash = key }
