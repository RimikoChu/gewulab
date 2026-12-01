// 物质进出细胞实验室的课次表。做好一课，就把它的课号加进 READY
import type { LessonTab } from '@/components/lab/lab-shell'

const READY = new Set(['1', '2', '3', '4', '5', '6', '7', 'x', 'q'])
const ALL: [string, string, string][] = [
  ['1', '1', '渗透作用'], ['2', '2', '质壁分离'], ['3', '3', '测浓度'], ['4', '4', '膜的结构'],
  ['5', '5', '被动运输'], ['6', '6', '主动运输'], ['7', '7', '胞吞胞吐'], ['x', '拓展', '身边的事'], ['q', '测', '检测'],
]
export const LESSONS: LessonTab[] = ALL.map(([key, no, name]) => ({ key, no, name, disabled: !READY.has(key) }))
export const isReady = (key: string) => READY.has(key)
/** 切到另一课：改地址栏里 # 后面的课号，入口会跟着换 */
export const goLesson = (key: string) => { if (READY.has(key)) location.hash = key }
/** 实验室的名字 */
export const TITLE = '物质进出细胞'
