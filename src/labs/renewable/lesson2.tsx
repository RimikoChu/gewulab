// 新能源和电网 · 第 2 课 一台风机能发多少电。北面山脊上一台机舱剖开的风机：把风速调到 5、10、13 m/s，
// 看风的功率和风速的三次方成正比、风太大时变桨只发额定功率；再把同一台风机搬到海边，10 m/s 再吹一次：高原空气稀，少发约三成。
import { voiced } from '@/lab-kit/narration'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { useEffect, useState } from 'react'
import { Control, Glass as Panel, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useSlide, useTasks, type Label } from '@/lab-kit'
import { LESSONS, goLesson } from './lessons'
import { PLACES2, TURBINE, airPerSecond, f, ratedSpeed, rhoOf, sweptArea, windPower, type Place2 } from './physics'
import { HUB, Wind2 } from './scene2'
import { Place } from './world'

const rR = rhoOf('ridge'), rS = rhoOf('sea')
const p5 = windPower(5, rR), p10 = windPower(10, rR), p13 = windPower(13, rR), s10 = windPower(10, rS)
const TASKS: Task[] = [
  { id: 'v5', text: '把风速调到 5 m/s', note: `风的功率 ${f(p5.wind / 1e6, 2)} MW，风机发 ${f(p5.elec / 1e6, 2)} MW` },
  { id: 'v10', text: '调到 10 m/s：风速翻倍，电变几倍', note: `风机发 ${f(p10.elec / 1e6, 2)} MW，是 5 m/s 时的 8 倍` },
  { id: 'v13', text: '调到 13 m/s，看叶片怎样', note: `照公式该发 ${f(p13.formula / 1e6, 2)} MW，可风机只发 3.00 MW：叶片转了个角度` },
  { id: 'sea', text: '搬到海边，10 m/s 再吹一次', note: `空气密度 ${f(rR, 3)} → ${f(rS, 3)} kg/m³，风机发 ${f(s10.elec / 1e6, 2)} MW` },
  { id: 'why', text: '换回高原山脊，比一比', note: `同样的风速，高原的空气只有海边的 ${f(rR / rS * 100)}%，少发 ${f((1 - rR / rS) * 100)}%` },
]
const SPEEDS = [5, 10, 13]
const PARTS = ['', '主轴', '齿轮箱', '发电机']

/** 功率曲线：横轴风速 0–16 m/s，纵轴 0–3.5 MW。两地各一条，当前点在曲线上走 */
function PowerCurve({ v, place, seen }: { v: number; place: Place2; seen: Record<string, boolean> }) {
  const W = 290, H = 150, x = (s: number) => 30 + s / 16 * (W - 40), y = (p: number) => H - 22 - p / 3.5 * (H - 34)
  const line = (rho: number) => Array.from({ length: 81 }, (_, i) => { const s = i / 5; return `${i ? 'L' : 'M'}${x(s).toFixed(1)},${y(windPower(s, rho).elec / 1e6).toFixed(1)}` }).join('')
  const cur = windPower(v, rhoOf(place)).elec / 1e6
  return <svg viewBox={`0 0 ${W} ${H}`} className="mt-2 w-full">
    {[0, 1, 2, 3].map(p => <g key={p}><line x1={30} x2={W - 10} y1={y(p)} y2={y(p)} stroke="rgb(255 255 255 / 0.1)" /><text x={24} y={y(p) + 4} fontSize={10} fill="rgb(255 255 255 / 0.5)" textAnchor="end">{p}</text></g>)}
    {[0, 4, 8, 12, 16].map(s => <text key={s} x={x(s)} y={H - 6} fontSize={10} fill="rgb(255 255 255 / 0.5)" textAnchor="middle">{s}</text>)}
    <line x1={30} x2={W - 10} y1={y(3)} y2={y(3)} stroke="#ffe9a8" strokeDasharray="3 3" strokeOpacity={0.7} />
    <path d={line(rS)} fill="none" stroke="#1aa6c4" strokeWidth={1.6} strokeDasharray={place === 'sea' ? undefined : '4 3'} opacity={place === 'sea' || seen.sea ? 1 : 0.4} />
    <path d={line(rR)} fill="none" stroke="#5fe0ee" strokeWidth={place === 'ridge' ? 2.2 : 1.4} />
    <circle cx={x(v)} cy={y(cur)} r={4.5} fill="#ffffff" />
    <text x={W - 12} y={14} fontSize={10.5} fill="rgb(255 255 255 / 0.6)" textAnchor="end">MW · 风速 m/s</text>
  </svg>
}

