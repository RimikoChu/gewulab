// 电动汽车 · 第 7 课 快充和慢充：充电场里把电池从 20% 充到 80%。慢充 20 A 要 6 小时，快充 300 A 只要 24 分钟，
// 但内阻发热按电流的平方涨，电池明显升温；打开液冷把热带走。充电时电池是电解池。
import { useEffect, useMemo, useRef, useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { useSim } from './anim'
import { Chart } from './chart'
import { COL, YARD } from './layout'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { CHARGE, PACK, chargeAh, charging, fx } from './physics'
import { AC, DC, Chargers, Rig7 } from './scene7'
import { VOICE } from './voice'
import { Place } from './world'

type Mode = 'slow' | 'fast'
const C = { slow: charging(CHARGE.slow), fast: charging(CHARGE.fast) }
const dur = (h: number) => h >= 1 ? `${fx(h, h % 1 ? 1 : 0)} h` : `${fx(h * 60)} min`
const TASKS: Task[] = [
  { id: 'slow', text: '用慢充（20 A）从 20% 充到 80%', note: `充 ${fx(chargeAh())} A·h 要 ${dur(C.slow.hours)}；内阻发热 ${fx(C.slow.heat)} W，升温约 ${fx(C.slow.dT, 1)} ℃` },
  { id: 'fast', text: '换成快充（300 A）再充一次', note: `只要 ${dur(C.fast.hours)}；但发热 ${fx(C.fast.heat)} W，不散热会升温约 ${fx(C.fast.dT)} ℃` },
  { id: 'cool', text: '打开液冷，再快充一次', note: `冷却液每秒带走 ${fx(C.fast.heat)} J 的热，电池的温度不再升` },
]
const SEC = 6     // 画面里一次充电走几秒

export default function Lesson7() {
  const [mode, setMode] = useState<Mode>('slow')
  const [cool, setCool] = useState(false)
  const [run, setRun] = useState<{ mode: Mode; cool: boolean } | null>(null), rr = useRef(run); rr.current = run
  const [busy, setBusy] = useState(false), bz = useRef(busy); bz.current = busy
  const T = useTasks('gewu:ev:7', TASKS)
  const sim = useSim(0, (dt, q) => { if (!bz.current) return q; const n = Math.min(1, q + dt / SEC); if (n >= 1) setBusy(false); return n })
  const k = sim.value, done = !!run && !busy && k >= 1
  const start = () => { if (busy) return; sim.set(0); setRun({ mode, cool }); setBusy(true) }
  const pick = (m: Mode) => { if (busy) return; setMode(m); setRun(null); sim.set(0) }
  const resetAll = () => { setMode('slow'); setCool(false); setRun(null); setBusy(false); sim.set(0); T.reset() }
  useEffect(() => { if (done && run) T.check(id => (id === 'slow' && run.mode === 'slow') || (id === 'fast' && run.mode === 'fast' && !run.cool && !!T.done.slow) || (id === 'cool' && run.mode === 'fast' && run.cool && !!T.done.fast)) }, [done])   // eslint-disable-line react-hooks/exhaustive-deps

  const c = C[run?.mode ?? mode], on = !!run
  const soc = CHARGE.from + (on ? k : 0) * (CHARGE.to - CHARGE.from), hours = (on ? k : 0) * c.hours
  const temp = CHARGE.T0 + (on && !run!.cool ? k * c.dT : 0)
  const task = T.current
  type Next = 'start' | 'cool' | 'seg' | null
  const { hint, next, want }: { hint: string; next: Next; want?: Mode } = (() => {
    if (!task) return { hint: '充电时间 t = Q / I；内阻发热 P = I²r。', next: null }
    if (busy) return { hint: `${run!.mode === 'slow' ? '慢充' : '快充'}中，画面加快了：已充 ${dur(hours)}`, next: null }
    const m: Mode = task.id === 'slow' ? 'slow' : 'fast'
    if (mode !== m) return { hint: m === 'slow' ? '把充电方式换成慢充' : '把充电方式换成快充', next: 'seg', want: m }
    if (task.id === 'cool' && !cool) return { hint: '打开电池包的液冷', next: 'cool' }
    if (task.id === 'fast' && cool) return { hint: '先把液冷关掉，看不散热会怎样', next: 'cool' }
    return { hint: task.id === 'cool' ? '液冷开着，再快充一次' : '充电枪插好了，开始充电', next: 'start' }
  })()

  const lineOf = (m: Mode): [number, number][] => [[0, CHARGE.from * 100], [C[m].hours, CHARGE.to * 100]]
  const screen = useMemo<[string, string?][]>(() => [[`${fx(c.P / 1000, c.P < 1e4 ? 2 : 0)} kW`], [`${fx(c.I)} A`, '#ffd34d'], [`${fx(soc * 100)}%`, '#9fd8ff']], [c, soc])
  const [X, , Z] = YARD
  const labels: Label[] = [
    { id: 'n1', at: [DC[0], 1.98, DC[2]], ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '直流快充桩' },
    { id: 'n2', at: [AC[0], 1.38, AC[2]], ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '交流慢充桩' },
    { id: 'n3', at: [X + 0.9, 0.32, Z + 0.78], ax: 0.5, name: true, className: 'scene-name translate-y-1', children: '电池包（下面是液冷板）' },
    { id: 's', at: [X + 0.1, 1.72, Z], ax: 0.5, className: 'scene-tag key -translate-y-full', children: <><small>电量</small>{fx(soc * 100)}%</> },
    { id: 't', at: [X + 1.1, 0.42, Z + 0.3], ax: 0.5, className: 'scene-tag -translate-y-full', children: <><small>电池温度</small>{fx(temp, 1)} ℃</> },
    { id: 'p', at: [X - 2.2, 0.6, Z + 1.6], ax: 0.5, className: 'scene-tag translate-y-2 transition-opacity', style: { opacity: busy ? 1 : 0 }, children: <><small>充电电流</small>{fx(c.I)} A</> },
  ]
  return (
    <LabShell title="电动汽车" lessons={LESSONS} current="7" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['7'], VOICE)} actionsLabel="充电"
      stage={<Place at="l7" labels={labels}>
        <Chargers plug={on ? run!.mode : mode} lines={on ? screen : undefined} />
        <Rig7 soc={soc} heat={(temp - CHARGE.T0) / 24} plug={on ? run!.mode : mode} flow={busy} cool={cool} />
      </Place>}
      lesson={<LessonBlock no="7" title="快充和慢充" concept="电流大 15 倍，发热大 225 倍" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>充电时电池是<b className="text-white">电解池</b>：充电桩把电子送到石墨电极（这时它是阴极），锂离子从正极穿过隔膜回到石墨层间，电能变成化学能。</p>
          <p className="mt-3">从 20% 充到 80%，要充进 {PACK.Q} A·h × 60% = {fx(chargeAh())} A·h。由 Q = It，时间 t = Q / I：电流越大越快。</p>
          <p className="mt-3">充电桩的电压要比电动势高出内阻上的那一份：<span className="font-formula italic">U = E + I r</span>，功率 P = UI。内阻上的发热功率 <span className="font-formula italic">P热 = I² r</span>：电流从 {CHARGE.slow} A 加到 {CHARGE.fast} A，大了 15 倍，发热就大了 225 倍。</p>
          <p className="mt-3">这些热让电池升温：Δt = Q热 ÷ (c m)。所以快充的电池包下面有液冷板，冷却液把热带走。电流太大、温度太低时，锂离子来不及嵌进石墨，还会损伤电池。</p>
          <p className="mt-3 text-white/60">电池包按质量 {CHARGE.mass} kg、比热容 1.0×10³ J/(kg·℃) 算，内阻 {fx(PACK.r, 3)} Ω，电流按不变算。实际快充到后半段会自动减小电流。</p>
        </>} />}
      finale={T.finale && <div>
        <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">三次充电都做完了</p>
        <p className="mt-1 text-[19px] leading-snug font-bold">t = Q / I，P热 = I²r：电流大 15 倍，快 15 倍，发热大 225 倍</p>
        <p className="mt-1.5 text-[14px] leading-relaxed text-white/70">充 {fx(chargeAh())} A·h：慢充 {CHARGE.slow} A 要 {dur(C.slow.hours)}，发热 {fx(C.slow.heat)} W；快充 {CHARGE.fast} A 只要 {dur(C.fast.hours)}，发热 {fx(C.fast.heat)} W，要靠液冷把热带走。</p>
      </div>}
      panel={
        <Glass className="px-4 py-4">
          <div className="text-center">
            <div className="font-formula text-[18px] italic text-white/65">t = Q / I</div>
            <div className="mt-1 text-[46px] leading-none font-bold tracking-tight tabular-nums">{dur(hours).split(' ')[0]}<span className="ml-1 text-[15px] font-medium text-white/55">{dur(hours).split(' ')[1]}</span></div>
            <div className="mt-1.5 text-[13px] text-white/55">{on ? (run!.mode === 'slow' ? '慢充' : '快充') : mode === 'slow' ? '慢充' : '快充'}已经充了多久 · 充满这一段共 {dur(c.hours)}</div>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2">
            <ParamTile symbol="I" value={fx(c.I)} unit="A" />
            <ParamTile symbol="U" value={fx(c.U, 1)} unit="V · E + Ir" />
            <ParamTile symbol="P" value={fx(c.P / 1000, c.P < 1e4 ? 2 : 0)} unit="kW · UI" />
          </div>
          <h2 className="mt-4 text-[12.5px] text-white/55">电量随时间的变化（%）</h2>
          <Chart xs={[0, 6.4]} ys={[0, 100]} xt={[0, 1, 2, 3, 4, 5, 6]} yt={[20, 50, 80]} xl="t / h" yl="电量 / %" h={118}
            lines={[{ pts: lineOf('slow'), color: mode === 'slow' ? COL.li : 'rgb(255 255 255 / 0.35)' }, { pts: lineOf('fast'), color: mode === 'fast' ? COL.cur : 'rgb(255 255 255 / 0.35)' }]} dots={on ? [{ x: hours, y: soc * 100, color: '#ffffff' }] : []} />
          <h2 className="mt-2 text-[12.5px] text-white/55">内阻发热：P热 = I²r</h2>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <ParamTile symbol="P热" value={fx(c.heat)} unit={`W${cool ? ' · 被液冷带走' : ''}`} />
            <ParamTile symbol="温度" value={fx(temp, 1)} unit="℃ · 从 25 ℃ 起" />
          </div>
          <p className="mt-2 text-[12.5px] text-white/55">存进电池 {fx(c.stored, 1)} kW·h；这一段共发热 {fx(c.Q / 1e6, 2)}×10⁶ J</p>
        </Glass>
      }
      actions={<>
        <LabButton primary={next === 'start'} pulse={next === 'start'} onClick={start} disabled={busy}>开始充电</LabButton>
        <LabButton pulse={next === 'cool'} onClick={() => setCool(v => !v)} disabled={busy}>{cool ? '关掉液冷' : '打开液冷'}</LabButton>
      </>}
      extras={<Control label="充电方式"><Segmented label="充电方式" pulse={next === 'seg'} want={next === 'seg' ? want ?? null : null} value={mode} onChange={m => pick(m as Mode)} disabled={busy} options={[{ value: 'slow', label: '慢充 20 A' }, { value: 'fast', label: '快充 300 A' }]} /></Control>}
    />
  )
}
