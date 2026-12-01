// 三角函数 · 第 7 课 给潮水配一个函数（三角函数的应用：由数据定 A、ω、φ、b，再用模型解决问题）
import { useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import Scene7, { type Spot7 } from './scene7'
import { useArrows, useMotion } from './hooks'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { clock, CLEAR, DRAFT, fitTide, HIGHS, hm, LOWS, NEED, num, portSpans, tide, tideObserved } from './physics'
import { Big, F } from './ui'

const TASKS: Task[] = [
  { id: 'rec', text: '记录一天的潮位', note: '屏上打出了 0–24 时的点：一天涨落两次' },
  { id: 'hl', text: '量高潮和低潮', note: '5.80 m、2.20 m：A = 1.8，b = 4.0' },
  { id: 'per', text: '量相邻两次高潮的间隔', note: '4:08 到 16:32，12.4 h：ω = 2π ÷ 12.4 = 5π/31 ≈ 0.507' },
  { id: 'ph', text: '量第一次高潮的时刻', note: '4:08：φ = π/2 − ω × 4.133 = −π/6' },
  { id: 'port', text: '货轮吃水 3.4 m，船底留 1.5 m：画 4.9 m 的线', note: '2:04–6:12 和 14:28–18:36 可以进港' },
]
type Meas = 'hl' | 'per' | 'ph'
const MEAS: { value: Meas; label: string }[] = [{ value: 'hl', label: '高潮和低潮' }, { value: 'per', label: '两次高潮的间隔' }, { value: 'ph', label: '高潮的时刻' }]
const DAY = 12          // 记录一天用 12 s

export default function Lesson7() {
  const [what, setWhat] = useState<Meas>('hl')
  const [done, setDone] = useState<Meas[]>([])
  const [line, setLine] = useState(false)
  const [cursor, setCursor] = useState<number | null>(null)
  const tp = useMotion(0), sail = useMotion(0)
  const T = useTasks('gewu:trig:7', TASKS)
  const spans = portSpans(), recorded = tp.v >= 24 - 1e-6
  const has = (m: Meas) => done.includes(m)

  const record = () => { if (tp.busy || recorded) return; setCursor(null); tp.go(24, 24 / DAY, () => T.check(id => id === 'rec')) }
  const measure = () => { if (!recorded || has(what)) return; const n = [...done, what]; setDone(n); T.check(id => n.includes(id as Meas)) }
  const draw = () => {
    if (line || !recorded || done.length < 3) return
    setLine(true); setCursor(null)
    sail.jump(0); sail.go(1, 1 / 5, () => T.check(id => id === 'port'))
  }
  const resetAll = () => { tp.jump(0); sail.jump(0); setWhat('hl'); setDone([]); setLine(false); setCursor(null); T.reset() }
  useArrows(d => { if (!recorded || sail.busy) return; setCursor(c => Math.max(0, Math.min(24, Math.round((c ?? 12) + d)))) }, ['ArrowRight', 'ArrowLeft'])

  const task = T.current
  const wantWhat: Meas = (['hl', 'per', 'ph'] as Meas[]).find(m => !has(m)) ?? what
  const { hint, next }: { hint: string; next: 'rec' | 'what' | 'meas' | 'line' | null } = (() => {
    if (!task) return { hint: '量出高低、间隔和时刻，函数就定了；再用它算出能进港的时间。', next: null }
    if (tp.busy) return { hint: '浮子跟着水面升降，屏上每小时打一个点…', next: null }
    if (sail.busy) return { hint: '水深够了，货轮开进航道…', next: null }
    if (!recorded) return { hint: '按“记录一天”：从 0 时到 24 时，看验潮井里的水面', next: 'rec' }
    if (task.id === 'port') return { hint: '按“画 4.9 m 的线”：吃水 3.4 m，再留 1.5 m', next: 'line' }
    if (what !== wantWhat) return { hint: `在“量什么”里选“${MEAS.find(m => m.value === wantWhat)!.label}”`, next: 'what' }
    return { hint: wantWhat === 'hl' ? '按“量一量”：一天里最高和最低的水深' : wantWhat === 'per' ? '按“量一量”：相邻两次高潮隔了多久' : '按“量一量”：第一次高潮在几点几分', next: 'meas' }
  })()

  const f = fitTide(5.8, 2.2, HIGHS[0], HIGHS[1])
  const t = sail.busy || line ? spans[0][0] + (spans[0][1] - spans[0][0]) * sail.v : cursor ?? tp.v
  const level = tideObserved(t)
  const spot: Spot7 = line ? 'harbor' : tp.busy || !recorded ? 'station' : 'stationScreen'
  return (
    <LabShell title="三角函数" lessons={LESSONS} current="7" narration={voiced(NARRATION['7'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="潮位站"
      stage={<Scene7 tp={tp.v} hl={has('hl')} per={has('per')} ph={has('ph')} line={line} cursor={cursor} level={level} ship={sail.v} spot={spot} />}
      lesson={<LessonBlock no="7" title="给潮水配一个函数" concept="量出高低、间隔和时刻，函数就定了" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>一天涨落两次的潮叫半日潮，两次高潮大约隔 12 h 25 min（这里取 12.4 h）。用 <F>h = A sin(ωt + φ) + b</F> 来描述它：</p>
          <ul className="mt-2 space-y-1">
            <li><F>A = (最大值 − 最小值) / 2</F>，<F>b = (最大值 + 最小值) / 2</F></li>
            <li><F>ω = 2π / T</F>，T 是相邻两次高潮的间隔</li>
            <li>高潮时 <F>ωt + φ = π/2</F>，由第一次高潮的时刻定出 <F>φ</F></li>
          </ul>
          <p className="mt-2">有了模型，“水深不低于 4.9 m”就是解不等式 <F>1.8 sin(5πt/31 − π/6) + 4.0 ≥ 4.9</F>，即 <F>sin(5πt/31 − π/6) ≥ ½</F>。</p>
          <p className="mt-2 text-white/70">屏上的点是这一天的记录；真实的潮位不是一条纯正弦，模型只是近似。</p>
        </>} />}
      finale={T.finale && (
        <Glass className="px-5 py-4">
          <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">函数配出来了</p>
          <p className="mt-1.5 text-[17px] leading-snug font-bold">高潮 5.80 m、低潮 2.20 m、两次高潮隔 12.4 h、第一次高潮在 4:08，四个数定出 h = 1.8 sin(5πt/31 − π/6) + 4.0。货轮今天能在 2:04–6:12、14:28–18:36 进港。</p>
        </Glass>
      )}
      panel={
        <Glass className="px-4 py-4">
          <Big cap={`${clock(t)} 的水深`} value={level.toFixed(2)} unit="m" color="#9fe3f0" />
          <div className="mt-4 grid grid-cols-2 gap-2">
            <ParamTile symbol="A" value={has('hl') ? num(f.A, 1, false) : '—'} unit="m · (5.80 − 2.20) ÷ 2" />
            <ParamTile symbol="b" value={has('hl') ? num(f.b, 1, false) : '—'} unit="m · (5.80 + 2.20) ÷ 2" />
            <ParamTile symbol="T" value={has('per') ? num(f.T, 1, false) : '—'} unit={has('per') ? `h · ${clock(HIGHS[0])} → ${clock(HIGHS[1])}` : 'h · 两次高潮的间隔'} />
            <ParamTile symbol="ω = 2π/T" value={has('per') ? '5π/31' : '—'} unit={has('per') ? `≈ ${f.w.toFixed(3)} rad/h` : 'rad/h'} />
            <ParamTile symbol="φ" value={has('ph') ? '−π/6' : '—'} unit={has('ph') ? `高潮 ${clock(HIGHS[0])}：π/2 − ω × 4.133` : '由高潮的时刻定'} />
            <ParamTile symbol="低潮" value={has('hl') ? clock(LOWS[0]) : '—'} unit={has('hl') ? `和 ${clock(LOWS[1])} · 2.20 m` : '时刻'} />
          </div>
          {done.length === 3 && <p className="row-in mt-3 text-center font-formula text-[17px] italic">h = 1.8 sin(5πt/31 − π/6) + 4.0</p>}
          {line && <div className="row-in mt-3 rounded-xl bg-white/8 px-3 py-2.5 text-[14px] leading-relaxed">
            <p>需要水深 ≥ {DRAFT} + {CLEAR} = {NEED} m</p>
            {spans.map(([a, b], i) => <p key={i} className="font-semibold text-[#ffe9a8]">{clock(a)}–{clock(b)}（{hm(b - a)}）</p>)}
          </div>}
          {recorded && !line && <p className="mt-3 text-[13px] text-white/55">按键盘 ←→ 拖动时间线，读任意时刻的水深。</p>}
        </Glass>
      }
      actions={<>
        <LabButton primary={next === 'rec'} pulse={next === 'rec'} onClick={record} disabled={tp.busy || recorded}>记录一天</LabButton>
        <LabButton primary={next === 'meas'} pulse={next === 'meas'} onClick={measure} disabled={!recorded || has(what)}>量一量</LabButton>
        <LabButton primary={next === 'line'} pulse={next === 'line'} onClick={draw} disabled={line || done.length < 3 || sail.busy}>画 4.9 m 的线</LabButton>
      </>}
      extras={
        <Control label="量什么">
          <Segmented label="量什么" pulse={next === 'what'} want={wantWhat} value={what} disabled={!recorded} onChange={v => setWhat(v as Meas)} options={MEAS} />
        </Control>
      }
    />
  )
}
