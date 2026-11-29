// 卫星定位 · 随堂检测：九道选择题，每题对应前面的一课。答完立刻看对错和讲解。背景是山顶地面站的全景。
import { useState } from 'react'
import * as THREE from 'three'
import { ArrowLeft, ArrowRight, Check, X } from 'lucide-react'
import { Glass, LabButton, LabShell, LessonBlock, type Task } from '@/components/lab/lab-shell'
import { cn } from '@/lib/utils'
import { LabStage } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { LESSONS, goLesson } from './lessons'
import { GROUND, ST } from './world'
import { NARRATION } from './narration'
import { VOICE } from './voice'

interface Q { lesson: string; q: string; options: string[]; answer: number; why: string }
const QS: Q[] = [
  { lesson: '1', q: '手机的钟比卫星的钟快了 1 μs。用它量出的到卫星的距离会差多少？', options: ['约 0.3 m', '约 300 m', '约 300 km', '不受影响'], answer: 1, why: '距离 = 光速 × 时间：3.00 × 10⁸ m/s × 10⁻⁶ s = 300 m。光速很大，钟差一点点，距离就差很多。' },
  { lesson: '2', q: '平地上只有两座信标，手机量得到它们的距离各是 5 km。能确定手机的位置吗？', options: ['能，两个圆交于一点', '不能，两个圆一般有两个交点，还要第三座信标', '不能，至少要十座', '能，取两座信标连线的中点'], answer: 1, why: '两个圆一般交于两点，分不出手机在两座信标连线的哪一侧。第三个圆只过其中一点。' },
  { lesson: '3', q: '空间里知道手机到三颗卫星的准确距离，三个球面一般交于', options: ['一个点', '两个点，其中一个在地面附近', '一个圆', '一个球面'], answer: 1, why: '两个球面交出一个圆，第三个球面和这个圆交于两个点。一个在地面附近，另一个远在太空，手机取地面上的那个。' },
  { lesson: '4', q: '手机定位至少要同时收到四颗卫星的信号，主要是因为', options: ['第四颗是备用的', '空间有四个维度', '除了 x、y、z，手机自己的钟差也是未知数', '三颗卫星的信号太弱'], answer: 2, why: '手机的钟不准，量到每颗卫星的距离都多出同一段。x、y、z 加上钟差是四个未知数，要四个方程，也就是四颗卫星。' },
  { lesson: '5', q: '关于地球静止轨道卫星，下面的说法哪个对？', options: ['它相对太阳静止不动', '它可以定点在北京的正上方', '它在赤道上空，绕地心一周的时间等于地球自转的周期', '它离地面比中圆轨道卫星近'], answer: 2, why: '“静止”是相对地面：它每秒飞 3.07 km，正好和脚下的地面转得一样快。轨道面必须过地心，又要和地面同步，只能在赤道上空，离地面约 35800 km，比中圆轨道高。' },
  { lesson: '6', q: '把地球看作半径 6371 km 的球。在北纬 60° 的纬线上，经度相差 1° 的两点，东西相距约', options: ['111 km', '96 km', '56 km', '0 km'], answer: 2, why: '纬线圈的半径是 R cos φ。经度 1° 在赤道上约 111.2 km，到北纬 60° 要乘 cos 60° = 0.5，约 56 km。' },
  { lesson: '7', q: '在两边都是高楼的窄街里，手机的定位常常比在广场上差，主要是因为', options: ['楼把手机的钟弄慢了', '只看得见头顶一小片天上的卫星，定位线交得太斜；还有被楼反射的信号', '街上的卫星信号传得更慢', '楼里的人太多'], answer: 1, why: '每个距离量得一样准，可是看得见的卫星都挤在头顶一条缝里，定位线交得很斜，误差被放大；被玻璃幕墙反射的信号还多走了路。' },
  { lesson: '1', q: '综合：静止轨道卫星离地面约 35800 km。它正下方的地面站收到它的信号，大约晚了多久？', options: ['1.2 ms', '12 ms', '119 ms', '1.19 s'], answer: 2, why: '时间 = 距离 ÷ 光速 = 35800 km ÷ 300000 km/s ≈ 0.119 s = 119 ms。' },
  { lesson: '4', q: '综合：在平地的试验场上，手机的钟快了 2 μs，它量到三座信标的距离', options: ['都偏长约 600 m，三个圆不再交于一点', '都偏短约 600 m', '只有最远的那座偏长', '没有变化'], answer: 0, why: '钟差对每个距离的影响相同：2 μs × 3.00 × 10⁸ m/s = 600 m，三个距离都偏长 600 m，三个圆围出一个小三角形，不再交于一点。' },
]
const TASKS: Task[] = [{ id: 'all', text: '做完九道题', note: '全部答过了' }, { id: 'pass', text: '答对七道以上', note: '掌握得不错' }]
const KEY = 'gewu:gnss:q'
/** 背景：山顶地面站的全景，天线场、试验场、机房，远处是海和山 */
const VIEW: [number, number] = [0.62, 0.17]
const TARGET = new THREE.Vector3(-20, 5, -16)
const SPAN: [number, number] = [74, 26]

