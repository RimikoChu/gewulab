// 海水里的化学 · 随堂检测：九道选择题，每题对应前面的一课。答完立刻看对错和讲解。背景是整座盐化工厂的鸟瞰。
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
  { lesson: '1', q: '除去粗盐水中的 Ca²⁺、Mg²⁺、SO₄²⁻，下列加入试剂的顺序正确的是', options: ['Na₂CO₃、BaCl₂、NaOH，过滤，盐酸', 'BaCl₂、NaOH、Na₂CO₃，过滤，盐酸', 'BaCl₂、Na₂CO₃、NaOH，盐酸，过滤', 'NaOH、Na₂CO₃、BaCl₂，过滤，盐酸'], answer: 1, why: '碳酸钠要放在氯化钡后面，顺带除去过量的 Ba²⁺；盐酸要在过滤之后加，否则沉淀会重新溶解。A、D 里氯化钡在碳酸钠后面，过量的 Ba²⁺ 除不掉；C 先加盐酸再过滤。' },
  { lesson: '2', q: '把一小块钠投入滴有酚酞的水中，下列现象和解释不相符的是', options: ['钠浮在水面上——钠的密度比水小', '钠熔成小球——反应放热，钠的熔点低', '溶液变红——生成了碱', '钠四处游动——钠能溶于水'], answer: 3, why: '钠四处游动，是因为反应放出的氢气推着小球走，不是因为钠溶于水。' },
  { lesson: '3', q: '下列关于碳酸钠和碳酸氢钠的说法，正确的是', options: ['受热时碳酸钠比碳酸氢钠容易分解', '物质的量相同的两种盐和足量盐酸反应，放出的二氧化碳一样多', '和同浓度的盐酸反应，碳酸钠更剧烈', '物质的量相同的两种盐完全反应，消耗的盐酸一样多'], answer: 1, why: '两种盐里碳的物质的量相同，放出的 CO₂ 一样多。碳酸氢钠受热易分解、和酸反应更剧烈；等物质的量时碳酸钠消耗的盐酸是碳酸氢钠的两倍。' },
  { lesson: '4', q: '实验室制氯气时，气体依次通过的试剂是', options: ['浓硫酸、饱和食盐水', '饱和食盐水、浓硫酸', '氢氧化钠溶液、浓硫酸', '水、氢氧化钠溶液'], answer: 1, why: '先用饱和食盐水除去挥发出来的氯化氢，再用浓硫酸干燥。顺序反了，通过食盐水时又带上了水。氢氧化钠溶液会把氯气也吸收掉。' },
  { lesson: '4', q: '铁丝在氯气中燃烧，生成物是', options: ['FeCl₂', 'FeCl₃', 'Fe₂O₃', 'FeCl₂ 和 FeCl₃'], answer: 1, why: '氯气的氧化性强，把铁氧化到 +3 价，生成 FeCl₃。' },
  { lesson: '5', q: '干燥的氯气不能使干燥的红色纸条褪色，却能使湿润的红色纸条褪色，起漂白作用的是', options: ['Cl₂', 'HCl', 'HClO', 'H₂O'], answer: 2, why: '氯气和水反应生成次氯酸，次氯酸有强氧化性，能漂白。氯气本身不漂白。' },
  { lesson: '6', q: '海水提溴时，把溴吹出后用二氧化硫的水溶液吸收，再用氯气氧化。这样做的主要目的是', options: ['除去溴中的氯气', '使溴富集', '防止溴挥发', '把溴还原成溴化氢备用'], answer: 1, why: '海水里的溴太稀。吹出、吸收把溴从大量海水赶进很少的吸收液，浓度升高很多倍，再氧化、蒸馏才划算。' },
  { lesson: '7', q: '海水提镁时，沉淀镁离子用的是石灰乳而不是氢氧化钠，主要原因是', options: ['石灰乳的碱性更强', '氢氧化钠不能使镁离子沉淀', '石灰乳可以用海边的贝壳制得，成本低', '氢氧化钙比氢氧化镁更难溶'], answer: 2, why: '氢氧化钠也能沉淀镁离子，但工业上选料要看来源和成本。贝壳就在海边，烧成生石灰再加水就是石灰乳。' },
  { lesson: '7', q: '综合：下列各步转化中，不属于氧化还原反应的是', options: ['电解熔融氯化镁制镁', '氯气通入含溴离子的海水', '氢氧化镁和盐酸反应', '钠和水反应'], answer: 2, why: '氢氧化镁和盐酸反应是复分解反应，各元素的化合价都没有变。其余三个都有化合价的升降。' },
]
const TASKS: Task[] = [{ id: 'all', text: '做完九道题', note: '全部答过了' }, { id: 'pass', text: '答对七道以上', note: '掌握得不错' }]
const KEY = 'gewu:seawater:q'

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
    <LabShell autoStep={() => { if (mine === null) choose(q.answer); else if (i < QS.length - 1) setI(i + 1); return true }} title="海水里的化学" lessons={LESSONS} current="q" onLesson={goLesson} onReset={resetAll} hint={hint} narration={voiced(NARRATION['q'], VOICE)} actionsLabel={`第 ${i + 1} / ${QS.length} 题`}
      stage={<Place at="q" labels={[]} />}
      lesson={<LessonBlock no="随堂检测" title="随堂检测" concept="九道题，看看都弄懂了没有" tasks={TASKS} done={done}
        theory={<p>每道题对应前面的一课。答错的题，回到那一课把任务再做一遍，比看答案更管用。题目可以反复做，点右上角“重做本课”清空。拓展课的内容不考。</p>} />}
      finale={finale && (
        <Glass className="w-[min(92vw,400px)] px-6 py-5 text-center">
          <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">九道题都答完了</p>
          <p className="mt-2 text-[44px] leading-none font-bold tabular-nums">{right}<span className="text-[20px] font-medium text-white/55"> / {QS.length}</span></p>
          <p className="mt-3 text-[14px] leading-relaxed text-white/75">{right === QS.length ? '全对。海水里的钠、氯、溴、镁你已经弄懂了。' : right >= 7 ? '掌握得不错。答错的题回到对应那一课再看看。' : '有几处还不稳。把答错的题对应的那一课再做一遍。'}</p>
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
