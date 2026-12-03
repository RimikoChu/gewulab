// 医学影像 · 第 7 课 剂量：把四项检查放上对数尺，和天然本底比一比；再到铅门口看离远、挡住各少多少。
import { useEffect, useRef, useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { cn } from '@/lib/utils'
import { useTasks } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { LESSONS, TITLE, goLesson } from './lessons'
import { NARRATION } from './narration'
import { DOOR_LAYERS, EXAMS, bgText, doseRate, type Exam } from './physics'
import Scene7 from './scene7'
import { Big, Finale, H, Row } from './ui'
import { VOICE } from './voice'

const TASKS: Task[] = [
  { id: 'chest', text: '把“胸片”放上尺', note: '约 0.08 mSv，相当于约 10 天的天然本底' },
  { id: 'ct', text: '放上“头部 CT”和“胸部 CT”', note: '约 8 个月、约 2 年：CT 要从许多方向照' },
  { id: 'us', text: '放上“B 超”', note: '放在 0：声波是机械波，不电离' },
  { id: 'far', text: '到铅门口，从 1 m 退到 2 m', note: '剂量率从 100% 变成 25%' },
  { id: 'shut', text: '关上铅门', note: '两个半值层，再剩四分之一：6.25%' },
]
const fmt = (v: number) => +v.toFixed(2) + ''

export default function Lesson7() {
  const T = useTasks('gewu:imaging:7', TASKS)
  const [place, setPlace] = useState<'wall' | 'door'>('wall'), [hung, setHung] = useState(0), [sel, setSel] = useState<Exam | null>(null), [dist, setDist] = useState(1), [shut, setShut] = useState(false), [busy, setBusy] = useState(false)
  const ts = useRef<number[]>([]), wait = (ms: number, f: () => void) => { setBusy(true); ts.current.push(window.setTimeout(() => { setBusy(false); f() }, ms)) }
  useEffect(() => () => { ts.current.forEach(clearTimeout); document.body.style.cursor = '' }, [])
  const hang = () => { if (busy || hung > 3 || place !== 'wall') return; const n = hung + 1; setHung(n); setSel(EXAMS[n - 1].id); wait(1700, () => T.check(i => i === 'chest' ? n >= 1 : i === 'ct' ? n >= 3 : i === 'us' && n >= 4)) }
  const go = (p: 'wall' | 'door') => { if (busy || p === place) return; setPlace(p); wait(1900, () => undefined) }
  const move = (d: number) => { if (busy || place !== 'door' || d === dist) return; setDist(d); wait(1600, () => T.check(i => i === 'far' && d === 2 && !shut)) }
  const door = () => { if (busy || place !== 'door') return; const s = !shut; setShut(s); wait(2200, () => T.check(i => i === 'shut' && s && dist === 2)) }
  const reset = () => { ts.current.forEach(clearTimeout); ts.current = []; setBusy(false); setPlace('wall'); setHung(0); setSel(null); setDist(1); setShut(false); T.reset() }
  const id = T.current?.id, want: 'wall' | 'door' = id === 'far' || id === 'shut' ? 'door' : 'wall', next: 'go' | 'hang' | 'far' | 'shut' | null = busy || !id ? null : place !== want ? 'go' : place === 'wall' ? 'hang' : id === 'far' ? (shut ? 'shut' : 'far') : dist !== 2 ? 'far' : 'shut'
  useEffect(() => {
    const on = (e: KeyboardEvent) => { const o = [1, 2, 4]; if (e.key === 'ArrowUp') move(o[Math.min(2, o.indexOf(dist) + 1)]); else if (e.key === 'ArrowDown') move(o[Math.max(0, o.indexOf(dist) - 1)]); else if (e.key === ' ') { if (place === 'wall') hang(); else door() } else if (/^[1-4]$/.test(e.key) && hung >= +e.key) setSel(EXAMS[+e.key - 1].id); else return; e.preventDefault() }
    window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on)
  })
  const rate = doseRate(dist, shut && dist > 1 ? DOOR_LAYERS : 0), e = EXAMS.find(x => x.id === sel) ?? null
  const hint = T.finale || !T.current ? '离远一些、挡一挡、少待一会儿，受照就少。' : busy ? (place === 'wall' ? '找到它在尺上的位置…' : '看剂量率仪的指针…')
    : next === 'go' ? (want === 'door' ? '再到铅门口，看怎样减少受照' : '回到剂量墙') : next === 'hang' ? (hung === 0 ? '绿牌子是天然本底 1 年。先放“胸片”' : hung === 1 ? '放上“头部 CT”' : hung === 2 ? '放上“胸部 CT”' : '最后一个：“B 超”放在哪儿？')
    : next === 'far' ? '剂量率仪在 1 m 处，读数是 100%。退到 2 m' : shut ? '打开铅门' : '离远一倍，剩四分之一。再关上铅门'
  return <LabShell title={TITLE} lessons={LESSONS} current="7" narration={voiced(NARRATION['7'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={reset} hint={hint} actionsLabel="剂量"
    stage={<Scene7 place={place} hung={hung} sel={sel} onSel={k => { if (EXAMS.findIndex(x => x.id === k) < hung) setSel(k) }} dist={dist} shut={shut} rate={rate} onDist={move} />}
    lesson={<LessonBlock no="7" title="辐射剂量有多少" concept="离远、挡住、少待，受照就少" tasks={TASKS} done={T.done} current={id}
      theory={<>
        <p>X 射线、γ 射线的一个光子，能量是原子电离能的几千倍，能把电子打出来，也能损伤 DNA，叫电离辐射。超声是机械波，磁共振用磁场和无线电波，都不电离。</p>
        <p className="mt-2">人一直受着天然本底辐射，来自宇宙射线、土壤岩石和空气里的氡，全球平均每年约 3 mSv（联合国 2026 年公布，较早的资料写 2.4）。</p>
        <p className="mt-2">离点状的源越远，射线散得越开：</p>
        <p className="font-formula mt-1 text-center text-[17px]">剂量率 ∝ 1 / r²</p>
        <p className="mt-2">屏蔽和第 1 课一样，每过一个半值层少一半。</p>
      </>} />}
    finale={T.finale && <Finale kicker="四项检查、两种办法都试过了" title="各种检查的剂量，差着量级" text="一次胸部 CT 约是一张胸片的七八十倍。减少受照：缩短时间、离远、加屏蔽。检查做不做、做哪一种，由医生按需要来定。" notes="剂量是各国的平均，不同设备和体型会有差别；铅门按两个半值层画，距离缩短了。" />}
    panel={<Glass className="px-4 py-4">
      {place === 'wall' ? <>
        <Big label={e ? `${e.name} · 一次` : '一次检查'} value={e ? (e.dose ? `约 ${e.dose}` : '0') : '—'} unit="mSv" />
        <p className="mt-2 text-center text-[14px] text-[#7fe3d4]">{e ? bgText(e.dose) : ' '}</p>
        <H>四项检查（点一行看说明）</H>
        <div className="flex flex-col gap-1">{EXAMS.map((x, i) => { const on = hung > i; return <button key={x.id} disabled={!on} onClick={() => setSel(x.id)} className={cn('flex h-11 items-center gap-2.5 rounded-xl px-3 text-[13.5px]', sel === x.id ? 'bg-white text-[#10151a]' : 'bg-white/8 enabled:hover:bg-white/14 disabled:text-white/45')}><span className="size-2.5 rounded-sm" style={{ background: x.dose ? '#f0bf2e' : '#9aa7ad' }} /><span className="flex-1 text-left font-semibold">{x.name}</span><span className="tabular-nums opacity-80">{on ? (x.dose ? `约 ${x.dose} mSv` : '0') : '—'}</span></button> })}</div>
        <div className="mt-3 min-h-[58px] rounded-xl bg-white/6 px-3 py-2.5 text-[13.5px] leading-relaxed text-white/85">{e ? (e.dose ? 'X 射线的一个光子，能量是原子电离能的几千倍。它是电离辐射。' : '超声是机械波，靠介质振动传播，不会让原子电离。') : '天然本底：人在地球上生活一年受到的，约 3 mSv。'}</div>
        <p className="mt-2.5 text-[12.5px] leading-relaxed text-white/60">数值是联合国报告里各国的平均，不同设备和体型会有差别。</p>
      </> : <>
        <Big label="剂量率（1 m 处算 100%）" value={fmt(rate)} unit="%" />
        <div className="mt-3 grid grid-cols-2 gap-2"><ParamTile symbol="r" value={String(dist)} unit="m · 离源" /><ParamTile symbol="n" value={shut && dist > 1 ? String(DOOR_LAYERS) : '0'} unit="个半值层" /></div>
        <H>怎么算</H>
        <div className="flex flex-col gap-1"><Row name="离远" text={`(1/${dist})² = ${fmt(doseRate(dist))}%`} on={dist > 1} /><Row name="挡住" text={shut && dist > 1 ? '再 × (1/2)² = 1/4' : '铅门开着，没有挡'} on={shut && dist > 1} /></div>
        <H>铅门开着时（点一行，移过去）</H>
        <div className="grid grid-cols-3 gap-1.5">{[1, 2, 4].map(d => <button key={d} disabled={busy} onClick={() => move(d)} className={cn('h-14 rounded-xl text-[13px] tabular-nums', dist === d ? 'bg-white text-[#10151a]' : 'bg-white/8 hover:bg-white/14')}><b className="block text-[15px]">{d} m</b>{fmt(doseRate(d))}%</button>)}</div>
      </>}
    </Glass>}
    actions={<>
      <LabButton primary={next === 'hang'} pulse={next === 'hang'} disabled={busy || hung > 3 || place !== 'wall'} onClick={hang}>放上下一项</LabButton>
      <LabButton primary={next === 'far'} pulse={next === 'far'} disabled={busy || place !== 'door'} onClick={() => move(dist === 1 ? 2 : 1)}>{dist === 1 ? '退到 2 m' : '回到 1 m'}</LabButton>
      <LabButton primary={next === 'shut'} pulse={next === 'shut'} disabled={busy || place !== 'door'} onClick={door}>{shut ? '打开铅门' : '关上铅门'}</LabButton>
    </>}
    extras={<Control label="在哪儿"><Segmented label="在哪儿" pulse={next === 'go'} want={want} disabled={busy} value={place} onChange={p => go(p as 'wall' | 'door')} options={[{ value: 'wall', label: '剂量墙' }, { value: 'door', label: '铅门口' }]} /></Control>}
  />
}
