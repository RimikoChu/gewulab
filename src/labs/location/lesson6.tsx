// 产业区位 · 第 6 课 工厂为什么搬走。一家服装厂，现在、10 年后、20 年后，留在沿海和迁到内陆各要花多少钱做一件衬衫；修通高速再比。
import { voiced } from '@/lab-kit/narration'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { useEffect, useState } from 'react'
import { cn } from '@/lib/utils'
import { Control, Glass, LabButton, LabShell, LessonBlock, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { LESSONS, goLesson } from './lessons'
import { Grow } from './kit'
import { Bill, Fleet, People, scatter, useAfter } from './moves'
import { COUNTY, floorY, siteX, siteZ } from './layout'
import { g1, shirtCost, type Side, type ShirtBill } from './physics'
import { Plant } from './plants'
import { C, Finale, Head, GO, IDLE, Lit } from './ui'
import { Place, type SpotKey } from './world'

const TASKS: Task[] = [
  { id: 'now', text: '现在：比一比两地，决定留在哪里', note: '沿海 19 元，内陆 23 元，留在沿海' },
  { id: 'ten', text: '10 年后：再比一次，决定搬不搬', note: '沿海 38 元，内陆 27.5 元。沿海的工资从 15 涨到 31' },
  { id: 'road', text: '修通内陆到港口的高速', note: '内陆的运费减半，降到 24.5 元' },
  { id: 'twenty', text: '20 年后：再看两地', note: '沿海 57 元，内陆 29 元，内陆的工资也涨到了 20' },
  { id: 'old', text: '看沿海腾出来的厂房变成了什么', note: '换成了做设计和研发的写字楼' },
]
type Y = '0' | '10' | '20'
const PARTS: [keyof ShirtBill, string, string, (p: Side, y: number, r: boolean) => string][] = [
  ['wage', '工资', C.wage, (p, y) => p === 'coast' ? `15 + 1.6 × ${y}` : `8 + 0.6 × ${y}`],
  ['rent', '地租', C.rent, (p, y) => p === 'coast' ? `3 + 0.3 × ${y}` : `1 + 0.05 × ${y}`],
  ['freight', '到港口的运费', C.freight, (p, _y, r) => p === 'coast' ? '紧挨着港口' : r ? '有了高速，减半' : '普通公路'],
  ['kit', '配套不足多花的钱', C.kit, (p, y) => p === 'coast' ? '配套齐全' : `8 − 0.2 × ${y}`],
]
const CX = siteX(95), IX = siteX(20), name: Record<Side, string> = { coast: '沿海', inland: '内陆' }

export default function Lesson6() {
  const T = useTasks('gewu:location:6', TASKS)
  const [y, setY] = useState<Y>('0'), [place, setPlace] = useState<Side>('coast'), [road, setRoad] = useState(false), [log, setLog] = useState<string[]>([]), [view, setView] = useState<SpotKey>('coast'), [part, setPart] = useState<[Side, number] | null>(null)
  const yr = +y, moved = place === 'inland', set = useAfter(`${y}${place}${road}`, 2.2, true), rndUp = useAfter(moved, 2.4, moved)
  const resetAll = () => { setY('0'); setPlace('coast'); setRoad(false); setLog([]); setView('coast'); setPart(null); T.reset() }
  const add = (k: string) => setLog(l => l.includes(k) ? l : [...l, k])
  useEffect(() => { if (!set) return; if (y === '10' && moved) add('moved'); if (road && y === '10') add('road'); if (y === '20' && road) add('twenty') }, [set, y, moved, road])
  useEffect(() => { T.check(id => id === 'now' ? log.includes('stay0') : id === 'ten' ? log.includes('moved') : id === 'road' ? log.includes('road') : id === 'twenty' ? log.includes('twenty') : log.includes('old') && log.includes('twenty')) }, [log])   // eslint-disable-line react-hooks/exhaustive-deps
  const stay = () => { setPlace('coast'); setView('coast'); if (y === '0') add('stay0') }
  const move = () => { setPlace('inland'); setView('inland') }
  const build = () => { setRoad(true); setView('l6') }
  const look = () => { setView('coast'); setTimeout(() => add('old'), 3400) }
  useEffect(() => { const on = (e: KeyboardEvent) => { const q = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0; if (q) { e.preventDefault(); setPart(p => { const i = p ? (p[0] === 'coast' ? 0 : 4) + p[1] : -1, k = (i + q + 8) % 8; return [k < 4 ? 'coast' : 'inland', k % 4] }) } }; window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on) }, [])
  const a = shirtCost('coast', yr, road), b = shirtCost('inland', yr, road), cheap: Side = a.total <= b.total ? 'coast' : 'inland'
  const task = T.current?.id, [looking, setLooking] = useState(false)
  useEffect(() => { if (task !== 'old') setLooking(false) }, [task])
  let want: Y | null = null, next: 'stay' | 'move' | 'road' | 'look' | null = null, hint = ''
  if (!task) hint = '工资和地价涨了，劳动力密集的工厂就往成本低的地方搬。'
  else if (!set) hint = moved && y === '10' && !road ? '工厂正在搬到内陆的县城…' : '正在重新算账…'
  else if (task === 'now') { if (y !== '0') { want = '0'; hint = '先看现在' } else { next = 'stay'; hint = '现在沿海便宜 4 元。厂先留在沿海' } }
  else if (task === 'ten') { if (y !== '10') { want = '10'; hint = '过 10 年再算一次' } else { next = 'move'; hint = '沿海的工资涨了一倍多。迁到内陆' } }
  else if (task === 'road') { if (y !== '10') { want = '10'; hint = '回到 10 年后' } else { next = 'road'; hint = '内陆运费还高。修通到港口的高速' } }
  else if (task === 'twenty') { if (y !== '20') { want = '20'; hint = '再过 10 年，看看两地' } else if (!road) { next = 'road'; hint = '修通到港口的高速' } else hint = '看看两地' }
  else { next = looking ? null : 'look'; hint = looking ? '原来的服装厂，换成了玻璃楼…' : '回沿海，看腾出来的厂房' }
  const max = 57, per = (view === 'l6' ? 5 : 3.2) / max, segs = (c: ShirtBill) => PARTS.map(([k, , col]) => ({ v: c[k], c: col }))
  const bx: Record<Side, number> = { coast: CX - 2.2, inland: IX + 2.3 }, bill = (p: Side) => p === 'coast' ? a : b
  const labels: Label[] = (['coast', 'inland'] as Side[]).filter(p => view === 'l6' || view === p).flatMap((p): Label[] => { const x = bx[p], z = siteZ(x), c = bill(p), X0 = p === 'coast' ? CX : IX, here = place === p; return [
    { id: `b${p}`, at: [x, floorY(x) + 0.25 + c.total * per, z], ax: 0.5, className: `scene-tag -translate-y-full ${cheap === p ? 'key' : ''}`, children: <><small>{view === 'l6' ? name[p] : '每件衬衫'}</small>{g1(c.total)} 元</> },
    ...(view === p ? [{ id: `n${p}`, at: [X0 + 0.3, floorY(X0) + (here || p === 'inland' ? 1.35 : 1.8), siteZ(X0) - 0.4] as [number, number, number], ax: 0.5, className: 'scene-tag -translate-y-full', children: here ? '服装厂' : p === 'coast' && rndUp ? <><small>腾出来的厂房</small>设计和研发中心</> : '空着的厂址' }] : []),
  ] })
  if (view === 'inland') labels.push({ id: 'cty', at: [COUNTY.x, 1.5, COUNTY.z], ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '内陆县城' })
  const ys = floorY(CX) + 0.04, yi = floorY(IX) + 0.04
  return (
    <LabShell title="产业区位" lessons={LESSONS} current="6" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['6'], VOICE)} actionsLabel="服装厂"
      stage={<Place at={view} labels={labels} hw={road} grown={moved && set} dirt={moved ? 1 : 0}>
        <Grow show={!moved} position={[CX, ys, siteZ(CX)]}><Plant kind="garment" /></Grow>
        <Grow show={moved && rndUp} position={[CX, ys, siteZ(CX)]}><Plant kind="rnd" /></Grow>
        <Grow show={moved && set} position={[IX, yi, siteZ(IX)]}><Plant kind="garment2" /></Grow>
        {place === 'coast' ? <People at={scatter(CX, siteZ(CX) + 1.5, 0.75, 26, () => ys)} h={0.13} /> : set && <People at={scatter(IX, siteZ(IX) + 1.5, 0.85, 34, () => yi)} h={0.13} />}
        {moved && set && !road && <Fleet kind="box" color="#e8dcc6" n={4} x0={IX + 0.3} x1={IX + 12} gap={2.6} />}
        {moved && road && <Fleet kind="box" color="#e8dcc6" n={10} x0={IX} x1={28} way="hw" gap={4.4} speed={3.4} size={view === 'l6' ? 2.8 : 1.8} />}
        {(['coast', 'inland'] as Side[]).map(p => <Bill key={p} x={bx[p]} z={siteZ(bx[p])} y={floorY(bx[p])} segs={segs(bill(p))} per={per} w={view === 'l6' ? 0.9 : 0.42} />)}
      </Place>}
      lesson={<LessonBlock no="6" title="工厂为什么搬走" concept="工资地价涨了，就往成本低处搬" tasks={TASKS} done={T.done} current={task}
        theory={<>
          <p>企业把产品的生产从原来的地方转移到别的地方，叫产业转移。服装、电子装配这类劳动力密集型产业，对工资特别敏感；原来的地方工资、地价上涨，就会向成本较低的地方转移。交通和配套条件改善，会加快转移。</p>
          <p className="mt-3">对转出地：腾出土地和劳动力，有利于发展研发、设计等产业，促进产业升级，也可能一时减少一部分就业。对转入地：带来就业和工业化，也会带来环境压力。</p>
          <p className="mt-3">我国东部沿海的一部分纺织服装、电子装配产业，就向中西部地区和东南亚转移。数字是为了比较大小设的，不代表真实的价格。</p>
        </>} />}
      finale={T.finale && <Finale t="哪里成本低，劳动力密集的工厂就往哪里搬">沿海的工资和地价上涨，服装厂迁到成本更低的内陆，交通改善会加快转移。沿海腾出空间发展研发和设计，内陆增加了就业，也要留意环境。</Finale>}
      panel={<Glass className="px-4 py-4">
        <Head title={`${yr ? `${yr} 年后` : '现在'} · 做一件衬衫的成本`} />
        <div className="mt-3 flex justify-center gap-8">
          {(['coast', 'inland'] as Side[]).map(p => { const c = bill(p); return <div key={p} className="flex w-[92px] flex-col items-center">
            <div className={cn('text-[26px] leading-none font-bold tabular-nums', cheap === p && 'text-[#7fe3d4]')}>{set ? g1(c.total) : '—'}<small className="ml-1 text-[12px] font-medium text-white/55">元</small></div>
            <div className="mt-2 flex h-[176px] w-14 flex-col-reverse overflow-hidden rounded-md bg-white/[0.06]">{PARTS.map(([k, n, col], i) => <button key={k} aria-label={`${name[p]} ${n}`} onClick={() => setPart([p, i])} className={cn('flex w-full flex-none items-center justify-center overflow-hidden text-[12.5px] font-semibold text-[#10151a] transition-all duration-700', part?.[0] === p && part[1] === i && 'ring-2 ring-white ring-inset')} style={{ height: `${c[k] / 60 * 100}%`, background: col }}>{c[k] >= 5 ? g1(c[k]) : ''}</button>)}</div>
            <div className="mt-1.5 text-[14px] font-semibold">{name[p]}{p === 'inland' && road && <small className="ml-1 text-[12px] font-normal text-white/55">已通高速</small>}</div>
          </div> })}
        </div>
        <table className="mt-3 w-full text-[13px] tabular-nums"><tbody>{PARTS.map(([k, n, col], i) => <tr key={k} className={cn('border-t border-white/10', part?.[1] === i && 'bg-white/10')}><td className="py-1.5"><span className="flex items-center gap-1.5"><i className="size-2.5 rounded-[3px]" style={{ background: col }} />{n}</span></td><td className="w-11 text-right">{g1(a[k])}</td><td className="w-11 text-right">{g1(b[k])}</td></tr>)}</tbody></table>
        <p className="mt-3 rounded-xl bg-white/[0.06] px-3 py-2 text-[13.5px] leading-relaxed text-white/80">{part ? <>{name[part[0]]}的{PARTS[part[1]][1]}：{PARTS[part[1]][3](part[0], yr, road)}{' '}→ <b className="text-white">{g1(bill(part[0])[PARTS[part[1]][0]])}</b> 元</> : <>{name[cheap]}便宜 <b className="text-white">{g1(Math.abs(a.total - b.total))}</b> 元。点柱子上的一段，看它怎么算。</>}</p>
        {task === 'old' && <button onClick={() => { setLooking(true); look() }} disabled={looking} className={cn('mt-3 flex h-11 w-full items-center justify-center rounded-xl text-[15px] font-medium disabled:opacity-50', looking ? IDLE : GO)}>看沿海的老厂房</button>}
      </Glass>}
      actions={<>
        <LabButton primary={next === 'stay'} pulse={next === 'stay'} disabled={!set} onClick={stay}>留在沿海</LabButton>
        <LabButton primary={next === 'move'} pulse={next === 'move'} disabled={!set || moved} onClick={move}>迁到内陆</LabButton>
        <LabButton primary={next === 'road'} pulse={next === 'road'} disabled={!set || road} onClick={build}>修通高速</LabButton>
      </>}
      extras={<Control label="时间"><Lit><Segmented label="时间" pulse={want !== null} want={want} disabled={!set} value={y} onChange={v => { setY(v as Y); if (v === '20') setView('l6') }} options={[{ value: '0', label: '现在' }, { value: '10', label: '10 年后' }, { value: '20', label: '20 年后' }]} /></Lit></Control>}
    />
  )
}
