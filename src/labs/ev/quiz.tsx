// 电动汽车 · 随堂检测：九道选择题，每题对应前面的一课。答完立刻看对错和讲解。背景是厂区的全景。题目里的数从计算核心取。
import { useState } from 'react'
import { ArrowLeft, ArrowRight, Check, X } from 'lucide-react'
import { Glass, LabButton, LabShell, LessonBlock, type Task } from '@/components/lab/lab-shell'
import { voiced } from '@/lab-kit/narration'
import { cn } from '@/lib/utils'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { CAR, CELL, CHARGE, MOTOR, PACK, charging, fx, kinetic, mps, per100, rangeKm, recovered, slopeR, terminal, torque, tractionMax } from './physics'
import { VOICE } from './voice'
import { Place } from './world'

interface Q { lesson: string; q: string; options: string[]; answer: number; why: string }
const u50 = terminal(CELL.E, CELL.r, 50), u200 = terminal(CELL.E, CELL.r, 200), cs = charging(CHARGE.slow), cf = charging(CHARGE.fast)
const QS: Q[] = [
  { lesson: '1', q: '锂离子电池放电时，下列说法正确的是哪一项？', options: ['Li⁺ 穿过隔膜从正极到负极', '电子经电解液从负极到正极', 'Li⁺ 穿过隔膜从负极到正极，电子经导线从负极到正极', '电子和 Li⁺ 都走导线'], answer: 2, why: '放电时负极失去电子，电子只能走导线到正极；Li⁺ 从石墨层间出来，在电解液里穿过隔膜嵌进正极。电子不进电解液。' },
  { lesson: '1', q: '给锂离子电池充电时，石墨电极应接电源的哪一极？它上面发生什么反应？', options: ['接正极，氧化反应', '接正极，还原反应', '接负极，氧化反应', '接负极，还原反应'], answer: 3, why: '充电时电池是电解池。石墨电极接电源负极，作阴极，得到电子：xLi⁺ + C₆ + xe⁻ = LiₓC₆，是还原反应。' },
  { lesson: '2', q: `一只电芯以 50 A 放电时两端电压 ${fx(u50, 3)} V，以 200 A 放电时 ${fx(u200, 3)} V。它的内阻是多少？`, options: [`${fx(u50 / 50 * 1000, 1)} mΩ`, `${fx(slopeR([50, u50], [200, u200]) * 1000, 1)} mΩ`, `${fx(u200 / 200 * 1000, 1)} mΩ`, `${fx(slopeR([50, u50], [200, u200]) * 1e4, 0)} mΩ`], answer: 1, why: `由 U = E − Ir，r = ΔU ÷ ΔI = (${fx(u50, 3)} − ${fx(u200, 3)}) V ÷ (200 − 50) A = ${fx(slopeR([50, u50], [200, u200]) * 1000, 1)} mΩ。U ÷ I 算出来的是外电路的电阻，不是内阻。` },
  { lesson: '3', q: `每只电芯 ${CELL.E} V、${CELL.Q} A·h。把 200 只接成“100 只串联成一串，两串并联”，电池包的电动势和容量是多少？`, options: [`${fx(PACK.E)} V，${CELL.Q} A·h`, `${fx(PACK.E * 2)} V，${CELL.Q} A·h`, `${fx(PACK.E)} V，${PACK.Q} A·h`, `${fx(PACK.E * 2)} V，${PACK.Q} A·h`], answer: 2, why: `串联升电压：100 × ${CELL.E} V = ${fx(PACK.E)} V，容量不变；并联加容量：2 × ${CELL.Q} A·h = ${PACK.Q} A·h，电压不变。能量 ${fx(PACK.kWh)} kW·h。` },
  { lesson: '4', q: `电动机线圈通 ${MOTOR.I} A 的电流时转矩是 ${fx(torque(MOTOR.I))} N·m。磁场不变，把电流减到一半并让它反向，转矩怎样变？`, options: ['大小不变，方向相反', `变为 ${fx(torque(MOTOR.I / 2))} N·m，方向不变`, `变为 ${fx(torque(MOTOR.I / 2))} N·m，方向相反`, `变为 ${fx(torque(MOTOR.I) / 4)} N·m，方向相反`], answer: 2, why: '安培力 F = BIL 与电流成正比，转矩也与电流成正比：电流减半，转矩减半。电流反向，两条边受的力都反向，转矩反向。' },
  { lesson: '5', q: `一辆电动汽车全力加速，功率保持 ${fx(CAR.Pmax / 1000)} kW 不变。车速从 60 km/h 升到 120 km/h，牵引力怎样变？`, options: [`保持 ${fx(tractionMax(mps(60)))} N 不变`, `从 ${fx(tractionMax(mps(60)))} N 降到 ${fx(tractionMax(mps(120)))} N`, `从 ${fx(tractionMax(mps(60)))} N 升到 ${fx(tractionMax(mps(60)) * 2)} N`, `从 ${fx(tractionMax(mps(60)))} N 降到 ${fx(tractionMax(mps(60)) / 4)} N`], answer: 1, why: `P = Fv，功率一定时牵引力与速度成反比。速度加倍，牵引力减半：${fx(CAR.Pmax / 1000)} kW ÷ ${fx(mps(120), 1)} m/s = ${fx(tractionMax(mps(120)))} N。` },
  { lesson: '6', q: `同一辆车分别从 100 km/h 和 50 km/h 用电机回收刹停，回收的比例相同。从 100 km/h 刹停时回收 ${fx(recovered(mps(100)) / 1000)} kJ，从 50 km/h 刹停时回收多少？`, options: [`约 ${fx(recovered(mps(100)) / 2000)} kJ`, `约 ${fx(recovered(mps(50)) / 1000)} kJ`, `约 ${fx(recovered(mps(100)) / 1000)} kJ`, `约 ${fx(recovered(mps(100)) / 8000)} kJ`], answer: 1, why: `动能 Ek = ½mv²，与速度的平方成正比。速度减半，动能只剩四分之一（${fx(kinetic(mps(50)) / 1000)} kJ），回收的电能也只有四分之一。` },
  { lesson: '7', q: `电池包内阻 ${fx(PACK.r, 3)} Ω。充电电流从 ${CHARGE.slow} A 加大到 ${CHARGE.fast} A，充同样多的电，时间和内阻的发热功率怎样变？`, options: ['时间变为 1/15，发热功率变为 15 倍', '时间变为 1/15，发热功率变为 225 倍', '时间变为 1/225，发热功率变为 15 倍', '时间不变，发热功率变为 225 倍'], answer: 1, why: `t = Q / I，电流大 15 倍，时间变为 1/15（${fx(cs.hours)} h 变成 ${fx(cf.hours * 60)} min）。P热 = I²r，发热功率变为 15² = 225 倍（${fx(cs.heat)} W 变成 ${fx(cf.heat)} W）。` },
  { lesson: '5', q: `电池能放出 ${fx(PACK.kWh)} kW·h 的电能。以 100 km/h 匀速行驶，百公里电耗约 ${fx(per100(100), 1)} kW·h。下列说法正确的是哪一项？`, options: [`续航约 ${fx(rangeKm(100))} km；车速提高到 120 km/h，续航变短`, `续航约 ${fx(rangeKm(100))} km；车速提高到 120 km/h，续航变长`, `续航约 ${fx(PACK.kWh * per100(100) / 10)} km；续航与车速无关`, `续航约 ${fx(rangeKm(100) / 2)} km；车速提高，续航不变`], answer: 0, why: `续航 = ${fx(PACK.kWh)} ÷ ${fx(per100(100), 1)} × 100 km ≈ ${fx(rangeKm(100))} km。车速越大阻力越大，匀速时牵引力等于阻力，每千米做的功越多，电耗越大，续航越短。` },
]
const TASKS: Task[] = [{ id: 'all', text: '做完九道题', note: '全部答过了' }, { id: 'pass', text: '答对七道以上', note: '掌握得不错' }]
const KEY = 'gewu:ev:q'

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
    <LabShell autoStep={() => { if (mine === null) choose(q.answer); else if (i < QS.length - 1) setI(i + 1); return true }} title="电动汽车" lessons={LESSONS} current="q" onLesson={goLesson} onReset={resetAll} hint={hint} narration={voiced(NARRATION['q'], VOICE)} actionsLabel={`第 ${i + 1} / ${QS.length} 题`}
      stage={<Place at="q" labels={[]} />}
      lesson={<LessonBlock no="随堂检测" title="随堂检测" concept="九道题，看看都弄懂了没有" tasks={TASKS} done={done}
        theory={<p>每道题对应前面的一课。答错的题，回到那一课把任务再做一遍，比看答案更管用。题目可以反复做，点右上角“重做本课”清空。拓展课的内容不考。</p>} />}
      finale={finale && <div>
        <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">九道题都答完了</p>
        <p className="mt-1 text-[19px] leading-snug font-bold">答对 {right} / {QS.length}</p>
        <p className="mt-1.5 text-[14px] leading-relaxed text-white/70">{right === QS.length ? '全对。电能在一辆电动汽车里怎样走，你已经弄懂了。' : right >= 7 ? '掌握得不错。答错的题回到对应那一课再看看。' : '有几处还不稳。把答错的题对应的那一课再做一遍。'}</p>
      </div>}
      panel={
        <Glass className="px-4 py-4">
          <div className="flex items-center justify-between text-[12.5px] text-white/55"><span>第 {i + 1} / {QS.length} 题 · 对应第 {q.lesson} 课</span><span className="tabular-nums">答对 {right} / {answered}</span></div>
          <div className="mt-2 flex gap-1">{QS.map((x, k) => <button key={k} onClick={() => setI(k)} aria-label={`第 ${k + 1} 题`} className={cn('h-1.5 flex-1 rounded-full', picked[k] === null ? 'bg-white/15' : picked[k] === x.answer ? 'bg-[#35c7b3]' : 'bg-[#ff6b6b]', k === i && 'ring-2 ring-white/60')} />)}</div>
          <p className="mt-4 text-[16px] leading-relaxed font-medium">{q.q}</p>
          <div className="mt-4 flex flex-col gap-2">
            {q.options.map((o, k) => {
              const show = mine !== null, isAns = k === q.answer, isMine = k === mine
              return <button key={k} onClick={() => choose(k)} disabled={show}
                className={cn('flex min-h-11 items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[14.5px] transition-colors', !show && 'bg-white/8 hover:bg-white/14', show && isAns && 'bg-[#35c7b3]/25 text-white', show && isMine && !isAns && 'bg-[#ff6b6b]/25', show && !isAns && !isMine && 'bg-white/5 text-white/50')}>
                <span className="grid size-6 flex-none place-items-center rounded-full border border-white/30 text-[12.5px]">{show && isAns ? <Check className="size-3.5" strokeWidth={3} /> : show && isMine ? <X className="size-3.5" strokeWidth={3} /> : 'ABCD'[k]}</span>{o}
              </button>
            })}
          </div>
          {mine !== null && <p className="hint-in mt-4 rounded-xl bg-white/6 px-3 py-2.5 text-[14px] leading-relaxed text-white/80">{q.why}</p>}
        </Glass>
      }
      actions={<>
        <LabButton onClick={() => setI(Math.max(0, i - 1))} disabled={i === 0}><ArrowLeft className="size-4" />上一题</LabButton>
        <LabButton primary onClick={() => setI(Math.min(QS.length - 1, i + 1))} disabled={i === QS.length - 1}>下一题<ArrowRight className="size-4" /></LabButton>
        {mine !== null && mine !== q.answer && <LabButton onClick={() => goLesson(q.lesson)}>回到第 {q.lesson} 课</LabButton>}
      </>}
      extras={null}
    />
  )
}
