// 产业区位 · 随堂检测：九道选择题，每题对应前面的一课。答完立刻看对错和讲解。背景是整张沙盘。题目里的数从计算核心取。
import { voiced } from '@/lab-kit/narration'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { useState } from 'react'
import { ArrowLeft, ArrowRight, Check, X } from 'lucide-react'
import { Glass, LabButton, LabShell, LessonBlock, type Task } from '@/components/lab/lab-shell'
import { cn } from '@/lib/utils'
import { LESSONS, goLesson } from './lessons'
import { clusterCost, farmIncome } from './physics'
import { Place } from './world'

const I = (k: 'veg' | 'fruit' | 'grain') => farmIncome(k, 30)
interface Q { lesson: string; q: string; options: string[]; answer: number; why: string }
const QS: Q[] = [
  { lesson: '1', q: '南方丘陵的缓坡上多种茶树而不是水稻，主要的原因是？', options: ['丘陵离市场近', '茶树要排水良好的坡地和酸性土壤，水稻要平坦、便于灌溉的土地', '丘陵的劳动力多', '政策不允许在丘陵种水稻'], answer: 1, why: '这是自然因素在起作用：地形、土壤和水源。坡上存不住水，种水稻要先修梯田、引水；茶树正喜欢排水好的缓坡和酸性土。' },
  { lesson: '2', q: '过去蔬菜只能种在城市的近郊，现在几百千米外的蔬菜基地也能供应城市。发生变化的主要区位因素是？', options: ['气候和地形', '土壤和水源', '交通运输和保鲜冷藏技术', '劳动力的数量'], answer: 2, why: '自然因素比较稳定，变得快的是人文因素。高速公路和冷藏运输让运菜的花费降下来，菜地就可以离城市更远。' },
  { lesson: '2', q: '按第 2 课的收益线，没有高速和冷链时，离城 30 km 处最合算的是？', options: [`蔬菜（${I('veg')} 元）`, `水果（${I('fruit')} 元）`, `粮食（${I('grain')} 元）`, '三种一样'], answer: 1, why: '30 km 在 25 km 和 50 km 两个分界之间，水果的收益线在最上面。不是离城近就一定种菜，要比较三个数。' },
  { lesson: '3', q: '制糖厂、啤酒厂、电解铝厂的主导区位因素依次是？', options: ['市场、原料、动力', '原料、市场、动力', '原料、动力、市场', '动力、市场、原料'], answer: 1, why: '约 8 t 甘蔗才出 1 t 糖，糖厂靠近原料；啤酒又重又不便远运，靠近市场；电解铝耗电极多，靠近便宜的电。' },
  { lesson: '4', q: '钢铁厂从靠近煤矿，到靠近铁矿，再到建在沿海港口。推动这种变化的主要是？', options: ['气候变暖', '冶炼技术进步和海运发展', '煤矿和铁矿的位置变了', '人们不再需要钢铁'], answer: 1, why: '矿没有动。先是煤耗下降，煤的吸引力减弱；后来大船把国外的煤和矿石便宜地运到港口，钢厂就建在海边。' },
  { lesson: '5', q: '一个工业园里的企业从 8 家增加到 20 家后，每件产品的成本反而上升。最可能的原因是？', options: ['基础设施的分摊变多了', '企业之间的协作变少了', '地价、工资上涨，交通拥堵', '原料产地变远了'], answer: 2, why: `分摊其实更少了，从 ${clusterCost(8).share} 元降到 ${clusterCost(20).share} 元；拥挤的一项却从 ${clusterCost(8).crowd} 元涨到 ${clusterCost(20).crowd} 元，把省下的又花了回去。` },
  { lesson: '6', q: '沿海的一家服装厂迁到内陆。对沿海（转出地）的影响，下列说法正确的是？', options: ['一定造成大量失业，没有任何好处', '腾出土地和劳动力，有利于发展研发、设计等产业', '环境压力一定加重', '没有任何影响'], answer: 1, why: '转出地腾出了空间，可以发展研发、设计，促进产业升级。带来就业、也带来环境压力的是转入地，两边不要说反。' },
  { lesson: '7', q: '大型物流分拨中心多建在城市边缘的高速公路出入口附近，主要考虑的是？', options: ['顾客数量多', '靠近高校，人才多', '地价低、交通便利', '环境优美'], answer: 2, why: '分拨中心占地很大，放在中心区光租金就是天价，大货车也进不了城。城市边缘地价低，紧挨高速口，进出快。' },
  { lesson: '6', q: '一家企业同时有服装加工车间和服装设计部。按区位因素，比较合理的布局是？', options: ['车间和设计部都放在市中心', '车间放在工资和地价低的地区，设计部留在人才集中的大城市', '车间放在大城市，设计部放在偏远的县城', '两者都放在水电站旁'], answer: 1, why: '加工车间要很多工人，对工资和地价敏感；设计部要人才和信息交流。同一家企业的不同部分，也可以各选各的地方。' },
]
const TASKS: Task[] = [{ id: 'all', text: '做完九道题', note: '全部答过了' }, { id: 'pass', text: '答对七道以上', note: '掌握得不错' }]
const KEY = 'gewu:location:q'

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
    <LabShell autoStep={() => { if (mine === null) choose(q.answer); else if (i < QS.length - 1) setI(i + 1); return true }} title="产业区位" lessons={LESSONS} current="q" onLesson={goLesson} onReset={resetAll} hint={hint} narration={voiced(NARRATION['q'], VOICE)} actionsLabel={`第 ${i + 1} / ${QS.length} 题`}
      stage={<Place at="q" labels={[]} />}
      lesson={<LessonBlock no="随堂检测" title="随堂检测" concept="九道题，看看都弄懂了没有" tasks={TASKS} done={done}
        theory={<p>每道题对应前面的一课。答错的题，回到那一课把任务再做一遍，比看答案更管用。题目可以反复做，点右上角“重做本课”清空。拓展课的内容不考。</p>} />}
      finale={finale && <>
        <p className="text-[18px] leading-snug font-bold">九道题答对了 {right} 道</p>
        <p className="mt-1.5 text-[14px] leading-relaxed text-white/70">{right === QS.length ? '全对。农田、工厂、店铺为什么在那里，这笔账你都算清了。' : right >= 7 ? '掌握得不错。答错的题回到对应那一课再看看。' : '有几处还不稳。把答错的题对应的那一课再做一遍。'}</p>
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
