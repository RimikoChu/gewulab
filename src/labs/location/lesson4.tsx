// 产业区位 · 第 4 课 钢厂搬了两次家。早期、中期、现代三个年代，各把钢厂放到煤矿旁、铁矿旁、港口旁，读每吨钢的运费：
// 煤耗下降，钢厂离开煤矿；原料改从海上来，钢厂搬到港口。
import { voiced } from '@/lab-kit/narration'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { useEffect, useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { LESSONS, goLesson } from './lessons'
import { Bill, Fleet, Mover, Smoke, useAfter } from './moves'
import { COAL, IRON, X, floorY, kmAt, riverZ, siteX, siteZ } from './layout'
import { Flow, Vane } from './vane'
import { ERAS, ERA_KEYS, FREIGHT, KM, SPOT_KEYS4, STEEL_SPOTS, f, g1, steelBest, steelCost, type Era, type SteelSpot } from './physics'
import { Plant } from './plants'
import { Ask, C, Finale, Head, Legend, Row, GO, IDLE, Lit } from './ui'
import { Place, type SpotKey } from './world'

const tot = (e: Era) => SPOT_KEYS4.map(s => f(steelCost(e, STEEL_SPOTS[s].km).total)).join('、')
const TASKS: Task[] = [
  { id: 'early', text: '早期：三处各算一次运费', note: `${tot('early')} 元，煤矿旁最省` },
  { id: 'mid', text: '中期：煤耗降了，再算三处', note: `${tot('mid')} 元，铁矿旁最省` },
  { id: 'now', text: '现代：原料改从港口进口，再算', note: `${tot('now')} 元，港口旁最省` },
  { id: 'why', text: '说出两次搬家各是因为什么', note: '先是技术，后是运输和原料来源' },
  { id: 'wind', text: '看一眼风向和水流', note: '钢厂在城市的下游和下风向，污染影响小' },
]
const MAXT = 230
type W1 = 'tech' | 'sea' | 'mine'
const OPT = [{ v: 'tech' as W1, t: '煤耗下降' }, { v: 'sea' as W1, t: '海运进口' }, { v: 'mine' as W1, t: '矿搬走了' }]
const segs = (e: Era, km: number) => { const c = steelCost(e, km); return [{ v: c.coal, c: C.coal }, { v: c.ore, c: C.ore }, { v: c.steel, c: C.steel }] }

export default function Lesson4() {
  const T = useTasks('gewu:location:4', TASKS)
  const [era, setEra] = useState<Era>('early'), [km, setKm] = useState<number | null>(null), [near, setNear] = useState(false), [seen, setSeen] = useState<string[]>([])
  const [a1, setA1] = useState<W1 | null>(null), [a2, setA2] = useState<W1 | null>(null), [wind, setWind] = useState(false), [touched, setTouched] = useState(false)
  const set = useAfter(`${era}${km}`, 2.0, km !== null), looked = useAfter(wind, 3.2, wind)
  const resetAll = () => { setEra('early'); setKm(null); setNear(false); setSeen([]); setA1(null); setA2(null); setWind(false); setTouched(false); T.reset() }
  const at4 = (x: number) => SPOT_KEYS4.find(s => STEEL_SPOTS[s].km === x)
  const put = (s: SteelSpot) => { setKm(STEEL_SPOTS[s].km); setNear(true); setWind(false) }
  useEffect(() => { if (!set || km === null) return; const s = at4(km); if (s) setSeen(l => l.includes(era + s) ? l : [...l, era + s]) }, [set, km, era])
  const all = (e: Era) => SPOT_KEYS4.every(s => seen.includes(e + s))
  useEffect(() => { T.check(id => id === 'why' ? a1 === 'tech' && a2 === 'sea' : id === 'wind' ? looked : all(id as Era)) }, [seen, a1, a2, looked])   // eslint-disable-line react-hooks/exhaustive-deps
  const drag = (x: number) => { setTouched(true); setNear(false); setKm(Math.min(100, Math.max(5, Math.round(kmAt(x) / 5) * 5))) }
  useEffect(() => { const on = (e: KeyboardEvent) => { const q = e.key === 'ArrowLeft' ? -10 : e.key === 'ArrowRight' ? 10 : 0; if (q) { e.preventDefault(); setNear(false); setKm(v => Math.min(100, Math.max(10, (v ?? 90) + q))) } }; window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on) }, [])
  const look = () => { setKm(KM.port); setEra('now'); setNear(false); setWind(true) }

  const task = T.current?.id, busy = km !== null && !set, E = ERAS[era]
  let want: Era | null = null, next: SteelSpot | null = null, hint = '', ask = 0
  if (!task) hint = '技术和交通变了，最合适的位置也跟着变。'
  else if (busy && task !== 'wind') hint = '钢厂正在搬过去…'
  else if (task === 'why') { ask = a1 === 'tech' ? 2 : 1; hint = '在右边选出两次搬家的原因' }
  else if (task === 'wind') hint = wind ? '风往海上吹，江水也往海里流…' : '看一眼风向和水流'
  else {
    const e = task as Era
    if (era !== e) { want = e; hint = e === 'mid' ? '煤矿旁最省。换到中期，煤耗降下来了' : e === 'now' ? '搬到了铁矿旁。换到现代，原料从海上来' : '选早期' }
    else { next = SPOT_KEYS4.find(s => !seen.includes(e + s)) ?? null; hint = next ? `${ERAS[e].name}：把钢厂放到${STEEL_SPOTS[next].name}` : '' }
  }
  const x = siteX(km ?? 90), z = siteZ(x), y = floorY(x), place = km === null ? null : at4(km)
  const spot: SpotKey = near && place ? (place === 'port' ? 'port4' : place) : km === null ? 'l4' : 'l4w', best = all(era) ? steelBest(era) : null
  const now = era === 'now', cx = now ? 29.4 : siteX(KM.coal), ox = now ? 29.4 : siteX(KM.iron), mx = X(KM.city)
  const leg = (from: number, to: number) => { const d = Math.sign(to - from) || 1; return { x0: Math.abs(to - from) > 9 ? to - d * 9 : from, x1: to } }
  const n = (t: number) => Math.round(t * (now ? 4 : 2)), dirM = Math.sign(mx - x)
  const labels: Label[] = [
    ...(wind ? [] : [{ id: 'k', at: [x, y + (km === null ? 3.8 : 2.9), z - 0.8], ax: 0.5, className: `scene-tag -translate-y-full ${km === null ? 'key' : ''}`, children: km === null ? <><small>放到哪里？</small>钢厂</> : <>钢厂<small className="ml-2">{place ? STEEL_SPOTS[place].name : '离水电站'} · {km} km</small></> } as Label]),
    ...SPOT_KEYS4.filter(s => seen.includes(era + s) && (spot === 'l4w' || s === place)).map((s): Label => { const q = siteX(STEEL_SPOTS[s].km) - 2.75, c = steelCost(era, STEEL_SPOTS[s].km).total; return { id: `t${s}`, at: [q, floorY(q) + 0.3 + c / MAXT * 3.2, siteZ(q)], ax: 0.5, className: `scene-tag -translate-y-full ${best === s ? 'key' : ''}`, children: <><small>{spot === 'l4w' ? STEEL_SPOTS[s].name : '每吨钢运费'}</small>{f(c)} 元</> } }),
    ...(spot === 'coal' ? [{ id: 'm1', at: [COAL.x - 0.4, 2.5, COAL.z] as [number, number, number], ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '煤矿 20 km' }] : spot === 'iron' ? [{ id: 'm2', at: [IRON.x, 1.6, IRON.z - 2.4] as [number, number, number], ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '露天铁矿 40 km' }] : spot === 'port4' ? [{ id: 'm3', at: [31.2, 1.8, 7.2] as [number, number, number], ax: 0, name: true, className: 'scene-name -translate-y-full', children: '港口 100 km' }] : [{ id: 'm4', at: [X(KM.city), 2.8, -2] as [number, number, number], ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '城市 80 km（市场）' }]),
    ...(wind ? [{ id: 'w1', at: [26.6, 3.2, 4.6] as [number, number, number], ax: 0.5, className: 'scene-tag -translate-y-full', children: <><small>风</small>吹向海上</> }, { id: 'w2', at: [26, 0.7, riverZ(26)] as [number, number, number], ax: 0.5, className: 'scene-tag -translate-y-full', children: <><small>江水</small>从城市流向港口</> }] : []),
    ...(spot === 'l4w' && km !== null && !wind && !touched ? [{ id: 'drag', at: [x + 1.6, y + 0.6, z + 1.6] as [number, number, number], ax: 0, className: 'drag-hint', children: '钢厂可以沿江拖' }] : []),
  ]
  return (
    <LabShell title="产业区位" lessons={LESSONS} current="4" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['4'], VOICE)} actionsLabel="把钢厂放在哪里"
      autoStep={() => { if (ask === 1) { setA1('tech'); return true } if (ask === 2) { setA2('sea'); return true } return false }}
      stage={<Place at={spot} labels={labels} ship={now}>
        <Mover x={x} held={km === null} onDragKm={drag}><Plant kind="steel" /></Mover>
        {set && km !== null && <><Smoke at={[x + 1.85, y + 1.95, z - 1.25]} wind={[0.9, -0.1]} /><Smoke at={[x - 0.35, y + 1.6, z - 1.28]} wind={[0.9, -0.1]} n={9} size={0.08} />
          <Fleet key={`c${era}${km}`} kind="tip" color="#1b1a1a" n={n(E.coal)} {...leg(cx, x)} />
          <Fleet key={`o${era}${km}`} kind="tip" color="#a5492c" n={n(E.ore)} {...leg(ox, x)} lead={cx < x === ox < x ? n(E.coal) * 0.68 + 0.8 : 0} />
          <Fleet key={`s${era}${km}`} kind="flat" color="#8fb6d0" n={now ? 4 : 2} x0={x + dirM * 0.3} x1={Math.abs(mx - x) > 9 ? x + dirM * 9 : mx} lead={cx < x === mx > x ? n(E.coal + E.ore) * 0.68 + 1.6 : 0} />
        </>}
        {SPOT_KEYS4.filter(s => seen.includes(era + s)).map(s => { const q = siteX(STEEL_SPOTS[s].km) - 2.75; return <Bill key={era + s} x={q} z={siteZ(q)} y={floorY(q)} segs={segs(era, STEEL_SPOTS[s].km)} per={3.2 / MAXT} w={0.4} /> })}
        <Vane /><Flow show={wind} />
      </Place>}
      lesson={<LessonBlock no="4" title="钢厂搬了两次家" concept="技术和交通变了，最合适的位置也变" tasks={TASKS} done={T.done} current={task}
        theory={<>
          <p>每吨钢的运费 = {FREIGHT} 元 ×（煤的吨数 × 到煤源的距离 + 矿石吨数 × 到矿源的距离 + 到市场的距离）。早期煤用得最多，运煤的花费最大，钢厂贴着煤矿；技术进步使煤耗下降，运得最多的变成铁矿石，钢厂就搬到铁矿旁。</p>
          <p className="mt-3">后来大型船舶把国外的煤和矿石便宜地运到港口，钢厂建在码头后面，原料下船就进厂。上海的宝山钢铁厂就建在长江口。海运那一段三处都一样，没有计入。</p>
          <p className="mt-3">有污染的工厂，宜布局在城市的下风向和河流的下游。三组用煤、用矿的数字只表示“越来越省”，不是各个年代的统计值。</p>
        </>} />}
      finale={T.finale && <Finale t="工业区位因素会随着技术和交通变化">煤耗下降，钢厂离开了煤矿；原料改从海上来，钢厂搬到了港口。矿没有动，变的是技术和运输。</Finale>}
      panel={<Glass className="px-4 py-4">
        <Head title={`${E.name} · 炼 1 t 钢要运来`} />
        <div className="mt-2 grid grid-cols-2 gap-2">{([['煤', E.coal, C.coal, now ? '从港口上岸' : '本地煤矿'], ['铁矿石', E.ore, C.ore, now ? '从港口上岸' : '本地铁矿']] as [string, number, string, string][]).map(([a, v, c, s]) => <div key={a} className="rounded-xl bg-white/8 px-3 py-2"><div className="flex items-center gap-2 text-[13.5px] text-white/75"><i className="size-2.5 rounded-[3px]" style={{ background: c }} />{a}</div><div className="mt-0.5 text-[24px] leading-tight font-bold tabular-nums">{v}<span className="ml-1 text-[13px] font-medium text-white/55">t</span></div><div className="text-[12px] text-white/55">{s}</div></div>)}</div>
        <h2 className="mt-4 text-[13px] text-white/60">每吨钢的运费（元）</h2>
        <div className="mt-2 flex flex-col gap-1.5">{SPOT_KEYS4.map(s => <Row key={s} name={STEEL_SPOTS[s].name} segs={segs(era, STEEL_SPOTS[s].km)} max={MAXT} total={f(steelCost(era, STEEL_SPOTS[s].km).total)} show={seen.includes(era + s)} best={best === s} />)}</div>
        <Legend items={[['煤', C.coal], ['矿石', C.ore], ['钢材', C.steel]]} />
        {set && km !== null && <p className="mt-3 rounded-xl bg-white/[0.06] px-3 py-2 text-[13.5px] leading-relaxed tabular-nums text-white/80">{place ? STEEL_SPOTS[place].name : `${km} km 处`}：煤 {g1(steelCost(era, km).coal)} + 矿石 {g1(steelCost(era, km).ore)} + 钢材 {g1(steelCost(era, km).steel)} = <b className="text-white">{g1(steelCost(era, km).total)}</b> 元</p>}
        <h2 className="mt-4 text-[13px] text-white/60">三个年代，钢厂最省的位置</h2>
        <div className="mt-2 grid grid-cols-3 gap-1.5 text-center">{ERA_KEYS.map(e => <div key={e} className={`rounded-xl px-1 py-2 ${all(e) ? 'bg-[#35c7b3]/20' : 'bg-white/[0.05]'}`}><div className="text-[12.5px] text-white/55">{ERAS[e].name}</div><div className="mt-0.5 text-[15px] font-bold">{all(e) ? STEEL_SPOTS[steelBest(e)].name : '—'}</div></div>)}</div>
        {(task === 'why' || a1) && <div className="mt-3 flex flex-col gap-2"><Ask q="从煤矿旁搬到铁矿旁，因为" options={OPT} answer="tech" value={a1} onPick={setA1} hot={ask === 1} /><Ask q="从铁矿旁搬到港口旁，因为" options={OPT} answer="sea" value={a2} onPick={setA2} hot={ask === 2} /></div>}
        {task === 'wind' && <button onClick={look} disabled={wind} className={`mt-3 flex h-11 w-full items-center justify-center rounded-xl text-[15px] font-medium disabled:opacity-50 ${wind ? IDLE : GO}`}>看风向和水流</button>}
      </Glass>}
      actions={<>
        <LabButton primary={next === 'coal'} pulse={next === 'coal'} disabled={busy} onClick={() => put('coal')}>放在煤矿旁</LabButton>
        <LabButton primary={next === 'iron'} pulse={next === 'iron'} disabled={busy} onClick={() => put('iron')}>放在铁矿旁</LabButton>
        <LabButton primary={next === 'port'} pulse={next === 'port'} disabled={busy} onClick={() => put('port')}>放在港口旁</LabButton>
      </>}
      extras={<Control label="年代"><Lit><Segmented label="年代" pulse={want !== null} want={want} disabled={busy} value={era} onChange={v => { setEra(v as Era); setKm(null); setNear(false) }} options={ERA_KEYS.map(k => ({ value: k, label: ERAS[k].name }))} /></Lit></Control>}
    />
  )
}
