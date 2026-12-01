// 昼夜长短和正午太阳高度 · 第 3 课 昼长怎样变：四座城市各测一年的昼长，画“昼长—日期”曲线；固定在夏至，沿一条经线从南到北测，画“昼长—纬度”曲线；
// 读极昼的范围；把上海换到南纬 31°，看曲线上下翻个身。地球仪上从南到北一串纬线都显示昼弧，北极附近一顶“亮帽子”是极昼的范围。
import { useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, Segmented, type Task } from '@/components/lab/lab-shell'
import { cn } from '@/lib/utils'
import { LabStage, useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { ringFacing } from './globe'
import { useDays, useTween, wrapN } from './hooks'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { Big, Chart, Fin, H2, MONTH_TICKS, Rows, valTag, type Series } from './parts'
import { CITY, TERM, TILT, dateText, dayLength, dayOfYear, declination, dms, hm, hmShort, latText, minutes, polarLimit } from './physics'
import { VOICE } from './voice'
import { NEAR, SPOT, type Want } from './world'

type C = 'haikou' | 'shanghai' | 'beijing' | 'mohe'
const CITIES: C[] = ['haikou', 'shanghai', 'beijing', 'mohe']
const LON: Record<C, number> = { haikou: 110.3, shanghai: 121.5, beijing: 116.4, mohe: 122.5 }   // 只用来插小旗
const COLOR: Record<C | 'south', string> = { haikou: '#ff8a4a', shanghai: '#ffd24a', beijing: '#7fe3d4', mohe: '#8fb8ff', south: '#ffd24a' }
const MAY1 = dayOfYear(5, 1)
const OPTIONS = ['66°34′N', '75°N', '15°N', '90°N'], RIGHT = 1
const ampMin = (lat: number) => Math.abs(minutes(dayLength(lat, TILT)) - minutes(dayLength(lat, -TILT)))
const amp = (lat: number) => hm(ampMin(lat) / 60), ampShort = (lat: number) => hmShort(ampMin(lat) / 60)
const TASKS: Task[] = [
  { id: 'sh', text: '测上海一年的昼长，读夏至、冬至', note: '夏至 14 小时 01 分，冬至 9 小时 59 分，相差 4 小时 02 分' },
  { id: 'others', text: '换海口、北京、漠河，各测一年', note: `年变化幅度：海口 ${amp(20)}，北京 ${amp(40)}，漠河 ${amp(53)}` },
  { id: 'meridian', text: '固定在夏至，沿经线测各纬度的昼长', note: '北纬 66°34′ 以北是极昼，南纬 66°34′ 以南是极夜' },
  { id: 'may', text: '5 月 1 日直射点约在 15°N。这一天北纬多少度以北是极昼？', note: '约 75°N：90° − 15°' },
  { id: 'south', text: '把上海换成南纬 31°，读夏至的昼长', note: '9 小时 59 分，正好是北纬 31° 的夜长' },
]
const yearPts = (lat: number, from = 1, to = 365): [number, number][] => { const o: [number, number][] = []; for (let n = from; n <= to; n += 2) o.push([n, dayLength(lat, declination(n))]); return o }
const latPts = (upTo: number): [number, number][] => { const o: [number, number][] = []; for (let l = -89; l <= upTo; l += 1) o.push([l, dayLength(l, TILT)]); return o }

export default function Lesson3() {
  const D = useDays(TERM.spring, 85)
  const [city, setCity] = useState<C>('haikou')
  const [done, setDone] = useState<C[]>([])                 // 测过一年的城市
  const [run, setRun] = useState<{ c: C; n0: number } | null>(null)
  const sweep = useTween(-90, 70)                            // 沿经线测：现在测到的纬度
  const [mer, setMer] = useState(0)                         // 0 没测，1 正在测，2 测完
  const [pick, setPick] = useState<number | null>(null)
  const [south, setSouth] = useState(false)
  const T = useTasks('gewu:sunpath:3', TASKS)
  const N = wrapN(D.N), dec = declination(N)
  const busy = D.moving || sweep.moving
  const lat = south ? -31 : CITY[city].lat

  const measure = () => {
    if (busy || done.includes(city) || south) return
    const n0 = D.N; setRun({ c: city, n0 })
    D.goTo(n0 + 365, () => { const d = [...done, city]; setDone(d); setRun(null); T.check(id => (id === 'sh' && d.includes('shanghai')) || (id === 'others' && ['haikou', 'beijing', 'mohe'].every(c => d.includes(c as C)))) })
  }
  const meridian = () => {
    if (busy || mer) return
    setMer(1)
    const go = () => { sweep.set(-90); sweep.to(90, () => { setMer(2); T.check(id => id === 'meridian') }) }
    const ahead = (((TERM.summer - D.N) % 365) + 365) % 365
    if (ahead < 0.5) go(); else D.goTo(D.N + ahead, go)
  }
  const answer = (k: number) => {
    if (pick === RIGHT || mer < 2 || busy) return
    setPick(k)
    if (k === RIGHT) D.goTo(D.N + ((((MAY1 - D.N) % 365) + 365) % 365), () => T.check(id => id === 'may'))
  }
  const toSouth = () => {
    if (busy || south || city !== 'shanghai') return
    setSouth(true)
    const ahead = (((TERM.summer - D.N) % 365) + 365) % 365
    D.goTo(D.N + ahead, () => T.check(id => id === 'south'))
  }
  const resetAll = () => { D.set(TERM.spring); setCity('haikou'); setDone([]); setRun(null); sweep.set(-90); setMer(0); setPick(null); setSouth(false); T.reset() }

  const task = T.current
  const { hint, next, want }: { hint: string; next: 'city' | 'year' | 'mer' | 'quiz' | 'south' | null; want?: C } = (() => {
    if (!task) return { hint: '都做完了。拖“昼长—日期”曲线上的竖线，看地球仪上的亮帽子怎样变。', next: null }
    if (run) return { hint: `${CITY[run.c].name}的一年：日期一天天走，曲线一点点画出来…`, next: null }
    if (busy) return { hint: mer === 1 ? '沿着一条经线，从南极测到北极…' : '日期走到要测的那一天…', next: null }
    if (task.id === 'sh') return city !== 'shanghai' ? { hint: '先选上海', next: 'city', want: 'shanghai' } : { hint: '测一测上海一年的昼长', next: 'year' }
    if (task.id === 'others') {
      const c = (['haikou', 'beijing', 'mohe'] as C[]).find(x => !done.includes(x))!
      return city !== c ? { hint: `换成${CITY[c].name}（取 ${CITY[c].lat}°N）`, next: 'city', want: c } : { hint: `测一测${CITY[c].name}一年的昼长`, next: 'year' }
    }
    if (task.id === 'meridian') return { hint: '同一天，越往北昼越长还是越短？固定在夏至，沿经线测一遍', next: 'mer' }
    if (task.id === 'may') return { hint: pick !== null && pick !== RIGHT ? '再想想：极昼的范围是 90° 减去直射点的纬度' : '5 月 1 日北纬多少度以北是极昼？在面板上选一个', next: 'quiz' }
    if (city !== 'shanghai') return { hint: '选回上海', next: 'city', want: 'shanghai' }
    return { hint: '把上海换到南半球同纬度：南纬 31°', next: 'south' }
  })()

  // 曲线：测过的城市整条画出；正在测的只画走过的日子
  const series: Series[] = done.map(c => ({ pts: yearPts(CITY[c].lat), color: COLOR[c] }))
  if (run) {
    const el = Math.min(365, D.N - run.n0), a = wrapN(run.n0)
    const end = a + el
    series.push({ pts: yearPts(CITY[run.c].lat, a, Math.min(365, end)), color: COLOR[run.c] })
    if (end > 365) series.push({ pts: yearPts(CITY[run.c].lat, 1, end - 365), color: COLOR[run.c] })
  }
  if (south) series.push({ pts: yearPts(-31), color: COLOR.south, dash: true })
  const capLat = polarLimit(dec)
  const labels: Label[] = [
    valTag('cap', ringFacing(N, dec >= 0 ? capLat : -capLat, SPOT.globeFar.view[0], 1.05), dec >= 0 ? '极昼从这里往北' : '极昼从这里往南', dec >= 0 ? `${dms(capLat)}N` : `${dms(capLat)}S`, true, Math.abs(dec) > 3 && !sweep.moving, 0),
    valTag('mer', ringFacing(N, sweep.v, SPOT.globeFar.view[0], 1.05), `纬度 ${latText(sweep.v)}`, hm(dayLength(sweep.v, dec)), false, sweep.moving, 0),
  ]
  const rows = [...done.map(c => [CITY[c].name, hmShort(dayLength(CITY[c].lat, TILT)), hmShort(dayLength(CITY[c].lat, -TILT)), ampShort(CITY[c].lat)])]
  if (south) rows.push(['31°S', hmShort(dayLength(-31, TILT)), hmShort(dayLength(-31, -TILT)), ampShort(-31)])
  return (
    <LabShell narration={voiced(NARRATION['3'], VOICE)} title="昼夜长短和正午太阳高度" lessons={LESSONS} current="3" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="测昼长"
      autoStep={() => { if (next === 'quiz') { answer(RIGHT); return true } return false }}
      stage={<LabStage<Want> labels={labels} target={SPOT.globeFar.target} span={SPOT.globeFar.span} view={SPOT.globeFar.view} {...NEAR}
        world={{ globe: { N, many: !sweep.moving, caps: true, lat: sweep.moving ? sweep.v : null, flag: { lat, lon: LON[city] } } }}>{null}</LabStage>}
      lesson={<LessonBlock no="3" title="昼长怎样变" concept="纬度越高，昼长的年变化越大" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>太阳直射点在哪个半球，哪个半球就昼长夜短，而且纬度越高昼越长。直射点向北移动，北半球各地昼渐长。北半球夏至日昼最长，冬至日昼最短。</p>
          <p className="mt-2">纬度越高，昼长的年变化幅度越大；赤道上全年昼夜等长。极昼、极夜出现在纬度 90° − 直射点纬度 以上的地区。南、北半球同纬度地区的昼夜长短正好相反。</p>
          <p className="mt-2 text-[13.5px] text-white/65">城市的纬度取整数。表里的昼长没有计大气折射，真实的昼长比它略长几分钟。</p>
        </>} />}
      finale={T.finale && <Fin kicker="五条曲线都画出来了" big="直射点在北半球时，北半球昼长夜短，越往北昼越长" small="夏至昼最长，冬至昼最短。纬度越高，昼长的年变化越大。南北半球同纬度正好相反。" />}
      panel={
        <Glass className="px-4 py-4">
          <Big label={`${south ? '南纬 31°' : `${CITY[city].name}（取 ${CITY[city].lat}°N）`} · ${dateText(N)} · 昼长`} value={hm(dayLength(lat, dec))} />
          <H2>昼长—日期</H2>
          <Chart x={[1, 365]} y={[0, 24]} xTicks={MONTH_TICKS} yTicks={[0, 6, 12, 18, 24].map(v => ({ v, t: `${v} 时` }))} series={series} cursor={N} h={138}
            onCursor={x => { if (!busy) D.set(x) }} />
          {(done.length > 0 || south) && <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[12.5px] text-white/70">
            {done.map(c => <span key={c} className="flex items-center gap-1.5"><i className="inline-block h-[3px] w-3.5 rounded" style={{ background: COLOR[c] }} />{CITY[c].name}</span>)}
            {south && <span className="flex items-center gap-1.5"><i className="inline-block h-0 w-3.5 border-t-2 border-dashed" style={{ borderColor: COLOR.south }} />南纬 31°</span>}
          </div>}
          {mer > 0 && <>
            <H2>夏至这天，昼长—纬度</H2>
            <Chart x={[-90, 90]} y={[0, 24]} xTicks={[-66.57, 0, 66.57].map(v => ({ v, t: v === 0 ? '0°' : `${dms(Math.abs(v))}${v > 0 ? 'N' : 'S'}` }))}
              yTicks={[0, 12, 24].map(v => ({ v, t: `${v} 时` }))} series={[{ pts: latPts(mer === 1 ? sweep.v : 89), color: '#ff8a4a', width: 2.2 }]} h={118}
              dots={mer === 2 ? [{ x: 90 - TILT, y: 24, color: '#ffd24a' }, { x: -(90 - TILT), y: 0, color: '#8fb8ff' }] : []} />
          </>}
          {mer === 2 && !T.done.may && <div className="mt-3 rounded-xl bg-white/8 p-3">
            <p className="text-[14px] leading-snug">5 月 1 日直射点约在 15°N。这一天北纬多少度以北是极昼？</p>
            <div className="mt-2 grid grid-cols-2 gap-1.5">{OPTIONS.map((o, k) => <button key={k} onClick={() => answer(k)} className={cn('h-10 rounded-lg text-[14px] tabular-nums', pick === k ? (k === RIGHT ? 'bg-[#35c7b3] text-[#06231f] font-semibold' : 'bg-[#ff6b6b]/30') : 'bg-white/10 hover:bg-white/18')}>{o}</button>)}</div>
          </div>}
          {rows.length > 0 && <><H2>测过的地方</H2><Rows head={['地方', '夏至', '冬至', '年变化']} rows={rows} hi={rows.length - 1} /></>}
        </Glass>
      }
      actions={<>
        <LabButton primary pulse={next === 'year'} onClick={measure} disabled={busy || done.includes(city) || south}>测一年</LabButton>
        <LabButton pulse={next === 'mer'} onClick={meridian} disabled={busy || mer > 0 || done.length < 4}>沿经线测</LabButton>
        <LabButton pulse={next === 'south'} onClick={toSouth} disabled={busy || south || city !== 'shanghai' || !T.done.may}>换到南半球同纬度</LabButton>
      </>}
      extras={
        <Control label="城市">
          <Segmented label="城市" pulse={next === 'city'} want={want ?? null} value={city} disabled={busy || south} onChange={v => setCity(v as C)} options={CITIES.map(c => ({ value: c, label: CITY[c].name }))} />
        </Control>
      }
    />
  )
}
