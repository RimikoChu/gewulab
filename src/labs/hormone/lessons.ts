// 激素调节和稳态实验室的课次表。做好一课，就把它的课号加进 READY
import type { LessonTab } from '@/components/lab/lab-shell'

const READY = new Set(['1', '2', '3', '4', '5', '6', '7', 'x', 'q'])
const ALL: [string, string, string][] = [
  ['1', '1', '内环境'], ['2', '2', '稳态'], ['3', '3', '激素的发现'], ['4', '4', '血糖平衡'],
  ['5', '5', '分级和反馈'], ['6', '6', '体温调节'], ['7', '7', '水盐平衡'], ['x', '拓展', '门诊问题'], ['q', '测', '检测'],
]
export const LESSONS: LessonTab[] = ALL.map(([key, no, name]) => ({ key, no, name, disabled: !READY.has(key) }))
export const isReady = (key: string) => READY.has(key)
/** 切到另一课：改地址栏里 # 后面的课号，入口会跟着换 */
export const goLesson = (key: string) => { if (READY.has(key)) location.hash = key }
export const TITLE = '激素调节和稳态'
