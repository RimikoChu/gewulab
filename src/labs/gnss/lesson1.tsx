// 卫星定位 · 第 1 课 用时间量距离：头顶的卫星发一次信号，手机读出发出和收到的时刻，一减乘光速就是距离。
// 换成天边的卫星，再把手机的钟拨快 1 μs、1 ms，看距离差多少；最后点亮卫星导航系统的三个部分。
import { useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import Scene1 from './scene1'
import { useRun } from './anim'
import { LESSONS, goLesson } from './lessons'
import { CLOCK_STEPS, MEO_H, R, SKY, centralAngle, measured, range, slantRange, travelTime, type SkyKey } from './physics'
import { extra, km, ms3, stamp } from './fmt'
import { NARRATION } from './narration'
import { VOICE } from './voice'

const TASKS: Task[] = [
  { id: 'top', text: '让头顶的卫星发一次信号，记下时间差和距离', note: '时间差 71.81 ms，距离 21528 km' },
  { id: 'low', text: '换成天边（仰角接近 0°）的卫星，再记一次', note: '90.60 ms，27162 km：不在头顶就要斜着量，远了五千多公里' },
  { id: 'us', text: '把手机的钟拨快 1 μs，再量头顶的卫星', note: '算出的距离多了 300 m' },
  { id: 'ms', text: '再拨快到 1 ms，量一次', note: '多了 300 km' },
  { id: 'parts', text: '点亮系统的三个部分：卫星、地面站、手机', note: '空间部分、地面控制部分、用户部分' },
]
type Row = { sky: SkyKey; clock: number }
const CLOCK_NAME = ['准的', '快 1 μs', '快 1 ms']
const WANT: Record<string, Row> = { top: { sky: 'top', clock: 0 }, low: { sky: 'low', clock: 0 }, us: { sky: 'top', clock: 1 }, ms: { sky: 'top', clock: 2 } }

export default function Lesson1() {
  const [sky, setSky] = useState<SkyKey>('top')
  const [clock, setClock] = useState(0)
  const [shot, setShot] = useState<Row | null>(null)
  const [rows, setRows] = useState<Row[]>([])
  const [parts, setParts] = useState(0)
  const run = useRun()
  const T = useTasks('gewu:gnss:1', TASKS)

  const d = slantRange(MEO_H, SKY[sky].elev), bias = CLOCK_STEPS[clock]
  const dt = travelTime(d) + bias, dm = measured(d, bias)
  const sent = !!shot && shot.sky === sky && shot.clock === clock && run.done
  const flying = run.busy
  const dup = rows.some(r => r.sky === sky && r.clock === clock)
  const send = () => { if (run.busy) return; setShot({ sky, clock }); run.run(2.2 * d / MEO_H) }
  const record = () => { if (!sent || dup) return; const n = [...rows, { sky, clock }]; setRows(n); T.check(id => id !== 'parts' && n.some(r => r.sky === WANT[id].sky && r.clock === WANT[id].clock)) }
  const lightNext = () => { const n = Math.min(3, parts + 1); setParts(n); if (n === 3) T.check(id => id === 'parts') }
  const switchSky = (k: SkyKey) => { setSky(k); setShot(null); run.reset() }
  const turnClock = () => { setClock(c => (c + 1) % 3); setShot(null); run.reset() }
  const resetAll = () => { setSky('top'); setClock(0); setShot(null); setRows([]); setParts(0); run.reset(); T.reset() }

  const task = T.current, want = task && task.id !== 'parts' ? WANT[task.id] : null
  const { hint, next }: { hint: string; next: 'sky' | 'clock' | 'send' | 'record' | 'part' | null } = (() => {
    if (!task) return { hint: '都做完了。光 1 μs 走 300 m：钟差一点点，距离就差很多。', next: null }
    if (task.id === 'parts') return { hint: '点亮系统的三个部分：卫星、地面站、手机', next: 'part' }
    if (want && sky !== want.sky) return { hint: want.sky === 'low' ? '换成天边的那颗卫星' : '换回头顶的那颗卫星', next: 'sky' }
    if (want && clock !== want.clock) return want.clock === 0 ? { hint: '把手机的钟拨回准的', next: 'clock' } : want.clock === 1 ? { hint: '把手机的钟拨快 1 μs', next: 'clock' } : { hint: '再把钟拨快到 1 ms', next: 'clock' }
    if (flying) return { hint: '信号在路上…', next: null }
    if (!sent) return { hint: '让卫星发一次信号', next: 'send' }
    return { hint: '读出时间差和距离，记下来', next: 'record' }
  })()

  const screen = {
    title: '测距',
    rows: [
      { k: '卫星发出的时刻', v: stamp(0) },
      { k: '手机收到的时刻', v: sent ? stamp(dt) : flying ? '……' : '—', hi: sent },
      { k: '时间差', v: sent ? `${ms3(dt)} ms` : '—', hi: sent },
      { k: '距离 = 光速 × 时间差', v: sent ? `${km(dm)} km` : '—', red: sent && clock > 0 },
    ],
    foot: clock > 0 ? `手机的钟${CLOCK_NAME[clock]}` : undefined,
  }
  const gam = centralAngle(MEO_H, SKY[sky].elev)
  return (
    <LabShell narration={voiced(NARRATION['1'], VOICE)} title="卫星定位" lessons={LESSONS} current="1" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="信号"
      stage={<Scene1 sky={sky} p={run.p} flying={flying} arrived={sent} screen={screen} ms={ms3(travelTime(d) * run.p)} parts={parts} delta={clock > 0 ? extra(range(bias)) : null} zoom={[stamp(0), sent ? stamp(dt) : '—', sent ? `${ms3(dt)} ms` : '—']} />}
      lesson={<LessonBlock no="1" title="用时间量距离" concept="距离 = 光速 × 信号在路上的时间" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>卫星信号是电磁波，在真空中以光速传播，c = 3.00 × 10⁸ m/s。匀速运动 x = vt，所以距离 d = c·Δt。</p>
          <p className="mt-2">卫星在信号里写明“我在这一刻发出”，手机看自己的钟“我在这一刻收到”，两个时刻一减就是 Δt。</p>
          <p className="mt-2">光速很大：1 ms（毫秒）走 300 km，1 μs（微秒，千分之一毫秒）走 300 m，1 ns（纳秒，千分之一微秒）走 0.30 m。时间要量得极准，距离才准。</p>
          <p className="mt-2"><b className="text-white">卫星导航系统</b>由三部分组成：空间部分（卫星）、地面控制部分（地面站）、用户部分（手机等接收机）。我国自己的系统叫北斗。</p>
          <p className="mt-3 text-[13.5px] text-white/65">画面里卫星的高度压缩了，信号也放慢了，都是示意；屏上的时刻和距离是按真实的数算的。</p>
        </>} />}
      finale={T.finale && (
        <Glass className="px-6 py-5">
          <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">四组数都记下了</p>
          <p className="mt-2 text-[21px] leading-snug font-bold">定位用的距离是用时间量出来的：d = c·Δt</p>
          <p className="mt-2 text-[14px] leading-relaxed text-white/70">光 1 μs 走 300 m，钟差一点点，距离就差很多；要定位到米，时间得准到几纳秒。</p>
        </Glass>
      )}
      panel={
        <Glass className="px-4 py-4">
          <div className="text-center">
            <div className="font-formula text-[18px] italic text-white/65">d = c · Δt</div>
            <div className="mt-1 text-[44px] leading-none font-bold tracking-tight tabular-nums">{sent ? km(dm) : '—'}<span className="ml-1 text-[15px] font-medium text-white/55">km</span></div>
            {sent && clock > 0 && <p className="mt-1.5 text-[13.5px] text-[#ffb4a8]">比真实的 {km(d)} km 多了 {extra(range(bias)).slice(1)}</p>}
          </div>
          <h2 className="mt-5 text-[12.5px] text-white/55">关键参数</h2>
          <div className="mt-2 grid grid-cols-3 gap-2">
            <ParamTile symbol="Δt" value={sent ? ms3(dt) : '—'} unit="ms · 时间差" />
            <ParamTile symbol="c" value="3.00" unit="×10⁸ m/s" />
            <ParamTile symbol="δ" value={['0', '1 μs', '1 ms'][clock]} unit="手机的钟快了" />
          </div>
          {/* 太空侧视小图：地心、手机、卫星的三角形 */}
          <div className="mt-4 rounded-xl bg-white/6 px-3 py-2">
            <div className="text-[12.5px] text-white/55">从太空侧面看（示意）</div>
            <svg viewBox="-60 -64 120 76" className="mt-1 h-[118px] w-full">
              {(() => {
                const s = 16 / R, r = (R + MEO_H) * s, a = (90 - gam) * Math.PI / 180, sx = r * Math.cos(a), sy = -r * Math.sin(a), px = 0, py = -16
                return <>
                  <circle cx={0} cy={0} r={16} fill="#2e5d8f" stroke="#7fb3e6" strokeWidth={0.6} />
                  <path d={`M ${-r} 0 A ${r} ${r} 0 0 1 ${r} 0`} fill="none" stroke="rgba(255,255,255,0.25)" strokeDasharray="2 2" strokeWidth={0.5} />
                  <line x1={0} y1={0} x2={sx} y2={sy} stroke="rgba(255,255,255,0.35)" strokeWidth={0.5} />
                  <line x1={0} y1={0} x2={px} y2={py} stroke="rgba(255,255,255,0.35)" strokeWidth={0.5} />
                  <line x1={px} y1={py} x2={sx} y2={sy} stroke="#ffe9a8" strokeWidth={1.1} />
                  <circle cx={px} cy={py} r={1.6} fill="#7fe3d4" /><circle cx={sx} cy={sy} r={2} fill="#ffd27a" />
                  <text x={sx + (sx > 0 ? -2 : 3)} y={sy - 3} fontSize={6} fill="#ffe9a8" textAnchor={sx > 0 ? 'end' : 'start'}>{km(d, 0)} km</text>
                  <text x={0} y={7} fontSize={5} fill="rgba(255,255,255,0.6)" textAnchor="middle">地心</text>
                </>
              })()}
            </svg>
          </div>
          <div className="mt-4 flex items-baseline justify-between"><h2 className="text-[12.5px] text-white/55">数据表</h2></div>
          {rows.length === 0
            ? <p className="mt-2 rounded-xl bg-white/6 px-3 py-3 text-[13.5px] text-white/55">发一次信号，读出时间差，按“记录”。</p>
            : <table className="mt-1 w-full text-[13.5px] tabular-nums">
                <thead><tr className="text-left text-[12px] text-white/50"><th className="py-1 font-normal">卫星</th><th className="font-normal">钟</th><th className="font-normal">Δt / ms</th><th className="text-right font-normal">距离 / km</th></tr></thead>
                <tbody>{rows.map((r, i) => { const dd = slantRange(MEO_H, SKY[r.sky].elev); return <tr key={i} className="row-in border-t border-white/12"><td className="py-1.5 text-white/80">{SKY[r.sky].name}</td><td className="text-white/80">{CLOCK_NAME[r.clock]}</td><td>{ms3(travelTime(dd) + CLOCK_STEPS[r.clock])}</td><td className="text-right font-semibold text-[#7fe3d4]">{km(measured(dd, CLOCK_STEPS[r.clock]))}</td></tr> })}</tbody>
              </table>}
        </Glass>
      }
      actions={<>
        <LabButton primary pulse={next === 'send' || next === 'part'} onClick={task?.id === 'parts' ? lightNext : send} disabled={task?.id === 'parts' ? parts >= 3 : flying}>{task?.id === 'parts' ? '点亮下一部分' : '发一次信号'}</LabButton>
        <LabButton pulse={next === 'clock'} onClick={turnClock} disabled={flying}>{clock === 0 ? '把钟拨快到 1 μs' : clock === 1 ? '拨快到 1 ms' : '把钟拨回准的'}</LabButton>
        <LabButton pulse={next === 'record'} onClick={record} disabled={!sent || dup}>记录</LabButton>
      </>}
      extras={
        <Control label="卫星">
          <Segmented label="卫星" pulse={next === 'sky'} want={want?.sky ?? null} value={sky} onChange={k => switchSky(k as SkyKey)} disabled={flying} options={(Object.keys(SKY) as SkyKey[]).map(k => ({ value: k, label: SKY[k].name }))} />
        </Control>
      }
    />
  )
}
