// 新能源和电网 · 随堂检测：九道选择题，每题对应前面的一课。答完立刻看对错和讲解。背景是整个基地的鸟瞰。题目里的数从计算核心取。
import { voiced } from '@/lab-kit/narration'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { useState } from 'react'
import { ArrowLeft, ArrowRight, Check, X } from 'lucide-react'
import { Glass, LabButton, LabShell, LessonBlock, type Task } from '@/components/lab/lab-shell'
import { cn } from '@/lib/utils'
import { LESSONS, goLesson } from './lessons'
import { G, f, hydroPower, lineLoss } from './physics'
import { Place } from './world'

const P8 = hydroPower(800, 120) / 1e9, a8 = lineLoss(800)
interface Q { lesson: string; q: string; options: string[]; answer: number; why: string }
const QS: Q[] = [
  { lesson: '1', q: '一块面积 2.0 m² 的光伏组件，正对 1000 W/m² 的阳光，输出 420 W。它的效率和变成热的功率是多少？', options: ['21%，1580 W', '42%，580 W', '21%，0 W', '4.2%，1580 W'], answer: 0, why: '照到板上的光功率是 2.0 m² × 1000 W/m² = 2000 W，效率 420 ÷ 2000 = 21%。没变成电的 1580 W 并没有消失，变成了热，能量是守恒的。' },
  { lesson: '2', q: '一台风机还没到额定功率，风速从 5 m/s 增大到 10 m/s，它的发电功率大约变为原来的几倍？', options: ['2 倍', '4 倍', '8 倍', '16 倍'], answer: 2, why: '每秒穿过风轮的空气质量 m = ρAv 多一倍，每一份空气的动能 ½mv² 又是四倍，合起来风的功率 ½ρAv³ 是 2³ = 8 倍。' },
  { lesson: '2', q: '同一种光伏板和风机，从海边搬到 3000 m 的高原上，下面说法正确的是？', options: ['两样都多发', '光伏多发（光照强、板子凉），同样风速下风机少发（空气稀薄）', '光伏少发（离太阳近、板子热），风机多发', '两样都不变'], answer: 1, why: '高原空气稀薄、水汽少，太阳辐射被削弱得少，气温又低，板子凉、电压高，所以光伏多发。可空气密度只有海边的七成，同样的风速风机少发约三成。' },
  { lesson: '3', q: `一座水电站落差 120 m，流量 800 m³/s，总效率 0.9（g 取 ${G} N/kg），发电功率约为？`, options: ['0.94 GW', `${f(P8, 2)} GW`, '0.085 GW', '85 GW'], answer: 1, why: `P = ηρgQH = 0.9 × 1.0×10³ × ${G} × 800 × 120 ≈ 8.47 × 10⁸ W，约 ${f(P8, 2)} GW。不乘效率是 0.94 GW；把 1 m³ 水当成 1 kg 会差一千倍。` },
  { lesson: '4', q: '一座光伏电站在东经 100°，晴天出力最大大约在北京时间几点？', options: ['12:00', '12:40', '13:20', '14:40'], answer: 2, why: '出力最大在太阳正午，也就是当地的地方时 12 点。北京时间按东经 120°，经度差 20°，每度 4 分钟，晚 80 分钟：12:00 + 1:20 = 13:20。' },
  { lesson: '4', q: '同一座光伏电站，冬至晴天比夏至晴天一天少发电。下面哪一条不是原因？', options: ['冬至昼短', '冬至正午的光照弱一些', '冬天气温低，板子凉', '早晚太阳低，光照弱的时间更长'], answer: 2, why: '板子凉会让电压升高、多发电，是“帮忙”的，不是少发的原因。冬至少发是因为昼短、正午光照弱。' },
  { lesson: '5', q: '下面四块地，哪一块最适合建大型光伏电站？', options: ['戈壁滩：年辐射 1900，地平，离电网 12 km', '山口：年辐射 1750，坡陡', '河谷：年辐射 1660，基本农田', '湖边：年辐射 1800，湿地自然保护区'], answer: 0, why: '光伏要光照强、地平、能用。湖边的光照比山口、河谷好，但它是自然保护区；河谷是基本农田；山口坡陡、光照比戈壁弱。戈壁滩样样都占。' },
  { lesson: '6', q: '储能电站的来回效率是 85%。中午充进 12 GW·h，晚上能放出多少？', options: ['12 GW·h', '14.1 GW·h', '10.2 GW·h', '1.8 GW·h'], answer: 2, why: '放出 = 充进 × 来回效率 = 12 × 0.85 = 10.2 GW·h，亏掉的 1.8 GW·h 变成了热。储能不发电，不会“多出”电来；14.1 是除以 0.85 算错了。' },
  { lesson: '7', q: '用 ±800 kV（两极之间 1600 kV）的直流线路送 4.0 GW，线路总电阻 17.4 Ω。线上的电流和损耗约为？', options: [`${f(a8.I)} A，${f(a8.loss / 1e6)} MW`, '2500 A，147 GW', '5000 A，435 MW', '250 A，1.1 MW'], answer: 0, why: `I = P/U = 4.0×10⁹ ÷ 1.6×10⁶ = ${f(a8.I)} A，P损 = I²R = ${f(a8.I)}² × 17.4 ≈ ${f(a8.loss / 1e6)} MW。用 U²/R 算的不是线路的损耗；把每极 800 kV 当成两极之间的电压，电流就多算了一倍。` },
]
const TASKS: Task[] = [{ id: 'all', text: '做完九道题', note: '全部答过了' }, { id: 'pass', text: '答对七道以上', note: '掌握得不错' }]
const KEY = 'gewu:renewable:q'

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
    <LabShell autoStep={() => { if (mine === null) choose(q.answer); else if (i < QS.length - 1) setI(i + 1); return true }} title="新能源和电网" lessons={LESSONS} current="q" onLesson={goLesson} onReset={resetAll} hint={hint} narration={voiced(NARRATION['q'], VOICE)} actionsLabel={`第 ${i + 1} / ${QS.length} 题`}
      stage={<Place at="q" labels={[]} />}
      lesson={<LessonBlock no="随堂检测" title="随堂检测" concept="九道题，看看都弄懂了没有" tasks={TASKS} done={done}
        theory={<p>每道题对应前面的一课。答错的题，回到那一课把任务再做一遍，比看答案更管用。题目可以反复做，点右上角“重做本课”清空。拓展课的内容不考。</p>} />}
      finale={finale && <>
        <p className="text-[18px] leading-snug font-bold">九道题答对了 {right} 道</p>
        <p className="mt-1.5 text-[14px] leading-relaxed text-white/70">{right === QS.length ? '全对。电从哪来、什么时候有、建在哪、怎么挪、怎么送，这一路的账你都算清了。' : right >= 7 ? '掌握得不错。答错的题回到对应那一课再看看。' : '有几处还不稳。把答错的题对应的那一课再做一遍。'}</p>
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
