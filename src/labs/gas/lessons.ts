// 气体和热力学定律实验室的课次表。做好一课，就把它的课号加进 READY
import type { LessonTab } from '@/components/lab/lab-shell'

const READY = new Set(['1', '2', '3', '4', '5', '6', '7', 'x', 'q'])
const ALL: [string, string, string][] = [
  ['1', '1', '等温变化'], ['2', '2', '等容变化'], ['3', '3', '等压变化'], ['4', '4', '状态方程'], ['5', '5', '分子撞壁'],
  ['6', '6', '第一定律'], ['7', '7', '热机效率'], ['x', '拓展', '小实验'], ['q', '测', '检测'],
]
export const LESSONS: LessonTab[] = ALL.map(([key, no, name]) => ({ key, no, name, disabled: !READY.has(key) }))
export const isReady = (key: string) => READY.has(key)
/** 切到另一课：改地址栏里 # 后面的课号，入口会跟着换 */
export const goLesson = (key: string) => { if (READY.has(key)) location.hash = key }
