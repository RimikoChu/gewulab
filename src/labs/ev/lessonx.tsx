// 电动汽车 · 拓展课 一次充电能跑多远：车在跑道上匀速巡航。分别以 100、120、60 km/h 跑 100 km，记下百公里电耗，算出续航；
// 再换到冬天（−10 ℃）跑一次：电池能放出的电变少，还要开暖风。
import { useEffect, useMemo, useRef, useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { useSim } from './anim'
import { Chart } from './chart'
import { TrackCar, advance, newDrive } from './drive'
import { COL, START } from './layout'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { CAR, PACK, WINTER, drag, fx, kmh, mps, per100, rangeKm } from './physics'
import { VOICE } from './voice'
import { Place } from './world'

type Speed = '60' | '100' | '120'
const key = (s: Speed, w: boolean) => `${s}${w ? 'w' : ''}`
const TASKS: Task[] = [
  { id: '100', text: '以 100 km/h 跑 100 km，记下电耗', note: `用了 ${fx(per100(100), 1)} kW·h，续航 ${fx(PACK.kWh)} ÷ ${fx(per100(100), 1)} × 100 ≈ ${fx(rangeKm(100))} km` },
  { id: '120', text: '车速换成 120 km/h，再跑 100 km', note: `${fx(per100(120), 1)} kW·h：阻力大了，续航只有 ${fx(rangeKm(120))} km` },
  { id: '60', text: '车速换成 60 km/h，再跑 100 km', note: `${fx(per100(60), 1)} kW·h：跑得慢，续航 ${fx(rangeKm(60))} km` },
  { id: '100w', text: '换到冬天（−10 ℃），以 100 km/h 再跑', note: `加上暖风 ${fx(per100(100, true), 1)} kW·h，能用的电只有 ${WINTER.usable * 100}%，续航 ${fx(rangeKm(100, true))} km` },
]
const SEC = 5

export default function LessonX() {
  const live = useRef(newDrive(mps(100), 1100))
  const [speed, setSpeed] = useState<Speed>('100'), sp = useRef(speed); sp.current = speed
  const [winter, setWinter] = useState(false)
  const [busy, setBusy] = useState(false), bz = useRef(busy); bz.current = busy
  const [rows, setRows] = useState<string[]>([])
  const T = useTasks('gewu:ev:x', TASKS)
  const sim = useSim({ v: mps(100), km: 0 }, (dt, s) => {
    const L = live.current, vT = mps(+sp.current), d = vT - L.v
    L.v = Math.abs(d) < 5 * dt ? vT : L.v + Math.sign(d) * 5 * dt
    advance(L, dt)
    let km = s.km
    if (bz.current) { km = Math.min(100, km + 100 * dt / SEC); if (km >= 100) setBusy(false) }
    return { v: L.v, km }
  })
  const { v, km } = sim.value, ran = !busy && km >= 100
  const go = () => { if (busy) return; sim.set({ v: live.current.v, km: 0 }); setBusy(true) }
  const change = (f: () => void) => { if (busy) return; f(); sim.set({ v: live.current.v, km: 0 }) }
  const resetAll = () => { live.current = newDrive(mps(100), 1100); sim.set({ v: mps(100), km: 0 }); setSpeed('100'); setWinter(false); setBusy(false); setRows([]); T.reset() }
  useEffect(() => { if (!ran) return; const k = key(speed, winter), next = rows.includes(k) ? rows : [...rows, k]; setRows(next); T.check(id => id === k) }, [ran])   // eslint-disable-line react-hooks/exhaustive-deps

  const use = per100(+speed, winter), used = use * km / 100, total = PACK.kWh * (winter ? WINTER.usable : 1)
  const task = T.current
  type Next = 'go' | 'winter' | 'seg' | null
  const { hint, next, want }: { hint: string; next: Next; want?: Speed } = (() => {
    if (!task) return { hint: '续航 = 能用的电能 ÷ 百公里电耗 × 100 km。', next: null }
    if (busy) return { hint: `正在跑，画面加快了：已跑 ${fx(km)} km`, next: null }
    const w = task.id.endsWith('w'), s = task.id.replace('w', '') as Speed
    if (winter !== w) return { hint: w ? '换到冬天，气温 −10 ℃' : '先回到常温', next: 'winter' }
    if (speed !== s) return { hint: `把车速调到 ${s} km/h`, next: 'seg', want: s }
    return { hint: '保持这个车速跑 100 km，记下用了多少电', next: 'go' }
  })()

  const curve = useMemo(() => [false, true].map(w => Array.from({ length: 21 }, (_, i) => [40 + i * 5, rangeKm(40 + i * 5, w)] as [number, number])), [])
  const [X, , Z] = START
  const labels: Label[] = [
    { id: 'v', at: [X + 0.2, 1.75, Z], ax: 0.5, className: 'scene-tag key -translate-y-full', children: <><small>车速</small>{fx(kmh(v))} km/h</> },
    { id: 'f', at: [X + 2.5, 0.9, Z], ax: 0, className: 'scene-tag -translate-y-full', children: <><small>阻力</small>{fx(drag(v))} N</> },
    { id: 'd', at: [X - 2.6, 0.3, Z], ax: 1, className: 'scene-tag -translate-y-1/2 transition-opacity', style: { opacity: km > 0 ? 1 : 0 }, children: <><small>已跑</small>{fx(km)} km</> },
  ]
  return (
    <LabShell title="电动汽车" lessons={LESSONS} current="x" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['x'], VOICE)} actionsLabel="试车"
      stage={<Place at="x" labels={labels} snow={winter}><TrackCar live={live} /></Place>}
      lesson={<LessonBlock no="拓展" title="一次充电能跑多远" concept="续航 = 电能 ÷ 百公里电耗" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>匀速行驶时牵引力等于阻力，电池的电能最终都用来克服阻力做功。跑 100 km，车轮上做的功 W = f s；电池到车轮的效率按 {CAR.eta * 100}% 算，百公里电耗就是 W ÷ {CAR.eta}。</p>
          <p className="mt-3">续航 = 电池能放出的电能 ÷ 百公里电耗 × 100 km。车速越大，空气阻力按速度的平方涨，电耗越大，续航越短。</p>
          <p className="mt-3"><b className="text-white">冬天</b>：温度低，电解液里锂离子走得慢，电池的内阻变大，能放出的电能变少；车里还要开暖风。这里设 −10 ℃ 时能放出常温的 {WINTER.usable * 100}%，暖风功率 {WINTER.heater / 1000} kW。</p>
          <p className="mt-3 text-white/60">阻力按 f = {CAR.roll} N + {CAR.k} v² 算。实际的续航还和路况、载重、空调、刹车回收有关，冬天的两个数也因车而异。</p>
        </>} />}
      finale={T.finale && <div>
        <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">四次试车都做完了</p>
        <p className="mt-1 text-[19px] leading-snug font-bold">续航 = 电能 ÷ 百公里电耗：跑得越快、天越冷，续航越短</p>
        <p className="mt-1.5 text-[14px] leading-relaxed text-white/70">{fx(PACK.kWh)} kW·h 的电池：60、100、120 km/h 的续航约 {fx(rangeKm(60))}、{fx(rangeKm(100))}、{fx(rangeKm(120))} km；冬天 100 km/h 约 {fx(rangeKm(100, true))} km。</p>
      </div>}
      panel={
        <Glass className="px-4 py-4">
          <div className="text-center">
            <div className="text-[13px] text-white/55">{winter ? `冬天 ${WINTER.T} ℃` : '常温 25 ℃'} · {speed} km/h · 这一趟已用电</div>
            <div className="mt-1 text-[46px] leading-none font-bold tracking-tight tabular-nums">{fx(used, 1)}<span className="ml-1 text-[15px] font-medium text-white/55">kW·h</span></div>
            <div className="mt-1.5 text-[13px] text-white/55">已跑 {fx(km)} km</div>
          </div>
          <div className="mt-3 flex h-2.5 overflow-hidden rounded-full bg-white/10"><div className="bg-[#7dffb0]" style={{ width: `${(total - used) / PACK.kWh * 100}%` }} /></div>
          <p className="mt-1.5 text-[12.5px] text-white/55">电池里能用的电：{fx(total - used, 1)} / {fx(total, 1)} kW·h</p>
          <div className="mt-3 grid grid-cols-3 gap-2">
            <ParamTile symbol="f" value={fx(drag(mps(+speed)))} unit="N · 阻力" />
            <ParamTile symbol="电耗" value={ran || rows.includes(key(speed, winter)) ? fx(use, 1) : '—'} unit="kW·h/100 km" />
            <ParamTile symbol="续航" value={ran || rows.includes(key(speed, winter)) ? fx(rangeKm(+speed, winter)) : '—'} unit="km" />
          </div>
          <h2 className="mt-4 text-[12.5px] text-white/55">续航随车速的变化（虚线是冬天）</h2>
          <Chart xs={[40, 140]} ys={[0, 1200]} xt={[40, 60, 80, 100, 120, 140]} yt={[0, 400, 800, 1200]} xl="v / (km/h)" yl="续航 / km" h={128}
            lines={[{ pts: curve[0], color: '#ffffff' }, { pts: curve[1], color: COL.cool, dash: true }]}
            dots={rows.map(r => { const w = r.endsWith('w'), s = +r.replace('w', ''); return { x: s, y: rangeKm(s, w), color: w ? COL.cool : COL.cur, label: fx(rangeKm(s, w)) } })} />
        </Glass>
      }
      actions={<>
        <LabButton primary={next === 'go'} pulse={next === 'go'} onClick={go} disabled={busy}>跑 100 km</LabButton>
        <LabButton pulse={next === 'winter'} onClick={() => change(() => setWinter(w => !w))} disabled={busy}>{winter ? '回到常温' : '换到冬天 −10 ℃'}</LabButton>
      </>}
      extras={<Control label="车速"><Segmented label="车速" pulse={next === 'seg'} want={next === 'seg' ? want ?? null : null} value={speed} onChange={s => change(() => setSpeed(s as Speed))} disabled={busy} options={[{ value: '60', label: '60 km/h' }, { value: '100', label: '100 km/h' }, { value: '120', label: '120 km/h' }]} /></Control>}
    />
  )
}
