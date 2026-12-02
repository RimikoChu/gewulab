// 酶和细胞呼吸实验室的课次表。做好一课，就把它的课号加进 READY
import type { LessonTab } from '@/components/lab/lab-shell'

const READY = new Set(['1', '2', '3', '4', '5', '6', '7', 'x', 'q'])
const ALL: [string, string, string][] = [
  ['1', '1', '酶的作用'], ['2', '2', '专一性'], ['3', '3', '温度和pH'], ['4', '4', 'ATP'],
  ['5', '5', '探究呼吸'], ['6', '6', '有氧呼吸'], ['7', '7', '无氧呼吸'], ['x', '拓展', '用在哪'], ['q', '测', '检测'],
]
export const LESSONS: LessonTab[] = ALL.map(([key, no, name]) => ({ key, no, name, disabled: !READY.has(key) }))
export const isReady = (key: string) => READY.has(key)
/** 切到另一课：改地址栏里 # 后面的课号，入口会跟着换 */
export const goLesson = (key: string) => { if (READY.has(key)) location.hash = key }
/** 实验室的名字 */
export const TITLE = '酶和细胞呼吸'
