// 牛顿运动定律 · 随堂检测：九道选择题，每题对应前面的一课。答完立刻看对错和讲解。题目里的数都从计算核心取。
// 背景：分拣中心的全景，近处主分拣线的皮带上排着几只包裹。
import { useState } from 'react'
import { ArrowLeft, ArrowRight, Check, X } from 'lucide-react'
import { Glass, LabButton, LabShell, LessonBlock, type Task } from '@/components/lab/lab-shell'
import { cn } from '@/lib/utils'
import { voiced } from '@/lab-kit/narration'
import { Carton } from './gear'
import { BELTP } from './layout'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { G, LIFT, PULL, ROBOT, TRACK, TRAIN, accelFromScale, pullRun, robotTrip, trainRun } from './physics'
import { Finale, num } from './views'
import { VOICE } from './voice'
import { Place } from './world'

interface Q { lesson: string; q: string; options: string[]; answer: number; why: string }
const TR = robotTrip(), B = trainRun(false, 0), N440 = 440
const QS: Q[] = [
  { lesson: '1', q: `探究加速度和力的关系时，得到的 a–F 图线是一条直线，但和横轴交在 F = ${TRACK.f} N 处。最可能的原因是`, options: ['小车质量太大', '没有补偿阻力', '光电门装得太远', '拉力太大'], answer: 1, why: `拉力要先克服 ${TRACK.f} N 的阻力，合力才大于零，所以图线右移、和横轴交在阻力的大小。实验前把轨道一端垫高、补偿阻力，图线就过原点。` },
  { lesson: '2', q: `拉力保持 ${PULL} N，小车总质量从 20 kg 加到 80 kg，加速度从 ${num(pullRun(PULL, 20, true).a)} m/s² 变成`, options: ['4.00 m/s²', '0.50 m/s²', `${num(pullRun(PULL, 80, true).a)} m/s²`, '不变'], answer: 2, why: `力一定时 a 跟 m 成反比：质量变成 4 倍，加速度变成四分之一，${num(pullRun(PULL, 80, true).a)} m/s²。不是每加一些质量就减去一个定值。` },
  { lesson: '3', q: `搬运机器人以 ${num(TR[1].v1, 0)} m/s 匀速行驶时突然断电，阻力不变。断电的这一瞬间`, options: ['速度立刻变为零', '加速度为零', `速度还是 ${num(TR[1].v1, 0)} m/s，加速度立刻变为向后`, '速度和加速度都慢慢变化'], answer: 2, why: `合力一变，加速度立刻变：断电时合力变成向后的 ${ROBOT.f} N，a = ${num(TR[2].a)} m/s²。速度要靠加速度慢慢改变，不能突变。` },
  { lesson: '4', q: `牵引车（${TRAIN.tug} kg）拉着 A、B 两节挂车（各 ${TRAIN.A} kg），驱动力 ${TRAIN.F} N，不计阻力。牵引车和 A 车之间挂钩的拉力是`, options: [`${TRAIN.F} N`, `${num(B.T1, 0)} N`, `${num(B.T2, 0)} N`, '600 N'], answer: 1, why: `整体：a = ${TRAIN.F} ÷ ${B.sum} = ${num(B.a)} m/s²。隔离挂钩后面的 A、B：T = (${TRAIN.A} + ${TRAIN.B}) × ${num(B.a)} = ${num(B.T1, 0)} N。挂钩只拉它后面的车。` },
  { lesson: '4', q: '牵引车拉着挂车加速前进时，车拉挂车的力和挂车拉车的力相比', options: ['车拉挂车的力大', '挂车拉车的力大', '一样大', '匀速时才一样大'], answer: 2, why: '这两个力是作用力和反作用力，总是大小相等、方向相反，跟运动状态无关。挂车能加速，是因为它受到的拉力大于它受到的阻力，不是因为车拉它的力更大。' },
  { lesson: '5', q: '2 kg 和 10 kg 的两只包裹从同一条滑槽顶端由静止滑下，和槽的摩擦因数相同。到底时', options: ['10 kg 的快', '2 kg 的快', '一样快', '无法比较'], answer: 2, why: '沿斜面 mg sinθ − μmg cosθ = ma，m 约掉了：a = g(sinθ − μcosθ)，跟质量无关。重的包裹受的力大，可它也更难加速。' },
  { lesson: '6', q: '货梯向上运动、快到站时减速。轿厢里的纸箱处于', options: ['超重', '失重', '既不超重也不失重', '完全失重'], answer: 1, why: '向上减速，加速度向下，秤的示数小于重力，是失重。判断超重失重看加速度的方向，不看速度的方向。' },
  { lesson: '7', q: '包裹被轻轻放上匀速运行的水平皮带，在它的速度达到带速之前，受到的摩擦力', options: ['向后，阻碍它运动', '向前，使它加速', '为零', '是静摩擦力，方向向后'], answer: 1, why: '包裹比皮带慢，相对皮带向后滑，滑动摩擦力的方向跟相对运动方向相反，所以向前，是动力。摩擦力不一定阻碍物体的运动。' },
  { lesson: '6', q: `${LIFT.m} kg 的纸箱放在货梯里的秤上，秤的示数是 ${N440} N（g 取 ${G} m/s²）。货梯可能在`, options: ['加速上升', '匀速下降', '减速下降', '加速下降'], answer: 3, why: `a = (${N440} − ${num(LIFT.m * G, 0)}) ÷ ${LIFT.m} = ${num(accelFromScale(N440, LIFT.m), 1)} m/s²，负号表示加速度向下。加速度向下有两种运动：加速下降或减速上升。选项里只有加速下降。` },
]
const TASKS: Task[] = [{ id: 'all', text: '做完九道题', note: '全部答过了' }, { id: 'pass', text: '答对七道以上', note: '掌握得不错' }]
const KEY = 'gewu:newton:q'

/** 近处主分拣线皮带上排着的几只包裹 */
function Parcels() {
  return <group position={[BELTP.x0, BELTP.top, BELTP.z]}>
    {[[0.6, [0.42, 0.28, 0.34], 0], [1.7, [0.5, 0.36, 0.4], 1], [2.9, [0.36, 0.22, 0.3], 2], [4.1, [0.46, 0.3, 0.36], 3]].map(([x, s, k], i) =>
      <group key={i} position={[x as number, 0.004, 0]} rotation-y={i * 0.3 - 0.4}><Carton size={s as [number, number, number]} seed={k as number} /></group>)}
  </group>
}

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
    <LabShell autoStep={() => { if (mine === null) choose(q.answer); else if (i < QS.length - 1) setI(i + 1); return true }} title="牛顿运动定律" lessons={LESSONS} current="q" narration={voiced(NARRATION['q'], VOICE)} onLesson={goLesson} onReset={resetAll} hint={hint} actionsLabel={`第 ${i + 1} / ${QS.length} 题`}
      stage={<Place at="q" labels={[]}><Parcels /></Place>}
      lesson={<LessonBlock no="随堂检测" title="随堂检测" concept="九道题，看看都弄懂了没有" tasks={TASKS} done={done}
        theory={<p>每道题对应前面的一课。答错的题，回到那一课把任务再做一遍，比看答案更管用。题目可以反复做，点右上角“重做本课”清空。</p>} />}
      finale={finale && <Finale kicker="九道题都答完了" title={`答对 ${right} / ${QS.length}`} more={right === QS.length ? '全对。牛顿运动定律你已经弄懂了。' : right >= 7 ? '掌握得不错。答错的题回到对应那一课再看看。' : '有几处还不稳。把答错的题对应的那一课再做一遍。'} />}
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
