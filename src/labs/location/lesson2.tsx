// 产业区位 · 第 2 课 离城多远种什么。把一座农场依次放到离城 10、30、55 km 处，比较种蔬菜、水果、粮食每亩的净收益；
// 画出三条收益线，沙盘上分出三圈；修通高速和冷链以后，菜地一直铺到远处。
import { voiced } from '@/lab-kit/narration'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { useEffect, useMemo, useState } from 'react'
import * as THREE from 'three'
import { Glass, LabButton, LabShell, LessonBlock, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { LESSONS, goLesson } from './lessons'
import { Farm, Rings } from './farm'
import { Fleet, Mover, useAfter } from './moves'
import { CITY, farmX, farmZ, ground } from './layout'
import { FARMS, FARM_KEYS, STOPS, bestCrop, edges, f, farmIncome, type FarmKey } from './physics'
import { Ask, C, Finale, Head, Legend } from './ui'
import { Bars } from './bars'
import { Place, type SpotKey } from './world'

const COL: Record<FarmKey, string> = { veg: C.veg, fruit: C.fruit, grain: C.grain }
const TASKS: Task[] = [
  { id: 'd10', text: '把农场放到离城 10 km，读三个数', note: '蔬菜 4500 元最高，城边种菜最合算' },
  { id: 'far', text: '再放到 30 km 和 55 km，比一比', note: '30 km 水果 2000 最高；55 km 粮食 950 最高，种菜倒赔 2250' },
  { id: 'lines', text: '画出三条收益线，读两个分界', note: '25 km 以内种菜，25 到 50 km 种水果，再远种粮' },
  { id: 'cold', text: '修通高速和冷链，再看 55 km 处', note: '蔬菜从倒赔 2250 变成赚 3250，又是最高' },
  { id: 'why', text: '说出是哪个区位因素变了', note: '变的是交通运输和保鲜技术，土地没有变' },
]
const ASK = [{ v: 'soil', t: '气候和土壤' }, { v: 'road', t: '交通和科技' }, { v: 'man', t: '劳动力' }] as const
type Pick = typeof ASK[number]['v']
/** 收益—距离图：横轴离城 0–80 km，纵轴每亩净收益 */
function Lines({ cold, d, show }: { cold: boolean; d: number | null; show: boolean }) {
  const X = (k: number) => 34 + k * 3.1, Y = (v: number) => 92 - v / 6000 * 84, e = edges(cold)
  return <svg viewBox="0 0 290 158" className="mt-2 w-full">
    {[0, 2000, 4000, 6000].map(v => <g key={v}><line x1={34} x2={284} y1={Y(v)} y2={Y(v)} stroke="#fff" strokeOpacity={v ? 0.1 : 0.45} /><text x={30} y={Y(v) + 4} textAnchor="end" fontSize={11} fill="#fff" fillOpacity={0.6}>{v}</text></g>)}
    {[20, 40, 60, 80].map(k => <text key={k} x={X(k)} y={153} textAnchor="middle" fontSize={11} fill="#fff" fillOpacity={0.6}>{k}</text>)}<text x={36} y={153} fontSize={11} fill="#fff" fillOpacity={0.6}>离城 km</text>
    {show && FARM_KEYS.map(k => { const y0 = farmIncome(k, 0, cold), end = Math.min(80, k === 'veg' && !cold ? 64 : 80); return <line key={k} x1={X(0)} y1={Y(y0)} x2={X(end)} y2={Y(farmIncome(k, end, cold))} stroke={COL[k]} strokeWidth={2.6} strokeLinecap="round" /> })}
    {show && e.filter(q => q <= 80).map(q => <g key={q}><line x1={X(q)} x2={X(q)} y1={6} y2={140} stroke="#ffe9a8" strokeDasharray="3 4" strokeOpacity={0.8} /><text x={X(q) + 3} y={15} fontSize={12} fontWeight={700} fill="#ffe9a8">{q} km</text></g>)}
    {d !== null && FARM_KEYS.map(k => { const v = farmIncome(k, d, cold); return <circle key={k} cx={X(d)} cy={Math.min(146, Y(v))} r={4} fill={COL[k]} stroke="#10151a" strokeWidth={1.2} /> })}
  </svg>
}

export default function Lesson2() {
  const T = useTasks('gewu:location:2', TASKS)
  const [d, setD] = useState<number | null>(null), [rows, setRows] = useState<number[]>([]), [lines, setLines] = useState(false), [cold, setCold] = useState(false), [ans, setAns] = useState<Pick | null>(null), [touched, setTouched] = useState(false), [near, setNear] = useState(false)
  const set = useAfter(`${d}-${cold}`, 1.7, d !== null)          // 农场放稳了，账单才出来
  const grown = useAfter(`cold${cold}`, 3, cold)
  const resetAll = () => { setD(null); setRows([]); setLines(false); setCold(false); setAns(null); setTouched(false); setNear(false); T.reset() }
  const nextStop = STOPS.find(s => !rows.includes(s)) ?? null
  const go = () => { if (nextStop !== null) { setD(nextStop); setNear(true) } }
  useEffect(() => { if (set && d !== null && !cold && (STOPS as readonly number[]).includes(d)) setRows(r => r.includes(d) ? r : [...r, d]) }, [set, d, cold])
  useEffect(() => { T.check(id => id === 'd10' ? rows.includes(10) : id === 'far' ? rows.includes(30) && rows.includes(55) : id === 'lines' ? lines : id === 'cold' ? cold && grown && d === 55 : ans === 'road' && cold) }, [rows, lines, cold, grown, d, ans])   // eslint-disable-line react-hooks/exhaustive-deps
  const open = () => { setCold(true); setD(55); setNear(false) }
  const nudge = (q: number) => { setTouched(true); setNear(false); setD(v => Math.min(60, Math.max(10, Math.round(((v ?? 10) + q) / 5) * 5))) }
  useEffect(() => { const on = (e: KeyboardEvent) => { if (e.key === 'ArrowLeft') { e.preventDefault(); nudge(5) } if (e.key === 'ArrowRight') { e.preventDefault(); nudge(-5) } }; window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on) }, [])   // eslint-disable-line react-hooks/exhaustive-deps

  const task = T.current?.id, busy = d !== null && !set
  let next: 'go' | 'lines' | 'cold' | 'ask' | null = null, hint = ''
  if (!task) hint = '交通和保鲜技术进步，农田离市场可以更远。'
  else if (busy) hint = '农场正在搬过去…'
  else if (task === 'd10' || task === 'far') { next = 'go'; hint = nextStop === 10 ? '先把农场放到离城 10 km' : nextStop === 30 ? '蔬菜最高。往外走，放到 30 km' : '水果最高了。再往外，放到 55 km' }
  else if (task === 'lines') { next = 'lines'; hint = '种菜倒赔了。把三条收益线画出来' }
  else if (task === 'cold') { if (cold) hint = '高速通了，冷藏车跑起来，菜地往外铺…'; else { next = 'cold'; hint = '分出了三圈。修通高速和冷链，再看 55 km 处' } }
  else { next = 'ask'; hint = '想一想，是哪个区位因素变了' }

  const x = farmX(d ?? 10), z = farmZ(x), best = d === null ? null : bestCrop(d, cold)
  const ruler = useMemo(() => { const p: THREE.Vector3[] = []; for (let k = 0; k <= 60; k += 1) { const a = CITY.x - k * 0.6, b = farmZ(a); p.push(new THREE.Vector3(a, Math.max(ground(a, b), 0.16) + 0.2, b)) } return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 160, 0.045, 8) }, [])
  const view: SpotKey = cold && grown && d === 55 ? 'f55' : near && (d === 10 || d === 30 || d === 55) ? `f${d}` : d === null ? 'l2d' : 'l2'
  const arcs = useMemo(() => [25, 50].map(k => { const R = k * 0.6, seg: THREE.Vector3[][] = [[]]; for (let i = 0; i <= 240; i++) { const t = i / 240 * Math.PI * 2, a = CITY.x + R * Math.cos(t), b = CITY.z + R * Math.sin(t); if (Math.abs(b) > 12.9 || a > 31.4 || a < -35.8) { if (seg[seg.length - 1].length) seg.push([]); continue } seg[seg.length - 1].push(new THREE.Vector3(a, Math.max(ground(a, b), 0.05) + 0.1, b)) } return seg.filter(q => q.length > 6).map(q => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(q), q.length * 2, 0.06, 6)) }).flat(), [])
  const labels: Label[] = [
    { id: 'city', at: [CITY.x, 2.9, CITY.z], ax: 0.5, className: 'scene-tag -translate-y-full', children: '城市' },
    ...(d !== null ? [{ id: 'd', at: [x, ground(x, z) + 0.3, z + 1.1] as [number, number, number], ax: 0.5, className: 'scene-tag key', children: <><small>离城</small>{d} km</> }] : [{ id: 'f0', at: [x, 1.9, z] as [number, number, number], ax: 0.5, className: 'scene-tag -translate-y-full', children: <><small>农场</small>等着选地方</> }]),
    ...(lines ? [{ id: 'r1', at: [10.4, 0.4, 9] as [number, number, number], ax: 0.5, className: 'scene-tag', children: <><small>{cold ? '菜地一直铺到远处' : '25 km 以内'}</small>蔬菜</> }, ...(cold ? [] : [{ id: 'r2', at: [-3.6, 0.6, 8.2] as [number, number, number], ax: 0.5, className: 'scene-tag', children: <><small>25–50 km</small>水果</> }, { id: 'r3', at: [-12.8, 1, 4.6] as [number, number, number], ax: 0.5, className: 'scene-tag', children: <><small>50 km 以外</small>粮食</> }])] : []),
    ...(set && d !== null && view !== 'l2' ? FARM_KEYS.map((k, i): Label => ({ id: `b${k}`, at: [x + 2.65 + (i - 1) * 0.85, ground(x + 2.65, z) + 0.1 + Math.abs(farmIncome(k, d, cold)) / 2100, z + 0.1], ax: 0.5, className: `scene-tag -translate-y-full ${k === best ? 'key' : ''}`, children: f(farmIncome(k, d, cold)) })) : []),
    ...(set && !touched && rows.length < 2 ? [{ id: 'drag', at: [x - 1.5, 0.9, z + 0.6] as [number, number, number], ax: 1, className: 'drag-hint', children: '农场可以左右拖' }] : []),
  ]
  return (
    <LabShell title="产业区位" lessons={LESSONS} current="2" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['2'], VOICE)} actionsLabel="农场"
      autoStep={() => { if (next === 'ask') { setAns('road'); return true } return false }}
      stage={<Place at={view} labels={labels} hw={cold} ring={lines ? 1 : 0} veg={cold ? 112 : 25}>
        <mesh geometry={ruler}><meshBasicMaterial color="#ffe08a" toneMapped={false} /></mesh>
        {[10, 20, 30, 40, 50, 60].map(k => { const a = farmX(k), b = farmZ(a); return <mesh key={k} position={[a, ground(a, b) + 0.2, b]}><sphereGeometry args={[0.13, 16, 12]} /><meshBasicMaterial color="#ffffff" toneMapped={false} /></mesh> })}
        {lines && !cold && arcs.map((g, i) => <mesh key={i} geometry={g}><meshBasicMaterial color="#ffffff" toneMapped={false} /></mesh>)}
        <Rings show={lines} cold={cold} />
        <Mover x={x} zAt={farmZ} y={ground(x, z) + 0.05} held={d === null} onDragKm={px => { setTouched(true); setNear(false); setD(Math.min(60, Math.max(10, Math.round((CITY.x - px) / 0.6 / 5) * 5))) }}><group scale={1.15}><Farm cold={cold} /></group></Mover>
        {d !== null && <Bars x={x + 2.65} z={z + 0.1} y={ground(x + 2.65, z + 0.1) + 0.02} show={set} per={1 / 2100} w={0.63} items={FARM_KEYS.map(k => ({ v: farmIncome(k, d, cold), c: COL[k] }))} />}
        {cold && <><Fleet kind="cool" color="#f6f8f8" n={9} x0={-17} x1={26} way="hw" gap={4.7} speed={3.2} size={2.6} loop={42} /><Fleet kind="cool" color="#f6f8f8" n={7} x0={26} x1={-17} way="hw" gap={6} speed={3.2} size={2.6} loop={42} /></>}
      </Place>}
      lesson={<LessonBlock no="2" title="离城多远种什么" concept="交通好了，农田离市场可以更远" tasks={TASKS} done={T.done} current={task}
        theory={<>
          <p>影响农业区位的人文因素有市场、交通运输、科技、劳动力、政策等。市场的需求决定种什么、种多少。</p>
          <p className="mt-3">净收益 = 不含运输的收益 − 运到城里的花费。蔬菜不耐储运，每远 1 km 多花 150 元；水果 50 元；粮食耐放，只多花 10 元。所以菜地的收益线最陡，离城稍远就不划算。</p>
          <p className="mt-3">高速公路和冷藏运输让蔬菜每千米的花费降到 50 元，市场对农业区位的影响范围就扩大了。自然因素比较稳定，变得快的是人文因素。数字是为了比较大小设的，不代表真实的价格。</p>
        </>} />}
      finale={T.finale && <Finale t="交通和保鲜技术，让农田离市场可以更远">容易坏、要天天送的农产品，原来只能种在城边。运输的花费降下来以后，它们可以种到更远、条件更好的地方。</Finale>}
      panel={<Glass className="px-4 py-4">
        <Head title={d === null ? '每亩每年的净收益' : `离城 ${d} km · 每亩每年的净收益`} />
        <div className="mt-2 flex flex-col gap-1.5">{FARM_KEYS.map(k => { const v = d === null ? 0 : farmIncome(k, d, cold), b = set && k === best; return <div key={k} className={`flex items-baseline justify-between rounded-lg px-2.5 py-1 ${b ? 'bg-[#35c7b3]/25' : 'bg-white/[0.05]'}`}><span className="flex items-center gap-2 text-[14.5px]"><i className="size-2.5 rounded-[3px]" style={{ background: COL[k] }} />{FARMS[k].name}{b && <small className="text-[12.5px] text-[#7fe3d4]">最合算</small>}</span><span className={`text-[21px] font-bold tabular-nums ${set && v < 0 ? 'text-[#ff8a7a]' : ''}`}>{set ? f(v) : '—'}<small className="ml-1 text-[12px] font-medium text-white/55">元</small></span></div> })}</div>
        <div className="mt-3"><Lines cold={cold} d={set ? d : null} show={lines} /></div>
        {lines && <Legend items={FARM_KEYS.map(k => [FARMS[k].name, COL[k]])} />}
        <table className="mt-3 w-full text-center text-[13px] tabular-nums"><thead className="text-white/55"><tr><th className="pb-1 text-left font-normal">离城</th>{FARM_KEYS.map(k => <th key={k} className="pb-1 font-normal">{FARMS[k].name}</th>)}</tr></thead>
          <tbody>{STOPS.map(s => <tr key={s} className="border-t border-white/10"><td className="py-1 text-left">{s} km</td>{FARM_KEYS.map(k => <td key={k} className={rows.includes(s) && bestCrop(s) === k ? 'font-bold text-[#7fe3d4]' : ''}>{rows.includes(s) ? f(farmIncome(k, s)) : '—'}</td>)}</tr>)}</tbody></table>
        {(task === 'why' || ans) && <div className="mt-3"><Ask q="55 km 处种菜从倒赔变成最赚，变的是哪个因素？" options={[...ASK]} answer="road" value={ans} onPick={setAns} hot={next === 'ask'} /></div>}
      </Glass>}
      actions={<>
        <LabButton primary={next === 'go'} pulse={next === 'go'} disabled={busy || nextStop === null} onClick={go}>去下一处并记录</LabButton>
        <LabButton primary={next === 'lines'} pulse={next === 'lines'} disabled={busy || rows.length < 3 || lines} onClick={() => { setLines(true); setNear(false) }}>画出三条收益线</LabButton>
        <LabButton primary={next === 'cold'} pulse={next === 'cold'} disabled={busy || !lines || cold} onClick={open}>修通高速和冷链</LabButton>
      </>}
      extras={null}
    />
  )
}
