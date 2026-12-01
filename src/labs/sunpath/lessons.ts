// 昼夜长短和正午太阳高度实验室的课次表。做好一课，就把它的课号加进 READY。顶栏标签每个不超过五个字
import type { LessonTab } from '@/components/lab/lab-shell'

const READY = new Set(['1', '2', '3', '4', '5', '6', '7', 'x', 'q'])
const ALL: [string, string, string][] = [
  ['1', '1', '直射点'], ['2', '2', '昼弧和昼长'], ['3', '3', '昼长的变化'], ['4', '4', '正午太阳'], ['5', '5', '楼间距'],
  ['6', '6', '集热板'], ['7', '7', '太阳视运动'], ['x', '拓展', '再用一用'], ['q', '测', '随堂检测'],
]
export const LESSONS: LessonTab[] = ALL.map(([key, no, name]) => ({ key, no, name, disabled: !READY.has(key) }))
export const isReady = (key: string) => READY.has(key)
/** 切到另一课：改地址栏里 # 后面的课号，入口会跟着换 */
export const goLesson = (key: string) => { if (READY.has(key)) location.hash = key }
