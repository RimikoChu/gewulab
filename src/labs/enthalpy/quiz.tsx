// 化学反应与热能 · 随堂检测：九道选择题，每题对应前面的一课。答完立刻看对错和讲解。背景是整座试车站的全景。
import { voiced } from '@/lab-kit/narration'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { useEffect, useState } from 'react'
import { ArrowLeft, ArrowRight, Check, X } from 'lucide-react'
import { Glass, LabButton, LabShell, LessonBlock, type Task } from '@/components/lab/lab-shell'
import { cn } from '@/lib/utils'
import { LESSONS, goLesson } from './lessons'
import { resetLive } from './live'
import { Place } from './world'

interface Q { lesson: string; q: string; options: string[]; answer: number; why: string }
const QS: Q[] = [
  { lesson: '1', q: '下列说法正确的是', options: ['需要加热才能发生的反应一定是吸热反应', '放热反应在常温下一定很容易发生', '反应是放热还是吸热，取决于反应物和生成物总能量的相对大小', '吸热反应一定不能自己发生'], answer: 2, why: '反应要不要加热，和它放热还是吸热没有必然联系：木炭燃烧是放热反应，也要先点燃；氢氧化钡晶体和氯化铵的反应吸热，常温下搅一搅就能发生。' },
  { lesson: '2', q: '已知键能（kJ/mol）：H—H 436、Cl—Cl 243、H—Cl 431。H₂(g) + Cl₂(g) = 2HCl(g) 的 ΔH 约为', options: ['+183 kJ/mol', '−183 kJ/mol', '−248 kJ/mol', '−862 kJ/mol'], answer: 1, why: 'ΔH = 反应物的键能总和 − 生成物的键能总和 = (436 + 243) − 2 × 431 = −183 kJ/mol。别忘了 HCl 的系数是 2。' },
  { lesson: '3', q: '已知 H₂(g) + ½O₂(g) = H₂O(l) ΔH = −285.8 kJ/mol，则 2H₂O(l) = 2H₂(g) + O₂(g) 的 ΔH 为', options: ['−285.8 kJ/mol', '+285.8 kJ/mol', '−571.6 kJ/mol', '+571.6 kJ/mol'], answer: 3, why: '反过来写，ΔH 变号；系数加倍，ΔH 的数值加倍：+285.8 × 2 = +571.6 kJ/mol。' },
  { lesson: '3', q: '相同条件下，等质量的氢气完全燃烧，生成液态水比生成水蒸气放出的热量', options: ['多', '少', '一样多', '无法比较'], answer: 0, why: '水蒸气变成液态水还要放出热量，所以生成液态水放的热更多：每摩尔氢气 285.8 kJ 比 241.8 kJ 多 44.0 kJ。' },
  { lesson: '4', q: '测定中和反应的反应热时，用 50 mL 0.50 mol/L 盐酸和 50 mL 0.55 mol/L 氢氧化钠溶液。氢氧化钠稍过量是为了', options: ['让反应更快', '让盐酸完全反应', '让溶液的温度更高', '减少热量损失'], answer: 1, why: '碱稍过量，保证盐酸全部反应，生成水的物质的量按盐酸算：0.025 mol。' },
  { lesson: '4', q: '下列操作会使测得的中和反应放出的热量偏小的是', options: ['盖好杯盖', '把氢氧化钠溶液分几次慢慢倒入', '读取混合后的最高温度', '用玻璃搅拌器搅拌'], answer: 1, why: '分几次慢慢倒入，反应拖得久，热量散失得多，测得的温升偏小。要一次迅速倒入。' },
  { lesson: '5', q: '已知 C(s) + O₂(g) = CO₂(g) ΔH = −393.5 kJ/mol；CO(g) + ½O₂(g) = CO₂(g) ΔH = −283.0 kJ/mol。则 C(s) + ½O₂(g) = CO(g) 的 ΔH 为', options: ['−676.5 kJ/mol', '+110.5 kJ/mol', '−110.5 kJ/mol', '−283.0 kJ/mol'], answer: 2, why: '第二个方程式反过来写（ΔH 变成 +283.0），再和第一个相加：−393.5 + 283.0 = −110.5 kJ/mol。' },
  { lesson: '6', q: '下列热化学方程式中，ΔH 的数值能表示该物质燃烧热的是', options: ['2H₂(g) + O₂(g) = 2H₂O(l) ΔH = −571.6 kJ/mol', 'H₂(g) + ½O₂(g) = H₂O(g) ΔH = −241.8 kJ/mol', 'CH₄(g) + 2O₂(g) = CO₂(g) + 2H₂O(l) ΔH = −890.3 kJ/mol', 'C(s) + ½O₂(g) = CO(g) ΔH = −110.5 kJ/mol'], answer: 2, why: '燃烧热要 1 mol 可燃物完全燃烧、生成指定产物：碳变成 CO₂(g)，氢变成 H₂O(l)。A 是 2 mol 氢气，B 生成的是水蒸气，D 没有完全燃烧。' },
  { lesson: '7', q: '已知 2H₂(g) + O₂(g) = 2H₂O(g) ΔH = −483.6 kJ/mol。4 g 氢气和 16 g 氧气充分反应，放出的热量是', options: ['483.6 kJ', '241.8 kJ', '120.9 kJ', '967.2 kJ'], answer: 1, why: '氢气 2 mol，氧气 0.5 mol；2 mol 氢气要 1 mol 氧气，氧气不足，按氧气算：0.5 × 483.6 = 241.8 kJ。' },
]
const TASKS: Task[] = [{ id: 'all', text: '做完九道题', note: '全部答过了' }, { id: 'pass', text: '答对七道以上', note: '掌握得不错' }]
const KEY = 'gewu:enthalpy:q'

export default function Quiz() {
  const [i, setI] = useState(0)
  const [picked, setPicked] = useState<(number | null)[]>(() => { try { const a = JSON.parse(localStorage.getItem(KEY) || 'null'); return Array.isArray(a) && a.length === QS.length ? a : QS.map(() => null) } catch { return QS.map(() => null) } })
  const [finale, setFinale] = useState(false)
  useEffect(() => { resetLive() }, [])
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
    <LabShell autoStep={() => { if (mine === null) choose(q.answer); else if (i < QS.length - 1) setI(i + 1); return true }} title="化学反应与热能" lessons={LESSONS} current="q" onLesson={goLesson} onReset={resetAll} hint={hint} narration={voiced(NARRATION['q'], VOICE)} actionsLabel={`第 ${i + 1} / ${QS.length} 题`}
      stage={<Place at="q" labels={[]} />}
      lesson={<LessonBlock no="随堂检测" title="随堂检测" concept="九道题，看看都弄懂了没有" tasks={TASKS} done={done}
        theory={<p>每道题对应前面的一课。答错的题，回到那一课把任务再做一遍，比看答案更管用。题目可以反复做，点右上角“重做本课”清空。拓展课的内容不考。</p>} />}
      finale={finale && (
        <Glass className="px-6 py-5">
          <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">九道题都答完了</p>
          <p className="mt-2 text-[21px] leading-snug font-bold">答对 {right} / {QS.length} 道</p>
          <p className="mt-2 text-[14px] leading-relaxed text-white/75">{right === QS.length ? '全对。化学反应的热量从哪来、怎么写、怎么测、怎么算，你都弄懂了。' : right >= 7 ? '掌握得不错。答错的题回到对应那一课再看看。' : '有几处还不稳。把答错的题对应的那一课再做一遍。'}</p>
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
