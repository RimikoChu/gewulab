// 酶和细胞呼吸 · 随堂检测：九道选择题，每题对应前面的一课，答完立刻看对错和讲解。背景是整条厂房。
import { useState } from 'react'
import { ArrowLeft, ArrowRight, Check, X } from 'lucide-react'
import { Glass, LabButton, LabShell, LessonBlock, type Task } from '@/components/lab/lab-shell'
import { voiced } from '@/lab-kit/narration'
import { cn } from '@/lib/utils'
import { LESSONS, TITLE, goLesson } from './lessons'
import { NARRATION } from './narration'
import { gas, split } from './physics'
import { VOICE } from './voice'
import { Place } from './world'

interface Q { lesson: string; q: string; options: string[]; answer: number; why: string }
const L = gas('low'), S = split(L.o2, L.co2)
const QS: Q[] = [
  { lesson: '1', q: '“比较过氧化氢在不同条件下的分解”实验里，加热和加肝脏研磨液都能使反应加快，两者的原理：', options: ['相同，都降低了活化能', '相同，都提供了能量', '不同，加热提供能量，酶降低活化能', '不同，加热降低活化能，酶提供能量'], answer: 2, why: '加热是给过氧化氢分子提供能量；酶是催化剂，它不提供能量，而是降低化学反应的活化能。' },
  { lesson: '2', q: '用淀粉酶、淀粉、蔗糖验证酶的专一性，检验试剂应选：', options: ['碘液', '斐林试剂', '双缩脲试剂', '重铬酸钾溶液'], answer: 1, why: '蔗糖不管有没有被水解，遇碘液都不变色，碘液判断不了；淀粉、蔗糖水解后都生成还原糖，用斐林试剂能看出有没有水解。' },
  { lesson: '3', q: '把一种酶先放在 0 ℃、另一份先放在 100 ℃，各处理一段时间后都放回最适温度，结果是：', options: ['两份活性都恢复', '两份都不恢复', '0 ℃ 处理的恢复，100 ℃ 处理的不恢复', '100 ℃ 处理的恢复，0 ℃ 处理的不恢复'], answer: 2, why: '低温只是抑制酶的活性，空间结构稳定，升温后可以恢复；高温破坏了酶的空间结构，酶永久失活。' },
  { lesson: '4', q: '关于 ATP，下列说法正确的是：', options: ['A 代表腺嘌呤', '细胞里储存着大量 ATP 备用', 'ATP 水解时一般是远离腺苷的那个磷酸基团脱离', '葡萄糖是细胞的直接能源物质'], answer: 2, why: 'A 代表腺苷（腺嘌呤和核糖）；细胞中 ATP 含量很少，但和 ADP 的转化很快；ATP 才是直接能源物质。' },
  { lesson: '5', q: '探究酵母菌细胞呼吸方式的有氧装置里，空气先通过氢氧化钠溶液，目的是：', options: ['给酵母菌提供碱性环境', '除去空气中的二氧化碳', '除去空气中的氧气', '检验有没有二氧化碳生成'], answer: 1, why: '空气里本来就有二氧化碳，不先除去，会使石灰水变浑，干扰结果。' },
  { lesson: '6', q: '有氧呼吸过程中，二氧化碳的产生和氧气的消耗分别发生在：', options: ['第一阶段、第二阶段', '第二阶段、第二阶段', '第二阶段、第三阶段', '第三阶段、第三阶段'], answer: 2, why: '第二阶段丙酮酸和水在线粒体基质中分解成二氧化碳和 [H]；第三阶段 [H] 在线粒体内膜上和氧结合生成水。' },
  { lesson: '6', q: '给酵母菌提供含 ¹⁸O 的氧气，一段时间内 ¹⁸O 最先出现在：', options: ['二氧化碳', '水', '丙酮酸', '酒精'], answer: 1, why: '氧气在第三阶段和 [H] 结合生成水，所以标记最先出现在水里。' },
  { lesson: '7', q: `酵母菌在某条件下吸收氧气 ${L.o2} 份、放出二氧化碳 ${L.co2} 份。有氧呼吸和无氧呼吸消耗葡萄糖的比是：`, options: ['3 : 1', '1 : 3', '1 : 1', '3 : 4'], answer: 2, why: `有氧：${L.o2} ÷ 6 = ${S.aerGlu}；无氧：（${L.co2} − ${L.o2}）÷ 2 = ${S.anaGlu}。所以是 1 : 1。` },
  { lesson: '7', q: '综合：下列关于无氧呼吸的说法，正确的是：', options: ['两个阶段都生成 ATP', '人的肌细胞无氧呼吸产生酒精和二氧化碳', '只在第一阶段释放少量能量', '在线粒体基质中进行'], answer: 2, why: '无氧呼吸只在第一阶段释放少量能量；人的肌细胞无氧呼吸产生乳酸；全过程在细胞质基质中进行。' },
]
const TASKS: Task[] = [{ id: 'all', text: '做完九道题', note: '全部答过了' }, { id: 'pass', text: '答对七道以上', note: '掌握得不错' }]
const KEY = 'gewu:respire:q'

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
      stage={<Place at="quiz" labels={[]} />}
      lesson={<LessonBlock no="随堂检测" title="随堂检测" concept="九道题，看看都弄懂了没有" tasks={TASKS} done={done}
        theory={<p>每道题对应前面的一课。答错的题，回到那一课把任务再做一遍，比看答案更管用。题目可以反复做，点右上角“重做本课”清空。</p>} />}
      finale={finale && (
        <div>
          <p className="text-[12.5px] tracking-[0.12em] text-[#7fe3d4]">九道题都答完了 · 答对 {right} / {QS.length}</p>
          <p className="mt-0.5 text-[18px] leading-snug font-bold">{right === QS.length ? '全对。酶怎样干活、ATP 怎样供能、细胞怎样呼吸，这一章你已经弄懂了。' : right >= 7 ? '掌握得不错。答错的题回到对应那一课再看看。' : '有几处还不稳。把答错的题对应的那一课再做一遍。'}</p>
        </div>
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
        <LabButton onClick={() => goLesson(q.lesson)} disabled={mine === null || mine === q.answer}>回第 {q.lesson} 课</LabButton>
      </>}
      extras={null}
    />
  )
}
