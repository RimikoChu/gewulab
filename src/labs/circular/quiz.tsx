// 圆周运动 · 随堂检测：九道选择题，每题对应前面的一课。答完立刻看对错和讲解。背景是整座赛车场的全景。
import { useState } from 'react'
import { ArrowLeft, ArrowRight, Check, X } from 'lucide-react'
import { Glass, LabButton, LabShell, LessonBlock, type Task } from '@/components/lab/lab-shell'
import { voiced } from '@/lab-kit/narration'
import { cn } from '@/lib/utils'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { G } from './physics'
import { Car } from './car'
import { RING } from './site'
import { VOICE } from './voice'
import { Place } from './world'

interface Q { lesson: string; q: string; options: string[]; answer: number; why: string }
const QS: Q[] = [
  { lesson: '1', q: '同一只车轮匀速转动，轮上离轴 0.30 m 和 0.15 m 的两个点，相同的是：', options: ['线速度的大小', '角速度', '向心加速度的大小', '相同时间里走过的弧长'], answer: 1, why: '同一个轮上的各点一起转，相同时间里转过的角度相同，所以角速度（还有周期、转速）相同。由 v = ωr，离轴远的点线速度大，走过的弧长也长。' },
  { lesson: '1', q: '链条连着的两只链轮，半径之比是 1 : 3。它们的角速度之比是：', options: ['1 : 3', '3 : 1', '1 : 1', '9 : 1'], answer: 1, why: '链条不打滑，两只链轮边缘的线速度相等。由 ω = v ÷ r，线速度一定时角速度和半径成反比，所以小链轮与大链轮的角速度之比是 3 : 1。' },
  { lesson: '2', q: '关于向心加速度 a = v²/r 和 a = ω²r，下面说法正确的是：', options: ['a 一定和 r 成反比', 'a 一定和 r 成正比', 'v 一定时 a 和 r 成反比，ω 一定时 a 和 r 成正比', 'a 和 r 没有关系'], answer: 2, why: '说谁和谁成比例，要先看哪个量不变。线速度不变时，半径越大加速度越小；角速度不变时，半径越大加速度越大。两个式子并不矛盾。' },
  { lesson: '3', q: '用向心力演示器做实验：两边小球的质量相同、离轴一样远，左边的角速度是右边的 2 倍。左右标尺露出的格数之比是：', options: ['2 : 1', '1 : 2', '4 : 1', '1 : 4'], answer: 2, why: '由 F = mω²r，质量和半径相同时，向心力和角速度的平方成正比。角速度 2 倍，向心力就是 4 倍。' },
  { lesson: '4', q: '汽车在水平路面上转弯，提供向心力的是：', options: ['重力', '支持力', '牵引力', '路面对轮胎的静摩擦力'], answer: 3, why: '水平路面上，重力和支持力都在竖直方向，互相抵消。指向弯道圆心的力只有路面对轮胎的侧向静摩擦力。向心力不是另外多出来的一个力，它是按效果起的名字。' },
  { lesson: '4', q: '汽车转弯时速度太快，冲出了弯道。正确的解释是：', options: ['汽车受到了离心力的作用', '汽车受到的合力突然消失了', '路面能提供的最大静摩擦力，小于这个速度下需要的向心力', '汽车的惯性变大了'], answer: 2, why: '需要的向心力是 mv²/r，速度越大需要得越多。路面给不了那么大的摩擦力，合力不足以把车拉在圆上，车就逐渐远离圆心，这就是离心运动。并没有一个“离心力”在往外推它。' },
  { lesson: '5', q: '倾斜弯道按 20 m/s 设计（这个速度下车不需要侧向摩擦力）。一辆车以 25 m/s 通过时，轮胎受到的侧向摩擦力：', options: ['沿坡面向上', '沿坡面向下', '为零', '竖直向上'], answer: 1, why: '速度比设计速度大，需要的向心力变大，重力和支持力的合力不够，路面还要再给一个指向内侧的力，所以摩擦力沿坡面向下。速度偏小时正好反过来。' },
  { lesson: '6', q: `质量 1200 kg 的汽车，以 10 m/s 的速度通过半径 40 m 的拱桥最高点。它对桥面的压力是（g 取 ${G} m/s²）：`, options: ['11760 N', '14760 N', '8760 N', '3000 N'], answer: 2, why: '在桥顶，mg − N = mv²/r，N = 11760 N − 1200 × 10² ÷ 40 N = 8760 N。由牛顿第三定律，车对桥的压力也是 8760 N，比重力小。如果写成相加，那是凹形路面最低点的情形。' },
  { lesson: '7', q: `赛车在半径 10 m 的竖直环道内侧行驶（环道只能压车，不能拉车）。要通过最高点，速度至少约为（g 取 ${G} m/s²）：`, options: ['0', '7 m/s', '9.9 m/s', '14 m/s'], answer: 2, why: `在最高点 mg + N = mv²/r，轨道的压力 N 不能是负的。N = 0 时速度最小：v = √(gr) = √(${G} × 10) m/s ≈ 9.9 m/s。速度再小，车到不了最高点就离开轨道了。` },
]
const TASKS: Task[] = [{ id: 'all', text: '做完九道题', note: '全部答过了' }, { id: 'pass', text: '答对七道以上', note: '掌握得不错' }]
const KEY = 'gewu:circular:q'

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
    <LabShell autoStep={() => { if (mine === null) choose(q.answer); else if (i < QS.length - 1) setI(i + 1); return true }} title="圆周运动" lessons={LESSONS} current="q" narration={voiced(NARRATION['q'], VOICE)} onLesson={goLesson} onReset={resetAll} hint={hint} actionsLabel={`第 ${i + 1} / ${QS.length} 题`}
      stage={<Place at="over" cur={[]} labels={[]}><group position={[RING.x - 13, 0, RING.z + RING.shift / 2]}><Car /></group></Place>}
      lesson={<LessonBlock no="随堂检测" title="随堂检测" concept="九道题，看看都弄懂了没有" tasks={TASKS} done={done}
        theory={<p>每道题对应前面的一课。答错的题，回到那一课把任务再做一遍，比看答案更管用。题目可以反复做，点右上角“重做本课”清空。</p>} />}
      finale={finale && (
        <Glass className="w-[min(92vw,400px)] px-6 py-5 text-center">
          <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">九道题都答完了</p>
          <p className="mt-2 text-[44px] leading-none font-bold tabular-nums">{right}<span className="text-[20px] font-medium text-white/55"> / {QS.length}</span></p>
          <p className="mt-3 text-[14px] leading-relaxed text-white/75">{right === QS.length ? '全对。圆周运动你已经弄懂了。' : right >= 7 ? '掌握得不错。答错的题回到对应那一课再看看。' : '有几处还不稳。把答错的题对应的那一课再做一遍。'}</p>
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
