// 新能源和电网 · 第 7 课 送到一千五百公里外。飞到换流站，晚高峰的 4.0 GW 要送到东边 1500 km 外的城市：
// 用 ±500、±800、±1100 kV 各送一次，看电流、损耗；把损耗压到 5% 反求最低电压；不升压、改加粗导线，算要多用多少铝。
import { voiced } from '@/lab-kit/narration'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { useEffect, useState } from 'react'
import { Control, Glass as Panel, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { cn } from '@/lib/utils'
import { LESSONS, goLesson } from './lessons'
import { CITY, CONV, LINE_TOWERS } from './layout'
import { KV, LINE, conductorMass, copperSame, f, lineLoss, minVoltage, thickRatio } from './physics'
import { useRun } from './kit'
import { Hvdc7, along } from './scene7'
import { towerAt, TOWER } from './hvdc'
import { Place } from './world'

type Kv = typeof KV[number]
const L = (kv: number, thick = false) => lineLoss(kv, thick ? LINE.S * thickRatio() : LINE.S)
const a5 = L(500), a8 = L(800), a11 = L(1100), mv = minVoltage(0.05), mAl = conductorMass(), mThick = conductorMass(LINE.S * thickRatio())
const TASKS: Task[] = [
  { id: 'k500', text: '用 ±500 kV 送 4.0 GW', note: `来回 3000 km 的导线电阻 ${f(a5.R, 1)} Ω；电流 ${f(a5.I)} A，损耗 ${f(a5.loss / 1e6, 1)} MW，占 ${f(a5.frac * 100, 2)}%` },
  { id: 'k800', text: '换 ±800 kV，再送一次', note: `电流 ${f(a8.I)} A，损耗 ${f(a8.loss / 1e6, 1)} MW，占 ${f(a8.frac * 100, 2)}%` },
  { id: 'k1100', text: '换 ±1100 kV，再送一次', note: `电流 ${f(a11.I)} A，损耗 ${f(a11.loss / 1e6, 1)} MW，占 ${f(a11.frac * 100, 2)}%` },
  { id: 'min', text: '把损耗压到 5%，每极至少要多少千伏', note: `每极至少 ${f(mv)} kV，所以选 ±800 kV 这一级` },
  { id: 'thick', text: '不升压：用 ±500 kV、加粗导线再送', note: `铝要用到 ${f(thickRatio(), 2)} 倍，${f(mThick / 1e4, 2)} 万吨，多用约 ${f((mThick - mAl) / 1e4, 1)} 万吨` },
]
const NAME: Record<Kv, string> = { 500: '±500 kV', 800: '±800 kV', 1100: '±1100 kV' }
const INS: Record<Kv, number> = { 500: 0.72, 800: 1, 1100: 1.3 }
const SEND_S = 5

/** 损耗—电压曲线：横轴每极电压 300–1200 kV，纵轴损耗占比 0–20%；5% 那条线和曲线的交点 */
function LossCurve({ kv, showMin }: { kv: Kv; showMin: boolean }) {
  const W = 290, H = 140, x = (v: number) => 30 + (v - 300) / 900 * (W - 40), y = (p: number) => H - 22 - p / 20 * (H - 34)
  let d = ''; for (let v = 300; v <= 1200; v += 10) d += `${v === 300 ? 'M' : 'L'}${x(v).toFixed(1)},${y(Math.min(20, L(v).frac * 100)).toFixed(1)}`
  return <svg viewBox={`0 0 ${W} ${H}`} className="mt-2 w-full">
    {[0, 5, 10, 15, 20].map(p => <g key={p}><line x1={30} x2={W - 10} y1={y(p)} y2={y(p)} stroke="rgb(255 255 255 / 0.08)" /><text x={25} y={y(p) + 4} fontSize={10} fill="rgb(255 255 255 / 0.5)" textAnchor="end">{p}</text></g>)}
    {[300, 600, 900, 1200].map(v => <text key={v} x={x(v)} y={H - 6} fontSize={10} fill="rgb(255 255 255 / 0.5)" textAnchor="middle">{v}</text>)}
    <line x1={30} x2={W - 10} y1={y(5)} y2={y(5)} stroke="#ff8a3d" strokeDasharray="4 3" strokeOpacity={showMin ? 1 : 0.4} />
    <path d={d} fill="none" stroke="#ffffff" strokeWidth={1.8} />
    {KV.map(v => <circle key={v} cx={x(v)} cy={y(L(v).frac * 100)} r={v === kv ? 5 : 3.5} fill={v === kv ? '#35c7b3' : '#9fb0bd'} />)}
    {showMin && <><line x1={x(mv)} x2={x(mv)} y1={y(0)} y2={y(5)} stroke="#ff8a3d" /><text x={x(mv) + 4} y={y(5) - 6} fontSize={11} fill="#ffb08a">{f(mv)} kV</text></>}
    <text x={W - 10} y={12} fontSize={10.5} fill="rgb(255 255 255 / 0.6)" textAnchor="end">损耗 % · 每极 kV</text>
  </svg>
}

export default function Lesson7() {
  const T = useTasks('gewu:renewable:7', TASKS)
  const [kv, setKv] = useState<Kv>(500)
  const [thick, setThick] = useState(false)
  const [sent, setSent] = useState<Record<string, boolean>>({})
  const [showMin, setShowMin] = useState(false)
  const [near, setNear] = useState(false)
  const [live, setLive] = useState(false)      // 送到了，线上一直有电流
  const key = thick ? `${kv}t` : String(kv)
  const send = useRun(SEND_S, () => { setLive(true); setSent(s => ({ ...s, [key]: true })) })
  const busy = send.busy
  const resetAll = () => { send.snap(0); setKv(500); setThick(false); setSent({}); setShowMin(false); setNear(false); setLive(false); T.reset() }
  useEffect(() => { T.check(id => id === T.current?.id && ((id === 'k500' && sent['500']) || (id === 'k800' && sent['800']) || (id === 'k1100' && sent['1100']) || (id === 'thick' && sent['500t']))) }, [sent])   // eslint-disable-line react-hooks/exhaustive-deps
  const change = (fn: () => void) => { fn(); setLive(false); send.snap(0) }
  useEffect(() => { const on = (e: KeyboardEvent) => { if (e.key === ' ') { e.preventDefault(); setNear(v => !v) } }; window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on) }, [])

  const a = L(kv, thick)
  const task = T.current?.id
  type Next = 'send' | 'min' | 'thick' | 'kv' | null
  let next: Next = null, hint = '', want: Kv | null = null
  if (!task) hint = '送得越远，越要把电压升高。'
  else if (busy) hint = '电沿着线路往东送…'
  else if (task === 'k500') { if (kv !== 500) { next = 'kv'; want = 500; hint = '把电压换成 ±500 kV' } else { next = 'send'; hint = '用 ±500 kV 送 4.0 GW' } }
  else if (task === 'k800') { if (kv !== 800) { next = 'kv'; want = 800; hint = '换成 ±800 kV' } else { next = 'send'; hint = '用 ±800 kV 再送一次' } }
  else if (task === 'k1100') { if (kv !== 1100) { next = 'kv'; want = 1100; hint = '换成 ±1100 kV' } else { next = 'send'; hint = '用 ±1100 kV 再送一次' } }
  else if (task === 'min') { next = 'min'; hint = '要是损耗不能超过 5%，电压至少多高？' }
  else if (task === 'thick') { if (kv !== 500) { next = 'kv'; want = 500; hint = '回到 ±500 kV，不升压' } else if (!thick) { next = 'thick'; hint = '不升压，把导线加粗' } else { next = 'send'; hint = '导线加粗了，再送一次' } }

  const k = busy ? send.k : live ? 1 : 0
  const km = k * 1500
  const front = along(Math.min(0.98, Math.max(0.02, k)), INS[kv])
  const cityLit = live || (busy && k > 0.95) ? Math.max(0.2, Math.min(1, 0.3 + 7 * (a.arrive / LINE.P - 0.9))) : 0.12
  const red = (live || busy) ? Math.max(0, Math.min(1, (a.frac - 0.02) / 0.05)) : 0
  const t1 = towerAt(1)
  const labels: Label[] = [
    { id: 'km', at: [front.x, front.y + 18, front.z], ax: 0.5, className: 'scene-tag key -translate-y-full', style: { opacity: busy ? 1 : 0 }, children: <><small>里程</small>{f(km)} km</> },
    { id: 'kv', at: [towerAt(0)[0], towerAt(0)[1] + TOWER.h + 8, 0], ax: 0.5, className: 'scene-tag -translate-y-full', children: <><small>每极 {NAME[kv]} · 两极之间</small>{2 * kv} kV</> },
    { id: 'loss', at: [LINE_TOWERS[3], towerAt(3)[1] + 40, 30], ax: 0.5, className: 'scene-tag -translate-y-1/2', style: { opacity: live ? 1 : 0, color: red > 0.3 ? '#c8372d' : undefined }, children: <><small>损耗</small>{f(a.loss / 1e6, 1)} MW · {f(a.frac * 100, 2)}%</> },
    { id: 'city', at: [CITY.x, 60, CITY.z], ax: 0.5, className: 'scene-tag -translate-y-full', style: { opacity: live ? 1 : 0 }, children: <><small>到达城市</small>{f(a.arrive / 1e9, 2)} GW</> },
    { id: 'hall', at: [(CONV.hall.x0 + CONV.hall.x1) / 2, CONV.hall.h + 4, CONV.hall.z1], ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '阀厅（剖开）' },
    { id: 'tip', at: [t1[0], t1[1] + 18, 22], ax: 0, name: true, className: 'scene-tag -translate-y-1/2', children: <><small>提示</small>点铁塔，看电压越高绝缘子串越长</> },
  ]
  return (
    <LabShell title="新能源和电网" lessons={LESSONS} current="7" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['7'], VOICE)} actionsLabel="送电"
      stage={<Place at={near ? 'l7t' : 'l7'} labels={labels} hide="hall" amps={live ? a.I / 2500 : 0} red={red} thick={thick ? thickRatio() : 1} ins={INS[kv]} lit={cityLit}>
        <Hvdc7 sending={busy} k={send.k} ins={INS[kv]} onTower={() => setNear(v => !v)} />
      </Place>}
      lesson={<LessonBlock no="7" title="送到一千五百公里外" concept="送得越远，越要把电压升高" tasks={TASKS} done={T.done} current={task}
        theory={<>
          <p>物理：导体的电阻 R = ρL/S，线路越长电阻越大。直流线路有两根导线（两极），电流从一极去、另一极回，导线一来一回 3000 km：R = 2.9 × 10⁻⁸ × 3.0 × 10⁶ ÷ 5.0 × 10⁻³ = 17.4 Ω。</p>
          <p className="mt-3">输送功率一定时 I = P/U，U 是两极之间的电压：每极 800 kV，两根导线之间是 1600 kV。线路损耗 P损 = I²R，电压升到 n 倍，电流变成 1/n，损耗变成 1/n²。线路上的电压降 ΔU = IR。损耗不超过 5% 时，U = √(PR ÷ 0.05) = 1.18 × 10⁶ V，每极约 590 kV。</p>
          <p className="mt-3">电压越高，绝缘子串越长、铁塔越高、换流站越贵，所以电压也不是越高越好。电从光伏逆变器出来约 0.8 kV，经箱式变压器、升压站一级级升高，到换流站变成 ±800 kV 直流（示意）。</p>
          <p className="mt-3">化学：铝的电阻率（2.9 × 10⁻⁸ Ω·m）比铜（1.7 × 10⁻⁸ Ω·m）大，可密度小得多（2.7 比 8.9 × 10³ kg/m³）、储量多。电阻一样时，铜导线截面积 {f(copperSame())} mm²，质量却是铝的 {f(conductorMass(copperSame(), 'cu') / mAl, 2)} 倍，所以架空线用铝。地理：我国的能源资源多在西部，用电多在东部，西电东送是资源跨区域调配。</p>
        </>} />}
      finale={T.finale && <>
        <p className="text-[18px] leading-snug font-bold">送得越远，越要把电压升高</p>
        <p className="mt-1.5 text-[14px] leading-relaxed text-white/70">1500 千米的导线来回电阻 17.4 欧。送 4.0 吉瓦，±500 千伏要亏 7%，±800 千伏亏 2.7%，±1100 千伏亏 1.4%。要把损耗压到 5% 以下，每极至少要 590 千伏，所以西电东送用 ±800 千伏特高压。不升压只加粗导线，要多用 6 万多吨铝。</p>
      </>}
      panel={<Panel className="px-4 py-4">
        <div className="text-[13px] text-white/60">{NAME[kv]}{thick ? ' · 导线加粗' : ''} · 送 4.0 GW · 1500 km</div>
        <div className="mt-1 flex items-baseline gap-3"><div className="text-[40px] leading-none font-bold tabular-nums">{live ? f(a.frac * 100, 2) : '—'}<span className="ml-1 text-[15px] font-medium text-white/55">% 损耗</span></div></div>
        <div className="mt-1 font-formula text-[13.5px] text-white/60">I = P/U = 4.0×10⁹ ÷ {f(a.U / 1e6, 1)}×10⁶ = {f(a.I)} A</div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <ParamTile symbol="U" value={String(2 * kv)} unit="kV 两极之间" />
          <ParamTile symbol="I" value={f(a.I)} unit="A 电流" />
          <ParamTile symbol="R" value={f(a.R, 2)} unit="Ω 线路电阻" />
          <ParamTile symbol="P损" value={live ? f(a.loss / 1e6, 1) : '—'} unit="MW 损耗" />
        </div>
        {/* 送出 / 到达 / 损耗 */}
        <div className="mt-3 flex h-4 overflow-hidden rounded-md bg-white/[0.06]">
          <div className="h-full bg-[#35c7b3] transition-all" style={{ width: live ? `${a.arrive / LINE.P * 100}%` : '0%' }} />
          <div className="h-full bg-[#ff6a3d] transition-all" style={{ width: live ? `${a.frac * 100}%` : '0%' }} />
        </div>
        <div className="mt-1 flex justify-between text-[12px] text-white/60"><span>到达 {live ? f(a.arrive / 1e9, 2) : '—'} GW · 压降 {live ? f(a.drop / 1e3, 1) : '—'} kV</span><span className="text-[#ffb08a]">损耗</span></div>
        <LossCurve kv={kv} showMin={showMin} />
        <div className="mt-2 grid grid-cols-2 gap-2 text-[12.5px]">
          <div className={cn('rounded-xl px-3 py-2', !thick ? 'bg-white/[0.1]' : 'bg-white/[0.04]')}><div className="text-white/55">导线用铝</div><div className="text-[17px] font-semibold tabular-nums">{f(mAl / 1e4, 2)} 万吨</div></div>
          <div className={cn('rounded-xl px-3 py-2', thick ? 'bg-white/[0.1]' : 'bg-white/[0.04]')}><div className="text-white/55">加粗 {f(thickRatio(), 2)} 倍</div><div className="text-[17px] font-semibold tabular-nums">{thick || sent['500t'] ? `${f(mThick / 1e4, 2)} 万吨` : '—'}</div></div>
        </div>
      </Panel>}
      actions={<>
        <LabButton primary pulse={next === 'send'} disabled={busy} onClick={() => { setLive(false); send.run() }}>送 4.0 GW</LabButton>
        <LabButton pulse={next === 'min'} disabled={busy} onClick={() => { setShowMin(true); T.check(id => id === 'min') }}>损耗压到 5%</LabButton>
        <LabButton pulse={next === 'thick'} disabled={busy} onClick={() => change(() => setThick(v => !v))}>{thick ? '恢复导线' : '加粗导线'}</LabButton>
      </>}
      extras={
        <Control label="每极电压">
          <Segmented label="每极电压" pulse={next === 'kv'} want={next === 'kv' ? (String(want) as `${Kv}`) : null} disabled={busy} value={String(kv) as `${Kv}`} onChange={v => change(() => setKv(+v as Kv))} options={KV.map(v => ({ value: String(v) as `${Kv}`, label: NAME[v] }))} />
        </Control>
      }
    />
  )
}
