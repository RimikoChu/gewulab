// 三角函数 · 随堂检测：九道选择题，每题对应前面的一课。答完立刻看对错和讲解。
// 背景跟着题目换：问轮子的看大轮，问图象的看记录屏，问潮水的看潮位站。
import { useState } from 'react'
import { ArrowLeft, ArrowRight, Check, X } from 'lucide-react'
import { Glass, LabButton, LabShell, LessonBlock, type Task } from '@/components/lab/lab-shell'
import { cn } from '@/lib/utils'
import { voiced } from '@/lab-kit/narration'
import At from './at'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { Curve, Dash, Panel, C } from './plot'
import { A5 } from './scene5'
import { OnScreen, SPOT } from './world'

interface Q { lesson: string; q: string; options: string[]; answer: number; why: string; at: keyof typeof SPOT; graph?: 'half' | 'shift' }
const QS: Q[] = [
  { lesson: '1', at: 'front', q: '下面哪个角和 −330° 的终边相同？', options: ['30°', '330°', '−30°', '150°'], answer: 0, why: '−330° + 360° = 30°，相差一整圈。顺时针转 330° 和逆时针转 30° 停在同一个位置；负号只说明转的方向，不说明在第四象限。' },
  { lesson: '2', at: 'wholeBig', q: '摩天轮半径 50 m，一段轮缘所对的圆心角是 2 rad，这段轮缘长多少？', options: ['25 m', '100 m', '100π m', '约 1.75 m'], answer: 1, why: 'l = αr = 2 × 50 = 100 m。2 rad 不是 2°；弧度本身就是比值，不用再乘 π。' },
  { lesson: '3', at: 'axisBig', q: '角 α 的终边经过点 (−3, 4)，sin α 等于多少？', options: ['−3/5', '3/5', '4/5', '−4/5'], answer: 2, why: 'r = √(3² + 4²) = 5，sin α = y / r = 4/5。纵坐标对应正弦，横坐标对应余弦；点在第二象限，正弦为正。' },
  { lesson: '4', at: 'mirror', q: '下面哪个式子对任意角 α 都成立？', options: ['sin(π − α) = −sin α', 'cos(π + α) = cos α', 'cos(−α) = −cos α', 'sin(π/2 − α) = cos α'], answer: 3, why: '关于 45° 斜线对称，x 和 y 对调：sin(π/2 − α) = cos α。另外三个的正负号都反了：sin(π − α) = sin α，cos(π + α) = −cos α，cos(−α) = cos α。' },
  { lesson: '5', at: 'screen', graph: 'half', q: '在 [0, 2π] 上，sin x ≥ ½ 的 x 的范围是？', options: ['[0, π/6]', '[π/6, 5π/6]', '[π/3, 2π/3]', '[π/6, π/2]'], answer: 1, why: 'sin(π/6) = sin(5π/6) = ½，曲线在这两点之间高于 ½ 这条线，所以是 [π/6, 5π/6]。[π/3, 2π/3] 是把 ½ 当成了余弦的值。' },
  { lesson: '6', at: 'screen6', graph: 'shift', q: '把 y = sin 2x 的图象怎样平移，得到 y = sin(2x + π/3) 的图象？', options: ['向左 π/3', '向右 π/3', '向左 π/6', '向右 π/6'], answer: 2, why: 'sin(2x + π/3) = sin 2(x + π/6)，平移量是 φ/ω = (π/3) ÷ 2 = π/6，φ 为正向左。只看 φ 会错选“向左 π/3”。' },
  { lesson: '6', at: 'platform', q: '摩天轮半径 50 m，最低点离地 10 m，24 min 转一圈。从最低点上舱，4 min 后离地多高？', options: ['25 m', '35 m', '60 m', '85 m'], answer: 1, why: '4 min 转过 60°。h = 60 − 50 cos 60° = 60 − 25 = 35 m。答 25 m 是忘了加轴心的高度和最低点的 10 m。' },
  { lesson: '7', at: 'station', q: '某港口一天里水深最大 5.8 m、最小 2.2 m，相邻两次最大水深隔 12.4 h。用 h = A sin(ωt + φ) + b 来描述，A 和 ω 是？', options: ['1.8，5π/31', '3.6，5π/31', '1.8，12.4', '4.0，π/6'], answer: 0, why: 'A = (5.8 − 2.2) ÷ 2 = 1.8；ω = 2π ÷ 12.4 = 5π/31。3.6 是最大值减最小值，没有除以 2；12.4 是周期，不是 ω。' },
  { lesson: '2', at: 'rimNear', q: '摩天轮半径 50 m，开快速档，12 min 转一圈。一只座舱 1 min 走过的轮缘大约多长？', options: ['13.09 m', '26.18 m', '30 m', '52.36 m'], answer: 1, why: 'ω = 2π ÷ 12 = π/6 rad/min，1 min 转过 π/6，弧长 l = αr = π/6 × 50 ≈ 26.18 m。13.09 m 是正常转速时的答案。' },
]
const TASKS: Task[] = [{ id: 'all', text: '做完九道题', note: '全部答过了' }, { id: 'pass', text: '答对七道以上', note: '掌握得不错' }]
const KEY = 'gewu:trig:q'

function Graph({ kind }: { kind: 'half' | 'shift' }) {
  return (
    <OnScreen>
      <Panel A={A5}>
        {kind === 'half' ? <>
          <Curve A={A5} f={Math.sin} a={0} b={2 * Math.PI} color={C.cur} width={1.6} />
          <Dash A={A5} p={[0, 0.5]} q={[4 * Math.PI, 0.5]} color={C.hi} width={0.8} gap={4} />
        </> : <>
          <Curve A={A5} f={x => Math.sin(2 * x)} a={0} b={4 * Math.PI} color={C.base} width={1.4} />
          <Curve A={A5} f={x => Math.sin(2 * x + Math.PI / 3)} a={0} b={4 * Math.PI} color={C.cur} width={1.6} />
        </>}
      </Panel>
    </OnScreen>
  )
}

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
    <LabShell autoStep={() => { if (mine === null) choose(q.answer); else if (i < QS.length - 1) setI(i + 1); return true }} title="三角函数" lessons={LESSONS} current="q" narration={voiced(NARRATION['q'], VOICE)} onLesson={goLesson} onReset={resetAll} hint={hint} actionsLabel={`第 ${i + 1} / ${QS.length} 题`}
      stage={<At at={q.at} labels={[]} want={q.graph ? { screen: true } : undefined}>{q.graph && <Graph kind={q.graph} />}</At>}
      lesson={<LessonBlock no="随堂检测" title="随堂检测" concept="九道题，看看都弄懂了没有" tasks={TASKS} done={done}
        theory={<p>每道题对应前面的一课。答错的题，回到那一课把任务再做一遍，比看答案更管用。题目可以反复做，点右上角“重做本课”清空。</p>} />}
      finale={finale && (
        <Glass className="px-5 py-4">
          <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">九道题都答完了 · 答对 {right} / {QS.length}</p>
          <p className="mt-1.5 text-[18px] leading-snug font-bold">{right === QS.length ? '全对。三角函数你已经弄懂了。' : right >= 7 ? '掌握得不错。答错的题回到对应那一课再看看。' : '有几处还不稳。把答错的题对应的那一课再做一遍。'}</p>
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
