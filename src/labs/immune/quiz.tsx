// 免疫调节 · 随堂检测：九道选择题，每题对应前面的一课。答完立刻看对错和讲解。背景是从另一侧看的淋巴结。题目里的数都从计算核心取。
import { useState } from 'react'
import { ArrowLeft, ArrowRight, Check, X } from 'lucide-react'
import { Glass, LabButton, LabShell, LessonBlock, type Task } from '@/components/lab/lab-shell'
import { voiced } from '@/lab-kit/narration'
import { cn } from '@/lib/utils'
import { Cell } from './cells'
import { LINEUP } from './lesson1'
import type { V3 } from './kit'
import { LESSONS, TITLE, goLesson } from './lessons'
import { NARRATION } from './narration'
import { AIDS_LINE, B_DIVISIONS, DAY2, DAYS5, FREE_VIRUS, INFECTED, defense, hiv, humoral, peakIn, shots5, timing } from './physics'
import { VOICE } from './voice'
import { Room, ZN } from './world'

/** 五种免疫细胞放大，排成一道弧：中间的靠前、靠上，两头往后、往下 */
const ARC: V3[] = [[-14.2, -2.2, ZN - 1.5], [-7.4, 1.5, ZN - 0.4], [0, 3.0, ZN], [7.8, 1.5, ZN - 0.4], [14.6, -2.2, ZN - 1.5]]
function QuizCells() {
  return <group>{LINEUP.map((c, i) => <Cell key={c.kind} kind={c.kind} seed={i + 1} still={c.kind === 'dc'} f={() => ({ p: ARC[i], s: c.kind === 'macro' ? 1.35 : 1.6 })} />)}</group>
}

