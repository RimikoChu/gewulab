// 地表形态的塑造实验室的课次表
import type { LessonTab } from '@/components/lab/lab-shell'

const ALL: [string, string, string][] = [
  ['1', '1', '内力外力'], ['2', '2', '岩石循环'], ['3', '3', '褶皱'], ['4', '4', '断层'], ['5', '5', '河谷演变'], ['6', '6', '冲积平原'], ['7', '7', '聚落交通'], ['x', '拓展', '风冰溶洞'], ['q', '测', '随堂检测'],
]
export const LESSONS: LessonTab[] = ALL.map(([key, no, name]) => ({ key, no, name }))
export const isReady = (key: string) => ALL.some(a => a[0] === key)
/** 切到另一课：改地址栏里 # 后面的课号，入口会跟着换 */
export const goLesson = (key: string) => { location.hash = key }
