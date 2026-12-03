// 给地球测年龄 · 随堂检测：九道选择题，每课一道，另加两道综合题。答完立刻看对错和讲解。题目里的数都从计算核心取。
// 背景是从峡谷上空斜看整道岩壁，不加新的器材。
import { useState } from 'react'
import { ArrowLeft, ArrowRight, Check, X } from 'lucide-react'
import { Glass, LabButton, LabShell, LessonBlock, type Task } from '@/components/lab/lab-shell'
import { cn } from '@/lib/utils'
import { voiced } from '@/lab-kit/narration'
import { LESSONS, TITLE, goLesson } from './lessons'
import { NARRATION } from './narration'
import { EVENTS, T_C14, age238, ageFromRemain, clockOfDay, decayCounts, yi } from './physics'
import { VOICE } from './voice'
import { Place } from './world'

interface Q { lesson: string; q: React.ReactNode; options: string[]; answer: number; why: string }
const C = decayCounts(92, 238, 82, 206), A = yi(age238('sand'))
const QS: Q[] = [
  { lesson: '1', q: '一条岩脉切穿了甲层，又被乙层盖住、没有穿进乙层。三者形成的先后是', options: ['岩脉、甲、乙', '甲、岩脉、乙', '甲、乙、岩脉', '乙、岩脉、甲'], answer: 1, why: '岩脉切穿了甲，所以甲先在那里；乙盖住了岩脉，所以乙最后。岩脉在下面露头，不等于它最老。' },
  { lesson: '2', q: '河两岸各有一段岩层，高度相同。能说明它们年代大致相同的证据是', options: ['高度相同', '颜色相同', '含有相同的化石', '厚度相同'], answer: 2, why: '同一高度、同一颜色的岩层不一定是同一年代的。含有相同化石的地层，年代大致相同。' },
  { lesson: '3', q: '关于半衰期，下面的说法哪个对？', options: ['10 个原子核过一个半衰期一定剩 5 个', '把样品加热，半衰期变短', '过两个半衰期，原子核全部衰变完', '它是大量原子核衰变的统计规律，和温度、压强无关'], answer: 3, why: '对少数几个核不能说“一定”。加热、加压都不改变半衰期。过两个半衰期还剩四分之一。' },
  { lesson: '4', q: `一块古木里的碳-14 只剩现代水平的 1/8。碳-14 的半衰期取 ${T_C14} 年，这块木头大约是多少年前的？`, options: ['716 年', `${2 * T_C14} 年`, `${Math.round(ageFromRemain(1 / 8, T_C14))} 年`, `${8 * T_C14} 年`], answer: 2, why: `1/8 是三个二分之一相乘，也就是过了 3 个半衰期：3 × ${T_C14} = ${3 * T_C14} 年。` },
  { lesson: '5', q: '铀-238（电荷数 92）经过一系列衰变成为铅-206（电荷数 82），一共经过', options: [`${C.alpha} 次 α 衰变，${C.beta} 次 β 衰变`, '6 次 α 衰变，8 次 β 衰变', '8 次 α 衰变，10 次 β 衰变', '16 次 α 衰变，6 次 β 衰变'], answer: 0, why: `先由质量数定 α 的次数：(238 − 206) ÷ 4 = ${C.alpha}。${C.alpha} 次 α 使电荷数减到 76，最后是 82，所以 β 有 ${C.beta} 次。` },
  { lesson: '6', q: '一层含化石的砂岩，下面紧贴着一层 3.0 亿年的火山灰，上面盖着一层 2.5 亿年的火山灰。这些化石的年龄', options: ['正好 3.0 亿年', '正好 2.5 亿年', '在 2.5 亿到 3.0 亿年之间', '无法知道任何范围'], answer: 2, why: '砂岩比下面的火山灰新，比上面的火山灰老，被夹在两个数之间。' },
  { lesson: '7', q: '把地球约 46 亿年的历史压成一天（24 小时），恐龙灭绝（约 6600 万年前）大约在', options: ['上午 10 点', '下午 6 点', '晚上 11 点 40 分左右', '最后 1 秒'], answer: 2, why: `24 时 × (1 − 0.66 ÷ 46) ≈ ${clockOfDay(EVENTS.dino.t)}。6600 万年只占 46 亿年的百分之一点四。` },
  { lesson: '4', q: '综合：要测一处遗址里约一万年前的木炭，和一层约三亿年前的火山灰，分别该用', options: ['都用碳十四', '木炭用碳十四，火山灰用铀铅', '木炭用铀铅，火山灰用碳十四', '都用铀铅'], answer: 1, why: '碳十四的半衰期几千年，适合几万年以内、曾经活过的东西。铀的半衰期几亿到几十亿年，适合量古老的岩石。' },
  { lesson: '5', q: `综合：从一层砂岩里挑出一粒磨圆的锆石，铀铅法测得 ${A} 亿年。可以得出`, options: [`这层砂岩是 ${A} 亿年前沉积的`, `这层砂岩沉积的时间不早于 ${A} 亿年前`, `这层砂岩沉积的时间早于 ${A} 亿年前`, '铀铅法测错了'], answer: 1, why: `${A} 亿年是锆石在岩浆里结晶的时间。它先结晶，后来才被冲下来埋进砂里，所以砂岩只会比它年轻。` },
]
const TASKS: Task[] = [{ id: 'all', text: '做完九道题', note: '全部答过了' }, { id: 'pass', text: '答对七道以上', note: '掌握得不错' }]
const KEY = 'gewu:dating:q'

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
      stage={<Place spot="q" labels={[]} />}
      lesson={<LessonBlock no="随堂检测" title="随堂检测" concept="九道题，看看都弄懂了没有" tasks={TASKS} done={done}
        theory={<p>每道题对应前面的一课。答错的题，回到那一课把任务再做一遍，比看答案更管用。题目可以反复做，点右上角“重做本课”清空。</p>} />}
      finale={finale && (
        <Glass className="w-[min(92vw,400px)] px-6 py-5 text-center">
          <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">九道题都答完了</p>
          <p className="mt-2 text-[44px] leading-none font-bold tabular-nums">{right}<span className="text-[20px] font-medium text-white/55"> / {QS.length}</span></p>
          <p className="mt-3 text-[14px] leading-relaxed text-white/75">{right === QS.length ? '全对。怎样给地球测年龄，你已经弄懂了。' : right >= 7 ? '掌握得不错。答错的题回到对应那一课再看看。' : '有几处还不稳。把答错的题对应的那一课再做一遍。'}</p>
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
