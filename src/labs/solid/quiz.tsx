// 立体几何 · 随堂检测：九道选择题，第 1–6 题各对应一课，第 7、8 题对应第 7 课，第 9 题是综合题。答完立刻看对错和讲解。
// 背景跟着题目换：问展开图的看展开台，问体积的看沙台，问截面的看切割台，问线面关系和角的看屋架。
import { useState } from 'react'
import { ArrowLeft, ArrowRight, Check, X } from 'lucide-react'
import { Glass, LabButton, LabShell, LessonBlock, type Task } from '@/components/lab/lab-shell'
import { cn } from '@/lib/utils'
import { voiced } from '@/lab-kit/narration'
import At from './at'
import { UnfoldSet } from './station1'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import type { SPOT } from './spots'

interface Q { lesson: string; q: string; options: string[]; answer: number; why: string; at: keyof typeof SPOT }
const QS: Q[] = [
  { lesson: '1', at: 'unfold', q: '圆锥的底面半径是 3，母线长是 5，它的侧面展开图（扇形）的圆心角是多少？', options: ['108°', '180°', '216°', '270°'], answer: 2, why: '扇形的弧长等于底面周长 2π × 3 = 6π，半径是母线 5，圆心角 = 6π ÷ 5 = 6π/5，也就是 216°。拿高 4 当半径、把半径和直径弄混，都会得到别的数。' },
  { lesson: '2', at: 'sandHemi', q: '半径为 R 的半球，和底面半径为 R、高为 R 的圆锥，体积的比是？', options: ['1 : 1', '2 : 1', '3 : 1', '4 : 1'], answer: 1, why: '半球 ⅔πR³，圆锥 ⅓πR² × R = ⅓πR³，比是 2 : 1。用整只球去比会得 4 : 1。' },
  { lesson: '3', at: 'cut', q: '用一个平面去截正方体，截面不可能是下面哪种图形？', options: ['等边三角形', '直角三角形', '梯形', '六边形'], answer: 1, why: '截出三角形时，三个顶点在过同一个顶点的三条棱上。设它们到这个顶点的距离是 a、b、c，三边的平方是 a² + b²、b² + c²、c² + a²，任意两个之和都大于第三个，所以三个角都是锐角，切不出直角三角形。截一个角是等边三角形，过六条棱的中点是正六边形，梯形也切得出来。' },
  { lesson: '4', at: 'roofSW', q: '直线 a 和平面 α 内的一条直线 b 平行，那么 a 和 α 的位置关系是？', options: ['a ∥ α', 'a 在 α 内', 'a ∥ α 或 a 在 α 内', 'a 和 α 相交'], answer: 2, why: '判定定理要求 a 在平面 α 外。题目没说 a 在平面外，a 也可能就在 α 里面，所以是 a ∥ α 或 a 在 α 内。' },
  { lesson: '5', at: 'postS', q: '直线 l 和平面 α 内的两条直线都垂直，那么 l 和 α？', options: ['一定垂直', '一定平行', '不一定垂直', '一定不垂直'], answer: 2, why: '判定定理要求这两条直线相交。如果这两条直线平行，l 可能和 α 斜交，甚至在 α 里面，所以不一定垂直。' },
  { lesson: '6', at: 'eaveS', q: '双坡屋面半跨 4 m、脊高 3 m。屋面和水平的楼板所成二面角的正切值是？', options: ['3/5', '4/5', '3/4', '4/3'], answer: 2, why: '在檐口取一点，两条垂直于檐口的射线一条沿楼板、一条沿屋面，夹角的正切 = 脊高 ÷ 半跨 = 3/4。用斜长 5 去比得到的是正弦或余弦。' },
  { lesson: '7', at: 'ridgeS', q: '两个平面的法向量的夹角是 73.74°，从图上看这两个平面所成的二面角是钝角，这个二面角是？', options: ['73.74°', '106.26°', '16.26°', '163.74°'], answer: 1, why: '二面角和两个法向量的夹角相等或互补。图上是钝角，所以取补角 180° − 73.74° = 106.26°。' },
  { lesson: '7', at: 'surveySE', q: '直线的方向向量和平面的法向量夹角的余弦值是 0.6，那么这条直线和平面所成的角 θ 满足？', options: ['cos θ = 0.6', 'sin θ = 0.6', 'tan θ = 0.6', 'θ = 0.6°'], answer: 1, why: '线面角和“方向向量与法向量的夹角”互余（取锐角时），所以 sin θ = |cos⟨u, n⟩| = 0.6。' },
  { lesson: '2', at: 'sandFrus', q: '一只圆台形的杯子，上底半径 3 dm，下底半径 1.5 dm，高 2 dm，它能装多少沙？', options: ['9π dm³', '10.5π dm³', '12π dm³', '13.5π dm³'], answer: 1, why: 'V = ⅓πh(r′² + r′r + r²) = ⅓π × 2 × (2.25 + 4.5 + 9) = 10.5π dm³。拿上下底面积的平均数乘高会得 11.25π，不在选项里。' },
]
const TASKS: Task[] = [{ id: 'all', text: '做完九道题', note: '全部答过了' }, { id: 'pass', text: '答对七道以上', note: '掌握得不错' }]
const KEY = 'gewu:solid:q'

