// 闭合电路 · 第 6 课 电动机里的能量：举升架上的电动自行车，新电池组带后轮里的轮毂电动机。让后轮空转、压上滚筒正常负载、
// 刹死不让它转，各读一次电压和电流，算电池总功率、内阻发热、电动机电功率、线圈发热和机械功率。刹死时保护开关跳开。
import { useEffect, useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { cn } from '@/lib/utils'
import { useSettled } from './anim'
import { BIKE, BikeRig } from './bike'
import { COL, LIFT } from './layout'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { MODES6, MOTOR, PACK4, fx, motorAt, type Mode6 } from './physics'
import { VOICE } from './voice'
import { Place } from './world'

const ORDER: Mode6[] = ['idle', 'normal', 'stall']
const M = { idle: motorAt('idle'), normal: motorAt('normal'), stall: motorAt('stall') }
const TASKS: Task[] = [
  { id: 'idle', text: '后轮空转：读电压、电流，算电动机的电功率', note: `${fx(M.idle.U, 2)} V × ${fx(M.idle.I, 2)} A = ${fx(M.idle.Pin, 1)} W` },
  { id: 'normal', text: '压上滚筒，正常负载：算电功率、线圈的发热功率、机械功率', note: `电功率 ${fx(M.normal.Pin, 1)} W，线圈只发 ${fx(M.normal.Pcoil, 1)} W 的热，${fx(M.normal.Pmech, 1)} W 变成机械能` },
  { id: 'ratio', text: `用正常负载时的 U 和 I 算 U/I：它等于线圈电阻 ${fx(MOTOR.Rm, 2)} Ω 吗`, note: `U/I = ${fx(M.normal.ratio, 1)} Ω，不等于线圈电阻：电动机转着时 I = U/R 不成立` },
  { id: 'stall', text: '把后轮刹死：电流多大，电能都去了哪里', note: `电流冲到 ${fx(M.stall.I)} A，电能全变成热：线圈发热 ${fx(M.stall.Pcoil, 1)} W` },
  { id: 'split', text: '把正常负载时电池的总功率分成三份，加起来对不对', note: `${fx(M.normal.inner, 1)} + ${fx(M.normal.Pcoil, 1)} + ${fx(M.normal.Pmech, 1)} = ${fx(M.normal.total, 1)} W` },
]
const SPEED: Record<Mode6, number> = { idle: 34, normal: 20, stall: 0 }

export default function Lesson6() {
  const [mode, setMode] = useState<Mode6>('idle')
  const [on, setOn] = useState(false)
  const [rows, setRows] = useState<Mode6[]>([])
  const [trip, setTrip] = useState(false)
  const [see, setSee] = useState(false)
  const [heat, setHeat] = useState(0)
  const T = useTasks('gewu:emf:6', TASKS)
  const live = on && !trip
  const settled = useSettled(`${mode}${live}`, 1200)
  const m = M[mode], show = live && settled
  // 电机外壳的示温贴：刹死时很快变深，平时慢慢回落
  useEffect(() => {
    const goal = live ? (mode === 'stall' ? 1 : mode === 'normal' ? 0.12 : 0.03) : 0
    const t = setInterval(() => setHeat(h => { const d = goal - h; return Math.abs(d) < 0.01 ? goal : h + d * (goal > h ? 0.18 : 0.04) }), 100)
    return () => clearInterval(t)
  }, [live, mode])
  // 刹死记下读数以后，保护开关跳开
  useEffect(() => { if (!rows.includes('stall') || trip) return; const t = setTimeout(() => setTrip(true), 900); return () => clearTimeout(t) }, [rows, trip])
  const canRec = show && !rows.includes(mode)
  const record = () => {
    if (!canRec) return
    const n = [...rows, mode]; setRows(n)
    T.check(id => (id === 'idle' && n.includes('idle')) || ((id === 'normal' || id === 'ratio' || id === 'split') && n.includes('normal')) || (id === 'stall' && n.includes('stall')))
  }
  const resetAll = () => { setMode('idle'); setOn(false); setRows([]); setTrip(false); setSee(false); setHeat(0); T.reset() }

  const task = T.current
  const target = ORDER.find(k => !rows.includes(k))
  type Next = 'seg' | 'on' | 'rec' | null
  const { hint, next }: { hint: string; next: Next } = (() => {
    if (!task || !target) return trip ? { hint: '卡住不转时电流太大，保护开关跳开了。', next: null } : { hint: '保护开关就要跳开…', next: null }
    if (mode !== target) return { hint: target === 'normal' ? '把后轮压上滚筒，加上正常的负载' : target === 'stall' ? '把后轮刹死，不让它转' : '让后轮空转', next: 'seg' }
    if (!on) return { hint: '接通电源，让电动机转起来', next: 'on' }
    if (!settled) return { hint: mode === 'stall' ? '后轮转不动，电流表的数往上冲…' : '电动机在加速，等读数稳住…', next: null }
    return { hint: mode === 'stall' ? `电流 ${fx(m.I)} A！赶紧记下来` : '读数稳住了，记下电压和电流', next: 'rec' }
  })()

  const bar = (parts: [number, string][], total: number) => <div className="mt-1 flex h-3 overflow-hidden rounded-full bg-white/10">{parts.map(([v, c], i) => <div key={i} className="transition-all duration-500" style={{ width: `${show ? v / total * 100 : 0}%`, background: c }} />)}</div>
  const X = LIFT.x, D = LIFT.deck
  const labels: Label[] = [
    { id: 'u', at: [X + BIKE.cart[0] - 0.05, 1.07, LIFT.z + BIKE.cart[2] + 0.1], ax: 0.5, className: 'scene-tag key -translate-y-full transition-opacity', style: { opacity: show ? 1 : 0 }, children: <><small>U</small>{fx(m.U, 2)} V</> },
    { id: 'i', at: [X + BIKE.rear - 0.14, D + BIKE.R + 0.26, LIFT.z + 0.1], ax: 1, className: 'scene-tag key -translate-y-1/2 transition-opacity', style: { opacity: show ? 1 : 0 }, children: <><small>I</small>{fx(m.I, 2)} A</> },
    { id: 'c', at: [X + BIKE.rear + 0.24, D + BIKE.R + 0.02, LIFT.z + 0.1], ax: 0, className: 'scene-tag -translate-y-1/2 transition-opacity', style: { opacity: show || see ? 1 : 0 }, children: <><small>线圈发热</small>{show ? fx(m.Pcoil, 1) : '0.0'} W</> },
    { id: 'n1', at: [X + BIKE.rear, D + 0.02, LIFT.z + 0.36], ax: 0.5, name: true, className: 'scene-name translate-y-1', children: '轮毂电动机 · 点它看里面' },
    { id: 'n2', at: [X + 0.42, D + 0.55, LIFT.z], ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: `座下：新电池组 ${fx(PACK4.E, 1)} V` },
    { id: 'n3', at: [X + BIKE.cart[0] + 0.12, 0.88, LIFT.z + BIKE.cart[2] + 0.1], ax: 0, name: true, className: 'scene-name -translate-y-1/2', children: '保护开关' },
  ]
  return (
    <LabShell title="闭合电路" lessons={LESSONS} current="6" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['6'], VOICE)} actionsLabel="电源和记录"
      stage={<Place at="l6" labels={labels}><BikeRig speed={live ? SPEED[mode] : 0} see={see} heat={heat} on={live} trip={trip} onMotor={() => setSee(s => !s)}
        volts={live ? fx(m.U, 2) : '0.00'} amps={live ? fx(m.I, 1) : '0.0'} screen={[['测功滚筒 · 机械功率', '#9fb3bf'], [live ? `${fx(m.Pmech, 1)} W` : '0.0 W', live ? '#7dffb0' : '#536059']]} /></Place>}
      lesson={<LessonBlock no="6" title="电动机里的能量" concept="电动机得到的电能 = 线圈发的热 + 机械能" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>电流做功 W = UIt，电功率 P = UI；电流通过电阻产生的热 Q = I²Rt。只有电阻的电路（纯电阻电路）里电功等于电热，可以用 I = U/R。</p>
          <p className="mt-3">电动机转着的时候，电能大部分变成机械能，只有一小部分在线圈电阻上变成热：UI = I²R + P机，电功大于电热，这时 I = U/R 不成立。</p>
          <p className="mt-3">整个闭合电路里能量守恒：电池给出的总功率 EI = 内阻发热 I²r + 外电路得到的 UI。</p>
          <p className="mt-3">电动机被卡住不转时没有机械能输出，它就是一只 {fx(MOTOR.Rm, 2)} Ω 的电阻，电流很大，电能全变成热，会烧坏线圈。点画面里的电动机，可以看里面的线圈。</p>
        </>} />}
      finale={T.finale && <div>
        <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">三种情况都量完了</p>
        <p className="mt-1 text-[19px] leading-snug font-bold">正常骑行时电池每秒给出 {fx(M.normal.total)} J：{fx(M.normal.inner)} J 耗在内阻上，{fx(M.normal.Pcoil)} J 变成线圈的热，{fx(M.normal.Pmech)} J 变成机械能</p>
        <p className="mt-1.5 text-[14px] leading-relaxed text-white/70">电动机转着的时候 U/I 不等于线圈电阻；一旦卡住不转，它就成了一只 {fx(MOTOR.Rm, 2)} Ω 的电阻，电流冲到 {fx(M.stall.I)} A，电能全变成热。</p>
      </div>}
      panel={
        <Glass className="px-4 py-4">
          <div className="grid grid-cols-2 gap-2 text-center">
            <div><div className="text-[12.5px] text-white/55">电动机两端</div><div className="mt-0.5 text-[34px] leading-none font-bold tabular-nums">{show ? fx(m.U, 2) : '—'}<span className="ml-1 text-[14px] font-medium text-white/55">V</span></div></div>
            <div><div className="text-[12.5px] text-white/55">电流</div><div className="mt-0.5 text-[34px] leading-none font-bold tabular-nums">{show ? fx(m.I, 2) : '—'}<span className="ml-1 text-[14px] font-medium text-white/55">A</span></div></div>
          </div>
          <h2 className="mt-4 text-[12.5px] text-white/55">电动机的电功率 UI = {show ? fx(m.Pin, 1) : '—'} W</h2>
          {bar([[m.Pcoil, COL.coil], [m.Pmech, COL.mech]], m.Pin)}
          <div className="mt-1 flex justify-between text-[12px]"><span style={{ color: COL.coil }}>线圈发热 I²R {show ? fx(m.Pcoil, 1) : '—'} W</span><span style={{ color: COL.mech }}>机械 {show ? fx(m.Pmech, 1) : '—'} W</span></div>
          <h2 className="mt-4 text-[12.5px] text-white/55">电池的总功率 EI = {show ? fx(m.total, 1) : '—'} W</h2>
          {bar([[m.inner, COL.inner], [m.Pcoil, COL.coil], [m.Pmech, COL.mech]], m.total)}
          <div className="mt-1 flex justify-between text-[12px]"><span style={{ color: COL.inner }}>内阻 I²r {show ? fx(m.inner, 1) : '—'} W</span><span style={{ color: COL.coil }}>线圈 {show ? fx(m.Pcoil, 1) : '—'}</span><span style={{ color: COL.mech }}>机械 {show ? fx(m.Pmech, 1) : '—'}</span></div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <ParamTile symbol="U/I" value={show ? fx(m.ratio, mode === 'stall' ? 2 : 1) : '—'} unit="Ω · 算出来的" />
            <ParamTile symbol="R线圈" value={fx(MOTOR.Rm, 2)} unit="Ω" />
          </div>
          <table className="mt-3 w-full text-left text-[12.5px] tabular-nums">
            <thead className="text-white/50"><tr><th className="font-normal">后轮</th><th className="font-normal">U/V</th><th className="font-normal">I/A</th><th className="font-normal">U/I</th><th className="font-normal">P机/W</th></tr></thead>
            <tbody>{ORDER.map(k => { const r = M[k], has = rows.includes(k); return <tr key={k} className={cn(has ? 'text-white/85' : 'text-white/30', k === mode && 'text-[#ffe9a8]')}><td>{MODES6[k]}</td><td>{has ? fx(r.U, 2) : '—'}</td><td>{has ? fx(r.I, 2) : '—'}</td><td>{has ? fx(r.ratio, k === 'stall' ? 2 : 1) : '—'}</td><td>{has ? fx(r.Pmech, 1) : '—'}</td></tr> })}</tbody>
          </table>
        </Glass>
      }
      actions={<>
        <LabButton pulse={next === 'on'} onClick={() => { if (trip) return; setOn(o => !o) }} disabled={trip}>{trip ? '保护开关已跳开' : on ? '断开' : '接通'}</LabButton>
        <LabButton primary pulse={next === 'rec'} onClick={record} disabled={!canRec}>记录</LabButton>
      </>}
      extras={<Control label="后轮"><Segmented label="后轮" pulse={next === 'seg'} want={next === 'seg' ? target ?? null : null} value={mode} onChange={k => { if (!trip) setMode(k as Mode6) }} disabled={trip} options={ORDER.map(k => ({ value: k, label: MODES6[k] }))} /></Control>}
    />
  )
}
