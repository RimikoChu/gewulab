// 昼夜长短和正午太阳高度 · 第 6 课 集热板斜多少：后楼楼顶的太阳能热水器，在夏至、春秋分、冬至三天各把集热板调到正对正午的太阳，读倾角；
// 再把板固定在 31°、平放，比较三天接收到的比例。侧面的刻度盘上同时标出太阳高度 H 和板的倾角 α，两个角拼成直角。
import { useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { ForceArrow, LabStage, useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { PANEL } from './heater'
import { useKeys, useTween } from './hooks'
import { LESSONS, goLesson } from './lessons'
import { SunLight } from './light'
import { Arc, Line } from './marks'
import { NARRATION } from './narration'
import { Big, Fin, H2, Rows, valTag } from './parts'
import { TERM, declination, dms, noonAltitude, noonVector, receive, tilt } from './physics'
import { VOICE } from './voice'
import { GAP0, NEAR, SPOT, hingeAt, type Want } from './world'

type Day = 'summer' | 'equinox' | 'winter'
type Mode = 'aim' | 'fixed' | 'flat'
const DAYS: Day[] = ['summer', 'equinox', 'winter']
const DAY_NAME: Record<Day, string> = { summer: '夏至', equinox: '春秋分', winter: '冬至' }
const DEC: Record<Day, number> = { summer: declination(TERM.summer), equinox: 0, winter: declination(TERM.winter) }
const LAT = 31, RAD = Math.PI / 180
const MODE_NAME: Record<Mode, string> = { aim: '正对太阳', fixed: '固定 31°', flat: '平放' }
const pct = (t: number, d: Day) => Math.round(receive(t, LAT, DEC[d]) * 100)
const TASKS: Task[] = [
  { id: 'summer', text: '夏至：把板调到正对太阳，读倾角', note: '倾角 7°34′ = 90° − 82°26′' },
  { id: 'others', text: '冬至、春秋分也各调一次', note: '冬至 54°26′，春秋分 31°' },
  { id: 'fixed', text: '把板固定在 31°，看夏至、冬至各接收多少', note: `夏至、冬至都约 ${pct(31, 'summer')}%，春秋分 100%` },
  { id: 'flat', text: '把板平放，再看三天各接收多少', note: `夏至约 ${pct(0, 'summer')}%，春秋分约 ${pct(0, 'equinox')}%，冬至只剩约 ${pct(0, 'winter')}%` },
]

export default function Lesson6() {
  const [day, setDay] = useState<Day>('equinox')
  const [mode, setMode] = useState<Mode | null>(null)
  const [aimed, setAimed] = useState<Day[]>([])
  const [seen, setSeen] = useState<Record<string, Day[]>>({ fixed: [], flat: [] })
  const A = useTween(20, 18)                              // 板的倾角（度）
  const T = useTasks('gewu:sunpath:6', TASKS)
  const dec = DEC[day], H = noonAltitude(LAT, dec), best = tilt(LAT, dec), rec = receive(A.v, LAT, dec)
  const busy = A.moving
  const note = (a: Day[], sn: Record<string, Day[]>) => T.check(id => {
    if (id === 'summer') return a.includes('summer')
    if (id === 'others') return a.includes('winter') && a.includes('equinox')
    if (id === 'fixed') return ['summer', 'winter'].every(x => sn.fixed.includes(x as Day))
    return DAYS.every(x => sn.flat.includes(x))
  })
  const see = (m: Mode | null, d: Day, sn = seen) => { if (m !== 'fixed' && m !== 'flat') return sn; const n = { ...sn, [m]: sn[m].includes(d) ? sn[m] : [...sn[m], d] }; setSeen(n); return n }
  const aim = () => { if (busy) return; setMode('aim'); A.to(best, () => { const a = aimed.includes(day) ? aimed : [...aimed, day]; setAimed(a); note(a, seen) }) }
  const fix = (m: 'fixed' | 'flat') => { if (busy || !T.done.others) return; setMode(m); A.to(m === 'fixed' ? 31 : 0, () => { const sn = see(m, day); note(aimed, sn) }) }
  const pickDay = (d: Day) => { if (busy) return; setDay(d); if (mode === 'aim') setMode(null); const sn = see(mode, d); note(aimed, sn) }
  useKeys(k => { if (busy || (k !== 'up' && k !== 'down')) return; setMode(null); A.set(Math.min(70, Math.max(0, Math.round(A.v) + (k === 'up' ? 1 : -1)))) })
  const resetAll = () => { setDay('equinox'); setMode(null); setAimed([]); setSeen({ fixed: [], flat: [] }); A.set(20); T.reset() }

  const task = T.current
  const { hint, next, want }: { hint: string; next: 'day' | 'aim' | 'fixed' | 'flat' | null; want?: Day } = (() => {
    if (!task) return { hint: '都做完了。按 ↑↓ 键自己调板子，看接收的比例怎样变。', next: null }
    if (busy) return { hint: '板子绕着铰轴慢慢转…', next: null }
    if (task.id === 'summer') return day !== 'summer' ? { hint: '先选夏至', next: 'day', want: 'summer' } : { hint: '夏至正午，太阳很高。把集热板调到正对太阳', next: 'aim' }
    if (task.id === 'others') {
      const d = (['winter', 'equinox'] as Day[]).find(x => !aimed.includes(x))!
      return day !== d ? { hint: `换到${DAY_NAME[d]}`, next: 'day', want: d } : { hint: `${DAY_NAME[d]}正午，太阳${d === 'winter' ? '低多了' : '在中间'}。再把板调到正对太阳`, next: 'aim' }
    }
    const m: Mode = task.id === 'fixed' ? 'fixed' : 'flat'
    if (mode !== m) return { hint: m === 'fixed' ? '装热水器时板子多半是固定的。把板固定在 31°' : '要是图省事，把板平放呢？', next: m }
    const order: Day[] = m === 'fixed' ? ['summer', 'winter'] : ['summer', 'winter', 'equinox']
    const d = order.find(x => !seen[m].includes(x))!
    return { hint: `板子不动，换到${DAY_NAME[d]}看看接收多少`, next: 'day', want: d }
  })()

  // 场景：铰轴、板的方向、法线、几条平行的阳光
  const hg = hingeAt(GAP0), a = A.v * RAD
  const along: [number, number, number] = [0, Math.sin(a), -Math.cos(a)], nrm: [number, number, number] = [0, Math.cos(a), Math.sin(a)]
  const sun: [number, number, number] = [0, Math.sin(H * RAD), Math.cos(H * RAD)]
  const at = (s: number, x = 0, lift = 0.12): [number, number, number] => [hg[0] + x, hg[1] + along[1] * s + nrm[1] * lift, hg[2] + along[2] * s + nrm[2] * lift]
  const mid = at(PANEL.L / 2, 0, 0.14)
  const dialX = hg[0] + PANEL.W / 2 + 0.2
  const rays = [0.35, 0.8, 1.25, 1.7].flatMap(s => [-0.55, 0.35].map(x => { const p = at(s, x, 0.12); return { p, q: [p[0] + sun[0] * 3.2, p[1] + sun[1] * 3.2, p[2] + sun[2] * 3.2] as [number, number, number] } }))
  const aimedNow = Math.abs(A.v - best) < 0.05
  const labels: Label[] = [
    valTag('a', [dialX, hg[1] + 0.35, hg[2] - 0.75], '板的倾角 α', dms(A.v), true, true, 0.5),
    valTag('h', [dialX, hg[1] + 0.95, hg[2] + 0.55], '太阳高度 H', dms(H), false, true, 0.5),
    valTag('r', [hg[0] - 0.4, mid[1] + 0.75, mid[2]], '板面接收', `${Math.round(rec * 100)}%`, aimedNow, true, 0.5),
  ]
  const rows = (['fixed', 'flat'] as const).filter(m => seen[m].length).map(m => [MODE_NAME[m], ...DAYS.map(d => seen[m].includes(d) ? `${pct(m === 'fixed' ? 31 : 0, d)}%` : '—')])
  return (
    <LabShell narration={voiced(NARRATION['6'], VOICE)} title="昼夜长短和正午太阳高度" lessons={LESSONS} current="6" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="集热板（键盘 ↑↓ 每次 1°）"
      stage={<LabStage<Want> labels={labels} target={SPOT.roof(GAP0).target} span={SPOT.roof(GAP0).span} view={SPOT.roof(GAP0).view} sun={0} env={0.35} {...NEAR} world={{ gap: GAP0, tilt: A.v }}>
        <SunLight dir={noonVector(LAT, dec)} at={[hg[0], hg[1], hg[2]]} size={8} far={160} />
        {rays.map((r, i) => <Line key={i} from={r.q} to={r.p} color="#ffe27a" r={0.008} opacity={0.85} />)}
        <ForceArrow tip={[mid[0] + nrm[0] * 0.9, mid[1] + nrm[1] * 0.9, mid[2] + nrm[2] * 0.9]} dir={nrm} len={0.85} color={aimedNow ? '#35c7b3' : '#ffffff'} thick={0.35} />
        <Arc at={[dialX, hg[1], hg[2]]} a={[0, 0, -1]} b={along} r={0.62} color="#35c7b3" w={0.014} />
        <Arc at={[dialX, hg[1], hg[2]]} a={[0, 0, 1]} b={sun} r={0.72} color="#ffd24a" w={0.014} />
        <Line from={[dialX, hg[1], hg[2]]} to={[dialX, hg[1] + sun[1] * 0.8, hg[2] + sun[2] * 0.8]} color="#ffd24a" r={0.008} />
      </LabStage>}
      lesson={<LessonBlock no="6" title="集热板斜多少" concept="集热板的倾角和正午太阳高度互余" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>集热板和阳光垂直时，接收到的太阳辐射最多。这时集热板和地面的夹角 α 与正午太阳高度 H 互余：α = 90° − H，也就是当地和直射点的纬度差。</p>
          <p className="mt-2">一年里正午太阳高度在变：冬天太阳低，板要立起来一些；夏天太阳高，板要放平一些。可调的支架随季节调，固定的支架只能取一个折中的角度。</p>
          <p className="mt-2">斜射时，同样宽的一束光摊在更大的板面上，每一块板面分到的就少。接收的比例是光线和板面法线夹角的余弦。</p>
          <p className="mt-2 text-[13.5px] text-white/65">这里只比较正午这一刻板面接收到的直射阳光，没有算一整天和天气的影响。</p>
        </>} />}
      finale={T.finale && <Fin kicker="三种装法都比过了" big="集热板和地面的夹角 = 90° − 正午太阳高度" small="也就是当地和直射点的纬度差。冬天要把板立起来一些，夏天放平一些。" />}
      panel={
        <Glass className="px-4 py-4">
          <Big label={`上海（取 31°N）· ${DAY_NAME[day]}正午 · 板面接收`} value={Math.round(rec * 100)} unit="%" sub={`α + H = ${dms(A.v)} + ${dms(H)} = ${dms(A.v + H)}`} />
          <div className="mt-4 grid grid-cols-3 gap-2">
            <ParamTile symbol="H" value={dms(H)} unit="正午太阳高度" />
            <ParamTile symbol="α" value={dms(A.v)} unit={mode ? MODE_NAME[mode] : '板的倾角'} />
            <ParamTile symbol="90° − H" value={dms(best)} unit="正对时的倾角" />
          </div>
          <H2>正对太阳时的倾角</H2>
          <Rows head={['节气', 'H', '倾角 α']} rows={DAYS.map(d => [DAY_NAME[d], dms(noonAltitude(LAT, DEC[d])), aimed.includes(d) ? dms(tilt(LAT, DEC[d])) : '—'])} hi={DAYS.indexOf(day)} />
          {rows.length > 0 && <><H2>固定装法接收的比例</H2><Rows head={['装法', '夏至', '春秋分', '冬至']} rows={rows} /></>}
        </Glass>
      }
      actions={<>
        <LabButton primary pulse={next === 'aim'} onClick={aim} disabled={busy}>调到正对太阳</LabButton>
        <LabButton pulse={next === 'fixed'} onClick={() => fix('fixed')} disabled={busy || !T.done.others}>固定在 31°</LabButton>
        <LabButton pulse={next === 'flat'} onClick={() => fix('flat')} disabled={busy || !T.done.others}>平放</LabButton>
      </>}
      extras={
        <Control label="节气">
          <Segmented label="节气" pulse={next === 'day'} want={want ?? null} value={day} disabled={busy} onChange={v => pickDay(v as Day)} options={DAYS.map(d => ({ value: d, label: DAY_NAME[d] }))} />
        </Control>
      }
    />
  )
}
