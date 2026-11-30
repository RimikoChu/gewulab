// 氧化还原反应实验室的课次表。顶栏的课名每个不超过五个字
import type { LessonTab } from '@/components/lab/lab-shell'

const READY = new Set(['1', '2', '3', '4', '5', '6', '7', 'x', 'q'])
const ALL: [string, string, string][] = [
  ['1', '1', '化合价'], ['2', '2', '电子转移'], ['3', '3', '两剂'], ['4', '4', '强弱'], ['5', '5', '价态'],
  ['6', '6', '守恒'], ['7', '7', '配平'], ['x', '拓展', '消毒剂'], ['q', '测', '检测'],
]
export const LESSONS: LessonTab[] = ALL.map(([key, no, name]) => ({ key, no, name, disabled: !READY.has(key) }))
export const isReady = (key: string) => READY.has(key)
/** 切到另一课：改地址栏里 # 后面的课号，入口会跟着换 */
export const goLesson = (key: string) => { if (READY.has(key)) location.hash = key }
