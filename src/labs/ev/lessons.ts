// 电动汽车实验室的课次表。做好一课，就把它的课号加进 READY。顶栏标签每个不超过五个字
import type { LessonTab } from '@/components/lab/lab-shell'

const READY = new Set(['1', '2', '3', '4', '5', '6', '7', 'x', 'q'])
const ALL: [string, string, string][] = [
  ['1', '1', '锂离子电池'], ['2', '2', '电芯参数'], ['3', '3', '电池包'], ['4', '4', '电动机'], ['5', '5', '功率'],
  ['6', '6', '能量回收'], ['7', '7', '充电'], ['x', '拓展', '续航'], ['q', '测', '随堂检测'],
]
export const LESSONS: LessonTab[] = ALL.map(([key, no, name]) => ({ key, no, name, disabled: !READY.has(key) }))
export const isReady = (key: string) => READY.has(key)
/** 切到另一课：改地址栏里 # 后面的课号，入口会跟着换 */
export const goLesson = (key: string) => { if (READY.has(key)) location.hash = key }
