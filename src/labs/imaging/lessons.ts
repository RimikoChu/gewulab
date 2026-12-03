// 医学影像实验室的课次表。做好一课，就把它的课号加进 READY
import type { LessonTab } from '@/components/lab/lab-shell'

const READY = new Set(['1', '2', '3', '4', '5', '6', '7', 'x', 'q'])
const ALL: [string, string, string][] = [
  ['1', '1', 'X 光'], ['2', '2', '胸片'], ['3', '3', 'CT'], ['4', '4', 'B 超'],
  ['5', '5', '多普勒'], ['6', '6', '示踪'], ['7', '7', '剂量'], ['x', '拓展', '小专题'], ['q', '测', '检测'],
]
export const TITLE = '医学影像'
export const LESSONS: LessonTab[] = ALL.map(([key, no, name]) => ({ key, no, name, disabled: !READY.has(key) }))
export const isReady = (key: string) => READY.has(key)
/** 切到另一课：改地址栏里 # 后面的课号，入口会跟着换 */
export const goLesson = (key: string) => { if (READY.has(key)) location.hash = key }
