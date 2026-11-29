// 碳循环和碳中和 · 随堂检测：九道选择题，每题对应前面的一课。答完立刻看对错和讲解。背景是整座园区的鸟瞰。题目里的数从计算核心取。
import { voiced } from '@/lab-kit/narration'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { useState } from 'react'
import { ArrowLeft, ArrowRight, Check, X } from 'lucide-react'
import { Glass, LabButton, LabShell, LessonBlock, type Task } from '@/components/lab/lab-shell'
import { cn } from '@/lib/utils'
import { LESSONS, goLesson } from './lessons'
import { GtC2ppm, f, globalYear, hRatio } from './physics'
import { Place } from './world'

const G = globalYear('now')
interface Q { lesson: string; q: string; options: string[]; answer: number; why: string }
const QS: Q[] = [
  { lesson: '1', q: '假如地球没有大气（反照率不变），地表的平均温度大约是多少？', options: ['15 ℃', '0 ℃', '−19 ℃', '−100 ℃'], answer: 2, why: '没有大气时，地面吸收的 238 W/m² 全靠自己的长波辐射放出去，平衡温度约 254.5 K，也就是约 −19 ℃。有大气把一部分长波辐射还给地面，地面才暖到约 15 ℃。' },
  { lesson: '1', q: '二氧化碳这类温室气体让地面变暖，主要是因为它们？', options: ['吸收了太阳的短波辐射', '吸收地面的长波辐射，再把一部分还给地面', '挡住了太阳光', '自己燃烧放热'], answer: 1, why: '大气对太阳的短波辐射几乎透明，却能吸收地面的长波辐射；吸收以后一部分以大气逆辐射的形式还给地面，地面要更热才能把收支做平。' },
  { lesson: '2', q: '12 g 碳完全燃烧，生成多少克二氧化碳？', options: ['12 g', '28 g', '32 g', '44 g'], answer: 3, why: 'C + O₂ = CO₂：12 g 碳和空气里的 32 g 氧结合，生成 44 g 二氧化碳。多出来的质量是氧。28 g 是一氧化碳的摩尔质量。' },
  { lesson: '2', q: '发同样多的电，燃气电厂排的二氧化碳比燃煤电厂少。下面哪一条不是原因？', options: ['放出同样多的热，甲烷生成的二氧化碳比碳少', '燃气—蒸汽联合循环的发电效率更高', '甲烷燃烧不生成二氧化碳', '甲烷里有一部分热来自氢元素的燃烧'], answer: 2, why: '甲烷燃烧也生成二氧化碳（CH₄ + 2O₂ = CO₂ + 2H₂O），只是放出同样多的热生成的少：一部分热来自氢元素燃烧生成水。再加上效率高，所以每度电排得少，但不是不排。' },
  { lesson: '3', q: `某年人类活动排放 ${f(G.emit, 1)} GtC，海洋净吸收 ${f(G.oceanSink, 1)} GtC，陆地净吸收 ${f(G.landSink, 1)} GtC。这一年大气二氧化碳浓度大约升高多少？（每 1 ppm 约合 2.13 GtC）`, options: ['1.3 ppm', `${f(GtC2ppm(G.rise), 1)} ppm`, '5.1 ppm', '10.9 ppm'], answer: 1, why: `留在大气里的是 ${f(G.emit, 1)} − ${f(G.oceanSink, 1)} − ${f(G.landSink, 1)} = ${f(G.rise, 1)} GtC，再除以 2.13，约 ${f(G.ppmRise, 1)} ppm。` },
  { lesson: '4', q: '一片成熟的森林几乎不再净吸收二氧化碳，主要是因为？', options: ['老树不进行光合作用了', '光合作用固定的碳，差不多都被呼吸作用和分解作用放回去了', '土壤里没有分解者', '空气里的二氧化碳不够用'], answer: 1, why: '成熟林的光合作用还很强，可植物的呼吸作用和分解者的分解作用放出的碳和它差不多，净吸收接近零。它身上存着的碳却最多。' },
  { lesson: '5', q: '表层海水的 pH 从 8.2 降到 8.1，氢离子浓度怎样变？', options: ['减小约 1%', '增大约 1%', `增大约 ${f((hRatio(8.2, 8.1) - 1) * 100)}%`, '增大到 10 倍'], answer: 2, why: `pH 降低是氢离子增多。pH 差 0.1，氢离子浓度差 10^0.1 ≈ ${f(hRatio(8.2, 8.1), 2)} 倍；差 1 才是 10 倍。` },
  { lesson: '6', q: '把二氧化碳封存到地下，一般要注到大约 800 m 以下，主要原因是？', options: ['那里没有地下水', '那里的压强和温度超过了二氧化碳的临界点，同样质量占的体积小得多', '那里温度低，二氧化碳会结成干冰', '越深的岩石越松，容易注'], answer: 1, why: '800 m 处压强约 0.1 MPa + 1.0×10³ kg/m³ × 9.8 N/kg × 800 m ≈ 7.9 MPa，温度约 39 ℃，都超过临界点（31 ℃、7.38 MPa），二氧化碳成为超临界流体，浓稠、占的体积小。越往下越热，不会结成干冰。' },
  { lesson: '7', q: '一座园区一年排放约 20 万吨二氧化碳，自己的 200 公顷林一年只能吸收 0.22 万吨。要实现碳中和，合理的次序是？', options: ['先多种树，种够了就不用减排', '先把能改的都换成风电、光伏；减不掉的用碳捕集；最后剩下的再用森林等去抵', '只装碳捕集，别的不用动', '把电厂搬到别处'], answer: 1, why: '200 公顷林只能抵 1%，全靠种树得有上万公顷。先少排（换能源），再捕集（处理减不掉的过程排放），最后剩下的才用吸收去抵。把电厂搬走，排放并没有少。' },
]
const TASKS: Task[] = [{ id: 'all', text: '做完九道题', note: '全部答过了' }, { id: 'pass', text: '答对七道以上', note: '掌握得不错' }]
const KEY = 'gewu:carbonzero:q'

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
    <LabShell autoStep={() => { if (mine === null) choose(q.answer); else if (i < QS.length - 1) setI(i + 1); return true }} title="碳循环和碳中和" lessons={LESSONS} current="q" onLesson={goLesson} onReset={resetAll} hint={hint} narration={voiced(NARRATION['q'], VOICE)} actionsLabel={`第 ${i + 1} / ${QS.length} 题`}
      stage={<Place at="q" labels={[]} />}
      lesson={<LessonBlock no="随堂检测" title="随堂检测" concept="九道题，看看都弄懂了没有" tasks={TASKS} done={done}
        theory={<p>每道题对应前面的一课。答错的题，回到那一课把任务再做一遍，比看答案更管用。题目可以反复做，点右上角“重做本课”清空。拓展课的内容不考。</p>} />}
      finale={finale && <>
        <p className="text-[18px] leading-snug font-bold">九道题答对了 {right} 道</p>
        <p className="mt-1.5 text-[14px] leading-relaxed text-white/70">{right === QS.length ? '全对。从温室效应到把账做平，这一路的账你都算清了。' : right >= 7 ? '掌握得不错。答错的题回到对应那一课再看看。' : '有几处还不稳。把答错的题对应的那一课再做一遍。'}</p>
      </>}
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
