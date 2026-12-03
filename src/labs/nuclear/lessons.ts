// 原子核和核能实验室的课次表
import type { LessonTab } from '@/components/lab/lab-shell'

export const TITLE = '原子核和核能'
const ALL: [string, string, string][] = [
  ['1', '1', '三种射线'], ['2', '2', '衰变'], ['3', '3', '半衰期'], ['4', '4', '核反应'], ['5', '5', '结合能'], ['6', '6', '裂变'], ['7', '7', '聚变'], ['x', '拓展', '小实验'], ['q', '测', '检测'],
]
export const LESSONS: LessonTab[] = ALL.map(([key, no, name]) => ({ key, no, name }))
export const isReady = (key: string) => ALL.some(l => l[0] === key)
/** 切到另一课：改地址栏里 # 后面的课号，入口会跟着换 */
export const goLesson = (key: string) => { if (isReady(key)) location.hash = key }