interface Q { lesson: string; q: string; options: string[]; answer: number; why: string }
const D = defense('broken'), H3 = humoral(true), P1 = peakIn(shots5(null), 'A', 0, DAY2), P2 = peakIn(shots5('same'), 'A', DAY2, DAYS5)
const QS: Q[] = [
  { lesson: '1', q: '下面哪一种细胞不是抗原呈递细胞？', options: ['B 细胞', '树突状细胞', '巨噬细胞', '辅助性 T 细胞'], answer: 3, why: 'B 细胞、树突状细胞和巨噬细胞都能摄取、加工处理抗原并呈递给其他免疫细胞。辅助性 T 细胞是接受呈递的一方。' },
  { lesson: '2', q: '皮肤破损后，巨噬细胞吞噬闯进来的病原体，这属于：', options: ['第一道防线，非特异性免疫', '第二道防线，非特异性免疫', '第三道防线，特异性免疫', '第二道防线，特异性免疫'], answer: 1, why: `体液中的杀菌物质和吞噬细胞是第二道防线，不针对某一类特定的病原体。第 2 课里闯进 ${D.entered} 个，它们清掉 ${D.eaten} 个，换成病毒也一样。` },
  { lesson: '3', q: '体液免疫中，能产生并分泌抗体的细胞是：', options: ['B 细胞', '记忆 B 细胞', '浆细胞', '辅助性 T 细胞'], answer: 2, why: `B 细胞活化后分裂、分化，大部分成为浆细胞，由浆细胞产生抗体。第 3 课里分裂 ${B_DIVISIONS} 次得 ${H3.cells} 个，其中 ${H3.plasma} 个是浆细胞。` },
  { lesson: '4', q: '病毒已经进入宿主细胞，能使这个靶细胞裂解的是：', options: ['抗体', '浆细胞', '细胞毒性 T 细胞', '巨噬细胞'], answer: 2, why: `抗体不能进入细胞：第 4 课里它只结合了细胞外的 ${FREE_VIRUS} 个病毒，被感染的 ${INFECTED} 个细胞一个没少。细胞毒性 T 细胞识别并接触、裂解靶细胞。` },
  { lesson: '5', q: '再次接触同种抗原时，免疫应答更快、更强，主要是因为：', options: ['体内还留着上一次的浆细胞', '记忆细胞迅速增殖、分化', '抗原的毒性变弱了', '吞噬细胞变多了'], answer: 1, why: '记忆细胞可以长期存活，再次接触同种抗原时迅速增殖、分化，很快产生大量浆细胞和抗体。' },
  { lesson: '6', q: '接种疫苗能预防传染病，是因为接种后人体内产生了：', options: ['大量的病原体', '相应的抗体和记忆细胞', '大量的吞噬细胞', '溶菌酶'], answer: 1, why: '疫苗相当于抗原，它本身不是抗体。接种后人体产生相应的抗体和记忆细胞，真的病原体来了，应答又快又强。' },
  { lesson: '7', q: '人类免疫缺陷病毒（HIV）主要侵染的是：', options: ['B 细胞', '浆细胞', '辅助性 T 细胞', '红细胞'], answer: 2, why: `HIV 主要侵染辅助性 T 细胞。第 7 课的模型里，它从感染第 1 年的 ${hiv(1).t} 降到第 8 年的 ${hiv(8).t} 个/μL（低于 ${AIDS_LINE} 进入艾滋病期）。` },
  { lesson: '3', q: '如果一个人的辅助性 T 细胞大量减少，他的体液免疫会：', options: ['不受影响，因为抗体是浆细胞产生的', '明显减弱，因为 B 细胞的活化需要辅助性 T 细胞', '增强', '只有细胞免疫受影响'], answer: 1, why: 'B 细胞活化需要两个信号，第二个信号来自辅助性 T 细胞，还需要它分泌的细胞因子。第 3 课里去掉辅助性 T 细胞，B 细胞不能活化，没有抗体。' },
  { lesson: '5', q: `第 0 天注射抗原 A，第 ${DAY2} 天再注射一次。第二次从注射到抗体峰值用了几天，峰值大约是第一次的几倍？`, options: [`${timing(1).peakAfter} 天，约 1 倍`, `${timing(2).peakAfter} 天，约 ${(P2.level / P1.level).toFixed(0)} 倍`, `${timing(1).peakAfter} 天，约 ${(P2.level / P1.level).toFixed(0)} 倍`, `${timing(2).peakAfter} 天，约 1 倍`], answer: 1, why: `第一次：第 ${timing(1).peakAfter} 天到峰值 ${P1.level.toFixed(0)}。第二次：第 ${P2.day.toFixed(0)} 天到峰值约 ${P2.level.toFixed(0)}，只用了 ${timing(2).peakAfter} 天，约 ${(P2.level / P1.level).toFixed(0)} 倍。` },
]
const TASKS: Task[] = [{ id: 'all', text: '做完九道题', note: '全部答过了' }, { id: 'pass', text: '答对七道以上', note: '掌握得不错' }]
const KEY = 'gewu:immune:q'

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
      stage={<Room at="quiz" labels={[]}><QuizCells /></Room>}
      lesson={<LessonBlock no="随堂检测" title="随堂检测" concept="九道题，看看都弄懂了没有" tasks={TASKS} done={done}
        theory={<p>每道题对应前面的一课。答错的题，回到那一课把任务再做一遍，比看答案更管用。题目可以反复做，点右上角“重做本课”清空。</p>} />}
      finale={finale && (
        <Glass className="w-[min(92vw,400px)] px-6 py-5 text-center">
          <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">九道题都答完了</p>
          <p className="mt-2 text-[44px] leading-none font-bold tabular-nums">{right}<span className="text-[20px] font-medium text-white/55"> / {QS.length}</span></p>
          <p className="mt-3 text-[14px] leading-relaxed text-white/75">{right === QS.length ? '全对。从三道防线到疫苗，这一章你已经弄懂了。' : right >= 7 ? '掌握得不错。答错的题回到对应那一课再看看。' : '有几处还不稳。把答错的题对应的那一课再做一遍。'}</p>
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
