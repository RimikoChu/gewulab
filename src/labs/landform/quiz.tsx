// 地表形态的塑造 · 随堂检测：九道选择题，每题对应前面的一课。答完立刻看对错和讲解。背景是从雪山到海口的整条河。
import { useState } from 'react'
import { ArrowLeft, ArrowRight, Check, X } from 'lucide-react'
import { Glass, LabButton, LabShell, LessonBlock, type Task } from '@/components/lab/lab-shell'
import { cn } from '@/lib/utils'
import { LESSONS, goLesson } from './lessons'
import { voiced } from '@/lab-kit/narration'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import Spot from './stage'
import { MAX_SLOPE, RISE, minLength } from './physics'

interface Q { lesson: string; q: string; options: string[]; answer: number; why: string }
const QS: Q[] = [
  { lesson: '1', q: '一座山正在以每年几毫米的速率抬升，它的高度却多年没有变化。最合理的解释是', options: ['内力作用已经停止', '外力侵蚀的速率和抬升的速率大致相等', '外力作用不影响山的高度', '这座山没有岩石'], answer: 1, why: '内力和外力同时在起作用。抬升多少就被削去多少，高度就不变。' },
  { lesson: '2', q: '岩石圈的物质循环中，能直接形成岩浆岩的是', options: ['沉积岩', '变质岩', '岩浆', '三类岩石都可以'], answer: 2, why: '指向岩浆岩的箭头只有一条：岩浆冷却凝固。别的岩石要先重熔成岩浆。' },
  { lesson: '2', q: '一块岩石有明显的层理，里面有贝壳化石。它最可能是', options: ['花岗岩', '玄武岩', '石灰岩', '大理岩'], answer: 2, why: '层理和化石是沉积岩的特征。花岗岩、玄武岩是岩浆岩，大理岩是变质岩。' },
  { lesson: '3', q: '一片被剥平的地面上，沿一条直线出露的岩层由老到新编号为 1–5，依次是 3、2、1、2、3。这里的地质构造和它适合做的事是', options: ['向斜，找地下水', '背斜，打隧道', '向斜，打隧道', '断层，修水库'], answer: 1, why: '中间老、两翼新是背斜。背斜岩层拱起，水往两边渗走，适合打隧道。' },
  { lesson: '4', q: '华山高耸陡峭，北面是平坦的渭河平原。两者的关系是', options: ['华山是背斜，渭河平原是向斜', '华山是火山，渭河平原是熔岩台地', '华山是断层一侧上升的岩块，渭河平原是下降的岩块', '都是河流堆积而成'], answer: 2, why: '断层两侧的岩块错开：上升的成为块状山，下降的成为谷地。' },
  { lesson: '5', q: '在河流的一个弯道处，下列说法正确的是', options: ['凹岸流速慢，泥沙堆积', '凸岸流速快，河岸后退', '凹岸流速快、水深，适合建码头', '两岸的侵蚀和堆积相同'], answer: 2, why: '水冲向凹岸，凹岸侵蚀、水深；凸岸水慢，泥沙堆积、水浅。' },
  { lesson: '6', q: '从冲积扇的扇顶走到扇缘，地面沉积物的变化是', options: ['越来越粗', '越来越细', '没有变化', '大小混杂'], answer: 1, why: '出了山口，流速越来越小，先放下大的，再放下小的。' },
  { lesson: '7', q: `一条山区公路要爬升 ${RISE} m，要求坡度不超过 ${MAX_SLOPE * 100}%。这条路的水平长度至少是`, options: ['3 km', '4.8 km', `${minLength(RISE, MAX_SLOPE) / 1000} km`, '48 km'], answer: 2, why: `水平长度 = 高差 ÷ 坡度 = ${RISE} ÷ ${MAX_SLOPE} = ${minLength(RISE, MAX_SLOPE)} m。` },
  { lesson: '6', q: '上游修建大型水库以后，河口三角洲的海岸开始后退。主要原因是', options: ['海平面突然大幅下降', '水库拦住了泥沙，到达河口的泥沙减少', '水库使下游流速增大，把三角洲冲走', '三角洲的岩层发生了褶皱'], answer: 1, why: '三角洲靠泥沙堆积长大。来沙少了，堆积赶不上海浪的侵蚀，海岸就后退。' },
]
const TASKS: Task[] = [{ id: 'all', text: '做完九道题', note: '全部答过了' }, { id: 'pass', text: '答对七道以上', note: '掌握得不错' }]
const KEY = 'gewu:landform:q'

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
    <LabShell autoStep={() => { if (mine === null) choose(q.answer); else if (i < QS.length - 1) setI(i + 1); return true }} title="地表形态的塑造" lessons={LESSONS} current="q" narration={voiced(NARRATION['q'], VOICE)} onLesson={goLesson} onReset={resetAll} hint={hint} actionsLabel={`第 ${i + 1} / ${QS.length} 题`}
      stage={<Spot at="quiz" labels={[]} look={{ all: { w: [1, 0, 16, 1], ws: [0, 1, 0, 0], p: [0, 0, 0, 0.5] } }} />}
      lesson={<LessonBlock no="随堂检测" title="随堂检测" concept="九道题，看看都弄懂了没有" tasks={TASKS} done={done}
        theory={<p>每道题对应前面的一课。答错的题，回到那一课把任务再做一遍，比看答案更管用。题目可以反复做，点右上角“重做本课”清空。</p>} />}
      finale={finale && (
        <Glass className="w-[min(92vw,400px)] px-6 py-5 text-center">
          <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">九道题都答完了</p>
          <p className="mt-2 text-[44px] leading-none font-bold tabular-nums">{right}<span className="text-[20px] font-medium text-white/55"> / {QS.length}</span></p>
          <p className="mt-3 text-[14px] leading-relaxed text-white/75">{right === QS.length ? '全对。地表形态是怎样来的，你已经弄清楚了。' : right >= 7 ? '掌握得不错。答错的题回到对应那一课再看看。' : '有几处还不稳。把答错的题对应的那一课再做一遍。'}</p>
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
