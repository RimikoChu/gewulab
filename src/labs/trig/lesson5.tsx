// 三角函数 · 第 5 课 描出正弦曲线（正弦曲线、余弦曲线；五点法；周期、最值；看图解 sin x ≥ ½）
import { useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import Scene5, { type Spot5 } from './scene5'
import { useMotion } from './hooks'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { groundHeight, m2, num, PI, piText, radText, tv, xMinutes, type Fn } from './physics'
import { Big, F } from './ui'

const TASKS: Task[] = [
  { id: 'lap1', text: '记录高度，让轮子转一圈', note: '屏上描出 y = sin x 的一个周期' },
  { id: 'lap2', text: '再转一圈', note: '曲线重复了一遍：周期是 2π（24 分）' },
  { id: 'five', text: '标出五点', note: '(0, 0)、(π/2, 1)、(π, 0)、(3π/2, −1)、(2π, 0)' },
  { id: 'cos', text: '换成记录水平位置，转一圈', note: '余弦曲线：正弦曲线向左平移 π/2' },
  { id: 'line', text: '换回高度，画一条 85 m 的线', note: 'sin x ≥ ½：x 从 π/6 到 5π/6，共 8 分' },
]
const RATE = 2 * PI / 12        // 一圈 12 s
const TWO = 2 * PI

export default function Lesson5() {
  const [fn, setFn] = useState<Fn>('sin')
  const [five, setFive] = useState(false)
  const [line, setLine] = useState(false)
  const xs = useMotion(0), xc = useMotion(0)
  const T = useTasks('gewu:trig:5', TASKS)
  const busy = xs.busy || xc.busy
  const done = fn === 'sin' ? xs.v >= 2 * TWO - 1e-6 : xc.v >= TWO - 1e-6

  const lap = () => {
    if (busy || done) return
    if (fn === 'sin') { const to = Math.min(2 * TWO, Math.round(xs.v / TWO) * TWO + TWO); xs.go(to, RATE, () => T.check(id => (id === 'lap1' && to >= TWO - 1e-6) || (id === 'lap2' && to >= 2 * TWO - 1e-6))) }
    else xc.go(TWO, RATE, () => T.check(id => id === 'cos'))
  }
  const mark = () => { if (five || xs.v < TWO - 1e-6) return; setFive(true); T.check(id => id === 'five') }
  const draw = () => { if (line || fn !== 'sin' || xs.v < TWO - 1e-6) return; setLine(true); T.check(id => id === 'line') }
  const resetAll = () => { xs.jump(0); xc.jump(0); setFn('sin'); setFive(false); setLine(false); T.reset() }

  const task = T.current
  const wantFn: Fn = task?.id === 'cos' ? 'cos' : 'sin'
  const { hint, next }: { hint: string; next: 'fn' | 'lap' | 'five' | 'line' | null } = (() => {
    if (!task) return { hint: '转一圈，曲线重复一次：周期是 2π。', next: null }
    if (busy) return { hint: fn === 'sin' ? '轮子在转：1 号舱有多高，曲线就描到多高…' : '轮子在转：这次记录的是 1 号舱的水平位置…', next: null }
    if (fn !== wantFn) return { hint: `在“记录什么”里选“${wantFn === 'cos' ? '水平位置 cos x' : '高度 sin x'}”`, next: 'fn' }
    if (task.id === 'lap1') return { hint: '按“转一圈”：屏上记录 1 号舱的高度', next: 'lap' }
    if (task.id === 'lap2') return { hint: '再按“转一圈”：看第二圈的曲线', next: 'lap' }
    if (task.id === 'five') return { hint: '按“标出五点”：一个周期里最关键的五个点', next: 'five' }
    if (task.id === 'cos') return { hint: '按“转一圈”：这次记录 1 号舱到竖直基准线的距离', next: 'lap' }
    return { hint: '按“画 85 m 的线”：座舱什么时候高于 85 m？', next: 'line' }
  })()

  const x = fn === 'sin' ? xs.v : xc.v, y = fn === 'sin' ? Math.sin(x) : Math.cos(x)
  const spot: Spot5 = busy || (!five && !(xc.v > 0) && !line) ? 'wheelScreen' : 'screen'
  const xText = Math.abs(x / (PI / 12) - Math.round(x / (PI / 12))) < 1e-6 ? piText(x) : num(x, 2, false)
  return (
    <LabShell title="三角函数" lessons={LESSONS} current="5" narration={voiced(NARRATION['5'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="大轮和记录屏"
      stage={<Scene5 fn={fn} xs={xs.v} xc={xc.v} five={five} line={line} bands={xs.v >= 2 * TWO - 1e-6} spot={spot} />}
      lesson={<LessonBlock no="5" title="描出正弦曲线" concept="转一圈，曲线重复一次" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>座舱转过的角是 <F>x</F>（弧度），它的高度按单位圆就是 <F>sin x</F>。把每个 <F>x</F> 和对应的 <F>sin x</F> 画成点，连起来就是 <F>y = sin x</F> 的图象，叫<b className="text-white">正弦曲线</b>。</p>
          <p className="mt-2">转一圈回到原处，函数值重复出现：<F>sin(x + 2π) = sin x</F>，<b className="text-white">周期</b>是 2π。最大值 1（<F>x = π/2</F>），最小值 −1（<F>x = 3π/2</F>）；在 [0, 2π] 上，[0, π/2] 和 [3π/2, 2π] 递增。</p>
          <p className="mt-2"><b className="text-white">五点法</b>：一个周期里取 (0, 0)、(π/2, 1)、(π, 0)、(3π/2, −1)、(2π, 0) 五个点，就能画出大致的图象。</p>
          <p className="mt-2">记录水平位置得到 <F>y = cos x</F>。因为 <F>cos x = sin(x + π/2)</F>，余弦曲线是正弦曲线向左平移 π/2。</p>
          <p className="mt-2">画一条 <F>y = ½</F> 的线，曲线在线上方的部分就是 <F>sin x ≥ ½</F> 的解：在 [0, 2π] 上是 <F>π/6 ≤ x ≤ 5π/6</F>。</p>
        </>} />}
      finale={T.finale && (
        <Glass className="px-5 py-4">
          <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">两条曲线都描出来了</p>
          <p className="mt-1.5 text-[19px] leading-snug font-bold">座舱转过的角是 x，它的高度就是 sin x。转一圈曲线重复一次，周期是 2π。余弦曲线是正弦曲线向左平移 π/2。</p>
        </Glass>
      )}
      panel={
        <Glass className="px-4 py-4">
          <Big cap={fn === 'sin' ? 'y = sin x' : 'y = cos x'} value={tv(y)} color={fn === 'sin' ? '#7fe6f5' : '#ff9cc8'} />
          <div className="mt-4 grid grid-cols-2 gap-2">
            <ParamTile symbol="x" value={x % TWO === 0 || xText.includes('π') ? xText : radText(x).split(' ≈ ')[0]} unit="rad · 转过的角" />
            <ParamTile symbol="t" value={num(xMinutes(x), 2)} unit="分 · 24 分一圈" />
            <ParamTile symbol="h" value={m2(groundHeight(fn === 'sin' ? x : x, 'big'))} unit="m · 离地高度" />
            <ParamTile symbol="T" value="2π" unit="周期 · 24 分" />
          </div>
          {line && <div className="row-in mt-4 rounded-xl bg-white/8 px-3 py-2.5 text-[14px] leading-relaxed">
            <p><F>sin x ≥ ½</F>：<F>π/6 ≤ x ≤ 5π/6</F></p>
            <p className="text-white/70">占一圈的 1/3：(5π/6 − π/6) ÷ 2π × 24 = 8 分</p>
          </div>}
          {five && !line && <p className="mt-4 text-[13.5px] leading-relaxed text-white/75">最大值 1（110 m）在 x = π/2；最小值 −1（10 m）在 x = 3π/2。</p>}
        </Glass>
      }
      actions={<>
        <LabButton primary={next === 'lap'} pulse={next === 'lap'} onClick={lap} disabled={busy || done}>转一圈</LabButton>
        <LabButton primary={next === 'five'} pulse={next === 'five'} onClick={mark} disabled={busy || five || xs.v < TWO - 1e-6}>标出五点</LabButton>
        <LabButton primary={next === 'line'} pulse={next === 'line'} onClick={draw} disabled={busy || line || fn !== 'sin' || xs.v < TWO - 1e-6}>画 85 m 的线</LabButton>
      </>}
      extras={
        <Control label="记录什么">
          <Segmented label="记录什么" pulse={next === 'fn'} want={wantFn} value={fn} disabled={busy} onChange={v => setFn(v as Fn)} options={[{ value: 'sin', label: '高度 sin x' }, { value: 'cos', label: '水平位置 cos x' }]} />
        </Control>
      }
    />
  )
}
