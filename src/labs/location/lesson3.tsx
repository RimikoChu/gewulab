// 产业区位 · 第 3 课 工厂跟着什么走。糖厂、啤酒厂、电解铝厂各放到原料地旁、市场旁、水电站旁，读每吨产品的原料运费、产品运费和电费，
// 看哪一项最大，工厂就向哪里靠。
import { voiced } from '@/lab-kit/narration'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { useEffect, useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { LESSONS, goLesson } from './lessons'
import { Cane } from './cane'
import { Bill, Fleet, Mover, Smoke, useAfter } from './moves'
import { X, floorY, kmAt, siteX, siteZ, roadZ } from './layout'
import { FREIGHT, KM, LEADS, PLANTS, PLANT_KEYS, f, g1, plantCost, spotKm, tariff, type LeadKey, type PlantKey, type SpotKey3 } from './physics'
import { Plant } from './plants'
import { Ask, C, Finale, Head, Legend, Row, Lit } from './ui'
import { Place, type SpotKey } from './world'

const SP: SpotKey3[] = ['raw', 'market', 'power']
const spName = (k: PlantKey, s: SpotKey3) => s === 'raw' ? (k === 'alu' ? '港口旁' : k === 'sugar' ? '甘蔗田旁' : '原料地旁') : s === 'market' ? '城市旁' : '水电站旁'
const TASKS: Task[] = [
  { id: 'sugar', text: '糖厂：三个位置各算一次', note: '甘蔗田旁 30 元，城市旁 240 元，水电站旁 120 元' },
  { id: 'beer', text: '啤酒厂：放到原料地旁和城市旁', note: '原料地旁 30 元，城市旁只要 6 元' },
  { id: 'alu', text: '电解铝厂：放到港口旁和水电站旁', note: '6760 元对 4190 元，差在电费上' },
  { id: 'why', text: '给三种工厂各填一个主导因素', note: '制糖看原料，啤酒看市场，电解铝看动力' },
]
const NEED: Record<PlantKey, SpotKey3[]> = { sugar: ['raw', 'market', 'power'], beer: ['raw', 'market'], alu: ['raw', 'power'] }
/** 卡车的辆数和吨数成比例 */
const TRUCKS: Record<PlantKey, [number, number]> = { sugar: [8, 1], beer: [1, 5], alu: [8, 4] }
const HAUL = { sugar: ['cane', '#7f9a45', 'box', '#f4f2ea'], beer: ['box', '#c79a3a', 'tank', '#dfe4e6'], alu: ['tip', '#eceae4', 'flat', '#dfe5e8'] } as const
/** 账单柱的高矮：每种工厂最贵的一处画成 3.2 高 */
const TOP: Record<PlantKey, number> = { sugar: 240, beer: 30, alu: 6770 }

export default function Lesson3() {
  const T = useTasks('gewu:location:3', TASKS)
  const [kind, setKind] = useState<PlantKey>('sugar'), [km, setKm] = useState<number | null>(null), [near, setNear] = useState(false)
  const [seen, setSeen] = useState<string[]>([]), [ans, setAns] = useState<Partial<Record<PlantKey, LeadKey>>>({}), [touched, setTouched] = useState(false)
  const set = useAfter(`${kind}${km}`, 2.1, km !== null), p = PLANTS[kind], b = km === null ? null : plantCost(kind, km)
  const resetAll = () => { setKind('sugar'); setKm(null); setNear(false); setSeen([]); setAns({}); setTouched(false); T.reset() }
  const pickKind = (k: PlantKey) => { setKind(k); setKm(null); setNear(false) }
  const put = (s: SpotKey3) => { setKm(spotKm(kind, s)); setNear(true) }
  const at3 = (k: PlantKey, x: number) => SP.find(s => spotKm(k, s) === x)
  useEffect(() => { if (!set || km === null) return; const s = at3(kind, km); if (s) setSeen(l => l.includes(kind + s) ? l : [...l, kind + s]) }, [set, km, kind])
  const did = (k: PlantKey) => NEED[k].every(s => seen.includes(k + s))
  useEffect(() => { T.check(id => id === 'why' ? PLANT_KEYS.every(k => ans[k] === PLANTS[k].lead) : did(id as PlantKey)) }, [seen, ans])   // eslint-disable-line react-hooks/exhaustive-deps
  const drag = (x: number) => { setTouched(true); setNear(false); setKm(Math.min(100, Math.max(0, Math.round(kmAt(x) / 5) * 5))) }
  useEffect(() => { const on = (e: KeyboardEvent) => { const q = e.key === 'ArrowLeft' ? -10 : e.key === 'ArrowRight' ? 10 : 0; if (q) { e.preventDefault(); setNear(false); setKm(v => Math.min(100, Math.max(0, (v ?? 50) + q))) } }; window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on) }, [])

  const task = T.current?.id, busy = km !== null && !set
  let want: PlantKey | null = null, next: SpotKey3 | null = null, hint = '', ask: PlantKey | null = null
  if (!task) hint = '哪一项花费最大，工厂就向哪里靠。'
  else if (busy) hint = '工厂正在搬过去…'
  else if (task === 'why') { ask = PLANT_KEYS.find(k => ans[k] !== PLANTS[k].lead) ?? null; hint = '在右边给三种工厂各填一个主导因素' }
  else {
    const k = task as PlantKey
    if (kind !== k) { want = k; hint = k === 'beer' ? '甘蔗太重，糖厂离不开甘蔗田。换啤酒厂' : k === 'alu' ? '啤酒厂靠着城市最省。换电解铝厂' : '选糖厂' }
    else {
      next = NEED[k].find(s => !seen.includes(k + s)) ?? null
      hint = k === 'sugar' ? (next === 'raw' ? '先把糖厂放到甘蔗田旁' : next === 'market' ? '运费只有 30 元。再放到城市旁比比' : '一长串车在运甘蔗。再放到水电站旁') : k === 'beer' ? (next === 'raw' ? '先把啤酒厂放到原料地旁' : '运啤酒的车排成队。再放到城市旁') : next === 'raw' ? '先放到港口旁，氧化铝从那里上岸' : '电费占了大头。放到水电站旁看看'
    }
  }
  const x = siteX(km ?? 37), z = siteZ(x), y = floorY(x), place = km === null ? null : at3(kind, km)
  const spot: SpotKey = km === null ? 'l3' : !near || !place ? 'l3w' : place === 'raw' ? (kind === 'alu' ? 'port3' : 'raw') : place
  const total = seen.length ? Object.fromEntries(SP.filter(s => seen.includes(kind + s)).map(s => [s, plantCost(kind, spotKm(kind, s)).total])) as Partial<Record<SpotKey3, number>> : {}
  const min = Math.min(...Object.values(total)), all = did(kind), max = TOP[kind]
  const raw = siteX(p.from), [nr, np] = TRUCKS[kind], H = HAUL[kind]
  const segs = (k: PlantKey, q: number) => { const c = plantCost(k, q); return [{ v: c.raw, c: C.raw }, { v: c.product, c: C.product }, { v: c.power, c: C.power }] }
  const dirR = Math.sign(x - raw), dirP = Math.sign(X(KM.city) - x)
  const labels: Label[] = [
    ...(km === null ? [{ id: 'h', at: [x, y + 3.5, z] as [number, number, number], ax: 0.5, className: 'scene-tag key -translate-y-full', children: <><small>放到哪里？</small>{p.name}</> }] : [{ id: 'k', at: [x, y + 2.6, z - 0.9] as [number, number, number], ax: 0.5, className: 'scene-tag -translate-y-full', children: <>{p.name}<small className="ml-2">{place ? spName(kind, place) : '离水电站'} · {km} km</small></> }]),
    ...SP.filter(s => seen.includes(kind + s) && (spot === 'l3w' || s === place)).map((s): Label => { const q = siteX(spotKm(kind, s)) + 2.55; return { id: `t${s}`, at: [q, floorY(q) + 0.3 + plantCost(kind, spotKm(kind, s)).total / max * 3.2, siteZ(q) - 0.1], ax: 0.5, className: `scene-tag -translate-y-full ${all && total[s] === min ? 'key' : ''}`, children: <><small>{spot === 'l3w' ? spName(kind, s) : '合计'}</small>{f(total[s]!)} 元</> } }),
    // 默认画面里标出三处候选位置；水电站在画面外的上游，用箭头指过去
    ...(spot === 'l3' ? ([['s1', [X(20) + 5.2, 1.35, roadZ(X(20) + 5.2) + 1.6], 0.5, '甘蔗田', '20 km'], ['s2', [X(KM.city) - 2, 2.0, -2], 0.5, '城市', '80 km'], ['s3', [X(20) + 6.2, 0.9, -1.2], 0.5, '↙ 水电站', '0 km']] as [string, [number, number, number], number, string, string][]).map(([id, at, ax, t, d]): Label => ({ id, at, ax, className: 'scene-tag -translate-y-full', children: <>{t}<small className="ml-1.5">{d}</small></> })) : []),
    ...(spot === 'l3w' ? [{ id: 'n2', at: [X(KM.city), 2.8, -2] as [number, number, number], ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '城市 80 km' }] : []),
    ...(spot === 'l3w' && km !== null && !touched && task === 'sugar' ? [{ id: 'drag', at: [x + 1.8, y + 0.6, z + 1.2] as [number, number, number], ax: 0, className: 'drag-hint', children: '工厂可以沿江拖' }] : []),
  ]
  const sx = x + (kind === 'sugar' ? -1.42 : kind === 'alu' ? -1.0 : 9999)
  return (
    <LabShell title="产业区位" lessons={LESSONS} current="3" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['3'], VOICE)} actionsLabel="把工厂放在哪里"
      autoStep={() => { if (ask) { const k = ask; setAns(a => ({ ...a, [k]: PLANTS[k].lead })); return true } return false }}
      stage={<Place at={spot} labels={labels}>
        <Cane />
        <Mover x={x} held={km === null} onDragKm={drag}><Plant kind={kind} /></Mover>
        {set && km !== null && <>
          {kind !== 'beer' && <Smoke at={[sx, y + (kind === 'sugar' ? 1.95 : 1.4), z + (kind === 'sugar' ? -0.22 : -1.15)]} />}
          <Fleet key={`r${kind}${km}`} kind={H[0]} color={H[1]} n={nr} x0={Math.abs(x - raw) > 9 ? x - dirR * 9 : raw} x1={x - dirR * 0.3} />
          <Fleet key={`p${kind}${km}`} kind={H[2]} color={H[3]} n={np} x0={x + dirP * 0.3} x1={Math.abs(X(KM.city) - x) > 9 ? x + dirP * 9 : X(KM.city)} lead={kind === 'sugar' ? 4 : 0} />
        </>}
        {SP.filter(s => seen.includes(kind + s)).map(s => { const q = siteX(spotKm(kind, s)) + 2.55; return <Bill key={kind + s} x={q} z={siteZ(q) - 0.1} y={floorY(q)} segs={segs(kind, spotKm(kind, s))} per={3.2 / max} /> })}
      </Place>}
      lesson={<LessonBlock no="3" title="工厂跟着什么走" concept="哪一项花费最大，就向哪里靠" tasks={TASKS} done={T.done} current={task}
        theory={<>
          <p>影响工业区位的因素有原料、动力（能源）、劳动力、市场、交通运输、土地、政策等。不同的工业，起主导作用的因素不同。</p>
          <p className="mt-3">运费 = {FREIGHT} 元 × 吨数 × 千米数。1 t 糖约要 8 t 甘蔗，1 t 啤酒约用 0.2 t 原料（水就地取），1 t 铝约用 2 t 氧化铝和 13 500 度电。水电站旁电价 {f(tariff(0), 2)} 元，别处 {f(tariff(80), 2)} 元。</p>
          <p className="mt-3">原料不便长途运输的靠近原料地；产品不便长途运输的靠近市场；耗电多的靠近能源产地。此外，服装、电子装配看重劳动力，集成电路看重技术。数字是为了比较大小设的，不代表真实的价格。</p>
        </>} />}
      finale={T.finale && <Finale t="不同的工业，主导的区位因素不同">制糖要运的原料多，靠近原料地；啤酒的产品重、不便远运，靠近市场；电解铝耗电极多，靠近便宜的电。</Finale>}
      panel={<Glass className="px-4 py-4">
        <Head title={`${p.name} · 每吨${p.product}的花费`} />
        <div className="mt-1 text-[42px] leading-none font-bold tabular-nums">{set && b ? f(b.total) : '—'}<span className="ml-1 text-[15px] font-medium text-white/55">元／吨</span></div>
        <div className="mt-3 flex flex-col gap-1 text-[14px]">
          {([['原料运费', C.raw, b?.raw, `0.5 × ${p.rawT} t × ${km === null ? '—' : Math.abs(km - p.from)} km`], ['产品运费', C.product, b?.product, `0.5 × 1 t × ${km === null ? '—' : Math.abs(km - KM.city)} km`], ...(p.kwh ? [['电费', C.power, b?.power, `约 13 500 度 × ${km === null ? '—' : f(tariff(km), 2)} 元`]] : [])] as [string, string, number | undefined, string][]).map(([n, c, v, how]) => <div key={n} className="flex items-center gap-2 rounded-lg bg-white/[0.05] px-2.5 py-1.5"><i className="size-2.5 flex-none rounded-[3px]" style={{ background: c }} /><span className="flex-none">{n}</span><span className="min-w-0 flex-1 truncate text-[12px] text-white/50">{how}</span><b className="tabular-nums">{set && v !== undefined ? g1(v) : '—'}</b></div>)}
        </div>
        <h2 className="mt-4 text-[13px] text-white/60">{p.name}放在三处，哪里最省</h2>
        <div className="mt-2 flex flex-col gap-1.5">{SP.map(s => { const ok = seen.includes(kind + s); return <Row key={s} name={spName(kind, s)} segs={segs(kind, spotKm(kind, s))} max={max} total={f(plantCost(kind, spotKm(kind, s)).total)} show={ok} best={all && ok && total[s] === min} /> })}</div>
        <Legend items={[['原料运费', C.raw], ['产品运费', C.product], ...(p.kwh ? [['电费', C.power] as [string, string]] : [])]} />
        {(task === 'why' || Object.keys(ans).length > 0) && <div className="mt-3 flex flex-col gap-2">{PLANT_KEYS.map(k => <Ask key={k} q={`${PLANTS[k].name}的主导因素`} options={(Object.keys(LEADS) as LeadKey[]).map(v => ({ v, t: LEADS[v] }))} answer={PLANTS[k].lead} value={ans[k] ?? null} onPick={v => setAns(a => ({ ...a, [k]: v }))} hot={ask === k} />)}</div>}
      </Glass>}
      actions={<>
        <LabButton primary={next === 'raw'} pulse={next === 'raw'} disabled={busy} onClick={() => put('raw')}>放在原料地旁</LabButton>
        <LabButton primary={next === 'market'} pulse={next === 'market'} disabled={busy} onClick={() => put('market')}>放在市场旁</LabButton>
        <LabButton primary={next === 'power'} pulse={next === 'power'} disabled={busy} onClick={() => put('power')}>放在水电站旁</LabButton>
      </>}
      extras={<Control label="工厂"><Lit><Segmented label="工厂" pulse={want !== null} want={want} disabled={busy} value={kind} onChange={v => pickKind(v as PlantKey)} options={PLANT_KEYS.map(k => ({ value: k, label: PLANTS[k].name }))} /></Lit></Control>}
    />
  )
}
