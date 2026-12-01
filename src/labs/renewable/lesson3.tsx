// 新能源和电网 · 第 3 课 一座水电站能发多少电。西边峡谷里的水电站，坝下的厂房朝镜头剖开：开一台、两台、三台机组，
// 看水多几倍电就多几倍；再把坝址换到下游平原（落差只有 10 m），三台都开：每秒落下的水一样多，发电却只有十二分之一。
import { voiced } from '@/lab-kit/narration'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { useEffect, useState } from 'react'
import { Control, Glass as Panel, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useSlide, useTasks, type Label } from '@/lab-kit'
import { LESSONS, goLesson } from './lessons'
import { DAM, PH } from './layout'
import { G, HYDRO, f, hydroPower, waterPerKWh } from './physics'
import { Hydro3, RULER } from './scene3'
import { UNIT } from './hydro'
import { Place } from './world'

type Site = 'gorge' | 'plain'
const SITE = { gorge: { name: '峡谷', H: HYDRO.H }, plain: { name: '下游平原', H: HYDRO.Hplain } }
const GW = (n: number, H: number) => hydroPower(n * HYDRO.perUnit, H) / 1e9
const w = waterPerKWh(HYDRO.H)
const TASKS: Task[] = [
  { id: 'one', text: '开一台机组', note: `流量 400 m³/s，发 ${f(GW(1, 120), 2)} GW` },
  { id: 'two', text: '开两台', note: `800 m³/s，${f(GW(2, 120), 2)} GW：水多一倍，电多一倍` },
  { id: 'three', text: '三台都开，算算 1 m³ 水发几度', note: `${f(GW(3, 120), 2)} GW。1 m³ 水从 120 m 落下能发 ${f(w.kwh, 3)} 度，发 1 度要 ${f(w.m3, 2)} m³ 水` },
  { id: 'plain', text: '把坝址换到下游平原，三台都开', note: `每秒还是落下 1200 t 水，只发 ${f(GW(3, 10), 2)} GW` },
  { id: 'why', text: '换回峡谷，比一比', note: `落差是平原的 12 倍，发电也是 12 倍` },
]
const MASK = [0, 2, 5, 7]
const count = (m: number) => (m & 1) + ((m >> 1) & 1) + ((m >> 2) & 1)

