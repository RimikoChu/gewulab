// 地表形态的塑造 · 第 7 课 聚落和交通：村子依次放到四处，各来一场洪水检验；再从河谷往山口修路，比直路和盘山路的坡度。
import { useEffect, useMemo, useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, Segmented, type Task } from '@/components/lab/lab-shell'
import { useSlide, useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { cn } from '@/lib/utils'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { FLOOD, MAX_SLOPE, RISE, SITES, STRAIGHT, flooded, minLength, slope, type Site } from './physics'
import { At, Pin, Road, Staff, Truck, Village, groundY, ribbon, type V3 } from './props'
import Spot, { type ViewKey } from './stage'
import { FAN, PASS, passX, type Data } from './stations'
import { VOICE } from './voice'
import { useStation } from './world'

const KEYS: Site[] = ['a', 'b', 'c', 'd'], S1 = slope(RISE, STRAIGHT), L2 = minLength(RISE, MAX_SLOPE), S2 = slope(RISE, L2)
const TASKS: Task[] = [
  { id: 'wet', text: '把村子放到甲、丙，各来一场洪水', note: '两处都被淹：离河面太近' },
  { id: 'dry', text: '再放到乙、丁，各来一场洪水', note: '两处都安全，又有水、有平地' },
  { id: 'straight', text: '修一条直路上山口，量坡度', note: `${S1}%，卡车爬不上去（要求不超过 ${MAX_SLOPE * 100}%）` },
  { id: 'zig', text: '算一算至少要修多长，修盘山路', note: `${L2 / 1000} km，坡度降到 ${S2}%` },
]
/** 村子和水尺的位置 */
const POS: Record<Site, { x: number; z: number; dir: number; scale: number; narrow?: number; n: number; staff: [number, number] }> = {
  a: { x: -14.2, z: -53.5, dir: 1.02, scale: 1.12, narrow: 0.92, n: 8, staff: [-11, -46.5] },
  b: { x: -2, z: -19.5, dir: 0.15, scale: 0.8, n: 12, staff: [2.2, -7.9] },
  c: { x: 12, z: -11.6, dir: 0.06, scale: 0.72, narrow: 0.8, n: 12, staff: [17.5, -10.2] },
  d: { x: 24, z: -20.5, dir: 0.02, scale: 0.8, n: 12, staff: [19, -10] },
}
const VIEW: Record<Site, ViewKey> = { a: 'siteA', b: 'siteB', c: 'siteC', d: 'siteD' }

/** 直路和盘山路：沿山坡贴着地面 */
function roads(data: Data) {
  const y = (x: number, z: number) => groundY(data, x, z), P = PASS
  const st: V3[] = Array.from({ length: 37 }, (_, i) => { const z = P.z0 - i * (P.z0 - P.z1) / 36; return [P.x, y(P.x, z), z] })
  const zg: V3[] = Array.from({ length: 121 }, (_, i) => { const z = P.z0 - i * (P.z0 - P.z1) / 120, x = passX(z); return [x, y(x, z), z] })
  return { st: ribbon(st, 1.4, 0.2), zg: ribbon(zg, 1.4, 0.2) }
}
type Rd = ReturnType<typeof roads>['st']
function Going({ road, t }: { road: Rd; t: number }) {
  const u = Math.min(0.995, Math.max(0.005, t)), p = road.curve.getPointAt(u), d = road.curve.getTangentAt(u)
  return <group position={[p.x, p.y + 0.22, p.z]} rotation={[0, Math.atan2(d.x, d.z), 0]}><group rotation-x={-Math.asin(d.y)}><Truck s={1.9} /></group></group>
}

export default function Lesson7() {
  const [site, setSite] = useState<Site | ''>('')
  const [flood, setFlood] = useState(false)
  const [res, setRes] = useState<Site[]>([])
  const [road, setRoad] = useState<0 | 1 | 2>(0)
  const lvl = useSlide(flood ? FLOOD : 0, 2.6), r1 = useSlide(road >= 1 ? 1 : 0, 0.5), r2 = useSlide(road >= 2 ? 1 : 0, 0.28), c1 = useSlide(r1 === 1 && road === 1 ? 0.5 : road === 2 ? 0 : 0, road === 2 ? 2 : 0.2), c2 = useSlide(r2 === 1 ? 1 : 0, 0.16)
  const T = useTasks('gewu:landform:7', TASKS)
  useEffect(() => { if (!flood || lvl < FLOOD || !site) return; const t = setTimeout(() => { const n = res.includes(site) ? res : [...res, site]; setRes(n); setFlood(false); T.check(id => (id === 'wet' && n.includes('a') && n.includes('c')) || (id === 'dry' && n.includes('b') && n.includes('d'))) }, 1900); return () => clearTimeout(t) }, [flood, lvl])   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (c1 === 0.5) T.check(id => id === 'straight'); if (c2 === 1) T.check(id => id === 'zig') }, [c1, c2])   // eslint-disable-line react-hooks/exhaustive-deps
  const [near, setNear] = useState(true)
  useEffect(() => { if (!site) return; setNear(false); const t = setTimeout(() => setNear(true), 1900); return () => clearTimeout(t) }, [site])
  const busy = flood || lvl > 0 || !near
  const resetAll = () => { setSite(''); setFlood(false); setRes([]); setRoad(0); T.reset() }
  const task = T.current, want: Site = !res.includes('a') ? 'a' : !res.includes('c') ? 'c' : !res.includes('b') ? 'b' : 'd'
  const { hint, next }: { hint: string; next: 'site' | 'flood' | 'straight' | 'zig' | null } = (() => {
    if (!task) return { hint: '都做完了。近水、有地、避洪；路宁可绕远，不可太陡。', next: null }
    if (road === 1 && c1 < 0.5) return { hint: r1 < 1 ? '直路正在往上修…' : '卡车往上爬…', next: null }
    if (road === 2 && c2 < 1) return { hint: r2 < 1 ? '盘山路绕着弯往上修…' : '卡车沿着盘山路慢慢上山…', next: null }
    if (task.id === 'wet' || task.id === 'dry') {
      if (flood || lvl > 0) return { hint: flood ? `洪水来了，河面涨高 ${FLOOD} 米…` : '洪水退下去…', next: null }
      if (!near) return { hint: '村子搬过去…', next: null }
      if (site !== want) return { hint: `${{ a: '村子放哪里好？先放到甲：峡谷谷底', c: '再放到丙：河漫滩低处，地最肥', b: '换到乙：冲积扇的中下部', d: '最后放到丁：河流阶地' }[want]}`, next: 'site' }
      return { hint: `这里高出平时河面 ${SITES[want].above} 米。来一场洪水试试`, next: 'flood' }
    }
    if (task.id === 'straight') return { hint: `村子定了。要修路翻过山口：升高 ${RISE} 米。先修一条直路`, next: 'straight' }
    return { hint: `直路坡度 ${S1}%，太陡。要不超过 ${MAX_SLOPE * 100}%，至少修 ${L2 / 1000} 千米`, next: 'zig' }
  })()
  const onRoad = road > 0 || task?.id === 'straight' || task?.id === 'zig'
  const fan = useStation('fan'), pass = useStation('pass'), rd = useMemo(() => pass && roads(pass), [pass])
  const view: ViewKey = onRoad || T.finale ? 'pass' : site ? VIEW[site] : 'home', gy = (k: Site) => fan ? groundY(fan, POS[k].x, POS[k].z) : 0
  const result = (k: Site) => res.includes(k) ? (flooded(SITES[k].above, FLOOD) ? '被淹' : '安全') : '—'
  const labels: Label[] = view === 'pass' ? [
    { id: 'p', at: [PASS.x, PASS.y + 2.4, PASS.z1 - 1], ax: 0.5, className: 'scene-tag -translate-y-full', children: <><small>山口</small>高 {RISE} m</> },
    { id: 's1', at: [PASS.x + 1.2, 5.6, -13], ax: 0, className: 'scene-tag transition-opacity', style: { opacity: r1 === 1 && road === 1 ? 1 : 0 }, children: <><small>直路 {STRAIGHT / 1000} km</small>坡度 {S1}%</> },
    { id: 's2', at: [PASS.x + 9.6, 10.6, -23], ax: 0, className: 'scene-tag key transition-opacity', style: { opacity: r2 === 1 ? 1 : 0 }, children: <><small>盘山路 {L2 / 1000} km</small>坡度 {S2}%</> },
  ] : KEYS.flatMap((k): Label[] => [
    { id: k, at: [POS[k].x, gy(k) + (site === k ? 3 : 4), POS[k].z], ax: 0.5, className: `scene-tag ${site === k ? 'key' : ''} -translate-y-full transition-opacity`, style: { opacity: !site || site === k ? 1 : 0 }, children: <>{SITES[k].name}<small className="ml-1.5">{SITES[k].where}</small></> },
    { id: `w${k}`, at: [POS[k].staff[0] + 0.4, gy(k) + (k === 'a' ? 0.2 : -gy(k) + 1.3), POS[k].staff[1]], ax: 0, className: 'scene-tag -translate-y-1/2 transition-opacity', style: { opacity: site === k && near ? 1 : 0 }, children: <><small>河面</small>+{lvl.toFixed(0)} m</> },
  ])
  return (
    <LabShell title="地表形态的塑造" lessons={LESSONS} current="7" narration={voiced(NARRATION['7'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="洪水和公路"
      stage={<Spot at={view} labels={labels} look={{ fan: { flood: lvl * FAN.m } }}>
        {fan && <At kind="fan">
          {KEYS.map(k => <group key={k}>
            <group onClick={e => { e.stopPropagation(); if (!busy && !onRoad) setSite(k) }}><Village data={fan} {...POS[k]} scale={POS[k].scale * (site ? 1 : 1.2)} ghost={site !== k} /></group>
            {site !== k && <Pin at={[POS[k].x, gy(k), POS[k].z]} h={3.2} pulse={next === 'site' && want === k} onClick={busy || onRoad ? undefined : () => setSite(k)} />}
            <Staff at={[POS[k].staff[0], groundY(fan, ...POS[k].staff) - 0.1, POS[k].staff[1]]} m={FAN.m} n={9} />
          </group>)}
        </At>}
        {rd && <At kind="pass">
          {road >= 1 && road < 2 && <Road road={rd.st} show={r1} w={1.4} />}{road === 2 && <Road road={rd.zg} show={r2} w={1.4} />}
          {(road === 0 || (road === 1 && r1 < 1) || (road === 2 && r2 < 1)) && <group position={[PASS.x - 2.6, groundY(pass!, PASS.x - 2.6, -3.4) + 0.05, -3.4]} rotation-y={1.5}><Truck s={1.9} /></group>}
          {road === 1 && r1 === 1 && <Going road={rd.st} t={c1} />}{road === 2 && r2 === 1 && <Going road={rd.zg} t={c2} />}
          <Pin at={[PASS.x, PASS.y, PASS.z1]} h={2.2} color="#35c7b3" />
        </At>}
      </Spot>}
      lesson={<LessonBlock no="7" title="聚落和交通" concept="近水、有地、避洪；路宁可绕远，不可太陡" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>聚落多分布在<b className="text-white">冲积扇、河漫滩平原、三角洲</b>：地势平坦、土壤肥沃、取水方便。同时要避开洪水，选在阶地、自然堤这类较高的地方。山区聚落多沿河谷分布。</p>
          <p className="mt-2">河西走廊的绿洲城镇，就排在祁连山前冲积扇的边缘。</p>
          <p className="mt-2">山地的线路尽量沿河谷、山间盆地走，在陡坡上<b className="text-white">迂回展线</b>降低坡度，并避开断层、滑坡地段。</p>
          <p className="mt-2 text-[13px] text-white/60">高差、洪水位和 {MAX_SLOPE * 100}% 的坡度要求是示意值。</p>
        </>} />}
      finale={T.finale && <><p className="text-[17px] leading-snug font-bold">聚落选在平坦、肥沃、取水方便又不被洪水淹没的地方，如冲积扇的中下部和河流阶地</p><p className="mt-1 text-[14px] text-white/70">山区修路靠迂回展线来降低坡度。</p></>}
      panel={
        <Glass className="px-4 py-4">
          {!onRoad ? <>
            <div className="flex items-end justify-between"><div><div className="text-[13px] text-white/60">高出平时河面</div><div className="mt-1 text-[42px] leading-none font-bold tabular-nums">{site ? SITES[site].above : '—'}<span className="ml-1 text-[15px] font-medium text-white/55">m</span></div></div><div className="text-right"><div className="text-[13px] text-white/60">洪水涨高</div><div className="mt-1 text-[24px] font-bold tabular-nums">{FLOOD}<span className="ml-1 text-[13px] font-medium text-white/55">m</span></div></div></div>
            <table className="mt-4 w-full text-[13.5px]"><thead><tr className="text-left text-[12px] text-white/50"><th className="pb-1.5 pl-2 font-normal">村址</th><th className="pb-1.5 font-normal">高出</th><th className="pb-1.5 font-normal">耕地</th><th className="pb-1.5 font-normal">取水</th><th className="pb-1.5 font-normal">洪水时</th></tr></thead>
              <tbody>{KEYS.map(k => <tr key={k} className={cn('h-10', site === k && 'bg-white/14')}><td className="rounded-l-lg pl-2 text-[15px] font-bold">{SITES[k].name}</td><td className="tabular-nums">{SITES[k].above} m</td><td>{SITES[k].land}</td><td>{SITES[k].water}</td><td className={cn('rounded-r-lg font-semibold', result(k) === '被淹' ? 'text-[#ff9a8a]' : result(k) === '安全' ? 'text-[#7fe3d4]' : 'text-white/35')}>{result(k)}</td></tr>)}</tbody></table>
            <p className="mt-3 text-[13px] leading-snug text-white/60">{site ? { a: '峡谷谷底：地方窄，两边是陡坡', b: '冲积扇中下部：土层厚，地下水浅，有泉', c: '河漫滩：土最肥，可是离河面太近', d: '河流阶地：平坦，比河面高出一截' }[site] : '四处都离水不远，差别在高低和耕地'}</p>
          </> : <>
            <div className="text-center"><div className="text-[13px] text-white/60">{road === 2 ? '盘山路' : '直路'}的坡度（示意）</div><div className="mt-1 text-[46px] leading-none font-bold tabular-nums">{road === 0 ? '—' : road === 2 ? S2 : S1}<span className="ml-1 text-[16px] font-medium text-white/55">%</span></div><p className="mt-2 font-formula text-[15px] text-white/70">坡度 = 高差 ÷ 水平长度</p></div>
            {([['直路', STRAIGHT, S1, 1], ['盘山路', L2, S2, 2]] as const).map(([n, l, s, i]) => <div key={n} className={cn('mt-3 rounded-xl px-3 py-2.5', road === i ? 'bg-white/16' : 'bg-white/8', road < i && 'opacity-45')}><div className="flex justify-between text-[15px]"><b>{n}</b><span className="tabular-nums">{road >= i ? `${RISE} ÷ ${l} = ${s}%` : '—'}</span></div><p className="mt-0.5 text-[13px] text-white/60">{road >= i ? (s > MAX_SLOPE * 100 ? `超过 ${MAX_SLOPE * 100}%，卡车爬到一半停住了` : `正好 ${MAX_SLOPE * 100}%，路长 ${l / 1000} km，卡车上得去`) : '还没修'}</p></div>)}
            {T.done.straight && <p className="mt-3 font-formula text-[15px] leading-relaxed text-white/75">至少长 = {RISE} ÷ {MAX_SLOPE} = <b className="text-white">{L2} m</b></p>}
          </>}
        </Glass>
      }
      actions={<>
        <LabButton primary={next === 'flood'} pulse={next === 'flood'} onClick={() => setFlood(true)} disabled={!site || busy || onRoad}>来一场洪水</LabButton>
        <LabButton primary={next === 'straight'} pulse={next === 'straight'} onClick={() => setRoad(1)} disabled={!T.done.dry || road > 0}>修直路</LabButton>
        <LabButton primary={next === 'zig'} pulse={next === 'zig'} onClick={() => setRoad(2)} disabled={!T.done.straight || road > 1}>修盘山路</LabButton>
      </>}
      extras={<Control label="村址"><Segmented label="村址" pulse={next === 'site'} want={next === 'site' ? want : null} disabled={busy || onRoad} value={site as Site} onChange={k => setSite(k as Site)} options={KEYS.map(k => ({ value: k, label: SITES[k].name }))} /></Control>}
    />
  )
}
