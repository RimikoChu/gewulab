// 气体和热力学定律 · 随堂检测：九道选择题，每题对应前面的一课。答完立刻看对错和讲解。题目里的数都从计算核心取。
// 背景：场馆全景，近处是池边平台上的一排气瓶，后面是剖开的训练井。
import { useState } from 'react'
import { ArrowLeft, ArrowRight, Check, X } from 'lucide-react'
import { Glass, LabButton, LabShell, LessonBlock, type Task } from '@/components/lab/lab-shell'
import { cn } from '@/lib/utils'
import { voiced } from '@/lab-kit/narration'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { L4, bottlePressure, boyle, cycle, depthPressure, process, tankPressure, wrongCelsius } from './physics'
import { num } from './views'
import { VOICE } from './voice'
import { Place } from './world'

interface Q { lesson: string; q: string; options: string[]; answer: number; why: string }
const C = cycle(), F = process('fast')
const QS: Q[] = [
  { lesson: '1', q: '水面上 6.0 L 的空气被带到 30 m 深的水下，水温不变（p₀ = 1.0 × 10⁵ Pa，每 10 m 水深增加 1.0 × 10⁵ Pa）。它的体积变成', options: ['2.0 L', `${num(boyle(depthPressure(0), 6, depthPressure(30)))} L`, '3.0 L', '0.2 L'], answer: 1, why: `30 m 深的压强是 p₀ 加上 3 × 10⁵ Pa，共 ${num(depthPressure(30) / 1e5)} × 10⁵ Pa，不是 3 个大气压。pV 不变：6.0 × 1.0 ÷ 4.0 = 1.5 L。` },
  { lesson: '2', q: '气瓶里的气体从 7 ℃ 升到 67 ℃，体积不变。压强变成原来的', options: ['约 9.6 倍', `约 ${num(bottlePressure(67) / bottlePressure(7), 2)} 倍`, '2 倍', '不变'], answer: 1, why: '体积不变时 p 跟热力学温度成正比：340 K ÷ 280 K ≈ 1.21。用摄氏度 67 ÷ 7 ≈ 9.6 就错了。' },
  { lesson: '3', q: '竖直放的气缸里，活塞可以无摩擦地自由滑动。缓慢加热缸里的气体，气体的', options: ['压强增大，体积不变', '压强和体积都增大', '压强不变，体积增大', '压强减小，体积增大'], answer: 2, why: '活塞能自由移动，受力平衡：pS = p₀S + mg，缸内压强由大气压和活塞的重量决定，加热时不变；体积跟热力学温度成正比，变大。' },
  { lesson: '4', q: '12 L 的气瓶刚充完气时是 22.0 MPa、57 ℃，冷却到 27 ℃ 后压强是', options: [`${num(wrongCelsius() / 1e6)} MPa`, `${num(tankPressure(L4.T1) / 1e6)} MPa`, '22.0 MPa', '24.2 MPa'], answer: 1, why: '体积不变：22.0 × 300 ÷ 330 = 20.0 MPa。用摄氏度算 22.0 × 27 ÷ 57 得 10.4 MPa，是错的。' },
  { lesson: '5', q: '密闭容器里的气体温度升高，下面说法正确的是', options: ['每个分子的速率都增大', '分子的平均动能增大', '分子数密度增大', '分子撞击器壁的次数不变'], answer: 1, why: '温度是分子平均动能的标志。温度升高，平均动能增大，速率大的分子占的比例增大，但不是每个分子都变快。密闭容器里分子数密度不变，撞击变得更频繁。' },
  { lesson: '6', q: '快速压缩气缸里的气体，外界对气体做功 300 J，气体来不及和外界交换热量。气体的内能', options: [`增加 ${num(F.dU, 0)} J`, '减少 300 J', '不变', '无法确定'], answer: 0, why: 'ΔU = Q + W，Q = 0，外界对气体做功 W = +300 J，所以内能增加 300 J，温度升高。' },
  { lesson: '6', q: '气体膨胀对外做功 100 J，同时从外界吸热 100 J。气体的温度', options: ['升高', '降低', '不变', '先升后降'], answer: 2, why: '气体对外做功，W = −100 J；吸热，Q = +100 J。ΔU = Q + W = 0，一定质量理想气体的内能只跟温度有关，温度不变。' },
  { lesson: '7', q: `一台热机每个循环从高温热库吸热 ${num(C.Q1, 0)} J，向低温热库放热 ${num(C.Q2, 0)} J。它的效率约是`, options: ['89.5%', `${num(C.eff * 100)}%`, '100%', '11.8%'], answer: 1, why: `η = W/Q₁ = (Q₁ − Q₂)/Q₁ = ${num(C.net, 0)} ÷ ${num(C.Q1, 0)} ≈ ${num(C.eff * 100)}%。不是 Q₂/Q₁（89.5%），也不是 W/Q₂（11.8%）。` },
  { lesson: '1', q: '潜水员在 20 m 深处呼出一个气泡，气泡上升到水面的过程中（水温不变）', options: ['体积不变', '体积变成原来的 2 倍', '体积变成原来的 3 倍，气泡对外做功', '体积变成原来的 20 倍'], answer: 2, why: '20 m 深是 3.0 × 10⁵ Pa，水面是 1.0 × 10⁵ Pa。pV 不变，体积变成原来的 3 倍。体积变大，气泡对外做功。' },
]
const TASKS: Task[] = [{ id: 'all', text: '做完九道题', note: '全部答过了' }, { id: 'pass', text: '答对七道以上', note: '掌握得不错' }]
const KEY = 'gewu:gas:q'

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
    <LabShell autoStep={() => { if (mine === null) choose(q.answer); else if (i < QS.length - 1) setI(i + 1); return true }} title="气体和热力学定律" lessons={LESSONS} current="q" narration={voiced(NARRATION['q'], VOICE)} onLesson={goLesson} onReset={resetAll} hint={hint} actionsLabel={`第 ${i + 1} / ${QS.length} 题`}
      stage={<Place at="q" labels={[]} />}
      lesson={<LessonBlock no="随堂检测" title="随堂检测" concept="九道题，看看都弄懂了没有" tasks={TASKS} done={done}
        theory={<p>每道题对应前面的一课。答错的题，回到那一课把任务再做一遍，比看答案更管用。题目可以反复做，点右上角“重做本课”清空。</p>} />}
      finale={finale && <div>
        <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">九道题都答完了</p>
        <p className="mt-1 text-[19px] leading-snug font-bold">答对 {right} / {QS.length} 道</p>
        <p className="mt-1.5 text-[14px] leading-relaxed text-white/70">{right === QS.length ? '全对。气体的三条实验定律、状态方程和热力学定律，你都弄懂了。' : right >= 7 ? '掌握得不错。答错的题回到对应那一课再看看。' : '有几处还不稳。把答错的题对应的那一课再做一遍。'}</p>
      </div>}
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