export default function Lesson2() {
  const T = useTasks('gewu:renewable:2', TASKS)
  const [place, setPlace] = useState<Place2>('ridge')
  const [goal, setGoal] = useState(3)
  const [part, setPart] = useState(0)
  const [seen, setSeen] = useState<Record<string, boolean>>({})
  const v = useSlide(goal, 3)
  const settled = v === goal
  const rho = rhoOf(place), wp = windPower(v, rho)
  const pitch = wp.capped ? Math.min(0.5, 0.9 * (1 - TURBINE.rated / wp.formula)) : 0
  const pitchS = useSlide(pitch, 0.25)
  const spin = Math.min(1.45, 0.125 * v)
  const resetAll = () => { setPlace('ridge'); setGoal(3); setPart(0); setSeen({}); T.reset() }
  useEffect(() => {
    if (!settled || goal === 3) return
    const k = `${place}${goal}`
    setSeen(s => s[k] ? s : { ...s, [k]: true })
    T.check(id => id === T.current?.id && ((id === 'v5' && k === 'ridge5') || (id === 'v10' && k === 'ridge10') || (id === 'v13' && k === 'ridge13') || (id === 'sea' && k === 'sea10')))
  }, [settled, goal, place])   // eslint-disable-line react-hooks/exhaustive-deps
  const pickPlace = (p: Place2) => { setPlace(p); if (p === 'ridge' && seen.sea10) T.check(id => id === 'why') }
  const pick = () => setPart(k => (k + 1) % 4)
  useEffect(() => { const on = (e: KeyboardEvent) => { if (e.key === ' ') { e.preventDefault(); pick() } }; window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on) }, [])

  const task = T.current?.id
  type Next = 5 | 10 | 13 | 'place' | null
  let next: Next = null, hint = ''
  if (!task) hint = '风速翻一倍，风机发电变八倍。'
  else if (!settled) hint = goal > v ? '风越来越大，风轮在加速…' : '风小下来了…'
  else if (task === 'v5') { next = 5; hint = '把风速调到 5 m/s' }
  else if (task === 'v10') { next = 10; hint = '把风速翻一倍，调到 10 m/s' }
  else if (task === 'v13') { next = 13; hint = '再调到 13 m/s，看叶片' }
  else if (task === 'sea') { if (place !== 'sea') { next = 'place'; hint = '把这台风机搬到海边' } else { next = 10; hint = '在海边，把风速调到 10 m/s' } }
  else if (task === 'why') { next = 'place'; hint = '换回高原山脊，比一比' }

  const y0 = HUB.y - 89.7
  const labels: Label[] = [
    { id: 'v', at: [HUB.x + 30, HUB.y + 40, HUB.z - 30], ax: 0.5, className: 'scene-tag key -translate-y-1/2', children: <><small>风速</small>{f(v, 1)} m/s</> },
    { id: 'm', at: [HUB.x + Math.max(4, v) + 2, HUB.y - 44, HUB.z + 40], ax: 0, className: 'scene-tag -translate-y-1/2', style: { opacity: v > 0.3 ? 1 : 0 }, children: <><small>1 秒穿过风轮的空气</small>{f(airPerSecond(v, rho), 1)} t</> },
    { id: 'p', at: [HUB.x - 14, HUB.y - 6, HUB.z + 3], ax: 1, className: 'scene-tag -translate-y-1/2', children: <><small>发电</small>{f(wp.elec / 1e6, 2)} MW</> },
    ...(pitchS > 0.02 ? [{ id: 'pitch', at: [HUB.x + 4, HUB.y - 30, HUB.z + 6] as [number, number, number], ax: 0, className: 'scene-tag -translate-y-1/2', children: <><small>变桨</small>叶片转了 {f(pitchS * 180 / Math.PI)}°</> }] : []),
    { id: 'n', at: [HUB.x - 12, HUB.y + 5, HUB.z + 2], ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '机舱（剖开）' },
    { id: 'tipn', at: [HUB.x - 12, HUB.y + 12, HUB.z + 2], ax: 0.5, name: true, className: 'scene-tag -translate-y-full', children: <><small>提示</small>点机舱，看风轮的转动怎样传到发电机</> },
    { id: 't', at: [HUB.x - 7, y0 + 30, HUB.z], ax: 0, name: true, className: 'scene-name -translate-y-1/2', children: '塔筒 90 m' },
    ...(part ? [{ id: 'part', at: [HUB.x - (part === 1 ? 4 : part === 2 ? 8 : 13), HUB.y - 2, HUB.z + 3] as [number, number, number], ax: 0.5, className: 'scene-tag key -translate-y-full', children: PARTS[part] }] : []),
  ]
  const bar = (p: number) => `${Math.max(2, p / 3.2 * 58)}px`
  return (
    <LabShell title="新能源和电网" lessons={LESSONS} current="2" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['2'], VOICE)} actionsLabel="风速"
      stage={<Place at={(part > 0 || (goal === 13 && settled && place === 'ridge')) ? 'l2n' : 'l2'} labels={labels} hide="turbine" scene={place === 'sea' ? 'sea' : 'base'} farm={0.05 + v * 0.02}>
        <Wind2 v={v} spin={spin} pitch={pitchS} dense={place === 'sea' ? 1 : 0} glow={part} onPick={pick} />
      </Place>}
      lesson={<LessonBlock no="2" title="一台风机能发多少电" concept="风速翻一倍，风机发电变八倍" tasks={TASKS} done={T.done} current={task}
        theory={<>
          <p>物理：每秒穿过风轮的空气质量 m = ρAv，它的动能 ½mv² = ½ρAv³，所以风的功率和风速的三次方成正比。风速翻倍，一秒钟穿过风轮的空气多一倍，每一份空气的动能又是四倍，合起来就是八倍。</p>
          <p className="mt-3">风机只能拿走风的功率的一部分，叫风能利用系数，这里取 0.40（理论上限约 0.59）。风太大时风机调节叶片的角度（变桨），只发额定功率 3.0 MW。真实风机的这个系数随风速变，这里取常数。</p>
          <p className="mt-3">化学：由气体的压强、温度和摩尔质量算密度：ρ = pM ÷ RT。3000 m 的高原取 70 kPa、5 ℃，ρ = {f(rR, 3)} kg/m³；海边 101.3 kPa、15 ℃，ρ = {f(rS, 3)} kg/m³。</p>
          <p className="mt-3">地理：海拔越高气压越低、空气越稀薄，同样的风速少发电。山口、垭口的风被两边的山夹住，风速大，所以风电场多建在风特别大的山口、山脊和海边。</p>
        </>} />}
      finale={T.finale && <>
        <p className="text-[18px] leading-snug font-bold">风速翻一倍，风机发电变八倍</p>
        <p className="mt-1.5 text-[14px] leading-relaxed text-white/70">风的功率和风速的三次方成正比：风速翻一倍，风机多发到 8 倍。风太大时风机调桨，只发额定的 3 兆瓦。高原空气稀，同样的风速比海边少发约三成，所以风电要建在风特别大的山口。</p>
      </>}
      panel={<Panel className="px-4 py-4">
        <div className="text-[13px] text-white/60">风机的电功率 · {PLACES2[place].name}</div>
        <div className="mt-1 text-[44px] leading-none font-bold tabular-nums">{f(wp.elec / 1e6, 2)}<span className="ml-1 text-[15px] font-medium text-white/55">MW</span>{wp.capped && <span className="ml-3 text-[14px] font-medium text-[#ffe9a8]">额定封顶</span>}</div>
        <div className="mt-1 font-formula text-[14px] text-white/60">P = 0.40 × ½ρAv³ = 0.40 × {f(wp.wind / 1e6, 2)} MW</div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <ParamTile symbol="v" value={f(v, 1)} unit="m/s 风速" />
          <ParamTile symbol="ρ" value={f(rho, 3)} unit="kg/m³ 空气密度" />
          <ParamTile symbol="A" value={f(sweptArea())} unit="m² 扫风面积" />
          <ParamTile symbol="m" value={f(airPerSecond(v, rho), 1)} unit="t 每秒穿过" />
        </div>
        <div className="mt-2 text-[12.5px] leading-relaxed text-white/60">ρ = pM ÷ RT：{PLACES2[place].p / 1e3} kPa、{PLACES2[place].t} ℃ → {f(rho, 3)}；额定风速 {f(ratedSpeed(rho), 1)} m/s</div>
        <PowerCurve v={v} place={place} seen={{ sea: !!seen.sea10 }} />
        <h2 className="mt-3 text-[12.5px] text-white/55">风机发的电</h2>
        <div className="mt-2 flex h-24 items-end gap-3 rounded-xl bg-white/[0.05] px-3 pt-2 pb-1">
          {([['ridge5', '高原 5', p5], ['ridge10', '高原 10', p10], ['ridge13', '高原 13', p13], ['sea10', '海边 10', s10]] as const).map(([k, name, p]) => (
            <div key={k} className="flex flex-1 flex-col items-center gap-1">
              <span className="text-[11.5px] tabular-nums text-white/75">{seen[k] ? f(p.elec / 1e6, 2) : ''}</span>
              <div className="w-full rounded-t bg-[#3fd0e0] transition-all" style={{ height: seen[k] ? bar(p.elec / 1e6) : '2px', opacity: seen[k] ? 1 : 0.2, background: k === 'sea10' ? '#1aa6c4' : undefined }} />
              <span className="text-[11px] whitespace-nowrap text-white/55">{name}</span>
            </div>
          ))}
        </div>
      </Panel>}
      actions={<>
        {SPEEDS.map(s => <LabButton key={s} primary={next === s} pulse={next === s} disabled={!settled || goal === s} onClick={() => setGoal(s)}>风速 {s} m/s</LabButton>)}
      </>}
      extras={
        <Control label="地点">
          <Segmented label="地点" pulse={next === 'place'} want={next === 'place' ? (task === 'why' ? 'ridge' : 'sea') : null} disabled={!settled} value={place} onChange={v2 => pickPlace(v2 as Place2)} options={(['ridge', 'sea'] as Place2[]).map(k => ({ value: k, label: PLACES2[k].name }))} />
        </Control>
      }
    />
  )
}