export default function Lesson3() {
  const T = useTasks('gewu:renewable:3', TASKS)
  const [site, setSite] = useState<Site>('gorge')
  const [mask, setMask] = useState(0)
  const [seen, setSeen] = useState<Record<string, boolean>>({})
  const n = count(mask), H = SITE[site].H, Q = n * HYDRO.perUnit
  const Pshow = useSlide(GW(n, H), GW(3, H) / 2)   // 峡谷、平原都用约 2 秒升到满功率，讲解和动作的节奏一样
  const settled = Math.abs(Pshow - GW(n, H)) < 1e-9
  const resetAll = () => { setSite('gorge'); setMask(0); setSeen({}); T.reset() }
  useEffect(() => {
    if (!settled || n === 0) return
    const k = `${site}${n}`
    setSeen(s => s[k] ? s : { ...s, [k]: true })
    T.check(id => id === T.current?.id && ((id === 'one' && k === 'gorge1') || (id === 'two' && k === 'gorge2') || (id === 'three' && k === 'gorge3') || (id === 'plain' && k === 'plain3')))
  }, [settled, n, site])   // eslint-disable-line react-hooks/exhaustive-deps
  const pickSite = (s: Site) => { setSite(s); setMask(0); if (s === 'gorge' && seen.plain3) T.check(id => id === 'why') }
  const open = (k: number) => setMask(MASK[k])
  const toggle = (i: number) => setMask(m => m ^ (1 << i))
  useEffect(() => { const on = (e: KeyboardEvent) => { if (e.key === '1' || e.key === '2' || e.key === '3') open(+e.key) }; window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on) }, [])

  const task = T.current?.id
  type Next = 1 | 2 | 3 | 'site' | null
  let next: Next = null, hint = ''
  if (!task) hint = '水越多、落得越高，发电越多。'
  else if (!settled) hint = Pshow < GW(n, H) ? '导叶打开，机组在升速…' : '机组在减速停下…'
  else if (task === 'one') { next = 1; hint = '开一台机组' }
  else if (task === 'two') { next = 2; hint = '再开一台，两台一起发' }
  else if (task === 'three') { next = 3; hint = '三台机组都开' }
  else if (task === 'plain') { if (site !== 'plain') { next = 'site'; hint = '把坝址换到下游平原' } else { next = 3; hint = '在平原上，三台机组都开' } }
  else if (task === 'why') { next = 'site'; hint = '换回峡谷，比一比' }

  const gorge = site === 'gorge', top = gorge ? DAM.up : DAM.down + 10
  const labels: Label[] = [
    { id: 'h', at: [RULER.x - 3, Math.min((top + DAM.down) / 2, DAM.down + 30), RULER.z], ax: 1, className: 'scene-tag key -translate-y-1/2', children: <><small>{gorge ? '落差（上游水面到下游水面）' : '落差'}</small>{H} m</> },
    { id: 'up', at: [RULER.x + 4, top + 2, RULER.z], ax: 0, className: 'scene-tag -translate-y-full', children: <><small>{gorge ? '上游水面（水库）' : '闸上游水面'}</small></> },
    { id: 'dn', at: [RULER.x + 4, DAM.down - 1, RULER.z], ax: 0, className: 'scene-tag', children: <><small>下游水面</small></> },
    { id: 'p', at: [PH.x0 - 4, UNIT.gen + 10, UNIT.z], ax: 1, className: 'scene-tag -translate-y-1/2', children: <><small>发电</small>{f(Pshow, 2)} GW</> },
    ...(gorge ? [
      { id: 'n1', at: [PH.units[0] - 9, 0, PH.z0 - 18] as [number, number, number], ax: 1, name: true, className: 'scene-name -translate-y-1/2', children: '压力钢管' },
      { id: 'n2', at: [PH.units[0] - 8, UNIT.y + 1, UNIT.z] as [number, number, number], ax: 1, name: true, className: 'scene-name -translate-y-1/2', children: '蜗壳和转轮' },
      { id: 'n3', at: [PH.units[2] + 8, UNIT.gen + 3, UNIT.z] as [number, number, number], ax: 0, name: true, className: 'scene-name -translate-y-1/2', children: '发电机' },
      { id: 'n4', at: [PH.units[2] + 6, UNIT.y - 13, PH.z1 + 6] as [number, number, number], ax: 0, name: true, className: 'scene-name -translate-y-1/2', children: '尾水管' },
      { id: 'tip', at: [PH.units[1], 8, PH.z0 - 22] as [number, number, number], ax: 0.5, name: true, className: 'scene-tag -translate-y-1/2', children: <><small>提示</small>点钢管，开关这一台机</> },
    ] : []),
  ]
  const recs: [string, string, number][] = [['gorge1', '峡谷 一台', GW(1, 120)], ['gorge2', '峡谷 两台', GW(2, 120)], ['gorge3', '峡谷 三台', GW(3, 120)], ['plain3', '平原 三台', GW(3, 10)]]
  return (
    <LabShell title="新能源和电网" lessons={LESSONS} current="3" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['3'], VOICE)} actionsLabel="机组"
      stage={<Place at="l3" labels={labels} hide="powerhouse" scene={gorge ? 'base' : 'plain'} units={mask}>
        <Hydro3 mask={mask} gorge={gorge} onPen={toggle} />
      </Place>}
      lesson={<LessonBlock no="3" title="一座水电站能发多少电" concept="水越多、落得越高，发电越多" tasks={TASKS} done={T.done} current={task}
        theory={<>
          <p>物理：水从高处落下，重力势能变成动能，推动水轮机转动，水轮机带着发电机发电。每秒落下的水的质量是 ρQ，每秒放出的势能是 ρQgH，发电功率 P = ηρgQH，η 是总效率（这里取 0.90）。</p>
          <p className="mt-3">地理：水能的大小看流量和落差。河流从高原、山地流下的峡谷段落差集中，两岸是坚硬的岩石，适合建高坝；下游平原河段水多，落差却小。河流的流量随季节变：汛期水多，枯水期水少。</p>
          <p className="mt-3">1 m³ 水的质量是 1.0 × 10³ kg，从 120 m 落下能发 0.90 × 1.0 × 10³ × {G} × 120 ÷ 3.6 × 10⁶ ≈ {f(w.kwh, 3)} 度电。</p>
        </>} />}
      finale={T.finale && <>
        <p className="text-[18px] leading-snug font-bold">水越多、落得越高，发电越多</p>
        <p className="mt-1.5 text-[14px] leading-relaxed text-white/70">水电站把水的势能变成电能，功率等于效率乘水的密度、g、流量和落差。三台机全开，每秒 1200 吨水落下 120 米，发 1.27 吉瓦。同样多的水在平原上只落 10 米，只发 0.11 吉瓦，所以水电站多建在落差集中的峡谷。</p>
      </>}
      panel={<Panel className="px-4 py-4">
        <div className="text-[13px] text-white/60">水电站的发电功率 · {SITE[site].name} · 开 {n} 台</div>
        <div className="mt-1 text-[44px] leading-none font-bold tabular-nums">{f(Pshow, 2)}<span className="ml-1 text-[15px] font-medium text-white/55">GW</span></div>
        <div className="mt-1 font-formula text-[13.5px] text-white/60">P = ηρgQH = 0.90 × 1.0×10³ × {G} × {Q} × {H}</div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <ParamTile symbol="Q" value={String(Q)} unit="m³/s 流量" />
          <ParamTile symbol="H" value={String(H)} unit="m 落差" />
          <ParamTile symbol="η" value="0.90" unit="总效率" />
          <ParamTile symbol="m" value={String(Q)} unit="t 每秒落下的水" />
        </div>
        <div className="mt-3 rounded-xl bg-white/[0.06] px-3 py-2 text-[13px] leading-relaxed text-white/75">
          1 m³ 水落下 {H} m 发 <b className="tabular-nums text-white">{f(waterPerKWh(H).kwh, 3)}</b> 度；发 1 度要 <b className="tabular-nums text-white">{f(waterPerKWh(H).m3, 2)}</b> m³ 水
        </div>
        <h2 className="mt-4 text-[12.5px] text-white/55">发电功率（GW）</h2>
        <div className="mt-2 flex flex-col gap-1.5">
          {recs.map(([k, name, p]) => <div key={k} className="flex items-center gap-2 text-[12.5px]">
            <span className="w-16 flex-none text-white/60">{name}</span>
            <div className="h-3.5 flex-1 rounded bg-white/[0.06]"><div className="h-full rounded bg-[#3d8bff] transition-all" style={{ width: seen[k] ? `${p / 1.3 * 100}%` : '0%' }} /></div>
            <span className="w-10 flex-none text-right tabular-nums">{seen[k] ? f(p, 2) : '—'}</span>
          </div>)}
        </div>
      </Panel>}
      actions={<>
        <LabButton pulse={next === 1} disabled={!settled || n === 1} onClick={() => open(1)}>开一台机</LabButton>
        <LabButton pulse={next === 2} disabled={!settled || n === 2} onClick={() => open(2)}>开两台机</LabButton>
        <LabButton primary pulse={next === 3} disabled={!settled || n === 3} onClick={() => open(3)}>开三台机</LabButton>
      </>}
      extras={
        <Control label="坝址">
          <Segmented label="坝址" pulse={next === 'site'} want={next === 'site' ? (task === 'why' ? 'gorge' : 'plain') : null} disabled={!settled} value={site} onChange={v => pickSite(v as Site)} options={(['gorge', 'plain'] as Site[]).map(k => ({ value: k, label: SITE[k].name }))} />
        </Control>
      }
    />
  )
}
