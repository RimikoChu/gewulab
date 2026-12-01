// 新能源和电网 · 第 1 课 一块光伏板能发多少电（样板课）。光伏园区最南边路旁的户外测试台：把组件转到正对太阳，
// 读光照、电压、电流，算效率；让云飘过来再量；把同一张台子换到东部城市的屋顶再量。光照管电流，板温管电压。
import { voiced } from '@/lab-kit/narration'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { useEffect, useState } from 'react'
import { Control, Glass as Panel, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useSlide, useTasks, type Label } from '@/lab-kit'
import { cn } from '@/lib/utils'
import { LESSONS, goLesson } from './lessons'
import { BENCH } from './layout'
import { CLOUD, SITES1, f, moduleCount, moduleOut, type Site1 } from './physics'
import { SUN_AZ, SUN_DIR, moduleNormal } from './solar'
import { BAR, Bench1 } from './scene1'
import { Place } from './world'

const face = moduleOut(1000, 25), east = moduleOut(800, 60), cl = moduleOut(300, 25)
const TASKS: Task[] = [
  { id: 'face', text: '把组件转到正对太阳', note: `照进来 ${f(face.light)} W，电压 ${f(face.U, 1)} V、电流 ${f(face.I, 2)} A，电功率 ${f(face.P)} W` },
  { id: 'eff', text: '记录一次，算出效率', note: `${f(face.P)} ÷ ${f(face.light)} = ${f(face.eff * 100)}%，其余 ${f(face.heat)} W 变成了热` },
  { id: 'cloud', text: '让云飘过来，再记一次', note: `光照降到 300 W/m²，电流 ${f(cl.I, 2)} A，只有 ${f(cl.P)} W` },
  { id: 'east', text: '换到东部城市的屋顶，再记一次', note: `800 W/m²、板温 60 ℃：电流 ${f(east.I, 2)} A、电压 ${f(east.U, 1)} V，只有 ${f(east.P)} W` },
  { id: 'why', text: '换回高原基地，比一比少在哪', note: `光照少两成，板子又热了 35 ℃，电压再降 12%：东部少了 ${f((1 - east.P / face.P) * 100)}%` },
]
type Rec = 'face' | 'cloud' | 'east'
const OFF = 1.0          // 开始时支架偏开太阳的角度（rad）

