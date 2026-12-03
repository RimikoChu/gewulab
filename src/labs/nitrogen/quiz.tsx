// 氮的旅程 · 随堂检测：九道选择题，每题对应前面的一课。答完立刻看对错和讲解。背景是整条河谷。
import { useState } from 'react'
import { ArrowLeft, ArrowRight, Check, X } from 'lucide-react'
import { Glass, LabButton, LabShell, LessonBlock, type Task } from '@/components/lab/lab-shell'
import { cn } from '@/lib/utils'
import { LESSONS, TITLE, goLesson } from './lessons'
import { voiced } from '@/lab-kit/narration'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { Spot } from './stage'
import { HECTARES, PLAN, TUBE, electrons, nPercent, no2Water, planOf } from './physics'

interface Q { lesson: string; q: string; options: string[]; answer: number; why: string }
const QS: Q[] = [
  { lesson: '1', q: '下面哪一个变化属于氮的固定？', options: ['NH₃ → NH₄Cl', 'N₂ → NH₃', 'NO → NO₂', 'NH₄⁺ → NO₃⁻'], answer: 1, why: '固氮是把空气里游离的氮气变成含氮的化合物。起点必须是氮气。' },
  { lesson: '1', q: '大豆和它根瘤里的根瘤菌是什么关系？', options: ['寄生', '捕食', '互利共生', '种间竞争'], answer: 2, why: '细菌把固定的氮给大豆，大豆把光合作用造的有机物给细菌，两边都得好处。' },
  { lesson: '2', q: `一支装满 ${TUBE} mL 二氧化氮的试管倒扣在水里，充分反应后试管里剩下的气体是？`, options: [`${no2Water(TUBE).no} mL 一氧化氮`, '10 mL 二氧化氮', '20 mL 一氧化氮', '没有气体'], answer: 0, why: '3 份二氧化氮和水反应，生成 1 份一氧化氮。水升到三分之二，剩下三分之一。' },
  { lesson: '3', q: '下面四种氮肥里，含氮量最高的是？', options: ['碳酸氢铵 NH₄HCO₃', '硫酸铵 (NH₄)₂SO₄', '硝酸铵 NH₄NO₃', '尿素 CO(NH₂)₂'], answer: 3, why: `尿素 ${nPercent('urea').toFixed(1)}%，硝酸铵 ${nPercent('an').toFixed(1)}%，硫酸铵 ${nPercent('as').toFixed(1)}%，碳酸氢铵 ${nPercent('abc').toFixed(1)}%。` },
  { lesson: '4', q: '工业上由氨制硝酸，氮从 NH₃ 变到 HNO₃，每个氮原子失去几个电子？', options: ['2', '5', '6', '8'], answer: 3, why: `从 −3 价到 +5 价：5 − (−3) = ${electrons('NH3', 'HNO3')}。` },
  { lesson: '5', q: '施进土里的氮肥，哪种形态最容易随水流失？为什么？', options: ['NH₄⁺，因为它带正电', 'NO₃⁻，因为土粒带负电，吸不住它', 'NH₄⁺，因为它容易挥发', '都一样'], answer: 1, why: '土粒带负电，吸得住带正电的铵根，吸不住带负电的硝酸根。' },
  { lesson: '6', q: '湖里发生水华以后鱼大量死亡，最直接的原因是？', options: ['鱼把藻类吃进去，撑死了', '氮太多，鱼被“毒”死', '藻类死后被分解者分解，耗尽了水里的氧气', '藻类把水里的食物吃光了'], answer: 2, why: '死藻沉到湖底，分解者分解它们要消耗氧气。底层先没氧，鱼就浮上来了。' },
  { lesson: '7', q: '湿地的淤泥通了气以后，除掉硝酸盐的本事反而差了。这说明反硝化细菌？', options: ['需要光', '需要氧气', '在缺氧的环境里才进行反硝化', '需要很高的温度'], answer: 2, why: '有氧气时，它们用氧气呼吸；没有氧气时，才用硝酸根代替氧气。硝化细菌正好相反。' },
  { lesson: '6', q: `一片流域有 ${HECTARES} 公顷农田，每公顷每年有 ${PLAN.n300.loss} kg 氮随水流走，全部进了一个容积 3 × 10⁷ m³ 的湖。湖水里氮的浓度会升高多少？`, options: ['0.28 mg/L', '1.4 mg/L', `${planOf('n300').c.toFixed(1)} mg/L`, '28 mg/L'], answer: 2, why: `${HECTARES} × ${PLAN.n300.loss} kg = ${planOf('n300').t} t = 8.4 × 10⁷ g。除以 3 × 10⁷ m³，是 2.8 g/m³，也就是 2.8 mg/L。` },
]
const TASKS: Task[] = [{ id: 'all', text: '做完九道题', note: '全部答过了' }, { id: 'pass', text: '答对七道以上', note: '掌握得不错' }]
const KEY = 'gewu:nitrogen:q'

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
      stage={<Spot at="quiz" labels={[]} />}
      lesson={<LessonBlock no="随堂检测" title="随堂检测" concept="九道题，看看都弄懂了没有" tasks={TASKS} done={done}
        theory={<p>每道题对应前面的一课。答错的题，回到那一课把任务再做一遍，比看答案更管用。题目可以反复做，点右上角“重做本课”清空。</p>} />}
      finale={finale && (
        <Glass className="w-[min(92vw,400px)] px-6 py-5 text-center">
          <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">九道题都答完了</p>
          <p className="mt-2 text-[44px] leading-none font-bold tabular-nums">{right}<span className="text-[20px] font-medium text-white/55"> / {QS.length}</span></p>
          <p className="mt-3 text-[14px] leading-relaxed text-white/75">{right === QS.length ? '全对。氮走的这一圈，你已经弄清楚了。' : right >= 7 ? '掌握得不错。答错的题回到对应那一课再看看。' : '有几处还不稳。把答错的题对应的那一课再做一遍。'}</p>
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
