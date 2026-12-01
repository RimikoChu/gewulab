// 新能源和电网 · 第 4 课 晴天、阴天和夜里。升到光伏园区西南的上空：让基地过一天，太阳从东边升起、划一道弧、在西边落下，
// 面板上光伏和风电的出力曲线一点点画出来；数曲线下的面积就是一天的电量。换多云、阴天，再换到冬至。
import { voiced } from '@/lab-kit/narration'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { useEffect, useRef, useState } from 'react'
import { Control, Glass as Panel, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { LESSONS, goLesson } from './lessons'
import { PARK, RIDGE_Z } from './layout'
import { PARK as CAP, SEASON, WEATHER, dailyEnergy, f, hm, hourly, irradiance, pvFarm, solarNoon, sunrise, sunset, windFarm, windSpeed, type Season, type Weather } from './physics'
import { useRun } from './kit'
import { Place } from './world'

const LON = 100
const E = (s: Season, w: Weather) => dailyEnergy(hourly(t => pvFarm(t, s, w)), CAP.pv)
const EW = dailyEnergy(hourly(windFarm), CAP.wind)
const TASKS: Task[] = [
  { id: 'day', text: '夏至晴天，让基地过一天', note: `光伏 ${hm(sunrise('summer'))} 开始发电，${hm(solarNoon(LON))} 最大 ${f(pvFarm(solarNoon(LON)), 2)} GW，${hm(sunset('summer'))} 停` },
  { id: 'area', text: '数一数曲线下的面积', note: `光伏一天发 ${f(E('summer', 'clear').E, 2)} GW·h，相当于 7.0 GW 满发 ${f(E('summer', 'clear').hours, 2)} 小时` },
  { id: 'weather', text: '换多云、再换阴天，各过一天', note: `一天只有 ${f(E('summer', 'cloudy').E, 2)} 和 ${f(E('summer', 'overcast').E, 2)} GW·h` },
  { id: 'winter', text: '换到冬至（晴天），过一天、数面积', note: `${hm(sunrise('winter'))} 才开始，${hm(sunset('winter'))} 就停，最大 ${f(pvFarm(solarNoon(LON), 'winter'), 2)} GW，一天 ${f(E('winter', 'clear').E, 2)} GW·h` },
  { id: 'wind', text: '换回夏至，看风电那条线', note: `风电夜里 2 点最大 ${f(windFarm(2), 2)} GW，午后 2 点最小 ${f(windFarm(14), 2)} GW，一天 ${f(EW.E, 2)} GW·h：和光伏正好错开` },
]
const DAY_S = 9, COUNT_S = 4.5

/** 出力曲线：横轴 0–24 时，纵轴 0–6.5 GW。光伏金黄，风电青色；过一天时画到当前时刻；数面积时逐小时的竖条亮起 */
function DayChart({ t, upto, season, weather, bars, onT }: { t: number; upto: number; season: Season; weather: Weather; bars: number; onT: (t: number) => void }) {
  const W = 290, H = 175, x = (h: number) => 26 + h / 24 * (W - 34), y = (p: number) => H - 22 - p / 6.5 * (H - 40)
  const path = (fn: (h: number) => number, end: number) => { let d = ''; for (let i = 0; i <= Math.round(end * 8); i++) { const h = i / 8; d += `${i ? 'L' : 'M'}${x(h).toFixed(1)},${y(fn(h)).toFixed(1)}` } return d }
  const pv = (h: number) => pvFarm(h, season, weather)
  const ref = useRef<SVGSVGElement>(null)
  const drag = (e: React.PointerEvent) => { const r = ref.current?.getBoundingClientRect(); if (!r) return; const h = ((e.clientX - r.left) / r.width * W - 26) / (W - 34) * 24; onT(Math.max(0, Math.min(24, Math.round(h * 4) / 4))) }
  const rise = sunrise(season), set = sunset(season)
  return <svg ref={ref} viewBox={`0 0 ${W} ${H}`} className="mt-2 w-full touch-none select-none" onPointerDown={e => { (e.target as Element).setPointerCapture?.(e.pointerId); drag(e) }} onPointerMove={e => { if (e.buttons) drag(e) }}>
    {[0, 2, 4, 6].map(p => <g key={p}><line x1={26} x2={W - 8} y1={y(p)} y2={y(p)} stroke="rgb(255 255 255 / 0.1)" /><text x={21} y={y(p) + 4} fontSize={10} fill="rgb(255 255 255 / 0.5)" textAnchor="end">{p}</text></g>)}
    {[0, 6, 12, 18, 24].map(h => <text key={h} x={x(h)} y={H - 6} fontSize={10} fill="rgb(255 255 255 / 0.5)" textAnchor="middle">{h}</text>)}
    {/* 逐小时的小矩形 */}
    {Array.from({ length: Math.floor(bars) }, (_, h) => pv(h) > 0.004 && <rect key={h} x={x(h) + 0.6} y={y(pv(h))} width={x(1) - x(0) - 1.2} height={y(0) - y(pv(h))} fill="#f2b631" opacity={0.42} />)}
    {/* 日出、日落、太阳正午 */}
    <line x1={x(rise)} x2={x(rise)} y1={y(0)} y2={y(6.3)} stroke="#ffe9a8" strokeOpacity={0.45} strokeDasharray="2 3" />
    <line x1={x(set)} x2={x(set)} y1={y(0)} y2={y(6.3)} stroke="#ffe9a8" strokeOpacity={0.45} strokeDasharray="2 3" />
    <text x={x(rise)} y={y(6.4)} fontSize={9.5} fill="#ffe9a8" textAnchor="middle">{hm(rise)}</text>
    <text x={x(set)} y={y(6.4)} fontSize={9.5} fill="#ffe9a8" textAnchor="middle">{hm(set)}</text>
    <path d={path(h => windFarm(h), upto)} fill="none" stroke="#3fd0e0" strokeWidth={1.8} />
    <path d={path(pv, upto)} fill="none" stroke="#f2b631" strokeWidth={2.2} />
    <line x1={x(t)} x2={x(t)} y1={y(0)} y2={y(6.5)} stroke="#ffffff" strokeOpacity={0.8} />
    <circle cx={x(t)} cy={y(pv(t))} r={3.6} fill="#f2b631" /><circle cx={x(t)} cy={y(windFarm(t))} r={3.2} fill="#3fd0e0" />
    <text x={4} y={12} fontSize={10.5} fill="rgb(255 255 255 / 0.6)">GW</text><text x={W - 8} y={H - 18} fontSize={9.5} fill="rgb(255 255 255 / 0.45)" textAnchor="end">时</text>
  </svg>
}

export default function Lesson4() {
  const T = useTasks('gewu:renewable:4', TASKS)
  const [season, setSeason] = useState<Season>('summer')
  const [weather, setWeather] = useState<Weather>('clear')
  const [t, setT] = useState(15.5)
  const [upto, setUpto] = useState(24)
  const [bars, setBars] = useState(0)
  const [ran, setRan] = useState<Record<string, boolean>>({})
  const [counted, setCounted] = useState<Record<string, boolean>>({})
  const key = `${season}-${weather}`
  const day = useRun(DAY_S, () => { setRan(r => ({ ...r, [key]: true })); setT(solarNoon(LON)) })
  const cnt = useRun(COUNT_S, () => setCounted(c => ({ ...c, [key]: true })))
  useEffect(() => { if (day.busy) { setT(day.k * 24); setUpto(day.k * 24) } }, [day.k, day.busy])
  useEffect(() => { if (cnt.busy) setBars(cnt.k * 24) }, [cnt.k, cnt.busy])
  const busy = day.busy || cnt.busy
  const resetAll = () => { day.snap(0); cnt.snap(0); setSeason('summer'); setWeather('clear'); setT(15.5); setUpto(24); setBars(0); setRan({}); setCounted({}); T.reset() }
  const change = (fn: () => void) => { fn(); setBars(0); setUpto(24) }
  // 任务判定
  useEffect(() => {
    T.check(id => id === T.current?.id && ((id === 'day' && ran['summer-clear']) || (id === 'area' && counted['summer-clear']) || (id === 'weather' && ran['summer-cloudy'] && ran['summer-overcast']) || (id === 'winter' && ran['winter-clear'] && counted['winter-clear'])))
  }, [ran, counted])   // eslint-disable-line react-hooks/exhaustive-deps
  const toSeason = () => change(() => { const s = season === 'summer' ? 'winter' : 'summer'; setSeason(s); if (s === 'summer' && ran['winter-clear'] && counted['winter-clear']) T.check(id => id === 'wind') })
  useEffect(() => { const on = (e: KeyboardEvent) => { if (busy) return; if (e.key === 'ArrowLeft') setT(v => Math.max(0, Math.round(v) - 1)); if (e.key === 'ArrowRight') setT(v => Math.min(24, Math.round(v) + 1)) }; window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on) })

  const task = T.current?.id
  type Next = 'day' | 'count' | 'season' | 'weather' | null
  let next: Next = null, hint = '', want: Weather | null = null
  if (!task) hint = '曲线下的面积，就是一天发的电。'
  else if (day.busy) hint = '基地在过一天，太阳从东边升起…'
  else if (cnt.busy) hint = '一小时一小时地数…'
  else if (task === 'day') { next = 'day'; hint = '让基地过一天' }
  else if (task === 'area') { next = 'count'; hint = '数一数光伏曲线下的面积' }
  else if (task === 'weather') {
    if (!ran['summer-cloudy']) { if (weather !== 'cloudy') { next = 'weather'; want = 'cloudy'; hint = '把天气换成多云' } else { next = 'day'; hint = '多云天，过一天' } }
    else if (weather !== 'overcast') { next = 'weather'; want = 'overcast'; hint = '再换成阴天' } else { next = 'day'; hint = '阴天，过一天' }
  }
  else if (task === 'winter') {
    if (weather !== 'clear') { next = 'weather'; want = 'clear'; hint = '换回晴天' }
    else if (season !== 'winter') { next = 'season'; hint = '换到冬至' }
    else if (!ran['winter-clear']) { next = 'day'; hint = '冬至，过一天' } else { next = 'count'; hint = '冬至，数一数面积' }
  }
  else if (task === 'wind') { next = 'season'; hint = '换回夏至，看风电那条线' }

  const G = irradiance(t, season), pv = pvFarm(t, season, weather), wd = windFarm(t)
  const e = dailyEnergy(hourly(h => pvFarm(h, season, weather)), CAP.pv), shown = Math.floor(bars) >= 24 || counted[key]
  const partial = hourly(h => (h < Math.floor(bars) ? pvFarm(h, season, weather) : 0)).reduce((a, b) => a + b, 0)
  const dimK = weather === 'overcast' ? 1 : 0
  const light = G / SEASON[season].peak
  const labels: Label[] = [
    { id: 'clock', at: [(PARK.x0 + PARK.x1) / 2 + 60, 110, PARK.z0 - 120], ax: 0.5, className: 'scene-tag key -translate-y-full', children: <><small>北京时间</small>{hm(t)}{Math.abs(t - solarNoon(LON)) < 0.13 ? ' 太阳正午' : ''}</> },
    { id: 'pv', at: [(PARK.x0 + PARK.x1) / 2, 30, PARK.z1], ax: 0.5, className: 'scene-tag -translate-y-1/2', style: { color: '#9a6a00' }, children: <><small>光伏</small>{f(pv, 2)} GW</> },
    { id: 'wd', at: [-50, 230, RIDGE_Z], ax: 0.5, className: 'scene-tag -translate-y-1/2', style: { color: '#0e7f8c' }, children: <><small>风电 {f(windSpeed(t), 1)} m/s</small>{f(wd, 2)} GW</> },
  ]
  return (
    <LabShell title="新能源和电网" lessons={LESSONS} current="4" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['4'], VOICE)} actionsLabel="一天"
      stage={<Place at="l4" labels={labels} showSun hour={t} season={season} cloud={weather === 'cloudy' ? 1 : 0} dim={dimK} farm={0.04 + windSpeed(t) * 0.022}
        sun={(0.1 + 3.1 * light) * (1 - 0.75 * dimK)} env={G > 0 ? 0.3 + 0.55 * Math.min(1, light * 1.6 + 0.2) * (1 - 0.3 * dimK) : 0.12} lit={G > 0 ? 0.2 : 0.9}
        sky={G > 0} backdrop="#0e1724" dark={G > 0 ? Math.max(0, 1 - light * 6) * 0.6 : 1} />}
      lesson={<LessonBlock no="4" title="晴天、阴天和夜里" concept="曲线下的面积，就是一天发的电" tasks={TASKS} done={T.done} current={task}
        theory={<>
          <p>地理：太阳正午是当地的地方时 12 点。经度每差 1°，地方时差 4 分钟；基地在东经 100°，比北京时间（东经 120°）晚 80 分钟，所以正午在北京时间 13:20。北纬 36° 夏至昼长约 14.4 h、冬至约 9.6 h。阴天云层削弱太阳辐射，到达地面的少。</p>
          <p className="mt-3">物理：功率—时间图下面的面积是电能 W = Pt。这里每小时取一个点，乘 1 小时，再把 24 个小矩形加起来。一天的电量除以装机功率，叫等效满发小时数。</p>
          <p className="mt-3">这里的风速一天按“夜里 2 点最大 10 m/s、午后 2 点最小 4 m/s”变化，多云天的遮挡、阴天按晴天的两成算，都是示意。太阳的弧在画面上压低了，也是示意。</p>
        </>} />}
      finale={T.finale && <>
        <p className="text-[18px] leading-snug font-bold">曲线下的面积，就是一天发的电</p>
        <p className="mt-1.5 text-[14px] leading-relaxed text-white/70">光伏只在白天发电，最大在太阳正午，这里是北京时间 13 点 20 分。一天发多少电看曲线下的面积：夏至晴天 42.84 吉瓦时，阴天只剩两成，冬至昼短光弱只有一半多。风电夜里大、白天小，正好和光伏错开。</p>
      </>}
      panel={<Panel className="px-4 py-4">
        <div className="text-[13px] text-white/60">{SEASON[season].name} · {WEATHER[weather]} · 北京时间 {hm(t)}</div>
        <div className="mt-1 flex items-baseline gap-4">
          <div className="text-[38px] leading-none font-bold tabular-nums text-[#f2b631]">{f(pv, 2)}<span className="ml-1 text-[14px] font-medium text-white/55">GW 光伏</span></div>
          <div className="text-[24px] leading-none font-bold tabular-nums text-[#3fd0e0]">{f(wd, 2)}<span className="ml-1 text-[13px] font-medium text-white/55">GW 风电</span></div>
        </div>
        <div className="mt-1 text-[12.5px] text-white/60">东经 100°，比北京时间晚 80 分：太阳正午 {hm(solarNoon(LON))}</div>
        <DayChart t={t} upto={upto} season={season} weather={weather} bars={bars} onT={v => { if (!busy) setT(v) }} />
        <div className="mt-2 grid grid-cols-2 gap-2">
          <ParamTile symbol="G" value={f(G)} unit="W/m² 光照" />
          <ParamTile symbol="t" value={`${hm(sunrise(season))}–${hm(sunset(season))}`} unit="日出—日落" />
          <ParamTile symbol="W" value={shown ? f(e.E, 2) : bars > 0 ? f(partial, 2) : '—'} unit="GW·h 光伏一天" />
          <ParamTile symbol="h" value={shown ? f(e.hours, 2) : '—'} unit="等效满发小时" />
        </div>
        <p className="mt-2 text-[12.5px] leading-relaxed text-white/60">风电一天 {f(EW.E, 2)} GW·h（{f(EW.hours, 2)} h），三种天气相同。</p>
      </Panel>}
      actions={<>
        <LabButton primary={next === 'day'} pulse={next === 'day'} disabled={busy} onClick={() => { setBars(0); setUpto(0); day.run() }}>过一天</LabButton>
        <LabButton pulse={next === 'count'} disabled={busy || !ran[key]} onClick={() => { setT(solarNoon(LON)); cnt.run() }}>数面积</LabButton>
        <LabButton pulse={next === 'season'} disabled={busy} onClick={toSeason}>{season === 'summer' ? '换到冬至' : '换到夏至'}</LabButton>
      </>}
      extras={
        <Control label="天气">
          <Segmented label="天气" pulse={next === 'weather'} want={next === 'weather' ? want : null} disabled={busy} value={weather} onChange={v => change(() => setWeather(v as Weather))} options={(['clear', 'cloudy', 'overcast'] as Weather[]).map(k => ({ value: k, label: WEATHER[k] }))} />
        </Control>
      }
    />
  )
}