export default function Lesson1() {
  const T = useTasks('gewu:renewable:1', TASKS)
  const [site, setSite] = useState<Site1>('plateau')
  const [goal, setGoal] = useState(SUN_AZ - OFF)
  const [cloudOn, setCloudOn] = useState(false)
  const [rows, setRows] = useState<Rec[]>([])
  const [tip, setTip] = useState(true)
  const yaw = useSlide(goal, 0.9)
  const ck = useSlide(cloudOn ? 1 : 0, 0.55)
  const facing = Math.abs(yaw - SUN_AZ) < 1e-3
  const cos = facing ? 1 : Math.max(0, moduleNormal(yaw).dot(SUN_DIR))
  const S = SITES1[site], G = S.G * cos * (1 - (1 - CLOUD) * ck), o = moduleOut(G, S.tc)
  const settled = yaw === goal && (ck === 0 || ck === 1)
  const key: Rec | null = !facing ? null : site === 'plateau' ? (cloudOn ? 'cloud' : 'face') : (cloudOn ? null : 'east')
  const resetAll = () => { setSite('plateau'); setGoal(SUN_AZ - OFF); setCloudOn(false); setRows([]); setTip(true); T.reset() }
  useEffect(() => { if (facing) T.check(id => id === 'face') }, [facing])   // eslint-disable-line react-hooks/exhaustive-deps
  const record = () => { if (!key || !settled || rows.includes(key)) return; const n = [...rows, key]; setRows(n); T.check(id => (id === 'eff' && n.includes('face')) || (id === 'cloud' && n.includes('cloud')) || (id === 'east' && n.includes('east'))) }
  const pickSite = (s: Site1) => { setSite(s); if (s === 'plateau' && rows.includes('east')) T.check(id => id === 'why') }
  // 键盘：←→ 转板子，空格记录
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { setTip(false); setGoal(g => { const v = g + (e.key === 'ArrowRight' ? 0.08 : -0.08); return Math.abs(v - SUN_AZ) < 0.05 ? SUN_AZ : v }) }
      if (e.key === ' ') { e.preventDefault(); record() }
    }
    window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on)
  })

  const task = T.current?.id
  type Next = 'face' | 'rec' | 'cloud' | 'site' | null
  let next: Next = null, hint = ''
  if (!task) hint = '光照管电流，板温管电压。'
  else if (!settled) hint = ck > 0 && ck < 1 ? (cloudOn ? '一朵云飘过来…' : '云飘走了…') : '支架在转…'
  else if (task === 'face') { next = 'face'; hint = '拖板子的边，让它正对太阳' }
  else if (task === 'eff') { next = 'rec'; hint = '正对太阳了，记录一次' }
  else if (task === 'cloud') { if (!cloudOn) { next = 'cloud'; hint = '让云飘过来' } else { next = 'rec'; hint = '云遮住了太阳，记录一次' } }
  else if (task === 'east') { if (cloudOn) { next = 'cloud'; hint = '让云飘走' } else if (site !== 'east') { next = 'site'; hint = '把地点换到东部城市屋顶' } else { next = 'rec'; hint = '在东部的屋顶上，记录一次' } }
  else if (task === 'why') { next = 'site'; hint = '换回高原基地，比一比' }

  const pyr = [BENCH.x + 0.55, 2.45, BENCH.z] as [number, number, number]
  const labels: Label[] = [
    { id: 'g', at: pyr, ax: 0, className: 'scene-tag key -translate-y-1/2', children: <><small>光照</small>{f(G)} W/m²</> },
    { id: 't', at: [BENCH.x - 0.3, 1.25, BENCH.z - 0.45], ax: 1, className: 'scene-tag -translate-y-1/2', children: <><small>板温</small>{S.tc} ℃</> },
    { id: 'in', at: [BAR.x, 0.12 + o.light * BAR.k + 0.14, BAR.z], ax: 0.5, className: 'scene-tag -translate-y-1/2', children: <><small>照进来</small>{f(o.light)} W</> },
    { id: 'pe', at: [BAR.x - 0.14, 0.12 + o.P * BAR.k / 2, BAR.z], ax: 1, className: 'scene-tag -translate-y-1/2', style: { color: '#9a6a00' }, children: <><small>变成电</small>{f(o.P)} W</> },
    { id: 'ht', at: [BAR.x - 0.14, 0.12 + (o.P + o.light) * BAR.k / 2, BAR.z], ax: 1, className: 'scene-tag -translate-y-1/2', style: { color: '#b4501a', opacity: o.heat > 30 ? 1 : 0 }, children: <><small>变成热</small>{f(o.heat)} W</> },
    { id: 'm', at: [BENCH.x + 1.45, 1.15, BENCH.z + 0.6], ax: 0, name: true, className: 'scene-name -translate-y-1/2', children: '光伏测试仪' },
    { id: 'pm', at: [BENCH.x + 0.75, 2.62, BENCH.z], ax: 0, name: true, className: 'scene-name -translate-y-1/2', children: '总辐射表' },
    ...(tip ? [{ id: 'tip', at: [BENCH.x + 0.1, 0.25, BENCH.z + 0.7] as [number, number, number], ax: 0.5, className: 'scene-tag -translate-y-1/2', style: { opacity: 0.92 }, children: <><small>提示</small>拖板子的边，让它正对太阳</> }] : []),
  ]
  const rowVal = (k: Rec) => k === 'face' ? face : k === 'cloud' ? cl : east
  return (
    <LabShell title="新能源和电网" lessons={LESSONS} current="1" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['1'], VOICE)} actionsLabel="测试台"
      stage={<Place at="l1" labels={labels} hide="bench" scene={site === 'east' ? 'roof' : 'base'}>
        <Bench1 yaw={yaw} G={G} light={o.light} P={o.P} I={o.I} cloud={ck} ledU={f(o.U, 1)} ledI={f(o.I, 2)} ledP={f(o.P)}
          onYaw={v => { setTip(false); setGoal(Math.abs(v - SUN_AZ) < 0.06 ? SUN_AZ : v) }} onEnd={() => setTip(false)} />
      </Place>}
      lesson={<LessonBlock no="1" title="一块光伏板能发多少电" concept="光伏板把两成多的光能变成电能" tasks={TASKS} done={T.done} current={task}
        theory={<>
          <p>物理：光伏电池把光能直接变成电能。电功率 P = UI；效率 = 电功率 ÷ 照到板上的光功率，光功率 = 光照强度 × 面积。没有变成电的能量变成了热，能量是守恒的。这块组件面积 2.0 m²，正对 1000 W/m² 的阳光时输出 420 W。</p>
          <p className="mt-3">这里做了简化：电流和光照成正比，电压只随板温变（板温每升高 1 ℃，电压降 0.35%），便于看出“光照管电流，温度管电压”。真实组件在弱光下电压也会略降。</p>
          <p className="mt-3">地理：高原海拔高、空气稀薄、水汽少，太阳辐射被大气削弱得少，晴天又多，所以光照强；高原气温低，板子凉，电压高。东部屋顶的 800 W/m² 和 60 ℃ 是为了对比设的值。</p>
          <p className="mt-3">化学：光伏电池的材料是高纯硅，硅是从石英砂（主要成分二氧化硅）里提炼出来的。园区里约 {f(moduleCount() / 1e4)} 万块这样的组件，加起来是 7.0 GW。</p>
        </>} />}
      finale={T.finale && <>
        <p className="text-[18px] leading-snug font-bold">光伏板把两成多的光能变成电能</p>
        <p className="mt-1.5 text-[14px] leading-relaxed text-white/70">正对太阳时，2000 瓦的光照进来，420 瓦变成电，效率 21%，其余变成热。光照决定电流，板子越热电压越低。高原上光照强、气温低，同一块板子比东部的屋顶多发三成多。</p>
      </>}
      panel={<Panel className="px-4 py-4">
        <div className="text-[13px] text-white/60">组件的电功率 · {S.name}{cloudOn ? ' · 云遮住了' : ''}</div>
        <div className="mt-1 text-[44px] leading-none font-bold tabular-nums">{f(o.P)}<span className="ml-1 text-[15px] font-medium text-white/55">W</span><span className="ml-3 text-[15px] font-medium text-white/55">效率 {o.light > 0 ? f(o.eff * 100, 1) : '—'}%</span></div>
        <div className="mt-1 font-formula text-[14px] text-white/60">P = U I = {f(o.U, 1)} V × {f(o.I, 2)} A</div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <ParamTile symbol="G" value={f(G)} unit="W/m² 光照" />
          <ParamTile symbol="t" value={String(S.tc)} unit="℃ 板温" />
          <ParamTile symbol="U" value={f(o.U, 1)} unit="V 电压" />
          <ParamTile symbol="I" value={f(o.I, 2)} unit="A 电流" />
        </div>
        <div className="mt-3 rounded-xl bg-white/[0.06] px-3 py-2 text-[13px] leading-relaxed text-white/75">
          照进来的光功率 2.0 m² × {f(G)} W/m² = <b className="tabular-nums text-white">{f(o.light)} W</b><br />
          变成电 <b className="text-[#f2b631] tabular-nums">{f(o.P)} W</b>，变成热 <b className="text-[#ff8a3d] tabular-nums">{f(o.heat)} W</b>
        </div>
        <h2 className="mt-4 text-[12.5px] text-white/55">记录</h2>
        <table className="mt-2 w-full border-separate border-spacing-y-1 text-[13px]">
          <thead><tr className="text-left text-[12px] text-white/50"><th className="pl-2.5 font-normal">条件</th><th className="text-right font-normal">U / I</th><th className="text-right font-normal">P</th><th className="pr-2 text-right font-normal">效率</th></tr></thead>
          <tbody>{(['face', 'cloud', 'east'] as Rec[]).map(k => { const v = rowVal(k), ok = rows.includes(k); return <tr key={k} className={cn(k === key ? 'bg-[#35c7b3]/20' : 'bg-white/[0.04]', T.finale && (k === 'face' || k === 'east') && 'bg-[#f2b631]/20')}>
            <td className="rounded-l-lg px-2.5 py-1.5">{k === 'face' ? '高原，正对' : k === 'cloud' ? '高原，云' : '东部屋顶'}</td>
            <td className="text-right tabular-nums">{ok ? `${f(v.U, 1)} / ${f(v.I, 2)}` : '—'}</td>
            <td className="text-right tabular-nums">{ok ? `${f(v.P)} W` : '—'}</td>
            <td className="rounded-r-lg pr-2 text-right tabular-nums">{ok ? `${f(v.eff * 100, 1)}%` : '—'}</td></tr> })}</tbody>
        </table>
        {rows.includes('east') && rows.includes('face') && <p className="hint-in mt-2 text-[13px] leading-relaxed text-white/75">东部比高原少 <b className="tabular-nums">{f((1 - east.P / face.P) * 100)}%</b>：光照 × 0.8，电压 × {f(east.U / face.U, 4)}。</p>}
      </Panel>}
      actions={<>
        <LabButton pulse={next === 'face'} disabled={facing || !settled} onClick={() => { setTip(false); setGoal(SUN_AZ) }}>正对太阳</LabButton>
        <LabButton pulse={next === 'cloud'} disabled={!settled} onClick={() => setCloudOn(c => !c)}>{cloudOn ? '云飘走' : '云飘过来'}</LabButton>
        <LabButton primary pulse={next === 'rec'} disabled={!key || !settled || rows.includes(key)} onClick={record}>记录</LabButton>
      </>}
      extras={
        <Control label="地点">
          <Segmented label="地点" pulse={next === 'site'} want={next === 'site' ? (task === 'why' ? 'plateau' : 'east') : null} disabled={!settled} value={site} onChange={v => pickSite(v as Site1)} options={(['plateau', 'east'] as Site1[]).map(k => ({ value: k, label: SITES1[k].name }))} />
        </Control>
      }
    />
  )
}
