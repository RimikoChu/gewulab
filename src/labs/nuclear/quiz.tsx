// 原子核和核能 · 随堂检测：九道选择题，每题对应前面的一课。答完立刻看对错和讲解。题目里的数都从计算核心取。
// 背景是从海上看整座厂区，不加新的器材。
import { useState } from 'react'
import { ArrowLeft, ArrowRight, Check, X } from 'lucide-react'
import { Glass, LabButton, LabShell, LessonBlock, type Task } from '@/components/lab/lab-shell'
import { cn } from '@/lib/utils'
import { voiced } from '@/lab-kit/narration'
import { LESSONS, TITLE, goLesson } from './lessons'
import { NARRATION } from './narration'
import { FUSION, ISOS, NUCS, PB206, U238, U_MEV, bindingEnergy, decayCounts, halfLivesFor } from './physics'
import { N } from './ui'
import { VOICE } from './voice'
import { Place } from './world'

interface Q { lesson: string; q: React.ReactNode; options: string[]; answer: number; why: string }
const C = decayCounts(U238, PB206), PER = (k: 'fe' | 'u') => bindingEnergy(NUCS[k]).per.toFixed(2), n8 = halfLivesFor(1 / 8)
const QS: Q[] = [
  { lesson: '1', q: '三种射线垂直进入同一个磁场，不发生偏转的是', options: ['α 射线', 'β 射线', 'γ 射线', '三种都偏转'], answer: 2, why: 'γ 射线是波长很短的电磁波，不带电，在磁场里不受力，不偏转。α 带正电、β 带负电，偏向相反的两边。' },
  { lesson: '2', q: '原子核发生一次 β 衰变后，新核和原来的核相比', options: ['质量数减 1', '电荷数减 1', '质量数不变，电荷数加 1', '质量数和电荷数都不变'], answer: 2, why: 'β 衰变是核里的一个中子变成一个质子和一个电子，电子飞出去。核子总数没变，质子多了一个，所以质量数不变、电荷数加 1。' },
  { lesson: '2', q: <><N n={U238} className="text-[20px]" /> 经过一系列 α 衰变和 β 衰变变成 <N n={PB206} className="text-[20px]" />，其中 α 衰变和 β 衰变的次数分别是</>, options: [`${C.alpha} 次、${C.beta} 次`, '6 次、8 次', '8 次、10 次', '16 次、6 次'], answer: 0, why: `先由质量数定 α 的次数：(238 − 206) ÷ 4 = ${C.alpha}。${C.alpha} 次 α 衰变使电荷数减少 16，剩 76；最后是 82，所以 β 衰变 ${C.beta} 次。` },
  { lesson: '3', q: `碘-131 的半衰期是 ${ISOS.i131.T} 天。一份碘-131 经过 ${n8 * ISOS.i131.T} 天，剩下没有衰变的占原来的`, options: ['1/3', '1/4', '1/8', '0'], answer: 2, why: `${n8 * ISOS.i131.T} 天是 ${n8} 个半衰期，剩下 (1/2)³ = 1/8。每次少的是剩下的一半，不会三次就衰变完。` },
  { lesson: '3', q: '关于半衰期，下面说法正确的是', options: ['温度升高，半衰期变短', '8 个原子核经过一个半衰期一定剩 4 个', '半衰期由原子核内部自身的因素决定', '把放射性元素制成化合物，半衰期变长'], answer: 2, why: '半衰期由原子核内部自身的因素决定，跟温度、压强、化合状态都无关。它是大量原子核的统计规律，对 8 个核不能说“一定剩 4 个”。' },
  { lesson: '4', q: <>核反应 <N n={{ z: 4, a: 9 }} className="text-[20px]" /> + <N n={{ z: 2, a: 4 }} className="text-[20px]" /> → <N n={{ z: 6, a: 12 }} className="text-[20px]" /> + X 中，X 是</>, options: ['质子', '中子', '电子', 'α 粒子'], answer: 1, why: '质量数：9 + 4 − 12 = 1；电荷数：4 + 2 − 6 = 0。质量数是 1、电荷数是 0 的粒子是中子。' },
  { lesson: '5', q: '关于结合能和比结合能，下面说法正确的是', options: ['结合能越大，原子核越稳定', '比结合能越大，原子核越稳定', '铀-235 的比结合能比铁-56 大', '核子结合成原子核时质量增加'], answer: 1, why: `稳不稳定看平均到每个核子的比结合能。铀-235 的结合能大，是因为核子多；它的比结合能 ${PER('u')} MeV，比铁-56 的 ${PER('fe')} MeV 小。核子结合成原子核时质量减少。` },
  { lesson: '6', q: '核反应堆里控制棒的作用是', options: ['使中子减速', '吸收中子，控制反应的快慢', '把热量带出来', '挡住射线'], answer: 1, why: '控制棒吸收中子：插得深，吸收得多，反应变慢。使中子减速的是慢化剂，把热量带出来的是冷却剂，挡射线的是屏蔽层。' },
  { lesson: '7', q: `一个氘核和一个氚核聚变成一个氦核并放出一个中子，质量亏损 ${FUSION.dm.toFixed(4)} u（1 u 相当于 ${U_MEV} MeV）。放出的能量约是`, options: ['1.76 MeV', `${FUSION.E.toFixed(1)} MeV`, '176 MeV', `${U_MEV} MeV`], answer: 1, why: `ΔE = ${FUSION.dm.toFixed(4)} × ${U_MEV} ≈ ${FUSION.E.toFixed(1)} MeV。先估一估：0.02 乘以 900 多，大约十几到二十，就不会选错数量级。` },
]
const TASKS: Task[] = [{ id: 'all', text: '做完九道题', note: '全部答过了' }, { id: 'pass', text: '答对七道以上', note: '掌握得不错' }]
const KEY = 'gewu:nuclear:q'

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
    <LabShell autoStep={() => { if (mine === null) choose(q.answer); else if (i < QS.length - 1) setI(i + 1); return true }} title={TITLE} lessons={LESSONS} current="q" narration={voiced(NARRATION['q'], VOICE)} onLesson={goLesson} onReset={resetAll} hint={hint} actionsLabel={`第 ${i + 1} / ${QS.length} 题`}
      stage={<Place spot="q" labels={[]} />}
      lesson={<LessonBlock no="随堂检测" title="随堂检测" concept="九道题，看看都弄懂了没有" tasks={TASKS} done={done}
        theory={<p>每道题对应前面的一课。答错的题，回到那一课把任务再做一遍，比看答案更管用。题目可以反复做，点右上角“重做本课”清空。</p>} />}
      finale={finale && (
        <Glass className="w-[min(92vw,400px)] px-6 py-5 text-center">
          <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">九道题都答完了</p>
          <p className="mt-2 text-[44px] leading-none font-bold tabular-nums">{right}<span className="text-[20px] font-medium text-white/55"> / {QS.length}</span></p>
          <p className="mt-3 text-[14px] leading-relaxed text-white/75">{right === QS.length ? '全对。原子核和核能你已经弄懂了。' : right >= 7 ? '掌握得不错。答错的题回到对应那一课再看看。' : '有几处还不稳。把答错的题对应的那一课再做一遍。'}</p>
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
