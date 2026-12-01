// 闭合电路 · 随堂检测：九道选择题，每题对应前面的一课。答完立刻看对错和讲解。背景是检测间的全景。题目里的数从计算核心取。
import { useState } from 'react'
import { ArrowLeft, ArrowRight, Check, X } from 'lucide-react'
import { Glass, LabButton, LabShell, LessonBlock, type Task } from '@/components/lab/lab-shell'
import { voiced } from '@/lab-kit/narration'
import { cn } from '@/lib/utils'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { MOTOR, OLD, U0_4, UNKNOWN, axisIntercept, fx, motorAt, row2, terminal } from './physics'
import { VOICE } from './voice'
import { Place } from './world'

interface Q { lesson: string; q: string; options: string[]; answer: number; why: string }
const r55 = row2(5.5), x10 = axisIntercept(UNKNOWN.E, UNKNOWN.r, U0_4), mn = motorAt('normal'), uMax = terminal(OLD.E, OLD.r, OLD.E / (2 * OLD.r))
const QS: Q[] = [
  { lesson: '1', q: '关于电动势，下面说法正确的是哪一项？', options: ['电动势就是电源两极间的电压', '1 号干电池比 7 号干电池的电动势大', '电动势反映电源把其他形式的能转化为电能的本领', '外电路电阻越大，电动势越大'], answer: 2, why: '电动势由电源本身决定，跟体积、外电路都无关；它在数值上等于非静电力把 1 C 正电荷从负极搬到正极做的功。只有电源不接外电路时，两极间的电压才等于电动势。' },
  { lesson: '2', q: `一只电池电动势 ${fx(OLD.E, 1)} V、内阻 ${fx(OLD.r, 2)} Ω，接 5.5 Ω 的电阻。内电压是多少？`, options: ['0', `${fx(r55.Ui, 1)} V`, `${fx(r55.U, 1)} V`, `${fx(OLD.E, 1)} V`], answer: 1, why: `先求电流 I = E/(R + r) = ${fx(OLD.E, 1)} ÷ (5.5 + ${fx(OLD.r, 2)}) = ${fx(r55.I, 1)} A，内电压 Ir = ${fx(r55.I, 1)} × ${fx(OLD.r, 2)} = ${fx(r55.Ui, 1)} V。外电压 ${fx(r55.U, 1)} V，两者相加等于电动势。` },
  { lesson: '3', q: '两只电池的 U–I 图线从纵轴上同一点出发，甲的图线比乙的陡。则下列说法正确的是哪一项？', options: ['甲的电动势大', '甲的内阻大', '乙的内阻大', '两只电池完全一样'], answer: 1, why: 'U = E − Ir：纵轴截距是电动势，两条线起点相同，电动势相同；斜率的绝对值是内阻，甲的线陡，内阻大。' },
  { lesson: '4', q: `测电池的电动势和内阻，得到的 U–I 图线纵轴从 ${fx(U0_4, 1)} V 画起，图线和纵轴交在 ${fx(UNKNOWN.E, 1)} V，和横轴交在 ${fx(x10, 2)} A。电池的内阻是多少？`, options: [`${fx(UNKNOWN.E / x10, 2)} Ω`, `${fx(U0_4 / x10, 2)} Ω`, `${fx(UNKNOWN.r, 2)} Ω`, '无法确定'], answer: 2, why: `纵轴不从 0 开始，和横轴的交点不是短路电流。r = ΔU/ΔI = (${fx(UNKNOWN.E, 1)} − ${fx(U0_4, 1)}) ÷ ${fx(x10, 2)} = ${fx(UNKNOWN.r, 2)} Ω，不是 ${fx(UNKNOWN.E, 1)} ÷ ${fx(x10, 2)}。` },
  { lesson: '4', q: '测电池的电动势和内阻时，测了六组数据后画 U–I 图线，而不是只测两组列方程求解。主要是为了什么？', options: ['让电池多放一会儿电', '减小偶然误差', '测出短路电流', '保护电流表'], answer: 1, why: '每一组读数都有偶然误差。多测几组、画一条直线，让各点均匀分在直线两侧，可以减小偶然误差。' },
  { lesson: '5', q: `电动势 ${fx(OLD.E, 1)} V、内阻 ${fx(OLD.r, 2)} Ω 的电池，外电阻从 5.5 Ω 逐渐减小到 0.10 Ω 的过程中，电源的输出功率怎样变？`, options: ['一直增大', '一直减小', '先增大后减小', '先减小后增大'], answer: 2, why: `P出 = E²R/(R + r)²，R = r = ${fx(OLD.r, 2)} Ω 时最大。外电阻从大于内阻减到小于内阻，输出功率先增大后减小。` },
  { lesson: '6', q: `电动机线圈电阻 ${fx(MOTOR.Rm, 2)} Ω，正常工作时两端电压 ${fx(mn.U)} V、电流 ${fx(mn.I)} A。它每秒输出的机械能是多少？`, options: [`${fx(mn.Pin)} J`, `${fx(mn.Pmech)} J`, `${fx(mn.Pcoil)} J`, `${fx(mn.U * mn.U / MOTOR.Rm)} J`], answer: 1, why: `电功率 UI = ${fx(mn.Pin)} W，线圈发热 I²R = ${fx(mn.Pcoil)} W，机械功率 = ${fx(mn.Pin)} − ${fx(mn.Pcoil)} = ${fx(mn.Pmech)} W。电动机不是纯电阻，不能用 U²/R。` },
  { lesson: '7', q: '用多用电表的欧姆 ×10 挡量一只电阻，指针几乎偏到最右端。接下来应该怎么做？', options: ['直接读数', '换 ×100 挡，直接量', '换 ×1 挡，重新欧姆调零后再量', '换 ×1 挡，直接量'], answer: 2, why: '指针偏到右端说明电阻很小，要换小一档的倍率，让指针回到中间附近；每换一次倍率都要重新短接调零。' },
  { lesson: '5', q: `电动势 ${fx(OLD.E, 1)} V、内阻 ${fx(OLD.r, 2)} Ω 的电池输出功率最大时，下面说法正确的是哪一项？`, options: [`路端电压 ${fx(OLD.E, 1)} V`, '电源的效率最高', `路端电压 ${fx(uMax, 1)} V，效率 50%`, '电流最大'], answer: 2, why: `R = r 时输出功率最大，这时路端电压是电动势的一半 ${fx(uMax, 1)} V，效率 η = R/(R + r) = 50%。效率最高要外电阻很大，电流最大要外电阻为零，都不是这时。` },
]
const TASKS: Task[] = [{ id: 'all', text: '做完九道题', note: '全部答过了' }, { id: 'pass', text: '答对七道以上', note: '掌握得不错' }]
const KEY = 'gewu:emf:q'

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
    <LabShell autoStep={() => { if (mine === null) choose(q.answer); else if (i < QS.length - 1) setI(i + 1); return true }} title="闭合电路" lessons={LESSONS} current="q" onLesson={goLesson} onReset={resetAll} hint={hint} narration={voiced(NARRATION['q'], VOICE)} actionsLabel={`第 ${i + 1} / ${QS.length} 题`}
      stage={<Place at="q" labels={[]} />}
      lesson={<LessonBlock no="随堂检测" title="随堂检测" concept="九道题，看看都弄懂了没有" tasks={TASKS} done={done}
        theory={<p>每道题对应前面的一课。答错的题，回到那一课把任务再做一遍，比看答案更管用。题目可以反复做，点右上角“重做本课”清空。拓展课的内容不考。</p>} />}
      finale={finale && <div>
        <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">九道题都答完了</p>
        <p className="mt-1 text-[19px] leading-snug font-bold">答对 {right} / {QS.length}</p>
        <p className="mt-1.5 text-[14px] leading-relaxed text-white/70">{right === QS.length ? '全对。电池为什么一带负载就掉电压，你已经弄懂了。' : right >= 7 ? '掌握得不错。答错的题回到对应那一课再看看。' : '有几处还不稳。把答错的题对应的那一课再做一遍。'}</p>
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
