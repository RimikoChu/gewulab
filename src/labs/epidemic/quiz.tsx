// 传染病和数学模型 · 随堂检测：九道选择题，每题对应前面的一课，答完立刻看对错和讲解。背景是从高处看整座小城。
// 题目里的数都从计算核心取；病原体都是虚构的。
import { useState } from 'react'
import { ArrowLeft, ArrowRight, Check, X } from 'lucide-react'
import { Glass, LabButton, LabShell, LessonBlock, type Task } from '@/components/lab/lab-shell'
import { voiced } from '@/lab-kit/narration'
import { cn } from '@/lib/utils'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { B2, DAYS6, FLATS, peak, r0, run, flatParams, step, threshold } from './physics'
import { VOICE } from './voice'
import { Place } from './world'

interface Q { lesson: string; q: string; options: string[]; answer: number; why: string }
const Q3 = step({ S: 60000, I: 1000, R: 0 }, 0.4, 0.2)
const RATIO6 = peak(run(flatParams('mask'), DAYS6)).I / peak(run(B2, DAYS6)).I
const QS: Q[] = [
  { lesson: '1', q: '一位感染者每天接触 8 人，每次接触传染的概率是 0.05，传染期 5 天。周围都是易感者时，他平均传给几个人？', options: ['0.4', String(+r0(8, 0.05, 5).toFixed(2)), '4', '40'], answer: 1, why: 'R₀ = c × p × D = 8 × 0.05 × 5 = 2。只乘前两个（0.4）是漏乘了天数；8 × 5 = 40 是接触人次，不是传上的人数。' },
  { lesson: '2', q: '某种病原体的 R₀ = 2。下面的说法哪个对？', options: ['感染人数每天翻一倍', '每位感染者都正好传给 2 个人', '周围都是易感者时，一位感染者在整个传染期里平均传给 2 个人', '最后有 2% 的人被感染'], answer: 2, why: 'R₀ 是一位感染者在整个传染期里平均传给的人数，不是每天的增长倍数。第 2 课里 R₀ = 2 时每天只乘 1.2，约 3.8 天才翻一倍。它也是平均数，不是每人都正好传 2 个。' },
  { lesson: '3', q: '按本实验室的模型，某一天 S = 60000，I = 1000，N = 100000，β = 0.4，γ = 0.2。第二天的感染者有多少？', options: [String(Math.round(Q3.I)), '1200', '1240', '1400'], answer: 0, why: `新感染 = 0.4 × 60000 × 1000 ÷ 100000 = ${Math.round(Q3.inf)}，康复 = 0.2 × 1000 = ${Math.round(Q3.rec)}，第二天 1000 + 240 − 200 = 1040。新感染要乘 S ÷ N，也别忘了减去康复的。` },
  { lesson: '4', q: 'R₀ = 2 的那场流行里，“现有感染人数”在哪一天前后最高？', options: ['易感者全部用完的那一天', '易感者降到全城一半的那一天前后', '每日新增病例最多的那一天', '康复者超过感染者的那一天'], answer: 1, why: '感染人数涨还是落，看 Rₜ = R₀ × S ÷ N 比 1 大还是小。R₀ = 2 时，S 降到 N ÷ 2 = 5 万前后，Rₜ 由大于 1 变成小于 1，感染人数见顶（第 49 天）。每日新增的高峰更早（第 46 天）；疫情结束时易感者也没有用完。' },
  { lesson: '5', q: '一种病原体的 R₀ = 5。按本实验室的模型，有免疫的人至少要超过多少，它才传不开？', options: ['20%', '50%', `${Math.round(threshold(5) * 100)}%`, '95%'], answer: 2, why: '阈值是 1 − 1/R₀ = 1 − 1/5 = 80%。1/R₀ = 20% 是没有免疫的人最多能占多少，不是阈值。' },
  { lesson: '6', q: '把 R₀ 从 2 降到 1.5，本实验室的模型里高峰的感染人数', options: ['降到原来的四分之三左右', '降到原来的四成左右，而且推迟了', '不变，只是推迟', '降到 0'], answer: 1, why: `第 6 课：戴口罩后高峰从 16101 人降到 6483 人，是原来的 ${(RATIO6 * 100).toFixed(0)}%，并且从第 49 天推到第 83 天。高峰和 R₀ 不成正比，R₀ 降一点，高峰降得多得多。` },
  { lesson: '7', q: '某城连续几次的病例数是：第 0 天 20，第 4 天 40，第 8 天 80，第 12 天 160。把它画在纵轴取对数的坐标纸上，这些点', options: ['排成一条向上弯的曲线', '排成一条直线', '排成一条水平线', '没有规律'], answer: 1, why: '每 4 天乘 2，是等比数列：lg I 每 4 天增加 lg 2，在对数坐标上就是一条斜的直线。在普通坐标上才是向上弯的曲线。' },
  { lesson: '5', q: `综合：某种病原体 c = 10、p = 0.04、D = 5。全城 40% 的人接种了完全有效的疫苗，其余的人戴口罩使 p 降到 0.03。这时一位感染者平均传给几个人？`, options: ['0.6', String(+(r0(FLATS.mask.c, FLATS.mask.p, FLATS.mask.D) * 0.6).toFixed(2)), '1.2', '1.5'], answer: 1, why: '两种措施各乘一个因子：10 × 0.03 × 5 = 1.5，再乘没有免疫的比例 1 − 0.4 = 0.6，得 0.9。比 1 小，传不开。' },
  { lesson: '3', q: '综合：康复者不再被感染，在模型里是“康复”一仓只进不出。它在生物学上的依据是', options: ['病原体在康复者体内全部变成了抗原', '康复者体内产生了针对这种病原体的抗体和记忆细胞', '康复者的皮肤和黏膜变厚了', '康复者不再和别人接触'], answer: 1, why: '感染后机体产生特异性免疫，有了抗体和记忆细胞，再遇到同一种病原体时能迅速清除它。皮肤和黏膜是第一道防线，属于非特异性免疫，不会因为得过一次病而变厚。' },
]
const TASKS: Task[] = [{ id: 'all', text: '做完九道题', note: '全部答过了' }, { id: 'pass', text: '答对七道以上', note: '掌握得不错' }]
const KEY = 'gewu:epidemic:q'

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
    <LabShell autoStep={() => { if (mine === null) choose(q.answer); else if (i < QS.length - 1) setI(i + 1); return true }} title="传染病和数学模型" lessons={LESSONS} current="q" narration={voiced(NARRATION['q'], VOICE)} onLesson={goLesson} onReset={resetAll} hint={hint} actionsLabel={`第 ${i + 1} / ${QS.length} 题`}
      stage={<Place at="q" labels={[]} pop={{ I: 2200, R: 2300, V: 0 }} />}
      lesson={<LessonBlock no="随堂检测" title="随堂检测" concept="九道题，看看都弄懂了没有" tasks={TASKS} done={done}
        theory={<p>每道题对应前面的一课，最后两道是综合题。答错的题，回到那一课把任务再做一遍，比看答案更管用。题目可以反复做，点右上角“重做本课”清空。</p>} />}
      finale={finale && (
        <Glass className="w-[min(92vw,400px)] px-6 py-5 text-center">
          <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">九道题都答完了</p>
          <p className="mt-2 text-[44px] leading-none font-bold tabular-nums">{right}<span className="text-[20px] font-medium text-white/55"> / {QS.length}</span></p>
          <p className="mt-3 text-[14px] leading-relaxed text-white/75">{right === QS.length ? '全对。一个人传几个、人数怎么涨、高峰在哪、怎样挡住它，你都弄懂了。' : right >= 7 ? '掌握得不错。答错的题回到对应那一课再看看。' : '有几处还不稳。把答错的题对应的那一课再做一遍。'}</p>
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
