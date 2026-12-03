// 给地球测年龄实验室的课次表。做好一课，就把它的课号加进 READY
import type { LessonTab } from '@/components/lab/lab-shell'

export const TITLE = '给地球测年龄'
const READY = new Set(['1', '2', '3', '4', '5', '6', '7', 'x', 'q'])
const ALL: [string, string, string][] = [
  ['1', '1', '地层'], ['2', '2', '化石'], ['3', '3', '半衰期'], ['4', '4', '碳十四'], ['5', '5', '铀铅'], ['6', '6', '定年'], ['7', '7', '年代表'], ['x', '拓展', '小专题'], ['q', '测', '检测'],
]
export const LESSONS: LessonTab[] = ALL.map(([key, no, name]) => ({ key, no, name, disabled: !READY.has(key) }))
export const isReady = (key: string) => READY.has(key)
/** 切到另一课：改地址栏里 # 后面的课号，入口会跟着换 */
export const goLesson = (key: string) => { if (READY.has(key)) location.hash = key }