export default function Quiz() {
  const [i, setI] = useState(0)
  const [picked, setPicked] = useState<(number | null)[]>(() => { try { const a = JSON.parse(localStorage.getItem(KEY) || 'null'); return Array.isArray(a) && a.length === QS.length ? a : QS.map(() => null) } catch { return QS.map(() => null) } })
  const [finale, setFinale] = useState(false)
  const q = QS[i], mine = picked[i]
  const answered = picked.filter(x => x !== null).length, right = picked.filter((x, k) => x === QS[k].answer).length
  const choose = (k: number) => {
    if (mine !== null) return
    const n = picked.map((x, j) => j === i ? k : x); setPicked(n); try { localStorage.setItem(KEY, JSON.stringify(n)) } catch { /* 忽略 */ }
    if (n.every(x => x !== null)) setTimeout(() => setFinale(true), 1400)
  }
  const resetAll = () => { setPicked(QS.map(() => null)); setI(0); setFinale(false); try { localStorage.removeItem(KEY) } catch { /* 忽略 */ } }
  const done = { all: answered === QS.length, pass: right >= 7 }
  const hint = mine === null ? '选一个答案' : mine === q.answer ? '答对了' : `答错了：可以回到第 ${q.lesson} 课再做一遍`
  return (
    <LabShell narration={voiced(NARRATION['q'], VOICE)} autoStep={() => { if (mine === null) choose(q.answer); else if (i < QS.length - 1) setI(i + 1); return true }} title="卫星定位" lessons={LESSONS} current="q" onLesson={goLesson} onReset={resetAll} hint={hint} actionsLabel={`第 ${i + 1} / ${QS.length} 题`}
      stage={<LabStage labels={[]} target={TARGET} span={SPAN} view={VIEW} {...GROUND}><group /></LabStage>}
      lesson={<LessonBlock no="随堂检测" title="随堂检测" concept="九道题，看看都弄懂了没有" tasks={TASKS} done={done}
        theory={<p>每道题对应前面的一课。答错的题，回到那一课把任务再做一遍，比看答案更管用。题目可以反复做，点右上角“重做本课”清空。拓展课的内容不考。</p>} />}
      finale={finale && (
        <Glass className="px-6 py-5">
          <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">九道题都答完了</p>
          <p className="mt-2 text-[21px] leading-snug font-bold">答对 {right} / {QS.length}</p>
          <p className="mt-2 text-[14px] leading-relaxed text-white/75">{right === QS.length ? '全对。手机怎么知道自己在哪儿，你已经弄懂了。' : right >= 7 ? '掌握得不错。答错的题回到对应那一课再看看。' : '有几处还不稳。把答错的题对应的那一课再做一遍。'}</p>
        </Glass>
      )}
      panel={
        <Glass className="px-4 py-4">
          <div className="flex items-center justify-between text-[12.5px] text-white/55"><span>第 {i + 1} / {QS.length} 题 · 对应第 {q.lesson} 课</span><span className="tabular-nums">答对 {right} / {answered}</span></div>
          <div className="mt-2 flex gap-1">{QS.map((x, k) => <button key={k} onClick={() => setI(k)} aria-label={`第 ${k + 1} 题`} className={cn('h-1.5 flex-1 rounded-full', picked[k] === null ? 'bg-white/15' : picked[k] === x.answer ? 'bg-[#35c7b3]' : 'bg-[#ff6b6b]', k === i && 'ring-2 ring-white/60')} />)}</div>
          <p className="mt-4 text-[16px] leading-relaxed font-medium">{q.q}</p>
          <div className="mt-4 flex flex-col gap-2">
            {q.options.map((o, k) => {
              const isRight = mine !== null && k === q.answer, isWrong = mine === k && k !== q.answer
              return (
                <button key={k} onClick={() => choose(k)} disabled={mine !== null}
                  className={cn('flex min-h-11 items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-[15px] transition-colors', isRight ? 'bg-[#35c7b3]/25 text-white' : isWrong ? 'bg-[#ff6b6b]/25 text-white' : mine !== null ? 'bg-white/6 text-white/50' : 'bg-white/10 hover:bg-white/18')}>
                  <span className={cn('grid size-6 flex-none place-items-center rounded-full text-[13px] font-semibold', isRight ? 'bg-[#35c7b3] text-[#06231f]' : isWrong ? 'bg-[#ff6b6b] text-white' : 'bg-white/12')}>{isRight ? <Check className="size-3.5" strokeWidth={3.5} /> : isWrong ? <X className="size-3.5" strokeWidth={3.5} /> : 'ABCD'[k]}</span>{o}
                </button>
              )
            })}
          </div>
          {mine !== null && <p className="hint-in mt-4 rounded-xl bg-white/8 px-3.5 py-3 text-[14px] leading-relaxed text-white/85">{q.why}</p>}
        </Glass>
      }
      actions={<>
        <LabButton onClick={() => setI(k => Math.max(0, k - 1))} disabled={i === 0}><ArrowLeft className="size-4" />上一题</LabButton>
        <LabButton primary={mine !== null} pulse={mine !== null && i < QS.length - 1} onClick={() => setI(k => Math.min(QS.length - 1, k + 1))} disabled={i === QS.length - 1}>下一题<ArrowRight className="size-4" /></LabButton>
        {mine !== null && mine !== q.answer && <LabButton onClick={() => goLesson(q.lesson)}>回第 {q.lesson} 课</LabButton>}
      </>}
      extras={null}
    />
  )
}
