// 昼夜长短和正午太阳高度 · 第 4 课 正午的影子：在广场南边的立杆前，量四个节气正午的影长，算正午太阳高度 H = 90° − 纬度差。
// 换到漠河比一比；换到海口，找出立杆没有影子的两天，看影子什么时候朝南。太阳是这一课自己的平行光，影子是真算出来的。
import { useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { cn } from '@/lib/utils'
import { LabStage, useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { GNO, POLE_TOP } from './gnomon'
import { useDays, useTween, wrapN } from './hooks'
import { LESSONS, goLesson } from './lessons'
import { SunLight } from './light'
import { Arc, Dot, Line } from './marks'
import { NARRATION } from './narration'
import { Big, Chart, Fin, H2, MONTH_TICKS, Rows, nameTag, valTag } from './parts'
import { CITY, POLE, TERM, TERM_NAME, TILT, dateText, declination, directDays, dms, latText, noonAltitude, noonVector, shadow, shadowSide, type TermKey } from './physics'
import { VOICE } from './voice'
import { SPOT, type Want } from './world'

type C = 'haikou' | 'shanghai' | 'mohe'
const CITIES: C[] = ['haikou', 'shanghai', 'mohe']
const NEXT: Record<TermKey, TermKey> = { summer: 'autumn', autumn: 'winter', winter: 'spring', spring: 'summer' }
const DIRECT = directDays(20).map(Math.round)
const SIDE = { north: '朝北', south: '朝南', none: '没有影子' } as const
const TASKS: Task[] = [
  { id: 'sh1', text: '上海，夏至正午：量影长，算正午太阳高度', note: '影长 0.27 m；H = 90° −（31° − 23°26′）= 82°26′' },
  { id: 'sh2', text: '走过秋分、冬至、春分，各量一次', note: '冬至 H = 90° −（31° + 23°26′）= 35°34′，影长 2.80 m；春分 59°，1.20 m' },
  { id: 'mohe', text: '换漠河：夏至、冬至各量一次', note: '漠河夏至 60°26′，冬至 13°34′，冬至影长 8.29 m' },
  { id: 'direct', text: '换海口：找出立杆没有影子的两天', note: '5 月 21 日前后、7 月 24 日前后，太阳直射海口' },
  { id: 'south', text: '海口夏至这天正午，影子朝哪边？', note: '朝南：直射点在海口以北，H = 86°34′' },
]
interface Rec { c: C; N: number }

/** 画面一角的小地球剖面：当地纬线和直射点纬线之间夹着的那段弧 */
function Section({ lat, dec }: { lat: number; dec: number }) {
  const R = 46, cx = 70, cy = 62, p = (a: number) => [cx + Math.cos(a * Math.PI / 180) * R, cy - Math.sin(a * Math.PI / 180) * R]
  const [lx, ly] = p(lat), [dx, dy] = p(dec), a0 = Math.min(lat, dec), a1 = Math.max(lat, dec)
  const arc = Array.from({ length: 13 }, (_, i) => p(a0 + (a1 - a0) * i / 12).map((v, j) => j === 0 ? cx + (v - cx) * 1.18 : cy + (v - cy) * 1.18).join(',')).join(' ')
  return <svg viewBox="0 0 290 124" className="mt-2 w-full">
    <defs><linearGradient id="sec" x1="0" x2="1"><stop offset="0" stopColor="#3a6fa8" /><stop offset="1" stopColor="#1b2f4a" /></linearGradient></defs>
    {[-26, 0, 26].map(y => <line key={y} x1={150} x2={248} y1={cy - y * 0.9} y2={cy - y * 0.9} stroke="#ffe27a" strokeOpacity={0.55} strokeDasharray="5 4" />)}
    <text x={252} y={cy - 26 * 0.9 + 4} fontSize="11" fill="rgba(255,255,255,0.6)">阳光</text>
    <circle cx={cx} cy={cy} r={R} fill="url(#sec)" stroke="rgba(255,255,255,0.4)" />
    <line x1={cx - R} x2={cx + R} y1={cy} y2={cy} stroke="rgba(255,255,255,0.35)" />
    <line x1={cx} y1={cy} x2={dx} y2={dy} stroke="#ff5a3c" strokeWidth={2} /><circle cx={dx} cy={dy} r={3.5} fill="#ff5a3c" />
    <line x1={cx} y1={cy} x2={lx} y2={ly} stroke="#ffffff" strokeWidth={2} /><circle cx={lx} cy={ly} r={3.5} fill="#fff" />
    {a1 - a0 > 0.5 && <polyline points={arc} fill="none" stroke="#ffd24a" strokeWidth={2.2} />}
    <text x={lx + 8} y={lat >= dec ? ly - 4 : ly + 13} fontSize="11.5" fill="#fff">当地 {latText(lat)}</text>
    <text x={dx + 8} y={dec > lat ? dy - 4 : dy + 13} fontSize="11.5" fill="#ff8a6a">直射点 {latText(dec)}</text>
    <text x={150} y={116} fontSize="12" fill="#ffd24a">{a1 - a0 > 0.01 ? `纬度差 ${dms(a1 - a0)}` : '纬度差 0°'}</text>
  </svg>
}

export default function Lesson4() {
  const D = useDays(TERM.summer, 70)
  const [city, setCity] = useState<C>('haikou')
  const [term, setTerm] = useState<TermKey>('summer')
  const [recs, setRecs] = useState<Rec[]>([])
  const [found, setFound] = useState<number[]>([])
  const [pick, setPick] = useState<string | null>(null)
  const [note, setNote] = useState<string | null>(null)
  const tape = useTween(0, 1.4)                     // 量影长：卷尺从杆脚拉到影端
  const T = useTasks('gewu:sunpath:4', TASKS)
  const N = wrapN(D.N), dec = declination(N), lat = CITY[city].lat
  const H = noonAltitude(lat, dec), L = shadow(POLE, H), side = shadowSide(lat, dec)
  const busy = D.moving || tape.moving
  const onTerm = Math.abs(N - TERM[term]) < 0.5
  const measured = recs.some(r => r.c === city && Math.abs(r.N - N) < 0.5)
  const judge = (rs: Rec[], f: number[], pk: string | null) => T.check(id => {
    const has = (c: C, t: TermKey) => rs.some(r => r.c === c && Math.abs(r.N - TERM[t]) < 0.5)
    if (id === 'sh1') return has('shanghai', 'summer')
    if (id === 'sh2') return has('shanghai', 'autumn') && has('shanghai', 'winter') && has('shanghai', 'spring')
    if (id === 'mohe') return has('mohe', 'summer') && has('mohe', 'winter')
    if (id === 'direct') return f.length >= 2
    return pk === 'south'
  })
  const measure = () => { if (busy || measured) return; tape.set(0); tape.to(1, () => { const rs = [...recs, { c: city, N }]; setRecs(rs); judge(rs, found, pick) }) }
  const step = () => { if (busy) return; const t = NEXT[term]; setTerm(t); tape.set(0); D.goTo(D.N + ((((TERM[t] - D.N) % 365) + 365) % 365 || 365)) }
  const findDirect = () => {
    if (busy) return
    if (city !== 'haikou') { setNote(`${CITY[city].name}在北回归线以北，一年到头太阳都到不了头顶`); setTimeout(() => setNote(null), 3600); return }
    const t = DIRECT.find(d => !found.includes(d)) ?? DIRECT[0]
    tape.set(0); D.goTo(D.N + ((((t - D.N) % 365) + 365) % 365), () => { const f = found.includes(t) ? found : [...found, t]; setFound(f); judge(recs, f, pick) })
  }
  const choose = (k: string) => { if (pick === 'south') return; setPick(k); if (k === 'south') judge(recs, found, k) }
  const pickCity = (c: C) => { setCity(c); tape.set(0) }
  const toSummer = () => { if (busy) return; setTerm('summer'); tape.set(0); D.goTo(D.N + ((((TERM.summer - D.N) % 365) + 365) % 365)) }
  const resetAll = () => { D.set(TERM.summer); setCity('haikou'); setTerm('summer'); setRecs([]); setFound([]); setPick(null); setNote(null); tape.set(0); T.reset() }

  const task = T.current
  const has = (c: C, t: TermKey) => recs.some(r => r.c === c && Math.abs(r.N - TERM[t]) < 0.5)
  const { hint, next, want }: { hint: string; next: 'city' | 'measure' | 'term' | 'direct' | 'quiz' | null; want?: C } = (() => {
    if (note) return { hint: note, next: null }
    if (!task) return { hint: '都做完了。拖面板上的日期竖线，看影子一年里怎样变长变短。', next: null }
    if (busy) return { hint: tape.moving ? '从杆脚量到影子的尖…' : '日期一天天走，正午的太阳慢慢变高变低…', next: null }
    const go = (c: C, t: TermKey, say: string) => {
      if (city !== c) return { hint: `换到${CITY[c].name}`, next: 'city' as const, want: c }
      if (!(onTerm && term === t)) return { hint: `${CITY[city].name}：走到下一个节气，${TERM_NAME[NEXT[term]]}`, next: 'term' as const }
      return { hint: say, next: 'measure' as const }
    }
    if (task.id === 'sh1') return go('shanghai', 'summer', '上海，夏至正午。量一量立杆的影子有多长')
    if (task.id === 'sh2') { const t = (['autumn', 'winter', 'spring'] as TermKey[]).find(x => !has('shanghai', x))!; return go('shanghai', t, t === 'winter' ? '冬至正午，太阳低多了。量影子，算正午太阳高度' : `${TERM_NAME[t]}正午。量一量影子`) }
    if (task.id === 'mohe') { const t = (['summer', 'winter'] as TermKey[]).find(x => !has('mohe', x))!; return go('mohe', t, t === 'summer' ? '漠河更靠北。夏至正午，量一量影子' : '漠河的冬至正午。量一量影子') }
    if (task.id === 'direct') {
      if (city !== 'haikou') return { hint: '换到海口：它在北回归线以南', next: 'city', want: 'haikou' }
      return { hint: found.length ? '影子缩到杆脚下了。还有一天，再找一次' : '海口一年里有两天正午没有影子。找直射的那一天', next: 'direct' }
    }
    if (city !== 'haikou') return { hint: '换回海口', next: 'city', want: 'haikou' }
    if (!(onTerm && term === 'summer')) return { hint: '走到下一个节气，一直走到夏至', next: 'term' }
    if (!measured) return { hint: '海口的夏至正午。量一量影子', next: 'measure' }
    return { hint: pick && pick !== 'south' ? '看看太阳在哪边：直射点在海口的北边' : '海口夏至这天正午，影子朝哪边？在面板上选', next: 'quiz' }
  })()

  // 场景：太阳方向、影端、光线、角度弧
  const sv = noonVector(lat, dec)                     // [东, 北, 上]
  const dirN = side === 'south' ? 1 : -1              // 影子朝北：影端在杆脚以北（−z）
  const tip: [number, number, number] = [GNO.x, GNO.top + 0.004, GNO.z + (side === 'south' ? L : -L) * (side === 'none' ? 0 : 1)]
  const toSun: [number, number, number] = [sv[0], sv[2], -sv[1]]
  const back: [number, number, number] = [POLE_TOP[0] + toSun[0] * 4, POLE_TOP[1] + toSun[1] * 4, POLE_TOP[2] + toSun[2] * 4]
  const showM = measured && !tape.moving
  const tapeTip: [number, number, number] = [tip[0] + 0.33, tip[1], GNO.z + (tip[2] - GNO.z) * tape.v]
  const labels: Label[] = [
    valTag('L', [GNO.x + 0.35, GNO.top - 0.25, (GNO.z + tip[2]) / 2], '影长', `${L.toFixed(2)} m`, true, showM && L > 0.05, 0.5),
    valTag('H', [tip[0], tip[1] + 0.35, tip[2] - dirN * 0.0 + (side === 'south' ? 0.25 : -0.25)], '正午太阳高度', dms(H), true, showM, side === 'south' ? 0 : 1),
    nameTag('pole', [GNO.x, POLE_TOP[1] + 0.25, GNO.z], '立杆 · 高 2 m'),
    nameTag('strip', [GNO.x, GNO.top + 0.2, GNO.z - 8.5], '圭表石条（朝北）'),
  ]
  const curve = Array.from({ length: 74 }, (_, i) => { const n = 1 + i * 5; return [n, noonAltitude(lat, declination(Math.min(365, n)))] as [number, number] })
  const rows = recs.map(r => { const d = declination(r.N), h = noonAltitude(CITY[r.c].lat, d); return [`${CITY[r.c].name} · ${dateText(r.N)}`, dms(h), `${shadow(POLE, h).toFixed(2)} m`, SIDE[shadowSide(CITY[r.c].lat, d)]] })
  const cam = city === 'mohe' ? SPOT.poleFar : SPOT.pole
  const sameSide = (lat >= 0) === (dec >= 0) || Math.abs(dec) < 0.01
  return (
    <LabShell narration={voiced(NARRATION['4'], VOICE)} title="昼夜长短和正午太阳高度" lessons={LESSONS} current="4" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="立杆（也可以拖面板上的日期竖线）"
      autoStep={() => { if (next === 'quiz') { choose('south'); return true } if (next === 'term' && task?.id === 'south') { toSummer(); return true } return false }}
      stage={<LabStage<Want> labels={labels} target={cam.target} span={cam.span} view={cam.view} sun={0} env={0.3} fog={[120, 900]} world={{}}>
        <SunLight dir={sv} at={[GNO.x, 0, GNO.z - 4]} size={9} far={120} />
        {side !== 'none' && <mesh position={[GNO.x, GNO.top + 0.006, (GNO.z + tip[2]) / 2]} rotation-x={-Math.PI / 2} renderOrder={2}><planeGeometry args={[0.08, Math.abs(tip[2] - GNO.z)]} /><meshBasicMaterial color="#1b1d20" transparent opacity={0.72} depthWrite={false} polygonOffset polygonOffsetFactor={-2} /></mesh>}
        {showM && side !== 'none' && <>
          <Line from={back} to={tip} color="#ffe27a" r={0.018} />
          <Arc at={tip} a={[0, 0, -dirN * 1]} b={toSun} r={0.75} color="#ffd24a" w={0.022} />
          <Dot at={tip} r={0.05} color="#ffd24a" />
        </>}
        {tape.moving && <Line from={[GNO.x + 0.33, GNO.top + 0.01, GNO.z]} to={tapeTip} color="#ff5a3c" r={0.022} />}
      </LabStage>}
      lesson={<LessonBlock no="4" title="正午的影子" concept="离直射点每远 1 个纬度，正午太阳高度就低 1°" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>正午太阳高度是一天中最大的太阳高度。H = 90° − 当地纬度和直射点纬度的差：同在一个半球，两个纬度相减；不在同一个半球，两个纬度相加。</p>
          <p className="mt-2">同一时刻，正午太阳高度由直射点所在的纬线向南北两侧递减。北回归线及其以北的地方，夏至日正午太阳高度最大，冬至日最小。南北回归线之间的地方，一年有两次太阳直射。</p>
          <p className="mt-2">杆高、影长和光线围成一个直角三角形：影长 = 杆高 ÷ tan H。正午的影子朝着背对太阳的方向。古人立杆量影，把正午影子最长的那天定为冬至。</p>
          <p className="mt-2 text-[13.5px] text-white/65">黄赤交角取 23°26′，所以北京夏至的正午太阳高度是 73°26′，和取 23.5° 算出的 73.5° 差 4′。</p>
        </>} />}
      finale={T.finale && <Fin kicker="三座城市都量过了" big="正午太阳高度 = 90° − 当地和直射点的纬度差" small="上海夏至最大、冬至最小，影子全年朝北；回归线之间的地方一年有两次直射，直射点在它北边的日子影子朝南。" />}
      panel={
        <Glass className="px-4 py-4">
          <Big label={`${CITY[city].name}（取 ${lat}°N）· ${dateText(N)} · 正午太阳高度`} value={dms(H)} sub={`90° − ${sameSide ? `|${lat}° − ${dms(Math.abs(dec))}|` : `(${lat}° + ${dms(Math.abs(dec))})`} = ${dms(H)}`} />
          <div className="mt-3 grid grid-cols-2 gap-2">
            <ParamTile symbol="影长" value={showM ? `${L.toFixed(2)} m` : '—'} unit="2 m ÷ tan H" />
            <ParamTile symbol="直射点" value={latText(dec)} unit={SIDE[side]} />
          </div>
          <Section lat={lat} dec={dec} />
          <H2>正午太阳高度—日期（{CITY[city].name}）</H2>
          <Chart x={[1, 365]} y={[0, 90]} xTicks={MONTH_TICKS} yTicks={[0, 30, 60, 90].map(v => ({ v, t: `${v}°` }))} series={[{ pts: curve, color: '#ffd24a', width: 2.2 }]} cursor={N} h={120}
            dots={recs.filter(r => r.c === city).map(r => ({ x: r.N, y: noonAltitude(lat, declination(r.N)), color: '#ff8a4a' }))} onCursor={x => { if (!busy) { D.set(x); tape.set(0) } }} />
          {task?.id === 'south' && measured && <div className="mt-3 rounded-xl bg-white/8 p-3">
            <p className="text-[14px]">海口夏至这天正午，立杆的影子朝哪边？</p>
            <div className="mt-2 grid grid-cols-3 gap-1.5">{(['north', 'south', 'none'] as const).map(k => <button key={k} onClick={() => choose(k)} className={cn('h-10 rounded-lg text-[14px]', pick === k ? (k === 'south' ? 'bg-[#35c7b3] font-semibold text-[#06231f]' : 'bg-[#ff6b6b]/30') : 'bg-white/10 hover:bg-white/18')}>{SIDE[k]}</button>)}</div>
          </div>}
          {rows.length > 0 && <><H2>量过的影子</H2><Rows head={['地方 · 日期', 'H', '影长', '朝向']} rows={rows} hi={rows.length - 1} /></>}
        </Glass>
      }
      actions={<>
        <LabButton primary pulse={next === 'measure'} onClick={measure} disabled={busy || measured}>量正午的影子</LabButton>
        <LabButton pulse={next === 'term'} onClick={step} disabled={busy}>走到下一个节气</LabButton>
        <LabButton pulse={next === 'direct'} onClick={findDirect} disabled={busy}>找直射的那一天</LabButton>
      </>}
      extras={
        <Control label="城市">
          <Segmented label="城市" pulse={next === 'city'} want={want ?? null} value={city} disabled={busy} onChange={v => pickCity(v as C)} options={CITIES.map(c => ({ value: c, label: CITY[c].name }))} />
        </Control>
      }
    />
  )
}
