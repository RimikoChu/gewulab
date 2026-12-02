// 统计和概率分布 · 随堂检测：九道选择题。第 1–6 题和第 8、9 题各对应一课（第 2 课两道），第 7 题是综合题。答完立刻看对错和讲解。
// 背景跟着题目换：问抽样的看料架，问直方图的看料槽，问方差的看检验台，问二项分布的看抽检台，问正态分布的看全检线，问回归的看检验平台，问独立性检验的看看板。
import { useState } from 'react'
import { ArrowLeft, ArrowRight, Check, X } from 'lucide-react'
import { Glass, LabButton, LabShell, LessonBlock, type Task } from '@/components/lab/lab-shell'
import { cn } from '@/lib/utils'
import { voiced } from '@/lab-kit/narration'
import At from './at'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import type { SpotKey } from './spots'

interface Q { lesson: string; q: string; options: string[]; answer: number; why: string; at: SpotKey }
const QS: Q[] = [
  { lesson: '1', at: 'rack', q: '一批零件由三台机床加工，分别有 1000、600、400 件。按比例分层抽取 100 件，第三台机床的零件应抽多少件？', options: ['20', '25', '33', '40'], answer: 0, why: '按比例分配：100 × 400 ÷ 2000 = 20。三层平均分会得 33；拿 400 去除以第一层的 1000 会得 40。' },
  { lesson: '2', at: 'gauge', q: '频率分布直方图里，一个小矩形的面积表示这一组的什么？', options: ['频数', '频率', '频率 ÷ 组距', '组距'], answer: 1, why: '矩形的高是频率 ÷ 组距，宽是组距，面积 = 组距 × 频率 ÷ 组距 = 频率。所有矩形的面积加起来是 1。' },
  { lesson: '2', at: 'gauge', q: '直方图里，[10.000, 10.020) 这一组的频率是 0.30，它前面各组的频率之和是 0.36。中位数大约是多少？', options: ['10.0047', '10.0093', '10.0100', '10.0140'], answer: 1, why: '还差 0.50 − 0.36 = 0.14 的面积，这一组每 0.020 mm 占 0.30，所以往右走 0.020 × 0.14 ÷ 0.30 ≈ 0.0093：中位数约 10.0093。直接取这一组的中点会得 10.0100。' },
  { lesson: '3', at: 'inspA', q: '五个零件的直径是 9.97、9.99、10.00、10.01、10.03（mm），它们的标准差是多少？', options: ['0.0004 mm', '0.02 mm', '0.024 mm', '0.06 mm'], answer: 1, why: '平均数 10.00，偏差 −0.03、−0.01、0、0.01、0.03，方差 (9 + 1 + 0 + 1 + 9) ÷ 5 × 10⁻⁴ = 0.0004 mm²，标准差 0.02 mm。0.0004 是方差，0.06 是极差。' },
  { lesson: '4', at: 'check', q: '每件产品是次品的概率是 0.1，各件互不影响。抽 10 件，恰好有 1 件次品的概率约是多少？', options: ['0.039', '0.100', '0.349', '0.387'], answer: 3, why: 'P(X = 1) = C(10, 1) × 0.1 × 0.9⁹ ≈ 0.387。漏乘 C(10, 1) 会得 0.039；0.349 是一件次品都没有的概率。' },
  { lesson: '5', at: 'sorter', q: '零件直径 X ~ N(10, 0.02²)，P(9.96 ≤ X ≤ 10.04) 约等于多少？', options: ['0.6827', '0.9545', '0.9973', '0.5'], answer: 1, why: '9.96 和 10.04 离 μ = 10 各 0.04，正好是 2σ，所以是 P(μ − 2σ ≤ X ≤ μ + 2σ) ≈ 0.9545。' },
  { lesson: '4', at: 'check', q: '一条生产线每件合格的概率是 0.9973，各件互不影响。连着抽 10 件全部合格的概率约是多少？', options: ['0.9973', '0.973', '0.9', '0.027'], answer: 1, why: '10 件互不影响，都合格的概率是 0.9973¹⁰ ≈ 0.973，比一件合格的概率小。' },
  { lesson: '6', at: 'plate', q: '由五组数据求得经验回归方程 ŷ = 1.55x − 0.3，已知 x̄ = 6。这条直线一定经过哪个点？', options: ['(0, 0)', '(6, 9)', '(6, 9.3)', '(1.55, −0.3)'], answer: 1, why: '经验回归直线一定过 (x̄, ȳ)：ȳ = 1.55 × 6 − 0.3 = 9。忘了减 0.3 会得 9.3。' },
  { lesson: '7', at: 'board', q: '由列联表算得 χ² = 3.907。已知 α = 0.05 时临界值是 3.841，α = 0.01 时是 6.635。下面哪个说法对？', options: ['在犯错误的概率不超过 0.01 的前提下认为两个变量有关', '在犯错误的概率不超过 0.05 的前提下认为两个变量有关', '两个变量一定无关', '有 95% 的个体受到了影响'], answer: 1, why: '3.907 ≥ 3.841，但小于 6.635：只能在犯错误的概率不超过 0.05 的前提下认为有关。α 越小，要求越高。“95%”说的不是个体的比例。' },
]
const TASKS: Task[] = [{ id: 'all', text: '做完九道题', note: '全部答过了' }, { id: 'pass', text: '答对七道以上', note: '掌握得不错' }]
const KEY = 'gewu:stats:q'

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
    <LabShell autoStep={() => { if (mine === null) choose(q.answer); else if (i < QS.length - 1) setI(i + 1); return true }} title="统计和概率分布" lessons={LESSONS} current="q" narration={voiced(NARRATION['q'], VOICE)} onLesson={goLesson} onReset={resetAll} hint={hint} actionsLabel={`第 ${i + 1} / ${QS.length} 题`}
      stage={<At at={q.at} labels={[]} />}
      lesson={<LessonBlock no="随堂检测" title="随堂检测" concept="九道题，看看都弄懂了没有" tasks={TASKS} done={done}
        theory={<p>每道题对应前面的一课，第 7 题把二项分布和正态分布连起来考。答错的题，回到那一课把任务再做一遍，比看答案更管用。题目可以反复做，点右上角“重做本课”清空。</p>} />}
      finale={finale && (
        <Glass className="px-5 py-4">
          <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">九道题都答完了 · 答对 {right} / {QS.length}</p>
          <p className="mt-1.5 text-[18px] leading-snug font-bold">{right === QS.length ? '全对。统计和概率分布这一单元你已经弄懂了。' : right >= 7 ? '掌握得不错。答错的题回到对应那一课再看看。' : '有几处还不稳。把答错的题对应的那一课再做一遍。'}</p>
        </Glass>
      )}
      panel={
        <Glass className="px-4 py-4">
          <div className="flex items-center justify-between text-[12.5px] text-white/55"><span>第 {i + 1} / {QS.length} 题 · 对应第 {q.lesson} 课{i === 6 ? '（综合）' : ''}</span><span className="tabular-nums">答对 {right} / {answered}</span></div>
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
