// 产业区位 · 第 7 课 店开在哪里。便利店、物流分拨中心、软件公司，各放到中心区、城区、郊区，读盈亏或开支，看各自看重什么。
import { voiced } from '@/lab-kit/narration'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { useEffect, useMemo, useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { LESSONS, goLesson } from './lessons'
import { SLOT, UNI } from './city'
import { Bill, Mover, People, scatter, useAfter } from './moves'
import { ground } from './layout'
import { HUB, LAB, SHOP, TRADES, TRADE_KEYS, ZONES, ZONE_KEYS, customers, f, hubCost, labProfit, threshold, tradeScore, type Trade, type Zone } from './physics'
import { Plant } from './plants'
import { Ask, Finale, Head, Lit } from './ui'
import { Place, type SpotKey } from './world'

const TASKS: Task[] = [
  { id: 'shop', text: '便利店：三圈各开一次，读盈亏', note: '中心区每月赚 33 540 元，郊区亏 11 110 元' },
  { id: 'hub', text: '物流分拨中心：三圈各放一次，读开支', note: '680、250、60 万元，郊区高速口最省' },
  { id: 'lab', text: '软件公司：三圈各放一次，读净产出', note: '140、180、116 万元，城区的科技园最高' },
  { id: 'why', text: '给三种服务业各填一个最看重的因素', note: '便利店看市场，物流看地价和交通，研发看人才' },
]
type Why = 'people' | 'land' | 'talent'
const WHY: Record<Trade, Why> = { shop: 'people', hub: 'land', lab: 'talent' }
const OPT = [{ v: 'people' as Why, t: '人流' }, { v: 'land' as Why, t: '地价交通' }, { v: 'talent' as Why, t: '人才' }]
const UNIT: Record<Trade, string> = { shop: '元／月', hub: '万元／月', lab: '万元／月' }
const HEAD: Record<Trade, string> = { shop: '每月盈亏', hub: '每月开支', lab: '每月净产出' }
const HI: Record<Trade, number> = { shop: 34000, hub: 680, lab: 180 }, GOOD = '#35c7b3', BAD = '#e8574a'
const COLR = (t: Trade, v: number) => t === 'hub' ? '#e0a13a' : v < 0 ? BAD : '#6fc04a'
const gy = (z: Zone) => ground(SLOT[z].x, SLOT[z].z) + 0.02
const zAt = (x: number) => { const a = SLOT.edge, b = SLOT.town, c = SLOT.core, k = x < b.x ? (x - a.x) / (b.x - a.x) : 1 + (x - b.x) / (c.x - b.x); return k < 1 ? a.z + (b.z - a.z) * k : b.z + (c.z - b.z) * (k - 1) }
/** 一个小人代表 500 位居民 */
const PER = 500

export default function Lesson7() {
  const T = useTasks('gewu:location:7', TASKS)
  const [kind, setKind] = useState<Trade>('shop'), [zone, setZone] = useState<Zone | null>(null), [near, setNear] = useState(false), [seen, setSeen] = useState<string[]>([]), [ans, setAns] = useState<Partial<Record<Trade, Why>>>({})
  const set = useAfter(`${kind}${zone}`, 2.0, zone !== null)
  const resetAll = () => { setKind('shop'); setZone(null); setNear(false); setSeen([]); setAns({}); T.reset() }
  const put = (z: Zone) => { setZone(z); setNear(true) }
  useEffect(() => { if (set && zone) setSeen(l => l.includes(kind + zone) ? l : [...l, kind + zone]) }, [set, zone, kind])
  const all = (t: Trade) => ZONE_KEYS.every(z => seen.includes(t + z))
  useEffect(() => { T.check(id => id === 'why' ? TRADE_KEYS.every(t => ans[t] === WHY[t]) : all(id as Trade)) }, [seen, ans])   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (T.finale) setNear(false) }, [T.finale])
  useEffect(() => { const on = (e: KeyboardEvent) => { const i = +e.key; if (i >= 1 && i <= 3) put(ZONE_KEYS[i - 1]) }; window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on) }, [])
  // 看鼠标指着的地面离哪一圈的空地近；只看东西方向的话，斜着看的画面里往城里拖，算出来还在郊区
  const drag = (_: number, x: number, y: number) => { const far = (z: Zone) => Math.hypot(SLOT[z].x - x, SLOT[z].z - y), z = ZONE_KEYS.reduce((a, b) => far(b) < far(a) ? b : a); setNear(false); setZone(z) }

  const task = T.current?.id, busy = zone !== null && !set
  let want: Trade | null = null, next: Zone | null = null, hint = '', ask: Trade | null = null
  if (!task) hint = '做谁的生意，就往谁那里靠。'
  else if (busy) hint = '正在搬过去…'
  else if (task === 'why') { ask = TRADE_KEYS.find(t => ans[t] !== WHY[t]) ?? null; hint = '在右边给三种服务业各填一个因素' }
  else { const t = task as Trade; if (kind !== t) { want = t; hint = t === 'hub' ? '便利店要人多。换物流分拨中心' : t === 'lab' ? '物流躲到了高速口。换软件公司' : '选便利店' } else { next = ZONE_KEYS.find(z => !seen.includes(t + z)) ?? null; hint = next ? `把${TRADES[t].name}放到${ZONES[next].name}` : '' } }
  const spot: SpotKey = near && zone ? zone : 'l7', best = all(kind) ? TRADES[kind].best : null, px = zone ? SLOT[zone].x : SLOT.edge.x
  const folk = useMemo(() => { if (kind !== 'shop' || !zone || !set) return []; const n = Math.round(customers(zone) / PER); return scatter(SLOT[zone].x, SLOT[zone].z + 0.1, 1.0, n, () => gy(zone) + 0.02, 0.66) }, [kind, zone, set])
  const walk = useMemo(() => kind === 'lab' && zone === 'town' && set ? Array.from({ length: 16 }, (_, i): [number, number, number] => { const t = i / 15; return [SLOT.town.x - 0.75 + 0.14 * Math.sin(i * 2.3), gy('town') + 0.02, SLOT.town.z - 0.2 - t * (SLOT.town.z - UNI.z - 1.0)] }) : [], [kind, zone, set])
  const val = (t: Trade, z: Zone) => Math.round(tradeScore(t, z)), txt = (t: Trade, z: Zone) => `${t === 'shop' && val(t, z) > 0 ? '+' : ''}${f(val(t, z))}`
  const labels: Label[] = [
    ...ZONE_KEYS.filter(z => spot === 'l7' || z === zone).map((z): Label => { const s = SLOT[z], on = seen.includes(kind + z) && (spot === 'l7' || set), h = Math.max(0.1, Math.abs(val(kind, z)) / HI[kind] * 1.7); return { id: `z${z}`, at: [s.x + 0.9, gy(z) + (on ? h + 0.12 : spot === 'l7' ? (z === 'core' ? 1.9 : 0.7) : 1.1), s.z + (zone === null && z === 'edge' ? 1.7 : 0.5)], ax: 0.5, className: `scene-tag -translate-y-full ${best === z ? 'key' : ''}`, children: on ? <><small>{ZONES[z].name}</small>{txt(kind, z)}{kind === 'shop' ? ' 元' : ' 万元'}</> : <><small>{ZONES[z].name}</small>月租 {ZONES[z].rent} 元/m²</> } }),
    ...(zone === null ? [{ id: 'h', at: [px, gy('edge') + 2.2, SLOT.edge.z] as [number, number, number], ax: 0.5, className: 'scene-tag key -translate-y-full', children: <><small>开在哪里？</small>{TRADES[kind].name}</> }] : []),
    ...(kind === 'shop' && zone && set && near ? [{ id: 'c', at: [SLOT[zone].x + 0.2, gy(zone) - 0.02, SLOT[zone].z + 1.15] as [number, number, number], ax: 0.5, className: 'scene-tag', children: <><small>步行 0.5 km 里</small>约 {f(Math.round(customers(zone) / 100) * 100)} 人</> }] : []),
    { id: 'uni', at: [UNI.x, 0.95, UNI.z], ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '大学' }, { id: 'ex', at: [7.2, 0.5, -2.9], ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '高速公路出入口' },
  ]
  const sc = kind === 'shop' ? 1.6 : kind === 'hub' ? 0.7 : 1.7
  const line = (k: string, v: string, sub?: string) => <div key={k} className="flex items-baseline justify-between rounded-lg bg-white/[0.05] px-2.5 py-1.5 text-[13.5px]"><span>{k}{sub && <small className="ml-1.5 text-[12px] text-white/50">{sub}</small>}</span><b className="text-[16px] tabular-nums">{v}</b></div>
  return (
    <LabShell title="产业区位" lessons={LESSONS} current="7" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['7'], VOICE)} actionsLabel="放到城市的哪一圈"
      autoStep={() => { if (ask) { const t = ask; setAns(a => ({ ...a, [t]: WHY[t] })); return true } return false }}
      stage={<Place at={spot} labels={labels} plaza={zone && zone !== 'edge' ? zone : ''}>
        <Mover x={px} zAt={zAt} y={gy(zone ?? 'edge')} held={zone === null} onDragKm={drag}><group scale={sc}><Plant kind={kind} /></group></Mover>
        {zone && zone !== 'edge' && <mesh position={[SLOT[zone].x, gy(zone) - 0.008, SLOT[zone].z]} receiveShadow><boxGeometry args={[2.15, 0.02, 2.15]} /><meshStandardMaterial color="#cfc9bb" roughness={0.9} /></mesh>}
        {kind === 'shop' && zone && set && <mesh position={[SLOT[zone].x, gy(zone) + 0.03, SLOT[zone].z + 0.1]} rotation-x={-Math.PI / 2}><ringGeometry args={[1.05, 1.11, 64]} /><meshBasicMaterial color="#ffe08a" toneMapped={false} /></mesh>}
        {folk.length > 0 && <People key={`${zone}`} at={folk} h={0.15} />}{walk.length > 0 && <People at={walk} h={0.13} />}
        {ZONE_KEYS.filter(z => seen.includes(kind + z)).map(z => <Bill key={kind + z} x={SLOT[z].x + 0.9} z={SLOT[z].z + 0.5} y={gy(z)} segs={[{ v: val(kind, z), c: COLR(kind, val(kind, z)) }]} per={1.7 / HI[kind]} w={0.24} />)}
      </Place>}
      lesson={<LessonBlock no="7" title="店开在哪里" concept="做谁的生意，就往谁那里靠" tasks={TASKS} done={T.done} current={task}
        theory={<>
          <p>影响服务业区位的因素有市场、交通运输、劳动力、集聚、地价、政策等。商店要有足够的顾客，倾向人流量大、交通便利的地方；物流仓储占地大，倾向地价低、靠近高速口的城市边缘；研发、设计要人才和交流，倾向高校和科研机构附近。</p>
          <p className="mt-3">便利店步行范围取半径 {SHOP.r} km 的圆，圆里的人口 = 人口密度 × πr²。至少要多少顾客才不亏本：（固定开支 {f(SHOP.fixed)} 元 + 房租）÷ 每位居民每月带来的毛利 {SHOP.margin} 元。</p>
          <p className="mt-3">沙盘上的圆画大了，一个小人代表 {PER} 人。信息技术让一些服务业的位置更灵活。数字是为了比较大小设的，不代表真实的价格。</p>
        </>} />}
      finale={T.finale && <Finale t="做谁的生意，就往谁那里靠">便利店要人多，物流要地价低、交通快，研发要人才和交流。不同的服务业，看重的区位因素不同。</Finale>}
      panel={<Glass className="px-4 py-4">
        <Head title={`${TRADES[kind].name}${zone ? ` · ${ZONES[zone].name}` : ''} · ${HEAD[kind]}`} />
        <div className={`mt-1 text-[40px] leading-none font-bold whitespace-nowrap tabular-nums ${set && zone && val(kind, zone) < 0 ? 'text-[#ff8a7a]' : ''}`}>{set && zone ? txt(kind, zone) : '—'}<span className="ml-1 text-[14px] font-medium text-white/55">{UNIT[kind]}</span></div>
        <div className="mt-3 flex flex-col gap-1">
          {kind === 'shop' ? <>
            {line('范围里的居民', set && zone ? `约 ${f(Math.round(customers(zone) / 100) * 100)} 人` : '—')}
            {line('至少要有', set && zone ? `${f(threshold(zone))} 人` : '—', '才不亏本')}
            {line('房租', zone ? `${f(ZONES[zone].rent * SHOP.area)} 元` : '—', `${SHOP.area} m²`)}
            {zone && set && <div className="mt-1 px-1"><div className="relative h-3.5 rounded bg-white/10"><div className="h-full rounded transition-all duration-700" style={{ width: `${customers(zone) / 16000 * 100}%`, background: customers(zone) >= threshold(zone) ? GOOD : BAD }} /><i className="absolute -top-1 h-[22px] w-[3px] rounded bg-[#ffe9a8]" style={{ left: `${threshold(zone) / 16000 * 100}%` }} /></div><p className="mt-1.5 text-[12.5px] text-white/60">黄线是至少要的人数，彩条是实际的人数</p></div>}
          </> : kind === 'hub' ? <>
            {line('占地的租金', zone ? `${f(hubCost(zone).rent)} 万元` : '—', `${f(HUB.area)} m²`)}{line('进出城的运输', zone ? `${f(hubCost(zone).haul)} 万元` : '—')}
          </> : <>
            {line('每月的产出', zone ? `${f(labProfit(zone).out)} 万元` : '—', zone === 'town' ? '挨着大学，招得到人' : zone === 'edge' ? '离高校远，招人难' : zone === 'core' ? '同行多，交流方便' : undefined)}{line('房租', zone ? `${f(labProfit(zone).rent)} 万元` : '—', `${f(LAB.area)} m²`)}
          </>}
        </div>
        <h2 className="mt-4 text-[13px] text-white/60">三种服务业放在三圈{' '}<span className="text-white/45">（示意）</span></h2>
        <table className="mt-1.5 w-full text-right text-[13px] tabular-nums"><thead className="text-white/55"><tr><th />{ZONE_KEYS.map(z => <th key={z} className="pb-1 font-normal">{ZONES[z].name}</th>)}</tr></thead>
          <tbody>{TRADE_KEYS.map(t => <tr key={t} className="border-t border-white/10"><td className="py-1.5 text-left whitespace-nowrap">{TRADES[t].name}</td>{ZONE_KEYS.map(z => <td key={z} className={all(t) && TRADES[t].best === z ? 'font-bold text-[#7fe3d4]' : seen.includes(t + z) && val(t, z) < 0 ? 'text-[#ff8a7a]' : ''}>{seen.includes(t + z) ? f(val(t, z)) : '—'}</td>)}</tr>)}</tbody></table>
        <p className="mt-1.5 text-[12.5px] text-white/50">便利店是盈亏（元），物流是开支、软件是净产出（万元）</p>
        {(task === 'why' || Object.keys(ans).length > 0) && <div className="mt-3 flex flex-col gap-2">{TRADE_KEYS.map(t => <Ask key={t} q={`${TRADES[t].name}最看重`} options={OPT} answer={WHY[t]} value={ans[t] ?? null} onPick={v => setAns(a => ({ ...a, [t]: v }))} hot={ask === t} />)}</div>}
      </Glass>}
      actions={<>
        <LabButton primary={next === 'core'} pulse={next === 'core'} disabled={busy} onClick={() => put('core')}>放到中心区</LabButton>
        <LabButton primary={next === 'town'} pulse={next === 'town'} disabled={busy} onClick={() => put('town')}>放到城区</LabButton>
        <LabButton primary={next === 'edge'} pulse={next === 'edge'} disabled={busy} onClick={() => put('edge')}>放到郊区</LabButton>
      </>}
      extras={<Control label="行业"><Lit><Segmented label="行业" pulse={want !== null} want={want} disabled={busy} value={kind} onChange={v => { setKind(v as Trade); setZone(null); setNear(false) }} options={TRADE_KEYS.map(k => ({ value: k, label: TRADES[k].name }))} /></Lit></Control>}
    />
  )
}