export default function Quiz() {
  const [i, setI] = useState(0)
  const [picked, setPicked] = useState<(number | null)[]>(() => { try { const a = JSON.parse(localStorage.getItem(KEY) || 'null'); return Array.isArray(a) && a.length === QS.length ? a : QS.map(() => null) } catch { return QS.map(() => null) } })
  const [finale, setFinale] = useState(false)
  const q = QS[i], mine = picked[i]
  const answered = picked.filter(x => x !== null).length, right = picked.filter((x, k) => x === QS[k].answer).length
  const choose = (k: number) => {
    if (mine !== null) return
    const n = picked.map((x, j) => (j === i ? k : x)); setPicked(n); try { localStorage.setItem(KEY, JSON.stringify(n)) } catch { /* 忽略 */ }
    if (n.every(x => x !== null)) setTimeout(() => setFinale(true), 1400)
  }
  const resetAll = () => { setPicked(QS.map(() => null)); setI(0); setFinale(false); try { localStorage.removeItem(KEY) } catch { /* 忽略 */ } }
  const done = { all: answered === QS.length, pass: right >= 7 }
  const hint = mine === null ? '选一个答案' : mine === q.answer ? '答对了' : `答错了：可以回到第 ${q.lesson} 课再做一遍`
  return (
    <LabShell autoStep={() => { if (mine === null) choose(q.answer); else if (i < QS.length - 1) setI(i + 1); return true }} title="立体几何" lessons={LESSONS} current="q" narration={voiced(NARRATION['q'], VOICE)} onLesson={goLesson} onReset={resetAll} hint={hint} actionsLabel={`第 ${i + 1} / ${QS.length} 题`}
      stage={q.lesson === '1' ? <At at="unfold" labels={[]} want={{ live: '1' }}><UnfoldSet active="cone" u={1} /></At> : <At at={q.at} labels={[]} />}
      lesson={<LessonBlock no="随堂检测" title="随堂检测" concept="九道题，看看都弄懂了没有" tasks={TASKS} done={done}
        theory={<p>每道题对应前面的一课。答错的题，回到那一课把任务再做一遍，比看答案更管用。题目可以反复做，点右上角“重做本课”清空。</p>} />}
      finale={finale && (
        <Glass className="px-5 py-4">
          <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">九道题都答完了 · 答对 {right} / {QS.length}</p>
          <p className="mt-1.5 text-[18px] leading-snug font-bold">{right === QS.length ? '全对。立体几何这一章你已经弄懂了。' : right >= 7 ? '掌握得不错。答错的题回到对应那一课再看看。' : '有几处还不稳。把答错的题对应的那一课再做一遍。'}</p>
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
