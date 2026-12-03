// 产业区位 · 第 5 课 为什么挤在一起。工业园里先只有一座整车厂，再引进到 4 家、8 家、20 家，读每件产品的成本：先降后升。
import { voiced } from '@/lab-kit/narration'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { useEffect, useState } from 'react'
import { Glass, LabButton, LabShell, LessonBlock, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { LESSONS, goLesson } from './lessons'
import { Bill, useAfter } from './moves'
import { LOTS, OUT, ParkModel } from './park'
import { PARK, ground } from './layout'
import { CLUSTER, clusterBest, clusterCost, f, g1 } from './physics'
import { Ask, C, Finale, Head, GO } from './ui'
import { Place } from './world'

const N8 = clusterBest(), c = clusterCost
const TASKS: Task[] = [
  { id: 'one', text: '先读只有 1 家时的成本', note: `${c(1).total} 元，其中分摊的一项就有 ${c(1).share} 元` },
  { id: 'eight', text: '引进到 4 家，再引进到 8 家', note: `${c(4).total} 元，再降到 ${c(8).total} 元` },
  { id: 'twenty', text: '引进到 20 家，看是哪一项涨了', note: `${c(20).total} 元，拥挤的一项从 ${c(8).crowd} 涨到 ${c(20).crowd} 元` },
  { id: 'min', text: '指出成本最低时大约是几家', note: `大约 ${N8} 家，再多就不划算了` },
]
/** 成本—企业数的曲线；记过的点画出来，点一下可以指出最低处 */
function Curve({ n, seen, onPick }: { n: number; seen: number[]; onPick: (n: number) => void }) {
  const X = (k: number) => 34 + (k - 1) * 13, Y = (v: number) => 128 - v / 170 * 116
  const path = (fn: (k: number) => number) => Array.from({ length: 96 }, (_, i) => { const k = 1 + i * 0.2; return `${i ? 'L' : 'M'}${X(k).toFixed(1)} ${Y(fn(k)).toFixed(1)}` }).join('')
  const top = Math.max(...seen)
  return <svg viewBox="0 0 290 152" className="mt-2 w-full">
    {[0, 50, 100, 150].map(v => <g key={v}><line x1={34} x2={284} y1={Y(v)} y2={Y(v)} stroke="#fff" strokeOpacity={v ? 0.1 : 0.45} /><text x={30} y={Y(v) + 4} textAnchor="end" fontSize={11} fill="#fff" fillOpacity={0.6}>{v}</text></g>)}
    {[1, 4, 8, 12, 16, 20].map(k => <text key={k} x={X(k)} y={144} textAnchor="middle" fontSize={11} fill="#fff" fillOpacity={0.6}>{k}</text>)}
    <clipPath id="cc"><rect x={0} y={0} width={X(top) + 1} height={150} style={{ transition: 'width 1s' }} /></clipPath>
    <g clipPath="url(#cc)"><path d={path(k => c(k).share)} fill="none" stroke={C.share} strokeWidth={1.6} strokeOpacity={0.75} /><path d={path(k => c(k).crowd)} fill="none" stroke={C.crowd} strokeWidth={1.6} strokeOpacity={0.75} /><path d={path(k => c(k).total)} fill="none" stroke="#ffe9a8" strokeWidth={3} /></g>
    {[1, 4, 8, 12, 20].filter(k => seen.includes(k) || (k === 12 && top >= 20)).map(k => <g key={k} onClick={() => onPick(k)} style={{ cursor: 'pointer' }}><circle cx={X(k)} cy={Y(c(k).total)} r={16} fill="transparent" /><circle cx={X(k)} cy={Y(c(k).total)} r={k === n ? 6 : 4.2} fill={k === n ? '#35c7b3' : '#ffe9a8'} stroke="#10151a" strokeWidth={1.2} /><text x={X(k) + (k === 1 ? 10 : 0)} y={Y(c(k).total) - 9} textAnchor={k === 1 ? 'start' : 'middle'} fontSize={12} fontWeight={700} fill="#fff">{f(c(k).total)}</text></g>)}
  </svg>
}
const OPT = [{ v: '4', t: '4 家' }, { v: '8', t: '8 家' }, { v: '20', t: '20 家' }] as const

export default function Lesson5() {
  const T = useTasks('gewu:location:5', TASKS)
  const [n, setN] = useState(1), [seen, setSeen] = useState<number[]>([1]), [read, setRead] = useState(false), [pick, setPick] = useState<'4' | '8' | '20' | null>(null)
  const set = useAfter(n, 2, true), out = useAfter(`o${n}`, 3.4, n === 20), b = c(n)
  const resetAll = () => { setN(1); setSeen([1]); setRead(false); setPick(null); T.reset() }
  useEffect(() => { if (set) setSeen(s => s.includes(n) ? s : [...s, n]) }, [set, n])
  const ok = (k: number) => seen.includes(k) && k !== 1
  useEffect(() => { T.check(id => id === 'one' ? read : id === 'eight' ? ok(4) && ok(8) : id === 'twenty' ? ok(20) && (n !== 20 || out) : pick === '8') }, [read, seen, pick, out])   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const on = (e: KeyboardEvent) => { const q = e.key === 'ArrowUp' ? 1 : e.key === 'ArrowDown' ? -1 : 0; if (q) { e.preventDefault(); setN(v => Math.min(CLUSTER.max, Math.max(1, v + q))) } }; window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on) }, [])
  const task = T.current?.id
  let next: 4 | 8 | 20 | 'read' | 'ask' | null = null, hint = ''
  if (!task) hint = '集聚能省钱，挤过了头又费钱。'
  else if (task === 'one') { next = 'read'; hint = '园里只有一座整车厂。看看它的账单' }
  else if (!set || (n === 20 && !out)) hint = n === 20 ? '路口堵上了，有的厂开始往外搬…' : '新的企业正在进园…'
  else if (task === 'eight') { next = ok(4) ? 8 : 4; hint = ok(4) ? '大家分摊，便宜了一半。引进到 8 家' : '路、电、污水都自己扛。引进到 4 家' }
  else if (task === 'twenty') { next = 20; hint = '降到 71 元了。再引进到 20 家试试' }
  else { next = 'ask'; hint = '成本又涨回来了。在右边指出最低处' }
  const bx = PARK.x - 4.75, bz = PARK.z + 0.5, per = 2.3 / 162
  const labels: Label[] = [
    { id: 't', at: [bx, ground(bx, bz) + 0.2 + b.total * per, bz], ax: 0.5, className: 'scene-tag key -translate-y-full', children: <><small>每件成本</small>{set ? g1(Math.round(b.total * 10) / 10) : '…'} 元</> },
    { id: 'n', at: [PARK.x - 1.9, 1.35, PARK.z - 2.6], ax: 0.5, className: 'scene-tag -translate-y-full', children: <><small>园区里</small>{n} 家企业</> },
    { id: 'u', at: [PARK.x + 1.5, 1.0, PARK.z - 2.7], ax: 0, name: true, className: 'scene-name -translate-y-full', children: '变电站' }, { id: 'u2', at: [PARK.x + 3.4, 0.5, PARK.z - 2.2], ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '污水处理厂' },
    ...(n === 1 ? [{ id: 'tip', at: [PARK.x + LOTS[0][0] + 0.6, 0.4, PARK.z + LOTS[0][1]] as [number, number, number], ax: 0, className: 'drag-hint', children: '点空地，加一家' }] : []),
    ...(n === 20 && out ? [{ id: 'mv', at: [PARK.x + OUT[0], 0.8, PARK.z + OUT[1]] as [number, number, number], ax: 0.5, className: 'scene-tag -translate-y-full', children: '搬出去的厂' }, { id: 'jam', at: [PARK.x + 1, 0.45, PARK.z + 1.9] as [number, number, number], ax: 0.5, className: 'scene-tag -translate-y-full', children: <><small>路上</small>堵成一片</> }] : []),
  ]
  const rows: [string, number, string, string][] = [['材料和加工', b.base, C.base, '每家都一样'], ['分摊的公用开支', b.share, C.share, `120 ÷ ${n}`], ['地价工资和堵车', b.crowd, C.crowd, `2 × ${n}`]]
  return (
    <LabShell title="产业区位" lessons={LESSONS} current="5" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['5'], VOICE)} actionsLabel="招商"
      autoStep={() => { if (next === 'ask') { setPick('8'); return true } return false }}
      stage={<Place at={n < 3 ? 'l5a' : 'l5'} labels={labels}>
        <ParkModel n={n} out={out} onLot={i => setN(v => i < v - 1 ? Math.max(1, v - 1) : Math.min(CLUSTER.max, v + 1))} />
        <Bill x={bx} z={bz} segs={[{ v: b.base, c: C.base }, { v: b.share, c: C.share }, { v: b.crowd, c: C.crowd }]} per={per} w={0.4} />
      </Place>}
      lesson={<LessonBlock no="5" title="为什么挤在一起" concept="集聚能省钱，挤过了头又费钱" tasks={TASKS} done={T.done} current={task}
        theory={<>
          <p>有联系的工厂聚在一起，叫工业集聚。它们可以共同使用道路、供电、供水和污水处理这些基础设施，就近协作、交流信息，减少运输费用和能耗，每件产品的成本就降下来。</p>
          <p className="mt-3">集聚过度，地价和工资上涨，交通拥堵，环境压力增大，成本又会回升，一部分企业会向外分散。</p>
          <p className="mt-3">这里每件产品的成本 = 40 + 120 ÷ n + 2n（元），n 是企业数。数字是为了比较大小设的，不代表真实的价格。</p>
        </>} />}
      finale={T.finale && <Finale t="集聚能省钱，挤过了头又费钱">企业集聚可以共用基础设施、就近协作，降低成本；过度集聚会使地价、工资上涨，交通拥堵，成本回升。</Finale>}
      panel={<Glass className="px-4 py-4">
        <Head title={`园里 ${n} 家 · 每件产品的成本`} />
        <div className="mt-1 text-[44px] leading-none font-bold tabular-nums">{set ? g1(Math.round(b.total * 10) / 10) : '—'}<span className="ml-1 text-[15px] font-medium text-white/55">元／件</span></div>
        <div className="mt-3 flex h-5 overflow-hidden rounded-md bg-white/[0.06]">{rows.map(([k, v, col]) => <div key={k} className="h-full transition-all duration-700" style={{ width: `${v / 162 * 100}%`, background: col }} />)}</div>
        <div className="mt-2 flex flex-col gap-1">{rows.map(([k, v, col, how]) => <div key={k} className="flex items-center gap-2 rounded-lg bg-white/[0.05] px-2.5 py-1.5 text-[13.5px]"><i className="size-2.5 flex-none rounded-[3px]" style={{ background: col }} /><span className="min-w-0 flex-1 leading-snug">{k}<small className="ml-1.5 text-[12px] text-white/50">{how}</small></span><b className="text-[16px] tabular-nums">{g1(Math.round(v * 10) / 10)}</b></div>)}</div>
        {task === 'one' && <button onClick={() => setRead(true)} className={`mt-3 flex h-11 w-full items-center justify-center rounded-xl text-[15px] ${GO}`}>看明白了，记下 162 元</button>}
        <h2 className="mt-4 text-[13px] text-white/60">每件成本（元）和园里的企业数</h2>
        <Curve n={n} seen={seen} onPick={k => { if (next === 'ask' && (k === 4 || k === 8 || k === 20)) setPick(String(k) as '4' | '8' | '20'); else setN(k) }} />
        {(task === 'min' || pick) && <div className="mt-2"><Ask q="成本最低时，园里大约有几家？" options={[...OPT]} answer="8" value={pick} onPick={setPick} hot={next === 'ask'} /></div>}
      </Glass>}
      actions={<>
        <LabButton primary={next === 4} pulse={next === 4} disabled={n === 4} onClick={() => { setRead(true); setN(4) }}>引进到 4 家</LabButton>
        <LabButton primary={next === 8} pulse={next === 8} disabled={n === 8} onClick={() => { setRead(true); setN(8) }}>引进到 8 家</LabButton>
        <LabButton primary={next === 20} pulse={next === 20} disabled={n === 20} onClick={() => { setRead(true); setN(20) }}>引进到 20 家</LabButton>
      </>}
      extras={null}
    />
  )
}
