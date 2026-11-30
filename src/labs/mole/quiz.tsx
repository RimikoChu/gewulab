// 物质的量和溶液配制 · 随堂检测：九道选择题，每题对应前面的一课。答完立刻看对错和讲解。背景是整个配液车间的全景。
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
  { lesson: '1', q: '下列说法正确的是哪一项？', options: ['1 mol 氢', '1 mol 水分子里约有 6.02×10²³ 个氢原子', '0.5 mol H₂O 里约有 3.01×10²³ 个水分子', '摩尔是一个物理量'], answer: 2, why: '“1 mol 氢”没有指明是氢原子还是氢分子。1 个水分子有 2 个氢原子，1 mol 水分子含约 1.204×10²⁴ 个氢原子。摩尔是单位，物质的量才是物理量。0.5 mol × 6.02×10²³ mol⁻¹ = 3.01×10²³。' },
  { lesson: '2', q: '质量都是 27 g 的铝、水、氯化钠，粒子（铝原子、水分子、NaCl）的物质的量最大的是哪一项？', options: ['铝', '水', '氯化钠', '一样多'], answer: 1, why: 'n = m / M。质量相同时，摩尔质量越小，物质的量越大：水 18 g/mol，27 g 是 1.50 mol；铝 1.00 mol；氯化钠 0.462 mol。' },
  { lesson: '3', q: '标准状况下，下列物质体积约为 22.4 L 的是哪一项？', options: ['1 mol 水', '1 mol 铁', '1 mol 氧气', '18 g 水'], answer: 2, why: '22.4 L/mol 只对气体成立。标准状况下水不是气体，1 mol 水只有约 18 mL；1 mol 铁约 7.1 cm³。' },
  { lesson: '3', q: '1 mol 氧气在 25 ℃、101 kPa 时的体积是多少？', options: ['等于 22.4 L', '大于 22.4 L', '小于 22.4 L', '无法比较'], answer: 1, why: '22.4 L/mol 是 0 ℃、101 kPa 下的值。压强不变温度升高，气体体积变大，25 ℃ 时约 24.5 L。' },
  { lesson: '4', q: '把 58.5 g 氯化钠溶于 1 L 水，所得溶液的物质的量浓度是多少？', options: ['等于 1 mol/L', '不等于 1 mol/L，因为溶液的体积不是 1 L', '等于 58.5 mol/L', '等于 0.5 mol/L'], answer: 1, why: 'c = n / V 里的 V 是溶液的体积。盐溶进 1 L 水以后，溶液的体积不再是 1 L，浓度也就不是 1 mol/L。' },
  { lesson: '5', q: '配制 100 mL 1.00 mol/L 氯化钠溶液，下列操作正确的是哪一项？', options: ['把氯化钠直接放进容量瓶里加水溶解', '定容时加水超过刻度线，用胶头滴管吸出多余的', '洗涤烧杯和玻璃棒 2~3 次，洗涤液也转入容量瓶', '摇匀后液面低于刻度线，再加水到刻度线'], answer: 2, why: '容量瓶不能用来溶解。加水超过刻度线，吸出的液体里带着溶质，只能重配。摇匀后液面略低是沾在瓶塞和瓶颈上的缘故，再加水浓度就偏低。洗涤液转入容量瓶，溶质才一点不少。' },
  { lesson: '6', q: '定容时俯视刻度线，配得的溶液浓度怎样？', options: ['偏高', '偏低', '不变', '无法判断'], answer: 0, why: '俯视时以为液面到了刻度线，实际液面还在刻度线下方，溶液体积 V 偏小，c = n / V 偏高。' },
  { lesson: '7', q: '用 1.00 mol/L 的氯化钠溶液配制 100 mL 0.50 mol/L 的溶液，需要量取多少？', options: ['25.0 mL', '50.0 mL', '100 mL', '200 mL'], answer: 1, why: '稀释前后溶质的物质的量不变：1.00 mol/L × V = 0.50 mol/L × 100 mL，V = 50.0 mL。' },
  { lesson: '4', q: '综合：标准状况下 11.2 L 氯化氢气体溶于水配成 500 mL 溶液，物质的量浓度是多少？', options: ['0.50 mol/L', '1.00 mol/L', '2.00 mol/L', '22.4 mol/L'], answer: 1, why: 'n = V / V_m = 11.2 L ÷ 22.4 L/mol = 0.500 mol；c = n / V = 0.500 mol ÷ 0.500 L = 1.00 mol/L。这道题用到第 3 课和第 4 课。' },
]
const TASKS: Task[] = [{ id: 'all', text: '做完九道题', note: '全部答过了' }, { id: 'pass', text: '答对七道以上', note: '掌握得不错' }]
const KEY = 'gewu:mole:q'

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
    <LabShell autoStep={() => { if (mine === null) choose(q.answer); else if (i < QS.length - 1) setI(i + 1); return true }} title="物质的量和溶液配制" lessons={LESSONS} current="q" onLesson={goLesson} onReset={resetAll} hint={hint} narration={voiced(NARRATION['q'], VOICE)} actionsLabel={`第 ${i + 1} / ${QS.length} 题`}
      stage={<Place at="q" labels={[]} />}
      lesson={<LessonBlock no="随堂检测" title="随堂检测" concept="九道题，看看都弄懂了没有" tasks={TASKS} done={done}
        theory={<p>每道题对应前面的一课。答错的题，回到那一课把任务再做一遍，比看答案更管用。题目可以反复做，点右上角“重做本课”清空。拓展课的内容不考。</p>} />}
      finale={finale && (
        <Glass className="w-[min(92vw,400px)] px-6 py-5 text-center">
          <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">九道题都答完了</p>
          <p className="mt-2 text-[44px] leading-none font-bold tabular-nums">{right}<span className="text-[20px] font-medium text-white/55"> / {QS.length}</span></p>
          <p className="mt-3 text-[14px] leading-relaxed text-white/75">{right === QS.length ? '全对。物质的量这一套你已经弄懂了。' : right >= 7 ? '掌握得不错。答错的题回到对应那一课再看看。' : '有几处还不稳。把答错的题对应的那一课再做一遍。'}</p>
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
