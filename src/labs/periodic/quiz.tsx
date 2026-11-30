// 元素周期律 · 随堂检测：九道选择题，每题对应前面的一课。答完立刻看对错和讲解。背景是从展厅一角高处看整个元素厅和周期表墙。
import { voiced } from '@/lab-kit/narration'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { useState } from 'react'
import { ArrowLeft, ArrowRight, Check, X } from 'lucide-react'
import { Glass, LabButton, LabShell, LessonBlock, type Task } from '@/components/lab/lab-shell'
import { cn } from '@/lib/utils'
import { LESSONS, goLesson } from './lessons'
import { Place } from './world'

interface Q { lesson: string; q: string; options: string[]; answer: number; why: string }
const QS: Q[] = [
  { lesson: '1', q: '钾原子（核电荷数 19）各层的电子数是哪一组？', options: ['2、8、9', '2、8、8、1', '2、9、8', '2、8、7、2'], answer: 1, why: 'M 层最多能容纳 18 个电子，但做最外层时不能超过 8 个，所以第 19 个电子排到 N 层：2、8、8、1。' },
  { lesson: '2', q: '某元素的原子有三个电子层，最外层有 6 个电子，它在周期表中的位置是哪一项？', options: ['第六周期第 ⅢA 族', '第三周期第 ⅥA 族', '第二周期第 ⅥA 族', '第三周期第 ⅣA 族'], answer: 1, why: '周期序数 = 电子层数，主族序数 = 最外层电子数：三层在第三周期，最外层 6 个在第 ⅥA 族。' },
  { lesson: '2', q: '34 号元素在周期表中的位置是哪一项？', options: ['第四周期第 ⅥA 族', '第四周期第 ⅣA 族', '第三周期第 ⅥA 族', '第五周期第 ⅡA 族'], answer: 0, why: '第四周期末尾的稀有气体是 36 号。34 比 36 少 2，从 0 族往左数两列，是第 ⅥA 族。' },
  { lesson: '3', q: '关于 ¹²C、¹⁴C、¹⁴N，下列说法正确的是哪一项？', options: ['¹⁴C 和 ¹⁴N 互为同位素', '¹²C 和 ¹⁴C 互为同位素', '¹⁴C 的中子数是 14', '三种原子的质子数相同'], answer: 1, why: '同位素看质子数：¹²C 和 ¹⁴C 质子数都是 6，中子数不同。¹⁴C 的中子数是 14 − 6 = 8；¹⁴N 的质子数是 7，和碳不是同一种元素。' },
  { lesson: '4', q: '下列关于碱金属的说法，错误的是哪一项？', options: ['最外层都只有 1 个电子', '从锂到铯原子半径逐渐增大', '钾和水反应不如钠剧烈', '从锂到铯金属性逐渐增强'], answer: 2, why: '同主族从上到下金属性增强。钾在钠的下面，和水反应比钠更剧烈。' },
  { lesson: '5', q: '向碘化钾溶液中滴入溴水，溶液变为棕黄色。这说明什么？', options: ['氧化性 I₂ > Br₂', '氧化性 Br₂ > I₂', '溴的非金属性比碘弱', '碘比溴更容易和氢气化合'], answer: 1, why: 'Br₂ + 2I⁻ = I₂ + 2Br⁻：溴把碘置换出来，说明氧化性 Br₂ > I₂。溴在碘的上面，非金属性更强。' },
  { lesson: '6', q: '下列各组比较，正确的是哪一项？', options: ['碱性 Mg(OH)₂ > NaOH', '酸性 H₂SO₄ > HClO₄', '原子半径 Na > Mg > Al', '金属性 Al > Mg'], answer: 2, why: '同周期从左到右，原子半径减小、金属性减弱、最高价氧化物对应水化物的碱性减弱、酸性增强。' },
  { lesson: '7', q: '某主族元素的最高正化合价是 +6，它的最低负化合价是多少？', options: ['−6', '−2', '−1', '−4'], answer: 1, why: '最高正价和最低负价的绝对值之和为 8：8 − 6 = 2，最低负价是 −2。' },
  { lesson: '5', q: '综合：X 在第三周期第 ⅦA 族，Y 在第四周期第 ⅦA 族。下列说法正确的是哪一项？', options: ['X 的原子半径比 Y 大', 'Y 的单质能把 X 从它的钠盐溶液里置换出来', 'X 的氢化物比 Y 的氢化物稳定', 'X、Y 的最外层电子数不同'], answer: 2, why: 'X 是氯，Y 是溴。同主族最外层电子数相同；氯在上，半径小、非金属性强，氢化物更稳定，氯能置换溴，反过来不行。' },
]
const TASKS: Task[] = [{ id: 'all', text: '做完九道题', note: '全部答过了' }, { id: 'pass', text: '答对七道以上', note: '掌握得不错' }]
const KEY = 'gewu:periodic:q'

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
    <LabShell autoStep={() => { if (mine === null) choose(q.answer); else if (i < QS.length - 1) setI(i + 1); return true }} title="元素周期律" lessons={LESSONS} current="q" onLesson={goLesson} onReset={resetAll} hint={hint} narration={voiced(NARRATION['q'], VOICE)} actionsLabel={`第 ${i + 1} / ${QS.length} 题`}
      stage={<Place at="q" labels={[]} />}
      lesson={<LessonBlock no="随堂检测" title="随堂检测" concept="九道题，看看都弄懂了没有" tasks={TASKS} done={done}
        theory={<p>每道题对应前面的一课。答错的题，回到那一课把任务再做一遍，比看答案更管用。题目可以反复做，点右上角“重做本课”清空。拓展课的内容不考。</p>} />}
      finale={finale && (
        <Glass className="w-[min(92vw,400px)] px-6 py-5 text-center">
          <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">九道题都答完了</p>
          <p className="mt-2 text-[44px] leading-none font-bold tabular-nums">{right}<span className="text-[20px] font-medium text-white/55"> / {QS.length}</span></p>
          <p className="mt-3 text-[14px] leading-relaxed text-white/75">{right === QS.length ? '全对。结构、位置、性质怎样连在一起，你已经弄懂了。' : right >= 7 ? '掌握得不错。答错的题回到对应那一课再看看。' : '有几处还不稳。把答错的题对应的那一课再做一遍。'}</p>
          <LabButton primary className="mx-auto mt-4" onClick={() => setFinale(false)}>看每题的讲解</LabButton>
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
