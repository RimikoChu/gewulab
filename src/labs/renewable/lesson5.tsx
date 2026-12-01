// 新能源和电网 · 第 5 课 电站建在哪。升到基地上空，四块候选地都标出来了：基地还要再建 1 GW，光伏建哪、风电建哪？
// 点一块地，按“建在这里”：能建的地旁边长出一根柱子（1 GW 一年发多少电）；基本农田、自然保护区条件再好也不建。
import { voiced } from '@/lab-kit/narration'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { useEffect, useRef, useState } from 'react'
import { Control, Glass as Panel, LabButton, LabShell, LessonBlock, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { cn } from '@/lib/utils'
import { LESSONS, goLesson } from './lessons'
import { SITE_POS } from './layout'
import { EAST_RAD, SITES, f, siteYield, type Kind, type SiteKey } from './physics'
import { SY, Sites5, type Build } from './scene5'
import { Place } from './world'

const Y = (k: SiteKey, kind: Kind) => siteYield(k, kind)
const KIND: Record<Kind, string> = { pv: '光伏', wind: '风电' }
const TASKS: Task[] = [
  { id: 'pvA', text: '在戈壁滩 A 建光伏', note: `一年 ${f(Y('A', 'pv').hours)} 小时，1 GW 发 ${f(Y('A', 'pv').yi, 2)} 亿度` },
  { id: 'pvB', text: '在山口 B 也试试光伏', note: `${f(Y('B', 'pv').hours)} 小时，比 A 少，坡又陡：光伏还是放在 A` },
  { id: 'pvC', text: '在河谷农田 C 建光伏', note: '不让建：这是基本农田' },
  { id: 'wind', text: '在山口 B 建风电，再放到 A 比一比', note: `B 一年 ${f(Y('B', 'wind').hours)} 小时、${f(Y('B', 'wind').yi, 2)} 亿度；放到 A 只有 ${f(Y('A', 'wind').yi, 2)} 亿度` },
  { id: 'windD', text: '在湖边湿地 D 建风电，再比一比', note: `风不差（${f(Y('D', 'wind').hours)} 小时），还是不让建：这里是自然保护区` },
]
const ORDER: SiteKey[] = ['A', 'B', 'C', 'D']
const EMPTY: Record<SiteKey, Build> = { A: { pv: 0, wind: 0, red: null }, B: { pv: 0, wind: 0, red: null }, C: { pv: 0, wind: 0, red: null }, D: { pv: 0, wind: 0, red: null } }

export default function Lesson5() {
  const T = useTasks('gewu:renewable:5', TASKS)
  const [kind, setKind] = useState<Kind>('pv')
  const [sel, setSel] = useState<SiteKey | null>(null)
  const [builds, setBuilds] = useState<Record<SiteKey, Build>>(EMPTY)
  const [done, setDone] = useState<Record<string, boolean>>({})     // 键：A-pv 等；建成或被退回
  const [cmp, setCmp] = useState(false)
  const [busy, setBusy] = useState(false)
  const raf = useRef(0)
  useEffect(() => () => cancelAnimationFrame(raf.current), [])
  const resetAll = () => { cancelAnimationFrame(raf.current); setKind('pv'); setSel(null); setBuilds(EMPTY); setDone({}); setCmp(false); setBusy(false); T.reset() }
  /** 建：铺开（或竖起）用 2 秒；不能建的铺到一半变红，再退回 */
  const build = () => {
    if (!sel || busy) return
    const k = sel, kd = kind, y = Y(k, kd), key = `${k}-${kd}`
    if (done[key]) return
    setBusy(true)
    const t0 = performance.now(), dur = y.ok ? 2000 : 3200
    const frame = (now: number) => {
      const u = Math.min(1, (now - t0) / dur)
      const amt = y.ok ? u : u < 0.45 ? u / 0.45 * 0.55 : u < 0.7 ? 0.55 : 0.55 * (1 - (u - 0.7) / 0.3)
      setBuilds(b => ({ ...b, [k]: { ...b[k], [kd]: amt, red: !y.ok && u > 0.42 ? kd : b[k].red } }))
      if (u < 1) { raf.current = requestAnimationFrame(frame); return }
      setBusy(false)
      const n = { ...done, [key]: true }; setDone(n)
      T.check(id => id === T.current?.id && ((id === 'pvA' && n['A-pv']) || (id === 'pvB' && n['B-pv']) || (id === 'pvC' && n['C-pv']) || (id === 'wind' && n['B-wind'] && n['A-wind'])))
    }
    raf.current = requestAnimationFrame(frame)
  }
  const compare = () => { setCmp(true); if (done['D-wind']) T.check(id => id === 'windD') }
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') setSel(s => ORDER[(ORDER.indexOf(s ?? 'D') + (e.key === 'ArrowRight' ? 1 : 3)) % 4])
      if (e.key === ' ') { e.preventDefault(); build() }
    }
    window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on)
  })

  const task = T.current?.id
  // 每个任务要在哪块地、建什么
  const goal: [SiteKey, Kind] | null = task === 'pvA' ? ['A', 'pv'] : task === 'pvB' ? ['B', 'pv'] : task === 'pvC' ? ['C', 'pv'] : task === 'wind' ? (done['B-wind'] ? ['A', 'wind'] : ['B', 'wind']) : task === 'windD' ? ['D', 'wind'] : null
  type Next = 'kind' | 'pick' | 'build' | 'cmp' | null
  let next: Next = null, hint = ''
  if (!task) hint = '光照强、风大、地能用、离网近。'
  else if (busy) hint = builds[sel ?? 'A'].red ? '这块地不能建，退回去…' : '正在建…'
  else if (task === 'windD' && done['D-wind']) { next = 'cmp'; hint = '比一比几块地一年发的电' }
  else if (goal && kind !== goal[1]) { next = 'kind'; hint = `把要建的换成${KIND[goal[1]]}` }
  else if (goal && sel !== goal[0]) { next = 'pick'; hint = `点一块地：${goal[0]} ${SITES[goal[0]].name}` }
  else if (goal) { next = 'build'; hint = `在 ${goal[0]} ${SITES[goal[0]].name}建${KIND[goal[1]]}` }

  const cols = (Object.keys(done) as string[]).filter(k => Y(k[0] as SiteKey, k.slice(2) as Kind).ok).map(k => ({ k: k[0] as SiteKey, kind: k.slice(2) as Kind, yi: Y(k[0] as SiteKey, k.slice(2) as Kind).yi }))
  const labels: Label[] = ORDER.map(k => {
    const s = SITES[k], p = SITE_POS[k], ban = builds[k].red
    return { id: k, at: [p.x, SY(k) + 40, p.z] as [number, number, number], ax: 0.5, className: cn('scene-tag -translate-y-full !whitespace-normal', sel === k && 'key'), style: { width: sel === k ? 210 : 172, lineHeight: 1.35 },
      children: <><div className="text-[15px]">{k} {s.name}</div>
        <div className="text-[12.5px] font-medium opacity-80"><span className={cn(kind === 'pv' && 'underline decoration-2 underline-offset-2')}>年辐射 {s.rad}</span> · <span className={cn(kind === 'wind' && 'underline decoration-2 underline-offset-2')}>风 {s.v.toFixed(1)} m/s</span></div>
        <div className="text-[12.5px] font-medium opacity-80">坡{s.slope} · {s.land} · 离升压站 {s.km} km</div>
        {ban && <div className="mt-0.5 text-[13.5px] font-bold text-[#c8372d]" style={{ color: sel === k ? '#ffd2c8' : undefined }}>{s.ban}</div>}</> }
  })
  const sy = sel ? Y(sel, kind) : null
  return (
    <LabShell title="新能源和电网" lessons={LESSONS} current="5" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['5'], VOICE)} actionsLabel="候选地"
      autoStep={() => { if (next === 'pick' && goal) { setSel(goal[0]); return true } return false }}
      stage={<Place at="l5" labels={labels}><Sites5 builds={builds} cols={cols} sel={sel} onPick={k => !busy && setSel(k)} /></Place>}
      lesson={<LessonBlock no="5" title="电站建在哪" concept="光照强、风大、地能用、离网近" tasks={TASKS} done={T.done} current={task}
        theory={<>
          <p>地理：工业区位因素。自然因素有太阳辐射、风速、地形坡度；社会经济因素有土地的类型和价格、离电网的远近、交通；还要保护生态：不占基本农田，避开自然保护区。</p>
          <p className="mt-3">物理：年发电量 = 装机功率 × 年利用小时数。光伏的年利用小时 = 年辐射 ÷ 1 kW/m² × 0.85（1 kW/m² 是组件铭牌的光照条件，0.85 是系统效率），比如 A：1900 × 0.85 = 1615 h。1 GW 一年发 1 × 10⁶ kW × 1615 h = 16.15 亿度。</p>
          <p className="mt-3">风电的年利用小时由年平均风速估算：风速按瑞利分布，配上第 2 课高原风机的功率曲线求平均功率，再乘一年 8760 h，约数，没有扣尾流、检修和限电。对照：东部城市屋顶年辐射约 {EAST_RAD} kW·h/m²，只有 {f(EAST_RAD * 0.85)} h。四块地的数据是这块基地的测量记录，只比发电量，不比电价和造价。</p>
        </>} />}
      finale={T.finale && <>
        <p className="text-[18px] leading-snug font-bold">光照强、风大、地能用、离网近</p>
        <p className="mt-1.5 text-[14px] leading-relaxed text-white/70">选址先看自然条件：光伏要光照强，风电要风大，所以光伏放在平坦的戈壁滩，风电放在山口。再看能不能用：基本农田和自然保护区，条件再好也不建。最后看离电网近不近。</p>
      </>}
      panel={<Panel className="px-4 py-4">
        <div className="text-[13px] text-white/60">再建 1 GW{KIND[kind]} · {sel ? `${sel} ${SITES[sel].name}` : '先点一块地'}</div>
        {sy && sel ? (sy.ok ? <>
          <div className="mt-1 text-[40px] leading-none font-bold tabular-nums">{f(sy.yi, 2)}<span className="ml-1 text-[15px] font-medium text-white/55">亿度 / 年</span></div>
          <div className="mt-1 text-[13px] text-white/65">一年利用约 <b className="tabular-nums text-white">{f(sy.hours)}</b> 小时 · {kind === 'pv' ? `年辐射 ${SITES[sel].rad} × 0.85` : `年平均风速 ${SITES[sel].v.toFixed(1)} m/s`}</div>
        </> : <div className="mt-2 rounded-xl bg-[#ff6b6b]/20 px-3 py-2.5 text-[15px] font-semibold">{SITES[sel].ban}</div>) : <div className="mt-2 text-[14px] text-white/60">点地图上的一块候选地。</div>}
        <h2 className="mt-4 text-[12.5px] text-white/55">比一比：1 GW 一年发多少（亿度）</h2>
        <div className="mt-2 flex flex-col gap-1.5">
          {(['A-pv', 'B-pv', 'C-pv', 'A-wind', 'B-wind', 'D-wind'] as const).map(key => {
            const k = key[0] as SiteKey, kd = key.slice(2) as Kind, y = Y(k, kd), ok = done[key]
            return <div key={key} className={cn('flex items-center gap-2 text-[12.5px]', cmp && ok && y.ok && 'font-semibold')}>
              <span className="w-[74px] flex-none text-white/65">{k} {KIND[kd]}</span>
              <div className="h-3.5 flex-1 rounded bg-white/[0.06]">{ok && y.ok && <div className="h-full rounded transition-all" style={{ width: `${y.yi / 30 * 100}%`, background: kd === 'pv' ? '#f2b631' : '#3fd0e0' }} />}</div>
              <span className="w-12 flex-none text-right tabular-nums">{ok ? (y.ok ? f(y.yi, 2) : '不建') : '—'}</span>
            </div>
          })}
        </div>
        {cmp && <p className="hint-in mt-3 text-[13px] leading-relaxed text-white/75">光伏放在 A（光照最强、地平、是戈壁），风电放在 B（山口风最大）。C、D 不建。</p>}
      </Panel>}
      actions={<>
        <LabButton primary pulse={next === 'build'} disabled={!sel || busy || !!done[`${sel}-${kind}`]} onClick={build}>建在这里</LabButton>
        <LabButton pulse={next === 'cmp'} disabled={busy} onClick={compare}>比一比</LabButton>
      </>}
      extras={
        <Control label="建什么">
          <Segmented label="建什么" pulse={next === 'kind'} want={next === 'kind' && goal ? goal[1] : null} disabled={busy} value={kind} onChange={v => setKind(v as Kind)} options={(['pv', 'wind'] as Kind[]).map(k => ({ value: k, label: KIND[k] }))} />
        </Control>
      }
    />
  )
}
