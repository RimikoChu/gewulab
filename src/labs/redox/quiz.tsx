// 氧化还原反应 · 随堂检测：九道选择题，每题对应前面的一课。答完立刻看对错和讲解。背景是回收站和蚀刻车间的全景。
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
  { lesson: '1', q: '下列反应属于氧化还原反应的是哪一个？', options: ['CaCO₃ = CaO + CO₂↑（高温）', 'NaOH + HCl = NaCl + H₂O', '2H₂O₂ = 2H₂O + O₂↑（MnO₂ 催化）', 'CaO + H₂O = Ca(OH)₂'], answer: 2, why: '看有没有元素的化合价变了，不看有没有氧气参加。过氧化氢分解时，O 从 −1 价变成 −2 价和 0 价；其余三个反应里各元素的化合价都没有变。' },
  { lesson: '1', q: '下列说法正确的是哪一项？', options: ['化合反应都是氧化还原反应', '分解反应都不是氧化还原反应', '置换反应都是氧化还原反应', '复分解反应可能是氧化还原反应'], answer: 2, why: '置换反应有单质参加、有单质生成，一定有化合价变化；复分解反应只是交换成分，化合价不变。化合、分解反应有的是、有的不是。' },
  { lesson: '2', q: '0.100 mol 铁和足量硫酸铜溶液完全反应，转移电子多少？', options: ['0.100 mol', '0.200 mol', '0.300 mol', '6.02×10²³ 个'], answer: 1, why: 'Fe + CuSO₄ = FeSO₄ + Cu，铁从 0 价变成 +2 价，不是 +3 价。每摩尔铁失 2 mol 电子：0.100 × 2 = 0.200 mol。' },
  { lesson: '3', q: '2FeCl₃ + Cu = 2FeCl₂ + CuCl₂ 中，氧化剂和氧化产物分别是哪一组？', options: ['FeCl₃、FeCl₂', 'Cu、CuCl₂', 'FeCl₃、CuCl₂', 'Cu、FeCl₂'], answer: 2, why: 'Fe 从 +3 降到 +2，FeCl₃ 是氧化剂，FeCl₂ 是还原产物；Cu 从 0 升到 +2，Cu 是还原剂，CuCl₂ 是氧化产物。氧化剂对应还原产物，还原剂对应氧化产物。' },
  { lesson: '4', q: '已知 2Fe²⁺ + Cl₂ = 2Fe³⁺ + 2Cl⁻、2Fe³⁺ + Cu = 2Fe²⁺ + Cu²⁺，氧化性由强到弱的顺序是哪一项？', options: ['Cl₂ > Fe³⁺ > Cu²⁺', 'Fe³⁺ > Cl₂ > Cu²⁺', 'Cu²⁺ > Fe³⁺ > Cl₂', 'Cl₂ > Cu²⁺ > Fe³⁺'], answer: 0, why: '氧化性：氧化剂 > 氧化产物。第一个反应 Cl₂ > Fe³⁺，第二个反应 Fe³⁺ > Cu²⁺，连起来就是 Cl₂ > Fe³⁺ > Cu²⁺。' },
  { lesson: '5', q: '下列粒子中，既有氧化性又有还原性的是哪一个？', options: ['Fe³⁺', 'Fe²⁺', 'Na⁺', 'Cl⁻'], answer: 1, why: 'Fe²⁺ 是铁的中间价态，能升到 +3，也能降到 0。Fe³⁺、Na⁺ 是最高价，只有氧化性；Cl⁻ 是氯的最低价，只有还原性。' },
  { lesson: '6', q: '含 Fe³⁺ 0.40 mol、Cu²⁺ 1.00 mol 的溶液里加入 1.00 mol 铁粉，充分反应后析出铜多少？', options: ['1.00 mol', '0.80 mol', '0.60 mol', '0.20 mol'], answer: 1, why: '氧化性 Fe³⁺ > Cu²⁺，铁先和 Fe³⁺ 反应：2Fe³⁺ + Fe = 3Fe²⁺，用掉铁 0.20 mol；剩下 0.80 mol 铁才置换出 0.80 mol 铜。' },
  { lesson: '7', q: '3Cu + 8HNO₃(稀) = 3Cu(NO₃)₂ + 2NO↑ + 4H₂O 中，被还原的硝酸和参加反应的硝酸的物质的量之比是多少？', options: ['1∶1', '1∶4', '3∶8', '2∶3'], answer: 1, why: '8 份硝酸里只有 2 份的 N 从 +5 降到 +2，变成 NO；另外 6 份留在 Cu(NO₃)₂ 里，化合价没变。2∶8 = 1∶4。' },
  { lesson: '6', q: '把 3.60 mol Fe²⁺ 全部氧化成 Fe³⁺，至少要通入标准状况下的氯气约多少？', options: ['20.2 L', '40.3 L', '80.6 L', '22.4 L'], answer: 1, why: '2Fe²⁺ + Cl₂ = 2Fe³⁺ + 2Cl⁻：Fe²⁺ 失 3.60 mol 电子，每摩尔 Cl₂ 得 2 mol，要 1.80 mol 氯气，1.80 × 22.4 ≈ 40.3 L。' },
]
const TASKS: Task[] = [{ id: 'all', text: '做完九道题', note: '全部答过了' }, { id: 'pass', text: '答对七道以上', note: '掌握得不错' }]
const KEY = 'gewu:redox:q'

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
    <LabShell autoStep={() => { if (mine === null) choose(q.answer); else if (i < QS.length - 1) setI(i + 1); return true }} title="氧化还原反应" lessons={LESSONS} current="q" onLesson={goLesson} onReset={resetAll} hint={hint} narration={voiced(NARRATION['q'], VOICE)} actionsLabel={`第 ${i + 1} / ${QS.length} 题`}
      stage={<Place at="q" labels={[]} />}
      lesson={<LessonBlock no="随堂检测" title="随堂检测" concept="九道题，看看都弄懂了没有" tasks={TASKS} done={done}
        theory={<p>每道题对应前面的一课。答错的题，回到那一课把任务再做一遍，比看答案更管用。题目可以反复做，点右上角“重做本课”清空。拓展课的内容不考。</p>} />}
      finale={finale && (
        <Glass className="w-[min(92vw,400px)] px-6 py-5 text-center">
          <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">九道题都答完了</p>
          <p className="mt-2 text-[44px] leading-none font-bold tabular-nums">{right}<span className="text-[20px] font-medium text-white/55"> / {QS.length}</span></p>
          <p className="mt-3 text-[14px] leading-relaxed text-white/75">{right === QS.length ? '全对。氧化还原反应你已经弄懂了。' : right >= 7 ? '掌握得不错。答错的题回到对应那一课再看看。' : '有几处还不稳。把答错的题对应的那一课再做一遍。'}</p>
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
