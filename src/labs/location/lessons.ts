// 产业区位实验室的课次表
import type { LessonTab } from '@/components/lab/lab-shell'

const READY = new Set(['1', '2', '3', '4', '5', '6', '7', 'x', 'q'])
const ALL: [string, string, string][] = [
  ['1', '1', '自然条件'], ['2', '2', '离城远近'], ['3', '3', '主导因素'], ['4', '4', '区位变化'], ['5', '5', '产业集聚'],
  ['6', '6', '产业转移'], ['7', '7', '服务业'], ['x', '拓展', '真实选择'], ['q', '测', '检测'],
]
export const LESSONS: LessonTab[] = ALL.map(([key, no, name]) => ({ key, no, name, disabled: !READY.has(key) }))
export const isReady = (key: string) => READY.has(key)
/** 切到另一课：改地址栏里 # 后面的课号，入口会跟着换 */
export const goLesson = (key: string) => { if (READY.has(key)) location.hash = key }
